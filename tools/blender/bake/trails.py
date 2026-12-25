"""Signed distances on the crossing and three masks for the routes on land."""

import json
from math import ceil, floor, hypot
from pathlib import Path
from struct import pack
from zlib import compress, crc32


CROSSING = Path(__file__).resolve().parents[3] / "assets" / "crossing"
PLANTS = ("Guava", "Cecropia", "Vine")
# The bank shader samples the same rectangle in world XZ.
PIXELS = 12
WIDTH = 28 * PIXELS
HEIGHT = 56 * PIXELS


def mark_bark(vertices):
    """Interpolate lateral offsets, delaying abs until after rasterization."""
    lanes = json.loads((CROSSING / "crossing.route.json").read_text())["lanes"]

    def offset(x, z, lane, end):
        rows = lanes[lane]
        u = max(0, min((z + 11.5) * 8, len(rows) - 1))
        i = min(int(u), len(rows) - 2)
        center = rows[i]["p"][0] * (1 - (u - i)) + rows[i + 1]["p"][0] * (u - i)
        # Match the blend from the measured paths onto the banks in scene::path.
        center += (end - center) * min(1, max(0, (abs(z) - 11.5) / 1.5))
        return x - center

    for i, v in enumerate(vertices):
        if v[-1] == -5:
            x, _, z = v[:3]
            lanes_x = (offset(x, z, "left", -0.62), offset(x, z, "right", 0.62))
            vertices[i] = (*v[:6], *lanes_x, 1, *v[9:])


def stamp(image, channel, start, end, strength):
    """Paint a feathered segment. Shared paths take the strongest impression."""
    x, z = start
    a, b = end[0] - x, end[1] - z
    length2 = a * a + b * b
    if not length2:
        return
    x += 8
    z += 18
    u0 = max(0, floor((x + min(a, 0) - 1) * PIXELS))
    v0 = max(0, floor((z + min(b, 0) - 1) * PIXELS))
    u1 = min(WIDTH, ceil((x + max(a, 0) + 1) * PIXELS))
    v1 = min(HEIGHT, ceil((z + max(b, 0) + 1) * PIXELS))
    for j in range(v0, v1):
        dz = (j + 0.5) / PIXELS - z
        for i in range(u0, u1):
            dx = (i + 0.5) / PIXELS - x
            t = min(1, max(0, (dx * a + dz * b) / length2))
            r = hypot(dx - a * t, dz - b * t)
            if r < 0.91:
                w = 1 - r / 0.91
                at = (j * WIDTH + i) * 3 + channel
                image[at] = max(image[at], round(strength * w * w * (3 - 2 * w)))


def masks():
    """R, G and B follow Guava, Cecropia and Vine from the nest to both cut edges."""
    samples = json.loads((CROSSING / "approaches.route.json").read_text())
    image = bytearray(WIDTH * HEIGHT * 3)
    for channel, plant in enumerate(PLANTS):
        for path in samples["nest"]:
            for p, q in zip(path, path[1:]):
                stamp(image, channel, p, q, 255)
        # The final path visits the drip tip. Scouts use a fainter track.
        for i, path in enumerate(samples[plant]):
            for p, q in zip(path, path[1:]):
                stamp(image, channel, p, q, 90 if i == 4 else 255)
    return image


def bank_texture():
    """Encode unfiltered RGB rows using only the Python standard library."""
    def chunk(tag, data):
        return pack(">I", len(data)) + tag + data + pack(">I", crc32(tag + data))

    image = masks()
    stride = 3 * WIDTH
    pixels = b"".join(b"\0" + image[i:i + stride] for i in range(0, len(image), stride))
    return (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", pack(">IIBBBBB", WIDTH, HEIGHT, 8, 2, 0, 0, 0))
        + chunk(b"IDAT", compress(pixels, 9))
        + chunk(b"IEND", b"")
    )
