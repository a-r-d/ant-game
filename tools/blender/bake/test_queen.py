"""Contracts shared by the resting queen, her attendants and both vertex shaders."""

from math import dist, hypot, isfinite
import unittest

from harvest import cross
from queen import queen


class TestQueen(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.vertices, cls.indices = queen()

    def test_reproducible_closed_surfaces(self):
        self.assertEqual(queen(), (self.vertices, self.indices))
        self.assertLessEqual(len(self.indices), 21000 * 3)
        self.assertEqual(len(self.indices) % 3, 0)
        self.assertEqual(set(self.indices), set(range(len(self.vertices))))
        for v in self.vertices:
            self.assertEqual(len(v), 12)
            self.assertTrue(all(map(isfinite, v)))
            self.assertAlmostEqual(hypot(*v[3:6]), 1)
            self.assertTrue(all(0 <= value <= 1 for value in v[6:10]))
        edges = set()
        for offset in range(0, len(self.indices), 3):
            i, j, k = self.indices[offset : offset + 3]
            a, b, c = (self.vertices[index] for index in (i, j, k))
            # No face crosses a moving joint or interpolates between materials.
            self.assertEqual(a[10:], b[10:])
            self.assertEqual(a[10:], c[10:])
            ab = tuple(v - u for u, v in zip(a[:3], b[:3]))
            ac = tuple(v - u for u, v in zip(a[:3], c[:3]))
            face = cross(ab, ac)
            self.assertGreater(
                sum(w * (a[d] + b[d] + c[d]) for d, w in enumerate(face, 3)), 0, offset
            )
            for edge in ((i, j), (j, k), (k, i)):
                self.assertNotIn(edge, edges)
                edges.add(edge)
        self.assertEqual(edges, {(j, i) for i, j in edges})

    def test_feet_and_shader_hinges(self):
        self.assertGreaterEqual(min(v[1] for v in self.vertices), 0)
        feet = [v for v in self.vertices if v[1] == 0]
        self.assertEqual({v[11] for v in feet}, {-120})
        for s in (-1, 1):
            planted = [v[2] for v in feet if v[0] * s > 0.3]
            for z in (-1.06, -0.09, 1.25):
                self.assertTrue(any(abs(contact - z) < 0.08 for contact in planted))
        # Each antenna attaches to the corresponding socket on the moving head.
        for tag, s in ((-123, -1), (-124, 1)):
            antenna = [v[:3] for v in self.vertices if v[11] == tag]
            pivot = (s * 0.113, 0.54, 1.042)
            self.assertTrue(all(x * s > 0 for x, y, z in antenna))
            self.assertGreater(max(p[2] for p in antenna), 1.5)
            for part in (tag, -122):
                self.assertLess(
                    min(dist(pivot, v[:3]) for v in self.vertices if v[11] == part), 0.03
                )
        # At maximum pitch the waist and neck stay under the plates.
        for tag, y, z, reach in ((-121, 0.54, -0.25, 0.08), (-122, 0.46, 0.64, 0.04)):
            part = [v[:3] for v in self.vertices if v[11] == tag and v[10] == 0]
            self.assertLess(min(dist(p, (0, y, z)) for p in part), reach)
            self.assertGreater(min(p[1] - 0.065 * abs(p[2] - z) for p in part), 0)

    def test_cuticle_and_bristle_masks(self):
        eyes = [v for v in self.vertices if v[10] == 1]
        self.assertEqual({v[11] for v in eyes}, {-122})
        self.assertLess(min(v[0] for v in eyes), -0.28)
        self.assertGreater(max(v[0] for v in eyes), 0.28)
        for tag in (-120, -121, -122):
            hairs = [v[9] for v in self.vertices if v[10] == 2 and v[11] == tag]
            self.assertIn(0, hairs)
            self.assertIn(1, hairs)
            self.assertTrue(any(0 < u < 1 for u in hairs))
