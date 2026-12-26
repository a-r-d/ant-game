"""Verify folded foliage and its procedural vein coordinates."""

import unittest

from banks import Banks
from cacao_grove import understory
from rainforest import buttress, palm


class TestRainforest(unittest.TestCase):
    def test_vein_coordinates_are_continuous_within_each_face(self):
        for layer in (buttress, understory):
            vertices, indices = layer()
            found = set()
            for i in range(0, len(indices), 3):
                face = [vertices[j] for j in indices[i:i + 3]]
                if all(v[10] < 14 for v in face):
                    continue
                band = int(min(v[10] for v in face))
                found.add(band)
                # Mixing any stalk or bark vertex into a lamina would
                # sample several unrelated materials across one triangle.
                for v in face:
                    self.assertEqual(v[11], -2)
                    self.assertTrue(0 <= v[9] <= 1 and band <= v[10] <= band + 1)
                a, b, c = (v[9:11] for v in face)
                self.assertGreater((b[0] - a[0]) * (c[1] - a[1]),
                                   (b[1] - a[1]) * (c[0] - a[0]))
            self.assertEqual(found, {14, 44, 46}, layer.__name__)

    def test_only_green_bromeliad_blades_carry_veins(self):
        mesh = Banks()
        root = (3, -.45, -18)
        mesh.rosette(root, 2.8, bloom=True)
        blades = [v for v in mesh.vertices if v[7] > v[6]]
        bracts = [v for v in mesh.vertices if v[7] <= v[6]]
        self.assertTrue(bracts)
        self.assertTrue(all(v[9:11] == (0, 0) for v in bracts))
        self.assertTrue(all(44 <= v[10] <= 45 for v in blades))
        self.assertEqual(sum(v[9:11] == (1, 44.5) for v in blades), 10)
        self.assertEqual([v[:3] for v in blades if v[9:11] == (0, 44.5)], [root] * 10)


    def test_each_pinna_starts_on_a_rachis_edge(self):
        mesh = Banks()
        palm(mesh, (-3.2, 1.5, 6.1), -.8, 2.75)
        spine = {v[:3] for v in mesh.vertices if v[10] == 0}
        bases = [v[:3] for v in mesh.vertices if v[9:11] == (0, 46.5)]
        tips = [v for v in mesh.vertices if v[9:11] == (1, 46.5)]
        self.assertGreater(len(tips), 0)
        self.assertEqual(len(tips), len(bases))
        self.assertEqual(len(set(bases)), len(bases))
        self.assertTrue(set(bases) <= spine)
