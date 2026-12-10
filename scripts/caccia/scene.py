"""Costruzione della scena vettoriale, maschera calpestabile e controlli."""

from __future__ import annotations

import hashlib
import json
import math
from collections import deque
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from PIL import Image, ImageChops, ImageDraw
from shapely.geometry import LineString, MultiLineString, MultiPolygon, Polygon, box

from geometry import (
    LocalProjection,
    clean_polygon,
    clip_to_crop,
    crop_bbox,
    density_center,
    dominant_angle,
    line_to_scene,
    orthogonalize,
    polygon_to_scene,
)
from osm_source import Feature, OsmData, automatic_places, features_from_osm
from props import build_props, prop_footprints

# C-7: anche la vegetazione coltivata e la macchia si attraversano: solo
# l'acqua e il bosco fitto bloccano il passo.
WALKABLE_AREA_KINDS = {
    "grass",
    "pitch",
    "square",
    "scrub",
    "orchard",
    "vineyard",
    "farmland",
}
BLOCKING_AREA_KINDS = {"water", "woods"}
SCENE_FORMAT = 1
CELL_METERS = 1.0


@dataclass
class Mask:
    width: int
    height: int
    data: bytearray
    walkable: int
    start_component: int
    reachable_mask: bytearray
    start: tuple[int, int]
    start_distance_m: float
    building_overlap: int
    largest_component: int
    raw_walkable: int
    raw_largest_component: int


def load_override(path: Path | None) -> dict[str, Any]:
    if path is None:
        return {}
    if not path.exists():
        raise ValueError(f"Override dei luoghi non trovato: {path}")
    payload = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(payload, dict):
        raise ValueError(f"{path}: l'override deve essere un oggetto JSON.")
    if "start" not in payload:
        raise ValueError(f"{path}: manca 'start'.")
    return payload


def choose_density_center(
    data: OsmData, *, lon: float, lat: float, radius_m: float
) -> tuple[float, float]:
    """Centro dei tetti vicini al geocode, pesato per area.

    Il centro comunale di un paese grande comprende campagne: qui interessa il
    nucleo costruito. Se il geocode e' gia' sul paese, il risultato resta li'.
    """
    projection = LocalProjection(lon, lat)
    points: list[tuple[float, float]] = []
    weights: list[float] = []
    for feature in features_from_osm(data):
        if feature.kind != "building":
            continue
        for ring in feature.coordinates:
            points_ring = [projection.project(x, y) for x, y in ring]
            polygon = Polygon(points_ring)
            if polygon.is_empty:
                continue
            if math.hypot(polygon.centroid.x, polygon.centroid.y) > max(2500.0, radius_m * 2.5):
                continue
            points.append((polygon.centroid.x, polygon.centroid.y))
            weights.append(max(1.0, polygon.area))
    if not points:
        return lon, lat
    x, y = density_center(points, weights)
    return projection.unproject(x, y)


def _split_polygon(geometry: Any) -> list[Polygon]:
    if isinstance(geometry, Polygon):
        return [geometry]
    if isinstance(geometry, MultiPolygon):
        return list(geometry.geoms)
    return []


def _scene_polygons(
    feature: Feature,
    projection: LocalProjection,
    *,
    min_x: float,
    max_y: float,
    width: int,
    height: int,
    orthogonal: bool,
) -> list[dict[str, Any]]:
    rings = [[projection.project(lon, lat) for lon, lat in ring] for ring in feature.coordinates]
    if not rings or len(rings[0]) < 3:
        return []
    polygon = clean_polygon(Polygon(rings[0], rings[1:]))
    if polygon is None:
        return []
    cropped = clip_to_crop(polygon, width=width, height=height, min_x=min_x, max_y=max_y)
    result: list[dict[str, Any]] = []
    for part in _split_polygon(cropped):
        if part.area < 2.0:
            continue
        method = "originale"
        if orthogonal:
            part, method = orthogonalize(part)
        coords = polygon_to_scene(part, min_x=min_x, max_y=max_y, width=width, height=height)
        if len(coords) < 3:
            continue
        result.append(
            {
                "polygon": coords,
                "area_m2": round(part.area, 1),
                "angle": round(dominant_angle(part), 1),
                "method": method,
            }
        )
    return result


