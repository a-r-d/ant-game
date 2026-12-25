"""Sample the actual twig triangles under the workers' feet, in body lengths."""
from math import ceil, floor
import struct


def crossing(twig, info):
    """Vertical rays at 0.1 across the lanes, one row per 0.125 bark ring.

    Match the level strip of banks.PROFILE through the torn ends. Outside
    the twig's shoulders the floor is clamped one body length below the crest.
    """
    rows = []
    for i in range(-104, 105):
        z = abs(i / 8)
        bank = max(-1, min(0, (z - 13) * 0.1))
        if z < 11.5:
            bank = max(-1, -0.15 + (z - 11.5) * 0.58)
        rows.append([bank] * 37)
    split = info["vertices"] * 48
    vertices = list(struct.iter_unpack("<3f32xf", twig[:split]))
    for a, b, c in struct.iter_unpack("<3I", twig[split:]):
        x, y, z, tag = vertices[a]
        if tag != -5:
            continue
        u, v, w, _ = vertices[b]
        p, q, r, _ = vertices[c]
        if max(y, v, q) < -1:
            continue
        det = (u - x) * (r - z) - (w - z) * (p - x)
        if abs(det) < 1e-10:
            continue
        left, right = ceil(min(x, u, p) * 10), floor(max(x, u, p) * 10)
        for j in range(ceil(min(z, w, r) * 8), floor(max(z, w, r) * 8) + 1):
            row = rows[j + 104]
            for i in range(max(-18, left), min(18, right) + 1):
                dx, dz = i / 10 - x, j / 8 - z
                s = (dx * (r - z) - dz * (p - x)) / det
                t = (dz * (u - x) - dx * (w - z)) / det
                if min(s, t, 1 - s - t) >= -1e-6:
                    row[i + 18] = max(row[i + 18], y + s * (v - y) + t * (q - y))
    return b"".join(struct.pack("<37f", *row) for row in rows)
