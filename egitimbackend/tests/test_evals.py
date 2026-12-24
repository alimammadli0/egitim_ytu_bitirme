import json
import ssl

import httpx
import pytest

from app.yok import queries
from evals import common, db_accuracy, web_accuracy
from evals.common import ResumableRun
from evals.speed import scores as speed_scores
from evals.speed import speed


def test_speed_matches_the_agreed_example():
    assert round(speed(single=3.0, all_done=3.3), 2) == 0.91
    assert round(speed(single=3.0, all_done=3.5), 2) == 0.86


def test_rank_is_read_from_the_right():
    text = "1) KOÇ ÜNİVERSİTESİ - Hukuk - 1.234\n2) X ÜNİVERSİTESİ - Radyo - TV (UOLP - Köln) - 900.001"
    assert db_accuracy.parse(text) == {1: 1234, 2: 900001}


def test_lines_without_a_rank_or_with_two_answers_are_not_answers():
    text = "İşte yanıtlar:\n1) A - B - bulunamadı\n**2) A - B - 5.000**\n3) A - B - 10\n3) A - B - 20\n4. A - B - 7"
    assert db_accuracy.parse(text) == {2: 5000, 4: 7}


def test_missing_or_extra_line_is_wrong_for_that_program_only():
    batch = [{"program_id": p} for p in "abc"]
    results = db_accuracy.grade(batch, "1) A - B - 10\n3) A - B - 31\n4) A - B - 40", {"a": 10, "b": 20, "c": 30})
    assert [(r["id"], r["result"]) for r in results] == [("a", "correct"), ("b", "unanswered"), ("c", "wrong")]


async def test_resumed_run_asks_nothing_twice(tmp_path):
    asked = []

    async def work(items):
        asked.extend(items)
        if "3" in items:
            raise RuntimeError("quota")
        return [{"id": i, "result": "correct"} for i in items]

    first = ResumableRun(tmp_path / "run.jsonl")
    await first.run([["1", "2"], ["3"]], work, parallel=2)
    assert set(first.results) == {"1", "2"} and len(first.failures) == 1
    second = ResumableRun(tmp_path / "run.jsonl")
    assert set(second.results) == {"1", "2"} and second.pending(["1", "2", "3", "4"]) == ["3", "4"]
    assert asked == ["1", "2", "3"]


def test_half_written_last_line_is_ignored(tmp_path):
    (tmp_path / "run.jsonl").write_text('{"id": "1", "result": "correct"}\n{"id": "2", "res', "utf-8")
    assert set(ResumableRun(tmp_path / "run.jsonl").results) == {"1"}


def test_sample_is_repeatable_ranked_and_unambiguous(db):
    rows = db_accuracy.sample(5)
    assert rows == db_accuracy.sample(5) and len(rows) == 5
    ids = {r["program_id"] for r in rows}
    assert "UNFILLED" not in ids and "203910003" not in ids  # no rank
    assert not any("siralama" in key for r in rows for key in r)  # the answer is not in the question file
    keys = [tuple(r[c] for c in db_accuracy.DETAILS) for r in rows]
    assert len(set(keys)) == len(keys)
    assert db_accuracy.true_ranks()["105510001"] == 3100
    queries.clear_cache()


def test_question_describes_each_program(db):
    question = db_accuracy.question(db_accuracy.sample(3))
    assert "3)" in question and "Üniversite - Bölüm - Sıralama" in question and "Fakülte" in question


def test_report_states_sample_date_and_model(tmp_path, monkeypatch):
    monkeypatch.setattr(common, "REPORTS", tmp_path)
    common.write_report("deneme", {"sample": 200, "accuracy": 0.9}, "Sonuç")
    saved = json.loads((tmp_path / "deneme.json").read_text("utf-8"))
    assert saved["sample"] == 200 and saved["model"] and saved["date"]
    text = (tmp_path / "deneme.md").read_text("utf-8")
    assert "Sonuç" in text and saved["model"] in text and saved["date"] in text


@pytest.mark.parametrize("value, shown", [(0.9049, "%90,5"), (1, "%100,0")])
def test_percent(value, shown):
    assert common.percent(value) == shown


def test_an_answer_with_a_failed_agent_is_a_failed_request():
    """A quota error inside an agent says nothing about accuracy, so it must be asked again, not graded."""
    good = {"text": "x", "steps": [{"agent": "yok", "ok": True}]}
    assert common.usable(good) is good
    with pytest.raises(common.AgentFailed):
        common.usable({"text": "YÖK Atlas kaynağına ulaşılamadı", "steps": [{"agent": "yok", "ok": False}]})


@pytest.mark.parametrize("answer, keywords, ok", [
    ("Açıklama.\nANAHTAR: 1911", "1911", True),
    ("Açıklama.\n**ANAHTAR:** Ayazağa Kampüsü", "ayazaga", True),           # case, accents and bold are ignored
    ("ANAHTAR: İTÜ Gölet", "itu golet", True),
    ("ANAHTAR: Davutpaşa'da", "Davutpaşa", True),                            # suffix after an apostrophe
    ("ANAHTAR: 1.500 kişi", "1500", True),
    ("ANAHTAR: 4.500,00 ₺", "4500", True),
    ("ANAHTAR: ₺2.180.000,00", "2180000", True),
    ("ANAHTAR: 6.5", "6,5", True),
    ("ANAHTAR: 60,00 TL", "60", True),
    ("ANAHTAR: 17.00", "17:00|17.00", True),
    ("ANAHTAR: 6,0", "6,5", False),
    ("ANAHTAR: tıp", "hukuk|tıp", True),                                     # any alternative
    ("ANAHTAR: 120", "12", False),
    ("ANAHTAR: 12,5", "12", False),
    ("1911 yılında kuruldu.\nANAHTAR: bilinmiyor", "1911", False),           # only the last line counts
    ("1911 yılında kuruldu.", "1911", False),                                # line missing
    ("ANAHTAR:", "1911", False),
    ("ANAHTAR: 1908, 1909, 1910, 1911, 1912, 1913, 1914, 1915, 1916, 1917, 1918", "1911", False),  # a list of guesses
])
def test_keyword_match(answer, keywords, ok):
    assert web_accuracy.keyword_match(answer, keywords) is ok


