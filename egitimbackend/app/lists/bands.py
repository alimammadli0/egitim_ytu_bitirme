"""Which closing ranks suit a student. A lower rank number is better."""

Band = tuple[int, int]


def bands(rank: int) -> tuple[Band, Band]:
    """The realistic and the safe band, both ends included.

    The formulas of the first version shrink as ranks grow and even fall below the student's own rank, so each band
    also has a minimum width: 15% and 40% beyond the student's rank.
    """
    realistic = max(int(rank * 2.5 / (1 + rank / 20_000)), rank * 115 // 100)
    safe = max(int(rank * 3.5 / (1 + rank / 30_000)), rank * 140 // 100, realistic + 1)
    return (rank, realistic), (realistic + 1, safe)
