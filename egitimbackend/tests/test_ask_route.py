import pytest
from fastapi.testclient import TestClient

from app.agents import router
from app.main import app


@pytest.fixture
def client():
    return TestClient(app)  # no lifespan needed: these routes do not use MCP


def test_ask_returns_the_routed_answer(client, monkeypatch):
    async def route(question, history=None):
        return router.RoutedAnswer(text=question.upper())

    monkeypatch.setattr(router, "route", route)
    r = client.post("/api/ask", json={"question": "abc"})
    assert r.json() == {"text": "ABC", "sources": [], "steps": []}


@pytest.mark.parametrize("question", ["", "   ", "x" * 8001])
def test_empty_and_huge_questions_are_rejected(client, question):
    assert client.post("/api/ask", json={"question": question}).status_code == 422


def test_model_failure_is_a_clear_503_without_details(client, monkeypatch):
    async def route(question, history=None):
        raise RuntimeError("secret-key")

    monkeypatch.setattr(router, "route", route)
    r = client.post("/api/ask", json={"question": "abc"})
    assert r.status_code == 503 and "secret" not in r.text and "tekrar" in r.json()["detail"]
