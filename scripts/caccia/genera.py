#!/usr/bin/env python3
"""Genera la scena, la maschera e il PNG TV di un paese per la caccia al tesoro.

Esempio:
    npm run caccia:genera -- "Palata, Campobasso"
    npm run caccia:genera -- "Palata, Campobasso" --osm .cache/osm/palata.osm

La rete serve solo per geocodifica e scaricamento OSM. Gli asset finiscono in
`apps/frontend/public/assets/treasure-hunt/` (ignorata da Git); gli screenshot
di riferimento in `docs/screens/caccia/`.
"""

from __future__ import annotations

import argparse
import json
import math
import os
import re
import sys
import time
import unicodedata
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parent))

from geocode import GeocodeError, geocode  # noqa: E402
from geometry import parse_center  # noqa: E402
from osm_source import OsmData, load_osm  # noqa: E402
from publish import write_outputs  # noqa: E402
from relief import attach_relief  # noqa: E402
from render_phone import render_phone
from render_tv import render_map, save_crop, save_tv_reference  # noqa: E402
from scene import build_scene, choose_density_center, load_override  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_OUT = ROOT / "apps/frontend/public/assets/treasure-hunt"
DEFAULT_SCREENS = ROOT / "docs/screens/caccia"
DEFAULT_CACHE = ROOT / ".cache/osm"
OVERPASS_ENDPOINTS = (
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
)
USER_AGENT = "quizzOne-caccia/0.1 (+https://github.com/psiep8/quizzOne)"
CACHE_TTL_SECONDS = 7 * 24 * 60 * 60


def slugify(value: str) -> str:
    text = unicodedata.normalize("NFKD", value).encode("ascii", "ignore").decode("ascii")
    text = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return text or "mappa"


def place_name(value: str) -> str:
    return value.split(",")[0].strip() or value.strip()


def _bbox(center: tuple[float, float], radius_m: float, height_m: float) -> tuple[float, float, float, float]:
    lon, lat = center
    lat_delta = (height_m / 2) / 111_320
    lon_delta = radius_m / (111_320 * math.cos(math.radians(lat)))
    return lon - lon_delta, lat - lat_delta, lon + lon_delta, lat + lat_delta


def _query(bbox: tuple[float, float, float, float]) -> str:
    west, south, east, north = bbox
    box = f"{south:.6f},{west:.6f},{north:.6f},{east:.6f}"
    return f"""[out:json][timeout:90];
(
  way["building"]({box});
  way["highway"]({box});
  way["natural"]({box});
  way["landuse"]({box});
  way["leisure"]({box});
  way["place"]({box});
  way["amenity"]({box});
  way["tourism"]({box});
  way["shop"]({box});
  relation["type"="multipolygon"]({box});
  node["place"]({box});
  node["amenity"]({box});
  node["tourism"]({box});
);
out body;
>;
out skel qt;"""


def _cache_meta(path: Path) -> dict[str, Any]:
    try:
        payload = json.loads(path.read_text(encoding="utf-8"))
        return payload if isinstance(payload, dict) else {}
    except (OSError, json.JSONDecodeError):
        return {}


