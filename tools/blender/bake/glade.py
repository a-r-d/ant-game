"""The Heliconia glade, sharing the far bank's last row at Z = 38."""

from math import cos, sin, tau

from banks import Banks
from harvest import cross, stem
from litter import fallen, grain, moss, nursery
from terrain import UP, angle, clamp, color, mix, mul, normal, shift


ROOT = (12.4, 55.7)
BLADE = (9.6, 0.128, 55.28)


def floor(mesh, bank):
    seam = sorted(v for v in bank if v[2] == 38 and v[10] == 4)
    for v in seam:
        mesh.vertex(v[:3], v[3:6], v[6:9], uv=(0, 5))
    count = len(seam)
    for z in (40, 42, 44, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 58, 61, 65, 69, 72):
        row = len(mesh.vertices)
        for x, *_ in seam:
            edge = clamp((abs(x - 9.6) - (2.6 if z < 45 else 5)) / 2)
            wave = sin(0.73 * x + 0.48 * z) + cos(1.4 * z - 0.82 * x)
            # The earthen apron stays flat under both hairpins.
            rise = max(0, z - 56) * 0.05
            h = edge * (0.23 + 0.21 * wave) + rise * rise * (18 + 2 * wave)
            n = normal(-0.15 * edge * cos(x + z), 1, -1.4 * rise)
            wet = 0.76 + 0.22 * wave
            soil = mix(color("391e14"), color("975231"), mesh.rng.random() * 0.75)
            green = clamp((abs(x - 9.6) - 2.1) * 0.32 + 0.27 * wave)
            c = mix(soil, color("425e1f"), green)
            mesh.vertex((x, h, z), n, mul(c, wet), uv=(0, 5))
        mesh.surface(row - count, count)
    mesh.soil.capture(mesh, 0)


def dew(mesh, p, n, radius, pigment):
    """A little lens on the curled rim, including an overhanging edge."""
    u = normal(*cross(n, (1, 0, 0) if abs(n[0]) < 0.8 else UP))
    v = cross(u, n)
    for i, (height, width) in enumerate(((-0.08, 0.88), (0.37, 0.95), (0.75, 0.62))):
        row = len(mesh.vertices)
        for j in range(7):
            a = tau * j / 7
            d = shift(mul(u, cos(a)), v, sin(a))
            q = shift(shift(p, d, width * radius), n, height * radius)
            face = normal(*shift(mul(d, width), n, height * 1.25))
            mesh.vertex(q, face, pigment, uv=(height, 8))
        if i:
            for j in range(7):
                a, b = row + j, row + (j + 1) % 7
                mesh.triangle(a - 7, a, b)
                mesh.triangle(a - 7, b, b - 7)
    tip = mesh.vertex(shift(p, n, radius * 0.98), n, pigment, uv=(1, 8))
    for j in range(7):
        mesh.triangle(row + j, tip, row + (j + 1) % 7)


def bract(mesh, base, azimuth, size, warm, glisten):
    """A curved, open scarlet boat with a gold lip and pointed green bill."""
    d = angle(azimuth)
    across = (d[2], 0, -d[0])
    red = mix(color("de0731"), color("ff4d0e"), warm)
    yellow = color("ffdc25")
    beads = []
    lip = 1 if d[0] > 0 else -1
    bill = 0.56 + 0.2 * cos(azimuth + 3.5 * warm)
    # Follow the valley of the boat. Each side rolls up toward the rim.
    for i, w in enumerate((0.45, 0.9, 1, 0.98, 0.86, 0.64, 0.46, 0.29, 0.1, 0.016)):
        row = len(mesh.vertices)
        t = i / 9
        center = shift(base, d, t * size, size * (bill * t**3 - 0.082 * t))
        center = shift(center, across, 0.13 * size * t * t)
        slope = 3 * bill * t * t - 0.082
        face = normal(-d[0] * slope, 1, -d[2] * slope)
        for u in (-1, -0.95, -0.72, -0.42, 0, 0.42, 0.72, 0.95, 1):
            q = shift(center, across, size * 0.205 * w * u)
            q = shift(q, UP, size * w * (0.32 * u * u - 0.05 * u * lip))
            n = normal(*shift(face, across, 0.24 * lip - 3.2 * u))
            orange = clamp((t - 0.49) * 2.91 + abs(u) ** 18 * 0.62)
            c = mix(mul(red, 0.56 + 0.86 * abs(u)), yellow, orange * orange)
            c = mix(c, color("74b80d"), clamp((t - 0.79) * 5.2))
            mesh.vertex(q, n, c, uv=(u, 6 + t))
            if glisten and u == 0.72 * lip and i in (3, 4):
                beads.append((q, mul(n, -1), c))
        if i:
            mesh.surface(row - 9, 9)
    for i, (p, n, c) in enumerate(beads):
        dew(mesh, p, n, (0.044 if i else 0.022) * size, c)


