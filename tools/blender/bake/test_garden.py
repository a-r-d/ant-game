"""Geometry contracts for the three scalable stores in the underground view."""

from collections import Counter
from math import hypot, isfinite
import unittest

from garden import brood, cache, garden
from harvest import cross


class TestGarden(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.meshes = {build: build() for build in (garden, cache, brood)}

    def test_grounded_bounds_and_materials(self):
        # Each instance grows about its own attachment to the chamber floor.
        for build, tag, radius, height, depth in (
            (garden, -102, 2.04, 2.52, 1.19),
            (cache, -103, 0.95, 0.65, 0.77),
            (brood, -104, 0.95, 0.65, 0.77),
        ):
            vertices, _ = self.meshes[build]
            self.assertEqual({v[11] for v in vertices}, {tag})
            for axis, lo, hi in ((0, -radius, radius), (1, 0, height), (2, -depth, depth)):
                self.assertAlmostEqual(min(v[axis] for v in vertices), lo)
                self.assertAlmostEqual(max(v[axis] for v in vertices), hi)
            self.assertGreater(sum(v[1] < 0.03 for v in vertices), 100)
        comb, _ = self.meshes[garden]
        self.assertEqual({v[10] for v in comb}, {0, 1, 2, 3})
        self.assertEqual({v[9] for v in comb if v[10] == 2}, {0, 1})
        self.assertEqual({v[9] for v in comb if v[10] == 3}, {1})
        self.assertEqual({v[10] for v in self.meshes[brood][0]}, {0, 1})

    def test_normals_winding_and_budget(self):
        self.assertLess(sum(len(i) for _, i in self.meshes.values()), 45000 * 3)
        for build, (vertices, indices) in self.meshes.items():
            with self.subTest(build=build.__name__):
                for v in vertices:
                    self.assertEqual(len(v), 12)
                    self.assertTrue(all(map(isfinite, v)))
                    self.assertAlmostEqual(hypot(*v[3:6]), 1)
                    self.assertTrue(all(0 <= ch <= 1 for ch in v[6:9]))
                self.assertEqual(len(indices) % 3, 0)
                self.assertEqual(set(indices), set(range(len(vertices))))
                for i in range(0, len(indices), 3):
                    a, b, c = (vertices[j] for j in indices[i : i + 3])
                    ab = tuple(b[d] - a[d] for d in range(3))
                    ac = tuple(c[d] - a[d] for d in range(3))
                    face = cross(ab, ac)
                    self.assertGreater(hypot(*face), 1e-8)
                    self.assertGreater(
                        sum(w * (a[d] + b[d] + c[d]) for d, w in enumerate(face, 3)), 0
                    )

    def test_comb_has_no_open_seams(self):
        vertices, indices = self.meshes[garden]
        edges = Counter()
        for i in range(0, len(indices), 3):
            a, b, c = indices[i : i + 3]
            if vertices[a][10] == 0:
                edges.update(tuple(sorted(e)) for e in ((a, b), (b, c), (c, a)))
        # At a saddle, two opposing folds can share an edge.
        self.assertTrue(edges)
        self.assertTrue(set(edges.values()) <= {2, 4})
