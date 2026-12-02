#!/usr/bin/env python3
"""Personaggi pixel della Caccia al tesoro: 8 temi × uomo e donna.

Ogni foglio è 120×128 px: 5 colonne da 24 px (fermo + 4 passi) e 4 righe da
32 px (giù, su, sinistra, destra). I colori vengono dalla palette del tema
degli sticker: `filo` per il contorno, `accento` per la maglia, `secondo` per
pantaloni o gonna, `alone` per la pelle, `ombra` per capelli, scarpe e ombra a
terra. Le celle restano trasparenti attorno al personaggio, quindi il telefono
le disegna sopra la mappa senza ritagli.

Uso: `python scripts/caccia/personaggi.py` (o `npm run caccia:personaggi`).
Gli asset finiscono in `apps/frontend/public/assets/treasure-hunt/<paese>/personaggi`.
I fogli personaggio sono versionati (servono alla build da un clone pulito); la
scena e i dati OSM restano locali.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any

from PIL import Image, ImageDraw, ImageFilter, ImageOps

CELL = (24, 32)
COLUMNS = ("fermo", "passo-a", "passo-b", "passo-c", "passo-d")
ROWS = ("giu", "su", "sinistra", "destra")
FEET_PX = 30
ROOT = Path(__file__).resolve().parent
TEMI = ROOT.parent / "stickers" / "temi.json"
DEFAULT_OUT = ROOT.parents[1] / "apps/frontend/public/assets/treasure-hunt/palata/personaggi"

# Per ogni passo: sollevamento gamba sinistra, gamba destra e rimbalzo del busto.
STEPS: dict[str, tuple[int, int, int]] = {
    "fermo": (0, 0, 0),
    "passo-a": (-1, 0, -1),
    "passo-b": (0, 0, 1),
    "passo-c": (0, -1, -1),
    "passo-d": (0, 0, 1),
}


def _rgba(value: str, alpha: int = 255) -> tuple[int, int, int, int]:
    raw = value.lstrip("#")
    return (int(raw[0:2], 16), int(raw[2:4], 16), int(raw[4:6], 16), alpha)


def _rect(
    draw: ImageDraw.ImageDraw, x0: int, y0: int, x1: int, y1: int, color: tuple[int, int, int, int]
) -> None:
    if x1 < x0 or y1 < y0:
        return
    draw.rectangle((x0, y0, x1, y1), fill=color)


def _darkest(*values: str) -> tuple[int, int, int, int]:
    """Il colore più scuro della palette: contorno ed occhi leggibili su carta."""
    return min(
        (_rgba(value) for value in values),
        key=lambda color: 0.2126 * color[0] + 0.7152 * color[1] + 0.0722 * color[2],
    )


def _paint_front(palette: dict[str, str], frame: str, gender: str, *, back: bool) -> Image.Image:
    left, right, bob = STEPS[frame]
    skin = _rgba(palette["alone"])
    hair = _rgba(palette["ombra"])
    shirt = _rgba(palette["accento"])
    pants = _rgba(palette["secondo"])
    shoes = _darkest(palette["fondo"], palette["ombra"], palette["secondo"])
    eye = _darkest(palette["fondo"], palette["ombra"], palette["secondo"], palette["filo"])

    image = Image.new("RGBA", CELL, (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)

    # Gambe e scarpe: la gonna della donna lascia scoperta la gamba.
    leg_top = 20 if gender == "uomo" else 21
    leg_paint = pants if gender == "uomo" else skin
    _rect(draw, 8, leg_top + left, 11, 27 + left, leg_paint)
    _rect(draw, 13, leg_top + right, 16, 27 + right, leg_paint)
    _rect(draw, 8, 28 + left, 11, 29 + left, shoes)
    _rect(draw, 13, 28 + right, 16, 29 + right, shoes)

    if gender == "donna":
        _rect(draw, 5, 17 + bob, 18, 20 + bob, pants)

    torso_bottom = 19 if gender == "uomo" else 16
    _rect(draw, 6, 11 + bob, 17, torso_bottom + bob, shirt)

    # Braccia: manica corta e poi pelle.
    _rect(draw, 4, 11 + bob, 5, 13 + bob, shirt)
    _rect(draw, 4, 14 + bob, 5, 18 + bob, skin)
    _rect(draw, 18, 11 + bob, 19, 13 + bob, shirt)
    _rect(draw, 18, 14 + bob, 19, 18 + bob, skin)

    _rect(draw, 7, 2 + bob, 16, 10 + bob, skin)
    _rect(draw, 7, 2 + bob, 16, 4 + bob, hair)
    if back:
        _rect(draw, 7, 5 + bob, 16, 10 + bob, hair)
    else:
        _rect(draw, 7, 5 + bob, 8, 8 + bob, hair)
        _rect(draw, 15, 5 + bob, 16, 8 + bob, hair)
        _rect(draw, 9, 6 + bob, 10, 7 + bob, eye)
        _rect(draw, 13, 6 + bob, 14, 7 + bob, eye)
        _rect(draw, 11, 9 + bob, 12, 9 + bob, hair)
    if gender == "donna":
        _rect(draw, 6, 5 + bob, 6, 12 + bob, hair)
        _rect(draw, 17, 5 + bob, 17, 12 + bob, hair)
    return image


def _paint_side(palette: dict[str, str], frame: str, gender: str) -> Image.Image:
    left, _right, bob = STEPS[frame]
    skin = _rgba(palette["alone"])
    hair = _rgba(palette["ombra"])
    shirt = _rgba(palette["accento"])
    pants = _rgba(palette["secondo"])
    shoes = _darkest(palette["fondo"], palette["ombra"], palette["secondo"])
    eye = _darkest(palette["fondo"], palette["ombra"], palette["secondo"], palette["filo"])

    image = Image.new("RGBA", CELL, (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)

    leg_top = 20 if gender == "uomo" else 21
    leg_paint = pants if gender == "uomo" else skin
    _rect(draw, 12 - left, leg_top, 15 - left, 27, leg_paint)
    _rect(draw, 12 - left, 28, 15 - left, 29, shoes)
    _rect(draw, 9 + left, leg_top, 12 + left, 27, leg_paint)
    _rect(draw, 9 + left, 28, 12 + left, 29, shoes)

    if gender == "donna":
        _rect(draw, 7, 17 + bob, 17, 20 + bob, pants)

    torso_bottom = 19 if gender == "uomo" else 16
    _rect(draw, 8, 11 + bob, 16, torso_bottom + bob, shirt)

    # Braccio davanti: oscilla come la gamba opposta.
    _rect(draw, 9 + left, 12 + bob, 10 + left, 14 + bob, shirt)
    _rect(draw, 9 + left, 15 + bob, 10 + left, 18 + bob, skin)

    _rect(draw, 8, 2 + bob, 17, 10 + bob, skin)
    _rect(draw, 8, 2 + bob, 17, 4 + bob, hair)
    _rect(draw, 15, 5 + bob, 17, 9 + bob, hair)
    _rect(draw, 7, 7 + bob, 7, 8 + bob, skin)
    _rect(draw, 9, 6 + bob, 10, 7 + bob, eye)
    if gender == "donna":
        _rect(draw, 15, 5 + bob, 17, 13 + bob, hair)
    return image


def _cell(palette: dict[str, str], gender: str, row: str, frame: str) -> Image.Image:
    if row == "giu":
        body = _paint_front(palette, frame, gender, back=False)
    elif row == "su":
        body = _paint_front(palette, frame, gender, back=True)
    else:
        body = _paint_side(palette, frame, gender)
    if row == "destra":
        body = ImageOps.mirror(body)

    # Contorno pieno: allargo l'alfa di un pixel e ci metto sotto il corpo.
    ring = body.getchannel("A").filter(ImageFilter.MaxFilter(3))
    ink = _darkest(palette["fondo"], palette["ombra"], palette["secondo"], palette["filo"])
    outlined = Image.new("RGBA", CELL, ink)
    outlined.putalpha(ring)
    outlined.alpha_composite(body)

    cell = Image.new("RGBA", CELL, (0, 0, 0, 0))
    shadow = _rgba(palette["ombra"], 70)
    ImageDraw.Draw(cell).rectangle((4, 29, 19, 30), fill=shadow)
    cell.alpha_composite(outlined)
    return cell


def sheet(palette: dict[str, str], gender: str) -> Image.Image:
    """Foglio 120×128: colonne di passi, righe di direzione."""
    image = Image.new("RGBA", (len(COLUMNS) * CELL[0], len(ROWS) * CELL[1]), (0, 0, 0, 0))
    for row_index, row in enumerate(ROWS):
        for column_index, frame in enumerate(COLUMNS):
            image.alpha_composite(_cell(palette, gender, row, frame), (column_index * CELL[0], row_index * CELL[1]))
    return image


def write_themes(themes: dict[str, Any], out: Path) -> int:
    if not isinstance(themes, dict) or not themes:
        raise SystemExit("temi.json: nessun tema con palette")
    out.mkdir(parents=True, exist_ok=True)
    for slug, theme in themes.items():
        palette = theme.get("palette") if isinstance(theme, dict) else None
        if not isinstance(palette, dict):
            raise SystemExit(f"temi.json: {slug} non ha la palette")
        for gender in ("uomo", "donna"):
            sheet(palette, gender).save(out / f"{slug}-{gender}.png", "PNG", optimize=True)
    meta = {
        "cell": list(CELL),
        "columns": list(COLUMNS),
        "rows": list(ROWS),
        "feet_px": FEET_PX,
        "files": "<tema>-<genere>.png",
        "temi": list(themes),
    }
    (out / "personaggi.json").write_text(
        json.dumps(meta, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    return len(themes) * 2


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Fogli personaggio della Caccia al tesoro.")
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT, help="cartella dei fogli")
    parser.add_argument("--temi", type=Path, default=TEMI, help="palette degli sticker")
    args = parser.parse_args(argv)
    themes = json.loads(args.temi.read_text(encoding="utf-8"))
    count = write_themes(themes, args.out)
    print(f"personaggi: {count} fogli in {args.out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
