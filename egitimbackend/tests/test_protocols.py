"""One question through the real server: A2A and MCP both cross HTTP, only the model is replaced."""
import socket
import ssl
import threading
import time

import pytest
import uvicorn
from fastapi import FastAPI

from app import llm
from app.agents import a2a, yok_agent
from app.config import settings
from app.yok.mcp_server import mcp
from tests.fakes import FakeModel, text_turn, tool_turn


@pytest.fixture
def server(db, monkeypatch):
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        port = s.getsockname()[1]
    monkeypatch.setattr(settings, "base_url", f"http://127.0.0.1:{port}")
    app = FastAPI(lifespan=lambda _: mcp.session_manager.run())
    a2a.mount_agent(app, "/agents/yok", "yok", "test", yok_agent.answer)
    app.mount("/", mcp.streamable_http_app())
    server = uvicorn.Server(uvicorn.Config(app, port=port, log_level="error"))
    thread = threading.Thread(target=server.run)
    thread.start()
    while not server.started:
        time.sleep(0.02)
    yield
    server.should_exit = True
    thread.join()


async def test_a_question_loads_no_certificates(server, monkeypatch):
    """Loading them takes about 30 ms and stops every other question meanwhile."""
    loads = []
    real = ssl.create_default_context
    monkeypatch.setattr(ssl, "create_default_context", lambda *a, **k: loads.append(1) or real(*a, **k))
    monkeypatch.setattr(llm, "_call", FakeModel(
        tool_turn(("search_programs", {"university": "itü", "department": "bilgisayar mühendisliği"})),
        text_turn("Sıralama 3.100")))
    reply = await a2a.ask("/agents/yok", "İTÜ bilgisayar?")
    assert reply.text == "Sıralama 3.100" and reply.tools == ["search_programs"]
    assert len(loads) == 0
