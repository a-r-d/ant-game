"""Probe the waste gallery, buried heap and two ends of the load."""

from math import hypot, isfinite
import unittest

from chamber import difference
from harvest import cross
from midden import hollow, husk, midden
from test_banks import heights


def triangles(mesh):
    vertices, indices = mesh
    return [tuple(vertices[k][:3] for k in indices[i : i + 3]) for i in range(0, len(indices), 3)]


class TestMidden(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.room = hollow()
        cls.pile = midden()
        cls.load = husk()

    def test_materials_and_winding(self):
        for mesh, bake, tags, limit in (
            (self.room, hollow, {-101}, 17000),
            (self.pile, midden, {-105, -106}, 15000),
            (self.load, husk, {-105, -106}, 640),
        ):
            self.assertEqual(mesh, bake())
            vertices, indices = mesh
            self.assertEqual({v[-1] for v in vertices}, tags)
            self.assertLessEqual(len(indices), 3 * limit)
            for v in vertices:
                self.assertEqual(len(v), 12)
                self.assertTrue(all(map(isfinite, v)))
                self.assertAlmostEqual(hypot(*v[3:6]), 1)
                if v[-1] == -106:
                    self.assertTrue(0 <= v[9] <= 1 and 0 <= v[10] <= 1)
            for i in range(0, len(indices), 3):
                a, b, c = (vertices[k] for k in indices[i : i + 3])
                self.assertEqual(a[-1], b[-1])
                self.assertEqual(a[-1], c[-1])
                face = cross(difference(b[:3], a[:3]), difference(c[:3], a[:3]))
                self.assertGreater(
                    sum(face[j] * (a[j + 3] + b[j + 3] + c[j + 3]) for j in range(3)), 0, i
                )

    def test_arch_and_paths(self):
        room = triangles(self.room)
        for x, z in (
            (-2.42, -3.9),
            (-2.74, -3),
            (-2.10, -3),
            (-2.42, -2),
            (-2.42, -1),
            (-2.42, 0),
            (-1.67, 0.75),
            (-0.14, 0.82),
            (0.3, 0.82),
            (1.32, 0.82),
            (0.94, -0.46),
        ):
            hits = list(heights(room, x, z))
            self.assertTrue(any(abs(h) < 0.005 for h in hits), (x, z, hits))
            self.assertFalse(any(0.005 < h < 0.59 for h in hits), (x, z, hits))
        self.assertTrue(any(0.72 < h < 1.15 for h in heights(room, -2.42, -3)))
        self.assertFalse(list(heights(room, 0, -3)))

    def test_transfer_clearance_and_grip(self):
        load = triangles(self.load)
        # The carrier and sorter successively grasp opposite ends of the rib.
        for z in (0, 0.245):
            grip = list(heights(load, 0, z))
            self.assertLess(min(grip), -0.02)
            self.assertGreater(max(grip), 0.02)
        bounds = [(min(axis), max(axis)) for axis in list(zip(*self.load[0]))[:3]]
        for pair, limits in zip(bounds, ((-0.155, 0.155), (-0.04, 0.17), (-0.03, 0.28))):
            for actual, expected in zip(pair, limits):
                self.assertAlmostEqual(actual, expected, delta=0.003)
        pile = triangles(self.pile)
        self.assertLess(min(v[1] for v in self.pile[0]), 0)
        # The arms clear the floor during the transfer. The last push sinks
        # the husk into the low slope on the near side of the heap.
        self.assertFalse(list(heights(pile, 0.3 - 0.94, 0.82 + 0.46)))
        self.assertGreater(max(heights(pile, 1.30 - 0.94, 0.15 + 0.46)), 0.15)
        self.assertLess(max(heights(pile, 1.30 - 0.94, 0.40 + 0.46), default=0), 0.06)
