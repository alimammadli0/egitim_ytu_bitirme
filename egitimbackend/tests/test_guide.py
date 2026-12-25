from fastapi.testclient import TestClient

from tests.conftest import ITU, KOC, YTU


def get(path, **params):
    from app.main import app
    return TestClient(app).get(path, params=params)


def test_every_2026_university_is_listed_with_city_and_type(db):
    listed = {u["name"]: u for u in get("/api/universities").json()}
    assert set(listed) >= {ITU, YTU, KOC, "IĞDIR ÜNİVERSİTESİ"}
    assert listed["IĞDIR ÜNİVERSİTESİ"] == {"name": "IĞDIR ÜNİVERSİTESİ", "city": "Iğdır", "type": "Devlet"}
    assert listed[KOC]["type"] == "Vakıf"


def test_programs_are_the_2026_ones_with_their_older_codes(db):
    rows = {p["program_id"]: p for p in get("/api/universities/programs", name=YTU).json()}
    assert set(rows) == {"112610001", "112610002"}
    assert rows["112610001"]["siralama"] == "9.500" and rows["112610001"]["toplam_kontenjan"] == 60
    assert sorted(rows["112610001"]["codes"]) == ["112610001", "112699999"]
    assert rows["112610002"]["codes"] == ["112610002"]


def test_only_the_exact_university_is_answered(db):
    assert get("/api/universities/programs", name="YILDIZ").json() == []
