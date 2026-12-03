"""Scrittura degli asset, del manifest e dell'indice delle mappe."""

from __future__ import annotations

import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from PIL import Image

from scene import Mask, pack_mask

# C-6: il telefono è pixel art a tessere da 16 px (2 m): 8 px/m.
CHUNK_PX = 1024
PHONE_PPM = 8.0


def _utc_now() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def _sha(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as source:
        for block in iter(lambda: source.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def _write_json(path: Path, payload: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(
        json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )


def _write_phone_chunks(
    render: Any,
    folder: Path,
    *,
    width_m: float,
    height_m: float,
    ppm: float = PHONE_PPM,
) -> list[dict[str, Any]]:
    """Pezzi del telefono, disegnati a tessere uno per uno.

    <p>A 8 px/m la mappa intera sarebbe un'immagine da centinaia di MB: ogni
    pezzo viene reso dal generatore di tessere sul proprio ritaglio, allineato
    alla griglia del mondo, così i confini combaciano senza cuciture.</p>
    """
    folder.mkdir(parents=True, exist_ok=True)
    for old in folder.glob("chunk-*.png"):
        old.unlink()
    total_w = max(1, round(width_m * ppm))
    total_h = max(1, round(height_m * ppm))
    chunks: list[dict[str, Any]] = []
    for row, top in enumerate(range(0, total_h, CHUNK_PX)):
        for column, left in enumerate(range(0, total_w, CHUNK_PX)):
            chunk_w = min(CHUNK_PX, total_w - left)
            chunk_h = min(CHUNK_PX, total_h - top)
            chunk = render(left / ppm, top / ppm, chunk_w / ppm, chunk_h / ppm)
            chunk = chunk.crop((0, 0, chunk_w, chunk_h))
            path = folder / f"chunk-{row:02d}-{column:02d}.png"
            chunk.save(path, "PNG", optimize=True)
            chunks.append(
                {
                    "file": f"phone/{path.name}",
                    "row": row,
                    "column": column,
                    "x_px": left,
                    "y_px": top,
                    "width_px": chunk.width,
                    "height_px": chunk.height,
                }
            )
    return chunks


def write_outputs(
    *,
    scene: dict[str, Any],
    mask: Mask,
    image: Image.Image,
    phone_render: Any,
    phone_ppm: float = PHONE_PPM,
    root: Path,
    slug: str,
    source: dict[str, Any],
) -> dict[str, Any]:
    folder = root / slug
    folder.mkdir(parents=True, exist_ok=True)
    generated_at = _utc_now()
    scene = dict(scene)
    scene["render"] = {
        "image": "map-tv.png",
        "width_px": image.width,
        "height_px": image.height,
        "pixels_per_meter": 2.0,
        "style": "editorial-acid-2.5d",
        "attribution": scene.get("attribution"),
    }
    scene["generated_at"] = generated_at
    scene["source"] = source

    scene_path = folder / "scene.json"
    _write_json(scene_path, scene)
    walk_payload = pack_mask(mask)
    walk_path = folder / "walk.bin"
    walk_path.write_bytes(walk_payload)
    image_path = folder / "map-tv.png"
    image.save(image_path, "PNG", optimize=True)
    chunks = _write_phone_chunks(
        phone_render,
        folder / "phone",
        width_m=float(scene["width_m"]),
        height_m=float(scene["height_m"]),
        ppm=phone_ppm,
    )

    manifest = {
        "format_version": 1,
        "id": slug,
        "name": scene["name"],
        "generated_at": generated_at,
        "source": source,
        "attribution": scene.get("attribution", "© OpenStreetMap contributors"),
        "license": "ODbL-1.0",
        "projection": scene["projection"],
        "bounds_wgs84": scene["bounds_wgs84"],
        "width_m": scene["width_m"],
        "height_m": scene["height_m"],
        "meter_per_cell": scene["meter_per_cell"],
        "scene": "scene.json",
        "walk": "walk.bin",
        "map": "map-tv.png",
        "phone": "phone/",
        "phone_chunks": chunks,
        "phone_pixels_per_meter": phone_ppm,
        "phone_image_size_px": [
            round(float(scene["width_m"]) * phone_ppm),
            round(float(scene["height_m"]) * phone_ppm),
        ],
        "image_size_px": [image.width, image.height],
        "walk_grid": {
            "width": mask.width,
            "height": mask.height,
            "meter_per_cell": 1.0,
            "encoding": "bit row-major, MSB left, 1=walkable",
            "bytes": len(walk_payload),
        },
        "checks": scene.get("checks", {}),
        "files": {
            "scene.json": _sha(scene_path),
            "walk.bin": _sha(walk_path),
            "map-tv.png": _sha(image_path),
        },
    }
    manifest_path = folder / "manifest.json"
    _write_json(manifest_path, manifest)

    index_path = root / "index.json"
    try:
        index = json.loads(index_path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        index = {}
    if not isinstance(index, dict):
        index = {}
    maps = index.get("maps")
    maps = [item for item in maps if isinstance(item, dict) and item.get("id") != slug] if isinstance(maps, list) else []
    maps.append(
        {
            "id": slug,
            "name": scene["name"],
            "generated_at": generated_at,
            "width_m": scene["width_m"],
            "height_m": scene["height_m"],
            "bounds_wgs84": scene["bounds_wgs84"],
            "map": f"{slug}/map-tv.png",
            "scene": f"{slug}/scene.json",
            "walk": f"{slug}/walk.bin",
            "manifest": f"{slug}/manifest.json",
            "checks_passed": bool(scene.get("checks", {}).get("passed")),
        }
    )
    maps.sort(key=lambda item: str(item.get("id", "")))
    _write_json(
        index_path,
        {
            "format_version": 1,
            "attribution": "© OpenStreetMap contributors",
            "license": "ODbL-1.0",
            "generated_at": generated_at,
            "maps": maps,
        },
    )
    manifest["manifest_path"] = str(manifest_path)
    return manifest
