"""Check the visitor's hinge, pigment coordinates and perch contacts."""

from math import cos, hypot, isfinite, sin
import unittest

from butterfly import BODY, HEIGHT, HINGE, WING, butterfly, perch
from harvest import cross
from queen import delta


def faces(vertices, indices):
    for j in range(0, len(indices), 3):
        yield tuple(vertices[i] for i in indices[j:j + 3])


def flap(v, angle):
    """The two wings rotate in opposite directions about parallel Z axes."""
    if v[11] != WING:
        return v
    side = 1 if v[0] > 0 else -1
    c, s = cos(angle), side * sin(angle)
    x, y = v[0] - side * HINGE, v[1] - HEIGHT
    return (side * HINGE + c * x - s * y, HEIGHT + s * x + c * y, v[2],
            c * v[3] - s * v[4], c * v[4] + s * v[3], *v[5:])


class TestButterfly(unittest.TestCase):
    def check_winding(self, vertices, indices):
        for a, b, c in faces(vertices, indices):
            n = cross(delta(b[:3], a[:3]), delta(c[:3], a[:3]))
            self.assertGreater(sum(n[k] * (a[k+3] + b[k+3] + c[k+3]) for k in range(3)), 0)

    def test_meshes_are_repeatable_and_within_budget(self):
        for generate, limit, tags in ((butterfly, 3500, {WING, BODY}), (perch, 2200, {-2})):
            vertices, indices = generate()
            self.assertEqual((vertices, indices), generate())
            self.assertLess(len(indices), 3 * limit)
            self.assertEqual(len(indices) % 3, 0)
            self.assertEqual(set(indices), set(range(len(vertices))))
            self.assertEqual({v[11] for v in vertices}, tags)
            for v in vertices:
                self.assertEqual(len(v), 12)
                self.assertTrue(all(map(isfinite, v)))
                self.assertAlmostEqual(hypot(*v[3:6]), 1)
            self.check_winding(vertices, indices)

    def test_four_fans_share_two_hinges(self):
        vertices, indices = butterfly()
        wing = [v for v in vertices if v[11] == WING]
        self.assertTrue(2.35 < max(v[0] for v in wing) - min(v[0] for v in wing) < 2.45)
        for side in (-1, 1):
            for start, stop in ((0, .44), (.5, 1)):
                fan = [v for v in wing if v[0] * side > 0 and start <= v[10] <= stop]
                self.assertTrue(all(0 <= v[9] <= 1 and v[4] > .95 for v in fan))
                self.assertEqual([(v[0], v[1]) for v in fan if v[9] == 0], [(HINGE * side, HEIGHT)])
                self.assertTrue(any(v[9] == 1 for v in fan))
        for angle in (-.4, 1.34):
            posed = [flap(v, angle) for v in vertices]
            self.check_winding(posed, indices)
            for v, q in zip(vertices, posed):
                if v[11] == WING:
                    self.assertGreater(v[0] * q[0], 0)
                    self.assertEqual(v[2], q[2])
                    if v[9] == 0:
                        self.assertEqual(v[:3], q[:3])

    def test_four_walking_feet_rest_on_the_landing_cup(self):
        visitor, _ = butterfly()
        self.assertEqual(min(v[1] for v in visitor), 0)
        feet = [(1.58 * v[0], 1.58 * v[2]) for v in visitor if v[1] == 0]
        self.assertEqual(len(set(feet)), 4)
        flower, indices = perch()
        surface = [f for f in faces(flower, indices) if all(v[1] == 3.8 for v in f)]
        for x, z in feet:
            # Points on or inside every directed edge lie on this triangle.
            def inside(face):
                return all((b[2] - a[2]) * (x - a[0]) >= (b[0] - a[0]) * (z - a[2])
                           for a, b in zip(face, face[1:] + face[:1]))

            self.assertTrue(any(map(inside, surface)))
