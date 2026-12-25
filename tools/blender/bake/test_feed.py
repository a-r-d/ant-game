"""The gardener separates one folded cutting along two shared boundaries."""

from collections import Counter
from math import hypot, isfinite
import unittest

from feed import COLUMNS, flake, ration, tip
from harvest import cross


class TestFeed(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pieces = [build() for build in (ration, flake, tip)]

    def test_skin_and_exposed_edges_close_each_piece(self):
        for (vertices, indices), build in zip(self.pieces, (ration, flake, tip)):
            self.assertEqual((vertices, indices), build())
            self.assertLess(len(indices), 3 * 1200)
            for v in vertices:
                self.assertEqual(len(v), 12)
                self.assertTrue(all(map(isfinite, v)))
                self.assertEqual(v[-1], -107)
                self.assertAlmostEqual(hypot(*v[3:6]), 1)
                self.assertTrue(all(0 <= x <= 1 for x in v[6:11]))
                self.assertAlmostEqual(v[9], v[2] / 0.62)
            edges = Counter()
            for j in range(0, len(indices), 3):
                a, b, c = (vertices[k] for k in indices[j : j + 3])
                ab = tuple(b[i] - a[i] for i in range(3))
                ac = tuple(c[i] - a[i] for i in range(3))
                n = cross(ab, ac)
                self.assertGreater(sum(x * (a[i] + b[i] + c[i]) for i, x in enumerate(n, 3)), 0)
                for start, end in ((a, b), (b, c), (c, a)):
                    edges[start[:3], end[:3]] += 1
            # Vertices split at the torn rim to shade its edge separately.
            # Compare positions so even those edges have an exact return.
            for (a, b), count in edges.items():
                self.assertEqual(count, 1)
                self.assertEqual(edges[b, a], 1)

    def test_assembled_cutting_has_two_continuous_seams(self):
        skins = [{v for v in vertices if v[4]} for vertices, _ in self.pieces]
        self.assertFalse(skins[0] & skins[2])
        for left, right in zip(skins, skins[1:]):
            # Full records match, including UVs, color and normal on both skins.
            seam = left & right
            self.assertEqual(len(seam), 2 * len(COLUMNS))
            heights = [v[2] for v in seam]
            self.assertGreater(max(heights) - min(heights), 0.04)
            self.assertEqual(len({v[:3] for v in left} & {v[:3] for v in right}), len(seam))

    def test_grips_and_ground_clearance(self):
        for (vertices, _), lo, hi in zip(self.pieces, (0, 0.27, 0.45), (0.27, 0.45, 0.62)):
            for z in (lo, hi):
                heights = {v[1] for v in vertices if v[0] == 0 and v[2] == z}
                self.assertEqual(heights, {-0.012, 0.012})
            for x, y, z, *_ in vertices:
                self.assertTrue(-0.2 <= x <= 0.2)
                self.assertTrue(-0.014 <= y <= 0.036)
                self.assertTrue(0 <= z <= 0.62)
