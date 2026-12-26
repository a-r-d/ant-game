"""The terrain tile is data, including the channel used for organic debris."""

from unittest import TestCase

from loam import SIZE, loam
from wilds import reach


class TestLoam(TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tile = loam()

    def test_packed_linear_channels(self):
        self.assertEqual(len(self.tile), 512 * 512 * 4)
        self.assertEqual(self.tile, loam())
        # A neutral mean for both slopes prevents the most distant mip
        # from tilting the entire clearing. Both debris extremes must exist.
        for channel in range(4):
            values = self.tile[channel::4]
            self.assertLess(min(values), 40)
            self.assertGreater(max(values), 218)
            if channel < 2:
                self.assertLess(abs(sum(values) / len(values) - 127.5), 1)

    def test_rotated_tiles_keep_loam_off_the_raised_grains(self):
        # The 17 by 17 surface is also the ground sampled by web/footing.py.
        # Keep each face entirely within one material band after interpolation.
        vertices, indices = reach()
        for i in range(0, len(indices), 3):
            bands = {vertices[k][10:] for k in indices[i:i+3]}
            self.assertEqual(bands, {(4, -2)} if i < 16 * 16 * 6 else {(0, -2)})

    def test_wrapped_relief_has_no_step_at_the_edges(self):
        # Compare first differences across the seam to ordinary adjacent
        # texels. The last row is a distinct sample from the first.
        def jump(a, b):
            return sum(abs(x - y) for x, y in zip(a, b))

        for channel in range(4):
            plane = self.tile[channel::4]
            for stride, rows in ((SIZE, plane), (1, b"".join(plane[x::SIZE] for x in range(SIZE)))):
                with self.subTest(channel=channel, stride=stride):
                    seam = jump(rows[:SIZE], rows[-SIZE:])
                    typical = jump(rows[SIZE:], rows[:-SIZE]) / (SIZE - 1)
                    self.assertGreater(seam, 0)
                    self.assertLess(seam, 1.55 * typical)
