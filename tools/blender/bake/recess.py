"""A squat clay alcove cut into the wall beside the refuse heap.

One mesh stretches in depth as work progresses. The two diggers stand
on the back face at local z = -1. A shallow apron joins the gallery
floor without crossing either the entry bore or the porter lane.
"""

from math import copysign, cos, sin, tau
from random import Random

from banks import Banks
from chamber import difference, root, smooth
from garden import Mesh, grain
from harvest import cross
from terrain import UP, color, mix, mul, normal, shift

# Width, height, depth and pigment of successive strata, from the lip
# over the roof to the bright, freshly exposed clay on the digging face.
STRATA = (
    (1.07, 0.91, -0.68, "392629"),
    (1.01, 0.84, -0.26, "512e25"),
    (0.94, 0.78, -0.04, "79432d"),
    (0.86, 0.70, -0.08, "794b34"),
    (0.83, 0.69, -0.22, "613c2e"),
    (0.86, 0.71, -0.34, "774a35"),
    (0.83, 0.65, -0.51, "603d2d"),
    (0.81, 0.68, -0.66, "4d3225"),
    (0.78, 0.62, -0.86, "71432a"),
    (0.74, 0.60, -0.98, "885133"),
    (0.64, 0.54, -1.00, "ae7950"),
    (0.54, 0.43, -1.00, "bc8657"),
    (0.39, 0.34, -1.00, "ad7952"),
    (0.25, 0.19, -1.00, "b67549"),
    (0.11, 0.09, -1.00, "8c573d"),
)


def lobes(a):
    """Oval, off-center crown broadening to a flatter foot."""
    u, v = cos(a), sin(a)
    if v >= 0:
        return u - 0.15 * v * v, v * (1 - 0.083 * u + 0.047 * sin(7 * a))
    return copysign(abs(u) ** 0.52, u), -abs(v) ** 0.53


def ledge(x):
    return 0.07 * sin(9 * x) - 0.055 * sin(17 * x) + 0.046 * cos(24 * x)


def back_wall(x, y):
    # Two nearly flat footholds around the narrow vertical cleft.
    groove = smooth(1 - abs(x - 0.047 * sin(11 * y)) / 0.18)
    return -1 - 0.103 * groove + 0.009 * sin(13 * y + 2.9 * sin(5 * x))


def clay(mesh, rng):
    n = 72
    positions, colors = [], []
    for row, (w, h, z, tint) in enumerate(STRATA):
        start = len(positions)
        for i in range(n):
            a = tau * (i + 0.42 * sin(row * 1.7)) / n
            u, v = lobes(a)
            rough = 0.053 if row < 4 else 0.031 if row < 9 else 0.012
            ridge = 0.48 * sin(13 * a + 8 * z) - 0.42 * cos(5 * a - z)
            d = rough * (ridge + rng.uniform(-0.55, 0.55))
            x = (w + d) * u
            y = 0.56 + (h + d) * v
            pigment = color(tint)
            if row < 10:
                y = max(0.006, y - 0.126 * max(0, -v))
                flank = cos(3 * a) - 0.53 * sin(7 * a) + 0.37 * sin(14 * a)
                depth = z + rough * (flank * 2.6 + rng.uniform(-0.51, 0.51))
                # The clay dissolves into the gallery, with an irregular
                # buried edge. Keep the dark side banks off the four ribs.
                foot = smooth(1 - y / 0.25)
                if row < 6:
                    depth += foot * (0.31 - row * 0.111 + ledge(x) - depth)
                    if row < 3:
                        y -= foot * (0.135, 0.046, 0.009)[row]
                floor = (1 - smooth(abs(x) - 0.33)) * foot
                pigment = mix(pigment, color("695448"), floor)
                if row < 4:
                    pigment = mix(pigment, color("57403b"), 0.49 * sin(5 * a + 0.4) ** 2)
            else:
                depth = back_wall(x, y)
            shade = rng.uniform(0.78, 1.04) * (1.0 + 0.15 * ridge)
            if row >= 9:
                seam = sin(21 * y + 2.8 * sin(4 * x) + 0.46 * cos(12 * y))
                shade *= (1 + 0.27 * seam) * (1 - 0.45 * smooth((-depth - 1.01) / 0.078))
            positions.append((x, y, depth))
            colors.append(mul(pigment, shade))
            if row:
                j, k = start + i, start + (i + 1) % n
                mesh.quad(j - n, k - n, k, j)
    center = len(positions)
    positions.append((0, 0.56, back_wall(0, 0.56)))
    colors.append(color("68402c"))
    for i in range(n):
        mesh.indices.extend((start + i, start + (i + 1) % n, center))
    normals = [(0, 0, 0)] * len(positions)
    for i in range(0, len(mesh.indices), 3):
        ids = mesh.indices[i:i + 3]
        a, b, c = (positions[j] for j in ids)
        face = cross(difference(b, a), difference(c, a))
        for j in ids:
            normals[j] = shift(normals[j], face, 1)
    for p, face, tint in zip(positions, normals, colors):
        mesh.vertex(p, normal(*face), tint)


