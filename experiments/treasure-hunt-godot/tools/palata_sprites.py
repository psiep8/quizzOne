#!/usr/bin/env python3
"""Original 16x16 walker for the Palata map: four directions, two frames each.

The sheet is one row of eight 16 px frames, in the order the viewer expects:

    down-0 · down-1 · left-0 · left-1 · right-0 · right-1 · up-0 · up-1

Right is the horizontal mirror of left. Only the four tones of the map palette
are used, plus transparency; nothing comes from another game. The figure gets a
one-pixel dark outline so it stays readable both on dark ground and on the pale
paving of the streets.
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))

from palata_atlas import TONES  # noqa: E402

TILE = 16
DIRECTIONS = ("down", "left", "right", "up")
FRAMES_PER_DIRECTION = 2
SHEET_ORDER = tuple(
    f"{direction}-{frame}"
    for direction in DIRECTIONS
    for frame in range(FRAMES_PER_DIRECTION)
)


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


def _legs(pixels: list[list[str]], frame: int, left: int = 5, right: int = 9) -> None:
    if frame == 0:
        _rect(pixels, left, 12, 2, 2, "2")
        _rect(pixels, right, 12, 2, 2, "2")
        _rect(pixels, left, 14, 2, 1, "3")
        _rect(pixels, right, 14, 2, 1, "3")
    else:
        _rect(pixels, left, 12, 2, 1, "2")
        _rect(pixels, left - 1, 13, 3, 1, "3")
        _rect(pixels, right, 13, 2, 2, "2")
        _rect(pixels, right, 15, 2, 1, "3")


def _body(pixels: list[list[str]]) -> None:
    _rect(pixels, 7, 9, 2, 1, "2")    # neck
    _rect(pixels, 4, 9, 8, 3, "2")    # torso
    _rect(pixels, 4, 11, 8, 1, "0")   # belt
    _rect(pixels, 3, 9, 1, 3, "2")    # arms
    _rect(pixels, 12, 9, 1, 3, "2")


def _front(frame: int) -> list[list[str]]:
    pixels = _blank()
    _rect(pixels, 5, 2, 6, 1, "3")    # hat crown
    _rect(pixels, 4, 3, 8, 2, "3")    # hat
    _rect(pixels, 3, 5, 10, 1, "2")   # brim
    _rect(pixels, 4, 6, 8, 3, "3")    # face
    _put(pixels, 6, 7, "0")
    _put(pixels, 9, 7, "0")           # eyes
    _body(pixels)
    _legs(pixels, frame)
    return pixels


def _back(frame: int) -> list[list[str]]:
    pixels = _blank()
    _rect(pixels, 5, 2, 6, 1, "3")
    _rect(pixels, 4, 3, 8, 2, "3")
    _rect(pixels, 3, 5, 10, 1, "2")
    _rect(pixels, 4, 6, 8, 3, "3")
    _rect(pixels, 4, 8, 8, 1, "2")    # hair line instead of eyes
    _body(pixels)
    _legs(pixels, frame)
    return pixels


def _profile(frame: int) -> list[list[str]]:
    pixels = _blank()
    _rect(pixels, 5, 2, 6, 1, "3")
    _rect(pixels, 4, 3, 7, 2, "3")
    _rect(pixels, 3, 5, 9, 1, "2")
    _rect(pixels, 5, 6, 6, 3, "3")
    _put(pixels, 6, 7, "0")           # one eye, in profile
    _body(pixels)
    _legs(pixels, frame, left=5, right=8)
    return pixels


def build_frame(name: str) -> list[list[str]]:
    direction, frame = name.split("-")
    frame = int(frame)
    if direction == "down":
        pixels = _front(frame)
    elif direction == "up":
        pixels = _back(frame)
    elif direction == "left":
        pixels = _profile(frame)
    else:
        pixels = _mirror(_outline(_profile(frame)))
        return pixels
    return _outline(pixels)


def build_sheet() -> Image.Image:
    sheet = Image.new("RGBA", (TILE * len(SHEET_ORDER), TILE), (0, 0, 0, 0))
    colours = [
        tuple(int(tone[index : index + 2], 16) for index in (1, 3, 5)) + (255,)
        for tone in TONES
    ]
    for index, name in enumerate(SHEET_ORDER):
        pixels = build_frame(name)
        for y, row in enumerate(pixels):
            for x, char in enumerate(row):
                if char == ".":
                    continue
                sheet.putpixel((index * TILE + x, y), colours[int(char)])
    return sheet


def write_sheet(path: Path) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    build_sheet().save(path)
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
    print(f"Omino {len(SHEET_ORDER)} frame da {TILE}px in {write_sheet(args.output)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
