"""Individual brood must remain closed, grounded and readable at bed scale."""

from math import hypot, isfinite
import unittest

from harvest import cross
from nursery import larva, pupa
from queen import delta


class TestNursery(unittest.TestCase):
    def test_repeatable_closed_surfaces_in_brood_material(self):
        for build, budget in ((larva, 1500), (pupa, 2000)):
            vertices, indices = build()
            self.assertEqual((vertices, indices), build())
            self.assertLessEqual(len(indices), 3 * budget)
            self.assertEqual(set(indices), set(range(len(vertices))))
            for v in vertices:
                self.assertTrue(all(map(isfinite, v)))
                self.assertAlmostEqual(hypot(*v[3:6]), 1)
                self.assertTrue(all(0 <= c <= 1 for c in v[6:9]))
                self.assertEqual(v[9:], (0, 0, -104))
            edges = set()
            for offset in range(0, len(indices), 3):
                i, j, k = indices[offset:offset + 3]
                a, b, c = (vertices[p] for p in (i, j, k))
                face = cross(delta(b[:3], a[:3]), delta(c[:3], a[:3]))
                self.assertGreater(
                    sum(w * (a[d] + b[d] + c[d]) for d, w in enumerate(face, 3)), 0, offset
                )
                for edge in ((i, j), (j, k), (k, i)):
                    self.assertNotIn(edge, edges)
                    edges.add(edge)
            self.assertEqual(edges, {(j, i) for i, j in edges})

    def test_each_stage_sits_on_one_bed(self):
        for build in (larva, pupa):
            vertices, _ = build()
            for axis, radius in ((0, 0.125), (2, 0.18)):
                coords = [v[axis] for v in vertices]
                self.assertAlmostEqual(min(coords), -max(coords))
                self.assertLessEqual(max(coords), radius)
            self.assertEqual(min(v[1] for v in vertices), 0)
            self.assertLess(max(v[1] for v in vertices), 0.16)
            # There must be support on both sides of the horizontal pivot.
            for side in (-1, 1):
                self.assertTrue(any(v[1] < 0.005 and side * v[2] > 0.06 for v in vertices))

    def test_folded_limbs_and_curled_mouth_are_distinct(self):
        grub, _ = larva()
        self.assertTrue(any(v[0] < -0.10 and v[2] > 0.075 and v[7] < 0.03 for v in grub))
        self.assertFalse(any(v[0] < -0.05 and abs(v[2]) < 0.02 for v in grub))
        worker, _ = pupa()
        for side in (-1, 1):
            self.assertTrue(any(side * v[0] > 0.05 and v[2] > 0.10 and v[7] < 0.03 for v in worker))
            self.assertTrue(any(side * v[0] > 0.09 and abs(v[2]) < 0.04 for v in worker))
