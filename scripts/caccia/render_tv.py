"""Renderer vettoriale della mappa TV.

Nessun motore grafico: la TV riceve un PNG pre-renderizzato. Il rilievo 2,5D
degli edifici e' ottenuto con parete in ombra, tetto spostato e contorno, non
con gradienti o effetti luminosi. Il terreno ha il suo rilievo vero: ombreggiatura
e curve di livello ogni 5 m, dalle quote misurate e messe in cache da
`relief.py`. La stessa scena genera la maschera calpestabile.
"""

from __future__ import annotations

import math
from pathlib import Path
from typing import Any, Iterable

from PIL import Image, ImageChops, ImageDraw, ImageFont

from relief import contour_segments

PAPER = "#f1e4c9"
PAPER_HI = "#fff8e8"
PAPER_2 = "#e3d2ae"
COAL = "#15150f"
COAL_2 = "#23231a"
TOMATO = "#ff4d2e"
TOMATO_INK = "#b83721"
MUSTARD = "#ffc53d"
MINT = "#8be3c4"
COBALT = "#2f5bff"
GRASS = "#ccd9ad"
GRASS_DARK = "#b7c796"
WOODS = "#9fb58a"
WOODS_DARK = "#829b72"
SCRUB = "#bcc9a0"
SCRUB_DARK = "#9aac80"
ORCHARD = "#c3d3a5"
ORCHARD_ROW = "#94a97a"
VINEYARD = "#cdd8aa"
VINEYARD_ROW = "#8ba06f"
FARM = "#d3ddb2"
FARM_ROW = "#c2cf9f"
WATER = "#a9c6cf"
WATER_DARK = "#87adb9"
ROAD = "#fff8e8"
CURB = "#a58b63"
PLAZA = "#e2cfa8"
PLAZA_EDGE = "#b39a72"
PITCH = "#c4d49d"
ROOF_COLORS = ("#d9866b", "#c9785f", "#e09275", "#bf6f57")
WALL = "#8f4a37"
WALL_DARK = "#6d382b"
SHADOW = "#c2b292"
# C-7: ombra degli edifici più morbida e più lunga: due strati, il lontano più
# chiaro, così l'ombra si allunga senza diventare una macchia nera.
SHADOW_SOFT = "#dccdab"
CONTOUR = "#9c7f58"
CONTOUR_INDEX = "#6b5637"
# C-7: ombreggiatura più leggibile a 3 m, senza glow: contrasto moderato.
# Dopo la prova in sala il rilievo era troppo timido: si alza il contrasto, non
# la saturazione, così le coste si leggono anche sul proiettore.
HILLSHADE_LOW = 42
HILLSHADE_HIGH = 202
PIN = TOMATO_INK
FLAT_AREA_KINDS = {"water", "pitch", "square"}
KIND_COLORS = {
    "church": TOMATO,
    "townhall": COBALT,
    "bar": MUSTARD,
    "school": MINT,
    "service": "#8bb8c4",
    "sport": "#7fa45b",
    "monument": TOMATO,
    "square": MUSTARD,
    "start": TOMATO,
}

FONT_CANDIDATES = (
    "C:/Windows/Fonts/arialbd.ttf",
    "C:/Windows/Fonts/arial.ttf",
    "C:/Windows/Fonts/consola.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
)


def font(size: int, *, bold: bool = False) -> ImageFont.ImageFont:
    candidates = FONT_CANDIDATES if bold else (FONT_CANDIDATES[1], *FONT_CANDIDATES[2:])
    for candidate in candidates:
        if Path(candidate).exists():
            return ImageFont.truetype(candidate, size)
    return ImageFont.load_default(size=size)


def _hex(value: str) -> tuple[int, int, int]:
    return tuple(int(value[index : index + 2], 16) for index in (1, 3, 5))  # type: ignore[return-value]


def _px(point: Iterable[float], bounds: tuple[float, float, float, float], ppm: float) -> tuple[float, float]:
    x, y = point
    x0, y0, _, _ = bounds
    return (x - x0) * ppm, (y - y0) * ppm


