#!/usr/bin/env python3
"""Convert a small OSM XML or GeoJSON extract into a compact Godot tile grid."""

from __future__ import annotations

import argparse
import json
import math
import sys
import xml.etree.ElementTree as ET
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Iterable

EARTH_RADIUS_M = 6_371_000.0
TILE_CODES = {
    "unknown": ".",
    "road": "R",
    "building": "B",
    "grass": "G",
    "water": "W",
}
# Le strade vincono sugli edifici: il movimento è a celle e una street
# interrotta da un edificio rasterizzato rende il paese non percorribile.
PRIORITY = {".": 0, "G": 1, "B": 2, "R": 3, "W": 4}
# Strade che non si possono percorrere a piedi in sicurezza: escluse dalla griglia.
NON_PEDESTRIAN_HIGHWAYS = {
    "motorway",
    "motorway_link",
    "trunk",
    "trunk_link",
    "raceway",
    "bus_guideway",
    "construction",
    "proposed",
    "abandoned",
    "no",
}
NON_PEDESTRIAN_ACCESS = {"no", "private"}


@dataclass(frozen=True)
class Feature:
    geometry_type: str
    coordinates: Any
    tile: str


def classify(tags: dict[str, Any]) -> str | None:
    """Return a tile code, giving blocking features precedence over walkable ones."""
    if tags.get("natural") == "water" or tags.get("waterway") == "riverbank":
        return "W"
    if "building" in tags and tags["building"] not in ("", "no", "false"):
        return "B"
    if tags.get("landuse") == "grass" or tags.get("leisure") == "park":
        return "G"
    if tags.get("natural") == "grass" or tags.get("landcover") == "grass":
        return "G"
    if tags.get("highway"):
        pedestrian, _ = pedestrian_status(tags)
        if pedestrian:
            return "R"
    return None


def pedestrian_status(tags: dict[str, Any]) -> tuple[bool, str | None]:
    """Return (walkable, reason when not) for a way's access tags."""
    highway = str(tags.get("highway", "")).strip().lower()
    if not highway:
        return False, None
    if highway in NON_PEDESTRIAN_HIGHWAYS:
        return False, f"highway={highway}"
    for key in ("access", "foot"):
        value = str(tags.get(key, "")).strip().lower()
        if value in NON_PEDESTRIAN_ACCESS:
            return False, f"{key}={value}"
    return True, None


def _assemble_relation_rings(
    relation_id: str,
    members: dict[str, list[str]],
    role: str,
    way_nodes: dict[str, list[str]],
    nodes: dict[str, tuple[float, float]],
) -> list[list[tuple[float, float]]]:
    segments: list[list[str]] = []
    for way_id in members[role]:
        refs = way_nodes.get(way_id)
        if refs is None:
            raise ValueError(
                f"Relazione multipoligono {relation_id}: way membro {way_id} mancante."
            )
        if any(ref not in nodes for ref in refs):
            raise ValueError(
                f"Relazione multipoligono {relation_id}: nodi mancanti nella way {way_id}."
            )
        if len(refs) >= 2:
            segments.append(refs.copy())

    rings: list[list[tuple[float, float]]] = []
    while segments:
        ring = segments.pop(0)
        while ring[0] != ring[-1]:
            joined = False
            for index, segment in enumerate(segments):
                if ring[-1] == segment[0]:
                    ring.extend(segment[1:])
                elif ring[-1] == segment[-1]:
                    ring.extend(reversed(segment[:-1]))
                elif ring[0] == segment[-1]:
                    ring = segment[:-1] + ring
                elif ring[0] == segment[0]:
                    ring = list(reversed(segment[1:])) + ring
                else:
                    continue
                segments.pop(index)
                joined = True
                break
            if not joined:
                raise ValueError(
                    f"Relazione multipoligono {relation_id}: anello '{role}' aperto o disconnesso."
                )
        rings.append([nodes[ref] for ref in ring])
    return rings


def _point_in_ring(point: tuple[float, float], ring: list[tuple[float, float]]) -> bool:
    x, y = point
    inside = False
    for (x1, y1), (x2, y2) in zip(ring, ring[1:] + ring[:1]):
        if (y1 > y) != (y2 > y):
            crossing_x = x1 + (y - y1) * (x2 - x1) / (y2 - y1)
            if x < crossing_x:
                inside = not inside
    return inside