def download_osm(
    *,
    center: tuple[float, float],
    radius_m: float,
    height_m: float,
    cache_dir: Path,
    slug: str,
    refresh: bool,
) -> tuple[Path, dict[str, Any]]:
    cache_dir.mkdir(parents=True, exist_ok=True)
    json_path = cache_dir / f"{slug}.json"
    osm_path = cache_dir / f"{slug}.osm"
    meta_path = cache_dir / f"{slug}.meta.json"
    meta = _cache_meta(meta_path)
    cached_path = json_path if json_path.exists() else osm_path if osm_path.exists() else None
    if cached_path is not None and not refresh:
        fetched_at = float(meta.get("fetched_at") or 0)
        if time.time() - fetched_at <= CACHE_TTL_SECONDS:
            return cached_path, {
                "kind": "overpass-cache" if cached_path.suffix == ".json" else "osm-api-cache",
                "file": cached_path.name,
                "fetched_at": meta.get("fetched_at"),
                "provider": meta.get("provider"),
                "query": meta.get("query"),
            }

    bbox = _bbox(center, radius_m, height_m)
    query = _query(bbox)
    errors: list[str] = []
    for endpoint in OVERPASS_ENDPOINTS:
        request = urllib.request.Request(
            endpoint,
            data=query.encode("utf-8"),
            headers={
                "User-Agent": USER_AGENT,
                "Accept": "application/json",
                "Content-Type": "text/plain; charset=utf-8",
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(request, timeout=120) as response:
                payload = response.read()
            parsed = json.loads(payload.decode("utf-8"))
            if not isinstance(parsed, dict) or not isinstance(parsed.get("elements"), list):
                raise ValueError("risposta Overpass senza elements")
            json_path.write_bytes(payload)
            meta = {
                "provider": endpoint,
                "fetched_at": datetime.now(timezone.utc).replace(microsecond=0).isoformat(),
                "query": query,
                "file": json_path.name,
                "attribution": "© OpenStreetMap contributors",
            }
            meta_path.write_text(json.dumps(meta, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
            return json_path, {
                "kind": "overpass",
                "file": json_path.name,
                "fetched_at": meta["fetched_at"],
                "provider": endpoint,
                "query": query,
            }
        except (OSError, ValueError, json.JSONDecodeError, urllib.error.URLError) as error:
            errors.append(f"{endpoint}: {error}")

    # Overpass a volte risponde 502 o va in timeout. L'API map ufficiale copre
    # gli stessi piccoli ritagli e resta un fallback indipendente.
    west, south, east, north = bbox
    api_url = (
        "https://api.openstreetmap.org/api/0.6/map?bbox="
        f"{west:.6f},{south:.6f},{east:.6f},{north:.6f}"
    )
    try:
        request = urllib.request.Request(
            api_url, headers={"User-Agent": USER_AGENT, "Accept": "application/xml"}
        )
        with urllib.request.urlopen(request, timeout=120) as response:
            payload = response.read()
        if b"<osm" not in payload[:500]:
            raise ValueError("risposta API map senza XML OSM")
        osm_path.write_bytes(payload)
        meta = {
            "provider": "https://api.openstreetmap.org/api/0.6/map",
            "fetched_at": datetime.now(timezone.utc).replace(microsecond=0).isoformat(),
            "query": api_url,
            "file": osm_path.name,
            "attribution": "© OpenStreetMap contributors",
        }
        meta_path.write_text(json.dumps(meta, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        return osm_path, {
            "kind": "osm-api",
            "file": osm_path.name,
            "fetched_at": meta["fetched_at"],
            "provider": meta["provider"],
            "query": api_url,
        }
    except (OSError, ValueError, urllib.error.URLError) as error:
        errors.append(f"api.openstreetmap.org: {error}")

    for stale in (json_path, osm_path):
        if stale.exists():
            return stale, {
                "kind": "cache-scaduta",
                "file": stale.name,
                "fetched_at": meta.get("fetched_at"),
                "provider": meta.get("provider"),
                "query": meta.get("query"),
                "warning": "rete non disponibile: usata la cache scaduta",
            }
    raise RuntimeError("Scaricamento OSM non riuscito:\n  " + "\n  ".join(errors))


def _load_local(path: Path) -> tuple[OsmData, dict[str, Any]]:
    data = load_osm(path)
    return data, {
        "kind": "osm-locale",
        "file": path.name,
        "fetched_at": datetime.fromtimestamp(path.stat().st_mtime, timezone.utc)
        .replace(microsecond=0)
        .isoformat(),
        "attribution": "© OpenStreetMap contributors",
    }


def _center_from_osm(data: OsmData, radius_m: float) -> tuple[float, float]:
    if not data.nodes:
        raise ValueError("Estratto OSM senza nodi.")
    lon = sum(node.lon for node in data.nodes.values()) / len(data.nodes)
    lat = sum(node.lat for node in data.nodes.values()) / len(data.nodes)
    return choose_density_center(data, lon=lon, lat=lat, radius_m=max(2500.0, radius_m * 3))


def _print_checks(manifest: dict[str, Any]) -> None:
    checks = manifest.get("checks", {})
    print("\nCONTROLLI")
    rows = [
        ("edifici", checks.get("buildings", "—")),
        ("strade", checks.get("roads", "—")),
        ("luoghi", checks.get("places", "—")),
        ("arredi solidi", checks.get("props", "—")),
        ("celle calpestabili", checks.get("walkable_cells", "—")),
        ("calpestabile sul totale", f"{checks.get('walkable_ratio', 0):.1%}"),
        ("componente connessa", f"{checks.get('connected_ratio', 0):.1%}"),
        ("partenza raggiungibile", "sì" if checks.get("start_reachable") else "no"),
        ("luoghi raggiungibili", "sì" if checks.get("places_reachable") else "no"),
        ("tesori potenziali", checks.get("potential_treasure_cells", "—")),
        ("celle edificio nella maschera", checks.get("building_overlap_cells", "—")),
        ("esito", "PASS" if checks.get("passed") else "FAIL"),
    ]
    width = max(len(label) for label, _ in rows)
    for label, value in rows:
        print(f"  {label:<{width}}  {value}")
    for warning in checks.get("warnings") or []:
        print(f"  ATTENZIONE: {warning}")


def _densest_building_center(scene: dict[str, Any]) -> tuple[float, float]:
    buckets: dict[tuple[int, int], list[tuple[float, float]]] = {}
    for building in scene["buildings"]:
        xs = [point[0] for point in building["polygon"]]
        ys = [point[1] for point in building["polygon"]]
        cx, cy = sum(xs) / len(xs), sum(ys) / len(ys)
        buckets.setdefault((int(cx // 40), int(cy // 40)), []).append((cx, cy))
    if not buckets:
        return scene["start"]["x"], scene["start"]["y"]
    best = max(buckets.values(), key=len)
    return sum(point[0] for point in best) / len(best), sum(point[1] for point in best) / len(best)


def _write_screens(
    scene: dict[str, Any],
    image: Any,
    screens_dir: Path,
    *,
    slug: str,
) -> dict[str, str]:
    screens_dir.mkdir(parents=True, exist_ok=True)
    results: dict[str, str] = {}
    tv = screens_dir / f"tv-{slug}.png"
    save_tv_reference(image, tv)
    results["tv"] = str(tv)
    save_crop(
        scene,
        x=scene["start"]["x"],
        y=scene["start"]["y"],
        path=screens_dir / f"piazza-{slug}.png",
        title="PIAZZA · PARTENZA",
    )
    results["piazza"] = str(screens_dir / f"piazza-{slug}.png")

    rancho = next(
        (place for place in scene["places"] if "rancho" in str(place.get("id", "")).lower()),
        None,
    )
    if rancho is not None:
        save_crop(
            scene,
            x=rancho["x"],
            y=rancho["y"],
            path=screens_dir / "el-rancho-dopo.png",
            title="EL RANCHO · DOPO",
        )
        results["el-rancho"] = str(screens_dir / "el-rancho-dopo.png")

    vicoli_x, vicoli_y = _densest_building_center(scene)
    save_crop(
        scene,
        x=vicoli_x,
        y=vicoli_y,
        path=screens_dir / f"vicoli-{slug}.png",
        title="VICOLI · CENTRO STORICO",
    )
    results["vicoli"] = str(screens_dir / f"vicoli-{slug}.png")
    return results


def main(argv: list[str] | None = None) -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("paese", help='Nome del paese, es. "Palata, Campobasso"')
    parser.add_argument("--slug", help="Identificatore output (default dal nome)")
    parser.add_argument("--centro", help="lon,lat esplicito del ritaglio")
    parser.add_argument("--raggio", type=float, default=720.0, help="Metri dal centro al bordo orizzontale (default 720)")
    parser.add_argument("--osm", type=Path, help="Estratto OSM locale, invece di scaricare Overpass")
    parser.add_argument("--override", type=Path, help="JSON dei luoghi scritti a mano")
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT, help="Cartella degli asset generati")
    parser.add_argument("--screens", type=Path, default=DEFAULT_SCREENS, help="Cartella degli screenshot di riferimento")
    parser.add_argument("--no-screens", action="store_true", help="Non generare gli screenshot")
    parser.add_argument("--no-rilievo", action="store_true", help="Mappa piatta, senza rilievo del terreno")
    parser.add_argument(
        "--refresh-rilievo", action="store_true", help="Rilegge le quote, ignorando la cache"
    )
    parser.add_argument("--refresh-osm", action="store_true", help="Ignora la cache OSM")
    parser.add_argument("--refresh-geocode", action="store_true", help="Ignora la cache geocodifica")
    parser.add_argument("--cache-dir", type=Path, default=DEFAULT_CACHE)
    parser.add_argument("--titolo", help="Titolo breve stampato sulla mappa")
    args = parser.parse_args(argv)

    if args.raggio < 80:
        parser.error("--raggio deve essere almeno 80 m.")
    slug = args.slug or slugify(args.paese)
    name = place_name(args.paese)
    started = time.monotonic()
    geocode_info: dict[str, Any] | None = None
    center: tuple[float, float] | None = parse_center(args.centro) if args.centro else None
    center_source = "esplicito" if center else ""

    data: OsmData | None = None
    source: dict[str, Any]
    if args.osm is not None:
        try:
            data, source = _load_local(args.osm)
        except (OSError, ValueError, RuntimeError) as error:
            print(f"Errore: {error}", file=sys.stderr)
            return 1
        if center is None:
            center = _center_from_osm(data, args.raggio)
            center_source = "densità edifici dell'estratto locale"
    else:
        if center is None:
            try:
                located = geocode(
                    args.paese,
                    args.cache_dir,
                    force=args.refresh_geocode,
                )
                center = (located.lon, located.lat)
                center_source = located.source
                geocode_info = {
                    "display_name": located.display_name,
                    "lat": located.lat,
                    "lon": located.lon,
                    "source": located.source,
                }
            except GeocodeError as error:
                parser.error(str(error))
        height = args.raggio * 2 * 9 / 16
        try:
            osm_path, source = download_osm(
                center=center,
                radius_m=args.raggio,
                height_m=height,
                cache_dir=args.cache_dir,
                slug=slug,
                refresh=args.refresh_osm,
            )
            data = load_osm(osm_path)
        except (OSError, ValueError, RuntimeError) as error:
            print(f"Errore: {error}", file=sys.stderr)
            return 1

    assert center is not None and data is not None
    if not args.centro:
        center = choose_density_center(
            data, lon=center[0], lat=center[1], radius_m=max(2500.0, args.raggio * 2.5)
        )
        center_source += " + centro densità"

    override_path = args.override or ROOT / "data/caccia" / slug / "luoghi.json"
    override = load_override(override_path if override_path.exists() else None)
    if geocode_info is not None:
        source = {**source, "geocode": geocode_info}
    source = {**source, "center": {"lon": center[0], "lat": center[1], "source": center_source}}

    try:
        scene, mask, checks = build_scene(
            data,
            name=name,
            slug=slug,
            center=center,
            radius_m=args.raggio,
            override=override,
            source=source,
        )
    except (ValueError, RuntimeError) as error:
        print(f"Errore: {error}", file=sys.stderr)
        return 1

    if not args.no_rilievo:
        warning = attach_relief(
            scene,
            ROOT / "data/caccia" / slug / "rilievo.json",
            refresh=args.refresh_rilievo,
        )
        if warning is not None:
            print(f"ATTENZIONE: {warning}")

    title = args.titolo or f"CACCIA · {name.upper()}"
    image = render_map(scene, ppm=2.0, title=title)
    # C-6: il telefono non è più la mappa rimpicciolita, ma pixel art a tessere
    # da 16 px (2 m) resa pezzo per pezzo.
    manifest = write_outputs(
        scene=scene,
        mask=mask,
        image=image,
        phone_render=lambda x0, y0, width_m, height_m: render_phone(scene, x0, y0, width_m, height_m),
        root=args.out,
        slug=slug,
        source=source,
    )
    elapsed = time.monotonic() - started
    checks["elapsed_s"] = round(elapsed, 2)
    manifest["checks"] = checks

    if not args.no_screens:
        screens = _write_screens(scene, image, args.screens, slug=slug)
        for key, path in screens.items():
            print(f"  screenshot {key}: {path}")

    print(
        f"\n{name}: {scene['width_m']}x{scene['height_m']} m · "
        f"{image.width}x{image.height} px · {manifest['manifest_path']}"
    )
    _print_checks(manifest)
    return 0 if checks.get("passed") else 1


if __name__ == "__main__":
    raise SystemExit(main())