def _dash(
    draw: ImageDraw.ImageDraw,
    start: tuple[float, float],
    end: tuple[float, float],
    *,
    fill: str,
    width: int,
    dash: float,
    gap: float,
) -> None:
    dx, dy = end[0] - start[0], end[1] - start[1]
    length = math.hypot(dx, dy)
    if length <= 0:
        return
    ux, uy = dx / length, dy / length
    position = 0.0
    while position < length:
        segment = min(dash, length - position)
        a = (start[0] + ux * position, start[1] + uy * position)
        b = (start[0] + ux * (position + segment), start[1] + uy * (position + segment))
        draw.line([a, b], fill=fill, width=width)
        position += dash + gap


def _draw_areas(image: Image.Image, scene: dict[str, Any], bounds: tuple[float, float, float, float], ppm: float) -> None:
    draw = ImageDraw.Draw(image)
    for area in scene["areas"]:
        kind = area["kind"]
        points = [_px(point, bounds, ppm) for point in area["polygon"]]
        if len(points) < 3:
            continue
        if kind == "water":
            draw.polygon(points, fill=WATER, outline=WATER_DARK)
        elif kind == "woods":
            # Bosco: alberi a pallino ombreggiati, fitti.
            draw.polygon(points, fill=WOODS, outline=WOODS_DARK)
            _scatter_trees(draw, points, ppm, step_m=7.0, radius_m=1.25, light=WOODS, dark=WOODS_DARK)
        elif kind == "scrub":
            # Macchia e cespugli: punti più piccoli e radi, non alberi.
            draw.polygon(points, fill=SCRUB, outline=SCRUB_DARK)
            _scatter_trees(draw, points, ppm, step_m=5.0, radius_m=0.7, light=SCRUB, dark=SCRUB_DARK)
        elif kind == "orchard":
            # Oliveto o frutteto: file di punti regolari, come si vedono dall'alto.
            draw.polygon(points, fill=ORCHARD, outline=ORCHARD_ROW)
            _rows(draw, points, ppm, gap_m=6.0, dot_m=0.9, fill=ORCHARD_ROW)
        elif kind == "vineyard":
            # Vigneto: righe continue, non punti.
            draw.polygon(points, fill=VINEYARD, outline=VINEYARD_ROW)
            _rows(draw, points, ppm, gap_m=5.0, dot_m=0.0, fill=VINEYARD_ROW)
        elif kind == "farmland":
            # Seminativo: campi a righe in due toni, larghe come un passo d'aratro.
            draw.polygon(points, fill=FARM)
            _scatter_trees(draw, points, ppm, step_m=3.0, radius_m=0.0, light=FARM, dark=FARM_ROW, bars=True)
        else:
            fill = PITCH if kind == "pitch" else PLAZA if kind == "square" else GRASS
            if kind == "square":
                draw.polygon(points, fill=fill, outline=PLAZA_EDGE, width=max(1, round(ppm * 0.7)))
            else:
                draw.polygon(points, fill=fill)
            if kind == "pitch":
                box = (min(p[0] for p in points), min(p[1] for p in points), max(p[0] for p in points), max(p[1] for p in points))
                draw.rectangle(box, outline=PAPER_HI, width=max(1, round(ppm * 0.7)))
                middle = (box[0] + box[2]) / 2
                draw.line([(middle, box[1]), (middle, box[3])], fill=PAPER_HI, width=max(1, round(ppm * 0.6)))
                radius = min(box[2] - box[0], box[3] - box[1]) * 0.12
                draw.ellipse(
                    [middle - radius, (box[1] + box[3]) / 2 - radius, middle + radius, (box[1] + box[3]) / 2 + radius],
                    outline=PAPER_HI,
                    width=max(1, round(ppm * 0.45)),
                )


def _scatter_trees(
    draw: ImageDraw.ImageDraw,
    points: list[tuple[float, float]],
    ppm: float,
    *,
    step_m: float,
    radius_m: float,
    light: str,
    dark: str,
    bars: bool = False,
) -> None:
    """Copertura vegetale a passo regolare, solo dentro il poligono.

    Le posizioni vengono dalla griglia, non dal caso: lo stesso estratto dà
    sempre la stessa mappa. `bars` disegna righe invece di punti (seminativo).
    """
    min_x = min(point[0] for point in points)
    max_x = max(point[0] for point in points)
    min_y = min(point[1] for point in points)
    max_y = max(point[1] for point in points)
    step = max(2.0, ppm * step_m)
    index = 0
    y = min_y + step / 2
    while y < max_y:
        x = min_x + step / 2
        while x < max_x:
            if _point_in_polygon((x, y), points):
                if bars:
                    draw.line([(x - step * 0.45, y), (x + step * 0.45, y)], fill=dark, width=1)
                else:
                    radius = max(1.0, ppm * radius_m)
                    # Pallino con bordo in ombra: si legge come un albero, non
                    # come una macchia di colore.
                    draw.ellipse([x - radius, y - radius, x + radius, y + radius], fill=dark)
                    draw.ellipse(
                        [x - radius * 0.55, y - radius * 0.55, x + radius * 0.55, y + radius * 0.55],
                        fill=light,
                    )
            x += step
        y += step
        index += 1


