"""Probe both excavation states and the contact points in annex.rs."""

from collections import Counter
from math import hypot
import unittest

from chamber import difference
from harvest import cross
from test_banks import heights
from vault import mycelium, vault


def triangles(mesh, bank=0, toward_wall=False):
    """Apply the shader's signed offset, optionally aiming rays along Z."""
    vertices, indices = mesh
    points = []
    for v in vertices:
        x, y, z = v[:3]
        z -= v[9] * bank
        points.append((x, z, y) if toward_wall else (x, y, z))
    for i in range(0, len(indices), 3):
        yield tuple(points[j] for j in indices[i:i + 3])


class TestVault(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.room = vault()
        cls.comb = mycelium()

    def test_cutaway_and_comb_wind_correctly(self):
        for mesh, budget in ((self.room, 22000), (self.comb, 24000)):
            vertices, indices = mesh
            self.assertLess(len(indices), budget * 3)
            self.assertEqual(set(indices), set(range(len(vertices))))
            self.assertTrue(all(0 <= ch <= 1 for v in vertices for ch in v[6:9]))
            # Each wall face varies linearly with the remaining Z offset.
            for left in ((0, 1) if mesh is self.room else (0,)):
                for i, (a, b, c) in enumerate(triangles(mesh, left)):
                    face = cross(difference(b, a), difference(c, a))
                    self.assertGreater(hypot(*face), 1e-9)
                    normals = [vertices[j][3:6] for j in indices[3*i:3*i+3]]
                    self.assertGreater(sum(t * sum(ns) for t, ns in zip(face, zip(*normals))), 0)

    def test_diggers_have_a_sealed_rear_wall_at_every_stage(self):
        for bank in (1, 0.57, 0):
            wall = list(triangles(self.room, bank, toward_wall=True))
            depth = -2.06 + 1.98 * bank
            for x in (-0.24, 0.15, 0.55, 0.95, 1.34):
                for y in (0.24, 0.57, 0.89, 1.08):
                    hits = list(heights(wall, x, y))
                    self.assertAlmostEqual(max(hits), depth, delta=0.007, msg=(x, y, hits))

    def test_left_arch_stays_open_and_the_working_floor_is_clear(self):
        for bank in (1, 0):
            floor = list(triangles(self.room, bank))
            for x, z, clearance in (
                (-2.36, -2.45, 0.96), (-2.36, -1.5, 0.96), (-2.36, 0.23, 0.85),
                (-2.26, 0.79, 0.74), (-1.92, 1.13, 0.74), (-1.33, 1.23, 0.74),
                (-0.82, 1.23, 0.74), (0.55, 0.57, 0.74), (-0.53, 0.33, 0.43),
                (1.63, 0.33, 0.43),
            ):
                hits = list(heights(floor, x, z))
                self.assertIn(0, hits)
                self.assertFalse(any(0.01 < h < clearance for h in hits), (x, z, hits))
            self.assertTrue(any(1 < h < 1.3 for h in heights(floor, -2.36, -2.45)))
            for x in (-0.23, 0.55, 1.32):
                self.assertEqual(any(abs(h) < 0.01 for h in heights(floor, x, -1.56)), bank == 0)

    def test_comb_is_grounded_closed_and_reachable_by_the_gardener(self):
        vertices, indices = self.comb
        for k, lo, hi in ((0, -1.24, 1.24), (1, 0, 1.57), (2, -0.94, 0.94)):
            self.assertAlmostEqual(min(v[k] for v in vertices), lo)
            self.assertAlmostEqual(max(v[k] for v in vertices), hi)
        self.assertGreater(sum(v[1] < 0.021 for v in vertices), 180)
        edges = Counter()
        for i in range(0, len(indices), 3):
            a, b, c = indices[i:i + 3]
            if vertices[a][10] == 0:
                edges.update(tuple(sorted(pair)) for pair in ((a, b), (b, c), (c, a)))
        self.assertTrue(edges)
        self.assertTrue(set(edges.values()) <= {2, 4})

        # Scale about the front lip. The three sizes of severed cuttings
        # go into adjacent sections of the same compacted shelf.
        surface = list(triangles(self.comb, toward_wall=True))
        for scale in (0.45, 0.6, 0.75, 1):
            for x in (0.24, 0.42, 0.59):
                hits = heights(surface, (x - 0.55) / scale, 0.11 / scale)
                z = 0.18 + (max(hits) - 0.94) * scale
                self.assertGreater(z, 0.07, (x, scale))
