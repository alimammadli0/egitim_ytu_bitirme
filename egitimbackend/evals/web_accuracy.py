"""Accuracy of answers about campuses, dorms, courses, fees and staff, against facts from official pages.

    uv run python -m evals.web_accuracy check            # is every fact really on its source page?
    uv run python -m evals.web_accuracy run --limit 50   # needs the running backend
"""
import argparse
import asyncio
import csv
import html
import io
import re

import httpx

from app.text import fold
from evals import common

QUESTIONS = common.DATA / "web_questions.csv"
TARGET = 0.85
MAX_KEYWORD_WORDS = 10  # a longer line is a list of guesses, not an answer
USED_FOR_IMPROVING = 50  # the prompts were improved after reading these answers
FORMAT = ("\n\nYanıtının en son satırına, başka hiçbir şey eklemeden, sorunun cevabını en kısa hâliyle şu biçimde yaz:\n"
          "ANAHTAR: <kısa cevap>")


def words(text: str) -> list[str]:
    text = re.sub(r"(?<=\d)\.(?=\d{3}\b)", "", fold(text))  # 1.500 -> 1500
    text = re.sub(r"(?<=\d),(?=\d)", ".", text)  # 6,5 -> 6.5
    text = re.sub(r"(\d)\.0+\b", r"\1", text)  # 4500.00 -> 4500
    return re.findall(r"\d+(?:[.,:]\d+)*|[^\W\d_]+", text)


def contains(text: str, keywords: str) -> bool:
    """True if any alternative (separated by |) appears in the text as whole words."""
    found = f" {' '.join(words(text))} "
    return any(f" {' '.join(words(option))} " in found for option in keywords.split("|") if words(option))


def keyword_match(answer: str, keywords: str) -> bool:
    lines = re.findall(r"^\W*anahtar\W*:(.*)$", answer, re.I | re.M)
    return bool(lines) and len(words(lines[-1])) <= MAX_KEYWORD_WORDS and contains(lines[-1], keywords)


def load() -> dict[str, dict]:
    with QUESTIONS.open(encoding="utf-8", newline="") as file:
        return {row["id"]: row for row in csv.DictReader(file)}


def _score(rows: list[dict]) -> dict:
    return {"sample": len(rows), "accuracy": sum(r["correct"] for r in rows) / len(rows) if rows else None}


def summary(rows: list[dict], questions: dict[str, dict]) -> dict:
    def grouped(field: str) -> dict:
        return {value: _score([r for r in rows if r[field] == value]) for value in sorted({r[field] for r in rows})}

    checked = [r for r in rows if questions[r["id"]]["checked_by"]]
    used = spread(questions, USED_FOR_IMPROVING)
    return {**_score(rows), "unseen": _score([r for r in rows if r["id"] not in used]),
            "checked": _score(checked), "unchecked": _score([r for r in rows if r not in checked]),
            "with_links": sum(r["links"] > 0 for r in rows) / len(rows),
            "by_topic": grouped("topic"), "by_university": grouped("university")}


def spread(questions: dict[str, dict], limit: int) -> list[str]:
    """The first question of every university, then the second of every university, and so on."""
    seen: dict[str, int] = {}
    order = {}
    for key, row in questions.items():
        order[key] = seen[row["university"]] = seen.get(row["university"], 0) + 1
    return sorted(questions, key=order.get)[:limit]


async def run(limit: int, parallel: int, pause: float, fresh: bool, grade_only: bool = False) -> None:
    questions = load()
    path = common.RUNS / "web_accuracy.jsonl"
    if fresh:
        path.unlink(missing_ok=True)
    results = common.ResumableRun(path)
    chosen = spread(questions, limit)

    async def work(key: str) -> list[dict]:
        row = questions[key]
        reply = await common.ask(row["question"] + FORMAT)
        return [{"id": key, "university": row["university"], "topic": row["topic"], "text": reply["text"],
                 "links": sum(s["kind"] == "web" and bool(s.get("url")) for s in reply["sources"]),
                 "urls": [s["url"] for s in reply["sources"] if s.get("url")],
                 "tools": sorted({tool for step in reply["steps"] for tool in step["tools"]})}]

    if not grade_only:
        await results.run(results.pending(chosen), work, parallel, pause)
    # Graded here, not while asking, so a corrected fact does not need a new answer.
    rows = [{**results.results[key], "correct": keyword_match(results.results[key]["text"], questions[key]["keywords"])}
            for key in chosen if key in results.results]
    if not rows:
        raise SystemExit("No answers. Is the backend running?")
    data = summary(rows, questions)
    data |= {"target": TARGET, "not_asked": len(chosen) - len(rows),
             "answers": [{**row, "question": questions[row["id"]]["question"], "expected": questions[row["id"]]["keywords"],
                          "source_url": questions[row["id"]]["source_url"]} for row in rows]}
    common.write_report("web_accuracy", data, markdown(data))
    print(common.percent(data["accuracy"]))


