"""Geocodifica Nominatim con cache locale e fallback esplicito.

La cache non e' un dato di gioco: vive in `.cache/osm/` (ignorata da Git) e
contiene la risposta grezza e la data di acquisizione. Un errore di rete non
blocca una rigenerazione gia' fatta: si riusa la cache scaduta, ma il manifest
lo dichiara.
"""

from __future__ import annotations

import hashlib
import json
import time
import urllib.parse
import urllib.request
from dataclasses import dataclass
from pathlib import Path
from typing import Any

NOMINATIM_URL = "https://nominatim.openstreetmap.org/search"
USER_AGENT = "quizzOne-caccia/0.1 (+https://github.com/psiep8/quizzOne)"
CACHE_TTL_SECONDS = 30 * 24 * 60 * 60


class GeocodeError(RuntimeError):
    pass


@dataclass(frozen=True)
class GeocodeResult:
    lat: float
    lon: float
    display_name: str
    bbox: tuple[float, float, float, float] | None
    source: str


def _cache_path(cache_dir: Path, query: str) -> Path:
    digest = hashlib.sha256(query.strip().lower().encode("utf-8")).hexdigest()[:20]
    return cache_dir / f"geocode-{digest}.json"


def _read_cache(path: Path) -> dict[str, Any] | None:
    if not path.exists():
        return None
    try:
        payload = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return None
    return payload if isinstance(payload, dict) else None


def _write_cache(path: Path, payload: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def _parse_result(item: dict[str, Any], source: str) -> GeocodeResult:
    try:
        lat = float(item["lat"])
        lon = float(item["lon"])
    except (KeyError, TypeError, ValueError) as error:
        raise GeocodeError("Nominatim ha restituito coordinate non valide.") from error
    bbox = item.get("boundingbox")
    parsed_bbox = None
    if isinstance(bbox, list) and len(bbox) == 4:
        try:
            south, north, west, east = (float(value) for value in bbox)
            parsed_bbox = (west, south, east, north)
        except (TypeError, ValueError):
            parsed_bbox = None
    return GeocodeResult(
        lat=lat,
        lon=lon,
        display_name=str(item.get("display_name") or ""),
        bbox=parsed_bbox,
        source=source,
    )


def geocode(
    query: str,
    cache_dir: Path,
    *,
    force: bool = False,
    timeout: int = 20,
    now: float | None = None,
) -> GeocodeResult:
    """Cerca un paese e restituisce il primo risultato utile.

    Ordine: cache fresca, Nominatim, cache scaduta. Se non c'e' ne' rete ne'
    cache, solleva GeocodeError: il chiamante puo' ancora usare `--centro`.
    """
    query = query.strip()
    if not query:
        raise GeocodeError("Il nome del paese e' vuoto.")

    cache_file = _cache_path(cache_dir, query)
    cached = _read_cache(cache_file)
    now = time.time() if now is None else now
    if cached and not force:
        fetched_at = float(cached.get("fetched_at") or 0)
        if now - fetched_at <= CACHE_TTL_SECONDS and cached.get("result"):
            return _parse_result(cached["result"], "cache")

    params = urllib.parse.urlencode(
        {"q": query, "format": "jsonv2", "limit": 1, "addressdetails": 0}
    )
    request = urllib.request.Request(
        f"{NOMINATIM_URL}?{params}",
        headers={"User-Agent": USER_AGENT, "Accept": "application/json"},
    )
    network_error: Exception | None = None
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            payload = json.loads(response.read().decode("utf-8"))
        if not isinstance(payload, list) or not payload:
            raise GeocodeError(f"Nominatim non trova {query!r}.")
        result = _parse_result(payload[0], "nominatim")
        _write_cache(
            cache_file,
            {
                "query": query,
                "fetched_at": now,
                "attribution": "© OpenStreetMap contributors / Nominatim",
                "result": payload[0],
            },
        )
        return result
    except (OSError, ValueError, json.JSONDecodeError, GeocodeError) as error:
        network_error = error

    if cached and cached.get("result"):
        return _parse_result(cached["result"], "cache-scaduta")
    raise GeocodeError(
        f"Geocodifica non disponibile per {query!r}: {network_error}. "
        "Usa --centro lon,lat oppure --osm con un estratto locale."
    )
