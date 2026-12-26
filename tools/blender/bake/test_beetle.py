"""Validate the beetle's material regions and the planted claw tracks."""

import unittest
from math import hypot, isfinite
from pathlib import Path
from tempfile import TemporaryDirectory

import bake
from beetle import beetle, delta, unit
from harvest import cross


def dot(a, b):
    return sum(x * y for x, y in zip(a, b))


def shoulder():
    # Project the nearby triangles into the frame surveyed in beetle.rs.
    # The ordinary height map stops at X = -1.8, above this patch of bark.
    center = (-2.1366, -0.5614, -4.2706)
    up = unit((-0.8729, 0.4868, -0.0333))
    right = unit(cross(up, (0.0944, 0.2353, 0.9673)))
    axes = right, up, cross(right, up)
    glb = bake.Glb(bake.ROOT / "assets/crossing/crossing.glb")
    with TemporaryDirectory() as folder:
        packed, indices = bake.bake_mesh("twig", glb, Path(folder))
    vertices = list(bake.VERTEX.iter_unpack(packed))
    for i in range(0, len(indices), 3):
        a = vertices[indices[i]]
        if a[-1] == -5 and abs(a[2] - center[2]) < 1 and abs(a[0] - center[0]) < 0.7:
            yield [
                tuple(dot(delta(vertices[j], center), axis) for axis in axes)
                for j in indices[i:i + 3]
            ]


def bark(triangles, x, z):
    for a, b, c in triangles:
        u, v = delta(b, a), delta(c, a)
        det = u[0] * v[2] - u[2] * v[0]
        if abs(det) < 1e-9:
            continue
        dx, dz = x - a[0], z - a[2]
        s = (dx * v[2] - dz * v[0]) / det
        t = (u[0] * dz - u[2] * dx) / det
        if min(s, t, 1 - s - t) >= -1e-6:
            return a[1] + s * u[1] + t * v[1]
    raise AssertionError("Missing shoulder under the claw")


class TestBeetle(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.vertices, cls.indices = beetle()

    def test_deterministic_mesh_and_material_regions(self):
        self.assertEqual((self.vertices, self.indices), beetle())
        self.assertLess(len(self.indices), 3000 * 3)
        self.assertEqual(set(self.indices), set(range(len(self.vertices))))
        for v in self.vertices:
            self.assertTrue(all(map(isfinite, v)))
            self.assertEqual(v[11], -113)
            self.assertAlmostEqual(hypot(*v[3:6]), 1)
            self.assertTrue(0 <= v[9] <= 1)
        for i in range(0, len(self.indices), 3):
            a, b, c = (self.vertices[j] for j in self.indices[i:i + 3])
            face = cross(delta(b, a), delta(c, a))
            smooth = tuple(sum(n) for n in zip(a[3:6], b[3:6], c[3:6]))
            self.assertGreater(dot(face, smooth), 0)
            if 0 <= a[10] <= 1:
                self.assertTrue(all(0 <= v[10] <= 1 and a[0] * v[0] > 0 for v in (b, c)))
            else:
                self.assertIn(a[10], (-3, -2, -1, 2, 3, 4))
                self.assertEqual(a[10], b[10])
                self.assertEqual(a[10], c[10])

    def test_every_planted_claw_reaches_the_bark(self):
        triangles = list(shoulder())
        for side in (-1, 1):
            feet = [v for v in self.vertices if v[10] in (-1, -2) and v[9] == 1 and v[0] * side > 0]
            for z in (-0.54, 0.08, 0.53):
                foot = [v for v in feet if abs(v[2] - z) < 0.12]
                tripod = 1 if (side < 0) == (z == 0.08) else -1
                self.assertEqual({v[10] for v in foot}, {-1 if tripod > 0 else -2})
                claw = min(foot, key=lambda v: v[1])
                for i in range(9):
                    offset = (i * 0.5 - 2 + tripod * (-1) ** i * 0.25) * 0.0975
                    y = bark(triangles, claw[0] * 0.56, claw[2] * 0.56 + offset)
                    self.assertLess(abs(claw[1] * 0.56 - y), 0.015)
