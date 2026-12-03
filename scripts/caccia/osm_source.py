"""Lettura di un estratto OSM XML o Overpass JSON.

Il parser copre solo cio' che serve alla caccia: way, nodi con nome e relazioni
multipoligono. Non e' un GIS generale. Le regole di classificazione sono qui,
in un unico posto, cosi' scena e maschera leggono le stesse geometrie.
"""

from __future__ import annotations

import json
import xml.etree.ElementTree as ET
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Iterable

Point = tuple[float, float]
Ring = list[Point]

NON_PEDESTRIAN_HIGHWAYS = {
    "motorway",
    "motorway_link",
    "trunk",
    "trunk_link",
    "raceway",
    "bus_guideway",
    "construction",
    "proposed",
    "abandoned",
}
NON_PEDESTRIAN_ACCESS = {"no", "private", "agricultural"}
# Larghezze leggermente più generose dell'OSM: a 16 px per tessera una strada
# da 2,6 m spariva sotto un personaggio largo 2,5 m. Restano misure in metri.
ROAD_WIDTHS = {
    "primary": 7.2,
    "primary_link": 5.4,
    "secondary": 6.2,
    "secondary_link": 4.8,
    "tertiary": 5.6,
    "tertiary_link": 4.4,
    "residential": 5.0,
    "unclassified": 4.8,
    "living_street": 4.2,
    "service": 4.0,
    "track": 2.8,
    "pedestrian": 4.2,
    "footway": 2.4,
    "path": 2.2,
    "cycleway": 2.4,
    "steps": 2.4,
    "bridleway": 2.4,
}


@dataclass
class OsmNode:
    lon: float
    lat: float
    tags: dict[str, str] = field(default_factory=dict)


@dataclass
class OsmWay:
    refs: list[str]
    tags: dict[str, str] = field(default_factory=dict)


@dataclass
class OsmRelation:
    members: dict[str, list[str]]
    tags: dict[str, str] = field(default_factory=dict)


@dataclass
class OsmData:
    nodes: dict[str, OsmNode]
    ways: dict[str, OsmWay]
    relations: list[OsmRelation]

    def point(self, ref: str) -> Point:
        node = self.nodes.get(ref)
        if node is None:
            raise ValueError(f"Nodo OSM {ref} assente nell'estratto.")
        return node.lon, node.lat


@dataclass(frozen=True)
class Feature:
    osm_id: str
    kind: str
    geometry_type: str  # Polygon | LineString
    coordinates: Any
    tags: dict[str, str]


def _tags(element: ET.Element) -> dict[str, str]:
    return {tag.get("k", ""): tag.get("v", "") for tag in element.findall("tag")}


def _read_xml(path: Path) -> OsmData:
    nodes: dict[str, OsmNode] = {}
    ways: dict[str, OsmWay] = {}
    relations: list[OsmRelation] = []
    with path.open("rb") as source:
        for _, element in ET.iterparse(source, events=("end",)):
            if element.tag == "node":
                node_id = element.get("id")
                lat = element.get("lat")
                lon = element.get("lon")
                if node_id and lat and lon:
                    nodes[node_id] = OsmNode(float(lon), float(lat), _tags(element))
                element.clear()
            elif element.tag == "way":
                way_id = element.get("id")
                if way_id:
                    ways[way_id] = OsmWay(
                        [nd.get("ref", "") for nd in element.findall("nd")], _tags(element)
                    )
                element.clear()
            elif element.tag == "relation":
                members: dict[str, list[str]] = {"outer": [], "inner": []}
                for member in element.findall("member"):
                    if member.get("type") == "way" and member.get("role", "") in members:
                        members[member.get("role", "")].append(member.get("ref", ""))
                relations.append(OsmRelation(members, _tags(element)))
                element.clear()
    if not nodes:
        raise ValueError(f"Nessun nodo OSM in {path}.")
    return OsmData(nodes, ways, relations)


