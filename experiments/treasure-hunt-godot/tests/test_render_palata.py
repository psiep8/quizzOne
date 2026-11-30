import importlib.util
import json
import sys
import tempfile
import unittest
from pathlib import Path

from PIL import Image

TOOLS = Path(__file__).parents[1] / "tools"
DATA = Path(__file__).parents[1] / "godot" / "generated"
POIS = Path(__file__).parents[1] / "data" / "pois.json"


def _load(name):
    spec = importlib.util.spec_from_file_location(name, TOOLS / f"{name}.py")
    module = importlib.util.module_from_spec(spec)
    sys.modules[name] = module
    spec.loader.exec_module(module)
    return module


osm_to_grid = _load("osm_to_grid")
palata_atlas = _load("palata_atlas")
render_palata = _load("render_palata")


def mini_grid(width=20, height=12, meters=8.0):
    """Two roads (one disconnected) in a 20x12 crop around Palata."""
    bounds = osm_to_grid.bounds_for_grid(14.7854, 41.8905, width, height, meters)
    rows = [["." for _ in range(width)] for _ in range(height)]
    for x in range(2, 13):
        rows[6][x] = "R"
    for y in range(2, 10):
        rows[y][10] = "R"
    for x in range(16, 19):
        rows[6][x] = "R"
    for y in range(2, 5):
        for x in range(4, 9):
            rows[y][x] = "B"
    return {
        "bounds_wgs84": dict(zip(("west", "south", "east", "north"), bounds)),
        "meters_per_tile": meters,
        "tile_size_px": 16,
        "grid_width": width,
        "grid_height": height,
        "grid": ["".join(row) for row in rows],
    }


def _geometry_payload():
    """Una strada dritta e una casa su un lato, come in un ritaglio OSM."""
    return {
        "type": "FeatureCollection",
        "features": [
            {
                "type": "Feature",
                "properties": {"highway": "residential"},
                "geometry": {
                    "type": "LineString",
                    "coordinates": [[14.7830, 41.8905], [14.7880, 41.8905]],
                },
            },
            {
                "type": "Feature",
                "properties": {"building": "yes"},
                "geometry": {
                    "type": "Polygon",
                    "coordinates": [
                        [
                            [14.7850, 41.8906],
                            [14.7854, 41.8906],
                            [14.7854, 41.8909],
                            [14.7850, 41.8909],
                            [14.7850, 41.8906],
                        ]
                    ],
                },
            },
        ],
    }


def self_poi(data, cell, poi_id):
    lon, lat = osm_to_grid.cell_to_lonlat(data, *cell)
    return {"id": poi_id, "name": poi_id, "lat": lat, "lon": lon}


class RenderTests(unittest.TestCase):
    def test_render_is_1280x720_and_repeatable(self):
        data = mini_grid(80, 45)
        atlas = palata_atlas.build_atlas()
        image = render_palata.render_map(data, atlas, 1, "test", "OSM")
        self.assertEqual(image.size, (1280, 720))
        self.assertEqual(
            image.tobytes(),
            render_palata.render_map(data, atlas, 1, "test", "OSM").tobytes(),
        )
        doubled = render_palata.render_map(data, atlas, 2, "test", "OSM")
        self.assertEqual(doubled.size, (2560, 1440))

    def test_places_are_pinned_and_labelled_inside_the_image(self):
        data = mini_grid()
        data["pois"] = render_palata.resolve_pois(
            data, [self_poi(data, (10, 3), "chiesa")], (10, 6)
        )
        data["start"] = {"id": "piazza", "name": "Piazza", "cell": [10, 6]}
        atlas = palata_atlas.build_atlas()
        plain = render_palata.render_map(data, atlas, 1, "test", "OSM")
        labelled = plain.copy()
        boxes = render_palata.draw_places(labelled, data, 1)
        self.assertEqual(len(boxes), 2)
        for x1, y1, x2, y2 in boxes:
            self.assertGreaterEqual(x1, 0)
            self.assertGreaterEqual(y1, 0)
            self.assertLessEqual(x2, labelled.width)
            self.assertLessEqual(y2, labelled.height)
        self.assertNotEqual(plain.tobytes(), labelled.tobytes())

    def test_places_on_the_same_cell_get_two_pins_and_two_labels(self):
        data = mini_grid()
        data["start"] = {"id": "piazza", "name": "Piazza", "cell": [10, 3]}
        data["pois"] = [{"id": "bar", "name": "Bar", "cell": [10, 3]}]
        image = render_palata.render_map(data, palata_atlas.build_atlas(), 1)
        boxes = render_palata.draw_places(image, data, 1)
        self.assertEqual(len(boxes), 2)
        self.assertNotEqual(boxes[0], boxes[1])

    def test_rotate_180_flips_grid_and_cells(self):
        data = mini_grid()
        before = list(data["grid"])
        data["pois"] = [{"id": "x", "name": "X", "cell": [1, 0]}]
        data["start"] = {"id": "s", "name": "S", "cell": [0, 1]}
        render_palata.rotate_180(data)
        self.assertEqual(data["grid"], [row[::-1] for row in reversed(before)])
        self.assertEqual(data["pois"][0]["cell"], [18, 11])
        self.assertEqual(data["start"]["cell"], [19, 10])
        self.assertEqual(data["rotation_deg"], 180)

    def test_geojson_pipeline_yields_80x45_tiles_of_16_px(self):
        payload = {
            "type": "FeatureCollection",
            "features": [
                {
                    "type": "Feature",
                    "properties": {"highway": "residential"},
                    "geometry": {
                        "type": "LineString",
                        "coordinates": [[14.7830, 41.8905], [14.7880, 41.8905]],
                    },
                },
                {
                    "type": "Feature",
                    "properties": {"building": "yes"},
                    "geometry": {
                        "type": "Polygon",
                        "coordinates": [
                            [
                                [14.7850, 41.8906],
                                [14.7854, 41.8906],
                                [14.7854, 41.8909],
                                [14.7850, 41.8909],
                                [14.7850, 41.8906],
                            ]
                        ],
                    },
                },
            ],
        }
        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory) / "center.geojson"
            source.write_text(json.dumps(payload), encoding="utf-8")
            features = osm_to_grid.read_geojson(source)

        data = render_palata.build_grid(features, 8, (80, 45), (14.7854, 41.8905), "OSM")
        self.assertEqual((data["grid_width"], data["grid_height"]), (80, 45))
        self.assertTrue(all(len(row) == 80 for row in data["grid"]))
        self.assertIn("R", "".join(data["grid"]))
        self.assertIn("B", "".join(data["grid"]))
        image = render_palata.render_map(data, palata_atlas.build_atlas())
        self.assertEqual(image.size, (1280, 720))


