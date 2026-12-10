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

from props import build_props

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
# Palette da paese di pietra: vie lastricate, tetti di cotto, muri chiari.
# È la stessa famiglia degli screen di riferimento, senza uscire dai toni caldi
# della carta.
ROAD = "#c9b79a"
CURB = "#8f7a5c"
SIDEWALK = "#e8dcc4"
PLAZA = "#ddcba6"
PLAZA_EDGE = "#a58b63"
PITCH = "#c4d49d"
ROOF = ("#b5674f", "#a85a45", "#c0765b", "#9e5140")
WALL = "#c9b28d"
WALL_DARK = "#8f7a5c"
DOOR = "#3c2a1f"
SHADOW = "#b8a685"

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


def _tono(hex_colore: str, fattore: float) -> str:
    """Schiarisce o scurisce un colore, per tegole, ombre e rilievi."""
    n = int(hex_colore.lstrip("#"), 16)
    r = max(0, min(255, round(((n >> 16) & 255) * fattore)))
    g = max(0, min(255, round(((n >> 8) & 255) * fattore)))
    b = max(0, min(255, round((n & 255) * fattore)))
    return f"#{r:02x}{g:02x}{b:02x}"


def _bbox(punti: list[tuple[float, float]]) -> tuple[float, float, float, float]:
    xs = [p[0] for p in punti]
    ys = [p[1] for p in punti]
    return min(xs), min(ys), max(xs), max(ys)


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
        # Acciottolato: pochi sassi, non una texture continua. La strada resta
        # leggibile anche a 8 px/m.
        for index in range(2):
            x = left + 3 + (seed >> (index * 4)) % 10
            y = top + 4 + (seed >> (index * 3 + 2)) % 9
            draw.rectangle([x, y, x + 1, y], fill=PLAZA_EDGE)
    elif classe == "grass":
        if seed % 11 == 0:
            draw.rectangle([left + 4 + seed % 7, top + 4 + seed % 5, left + 5 + seed % 7, top + 5 + seed % 5], fill=GRASS_DARK)
        if seed % 11 == 0:
            draw.rectangle([left + 9, top + 10, left + 10, top + 11], fill=ACID)
        # Qualche albero isolato sul prato: il paese non finisce a filo delle case.
        if seed % 29 == 0:
            cx = left + 5 + seed % 6
            cy = top + 5 + (seed >> 2) % 6
            draw.rectangle([cx - 3, cy - 3, cx + 3, cy + 3], fill=WOODS_DARK)
            draw.rectangle([cx - 2, cy - 3, cx + 2, cy + 2], fill=WOODS)
            draw.rectangle([cx - 1, cy - 2, cx, cy - 1], fill="#b7c9a0")
        # Siepe bassa addossata alle case: separa il giardino dalla strada.
        if seed % 13 == 0 and any(
            griglia.classe(col + dx, row + dy) in {"wall", "door", "roof"}
            for dx, dy in ((0, -1), (-1, 0), (1, 0))
        ):
            draw.rectangle([left, top + 2, left + TILE_PX - 1, top + 5], fill=WOODS_DARK)
            draw.rectangle([left, top + 2, left + TILE_PX - 1, top + 3], fill=WOODS)
        # Cipresso toscano: colonna scura, non un albero tondo in più.
        if seed % 23 == 0:
            cx = left + 7 + seed % 3
            cy = top + 12
            draw.rectangle([cx - 2, cy - 11, cx + 2, cy], fill=OMBRA)
            draw.rectangle([cx - 2, cy - 12, cx + 1, cy], fill=WOODS_DARK)
            draw.rectangle([cx - 1, cy - 11, cx, cy - 2], fill=WOODS)
            draw.rectangle([cx - 1, cy - 9, cx, cy - 4], fill="#b7c9a0")
    elif classe == "square":
        # Lastricato a lastre grandi: una lastra da 2 m per tessera, con
        # qualche mezzo lastrone. Meno grafica da quaderno, più piazza vera.
        tone = PLAZA if seed % 4 else SIDEWALK
        draw.rectangle([left, top, left + TILE_PX - 1, top + TILE_PX - 1], fill=tone)
        draw.line([(left, top + TILE_PX - 1), (left + TILE_PX - 1, top + TILE_PX - 1)], fill=PLAZA_EDGE, width=1)
        draw.line([(left + TILE_PX - 1, top), (left + TILE_PX - 1, top + TILE_PX - 1)], fill=PLAZA_EDGE, width=1)
        if seed % 3 == 0:
            draw.line([(left + 8, top), (left + 8, top + TILE_PX - 1)], fill=PLAZA_EDGE, width=1)
        if seed % 5 == 0:
            draw.rectangle([left + 3, top + 4, left + 5, top + 5], fill=PLAZA_EDGE)
        if seed % 7 == 0:
            draw.rectangle([left + 10, top + 9, left + 12, top + 10], fill=PLAZA_EDGE)
        # Fioriera: bordo scuro, terra, tre fiori. Non coriandoli sparsi.
        if seed % 31 == 0:
            draw.rectangle([left + 3, top + 5, left + 12, top + 9], fill=COAL)
            draw.rectangle([left + 4, top + 6, left + 11, top + 8], fill=WOODS_DARK)
            draw.rectangle([left + 5, top + 6, left + 6, top + 7], fill=TOMATO)
            draw.rectangle([left + 8, top + 6, left + 9, top + 7], fill=MUSTARD)
            draw.rectangle([left + 10, top + 6, left + 11, top + 7], fill=ACID)
        # Arredo della piazza: alberi in vaso e panchine, lontani dalla
        # partenza. Senza questi la piazza resta un tavolo vuoto.
        start = griglia.scene.get("start", {})
        cx = (col + 0.5) * TILE_M
        cy = (row + 0.5) * TILE_M
        if math.hypot(cx - float(start.get("x", 0)), cy - float(start.get("y", 0))) > 7:
            seed = _hash(col, row)
            if seed % 19 == 0:
                draw.rectangle([left + 5, top + 10, left + 11, top + 14], fill=DOOR)
                draw.ellipse([left + 2, top + 1, left + 14, top + 11], fill=WOODS_DARK)
                draw.ellipse([left + 4, top + 2, left + 10, top + 8], fill=WOODS)
            elif seed % 29 == 0:
                draw.rectangle([left + 2, top + 7, left + 14, top + 9], fill=WALL_DARK)
                draw.rectangle([left + 3, top + 9, left + 4, top + 12], fill=DOOR)
                draw.rectangle([left + 12, top + 9, left + 13, top + 12], fill=DOOR)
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
        # Base del tetto: il dettaglio (tegole, colmo, camino, abbaino) arriva
        # dopo, edificio per edificio, con _disegna_tetti(). Qui resta solo il
        # colore pieno sotto la texture.
        draw.rectangle([left, top, left + TILE_PX - 1, top + TILE_PX - 1], fill=colore)
    elif classe == "wall":
        # Muratura a blocchi: due filari chiari, poi la finestra.
        draw.line([(left, top + 4), (left + TILE_PX - 1, top + 4)], fill=WALL_DARK, width=1)
        draw.line([(left, top + 12), (left + TILE_PX - 1, top + 12)], fill=WALL_DARK, width=1)
        draw.line([(left + 7, top + 4), (left + 7, top + 8)], fill=WALL_DARK, width=1)
        draw.line([(left + 2, top + 8), (left + 2, top + 12)], fill=WALL_DARK, width=1)
        # Finestra: due tessere su tre, con il vetro in accento. Sulle facciate
        # lunghe una seconda finestra stretta riempie il muro.
        if seed % 3:
            draw.rectangle([left + 5, top + 6, left + 10, top + 10], fill=COAL)
            draw.rectangle([left + 6, top + 7, left + 9, top + 9], fill=ACID)
            if seed % 2 == 0:
                draw.rectangle([left + 2, top + 7, left + 3, top + 9], fill=COAL)
            # Fioriera sotto il davanzale: due pixel d'accento, non decoro
            # gratuito. Dà colore alle facciate lunghe.
            if seed % 4 == 0:
                draw.rectangle([left + 4, top + 11, left + 11, top + 12], fill=TOMATO)
                draw.rectangle([left + 5, top + 10, left + 6, top + 10], fill=ACID)
                draw.rectangle([left + 9, top + 10, left + 10, top + 10], fill=MUSTARD)
    elif classe == "door":
        draw.rectangle([left + 4, top + 3, left + 11, top + TILE_PX - 1], fill=DOOR)
        draw.rectangle([left + 5, top + 5, left + 10, top + TILE_PX - 2], fill=WALL_DARK)
        draw.rectangle([left + 9, top + 9, left + 9, top + 10], fill=MUSTARD)
        # Tenda da negozio sopra la porta: strisce piene, ombra netta.
        if seed % 3 == 0:
            draw.rectangle([left + 2, top + 1, left + 13, top + 4], fill=TOMATO)
            for x in range(left + 3, left + 13, 3):
                draw.rectangle([x, top + 1, x, top + 4], fill=PAPER_HI)
            draw.rectangle([left + 2, top + 4, left + 13, top + 4], fill=COAL)