def _json_tags(element: dict[str, Any]) -> dict[str, str]:
    tags = element.get("tags")
    if not isinstance(tags, dict):
        return {}
    return {str(key): str(value) for key, value in tags.items() if value is not None}


def _read_overpass_json(path: Path) -> OsmData:
    payload = json.loads(path.read_text(encoding="utf-8"))
    elements = payload.get("elements") if isinstance(payload, dict) else None
    if not isinstance(elements, list):
        raise ValueError(f"{path} non e' un output Overpass JSON con 'elements'.")
    nodes: dict[str, OsmNode] = {}
    ways: dict[str, OsmWay] = {}
    relations: list[OsmRelation] = []
    for element in elements:
        if not isinstance(element, dict):
            continue
        kind = element.get("type")
        osm_id = str(element.get("id", ""))
        if kind == "node" and element.get("lat") is not None and element.get("lon") is not None:
            nodes[osm_id] = OsmNode(
                float(element["lon"]), float(element["lat"]), _json_tags(element)
            )
        elif kind == "way":
            ways[osm_id] = OsmWay(
                [str(ref) for ref in element.get("nodes", [])], _json_tags(element)
            )
        elif kind == "relation":
            members: dict[str, list[str]] = {"outer": [], "inner": []}
            for member in element.get("members", []):
                if not isinstance(member, dict) or member.get("type") != "way":
                    continue
                role = str(member.get("role", ""))
                if role in members:
                    members[role].append(str(member.get("ref", "")))
            relations.append(OsmRelation(members, _json_tags(element)))
    if not nodes:
        raise ValueError(f"Nessun nodo OSM in {path}.")
    return OsmData(nodes, ways, relations)


def load_osm(path: Path) -> OsmData:
    if not path.exists():
        raise ValueError(f"Estratto OSM non trovato: {path}")
    if path.suffix.lower() == ".json":
        return _read_overpass_json(path)
    return _read_xml(path)


def pedestrian_status(tags: dict[str, str]) -> tuple[bool, str | None]:
    highway = tags.get("highway", "").strip().lower()
    if not highway:
        return False, None
    if highway in NON_PEDESTRIAN_HIGHWAYS:
        return False, f"highway={highway}"
    for key in ("access", "foot"):
        value = tags.get(key, "").strip().lower()
        if value in NON_PEDESTRIAN_ACCESS:
            return False, f"{key}={value}"
    return True, None


def road_width(tags: dict[str, str]) -> float:
    highway = tags.get("highway", "").strip().lower()
    width = ROAD_WIDTHS.get(highway, 2.8)
    raw = tags.get("width", "").replace(",", ".").replace("m", "").strip()
    try:
        parsed = float(raw)
    except ValueError:
        parsed = 0.0
    if 0.8 <= parsed <= 30:
        width = parsed
    return width


def classify(tags: dict[str, str]) -> str | None:
    building = tags.get("building", "").strip().lower()
    if building and building not in {"no", "false", "0"}:
        return "building"
    if tags.get("natural") == "water" or tags.get("waterway") == "riverbank":
        return "water"
    if tags.get("landuse") in {"reservoir", "basin"}:
        return "water"
    if tags.get("natural") == "wood" or tags.get("landuse") == "forest":
        return "woods"
    # C-7: la vegetazione non è un'unica macchia verde. Ogni classe ha il suo
    # disegno: macchia, oliveto/frutteto, vigneto, seminativo.
    if tags.get("natural") == "scrub":
        return "scrub"
    if tags.get("landuse") in {"orchard", "plant_nursery"} or tags.get("natural") == "orchard":
        return "orchard"
    if tags.get("landuse") == "vineyard":
        return "vineyard"
    if tags.get("landuse") in {"farmland", "farmyard"}:
        return "farmland"
    if tags.get("leisure") == "pitch" or tags.get("landuse") == "recreation_ground":
        return "pitch"
    if tags.get("place") == "square" or tags.get("leisure") == "square":
        return "square"
    if tags.get("leisure") in {"park", "garden", "playground"}:
        return "grass"
    if tags.get("landuse") in {"grass", "meadow", "village_green"}:
        return "grass"
    if tags.get("natural") in {"grass", "grassland", "scrub"}:
        return "grass"
    if tags.get("highway"):
        pedestrian, _ = pedestrian_status(tags)
        if pedestrian:
            return "road"
    return None


