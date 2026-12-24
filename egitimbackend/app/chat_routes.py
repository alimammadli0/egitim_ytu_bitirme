"""HTTP endpoints for asking questions."""
import logging
from typing import Annotated

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, StringConstraints

from app.agents import router as agent_router

log = logging.getLogger(__name__)
routes = APIRouter(prefix="/api")

Question = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=8000)]
BUSY = "Yapay zeka servisine şu anda ulaşılamıyor. Lütfen biraz sonra tekrar deneyin."


class Turn(BaseModel):
    question: str
    answer: str


class AskRequest(BaseModel):
    question: Question
    history: list[Turn] = []


async def routed(question: str, history: list[dict[str, str]]) -> agent_router.RoutedAnswer:
    try:
        return await agent_router.route(question, history)
    except Exception as error:
        log.exception("Question failed")
        raise HTTPException(503, BUSY) from error


@routes.post("/ask")
async def ask(request: AskRequest) -> agent_router.RoutedAnswer:
    return await routed(request.question, [t.model_dump() for t in request.history])