def _scene_lines(
    feature: Feature,
    projection: LocalProjection,
    *,
    min_x: float,
    max_y: float,
    width: int,
    height: int,
) -> list[list[list[float]]]:
    points = [projection.project(lon, lat) for lon, lat in feature.coordinates]
    line = LineString(points)
    clipped = clip_to_crop(line, width=width, height=height, min_x=min_x, max_y=max_y)
    lines: list[LineString] = []
    if isinstance(clipped, LineString):
        lines = [clipped]
    elif isinstance(clipped, MultiLineString):
        lines = list(clipped.geoms)
    result = []
    for part in lines:
        coords = line_to_scene(
            list(part.coords), min_x=min_x, max_y=max_y, width=width, height=height
        )
        if len(coords) >= 2:
            result.append(coords)
    return result


def _place_short(name: str, limit: int = 22) -> str:
    text = " ".join(name.upper().split())
    return text if len(text) <= limit else text[: limit - 1].rstrip() + "…"


def _auto_places(
    data: OsmData,
    *,
    center: tuple[float, float],
    radius: float,
    height: float,
    min_x: float,
    max_y: float,
) -> list[dict[str, Any]]:
    projection = LocalProjection(*center)
    results = []
    for place in automatic_places(data, features_from_osm(data)):
        x, y = projection.project(place["lon"], place["lat"])
        if not (min_x <= x <= min_x + radius * 2 and max_y - height <= y <= max_y):
            continue
        results.append({**place, "x": round(x - min_x, 2), "y": round(max_y - y, 2)})
    priority = {
        "monument": 0,
        "church": 1,
        "townhall": 2,
        "square": 3,
        "school": 4,
        "sport": 5,
        "bar": 6,
        "service": 7,
    }
    results.sort(key=lambda item: (priority.get(item["kind"], 99), item["name"]))
    return results[:40]


def _merge_places(
    data: OsmData,
    override: dict[str, Any],
    *,
    center: tuple[float, float],
    radius: float,
    height: float,
    min_x: float,
    max_y: float,
) -> list[dict[str, Any]]:
    projection = LocalProjection(*center)
    merged = _auto_places(
        data,
        center=center,
        radius=radius,
        height=height,
        min_x=min_x,
        max_y=max_y,
    ) if override.get("auto_places", True) else []
    manual = override.get("places") or []
    for item in manual:
        if not all(key in item for key in ("id", "name", "lon", "lat")):
            raise ValueError("Ogni luogo manuale deve avere id, name, lon e lat.")
        x, y = projection.project(float(item["lon"]), float(item["lat"]))
        new_place = {
            "id": str(item["id"]),
            "name": str(item["name"]),
            "short": str(item.get("short") or _place_short(str(item["name"]))),
            "kind": str(item.get("kind") or "monument"),
            "min_zoom": int(item.get("min_zoom") or 0),
            "lon": float(item["lon"]),
            "lat": float(item["lat"]),
            "x": round(x - min_x, 2),
            "y": round(max_y - y, 2),
            "source": "override",
        }
        if "max_snap_m" in item:
            new_place["max_snap_m"] = float(item["max_snap_m"])
        replaced = False
        for index, existing in enumerate(merged):
            same_id = existing.get("id") == new_place["id"]
            if existing.get("source") == "override" and not same_id:
                continue
            near = math.hypot(existing["x"] - new_place["x"], existing["y"] - new_place["y"]) < 24
            if same_id or near:
                merged[index] = new_place
                replaced = True
                break
        if not replaced:
            merged.append(new_place)
    return merged


def _start_requested(
    override: dict[str, Any],
    *,
    center: tuple[float, float],
    min_x: float,
    max_y: float,
) -> tuple[float, float] | None:
    start = override.get("start")
    if not isinstance(start, dict):
        return None
    if "lon" not in start or "lat" not in start:
        raise ValueError("Lo start manuale deve avere lon e lat.")
    projection = LocalProjection(*center)
    x, y = projection.project(float(start["lon"]), float(start["lat"]))
    return x - min_x, max_y - y


def _index(width: int, x: int, y: int) -> int:
    return y * width + x


