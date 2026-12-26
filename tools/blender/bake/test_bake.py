"""Exercise the actual GLB packer without a graphics context or Blender install."""

import json
import math
from pathlib import Path
import struct
import sys
from tempfile import TemporaryDirectory
import unittest
import zlib

import bake

# The source asset validator reconstructs the same animation using quaternions.
sys.path.insert(0, str(bake.ROOT / "tools" / "blender" / "worker"))
import validate as reference
from mesh import X, Y, Z


class TestBake(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        temp = TemporaryDirectory()
        cls.addClassCleanup(temp.cleanup)
        cls.out = Path(temp.name)
        bake.bake(cls.out)
        cls.index = json.loads((cls.out / "index.json").read_text())

    def mesh(self, name):
        counts = self.index[name]
        data = (self.out / f"{name}.bin").read_bytes()
        split = 48 * counts["vertices"]
        vertices = list(struct.iter_unpack("<12f", data[:split]))
        indices = struct.unpack(f'<{counts["indices"]}I', data[split:])
        self.assertEqual(len(vertices), counts["vertices"])
        self.assertEqual(len(indices) % 3, 0)
        self.assertLess(max(indices), len(vertices))
        if name in ("worker", "worker-low", "leaf-low", "banks", "glade", "clod", "annex", "store-leaf",
                    "wing", "lining", "cacao", "understory", "buttress", "rainforest", "groundcover", "recess"):
            # Sparse resampling must neither duplicate a point on a triangle
            # nor reverse its winding relative to the original normals.
            for triangle in struct.iter_unpack("<3I", data[split:]):
                a, b, c = [vertices[i] for i in triangle]
                n = reference.cross(reference.sub(b[:3], a[:3]), reference.sub(c[:3], a[:3]))
                expected = reference.add(reference.add(a[3:6], b[3:6]), c[3:6])
                self.assertGreater(reference.dot(n, expected), 0, (name, triangle))
        return vertices

    def test_gpu_contract(self):
        self.assertEqual(
            set(self.index),
            {
                "worker",
                "worker-low",
                "alate",
                "chamber",
                "garden",
                "cache",
                "brood",
                "queen",
                "alcove",
                "egg",
                "larva",
                "pupa",
                "lining",
                "hollow",
                "recess",
                "midden",
                "husk",
                "ration",
                "flake",
                "tip",
                "banks",
                "glade",
                "backdrop",
                "reach",
                "piper",
                "inga",
                "cacao",
                "understory",
                "buttress",
                "rainforest",
                "groundcover",
                "butterfly",
                "perch",
                "beetle",
                "blossom",
                "midge",
                "tuft",
                "duff",
                "wing",
                "clod",
                "annex",
                "store-leaf",
                "vault",
                "mycelium",
                "twig",
                "leaf",
                "leaf-low",
                "cargo1",
                "cargo2",
                "cargo3",
                "cargo4",
            },
        )
        for name in self.index:
            vertices = self.mesh(name)
            self.assertTrue(all(math.isfinite(x) for row in vertices for x in row))
            self.assertTrue(all(abs(math.hypot(*v[3:6]) - 1) < 1e-5 for v in vertices))
            tags = {row[-1] for row in vertices}
            if name.startswith("worker"):
                self.assertEqual(tags, set(range(27)))
                self.assertTrue(all(0 <= x <= 1 for row in vertices for x in row[6:9]))
                self.assertTrue(all(0 <= row[9] <= 1 for row in vertices))
                classes = {max(0, row[10]) for row in vertices}
                self.assertEqual(classes, {0, 1, 2} if name == "worker" else {0, 1})
            elif name == "hollow":
                self.assertEqual(tags, {-101})
            elif name in ("wing", "recess"):
                self.assertEqual(tags, {-109})
                self.assertLess(self.index[name]["indices"], 5300 * 3)
            elif name == "vault":
                self.assertEqual(tags, {-101})
                self.assertEqual({v[10] for v in vertices}, {0, 1, 2})
                self.assertTrue(all(-1.981 <= v[9] <= 0 for v in vertices))
            elif name == "mycelium":
                self.assertEqual(tags, {-102})
                self.assertEqual({v[10] for v in vertices}, {0, 1, 2, 3})
            elif name in ("annex", "store-leaf"):
                self.assertEqual(tags, {-109} if name == "annex" else {-110})
                self.assertLess(self.index[name]["indices"], (3800 if name == "annex" else 350) * 3)
            elif name == "lining":
                self.assertEqual(tags, {-108})
                self.assertLess(self.index[name]["indices"], 2000 * 3)
                self.assertTrue(all(-0.03 <= v[1] <= 0.035 for v in vertices))
            elif name == "clod":
                self.assertEqual(tags, {-108})
                self.assertLess(self.index[name]["indices"], 256 * 3)
            elif name in ("midden", "husk"):
                self.assertEqual(tags, {-105, -106})
            elif name in ("ration", "flake", "tip"):
                self.assertEqual(tags, {-107})
            elif name == "queen":
                self.assertEqual(tags, set(range(-124, -119)))
                self.assertEqual({row[10] for row in vertices}, {0, 1, 2})
            elif name in ("chamber", "garden", "cache", "brood", "alcove", "egg", "larva", "pupa"):
                marker = {"chamber": -101, "garden": -102, "cache": -103,
                          "brood": -104, "alcove": -101, "egg": -104,
                          "larva": -104, "pupa": -104}
                self.assertEqual(tags, {marker[name]})
            elif name == "alate":
                self.assertEqual(tags, {-6, -7})
                # Both renderers submit the opaque body before blending wings.
                body = self.index["worker-low"]["indices"]
                first = self.index[name]["vertices"] * 48
                data = (self.out / "alate.bin").read_bytes()[first:]
                for i, (index,) in enumerate(struct.iter_unpack("<I", data)):
                    self.assertEqual(vertices[index][-1], -7 if i < body else -6)
                self.assertLess(self.index[name]["indices"] // 3, 1600)
                self.assertEqual(sum(v[11] == -6 for v in vertices), 4 * 13 * 6)
            elif name in ("butterfly", "perch", "beetle", "blossom", "midge"):
                markers, budget = {
                    "butterfly": ({-112, -114}, 3500),
                    "perch": ({-2}, 2200),
                    "beetle": ({-113}, 3000),
                    "blossom": ({-2, -115}, 8000),
                    "midge": ({-117, -118}, 3200),
                }[name]
                self.assertEqual(tags, markers)
                if name == "midge":
                    solid = self.index[name]["solid"]
                    self.assertEqual(solid % 3, 0)
                    faces = (self.out / "midge.bin").read_bytes()[len(vertices) * 48:]
                    for i, (index,) in enumerate(struct.iter_unpack("<I", faces)):
                        self.assertEqual(vertices[index][-1], -117 if i < solid else -118)
                self.assertLessEqual(self.index[name]["indices"] // 3, budget)
            elif name == "groundcover":
                self.assertEqual(tags, {-2})
                self.assertLessEqual(self.index[name]["indices"] // 3, 450)
                self.assertLessEqual(max(math.hypot(v[0], v[2]) for v in vertices), 1.5)
                self.assertLessEqual(max(v[1] for v in vertices), 2.1)
                self.assertGreaterEqual(min(v[1] for v in vertices), -0.2)
                self.assertTrue(any(14 <= v[10] <= 15 for v in vertices))
            elif name == "duff":
                self.assertEqual(tags, {-2})
                self.assertLess(self.index[name]["indices"] // 3, 161)
                self.assertLessEqual(max(math.hypot(v[0], v[2]) for v in vertices), 1.15)
                self.assertLessEqual(max(v[1] for v in vertices), 0.20)
            elif name in ("reach", "backdrop", "tuft"):
                self.assertEqual(tags, {-2})
                self.assertLess(self.index[name]["indices"] // 3, 3500)
            elif name == "understory":
                self.assertEqual(tags, {-2})
                self.assertLessEqual(len(vertices), 6780)
                self.assertLess(self.index[name]["indices"] // 3, 7400)
                self.assertGreaterEqual(min(v[2] for v in vertices), 4)
            elif name in ("buttress", "rainforest"):
                self.assertEqual(tags, {-2})
                self.assertLessEqual(len(vertices), 7500)
                self.assertLess(self.index[name]["indices"] // 3, 9100 if name == "buttress" else 8000)
            elif name in ("piper", "inga", "cacao"):
                self.assertTrue(any(tag < -13 for tag in tags))
                self.assertEqual({tag for tag in tags if tag > -13}, {-2})
                self.assertEqual({tag for tag in tags if tag <= -100}, {-116, -119} if name == "cacao" else set())
                ranks = 16 if name == "cacao" else 8
                self.assertEqual({int(v[6] / 2) for v in vertices if -100 < v[11] < -13}, set(range(ranks)))
                self.assertLess(self.index[name]["indices"] // 3, 6600 if name == "cacao" else 5400)
            elif name in ("banks", "glade"):
                if name == "banks":
                    # Scene::pack relies on the last row being static soil.
                    self.assertLessEqual(max(abs(v[2]) for v in vertices), 72)
                    self.assertEqual({v[10:] for v in vertices if v[2] > 60}, {(4., -2.)})
                self.assertEqual({t for t in tags if t > -13}, {-2, -3} if name == "banks" else {-2})
                self.assertTrue(any(t < -13 for t in tags))
                self.assertLess(self.index[name]["indices"] // 3, 50000 if name == "banks" else 20500)
            elif name == "leaf-low":
                self.assertEqual(tags, {-1})
                self.assertTrue(
                    {v[:6] + v[9:11] for v in vertices}
                    <= {v[:6] + v[9:11] for v in self.mesh("leaf")}
                )
                self.assertLess(self.index[name]["indices"] // 3, 300)
            else:
                png = (self.out / f"{name}.png").read_bytes()
                self.assertEqual(png[:8], b"\x89PNG\r\n\x1a\n")
                self.assertEqual(tags, {"twig": {-2, -5}, "leaf": {-8, -9, -10, -11, -12}}.get(name, {27}))

    def test_waste_bay_has_a_level_landing_and_a_reachable_digging_face(self):
        vertices = self.mesh("recess")
        # The porter stops in the existing room, above the very front of
        # this apron. Its floor lies below the contact shadows at 0.011.
        floor = [v for v in vertices if 0.004 < v[1] < 0.008 and v[4] > 0.7]
        self.assertGreater(len(floor), 40)
        self.assertLess(min(v[2] for v in floor), -0.8)
        self.assertGreater(max(v[2] for v in floor), 0.0)
        for side in (-1, 1):
            flat = [v for v in vertices if 0.21 < v[0] * side < 0.67
                    and v[5] > 0.88 and abs(v[2] + 1) < 0.012]
            self.assertLess(min(v[1] for v in flat), 0.32)
            self.assertGreater(max(v[1] for v in flat), 0.93)

    def test_grove_surrounds_leave_the_clearing_and_fit_the_culling_boxes(self):
        # Keep the new meshes behind both the cutting blade and its turn.
        # These are local-space extents before the far hillside transform.
        root = self.mesh("buttress")
        valley = self.mesh("rainforest")
        for v in root:
            self.assertTrue(-17 <= v[0] <= 0 and -1 <= v[1] <= 32 and 3 <= v[2] <= 18)
        for v in valley:
            self.assertTrue(-81 <= v[0] <= 81 and -3 <= v[1] <= 59 and 5 <= v[2] <= 71)
        self.assertGreater(max(v[2] for v in valley), 60)
        # UV 13 is bark. Its fluted foot is wider than the trunk by the
        # time the vines reach the first limb, and both sides meet at U=0.
        trunk = [v for v in root if v[10] == 13]
        self.assertEqual({v[:6] for v in trunk if v[9] == 0}, {v[:6] for v in trunk if v[9] == 11})
        self.assertGreater(max(v[1] for v in trunk), 25)
        foot = [v[0] for v in trunk if v[1] < 1]
        trunk_above = [v[0] for v in trunk if 10 < v[1] < 15]
        self.assertGreater(max(foot) - min(foot), 2 * (max(trunk_above) - min(trunk_above)))

    def test_cacao_pods_are_permanent_and_every_rank_retracts_as_one(self):
        vertices = self.mesh("cacao")
        # Keep the spreading root flare clear of the cutting surface.
        self.assertLessEqual(len(vertices), 5250)
        roots = [v for v in vertices if v[1] < 0.08]
        self.assertLess(max(v[0] for v in roots), -0.9)
        self.assertGreater(min(v[2] for v in roots), -1.15)
        pods = [v for v in vertices if v[10] == 11]
        self.assertTrue(all(v[-1] == -2 for v in pods))
        self.assertEqual(len([v for v in pods if v[9] == 0]), 40 * 3)
        self.assertEqual(len([v for v in pods if v[9] == 1]), 40 * 3)
        self.assertGreater(min(v[1] for v in pods), 0.1)
        for rank in range(16):
            attached = [v for v in vertices if -100 < v[-1] < -13 and int(v[6] / 2) == rank]
            self.assertEqual(len({v[9:] for v in attached}), 1)
            self.assertGreater(len(attached), 80)
            self.assertEqual({int(v[8] / 2) for v in attached}, {0, 1})

    def test_outdoor_workers_have_closed_oriented_shells(self):
        # WebGL culls back faces in the outdoor worker color pass. Each
        # edge needs a partner with opposite winding, except at the buried
        # root of a bristle. mesh() also checks each face against its normals.
        for name in ("worker", "worker-low"):
            vertices = self.mesh(name)
            data = (self.out / f"{name}.bin").read_bytes()
            edges = set()
            for a, b, c in struct.iter_unpack("<3I", data[48 * len(vertices):]):
                self.assertEqual(len({vertices[i][11] for i in (a, b, c)}), 1)
                for edge in ((a, b), (b, c), (c, a)):
                    self.assertFalse(edge in edges, (name, edge))
                    edges.add(edge)
            for a, b in edges:
                if (b, a) not in edges:
                    self.assertEqual(vertices[a][9:11], (0, 2), (name, a))
                    self.assertEqual(vertices[b][9:11], (0, 2), (name, b))

    def test_ankles_flex_and_claws_take_the_full_step_on_both_meshes(self):
        feet = set(range(11, 27, 3))
        for name in ("worker", "worker-low"):
            vertices = self.mesh(name)
            self.assertEqual({v[11] for v in vertices if v[10] < 0}, feet)
            for joint in feet:
                pads = [v for v in vertices if v[11] == joint]
                self.assertEqual({v[10] for v in pads if v[1] == 0}, {-1})
                self.assertTrue(all(-1 <= v[10] <= 0 for v in pads))
                self.assertTrue(any(-0.9 < v[10] < -0.1 for v in pads))
                self.assertTrue(any(v[10] > -0.05 for v in pads))

    def test_setae_cover_plates_and_all_six_legs_only_at_high_detail(self):
        # The shader uses U for distance along the shaft and V=2 for hair.
        hairs = [v for v in self.mesh("worker") if v[10] == 2]
        tips = [int(v[11]) for v in hairs if v[9] == 1]
        self.assertIn(0, {v[9] for v in hairs})
        self.assertTrue(any(0 < v[9] < 1 for v in hairs))
        for joint in (0, 1, 2):  # Thorax, abdomen, head
            self.assertGreater(tips.count(joint), 50)
        for leg in range(6):
            for joint in (9 + 3 * leg, 10 + 3 * leg):
                self.assertGreater(tips.count(joint), 8)
        self.assertFalse(any(v[10] == 2 for v in self.mesh("worker-low")))

    def test_worker_contact_shading_only_darkens_cuticle(self):
        source = bake.Glb(bake.ROOT / "assets" / "worker" / "worker.glb")
        attrs = source.doc["meshes"][0]["primitives"][0]["attributes"]
        colors = source.read(attrs["COLOR_0"])
        joints = source.doc["skins"][0]["joints"]
        vertices = self.mesh("worker")
        self.assertEqual(len(colors), len(vertices))
        shadowed = set()
        for row, color in zip(vertices, colors):
            baked = row[6:9]
            if row[10] > 0:  # Eyes and setae have separate material responses.
                self.assertLess(math.dist(baked, color[:3]), 1e-6)
                continue
            for actual, original in zip(baked, color):
                self.assertLessEqual(actual, original + 1e-6)
                self.assertGreaterEqual(actual, original * 0.21)
            if baked[0] < 0.8 * color[0]:
                node = source.doc["nodes"][joints[int(row[11])]]
                shadowed.add(node["name"].split(".")[0])
        self.assertTrue({"Body", "Head", "Mandible", "Scape"} <= shadowed)

    def test_bark_relief_matches_color_atlas(self):
        relief = (self.out / "bark-normal.png").read_bytes()
        color = (self.out / "twig.png").read_bytes()
        self.assertEqual(relief[:24], color[:24])  # PNG header, width and height
        self.assertNotEqual(relief, color)

    def test_bark_records_signed_offset_from_each_walkable_lane(self):
        source = bake.ROOT / "assets/crossing/crossing.route.json"
        lanes = json.loads(source.read_text())["lanes"]
        bark = [v for v in self.mesh("twig") if v[-1] == -5 and abs(v[2]) <= 11.5]
        for name, column in (("left", 6), ("right", 7)):
            samples = lanes[name]
            self.assertLess(min(v[column] for v in bark), 0)
            self.assertGreater(max(v[column] for v in bark), 0)
            for v in bark:
                # Reconstruct the center at the nearest measured cross section.
                row = samples[round((v[2] + 11.5) * 8)]
                self.assertAlmostEqual(v[0] - v[column], row["p"][0], delta=0.025)

    def test_bank_mask_follows_real_approaches_and_keeps_forks_separate(self):
        mask = (self.out / "banks.png").read_bytes()
        self.assertEqual(struct.unpack_from(">IIBB", mask, 16), (336, 672, 8, 2))
        self.assertEqual(mask[37:41], b"IDAT")
        rows = zlib.decompress(mask[41:])
        stride = 1 + 336 * 3
        self.assertEqual(rows[::stride], bytes(672))  # No PNG row filters.

        def sample(x, z):
            i = int((z + 18) * 12) * stride + 1 + int((x + 8) * 12) * 3
            return rows[i : i + 3]

        # Two worn approaches continue into the opening. The center
        # between them gets less wear even at the bottom of the ramp.
        middle = sample(0, -15.4)
        self.assertTrue(0 < middle[0] < 245 and len(set(middle)) == 1)
        self.assertEqual(sample(4.8, 25.2), bytes(3))
        routes = json.loads((bake.ROOT / "assets/crossing/approaches.route.json").read_text())
        for path, side in zip(routes["nest"], (1, -1), strict=True):
            self.assertTrue(all(x * side > 0.2 for x, z in path))
            for point in path:
                self.assertGreaterEqual(min(sample(*point)), 250)
        for channel, (plant, edge, tip) in enumerate((
            ("Guava", (-4.65, 15), (-2.77, 12.3)),
            ("Cecropia", (2, 22.75), (0, 20.6)),
            ("Vine", (11.5, 29), (13.46, 31.82)),
        )):
            for pos, minimum, maximum in ((edge, 245, 255), (tip, 85, 90)):
                values = list(sample(*pos))
                self.assertTrue(minimum <= values.pop(channel) <= maximum)
                self.assertEqual(values, [0, 0])
            self.assertEqual(len(routes[plant]), 5)
            for i, path in enumerate(routes[plant]):
                for p, q in zip(path, path[1:]):
                    steps = math.ceil(math.dist(p, q) * 12)
                    for j in range(steps + 1):
                        spot = [a + (b - a) * j / steps for a, b in zip(p, q)]
                        self.assertGreaterEqual(sample(*spot)[channel], 88 if i == 4 else 250)

    def test_cut_fragments_are_back_in_the_flattened_leaf(self):
        leaf = self.mesh("leaf")
        # A cut shares 21 samples of its outline with the permanent blade.
        source = bake.Glb(bake.ROOT / "assets" / "foliage" / "leaf.glb")
        blade = source.doc["meshes"][0]["primitives"][0]["attributes"]["POSITION"]
        at = source.doc["accessors"][blade]["count"]
        spine = leaf[:at]
        for i in range(1, 5):
            cut = self.mesh(f"cargo{i}")
            seam = sum(
                any(math.dist(p[:3], q[:3]) < 1e-5 for q in spine)
                for p in leaf[at : at + len(cut)]
            )
            self.assertEqual(seam, 21)
            pose = bake.MATRIX.unpack_from((self.out / "cuts.bin").read_bytes(), (i - 1) * 64)
            for piece, insert in zip(cut, leaf[at : at + len(cut)]):
                self.assertEqual(insert[11], -8 - i)
                self.assertLess(math.dist(bake.transform(pose, piece[:3], 1), insert[:3]), 1e-5)
                self.assertTrue(any(math.dist(insert[6:9], q[:3]) < 1e-5 for q in spine))
            at += len(cut)

    def test_every_nested_crescent_matches_both_edges(self):
        leaf = self.mesh("leaf")
        crops = [(288, 455, 227, 136), (376, 42, 194, 167),
                 (657, 390, 208, 190), (760, 66, 201, 144)]
        for slot, (x, y, width, height) in enumerate(crops):
            pose = bake.MATRIX.unpack_from((self.out / "cuts.bin").read_bytes(), slot * 64)
            cut = self.mesh(f"cargo{slot + 1}")
            insert = [v for v in leaf if v[11] == -9 - slot]
            self.assertEqual(len(cut), len(insert))
            self.assertEqual(len({v[9] for v in insert}), 21)
            for i, (v, parent) in enumerate(zip(cut, insert)):
                # Reconstruct dew coordinates from the individually cropped atlas.
                u = (x + width * v[9]) / 1280
                dx = (y + height * v[10] - 320) / 128
                rib = 0.15 * math.sin(5.6 * u) + 0.12 * u
                self.assertLess(math.dist((rib + dx, 8.5 * u), parent[:3:2]), 1e-5)
                self.assertEqual(round(v[6]), slot)
                column = round(v[7] / 4)
                end = i in (0, len(cut)-1)
                self.assertEqual(column, 0 if end else (i-1) % 8)
                if not end and column not in (0, 7):
                    continue
                span = (v[6] - slot, v[7] - 4 * column, v[8] - 2 * round(v[8] / 2))
                rim = insert[i if end else i + 7 - column]
                # The carried inner edge must be the next exposed rim.
                # Check both ends too, including the tip held in the jaws.
                for n in range(1, 11):
                    part = (n - 1) / 10 - 0.9 * column / 7
                    load = tuple(p + d * part for p, d in zip(v[:3], span))
                    ratio = (n - (column == 0)) / 10
                    target = tuple(a + ratio * (b-a) for a, b in zip(rim[6:9], rim[:3]))
                    self.assertLess(math.dist(bake.transform(pose, load, 1), target), 2e-5)
                    exposed = dx + height / 128 * round(v[8] / 2) / 256 * part
                    self.assertAlmostEqual(rib + exposed, target[0], delta=0.5 / 128)

    def test_grove_culling_encloses_the_baked_meshes(self):
        # Keep room for the shader's wind displacement inside the bounds
        # used by Scene::pack and wilds::draw for both render passes.
        for name, center_y, half in [
            ("twig", 0, (5, 6, 13)),
            ("banks", 7, (44, 12.5, 72.5)),
            ("glade", 0, (44, 6, 61)),
            ("piper", 0, (5, 4, 3.6)),
            ("inga", 0, (5.6, 4.6, 4.1)),
        ]:
            for x, y, z, *_ in self.mesh(name):
                wind = 0.0042 * abs(y - 0.8)
                self.assertLess(abs(x) + 6 * wind, half[0], name)
                self.assertLess(abs(y - center_y), half[1], name)
                self.assertLess(abs(z) + 2.5 * wind, half[2], name)
        for x, y, z, *_ in self.mesh("tuft"):
            self.assertLess(math.hypot(x, z), 1.3)
            self.assertLess(abs(y), 0.8)
        for x, y, z, *_ in self.mesh("leaf-low"):
            self.assertLess(abs(x), 2.3)
            self.assertLess(abs(y) + 0.0042 * z * z, 1.1)
            self.assertLess(abs(z - 3.8), 4.8)

    def test_open_glade_and_rotatable_mud_tiles(self):
        # The distant backdrop must come away cleanly. A rising bank under
        # the new corridor would swallow the entire Piper cutting margin.
        self.assertLess(max(v[1] for v in self.mesh("banks") if v[2] > 56 and v[10] == 4), 0)
        self.assertEqual(max(v[2] for v in self.mesh("glade") if v[10] == 5), 56)
        self.assertGreater(max(v[2] for v in self.mesh("backdrop") if v[10] == 5), 56)
        border = [v for v in self.mesh("reach") if max(abs(v[0]), abs(v[2])) == 4]
        self.assertEqual(len(border), 64)
        self.assertEqual({(v[1], *v[3:6]) for v in border}, {(0, 0, 1, 0)})

    def test_crown_blades_have_independent_removal_order(self):
        counts = [20, 35, 11, 8]
        leaves = [dict() for _ in counts]
        for v in self.mesh("banks") + self.mesh("glade"):
            if v[11] > -13:
                continue
            tree = sum(v[10] >= z for z in (22, 32, 50))
            rank = int(v[6] / 2)
            petiole = v[9:12]
            self.assertEqual(leaves[tree].setdefault(rank, petiole), petiole)
        for ranks, n in zip(leaves, counts):
            self.assertEqual(set(ranks), set(range(n)))

    def test_crowd_worker_and_path(self):
        worker = set(self.mesh("worker"))
        low = self.mesh("worker-low")
        self.assertTrue(set(low) <= worker)
        self.assertEqual(min(v[1] for v in low), 0)
        self.assertLess(
            self.index["worker-low"]["indices"], self.index["worker"]["indices"] // 10
        )
        for x, y, z, *_, tag in self.mesh("banks"):
            if tag == -3:
                self.assertAlmostEqual(y, -2.95, places=5)
            elif (abs(x) <= 2 and 11.5 <= abs(z) <= 13) or (
                abs(x) <= 1.1 and 13 < z <= 24.6 and y < 2.2
            ):
                # The last straight route turns at Cecropia, where a high
                # crown can overhang the trail. The nest has its own ramp.
                self.assertAlmostEqual(y, min(0, 0.1 * (abs(z) - 13)), places=5)

    def test_skin_and_grip_matrices_match_worker_pose(self):
        doc, read = reference.unpack(reference.PATH)
        nodes = doc["nodes"]
        (skin,) = doc["skins"]
        inverse = read(skin["inverseBindMatrices"])
        grip = next(i for i, n in enumerate(nodes) if n["name"] == "LeafGrip")
        poses = (self.out / "poses.bin").read_bytes()
        self.assertEqual(len(poses), 48 * 28 * 64)
        for clip_no, clip in enumerate(doc["animations"][1:]):
            tracks = {}
            for c in clip["channels"]:
                target = c["target"]
                output = clip["samplers"][c["sampler"]]["output"]
                tracks[target["node"], target["path"]] = read(output)
            for frame in range(24):
                pose = reference.pose(nodes, tracks, frame)
                for j, node in enumerate([*skin["joints"], grip]):
                    p, q = pose[node]
                    if node != grip:
                        p = reference.add(p, reference.rotate(q, inverse[j][12:15]))
                    expected = (
                        *reference.rotate(q, X),
                        0,
                        *reference.rotate(q, Y),
                        0,
                        *reference.rotate(q, Z),
                        0,
                        *p,
                        1,
                    )
                    offset = ((clip_no * 24 + frame) * 28 + j) * 64
                    actual = struct.unpack_from("<16f", poses, offset)
                    self.assertLess(math.dist(actual, expected), 1e-6)