OMBRA = "#a99a7e"


def _disegna_strade_vettoriali(image: Image.Image, scene: dict[str, Any], offset_x: float, offset_y: float) -> None:
    """Vie continue, non a scalini: cordolo, carreggiata e acciottolato."""
    draw = ImageDraw.Draw(image)
    for road in scene.get("roads", []):
        punti = [
            (round((float(x) - offset_x) * PPM), round((float(y) - offset_y) * PPM))
            for x, y in road["points"]
        ]
        if len(punti) < 2:
            continue
        x0, y0, x1, y1 = _bbox(punti)
        if x1 < 0 or y1 < 0 or x0 > image.width or y0 > image.height:
            continue
        larghezza = max(2, round(float(road.get("width_m", 4.0)) * PPM))
        draw.line(punti, fill=CURB, width=larghezza + 3, joint="curve")
        draw.line(punti, fill=ROAD, width=larghezza, joint="curve")
        for (ax, ay), (bx, by) in zip(punti, punti[1:]):
            lunghezza = math.hypot(bx - ax, by - ay)
            if lunghezza <= 0:
                continue
            ux, uy = (bx - ax) / lunghezza, (by - ay) / lunghezza
            nx, ny = -uy, ux
            t = 2.0
            while t < lunghezza:
                for offset in (-larghezza / 2.5, -larghezza / 5, 0, larghezza / 5, larghezza / 2.5):
                    px = round(ax + ux * t + nx * offset)
                    py = round(ay + uy * t + ny * offset)
                    if _hash(px, py) % 3:
                        draw.rectangle([px, py, px + 1, py], fill=PLAZA_EDGE)
                t += 4.0


