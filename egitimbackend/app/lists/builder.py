"""Builds preference lists from the 2026 data. The bands are computed here, never by the model."""
from typing import Any

from pydantic import BaseModel

from app import llm
from app.lists.bands import bands
from app.text import fold
from app.yok import queries

REALISTIC, SAFE = ("Gerçekçi Tercih", 25), ("Güvenli Tercih", 30)
FOUND_LIMIT = 100
RESERVED = ("(kktc uyruklu)", "(m.t.o.k.)", "bakanligi adina)")  # quotas most students cannot choose
NO_PREFERENCE = {"", "tumu", "fark etmez", "her turlu", "her ikisi"}

CAREER = """Öğrencinin kariyer hedefine götüren en fazla 8 Türk üniversite bölümünün YÖK'teki tam adını yaz.
Metin bir kariyer hedefi değilse boş liste ver."""

SITE_NAMES = {
    "Üniversite Adı": "universite_adi", "Fakülte Adı": "fakulte_adi", "Bölüm Adı": "bolum_adi",
    "Taban Puanı": "taban_puani", "Sıralama": "siralama", "İl": "il", "Puan Türü": "puan_turu",
    "Burs Türü": "burs_turu", "Öğretim Dili": "ogretim_dili", "Üniversite Türü": "universite_turu",
}


class Departments(BaseModel):
    departments: list[str]


def _chosen(value: Any) -> list[str]:
    """Any form of a filter as a list. 'Tümü', 'Fark etmez' and the like mean no filter."""
    values = value.split(",") if isinstance(value, str) else value or []
    cleaned = [v.strip() for v in values if v]
    return [] if any(fold(v) in NO_PREFERENCE for v in cleaned) else cleaned


def _open_to_all(rows: list[dict], chosen: list[str]) -> list[dict]:
    """Leaves out reserved quotas, unless the student picked exactly that name."""
    picked = {fold(name) for name in chosen}
    return [r for r in rows if fold(r["bolum_adi"]) in picked or not any(q in fold(r["bolum_adi"]) for q in RESERVED)]


async def _career_departments(career: str) -> list[str]:
    if fold(career) in NO_PREFERENCE:
        return []
    known = queries.departments_for_career(career)
    if known:
        return known
    suggested = (await llm.generate(career, CAREER, schema=Departments)).departments
    return [d for d in suggested if queries.resolve_departments(d)]


def _spread(rows: list[dict], count: int) -> list[dict]:
    """At most `count` rows, evenly spaced, so a long band is shown from its start to its end."""
    if len(rows) <= count:
        return rows
    return [rows[round(i * (len(rows) - 1) / (count - 1))] for i in range(count)]


def _recommendation(row: dict, category: str) -> dict:
    return {
        "university": row["universite_adi"], "department": row["bolum_adi"], "faculty": row["fakulte_adi"] or "",
        "city": row["il"] or "", "ranking": row["siralama_int"], "score_type": row["puan_turu"],
        "min_score": row["taban_puani"] or "", "language": row["ogretim_dili"] or "",
        "scholarship_type": row["burs_turu"] or "", "university_type": row["universite_turu"] or "",
        "category": category,
    }


async def build_list(prefs: dict[str, Any]) -> dict[str, list[dict]]:
    """One list per score type. Also accepts the first version's format with a single rank."""
    score_types = prefs.get("score_types") or [prefs.get("score_type") or "SAY"]
    ranks = prefs.get("score_type_rankings") or {s: prefs.get("ranking") for s in score_types}
    types = ["Vakıf" if fold(t) == "ozel" else t for t in _chosen(prefs.get("university_type"))]
    if fold(prefs.get("university_type")) == "her ikisi":  # the site says "Devlet + Özel": not Cyprus or abroad
        types = ["Devlet", "Vakıf"]
    result: dict[str, list[dict]] = {}
    for score_type, rank in ranks.items():
        result[score_type] = []
        if not rank or int(rank) < 1:
            continue
        chosen = (prefs.get("score_type_departments") or {}).get(score_type) or prefs.get("primary_departments")
        career = (prefs.get("score_type_careers") or {}).get(score_type) or prefs.get("career_goal") or ""
        departments = [*_chosen(chosen), *await _career_departments(career)]
        for (low, high), (category, count) in zip(bands(int(rank)), (REALISTIC, SAFE), strict=True):
            found = queries.find(
                departments=departments, cities=_chosen(prefs.get("cities")), score_types=[score_type],
                scholarships=_chosen(prefs.get("scholarship_types") or prefs.get("scholarship_type")),
                languages=_chosen(prefs.get("languages") or prefs.get("language")), university_types=types,
                min_rank=low, max_rank=high, limit=25_000)
            rows = _spread(_open_to_all(found["programs"], departments), count)
            result[score_type] += [_recommendation(r, category) for r in rows]
    return result


def find_departments(criteria: dict[str, Any]) -> list[dict]:
    """Programs for the 'add department' form, best rank first."""
    departments = _chosen(criteria.get("departments"))
    found = queries.find(
        departments=departments, cities=_chosen(criteria.get("city")),
        scholarships=_chosen(criteria.get("scholarships")), languages=_chosen(criteria.get("languages")),
        score_types=_chosen(criteria.get("score_types")), min_rank=int(criteria.get("min_ranking") or 1),
        max_rank=int(criteria.get("max_ranking") or 0) or None, limit=25_000)
    rows = _open_to_all(found["programs"], departments)[:FOUND_LIMIT]
    return [{shown: row[column] for shown, column in SITE_NAMES.items()} for row in rows]
