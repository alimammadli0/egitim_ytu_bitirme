from app.text import fold


def test_fold_treats_turkish_and_plain_letters_the_same():
    assert fold("İSTANBUL") == fold("istanbul") == fold("Istanbul") == "istanbul"
    assert fold("IĞDIR") == fold("ığdır") == "igdir"
    assert fold("Çukurova ŞÖÜ") == "cukurova sou"


def test_fold_collapses_spaces_and_accepts_none():
    assert fold("  İTÜ \n Maslak ") == "itu maslak"
    assert fold(None) == ""
