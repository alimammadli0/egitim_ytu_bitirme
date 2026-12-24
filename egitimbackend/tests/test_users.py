import sqlite3

import pytest
from fastapi.testclient import TestClient

from app.config import settings
from app.main import app


@pytest.fixture
def new_client(tmp_path, monkeypatch):
    monkeypatch.setattr(settings, "data_dir", tmp_path)
    return lambda: TestClient(app)  # without `with`: these routes do not need the MCP lifespan


def signed_up(client, email="a@example.com"):
    response = client.post("/api/auth/signup", json={"email": email, "password": "parola123", "full_name": "Ayşe Yılmaz"})
    assert response.status_code == 201
    return client


@pytest.fixture
def client(new_client):
    return signed_up(new_client())


def test_sign_up_sign_in_and_read_back_a_chat(client, new_client):
    session = client.post("/api/sessions", json={"title": "Tercih"}).json()
    pair = client.post(f"/api/sessions/{session['id']}/pairs", json={"question": " Soru? ", "pair_index": 1}).json()
    assert pair["question"] == "Soru?" and pair["answer"] is None and pair["answer_timestamp"] is None
    meta = {"sources": [{"kind": "yok", "title": "YÖK", "url": None}], "steps": []}
    client.patch(f"/api/pairs/{pair['id']}", json={"answer": "Yanıt", "meta": meta})

    other_browser = new_client()
    signed_in = other_browser.post("/api/auth/signin", json={"email": "A@Example.com ", "password": "parola123"})
    assert signed_in.json()["full_name"] == "Ayşe Yılmaz"
    assert [s["title"] for s in other_browser.get("/api/sessions").json()] == ["Tercih"]
    [saved] = other_browser.get(f"/api/sessions/{session['id']}/pairs").json()
    assert saved["answer"] == "Yanıt" and saved["meta"] == meta and saved["answer_timestamp"]
    assert saved["session_id"] == session["id"] and saved["pair_index"] == 1


def test_wrong_password_and_unknown_email_look_the_same(client, new_client):
    wrong = new_client().post("/api/auth/signin", json={"email": "a@example.com", "password": "yanlis123"})
    unknown = new_client().post("/api/auth/signin", json={"email": "yok@example.com", "password": "yanlis123"})
    assert wrong.status_code == unknown.status_code == 401 and wrong.json() == unknown.json()


def test_duplicate_email_is_refused(client, new_client):
    body = {"email": "A@EXAMPLE.com", "password": "parola123", "full_name": "B"}
    assert new_client().post("/api/auth/signup", json=body).status_code == 409


@pytest.mark.parametrize("change", [{"email": "eposta"}, {"password": "kisa"}, {"full_name": "  "}])
def test_unusable_sign_up_is_refused(new_client, change):
    body = {"email": "a@example.com", "password": "parola123", "full_name": "A"} | change
    assert new_client().post("/api/auth/signup", json=body).status_code == 422


@pytest.mark.parametrize("path", ["/api/sessions", "/api/preferences", "/api/recommendations"])
def test_no_cookie_is_401(new_client, path):
    assert new_client().get(path).status_code == 401


def test_visitors_have_no_account(new_client):
    """Every page asks this, so for a visitor it is an answer and not an error."""
    response = new_client().get("/api/auth/me")
    assert response.status_code == 200 and response.json() is None


def test_other_users_data_is_hidden(client, new_client):
    client_b = signed_up(new_client(), "b@example.com")
    sid = client.post("/api/sessions", json={"title": "x"}).json()["id"]
    pid = client.post(f"/api/sessions/{sid}/pairs", json={"question": "q", "pair_index": 0}).json()["id"]
    client.put("/api/preferences", json={"university_type": "Devlet"})
    assert client_b.get(f"/api/sessions/{sid}").status_code == 404
    assert client_b.patch(f"/api/sessions/{sid}", json={"title": "y"}).status_code == 404
    assert client_b.get(f"/api/sessions/{sid}/pairs").status_code == 404
    assert client_b.post(f"/api/sessions/{sid}/pairs", json={"question": "q", "pair_index": 1}).status_code == 404
    assert client_b.patch(f"/api/pairs/{pid}", json={"answer": "z"}).status_code == 404
    assert client_b.delete(f"/api/sessions/{sid}").status_code == 404
    assert client_b.get("/api/sessions").json() == [] and client_b.get("/api/preferences").json() is None
    assert client.get(f"/api/sessions/{sid}").json()["title"] == "x"


