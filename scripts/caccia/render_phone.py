"""Pixel art a tessere per il telefono della Caccia (C-6).

La mappa del telefono non è più la mappa vettoriale rimpicciolita: è una griglia
semantica di tessere da 16 px (2 m a 8 px/m) ricavata dalla stessa scena del
generatore. Ogni tessera ha una classe (strada, tetto, parete, porta, prato,
bosco, orto, campo, acqua, piazza, campo sportivo) e i bordi si disegnano in base
ai vicini: niente più poligoni con i gradini.

Il disegno usa solo i quattro toni del tema più due d'accento, e resta
deterministico: la stessa scena dà sempre la stessa immagine.
"""

from __future__ import annotations

import hashlib
import math
from typing import Any, Callable

from PIL import Image, ImageDraw

# 16 px di tessera a 8 px/m: 2 m di mondo. Una casa di 12 m sono 6 tessere.
TILE_PX = 16
PPM = 8.0
TILE_M = TILE_PX / PPM

PAPER = "#f1e4c9"
PAPER_HI = "#fff8e8"
PAPER_2 = "#e3d2ae"
COAL = "#15150f"
TOMATO = "#ff4d2e"
MUSTARD = "#ffc53d"
ACID = "#d9ff43"
WATER = "#a9c6cf"
WATER_DARK = "#87adb9"
GRASS = "#ccd9ad"
GRASS_DARK = "#c6d3a6"
WOODS = "#9fb58a"
WOODS_DARK = "#829b72"
SCRUB = "#bcc9a0"
ORCHARD = "#c3d3a5"
FARM = "#d3ddb2"
FARM_ROW = "#c2cf9f"
ROAD = "#fff8e8"
CURB = "#a58b63"
SIDEWALK = "#e3d2ae"
PLAZA = "#e2cfa8"
PLAZA_EDGE = "#b39a72"
PITCH = "#c4d49d"
ROOF = ("#d9866b", "#c9785f", "#e09275", "#bf6f57")
WALL = "#8f4a37"
WALL_DARK = "#6d382b"
DOOR = "#3c2a1f"
SHADOW = "#baa98a"

AREA_KINDS = {
    "grass",
    "woods",
    "scrub",
    "orchard",
    "vineyard",
    "farmland",
    "water",
    "pitch",
    "square",
}

# Priorità di disegno delle aree: l'acqua copre il prato, il bosco copre il
# prato, la piazza copre il prato.
AREA_ORDER = {
    "grass": 0,
    "farmland": 1,
    "orchard": 1,
    "vineyard": 1,
    "scrub": 2,
    "woods": 3,
    "pitch": 4,
    "square": 5,
    "water": 6,
}


def _hash(*parts: int | str) -> int:
    digest = hashlib.blake2b("|".join(str(part) for part in parts).encode(), digest_size=4)
    return int.from_bytes(digest.digest(), "big")


def _inside(x: float, y: float, polygon: list[tuple[float, float]]) -> bool:
    inside = False
    for (x1, y1), (x2, y2) in zip(polygon, polygon[1:] + polygon[:1]):
        if (y1 > y) != (y2 > y):
            if x < x1 + (y - y1) * (x2 - x1) / (y2 - y1):
                inside = not inside
    return inside


