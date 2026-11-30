#!/usr/bin/env python3
"""Atlante 32x32 per la vista da telefono, disegnato apposta (non e' lo zoom
della mappa TV).

La finestra del telefono mostra 20 celle larghe, quindi ogni cella ha il doppio
dei pixel e puo' permettersi dettagli: sabbia con sassolini, prato con ciuffi e
fiori, strada lastricata, tetti a coppi, e soprattutto **muri con porta e
finestra** sul lato sud degli edifici, che e' quello che fa leggere una casa
invece di una macchia di tetto.

Layout: una riga di 9 tile da 32 px, nell'ordine `ORDER`.
"""

from __future__ import annotations

import argparse
from pathlib import Path

from PIL import Image, ImageDraw

TILE = 32
ORDER = (".", "R", "B", "G", "T", "W", "F", "D", "V")

SAND = (215, 196, 140)
SAND_DARK = (185, 166, 116)
SAND_PEBBLE = (166, 148, 104)
GRASS = (124, 179, 86)
GRASS_DARK = (104, 158, 70)
GRASS_LIGHT = (150, 199, 108)
ROAD = (196, 187, 149)
JOINT = (165, 150, 120)
COBBLE_LIGHT = (216, 209, 176)
ROOF = (181, 86, 59)
ROOF_LIGHT = (201, 114, 79)
ROOF_DARK = (140, 61, 40)
PLASTER = (226, 203, 171)
PLASTER_DARK = (196, 172, 141)
PLINTH = (176, 150, 120)
WOOD = (126, 75, 47)
WOOD_DARK = (94, 55, 34)
GLASS = (159, 199, 216)
FRAME = (126, 106, 78)
TRUNK = (75, 54, 34)
CANOPY = (47, 107, 60)
CANOPY_LIGHT = (66, 146, 90)
CANOPY_DARK = (32, 78, 44)
WATER = (53, 109, 155)
WATER_LIGHT = (86, 146, 190)


def _canvas(fill: tuple[int, int, int]) -> tuple[Image.Image, ImageDraw.ImageDraw]:
    image = Image.new("RGBA", (TILE, TILE), fill + (255,))
    return image, ImageDraw.Draw(image)


def _meadow() -> Image.Image:
    """Terreno non mappato: erba incolta con chiazze di terra, non sabbia."""
    image, draw = _canvas((135, 163, 99))
    for x, y in ((4, 5), (10, 9), (17, 4), (24, 8), (29, 15), (7, 18),
                 (14, 23), (21, 19), (27, 26), (3, 29), (12, 12), (22, 29)):
        draw.line((x, y, x, y + 3), fill=(118, 146, 84))
        draw.point((x + 1, y), fill=(160, 186, 120))
    for x, y in ((6, 25), (19, 15), (25, 3)):
        draw.rectangle((x, y, x + 3, y + 1), fill=SAND)
        draw.point((x + 1, y), fill=SAND_DARK)
    return image


def _grass() -> Image.Image:
    image, draw = _canvas(GRASS)
    for x, y in ((3, 6), (9, 3), (16, 8), (23, 5), (28, 12), (6, 15),
                 (13, 19), (20, 16), (26, 21), (4, 24), (11, 27), (24, 29)):
        draw.line((x, y, x, y + 3), fill=GRASS_DARK)
        draw.point((x + 1, y), fill=GRASS_LIGHT)
    for x, y in ((8, 11), (19, 24), (27, 18)):
        draw.point((x, y), fill=(245, 240, 208))
        draw.point((x + 1, y), fill=(245, 240, 208))
    return image


def _road() -> Image.Image:
    image, draw = _canvas(ROAD)
    for y in range(0, TILE, 8):
        draw.line((0, y, TILE - 1, y), fill=JOINT)
    for row, y in enumerate(range(0, TILE, 8)):
        offset = 4 if row % 2 else 0
        for x in range(-8 + offset, TILE, 8):
            draw.line((x, y, x, y + 7), fill=JOINT)
            draw.line((x + 1, y + 1, x + 6, y + 1), fill=COBBLE_LIGHT)
    return image


