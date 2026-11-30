#!/usr/bin/env python3
"""Pre-render the Palata treasure-hunt map: PNG (1x/2x), grid JSON and scale tests.

The output is a static 16:9 crop of Palata: 80x45 tiles of 16 px = 1280x720, so
the TV shows the PNG at 1:1 without fractional scaling. The same PNG is cropped
by the phone view. Nothing here runs during the evening.
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any

from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, str(Path(__file__).resolve().parent))

import osm_to_grid  # noqa: E402
from palata_atlas import TILE_INDEX, TILE_ORDER, TILE_SIZE, TONES, write_atlas  # noqa: E402

# Ritaglio 16:9 definitivo: 160x90 celle da 16 px a 9 m/tile coprono 1440x810 m
# (2560x1440 px, il doppio di prima): paese piu' leggibile e sprite a 16 px che
# restano proporzionati.
PALATA_CENTER = (14.7910, 41.8885)
PALATA_GRID = (160, 90)
PALATA_METERS = 9.0
DEFAULT_ATTRIBUTION = "© OpenStreetMap contributors"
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
        tolerance = poi.get("max_snap_tiles", max_tiles)
        cell = nearest_walkable(grid, requested, tolerance)
        if cell is None:
            raise ValueError(
                f"POI {poi['id']!r}: nessuna cella camminabile entro {tolerance} tile da {requested}."
            )
        if cell not in reachable:
            raise ValueError(
                f"POI {poi['id']!r}: la cella {cell} non è raggiungibile dalla piazza {start_cell}."
            )
        resolved.append(
            {
                "id": poi["id"],
                "name": poi["name"],
                "short": poi.get("short"),
                "cell": [cell[0], cell[1]],
                "requested_cell": [requested[0], requested[1]],
                "snap_tiles": max(abs(cell[0] - requested[0]), abs(cell[1] - requested[1])),
                "max_snap_tiles": tolerance,
            }
        )
    return resolved


def _boxes_overlap(a: tuple[int, int, int, int], b: tuple[int, int, int, int]) -> bool:
    return a[0] < b[2] and b[0] < a[2] and a[1] < b[3] and b[1] < a[3]


def draw_places(
    image: Image.Image, grid_data: dict[str, Any], scale: int = 1
) -> list[tuple[int, int, int, int]]:
    """Mark the start and every POI with a pin and a readable label.

    Returns the label rectangles actually drawn, so tests and callers can check
    they stay inside the image and never overlap.
    """
    places: list[dict[str, Any]] = []
    if grid_data.get("start"):
        places.append({**grid_data["start"], "short": "PARTENZA"})
    places.extend(grid_data.get("pois") or [])
    if not places:
        return []

    draw = ImageDraw.Draw(image, "RGBA")
    # Il carattere segue la larghezza dell'immagine: 10 px su 1280, 20 su 2560.
    font = _font(max(9, round(image.width / 128)) * scale)
    drawn: list[tuple[int, int, int, int]] = []
    # A 18 m/tile due luoghi possono cadere sulla stessa cella: il secondo pin
    # sale di qualche pixel e prende la sua etichetta, invece di sparire.
    uses: dict[tuple[int, int], int] = {}
    unit = max(1, round(image.width / 640))
    margin = 4 * scale * unit
    pin = 2 * scale * unit

    for place in places:
        cell = place.get("cell")
        if not cell or len(cell) != 2:
            continue
        key = (cell[0], cell[1])
        nth = uses.get(key, 0)
        uses[key] = nth + 1
        center_x = cell[0] * 16 * scale + 8 * scale
        center_y = cell[1] * 16 * scale + 8 * scale - nth * 7 * scale
        draw.rectangle(
            [center_x - pin * 2 - scale, center_y - pin * 2 - scale,
             center_x + pin * 2 + scale, center_y + pin * 2 + scale],
            fill=_rgba(TONES[0]),
            outline=_rgba(TONES[3]),
            width=max(1, scale),
        )
        draw.rectangle(
            [center_x - pin, center_y - pin, center_x + pin, center_y + pin],
            fill=_rgba(TONES[3]),
        )

        text = str(place.get("short") or place.get("name") or place.get("id", "")).upper()
        if not text:
            continue
        _, top, right, bottom = draw.textbbox((0, 0), text, font=font)
        width = right + 8 * scale
        height = bottom - top + 6 * scale
        candidates = (
            (center_x + 13 * scale, center_y - height / 2),
            (center_x - 13 * scale - width, center_y - height / 2),
            (center_x - width / 2, center_y - 13 * scale - height),
            (center_x - width / 2, center_y + 13 * scale),
        )
        box = None
        for left, top_edge in candidates:
            x = int(min(max(left, margin), image.width - width - margin))
            y = int(min(max(top_edge, margin), image.height - height - margin))
            rect = (x, y, x + width, y + height)
            if not any(_boxes_overlap(rect, other) for other in drawn):
                box = rect
                break
        if box is None:
            continue
        drawn.append(box)
        draw.rectangle(box, fill=_rgba(TONES[0], 232), outline=_rgba(TONES[3]), width=max(1, scale))
        draw.text((box[0] + 4 * scale, box[1] + 3 * scale - top), text, font=font, fill=_rgba(TONES[3]))
    return drawn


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
        font = _font(max(10, round(image.width / 128)) * scale)
        _, _, right, bottom = draw.textbbox((0, 0), banner, font=font)
        draw.rectangle(
            [8 * scale, 8 * scale, 16 * scale + right, 16 * scale + bottom],
            fill=_rgba(TONES[0], 235),
            outline=_rgba(TONES[3]),
            width=max(1, scale),
        )
        draw.text((12 * scale, 12 * scale), banner, font=font, fill=_rgba(TONES[3]))
    if attribution:
        font = _font(max(9, round(image.width / 142)) * scale)
        _, _, right, bottom = draw.textbbox((0, 0), attribution, font=font)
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


def rotate_180(data: dict[str, Any]) -> None:
    """Ruota mappa e celle di 180°: la TV guarda Palata dall'altro lato."""
    width = data["grid_width"]
    height = data["grid_height"]
    data["grid"] = [row[::-1] for row in reversed(data["grid"])]

    def flip(cell: list[int] | tuple[int, int]) -> list[int]:
        return [width - 1 - cell[0], height - 1 - cell[1]]

    if data.get("start"):
        data["start"]["cell"] = flip(data["start"]["cell"])
    for poi in data.get("pois") or []:
        poi["cell"] = flip(poi["cell"])
        if "requested_cell" in poi:
            poi["requested_cell"] = flip(poi["requested_cell"])
    data["rotation_deg"] = 180


