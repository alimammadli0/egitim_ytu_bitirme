import re

import pytest

from app import llm
from app.agents import yok_agent
from app.yok.mcp_server import mcp
from tests.fakes import FakeModel, text_turn, tool_turn


async def test_answers_through_mcp_tools(db, monkeypatch):
    fake = FakeModel(
        tool_turn(("search_programs", {"university": "itü", "department": "bilgisayar mühendisliği"})),
        text_turn("Sıralama 3.100"))
    monkeypatch.setattr(llm, "_call", fake)
    monkeypatch.setattr(yok_agent, "mcp_target", lambda: mcp)
    reply = await yok_agent.answer("İTÜ bilgisayar?")
    assert reply.text == "Sıralama 3.100"
    assert reply.tools == ["search_programs"]
    assert reply.sources[0].kind == "yok" and "2026" in reply.sources[0].title
    assert "3.100" in str(fake.tool_results())


async def test_no_source_is_claimed_without_a_lookup(db, monkeypatch):
    monkeypatch.setattr(llm, "_call", FakeModel(text_turn("Merhaba")))
    monkeypatch.setattr(yok_agent, "mcp_target", lambda: mcp)
    assert (await yok_agent.answer("selam")).sources == []


@pytest.mark.live
async def test_live_rank_matches_database(monkeypatch):
    from app.yok.queries import search_programs
    monkeypatch.setattr(yok_agent, "mcp_target", lambda: mcp)
    real = search_programs("ytü", "bilgisayar mühendisliği")["programs"][0]["siralama"]
    reply = await yok_agent.answer("YTÜ bilgisayar mühendisliği 2026 sıralaması kaç?")
    assert real.replace(".", "") in re.sub(r"[.,\s]", "", reply.text)


@pytest.mark.live
async def test_live_student_is_only_offered_reachable_programs(monkeypatch):
    monkeypatch.setattr(yok_agent, "mcp_target", lambda: mcp)
    reply = await yok_agent.answer(
        "80 bin sıralama ile İzmir'de devlet üniversitesinde hangi EA bölümlerine girebilirim? 5 tane yaz. "
        "Her satırı yalnızca şu biçimde yaz: Üniversite | Bölüm | Sıralama")
    ranks = [int(m.replace(".", "")) for m in re.findall(r"\|\s*([\d.]{5,})\s*$", reply.text, re.M)]
    assert len(ranks) == 5 and min(ranks) >= 80_000, reply.text


async def test_a_number_without_a_lookup_is_asked_again(db, monkeypatch):
    monkeypatch.setattr(yok_agent, "mcp_target", lambda: mcp)
    monkeypatch.setattr(llm, "_call", FakeModel(
        text_turn("Sıralama 1.234"),
        tool_turn(("search_programs", {"university": "itü", "department": "bilgisayar mühendisliği"})),
        text_turn("Sıralama 3.100")))
    reply = await yok_agent.answer("İTÜ bilgisayar sıralaması?")
    assert reply.text == "Sıralama 3.100" and reply.sources


async def test_a_number_that_never_came_from_the_data_is_not_shown(db, monkeypatch):
    monkeypatch.setattr(yok_agent, "mcp_target", lambda: mcp)
    monkeypatch.setattr(llm, "_call", FakeModel(repeat=text_turn("Sıralama 1.234")))
    reply = await yok_agent.answer("İTÜ bilgisayar sıralaması?")
    assert "1.234" not in reply.text and not reply.found and reply.sources == []


async def test_a_rejected_tool_call_does_not_break_the_answer(db, monkeypatch):
    monkeypatch.setattr(yok_agent, "mcp_target", lambda: mcp)
    monkeypatch.setattr(llm, "_call", FakeModel(
        tool_turn(("search_programs", {"university": "itü", "year": None})),
        tool_turn(("search_programs", {"university": "itü"})), text_turn("Sıralama 3.100")))
    assert (await yok_agent.answer("İTÜ?")).sources[0].title == "YÖK Atlas 2026"
