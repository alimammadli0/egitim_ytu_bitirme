"""HTTP endpoints for asking questions and building lists."""
import json
import logging
from collections.abc import Awaitable
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, StringConstraints

from app import llm
from app.agents import Source
from app.agents import router as agent_router
from app.lists import builder, order
from app.users import routes as users
from app.users.db import connect

log = logging.getLogger(__name__)
routes = APIRouter(prefix="/api")

Question = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=8000)]
BUSY = "Yapay zeka servisine şu anda ulaşılamıyor. Lütfen biraz sonra tekrar deneyin."
YOK = Source(kind="yok", title="YÖK Atlas 2026")
REMEMBERED_PAIRS = 3  # six messages

LIST_ADVISOR = """Sen deneyimli bir YKS tercih danışmanısın. Türkçe, kısa ve anlaşılır yanıt ver.
Yalnızca verilen tercihleri ve listeyi kullan; listede olmayan sayı ya da bilgi ekleme, bilmiyorsan söyle.
Sıralamada küçük sayı daha iyidir. "Gerçekçi Tercih" öğrencinin sıralamasına yakın, "Güvenli Tercih" daha rahat bölümlerdir."""


class Turn(BaseModel):
    question: str
    answer: str


class AskRequest(BaseModel):
    question: Question
    history: list[Turn] = []


class ChatRequest(BaseModel):
    mode: Literal["create_list", "add_department", "chat_about_list", "normal_chat"]
    query: Annotated[str, StringConstraints(strip_whitespace=True, max_length=8000)] = ""
    session_id: str | None = None


class ChatReply(BaseModel):
    message: str
    sources: list[Source] = []
    steps: list[agent_router.Step] = []


async def _or_busy[T](work: Awaitable[T]) -> T:
    """A clear message instead of a crash when the model or an agent is not available."""
    try:
        return await work
    except Exception as error:
        log.exception("Question failed")
        raise HTTPException(503, BUSY) from error


@routes.post("/ask")
async def ask(request: AskRequest) -> agent_router.RoutedAnswer:
    return await _or_busy(agent_router.route(request.question, [t.model_dump() for t in request.history]))


async def _create_list(preferences: dict | None) -> ChatReply:
    if not preferences:
        raise HTTPException(409, "Önce tercih bilgilerinizi girin.")
    rows = await _or_busy(builder.build_list(preferences))
    return ChatReply(message=json.dumps(rows, ensure_ascii=False), sources=[YOK])


def _add_department(query: str) -> ChatReply:
    try:
        criteria = json.loads(query)
        rows = builder.find_departments(criteria)
    except (ValueError, TypeError, AttributeError):
        raise HTTPException(422, "Bölüm arama bilgileri okunamadı.") from None
    return ChatReply(message=json.dumps(rows, ensure_ascii=False), sources=[YOK])


async def _chat_about_list(query: str, preferences: dict | None, rows: list[dict]) -> ChatReply:
    if not rows:
        raise HTTPException(409, "Henüz bir tercih listeniz yok. Önce bir liste oluşturun.")
    prompt = (f"Öğrencinin tercihleri:\n{json.dumps(preferences, ensure_ascii=False)}\n\n"
              f"Tercih listesi:\n{json.dumps(rows, ensure_ascii=False)}\n\nSoru: {query}")
    return ChatReply(message=await _or_busy(llm.generate(prompt, LIST_ADVISOR)),
                     sources=[Source(kind="yok", title="Kayıtlı tercih listeniz")])


async def _normal_chat(request: ChatRequest, user: users.User) -> ChatReply:
    history = []
    if request.session_id:
        with connect() as db:
            users.owned_session(db, request.session_id, user)
            history = [{"question": p["question"], "answer": p["answer"]}
                       for p in users.session_pairs(db, request.session_id) 
                       if p["answer"] and not p["answer"].startswith(("[", "{"))][-REMEMBERED_PAIRS:]  # no errors, no raw lists
    answer = await _or_busy(agent_router.route(request.query, history))
    return ChatReply(message=answer.text, sources=answer.sources, steps=answer.steps)


@routes.post("/recommendations/sort", status_code=204)
async def sort_recommendations(user: users.CurrentUser) -> None:
    """Orders the saved list by the student's preferences. An order the student made by hand stays."""
    preferences, rows = users.read_saved(user.id)
    if rows:
        users.save_recommendations(user.id, await _or_busy(order.by_preference(rows, preferences)))


@routes.post("/chat")
async def chat(request: ChatRequest, user: users.CurrentUser) -> ChatReply:
    if request.mode != "create_list" and not request.query:
        raise HTTPException(422, "Soru boş olamaz.")
    if request.mode == "normal_chat":
        return await _normal_chat(request, user)
    if request.mode == "add_department":
        return _add_department(request.query)
    preferences, rows = users.read_saved(user.id)
    if request.mode == "create_list":
        return await _create_list(preferences)
    return await _chat_about_list(request.query, preferences, rows)
