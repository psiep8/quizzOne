#!/usr/bin/env python3
"""Walker sheet della mappa: quattro direzioni, due frame, 32 px per frame.

Il foglio ha un blocco di otto frame da 32 px per personaggio, nell'ordine che
il visualizzatore si aspetta:

    giù-0 · giù-1 · sinistra-0 · sinistra-1 · destra-0 · destra-1 · su-0 · su-1

Le righe sono i personaggi, in quest'ordine (`CHARACTERS`):

    uomo/rossi · uomo/gialli · uomo/blu · uomo/verdi
    donna/rossi · donna/gialli · donna/blu · donna/verdi

A 32 px la figura può permettersi il dettaglio che a 16 px non c'era: capelli,
occhi con il bianco, naso, colletto, camicia con luce e ombra, cintura, scarpe
di cuoio. Il vestito prende il colore della squadra, il cappello la sua versione
scura, la pelle resta chiara e pantaloni/capelli sono scuri; la donna ha i
capelli lunghi e la gonna. Destra è lo specchio di sinistra.
"""

from __future__ import annotations

import argparse
from pathlib import Path

from PIL import Image

TILE = 32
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

# Toni: 0 contorno · 1 cappello · 2 vestito · 3 pelle · 4 capelli/pantaloni
# · 5 ombra pelle · 6 luce vestito · 7 carta (colletto, bianco occhi)
# · 8 cuoio (scarpe, cintura) · 9 luce cappello
OUTLINE = "#15150f"
SKIN = "#f1e4c9"
SKIN_SHADOW = "#d8bf99"
HAIR = "#332a22"
LEATHER = "#6b4a2f"
PAPER = "#fff6e3"


def _mix(hex_color: str, other: str, amount: float) -> str:
    left = [int(hex_color[index : index + 2], 16) for index in (1, 3, 5)]
    right = [int(other[index : index + 2], 16) for index in (1, 3, 5)]
    return "#" + "".join(
        f"{round(a + (b - a) * amount):02x}" for a, b in zip(left, right)
    )


