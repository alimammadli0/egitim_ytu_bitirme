"""Shared by the measurements: asking the running backend, resuming, and writing reports."""
import asyncio
import json
from collections.abc import Awaitable, Callable, Iterable
from datetime import datetime
from pathlib import Path
from typing import Any

import httpx

from app.config import settings
from app.http import TLS

HERE = Path(__file__).parent
DATA, REPORTS, RUNS = HERE / "data", HERE / "reports", HERE / "runs"


class AgentFailed(Exception):
    """An agent could not be reached, usually because of the model's quota."""


def usable(reply: dict) -> dict:
    failed = [step["agent"] for step in reply["steps"] if not step["ok"]]
    if failed:
        raise AgentFailed(", ".join(failed))
    return reply


async def ask(question: str, timeout: float = 180) -> dict:
    """Send a question the way the website does. Returns text, sources and steps."""
    async with httpx.AsyncClient(timeout=timeout, verify=TLS) as http:
        response = await http.post(f"{settings.base_url}/api/ask", json={"question": question})
        response.raise_for_status()
        return usable(response.json())


class ResumableRun:
    """One JSON line per result. Finished items are never asked again; failed requests are."""

    def __init__(self, path: Path) -> None:
        self.path, self.results, self.failures = path, {}, []
        if path.exists():
            for line in path.read_text("utf-8").splitlines():
                try:
                    row = json.loads(line)
                except ValueError:  # the run was stopped while writing this line
                    continue
                self.results[row["id"]] = row

    def pending(self, ids: Iterable[str]) -> list[str]:
        return [i for i in ids if i not in self.results]

    async def run(self, batches: list[Any], work: Callable[[Any], Awaitable[list[dict]]], parallel: int,
                  pause: float = 0) -> None:
        slots = asyncio.Semaphore(parallel)
        self.path.parent.mkdir(parents=True, exist_ok=True)

        async def one(batch: Any) -> None:
            async with slots:
                try:
                    rows = await work(batch)
                except Exception as error:
                    self.failures.append(f"{type(error).__name__}: {error}")
                    print("failed:", self.failures[-1][:200], flush=True)
                    return
                finally:
                    await asyncio.sleep(pause)  # for small quotas
            with self.path.open("a", encoding="utf-8") as file:
                file.writelines("\n" * (index == 0 and self._unfinished()) + json.dumps(row, ensure_ascii=False) + "\n"
                                for index, row in enumerate(rows))
            self.results |= {row["id"]: row for row in rows}
            print(f"{len(self.results)} done", flush=True)

        await asyncio.gather(*(one(b) for b in batches))

    def _unfinished(self) -> bool:
        return self.path.exists() and self.path.stat().st_size > 0 and not self.path.read_bytes().endswith(b"\n")


def percent(value: float) -> str:
    return f"%{value * 100:.1f}".replace(".", ",")


def write_report(name: str, data: dict, markdown: str) -> None:
    data = {"date": datetime.now().strftime("%Y-%m-%d %H:%M"), "model": settings.model, **data}
    REPORTS.mkdir(exist_ok=True)
    (REPORTS / f"{name}.json").write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", "utf-8")
    (REPORTS / f"{name}.md").write_text(
        f"{markdown.strip()}\n\nTarih: {data['date']} · Model: {data['model']}\n", "utf-8")
    print(f"evals/reports/{name}.md")
