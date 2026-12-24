import asyncio
import time

import pytest

from app import llm
from app.agents import AgentReply, Source, a2a, router


class Agents:
    """Replaces the HTTP hop and the model with prepared answers."""

    def __init__(self, monkeypatch):
        self.plan, self.replies, self.asked, self.prompts = {"tasks": []}, {}, [], []
        self.delay, self.not_found = 0, set()
        monkeypatch.setattr(a2a, "ask", self.ask)
        monkeypatch.setattr(llm, "generate", self.generate)

    async def ask(self, path, question, timeout=60):
        name = path.rsplit("/", 1)[1]
        self.asked.append((name, question))
        await asyncio.sleep(self.delay)
        if name not in self.replies:
            raise a2a.AgentError("timeout")
        return AgentReply(text=self.replies[name], sources=[Source(kind=name, title=name)], tools=["t"],
                          found=name not in self.not_found)

    async def generate(self, prompt, system=None, schema=None):
        self.prompts.append(prompt)
        return schema.model_validate(self.plan) if schema else f"BİRLEŞİK {prompt}"


@pytest.fixture
def agents(monkeypatch):
    return Agents(monkeypatch)


def two_tasks():
    return {"tasks": [{"agent": "yok", "question": "sıralama?"}, {"agent": "web", "question": "ulaşım?"}]}


async def test_single_agent_answer_and_question_pass_through_unchanged(agents):
    agents.plan = {"tasks": [{"agent": "yok", "question": ""}]}
    agents.replies = {"yok": "1) A - B - 1.234"}
    result = await router.route("Tam bu biçimde yaz: X - Y - Z")
    assert result.text == "1) A - B - 1.234"
    assert agents.asked == [("yok", "Tam bu biçimde yaz: X - Y - Z")]
    assert len(agents.prompts) == 1


async def test_follow_up_uses_the_rewritten_question(agents):
    agents.plan = {"tasks": [{"agent": "yok", "question": "YTÜ makine sıralaması?"}]}
    agents.replies = {"yok": "x"}
    await router.route("peki makine?", history=[{"question": "YTÜ bilgisayar?", "answer": "14.954"}])
    assert agents.asked == [("yok", "YTÜ makine sıralaması?")]
    assert "14.954" in agents.prompts[0]


async def test_failed_agent_keeps_the_other_answer(agents):
    agents.plan, agents.replies = two_tasks(), {"yok": "31.961"}
    result = await router.route("İTÜ sıralaması ve ulaşımı?")
    assert "31.961" in result.text
    assert "Web" in result.text  # says which source is missing
    assert [s.ok for s in result.steps] == [True, False]
    assert [s.kind for s in result.sources] == ["yok"]


async def test_all_agents_failing_gives_a_clear_message(agents):
    agents.plan = two_tasks()
    result = await router.route("x")
    assert "ulaşılamadı" in result.text and result.sources == []


async def test_agents_run_in_parallel(agents):
    agents.plan, agents.replies, agents.delay = two_tasks(), {"yok": "a", "web": "b"}, 0.5
    start = time.perf_counter()
    result = await router.route("x")
    assert time.perf_counter() - start < 0.8
    assert "a" in result.text and "b" in result.text


async def test_greeting_uses_no_agent(agents):
    agents.plan = {"tasks": [], "direct_answer": "Merhaba! Nasıl yardımcı olabilirim?"}
    result = await router.route("merhaba")
    assert result.steps == [] and result.text.startswith("Merhaba")


async def test_empty_plan_falls_back_to_web_instead_of_silence(agents):
    agents.replies = {"web": "cevap"}
    assert (await router.route("bir soru")).text == "cevap"


async def test_web_answers_when_campus_finds_nothing(agents):
    agents.plan = {"tasks": [{"agent": "campus", "question": ""}]}
    agents.replies = {"campus": "bulunamadı", "web": "Webden yanıt"}
    agents.not_found = {"campus"}
    result = await router.route("X yurdu?")
    assert agents.asked == [("campus", "X yurdu?"), ("web", "X yurdu?")]
    assert result.text == "Webden yanıt"
    assert [s.agent for s in result.steps] == ["campus", "web"]
    assert [s.kind for s in result.sources] == ["web"]


@pytest.mark.parametrize("web", [{}, {"web": "bulunamadı"}])
async def test_campus_reply_stays_when_web_cannot_help_either(agents, web):
    agents.plan = {"tasks": [{"agent": "campus", "question": ""}]}
    agents.replies, agents.not_found = {"campus": "yerelde bulunamadı"} | web, {"campus", "web"}
    result = await router.route("X yurdu?")
    assert result.text.startswith("yerelde bulunamadı")
    assert [s.agent for s in result.steps] == ["campus", "web"]


async def test_answers_survive_when_joining_them_fails(agents, monkeypatch):
    agents.plan, agents.replies = two_tasks(), {"yok": "31.961", "web": "Metro ile gidilir."}
    plan = llm.generate

    async def generate(prompt, system=None, schema=None):
        if schema:
            return await plan(prompt, system, schema)
        raise RuntimeError("429")

    monkeypatch.setattr(llm, "generate", generate)
    result = await router.route("İTÜ sıralaması ve ulaşımı?")
    assert "31.961" in result.text and "Metro ile gidilir." in result.text
    assert [s.kind for s in result.sources] == ["yok", "web"]