def tendrils(mesh):
    """A root exposed in the curling rim splits into fine hanging fibers."""
    roots = Banks()
    thread = []
    for i in range(31):
        a = 0.26 + i * 0.076
        u, v = lobes(a)
        thread.append((0.86 * u, 0.58 + 0.69 * v, 0.092 * cos(3 * a) - 0.068 * sin(7 * a)))
    root(roots, thread, 0.052, color("96532d"), 7)
    for i in (2, 4, 9, 13, 16, 22, 24, 27):
        count = 8 + i % 5
        sag = 0.022 + i % 3 * 0.007
        tip = [
            shift(thread[i], (0.01 * sin(1.4 * j + i) + 0.009 * j, -sag * j, 0.024 * cos(j)), 1)
            for j in range(count)
        ]
        root(roots, tip, 0.013, color("edba78"), 4)
    offset = len(mesh.vertices)
    for v in roots.vertices:
        mesh.vertex(v[:3], v[3:6], v[6:9])
    mesh.indices.extend(i + offset for i in roots.indices)


def recess():
    m = Mesh(-109)
    rng = Random(93078)
    clay(m, rng)
    tendrils(m)
    # A broken band of exposed mineral crystals, with fallen pebbles at
    # the foot. The aisle at the center remains level for unloading.
    for i in range(38):
        x = rng.uniform(-0.63, 0.63)
        y = 0.85 - 0.41 * (x + 0.54) + 0.039 * sin(13 * x) + rng.uniform(-0.035, 0.035)
        radius = rng.uniform(0.008, 0.034)
        tint = mix(color("744327"), color("f1cc88"), rng.random() ** 2)
        grain(m, (x, y, back_wall(x, y) + 0.005), (0, 0, 1), radius, radius, tint, 0, 5, 2)
    for i in range(64):
        side = 1 if i % 2 else -1
        x = side * rng.uniform(0.64, 0.83)
        z = rng.uniform(-0.81, 0.09 + ledge(x))
        radius = 0.012 + 0.078 * rng.random() ** 2
        tint = mix(color("40261c"), color("af8255"), rng.random() ** 1.35)
        height = radius * rng.uniform(0.30, 0.89)
        grain(m, (x, height * 0.25, z), UP, height, radius, tint, 0, 5, 2)
    for i in range(0, len(m.indices), 3):
        a, b, c = (m.vertices[j] for j in m.indices[i:i + 3])
        n = cross(difference(b, a), difference(c, a))
        if sum(n[j] * (a[3 + j] + b[3 + j] + c[3 + j]) for j in range(3)) < 0:
            m.indices[i + 1], m.indices[i + 2] = m.indices[i + 2], m.indices[i + 1]
    return m.vertices, m.indices