def flower(mesh, root, base, size, heading, count, hanging=False):
    """Alternate bracts on a zigzag rachis with small tubular flowers."""
    origin = root
    if hanging:
        apex = shift(base, UP, size * 0.16)
        origin = mix(root, apex, 0.65)
        origin = shift(origin, UP, size * 0.86)
        stem(mesh, root, origin, size * 0.059, color("59771a"), 7)
    stem(mesh, origin, base, size * 0.055, color("98a21b"), 7)
    for i in range(count):
        t = i / count
        a = heading + (tau * 0.5 if i % 2 else 0) + t * 0.42 + 0.14 * sin(7.9 * t)
        w = size * (1 - 0.66 * t * t) * (1 + 0.061 * sin(i * 2.6))
        q = shift(base, angle(a), w * 0.095, w * (-0.37 if hanging else 0.29))
        if i + 1 < count:
            stem(mesh, base, q, w * 0.051, color("dd360d"), 6)
        bract(mesh, base, a, w, t, i in (0, 2, 3))
        if i < 4:
            for side in (-1, 1):
                p = shift(base, angle(a + 0.19 * side), 0.17 * w, 0.1 * w)
                tip = shift(p, angle(a + 0.13 * side), w * 0.2, w * (0.224 + 0.058 * side))
                stem(mesh, p, tip, 0.039 * w, color("f89d12"))
                lip = shift(tip, angle(a), w * 0.084, 0.076 * w)
                stem(mesh, tip, lip, 0.033 * w, color("f6dd3b"))
                stem(mesh, lip, shift(lip, angle(a), w * 0.079, 0.02 * w), 0.029 * w, color("60922a"))
        base = q


def paddle(mesh, base, heading, length, lift, droop, tint, split):
    """Broad ribbed leaves with alternating flutes, wind tears and a drip tip."""
    d = angle(heading)
    across = (d[2], 0, -d[0])
    width = 0.24 * length
    for i in range(25):
        t = i / 24
        h = lift - 2 * t * droop
        face = normal(-d[0] * h, 1, -d[2] * h)
        mid = shift(base, d, length * t, length * t * (lift - droop * t))
        w = (0.022 + sin(tau * 0.5 * t) ** 0.65) * width * (1.2 - 0.45 * t)
        row = len(mesh.vertices)
        for u in (-1, -0.55, -0.055, 0, 0.055, 0.55, 1):
            tip = abs(u) == 1
            torn = split and tip and (i, u) in ((9, -1), (16, 1), (18, 1))
            side = 0.67 * u if torn else u
            tilt = -0.25 * side + 0.15 * sin(heading + t * 4)
            p = shift(mid, across, w * side, tilt * side * w)
            p = shift(p, d, 0.21 * abs(side) * w, 0.032 * w if u == 0 else 0)
            n = normal(*shift(face, across, -tilt + 0.08 * sin(i * 2.4)))
            vein = (0.23 if u == 0 else 0.038 if i % 3 == 1 else 0)
            c = mix(tint, color("cde057"), vein)
            if torn:
                c = mix(c, color("df9529"), 0.42)
            c = mul(c, (0.54 + 0.69 * t) * (0.87 if tip else 1 + 0.12 * u))
            mesh.vertex(p, n, c, -13 - base[1], (base[0], base[2]))
        if i:
            mesh.surface(row - 7, 7)