def _nearest_in_mask(
    mask: bytearray, width: int, height: int, x: float, y: float, max_radius: int
) -> tuple[int, int, float] | None:
    cx, cy = int(round(x)), int(round(y))
    for radius in range(max_radius + 1):
        best: tuple[float, int, int] | None = None
        for dy in range(-radius, radius + 1):
            for dx in range(-radius, radius + 1):
                if max(abs(dx), abs(dy)) != radius:
                    continue
                px, py = cx + dx, cy + dy
                if 0 <= px < width and 0 <= py < height and mask[_index(width, px, py)]:
                    distance = math.hypot(px + 0.5 - x, py + 0.5 - y)
                    candidate = (distance, py, px)
                    if best is None or candidate < best:
                        best = candidate
        if best is not None:
            distance, py, px = best
            return px, py, distance
    return None


def _component_mask(
    mask: bytearray, width: int, height: int, seed: int
) -> tuple[bytearray, int]:
    """Componente 4-connesso che contiene seed."""
    component = bytearray(width * height)
    if not (0 <= seed < width * height) or not mask[seed]:
        return component, 0
    queue = deque([seed])
    component[seed] = 1
    size = 0
    while queue:
        current = queue.popleft()
        size += 1
        x = current % width
        neighbors = []
        if x > 0:
            neighbors.append(current - 1)
        if x + 1 < width:
            neighbors.append(current + 1)
        if current >= width:
            neighbors.append(current - width)
        if current + width < width * height:
            neighbors.append(current + width)
        for nxt in neighbors:
            if mask[nxt] and not component[nxt]:
                component[nxt] = 1
                queue.append(nxt)
    return component, size


def _connected_components(mask: bytearray, width: int, height: int) -> tuple[int, int, int]:
    """Dimensione totale, dimensione del componente piu' grande e un suo seme."""
    visited = bytearray(width * height)
    largest = 0
    largest_seed = -1
    total = sum(1 for value in mask if value)
    for start in range(width * height):
        if not mask[start] or visited[start]:
            continue
        queue = deque([start])
        visited[start] = 1
        size = 0
        while queue:
            current = queue.popleft()
            size += 1
            x = current % width
            for nxt in (current - 1, current + 1, current - width, current + width):
                if not (0 <= nxt < width * height):
                    continue
                if abs(nxt % width - x) > 1:
                    continue
                if mask[nxt] and not visited[nxt]:
                    visited[nxt] = 1
                    queue.append(nxt)
        if size > largest:
            largest = size
            largest_seed = start
    return total, largest, largest_seed