def _assemble_rings(
    relation_id: str,
    way_ids: list[str],
    data: OsmData,
    role: str,
) -> list[Ring]:
    segments: list[list[str]] = []
    for way_id in way_ids:
        way = data.ways.get(way_id)
        if way is None:
            raise ValueError(f"Relazione {relation_id}: way {way_id} mancante.")
        if len(way.refs) >= 2:
            segments.append(list(way.refs))
    rings: list[Ring] = []
    while segments:
        ring = segments.pop(0)
        while ring[0] != ring[-1]:
            joined = False
            for index, segment in enumerate(segments):
                if ring[-1] == segment[0]:
                    ring.extend(segment[1:])
                elif ring[-1] == segment[-1]:
                    ring.extend(reversed(segment[:-1]))
                elif ring[0] == segment[-1]:
                    ring = segment[:-1] + ring
                elif ring[0] == segment[0]:
                    ring = list(reversed(segment[1:])) + ring
                else:
                    continue
                segments.pop(index)
                joined = True
                break
            if not joined:
                raise ValueError(f"Relazione {relation_id}: anello {role} aperto o disconnesso.")
        rings.append([data.point(ref) for ref in ring])
    return rings


def _point_in_ring(point: Point, ring: Ring) -> bool:
    x, y = point
    inside = False
    for (x1, y1), (x2, y2) in zip(ring, ring[1:] + ring[:1]):
        if (y1 > y) != (y2 > y):
            crossing_x = x1 + (y - y1) * (x2 - x1) / (y2 - y1)
            if x < crossing_x:
                inside = not inside
    return inside


def _relation_polygons(relation_id: str, relation: OsmRelation, data: OsmData) -> list[list[Ring]]:
    outer = _assemble_rings(relation_id, relation.members.get("outer", []), data, "outer")
    inner = _assemble_rings(relation_id, relation.members.get("inner", []), data, "inner")
    if not outer:
        raise ValueError(f"Relazione {relation_id}: nessun anello esterno.")
    polygons: list[list[Ring]] = []
    used: set[int] = set()
    for shell in outer:
        holes: list[Ring] = []
        for index, hole in enumerate(inner):
            if _point_in_ring(hole[0], shell):
                holes.append(hole)
                used.add(index)
        polygons.append([shell, *holes])
    if len(used) != len(inner):
        raise ValueError(f"Relazione {relation_id}: un anello interno non appartiene a un esterno.")
    return polygons


def features_from_osm(data: OsmData) -> list[Feature]:
    """Classifica ways e relazioni, evitando di contare due volte i membri."""
    features: list[Feature] = []
    relation_member_ids: set[str] = set()
    for index, relation in enumerate(data.relations):
        if relation.tags.get("type") != "multipolygon":
            continue
        kind = classify(relation.tags)
        if kind is None:
            continue
        relation_id = str(index)
        polygons = _relation_polygons(relation_id, relation, data)
        relation_member_ids.update(relation.members.get("outer", []))
        relation_member_ids.update(relation.members.get("inner", []))
        for polygon in polygons:
            features.append(
                Feature(
                    osm_id=f"r{index}",
                    kind=kind,
                    geometry_type="Polygon",
                    coordinates=polygon,
                    tags=relation.tags,
                )
            )

    for way_id, way in data.ways.items():
        if way_id in relation_member_ids:
            continue
        kind = classify(way.tags)
        if kind is None or len(way.refs) < 2:
            continue
        points = [data.point(ref) for ref in way.refs]
        closed = points[0] == points[-1]
        is_area = closed and (
            kind in {"building", "water", "woods", "scrub", "orchard", "vineyard", "farmland", "grass", "pitch", "square"}
            or way.tags.get("area") == "yes"
        )
        if is_area or kind == "square":
            if len(points) < 4:
                continue
            # `highway=pedestrian` + `area=yes` e' una piazza, non una linea.
            area_kind = "square" if kind == "road" else kind
            features.append(
                Feature(f"w{way_id}", area_kind, "Polygon", [points], way.tags)
            )
        elif kind == "road" and len(points) >= 2:
            features.append(Feature(f"w{way_id}", kind, "LineString", points, way.tags))
    return features


