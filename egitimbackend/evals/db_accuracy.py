"""Metric 1: does the assistant give the right 2026 rank for random programs? Target: 90%.

uv run python -m evals.db_accuracy sample
uv run python -m evals.db_accuracy run --limit 200     (the backend must be running)
"""
import argparse
import asyncio
import csv
import random
import re
import sqlite3
import time

from app.config import settings
from evals import common

SAMPLE = common.DATA / "programs_5000.csv"
TARGET = 0.90
DETAILS = {"universite_adi": "Üniversite", "bolum_adi": "Bölüm", "fakulte_adi": "Fakülte", "puan_turu": "Puan türü",
           "burs_turu": "Ücret/Burs", "ogretim_dili": "Öğretim dili", "ogretim_turu": "Öğretim türü"}

INSTRUCTION = """Aşağıdaki {n} programın 2026 başarı sıralamasını YÖK Atlas verilerinden bul.
Her program için tam olarak bir satır yaz: numara) Üniversite - Bölüm - Sıralama
Fakülte, puan türü, ücret/burs, öğretim dili ve öğretim türü birebir aynı olan programı seç. Bulamadığın programda sıralama yerine "bulunamadı" yaz.
Başka hiçbir şey yazma."""


def _query(sql: str) -> list[dict]:
    connection = sqlite3.connect(f"file:{(settings.data_dir / 'yok.db').as_posix()}?mode=ro", uri=True)
    connection.row_factory = sqlite3.Row
    try:
        return [dict(r) for r in connection.execute(sql)]
    finally:
        connection.close()


def true_ranks() -> dict[str, int]:
    """The correct answers, straight from SQL."""
    return {r["program_id"]: r["siralama_int"] for r in _query(
        "select program_id, siralama_int from programs where yil = 2026 and siralama_int is not null")}


def sample(count: int, seed: int = 42) -> list[dict]:
    """Random programs that have a rank and whose description fits no other program."""
    columns = ", ".join(DETAILS)
    rows = _query(f"""select program_id, {columns} from programs where yil = 2026 and siralama_int is not null
                      group by {columns} having count(*) = 1 order by program_id""")
    return random.Random(seed).sample(rows, min(count, len(rows)))


def question(batch: list[dict]) -> str:
    lines = [f"{i}) " + "; ".join(f"{label}: {row[c]}" for c, label in DETAILS.items() if row[c])
             for i, row in enumerate(batch, 1)]
    return "\n".join([INSTRUCTION.format(n=len(batch)), "", *lines])


def parse(text: str) -> dict[int, int]:
    """Rank per line number. Two different ranks for one number are no answer."""
    found: dict[int, set[int]] = {}
    for line in text.splitlines():
        match = re.match(r"\W*(\d+)[).]\s.+-\s*([\d.]+)\W*$", line)
        if match and match[2].replace(".", ""):
            found.setdefault(int(match[1]), set()).add(int(match[2].replace(".", "")))
    return {number: ranks.pop() for number, ranks in found.items() if len(ranks) == 1}


def grade(batch: list[dict], answer: str, truth: dict[str, int]) -> list[dict]:
    given = parse(answer)
    rows = []
    for number, program in enumerate(batch, 1):
        rank, correct = given.get(number), truth[program["program_id"]]
        result = "unanswered" if rank is None else "correct" if rank == correct else "wrong"
        rows.append({"id": program["program_id"], "result": result, "given": rank, "correct": correct})
    return rows


def report(programs: list[dict], run: common.ResumableRun, batch: int, skip: int) -> None:
    rows = [run.results[p["program_id"]] for p in programs if p["program_id"] in run.results]
    if not rows:
        return
    count = {k: sum(r["result"] == k for r in rows) for k in ("correct", "wrong", "unanswered")}
    accuracy = count["correct"] / len(rows)
    names = {p["program_id"]: f"{p['universite_adi']} - {p['bolum_adi']}" for p in programs}
    errors = [r for r in rows if r["result"] != "correct"][:20]
    common.write_report("db_accuracy", {
        "sample": len(rows), "not_asked": len(programs) - len(rows), "accuracy": round(accuracy, 4), "target": TARGET,
        "batch": batch, **count}, f"""# Veritabanı doğruluğu

**{percent_line(accuracy, len(rows))}** (hedef {common.percent(TARGET)})

| Sorulan program | Doğru | Yanlış | Yanıtsız | Yanıt alınamayan istek nedeniyle sorulmamış |
|---:|---:|---:|---:|---:|
| {len(rows)} | {count['correct']} | {count['wrong']} | {count['unanswered']} | {len(programs) - len(rows)} |

Programlar 2026 YÖK Atlas verisinden rastgele seçildi (seed 42, `evals/data/programs_5000.csv`). Bu ölçüm dosyadaki
{skip + 1}-{skip + len(programs)} arası programları kapsar. Programlar {batch}'li gruplar hâlinde soruldu ve verilen sıralamalar SQL ile karşılaştırıldı. Model kotası yüzünden hata veren istekler
değerlendirilmedi, yeniden soruldu.

## Hatalı örnekler

{chr(10).join(f"- {names[r['id']]} ({r['id']}): verilen {r['given']}, doğru {r['correct']}" for r in errors) or "Yok."}
""")


def percent_line(accuracy: float, count: int) -> str:
    return f"{common.percent(accuracy)} doğru, {count} program"


async def run(limit: int, skip: int, batch: int, parallel: int, pause: float, fresh: bool) -> None:
    with SAMPLE.open(encoding="utf-8", newline="") as file:
        programs = list(csv.DictReader(file))[skip:skip + limit]
    path, truth = common.RUNS / "db_accuracy.jsonl", true_ranks()
    if fresh:
        path.unlink(missing_ok=True)
    state = common.ResumableRun(path)
    waiting = set(state.pending(p["program_id"] for p in programs))
    todo = [p for p in programs if p["program_id"] in waiting]

    async def work(items: list[dict]) -> list[dict]:
        start = time.perf_counter()
        reply = await common.ask(question(items))
        extra = {"seconds": round(time.perf_counter() - start, 1), "tools": [t for s in reply["steps"] for t in s["tools"]],
                 "agents": [s["agent"] for s in reply["steps"]]}
        return [row | extra for row in grade(items, reply["text"], truth)]

    await state.run([todo[i:i + batch] for i in range(0, len(todo), batch)], work, parallel, pause)
    report(programs, state, batch, skip)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("sample")
    options = commands.add_parser("run")
    options.add_argument("--limit", type=int, default=200)
    options.add_argument("--skip", type=int, default=0)
    options.add_argument("--batch", type=int, default=10)
    options.add_argument("--parallel", type=int, default=5)
    options.add_argument("--pause", type=float, default=0, help="seconds after each request, for small quotas")
    options.add_argument("--fresh", action="store_true", help="forget earlier results")
    args = vars(parser.parse_args())
    if args.pop("command") == "run":
        return asyncio.run(run(**args))
    common.DATA.mkdir(exist_ok=True)
    rows = sample(5000)
    with SAMPLE.open("w", encoding="utf-8", newline="") as file:
        writer = csv.DictWriter(file, rows[0])
        writer.writeheader()
        writer.writerows(rows)
    print(len(rows), "programs")


if __name__ == "__main__":
    main()