def _rasterize(
    scene: dict[str, Any],
    *,
    start_requested: tuple[float, float] | None,
    props: bool = True,
) -> Mask:
    width = int(scene["width_m"])
    height = int(scene["height_m"])
    base = Image.new("L", (width, height), 0)
    base_draw = ImageDraw.Draw(base)
    for area in scene["areas"]:
        if area["kind"] not in WALKABLE_AREA_KINDS:
            continue
        points = [(round(x), round(y)) for x, y in area["polygon"]]
        if len(points) >= 3:
            base_draw.polygon(points, fill=255)
    for road in scene["roads"]:
        points = [(round(x), round(y)) for x, y in road["points"]]
        if len(points) < 2:
            continue
        base_draw.line(
            points,
            fill=255,
            width=max(2, round(float(road["width_m"]) * CELL_METERS)),
            joint="curve",
        )

    blocked = Image.new("L", (width, height), 0)
    blocked_draw = ImageDraw.Draw(blocked)
    building_only = Image.new("L", (width, height), 0)
    building_draw = ImageDraw.Draw(building_only)
    for building in scene["buildings"]:
        polygon = Polygon([(x, y) for x, y in building["polygon"]])
        buffered = polygon.buffer(0.3, quad_segs=3)
        points = [(round(x), round(y)) for x, y in buffered.exterior.coords]
        if len(points) >= 3:
            blocked_draw.polygon(points, fill=255)
        points = [(round(x), round(y)) for x, y in polygon.exterior.coords]
        if len(points) >= 3:
            building_draw.polygon(points, fill=255)
    for area in scene["areas"]:
        if area["kind"] not in BLOCKING_AREA_KINDS:
            continue
        shape = Polygon([(x, y) for x, y in area["polygon"]])
        if area["kind"] == "water":
            shape = shape.buffer(0.3, quad_segs=3)
        points = [(round(x), round(y)) for x, y in shape.exterior.coords]
        if len(points) >= 3:
            blocked_draw.polygon(points, fill=255)

    # Fontane e banchi sono solidi: la stessa lista guida il disegno del
    # telefono, quindi ciò che si vede è anche ciò che blocca il passo.
    if props:
        for prop in prop_footprints(scene):
            if prop.get("kind") == "fountain":
                radius = float(prop["radius_m"]) + 0.35
                blocked_draw.ellipse(
                    [
                        float(prop["x"]) - radius,
                        float(prop["y"]) - radius,
                        float(prop["x"]) + radius,
                        float(prop["y"]) + radius,
                    ],
                    fill=255,
                )
            else:
                half_w = float(prop["w_m"]) / 2 + 0.35
                half_h = float(prop["h_m"]) / 2 + 0.35
                blocked_draw.rectangle(
                    [
                        float(prop["x"]) - half_w,
                        float(prop["y"]) - half_h,
                        float(prop["x"]) + half_w,
                        float(prop["y"]) + half_h,
                    ],
                    fill=255,
                )

    walk_image = ImageChops.subtract(base, blocked)
    raw_walk = bytearray(walk_image.tobytes())
    total, largest, _largest_seed = _connected_components(raw_walk, width, height)
    start_x, start_y = width / 2, height / 2
    start_distance = 0.0
    if start_requested is not None:
        start_x, start_y = start_requested
    found = _nearest_in_mask(raw_walk, width, height, start_x, start_y, 40)
    if found is None:
        raise ValueError("La partenza non ha una cella calpestabile raggiungibile entro 40 m.")
    sx, sy, start_distance = found
    reachable_mask, start_component = _component_mask(
        raw_walk, width, height, sy * width + sx
    )
    # La maschera esportata e' il solo componente della partenza: le isole
    # (un prato chiuso, una strada tagliata) non sono terreno di gioco e non
    # devono poter contenere tesori irraggiungibili. Il rapporto grezzo resta
    # nei controlli come diagnostica.
    walk = reachable_mask
    building_bytes = building_only.tobytes()
    overlap = sum(1 for value, built in zip(walk, building_bytes) if value and built)
    return Mask(
        width,
        height,
        walk,
        start_component,
        start_component,
        reachable_mask,
        (sx, sy),
        start_distance,
        overlap,
        largest,
        total,
        largest,
    )


def _resolve_places(
    scene: dict[str, Any],
    mask_data: Mask,
    places: list[dict[str, Any]],
    *,
    max_snap_m: float = 18.0,
) -> tuple[list[dict[str, Any]], list[str]]:
    resolved: list[dict[str, Any]] = []
    warnings: list[str] = []
    for place in places:
        tolerance = min(120.0, max(2.0, float(place.get("max_snap_m", max_snap_m))))
        found = _nearest_in_mask(
            mask_data.reachable_mask,
            mask_data.width,
            mask_data.height,
            place["x"],
            place["y"],
            round(tolerance),
        )
        if found is None:
            if place.get("source") == "override":
                raise ValueError(
                    f"Luogo {place['id']!r}: nessuna cella raggiungibile entro {tolerance:g} m."
                )
            warnings.append(f"luogo automatico saltato: {place['name']} (non raggiungibile)")
            continue
        px, py, distance = found
        resolved.append(
            {
                **{key: value for key, value in place.items() if key not in {"x", "y"}},
                "x": round(px + 0.5, 2),
                "y": round(py + 0.5, 2),
                "cell": [px, py],
                "snap_m": round(distance, 2),
            }
        )
    return resolved, warnings


