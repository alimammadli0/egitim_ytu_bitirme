import json

import pytest

from app import llm
from app.lists import builder
from app.yok import queries
from app.yok.importer import build
from tests.conftest import TABLES, program

FIELDS = {"university", "department", "faculty", "city", "ranking", "score_type", "min_score", "language",
          "scholarship_type", "university_type", "category"}


def prefs(rank=1_000, **extra):
    return {"score_types": ["SAY"], "score_type_rankings": {"SAY": rank}, "score_type_departments": {},
            "score_type_careers": {}, "university_type": "Her İkisi", "scholarship_types": [], "cities": [],
            "languages": []} | extra


@pytest.fixture
def many(db):
    """300 programs for each of SAY and EA, ranks 1,000 to 300,000."""
    rows = [program(f"9{kind}{i:07}", "X ÜNİVERSİTESİ", "Bölüm", f"{i * 1000:,}".replace(",", "."),
                    puan_turu=name, universite_turu=("Devlet", "Vakıf")[i % 2])
            for kind, name in enumerate(("SAY", "EA")) for i in range(1, 301)]
    build(db, TABLES | {"2026_YOK_ATLAS_VERILERI": rows})
    queries.clear_cache()


@pytest.mark.parametrize("rank", [1_000, 20_000, 40_000, 100_000, 200_000])
async def test_no_row_is_better_than_the_student(many, rank):
    rows = (await builder.build_list(prefs(rank)))["SAY"]
    assert rows and all(r["ranking"] >= rank for r in rows)
    categories = [r["category"] for r in rows]
    assert 0 < categories.count("Gerçekçi Tercih") <= 25 and 0 < categories.count("Güvenli Tercih") <= 30
    assert [r["ranking"] for r in rows] == sorted(r["ranking"] for r in rows)
    assert all(set(r) == FIELDS and isinstance(r["min_score"], str) for r in rows)


async def test_a_full_band_is_covered_from_start_to_end(many):
    safe = [r["ranking"] for r in (await builder.build_list(prefs(200_000)))["SAY"] if r["category"] == "Güvenli Tercih"]
    assert len(safe) == 30 and safe[0] == 231_000 and safe[-1] == 280_000


async def test_private_means_foundation_universities(many):
    rows = (await builder.build_list(prefs(100_000, university_type="Özel")))["SAY"]
    assert {r["university_type"] for r in rows} == {"Vakıf"}


@pytest.mark.parametrize("both", ["Her İkisi", "Her Ikisi", ""])
async def test_both_and_empty_filters_do_not_filter(many, both):
    rows = (await builder.build_list(prefs(100_000, university_type=both)))["SAY"]
    assert {r["university_type"] for r in rows} == {"Devlet", "Vakıf"}


async def test_two_score_types_give_two_lists(many):
    result = await builder.build_list(prefs(score_types=["SAY", "EA"], score_type_rankings={"SAY": 1000, "EA": 50_000}))
    assert list(result) == ["SAY", "EA"]
    assert {r["score_type"] for r in result["EA"]} == {"EA"} and min(r["ranking"] for r in result["EA"]) == 50_000


async def test_old_preference_format_still_works(many):
    result = await builder.build_list({"score_type": "SAY", "ranking": 1000, "language": "Fark etmez",
                                       "scholarship_type": "Tümü", "university_type": "Her Ikisi"})
    assert result["SAY"][0]["ranking"] == 1000


async def test_chosen_departments_and_career_are_combined(db):
    both = {"score_type_departments": {"SAY": ["Tarım Ekonomisi"]},
            "score_type_careers": {"SAY": "yazılım geliştirici olmak istiyorum"}}
    near_top, near_bottom = [(await builder.build_list(prefs(rank, **both)))["SAY"] for rank in (3_000, 250_000)]
    assert {r["department"] for r in near_top} == {"Bilgisayar Mühendisliği"}
    assert {r["department"] for r in near_bottom} == {"Tarım Ekonomisi"}


async def test_unknown_career_is_translated_by_the_model(db, monkeypatch):
    asked = []

    async def generate(prompt, system=None, schema=None):
        asked.append(prompt)
        return schema(departments=["Bilgisayar Mühendisliği", "Uydurma Bölüm"])

    monkeypatch.setattr(llm, "generate", generate)
    result = await builder.build_list(prefs(3_000, score_type_careers={"SAY": "kod yazmak"}))
    assert asked and {r["department"] for r in result["SAY"]} == {"Bilgisayar Mühendisliği"}


def criteria(**extra):
    return {"departments": [], "city": "", "scholarships": [], "languages": [], "score_types": [],
            "min_ranking": 0, "max_ranking": 0} | extra


def test_find_departments_uses_the_names_the_site_reads(db):
    rows = builder.find_departments(criteria(departments=["bilgisayar mühendisliği"], score_types=["SAY"],
                                             languages=["İngilizce"], min_ranking=1, max_ranking=20_000))
    assert [(r["Üniversite Adı"], r["Sıralama"]) for r in rows] == [
        ("İSTANBUL TEKNİK ÜNİVERSİTESİ", "3.100"), ("YILDIZ TEKNİK ÜNİVERSİTESİ", "14.200")]
    assert set(rows[0]) == {"Üniversite Adı", "Fakülte Adı", "Bölüm Adı", "Taban Puanı", "Sıralama", "İl", "Puan Türü",
                            "Burs Türü", "Öğretim Dili", "Üniversite Türü"}


def test_find_departments_without_ranks_and_with_several_cities(db):
    rows = builder.find_departments(criteria(city="Iğdır, İstanbul", departments=["Tarım Ekonomisi", "Hukuk"]))
    assert {r["İl"] for r in rows} == {"Iğdır", "İstanbul"}
    assert json.dumps(rows)
    assert all(r["Sıralama"] for r in rows)  # programs nobody entered have no rank to show