def test_web_report_counts_checked_and_unchecked_facts_separately():
    rows = [{"id": "1", "university": "YTÜ", "topic": "yurt", "correct": True, "links": 2, "tools": ["web_search"]},
            {"id": "2", "university": "YTÜ", "topic": "ulaşım", "correct": False, "links": 0, "tools": []}]
    questions = {"1": {"university": "YTÜ", "checked_by": "Ali"}, "2": {"university": "YTÜ", "checked_by": ""}}
    result = web_accuracy.summary(rows, questions)
    assert result["accuracy"] == 0.5 and result["sample"] == 2
    assert result["checked"] == {"sample": 1, "accuracy": 1.0}
    assert result["unchecked"] == {"sample": 1, "accuracy": 0.0}
    assert result["by_topic"]["yurt"] == {"sample": 1, "accuracy": 1.0}
    assert result["with_links"] == 0.5


def test_web_report_shows_the_score_with_unanswered_requests_too():
    rows = [{"id": "1", "university": "YTÜ", "topic": "yurt", "correct": True, "links": 1, "tools": []}]
    data = web_accuracy.summary(rows, {"1": {"university": "YTÜ", "checked_by": ""}})
    data |= {"target": 0.85, "not_asked": 1, "answers": []}
    text = web_accuracy.markdown(data)
    assert "%100,0" in text and "%50,0" in text and "Tavily" in text


def test_speed_uses_averages_so_one_slow_round_is_not_hidden():
    result = speed_scores({1: [3.0, 3.0, 3.0], 10: [3.0, 3.0, 9.0]})
    assert result[10] == {"all_done": 5.0, "median": 3.0, "speed": 0.6}


def test_questions_used_for_improving_are_scored_apart():
    """The prompts were improved after reading the first answers, so only the later ones are a fair test."""
    questions = {f"{u}-{n:02}": {"university": u, "checked_by": ""} for u in "ABCDEFGHIJ" for n in range(1, 7)}
    rows = [{"id": key, "correct": key.endswith("06"), "links": 1, "topic": "yurt", "university": key[0]}
            for key in questions]
    assert web_accuracy.summary(rows, questions)["unseen"] == {"sample": 10, "accuracy": 1.0}


def test_web_questions_are_complete():
    rows = web_accuracy.load()
    assert len(rows) == 200 and len({r["question"] for r in rows.values()}) == 200
    universities = [r["university"] for r in rows.values()]
    assert len(set(universities)) == 10 and all(universities.count(u) == 20 for u in universities)
    assert all(r["keywords"] and r["collected_on"] and r["source_url"].startswith("http") for r in rows.values())
    first = web_accuracy.spread(rows, 50)
    assert len({rows[i]["university"] for i in first}) == 10  # a small run covers every university


def test_source_text_is_read_from_html_and_pdf():
    page = b"<style>x{}</style><td>\xc3\x9c\xc3\xa7&nbsp;Ki\xc5\x9filik</td><td>80.730 TL</td><script>51600</script>"
    text = web_accuracy.page_text(page, "text/html; charset=utf-8")
    assert web_accuracy.contains(text, "80730") and web_accuracy.contains(text, "üç kişilik")
    assert not web_accuracy.contains(text, "51600")
    from pypdf import PdfWriter
    import io
    buffer = io.BytesIO()
    writer = PdfWriter()
    writer.add_blank_page(100, 100)
    writer.write(buffer)
    assert web_accuracy.page_text(buffer.getvalue(), "application/pdf") == ""  # not the raw bytes of the file


async def test_grading_alone_asks_nothing(tmp_path, monkeypatch):
    monkeypatch.setattr(common, "RUNS", tmp_path)
    monkeypatch.setattr(common, "REPORTS", tmp_path)

    async def ask(question):
        raise AssertionError("asked a question")

    monkeypatch.setattr(common, "ask", ask)
    row = {"id": "YTU-01", "university": "YTÜ", "topic": "yurt", "text": "ANAHTAR: 72", "links": 1, "urls": [], "tools": []}
    (tmp_path / "web_accuracy.jsonl").write_text(json.dumps(row) + "\n", "utf-8")
    await web_accuracy.run(limit=200, parallel=1, pause=0, fresh=False, grade_only=True)
    report = json.loads((tmp_path / "web_accuracy.json").read_text("utf-8"))
    assert (report["sample"], report["not_asked"], report["accuracy"]) == (1, 199, 1.0)


async def test_asking_loads_no_certificates(monkeypatch):
    """The measuring script's own work would count as the assistant's time."""
    loads = []
    real = ssl.create_default_context
    monkeypatch.setattr(ssl, "create_default_context", lambda *a, **k: loads.append(1) or real(*a, **k))
    monkeypatch.setattr(common.settings, "base_url", "http://127.0.0.1:1")  # nothing listens here
    with pytest.raises(httpx.ConnectError):
        await common.ask("x")
    assert len(loads) == 0