def _edificio_vicino(scene: dict[str, Any], x: float, y: float) -> dict[str, Any] | None:
    """Edificio che contiene il luogo, o il più vicino entro 20 m."""
    migliore = None
    distanza = 1e9
    for building in scene.get("buildings", []):
        polygon = [(float(px), float(py)) for px, py in building["polygon"]]
        if len(polygon) < 3:
            continue
        if _inside(x, y, polygon):
            return building
        cx = sum(p[0] for p in polygon) / len(polygon)
        cy = sum(p[1] for p in polygon) / len(polygon)
        d = math.hypot(cx - x, cy - y)
        if d < distanza:
            distanza = d
            migliore = building
    return migliore if distanza <= 20 else None


def _disegna_ombre(image: Image.Image, scene: dict[str, Any], offset_x: float, offset_y: float) -> None:
    """Ombre piene degli edifici, luce da nord-ovest."""
    draw = ImageDraw.Draw(image)
    for building in scene.get("buildings", []):
        punti = [
            ((float(x) - offset_x) * PPM + 3, (float(y) - offset_y) * PPM + 4)
            for x, y in building["polygon"]
        ]
        if len(punti) < 3:
            continue
        x0, y0, x1, y1 = _bbox(punti)
        if x1 < 0 or y1 < 0 or x0 > image.width or y0 > image.height:
            continue
        draw.polygon(punti, fill=OMBRA)