def markdown(data: dict) -> str:
    def cell(score: dict) -> str:
        return f"{common.percent(score['accuracy'])} ({score['sample']})" if score["sample"] else "–"

    def table(title: str, groups: dict) -> str:
        return f"\n\n| {title} | Doğruluk (soru) |\n|---|---|\n" + "\n".join(f"| {k} | {cell(v)} |" for k, v in groups.items())

    wrong = "\n".join(f"- **{a['id']}** {a['question']} Beklenen: {a['expected']}. "
                      f"Gelen: {(re.findall(r'(?i)anahtar.*', a['text']) or ['ANAHTAR satırı yok'])[-1]}"
                      for a in data["answers"] if not a["correct"])
    tools = {tool: sum(tool in a["tools"] for a in data["answers"]) for tool in
             sorted({tool for a in data["answers"] for tool in a["tools"]})}
    correct = round(data["accuracy"] * data["sample"])
    return (f"# Web ve kampüs yanıtlarının doğruluğu\n\n"
            f"**{common.percent(data['accuracy'])}**, {data['sample']} soru, hedef {common.percent(data['target'])}. "
            f"Yanıtlanamayan istek: {data['not_asked']}. "
            f"Bunlar yanlış sayılırsa: {common.percent(correct / (data['sample'] + data['not_asked']))}.\n\n"
            f"- Geliştirme sırasında hiç bakılmamış sorular: {cell(data['unseen'])}. "
            f"Yönergeler ilk {USED_FOR_IMPROVING} sorunun yanıtlarına bakılarak iyileştirildi.\n"
            f"- Bir kişinin kontrol ettiği sorular: {cell(data['checked'])}\n"
            f"- Henüz kontrol edilmemiş sorular: {cell(data['unchecked'])}\n"
            f"- En az bir web bağlantısı içeren yanıtlar: {common.percent(data['with_links'])}\n"
            f"- Kullanılan araçlar: {', '.join(f'{tool} ({count})' for tool, count in tools.items())}\n\n"
            "Sorular ve doğru yanıtlar üniversitelerin resmî sayfalarından toplandı. Sayfalar, "
            "asistanın da kullandığı Tavily aramasıyla bulundu; bu yüzden sonuç bir miktar iyimser olabilir. Model yanıtın sonuna bir ANAHTAR "
            "satırı yazar ve yalnızca bu satır karşılaştırılır."
            + table("Üniversite", data["by_university"]) + table("Konu", data["by_topic"])
            + f"\n\n## Yanlış yanıtlar\n\n{wrong or 'Yok'}")


def page_text(content: bytes, content_type: str) -> str:
    if "pdf" in content_type or content.startswith(b"%PDF"):
        from pypdf import PdfReader  # only this check needs it
        return "\n".join(page.extract_text() for page in PdfReader(io.BytesIO(content)).pages)
    source = content.decode("utf-8", errors="replace")
    return html.unescape(re.sub(r"(?s)<script.*?</script>|<style.*?</style>|<[^>]+>", " ", source))


async def check() -> None:
    """Fetch every source page and report the facts that are not on it.

    Finding a small number on a page proves little, so this does not replace a person's check."""
    questions = load()
    pages: dict[str, str] = {}
    slots = asyncio.Semaphore(8)

    async def fetch(url: str) -> None:
        async with slots:
            try:
                response = await http.get(url)
                response.raise_for_status()
                pages[url] = await asyncio.to_thread(page_text, response.content, response.headers.get("content-type", ""))
            except httpx.HTTPError as error:
                print("unreachable:", url, type(error).__name__)

    async with httpx.AsyncClient(timeout=15, follow_redirects=True, headers={"User-Agent": "Mozilla/5.0"}) as http:
        await asyncio.gather(*(fetch(url) for url in {q["source_url"] for q in questions.values()}))
    missing = [q for q in questions.values() if q["source_url"] in pages
               and not contains(pages[q["source_url"]], q["keywords"])]
    for q in missing:
        print("not on the page:", q["id"], q["keywords"], q["source_url"])
    reached = sum(q["source_url"] in pages for q in questions.values())
    print(f"{len(questions)} facts, {reached} pages reached, {reached - len(missing)} confirmed")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("check")
    options = commands.add_parser("run")
    options.add_argument("--limit", type=int, default=200)
    options.add_argument("--parallel", type=int, default=5)
    options.add_argument("--pause", type=float, default=0, help="seconds after each request, for small quotas")
    options.add_argument("--fresh", action="store_true", help="forget earlier results")
    options.add_argument("--grade-only", action="store_true", help="write the report again without asking anything")
    args = vars(parser.parse_args())
    asyncio.run(run(**args) if args.pop("command") == "run" else check())


if __name__ == "__main__":
    main()
