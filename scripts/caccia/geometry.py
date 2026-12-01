"""Proiezione locale, ritaglio e ortogonalizzazione degli edifici."""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Any

from shapely import affinity
from shapely.geometry import MultiPolygon, Polygon, box
from shapely.geometry.base import BaseGeometry
from shapely.ops import unary_union

EARTH_RADIUS_M = 6_371_000.0


@dataclass(frozen=True)
class LocalProjection:
    lon0: float
    lat0: float

    def project(self, lon: float, lat: float) -> tuple[float, float]:
        lat0_rad = math.radians(self.lat0)
        x = EARTH_RADIUS_M * math.radians(lon - self.lon0) * math.cos(lat0_rad)
        y = EARTH_RADIUS_M * math.radians(lat - self.lat0)
        return x, y

    def unproject(self, x: float, y: float) -> tuple[float, float]:
        lat0_rad = math.radians(self.lat0)
        lon = self.lon0 + math.degrees(x / (EARTH_RADIUS_M * math.cos(lat0_rad)))
        lat = self.lat0 + math.degrees(y / EARTH_RADIUS_M)
        return lon, lat


def parse_center(value: str) -> tuple[float, float]:
    parts = [part.strip() for part in value.split(",")]
    if len(parts) != 2:
        raise ValueError("Il centro deve essere lon,lat.")
    try:
        lon, lat = float(parts[0]), float(parts[1])
    except ValueError as error:
        raise ValueError("Il centro deve essere lon,lat numerico.") from error
    if not (-180 <= lon <= 180 and -90 <= lat <= 90):
        raise ValueError("Coordinate del centro fuori intervallo.")
    return lon, lat


def clean_polygon(geometry: BaseGeometry) -> Polygon | MultiPolygon | None:
    if geometry.is_empty:
        return None
    if not geometry.is_valid:
        geometry = geometry.buffer(0)
    if geometry.is_empty:
        return None
    if isinstance(geometry, (Polygon, MultiPolygon)):
        return geometry
    return None


def project_polygon(
    coordinates: list[list[tuple[float, float]]],
    projection: LocalProjection,
) -> Polygon | None:
    rings = []
    for ring in coordinates:
        rings.append([projection.project(lon, lat) for lon, lat in ring])
    if not rings or len(rings[0]) < 3:
        return None
    cleaned = clean_polygon(Polygon(rings[0], rings[1:]))
    return cleaned if isinstance(cleaned, Polygon) else None


def project_line(
    points: list[tuple[float, float]], projection: LocalProjection
) -> list[tuple[float, float]]:
    return [projection.project(lon, lat) for lon, lat in points]


def orthogonalize(polygon: Polygon, *, max_area_for_rect: float = 250.0) -> tuple[Polygon, str]:
    """Raddrizza un edificio senza perdere il suo ingombro.

    Gli edifici piccoli (case, garage, bar) diventano il rettangolo minimo
    orientato: spariscono i denti della digitalizzazione OSM e restano gli
    spigoli veri. I corpi grandi vengono solo semplificati, per non trasformare
    un palazzo irregolare in una scatola.
    """
    simplified = polygon.simplify(0.35, preserve_topology=True)
    if simplified.is_empty:
        simplified = polygon
    if polygon.area <= max_area_for_rect:
        rectangle = polygon.minimum_rotated_rectangle
        if isinstance(rectangle, Polygon) and not rectangle.is_empty:
            if (
                rectangle.area <= polygon.area * 2.4
                and rectangle.hausdorff_distance(polygon) <= 2.5
                and len(rectangle.exterior.coords) >= 5
            ):
                return rectangle, "rettangolo-minimo"
    if simplified.area < polygon.area * 0.55:
        simplified = polygon
    angle = dominant_angle(simplified)
    return simplified, f"semplificato;{angle:.1f}"


def dominant_angle(polygon: Polygon) -> float:
    coords = list(polygon.exterior.coords)
    longest = 0.0
    angle = 0.0
    for (x1, y1), (x2, y2) in zip(coords, coords[1:]):
        length = math.hypot(x2 - x1, y2 - y1)
        if length > longest:
            longest = length
            angle = math.degrees(math.atan2(y2 - y1, x2 - x1)) % 180.0
    return angle


def polygon_to_scene(
    polygon: Polygon, *, min_x: float, max_y: float, width: int, height: int
) -> list[list[float]]:
    """World metres (y up) -> scene metres (y down), clipped to the crop."""
    coords = []
    for x, y in polygon.exterior.coords[:-1]:
        sx = x - min_x
        sy = max_y - y
        coords.append([round(min(width, max(0.0, sx)), 2), round(min(height, max(0.0, sy)), 2)])
    return _dedupe(coords)


def line_to_scene(
    points: list[tuple[float, float]], *, min_x: float, max_y: float, width: int, height: int
) -> list[list[float]]:
    result = []
    for x, y in points:
        sx = x - min_x
        sy = max_y - y
        result.append([round(min(width, max(0.0, sx)), 2), round(min(height, max(0.0, sy)), 2)])
    return result


def _dedupe(points: list[list[float]]) -> list[list[float]]:
    result: list[list[float]] = []
    for point in points:
        if not result or point != result[-1]:
            result.append(point)
    if len(result) > 1 and result[0] == result[-1]:
        result.pop()
    return result


def clip_to_crop(
    geometry: BaseGeometry,
    *,
    width: int,
    height: int,
    min_x: float,
    max_y: float,
) -> BaseGeometry:
    crop = box(min_x, max_y - height, min_x + width, max_y)
    return geometry.intersection(crop)


def crop_bbox(
    width: int, height: int, min_x: float, max_y: float
) -> tuple[float, float, float, float]:
    return min_x, max_y - height, min_x + width, max_y


def merged_polygons(geometries: list[BaseGeometry]) -> list[Polygon | MultiPolygon]:
    merged = unary_union([geometry for geometry in geometries if not geometry.is_empty])
    if merged.is_empty:
        return []
    if isinstance(merged, Polygon):
        return [merged]
    if isinstance(merged, MultiPolygon):
        return list(merged.geoms)
    return []


def density_center(points: list[tuple[float, float]], weights: list[float] | None = None) -> tuple[float, float]:
    """Centro pesato delle case: il nucleo costruito, non il centro comunale."""
    if not points:
        raise ValueError("Nessun edificio per calcolare il centro del nucleo costruito.")
    if weights is None or len(weights) != len(points):
        weights = [1.0] * len(points)
    total = sum(weights)
    if total <= 0:
        total = float(len(points))
        weights = [1.0] * len(points)
    return (
        sum(point[0] * weight for point, weight in zip(points, weights)) / total,
        sum(point[1] * weight for point, weight in zip(points, weights)) / total,
    )


def affinity_rotate(polygon: Polygon, degrees: float) -> Polygon:
    return affinity.rotate(polygon, degrees, origin=(0, 0))


def sum_area(polygons: list[Polygon]) -> float:
    return sum(polygon.area for polygon in polygons)


def format_bbox(bbox: tuple[float, float, float, float]) -> dict[str, float]:
    west, south, east, north = bbox
    return {"west": round(west, 7), "south": round(south, 7), "east": round(east, 7), "north": round(north, 7)}
