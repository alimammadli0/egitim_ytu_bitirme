"""All Gemini calls go through here."""
import asyncio
from collections.abc import Awaitable, Callable, Sequence
from dataclasses import dataclass, field
from functools import lru_cache
from typing import Any

import numpy as np
from google import genai
from google.genai import types
from pydantic import BaseModel

from app.config import settings


@dataclass
class ToolCall:
    name: str
    arguments: dict[str, Any]
    result: Any


@dataclass
class ToolRun:
    text: str
    calls: list[ToolCall] = field(default_factory=list)


@lru_cache
def _client() -> genai.Client:
    if not settings.google_api_key:
        raise RuntimeError("GOOGLE_API_KEY is missing in egitimbackend/.env")
    retry = types.HttpRetryOptions(attempts=4, initial_delay=1, max_delay=20,
                                   http_status_codes=[429, 500, 502, 503, 504])
    return genai.Client(api_key=settings.google_api_key,
                        http_options=types.HttpOptions(timeout=60_000, retry_options=retry))


async def _call(contents: list[types.Content], config: types.GenerateContentConfig) -> types.GenerateContentResponse:
    return await _client().aio.models.generate_content(model=settings.model, contents=contents, config=config)


def _user(text: str) -> types.Content:
    return types.Content(role="user", parts=[types.Part(text=text)])


def _config(system: str | None, **extra: Any) -> types.GenerateContentConfig:
    return types.GenerateContentConfig(
        system_instruction=system or None, temperature=0,
        thinking_config=types.ThinkingConfig(thinking_level=settings.thinking),
        automatic_function_calling=types.AutomaticFunctionCallingConfig(disable=True), **extra)


def _text(response: types.GenerateContentResponse) -> str:
    parts = response.candidates[0].content.parts if response.candidates and response.candidates[0].content else None
    return "".join(p.text for p in parts or [] if p.text and not p.thought).strip()


async def generate(prompt: str, system: str | None = None, schema: type[BaseModel] | None = None) -> Any:
    extra = {"response_mime_type": "application/json", "response_schema": schema} if schema else {}
    text = _text(await _call([_user(prompt)], _config(system, **extra)))
    return schema.model_validate_json(text) if schema else text


async def run_with_tools(
    question: str, system: str, tools: Sequence[Any],
    call_tool: Callable[[str, dict[str, Any]], Awaitable[Any]], max_steps: int = 6,
) -> ToolRun:
    """Let the model use tools until it answers. Tools requested together run together.

    `tools` need name, description and input_schema, which is what MCP returns.
    """
    declarations = types.Tool(function_declarations=[
        types.FunctionDeclaration(name=t.name, description=t.description, parameters_json_schema=t.input_schema)
        for t in tools])
    contents = [_user(question)]
    run = ToolRun("")

    async def execute(call: types.FunctionCall) -> ToolCall:
        arguments = dict(call.args or {})
        try:
            result = await call_tool(call.name, arguments)
        except Exception as error:  # the model can react to a failed tool; the user should not see a crash
            result = {"error": f"{type(error).__name__}: {error}"}
        return ToolCall(call.name, arguments, result)

    for _ in range(max_steps):
        response = await _call(contents, _config(system, tools=[declarations]))
        content = response.candidates[0].content if response.candidates else None
        requested = [p.function_call for p in (content.parts if content else None) or [] if p.function_call]
        if not requested:
            run.text = _text(response)
            return run
        done = await asyncio.gather(*(execute(c) for c in requested))
        run.calls += done
        contents.append(content)
        contents.append(types.Content(role="user", parts=[
            types.Part(function_response=types.FunctionResponse(
                id=request.id, name=request.name,
                response=call.result if isinstance(call.result, dict) else {"result": call.result}))
            for request, call in zip(requested, done, strict=True)]))

    contents.append(_user("Artık araç kullanma. Eldeki bilgilerle yanıt ver."))
    run.text = _text(await _call(contents, _config(system)))
    return run


async def embed(texts: list[str], task: str = "RETRIEVAL_DOCUMENT") -> np.ndarray:
    """Unit-length vectors, one row per text."""
    vectors: list[list[float]] = []
    for start in range(0, len(texts), 50):
        response = await _client().aio.models.embed_content(
            model=settings.embed_model, contents=texts[start:start + 50],
            config=types.EmbedContentConfig(task_type=task, output_dimensionality=768))
        vectors += [e.values for e in response.embeddings]
    matrix = np.asarray(vectors, dtype=np.float32)
    return matrix / np.linalg.norm(matrix, axis=1, keepdims=True)
