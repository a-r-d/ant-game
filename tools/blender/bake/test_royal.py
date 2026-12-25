"""Inspect baked cutaway geometry in the queen and attendants' coordinates."""

import unittest
from math import hypot, isfinite

from chamber import difference
from harvest import cross
from royal import alcove, egg
from test_banks import heights


class TestRoyal(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.room = alcove()

    def test_cutaway_and_egg_pack_with_consistent_winding(self):
        for mesh, bake, marker, budget in (
            (self.room, alcove, -101, 24000),
            (egg(), egg, -104, 200),
        ):
            self.assertEqual(mesh, bake())
            vertices, indices = mesh
            self.assertLessEqual(len(indices), 3 * budget)
            for v in vertices:
                self.assertEqual(len(v), 12)
                self.assertTrue(all(map(isfinite, v)))
                self.assertAlmostEqual(hypot(*v[3:6]), 1)
                self.assertEqual(v[11], marker)
            for i in range(0, len(indices), 3):
                a, b, c = (vertices[k] for k in indices[i : i + 3])
                n = cross(difference(b[:3], a[:3]), difference(c[:3], a[:3]))
                self.assertGreater(
                    sum(n[j] * (a[j + 3] + b[j + 3] + c[j + 3]) for j in range(3)), 0, i
                )

    def test_egg_fits_across_the_jaws(self):
        vertices, _ = egg()
        for i, radius in enumerate((0.093, 0.057, 0.057)):
            self.assertAlmostEqual(min(v[i] for v in vertices), -radius, delta=0.002)
            self.assertAlmostEqual(max(v[i] for v in vertices), radius, delta=0.002)

    def test_floor_and_nursery_access(self):
        vertices, indices = self.room
        triangles = [
            tuple(vertices[k][:3] for k in indices[i : i + 3]) for i in range(0, len(indices), 3)
        ]
        for x, z, clearance in (
            (-1.2, -0.8, 1.2),
            (0.12, -0.28, 1.2),
            (1.3, 0.2, 1.2),
            (-0.55, 1.14, 0.5),
            (-1.7, 1.14, 0.5),
            (-2.25, 0.91, 0.5),
            (-2.48, 0.36, 0.5),
            (-2.48, -0.64, 0.5),
            (-2.48, -1.18, 0.5),
            (-2.48, -3, 0.7),
        ):
            hits = list(heights(triangles, x, z))
            self.assertTrue(any(abs(h) < 0.01 for h in hits), (x, z, hits))
            self.assertFalse(any(0.01 < h < clearance for h in hits), (x, z, hits))
        # The gallery is a low, closed bore through the left wall.
        self.assertTrue(any(0.7 < h < 1.1 for h in heights(triangles, -2.48, -3)))
        self.assertFalse(list(heights(triangles, 2.48, -3)))