def test_rename_delete_and_order(client):
    first, second = (client.post("/api/sessions", json={"title": t}).json()["id"] for t in ("bir", "iki"))
    client.post(f"/api/sessions/{first}/pairs", json={"question": "q", "pair_index": 0})
    assert [s["id"] for s in client.get("/api/sessions").json()] == [first, second]  # latest activity first
    assert client.patch(f"/api/sessions/{second}", json={"title": "üç"}).json()["title"] == "üç"
    assert client.delete(f"/api/sessions/{first}").status_code == 204
    assert client.get(f"/api/sessions/{first}/pairs").status_code == 404


def test_messages_keep_the_order_in_which_they_were_sent(client):
    sid = client.post("/api/sessions", json={"title": "x"}).json()["id"]
    for text, index in (("ilk", 4), ("ikinci", 0), ("son", 0)):  # the site counts again after a reload
        client.post(f"/api/sessions/{sid}/pairs", json={"question": text, "pair_index": index})
    assert [p["question"] for p in client.get(f"/api/sessions/{sid}/pairs").json()] == ["ilk", "ikinci", "son"]


def test_preferences_and_recommendations(client):
    prefs, rows = {"university_type": "Devlet", "score_type_rankings": {"SAY": 5000}}, [{"university": "İTÜ"}]
    assert client.get("/api/preferences").json() is None and client.get("/api/recommendations").json() == []
    client.put("/api/preferences", json=prefs)
    client.put("/api/recommendations", json=rows)
    assert client.get("/api/preferences").json() == prefs and client.get("/api/recommendations").json() == rows
    client.delete("/api/recommendations")
    assert client.get("/api/preferences").json() == prefs and client.get("/api/recommendations").json() == []
    client.put("/api/recommendations", json=rows)
    client.delete("/api/preferences")  # a list built from deleted preferences goes with them
    assert client.get("/api/preferences").json() is None and client.get("/api/recommendations").json() == []


def test_sign_out_ends_the_login_on_the_server(client, new_client):
    stolen = new_client()
    stolen.cookies.update(client.cookies)
    assert stolen.get("/api/auth/me").json()["email"] == "a@example.com"
    client.post("/api/auth/signout")
    assert stolen.get("/api/auth/me").json() is None


def test_new_name_and_password(client, new_client):
    other = new_client()
    other.post("/api/auth/signin", json={"email": "a@example.com", "password": "parola123"})
    assert client.patch("/api/auth/me", json={"full_name": "Yeni Ad"}).json()["full_name"] == "Yeni Ad"
    assert client.patch("/api/auth/me", json={"password": "yeniparola1"}).status_code == 200
    assert client.get("/api/auth/me").json() and other.get("/api/auth/me").json() is None
    login = lambda p: new_client().post("/api/auth/signin", json={"email": "a@example.com", "password": p}).status_code  # noqa: E731
    assert login("parola123") == 401 and login("yeniparola1") == 200


def test_cookie_and_stored_secrets_are_safe(new_client, tmp_path):
    client = new_client()
    body = {"email": "a@example.com", "password": "parola123", "full_name": "A"}
    cookie = client.post("/api/auth/signup", json=body).headers["set-cookie"].lower()
    assert "httponly" in cookie and "samesite=lax" in cookie and "max-age" not in cookie
    remembered = client.post("/api/auth/signin", json=body | {"remember": True}).headers["set-cookie"].lower()
    assert "max-age" in remembered
    with sqlite3.connect(tmp_path / "app.db") as db:
        dump = "\n".join(db.iterdump())
    assert "parola123" not in dump and client.cookies["session"] not in dump