class Griglia:
    """Griglia di classi allineata al mondo: la tessera (0,0) parte da 0 m."""

    def __init__(self, scene: dict[str, Any], x0: float, y0: float, width_m: float, height_m: float) -> None:
        self.scene = scene
        self.col0 = math.floor(x0 / TILE_M) - 1
        self.row0 = math.floor(y0 / TILE_M) - 1
        self.cols = math.ceil(width_m / TILE_M) + 3
        self.rows = math.ceil(height_m / TILE_M) + 3
        self.classi = ["grass"] * (self.cols * self.rows)
        self.edifici: list[int | None] = [None] * (self.cols * self.rows)
        self._aree()
        self._strade()
        self._edifici()

    def _index(self, col: int, row: int) -> int:
        return (row - self.row0) * self.cols + (col - self.col0)

    def _dentro(self, col: int, row: int) -> bool:
        return (
            self.col0 <= col < self.col0 + self.cols
            and self.row0 <= row < self.row0 + self.rows
        )

    def _set(self, col: int, row: int, classe: str) -> None:
        if not self._dentro(col, row):
            return
        index = self._index(col, row)
        if AREA_ORDER.get(classe, 0) >= AREA_ORDER.get(self.classi[index], 0):
            self.classi[index] = classe

    def _aree(self) -> None:
        aree = [area for area in self.scene.get("areas", []) if area.get("kind") in AREA_KINDS]
        aree.sort(key=lambda area: AREA_ORDER.get(str(area["kind"]), 0))
        for area in aree:
            polygon = [(float(x), float(y)) for x, y in area["polygon"]]
            self._pennella_poligono(polygon, str(area["kind"]))

    def _pennella_poligono(self, polygon: list[tuple[float, float]], classe: str) -> None:
        min_x = min(point[0] for point in polygon)
        max_x = max(point[0] for point in polygon)
        min_y = min(point[1] for point in polygon)
        max_y = max(point[1] for point in polygon)
        col_start = math.floor(min_x / TILE_M)
        col_end = math.ceil(max_x / TILE_M)
        row_start = math.floor(min_y / TILE_M)
        row_end = math.ceil(max_y / TILE_M)
        for row in range(row_start, row_end + 1):
            y = (row + 0.5) * TILE_M
            for col in range(col_start, col_end + 1):
                if not self._dentro(col, row):
                    continue
                x = (col + 0.5) * TILE_M
                if _inside(x, y, polygon):
                    self._set(col, row, classe)

    def _strade(self) -> None:
        # Una tessera è strada se il suo centro cade entro mezza larghezza
        # dalla polilinea: la strada è larga davvero i metri del dato OSM,
        # non un quadrato attorno a ogni passo.
        for road in self.scene.get("roads", []):
            points = [(float(x), float(y)) for x, y in road["points"]]
            half = max(TILE_M * 0.5, float(road.get("width_m", 4.0)) / 2)
            for (ax, ay), (bx, by) in zip(points, points[1:]):
                col_start = math.floor((min(ax, bx) - half) / TILE_M)
                col_end = math.ceil((max(ax, bx) + half) / TILE_M)
                row_start = math.floor((min(ay, by) - half) / TILE_M)
                row_end = math.ceil((max(ay, by) + half) / TILE_M)
                for row in range(row_start, row_end + 1):
                    y = (row + 0.5) * TILE_M
                    for col in range(col_start, col_end + 1):
                        if not self._dentro(col, row):
                            continue
                        x = (col + 0.5) * TILE_M
                        if _distanza_segmento(x, y, ax, ay, bx, by) > half:
                            continue
                        index = self._index(col, row)
                        if self.classi[index] in {
                            "grass",
                            "farmland",
                            "orchard",
                            "vineyard",
                            "scrub",
                            "woods",
                        }:
                            self.classi[index] = "road"

    def _edifici(self) -> None:
        for building in self.scene.get("buildings", []):
            polygon = [(float(x), float(y)) for x, y in building["polygon"]]
            identifier = _hash(building.get("id", 0))
            min_x = min(point[0] for point in polygon)
            max_x = max(point[0] for point in polygon)
            min_y = min(point[1] for point in polygon)
            max_y = max(point[1] for point in polygon)
            col_start = math.floor(min_x / TILE_M)
            col_end = math.ceil(max_x / TILE_M)
            row_start = math.floor(min_y / TILE_M)
            row_end = math.ceil(max_y / TILE_M)
            if self._fuori(col_start, row_start, col_end, row_end):
                continue
            tessere: list[tuple[int, int]] = []
            for row in range(row_start, row_end + 1):
                y = (row + 0.5) * TILE_M
                for col in range(col_start, col_end + 1):
                    if not self._dentro(col, row):
                        continue
                    if _inside((col + 0.5) * TILE_M, y, polygon):
                        tessere.append((col, row))
            if not tessere:
                continue
            for col, row in tessere:
                index = self._index(col, row)
                self.classi[index] = "roof"
                self.edifici[index] = identifier
            # Fronte a sud: una fila di pareti, una porta sola per edificio.
            walls = [
                (col, row) for col, row in tessere
                if not self._is_roof(col, row + 1)
            ]
            if not walls:
                # Edificio che continua sotto il ritaglio: qui non ha fronte.
                continue
            door_index = identifier % len(walls)
            for order, (col, row) in enumerate(walls):
                index = self._index(col, row)
                self.classi[index] = "door" if order == door_index and len(tessere) >= 4 else "wall"
                self.edifici[index] = identifier

    def _fuori(self, col0: int, row0: int, col1: int, row1: int) -> bool:
        return (
            col1 < self.col0
            or col0 >= self.col0 + self.cols
            or row1 < self.row0
            or row0 >= self.row0 + self.rows
        )

    def _is_roof(self, col: int, row: int) -> bool:
        if not self._dentro(col, row):
            return False
        return self.classi[self._index(col, row)] == "roof"

    def classe(self, col: int, row: int) -> str:
        if not self._dentro(col, row):
            return "grass"
        return self.classi[self._index(col, row)]


def _distanza_segmento(px: float, py: float, ax: float, ay: float, bx: float, by: float) -> float:
    dx, dy = bx - ax, by - ay
    length = dx * dx + dy * dy
    if length <= 0:
        return math.hypot(px - ax, py - ay)
    t = max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / length))
    return math.hypot(px - (ax + dx * t), py - (ay + dy * t))


