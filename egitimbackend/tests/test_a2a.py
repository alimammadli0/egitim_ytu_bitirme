import asyncio
import socket
import threading
import time

import httpx
import pytest
import uvicorn
from fastapi import FastAPI

from app.agents import AgentReply, Source, a2a
from app.config import settings


@pytest.fixture
def running_app(monkeypatch):
    """A real server on a real port, so requests really cross HTTP."""
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        port = s.getsockname()[1]
    monkeypatch.setattr(settings, "base_url", f"http://127.0.0.1:{port}")
    app = FastAPI()

    async def echo(question):
        return AgentReply(text=question, sources=[Source(kind="web", title="Ş", url="https://x.org")], tools=["t"])

    async def broken(question):
        raise RuntimeError("gizli ayrıntı")

    async def slow(question):
        await asyncio.sleep(5)

    for name, answer in {"echo": echo, "broken": broken, "slow": slow}.items():
        a2a.mount_agent(app, f"/agents/{name}", name, "test", answer)
    server = uvicorn.Server(uvicorn.Config(app, port=port, log_level="error"))
    thread = threading.Thread(target=server.run)
    thread.start()
    while not server.started:
        time.sleep(0.02)
    yield settings.base_url
    server.should_exit = True
    thread.join()


async def test_round_trip_keeps_turkish_text_sources_and_tools(running_app):
    reply = await a2a.ask("/agents/echo", "İğde şçü?")
    assert reply.text == "İğde şçü?"
    assert reply.sources[0].url == "https://x.org"
    assert reply.tools == ["t"]


async def test_agent_card_is_public(running_app):
    async with httpx.AsyncClient() as client:
        card = (await client.get(f"{running_app}/agents/echo/.well-known/agent-card.json")).json()
    assert card["name"] == "echo"


async def test_agent_error_reaches_the_caller(running_app):
    with pytest.raises(a2a.AgentError):
        await a2a.ask("/agents/broken", "x")


async def test_slow_agent_times_out(running_app):
    with pytest.raises(a2a.AgentError):
        await a2a.ask("/agents/slow", "x", timeout=0.3)