def palette_for(team_color: str) -> tuple[str, ...]:
    return (
        OUTLINE,
        _mix(team_color, "#000000", 0.45),
        team_color,
        SKIN,
        HAIR,
        SKIN_SHADOW,
        _mix(team_color, "#ffffff", 0.35),
        PAPER,
        LEATHER,
        _mix(team_color, "#ffffff", 0.6),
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
    """Un pixel scuro intorno alla figura: si stacca da prato e lastricato."""
    outlined = [row[:] for row in pixels]
    for y in range(TILE):
        for x in range(TILE):
            if pixels[y][x] != ".":
                continue
            neighbours = (
                (x + 1, y),
                (x - 1, y),
                (x, y + 1),
                (x, y - 1),
            )
            if any(
                0 <= nx < TILE and 0 <= ny < TILE and pixels[ny][nx] != "."
                for nx, ny in neighbours
            ):
                outlined[y][x] = "0"
    return outlined


def _cap(pixels: list[list[str]], wide: bool = False) -> None:
    _rect(pixels, 10, 2, 12, 1, "1")
    _rect(pixels, 9, 3, 14, 2, "1")
    _rect(pixels, 12, 3, 6, 1, "9")      # luce sul cocuzzolo
    _rect(pixels, 8, 5, 16, 1, "1")      # visiera
    if wide:
        _rect(pixels, 7, 5, 18, 1, "1")


def _legs(pixels: list[list[str]], frame: int, shift: int = 0) -> None:
    if frame == 0:
        _rect(pixels, 12 + shift, 23, 3, 6, "4")
        _rect(pixels, 17 + shift, 23, 3, 6, "4")
        _rect(pixels, 11 + shift, 29, 4, 2, "8")
        _rect(pixels, 17 + shift, 29, 4, 2, "8")
    else:
        _rect(pixels, 11 + shift, 23, 3, 5, "4")
        _rect(pixels, 10 + shift, 28, 4, 2, "8")
        _rect(pixels, 18 + shift, 24, 3, 4, "4")
        _rect(pixels, 18 + shift, 28, 4, 2, "8")


def _skirt(pixels: list[list[str]], frame: int) -> None:
    _rect(pixels, 10, 21, 12, 4, "2")
    _rect(pixels, 11, 21, 10, 1, "6")    # luce sul fianco
    _rect(pixels, 12, 25, 2, 4, "3")     # gambe
    _rect(pixels, 18, 25, 2, 4, "3")
    if frame == 0:
        _rect(pixels, 11, 29, 4, 2, "8")
        _rect(pixels, 17, 29, 4, 2, "8")
    else:
        _rect(pixels, 10, 29, 4, 2, "8")
        _rect(pixels, 18, 28, 4, 2, "8")


def _torso(pixels: list[list[str]], frame: int) -> None:
    _rect(pixels, 11, 14, 10, 8, "2")    # camicia
    _rect(pixels, 13, 15, 3, 6, "6")     # luce
    _rect(pixels, 20, 15, 1, 7, "1")     # ombra sul fianco
    _rect(pixels, 13, 14, 6, 1, "7")     # colletto
    _rect(pixels, 16, 15, 1, 6, "1")     # abbottonatura
    _rect(pixels, 11, 22, 10, 1, "8")    # cintura
    swing = 1 if frame == 1 else 0
    _rect(pixels, 9, 15, 2, 4 + swing, "2")
    _put(pixels, 9, 19 + swing, "3")
    _put(pixels, 10, 19 + swing, "3")
    _rect(pixels, 21, 15, 2, 5 - swing, "2")
    _put(pixels, 21, 20 - swing, "3")
    _put(pixels, 22, 20 - swing, "3")


def _front(frame: int, donna: bool = False) -> list[list[str]]:
    pixels = _blank()
    _cap(pixels)
    _rect(pixels, 11, 6, 10, 7, "3")     # viso
    _rect(pixels, 20, 7, 1, 6, "5")      # ombra sul lato destro
    _rect(pixels, 10, 8, 1, 4, "4")      # basette / capelli
    _rect(pixels, 21, 8, 1, 4, "4")
    _rect(pixels, 12, 8, 3, 1, "4")      # sopracciglia
    _rect(pixels, 17, 8, 3, 1, "4")
    _rect(pixels, 13, 9, 2, 2, "7")      # occhi
    _rect(pixels, 17, 9, 2, 2, "7")
    _put(pixels, 14, 10, "0")
    _put(pixels, 18, 10, "0")
    _rect(pixels, 15, 11, 2, 1, "5")     # naso
    _rect(pixels, 15, 12, 2, 1, "5")     # bocca
    _rect(pixels, 10, 10, 1, 2, "3")     # orecchie
    _rect(pixels, 21, 10, 1, 2, "3")
    _rect(pixels, 14, 13, 4, 1, "5")     # collo
    if donna:
        _rect(pixels, 10, 7, 1, 8, "4")
        _rect(pixels, 21, 7, 1, 8, "4")
        _rect(pixels, 11, 6, 10, 1, "4")
    _torso(pixels, frame)
    if donna:
        _skirt(pixels, frame)
    else:
        _legs(pixels, frame)
    return pixels


def _back(frame: int, donna: bool = False) -> list[list[str]]:
    pixels = _blank()
    _cap(pixels)
    _rect(pixels, 11, 6, 10, 7, "4")     # nuca: solo capelli
    _rect(pixels, 12, 7, 8, 4, "4")
    _rect(pixels, 14, 11, 4, 1, "5")     # collo
    if donna:
        _rect(pixels, 10, 7, 1, 10, "4")
        _rect(pixels, 21, 7, 1, 10, "4")
    _torso(pixels, frame)
    _rect(pixels, 11, 14, 10, 8, "2")
    _rect(pixels, 15, 15, 3, 6, "6")     # schiena con la luce del palco
    _rect(pixels, 11, 22, 10, 1, "8")
    if donna:
        _skirt(pixels, frame)
    else:
        _legs(pixels, frame)
    return pixels


def _profile(frame: int, donna: bool = False) -> list[list[str]]:
    """Di profilo si vede un braccio, una gamba davanti e il naso."""
    pixels = _blank()
    _cap(pixels, wide=True)
    _rect(pixels, 12, 6, 9, 7, "3")
    _rect(pixels, 19, 6, 2, 7, "4")      # capelli dietro
    _put(pixels, 10, 10, "3")            # naso
    _put(pixels, 10, 11, "5")
    _rect(pixels, 13, 9, 2, 2, "7")      # occhio
    _put(pixels, 13, 10, "0")
    _rect(pixels, 14, 8, 3, 1, "4")
    _rect(pixels, 14, 12, 3, 1, "5")     # bocca
    _rect(pixels, 14, 13, 4, 1, "5")
    if donna:
        _rect(pixels, 19, 7, 1, 9, "4")
    _torso(pixels, frame)
    _rect(pixels, 11, 14, 10, 8, "2")
    _rect(pixels, 12, 15, 2, 6, "6")
    _rect(pixels, 9, 16, 2, 4, "2")      # braccio davanti
    _put(pixels, 9, 20, "3")
    _put(pixels, 10, 20, "3")
    if donna:
        _skirt(pixels, frame)
    else:
        _legs(pixels, frame, shift=-1)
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
    """Un PNG con una riga da 32 px per personaggio (vedi `CHARACTERS`)."""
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
        default=Path("godot/generated/characters.png"),
        help="Percorso del PNG (default: godot/generated/characters.png)",
    )
    args = parser.parse_args(argv)
    print(
        f"Personaggi {len(CHARACTERS)} (2 generi x 4 squadre) x {len(SHEET_ORDER)} frame "
        f"da {TILE}px in {write_sheet(args.output)}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
