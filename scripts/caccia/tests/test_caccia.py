from __future__ import annotations

import json
import math
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))

from genera import _bbox  # noqa: E402
from geocode import geocode  # noqa: E402
from geometry import LocalProjection, orthogonalize  # noqa: E402
from osm_source import load_osm  # noqa: E402
from publish import write_outputs  # noqa: E402
from relief import _payload, contour_segments, elevation_at, load_or_sample  # noqa: E402
from render_phone import render_phone  # noqa: E402
from render_tv import render_map  # noqa: E402
from props import build_props  # noqa: E402
from scene import build_mask_and_places, build_scene, pack_mask, unpack_mask  # noqa: E402
from shapely.geometry import Polygon  # noqa: E402

FIXTURE = HERE / "fixtures" / "el-rancho.xml"
CENTER = (14.78490, 41.88888)
START = {"lon": CENTER[0], "lat": CENTER[1]}


class FakeResponse:
    def __init__(self, payload: bytes):
        self.payload = payload

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False

    def read(self) -> bytes:
        return self.payload


class CacciaTests(unittest.TestCase):
    def test_geocode_uses_cache_after_first_call(self) -> None:
        payload = json.dumps(
            [
                {
                    "lat": "41.8905",
                    "lon": "14.7853",
                    "display_name": "Palata, Campobasso, Molise, Italia",
                    "boundingbox": ["41.87", "41.91", "14.77", "14.81"],
                }
            ]
        ).encode()
        with tempfile.TemporaryDirectory() as folder:
            with mock.patch("urllib.request.urlopen", return_value=FakeResponse(payload)) as opener:
                first = geocode("Palata, Campobasso", Path(folder), now=1000.0)
                second = geocode("Palata, Campobasso", Path(folder), now=1001.0)
            self.assertEqual(first.source, "nominatim")
            self.assertEqual(second.source, "cache")
            self.assertEqual(second.lat, first.lat)
            self.assertEqual(opener.call_count, 1)
            cache_files = list(Path(folder).glob("geocode-*.json"))
            self.assertEqual(len(cache_files), 1)

    def test_small_building_becomes_a_rectangle_with_real_corners(self) -> None:
        zigzag = Polygon(
            [
                (0, 0),
                (3, 0.15),
                (6, 0),
                (6.1, 2),
                (6, 4),
                (3, 3.9),
                (0, 4),
                (-0.1, 2),
            ]
        )
        result, method = orthogonalize(zigzag)
        self.assertEqual(method, "rettangolo-minimo")
        self.assertGreaterEqual(len(result.exterior.coords), 5)
        self.assertAlmostEqual(result.area, zigzag.area, delta=zigzag.area * 0.65)
        self.assertLess(result.hausdorff_distance(zigzag), 2.6)

    def test_el_rancho_mask_has_no_walkable_cell_inside_a_building(self) -> None:
        data = load_osm(FIXTURE)
        scene, mask, checks = build_scene(
            data,
            name="El Rancho",
            slug="el-rancho",
            center=CENTER,
            radius_m=120,
            override={"auto_places": True, "start": START},
            source={"kind": "fixture"},
        )
        self.assertEqual(checks["buildings"], 9)
        self.assertEqual(checks["building_overlap_cells"], 0)
        self.assertGreater(checks["walkable_cells"], 500)
        self.assertEqual(checks["connected_ratio"], 1.0)
        self.assertTrue(checks["start_reachable"])
        self.assertTrue(checks["places_reachable"])
        self.assertTrue(checks["passed"])

        width, height = mask.width, mask.height
        for building in scene["buildings"]:
            polygon = Polygon([(x, y) for x, y in building["polygon"]])
            min_x = max(0, int(math.floor(min(x for x, _ in building["polygon"]))))
            max_x = min(width - 1, int(math.ceil(max(x for x, _ in building["polygon"]))))
            min_y = max(0, int(math.floor(min(y for _, y in building["polygon"]))))
            max_y = min(height - 1, int(math.ceil(max(y for _, y in building["polygon"]))))
            for y in range(min_y, max_y + 1):
                for x in range(min_x, max_x + 1):
                    if mask.data[y * width + x] and polygon.contains(
                        Polygon([(x, y), (x + 1, y), (x + 1, y + 1), (x, y + 1)])
                    ):
                        self.fail(f"cella calpestabile {x},{y} dentro {building['id']}")

        self.assertEqual(unpack_mask(pack_mask(mask), width, height), mask.data)

    def test_fountains_and_stalls_block_the_walk_mask(self) -> None:
        scene = {
            "width_m": 60,
            "height_m": 40,
            "areas": [
                {
                    "kind": "square",
                    "polygon": [(5, 5), (55, 5), (55, 35), (5, 35)],
                }
            ],
            "roads": [],
            "buildings": [],
            "start": {"x": 30, "y": 20},
        }
        mask, data = build_mask_and_places(
            scene, places=[], start_requested=(30, 20)
        )
        props = scene["props"]
        self.assertTrue(props["fountains"])
        self.assertTrue(props["stalls"])
        self.assertEqual(data["checks"]["props"], len(props["fountains"]) + len(props["stalls"]))
        for prop in props["fountains"] + props["stalls"]:
            x, y = int(prop["x"]), int(prop["y"])
            self.assertEqual(
                mask.data[y * mask.width + x],
                0,
                f"{prop['kind']} in {x},{y} è ancora calpestabile",
            )
        sx, sy = scene["start"]["cell"]
        self.assertEqual(mask.data[sy * mask.width + sx], 1)
        self.assertEqual(build_props(scene), props)

    def test_publish_writes_scene_walk_phone_and_index(self) -> None:
        data = load_osm(FIXTURE)
        scene, mask, _checks = build_scene(
            data,
            name="El Rancho",
            slug="el-rancho",
            center=CENTER,
            radius_m=120,
            override={"auto_places": True, "start": START},
            source={"kind": "fixture"},
        )
        image = render_map(scene, ppm=2.0)
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            manifest = write_outputs(
                scene=scene,
                mask=mask,
                image=image,
                phone_render=lambda x0, y0, width_m, height_m: render_phone(
                    scene, x0, y0, width_m, height_m
                ),
                root=root,
                slug="el-rancho",
                source={"kind": "fixture"},
            )
            folder_out = root / "el-rancho"
            self.assertTrue((folder_out / "scene.json").exists())
            self.assertTrue((folder_out / "walk.bin").exists())
            self.assertTrue((folder_out / "map-tv.png").exists())
            self.assertTrue((folder_out / "phone").is_dir())
            self.assertTrue((root / "index.json").exists())
            self.assertEqual(manifest["id"], "el-rancho")
            self.assertGreater(manifest["walk_grid"]["bytes"], 0)
            self.assertEqual(manifest["files"]["walk.bin"], manifest["files"]["walk.bin"])
            self.assertEqual(manifest["phone_pixels_per_meter"], 8.0)
            index = json.loads((root / "index.json").read_text(encoding="utf-8"))
            self.assertEqual(index["maps"][0]["id"], "el-rancho")
            self.assertTrue(index["maps"][0]["checks_passed"])

    def test_projection_round_trip(self) -> None:
        projection = LocalProjection(*CENTER)
        x, y = projection.project(CENTER[0] + 0.001, CENTER[1] + 0.001)
        lon, lat = projection.unproject(x, y)
        self.assertAlmostEqual(lon, CENTER[0] + 0.001, places=7)
        self.assertAlmostEqual(lat, CENTER[1] + 0.001, places=7)

    def test_bbox_is_in_metres_not_degrees_times_57(self) -> None:
        west, south, east, north = _bbox(CENTER, 180.0, 202.5)
        projection = LocalProjection(*CENTER)
        x0, y0 = projection.project(west, south)
        x1, y1 = projection.project(east, north)
        self.assertAlmostEqual(x1 - x0, 360.0, delta=1.0)
        self.assertAlmostEqual(y1 - y0, 202.5, delta=1.0)

    def test_relief_bilinear_and_contours(self) -> None:
        relief = {
            "grid": {"cols": 3, "rows": 3},
            "z": [[0.0, 0.0, 0.0], [0.0, 10.0, 10.0], [0.0, 10.0, 10.0]],
            "min": 0.0,
            "max": 10.0,
        }
        self.assertAlmostEqual(elevation_at(relief, 20.0, 20.0, 10.0, 10.0), 10.0)
        self.assertAlmostEqual(elevation_at(relief, 20.0, 20.0, 5.0, 10.0), 5.0)

        segments = contour_segments(relief, 5.0, 20.0, 20.0)
        self.assertGreater(len(segments), 0)
        for (ax, ay), (bx, by) in segments:
            self.assertTrue(0.0 <= ax <= 20.0 and 0.0 <= ay <= 20.0)
            self.assertTrue(0.0 <= bx <= 20.0 and 0.0 <= by <= 20.0)

    def test_relief_cache_round_trip(self) -> None:
        bounds = {"west": 14.78, "south": 41.88, "east": 14.79, "north": 41.89}
        grid = [[491.0, 492.0], [493.0, 494.0]]
        with tempfile.TemporaryDirectory() as folder:
            cache = Path(folder) / "rilievo.json"
            payload = _payload(bounds, grid, 2, 2, "test")
            cache.write_text(json.dumps(payload), encoding="utf-8")
            loaded = load_or_sample(bounds, cache, cols=2, rows=2)
            self.assertEqual(loaded["z"], payload["z"])
            self.assertEqual(loaded["min"], 491.0)
            self.assertEqual(loaded["max"], 494.0)


if __name__ == "__main__":
    unittest.main()
