import sqlite3

import pytest

from app.yok.importer import build, fetch_all, parse_rank, parse_score, repair_damaged_text

ROW = {
    "id": 1, "program_id": "103110275", "universite_adi": "DOKUZ EYLÜL ÜNİVERSİTESİ",
    "fakulte_adi": "Edebiyat Fakültesi", "bolum_adi": "Tarih", "puan_turu": "SÖZ", "yil": 2026,
    "ogretim_duzeyi": "Lisans", "taban_puani": "380,51375", "siralama": "31.961",
    "burs_turu": "Ücretsiz", "ogretim_dili": "Türkçe", "universite_turu": "Devlet",
    "il": "İzmir", "ilce": "Buca", "tyc": False,
}


def test_parse_numbers():
    assert parse_rank("31.961") == 31961
    assert parse_rank("1.234.567") == 1234567
    assert parse_score("380,51375") == 380.51375


@pytest.mark.parametrize("empty", [None, "", "Dolmadı", "Dolmadı.", "--"])
def test_missing_numbers_are_none_not_zero(empty):
    assert parse_rank(empty) is None
    assert parse_score(empty) is None


def test_build_keeps_original_text_and_empty_rank(tmp_path):
    db = tmp_path / "yok.db"
    unfilled = {**ROW, "id": 2, "program_id": "2", "siralama": None, "taban_puani": None}
    build(db, {
        "2026_YOK_ATLAS_VERILERI": [ROW, unfilled],
        "YOK_ATLAS_KOSULLARI": [{"yil": 2026, "kod": "21", "metin": "Uzun", "kisa_ozet": "Kısa"}],
        "meslek_bolum": [{"meslek_id": "yazilim-gelistirici", "bolum_adi": "Yazılım Mühendisliği",
                          "varyantlar": ["A", "B"], "puan_turu": ["SAY"]}],
    })
    con = sqlite3.connect(db)
    rows = con.execute("select siralama, siralama_int, taban_puani_num, uni_fold, bolum_fold, il_fold "
                       "from programs order by id").fetchall()
    assert rows[0] == ("31.961", 31961, 380.51375, "dokuz eylul universitesi", "tarih", "izmir")
    assert rows[1][:3] == (None, None, None)
    assert con.execute("select kisa_ozet from kosullar where kod='21'").fetchone() == ("Kısa",)
    assert con.execute("select puan_turu from meslek_bolum").fetchone() == ('["SAY"]',)
    con.close()


def test_failed_build_keeps_the_old_database(tmp_path):
    db = tmp_path / "yok.db"
    build(db, {"2026_YOK_ATLAS_VERILERI": [ROW]})
    with pytest.raises(ValueError):
        build(db, {"2026_YOK_ATLAS_VERILERI": []})
    con = sqlite3.connect(db)
    assert con.execute("select count(*) from programs").fetchone() == (1,)
    con.close()


def test_fetch_all_reads_every_page():
    data = [{"id": i} for i in range(2500)]
    pages = []

    def get(table, order, offset, limit):
        pages.append(offset)
        return data[offset:offset + limit]

    assert fetch_all("t", "id", get) == data
    assert pages == [0, 1000, 2000]


def test_damaged_letters_are_repaired_from_other_rows():
    rows = [{"d": "Türkçe"}, {"d": "T\ufffd\ufffdrkçe"}, {"d": "X\ufffd\ufffdY"}, {"d": None}]
    repair_damaged_text(rows)
    assert [r["d"] for r in rows] == ["Türkçe", "Türkçe", "X\ufffd\ufffdY", None]
