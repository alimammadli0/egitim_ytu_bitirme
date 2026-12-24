"""Search over the campus and dorm texts (the RAG part).

Build the index once with: uv run python -m app.campus.index
"""
import asyncio
import json
from collections.abc import Iterable
from dataclasses import asdict, dataclass
from functools import lru_cache
from pathlib import Path
from typing import Literal

import numpy as np
from google.genai.errors import ClientError

from app import llm
from app.config import ROOT, settings
from app.text import fold
from app.universities import match

SOURCES: Path = ROOT / "sources"
DORMS_PER_PASSAGE = 10
BATCH_CHARACTERS = 20_000


@dataclass(frozen=True)
class Passage:
    university: str
    kind: Literal["kampus", "yurt"]
    text: str


def make_passages() -> list[Passage]:
    campuses = json.loads((SOURCES / "uni_bilgi.json").read_text("utf-8"))
    dorms = json.loads((SOURCES / "yurt_bilgileri.json").read_text("utf-8"))
    spelling = {fold(name): name for name in campuses}
    passages = []
    for name, info in campuses.items():
        lines = [f"{name} kampüs bilgileri"]
        for c in info.get("kampusler", []):
            state = f" ({c['durum']})" if c.get("durum") else ""
            lines.append(f"- {c['isim']}{state}: {c['adres']}")
        lines += [f"Olanaklar: {info.get('imkanlar', '')}", f"Web sitesi: {info.get('web_sitesi', '')}"]
        passages.append(Passage(name, "kampus", "\n".join(lines)))
    for entry in dorms:
        name = spelling.get(fold(entry["universite_adi"]), entry["universite_adi"])
        for start in range(0, len(entry["yurtlar"]), DORMS_PER_PASSAGE):
            lines = [f"{name} öğrencileri için yurtlar"]
            for d in entry["yurtlar"][start:start + DORMS_PER_PASSAGE]:
                lines.append(f"- {d['yurt_adi']} ({d['yurt_turu']}, {d['yurt_cinsiyeti']}); adres: {d.get('yurt_adresi', 'bilinmiyor')}; "
                             f"{' '.join(d.get('yurt_ozellikleri') or [])}")
            passages.append(Passage(name, "yurt", "\n".join(lines)))
    return passages


def _batches(texts: list[str]) -> Iterable[list[str]]:
    batch: list[str] = []
    for text in texts:
        if batch and sum(map(len, batch)) + len(text) > BATCH_CHARACTERS:
            yield batch
            batch = []
        batch.append(text)
    if batch:
        yield batch


async def _embed_patiently(texts: list[str]) -> np.ndarray:
    for attempt in range(6):
        try:
            return await llm.embed(texts)
        except ClientError as error:  # the free tier allows 30,000 tokens per minute
            if error.code != 429 or attempt == 5:
                raise
            await asyncio.sleep(20)
    raise AssertionError("unreachable")


async def build() -> int:
    """Finished batches are kept in a side file, so an interrupted build continues where it stopped."""
    passages = make_passages()
    settings.data_dir.mkdir(exist_ok=True)
    partial = settings.data_dir / "campus.partial.npz"
    done: dict[str, np.ndarray] = {}
    if partial.exists():
        with np.load(partial) as data:
            done = dict(zip(data["texts"].tolist(), data["vectors"], strict=True))
    for batch in _batches([t for t in dict.fromkeys(p.text for p in passages) if t not in done]):
        done |= zip(batch, await _embed_patiently(batch), strict=True)
        np.savez(partial, texts=np.array(list(done)), vectors=np.vstack(list(done.values())))
        print(f"{len(done)}/{len(passages)}", flush=True)
    np.savez_compressed(settings.data_dir / "campus.npz", vectors=np.vstack([done[p.text] for p in passages]),
                        passages=json.dumps([asdict(p) for p in passages], ensure_ascii=False))
    partial.unlink(missing_ok=True)
    clear_cache()
    return len(passages)


@lru_cache
def _load() -> tuple[list[Passage], np.ndarray]:
    path = settings.data_dir / "campus.npz"
    if not path.exists():
        raise RuntimeError("data/campus.npz is missing. Run: uv run python -m app.campus.index")
    with np.load(path) as data:
        return [Passage(**p) for p in json.loads(str(data["passages"]))], data["vectors"]


def clear_cache() -> None:
    _load.cache_clear()


def university_names() -> list[str]:
    return list(dict.fromkeys(p.university for p in _load()[0]))


async def search(question: str, universities: Iterable[str] | None = None, k: int = 8) -> list[Passage]:
    """The passages closest in meaning, limited to `universities` when given."""
    passages, vectors = _load()
    rows = np.arange(len(passages))
    if universities is not None:
        wanted = {fold(n) for u in universities for n in match(u, university_names())}
        rows = np.array([i for i, p in enumerate(passages) if fold(p.university) in wanted], dtype=int)
    if len(rows) <= k:  # everything fits, so ranking would change nothing
        return [passages[i] for i in rows]
    query = (await llm.embed([question], task="RETRIEVAL_QUERY"))[0]
    best = rows[np.argsort(-(vectors[rows] @ query))[:k]]
    return [passages[i] for i in best]


if __name__ == "__main__":
    print(asyncio.run(build()), "passages indexed")
