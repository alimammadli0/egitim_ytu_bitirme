"""Answers questions about programs, scores, ranks and quotas using the MCP tools."""
import re
from typing import Any

from mcp import Client

from app import llm
from app.agents import AgentReply, Source
from app.config import settings

SYSTEM = """Sen YÖK Atlas verilerini kullanan bir üniversite tercih uzmanısın. Türkçe yanıt ver.

Kurallar:
- Sıralama, taban puanı ve kontenjan gibi her sayıyı yalnızca araç sonuçlarından al ve aynen yaz. Asla tahmin etme.
- Yıl belirtilmemişse 2026 verilerini kullan ve yanıtta yılı belirt.
- Küçük başarı sıralaması daha iyidir. "En yüksek sıralama" en küçük sayı demektir.
- Bir programın sıralaması, oraya giren SON öğrencinin sıralamasıdır. Sıralaması S olan öğrenci yalnızca siralama_int >= S olan programlara girebilir. "S sıralama ile nereye girebilirim" sorularında min_rank=S ver, max_rank için yaklaşık 1,5 x S kullan. S'den küçük sıralamalı programları girilebilir diye önerme.
- Geçen yılın sıralamaları kesin sonuç değildir; öneri verirken bunu tek cümleyle hatırlat (özel biçim istenmediyse).
- Birden fazla bölüm sorulursa hepsi için araçları aynı anda, ayrı ayrı çağır.
- Aynı bölümün burs, dil veya fakülte farkı olan satırları varsa hepsini farkıyla birlikte yaz. Soruda burs, dil veya fakülte belirtilmişse yalnızca ona uyan satırı kullan.
- "(%30)" gibi ekleri olan öğretim dillerini aynen yaz.
- siralama boşsa programın sıralaması olmadığını ya da dolmadığını söyle.
- Kayıt bulunamazsa bunu açıkça söyle, sayı uydurma. Sorulan üniversite ya da bölümün yerine başka birinin verisini verme; yazım hatası açıksa doğru adla yeniden ara.
- Soruda özel bir yanıt biçimi isteniyorsa yalnızca o biçimi kullan. Yoksa kısa ve düzenli yaz."""

NOT_FOUND = "Bu soru için YÖK Atlas verilerinde bir kayıt bulunamadı. Üniversite ve bölüm adını yazarak yeniden sorabilirsiniz."


def mcp_target() -> Any:
    return f"{settings.base_url}/mcp"


async def answer(question: str) -> AgentReply:
    async with Client(mcp_target()) as client:
        tools = (await client.list_tools()).tools

        async def call_tool(name: str, arguments: dict[str, Any]) -> Any:
            result = await client.call_tool(name, arguments)
            text = "\n".join(getattr(block, "text", "") for block in result.content)
            return {"error": text} if result.is_error else result.structured_content or {"result": text}

        run = await llm.run_with_tools(question, SYSTEM, tools, call_tool)
        if not run.calls and re.search(r"\d", run.text):  # a number the model did not look up
            run = await llm.run_with_tools(f"{question}\n\nYanıtlamadan önce mutlaka araçlarla ara.", SYSTEM, tools, call_tool)
            if not run.calls:
                return AgentReply(text=NOT_FOUND, found=False)

    years = sorted({c.arguments.get("year") or 2026 for c in run.calls if c.name != "departments_for_career"})
    if any(c.name == "compare_years" for c in run.calls):
        years = [2024, 2025, 2026]
    sources = [Source(kind="yok", title=f"YÖK Atlas {', '.join(str(int(y)) for y in years)}".strip(),
                      url="https://yokatlas.yok.gov.tr/")] if run.calls else []
    return AgentReply(text=run.text, sources=sources, tools=sorted({c.name for c in run.calls}))