def _rows(
    draw: ImageDraw.ImageDraw,
    points: list[tuple[float, float]],
    ppm: float,
    *,
    gap_m: float,
    dot_m: float,
    fill: str,
) -> None:
    """File ordinate (oliveto, vigneto): righe orizzontali dentro il poligono."""
    min_x = min(point[0] for point in points)
    max_x = max(point[0] for point in points)
    min_y = min(point[1] for point in points)
    max_y = max(point[1] for point in points)
    gap = max(3.0, ppm * gap_m)
    y = min_y + gap / 2
    while y < max_y:
        segments: list[tuple[float, float]] = []
        run_start: float | None = None
        x = min_x
        while x <= max_x:
            inside = _point_in_polygon((x, y), points)
            if inside and run_start is None:
                run_start = x
            elif not inside and run_start is not None:
                segments.append((run_start, x))
                run_start = None
            x += max(2.0, ppm * 1.5)
        if run_start is not None:
            segments.append((run_start, max_x))
        for start, end in segments:
            if dot_m <= 0:
                draw.line([(start, y), (end, y)], fill=fill, width=max(1, round(ppm * 0.35)))
            else:
                x = start
                while x < end:
                    radius = max(1.0, ppm * dot_m)
                    draw.ellipse([x - radius, y - radius, x + radius, y + radius], fill=fill)
                    x += max(3.0, ppm * 2.4)
        y += gap


def _point_in_polygon(point: tuple[float, float], polygon: list[tuple[float, float]]) -> bool:
    x, y = point
    inside = False
    for (x1, y1), (x2, y2) in zip(polygon, polygon[1:] + polygon[:1]):
        if (y1 > y) != (y2 > y):
            if x < x1 + (y - y1) * (x2 - x1) / (y2 - y1):
                inside = not inside
    return inside


def _hillshade(relief: dict[str, Any], width_m: float, height_m: float) -> Image.Image:
    """Ombreggiatura dalla stessa griglia di quote, luce da nord-ovest."""
    cols = int(relief["grid"]["cols"])
    rows = int(relief["grid"]["rows"])
    z = relief["z"]
    dx = width_m / max(1, cols - 1)
    dy = height_m / max(1, rows - 1)
    # Luce da NO a 45°, in coordinate di scena (x est, y sud), versore unitario.
    lx, ly, lz = -0.5, -0.5, 0.7071
    shade = Image.new("L", (cols, rows), 128)
    pixels = shade.load()
    for row in range(rows):
        for column in range(cols):
            west = z[row][max(0, column - 1)]
            east = z[row][min(cols - 1, column + 1)]
            north = z[max(0, row - 1)][column]
            south = z[min(rows - 1, row + 1)][column]
            dzdx = (east - west) / (2 * dx)
            dzdy = (south - north) / (2 * dy)
            nx, ny, nz = -dzdx, -dzdy, 1.0
            length = math.sqrt(nx * nx + ny * ny + nz * nz)
            dot = (nx * lx + ny * ly + nz * lz) / length
            # C-7: pendenza più incisiva (era 100) e gamma più ampia: a 3 m le
            # coste si vedono, senza diventare un'ombra nera.
            value = round(128 + (dot - 0.72) * 200)
            pixels[column, row] = max(HILLSHADE_LOW, min(HILLSHADE_HIGH, value))
    return shade


def _flat_polygons(
    scene: dict[str, Any],
    bounds: tuple[float, float, float, float],
    ppm: float,
) -> list[list[tuple[float, float]]]:
    """Aree dove le curve di livello non vanno disegnate: campo, piazze, acqua."""
    x0, y0, _, _ = bounds
    return [
        [((x - x0) * ppm, (y - y0) * ppm) for x, y in area["polygon"]]
        for area in scene["areas"]
        if area["kind"] in FLAT_AREA_KINDS
    ]


