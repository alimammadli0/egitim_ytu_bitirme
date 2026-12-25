"""Decides which agents answer a question, asks them in parallel and joins the answers."""
import asyncio
import logging
import time
from typing import Literal

from pydantic import BaseModel

from app import llm
from app.agents import AgentReply, Source, a2a

log = logging.getLogger(__name__)
AgentName = Literal["yok", "campus", "web"]
LABELS = {"yok": "YÖK Atlas", "campus": "Kampüs/Yurt", "web": "Web"}

ROUTER = """Sen bir üniversite tercih asistanının yönlendiricisisin. Soruyu yanıtlama, yalnızca doğru ajanlara dağıt.

Ajanlar:
- yok: Taban puanı, başarı sıralaması, kontenjan, burs, puan türü, hangi üniversitede hangi bölüm var, sıralamaya göre bölüm arama, yıllara göre karşılaştırma (2024-2026), mesleğe uygun bölümler.
- campus: Kampüs adları ve adresleri, kampüs olanakları, yurtların adları, yerleri ve genel tanıtımı. Metinleri eski olabilir, zamanla değişen sayıları bilmez.
- web: Zamanla değişen sayılar (yatak kapasitesi, oda kişi sayısı, ücret, çalışma saati, kütüphane kuralları), ders programı, öğretim üyeleri, hangi fakültenin ya da hazırlığın hangi kampüste olduğu, üniversite tarihi, ulaşım, şehir yaşamı, burs başvurusu, güncel duyurular, üniversitelerin genel başarı sıralaması ("en iyi üniversiteler", URAP, THE, QS) ve diğer ajanların bilmediği her şey.

Kurallar:
- En az sayıda ajan seç. Soru birden fazla konu içeriyorsa her konu için bir görev aç.
- Geçmiş konuşma yoksa ve tek ajan yetiyorsa question alanını boş bırak.
- Geçmiş konuşma varsa ya da birden fazla ajan gerekiyorsa question alanına tek başına anlaşılır, tam bir soru yaz.
- Yalnızca selamlaşma, teşekkür ya da asistanın ne yapabildiği sorulursa tasks boş kalsın ve direct_answer alanına kısa, Türkçe bir yanıt yaz.
- Üniversite ve tercih dışındaki isteklerde direct_answer ile konunun dışında olduğunu nazikçe söyle. Soru bir okulla ilgili olabilirse reddetme, web ajanına gönder."""

MERGER = """Farklı ajanların yanıtlarını tek bir Türkçe yanıtta birleştir.
Yalnızca verilen bilgileri kullan, sayıları ve adları aynen koru, yeni bilgi ekleme.
Kullanıcı özel bir biçim ya da sayı istediyse ona uy. Ajanlardan söz etme."""


class Task(BaseModel):
    agent: AgentName
    question: str = ""


class Plan(BaseModel):
    tasks: list[Task] = []
    direct_answer: str | None = None


class Step(BaseModel):
    agent: AgentName
    question: str
    ok: bool
    seconds: float
    tools: list[str] = []


class RoutedAnswer(BaseModel):
    text: str
    sources: list[Source] = []
    steps: list[Step] = []


async def _run(task: Task) -> tuple[Step, AgentReply | None]:
    start = time.perf_counter()
    try:
        reply = await a2a.ask(f"/agents/{task.agent}", task.question)
    except a2a.AgentError:
        reply = None
    step = Step(agent=task.agent, question=task.question, ok=reply is not None,
                seconds=round(time.perf_counter() - start, 2), tools=reply.tools if reply else [])
    return step, reply


async def _run_with_fallback(task: Task) -> tuple[list[Step], AgentReply | None]:
    """The web is asked once when the campus texts have no answer."""
    step, reply = await _run(task)
    if task.agent != "campus" or (reply and reply.found):
        return [step], reply
    web_step, web_reply = await _run(Task(agent="web", question=task.question))
    better = web_reply if web_reply and (web_reply.found or not reply) else reply
    return [step, web_step], better


async def route(question: str, history: list[dict[str, str]] | None = None) -> RoutedAnswer:
    past = "\n".join(f"Kullanıcı: {h['question']}\nAsistan: {h['answer']}" for h in history or [])
    prompt = f"Geçmiş konuşma:\n{past}\n\nYeni soru: {question}" if past else question
    plan = await llm.generate(prompt, ROUTER, schema=Plan)

    if not plan.tasks and plan.direct_answer:
        return RoutedAnswer(text=plan.direct_answer)
    tasks = plan.tasks or [Task(agent="web")]
    for task in tasks:
        if not task.question or (len(tasks) == 1 and not past):
            task.question = question

    results = await asyncio.gather(*(_run_with_fallback(t) for t in tasks))
    steps = [step for tried, _ in results for step in tried]
    answered = [(tried[0], reply) for tried, reply in results if reply]
    missing = list(dict.fromkeys(LABELS[s.agent] for s in steps if not s.ok))
    if not answered:
        return RoutedAnswer(text=f"Şu anda {', '.join(missing)} kaynağına ulaşılamadı. Lütfen biraz sonra tekrar deneyin.",
                            steps=steps)

    if len(answered) == 1:
        text = answered[0][1].text
    else:
        parts = "\n\n".join(f"[{LABELS[s.agent]}] {s.question}\n{r.text}" for s, r in answered)
        try:
            text = await llm.generate(f"Kullanıcının sorusu: {question}\n\nYanıtlar:\n{parts}", MERGER)
        except Exception:  # the answers are already there; showing them unjoined is better than an error
            log.exception("Could not join the answers")
            text = "\n\n".join(f"**{LABELS[s.agent]}:** {r.text}" for s, r in answered)
    if missing:
        text += f"\n\nNot: {', '.join(missing)} kaynağına şu anda ulaşılamadı, bu yüzden yanıt eksik olabilir."

    sources = list({(s.kind, s.title, s.url): s for _, r in answered for s in r.sources}.values())
    return RoutedAnswer(text=text, sources=sources, steps=steps)
