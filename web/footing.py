"""Sample the actual terrain under the workers' feet, in body lengths."""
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


def entrance(banks, info):
    """Sample just the continuous earth at the lip. Exclude clods and foliage."""
    width = 65
    split = info["vertices"] * 48
    vertices = list(struct.iter_unpack("<3f28x2f", banks[:split]))
    rows = [[None] * width for _ in range(width)]
    for a, b, c in struct.iter_unpack("<3I", banks[split:]):
        x, y, z, band, material = vertices[a]
        if band != 4 or material != -2:
            continue
        u, v, w, *_ = vertices[b]
        p, q, r, *_ = vertices[c]
        if min(z, w, r) > -13 or max(z, w, r) < -17:
            continue
        det = (u - x) * (r - z) - (w - z) * (p - x)
        if abs(det) < 1e-10:
            continue
        left, right = ceil(min(x, u, p) * 16), floor(max(x, u, p) * 16)
        for j in range(max(-272, ceil(min(z, w, r) * 16)), min(-208, floor(max(z, w, r) * 16)) + 1):
            for i in range(max(-32, left), min(32, right) + 1):
                dx, dz = i / 16 - x, j / 16 - z
                s = (dx * (r - z) - dz * (p - x)) / det
                t = (dz * (u - x) - dx * (w - z)) / det
                if min(s, t, 1 - s - t) >= -1e-6:
                    rows[j + 272][i + 32] = y + s * (v - y) + t * (q - y)
    assert all(None not in row for row in rows), "Hole in the nest entrance"
    return b"".join(struct.pack("<65f", *row) for row in rows)


def reach(tile, info):
    """One rotated tile serves the whole approach. Preserve its exact diagonals and grains."""
    split = info["vertices"] * 48
    points = list(struct.iter_unpack("<3f36x", tile[:split]))
    faces = list(struct.iter_unpack("<3I", tile[split:]))
    assert len(points) == 17 * 17 + 64 * 6 and len(faces) == 512 + 64 * 5
    for k, (x, _, z) in enumerate(points[:289]):
        row, col = divmod(k, 17)
        assert (x, z) == (col * 0.5 - 4, row * 0.5 - 4)
        if row < 16 and col < 16:
            i = (16 * row + col) * 2
            assert faces[i:i + 2] == [(k, k + 17, k + 1), (k + 17, k + 18, k + 1)]
    for i in range(64):
        top = 289 + 6 * i
        x, _, z = points[top]
        for j in range(5):
            assert faces[512 + i * 5 + j] == (top, top + 1 + (j + 1) % 5, top + 1 + j)
            u, _, v = points[top + 1 + j]
            assert max(abs(u - x), abs(v - z)) <= 0.051
    return struct.pack("<289f", *(p[1] for p in points[:289])) + b"".join(
        struct.pack("<3f", *p) for p in points[289:])