def read_osm(
    path: Path, excluded: list[dict[str, Any]] | None = None
) -> list[Feature]:
    nodes: dict[str, tuple[float, float]] = {}
    way_nodes: dict[str, list[str]] = {}
    ways: list[tuple[str, Feature]] = []
    multipolygons: list[tuple[str, str, dict[str, list[str]]]] = []

    with path.open("rb") as source:
        for _, element in ET.iterparse(source, events=("end",)):
            if element.tag == "node":
                node_id = element.get("id")
                lat = element.get("lat")
                lon = element.get("lon")
                if node_id and lat and lon:
                    nodes[node_id] = (float(lon), float(lat))
                element.clear()
            elif element.tag == "way":
                way_id = element.get("id", "")
                refs = [nd.get("ref", "") for nd in element.findall("nd")]
                way_nodes[way_id] = refs
                tags = {tag.get("k", ""): tag.get("v", "") for tag in element.findall("tag")}
                tile = classify(tags)
                if tile is None and excluded is not None and "highway" in tags:
                    pedestrian, reason = pedestrian_status(tags)
                    if not pedestrian and reason:
                        known = [nodes[ref] for ref in refs if ref in nodes]
                        excluded.append(
                            {
                                "id": way_id,
                                "name": tags.get("name", ""),
                                "highway": tags.get("highway", ""),
                                "reason": reason,
                                "longitude": (
                                    sum(point[0] for point in known) / len(known)
                                    if known
                                    else None
                                ),
                                "latitude": (
                                    sum(point[1] for point in known) / len(known)
                                    if known
                                    else None
                                ),
                            }
                        )
                if tile:
                    if any(ref not in nodes for ref in refs):
                        raise ValueError(f"Way OSM {way_id}: nodi mancanti nell'estratto.")
                    points = [nodes[ref] for ref in refs]
                    if len(points) >= 2:
                        closed = points[0] == points[-1]
                        is_area = closed and tile in ("B", "G", "W")
                        geometry = [points] if is_area else points
                        ways.append(
                            (way_id, Feature("Polygon" if is_area else "LineString", geometry, tile))
                        )
                element.clear()
            elif element.tag == "relation":
                tags = {tag.get("k", ""): tag.get("v", "") for tag in element.findall("tag")}
                tile = classify(tags)
                if tags.get("type") == "multipolygon" and tile:
                    members = {"outer": [], "inner": []}
                    for member in element.findall("member"):
                        if member.get("type") != "way":
                            continue
                        role = member.get("role", "")
                        if role in members:
                            members[role].append(member.get("ref", ""))
                    multipolygons.append((element.get("id", ""), tile, members))
                element.clear()

    relation_features: list[Feature] = []
    relation_way_ids: set[str] = set()
    for relation_id, tile, members in multipolygons:
        outer_rings = _assemble_relation_rings(
            relation_id, members, "outer", way_nodes, nodes
        )
        if not outer_rings:
            raise ValueError(f"Relazione multipoligono {relation_id}: nessun anello esterno.")
        inner_rings = _assemble_relation_rings(
            relation_id, members, "inner", way_nodes, nodes
        )
        assigned_holes: set[int] = set()
        for outer in outer_rings:
            holes = []
            for index, inner in enumerate(inner_rings):
                if _point_in_ring(inner[0], outer):
                    holes.append(inner)
                    assigned_holes.add(index)
            relation_features.append(Feature("Polygon", [outer, *holes], tile))
        if len(assigned_holes) != len(inner_rings):
            raise ValueError(
                f"Relazione multipoligono {relation_id}: un anello interno non appartiene "
                "ad alcun anello esterno."
            )
        relation_way_ids.update(members["outer"])
        relation_way_ids.update(members["inner"])

    return relation_features + [
        feature for way_id, feature in ways if way_id not in relation_way_ids
    ]


def _feature_tags(properties: dict[str, Any]) -> dict[str, Any]:
    nested = properties.get("tags")
    tags = dict(nested) if isinstance(nested, dict) else {}
    tags.update({key: value for key, value in properties.items() if key != "tags"})
    return tags


def _geojson_geometry(geometry: dict[str, Any], tile: str) -> Iterable[Feature]:
    kind = geometry.get("type")
    coordinates = geometry.get("coordinates")
    if kind in ("LineString", "Polygon"):
        yield Feature(kind, coordinates, tile)
    elif kind == "MultiLineString":
        for line in coordinates:
            yield Feature("LineString", line, tile)
    elif kind == "MultiPolygon":
        for polygon in coordinates:
            yield Feature("Polygon", polygon, tile)
    elif kind == "GeometryCollection":
        for child in geometry.get("geometries", []):
            yield from _geojson_geometry(child, tile)


