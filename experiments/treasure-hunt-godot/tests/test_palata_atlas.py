import importlib.util
import sys
import unittest
from pathlib import Path

TOOLS = Path(__file__).parents[1] / "tools"


def _load(name):
    spec = importlib.util.spec_from_file_location(name, TOOLS / f"{name}.py")
    module = importlib.util.module_from_spec(spec)
    sys.modules[name] = module
    spec.loader.exec_module(module)
    return module


palata_atlas = _load("palata_atlas")


class AtlasTests(unittest.TestCase):
    def test_atlas_has_one_row_of_16px_tiles(self):
        atlas = palata_atlas.build_atlas()
        self.assertEqual(atlas.size, (16 * len(palata_atlas.TILE_ORDER), 16))
        self.assertEqual(atlas.mode, "RGBA")

    def test_atlas_uses_only_four_green_tones(self):
        atlas = palata_atlas.build_atlas()
        allowed = {
            tuple(int(tone[index : index + 2], 16) for index in (1, 3, 5)) + (255,)
            for tone in palata_atlas.TONES
        }
        colours = [colour for _, colour in atlas.getcolors(maxcolors=256)]
        opaque = {colour for colour in colours if colour[3] == 255}
        self.assertLessEqual(opaque, allowed)
        self.assertEqual(len({colour[:3] for colour in opaque}), 4)

    def test_ground_tiles_are_opaque_and_decorations_keep_alpha(self):
        atlas = palata_atlas.build_atlas()
        for index, code in enumerate(palata_atlas.TILE_ORDER):
            tile = atlas.crop((index * 16, 0, index * 16 + 16, 16))
            alphas = {colour[3] for _, colour in tile.getcolors(maxcolors=256)}
            if code in ("T", "P"):
                self.assertIn(0, alphas, code)
            else:
                self.assertEqual(alphas, {255}, code)

    def test_atlas_is_deterministic(self):
        first = palata_atlas.build_atlas().tobytes()
        second = palata_atlas.build_atlas().tobytes()
        self.assertEqual(first, second)


if __name__ == "__main__":
    unittest.main()
