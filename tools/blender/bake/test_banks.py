"""Probe the baked terrain at the actual routes in ant-client::walker."""

import unittest

from banks import Banks
from harvest import ROOTS


def heights(triangles, x, z):
    """Intersect a vertical ray with every triangle above or below this point."""
    for a, b, c in triangles:
        if not min(a[0], b[0], c[0]) <= x <= max(a[0], b[0], c[0]):
            continue
        ax, ay, az = a
        bx, by, bz = b
        cx, cy, cz = c
        det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz)
        if abs(det) < 1e-10:
            continue
        u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / det
        v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / det
        w = 1 - u - v
        if min(u, v, w) >= -1e-8:
            yield ay * u + by * v + cy * w


def sway_limits(vertex):
    """Bound the full two-sine gust in scene.vert and scene.wgsl."""
    x, y, z = vertex[:3]
    if vertex[10] >= 0:
        return [(x, y, z)]
    reach = (0.0031 + 0.0011) * (y - 0.8)
    return [(x + 6 * s, y, z + 2.5 * s) for s in (-reach, reach)]


class TestEpiphytes(unittest.TestCase):
    def test_macro_refinement_keeps_the_crossing_intact(self):
        from pathlib import Path
        from tempfile import TemporaryDirectory

        import bake
        from epiphytes import refine
        from harvest import cross

        glb = bake.Glb(bake.ROOT / "assets/crossing/crossing.glb")
        with TemporaryDirectory() as folder:
            packed, faces = bake.bake_mesh("twig", glb, Path(folder))
        original = list(bake.VERTEX.iter_unpack(packed))
        vertices = original.copy()
        refined = refine(vertices, faces)
        self.assertGreater(len(vertices), len(original))
        self.assertLess(len(refined) // 3, 80000)
        for i, v in enumerate(original):
            if v[-1] == -5:
                self.assertEqual(vertices[i], v)
        # No folded or degenerate triangles on a reprofiled blade or cup.
        for i in range(0, len(refined), 3):
            triangle = refined[i : i + 3]
            if max(triangle) < len(original):
                continue
            a, b, c = (vertices[j] for j in triangle)
            ab = tuple(x - y for x, y in zip(b[:3], a[:3]))
            ac = tuple(x - y for x, y in zip(c[:3], a[:3]))
            face = cross(ab, ac)
            summed = [sum(axis) for axis in zip(a[3:6], b[3:6], c[3:6])]
            self.assertGreater(sum(x * y for x, y in zip(face, summed)), 0)


class TestBanks(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        bank = Banks()
        vertices, indices = bank.build()
        cls.soil = bank.soil
        cls.vertices = vertices
        points = [v[:3] for v in vertices]
        cls.triangles = [
            tuple(points[j] for j in indices[i : i + 3]) for i in range(0, len(indices), 3)
        ]
        limits = [sway_limits(v) for v in vertices]
        cls.swept = [
            [p for j in indices[i : i + 3] for p in limits[j]] for i in range(0, len(indices), 3)
        ]

    def test_litter_uses_the_soil_beneath_the_mound_and_plants(self):
        # The soil sampler must follow the excavation but exclude water,
        # vegetation, rocks and the leaf litter it is used to position.
        self.assertAlmostEqual(self.soil.at(0, -15.4)[1], -0.51)
        self.assertGreater(self.soil.at(-1.3, -15.4)[1], 0.25)
        for x, z in ROOTS:
            ground = self.soil.at(x, z)[1]
            hits = list(heights(self.triangles, x, z))
            self.assertLess(min(abs(h - ground) for h in hits), 1e-8)
            self.assertGreater(max(hits), ground + 0.1)
        with self.assertRaises(ValueError):
            self.soil.at(0, 0)

    def test_raised_root_and_direct_trail_share_both_junctions(self):
        from collections import defaultdict
        from math import floor, hypot, pi, sin

        from glade import glade

        vertices, indices = glade(self.vertices)
        cells = defaultdict(list)
        surface = [v for v in vertices if v[10] == 10]
        self.assertGreater(len(surface), 100)
        for v in surface:
            self.assertEqual(v[1], 0.061)
            self.assertTrue(0 <= v[9] <= 1)
        self.assertGreater(sum(v[10] == 9 for v in vertices), 1000)
        crossing = [
            tuple(vertices[j][:3] for j in indices[i:i + 3])
            for i in range(0, len(indices), 3)
        ]
        for tri in self.triangles + crossing:
            xs, _, zs = zip(*tri)
            if max(zs) < 38 or min(zs) > 49 or max(xs) < 8 or min(xs) > 16:
                continue
            for x in range(floor(min(xs)), floor(max(xs)) + 1):
                for z in range(floor(min(zs)), floor(max(zs)) + 1):
                    cells[x, z].append(tri)

        # Reproduce the Rust path, independent of the mesh sampler. At
        # high playback speeds a single step can straddle a join. Test
        # the continuous surface between rows as well as the vertices.
        length = 0
        last = (0, 0)
        for j in range(441):
            z = 38 + j / 40
            a = sin(pi * (z - 38) / 11) ** 2
            dx, h = 4.45 * a, 1.06 * max(0, (a - 0.56) / 0.44) ** 2
            if j:
                length += hypot(dx - last[0], h - last[1], 1 / 40)
            last = dx, h
            for offset, y, tolerance in ((dx, h, 0.005), (0, 0, 0.001)):
                for lane in (-0.62, 0.62):
                    # Extended front legs spread across more X on a bend.
                    outer = 1.17 + 0.32 * min(1, max(0, abs(z - 43.5) - 0.2) * 0.55) ** 1.5
                    reach = (outer - 0.62) if offset else 0.43
                    for foot in (-reach, -0.33, 0, reach):
                        x = 9.6 + offset + lane + foot
                        hits = list(heights(cells[floor(x), floor(z)], x, z))
                        self.assertTrue(hits, (x, z))
                        self.assertLess(abs(max(hits) - y), tolerance, (x, y, z, hits))
        self.assertAlmostEqual(length, 15, delta=0.004)

    def test_heliconia_joins_the_bank_and_leaves_both_cut_edges_clear(self):
        from collections import defaultdict
        import json
        from math import ceil, dist, floor

        from glade import glade
        from trails import CROSSING, masks, PIXELS, WIDTH

        vertices, indices = glade(self.vertices)
        edge = {v[:9] for v in self.vertices if v[2] == 38 and v[10] == 4}
        self.assertTrue(edge)
        self.assertEqual(edge, {v[:9] for v in vertices if v[2] == 38 and v[10] == 5})
        cells = defaultdict(list)
        triangles = [
            tuple(vertices[j][:3] for j in indices[i:i+3]) for i in range(0, len(indices), 3)
        ]
        for tri in self.triangles + triangles:
            xs, _, zs = zip(*tri)
            if max(zs) < 23 or min(zs) > 54:
                continue
            for x in range(floor(min(xs)), floor(max(xs)) + 1):
                for z in range(floor(min(zs)), floor(max(zs)) + 1):
                    cells[x, z].append(tri)

        # Probe the measured route at half-body intervals and both shoulders.
        # Clipping into either mesh, a missing floor or stale masks all fail.
        near, far = masks(), masks(glade=True)
        paths = json.loads((CROSSING / "approaches.route.json").read_text())["Heliconia"]
        self.assertEqual(len(paths), 5)
        for section, path in enumerate(paths):
            for p, q in zip(path, path[1:]):
                steps = ceil(2 * dist(p, q))
                for i in range(steps + 1):
                    x, z = (a + (b - a) * i / steps for a, b in zip(p, q))
                    if z < 23:
                        continue
                    texture, y = (near, z + 18) if z < 38 else (far, z - 10)
                    index = floor(y * PIXELS) * WIDTH + floor((x + 8) * PIXELS)
                    self.assertGreaterEqual(texture[3 * index], 88 if section == 4 else 250)
                    for u in (x - 0.32, x, x + 0.32):
                        hits = list(heights(cells[floor(u), floor(z)], u, z))
                        self.assertTrue(any(abs(h) < 1e-6 for h in hits), (u, z))
                        self.assertFalse(any(0.001 < h < 2.2 for h in hits), (u, z))

    def test_maidenhair_grows_from_the_rock_clear_of_the_crossing(self):
        # V = 2 at the rolled shoot and leaflet bases, 3 at the fan margins.
        # Harvest crowns become marker -2 in the shader, so their UVs must
        # stay outside this band too.
        fans = [v for v in self.vertices if 1.5 < v[10] < 3.5]
        self.assertTrue(any(v[10] == 3 for v in fans))
        for x, *_, u, v, tag in fans:
            self.assertEqual(tag, -2)
            self.assertLess(x, -3)
            self.assertLessEqual(abs(u), v - 2)
        # A vertical ray should meet the mossy cap just above the root.
        x, y, z = min((v[:3] for v in fans), key=lambda p: p[1])
        # Ignore the much narrower triangles of the stems themselves.
        rock = (
            tri for tri in self.triangles
            if max(p[0] for p in tri) - min(p[0] for p in tri) > 0.5
        )
        self.assertTrue(any(0 < h - y < 0.10 for h in heights(rock, x, z)))

    def test_breeze_only_reaches_the_three_crowns(self):
        crowns = set()
        for x, y, z, *_, u, v, tag in self.vertices:
            if v >= 0:
                continue
            self.assertEqual(tag, -2)
            self.assertGreater(y, 0.8)
            self.assertLess((x - u) ** 2 + (z + v) ** 2, 25)
            if y > 2.5:
                crowns.add((u, -v))
        self.assertEqual(crowns, set(ROOTS))

    def test_both_lanes_descend_into_the_nest(self):
        opening = [
            tri
            for tri in self.triangles
            if min(p[2] for p in tri) <= -13 and max(p[2] for p in tri) >= -16
        ]
        # Sample the actual surface beneath the center of each walker. Even a
        # flat triangle accidentally covering the tunnel would be hit first.
        for step in range(24):
            distance = step / 10
            t = min(1, distance / 1.5)
            for side in (-1, 1):
                floor = max(heights(opening, side * 0.62 * t, distance - 15.4))
                self.assertAlmostEqual(floor, -0.48 * (1 - t), delta=0.035)
        for side in (-1, 1):
            self.assertGreater(max(heights(opening, side * 1.3, -15.4)), 0.25)

    def test_all_forks_are_level_and_unobstructed(self):
        # Beyond the approach ants take one of three forks, turn back under
        # the plant, then walk home on the opposite side. Allow a high canopy
        # above the cargo but no rocks, roots or low branches crossing a lane.
        # The vine approach has no overhead branches at any height.
        for slope, end, clearance in (
            (-0.64, 15.4, 2.2),
            (0, 24.6, 2.2),
            (0.64, 36.6, float("inf")),
        ):
            touched = False
            for triangle in self.swept:
                if max(p[2] for p in triangle) <= 13 or min(p[2] for p in triangle) > end:
                    continue
                if min(p[1] for p in triangle) > clearance:
                    continue
                offsets = [x - slope * (z - 12) for x, _, z in triangle]
                if min(offsets) < 1 and max(offsets) > -1:
                    touched = True
                    self.assertTrue(all(y == 0 for x, y, z in triangle), (slope, triangle))
            self.assertTrue(touched, "The bank mesh is missing a trail")
