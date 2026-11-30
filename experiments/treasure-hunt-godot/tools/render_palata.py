#!/usr/bin/env python3
"""Pre-render the Palata treasure-hunt map: PNG (1x/2x), grid JSON and scale tests.

The output is a static 16:9 crop of Palata: 80x45 tiles of 16 px = 1280x720, so
the TV shows the PNG at 1:1 without fractional scaling. The same PNG is cropped
by the phone view. Nothing here runs during the evening.
"""

from __future__ import annotations

import argparse
import html
import json
import sys
from pathlib import Path
from typing import Any

from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, str(Path(__file__).resolve().parent))

import osm_to_grid  # noqa: E402
from palata_atlas import TILE_INDEX, TILE_ORDER, TILE_SIZE, TONES, write_atlas  # noqa: E402

# Place node OSM 67283902: 14.7853570, 41.8905148. Il ritaglio 16:9 è centrato
# sul gruppo di luoghi (piazza, chiese, municipio, bar) così che entrino tutti
# negli 80x45 tile a 8 m/tile.
PALATA_PLACE_NODE = (14.7853570, 41.8905148)
PALATA_CENTER = (14.7855557, 41.8894479)
DEFAULT_ATTRIBUTION = "© OpenStreetMap contributors"
DEFAULT_GRID = (80, 45)
WALKABLE = frozenset("RG")
FONT_CANDIDATES = (
    "C:/Windows/Fonts/consola.ttf",
    "C:/Windows/Fonts/arial.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
)


def _rgba(tone: str, alpha: int = 255) -> tuple[int, int, int, int]:
    return tuple(int(tone[index : index + 2], 16) for index in (1, 3, 5)) + (alpha,)


def _font(size: int) -> ImageFont.ImageFont:
    for candidate in FONT_CANDIDATES:
        if Path(candidate).exists():
            return ImageFont.truetype(candidate, size)
    return ImageFont.load_default(size=size)


def reachable_cells(grid: list[str], start: tuple[int, int]) -> set[tuple[int, int]]:
    """4-neighbour flood fill from the piazza over walkable cells."""
    height = len(grid)
    width = len(grid[0]) if height else 0
    if not (0 <= start[0] < width and 0 <= start[1] < height):
        raise ValueError(f"Partenza {start} fuori dalla griglia {width}x{height}.")
    if grid[start[1]][start[0]] not in WALKABLE:
        raise ValueError(f"La partenza {start} non è su una cella camminabile.")
    seen = {start}
    stack = [start]
    while stack:
        x, y = stack.pop()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = x + dx, y + dy
            if 0 <= nx < width and 0 <= ny < height and (nx, ny) not in seen:
                if grid[ny][nx] in WALKABLE:
                    seen.add((nx, ny))
                    stack.append((nx, ny))
    return seen


def nearest_walkable(
    grid: list[str], cell: tuple[int, int], max_tiles: int = 4
) -> tuple[int, int] | None:
    """Nearest walkable cell, deterministic (distance, then row, then column)."""
    height = len(grid)
    width = len(grid[0]) if height else 0
    candidates: list[tuple[int, int, int]] = []
    for radius in range(max_tiles + 1):
        for dy in range(-radius, radius + 1):
            for dx in range(-radius, radius + 1):
                if max(abs(dx), abs(dy)) != radius:
                    continue
                x, y = cell[0] + dx, cell[1] + dy
                if not (0 <= x < width and 0 <= y < height):
                    continue
                if grid[y][x] in WALKABLE:
                    candidates.append((dx * dx + dy * dy, y, x))
        if candidates:
            candidates.sort()
            _, y, x = candidates[0]
            return x, y
    return None


