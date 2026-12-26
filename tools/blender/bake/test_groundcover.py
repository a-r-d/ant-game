"""Checks for the instanced grove floor and its procedural leaf material."""

import unittest
from math import hypot, isfinite

from groundcover import groundcover
from harvest import cross
from terrain import shift


class TestGroundcover(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.vertices, cls.indices = groundcover()

    def test_repeatable_and_within_instance_bounds(self):
        self.assertEqual((self.vertices, self.indices), groundcover())
        self.assertEqual(len(self.indices) % 3, 0)
        self.assertLessEqual(len(self.indices) // 3, 450)
        self.assertEqual(set(self.indices), set(range(len(self.vertices))))
        for v in self.vertices:
            self.assertEqual(len(v), 12)
            self.assertTrue(all(map(isfinite, v)))
            self.assertLessEqual(hypot(v[0], v[2]), 1.5)
            self.assertTrue(-0.2 <= v[1] <= 2.1)
            self.assertAlmostEqual(hypot(*v[3:6]), 1)
            self.assertEqual(v[11], -2)
        self.assertLess(min(v[1] for v in self.vertices), 0)

    def test_folded_blades_and_roll_have_valid_normals_and_uvs(self):
        # A flipped patch or mixed material band can fold stripes over a
        # split margin or project them all the way down a bare petiole.
        for i in range(0, len(self.indices), 3):
            a, b, c = (self.vertices[j] for j in self.indices[i:i + 3])
            face = cross(shift(b, a, -1), shift(c, a, -1))
            shading = [sum(axis) for axis in zip(a[3:6], b[3:6], c[3:6])]
            self.assertGreater(sum(x * y for x, y in zip(face, shading)), 0)
            if a[10] == 0:
                self.assertTrue(all(p[9:11] == (0, 0) for p in (a, b, c)))
                continue
            for p in (a, b, c):
                self.assertTrue(0 <= p[9] <= 1 and 14 <= p[10] <= 15)
            du = (b[9] - a[9]) * (c[10] - a[10])
            dv = (b[10] - a[10]) * (c[9] - a[9])
            self.assertGreater(du - dv, 0)

    def test_separate_blades_run_from_stalk_to_tip(self):
        # Connected components include both sides of each tear. Splitting
        # off the margin should never leave a free-floating strip.
        graph = {}
        for i in range(0, len(self.indices), 3):
            face = self.indices[i:i + 3]
            if self.vertices[face[0]][10]:
                for j in face:
                    graph.setdefault(j, set()).update(face)
        heights = []
        while graph:
            todo = [next(iter(graph))]
            blade = []
            while todo:
                j = todo.pop()
                if j in graph:
                    todo.extend(graph.pop(j))
                    blade.append(self.vertices[j])
            for axis, bounds in ((9, (0, 1)), (10, (14, 15))):
                self.assertEqual((min(p[axis] for p in blade), max(p[axis] for p in blade)), bounds)
            heights.append(max(p[1] for p in blade))
        self.assertEqual(len(heights), 6)
        self.assertGreater(max(heights), 1.75)
        self.assertLess(min(heights), 0.75)