def _draw_relief(
    image: Image.Image,
    scene: dict[str, Any],
    bounds: tuple[float, float, float, float],
    ppm: float,
) -> None:
    """Rilievo del terreno: ombreggiatura morbida e curve ogni 5 m."""
    relief = scene.get("relief")
    if not isinstance(relief, dict):
        return
    grid = relief.get("grid")
    if not isinstance(grid, dict) or int(grid.get("cols", 0)) < 3 or int(grid.get("rows", 0)) < 3:
        return

    width_m = float(scene["width_m"])
    height_m = float(scene["height_m"])
    x0, y0, _, _ = bounds

    # Dalla griglia alla mappa intera, poi il ritaglio della vista richiesta.
    shade = _hillshade(relief, width_m, height_m)
    full = shade.resize(
        (max(1, round(width_m * ppm)), max(1, round(height_m * ppm))),
        Image.BICUBIC,
    )
    crop = full.crop(
        (round(x0 * ppm), round(y0 * ppm), round(x0 * ppm) + image.width, round(y0 * ppm) + image.height)
    )
    image.paste(ImageChops.overlay(image, crop.convert("RGB")))

    low = math.ceil(float(relief["min"]) / 5) * 5
    high = math.floor(float(relief["max"]) / 5) * 5
    if high < low:
        return
    flat = _flat_polygons(scene, bounds, ppm)
    draw = ImageDraw.Draw(image)
    # Quota grande quanto un'etichetta di luogo: sulla TV la mappa è rimpicciolita.
    label_size = max(14, round(ppm * 7))
    labelled: list[tuple[float, float, float, float]] = []
    for level in range(low, high + 1, 5):
        index_line = level % 25 == 0
        # Una quota ogni ~240 px di linea direttrice: si legge il rilievo, la
        # mappa non diventa una tabella.
        travelled = 0.0
        for start, end in contour_segments(relief, level, width_m, height_m):
            ax = (start[0] - x0) * ppm
            ay = (start[1] - y0) * ppm
            bx = (end[0] - x0) * ppm
            by = (end[1] - y0) * ppm
            if (ax < 0 and bx < 0) or (ay < 0 and by < 0):
                continue
            if ax > image.width + 2 and bx > image.width + 2:
                continue
            if ay > image.height + 2 and by > image.height + 2:
                continue
            middle = ((ax + bx) / 2, (ay + by) / 2)
            if any(_point_in_polygon(middle, polygon) for polygon in flat):
                continue
            draw.line(
                [(ax, ay), (bx, by)],
                fill=CONTOUR_INDEX if index_line else CONTOUR,
                width=3 if index_line else 1,
            )
            if index_line:
                travelled += math.hypot(bx - ax, by - ay)
                if travelled >= 420:
                    travelled = 0.0
                    _draw_contour_label(
                        draw,
                        (ax + bx) / 2,
                        (ay + by) / 2,
                        level,
                        image.size,
                        labelled,
                        label_size,
                    )


def _draw_contour_label(
    draw: ImageDraw.ImageDraw,
    x: float,
    y: float,
    level: int,
    image_size: tuple[int, int],
    occupied: list[tuple[float, float, float, float]],
    size: int,
) -> bool:
    """Quota di una curva direttrice: fondo carta, inchiostro, senza collisioni."""
    text = str(int(level))
    label_font = font(size, bold=True)
    bbox = draw.textbbox((0, 0), text, font=label_font)
    width = bbox[2] - bbox[0] + size * 0.7
    height = bbox[3] - bbox[1] + size * 0.4
    left = x - width / 2
    top = y - height / 2
    if left < 2 or top < 2 or left + width > image_size[0] - 2 or top + height > image_size[1] - 2:
        return False
    rect = (left, top, left + width, top + height)
    pad = size * 1.6
    for other in occupied:
        if (
            rect[0] - pad < other[2]
            and other[0] - pad < rect[2]
            and rect[1] - pad < other[3]
            and other[1] - pad < rect[3]
        ):
            return False
    draw.rectangle(rect, fill=PAPER_2, outline=CONTOUR_INDEX, width=1)
    draw.text((left + size * 0.35, top + size * 0.2 - bbox[1]), text, font=label_font, fill=COAL_2)
    occupied.append(rect)
    return True


