"""Puts a finished list in the order the student wants. The model only orders; it cannot add, drop or change a program."""
import json
from typing import Any

from pydantic import BaseModel

from app import llm

SYSTEM = """Öğrencinin üniversite tercih listesini istek sırasına koy.
YKS'de öğrenci, listesinde yerleşebildiği İLK programa yerleşir. Bu yüzden öğrencinin en çok istediği program en üstte olmalı.

Ölçütler, önem sırasıyla:
1. Bölüm: öğrencinin yazdığı bölümler, yazdığı sırayla. Diğer bölümler kariyer hedefine yakınlığına göre sonra gelir.
2. Şehir: öğrencinin yazdığı sıra.
3. Öğretim dili, burs ve üniversite türü: öğrencinin yazdığı sıra.
4. Hepsi eşitse küçük sıralama numarası (daha çok istenen program) önce gelir.
Öğrencinin belirtmediği bir ölçütü atla, tahmin yürütme.
order alanına bütün satır numaralarını yeni sırayla, her birini tam bir kez yaz."""

SHOWN = ("department", "university", "city", "language", "scholarship_type", "university_type", "score_type", "ranking")


class Order(BaseModel):
    order: list[int]


async def by_preference(rows: list[dict[str, Any]], preferences: dict[str, Any] | None) -> list[dict[str, Any]]:
    """The same rows, each with its place in `preference_order`. Rows the model leaves out follow by rank."""
    by_rank = sorted(range(len(rows)), key=lambda i: rows[i].get("ranking") or float("inf"))
    chosen: list[int] = []
    if preferences and len(rows) > 1:
        lines = "\n".join(f"{i}. " + " | ".join(str(row.get(k) or "-") for k in SHOWN) for i, row in enumerate(rows, 1))
        prompt = (f"Öğrencinin tercihleri:\n{json.dumps(preferences, ensure_ascii=False)}\n\n"
                  f"Liste ({len(rows)} satır):\n{lines}")
        chosen = [n - 1 for n in (await llm.generate(prompt, SYSTEM, schema=Order)).order if 1 <= n <= len(rows)]
    place = {i: at for at, i in enumerate(dict.fromkeys([*chosen, *by_rank]))}
    return [row | {"preference_order": place[i]} for i, row in enumerate(rows)]