def _colore_classe(classe: str, col: int, row: int) -> str:
    seed = _hash(col, row)
    if classe == "road":
        return ROAD
    if classe == "wall":
        return WALL if seed % 3 else WALL_DARK
    if classe == "door":
        return DOOR
    if classe == "roof":
        return ROOF[seed % len(ROOF)]
    if classe == "water":
        return WATER if seed % 4 else WATER_DARK
    if classe == "square":
        return PLAZA
    if classe == "pitch":
        return PITCH
    if classe in {"woods"}:
        return WOODS
    if classe == "scrub":
        return SCRUB
    if classe == "orchard":
        return ORCHARD
    if classe == "farmland":
        return FARM if seed % 3 else FARM_ROW
    # C-6: il prato non cambia tono a scacchiera, ha solo ciuffi.
    return GRASS


def _bordo(classe: str) -> str | None:
    if classe == "road":
        return CURB
    if classe == "wall":
        return COAL
    if classe == "door":
        return COAL
    if classe == "roof":
        return WALL_DARK
    if classe == "water":
        return WATER_DARK
    if classe == "square":
        return PLAZA_EDGE
    if classe in {"woods", "scrub", "orchard"}:
        return WOODS_DARK
    if classe == "farmland":
        return FARM_ROW
    return GRASS_DARK


def _disegna_tessera(
    draw: ImageDraw.ImageDraw,
    griglia: Griglia,
    col: int,
    row: int,
    left: int,
    top: int,
) -> None:
    classe = griglia.classe(col, row)
    colore = _colore_classe(classe, col, row)
    if classe == "roof":
        # Il tetto ha un colore per edificio, non per tessera: altrimenti la
        # casa diventa una scacchiera di quattro arancioni.
        index = griglia.edifici[(row - griglia.row0) * griglia.cols + (col - griglia.col0)]
        colore = ROOF[(index or 0) % len(ROOF)]
    draw.rectangle(
        [left, top, left + TILE_PX - 1, top + TILE_PX - 1],
        fill=colore,
    )
    seed = _hash(col, row, classe)
    edge = _bordo(classe)

    # Autotiling a bordi: si disegna solo dove la classe cambia. Le tessere
    # restano tutte allineate alla griglia, quindi non ci sono più i gradini
    # del poligono.
    if edge is not None:
        if griglia.classe(col, row - 1) != classe:
            draw.rectangle([left, top, left + TILE_PX - 1, top + 1], fill=edge)
        if griglia.classe(col - 1, row) != classe:
            draw.rectangle([left, top, left + 1, top + TILE_PX - 1], fill=edge)
        if griglia.classe(col + 1, row) != classe:
            draw.rectangle([left + TILE_PX - 2, top, left + TILE_PX - 1, top + TILE_PX - 1], fill=edge)
        if griglia.classe(col, row + 1) != classe:
            draw.rectangle([left, top + TILE_PX - 2, left + TILE_PX - 1, top + TILE_PX - 1], fill=edge)

    if classe == "road":
        if griglia.classe(col, row + 1) != "road" and griglia.classe(col + 1, row) == "road":
            draw.line([(left, top + TILE_PX - 1), (left + TILE_PX, top + TILE_PX - 1)], fill=SIDEWALK, width=1)
    elif classe == "grass":
        if seed % 11 == 0:
            draw.rectangle([left + 4 + seed % 7, top + 4 + seed % 5, left + 5 + seed % 7, top + 5 + seed % 5], fill=GRASS_DARK)
        if seed % 11 == 0:
            draw.rectangle([left + 9, top + 10, left + 10, top + 11], fill=ACID)
    elif classe == "square":
        step = 12
        offset = (col * TILE_PX) % step
        for x in range(left - offset, left + TILE_PX, step):
            draw.line([(x, top), (x + step, top + TILE_PX)], fill=PLAZA_EDGE, width=1)
    elif classe == "pitch":
        pass
    elif classe == "woods":
        # Albero: ombra, chioma, luce. Deterministico per tessera.
        cx = left + 6 + seed % 4
        cy = top + 6 + seed % 3
        draw.rectangle([cx - 4, cy - 4, cx + 4, cy + 4], fill=WOODS_DARK)
        draw.rectangle([cx - 3, cy - 4, cx + 3, cy + 3], fill=WOODS)
        draw.rectangle([cx - 2, cy - 3, cx, cy - 1], fill="#b7c9a0")
    elif classe == "scrub":
        for index in range(2 + seed % 2):
            x = left + 4 + (seed >> (index * 3)) % 9
            y = top + 4 + (seed >> (index * 4)) % 9
            draw.rectangle([x, y, x + 2, y + 1], fill=WOODS_DARK)
    elif classe == "orchard":
        for index in range(3):
            x = left + 3 + (index * 6) % 13
            y = top + 5 + (seed + index * 3) % 7
            draw.rectangle([x, y, x + 1, y + 2], fill=WOODS_DARK)
    elif classe == "vineyard":
        for y in range(top + 3, top + TILE_PX - 2, 4):
            draw.line([(left + 2, y), (left + TILE_PX - 3, y)], fill=WOODS_DARK, width=1)
    elif classe == "farmland":
        for y in range(top + 3, top + TILE_PX - 2, 5):
            draw.line([(left, y), (left + TILE_PX - 1, y)], fill=FARM_ROW, width=1)
    elif classe == "water":
        if seed % 3 == 0:
            draw.line([(left + 2, top + 6), (left + 6, top + 6)], fill=PAPER_HI, width=1)
        if seed % 5 == 0:
            draw.line([(left + 9, top + 12), (left + 13, top + 12)], fill=PAPER_HI, width=1)
    elif classe == "roof":
        # Cornice e camino: la varietà viene dal seme, non dal caso.
        draw.line([(left, top + TILE_PX - 2), (left + TILE_PX - 1, top + TILE_PX - 2)], fill=WALL_DARK, width=1)
        if seed % 9 == 0:
            draw.rectangle([left + 5, top + 4, left + 7, top + 6], fill=WALL_DARK)
            draw.rectangle([left + 5, top + 4, left + 7, top + 4], fill=SHADOW)
    elif classe == "wall":
        # Finestra: due tessere su tre, con il vetro in accento.
        if seed % 3:
            draw.rectangle([left + 5, top + 6, left + 10, top + 10], fill=COAL)
            draw.rectangle([left + 6, top + 7, left + 9, top + 9], fill=ACID)
    elif classe == "door":
        draw.rectangle([left + 4, top + 3, left + 11, top + TILE_PX - 1], fill=DOOR)
        draw.rectangle([left + 5, top + 5, left + 10, top + TILE_PX - 2], fill=WALL_DARK)
        draw.rectangle([left + 9, top + 9, left + 9, top + 10], fill=MUSTARD)


