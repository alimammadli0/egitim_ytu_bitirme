import json

import pytest

from app.yok import queries
from evals import common, db_accuracy
from evals.common import ResumableRun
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
