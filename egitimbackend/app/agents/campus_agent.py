"""Answers campus and dorm questions from the local texts only."""
import re

from pydantic import BaseModel

from app import llm
from app.agents import AgentReply, Source
from app.campus import index
from app.config import settings
from app.text import fold
from app.universities import mentioned
from app.yok import queries

SYSTEM = """Sen üniversite kampüsleri ve yurtları hakkında bilgi veren bir asistansın. Türkçe yanıt ver.
Yalnızca verilen metinleri kullan. Metinlerde olmayan hiçbir bilgiyi ekleme ve tahmin yürütme.
Yanıt metinlerde yoksa found=false yap ve answer alanında bilginin yerel verilerde bulunamadığını söyle.
Yurtlarda adı, türünü (KYK/özel) ve kız/erkek bilgisini yaz. Kısa ve düzenli yaz.
Soruda özel bir yanıt biçimi isteniyorsa ona uy."""

NOT_FOUND = "Bu konuda yerel kampüs ve yurt verilerinde bilgi bulunamadı."


class Answer(BaseModel):
    answer: str
    found: bool


def _known_universities() -> list[str]:
    names = index.university_names()
    if (settings.data_dir / "yok.db").exists():  # also recognise universities we have no campus text for
        known = {fold(n) for n in names}
        names = names + [n for n in queries.university_names() if fold(n) not in known]
    return names


async def answer(question: str) -> AgentReply:
    universities = mentioned(question, _known_universities())
    if universities:
        passages = await index.search(question, universities)
    elif re.search(r"\buniversitesi", fold(question)):  # names a university nobody knows
        passages = []
    else:
        passages = await index.search(question)
    if not passages:
        return AgentReply(text=NOT_FOUND, tools=["search_campus"], found=False)

    texts = "\n\n".join(p.text for p in passages)
    result = await llm.generate(f"Metinler:\n{texts}\n\nSoru: {question}", SYSTEM, schema=Answer)
    kinds = {"kampus": "Kampüs bilgileri", "yurt": "Yurt bilgileri"}
    sources = list({(p.university, p.kind): Source(kind="campus", title=f"{kinds[p.kind]}: {p.university}")
                    for p in passages}.values())
    return AgentReply(text=result.answer, sources=sources if result.found else [], tools=["search_campus"],
                      found=result.found)