def resolve_pois(
    grid_data: dict[str, Any],
    pois: list[dict[str, Any]],
    start_cell: tuple[int, int],
    max_tiles: int = 4,
) -> list[dict[str, Any]]:
    """Place every POI on a walkable cell reachable from the start."""
    grid = grid_data["grid"]
    reachable = reachable_cells(grid, start_cell)
    resolved = []
    for poi in pois:
        requested = osm_to_grid.lonlat_to_cell(grid_data, poi["lon"], poi["lat"])
        cell = nearest_walkable(grid, requested, max_tiles)
        if cell is None:
            raise ValueError(
                f"POI {poi['id']!r}: nessuna cella camminabile entro {max_tiles} tile da {requested}."
            )
        if cell not in reachable:
            raise ValueError(
                f"POI {poi['id']!r}: la cella {cell} non è raggiungibile dalla piazza {start_cell}."
            )
        resolved.append(
            {
                "id": poi["id"],
                "name": poi["name"],
                "cell": [cell[0], cell[1]],
                "requested_cell": [requested[0], requested[1]],
                "snap_tiles": max(abs(cell[0] - requested[0]), abs(cell[1] - requested[1])),
            }
        )
    return resolved


def render_map(
    grid_data: dict[str, Any],
    atlas: Image.Image,
    scale: int = 1,
    banner: str | None = None,
    attribution: str | None = None,
) -> Image.Image:
    """Draw the grid with the atlas; pure function, same input gives same PNG."""
    grid = grid_data["grid"]
    tile_px = int(grid_data["tile_size_px"])
    cell = tile_px * scale
    scaled = atlas.resize((atlas.width * scale, atlas.height * scale), Image.NEAREST)
    image = Image.new(
        "RGBA", (len(grid[0]) * cell, len(grid) * cell), _rgba(TONES[1])
    )
    for row_index, row in enumerate(grid):
        for column_index, code in enumerate(row):
            index = TILE_INDEX[code]
            tile = scaled.crop((index * cell, 0, (index + 1) * cell, cell))
            image.paste(tile, (column_index * cell, row_index * cell), tile)

    draw = ImageDraw.Draw(image)
    if banner:
        font = _font(10 * scale)
        left, top, right, bottom = draw.textbbox((0, 0), banner, font=font)
        draw.rectangle(
            [8 * scale, 8 * scale, 16 * scale + right, 16 * scale + bottom],
            fill=_rgba(TONES[0], 235),
            outline=_rgba(TONES[3]),
            width=max(1, scale),
        )
        draw.text((12 * scale, 12 * scale), banner, font=font, fill=_rgba(TONES[3]))
    if attribution:
        font = _font(9 * scale)
        left, top, right, bottom = draw.textbbox((0, 0), attribution, font=font)
        padding = 4 * scale
        draw.rectangle(
            [
                image.width - right - 3 * padding,
                image.height - bottom - 3 * padding,
                image.width - padding,
                image.height - padding,
            ],
            fill=_rgba(TONES[0], 235),
            outline=_rgba(TONES[3]),
            width=max(1, scale),
        )
        draw.text(
            (image.width - right - 2 * padding, image.height - bottom - 2 * padding),
            attribution,
            font=font,
            fill=_rgba(TONES[3]),
        )
    return image