def _ridisegna_facciate(image: Image.Image, griglia: Griglia) -> None:
    """Le ombre non devono sporcare porte e finestre: si ridisegnano sopra."""
    draw = ImageDraw.Draw(image)
    for row in range(griglia.rows):
        for col in range(griglia.cols):
            if griglia.classe(col + griglia.col0, row + griglia.row0) in {"wall", "door"}:
                _disegna_tessera(
                    draw,
                    griglia,
                    col + griglia.col0,
                    row + griglia.row0,
                    col * TILE_PX,
                    row * TILE_PX,
                )


def _tetto_edificio(
    image: Image.Image,
    tessere: list[tuple[int, int]],
    colore: str,
    seed: int,
) -> None:
    """Tetto di un edificio: tegole, colmo, camino, abbaino, ombra."""
    if not tessere:
        return
    x0 = min(left for left, _ in tessere)
    y0 = min(top for _, top in tessere)
    x1 = max(left for left, _ in tessere) + TILE_PX
    y1 = max(top for _, top in tessere) + TILE_PX
    w, h = x1 - x0, y1 - y0
    if w <= 0 or h <= 0:
        return
    scuro = _tono(colore, 0.76)
    profondo = _tono(colore, 0.58)
    luce = _tono(colore, 1.14)
    layer = Image.new("RGB", (w, h), colore)
    d = ImageDraw.Draw(layer)
    # File di tegole: righe ogni 4 px, giunti sfalsati ogni 6 px. A 8 px/m
    # una tegola è larga circa mezzo metro, come nei tetti di paese. Le righe
    # partono da coordinate globali, così due pezzi adiacenti non hanno cuciture.
    inizio_y = -(y0 % 4)
    for y in range(inizio_y, h, 4):
        d.line([(0, y), (w, y)], fill=scuro, width=1)
        d.line([(0, y + 1), (w, y + 1)], fill=luce, width=1)
    for y in range(inizio_y, h, 4):
        riga = (y0 + y) // 4
        offset = 3 if riga % 2 else 0
        for x in range(-(x0 % 6) + offset, w, 6):
            d.line([(x, y), (x, min(y + 3, h))], fill=profondo, width=1)
    # Colmo: lungo il lato più lungo, con filo di luce e ombra.
    if w >= h:
        ry = h // 2
        d.line([(0, ry), (w, ry)], fill=luce, width=2)
        d.line([(0, ry + 2), (w, ry + 2)], fill=profondo, width=1)
    else:
        rx = w // 2
        d.line([(rx, 0), (rx, h)], fill=luce, width=2)
        d.line([(rx + 2, 0), (rx + 2, h)], fill=profondo, width=1)
    # Camino: uno per tetto, non sempre nello stesso punto.
    if w > 18 and h > 18:
        cx = 4 + seed % max(1, w - 10)
        cy = 4 + (seed >> 3) % max(1, h - 10)
        d.rectangle([cx, cy, cx + 4, cy + 6], fill=WALL, outline=COAL)
        d.rectangle([cx - 1, cy - 1, cx + 5, cy], fill=WALL_DARK)
        d.rectangle([cx + 1, cy + 1, cx + 3, cy + 2], fill=COAL)
    # Abbaino sui tetti grandi: finestra vera, non decorazione.
    if w > 38 and h > 26 and seed % 3 == 0:
        dx = w // 2 - 4
        dy = h // 3
        d.rectangle([dx, dy, dx + 8, dy + 8], fill=WALL, outline=COAL)
        d.polygon([(dx - 1, dy), (dx + 4, dy - 5), (dx + 9, dy)], fill=profondo, outline=COAL)
        d.rectangle([dx + 3, dy + 3, dx + 5, dy + 5], fill=ACID)
    # Maschera: solo le tessere di tetto, mai i muri.
    mask = Image.new("L", (w, h), 0)
    md = ImageDraw.Draw(mask)
    for left, top in tessere:
        md.rectangle(
            [left - x0, top - y0, left - x0 + TILE_PX - 1, top - y0 + TILE_PX - 1],
            fill=255,
        )
    image.paste(layer, (x0, y0), mask)