def build_mask_and_places(
    scene: dict[str, Any],
    *,
    places: list[dict[str, Any]],
    start_requested: tuple[float, float] | None,
    max_snap_m: float = 18.0,
) -> tuple[Mask, dict[str, Any]]:
    # Prima passata: solo terreno ed edifici. Serve a trovare la partenza vera,
    # perché fontane e banchi si posizionano rispetto a quella.
    mask_data = _rasterize(scene, start_requested=start_requested, props=False)
    resolved, place_warnings = _resolve_places(
        scene, mask_data, places, max_snap_m=max_snap_m
    )
    sx, sy = mask_data.start
    start = {
        "x": round(sx + 0.5, 2),
        "y": round(sy + 0.5, 2),
        "cell": [sx, sy],
        "snap_m": round(mask_data.start_distance_m, 2),
    }
    scene["start"] = start
    scene["places"] = resolved
    scene["props"] = build_props(scene)
    # Seconda passata: gli arredi entrano nella maschera. La partenza è già
    # lontana dagli arredi, quindi non si sposta; i luoghi si riagganciano alla
    # nuova maschera.
    mask_data = _rasterize(
        scene,
        start_requested=(start["x"], start["y"]),
        props=True,
    )
    resolved, place_warnings = _resolve_places(
        scene, mask_data, places, max_snap_m=max_snap_m
    )
    sx, sy = mask_data.start
    start = {
        "x": round(sx + 0.5, 2),
        "y": round(sy + 0.5, 2),
        "cell": [sx, sy],
        "snap_m": round(mask_data.start_distance_m, 2),
    }
    scene["start"] = start
    scene["places"] = resolved
    checks = {
        "walkable_cells": mask_data.walkable,
        "walkable_ratio": round(mask_data.walkable / (mask_data.width * mask_data.height), 4),
        "raw_walkable_cells": mask_data.raw_walkable,
        "raw_connected_ratio": round(
            mask_data.raw_largest_component / max(1, mask_data.raw_walkable), 4
        ),
        "connected_cells": mask_data.start_component,
        "connected_ratio": 1.0,
        "start_component_cells": mask_data.start_component,
        "start_component_ratio": 1.0,
        "start_reachable": True,
        "start_snap_m": round(mask_data.start_distance_m, 2),
        "places": len(resolved),
        "places_reachable": all(place["cell"] for place in resolved),
        "potential_treasure_cells": mask_data.start_component,
        "treasures_reachable": True,
        "building_overlap_cells": mask_data.building_overlap,
        "props": len(scene["props"]["fountains"]) + len(scene["props"]["stalls"]),
        "warnings": list(place_warnings),
    }
    if checks["raw_connected_ratio"] < 0.9:
        checks["warnings"].append(
            f"prima della potatura il componente più grande è "
            f"{checks['raw_connected_ratio']:.1%} del calpestabile"
        )
    if checks["places"] < 5:
        checks["warnings"].append("meno di 5 luoghi")
    if len(scene["buildings"]) < 200:
        checks["warnings"].append("meno di 200 edifici")
    checks["passed"] = (
        mask_data.building_overlap == 0
        and checks["connected_ratio"] >= 0.9
        and checks["places"] >= 1
    )
    return mask_data, {"start": start, "places": resolved, "checks": checks}


