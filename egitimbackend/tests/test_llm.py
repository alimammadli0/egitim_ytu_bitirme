import asyncio
import time
from types import SimpleNamespace

from pydantic import BaseModel

from app import llm
from app.config import settings
from tests.fakes import FakeModel, text_turn, tool_turn

TOOLS = [SimpleNamespace(name="slow", description="d", input_schema={"type": "object", "properties": {}})]


async def slow(name, arguments):
    await asyncio.sleep(0.3)
    return {"echo": arguments["n"]}


async def test_tools_run_in_parallel_and_results_return_to_the_model(monkeypatch):
    fake = FakeModel(tool_turn(("slow", {"n": 1}), ("slow", {"n": 2})), text_turn("bitti"))
    monkeypatch.setattr(llm, "_call", fake)
    start = time.perf_counter()
    run = await llm.run_with_tools("soru", "sistem", TOOLS, slow)
    assert time.perf_counter() - start < 0.55
    assert run.text == "bitti"
    assert [c.arguments for c in run.calls] == [{"n": 1}, {"n": 2}]
    assert fake.tool_results() == [{"echo": 1}, {"echo": 2}]


async def test_tool_error_is_told_to_the_model(monkeypatch):
    async def broken(name, arguments):
        raise RuntimeError("veritabanı yok")

    fake = FakeModel(tool_turn(("slow", {})), text_turn("özür"))
    monkeypatch.setattr(llm, "_call", fake)
    assert (await llm.run_with_tools("s", "", TOOLS, broken)).text == "özür"
    assert "veritabanı yok" in fake.tool_results()[0]["error"]


async def test_loop_stops_and_still_answers(monkeypatch):
    calls = 0

    class Stubborn(FakeModel):
        async def __call__(self, contents, config):
            nonlocal calls
            calls += 1
            return tool_turn(("slow", {"n": 0})) if config.tools else text_turn("elimdeki bu")

    monkeypatch.setattr(llm, "_call", Stubborn())
    assert (await llm.run_with_tools("s", "", TOOLS, slow, max_steps=2)).text == "elimdeki bu"
    assert calls == 3


async def test_generate_can_return_a_model(monkeypatch):
    class Answer(BaseModel):
        n: int

    monkeypatch.setattr(llm, "_call", FakeModel(text_turn('{"n": 3}')))
    assert await llm.generate("s", schema=Answer) == Answer(n=3)


async def test_the_model_thinks_only_as_much_as_configured(monkeypatch):
    fake = FakeModel(text_turn("x"))
    monkeypatch.setattr(llm, "_call", fake)
    await llm.generate("soru")
    assert fake.requests[0][1].thinking_config.thinking_level.value.lower() == settings.thinking
