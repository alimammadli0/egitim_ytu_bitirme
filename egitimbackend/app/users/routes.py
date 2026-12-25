"""Sign-in, chats, preferences and saved lists. Field names match the website's types."""
import hashlib
import hmac
import json
import secrets
import uuid
from datetime import UTC, datetime, timedelta
from sqlite3 import Connection, IntegrityError
from typing import Annotated, Any

from fastapi import APIRouter, Cookie, Depends, HTTPException, Response
from pydantic import BaseModel, StringConstraints

from app.users.db import connect, now

routes = APIRouter(prefix="/api")

COOKIE = "session"
REMEMBERED, NOT_REMEMBERED = timedelta(days=30), timedelta(days=1)

Email = Annotated[str, StringConstraints(strip_whitespace=True, to_lower=True, max_length=254,
                                         pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")]
Password = Annotated[str, StringConstraints(min_length=8, max_length=200)]
Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]


# --- Passwords and logins -------------------------------------------------------------------------

def _hash(password: str, salt: bytes) -> bytes:
    return hashlib.scrypt(password.encode(), salt=salt, n=2**14, r=8, p=1)


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    return f"{salt.hex()}:{_hash(password, salt).hex()}"


def password_matches(password: str, stored: str) -> bool:
    salt, expected = (bytes.fromhex(part) for part in stored.split(":"))
    return hmac.compare_digest(_hash(password, salt), expected)


_NO_USER = hash_password(secrets.token_hex())  # checked for unknown emails, so they take as long as known ones


def _token_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def _log_in(db: Connection, response: Response, user_id: str, remember: bool) -> None:
    token, lifetime = secrets.token_urlsafe(32), REMEMBERED if remember else NOT_REMEMBERED
    db.execute("delete from logins where expires_at < ?", [now()])
    db.execute("insert into logins values (?, ?, ?)",
               [_token_hash(token), user_id, (datetime.now(UTC) + lifetime).isoformat()])
    response.set_cookie(COOKIE, token, httponly=True, samesite="lax",
                        max_age=int(lifetime.total_seconds()) if remember else None)


class User(BaseModel):
    id: str
    email: str
    full_name: str
    created_at: str


def visitor(session: Annotated[str | None, Cookie()] = None) -> User | None:
    with connect() as db:
        row = session and db.execute(
            "select users.* from logins join users on users.id = user_id where token_hash = ? and expires_at > ?",
            [_token_hash(session), now()]).fetchone()
    return User(**dict(row)) if row else None


def current_user(user: Annotated[User | None, Depends(visitor)]) -> User:
    if not user:
        raise HTTPException(401, "Oturum açmanız gerekiyor.")
    return user


CurrentUser = Annotated[User, Depends(current_user)]


class SignUp(BaseModel):
    email: Email
    password: Password
    full_name: Text


class SignIn(BaseModel):
    email: str
    password: str
    remember: bool = False


class ProfileChange(BaseModel):
    full_name: Text | None = None
    password: Password | None = None


@routes.post("/auth/signup", status_code=201)
def sign_up(body: SignUp, response: Response) -> User:
    user = User(id=str(uuid.uuid4()), email=body.email, full_name=body.full_name, created_at=now())
    with connect() as db:
        try:
            db.execute("insert into users (id, email, full_name, created_at, password) values (?, ?, ?, ?, ?)",
                       [*user.model_dump().values(), hash_password(body.password)])
        except IntegrityError:
            raise HTTPException(409, "Bu e-posta adresi zaten kayıtlı.") from None
        _log_in(db, response, user.id, remember=False)
    return user


@routes.post("/auth/signin")
def sign_in(body: SignIn, response: Response) -> User:
    with connect() as db:
        row = db.execute("select * from users where email = ?", [body.email.strip().lower()]).fetchone()
        if not password_matches(body.password, row["password"] if row else _NO_USER) or not row:
            raise HTTPException(401, "E-posta veya şifre hatalı.")
        _log_in(db, response, row["id"], body.remember)
    return User(**dict(row))


@routes.post("/auth/signout", status_code=204)
def sign_out(response: Response, session: Annotated[str | None, Cookie()] = None) -> None:
    with connect() as db:
        db.execute("delete from logins where token_hash = ?", [_token_hash(session or "")])
    response.delete_cookie(COOKIE)


@routes.get("/auth/me")
def me(user: Annotated[User | None, Depends(visitor)]) -> User | None:
    return user


@routes.patch("/auth/me")
def change_me(body: ProfileChange, user: CurrentUser, session: Annotated[str, Cookie()]) -> User:
    with connect() as db:
        if body.full_name:
            db.execute("update users set full_name = ? where id = ?", [body.full_name, user.id])
            user.full_name = body.full_name
        if body.password:  # other browsers have to sign in again
            db.execute("update users set password = ? where id = ?", [hash_password(body.password), user.id])
            db.execute("delete from logins where user_id = ? and token_hash <> ?", [user.id, _token_hash(session)])
    return user


# --- Chats ----------------------------------------------------------------------------------------

class Title(BaseModel):
    title: Text


class NewPair(BaseModel):
    question: Text
    pair_index: int


class PairAnswer(BaseModel):
    answer: str
    meta: dict[str, Any] | None = None


def _pair(row: Any) -> dict:
    return dict(row) | {"meta": json.loads(row["meta"]) if row["meta"] else None}


def owned_session(db: Connection, session_id: str, user: User) -> dict:
    row = db.execute("select * from sessions where id = ? and user_id = ?", [session_id, user.id]).fetchone()
    if not row:
        raise HTTPException(404, "Sohbet bulunamadı.")
    return dict(row)


def session_pairs(db: Connection, session_id: str) -> list[dict]:
    return [_pair(r) for r in db.execute(
        "select * from pairs where session_id = ? order by question_timestamp", [session_id])]


@routes.get("/sessions")
def list_sessions(user: CurrentUser) -> list[dict]:
    with connect() as db:
        return [dict(r) for r in db.execute(
            "select * from sessions where user_id = ? order by updated_at desc", [user.id])]


@routes.post("/sessions", status_code=201)
def create_session(body: Title, user: CurrentUser) -> dict:
    created = now()
    row = {"id": str(uuid.uuid4()), "user_id": user.id, "title": body.title, "created_at": created, "updated_at": created}
    with connect() as db:
        db.execute("insert into sessions values (:id, :user_id, :title, :created_at, :updated_at)", row)
    return row


@routes.get("/sessions/{session_id}")
def get_session(session_id: str, user: CurrentUser) -> dict:
    with connect() as db:
        return owned_session(db, session_id, user)


@routes.patch("/sessions/{session_id}")
def rename_session(session_id: str, body: Title, user: CurrentUser) -> dict:
    with connect() as db:
        owned_session(db, session_id, user)
        db.execute("update sessions set title = ? where id = ?", [body.title, session_id])
        return owned_session(db, session_id, user)


@routes.delete("/sessions/{session_id}", status_code=204)
def delete_session(session_id: str, user: CurrentUser) -> None:
    with connect() as db:
        owned_session(db, session_id, user)
        db.execute("delete from sessions where id = ?", [session_id])


@routes.get("/sessions/{session_id}/pairs")
def list_pairs(session_id: str, user: CurrentUser) -> list[dict]:
    with connect() as db:
        owned_session(db, session_id, user)
        return session_pairs(db, session_id)


@routes.post("/sessions/{session_id}/pairs", status_code=201)
def create_pair(session_id: str, body: NewPair, user: CurrentUser) -> dict:
    asked = now()
    row = {"id": str(uuid.uuid4()), "session_id": session_id, "question": body.question, "answer": None,
           "question_timestamp": asked, "answer_timestamp": None, "pair_index": body.pair_index, "meta": None}
    with connect() as db:
        owned_session(db, session_id, user)
        db.execute("insert into pairs values (:id, :session_id, :question, :answer, :question_timestamp, "
                   ":answer_timestamp, :pair_index, :meta)", row)
        db.execute("update sessions set updated_at = ? where id = ?", [asked, session_id])
    return row


@routes.patch("/pairs/{pair_id}")
def answer_pair(pair_id: str, body: PairAnswer, user: CurrentUser) -> dict:
    with connect() as db:
        changed = db.execute(
            "update pairs set answer = ?, answer_timestamp = ?, meta = ? "
            "where id = ? and session_id in (select id from sessions where user_id = ?)",
            [body.answer.strip(), now(), json.dumps(body.meta, ensure_ascii=False) if body.meta else None,
             pair_id, user.id]).rowcount
        if not changed:
            raise HTTPException(404, "Mesaj bulunamadı.")
        return _pair(db.execute("select * from pairs where id = ?", [pair_id]).fetchone())


# --- Preferences and saved list -------------------------------------------------------------------

def read_saved(user_id: str) -> tuple[dict | None, list[dict]]:
    """The user's preferences and preference list."""
    with connect() as db:
        row = db.execute("select * from saved where user_id = ?", [user_id]).fetchone()
    return (json.loads(row["preferences"]) if row and row["preferences"] else None,
            json.loads(row["recommendations"]) if row and row["recommendations"] else [])


def save_recommendations(user_id: str, rows: list[dict]) -> None:
    _save(user_id, "recommendations", rows)


def _save(user_id: str, column: str, value: Any) -> None:
    text = None if value is None else json.dumps(value, ensure_ascii=False)
    with connect() as db:
        db.execute(f"insert into saved (user_id, {column}) values (?, ?) "
                   f"on conflict (user_id) do update set {column} = excluded.{column}", [user_id, text])


@routes.get("/preferences")
def get_preferences(user: CurrentUser) -> dict | None:
    return read_saved(user.id)[0]


@routes.put("/preferences", status_code=204)
def put_preferences(body: dict[str, Any], user: CurrentUser) -> None:
    _save(user.id, "preferences", body)


@routes.delete("/preferences", status_code=204)
def delete_preferences(user: CurrentUser) -> None:
    """Also removes the list, which was built from these preferences."""
    _save(user.id, "preferences", None)
    _save(user.id, "recommendations", None)


@routes.get("/recommendations")
def get_recommendations(user: CurrentUser) -> list[dict]:
    return read_saved(user.id)[1]


@routes.put("/recommendations", status_code=204)
def put_recommendations(body: list[dict[str, Any]], user: CurrentUser) -> None:
    _save(user.id, "recommendations", body)


@routes.delete("/recommendations", status_code=204)
def delete_recommendations(user: CurrentUser) -> None:
    _save(user.id, "recommendations", None)
