"""The whole backend in one process. Start with: uv run uvicorn app.main:app"""
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.yok.mcp_server import mcp


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    async with mcp.session_manager.run():
        yield


app = FastAPI(title="AI Rehberim", lifespan=lifespan)


@app.get("/api/health")
def health() -> dict:
    return {"ok": True}


# Must stay last: this mount answers every path that no route above has taken.
app.mount("/", mcp.streamable_http_app())
