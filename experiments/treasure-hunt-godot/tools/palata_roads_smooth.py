#!/usr/bin/env python3
"""Ridisegna le strade di una mappa già renderizzata come nastri lisci.

Il PNG della mappa nasce cella per cella, quindi una via obliqua diventa una
scaletta. Questo tool non rigenera la mappa: prende il PNG e la griglia, e
sostituisce solo il lastricato delle celle `R` con una linea spessa, con
giunzioni tonde, che passa per il centro delle celle e unisce anche le
diagonali. Etichette, tetti e prato restano quelli di prima.

    python tools/palata_roads_smooth.py \
        --image ../../apps/frontend/public/assets/treasure-hunt/palata/map.png \
        --grid ../../apps/frontend/public/assets/treasure-hunt/palata/grid.json \
        --atlas godot/generated/palata-atlas.png

Lo stesso metodo è usato a runtime sul telefono: lì la larghezza del nastro
coincide con l'area calpestabile.
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).resolve().parent))

from palata_atlas import TILE_INDEX  # noqa: E402

ROAD = "R"
EDGE = (143, 133, 105, 255)
NEIGHBOURS = tuple((dx, dy) for dx in (-1, 0, 1) for dy in (-1, 0, 1) if (dx, dy) != (0, 0))


def _stroke(
    grid: list[str],
    cell: int,
    width: int,
    fill: tuple[int, int, int, int],
    size: tuple[int, int],
) -> Image.Image:
    layer = Image.new("RGBA", size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)
    height = len(grid)
    columns = len(grid[0]) if height else 0
    radius = width / 2
    for y in range(height):
        for x in range(columns):
            if grid[y][x] != ROAD:
                continue
            centre_x = x * cell + cell / 2
            centre_y = y * cell + cell / 2
            draw.ellipse(
                [centre_x - radius, centre_y - radius, centre_x + radius, centre_y + radius],
                fill=fill,
            )
            for dx, dy in NEIGHBOURS:
                nx, ny = x + dx, y + dy
                if 0 <= ny < height and 0 <= nx < columns and grid[ny][nx] == ROAD:
                    draw.line(
                        [(centre_x, centre_y), (centre_x + dx * cell, centre_y + dy * cell)],
                        fill=fill,
                        width=width,
                    )
    return layer


def smooth_roads(
    image_path: Path,
    grid_path: Path,
    atlas_path: Path,
    surface: float = 1.34,
    edge: float = 1.5,
    keep: str = "BT",
    labels: bool = True,
) -> tuple[int, int]:
    """Sostituisce il lastricato del PNG con il nastro e riscrive il file.

    `labels` ridisegna i nomi dei posti: serve quando il nastro li ha coperti
    (cioè sempre, dato che stanno sui bordi delle vie).
    """
    # Import qui dentro: render_palata chiama questo modulo per la mappa finale.
    from render_palata import draw_places
    data = json.loads(grid_path.read_text(encoding="utf-8"))
    grid = data["grid"]
    tile = int(data["tile_size_px"])
    image = Image.open(image_path).convert("RGBA")
    expected = (len(grid[0]) * tile, len(grid) * tile)
    if image.size != expected:
        raise SystemExit(f"Immagine {image.size} non combacia con la griglia {expected}")
    atlas = Image.open(atlas_path).convert("RGBA")

    image.alpha_composite(_stroke(grid, tile, round(tile * edge), EDGE, image.size))

    surface_mask = _stroke(grid, tile, round(tile * surface), (255, 255, 255, 255), image.size)

    texture = Image.new("RGBA", image.size)
    road_tile = atlas.crop(
        (TILE_INDEX[ROAD] * tile, 0, (TILE_INDEX[ROAD] + 1) * tile, tile)
    )
    for top in range(0, image.height, tile):
        for left in range(0, image.width, tile):
            texture.paste(road_tile, (left, top))

    image.paste(texture, (0, 0), surface_mask.split()[-1])

    # Tetti e alberi non si toccano: il nastro passa sopra la strada, non sopra
    # le case. Si rimettono i pixel originali di quelle celle.
    if keep:
        original = Image.open(image_path).convert("RGBA")
        keep_mask = Image.new("L", image.size, 0)
        keep_draw = ImageDraw.Draw(keep_mask)
        for y, row in enumerate(grid):
            for x, code in enumerate(row):
                if code in keep:
                    keep_draw.rectangle(
                        [x * tile, y * tile, (x + 1) * tile - 1, (y + 1) * tile - 1],
                        fill=255,
                    )
        image.paste(original, (0, 0), keep_mask)

    if labels:
        draw_places(image, data, 1)

    image.convert("RGB").save(image_path)
    return image.size


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--image", type=Path, required=True)
    parser.add_argument("--grid", type=Path, required=True)
    parser.add_argument("--atlas", type=Path, required=True)
    parser.add_argument("--surface", type=float, default=1.34, help="larghezza nastro in celle")
    parser.add_argument("--edge", type=float, default=1.5, help="larghezza cordolo in celle")
    parser.add_argument(
        "--keep",
        default="BT",
        help="celle che restano com'erano (default BT: tetti e alberi)",
    )
    parser.add_argument("--no-labels", action="store_true", help="non ridisegnare i nomi dei posti")
    args = parser.parse_args(argv)
    size = smooth_roads(
        args.image, args.grid, args.atlas, args.surface, args.edge, args.keep, not args.no_labels
    )
    print(f"{args.image}: strade lisce, immagine {size[0]}x{size[1]}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
