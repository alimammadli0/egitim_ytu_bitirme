import json

import numpy as np
import pytest

from app import llm
from app.agents import campus_agent
from app.campus import index
from app.config import settings
from app.universities import mentioned


def dorm(n):
    return {"yurt_adi": f"Yurt {n}", "yurt_turu": "KYK", "yurt_cinsiyeti": "Kız", "yurt_adresi": "Adres",
            "yurt_ozellikleri": ["Yemek"]}


@pytest.fixture
def campus(tmp_path, monkeypatch):
    (tmp_path / "uni_bilgi.json").write_text(json.dumps({
        "YILDIZ TEKNİK ÜNİVERSİTESİ": {"kampusler": [{"isim": "DAVUTPAŞA", "adres": "Esenler", "durum": "Aktif"}],
                                       "imkanlar": "Kütüphane", "web_sitesi": "http://ytu"},
        "ANKARA ÜNİVERSİTESİ": {"kampusler": [], "imkanlar": "Havuz", "web_sitesi": "http://ank"}}), "utf-8")
    no_address = {k: v for k, v in dorm(22).items() if k != "yurt_adresi"}  # six real dorms are like this
    (tmp_path / "yurt_bilgileri.json").write_text(json.dumps([
        {"universite_adi": "Yıldız Teknik Üniversitesi", "yurtlar": [dorm(i) for i in range(22)] + [no_address]}]), "utf-8")
    monkeypatch.setattr(index, "SOURCES", tmp_path)
    monkeypatch.setattr(settings, "data_dir", tmp_path)

    async def embed(texts, task="RETRIEVAL_DOCUMENT"):
        rows = np.array([[("havuz" in t.lower()) + 0.01, ("yurt" in t.lower()) + 0.01] for t in texts], dtype=np.float32)
        return rows / np.linalg.norm(rows, axis=1, keepdims=True)

    monkeypatch.setattr(llm, "embed", embed)
    index.clear_cache()
    yield
    index.clear_cache()


def test_passages_are_small_complete_and_name_their_university(campus):
    passages = index.make_passages()
    dorms = [p for p in passages if p.kind == "yurt"]
    assert [p.text.count("Yurt ") for p in dorms] == [10, 10, 3]
    assert all("YILDIZ TEKNİK ÜNİVERSİTESİ" in p.text for p in dorms)  # one spelling for both files
    assert any("DAVUTPAŞA" in p.text and "Esenler" in p.text for p in passages)


async def test_interrupted_build_continues_where_it_stopped(campus, monkeypatch):
    embed, sent = llm.embed, []

    async def limited(texts, task="RETRIEVAL_DOCUMENT"):
        if len(sent) == 2:
            raise RuntimeError("quota")
        sent.append(texts)
        return await embed(texts)

    monkeypatch.setattr(index, "BATCH_CHARACTERS", 1)  # one passage per batch
    monkeypatch.setattr(llm, "embed", limited)
    with pytest.raises(RuntimeError):
        await index.build()
    monkeypatch.setattr(llm, "embed", embed)
    left = []
    monkeypatch.setattr(llm, "embed", lambda texts, **k: left.append(texts) or embed(texts, **k))
    assert await index.build() == 5
    assert len(left) == 3 and not {t for b in left for t in b} & {t for b in sent for t in b}
    found = await index.search("havuz", k=1)
    assert found[0].university == "ANKARA ÜNİVERSİTESİ"  # vectors still belong to their own passages


async def test_named_university_returns_only_its_passages(campus):
    await index.build()
    found = await index.search("yurtlar", universities=["YILDIZ TEKNİK ÜNİVERSİTESİ"])
    assert len(found) == 4 and {p.university for p in found} == {"YILDIZ TEKNİK ÜNİVERSİTESİ"}


async def test_unnamed_question_is_ranked_by_meaning(campus):
    await index.build()
    assert (await index.search("havuz olan üniversite", k=1))[0].university == "ANKARA ÜNİVERSİTESİ"


async def test_unknown_university_is_empty(campus):
    await index.build()
    assert await index.search("yurt", universities=["HOGWARTS"]) == []


NAMES = ["YILDIZ TEKNİK ÜNİVERSİTESİ", "ANKARA ÜNİVERSİTESİ", "ANKARA MEDİPOL ÜNİVERSİTESİ", "KOÇ ÜNİVERSİTESİ",
         "İSTANBUL ÜNİVERSİTESİ", "İSTANBUL TEKNİK ÜNİVERSİTESİ", "ORTA DOĞU TEKNİK ÜNİVERSİTESİ",
         "ANKARA YILDIRIM BEYAZIT ÜNİVERSİTESİ"]


@pytest.mark.parametrize("text, expected", [
    ("YTÜ'nün yurtları nasıl?", ["YILDIZ TEKNİK ÜNİVERSİTESİ"]),
    ("Yıldız Teknik'te kampüs", ["YILDIZ TEKNİK ÜNİVERSİTESİ"]),
    ("Ankara Medipol Üniversitesi yurdu", ["ANKARA MEDİPOL ÜNİVERSİTESİ"]),
    ("Ankara'daki öğrenci yurtları", []),
    ("Ankara Üniversitesi'nin kampüsleri", ["ANKARA ÜNİVERSİTESİ"]),
    ("ODTÜ ve Koç kampüsü", ["KOÇ ÜNİVERSİTESİ", "ORTA DOĞU TEKNİK ÜNİVERSİTESİ"]),
    ("AYBÜ'de yurt var mı", ["ANKARA YILDIRIM BEYAZIT ÜNİVERSİTESİ"]),
    ("koçum bana yurt öner", []),
])
def test_universities_mentioned_in_a_sentence(text, expected):
    assert sorted(mentioned(text, NAMES)) == expected


async def test_agent_answers_only_from_passages(campus, monkeypatch):
    await index.build()
    seen = []

    async def generate(prompt, system=None, schema=None):
        seen.append(prompt)
        return schema(answer="Davutpaşa'da kütüphane var.", found=True)

    monkeypatch.setattr(llm, "generate", generate)
    reply = await campus_agent.answer("YTÜ kampüsünde kütüphane var mı?")
    assert "Kütüphane" in seen[0] and "Havuz" not in seen[0]
    assert reply.found and reply.sources[0].kind == "campus" and "YILDIZ" in reply.sources[0].title


async def test_agent_without_passages_says_so_without_asking_the_model(campus, monkeypatch):
    await index.build()

    async def generate(*args, **kwargs):
        raise AssertionError("the model must not guess")

    monkeypatch.setattr(llm, "generate", generate)
    reply = await campus_agent.answer("Koç Üniversitesi yurtları")
    assert reply.found is False and reply.sources == [] and "bulunamadı" in reply.text


async def test_a_known_university_without_texts_does_not_get_a_similar_ones_texts(campus):
    await index.build()
    assert await index.search("yurt", universities=["YILDIZ TEKNİKER ÜNİVERSİTESİ"]) == []
