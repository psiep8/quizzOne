#!/usr/bin/env python3
"""Original 16x16 walker for the Palata map: four directions, two frames each.

The sheet has one block of eight 16 px frames per character, in the order the
viewer expects:

    down-0 · down-1 · left-0 · left-1 · right-0 · right-1 · up-0 · up-1

Rows are the characters, in this order (see `CHARACTERS`):

    uomo/rossi · uomo/gialli · uomo/blu · uomo/verdi
    donna/rossi · donna/gialli · donna/blu · donna/verdi

Il vestito prende il colore della squadra, il cappello la sua versione scura, la
pelle resta chiara e pantaloni/capelli sono scuri; la donna ha i capelli lunghi e
la gonna. Right is the horizontal mirror of left. Nothing comes from another game.
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

from PIL import Image

TILE = 16
DIRECTIONS = ("down", "left", "right", "up")
FRAMES_PER_DIRECTION = 2
SHEET_ORDER = tuple(
    f"{direction}-{frame}"
    for direction in DIRECTIONS
    for frame in range(FRAMES_PER_DIRECTION)
)

# Colori delle squadre: gli accenti del tema. L'ordine è quello delle righe.
TEAMS = (
    ("rossi", "#ff4d2e"),
    ("gialli", "#ffc53d"),
    ("blu", "#2f5bff"),
    ("verdi", "#8be3c4"),
)
GENDERS = ("uomo", "donna")
CHARACTERS = tuple((gender, team) for gender in GENDERS for team in TEAMS)
OUTLINE = "#15150f"
SKIN = "#f1e4c9"
NEUTRAL = "#3a3a30"


def _darken(hex_color: str, factor: float = 0.55) -> str:
    red, green, blue = (int(hex_color[index : index + 2], 16) for index in (1, 3, 5))
    return "#" + "".join(f"{max(0, round(value * factor)):02x}" for value in (red, green, blue))


def palette_for(team_color: str) -> tuple[str, str, str, str, str]:
    """tone 0 outline · 1 cappello · 2 vestito · 3 pelle · 4 pantaloni/capelli."""
    return (OUTLINE, _darken(team_color), team_color, SKIN, NEUTRAL)


def _blank() -> list[list[str]]:
    return [["." for _ in range(TILE)] for _ in range(TILE)]


def _rect(pixels: list[list[str]], x: int, y: int, width: int, height: int, tone: str) -> None:
    for row in range(y, y + height):
        for column in range(x, x + width):
            if 0 <= column < TILE and 0 <= row < TILE:
                pixels[row][column] = tone


def _put(pixels: list[list[str]], x: int, y: int, tone: str) -> None:
    if 0 <= x < TILE and 0 <= y < TILE:
        pixels[y][x] = tone


def _mirror(pixels: list[list[str]]) -> list[list[str]]:
    return [list(reversed(row)) for row in pixels]


def _outline(pixels: list[list[str]]) -> list[list[str]]:
    """One dark pixel around the figure: invisible on grass, clear on paving."""
    outlined = [row[:] for row in pixels]
    for y in range(TILE):
        for x in range(TILE):
            if pixels[y][x] != ".":
                continue
            neighbours = ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1))
            if any(0 <= nx < TILE and 0 <= ny < TILE and pixels[ny][nx] != "." for nx, ny in neighbours):
                outlined[y][x] = "0"
    return outlined


def _hat(pixels: list[list[str]]) -> None:
    _rect(pixels, 5, 1, 6, 1, "1")    # cupola
    _rect(pixels, 4, 2, 8, 1, "1")    # fascia
    _rect(pixels, 3, 3, 10, 1, "1")   # visiera


def _legs(pixels: list[list[str]], frame: int, left: int = 5, right: int = 9) -> None:
    if frame == 0:
        _rect(pixels, left, 12, 2, 3, "4")
        _rect(pixels, right, 12, 2, 3, "4")
        _rect(pixels, left, 15, 2, 1, "0")
        _rect(pixels, right, 15, 2, 1, "0")
    else:
        _rect(pixels, left, 12, 2, 2, "4")
        _rect(pixels, left - 1, 14, 3, 1, "0")
        _rect(pixels, right, 13, 2, 2, "4")
        _rect(pixels, right, 15, 2, 1, "0")


def _skirt(pixels: list[list[str]], frame: int) -> None:
    """Gonna al posto dei pantaloni: la sagoma resta riconoscibile."""
    _rect(pixels, 3, 11, 10, 3, "2")
    _rect(pixels, 5, 14, 2, 1, "4")
    _rect(pixels, 9, 14, 2, 1, "4")
    if frame == 0:
        _rect(pixels, 5, 15, 2, 1, "0")
        _rect(pixels, 9, 15, 2, 1, "0")
    else:
        _rect(pixels, 4, 15, 3, 1, "0")
        _rect(pixels, 9, 15, 3, 1, "0")


def _body(pixels: list[list[str]]) -> None:
    _rect(pixels, 4, 9, 8, 3, "2")    # torso
    _rect(pixels, 4, 11, 8, 1, "4")   # cintura
    _rect(pixels, 3, 9, 1, 2, "3")    # mani
    _rect(pixels, 12, 9, 1, 2, "3")


def _front(frame: int, donna: bool = False) -> list[list[str]]:
    pixels = _blank()
    _hat(pixels)
    _rect(pixels, 4, 4, 8, 4, "3")    # viso
    if donna:
        _rect(pixels, 3, 4, 1, 6, "4")
        _rect(pixels, 12, 4, 1, 6, "4")
    _put(pixels, 6, 5, "0")
    _put(pixels, 9, 5, "0")           # occhi
    _body(pixels)
    if donna:
        _skirt(pixels, frame)
    else:
        _legs(pixels, frame)
    return pixels


def _back(frame: int, donna: bool = False) -> list[list[str]]:
    pixels = _blank()
    _hat(pixels)
    _rect(pixels, 4, 4, 8, 4, "4")    # nuca/capelli invece degli occhi
    if donna:
        _rect(pixels, 3, 4, 1, 8, "4")
        _rect(pixels, 12, 4, 1, 8, "4")
    _body(pixels)
    if donna:
        _skirt(pixels, frame)
    else:
        _legs(pixels, frame)
    return pixels


def _profile(frame: int, donna: bool = False) -> list[list[str]]:
    pixels = _blank()
    _rect(pixels, 5, 1, 5, 1, "1")
    _rect(pixels, 4, 2, 7, 1, "1")
    _rect(pixels, 3, 3, 10, 1, "1")
    _rect(pixels, 5, 4, 6, 4, "3")
    if donna:
        _rect(pixels, 10, 4, 1, 6, "4")
    _put(pixels, 6, 5, "0")           # un occhio, di profilo
    _body(pixels)
    if donna:
        _skirt(pixels, frame)
    else:
        _legs(pixels, frame, left=5, right=8)
    return pixels


def build_frame(name: str, donna: bool = False) -> list[list[str]]:
    direction, frame = name.split("-")
    frame = int(frame)
    if direction == "down":
        pixels = _front(frame, donna)
    elif direction == "up":
        pixels = _back(frame, donna)
    elif direction == "left":
        pixels = _profile(frame, donna)
    else:
        return _mirror(_outline(_profile(frame, donna)))
    return _outline(pixels)


def build_sheet(team_color: str = TEAMS[0][1], donna: bool = False) -> Image.Image:
    sheet = Image.new("RGBA", (TILE * len(SHEET_ORDER), TILE), (0, 0, 0, 0))
    colours = [
        tuple(int(tone[index : index + 2], 16) for index in (1, 3, 5)) + (255,)
        for tone in palette_for(team_color)
    ]
    for index, name in enumerate(SHEET_ORDER):
        pixels = build_frame(name, donna)
        for y, row in enumerate(pixels):
            for x, char in enumerate(row):
                if char == ".":
                    continue
                sheet.putpixel((index * TILE + x, y), colours[int(char)])
    return sheet


def build_sheets() -> Image.Image:
    """One PNG with a 16 px row per character (see CHARACTERS)."""
    sheet = Image.new(
        "RGBA", (TILE * len(SHEET_ORDER), TILE * len(CHARACTERS)), (0, 0, 0, 0)
    )
    for row, (gender, (_, color)) in enumerate(CHARACTERS):
        character = build_sheet(color, gender == "donna")
        sheet.paste(character, (0, row * TILE))
    return sheet


def write_sheet(path: Path) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    build_sheets().save(path)
    return path


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "output",
        nargs="?",
        type=Path,
        default=Path("godot/generated/palata-characters.png"),
        help="Percorso del PNG (default: godot/generated/palata-characters.png)",
    )
    args = parser.parse_args(argv)
    print(
        f"Personaggi {len(CHARACTERS)} (2 generi x 4 squadre) x {len(SHEET_ORDER)} frame "
        f"da {TILE}px in {write_sheet(args.output)}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