def _disegna_tetti(image: Image.Image, griglia: Griglia) -> None:
    tetti: dict[int, list[tuple[int, int]]] = {}
    for row in range(griglia.rows):
        for col in range(griglia.cols):
            if griglia.classe(col + griglia.col0, row + griglia.row0) != "roof":
                continue
            index = griglia.edifici[(row) * griglia.cols + col]
            if index is None:
                continue
            tetti.setdefault(index, []).append((col * TILE_PX, row * TILE_PX))
    for index, tessere in tetti.items():
        _tetto_edificio(image, tessere, ROOF[index % len(ROOF)], index)


def _fontana(image: Image.Image, x: float, y: float) -> None:
    x, y = round(x), round(y)
    draw = ImageDraw.Draw(image)
    draw.ellipse([x - 12, y - 7, x + 12, y + 8], fill=OMBRA)
    draw.ellipse([x - 11, y - 9, x + 11, y + 6], fill=WALL_DARK)
    draw.ellipse([x - 9, y - 7, x + 9, y + 4], fill=WALL)
    draw.ellipse([x - 7, y - 6, x + 7, y + 3], fill=WATER)
    draw.ellipse([x - 5, y - 5, x + 5, y + 1], fill=WATER_DARK)
    draw.rectangle([x - 1, y - 11, x + 1, y - 2], fill=WALL)
    draw.ellipse([x - 2, y - 13, x + 2, y - 9], fill=WALL)
    draw.rectangle([x - 1, y - 12, x, y - 10], fill=WATER)
    draw.line([(x - 4, y - 8), (x - 2, y - 5)], fill=PAPER_HI, width=1)
    draw.line([(x + 4, y - 8), (x + 2, y - 5)], fill=PAPER_HI, width=1)


def _fontane_piazze(image: Image.Image, scene: dict[str, Any], offset_x: float, offset_y: float) -> None:
    """Fontane dalla lista condivisa con la maschera calpestabile."""
    props = scene.get("props")
    if not isinstance(props, dict):
        props = build_props(scene)
    for fountain in props.get("fountains", []):
        x = round((float(fountain["x"]) - offset_x) * PPM)
        y = round((float(fountain["y"]) - offset_y) * PPM)
        if -20 <= x <= image.width + 20 and -20 <= y <= image.height + 20:
            _fontana(image, x, y)


def _banco(image: Image.Image, x: float, y: float) -> None:
    """Banco del mercato: tenda a strisce, tavolo, merce, casse."""
    x, y = round(x), round(y)
    draw = ImageDraw.Draw(image)
    draw.rectangle([x - 10, y - 6, x + 10, y + 8], fill=OMBRA)
    draw.rectangle([x - 9, y - 7, x + 9, y - 3], fill=TOMATO)
    for sx in range(x - 8, x + 9, 4):
        draw.rectangle([sx, y - 7, sx + 1, y - 3], fill=PAPER_HI)
    draw.rectangle([x - 9, y - 3, x + 9, y - 2], fill=COAL)
    draw.rectangle([x - 8, y - 1, x + 8, y + 4], fill=WALL_DARK)
    draw.rectangle([x - 7, y, x - 3, y + 2], fill=MUSTARD)
    draw.rectangle([x + 1, y, x + 5, y + 2], fill=ACID)
    draw.rectangle([x - 8, y + 5, x - 5, y + 7], fill=WALL_DARK)
    draw.rectangle([x + 5, y + 5, x + 8, y + 7], fill=WALL_DARK)


