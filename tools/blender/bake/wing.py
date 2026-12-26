"""A low connecting passage widening into three ivory brood cradles.

Local Z goes from the rim (0) to the digging face (-1). The entire
branch sits beneath the old nursery road. See excavation.rs for scaling.
"""

from math import cos, sin, tau
from random import Random

from banks import Banks
from chamber import difference, root
from garden import Mesh, grain
from harvest import cross
from terrain import UP, color, mix, mul, normal, shift


def wing():
    m = Mesh(-109)
    rng = Random(32566)
    points, colors = [], []
    n = 64
    # Broken ochre lip, darker neck, and pale freshly exposed end.
    for row, (width, height, z, tint) in enumerate(
        (
            (1.18, 0.69, -0.20, "3c2119"),
            (1.04, 0.62, -0.03, "67321e"),
            (0.98, 0.59, 0.05, "a2653d"),
            (0.90, 0.55, 0.065, "ae8054"),
            (0.84, 0.52, 0.0, "6b4128"),
            (0.76, 0.46, -0.17, "805539"),
            (0.75, 0.46, -0.32, "5d3823"),
            (0.83, 0.48, -0.53, "784931"),
            (0.86, 0.50, -0.73, "9a6944"),
            (0.83, 0.50, -0.95, "75402a"),
            (0.75, 0.44, -1.0, "cca16b"),
            (0.50, 0.28, -1.0, "d59260"),
            (0.21, 0.11, -1.0, "c5804e"),
        )
    ):
        start = len(points)
        for i in range(n):
            a = i * tau / n
            rough = 0.065 if row < 4 else 0.036 if row < 9 else 0.006
            jitter = rough * (0.7 * sin(7 * a + z) + rng.uniform(-0.52, 0.52))
            x = (width + jitter) * cos(a) + 0.04 * sin(2 * a) - 0.065 * z
            y = 0.49 + sin(a) * (height + jitter * 0.72)
            # The sill and the beds have a level walking surface.
            if row < 10:
                y = max(0.0, y - 0.14 * max(0.0, -sin(a)))
            depth = z + rough * (sin(3 * a + 0.5) + rng.uniform(-0.5, 0.5))
            # The lip folds back over the roof and sides. At the sill
            # it must turn into a ramp instead. Overlapping coplanar
            # rows here flicker in the inspection camera.
            if row < 5 and y < 0.17:
                ramp = max(0.0, 1 - y / 0.17)
                ledge = (0.208, 0.159, 0.108, 0.053, 0.0)[row]
                depth += (ledge - depth) * ramp
                if row < 2:
                    y -= (0.125 if row == 0 else 0.057) * ramp
            points.append((x, min(1.13, y), depth))
            colors.append(mul(color(tint), rng.uniform(0.66, 1.03) * (1 - 0.18 * cos(6 * a))))
            if row:
                j, k = start + i, start + (i + 1) % n
                m.quad(j - n, k - n, k, j)
    center = len(points)
    points.append((0.065, 0.49, -1.0))
    colors.append(color("c48a4c"))
    for i in range(n):
        m.indices.extend((start + i, start + (i + 1) % n, center))
    normals = [(0.0, 0.0, 0.0)] * len(points)
    for i in range(0, len(m.indices), 3):
        tri = m.indices[i : i + 3]
        a, b, c = (points[j] for j in tri)
        face = cross(difference(b, a), difference(c, a))
        for j in tri:
            normals[j] = shift(normals[j], face, 1.0)
    for p, vec, tint in zip(points, normals, colors):
        m.vertex(p, normal(*vec), tint)
    # A root curls out of the cut. Fine side roots end above the brood.
    roots = Banks()
    vine = [
        (
            0.91 * cos(0.46 + 0.099 * i),
            0.53 + 0.565 * sin(0.46 + 0.099 * i),
            0.085 + 0.036 * sin(0.8 * i),
        )
        for i in range(25)
    ]
    root(roots, vine, 0.033, color("bf834e"), 7)
    for i in (2, 5, 10, 12, 18, 19, 23):
        tip = [
            shift(vine[i], (0.022 * sin(j * 0.9), -0.026 * j, 0.018 * sin(j)), 1.0)
            for j in range(6 + i % 7)
        ]
        root(roots, tip, 0.012, color("e8c897"), 4)
    start = len(m.vertices)
    for v in roots.vertices:
        m.vertex(v[:3], v[3:6], v[6:9])
    m.indices.extend(start + j for j in roots.indices)
    # Arc-shaped rims and fragments of quartz pressed into the damp clay.
    for i in range(3):
        for j in range(24):
            a = tau * j / 24
            span = rng.uniform(0.92, 1.07)
            x = 0.425 * (i - 1) + 0.191 * span * cos(a)
            z = -0.38 + 0.163 * span * sin(a)
            size = rng.uniform(0.013, 0.046)
            tint = mix(color("753d24"), color("dfa975"), rng.random() ** 2)
            grain(m, (x, 0.48 * size, z), UP, size * 0.85, size, tint, 1, 6, 3)
    # Finer chips collect against the back wall, behind the walking lanes.
    for i in range(24):
        x = rng.uniform(-0.46, 0.50)
        z = -0.86 + 0.23 * rng.random() ** 2
        size = rng.uniform(0.012, 0.038)
        tint = mix(color("512819"), color("c4884e"), rng.random())
        grain(m, (x, size * 0.32, z), UP, size * 0.76, size, tint, 1, 5, 1)
    # Correct facets folded over the curled rim by local relief.
    for i in range(0, len(m.indices), 3):
        a, b, c = (m.vertices[j] for j in m.indices[i : i + 3])
        n = cross(difference(b[:3], a[:3]), difference(c[:3], a[:3]))
        if sum(n[j] * (a[3 + j] + b[3 + j] + c[3 + j]) for j in range(3)) < 0:
            m.indices[i + 1], m.indices[i + 2] = m.indices[i + 2], m.indices[i + 1]
    return m.vertices, m.indices