def _short_name(name: str, limit: int = 22) -> str:
    text = " ".join(name.upper().split())
    return text if len(text) <= limit else text[: limit - 1].rstrip() + "…"


def _place_kind(tags: dict[str, str]) -> tuple[str, int] | None:
    amenity = tags.get("amenity", "")
    tourism = tags.get("tourism", "")
    leisure = tags.get("leisure", "")
    place = tags.get("place", "")
    if tags.get("historic") or tourism in {"attraction", "monument", "museum"}:
        return "monument", 12
    if amenity == "place_of_worship" or tags.get("building") == "church":
        return "church", 20
    if amenity == "townhall" or tags.get("office") == "government":
        return "townhall", 20
    if amenity in {"bar", "cafe", "restaurant", "pub", "fast_food", "ice_cream"}:
        return "bar", 18
    if amenity in {"school", "kindergarten", "college", "library"}:
        return "school", 16
    if amenity in {"pharmacy", "hospital", "clinic", "police", "fire_station"}:
        return "service", 14
    if tags.get("shop"):
        return "service", 12
    if leisure in {"pitch", "sports_centre", "playground"}:
        return "sport", 14
    if place in {"square", "village", "town", "hamlet"}:
        return "square", 18
    return None


def automatic_places(data: OsmData, features: list[Feature]) -> list[dict[str, Any]]:
    """Luoghi leggibili ricavati da nodi e poligoni con un nome."""
    candidates: list[dict[str, Any]] = []
    seen: set[tuple[str, int, int]] = set()
    seen_names: list[tuple[str, float, float]] = []

    def add(name: str, lon: float, lat: float, tags: dict[str, str]) -> None:
        classified = _place_kind(tags)
        if classified is None:
            return
        kind, min_zoom = classified
        key = (kind, round(lon * 100000), round(lat * 100000))
        if key in seen:
            return
        normalized = " ".join(name.lower().split())
        for other_name, other_lon, other_lat in seen_names:
            if other_name == normalized and (
                abs(other_lon - lon) < 0.0006 and abs(other_lat - lat) < 0.0006
            ):
                return
        seen.add(key)
        seen_names.append((normalized, lon, lat))
        candidates.append(
            {
                "id": f"auto-{len(candidates) + 1}",
                "name": name,
                "short": _short_name(name),
                "kind": kind,
                "min_zoom": min_zoom,
                "lon": lon,
                "lat": lat,
                "source": "osm",
            }
        )

    for node in data.nodes.values():
        name = node.tags.get("name")
        if name:
            add(name, node.lon, node.lat, node.tags)

    for feature in features:
        if feature.geometry_type != "Polygon" or feature.kind not in {
            "building",
            "pitch",
            "grass",
            "scrub",
            "orchard",
            "vineyard",
            "farmland",
            "square",
        }:
            continue
        name = feature.tags.get("name")
        if not name:
            continue
        ring = feature.coordinates[0]
        lon = sum(point[0] for point in ring[:-1]) / max(1, len(ring) - 1)
        lat = sum(point[1] for point in ring[:-1]) / max(1, len(ring) - 1)
        add(name, lon, lat, feature.tags)
    return candidates


def iter_coordinates(feature: Feature) -> Iterable[Point]:
    if feature.geometry_type == "Polygon":
        for ring in feature.coordinates:
            yield from ring
    else:
        yield from feature.coordinates
