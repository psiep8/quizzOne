import importlib.util
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

MODULE_PATH = Path(__file__).parents[1] / "tools" / "osm_to_grid.py"
SPEC = importlib.util.spec_from_file_location("osm_to_grid", MODULE_PATH)
osm_to_grid = importlib.util.module_from_spec(SPEC)
sys.modules[SPEC.name] = osm_to_grid
SPEC.loader.exec_module(osm_to_grid)


class OSMToGridTests(unittest.TestCase):
    def test_osm_ways_map_to_walkable_and_blocking_tiles(self):
        source = """<?xml version="1.0"?>
        <osm version="0.6">
          <node id="1" lat="41.9000" lon="14.8000"/>
          <node id="2" lat="41.9000" lon="14.8004"/>
          <node id="3" lat="41.9004" lon="14.8004"/>
          <node id="4" lat="41.9004" lon="14.8000"/>
          <node id="5" lat="41.9000" lon="14.8006"/>
          <node id="6" lat="41.9000" lon="14.8008"/>
          <way id="10">
            <nd ref="5"/><nd ref="6"/>
            <tag k="highway" v="residential"/>
          </way>
          <way id="11">
            <nd ref="1"/><nd ref="2"/><nd ref="3"/><nd ref="4"/><nd ref="1"/>
            <tag k="building" v="yes"/>
          </way>
          <way id="12">
            <nd ref="1"/><nd ref="4"/><nd ref="3"/><nd ref="2"/><nd ref="1"/>
            <tag k="landuse" v="grass"/>
          </way>
        </osm>"""
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "palata.osm"
            path.write_text(source, encoding="utf-8")
            features = osm_to_grid.read_osm(path)

        result = osm_to_grid.build_map(features, None, 16, 5, 0, "OSM")
        tiles = set("".join(result["grid"]))
        self.assertIn("R", tiles)
        self.assertIn("B", tiles)
        self.assertEqual(result["tile_size_px"], 16)

    def test_osm_multipolygon_joins_member_ways_and_keeps_inner_hole(self):
        source = """<?xml version="1.0"?>
        <osm version="0.6">
          <node id="1" lat="41.9000" lon="14.8000"/>
          <node id="2" lat="41.9000" lon="14.8040"/>
          <node id="3" lat="41.9040" lon="14.8040"/>
          <node id="4" lat="41.9040" lon="14.8000"/>
          <node id="5" lat="41.9010" lon="14.8010"/>
          <node id="6" lat="41.9010" lon="14.8030"/>
          <node id="7" lat="41.9030" lon="14.8030"/>
          <node id="8" lat="41.9030" lon="14.8010"/>
          <way id="10"><nd ref="1"/><nd ref="2"/></way>
          <way id="11"><nd ref="3"/><nd ref="2"/></way>
          <way id="12"><nd ref="3"/><nd ref="4"/></way>
          <way id="13"><nd ref="1"/><nd ref="4"/></way>
          <way id="14"><nd ref="5"/><nd ref="6"/></way>
          <way id="15"><nd ref="7"/><nd ref="6"/></way>
          <way id="16"><nd ref="7"/><nd ref="8"/></way>
          <way id="17"><nd ref="5"/><nd ref="8"/></way>
          <relation id="20">
            <member type="way" ref="12" role="outer"/>
            <member type="way" ref="14" role="inner"/>
            <member type="way" ref="10" role="outer"/>
            <member type="way" ref="16" role="inner"/>
            <member type="way" ref="13" role="outer"/>
            <member type="way" ref="17" role="inner"/>
            <member type="way" ref="11" role="outer"/>
            <member type="way" ref="15" role="inner"/>
            <tag k="type" v="multipolygon"/>
            <tag k="building" v="yes"/>
          </relation>
        </osm>"""
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "multipolygon.osm"
            path.write_text(source, encoding="utf-8")
            features = osm_to_grid.read_osm(path)

        self.assertEqual(len(features), 1)
        self.assertEqual(features[0].geometry_type, "Polygon")
        self.assertEqual(len(features[0].coordinates), 2)
        result = osm_to_grid.build_map(
            features, (14.8, 41.9, 14.804, 41.904), 16, 20, 0, "OSM"
        )
        self.assertEqual(
            result["grid"][result["grid_height"] // 2][result["grid_width"] // 2],
            ".",
        )
        self.assertIn("B", set("".join(result["grid"])))

    def test_geojson_classification_and_compression_change_grid_size(self):
        payload = {
            "type": "FeatureCollection",
            "features": [
                {
                    "type": "Feature",
                    "properties": {"highway": "residential"},
                    "geometry": {
                        "type": "LineString",
                        "coordinates": [[14.8, 41.9], [14.801, 41.9]],
                    },
                },
                {
                    "type": "Feature",
                    "properties": {"natural": "water"},
                    "geometry": {
                        "type": "Polygon",
                        "coordinates": [[[14.8, 41.9], [14.801, 41.9], [14.801, 41.901], [14.8, 41.901], [14.8, 41.9]]],
                    },
                },
                {
                    "type": "Feature",
                    "properties": {"landuse": "grass"},
                    "geometry": {
                        "type": "Polygon",
                        "coordinates": [[[14.8, 41.9], [14.801, 41.9], [14.801, 41.901], [14.8, 41.901], [14.8, 41.9]]],
                    },
                },
            ],
        }
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "extract.geojson"
            path.write_text(json.dumps(payload), encoding="utf-8")
            features = osm_to_grid.read_geojson(path)

        bounds = (14.8, 41.9, 14.801, 41.901)
        detailed = osm_to_grid.build_map(features, bounds, 16, 10, 0, "OSM")
        compressed = osm_to_grid.build_map(features, bounds, 16, 20, 0, "OSM")
        self.assertLess(compressed["grid_width"], detailed["grid_width"])
        self.assertIn("W", set("".join(compressed["grid"])))

    def test_bad_geojson_container_is_rejected(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "bad.geojson"
            path.write_text('{"type":"Point","coordinates":[0,0]}', encoding="utf-8")
            with self.assertRaises(ValueError):
                osm_to_grid.read_geojson(path)

    def test_cli_writes_compact_json_for_godot(self):
        payload = {
            "type": "Feature",
            "properties": {"leisure": "park"},
            "geometry": {
                "type": "Polygon",
                "coordinates": [[[14.8, 41.9], [14.801, 41.9], [14.801, 41.901], [14.8, 41.901], [14.8, 41.9]]],
            },
        }
        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory) / "park.geojson"
            output = Path(directory) / "generated" / "map.json"
            source.write_text(json.dumps(payload), encoding="utf-8")
            result = subprocess.run(
                [
                    sys.executable,
                    str(MODULE_PATH),
                    str(source),
                    str(output),
                    "--tile-meters",
                    "5",
                    "--compression",
                    "2",
                ],
                check=False,
                capture_output=True,
                text=True,
            )
            self.assertEqual(result.returncode, 0, result.stderr)
            map_data = json.loads(output.read_text(encoding="utf-8"))
        self.assertEqual(map_data["tile_size_px"], 16)
        self.assertEqual(map_data["meters_per_tile"], 10)
        self.assertEqual(len(map_data["grid"]), map_data["grid_height"])
        self.assertTrue(all(len(row) == map_data["grid_width"] for row in map_data["grid"]))
        self.assertIn("G", set("".join(map_data["grid"])))

    def test_geojson_polygon_hole_stays_unpainted(self):
        bounds = (14.8, 41.9, 14.804, 41.904)
        outer = [
            [14.8, 41.9],
            [14.804, 41.9],
            [14.804, 41.904],
            [14.8, 41.904],
            [14.8, 41.9],
        ]
        hole = [
            [14.801, 41.901],
            [14.803, 41.901],
            [14.803, 41.903],
            [14.801, 41.903],
            [14.801, 41.901],
        ]
        feature = osm_to_grid.Feature("Polygon", [outer, hole], "G")
        result = osm_to_grid.build_map([feature], bounds, 16, 20, 0, "OSM")
        center = result["grid"][result["grid_height"] // 2][result["grid_width"] // 2]
        self.assertEqual(center, ".")


if __name__ == "__main__":
    unittest.main()