def read_geojson(path: Path) -> list[Feature]:
    payload = json.loads(path.read_text(encoding="utf-8"))
    kind = payload.get("type")
    if kind == "FeatureCollection":
        source_features = payload.get("features", [])
    elif kind == "Feature":
        source_features = [payload]
    else:
        raise ValueError("Il GeoJSON deve essere una Feature o una FeatureCollection.")

    features: list[Feature] = []
    for item in source_features:
        if not isinstance(item, dict):
            continue
        geometry = item.get("geometry")
        properties = item.get("properties") or {}
        if not isinstance(geometry, dict) or not isinstance(properties, dict):
            continue
        tile = classify(_feature_tags(properties))
        if tile:
            features.extend(_geojson_geometry(geometry, tile))
    return features


def _iter_points(feature: Feature) -> Iterable[tuple[float, float]]:
    def walk(value: Any) -> Iterable[tuple[float, float]]:
        if (
            isinstance(value, (list, tuple))
            and len(value) >= 2
            and isinstance(value[0], (int, float))
            and isinstance(value[1], (int, float))
        ):
            yield float(value[0]), float(value[1])
        elif isinstance(value, (list, tuple)):
            for child in value:
                yield from walk(child)

    yield from walk(feature.coordinates)


def _feature_paths(feature: Feature) -> list[list[tuple[float, float]]]:
    if feature.geometry_type == "Polygon":
        return [
            [(float(point[0]), float(point[1])) for point in ring]
            for ring in feature.coordinates
        ]
    return [[(float(point[0]), float(point[1])) for point in feature.coordinates]]


def _parse_bounds(value: str) -> tuple[float, float, float, float]:
    try:
        west, south, east, north = (float(part.strip()) for part in value.split(","))
    except (TypeError, ValueError) as error:
        raise argparse.ArgumentTypeError(
            "I limiti devono essere west,south,east,north in gradi."
        ) from error
    if west >= east or south >= north:
        raise argparse.ArgumentTypeError("I limiti geografici non sono validi.")
    if not all(math.isfinite(value) for value in (west, south, east, north)):
        raise argparse.ArgumentTypeError("I limiti devono essere coordinate finite.")
    if not (-180 <= west <= 180 and -180 <= east <= 180 and -90 <= south <= 90 and -90 <= north <= 90):
        raise argparse.ArgumentTypeError("Coordinate fuori dai limiti di latitudine/longitudine.")
    return west, south, east, north


def _project(lon: float, lat: float, lon0: float, lat0_rad: float) -> tuple[float, float]:
    x = EARTH_RADIUS_M * math.radians(lon - lon0) * math.cos(lat0_rad)
    y = EARTH_RADIUS_M * math.radians(lat)
    return x, y


def _paint(grid: list[list[str]], x: int, y: int, tile: str, radius: int = 0) -> None:
    height = len(grid)
    width = len(grid[0]) if height else 0
    for row in range(max(0, y - radius), min(height, y + radius + 1)):
        for col in range(max(0, x - radius), min(width, x + radius + 1)):
            if PRIORITY[tile] > PRIORITY[grid[row][col]]:
                grid[row][col] = tile


def _line_cells(
    points: list[tuple[float, float]], width: int, height: int
) -> set[tuple[int, int]]:
    cells: set[tuple[int, int]] = set()
    previous: tuple[int, int] | None = None
    for start, end in zip(points, points[1:]):
        x0, y0 = start
        x1, y1 = end
        steps = max(1, math.ceil(max(abs(x1 - x0), abs(y1 - y0)) * 2))
        for step in range(steps + 1):
            fraction = step / steps
            col = round(x0 + (x1 - x0) * fraction)
            row = round(y0 + (y1 - y0) * fraction)
            if previous is not None and col != previous[0] and row != previous[1]:
                # Movement is cell by cell, so a diagonal step must leave a
                # 4-connected corner instead of touching only at a corner.
                corner = (previous[0], row)
                if 0 <= corner[0] < width and 0 <= corner[1] < height:
                    cells.add(corner)
            if 0 <= col < width and 0 <= row < height:
                cells.add((col, row))
                previous = (col, row)
    return cells