def _draw_roads(image: Image.Image, scene: dict[str, Any], bounds: tuple[float, float, float, float], ppm: float) -> None:
    draw = ImageDraw.Draw(image)
    roads = scene["roads"]
    for road in roads:
        points = [_px(point, bounds, ppm) for point in road["points"]]
        if len(points) < 2:
            continue
        width = max(2, round(float(road["width_m"]) * ppm))
        # Cordolo con ombra offset: la strada si stacca dal terreno, non è una
        # striscia chiara incollata sulla carta.
        shadow = [(x + ppm * 0.7, y + ppm * 0.9) for x, y in points]
        draw.line(shadow, fill=SHADOW, width=width + max(3, round(ppm * 1.6)), joint="curve")
        draw.line(points, fill=CURB, width=width + max(2, round(ppm * 1.2)), joint="curve")
    for road in roads:
        points = [_px(point, bounds, ppm) for point in road["points"]]
        if len(points) < 2:
            continue
        width = max(2, round(float(road["width_m"]) * ppm))
        draw.line(points, fill=ROAD, width=width, joint="curve")
        if width >= round(3.6 * ppm):
            for start, end in zip(points, points[1:]):
                _dash(
                    draw,
                    start,
                    end,
                    fill=CURB,
                    width=max(1, round(ppm * 0.45)),
                    dash=ppm * 3.0,
                    gap=ppm * 3.0,
                )


def _draw_start_plaza(
    image: Image.Image,
    scene: dict[str, Any],
    bounds: tuple[float, float, float, float],
    ppm: float,
) -> None:
    """Disco lastricato sotto la partenza, prima di strade ed edifici."""
    draw = ImageDraw.Draw(image)
    x, y = _px((scene["start"]["x"], scene["start"]["y"]), bounds, ppm)
    radius = max(8, round(ppm * 13))
    draw.ellipse(
        [x - radius, y - radius, x + radius, y + radius],
        fill=PLAZA,
        outline=PLAZA_EDGE,
        width=max(1, round(ppm * 0.8)),
    )
    for offset in (-0.55, 0.0, 0.55):
        draw.line(
            [(x - radius * 0.78, y + radius * offset), (x + radius * 0.78, y + radius * offset)],
            fill=PLAZA_EDGE,
            width=max(1, round(ppm * 0.28)),
        )


def _draw_buildings(image: Image.Image, scene: dict[str, Any], bounds: tuple[float, float, float, float], ppm: float) -> None:
    draw = ImageDraw.Draw(image)
    offset_soft = (ppm * 2.8, ppm * 3.3)
    offset_shadow = (ppm * 1.4, ppm * 1.7)
    offset_roof = (-ppm * 0.7, -ppm * 0.9)
    for building in scene["buildings"]:
        points = [_px(point, bounds, ppm) for point in building["polygon"]]
        if len(points) < 3:
            continue
        # C-7: l'ombra è più lunga (sole più basso) e più morbida: lo strato
        # lontano è chiaro, quello vicino tiene il contatto col muro.
        draw.polygon([(x + offset_soft[0], y + offset_soft[1]) for x, y in points], fill=SHADOW_SOFT)
        shadow = [(x + offset_shadow[0], y + offset_shadow[1]) for x, y in points]
        draw.polygon(shadow, fill=SHADOW)
        draw.polygon(points, fill=WALL, outline=COAL)
        roof = [(x + offset_roof[0], y + offset_roof[1]) for x, y in points]
        color = ROOF_COLORS[sum(ord(ch) for ch in str(building.get("id", ""))) % len(ROOF_COLORS)]
        draw.polygon(roof, fill=color, outline=COAL, width=max(1, round(ppm * 0.36)))
        if building["area_m2"] >= 85:
            xs = [x for x, _ in roof]
            ys = [y for _, y in roof]
            draw.line(
                [(min(xs) + (max(xs) - min(xs)) * 0.22, (min(ys) + max(ys)) / 2),
                 (max(xs) - (max(xs) - min(xs)) * 0.22, (min(ys) + max(ys)) / 2)],
                fill=WALL_DARK,
                width=max(1, round(ppm * 0.5)),
            )


