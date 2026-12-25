"""The whole backend in one process. Start with: uv run uvicorn app.main:app"""
import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.agents import campus_agent, web_agent, yok_agent
from app.agents.a2a import mount_agent
from app.chat_routes import routes as chat_routes
from app.guide_routes import routes as guide_routes
from app.users.routes import routes as user_routes
from app.yok.mcp_server import mcp

# One line per model or agent request would bury the useful messages.
for noisy in ("httpx", "httpx2", "google_genai", "mcp"):
    logging.getLogger(noisy).setLevel(logging.WARNING)


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    async with mcp.session_manager.run():
        yield


app = FastAPI(title="AI Rehberim", lifespan=lifespan)


@app.get("/api/health")
def health() -> dict:
    return {"ok": True}


app.include_router(chat_routes)
app.include_router(user_routes)
app.include_router(guide_routes)
mount_agent(app, "/agents/yok", "YÖK Atlas ajanı",
            "Taban puanı, sıralama, kontenjan ve bölüm bilgisi (MCP araçlarıyla)", yok_agent.answer)
mount_agent(app, "/agents/campus", "Kampüs ajanı", "Kampüs, olanak ve yurt bilgisi (yerel metinlerde arama)",
            campus_agent.answer)
mount_agent(app, "/agents/web", "Web ajanı", "Güncel bilgiler için internet araması (bağlantılarla)", web_agent.answer)

# Must stay last: this mount answers every path that no route above has taken.
app.mount("/", mcp.streamable_http_app())