def _strada_tratteggiata(
    draw: ImageDraw.ImageDraw,
    scene: dict[str, Any],
    offset_x: float,
    offset_y: float,
) -> None:
    """Linea centrale tratteggiata solo sulle strade larghe almeno 6 m."""
    for road in scene.get("roads", []):
        if float(road.get("width_m", 0)) < 6:
            continue
        points = [((float(x) - offset_x) * PPM, (float(y) - offset_y) * PPM) for x, y in road["points"]]
        for (ax, ay), (bx, by) in zip(points, points[1:]):
            length = math.hypot(bx - ax, by - ay)
            if length <= 0:
                continue
            ux, uy = (bx - ax) / length, (by - ay) / length
            step = 0.0
            while step < length:
                end = min(step + 6, length)
                draw.line(
                    [(ax + ux * step, ay + uy * step), (ax + ux * end, ay + uy * end)],
                    fill=PLAZA_EDGE,
                    width=1,
                )
                step += 12


def render_phone(
    scene: dict[str, Any],
    x0: float,
    y0: float,
    width_m: float,
    height_m: float,
) -> Image.Image:
    """Ritaglio del telefono, allineato alla griglia di tessere del mondo."""
    griglia = Griglia(scene, x0, y0, width_m, height_m)
    image = Image.new("RGB", (griglia.cols * TILE_PX, griglia.rows * TILE_PX), PAPER)
    draw = ImageDraw.Draw(image)
    for row in range(griglia.rows):
        for col in range(griglia.cols):
            _disegna_tessera(
                draw,
                griglia,
                col + griglia.col0,
                row + griglia.row0,
                col * TILE_PX,
                row * TILE_PX,
            )
    offset_x = griglia.col0 * TILE_M
    offset_y = griglia.row0 * TILE_M
    _strada_tratteggiata(draw, scene, offset_x, offset_y)
    left = round((x0 - offset_x) * PPM)
    top = round((y0 - offset_y) * PPM)
    return image.crop((left, top, left + max(1, round(width_m * PPM)), top + max(1, round(height_m * PPM))))


def render_crop(scene: dict[str, Any], x: float, y: float, width_m: float, height_m: float) -> Image.Image:
    """Vista centrata su un punto, per le anteprime e le catture."""
    half_w = width_m / 2
    half_h = height_m / 2
    x0 = min(max(0.0, x - half_w), max(0.0, float(scene["width_m"]) - width_m))
    y0 = min(max(0.0, y - half_h), max(0.0, float(scene["height_m"]) - height_m))
    return render_phone(scene, x0, y0, width_m, height_m)


Renderer = Callable[[float, float, float, float], Image.Image]
