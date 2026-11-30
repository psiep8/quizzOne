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
palata_sprites = _load("palata_sprites")


def _opaque_colours(image):
    return {
        colour
        for _, colour in image.getcolors(maxcolors=512)
        if colour[3] == 255
    }


class SpriteTests(unittest.TestCase):
    def test_sheet_has_eight_16px_frames_in_viewer_order(self):
        sheet = palata_sprites.build_sheet()
        self.assertEqual(
            sheet.size, (16 * len(palata_sprites.SHEET_ORDER), 16)
        )
        self.assertEqual(
            palata_sprites.SHEET_ORDER[0], "down-0"
        )
        self.assertEqual(palata_sprites.SHEET_ORDER[-1], "up-1")
        self.assertEqual(sheet.mode, "RGBA")

    def test_each_character_uses_only_its_palette(self):
        sheet = palata_sprites.build_sheets()
        for row, (gender, (team, colour)) in enumerate(palata_sprites.CHARACTERS):
            block = sheet.crop(
                (0, row * 16, 16 * len(palata_sprites.SHEET_ORDER), row * 16 + 16)
            )
            allowed = {
                tuple(int(tone[index : index + 2], 16) for index in (1, 3, 5)) + (255,)
                for tone in palata_sprites.palette_for(colour)
            }
            self.assertLessEqual(_opaque_colours(block), allowed, f"{gender}/{team}")

    def test_sheet_has_two_genders_and_four_teams(self):
        sheet = palata_sprites.build_sheets()
        self.assertEqual(sheet.size, (128, 16 * len(palata_sprites.CHARACTERS)))
        self.assertEqual(len(palata_sprites.CHARACTERS), 8)
        self.assertEqual(palata_sprites.CHARACTERS[0][0], "uomo")
        self.assertEqual(palata_sprites.CHARACTERS[-1][0], "donna")

    def test_walk_frames_differ_and_side_frames_are_mirrored(self):
        sheet = palata_sprites.build_sheet()
        frames = [
            sheet.crop((index * 16, 0, index * 16 + 16, 16)).tobytes()
            for index in range(len(palata_sprites.SHEET_ORDER))
        ]
        self.assertEqual(len(set(frames)), len(frames))
        left = sheet.crop((2 * 16, 0, 3 * 16, 16))
        right = sheet.crop((4 * 16, 0, 5 * 16, 16))
        self.assertEqual(left.transpose(0).tobytes(), right.tobytes())

    def test_sprite_has_transparent_corners_so_it_sits_on_any_tile(self):
        sheet = palata_sprites.build_sheet()
        frame = sheet.crop((0, 0, 16, 16))
        for x, y in ((0, 0), (15, 0), (0, 15), (15, 15)):
            self.assertEqual(frame.getpixel((x, y))[3], 0, (x, y))

    def test_outline_makes_the_figure_readable_on_pale_paving(self):
        frame = palata_sprites.build_frame("down-0")
        self.assertIn("0", frame[5])            # brim shadow / outline
        self.assertEqual(frame[6][4], "3")      # light face inside the outline
        self.assertEqual(frame[6][3], "0")      # dark outline on the face edge


if __name__ == "__main__":
    unittest.main()