def _roof() -> Image.Image:
    image, draw = _canvas(ROOF)
    for y in range(0, TILE, 8):
        draw.rectangle((0, y, TILE - 1, y + 2), fill=ROOF_LIGHT)
        draw.line((0, y + 7, TILE - 1, y + 7), fill=ROOF_DARK)
        offset = 4 if (y // 8) % 2 else 0
        for x in range(-8 + offset, TILE, 8):
            draw.line((x, y + 3, x, y + 6), fill=ROOF_DARK)
    return image


def _tree() -> Image.Image:
    image, draw = _canvas(ROOF)
    draw.rectangle((0, 0, TILE - 1, TILE - 1), fill=SAND)
    draw.rectangle((14, 18, 17, TILE - 1), fill=TRUNK)
    draw.ellipse((1, 0, 30, 25), fill=CANOPY, outline=CANOPY_DARK)
    draw.ellipse((5, 3, 14, 10), fill=CANOPY_LIGHT)
    draw.ellipse((19, 8, 26, 13), fill=CANOPY_LIGHT)
    draw.ellipse((3, 20, 12, 25), fill=CANOPY_DARK)
    return image


def _water() -> Image.Image:
    image, draw = _canvas(WATER)
    for y in (6, 15, 24):
        draw.line((2, y, 9, y), fill=WATER_LIGHT)
        draw.line((14, y + 2, 22, y + 2), fill=WATER_LIGHT)
        draw.line((25, y, 30, y), fill=WATER_LIGHT)
    return image


def _wall_base() -> tuple[Image.Image, ImageDraw.ImageDraw]:
    image, draw = _canvas(PLASTER)
    draw.rectangle((0, 24, TILE - 1, TILE - 1), fill=PLINTH)
    draw.line((0, 23, TILE - 1, 23), fill=PLASTER_DARK)
    for x, y in ((4, 6), (25, 11), (9, 17), (19, 3)):
        draw.point((x, y), fill=PLASTER_DARK)
    return image, draw


def _wall() -> Image.Image:
    image, _ = _wall_base()
    return image


def _door() -> Image.Image:
    image, draw = _wall_base()
    draw.rectangle((9, 8, 22, TILE - 1), fill=WOOD_DARK)
    draw.rectangle((10, 9, 21, TILE - 1), fill=WOOD)
    draw.rectangle((14, 9, 17, TILE - 1), fill=WOOD_DARK)
    draw.point((19, 18), fill=(240, 220, 120))
    draw.rectangle((8, TILE - 3, 23, TILE - 1), fill=PLINTH)
    return image


def _window() -> Image.Image:
    image, draw = _wall_base()
    draw.rectangle((8, 6, 23, 17), fill=FRAME)
    draw.rectangle((10, 8, 21, 15), fill=GLASS)
    draw.line((16, 8, 16, 15), fill=FRAME)
    draw.line((10, 11, 21, 11), fill=FRAME)
    return image


BUILDERS = {
    ".": _meadow,
    "R": _road,
    "B": _roof,
    "G": _grass,
    "T": _tree,
    "W": _water,
    "F": _wall,
    "D": _door,
    "V": _window,
}


def build_atlas() -> Image.Image:
    atlas = Image.new("RGBA", (TILE * len(ORDER), TILE), (0, 0, 0, 0))
    for index, code in enumerate(ORDER):
        atlas.paste(BUILDERS[code](), (index * TILE, 0))
    return atlas


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "output",
        nargs="?",
        type=Path,
        default=Path("godot/generated/palata-atlas-phone.png"),
    )
    args = parser.parse_args(argv)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    build_atlas().save(args.output)
    print(f"Atlante telefono {len(ORDER)} tile da {TILE}px in {args.output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
