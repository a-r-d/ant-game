"""Check the midge mesh, wing hinges, and contact on the actual blossom."""

import unittest
from math import hypot, isfinite

from beetle import delta
from blossom import blossom
from harvest import cross
from midge import midge


def on_pad(p, triangles):
    """The sepal faces -Z. Check the barycentric coordinates in its plane."""
    for a, b, c in triangles:
        v, w, q = delta(b, a), delta(c, a), delta(p, a)
        det = cross(v, w)[2]
        if abs(det) < 1e-10:
            continue
        s = cross(q, w)[2] / det
        t = cross(v, q)[2] / det
        if min(s, t, 1 - s - t) >= -1e-7:
            return True
    return False


class TestMidge(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.vertices, cls.indices = midge()

    def test_mesh_and_motion_regions(self):
        self.assertEqual((self.vertices, self.indices), midge())
        self.assertLess(len(self.indices), 2500 * 3)
        self.assertEqual(set(self.indices), set(range(len(self.vertices))))
        for v in self.vertices:
            self.assertTrue(all(map(isfinite, v)))
            self.assertAlmostEqual(hypot(*v[3:6]), 1)
            self.assertIn(v[11], (-117, -118))
            self.assertTrue(0 <= v[9] <= 1)
            if v[11] == -117:
                self.assertIn(v[10], (0, 1, 2))
        for i in range(0, len(self.indices), 3):
            a, b, c = (self.vertices[j] for j in self.indices[i:i + 3])
            self.assertEqual(a[11], b[11])
            self.assertEqual(a[11], c[11])
            face = cross(delta(b, a), delta(c, a))
            smooth = tuple(sum(n) for n in zip(a[3:6], b[3:6], c[3:6]))
            self.assertGreater(sum(x * y for x, y in zip(face, smooth)), 0)
            if a[11] == -118:
                self.assertTrue(a[0] * b[0] > 0 and a[0] * c[0] > 0)
        for side in (-1, 1):
            wing = [v for v in self.vertices if v[11] == -118 and v[0] * side > 0]
            for axis in (9, 10):
                self.assertEqual((min(v[axis] for v in wing), max(v[axis] for v in wing)), (0, 1))
            for x, y, z, *_ in (v for v in wing if v[9] == 0):
                self.assertLess(hypot(x - side * 0.075, y - 0.37, z - 0.09), 0.03)

    def test_six_feet_and_mouthparts_reach_the_sepal(self):
        vertices, indices = blossom()
        pad = []
        for i in range(0, len(indices), 3):
            face = [vertices[j] for j in indices[i:i + 3]]
            if all(abs(v[2] + 0.303) < 1e-6 for v in face):
                pad.append(face)
        # Map the tips into flower space at full extension. Try all four
        # extremes of the tiny, seeded landing displacement from midge.rs.
        body = [v for v in self.vertices if v[11] == -117]
        tips = []
        for side in (-1, 1):
            for z in (-0.412, -0.027, 0.405):
                leg = [v for v in body if side * v[0] > 0 and v[10] == 0 and abs(v[2] - z) < 0.05]
                tips.append(min(leg, key=lambda v: v[1]))
        tips.append(min((v for v in body if v[10] == 2), key=lambda v: v[1] - v[9] * 0.051))
        for v in tips:
            self.assertLess(abs((v[1] - v[9] * 0.051) * 0.064), 0.00012)
            for dx in (-0.0015, 0.0015):
                for dy in (-0.001, 0.001):
                    p = (-2.078 + dx - v[2] * 0.064, 2.655 + dy + v[0] * 0.064, -0.303)
                    self.assertTrue(on_pad(p, pad))
