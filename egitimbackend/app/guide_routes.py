"""The university guide of the website: 2026 universities and their programs."""
from fastapi import APIRouter

from app.yok import queries

routes = APIRouter(prefix="/api/universities")


@routes.get("")
def universities() -> list[dict]:
    return queries.list_universities()


@routes.get("/programs")
def programs(name: str) -> list[dict]:
    return queries.university_programs(name)
