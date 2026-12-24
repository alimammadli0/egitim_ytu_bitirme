"""Recognises universities by full name, part of a name, or abbreviation."""
import re

from app.text import base, containing, fold

# Short names whose initials are ambiguous, or that are not initials at all.
ALIASES = {
    "itu": "istanbul teknik universitesi", "ktu": "karadeniz teknik universitesi",
    "iu": "istanbul universitesi", "hu": "hacettepe universitesi", "au": "ankara universitesi",
    "gu": "gazi universitesi", "metu": "orta dogu teknik universitesi",
    "odtu": "orta dogu teknik universitesi", "ege": "ege universitesi",
    "boun": "bogazici universitesi", "bogazici": "bogazici universitesi", "deu": "dokuz eylul universitesi",
    "bau": "bahcesehir universitesi", "iku": "istanbul kultur universitesi",
    "iuc": "istanbul universitesi-cerrahpasa", "cerrahpasa": "istanbul universitesi-cerrahpasa",
    "sau": "sakarya universitesi", "cu": "cukurova universitesi", "ozu": "ozyegin universitesi",
    "etu": "tobb ekonomi ve teknoloji universitesi", "estu": "eskisehir teknik universitesi",
    "esogu": "eskisehir osmangazi universitesi", "tedu": "ted universitesi",
    "ksu": "kahramanmaras sutcu imam universitesi", "ohu": "nigde omer halisdemir universitesi",
    "hacettepe": "hacettepe universitesi", "ytu": "yildiz teknik universitesi",
}

# These words mean something else on their own, so "Ankara" alone is a city, not Ankara Üniversitesi.
_NEEDS_THE_WORD_UNIVERSITY = set("""
adana adiyaman afyon afyonkarahisar agri aksaray amasya ankara antalya ardahan artvin aydin balikesir bartin batman
bayburt bilecik bingol bitlis bolu burdur bursa canakkale cankiri corum denizli diyarbakir duzce edirne elazig erzincan
erzurum eskisehir gaziantep giresun gumushane hakkari hatay igdir isparta istanbul izmir kahramanmaras karabuk karaman
kars kastamonu kayseri kilis kirikkale kirklareli kirsehir kocaeli konya kutahya malatya manisa mardin mersin mugla mus
nevsehir nigde ordu osmaniye rize sakarya samsun sanliurfa siirt sinop sirnak sivas tekirdag tokat trabzon tunceli usak
van yalova yozgat zonguldak alanya akdeniz ege anadolu trakya isik ufuk yasar dogus gazi halic baskent
beykoz maltepe uskudar atlas topkapi nisantasi girne lefke hitit dicle firat
""".split())


def _initials(name: str) -> str:
    return "".join(word[0] for word in re.split(r"[\s-]+", base(name)) if word)


def match(query: str, names: list[str]) -> list[str]:
    """The universities a short piece of text refers to. Usually one, sometimes several, or none.

    A name that is only similar is not a match: the answer would be about another university.
    """
    folded = {fold(n): n for n in names}
    q = fold(query)
    q = ALIASES.get(q.removesuffix(" universitesi"), q)
    if not q:
        return []
    found = [n for n in folded if n == q or base(n) in (q, f"{q} universitesi")]
    if not found:
        same_initials = [n for n in folded if _initials(n) == q]
        found = same_initials if len(same_initials) == 1 else []
    if not found and "universitesi" not in q:  # "ytu davutpasa": let the short name decide
        found = [ALIASES[w] for w in q.split() if ALIASES.get(w) in folded][:1]
    if not found:
        found = containing(q, list(folded))
    return [folded[n] for n in found]


def mentioned(text: str, names: list[str]) -> list[str]:
    """The universities named anywhere in a sentence."""
    words = re.findall(r"[a-z0-9]+", fold(text))
    capitals = {fold(w) for w in re.findall(r"\b[A-ZÇĞİÖŞÜ]{3,}\b", text)}
    initials = [_initials(fold(n)) for n in names]
    hits: list[tuple[int, int, str]] = []  # start, end, name
    for name in names:
        folded = fold(name)
        core = [w for w in re.findall(r"[a-z0-9]+", base(folded)) if w != "universitesi"]
        short = {a for a, full in ALIASES.items() if full == folded and a not in _NEEDS_THE_WORD_UNIVERSITY}
        own = _initials(folded)
        if own in capitals and initials.count(own) == 1 and own not in ALIASES:  # "AYBÜ", but not "aybu"
            short.add(own)
        for i in range(len(words)):
            end = i + len(core)
            if core and words[i:end] == core:
                followed = end < len(words) and words[end].startswith("univ")
                if followed or len(core) > 1 or core[0] not in _NEEDS_THE_WORD_UNIVERSITY:
                    hits.append((i, end, name))
            elif words[i] in short:
                hits.append((i, i + 1, name))
    inside = lambda a, b: b[0] <= a[0] and a[1] <= b[1] and (b[1] - b[0]) > (a[1] - a[0])  # noqa: E731
    return list(dict.fromkeys(h[2] for h in hits if not any(inside(h, other) for other in hits)))
