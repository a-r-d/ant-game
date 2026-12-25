"""Check the visible bite on the two browser meshes at full cargo sway."""

from itertools import combinations
import json
from math import cos, dist, sin
from pathlib import Path
import struct
from tempfile import TemporaryDirectory
import unittest

import bake
from harvest import cross
from terrain import mix


def sub(a, b):
    return tuple(x - y for x, y in zip(a, b))


def dot(a, b):
    return sum(x * y for x, y in zip(a, b))


def intersections(edges, faces):
    """Intersect finite edges with the opposing triangles in grip space."""
    for a, b, c in faces:
        u, v = sub(b, a), sub(c, a)
        for p, q in edges:
            d = sub(q, p)
            h = cross(d, v)
            det = dot(u, h)
            if abs(det) < 1e-15:
                continue
            s = sub(p, a)
            k = cross(s, u)
            x, y, t = dot(s, h) / det, dot(d, k) / det, dot(v, k) / det
            if x >= 0 and y >= 0 and x + y <= 1 and 0 <= t <= 1:
                yield mix(p, q, t)


def edges(faces):
    return {tuple(sorted(pair)) for tri in faces for pair in combinations(tri, 2)}


def pinched(p):
    # Same soft fold as pinched() in the browser's shadow and color passes.
    x, y, z = p
    t = min(1, max(0, (y - 0.095) / (0.24 - 0.095)))
    spread = t * t * (3 - 2 * t)
    return x * spread, y - 0.032 * (1 - spread), z - 0.026 * (1 - spread)


class TestGrip(unittest.TestCase):
    def test_both_teeth_hold_every_fragment(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        out = Path(tmp.name)
        bake.bake(out)
        index = json.loads((out / "index.json").read_text())
        poses = list(bake.MATRIX.iter_unpack((out / "poses.bin").read_bytes()))
        grip = (0, 0.166, 0.474)
        # The teeth and socket move rigidly together at every loaded key.
        # Linear pose interpolation preserves that relation between keys.
        for frame in range(24, 48):
            for jaw in (3, 6):
                pose = poses[28 * frame + jaw]
                socket = poses[28 * frame + bake.GRIP]
                self.assertLess(dist(pose[:12], socket[:12]), 1e-6)
                self.assertLess(dist(bake.transform(pose, grip, 1), socket[12:15]), 1e-6)

        def near_tip(name, joint, origin, fold=False):
            data = (out / f"{name}.bin").read_bytes()
            split = index[name]["vertices"] * bake.VERTEX.size
            vertices = list(bake.VERTEX.iter_unpack(data[:split]))
            for tri in struct.iter_unpack("<3I", data[split:]):
                if vertices[tri[0]][11] == joint:
                    points = [sub(vertices[i][:3], origin) for i in tri]
                    if fold:
                        points = [pinched(p) for p in points]
                    if any(dot(p, p) < 0.050**2 for p in points):
                        yield points

        for name in ("worker", "worker-low"):
            for jaw in (3, 6):
                teeth = list(near_tip(name, jaw, grip))
                for i in range(1, 5):
                    # Seat the raw GLB just behind the tips as in Blender,
                    # then check the folded edge carried in the browser.
                    for fold, minimum in [(False, 0.007), (True, 0.020)]:
                        origin = (0, 0, 0) if fold else (0, 0.009, 0.022)
                        cargo = list(near_tip(f"cargo{i}", bake.GRIP, origin, fold))
                        # Tilt bias, wind and gait can total 0.275 radians.
                        for step in range(-4, 5):
                            angle = 0.275 * step / 4
                            c, s = cos(angle), sin(angle)
                            leaf = [
                                [(c * x - s * y, s * x + c * y, z) for x, y, z in tri]
                                for tri in cargo
                            ]
                            hits = list(intersections(edges(leaf), teeth))
                            hits.extend(intersections(edges(teeth), leaf))
                            span = max((dist(a, b) for a, b in combinations(hits, 2)), default=0)
                            self.assertGreater(span, minimum, (name, jaw, i, angle, fold))
                            if fold:
                                self.assertLess(min(p[2] for p in hits), -0.018)