def _draw_label(
    draw: ImageDraw.ImageDraw,
    text: str,
    *,
    x: float,
    y: float,
    size: int,
    fill: str,
    border: str,
    image_size: tuple[int, int],
    occupied: list[tuple[float, float, float, float]],
    anchor: str = "left",
) -> tuple[float, float, float, float] | None:
    label_font = font(size, bold=True)
    bbox = draw.textbbox((0, 0), text, font=label_font)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    pad_x, pad_y = max(3, size // 3), max(2, size // 5)
    width, height = tw + pad_x * 2, th + pad_y * 2
    if anchor == "center":
        left = x - width / 2
    elif anchor == "right":
        left = x - width
    else:
        left = x
    top = y - height / 2
    left = min(max(2, left), image_size[0] - width - 2)
    top = min(max(2, top), image_size[1] - height - 2)
    rect = (left, top, left + width, top + height)
    for other in occupied:
        if rect[0] < other[2] and other[0] < rect[2] and rect[1] < other[3] and other[1] < rect[3]:
            return None
    draw.rectangle(rect, fill=fill, outline=border, width=max(1, size // 9))
    draw.text((left + pad_x, top + pad_y - bbox[1]), text, font=label_font, fill=COAL)
    occupied.append(rect)
    return rect


def _draw_places(
    image: Image.Image,
    scene: dict[str, Any],
    bounds: tuple[float, float, float, float],
    ppm: float,
) -> list[tuple[float, float, float, float]]:
    draw = ImageDraw.Draw(image)
    places = [{"id": "__start__", "name": "Partenza", "short": "PARTENZA", "kind": "start", "x": scene["start"]["x"], "y": scene["start"]["y"], "source": "start"}]
    places.extend(scene["places"])
    visible = [
        place
        for place in places
        if bounds[0] <= place["x"] <= bounds[2] and bounds[1] <= place["y"] <= bounds[3]
    ]
    visible.sort(key=lambda place: (place.get("kind") != "start", -place["y"]))
    icon_size = max(7, round(image.width / 180))
    font_size = max(12, round(image.width / 115))
    occupied: list[tuple[float, float, float, float]] = []
    for place in visible:
        x, y = _px((place["x"], place["y"]), bounds, ppm)
        color = KIND_COLORS.get(str(place.get("kind")), TOMATO)
        if place.get("kind") == "start":
            radius = icon_size * 1.15
            draw.ellipse(
                [x - radius, y - radius, x + radius, y + radius],
                fill=PAPER_HI,
                outline=COAL,
                width=max(2, icon_size // 5),
            )
            draw.ellipse(
                [x - radius * 0.55, y - radius * 0.55, x + radius * 0.55, y + radius * 0.55],
                fill=TOMATO,
                outline=COAL,
                width=max(1, icon_size // 8),
            )
        else:
            half = icon_size * 0.65
            draw.rectangle(
                [x - half, y - half, x + half, y + half],
                fill=PAPER_HI,
                outline=COAL,
                width=max(1, icon_size // 7),
            )
            draw.rectangle(
                [x - half * 0.62, y - half * 0.62, x + half * 0.62, y + half * 0.62],
                fill=color,
                outline=COAL,
                width=max(1, icon_size // 10),
            )
        text = str(place.get("short") or place.get("name") or "").upper()
        if not text:
            continue
        gap = icon_size * 0.9
        candidates = (
            (x + gap, y, "left"),
            (x - gap, y, "right"),
            (x, y - gap, "center"),
            (x, y + gap, "center"),
        )
        label = None
        for lx, ly, anchor in candidates:
            label = _draw_label(
                draw,
                text,
                x=lx,
                y=ly,
                size=font_size,
                fill=PAPER_HI,
                border=COAL,
                image_size=image.size,
                occupied=occupied,
                anchor=anchor,
            )
            if label is not None:
                break
        if label is not None and place.get("kind") != "start":
            draw.rectangle(
                [label[0], label[1], label[0] + max(3, font_size // 3), label[3]],
                fill=color,
                outline=COAL,
                width=1,
            )
    return occupied


def _draw_chrome(image: Image.Image, scene: dict[str, Any], bounds: tuple[float, float, float, float], ppm: float, title: str | None) -> None:
    draw = ImageDraw.Draw(image)
    margin = max(10, round(image.width / 90))
    if title:
        size = max(12, round(image.width / 105))
        title_font = font(size, bold=True)
        text_width = draw.textbbox((0, 0), title, font=title_font)[2]
        draw.rectangle(
            [margin, margin, margin + text_width + size * 1.2, margin + size * 2.1],
            fill=COAL,
            outline=COAL,
        )
        draw.rectangle(
            [margin, margin, margin + size * 0.35, margin + size * 2.1],
            fill=TOMATO,
        )
        draw.text((margin + size * 0.7, margin + size * 0.45), title, font=title_font, fill=PAPER_HI)

    attribution = scene.get("attribution", "© OpenStreetMap contributors")
    size = max(9, round(image.width / 150))
    attr_font = font(size)
    bbox = draw.textbbox((0, 0), attribution, font=attr_font)
    width, height = bbox[2] + size, bbox[3] + size * 0.75
    left = image.width - width - margin
    top = image.height - height - margin
    draw.rectangle([left, top, left + width, top + height], fill=PAPER_HI, outline=COAL, width=1)
    draw.text((left + size * 0.5, top + size * 0.32), attribution, font=attr_font, fill=COAL)

    size = max(9, round(image.width / 175))
    scale_font = font(size, bold=True)
    bar_m = 100 if (bounds[2] - bounds[0]) >= 300 else 50
    bar_w = bar_m * ppm
    left = margin
    top = image.height - margin - size * 1.8
    draw.line([(left, top), (left + bar_w, top)], fill=COAL, width=max(2, round(ppm * 0.8)))
    for x in (left, left + bar_w / 2, left + bar_w):
        draw.line([(x, top - size * 0.45), (x, top + size * 0.45)], fill=COAL, width=max(1, round(ppm * 0.5)))
    draw.text((left + bar_w + size * 0.5, top - size * 0.6), f"{bar_m} m", font=scale_font, fill=COAL)


def render_map(
    scene: dict[str, Any],
    *,
    ppm: float = 2.0,
    bounds: tuple[float, float, float, float] | None = None,
    title: str | None = None,
    labels: bool = True,
    chrome: bool = True,
    relief: bool = True,
) -> Image.Image:
    if ppm <= 0:
        raise ValueError("ppm deve essere positivo.")
    if bounds is None:
        bounds = (0.0, 0.0, float(scene["width_m"]), float(scene["height_m"]))
    width = max(1, round((bounds[2] - bounds[0]) * ppm))
    height = max(1, round((bounds[3] - bounds[1]) * ppm))
    image = Image.new("RGB", (width, height), PAPER)
    _draw_areas(image, scene, bounds, ppm)
    if relief:
        _draw_relief(image, scene, bounds, ppm)
    _draw_start_plaza(image, scene, bounds, ppm)
    _draw_roads(image, scene, bounds, ppm)
    _draw_buildings(image, scene, bounds, ppm)
    if labels:
        _draw_places(image, scene, bounds, ppm)
    if chrome:
        _draw_chrome(image, scene, bounds, ppm, title)
    return image


def crop_around(
    scene: dict[str, Any], x: float, y: float, *, width_m: float = 160, height_m: float = 90
) -> tuple[float, float, float, float]:
    x0 = x - width_m / 2
    y0 = y - height_m / 2
    x0 = min(max(0.0, x0), max(0.0, scene["width_m"] - width_m))
    y0 = min(max(0.0, y0), max(0.0, scene["height_m"] - height_m))
    return x0, y0, x0 + width_m, y0 + height_m


def save_tv_reference(image: Image.Image, path: Path, size: tuple[int, int] = (1280, 720)) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    image.resize(size, Image.LANCZOS).save(path, "PNG", optimize=True)
    return path


def save_crop(
    scene: dict[str, Any],
    *,
    x: float,
    y: float,
    path: Path,
    title: str | None = None,
    width_m: float = 160,
    height_m: float = 90,
    ppm: float = 8,
) -> Path:
    bounds = crop_around(scene, x, y, width_m=width_m, height_m=height_m)
    image = render_map(scene, ppm=ppm, bounds=bounds, title=title)
    path.parent.mkdir(parents=True, exist_ok=True)
    if image.size != (1280, 720):
        image = image.resize((1280, 720), Image.LANCZOS)
    image.save(path, "PNG", optimize=True)
    return path
