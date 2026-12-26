"""The Cacao forest uses the same procedural vein atlas as the grove floor."""

import unittest

from banks import Banks
from cacao_grove import understory
from rainforest import buttress, palm


class TestRainforest(unittest.TestCase):
    def test_vein_coordinates_are_continuous_within_each_face(self):
        for layer in (buttress, understory):
            vertices, indices = layer()
            count = 0
            for i in range(0, len(indices), 3):
                face = [vertices[j] for j in indices[i:i + 3]]
                if all(v[10] < 14 for v in face):
                    continue
                count += 1
                # Mixing any stalk or bark vertex into a lamina would
                # sample several unrelated materials across one triangle.
                for v in face:
                    self.assertEqual(v[11], -2)
                    self.assertTrue(0 <= v[9] <= 1 and 14 <= v[10] <= 15)
                a, b, c = (v[9:11] for v in face)
                self.assertGreater((b[0] - a[0]) * (c[1] - a[1]),
                                   (b[1] - a[1]) * (c[0] - a[0]))
            self.assertGreater(count, 0, layer.__name__)

    def test_each_pinna_starts_on_a_rachis_edge(self):
        mesh = Banks()
        palm(mesh, (-3.2, 1.5, 6.1), -.8, 2.75)
        spine = {v[:3] for v in mesh.vertices if v[10] == 0}
        bases = [v[:3] for v in mesh.vertices if v[9:11] == (0, 14.5)]
        tips = [v for v in mesh.vertices if v[9:11] == (1, 14.5)]
        self.assertGreater(len(tips), 0)
        self.assertEqual(len(tips), len(bases))
        self.assertEqual(len(set(bases)), len(bases))
        self.assertTrue(set(bases) <= spine)