def _disegna_banchi(image: Image.Image, scene: dict[str, Any], offset_x: float, offset_y: float) -> None:
    props = scene.get("props")
    if not isinstance(props, dict):
        props = build_props(scene)
    for stall in props.get("stalls", []):
        x = round((float(stall["x"]) - offset_x) * PPM)
        y = round((float(stall["y"]) - offset_y) * PPM)
        if -20 <= x <= image.width + 20 and -20 <= y <= image.height + 20:
            _banco(image, x, y)


def _torre_chiesa(draw: ImageDraw.ImageDraw, x: float, y: float) -> None:
    draw.rectangle([x - 8, y - 20, x + 8, y + 2], fill=OMBRA)
    draw.rectangle([x - 7, y - 21, x + 7, y + 2], fill=WALL, outline=COAL)
    for yy in range(y - 19, y + 2, 4):
        draw.line([(x - 6, yy), (x + 6, yy)], fill=WALL_DARK, width=1)
    draw.rectangle([x - 2, y - 16, x + 2, y - 9], fill=COAL)
    draw.ellipse([x - 2, y - 18, x + 2, y - 14], fill=COAL)
    draw.rectangle([x - 1, y - 15, x + 1, y - 10], fill=ACID)
    draw.polygon([(x - 9, y - 21), (x, y - 29), (x + 9, y - 21)], fill=ROOF[0], outline=COAL)
    draw.line([(x, y - 34), (x, y - 27)], fill=COAL, width=1)
    draw.line([(x - 3, y - 31), (x + 3, y - 31)], fill=COAL, width=1)


def _torre_comune(draw: ImageDraw.ImageDraw, x: float, y: float) -> None:
    draw.rectangle([x - 7, y - 16, x + 7, y + 2], fill=OMBRA)
    draw.rectangle([x - 6, y - 17, x + 6, y + 2], fill=WALL, outline=COAL)
    draw.ellipse([x - 3, y - 13, x + 3, y - 7], fill=MUSTARD, outline=COAL)
    draw.line([(x, y - 10), (x, y - 12)], fill=COAL, width=1)
    draw.line([(x, y - 10), (x + 2, y - 10)], fill=COAL, width=1)
    draw.polygon([(x - 8, y - 17), (x, y - 23), (x + 8, y - 17)], fill=ROOF[1], outline=COAL)
    draw.line([(x, y - 23), (x, y - 29)], fill=COAL, width=1)
    draw.polygon([(x, y - 29), (x + 5, y - 27), (x, y - 25)], fill=TOMATO, outline=COAL)


def _monumento(draw: ImageDraw.ImageDraw, x: float, y: float) -> None:
    draw.rectangle([x - 6, y - 2, x + 6, y + 3], fill=OMBRA)
    draw.rectangle([x - 5, y - 3, x + 5, y + 1], fill=WALL_DARK, outline=COAL)
    draw.rectangle([x - 2, y - 11, x + 2, y - 3], fill=WALL, outline=COAL)
    draw.ellipse([x - 2, y - 14, x + 2, y - 10], fill=WALL, outline=COAL)


def _disegna_luoghi(image: Image.Image, scene: dict[str, Any], offset_x: float, offset_y: float) -> None:
    draw = ImageDraw.Draw(image)
    for place in scene.get("places", []):
        x = round((float(place["x"]) - offset_x) * PPM)
        y = round((float(place["y"]) - offset_y) * PPM)
        if not (-30 <= x <= image.width + 30 and -30 <= y <= image.height + 30):
            continue
        kind = place.get("kind")
        if kind in {"church", "townhall"}:
            # La torre sta sul tetto dell'edificio, non sul punto del luogo:
            # il POI può cadere sulla strada davanti alla chiesa.
            building = _edificio_vicino(scene, float(place["x"]), float(place["y"]))
            if building is None:
                continue
            polygon = [(float(px), float(py)) for px, py in building["polygon"]]
            x = round((sum(p[0] for p in polygon) / len(polygon) - offset_x) * PPM)
            y = round((sum(p[1] for p in polygon) / len(polygon) - offset_y) * PPM)
            if kind == "church":
                _torre_chiesa(draw, x, y)
            else:
                _torre_comune(draw, x, y)
        elif kind == "monument":
            _monumento(draw, x, y)


