"""Copies the YÖK Atlas tables into one local SQLite file.

Run with: uv run python -m app.yok.importer
The source project is only ever read, and only the tables listed below.
"""
import json
import os
import re
import sqlite3
import time
from collections.abc import Callable
from pathlib import Path

import httpx

from app.config import settings
from app.text import fold

PROGRAM_TABLES = ["2024_YOK_ATLAS_VERILERI", "2025_YOK_ATLAS_VERILERI", "2026_YOK_ATLAS_VERILERI"]
ORDER_BY = {**{t: "id" for t in PROGRAM_TABLES},
            "YOK_ATLAS_KOSULLARI": "yil,kod",
            "meslek_bolum": "meslek_id,bolum_adi,ogretim_duzeyi"}
LOCAL_NAMES = {"YOK_ATLAS_KOSULLARI": "kosullar", "meslek_bolum": "meslek_bolum"}
PAGE = 1000

Row = dict[str, object]


def parse_rank(value: object) -> int | None:
    digits = str(value or "").strip().replace(".", "")
    return int(digits) if digits.isdigit() else None


def parse_score(value: object) -> float | None:
    text = str(value or "").strip()
    if not re.fullmatch(r"\d[\d.]*(,\d+)?", text):
        return None
    return float(text.replace(".", "").replace(",", "."))


def repair_damaged_text(rows: list[Row]) -> None:
    """A few source cells contain U+FFFD where a letter was lost.

    Fill them in when exactly one intact value in the same column fits.
    """
    damaged = [(row, key) for row in rows for key, value in row.items()
               if isinstance(value, str) and "\ufffd" in value]
    for row, key in damaged:
        parts = re.split("\ufffd+", row[key])
        pattern = re.compile(".".join(re.escape(p) for p in parts))
        intact = {r.get(key) for r in rows if isinstance(r.get(key), str) and "\ufffd" not in r[key]}
        matches = [v for v in intact if pattern.fullmatch(v)]
        if len(matches) == 1:
            row[key] = matches[0]


def _with_search_columns(row: Row) -> Row:
    return {
        **row,
        "siralama_int": parse_rank(row.get("siralama")),
        "taban_puani_num": parse_score(row.get("taban_puani")),
        "uni_fold": fold(row.get("universite_adi")),
        "bolum_fold": fold(row.get("bolum_adi")),
        "il_fold": fold(row.get("il")),
    }


def _sql_value(value: object) -> object:
    return json.dumps(value, ensure_ascii=False) if isinstance(value, (list, dict)) else value


def _write_table(con: sqlite3.Connection, name: str, rows: list[Row]) -> None:
    columns = list(dict.fromkeys(key for row in rows for key in row))
    quoted = ", ".join(f'"{c}"' for c in columns)
    con.execute(f'create table "{name}" ({quoted})')
    con.executemany(
        f'insert into "{name}" ({quoted}) values ({", ".join("?" * len(columns))})',
        ([_sql_value(row.get(c)) for c in columns] for row in rows),
    )


def build(db_path: Path, tables: dict[str, list[Row]]) -> None:
    """Write a new database, replacing the old one only when everything succeeded."""
    source = [dict(r) for name in PROGRAM_TABLES for r in tables.get(name, [])]
    if not source:
        raise ValueError("No programs to import")
    repair_damaged_text(source)
    programs = [_with_search_columns(r) for r in source]
    temp = Path(f"{db_path}.new")
    temp.unlink(missing_ok=True)
    con = sqlite3.connect(temp)
    try:
        with con:
            _write_table(con, "programs", programs)
            con.execute("create index idx_program on programs (program_id, yil)")
            con.execute("create index idx_rank on programs (yil, puan_turu, siralama_int)")
            con.execute("create index idx_uni on programs (yil, uni_fold)")
            for source, local in LOCAL_NAMES.items():
                if tables.get(source):
                    _write_table(con, local, tables[source])
    finally:
        con.close()
    os.replace(temp, db_path)


def fetch_all(table: str, order: str, get: Callable[[str, str, int, int], list[Row]]) -> list[Row]:
    rows: list[Row] = []
    while True:
        page = get(table, order, len(rows), PAGE)
        rows += page
        if len(page) < PAGE:
            return rows


def _http_get(client: httpx.Client) -> Callable[[str, str, int, int], list[Row]]:
    def get(table: str, order: str, offset: int, limit: int) -> list[Row]:
        for attempt in range(4):
            try:
                r = client.get(f"/rest/v1/{table}", params={
                    "select": "*", "order": order, "offset": offset, "limit": limit})
                if r.status_code == 416:  # asked for a page past the end
                    return []
                r.raise_for_status()
                return r.json()
            except httpx.HTTPError:
                if attempt == 3:
                    raise
                time.sleep(2 ** attempt)
        raise AssertionError("unreachable")
    return get


def main() -> None:
    if not (settings.yok_supabase_url and settings.yok_supabase_key):
        raise SystemExit("Set YOK_SUPABASE_URL and YOK_SUPABASE_KEY in egitimbackend/.env")
    key = settings.yok_supabase_key
    tables = {}
    with httpx.Client(base_url=settings.yok_supabase_url, timeout=60,
                      headers={"apikey": key, "Authorization": f"Bearer {key}"}) as client:
        for table, order in ORDER_BY.items():
            tables[table] = fetch_all(table, order, _http_get(client))
            print(f"{table}: {len(tables[table])}", flush=True)
    settings.data_dir.mkdir(exist_ok=True)
    build(settings.data_dir / "yok.db", tables)
    print("Wrote", settings.data_dir / "yok.db")


if __name__ == "__main__":
    main()
