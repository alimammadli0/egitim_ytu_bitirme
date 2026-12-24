"""Read-only questions about the local YÖK Atlas database.

All matching goes through text.fold, so Turkish letters and case never matter.
"""
import re
import sqlite3
from difflib import get_close_matches
from functools import lru_cache

from app.config import settings
from app.text import fold

DEFAULT_YEAR = 2026

# Short names whose initials are ambiguous, or that are not initials at all.
UNIVERSITY_ALIASES = {
    "itu": "istanbul teknik universitesi", "ktu": "karadeniz teknik universitesi",
    "iu": "istanbul universitesi", "hu": "hacettepe universitesi", "au": "ankara universitesi",
    "gu": "gazi universitesi", "metu": "orta dogu teknik universitesi", "ege": "ege universitesi",
    "boun": "bogazici universitesi", "bogazici": "bogazici universitesi", "deu": "dokuz eylul universitesi",
    "bau": "bahcesehir universitesi", "iku": "istanbul kultur universitesi",
    "iuc": "istanbul universitesi-cerrahpasa", "cerrahpasa": "istanbul universitesi-cerrahpasa",
    "sau": "sakarya universitesi", "cu": "cukurova universitesi", "ozu": "ozyegin universitesi",
    "etu": "tobb ekonomi ve teknoloji universitesi", "estu": "eskisehir teknik universitesi",
    "esogu": "eskisehir osmangazi universitesi", "tedu": "ted universitesi",
    "ksu": "kahramanmaras sutcu imam universitesi", "ohu": "nigde omer halisdemir universitesi",
    "hacettepe": "hacettepe universitesi", "ytu": "yildiz teknik universitesi",
}
DEPARTMENT_ALIASES = {
    "ybs": "yonetim bilisim sistemleri", "pdr": "rehberlik ve psikolojik danismanlik",
    "ctf": "tip", "bilgisayar muh": "bilgisayar muhendisligi",
}

SUMMARY_COLUMNS = [
    "program_id", "universite_adi", "fakulte_adi", "bolum_adi", "ogretim_duzeyi", "puan_turu", "yil",
    "siralama", "siralama_int", "taban_puani", "toplam_kontenjan", "toplam_yerlesen", "burs_turu",
    "ogretim_dili", "ogretim_turu", "universite_turu", "il",
]

FILTER_COLUMNS = {"uni_fold", "bolum_fold", "il_fold", "ogretim_dili", "puan_turu", "burs_turu",
                  "universite_turu", "ogretim_duzeyi"}


def _rows(sql: str, args: list | tuple = ()) -> list[dict]:
    path = settings.data_dir / "yok.db"
    if not path.exists():
        raise RuntimeError("data/yok.db is missing. Run: uv run python -m app.yok.importer")
    con = sqlite3.connect(f"{path.as_uri()}?mode=ro", uri=True)
    try:
        con.row_factory = sqlite3.Row
        return [dict(r) for r in con.execute(sql, args)]
    finally:
        con.close()


@lru_cache
def _distinct(column: str, year: int) -> list[str]:
    if column not in FILTER_COLUMNS:
        raise ValueError(column)
    return [r["v"] for r in _rows(
        f"select distinct {column} v from programs where yil = ? and {column} is not null", [year])]


@lru_cache
def _careers() -> list[dict]:
    return _rows("select meslek_id, bolum_adi, yakin_yol from meslek_bolum")


def clear_cache() -> None:
    _distinct.cache_clear()
    _careers.cache_clear()


def _base(name: str) -> str:
    """The name without notes in brackets: 'hukuk (uolp-koln)' -> 'hukuk'."""
    return re.sub(r"\s*\(.*\)", "", name).strip()


def _initials(name: str) -> str:
    return "".join(word[0] for word in re.split(r"[\s-]+", _base(name)) if word)


def _containing(query: str, names: list[str]) -> list[str]:
    words = query.split()
    return [n for n in names if all(any(part.startswith(w) for part in re.split(r"[\s()-]+", n)) for w in words)]


def resolve_universities(query: str, year: int = DEFAULT_YEAR) -> list[str]:
    names = _distinct("uni_fold", year)
    q = fold(query)
    q = UNIVERSITY_ALIASES.get(q, q)
    exact = [n for n in names if n == q or _base(n) in (q, f"{q} universitesi")]
    if exact:
        return exact
    initials = [n for n in names if _initials(n) == q]
    if len(initials) == 1:
        return initials
    # "ytu davutpasa" or "itu universitesi": let the short name decide
    for word in q.split():
        alias = UNIVERSITY_ALIASES.get(word)
        if alias in names:
            return [alias]
    return _containing(q, names) or get_close_matches(q, names, n=1, cutoff=0.8)


def resolve_departments(query: str, year: int = DEFAULT_YEAR) -> list[str]:
    names = _distinct("bolum_fold", year)
    q = fold(query)
    q = DEPARTMENT_ALIASES.get(q, q)
    if not q:
        return []
    if "(" in q and q in names:
        return [q]
    exact = [n for n in names if _base(n) == _base(q)]
    if exact:
        return exact
    return _containing(q, names) or [
        n for close in get_close_matches(q, [_base(n) for n in names], n=1, cutoff=0.8)
        for n in names if _base(n) == close]


