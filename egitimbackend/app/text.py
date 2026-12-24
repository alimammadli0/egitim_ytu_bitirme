"""Turkish-safe text matching."""
import re
import unicodedata
from difflib import get_close_matches


def fold(value: str | None) -> str:
    """Lower-case, drop accents and extra spaces, so 'İTÜ', 'itü' and 'ITU' compare equal."""
    text = (value or "").replace("İ", "i").replace("I", "i").replace("ı", "i").lower()
    text = "".join(c for c in unicodedata.normalize("NFKD", text) if not unicodedata.combining(c))
    return " ".join(text.split())


def base(name: str) -> str:
    """The name without notes in brackets: 'hukuk (uolp-koln)' -> 'hukuk'."""
    return re.sub(r"\s*\(.*\)", "", name).strip()


def containing(query: str, names: list[str]) -> list[str]:
    """Names in which every word of the query starts some word. Both sides must be folded."""
    words = query.split()
    return [n for n in names if all(any(part.startswith(w) for part in re.split(r"[\s()-]+", n)) for w in words)]


# Endings that many names share. With them, "Zirve Üniversitesi" looks like "Gazi Üniversitesi".
_SHARED = {"universitesi", "muhendisligi", "ogretmenligi", "fakultesi", "meslek", "yuksekokulu", "ve"}


def similar(query: str, names: list[str]) -> list[str]:
    """Names the writer may have meant. Only for suggestions: a similar name is not the same thing."""
    def own(name: str) -> str:
        return " ".join(w for w in base(name).split() if w not in _SHARED)

    owners = {own(n): base(n) for n in names}
    return [owners[c] for c in get_close_matches(own(query), list(owners), n=2, cutoff=0.8)]