class SmoothRoadPipelineTests(unittest.TestCase):
    """Il percorso vero di `render_palata.main`: nastro, etichette, celle."""

    @classmethod
    def setUpClass(cls):
        cls._temp = tempfile.TemporaryDirectory()
        root = Path(cls._temp.name)
        source = root / "center.geojson"
        source.write_text(json.dumps(_geometry_payload()), encoding="utf-8")
        pois = root / "pois.json"
        pois.write_text(
            json.dumps(
                {
                    "start": {
                        "id": "piazza",
                        "name": "Piazza",
                        "lat": 41.8905,
                        "lon": 14.7840,
                    },
                    "pois": [
                        {"id": "bar", "name": "Bar", "lat": 41.8905, "lon": 14.7865}
                    ],
                }
            ),
            encoding="utf-8",
        )
        common = [
            str(source),
            "--grid",
            "40x20",
            "--center",
            "14.7854,41.8905",
            "--pois",
            str(pois),
            "--rotate",
            "0",
        ]
        cls.runs: dict[str, Path] = {}
        for name, extra in (
            ("smooth", []),
            ("smooth-no-labels", ["--no-labels"]),
            ("cells", ["--no-smooth-roads"]),
            ("cells-no-labels", ["--no-smooth-roads", "--no-labels"]),
        ):
            out = root / name
            assert render_palata.main([*common, "--out-dir", str(out), *extra]) == 0, name
            cls.runs[name] = out
        cls.data = json.loads(
            (cls.runs["smooth"] / "palata-grid.json").read_text(encoding="utf-8")
        )
        cls.grid = cls.data["grid"]
        cls.tile = int(cls.data["tile_size_px"])

    @classmethod
    def tearDownClass(cls):
        cls._temp.cleanup()

    def image(self, name):
        return Image.open(self.runs[name] / "palata-map.png").convert("RGB")

    def road_with_ground_above(self):
        for y in range(1, len(self.grid)):
            for x in range(len(self.grid[0])):
                if self.grid[y][x] == "R" and self.grid[y - 1][x] == ".":
                    return x, y
        raise AssertionError("la griglia finta non ha una strada con terreno sopra")

    def test_ribbon_spills_one_pixel_into_the_neighbour_cell(self):
        x, y = self.road_with_ground_above()
        px = x * self.tile + self.tile // 2
        edge = y * self.tile
        atlas = palata_atlas.build_atlas()
        road_tile = atlas.crop(
            (
                palata_atlas.TILE_INDEX["R"] * self.tile,
                0,
                (palata_atlas.TILE_INDEX["R"] + 1) * self.tile,
                self.tile,
            )
        )
        smooth = self.image("smooth")
        # Il lastricato è largo 1,34 celle: arriva dentro la cella sopra.
        self.assertEqual(
            smooth.getpixel((px, edge - 1)),
            road_tile.getpixel((px % self.tile, (edge - 1) % self.tile))[:3],
        )
        self.assertEqual(
            smooth.getpixel((px, edge + self.tile // 2)),
            road_tile.getpixel((px % self.tile, (edge + self.tile // 2) % self.tile))[:3],
        )

    def test_no_smooth_roads_returns_the_plain_cell_map(self):
        atlas = palata_atlas.build_atlas()
        expected = render_palata.render_map(
            self.data,
            atlas,
            1,
            f"PALATA · {self.data['meters_per_tile']:g} m/tile · "
            f"{self.data['grid_width']}x{self.data['grid_height']}",
            render_palata.DEFAULT_ATTRIBUTION,
        )
        render_palata.draw_places(expected, self.data, 1)
        cells = self.image("cells")
        self.assertEqual(cells.size, expected.size)
        self.assertEqual(cells.tobytes(), expected.convert("RGB").tobytes())

        x, y = self.road_with_ground_above()
        px, edge = x * self.tile + self.tile // 2, y * self.tile
        self.assertNotEqual(cells.getpixel((px, edge - 1)), self.image("smooth").getpixel((px, edge - 1)))

    def test_place_labels_are_redrawn_after_the_ribbon(self):
        self.assertEqual(len(self.data["pois"]), 1)
        smooth = self.image("smooth").tobytes()
        cells = self.image("cells").tobytes()
        self.assertNotEqual(smooth, cells)  # il nastro cambia la strada
        self.assertNotEqual(smooth, self.image("smooth-no-labels").tobytes())
        self.assertNotEqual(cells, self.image("cells-no-labels").tobytes())


class PoiTests(unittest.TestCase):
    def setUp(self):
        self.data = mini_grid()
        self.start = (10, 6)

    def poi_at(self, cell, poi_id="poi"):
        lon, lat = osm_to_grid.cell_to_lonlat(self.data, *cell)
        return {"id": poi_id, "name": poi_id, "lat": lat, "lon": lon}

    def test_poi_on_road_keeps_its_cell_and_is_reachable(self):
        resolved = render_palata.resolve_pois(
            self.data, [self.poi_at((10, 3))], self.start
        )
        self.assertEqual(resolved[0]["cell"], [10, 3])
        self.assertEqual(resolved[0]["snap_tiles"], 0)

    def test_poi_inside_a_building_snaps_to_the_nearest_street(self):
        resolved = render_palata.resolve_pois(
            self.data, [self.poi_at((6, 3))], self.start
        )
        self.assertEqual(resolved[0]["cell"], [6, 6])
        self.assertEqual(resolved[0]["snap_tiles"], 3)

    def test_poi_far_from_any_street_is_rejected(self):
        with self.assertRaises(ValueError):
            render_palata.resolve_pois(self.data, [self.poi_at((1, 0))], self.start)

    def test_poi_on_a_disconnected_road_is_rejected(self):
        with self.assertRaises(ValueError) as context:
            render_palata.resolve_pois(self.data, [self.poi_at((17, 6))], self.start)
        self.assertIn("non è raggiungibile", str(context.exception))

    def test_start_must_be_walkable(self):
        with self.assertRaises(ValueError):
            render_palata.reachable_cells(self.data["grid"], (0, 0))


@unittest.skipUnless(
    (DATA / "palata.osm").exists() and POIS.exists(),
    "estratto OSM o data/pois.json assenti (dati locali, non versionati)",
)
class RealPalataTests(unittest.TestCase):
    def test_real_crop_is_80x45_with_roads_and_buildings_and_reachable_pois(self):
        excluded = []
        features = osm_to_grid.read_osm(DATA / "palata.osm", excluded)
        data = render_palata.build_grid(
            features,
            render_palata.PALATA_METERS,
            render_palata.PALATA_GRID,
            render_palata.PALATA_CENTER,
            "OSM",
        )
        self.assertEqual(
            (data["grid_width"], data["grid_height"]), render_palata.PALATA_GRID
        )
        joined = "".join(data["grid"])
        self.assertGreater(joined.count("R"), 50)
        self.assertGreater(joined.count("B"), 50)

        pois_file = json.loads(POIS.read_text(encoding="utf-8"))
        start = osm_to_grid.lonlat_to_cell(
            data, pois_file["start"]["lon"], pois_file["start"]["lat"]
        )
        start_cell = render_palata.nearest_walkable(data["grid"], start, 4)
        self.assertIsNotNone(start_cell)
        resolved = render_palata.resolve_pois(data, pois_file["pois"], start_cell)
        self.assertEqual(len(resolved), len(pois_file["pois"]))
        self.assertEqual(len(resolved), 9)
        for poi in resolved:
            self.assertLessEqual(poi["snap_tiles"], poi["max_snap_tiles"], poi["id"])
            self.assertLessEqual(poi["max_snap_tiles"], 8, poi["id"])


if __name__ == "__main__":
    unittest.main()
