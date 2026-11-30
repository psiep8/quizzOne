#!/usr/bin/env python3
"""Original 16x16 pixel atlas for the Palata treasure-hunt map.

Everything here is hand-placed on a 16x16 grid: no sprite, tile, palette or
name comes from an existing game. I colori seguono quello che si vede dalla
satellite: prato verde, strade beige, tetti in cotto, bosco scuro, acqua blu.

Layout (one row, 16 px per cell):

    R road · B building · G grass · W water · . unknown ground · T tree · P bench
"""

from __future__ import annotations

import argparse
from pathlib import Path

from PIL import Image

TILE_SIZE = 16

# Tinte di servizio per cartelli e attribuzione: lastra scura, testo chiaro.
TONES = ("#0b2416", "#17492a", "#2f7a43", "#9ecf86")

# Quattro tinte per tile, indicizzate dai digit 0-3 nelle maschere qui sotto.
PALETTES = {
    "R": ("#8f8368", "#c4b795", "#b4a684", "#d7cbb0"),  # strada: bordo, lastra, linea, fondo
    "B": ("#b5563b", "#7e3524", "#d4744f", "#e2a07c"),  # tetto in cotto
    "G": ("#4f7f36", "#5d9540", "#7cb356", "#a9d97a"),  # prato
    "W": ("#2a5c86", "#356d9b", "#4a83b4", "#6ba8d6"),  # acqua
    ".": ("#5f7440", "#93a763", "#a7b874", "#b9c98a"),  # campi
    "T": ("#4b3622", "#2f6b3c", "#42925a", "#79c07f"),  # albero: tronco, chioma
    "P": ("#7a6f52", "#8f8261", "#b6a98c", "#d9cdb1"),  # piazza/panca in pietra
}

TILE_ORDER = ("R", "B", "G", "W", ".", "T", "P")
TILE_INDEX = {code: index for index, code in enumerate(TILE_ORDER)}


def _ground(fill: str, overlay: dict[tuple[int, int], str]) -> list[str]:
    rows = [[fill] * TILE_SIZE for _ in range(TILE_SIZE)]
    for (x, y), tone in overlay.items():
        rows[y][x] = tone
    return ["".join(row) for row in rows]


def _road() -> list[str]:
    """Lastre beige con giunti appena accennati: la strada resta piatta."""
    overlay = {}
    for x in range(TILE_SIZE):
        overlay[(x, 0)] = "2"
        overlay[(x, TILE_SIZE - 1)] = "1"
    for y in range(TILE_SIZE):
        overlay[(0, y)] = "2"
        overlay[(TILE_SIZE - 1, y)] = "1"
    overlay[(7, 7)] = "2"
    overlay[(8, 8)] = "1"
    return _ground("3", overlay)


def _building() -> list[str]:
    """Tetto in cotto quasi piatto: due file di coppi appena accennate, senza
    bordi per tile. Con un riquadro su ogni cella i tetti sembravano una griglia
    di mattonelle; cosi' un isolato si legge come un tetto solo."""
    overlay = {}
    for x in range(3, 13):
        overlay[(x, 4)] = "1"
        overlay[(x, 11)] = "1"
    for x in (5, 9, 12):
        overlay[(x, 4)] = "2"
    for x in (4, 7, 12):
        overlay[(x, 11)] = "2"
    overlay[(8, 8)] = "1"
    return _ground("0", overlay)


def _grass() -> list[str]:
    """Mid tone with sparse tufts and a few light tips."""
    overlay = {
        (3, 3): "1", (4, 4): "1", (3, 4): "1",
        (11, 2): "1", (12, 3): "1",
        (7, 9): "1", (8, 10): "1", (7, 10): "1",
        (13, 12): "1", (2, 11): "1", (5, 13): "1",
        (9, 5): "3", (14, 7): "3",
    }
    return _ground("2", overlay)


def _water() -> list[str]:
    """Deep water with light wave dashes."""
    overlay = {
        (2, 4): "3", (3, 4): "3", (4, 3): "3", (5, 3): "3", (6, 4): "3", (7, 4): "3",
        (10, 10): "3", (11, 10): "3", (12, 9): "3", (13, 9): "3",
        (1, 13): "3", (2, 13): "3",
    }
    return _ground("0", overlay)


def _unknown() -> list[str]:
    """Un-mapped ground: a quiet flat tone with a few ink specks."""
    overlay = {(2, 2): "0", (9, 5): "0", (14, 9): "0", (4, 12): "0", (11, 14): "0", (6, 7): "0"}
    return _ground("1", overlay)


# Decorations keep transparency so they can sit on any ground tile.
_TREE = [
    "................",
    "......1111......",
    "....11111111....",
    "...1111111111...",
    "..111113311111..",
    ".11111133111111.",
    ".11111133111111.",
    "1111111331111111",
    "1111111331111111",
    ".11111111111111.",
    "..111111111111..",
    "...1111111111...",
    ".....111111.....",
    "......0000......",
    ".......00.......",
    "......0000......",
]

_BENCH = [
    "................",
    "................",
    "................",
    "................",
    "................",
    "....00000000....",
    "...0333333330...",
    "...0333333330...",
    "...0000000000...",
    "....0......0....",
    "....0......0....",
    "....0......0....",
    "...00......00...",
    "................",
    "................",
    "................",
]

PATTERNS = {
    "R": _road(),
    "B": _building(),
    "G": _grass(),
    "W": _water(),
    ".": _unknown(),
    "T": _TREE,
    "P": _BENCH,
}


def check_patterns() -> None:
    for code, rows in PATTERNS.items():
        if len(rows) != TILE_SIZE or any(len(row) != TILE_SIZE for row in rows):
            raise ValueError(f"Tile {code!r}: serve una griglia {TILE_SIZE}x{TILE_SIZE}.")
        for row in rows:
            for char in row:
                if char not in {".", "0", "1", "2", "3"}:
                    raise ValueError(f"Tile {code!r}: tono sconosciuto {char!r}.")


def build_atlas() -> Image.Image:
    """Return the atlas as RGBA, one tile per column."""
    check_patterns()
    atlas = Image.new("RGBA", (TILE_SIZE * len(TILE_ORDER), TILE_SIZE), (0, 0, 0, 0))
    for column, code in enumerate(TILE_ORDER):
        rows = PATTERNS[code]
        colours = [
            tuple(int(tone[index : index + 2], 16) for index in (1, 3, 5)) + (255,)
            for tone in PALETTES[code]
        ]
        for y, row in enumerate(rows):
            for x, char in enumerate(row):
                if char == ".":
                    continue
                atlas.putpixel((column * TILE_SIZE + x, y), colours[int(char)])
    return atlas


def write_atlas(path: Path) -> Path:
    atlas = build_atlas()
    path.parent.mkdir(parents=True, exist_ok=True)
    atlas.save(path)
    return path


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "output",
        nargs="?",
        type=Path,
        default=Path("godot/generated/palata-atlas.png"),
        help="Percorso del PNG (default: godot/generated/palata-atlas.png)",
    )
    args = parser.parse_args(argv)
    print(f"Atlas {len(TILE_ORDER)} tile da {TILE_SIZE}px in {write_atlas(args.output)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
