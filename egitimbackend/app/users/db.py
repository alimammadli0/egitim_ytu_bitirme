"""Accounts, chats and saved lists in data/app.db."""
import sqlite3
from collections.abc import Iterator
from contextlib import contextmanager
from datetime import UTC, datetime

from app.config import settings

SCHEMA = """
create table if not exists users (
    id text primary key, email text not null unique, full_name text not null, password text not null, created_at text not null);
create table if not exists logins (
    token_hash text primary key, user_id text not null references users on delete cascade, expires_at text not null);
create table if not exists sessions (
    id text primary key, user_id text not null references users on delete cascade, title text not null,
    created_at text not null, updated_at text not null);
create table if not exists pairs (
    id text primary key, session_id text not null references sessions on delete cascade, question text not null,
    answer text, question_timestamp text not null, answer_timestamp text, pair_index integer not null, meta text);
create table if not exists saved (
    user_id text primary key references users on delete cascade, preferences text, recommendations text);
create index if not exists sessions_user on sessions (user_id);
create index if not exists pairs_session on pairs (session_id);
"""

_ready: set[str] = set()


def now() -> str:
    return datetime.now(UTC).isoformat()


@contextmanager
def connect() -> Iterator[sqlite3.Connection]:
    """One connection per request; saved when the block ends without an error."""
    settings.data_dir.mkdir(exist_ok=True)
    path = str(settings.data_dir / "app.db")
    connection = sqlite3.connect(path, timeout=10)
    try:
        connection.row_factory = sqlite3.Row
        connection.execute("pragma foreign_keys = on")
        if path not in _ready:
            connection.execute("pragma journal_mode = wal")
            connection.executescript(SCHEMA)
            _ready.add(path)
        with connection:
            yield connection
    finally:
        connection.close()
