"""Verify both lanes of the long foraging trail against the baked scenery."""

import unittest

from banks import Banks


class TestBanks(unittest.TestCase):
    def test_long_fork_is_level_and_unobstructed(self):
        vertices, indices = Banks().build()
        touched = False
        for i in range(0, len(indices), 3):
            triangle = [vertices[j][:3] for j in indices[i : i + 3]]
            # Once clear of the log the trail bends in ant-client::walker.
            # Include the entire width of both lanes and the workers' feet.
            if max(p[2] for p in triangle) <= 13 or min(p[2] for p in triangle) > 36.6:
                continue
            offsets = [x - 0.64 * (z - 12) for x, _, z in triangle]
            if min(offsets) < 1 and max(offsets) > -1:
                touched = True
                self.assertTrue(all(y == 0 for x, y, z in triangle), triangle)
        self.assertTrue(touched, "The bank mesh is missing the long trail")
