import json

import pytest

from app import llm
from app.lists import order
from tests.fakes import FakeModel, text_turn
from tests.test_chat_route import client  # noqa: F401  (a signed-in visitor)

PREFS = {"score_type_departments": {"SAY": ["Yazılım Mühendisliği", "Bilgisayar Mühendisliği"]}, "cities": ["İzmir"]}


def row(department, rank, **extra):
    return {"university": "X", "department": department, "city": "İzmir", "ranking": rank} | extra


ROWS = [row("Bilgisayar Mühendisliği", 100), row("Yazılım Mühendisliği", 300), row("Yazılım Mühendisliği", 200)]


def ranks(rows):
    return [r["ranking"] for r in sorted(rows, key=lambda r: r["preference_order"])]


async def test_the_model_orders_the_list_by_what_the_student_wants(monkeypatch):
    fake = FakeModel(text_turn('{"order": [3, 2, 1]}'))
    monkeypatch.setattr(llm, "_call", fake)
    result = await order.by_preference(ROWS, PREFS)
    assert ranks(result) == [200, 300, 100]
    sent = str(fake.requests[0][0])
    assert "Yazılım Mühendisliği" in sent and "İzmir" in sent and "300" in sent


async def test_missing_repeated_and_invented_numbers_lose_no_program(monkeypatch):
    monkeypatch.setattr(llm, "_call", FakeModel(text_turn('{"order": [3, 3, 99, 0, -1]}')))
    result = await order.by_preference(ROWS, PREFS)
    assert ranks(result) == [200, 100, 300]  # the rest follow by rank
    assert sorted(r["ranking"] for r in result) == [100, 200, 300]


async def test_without_preferences_the_rank_decides_and_no_model_is_asked(monkeypatch):
    monkeypatch.setattr(llm, "_call", None)
    assert ranks(await order.by_preference(ROWS, None)) == [100, 200, 300]


def test_sorting_saves_the_order_and_keeps_the_students_own(client, monkeypatch):  # noqa: F811
    monkeypatch.setattr(llm, "_call", FakeModel(text_turn('{"order": [2, 1]}')))
    client.put("/api/preferences", json=PREFS)
    client.put("/api/recommendations", json=[row("A", 1, custom_order=0), row("B", 2)])
    assert client.post("/api/recommendations/sort").status_code == 204
    saved = client.get("/api/recommendations").json()
    assert [(r["department"], r["preference_order"], r.get("custom_order")) for r in saved] == [("A", 1, 0), ("B", 0, None)]


@pytest.mark.parametrize("answer", ["bozuk", '{"order": "x"}'])
def test_a_failed_sort_keeps_the_list(client, monkeypatch, answer):  # noqa: F811
    monkeypatch.setattr(llm, "_call", FakeModel(text_turn(answer)))
    client.put("/api/preferences", json=PREFS)
    client.put("/api/recommendations", json=ROWS)
    assert client.post("/api/recommendations/sort").status_code == 503
    assert client.get("/api/recommendations").json() == ROWS


@pytest.mark.live
async def test_live_departments_come_in_the_order_the_student_wrote():
    result = await order.by_preference(ROWS, PREFS)
    assert ranks(result) == [200, 300, 100], json.dumps(result, ensure_ascii=False)