def _ring_cells(
    ring: list[tuple[float, float]], width: int, height: int
) -> set[tuple[int, int]]:
    if len(ring) < 3:
        return set()
    cells: set[tuple[int, int]] = set()
    min_y = max(0, math.floor(min(point[1] for point in ring)))
    max_y = min(height - 1, math.ceil(max(point[1] for point in ring)))
    for row in range(min_y, max_y + 1):
        scan_y = row + 0.5
        intersections: list[float] = []
        for (x1, y1), (x2, y2) in zip(ring, ring[1:] + ring[:1]):
            if (y1 <= scan_y < y2) or (y2 <= scan_y < y1):
                intersections.append(x1 + (scan_y - y1) * (x2 - x1) / (y2 - y1))
        intersections.sort()
        for left, right in zip(intersections[::2], intersections[1::2]):
            first_col = max(0, math.ceil(left - 0.5))
            last_col = min(width - 1, math.floor(right - 0.5))
            for col in range(first_col, last_col + 1):
                cells.add((col, row))
    cells.update(_line_cells(ring + ring[:1], width, height))
    return cells


def bounds_for_grid(
    center_lon: float,
    center_lat: float,
    tiles_x: int,
    tiles_y: int,
    meters_per_tile: float,
) -> tuple[float, float, float, float]:
    """Bounds whose projected extent is exactly tiles_x x tiles_y cells."""
    if tiles_x <= 0 or tiles_y <= 0 or meters_per_tile <= 0:
        raise ValueError("Tile e metri per tile devono essere positivi.")
    lat0 = math.radians(center_lat)
    half_height = tiles_y * meters_per_tile / 2
    half_width = tiles_x * meters_per_tile / 2
    delta_lat = math.degrees(half_height / EARTH_RADIUS_M)
    delta_lon = math.degrees(half_width / (EARTH_RADIUS_M * math.cos(lat0)))
    return (
        center_lon - delta_lon,
        center_lat - delta_lat,
        center_lon + delta_lon,
        center_lat + delta_lat,
    )


def lonlat_to_cell(
    grid_data: dict[str, Any], lon: float, lat: float
) -> tuple[int, int]:
    """Inverse of the converter projection: geographic point to grid cell."""
    bounds = grid_data["bounds_wgs84"]
    lon0 = (bounds["west"] + bounds["east"]) / 2
    lat0 = math.radians((bounds["south"] + bounds["north"]) / 2)
    meters = float(grid_data["meters_per_tile"])
    min_x, _ = _project(bounds["west"], bounds["south"], lon0, lat0)
    _, max_y = _project(bounds["east"], bounds["north"], lon0, lat0)
    x, y = _project(lon, lat, lon0, lat0)
    col = int(round((x - min_x) / meters - 0.5))
    row = int(round((max_y - y) / meters - 0.5))
    return col, row


def cell_to_lonlat(
    grid_data: dict[str, Any], col: int, row: int
) -> tuple[float, float]:
    """Center of a grid cell in WGS84 (inverse of lonlat_to_cell)."""
    bounds = grid_data["bounds_wgs84"]
    lon0 = (bounds["west"] + bounds["east"]) / 2
    lat0 = math.radians((bounds["south"] + bounds["north"]) / 2)
    meters = float(grid_data["meters_per_tile"])
    min_x, _ = _project(bounds["west"], bounds["south"], lon0, lat0)
    _, max_y = _project(bounds["east"], bounds["north"], lon0, lat0)
    x = min_x + (col + 0.5) * meters
    y = max_y - (row + 0.5) * meters
    lon = lon0 + math.degrees(x / (EARTH_RADIUS_M * math.cos(lat0)))
    lat = math.degrees(y / EARTH_RADIUS_M)
    return lon, lat


