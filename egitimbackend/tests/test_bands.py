import pytest

from app.lists.bands import bands


@pytest.mark.parametrize("rank, realistic, safe", [
    (20_000, (20_000, 25_000), (25_001, 42_000)),
    (40_000, (40_000, 46_000), (46_001, 60_000)),
    (100_000, (100_000, 115_000), (115_001, 140_000)),
])
def test_bands(rank, realistic, safe):
    assert bands(rank) == (realistic, safe)


@pytest.mark.parametrize("rank", [1, 7, 999, 30_001, 1_500_000])
def test_bands_never_overlap_or_turn_around(rank):
    (a, b), (c, d) = bands(rank)
    assert a == rank and a <= b and c == b + 1 and c <= d