def _disegna_strada_props(image: Image.Image, scene: dict[str, Any], griglia: Griglia, offset_x: float, offset_y: float) -> None:
    """Lampioni e cipressi lungo le vie, sempre fuori dalla carreggiata."""
    draw = ImageDraw.Draw(image)
    start = scene.get("start", {})
    sx, sy = float(start.get("x", 0)), float(start.get("y", 0))
    for road in scene.get("roads", []):
        points = [(float(x), float(y)) for x, y in road["points"]]
        half = max(2.0, float(road.get("width_m", 4.0)) / 2)
        for (ax, ay), (bx, by) in zip(points, points[1:]):
            length = math.hypot(bx - ax, by - ay)
            if length <= 0:
                continue
            ux, uy = (bx - ax) / length, (by - ay) / length
            nx, ny = -uy, ux
            step = 14.0
            t = 7.0
            while t < length:
                for side in (-1, 1):
                    px = ax + ux * t + nx * side * (half + 1.4)
                    py = ay + uy * t + ny * side * (half + 1.4)
                    if math.hypot(px - sx, py - sy) < 4:
                        continue
                    col = math.floor(px / TILE_M)
                    row = math.floor(py / TILE_M)
                    classe = griglia.classe(col, row)
                    if classe not in {"grass", "square", "road"}:
                        continue
                    x = round((px - offset_x) * PPM)
                    y = round((py - offset_y) * PPM)
                    if not (-10 <= x <= image.width + 10 and -10 <= y <= image.height + 10):
                        continue
                    if (int(t) + side) % 3 == 0:
                        # Cipresso toscano: colonna scura, luce a sinistra.
                        draw.rectangle([x - 2, y - 12, x + 2, y], fill=OMBRA)
                        draw.rectangle([x - 2, y - 13, x + 1, y], fill=WOODS_DARK)
                        draw.rectangle([x - 1, y - 12, x, y - 2], fill=WOODS)
                        draw.rectangle([x - 1, y - 10, x, y - 5], fill="#b7c9a0")
                    else:
                        # Lampione: palo, braccio, luce mustard.
                        draw.rectangle([x - 1, y - 8, x, y], fill=COAL)
                        draw.rectangle([x - 2, y - 10, x + 1, y - 8], fill=MUSTARD)
                        draw.rectangle([x - 2, y - 10, x + 1, y - 10], fill=COAL)
                        draw.rectangle([x - 2, y - 8, x + 1, y - 8], fill=COAL)
                t += step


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
    # Sopra la base a tessere: vie e piazze continue, poi ombre, facciate,
    # tetti, arredo e luoghi. L'ordine conta: le ombre stanno sotto i tetti ma
    # sopra la strada, le facciate si ridisegnano per non farle sporcare, i
    # tetti coprono la base.
    _disegna_strade_vettoriali(image, scene, griglia.col0 * TILE_M, griglia.row0 * TILE_M)
    _disegna_ombre(image, scene, griglia.col0 * TILE_M, griglia.row0 * TILE_M)
    _ridisegna_facciate(image, griglia)
    _disegna_tetti(image, griglia)
    _fontane_piazze(image, scene, griglia.col0 * TILE_M, griglia.row0 * TILE_M)
    _disegna_banchi(image, scene, griglia.col0 * TILE_M, griglia.row0 * TILE_M)
    _disegna_strada_props(image, scene, griglia, griglia.col0 * TILE_M, griglia.row0 * TILE_M)
    _disegna_luoghi(image, scene, griglia.col0 * TILE_M, griglia.row0 * TILE_M)

    offset_x = griglia.col0 * TILE_M
    offset_y = griglia.row0 * TILE_M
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
