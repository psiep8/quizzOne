"""Arredi solidi della mappa: fontane e banchi del mercato.

Le posizioni non sono decorative e basta: la stessa lista serve alla maschera
calpestabile e al disegno del telefono. Così il giocatore non attraversa la
fontana o il banco, e la regola vale per ogni mappa con una piazza, non solo
per Palata.
"""

from __future__ import annotations

import hashlib
import math
from typing import Any

from shapely.geometry import Point, Polygon

FOUNTAIN_RADIUS_M = 1.6
STALL_W_M = 2.4
STALL_H_M = 1.6
# Margine attorno all'oggetto: il giocatore si ferma prima del bordo visibile.
CLEARANCE_M = 0.35
STALL_STEP_M = 4.0
STALL_HASH_MOD = 23
START_CLEAR_M = 8.0
FOUNTAIN_CLEAR_M = 9.0
EDGE_CLEAR_M = 2.5
ROAD_CLEAR_M = 1.5


def _hash(*parts: int | str) -> int:
    digest = hashlib.blake2b("|".join(str(part) for part in parts).encode(), digest_size=4)
    return int.from_bytes(digest.digest(), "big")


def _start(scene: dict[str, Any]) -> tuple[float, float]:
    start = scene.get("start")
    if isinstance(start, dict) and "x" in start and "y" in start:
        return float(start["x"]), float(start["y"])
    return float(scene.get("width_m", 0)) / 2, float(scene.get("height_m", 0)) / 2


def _squares(scene: dict[str, Any]) -> list[Polygon]:
    result: list[Polygon] = []
    for area in scene.get("areas", []):
        if area.get("kind") != "square":
            continue
        points = [(float(x), float(y)) for x, y in area.get("polygon", [])]
        if len(points) < 3:
            continue
        polygon = Polygon(points)
        if not polygon.is_valid:
            polygon = polygon.buffer(0)
        if not polygon.is_empty:
            result.append(polygon)
    return result


def _on_road(scene: dict[str, Any], x: float, y: float) -> bool:
    for road in scene.get("roads", []):
        points = [(float(px), float(py)) for px, py in road.get("points", [])]
        half = max(1.0, float(road.get("width_m", 4.0)) / 2) + ROAD_CLEAR_M
        for (ax, ay), (bx, by) in zip(points, points[1:]):
            dx, dy = bx - ax, by - ay
            length = dx * dx + dy * dy
            if length <= 0:
                continue
            t = max(0.0, min(1.0, ((x - ax) * dx + (y - ay) * dy) / length))
            if math.hypot(x - (ax + dx * t), y - (ay + dy * t)) <= half:
                return True
    return False


def piazza_fountains(scene: dict[str, Any]) -> list[dict[str, Any]]:
    """Una fontana al centro di ogni piazza, lontana dalla partenza e dalle vie."""
    sx, sy = _start(scene)
    result: list[dict[str, Any]] = []
    for polygon in _squares(scene):
        centroid = polygon.centroid
        cx, cy = centroid.x, centroid.y
        if math.hypot(cx - sx, cy - sy) < FOUNTAIN_CLEAR_M:
            candidates = (
                (sx, sy - 12.0),
                (sx + 12.0, sy),
                (sx, sy + 12.0),
                (sx - 12.0, sy),
            )
            for px, py in candidates:
                if polygon.contains(Point(px, py)) and not _on_road(scene, px, py):
                    cx, cy = px, py
                    break
        if not polygon.contains(Point(cx, cy)) or _on_road(scene, cx, cy):
            continue
        if any(math.hypot(cx - item["x"], cy - item["y"]) < 6.0 for item in result):
            continue
        result.append(
            {
                "kind": "fountain",
                "x": round(cx, 2),
                "y": round(cy, 2),
                "radius_m": FOUNTAIN_RADIUS_M,
            }
        )
    return result


def market_stalls(scene: dict[str, Any]) -> list[dict[str, Any]]:
    """Banchi su una griglia regolare dentro le piazze, mai sulla strada."""
    sx, sy = _start(scene)
    fountains = piazza_fountains(scene)
    result: list[dict[str, Any]] = []
    for polygon in _squares(scene):
        min_x, min_y, max_x, max_y = polygon.bounds
        x = math.ceil(min_x / STALL_STEP_M) * STALL_STEP_M
        while x < max_x:
            y = math.ceil(min_y / STALL_STEP_M) * STALL_STEP_M
            while y < max_y:
                point = Point(x, y)
                if (
                    polygon.contains(point)
                    and polygon.boundary.distance(point) >= EDGE_CLEAR_M
                    and math.hypot(x - sx, y - sy) >= START_CLEAR_M
                    and not _on_road(scene, x, y)
                    and all(
                        math.hypot(x - fountain["x"], y - fountain["y"]) >= 4.0
                        for fountain in fountains
                    )
                    and _hash(round(x), round(y)) % STALL_HASH_MOD == 0
                ):
                    result.append(
                        {
                            "kind": "stall",
                            "x": round(x, 2),
                            "y": round(y, 2),
                            "w_m": STALL_W_M,
                            "h_m": STALL_H_M,
                        }
                    )
                y += STALL_STEP_M
            x += STALL_STEP_M
    return result


def build_props(scene: dict[str, Any]) -> dict[str, list[dict[str, Any]]]:
    fountains = piazza_fountains(scene)
    return {"fountains": fountains, "stalls": market_stalls(scene)}


def prop_footprints(scene: dict[str, Any]) -> list[dict[str, Any]]:
    props = scene.get("props")
    if not isinstance(props, dict):
        props = build_props(scene)
    return list(props.get("fountains", [])) + list(props.get("stalls", []))
