"""MCP server that exposes the YÖK Atlas data as tools."""
from mcp.server import MCPServer

from app.yok import queries

mcp = MCPServer(
    "yok-atlas",
    instructions="YÖK Atlas yerleştirme verileri (2024, 2025, 2026). Küçük sıralama daha iyidir.",
)


@mcp.tool()
def search_programs(
    university: str | None = None, department: str | None = None, city: str | None = None,
    score_type: str | None = None, scholarship: str | None = None, language: str | None = None,
    university_type: str | None = None, level: str | None = None,
    min_rank: int | None = None, max_rank: int | None = None, year: int = 2026, limit: int = 20,
) -> dict:
    """Üniversite programlarını taban puanı, başarı sıralaması ve kontenjanla birlikte arar.

    Sonuçlar en iyi (en küçük) sıralamadan başlar. "total" bulunan tüm programların sayısıdır.
    siralama boşsa program dolmamıştır ya da sıralaması yoktur.

    Args:
        university: Üniversite adı veya kısaltması, ör. "İTÜ".
        department: Bölüm adı, ör. "Bilgisayar Mühendisliği". Kısaltma kullanma.
        city: İl adı.
        score_type: SAY, EA, SÖZ, DİL veya TYT.
        scholarship: Ücretsiz, Burslu, %50 İndirimli, %25 İndirimli veya Ücretli.
        language: Öğretim dili, ör. "İngilizce".
        university_type: Devlet, Vakıf, KKTC veya Yurtdışı.
        level: Lisans veya Önlisans.
        min_rank: En küçük başarı sıralaması.
        max_rank: En büyük başarı sıralaması.
        year: 2024, 2025 veya 2026.
        limit: En fazla kaç program döneceği (en çok 50).
    """
    return queries.search_programs(
        university, department, city, score_type, scholarship, language, university_type, level,
        min_rank, max_rank, year, limit)


@mcp.tool()
def get_program(program_id: str, year: int = 2026) -> dict:
    """Tek bir programın tüm ayrıntılarını ve özel koşullarını getirir.

    Args:
        program_id: search_programs sonucundaki dokuz haneli program kodu.
        year: 2024, 2025 veya 2026.
    """
    return queries.get_program(program_id, year) or {"note": f"{year} yılında {program_id} kodlu program yok."}


@mcp.tool()
def compare_years(program_id: str) -> dict:
    """Bir programın 2024, 2025 ve 2026 sıralama, puan ve kontenjanını karşılaştırır.

    Args:
        program_id: search_programs sonucundaki dokuz haneli program kodu.
    """
    return {"years": queries.compare_years(program_id)}


@mcp.tool()
def departments_for_career(career: str) -> dict:
    """Bir meslek hedefine götüren bölümleri listeler.

    Args:
        career: Meslek veya hedef, ör. "yazılım geliştirici".
    """
    return {"departments": queries.departments_for_career(career)}
