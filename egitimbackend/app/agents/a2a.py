"""Agent-to-agent communication with the official A2A SDK, over HTTP."""
import asyncio
import logging
from collections.abc import Awaitable, Callable

import httpx
from a2a.client import ClientConfig, create_client
from a2a.helpers import get_data_parts, new_data_part, new_message, new_text_message, new_text_part
from a2a.server.agent_execution import AgentExecutor, RequestContext
from a2a.server.events import EventQueue
from a2a.server.request_handlers import DefaultRequestHandler
from a2a.server.routes import create_agent_card_routes, create_jsonrpc_routes
from a2a.server.routes.fastapi_routes import add_a2a_routes_to_fastapi
from a2a.server.tasks import InMemoryTaskStore
from a2a.types import AgentCapabilities, AgentCard, AgentInterface, AgentSkill, Role, SendMessageRequest
from fastapi import FastAPI

from app.agents import AgentReply
from app.config import settings
from app.http import TLS

log = logging.getLogger(__name__)

Answer = Callable[[str], Awaitable[AgentReply]]


class AgentError(Exception):
    """The agent did not give a usable answer."""


class _Executor(AgentExecutor):
    def __init__(self, answer: Answer) -> None:
        self.answer = answer

    async def execute(self, context: RequestContext, event_queue: EventQueue) -> None:
        try:
            reply = await self.answer(context.get_user_input())
            parts = [new_text_part(reply.text), new_data_part({"reply": reply.model_dump()})]
        except Exception:
            log.exception("Agent failed")
            parts = [new_data_part({"error": True})]
        await event_queue.enqueue_event(new_message(parts, context_id=context.context_id))

    async def cancel(self, context: RequestContext, event_queue: EventQueue) -> None:
        raise NotImplementedError("Answers are short; there is nothing to cancel")


def mount_agent(app: FastAPI, path: str, name: str, description: str, answer: Answer) -> None:
    """Serve an agent card and a JSON-RPC endpoint under `path`."""
    card = AgentCard(
        name=name, description=description, version="1.0.0",
        supported_interfaces=[AgentInterface(url=f"{settings.base_url}{path}", protocol_binding="JSONRPC",
                                             protocol_version="1.0")],
        capabilities=AgentCapabilities(streaming=False),
        default_input_modes=["text/plain"], default_output_modes=["text/plain", "application/json"],
        skills=[AgentSkill(id=path.rsplit("/", 1)[1], name=name, description=description, tags=["yks"])])
    handler = DefaultRequestHandler(agent_executor=_Executor(answer), task_store=InMemoryTaskStore(), agent_card=card)
    add_a2a_routes_to_fastapi(
        app,
        agent_card_routes=create_agent_card_routes(card, card_url=f"{path}/.well-known/agent-card.json"),
        jsonrpc_routes=create_jsonrpc_routes(handler, rpc_url=path))


async def _ask(path: str, question: str, timeout: float) -> AgentReply:
    async with httpx.AsyncClient(timeout=timeout, verify=TLS) as http:
        client = await create_client(f"{settings.base_url}{path}", ClientConfig(streaming=False, httpx_client=http))
        request = SendMessageRequest(message=new_text_message(question, role=Role.ROLE_USER))
        async for event in client.send_message(request):
            for data in get_data_parts(event.message.parts):
                if "reply" in data:
                    return AgentReply.model_validate(data["reply"])
    raise AgentError(f"{path} gave no answer")


async def ask(path: str, question: str, timeout: float = 60) -> AgentReply:
    try:
        return await asyncio.wait_for(_ask(path, question, timeout), timeout)
    except AgentError:
        raise
    except Exception as error:
        raise AgentError(f"{path}: {type(error).__name__}") from error
