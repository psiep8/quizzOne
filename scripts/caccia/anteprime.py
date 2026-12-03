"""Anteprime del telefono a tessere (C-6): tre viste, ingrandite 4×.

Uso: `.tools/python313/python.exe scripts/caccia/anteprime.py`
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
if str(Path(__file__).resolve().parent) not in sys.path:
    sys.path.insert(0, str(Path(__file__).resolve().parent))
SCENA = ROOT / "apps/frontend/public/assets/treasure-hunt/palata/scene.json"
USCITA = ROOT / "docs/screens/caccia"
VIEW_W_M = 30.0
VIEW_H_M = 14.0
ZOOM = 4


def punto_luogo(scene: dict, nome: str) -> tuple[float, float]:
    for place in scene["places"]:
        if nome.lower() in str(place.get("name", "")).lower():
            return float(place["x"]), float(place["y"])
    raise SystemExit(f"luogo non trovato: {nome}")


def _centro(building: dict) -> tuple[float, float]:
    if "x" in building and "y" in building:
        return float(building["x"]), float(building["y"])
    polygon = building.get("polygon") or []
    if not polygon:
        return (0.0, 0.0)
    return (
        sum(float(point[0]) for point in polygon) / len(polygon),
        sum(float(point[1]) for point in polygon) / len(polygon),
    )


def strada_nel_verde(scene: dict) -> tuple[float, float]:
    """Il punto di strada più lontano dagli edifici: serve la vista «verde»."""
    migliore = (0.0, 0.0)
    distanza = -1.0
    for road in scene["roads"]:
        points = road["points"]
        if len(points) < 2:
            continue
        x, y = points[len(points) // 2]
        vicino = min(
            (
                (_centro(building)[0] - x) ** 2 + (_centro(building)[1] - y) ** 2
                for building in scene["buildings"]
            ),
            default=0.0,
        )
        if vicino > distanza:
            distanza = vicino
            migliore = (float(x), float(y))
    return migliore


def main() -> int:
    from render_phone import render_crop

    scene = json.loads(SCENA.read_text(encoding="utf-8"))
    viste = {
        "c6-rancho": punto_luogo(scene, "El Rancho"),
        "c6-piazza": (float(scene["start"]["x"]), float(scene["start"]["y"])),
        "c6-verde": strada_nel_verde(scene),
    }
    USCITA.mkdir(parents=True, exist_ok=True)
    for nome, (x, y) in viste.items():
        vista = render_crop(scene, x, y, VIEW_W_M, VIEW_H_M)
        grande = vista.resize(
            (vista.width * ZOOM, vista.height * ZOOM), Image.NEAREST
        )
        path = USCITA / f"{nome}.png"
        grande.save(path, "PNG", optimize=True)
        print(f"{path} · {grande.width}x{grande.height}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