def _count(grid: list[str]) -> dict[str, int]:
    totals = {code: 0 for code in TILE_ORDER}
    for row in grid:
        for code in row:
            totals[code] = totals.get(code, 0) + 1
    return totals


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path, help="Estratto .osm o .geojson locale")
    parser.add_argument(
        "--pois", type=Path, help="pois.json scritto a mano (es. data/pois.json)"
    )
    parser.add_argument("--out-dir", type=Path, default=Path("godot/generated"))
    parser.add_argument("--meters-per-tile", type=float, default=PALATA_METERS)
    parser.add_argument(
        "--grid",
        default=f"{PALATA_GRID[0]}x{PALATA_GRID[1]}",
        help="Celle del ritaglio (default 160x90)",
    )
    parser.add_argument(
        "--center",
        default="14.7910,41.8885",
        help="lon,lat del centro del ritaglio (default: Palata intera a 18 m/tile)",
    )
    parser.add_argument(
        "--no-labels",
        action="store_true",
        help="Non disegnare pin ed etichette dei luoghi sulla mappa",
    )
    parser.add_argument(
        "--image-name",
        default="palata-map.png",
        help="Nome del PNG dentro out-dir (es. palata-map-phone.png)",
    )
    parser.add_argument(
        "--no-pois",
        action="store_true",
        help="Non cercare le celle dei luoghi (griglia del telefono: non le usa)",
    )
    parser.add_argument(
        "--poi-snap",
        type=int,
        default=4,
        help="Tolleranza in celle per agganciare un luogo a una cella camminabile",
    )
    parser.add_argument(
        "--grid-name",
        default="palata-grid.json",
        help="Nome del JSON della griglia (es. palata-grid-phone.json)",
    )
    parser.add_argument(
        "--no-image",
        action="store_true",
        help="Scrive solo la griglia, senza PNG (per la vista telefono a tile)",
    )
    parser.add_argument(
        "--no-smooth-roads",
        action="store_true",
        help="Lascia le strade a scaletta nel PNG (default: nastro liscio)",
    )
    parser.add_argument(
        "--compare",
        action="store_true",
        help="Genera anche le tre immagini 4/8/16 m/tile",
    )
    parser.add_argument(
        "--rotate",
        type=int,
        choices=(0, 180),
        default=180,
        help="Rotazione della mappa in gradi (default 180: TV dall'altro lato)",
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
        for meters in (4, 8, 16):
            data = build_grid(features, meters, (width, height), center, args.attribution)
            banner = (
                f"PALATA · {meters} m/tile · {width}x{height} · "
                f"{data['grid_width']}x{data['grid_height']}"
            )
            render_map(data, atlas, 1, banner, args.attribution).save(
                out_dir / f"palata-compare-{meters}m.png"
            )
            print(f"  {meters} m/tile · {meters * width}x{meters * height} m · {_count(data['grid'])}")

    data = build_grid(features, args.meters_per_tile, (width, height), center, args.attribution)
    if (data["grid_width"], data["grid_height"]) != (width, height):
        raise SystemExit(f"Griglia inattesa: {data['grid_width']}x{data['grid_height']}")

    if args.pois is not None and not args.pois.exists():
        parser.error(f"pois non trovato: {args.pois}")
    pois_file = json.loads(args.pois.read_text(encoding="utf-8")) if args.pois else None
    if pois_file is not None:
        start = pois_file["start"]
        start_cell = osm_to_grid.lonlat_to_cell(data, start["lon"], start["lat"])
        snapped_start = nearest_walkable(data["grid"], start_cell, 4)
        if snapped_start is None:
            raise SystemExit(f"Partenza {start['name']!r} non su una cella camminabile.")
        data["start"] = {"id": start["id"], "name": start["name"], "cell": list(snapped_start)}
        if args.no_pois:
            data["pois"] = []
        else:
            data["pois"] = resolve_pois(
                data, pois_file["pois"], snapped_start, max_tiles=args.poi_snap
            )

    if args.rotate:
        rotate_180(data)

    counts = _count(data["grid"])
    banner = f"PALATA · {args.meters_per_tile:g} m/tile · {width}x{height}"
    image = render_map(data, atlas, 1, banner, args.attribution)
    # Con le strade lisce il PNG lo chiude il tool successivo, che ridisegna
    # anche le etichette dopo aver passato il nastro: qui non si stampano.
    smooth = not args.no_image and not args.no_smooth_roads
    if not args.no_labels and not smooth:
        draw_places(image, data, 1)
    if not args.no_image:
        image.save(out_dir / args.image_name)

    data["render"] = {
        "image": "palata-map.png",
        "width_px": image.width,
        "height_px": image.height,
        "tile_source": "palata-atlas.png",
    }
    data["tile_counts"] = counts
    data["excluded_roads"] = excluded
    (out_dir / args.grid_name).write_text(
        json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8"
    )

    if smooth:
        # La mappa nasce cella per cella: senza questo passo le vie oblique
        # restano una scaletta anche sulla TV.
        import palata_roads_smooth

        palata_roads_smooth.smooth_roads(
            out_dir / args.image_name,
            out_dir / args.grid_name,
            atlas_path,
            labels=not args.no_labels,
        )

    print(
        f"{width}x{height} tile, {args.meters_per_tile:g} m/tile · {counts} · "
        f"{image.width}x{image.height} px in {out_dir}"
    )
    for way in excluded:
        print(f"  esclusa way {way['id']} ({way['reason']})")
    if data.get("pois"):
        for poi in data["pois"]:
            print(f"  POI {poi['id']:<16} cella {poi['cell']} snap {poi['snap_tiles']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
