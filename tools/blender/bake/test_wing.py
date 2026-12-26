"""Check the connected nursery bore independently of camera framing."""

from math import isclose
import unittest
from wing import wing


class NurseryWing(unittest.TestCase):
    def test_repeatable_bore_below_the_shelf(self):
        vertices, faces = wing()
        self.assertEqual((vertices, faces), wing())
        self.assertLess(max(faces), len(vertices))
        self.assertEqual(len(faces) % 3, 0)
        self.assertGreater(len(faces), 3600)
        self.assertTrue(all(v[-1] == -109 for v in vertices))
        self.assertTrue(all(isclose(sum(a * a for a in v[3:6]), 1.0, abs_tol=1e-5) for v in vertices))
        self.assertLess(max(v[1] for v in vertices) + 0.14, 1.36)
        for row in range(2, 10):
            ring = vertices[64 * row : 64 * (row + 1)]
            self.assertTrue(any(abs(v[0]) < 0.14 and v[1] == 0 for v in ring))
            self.assertGreater(max(v[1] for v in ring), 0.84)

    def test_sill_advances_into_the_room_without_overlapping_floor_strips(self):
        vertices, _ = wing()
        for column in range(45, 52):
            rows = [vertices[64 * i + column] for i in range(7)]
            self.assertTrue(all(a[2] > b[2] for a, b in zip(rows, rows[1:])))
            self.assertLess(rows[0][1], 0)
            self.assertLess(rows[1][1], 0)
            self.assertEqual(rows[2][1], 0)