def _resolve_values(column: str, query: str, year: int) -> list[str]:
    """Exact values; 'İngilizce' also covers 'İngilizce (%30)'."""
    q = fold(query)
    return [v for v in _distinct(column, year) if q in (fold(v), _base(fold(v)))]


def find(
    *, universities: list[str] | None = None, departments: list[str] | None = None,
    cities: list[str] | None = None, score_types: list[str] | None = None,
    scholarships: list[str] | None = None, languages: list[str] | None = None,
    university_types: list[str] | None = None, levels: list[str] | None = None,
    min_rank: int | None = None, max_rank: int | None = None,
    year: int = DEFAULT_YEAR, limit: int = 20,
) -> dict:
    """Search with several values per filter. Names that match nothing are listed in 'unknown'."""
    where, args, unknown = ["yil = ?"], [year], []
    filters = {
        "uni_fold": universities, "bolum_fold": departments, "il_fold": cities, "puan_turu": score_types,
        "burs_turu": scholarships, "ogretim_dili": languages, "universite_turu": university_types,
        "ogretim_duzeyi": levels,
    }
    for column, wanted in filters.items():
        if not wanted:
            continue
        values: set[str] = set()
        for name in wanted:
            if column == "uni_fold":
                found = resolve_universities(name, year)
            elif column == "bolum_fold":
                found = resolve_departments(name, year)
            else:
                found = _resolve_values(column, name, year)
            values.update(found)
            if not found:
                unknown.append(name)
        where.append(f"{column} in ({', '.join('?' * len(values))})")
        args += sorted(values)
    if min_rank is not None:
        where.append("siralama_int >= ?")
        args.append(min_rank)
    if max_rank is not None:
        where.append("siralama_int <= ?")
        args.append(max_rank)

    condition = " and ".join(where)
    total = _rows(f"select count(*) n from programs where {condition}", args)[0]["n"]
    programs = _rows(
        f"select {', '.join(SUMMARY_COLUMNS)} from programs where {condition} "
        "order by siralama_int is null, siralama_int, program_id limit ?", [*args, limit])
    return {"total": total, "programs": programs, "unknown": unknown}


def search_programs(
    university: str | None = None, department: str | None = None, city: str | None = None,
    score_type: str | None = None, scholarship: str | None = None, language: str | None = None,
    university_type: str | None = None, level: str | None = None,
    min_rank: int | None = None, max_rank: int | None = None,
    year: int = DEFAULT_YEAR, limit: int = 20,
) -> dict:
    def one(value: str | None) -> list[str] | None:
        return [value] if value else None

    result = find(
        universities=one(university), departments=one(department), cities=one(city),
        score_types=one(score_type), scholarships=one(scholarship), languages=one(language),
        university_types=one(university_type), levels=one(level),
        min_rank=min_rank, max_rank=max_rank, year=year, limit=max(1, min(limit, 50)))
    unknown = result.pop("unknown")
    if unknown:
        result["note"] = "Veritabanında bulunamadı: " + ", ".join(unknown)
    return result


def get_program(program_id: str, year: int = DEFAULT_YEAR) -> dict | None:
    rows = _rows("select * from programs where program_id = ? and yil = ?", [program_id, year])
    if not rows:
        return None
    program = {k: v for k, v in rows[0].items() if k not in {"id", "uni_fold", "bolum_fold", "il_fold"}}
    codes = [c.strip() for c in (program.pop("kosul_kodlari") or "").split(",") if c.strip()]
    texts = {r["kod"]: r["kisa_ozet"] or r["metin"] for r in _rows("select * from kosullar where yil = ?", [year])}
    program["kosullar"] = [texts[c] for c in codes if c in texts]
    return program


def compare_years(program_id: str) -> list[dict]:
    """The same program in every year we have, oldest first."""
    codes = {program_id}
    for _ in range(3):  # a code can change more than once
        marks = ", ".join("?" * len(codes))
        linked = _rows(f"select program_id, eski_program_id from programs "
                       f"where program_id in ({marks}) or eski_program_id in ({marks})", [*codes, *codes])
        # some old codes in the source are cut short; real ones have nine digits
        codes |= {c for r in linked for c in r.values() if c and len(c) == 9}
    marks = ", ".join("?" * len(codes))
    return _rows(
        "select yil, program_id, universite_adi, bolum_adi, siralama, siralama_int, taban_puani, "
        f"toplam_kontenjan, toplam_yerlesen from programs where program_id in ({marks}) order by yil", list(codes))


def departments_for_career(career: str) -> list[str]:
    """Departments that lead to a career written in the student's own words."""
    said = fold(career).split()

    def mentioned(word: str) -> bool:
        if len(word) < 4:
            return word in said
        stem = word[:max(4, len(word) - 2)]
        return any(w.startswith(stem) for w in said)

    scores: dict[str, float] = {}
    for career_id in {r["meslek_id"] for r in _careers()}:
        words = career_id.split("-")
        hits = sum(mentioned(w) for w in words)
        if hits and mentioned(words[0]):
            scores[career_id] = hits / len(words)
    if not scores:
        return []
    best = max(scores.values())
    return sorted({r["bolum_adi"] for r in _careers() if scores.get(r["meslek_id"]) == best and not r["yakin_yol"]})
