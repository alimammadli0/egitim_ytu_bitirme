"""Agents that each know one source. They all answer with an AgentReply."""
from typing import Literal

from pydantic import BaseModel


class Source(BaseModel):
    kind: Literal["yok", "campus", "web"]
    title: str
    url: str | None = None


class AgentReply(BaseModel):
    text: str
    sources: list[Source] = []
    tools: list[str] = []
    found: bool = True  # False when the agent had nothing to answer from