def render_pois(
    grid_data: dict[str, Any], atlas: Image.Image, scale: int = 1
) -> Image.Image:
    """Review aid only: marks the start (acid) and the POIs (tomato) on the map."""
    meters = float(grid_data["meters_per_tile"])
    image = render_map(
        grid_data,
        atlas,
        scale,
        f"POI · {meters:g} m/tile · {grid_data.get('pois') and len(grid_data['pois'])} luoghi",
        grid_data.get("attribution", DEFAULT_ATTRIBUTION),
    )
    draw = ImageDraw.Draw(image)
    cell = int(grid_data["tile_size_px"]) * scale
    font = _font(9 * scale)
    size = 14 * scale

    def marker(point: list[int], colour: str, label: str) -> None:
        left = point[0] * cell + (cell - size) // 2
        top = point[1] * cell + (cell - size) // 2
        draw.rectangle(
            [left - 2 * scale, top - 2 * scale, left + size + 2 * scale, top + size + 2 * scale],
            fill=_rgba(TONES[0]),
        )
        draw.rectangle([left, top, left + size, top + size], fill=_rgba(colour))
        text_left, text_top, text_right, text_bottom = draw.textbbox((0, 0), label, font=font)
        padding = 3 * scale
        plate = [
            left + size + 4 * scale,
            top - padding,
            left + size + 8 * scale + text_right,
            top + text_bottom + padding,
        ]
        if plate[2] > image.width:
            shift = plate[2] - image.width + padding
            plate[0] -= shift + size + 12 * scale
            plate[2] -= shift + size + 12 * scale
        draw.rectangle(plate, fill=_rgba(TONES[0]), outline=_rgba(colour))
        draw.text((plate[0] + padding, plate[1] + padding), label, font=font, fill=_rgba("#f1e4c9"))

    if grid_data.get("start"):
        marker(grid_data["start"]["cell"], "#d9ff43", "P")
    for index, poi in enumerate(grid_data.get("pois", []), start=1):
        marker(poi["cell"], "#ff4d2e", f"{index} {poi['name']}")
    return image


def _write_html(path: Path, entries: list[tuple[str, str, str]]) -> None:
    rows = "\n".join(
        f'<figure><figcaption><b>{html.escape(title)}</b><span>{html.escape(note)}</span>'
        f'</figcaption><img src="{html.escape(source)}" alt="{html.escape(title)}"></figure>'
        for title, note, source in entries
    )
    path.write_text(
        f"""<!doctype html>
<html lang="it"><meta charset="utf-8">
<title>Palata · 80x45 · confronto scala</title>
<style>
 body{{margin:0;padding:24px;background:#0b2416;color:#9ecf86;
      font-family:Consolas,monospace}}
 h1{{font-size:18px;letter-spacing:.08em;text-transform:uppercase;margin:0 0 18px}}
 figure{{margin:0 0 22px}}
 img{{display:block;width:100%;max-width:1280px;image-rendering:pixelated;
      border:2px solid #9ecf86;background:#17492a}}
 figcaption{{display:flex;gap:12px;align-items:baseline;margin-bottom:6px;font-size:13px}}
 span{{opacity:.75}}
</style>
<h1>Palata · ritaglio 80x45 tile da 16 px · 1280x720</h1>
{rows}
</html>
""",
        encoding="utf-8",
    )


def load_pois(path: Path | None) -> dict[str, Any] | None:
    if path is None:
        return None
    return json.loads(path.read_text(encoding="utf-8"))


def build_grid(
    features: list[osm_to_grid.Feature],
    meters_per_tile: float,
    grid_size: tuple[int, int],
    center: tuple[float, float],
    attribution: str,
) -> dict[str, Any]:
    bounds = osm_to_grid.bounds_for_grid(
        center[0], center[1], grid_size[0], grid_size[1], meters_per_tile
    )
    return osm_to_grid.build_map(
        features,
        bounds,
        TILE_SIZE,
        meters_per_tile,
        0,
        attribution,
        grid_size=grid_size,
    )


