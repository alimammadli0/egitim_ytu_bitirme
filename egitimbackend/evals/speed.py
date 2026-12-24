"""Metric 3: does the assistant stay fast with several users at once? Target: 80% at 10 users.

speed = average time of a single request / time until all N simultaneous requests finish

uv run python -m evals.speed --rounds 10        (the backend must be running)
"""
import argparse
import asyncio
import statistics
import time

from evals import common, db_accuracy

TARGET = 0.80


def speed(single: float, all_done: float) -> float:
    return single / all_done


def scores(finished: dict[int, list[float]]) -> dict[int, dict]:
    """Averages on both sides, so a slow round counts. The median is shown next to it."""
    single = statistics.mean(finished[1])
    return {n: {"all_done": round(statistics.mean(t), 2), "median": round(statistics.median(t), 2),
                "speed": round(speed(single, statistics.mean(t)), 3)} for n, t in finished.items() if n > 1}


async def _timed(question: str) -> float:
    start = time.perf_counter()
    await common.ask(question)
    return time.perf_counter() - start


async def measure(users: list[int], rounds: int, pause: float) -> None:
    """Every round uses new questions of the same kind, so nothing can be answered from a cache."""
    rows = iter(db_accuracy.sample(rounds * (sum(users) + 1), seed=7))

    def question() -> str:
        row = next(rows)
        return f"{row['universite_adi']} {row['bolum_adi']} ({row['burs_turu']}) 2026 başarı sıralaması kaç?"

    await _timed(question())  # the first request opens connections and loads the data
    finished: dict[int, list[float]] = {}
    for number in sorted({1, *users}):
        finished[number] = []
        for _ in range(rounds):
            await asyncio.sleep(pause)
            start = time.perf_counter()
            await asyncio.gather(*(_timed(question()) for _ in range(number)))
            finished[number].append(time.perf_counter() - start)
            print(number, "users:", round(finished[number][-1], 2), "s", flush=True)

    single = statistics.mean(finished[1])
    result = scores(finished)
    lines = "\n".join(f"| {n} | {r['all_done']} | {r['median']} | {common.percent(r['speed'])} |" for n, r in result.items())
    common.write_report("speed", {"rounds": rounds, "single": round(single, 2), "target": TARGET, "users": result,
                                  "times": {n: [round(x, 2) for x in t] for n, t in finished.items()}}, f"""# Hız

Tek kullanıcı ortalaması: **{single:.2f} sn** ({rounds} tur). Hedef: 10 kullanıcıda {common.percent(TARGET)}.

| Aynı anda kullanıcı | Hepsinin bitme süresi, ortalama (sn) | Medyan (sn) | Hız oranı |
|---:|---:|---:|---:|
{lines}

Hız oranı = tek isteğin ortalama süresi / aynı anda gönderilen isteklerin tamamının bitme süresi.
""")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--users", type=int, nargs="+", default=[1, 5, 10])
    parser.add_argument("--rounds", type=int, default=10)
    parser.add_argument("--pause", type=float, default=0, help="seconds between rounds, for small quotas")
    asyncio.run(measure(**vars(parser.parse_args())))
