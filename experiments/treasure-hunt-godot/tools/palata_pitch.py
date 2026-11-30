#!/usr/bin/env python3
"""Disegna un campo sportivo sulla griglia della mappa.

Il campo è una cella `P` del telefono: il gioco la tratta come prato (si
cammina) e ci disegna sopra le righe bianche, quindi nel JSON basta marcare il
rettangolo. Il campo entra anche come punto d'interesse, così avvicinandosi
compare la targhetta con il nome.

    python tools/palata_pitch.py \
        --phone-grid ../../apps/frontend/public/assets/treasure-hunt/palata/phone-grid.json \
        --grid ../../apps/frontend/public/assets/treasure-hunt/palata/grid.json \
        --origin 2,11 --size 21x11 \
        --poi campo-sportivo-monte --name "Campo sportivo/Stadio Monte" \
        --short "CAMPO SPORTIVO"

Le celle che non sono prato (strade, case) restano come sono: il campo non
mangia mai un edificio.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

WALKABLE = {"G", "R"}


def _size(text: str) -> tuple[int, int]:
    width, _, height = text.lower().partition("x")
    return int(width), int(height)


def _origin(text: str) -> tuple[int, int]:
    x, _, y = text.partition(",")
    return int(x), int(y)


def stamp(grid: list[str], origin: tuple[int, int], size: tuple[int, int]) -> int:
    """Marca di `P` il rettangolo, solo dove si può già camminare."""
    x0, y0 = origin
    width, height = size
    painted = 0
    for y in range(y0, min(y0 + height, len(grid))):
        row = list(grid[y])
        for x in range(x0, min(x0 + width, len(row))):
            if row[x] in WALKABLE:
                row[x] = "P"
                painted += 1
        grid[y] = "".join(row)
    return painted


def coarse(phone: list[str], origin: tuple[int, int], size: tuple[int, int]) -> list[tuple[int, int]]:
    """Celle della TV (9 m) che corrispondono al campo del telefono (4,5 m)."""
    x0, y0 = origin[0] // 2, origin[1] // 2
    width, height = (size[0] + 1) // 2, (size[1] + 1) // 2
    cells: list[tuple[int, int]] = []
    for y in range(y0, y0 + height):
        for x in range(x0, x0 + width):
            block = [
                phone[py][px]
                for py in (y * 2, y * 2 + 1)
                for px in (x * 2, x * 2 + 1)
                if 0 <= py < len(phone) and 0 <= px < len(phone[0])
            ]
            if block and all(code == "P" for code in block):
                cells.append((x, y))
    return cells


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--phone-grid", type=Path, required=True)
    parser.add_argument("--grid", type=Path, required=True)
    parser.add_argument("--origin", type=_origin, required=True, help="cella iniziale x,y del telefono")
    parser.add_argument("--size", type=_size, required=True, help="larghezza x altezza in celle del telefono")
    parser.add_argument("--poi", default="", help="id del punto d'interesse al centro del campo")
    parser.add_argument("--name", default="", help="nome lungo del punto d'interesse")
    parser.add_argument("--short", default="", help="nome corto per la targhetta")
    args = parser.parse_args(argv)

    phone_data = json.loads(args.phone_grid.read_text(encoding="utf-8"))
    grid_data = json.loads(args.grid.read_text(encoding="utf-8"))

    painted = stamp(phone_data["grid"], args.origin, args.size)
    centre = (
        args.origin[0] + args.size[0] // 2,
        args.origin[1] + args.size[1] // 2,
    )
    phone_data.setdefault("pois", [])
    tv_poi = None
    if args.poi:
        phone_poi = {
            "id": args.poi,
            "name": args.name or args.poi,
            "short": args.short or (args.name or args.poi).upper(),
            "cell": [centre[0], centre[1]],
        }
        phone_data["pois"] = [p for p in phone_data["pois"] if p["id"] != args.poi] + [phone_poi]
        tv_poi = {
            "id": args.poi,
            "name": args.name or args.poi,
            "short": args.short or (args.name or args.poi).upper(),
            "cell": [centre[0] // 2, centre[1] // 2],
            "snap_tiles": 0,
        }
    if tv_poi:
        grid_data.setdefault("pois", [])
        grid_data["pois"] = [p for p in grid_data["pois"] if p["id"] != tv_poi["id"]] + [tv_poi]

    # La TV ha celle da 9 m: marca solo i blocchi interamente a campo.
    for x, y in coarse(phone_data["grid"], args.origin, args.size):
        row = list(grid_data["grid"][y])
        if row[x] in WALKABLE or row[x] == "P":
            row[x] = "P"
            grid_data["grid"][y] = "".join(row)

    counts = {}
    for row in phone_data["grid"]:
        for code in row:
            counts[code] = counts.get(code, 0) + 1
    phone_data["tile_counts"] = {code: counts.get(code, 0) for code in "RBGWTDFVP."}

    for path, data in ((args.phone_grid, phone_data), (args.grid, grid_data)):
        path.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
        print(f"{path}: campo {args.size[0]}x{args.size[1]} da {args.origin}, {painted} celle del telefono")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