def _count(grid: list[str]) -> dict[str, int]:
    totals = {code: 0 for code in TILE_ORDER}
    for row in grid:
        for code in row:
            totals[code] = totals.get(code, 0) + 1
    return totals


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path, help="Estratto .osm o .geojson locale")
    parser.add_argument("--pois", type=Path, help="pois.json scritto a mano")
    parser.add_argument("--out-dir", type=Path, default=Path("godot/generated"))
    parser.add_argument("--meters-per-tile", type=float, default=8.0)
    parser.add_argument("--grid", default="80x45", help="Celle del ritaglio (default 80x45)")
    parser.add_argument(
        "--center",
        default="14.7855557,41.8894479",
        help="lon,lat del centro del ritaglio (default: centro dei luoghi di Palata)",
    )
    parser.add_argument(
        "--compare",
        action="store_true",
        help="Genera anche le tre immagini 4/8/16 m/tile e la pagina di confronto",
    )
    parser.add_argument("--attribution", default=DEFAULT_ATTRIBUTION)
    args = parser.parse_args(argv)

    width, height = (int(part) for part in args.grid.lower().split("x"))
    center = tuple(float(part) for part in args.center.split(","))
    out_dir: Path = args.out_dir
    out_dir.mkdir(parents=True, exist_ok=True)

    excluded: list[dict[str, Any]] = []
    suffix = args.input.suffix.lower()
    if suffix in (".osm", ".xml"):
        features = osm_to_grid.read_osm(args.input, excluded)
    elif suffix in (".geojson", ".json"):
        features = osm_to_grid.read_geojson(args.input)
    else:
        parser.error("Estensione non supportata: usare .osm, .xml, .geojson o .json.")

    atlas_path = write_atlas(out_dir / "palata-atlas.png")
    atlas = Image.open(atlas_path)

    if args.compare:
        entries = []
        for meters in (4, 8, 16):
            data = build_grid(features, meters, (width, height), center, args.attribution)
            banner = f"PALATA · {meters} m/tile · {width}x{height} · {data['grid_width']}x{data['grid_height']}"
            image = render_map(data, atlas, 1, banner, args.attribution)
            name = f"palata-compare-{meters}m.png"
            image.save(out_dir / name)
            entries.append(
                (
                    f"{meters} m/tile",
                    f"{meters * width} x {meters * height} m · {_count(data['grid'])}",
                    name,
                )
            )
        _write_html(out_dir / "palata-compare.html", entries)
        print(f"Confronto scale in {out_dir / 'palata-compare.html'}")

    data = build_grid(features, args.meters_per_tile, (width, height), center, args.attribution)
    if (data["grid_width"], data["grid_height"]) != (width, height):
        raise SystemExit(f"Griglia inattesa: {data['grid_width']}x{data['grid_height']}")

    pois_file = load_pois(args.pois)
    if pois_file is not None:
        start = pois_file["start"]
        start_cell = osm_to_grid.lonlat_to_cell(data, start["lon"], start["lat"])
        snapped_start = nearest_walkable(data["grid"], start_cell, 4)
        if snapped_start is None:
            raise SystemExit(f"Partenza {start['name']!r} non su una cella camminabile.")
        data["start"] = {"id": start["id"], "name": start["name"], "cell": list(snapped_start)}
        data["pois"] = resolve_pois(data, pois_file["pois"], snapped_start)

    counts = _count(data["grid"])
    banner = f"PALATA · {args.meters_per_tile:g} m/tile · {width}x{height}"
    image = render_map(data, atlas, 1, banner, args.attribution)
    image.save(out_dir / "palata-map.png")
    render_map(data, atlas, 2, banner, args.attribution).save(out_dir / "palata-map@2x.png")
    if data.get("pois"):
        render_pois(data, atlas).save(out_dir / "palata-pois.png")

    data["render"] = {
        "image": "palata-map.png",
        "image_2x": "palata-map@2x.png",
        "width_px": image.width,
        "height_px": image.height,
        "tile_source": "palata-atlas.png",
    }
    data["tile_counts"] = counts
    data["excluded_roads"] = excluded
    (out_dir / "palata-grid.json").write_text(
        json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8"
    )

    print(
        f"{width}x{height} tile, {args.meters_per_tile:g} m/tile · {counts} · "
        f"{image.width}x{image.height} px in {out_dir}"
    )
    for way in excluded:
        print(f"  esclusa way {way['id']} ({way['reason']}) {way['name']!r}")
    if data.get("pois"):
        for poi in data["pois"]:
            print(f"  POI {poi['id']:<16} cella {poi['cell']} snap {poi['snap_tiles']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
