"""Rilievo del terreno: quote reali, cache e curve di livello.

La TV mostra il paese con un po' di rilievo: le quote vengono da Open-Meteo
(SRTM/ASTER, dati pubblici), si campionano su una griglia di 41×23 punti,
si mettono in cache in `data/caccia/<slug>/rilievo.json` (versionata, così il
PC della serata non dipende dalla rete) e il renderer ne ricava ombreggiatura e
curve di livello ogni 5 m. La cache è la stessa idea di `luoghi.json`: un
fatto pubblico scritto a mano, non un asset generato.
"""

from __future__ import annotations

import json
import math
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

USER_AGENT = "quizzOne-caccia/0.1 (+https://github.com/psiep8/quizzOne)"
OPEN_TOPO_ENDPOINT = "https://api.opentopodata.org/v1/srtm30m"
OPEN_METEO_ENDPOINT = "https://api.open-meteo.com/v1/elevation"
RELIEF_FORMAT = 1
GRID_COLS = 41
GRID_ROWS = 23
# Le quote SRTM a 30 m campionate a 50 m hanno un po' di rumore: due passate
# di media 3×3 tolgono i denti di sega senza appiattire le colline vere.
SMOOTH_PASSES = 2


class ReliefError(RuntimeError):
    """Il rilievo non è disponibile: la mappa resta piatta, senza bloccare."""


def _utc_now() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def _grid(bounds: dict[str, float], cols: int, rows: int) -> list[tuple[float, float]]:
    west = float(bounds["west"])
    south = float(bounds["south"])
    east = float(bounds["east"])
    north = float(bounds["north"])
    points: list[tuple[float, float]] = []
    for row in range(rows):
        lat = north - (north - south) * row / max(1, rows - 1)
        for column in range(cols):
            lon = west + (east - west) * column / max(1, cols - 1)
            points.append((lat, lon))
    return points


def _smooth(z: list[list[float]], times: int) -> list[list[float]]:
    rows = len(z)
    cols = len(z[0]) if rows else 0
    result = [row[:] for row in z]
    for _ in range(times):
        previous = result
        result = [
            [0.0 for _ in range(cols)]
            for _ in range(rows)
        ]
        for row in range(rows):
            for column in range(cols):
                total = 0.0
                count = 0
                for dy in (-1, 0, 1):
                    for dx in (-1, 0, 1):
                        y = min(rows - 1, max(0, row + dy))
                        x = min(cols - 1, max(0, column + dx))
                        total += previous[y][x]
                        count += 1
                result[row][column] = total / count
    return result


def sample_elevations(
    bounds: dict[str, float],
    *,
    cols: int = GRID_COLS,
    rows: int = GRID_ROWS,
) -> tuple[list[list[float]], str]:
    """Quote della griglia, in una richiesta sola: Open-Elevation accetta 1 000 punti."""
    points = _grid(bounds, cols, rows)
    try:
        elevations = _open_topo(points)
        source = OPEN_TOPO_ENDPOINT
    except ReliefError:
        elevations = _open_meteo(points)
        source = OPEN_METEO_ENDPOINT

    grid: list[list[float]] = []
    for row in range(rows):
        line = elevations[row * cols : (row + 1) * cols]
        grid.append(line)
    return _smooth(grid, SMOOTH_PASSES), source


def _open_topo(points: list[tuple[float, float]]) -> list[float]:
    """OpenTopoData: 100 punti per richiesta, una al secondo."""
    elevations: list[float] = []
    for start in range(0, len(points), 100):
        chunk = points[start : start + 100]
        if start > 0:
            time.sleep(1.1)
        locations = "|".join(f"{lat:.6f},{lon:.6f}" for lat, lon in chunk)
        url = f"{OPEN_TOPO_ENDPOINT}?locations={locations}"
        payload = _request(urllib.request.Request(url, headers={"User-Agent": USER_AGENT}))
        results = payload.get("results")
        if not isinstance(results, list) or len(results) != len(chunk):
            raise ReliefError("OpenTopoData senza le quote della griglia")
        elevations.extend(float(item["elevation"]) for item in results)
    return elevations


def _open_meteo(points: list[tuple[float, float]]) -> list[float]:
    elevations: list[float] = []
    for start in range(0, len(points), 100):
        chunk = points[start : start + 100]
        latitude = ",".join(f"{lat:.6f}" for lat, _ in chunk)
        longitude = ",".join(f"{lon:.6f}" for _, lon in chunk)
        url = f"{OPEN_METEO_ENDPOINT}?latitude={latitude}&longitude={longitude}"
        payload = _request(urllib.request.Request(url, headers={"User-Agent": USER_AGENT}))
        values = payload.get("elevation")
        if not isinstance(values, list) or len(values) != len(chunk):
            raise ReliefError("Open-Meteo senza le quote della griglia")
        elevations.extend(float(value) for value in values)
    return elevations


def _request(request: urllib.request.Request, attempts: int = 3) -> dict[str, Any]:
    """Una richiesta, con attesa breve sul 429: le API gratuite limitano a raffica."""
    for attempt in range(attempts):
        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                return json.loads(response.read().decode("utf-8"))
        except urllib.error.HTTPError as error:
            if error.code == 429 and attempt < attempts - 1:
                time.sleep(2 * (attempt + 1))
                continue
            raise ReliefError(f"quote non disponibili: {error}") from error
        except (OSError, ValueError, urllib.error.URLError) as error:
            raise ReliefError(f"quote non disponibili: {error}") from error
    raise ReliefError("quote non disponibili")