def build_map(
    features: list[Feature],
    bounds: tuple[float, float, float, float] | None,
    tile_size: int,
    meters_per_tile: float,
    road_radius: int,
    attribution: str,
    grid_size: tuple[int, int] | None = None,
) -> dict[str, Any]:
    coordinates = [point for feature in features for point in _iter_points(feature)]
    if bounds is None:
        if not coordinates:
            raise ValueError("Nessuna geometria classificabile trovata nel file.")
        west = min(point[0] for point in coordinates)
        south = min(point[1] for point in coordinates)
        east = max(point[0] for point in coordinates)
        north = max(point[1] for point in coordinates)
        if west == east:
            west, east = west - 0.00001, east + 0.00001
        if south == north:
            south, north = south - 0.00001, north + 0.00001
    else:
        west, south, east, north = bounds

    lon0 = (west + east) / 2
    lat0 = math.radians((south + north) / 2)
    southwest = _project(west, south, lon0, lat0)
    northeast = _project(east, north, lon0, lat0)
    min_x, max_x = southwest[0], northeast[0]
    min_y, max_y = southwest[1], northeast[1]
    width = max(1, math.ceil((max_x - min_x) / meters_per_tile))
    height = max(1, math.ceil((max_y - min_y) / meters_per_tile))
    if grid_size is not None:
        width, height = grid_size
        max_x = min_x + width * meters_per_tile
        max_y = min_y + height * meters_per_tile
    if width * height > 2_000_000:
        raise ValueError(
            f"La griglia {width}x{height} supera 2 milioni di tile; "
            "aumenta --compression o limita l'area con --bounds."
        )

    grid = [["." for _ in range(width)] for _ in range(height)]
    for feature in features:
        paths = [
            [
                ((x - min_x) / meters_per_tile - 0.5, (max_y - y) / meters_per_tile - 0.5)
                for x, y in (_project(lon, lat, lon0, lat0) for lon, lat in path)
            ]
            for path in _feature_paths(feature)
        ]
        if feature.geometry_type == "Polygon":
            if not paths or len(paths[0]) < 3:
                continue
            outer = paths[0]
            cells = _ring_cells(outer, width, height)
            if not cells:
                center_x = round(sum(point[0] for point in outer) / len(outer))
                center_y = round(sum(point[1] for point in outer) / len(outer))
                _paint(grid, center_x, center_y, feature.tile)
            else:
                for hole in paths[1:]:
                    cells.difference_update(_ring_cells(hole, width, height))
                for col, row in cells:
                    _paint(grid, col, row, feature.tile)
        else:
            for path in paths:
                if len(path) >= 2:
                    for col, row in _line_cells(path, width, height):
                        _paint(grid, col, row, feature.tile, road_radius)

    return {
        "format_version": 1,
        "source": "OpenStreetMap/GeoJSON",
        "attribution": attribution,
        "projection": "local equirectangular (WGS84, suitable for a small area)",
        "bounds_wgs84": {"west": west, "south": south, "east": east, "north": north},
        "origin": {"longitude": west, "latitude": north},
        "tile_size_px": tile_size,
        "meters_per_tile": meters_per_tile,
        "grid_width": width,
        "grid_height": height,
        "legend": TILE_CODES,
        "grid": ["".join(row) for row in grid],
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path, help="File .osm/.xml o .geojson/.json")
    parser.add_argument("output", type=Path, help="JSON compatto per Godot")
    parser.add_argument(
        "--tile-size", type=int, default=16, help="Lato del tile Godot in pixel (default: 16)"
    )
    parser.add_argument(
        "--tile-meters",
        type=float,
        default=4.0,
        help="Metri reali per tile prima della compressione (default: 4)",
    )
    parser.add_argument(
        "--compression",
        type=float,
        default=4.0,
        help="Fattore >= 1: valori maggiori accorciano le distanze di gioco (default: 4)",
    )
    parser.add_argument(
        "--road-radius",
        type=int,
        default=0,
        help="Raggio in tile per ispessire le strade rasterizzate (default: 0)",
    )
    parser.add_argument(
        "--bounds",
        type=_parse_bounds,
        help="Ritaglia a west,south,east,north in gradi decimali",
    )
    parser.add_argument(
        "--attribution",
        default="© OpenStreetMap contributors",
        help="Attribuzione da conservare e mostrare nel gioco",
    )
    args = parser.parse_args(argv)
    if args.tile_size <= 0 or args.tile_meters <= 0 or args.compression < 1:
        parser.error("--tile-size e --tile-meters devono essere > 0; --compression deve essere >= 1.")
    if args.road_radius < 0:
        parser.error("--road-radius non può essere negativo.")

    try:
        suffix = args.input.suffix.lower()
        if suffix in (".osm", ".xml"):
            features = read_osm(args.input)
        elif suffix in (".geojson", ".json"):
            features = read_geojson(args.input)
        else:
            parser.error("Estensione non supportata: usare .osm, .xml, .geojson o .json.")
        result = build_map(
            features,
            args.bounds,
            args.tile_size,
            args.tile_meters * args.compression,
            args.road_radius,
            args.attribution,
        )
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(
            json.dumps(result, ensure_ascii=False, separators=(",", ":")) + "\n",
            encoding="utf-8",
        )
    except (ET.ParseError, OSError, json.JSONDecodeError, ValueError) as error:
        print(f"Errore: {error}", file=sys.stderr)
        return 1

    print(
        f"Creati {result['grid_width']}x{result['grid_height']} tile "
        f"({result['meters_per_tile']:.1f} m/tile) in {args.output}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
