import json

import pytest

from app import llm
from app.agents import router
from tests.test_users import signed_up


@pytest.fixture
def client(db, monkeypatch):
    from fastapi.testclient import TestClient

    from app.main import app
    return signed_up(TestClient(app))


def chat(client, mode, query="", **extra):
    return client.post("/api/chat", json={"mode": mode, "query": query} | extra)


def test_chat_needs_a_sign_in(client):
    client.cookies.clear()
    assert chat(client, "normal_chat", "Soru?").status_code == 401


def test_create_list_uses_the_saved_preferences(client):
    client.put("/api/preferences", json={"score_types": ["SAY"], "score_type_rankings": {"SAY": 3000},
                                         "university_type": "Devlet"})
    reply = chat(client, "create_list").json()
    assert json.loads(reply["message"])["SAY"][0]["ranking"] == 3100
    assert reply["sources"][0]["kind"] == "yok"


def test_create_list_without_preferences(client):
    assert chat(client, "create_list").status_code == 409


def test_add_department(client):
    reply = chat(client, "add_department", json.dumps({"departments": ["Hukuk"], "max_ranking": 5000})).json()
    assert [r["Sıralama"] for r in json.loads(reply["message"])] == ["105", "4.141"]
    assert chat(client, "add_department", "bozuk").status_code == 422


def test_chat_about_list_gives_the_list_to_the_model(client, monkeypatch):
    seen = []

    async def generate(prompt, system=None, schema=None):
        seen.append(prompt)
        return "Dengeli bir liste."

    monkeypatch.setattr(llm, "generate", generate)
    assert chat(client, "chat_about_list", "Nasıl?").status_code == 409
    client.put("/api/recommendations", json=[{"university": "İTÜ", "department": "Bilgisayar", "ranking": 3100}])
    assert chat(client, "chat_about_list", "Nasıl?").json()["message"] == "Dengeli bir liste."
    assert "İTÜ" in seen[0] and "3100" in seen[0] and "Nasıl?" in seen[0]


def test_normal_chat_sends_the_last_six_answered_messages(client, monkeypatch):
    seen = []

    async def route(question, history=None):
        seen.append((question, history))
        return router.RoutedAnswer(text="Yanıt")

    monkeypatch.setattr(router, "route", route)
    sid = client.post("/api/sessions", json={"title": "x"}).json()["id"]
    for i in range(9):
        pair = client.post(f"/api/sessions/{sid}/pairs", json={"question": f"s{i}", "pair_index": i}).json()
        if i == 7:  # what the site stores when an answer failed
            client.patch(f"/api/pairs/{pair['id']}", json={"answer": "[ERROR] bağlantı"})
        elif i < 8:  # the site saves the new question before it asks for the answer
            client.patch(f"/api/pairs/{pair['id']}", json={"answer": f"y{i}"})
    assert chat(client, "normal_chat", "s8", session_id=sid).json()["message"] == "Yanıt"
    assert seen[0][0] == "s8" and [h["question"] for h in seen[0][1]] == ["s4", "s5", "s6"]
    assert chat(client, "normal_chat", "s", session_id="baska").status_code == 404


def test_lists_saved_as_data_are_not_sent_as_conversation(client, monkeypatch):
    seen = []

    async def route(question, history=None):
        seen.append(history)
        return router.RoutedAnswer(text="Yanıt")

    monkeypatch.setattr(router, "route", route)
    sid = client.post("/api/sessions", json={"title": "x"}).json()["id"]
    for i, answer in enumerate(["y0", '{"SAY": []}', "[]"]):
        pair = client.post(f"/api/sessions/{sid}/pairs", json={"question": f"s{i}", "pair_index": i}).json()
        client.patch(f"/api/pairs/{pair['id']}", json={"answer": answer})
    chat(client, "normal_chat", "son", session_id=sid)
    assert [h["answer"] for h in seen[0]] == ["y0"]
