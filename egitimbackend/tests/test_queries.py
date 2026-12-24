import pytest

from app.yok.queries import compare_years, departments_for_career, get_program, search_programs
from tests.conftest import ITU, KOC, YTU


def unis(**kw):
    return {r["universite_adi"] for r in search_programs(**kw)["programs"]}


@pytest.mark.parametrize("name", ["İTÜ", "itu", "istanbul teknik", "İstanbul Teknik Üniversitesi"])
def test_turkish_and_short_university_names(db, name):
    assert unis(university=name) == {ITU}


def test_full_name_wins_over_longer_names_that_contain_it(db):
    assert unis(university="istanbul üniversitesi") == {"İSTANBUL ÜNİVERSİTESİ"}
    assert unis(university="ytü") == {YTU}


def test_turkish_city_letters(db):
    assert unis(city="ığdır") == unis(city="IĞDIR") == {"IĞDIR ÜNİVERSİTESİ"}


def test_same_department_returns_every_variant(db):
    result = search_programs(university="koç", department="hukuk")
    assert result["total"] == 3
    assert {r["burs_turu"] for r in result["programs"]} == {"Burslu", "%50 İndirimli", "Ücretli"}


def test_exact_department_does_not_pull_in_other_departments(db):
    names = {r["bolum_adi"] for r in search_programs(department="Hukuk")["programs"]}
    assert names == {"Hukuk"}


def test_department_includes_its_special_quotas(db):
    assert search_programs(university="itü", department="bilgisayar mühendisliği")["total"] == 2


def test_rank_range_is_inclusive_and_sorted_and_skips_unranked(db):
    ranks = [r["siralama_int"] for r in search_programs(min_rank=3100, max_rank=12000)["programs"]]
    assert ranks == [3100, 4141, 9500, 12000]


def test_limit_does_not_hide_the_total(db):
    result = search_programs(limit=2)
    assert (len(result["programs"]), result["total"]) == (2, 11)


def test_english_includes_partly_english_programs(db):
    assert search_programs(language="İngilizce")["total"] == 5
    assert search_programs(language="İngilizce (%30)")["total"] == 3


def test_unknown_university_is_reported_not_ignored(db):
    result = search_programs(university="Hogwarts")
    assert result["total"] == 0 and "Hogwarts" in result["note"]


def test_quotes_in_input_are_harmless(db):
    assert search_programs(department="x' OR 1=1 --")["total"] == 0


def test_get_program_explains_conditions(db):
    assert get_program("105510001")["kosullar"] == ["Zorunlu hazırlık"]


def test_unfilled_program_has_no_rank(db):
    p = get_program("UNFILLED")
    assert p["siralama_int"] is None and p["siralama"] is None


def test_unknown_program_returns_none(db):
    assert get_program("000") is None


def test_compare_years_follows_changed_program_codes(db):
    assert [(r["yil"], r["siralama"]) for r in compare_years("105510001")] == [(2025, "2.900"), (2026, "3.100")]
    assert [(r["yil"], r["siralama"]) for r in compare_years("112610001")] == [(2025, "9.100"), (2026, "9.500")]


def test_career_sentence_finds_departments(db):
    assert departments_for_career("Yazılım geliştirici olmak istiyorum") == ["Bilgisayar Mühendisliği", "Yazılım Mühendisliği"]
    assert departments_for_career("balerin") == []


def test_filler_words_do_not_match_a_career(db):
    assert departments_for_career("doktor olmak istiyorum") == []


@pytest.mark.parametrize("asked", ["Hogwarts Üniversitesi", "Oxford Üniversitesi", "Zirve Üniversitesi",
                                   "Yıldırım Teknik Üniversitesi", "İTÜ Bilim Üniversitesi"])
def test_a_university_we_do_not_have_is_never_replaced_by_another(db, asked):
    result = search_programs(university=asked)
    assert result["total"] == 0 and asked in result["note"]


@pytest.mark.parametrize("asked", ["Oyun Mühendisliği", "Astroloji", "Resim Öğretmenliği", "Tarih Ekonomisi"])
def test_a_department_we_do_not_have_is_never_replaced_by_another(db, asked):
    assert search_programs(department=asked)["total"] == 0


def test_a_typo_gets_a_suggestion_instead_of_a_silent_replacement(db):
    result = search_programs(university="yıldzı teknik", department="bilgisayr mühendisliği")
    assert result["total"] == 0
    assert "yildiz teknik universitesi" in result["note"] and "bilgisayar muhendisligi" in result["note"]


def test_abbreviation_with_the_word_university_still_works(db):
    assert unis(university="İTÜ Üniversitesi") == {ITU}
