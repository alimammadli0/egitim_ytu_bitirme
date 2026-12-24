"""Turkish-safe text matching."""
import unicodedata


def fold(value: str | None) -> str:
    """Lower-case, drop accents and extra spaces, so 'İTÜ', 'itü' and 'ITU' compare equal."""
    text = (value or "").replace("İ", "i").replace("I", "i").replace("ı", "i").lower()
    text = "".join(c for c in unicodedata.normalize("NFKD", text) if not unicodedata.combining(c))
    return " ".join(text.split())