def heliconia(mesh):
    x, z = ROOT
    root = (x, -0.12, z)
    elbow = shift(BLADE, (0, 1, 1), 0.46)
    stem(mesh, (x, 0.61, z), elbow, 0.066, color("628130"))
    stem(mesh, elbow, BLADE, 0.045, color("94b133"))
    start = len(mesh.vertices)
    flower(mesh, root, (12.81, 1.04, 53.68), 1.5, 0.28, 7)
    flower(mesh, (5.21, -0.1, 55.7), (5.27, 3.18, 54.2), 1.04, 0.05, 6, True)
    for p, a, size, lift, droop, green in (
        ((12.4, 1.08, 55.3), -0.67, 4.2, 1.57, 1.1, "448c19"),
        ((13.36, 0.81, 55.1), -0.66, 3.7, 1.21, 1.19, "78af24"),
        ((12.3, 1.4, 56.1), 0.51, 4.07, 1.69, 1.18, "177938"),
        ((11.5, 1.72, 55.9), 2.76, 3.57, 1.91, 1.43, "4b9b20"),
        ((10.7, 0.79, 56.04), 3.02, 3.5, 0.88, 1.03, "598e13"),
        ((6.3, 0.93, 55.7), 2.3, 4.1, 1.86, 1.25, "2b801e"),
        ((5.1, 0.66, 54.88), -2.27, 3.2, 1.63, 1.64, "70b62c"),
        ((5.8, 1.5, 56.6), 0.25, 3.61, 1.23, 0.98, "176338"),
    ):
        stem(mesh, root if p[0] > 8 else (5.21, -0.1, 55.7), p, 0.076, color("79952a"), 6)
        paddle(mesh, p, a, size, lift, droop, color(green), p[1] < 1.25)
    for i in range(start, len(mesh.vertices)):
        v = mesh.vertices[i]
        if v[1] > 0.8 and v[10] == 0 and v[11] == -2:
            mesh.vertices[i] = (*v[:9], x, -z, -2)


def glade(bank):
    mesh = Banks()
    r = mesh.rng
    floor(mesh, bank)
    heliconia(mesh)
    for x, z, s in (
        (4.4, 45, 2.5), (14.9, 47, 2.7), (17.4, 51.2, 3.6), (1.4, 52.3, 2.9),
        (1.7, 55.5, 4.1), (3.5, 58, 3.7), (7.1, 58.5, 3.4), (12, 59.7, 4.8),
        (15, 57, 4), (19.1, 56, 4.6), (21, 52, 2.7),
    ):
        mesh.rosette(shift(mesh.soil.at(x, z), UP, -0.18), s)
    for x, z, s in ((4.58, 48.3, 1.54), (14.88, 50.1, 1.43), (7.67, 55.68, 1.38)):
        mesh.fern(shift(mesh.soil.at(x, z), UP, -0.04), s)
    r.seed(709)
    for args in (
        (7.35, 44.8, 1.23, 2.0, 0.42, "b56323"),
        (13.8, 48.9, 1.54, 2.07, 0.49, "9a481d"),
        (6.3, 54.0, 0.15, 1.53, 0.46, "ce7932"),
        (10.67, 54.16, 1.46, 1.32, 0.47, "a56823"),
    ):
        fallen(mesh, r, *args)
    nursery(mesh, r, 5.52, 51.38, 0.41, 3)
    moss(mesh, r, 13.5, 52.13)
    for _ in range(118):
        x = 9.6 + r.choice((-1, 1)) * r.uniform(3.86, 5.02)
        p = mesh.soil.at(x, r.uniform(49.7, 55.6))
        grain(mesh, r, p, r.triangular(0.018, 0.15, 0.027), color("a06034"))
    return mesh.vertices, mesh.indices
