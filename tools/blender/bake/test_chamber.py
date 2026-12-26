"""Check the cutaway in worker coordinates before packing GPU buffers."""

from collections import defaultdict
from math import floor, hypot, isfinite
import unittest

from annex import annex, store_leaf
from chamber import chamber
from harvest import cross
from test_banks import heights


class TestChamber(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.vertices, cls.indices = chamber()
        cls.cells = defaultdict(list)
        # Bucket the actual triangles so floor probes also catch small clods.
        for i in range(0, len(cls.indices), 3):
            tri = tuple(cls.vertices[j][:3] for j in cls.indices[i : i + 3])
            xs, _, zs = zip(*tri)
            for x in range(floor(min(xs)), floor(max(xs)) + 1):
                for z in range(floor(min(zs)), floor(max(zs)) + 1):
                    cls.cells[x, z].append(tri)

    def test_reproducible_cutaway(self):
        self.assertEqual(chamber(), (self.vertices, self.indices))
        self.assertLessEqual(len(self.vertices), 17000)
        self.assertLessEqual(len(self.indices), 26000 * 3)
        self.assertEqual({v[10] for v in self.vertices}, {0, 1, 2})
        for v in self.vertices:
            self.assertEqual(len(v), 12)
            self.assertTrue(all(map(isfinite, v)))
            self.assertEqual(v[11], -101)
            self.assertAlmostEqual(hypot(*v[3:6]), 1)

    def test_faces_agree_with_normals(self):
        for i in range(0, len(self.indices), 3):
            a, b, c = (self.vertices[k] for k in self.indices[i : i + 3])
            ab = tuple(y - x for x, y in zip(a[:3], b[:3]))
            ac = tuple(y - x for x, y in zip(a[:3], c[:3]))
            n = cross(ab, ac)
            # A collapsed face also fails this strict winding test.
            self.assertGreater(sum(n[j] * (a[j + 3] + b[j + 3] + c[j + 3]) for j in range(3)), 0, i)

    def test_moving_wall_clears_the_floor_behind_the_brood(self):
        # Mirror the shader's Z displacement. A long triangle from the
        # main room can intersect the floor even when its ends are hidden.
        for progress in (0.1, 0.5, 1.0):
            depth = 0.19 + 1.38 * progress
            shift = 0.31 + 1.55 * progress
            bank = [
                (v[0], v[1], v[2] - (shift if v[9] == 2 else 0))
                for v in self.vertices
            ]
            floor = []
            for i in range(0, len(self.indices), 3):
                tri = [bank[j] for j in self.indices[i:i + 3]]
                if max(p[1] for p in tri) < 0.65 and min(p[2] for p in tri) < -1.7:
                    floor.append(tri)
            for x in (3.13, 3.37, 3.53, 3.71, 3.93):
                for t in (0.38, 0.6, 0.83, 0.94):
                    y = max(heights(floor, x, -1.71 - t * depth))
                    self.assertLess(y, 0.14, (x, t, progress))

    def test_open_garden_passage_clears_the_lower_wall(self):
        self.check_bore(3, -1)

    def test_waste_passage_clears_the_lower_wall(self):
        self.check_bore(4, 1)

    def check_bore(self, door, side):
        # The gardener carries a leaf through the passage. Check both the
        # ledge overhead and the ground behind the lip of the tunnel.
        bank = [(v[0], v[1], v[2] - (1.79 if v[9] == door else 0)) for v in self.vertices]
        tris = []
        for i in range(0, len(self.indices), 3):
            triangle = [bank[j] for j in self.indices[i:i + 3]]
            if min(v[2] for v in triangle) < -1.7 and min(v[1] for v in triangle) < 1.1:
                tris.append(triangle)
        for distance in (2.32, 2.13, 2.05, 1.86, 1.74):
            x = side * distance
            for z in (-1.74, -2.12, -2.43, -2.74, -2.98):
                samples = list(heights(tris, x, z))
                self.assertTrue(samples, (x, z))
                for y in samples:
                    self.assertFalse(0.05 < y < 0.89, (x, y, z))

    def test_leaf_store_does_not_displace_the_delivery_road(self):
        # The shader can only recess these five rows beneath the gallery.
        moving = [v for v in self.vertices if v[9] == 1]
        self.assertTrue(moving)
        self.assertEqual(len(moving), 5 * len({v[0] for v in moving}))
        for x, y, z, *attrs in moving:
            self.assertTrue(-4.5 < x < -2.6 and 0 < y < 1.5 and -2.2 < z < -1.7)
            self.assertEqual(attrs[-2], 0)
        # The shelf at y=1.61 runs to x=-4.36. From there it descends
        # linearly to x=-5.46. Check the envelope at every excavation depth.
        vertices, _ = annex()
        for x, y, *_ in vertices:
            self.assertLess(y + 0.28, min(1.61, (1.92 + x) * 1.61 / 1.1))

    def test_store_has_a_flat_sill_and_two_clear_digging_stations(self):
        vertices, indices = annex()
        floor = [
            [vertices[j][:3] for j in indices[i:i + 3]]
            for i in range(0, len(indices), 3)
        ]
        wall = [[(x, z, y) for x, y, z in tri] for tri in floor]
        for x in (-0.6, -0.4, -0.2, 0.2, 0.4, 0.6):
            for y in (0.3, 0.5, 0.7, 0.85, 0.95):
                contact, = heights(wall, x, y)
                self.assertLess(abs(contact + 1), 0.008)
        # Probe each stack's footprint at full depth, including the
        # jitter allowed by Face::stock in ant-client/src/excavation.rs.
        for x in (-0.351, -0.269, 0.269, 0.351):
            for z in (-0.801, -0.719, -0.381, -0.299):
                self.assertEqual(min(heights(floor, x, z / 1.26)), 0)
        scrap, _ = store_leaf()
        bottom = min(v[1] for v in scrap)
        self.assertLess(abs(bottom), 0.001)

    def check_floor(self, x, y, z, clearance):
        hits = list(heights(self.cells[floor(x), floor(z)], x, z))
        self.assertTrue(any(abs(h - y) < 0.02 for h in hits), (x, y, z, hits))
        self.assertFalse(any(y + 0.02 < h < y + clearance for h in hits), (x, y, z, hits))

    def test_gallery_routes(self):
        for mouth, shelf in ((-3.85, 1.61), (3.68, 1.36)):
            sign = -1 if mouth < 0 else 1
            for i in range(21):
                t = i / 20
                self.check_floor(mouth, shelf, -3.6 + 1.42 * t, 0.5)
                self.check_floor(sign * (3.05 + 1.31 * t), shelf, -2.18, 0.5)
                self.check_floor(sign * (4.36 + 1.1 * t), shelf * (1 - t), -2.18, 0.5)
                self.check_floor(sign * 5.46, 0, -2.18 + 0.78 * t, 0.5)

    def test_chamber_keeps_the_working_floor_clear(self):
        for x in range(-20, 21):
            for z in range(-17, 19, 5):
                self.check_floor(x / 4, 0, z / 10, 0.5)
        for x, z, rx, rz, height in (
            (0, -0.64, 2.04, 1.19, 2.52),
            (-3.45, -0.24, 0.95, 0.77, 0.65),
            (3.47, -0.22, 0.95, 0.77, 0.65),
        ):
            for u in range(-5, 6):
                for v in range(-5, 6):
                    if u * u + v * v <= 25:
                        self.check_floor(x + rx * u / 5, 0, z + rz * v / 5, height)