def _payload(
    bounds: dict[str, float],
    grid: list[list[float]],
    cols: int,
    rows: int,
    source: str,
) -> dict[str, Any]:
    flat = [value for line in grid for value in line]
    return {
        "format_version": RELIEF_FORMAT,
        "grid": {"cols": cols, "rows": rows, "bounds": bounds},
        "z": [[round(value, 1) for value in line] for line in grid],
        "min": round(min(flat), 1),
        "max": round(max(flat), 1),
        "source": source,
        "attribution": "Quote: OpenTopoData (SRTM 30 m) / Open-Meteo, dati pubblici",
        "generated_at": _utc_now(),
    }


def _read_cache(path: Path) -> dict[str, Any]:
    try:
        payload = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as error:
        raise ReliefError(f"{path} non leggibile: {error}") from error
    grid = payload.get("grid")
    if not isinstance(grid, dict) or not isinstance(payload.get("z"), list):
        raise ReliefError(f"{path} non è un rilievo valido")
    return payload


def load_or_sample(
    bounds: dict[str, float],
    cache_path: Path,
    *,
    refresh: bool = False,
    cols: int = GRID_COLS,
    rows: int = GRID_ROWS,
) -> dict[str, Any]:
    """Cache prima, rete solo se manca o se si chiede `refresh`."""
    cached: dict[str, Any] | None = None
    if cache_path.exists():
        cached = _read_cache(cache_path)
        if not refresh:
            cached_bounds = cached.get("grid", {}).get("bounds", {})
            same = all(
                abs(float(cached_bounds.get(key, 0)) - float(bounds[key])) < 1e-6
                for key in ("west", "south", "east", "north")
            )
            if same and cached["grid"].get("cols") == cols and cached["grid"].get("rows") == rows:
                return cached
    try:
        grid, source = sample_elevations(bounds, cols=cols, rows=rows)
    except ReliefError:
        if cached is not None:
            cached["warning"] = "rete non disponibile: usata la cache del rilievo"
            return cached
        raise
    payload = _payload(bounds, grid, cols, rows, source)
    cache_path.parent.mkdir(parents=True, exist_ok=True)
    cache_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return payload


def attach_relief(
    scene: dict[str, Any],
    cache_path: Path,
    *,
    refresh: bool = False,
) -> str | None:
    """Attacca `scene['relief']`; torna un avviso se la mappa resta piatta."""
    bounds = scene.get("bounds_wgs84")
    if not isinstance(bounds, dict):
        return "senza bounds_wgs84 la mappa resta piatta"
    try:
        scene["relief"] = load_or_sample(bounds, cache_path, refresh=refresh)
    except ReliefError as error:
        return f"rilievo assente, mappa piatta ({error})"
    return None


def elevation_at(relief: dict[str, Any], width_m: float, height_m: float, x: float, y: float) -> float:
    """Quota bilineare in metri di scena: x verso est, y verso sud."""
    cols = int(relief["grid"]["cols"])
    rows = int(relief["grid"]["rows"])
    z = relief["z"]
    fx = min(cols - 1.0, max(0.0, x / max(1e-6, width_m) * (cols - 1)))
    fy = min(rows - 1.0, max(0.0, y / max(1e-6, height_m) * (rows - 1)))
    x0, y0 = int(math.floor(fx)), int(math.floor(fy))
    x1, y1 = min(cols - 1, x0 + 1), min(rows - 1, y0 + 1)
    tx, ty = fx - x0, fy - y0
    top = z[y0][x0] * (1 - tx) + z[y0][x1] * tx
    bottom = z[y1][x0] * (1 - tx) + z[y1][x1] * tx
    return top * (1 - ty) + bottom * ty


def contour_segments(
    relief: dict[str, Any],
    level: float,
    width_m: float,
    height_m: float,
) -> list[tuple[tuple[float, float], tuple[float, float]]]:
    """Segmenti di curve di livello in metri di scena, con marching squares."""
    cols = int(relief["grid"]["cols"])
    rows = int(relief["grid"]["rows"])
    z = relief["z"]
    if cols < 2 or rows < 2:
        return []
    xs = [width_m * column / (cols - 1) for column in range(cols)]
    ys = [height_m * row / (rows - 1) for row in range(rows)]
    segments: list[tuple[tuple[float, float], tuple[float, float]]] = []

    for row in range(rows - 1):
        for column in range(cols - 1):
            corners = (
                (xs[column], ys[row], z[row][column]),
                (xs[column + 1], ys[row], z[row][column + 1]),
                (xs[column + 1], ys[row + 1], z[row + 1][column + 1]),
                (xs[column], ys[row + 1], z[row + 1][column]),
            )
            crossings: list[tuple[float, float]] = []
            for index in range(4):
                ax, ay, az = corners[index]
                bx, by, bz = corners[(index + 1) % 4]
                if (az - level) * (bz - level) >= 0:
                    continue
                t = (level - az) / (bz - az)
                crossings.append((ax + (bx - ax) * t, ay + (by - ay) * t))
            if len(crossings) == 2:
                segments.append((crossings[0], crossings[1]))
            elif len(crossings) == 4:
                segments.append((crossings[0], crossings[1]))
                segments.append((crossings[2], crossings[3]))
    return segments
