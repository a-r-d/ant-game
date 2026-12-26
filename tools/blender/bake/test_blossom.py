"""Cacao blossom attachment, material and inspection mesh contracts."""

from math import hypot, isfinite
from struct import Struct
import unittest

from banks import Banks
from blossom import BLOOMS, PETAL, PROXY, blossom, proxy
from harvest import cross
from queen import delta


class TestBlossom(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        vertices, cls.indices = blossom()
        vertex = Struct("<12f")
        cls.vertices = [vertex.unpack(vertex.pack(*v)) for v in vertices]

    def test_oriented_geometry_and_materials(self):
        self.assertLess(len(self.indices) // 3, 6000)
        self.assertEqual(set(self.indices), set(range(len(self.vertices))))
        self.assertEqual({v[-1] for v in self.vertices}, {-2, PETAL})
        for v in self.vertices:
            self.assertTrue(all(map(isfinite, v)))
            self.assertAlmostEqual(hypot(*v[3:6]), 1, places=5)
        for i in range(0, len(self.indices), 3):
            a, b, c = [self.vertices[k] for k in self.indices[i:i+3]]
            self.assertEqual(a[-1], b[-1])
            self.assertEqual(a[-1], c[-1])
            n = cross(delta(b[:3], a[:3]), delta(c[:3], a[:3]))
            self.assertGreater(sum(n[j] * (a[j+3] + b[j+3] + c[j+3]) for j in range(3)), 0)

    def test_five_hoods_and_five_sepals_per_flower(self):
        for band in (0, 2):
            # Follow connected surfaces. A bridge to a neighbouring petal
            # would interpolate a broad stripe across the gap between them.
            graph = {}
            for i in range(0, len(self.indices), 3):
                tri = self.indices[i:i+3]
                a, b, c = (self.vertices[k] for k in tri)
                if a[-1] != PETAL or not band <= a[10] <= band + 1:
                    continue
                for k in tri:
                    self.assertTrue(band <= self.vertices[k][10] <= band + 1)
                    graph.setdefault(k, set()).update(tri)
                self.assertGreater((b[9] - a[9]) * (c[10] - a[10]),
                                   (b[10] - a[10]) * (c[9] - a[9]))
            count = 0
            while graph:
                roots = [next(iter(graph))]
                us = []
                while roots:
                    k = roots.pop()
                    if k in graph:
                        roots.extend(graph.pop(k))
                        us.append(self.vertices[k][9])
                self.assertEqual((min(us), max(us)), (0, 1))
                count += 1
            self.assertEqual(count, 5 * len(BLOOMS))

    def test_proxy_leaves_the_tree_random_stream_alone(self):
        mesh = Banks()
        before = mesh.rng.getstate()
        proxy(mesh)
        self.assertEqual(before, mesh.rng.getstate())
        self.assertLessEqual(len(mesh.vertices), 260)
        self.assertTrue(all(v[-1] == PROXY for v in mesh.vertices))
        for center, *_ in BLOOMS:
            self.assertEqual(sum(v[:3] == center for v in mesh.vertices), 5)

    def test_dew_rims_are_seated_in_the_sepals(self):
        sepals = []
        for i in range(0, len(self.indices), 3):
            tri = [self.vertices[k][:3] for k in self.indices[i:i + 3]]
            v = self.vertices[self.indices[i]]
            if v[11] == PETAL and v[10] <= 1:
                sepals.append(tri)

        def seated(p):
            # The flower faces -Z. Cast back from a contact point into
            # the sepal, allowing for the small lip sunk into its surface.
            for a, b, c in sepals:
                u, v, w = delta(b, a), delta(c, a), delta(p, a)
                area = cross(u, v)[2]
                if abs(area) < 1e-10:
                    continue
                s, t = cross(w, v)[2] / area, cross(u, w)[2] / area
                if min(s, t, 1 - s - t) >= 0 and 0 <= w[2] - s*u[2] - t*v[2] < .002:
                    return True
            return False

        rims = [v[:3] for v in self.vertices if v[10] == 8 and v[9] < 0]
        self.assertTrue(rims)
        for p in rims:
            self.assertTrue(seated(p))