def build_scene(
    data: OsmData,
    *,
    name: str,
    slug: str,
    center: tuple[float, float],
    radius_m: float,
    override: dict[str, Any],
    source: dict[str, Any],
) -> tuple[dict[str, Any], Mask, dict[str, Any]]:
    width = int(round(radius_m * 2))
    height = int(round(width * 9 / 16))
    if width < 80 or height < 45:
        raise ValueError("Il ritaglio e' troppo piccolo: servono almeno 80x45 m.")
    if width * height > 4_000_000:
        raise ValueError("Il ritaglio supera 4 milioni di celle: riduci --raggio.")
    projection = LocalProjection(*center)
    min_x = -radius_m
    max_y = height / 2
    features = features_from_osm(data)
    scene: dict[str, Any] = {
        "format_version": SCENE_FORMAT,
        "id": slug,
        "name": name,
        "attribution": "© OpenStreetMap contributors",
        "license": "ODbL-1.0",
        "projection": {
            "type": "equirettangolare-locale",
            "origin_lon": center[0],
            "origin_lat": center[1],
            "units": "metri",
            "note": "x verso est, y verso sud nella scena; adatta a un'area di paese.",
        },
        "bounds_wgs84": {
            "west": center[0] - math.degrees(radius_m / (6371000 * math.cos(math.radians(center[1])))),
            "south": center[1] - math.degrees((height / 2) / 6371000),
            "east": center[0] + math.degrees(radius_m / (6371000 * math.cos(math.radians(center[1])))),
            "north": center[1] + math.degrees((height / 2) / 6371000),
        },
        "width_m": width,
        "height_m": height,
        "meter_per_cell": CELL_METERS,
        "buildings": [],
        "roads": [],
        "areas": [],
        "source": source,
    }
    scene["bounds_wgs84"] = {key: round(value, 7) for key, value in scene["bounds_wgs84"].items()}

    for feature in features:
        if feature.kind == "building":
            parts = _scene_polygons(
                feature,
                projection,
                min_x=min_x,
                max_y=max_y,
                width=width,
                height=height,
                orthogonal=True,
            )
            for part in parts:
                scene["buildings"].append(
                    {
                        "id": feature.osm_id,
                        "name": feature.tags.get("name"),
                        **part,
                    }
                )
        elif feature.kind == "road":
            for points in _scene_lines(
                feature,
                projection,
                min_x=min_x,
                max_y=max_y,
                width=width,
                height=height,
            ):
                scene["roads"].append(
                    {
                        "id": feature.osm_id,
                        "highway": feature.tags.get("highway", ""),
                        "name": feature.tags.get("name"),
                        "width_m": round(
                            float(feature.tags.get("_width", 0))
                            or _width_for(feature.tags),
                            2,
                        ),
                        "points": points,
                    }
                )
        elif feature.kind in WALKABLE_AREA_KINDS | BLOCKING_AREA_KINDS:
            parts = _scene_polygons(
                feature,
                projection,
                min_x=min_x,
                max_y=max_y,
                width=width,
                height=height,
                orthogonal=False,
            )
            for part in parts:
                scene["areas"].append(
                    {
                        "id": feature.osm_id,
                        "kind": feature.kind,
                        "name": feature.tags.get("name"),
                        **part,
                    }
                )

    if not scene["buildings"]:
        raise ValueError("Nessun edificio nel ritaglio: controlla centro, raggio ed estratto.")
    if not scene["roads"]:
        raise ValueError("Nessuna strada calpestabile nel ritaglio.")

    places = _merge_places(
        data,
        override,
        center=center,
        radius=radius_m,
        height=height,
        min_x=min_x,
        max_y=max_y,
    )
    start_requested = _start_requested(override, center=center, min_x=min_x, max_y=max_y)
    mask_data, resolved = build_mask_and_places(
        scene,
        places=places,
        start_requested=start_requested,
        max_snap_m=float(override.get("max_snap_m", 18)),
    )
    scene.update(resolved)
    scene["stats"] = {
        "buildings": len(scene["buildings"]),
        "roads": len(scene["roads"]),
        "areas": len(scene["areas"]),
        "places": len(scene["places"]),
        "props": len(scene["props"]["fountains"]) + len(scene["props"]["stalls"]),
        "walkable_cells": mask_data.walkable,
        "connected_cells": mask_data.largest_component,
        "start_component_cells": mask_data.start_component,
    }
    scene["checks"].update(
        {
            "buildings": scene["stats"]["buildings"],
            "roads": scene["stats"]["roads"],
            "areas": scene["stats"]["areas"],
        }
    )
    return scene, mask_data, scene["checks"]


def _width_for(tags: dict[str, str]) -> float:
    from osm_source import road_width

    return road_width(tags)


def pack_mask(mask_data: Mask) -> bytes:
    """Bit row-major, MSB a sinistra: 1 = calpestabile."""
    row_bytes = (mask_data.width + 7) // 8
    output = bytearray(row_bytes * mask_data.height)
    data = mask_data.data
    for y in range(mask_data.height):
        row = y * mask_data.width
        out = y * row_bytes
        for x in range(mask_data.width):
            if data[row + x]:
                output[out + (x >> 3)] |= 1 << (7 - (x & 7))
    return bytes(output)


def unpack_mask(payload: bytes, width: int, height: int) -> bytearray:
    row_bytes = (width + 7) // 8
    if len(payload) != row_bytes * height:
        raise ValueError("walk.bin non combacia con larghezza e altezza della scena.")
    data = bytearray(width * height)
    for y in range(height):
        row = y * width
        out = y * row_bytes
        for x in range(width):
            if payload[out + (x >> 3)] & (1 << (7 - (x & 7))):
                data[row + x] = 1
    return data


def mask_sha(payload: bytes) -> str:
    return hashlib.sha256(payload).hexdigest()
