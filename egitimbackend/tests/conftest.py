import pytest

from app.config import settings
from app.yok import queries
from app.yok.importer import build


def program(pid, uni, dept, rank, **extra):
    row = {
        "id": int(pid) if pid.isdigit() else abs(hash(pid)) % 10**6, "program_id": pid,
        "universite_adi": uni, "fakulte_adi": "Fakülte", "bolum_adi": dept, "puan_turu": "SAY",
        "yil": 2026, "ogretim_duzeyi": "Lisans", "toplam_kontenjan": 60, "toplam_yerlesen": 60,
        "genel_kontenjan": 58, "okul_birincisi_kontenjani": 2, "kontenjan_34_yas_ustu_kadin": 0,
        "kontenjan_sehit_gazi": 0, "kontenjan_deprem": 0, "yerlesme_orani": 100.0,
        "taban_puani": "500,12345" if rank else None, "siralama": rank, "burs_turu": "Ücretsiz",
        "ogretim_dili": "Türkçe", "ogretim_turu": "Örgün Öğretim", "ogretim_suresi": "4 Yıl",
        "universite_turu": "Devlet", "il": "İstanbul", "ilce": None, "kosul_kodlari": None,
        "eski_program_id": None,
    }
    return {**row, **extra}


ITU, YTU, KOC = "İSTANBUL TEKNİK ÜNİVERSİTESİ", "YILDIZ TEKNİK ÜNİVERSİTESİ", "KOÇ ÜNİVERSİTESİ"
PRIVATE = {"universite_turu": "Vakıf", "puan_turu": "EA", "ogretim_dili": "İngilizce (%30)"}

ROWS_2026 = [
    program("105510001", ITU, "Bilgisayar Mühendisliği", "3.100", kosul_kodlari="21,99", ogretim_dili="İngilizce"),
    program("105510002", ITU, "Bilgisayar Mühendisliği (KKTC Uyruklu)", None),
    program("112610001", YTU, "Bilgisayar Mühendisliği", "9.500"),
    program("112610002", YTU, "Bilgisayar Mühendisliği", "14.200", ogretim_dili="İngilizce"),
    program("203910001", KOC, "Hukuk", "105", burs_turu="Burslu", **PRIVATE),
    program("203910002", KOC, "Hukuk", "4.141", burs_turu="%50 İndirimli", **PRIVATE),
    program("203910003", KOC, "Hukuk", None, burs_turu="Ücretli", **PRIVATE),
    program("204010001", "İSTANBUL ÜNİVERSİTESİ", "Hukuk", "12.000", puan_turu="EA"),
    program("204010002", "İSTANBUL ÜNİVERSİTESİ", "Hukuk Büro Yönetimi", "900.000", puan_turu="TYT",
            ogretim_duzeyi="Önlisans"),
    program("106010001", "IĞDIR ÜNİVERSİTESİ", "Tarım Ekonomisi", "290.000", il="Iğdır"),
    program("UNFILLED", "IĞDIR ÜNİVERSİTESİ", "Peyzaj Mimarlığı", None, il="Iğdır"),
]
ROWS_2025 = [
    program("105510001", ITU, "Bilgisayar Mühendisliği", "2.900", yil=2025),
    program("112699999", YTU, "Bilgisayar Mühendisliği", "9.100", yil=2025),
]
ROWS_2026[2]["eski_program_id"] = "112699999"

TABLES = {
    "2025_YOK_ATLAS_VERILERI": ROWS_2025,
    "2026_YOK_ATLAS_VERILERI": ROWS_2026,
    "YOK_ATLAS_KOSULLARI": [{"yil": 2026, "kod": "21", "metin": "Hazırlık sınıfı zorunludur.", "kisa_ozet": "Zorunlu hazırlık"}],
    "meslek_bolum": [
        {"meslek_id": "yazilim-gelistirici", "bolum_adi": "Yazılım Mühendisliği", "ogretim_duzeyi": "Lisans", "yakin_yol": False},
        {"meslek_id": "yazilim-gelistirici", "bolum_adi": "Bilgisayar Mühendisliği", "ogretim_duzeyi": "Lisans", "yakin_yol": False},
        {"meslek_id": "is-makinesi-operatoru", "bolum_adi": "İş Makineleri Operatörlüğü", "ogretim_duzeyi": "Önlisans", "yakin_yol": False},
        {"meslek_id": "adalet-memuru", "bolum_adi": "Adalet", "ogretim_duzeyi": "Önlisans", "yakin_yol": False},
    ],
}


@pytest.fixture
def db(tmp_path, monkeypatch):
    monkeypatch.setattr(settings, "data_dir", tmp_path)
    queries.clear_cache()
    build(tmp_path / "yok.db", TABLES)
    yield tmp_path / "yok.db"
    queries.clear_cache()
