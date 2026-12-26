"""The Heliconia glade, sharing the far bank's last row at Z = 38."""

from bisect import bisect_right
from math import cos, sin, tau
from random import Random

from banks import Banks
from harvest import cross, crown_tint, stem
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
            if 10 <= x <= 14.5 and 40 <= z <= 48:
                edge = 0
            # The earthen apron stays flat under both hairpins.
            rise = max(0, z - 56) * 0.05
            h = edge * (0.23 + 0.21 * wave) + rise * rise * (18 + 2 * wave)
            n = normal(-0.15 * edge * cos(x + z), 1, -1.4 * rise)
            wet = 0.76 + 0.22 * wave
            soil = mix(color("391e14"), color("975231"), mesh.rng.random() * 0.75)
            green = clamp((abs(x - 9.6) - 2.1) * 0.32 + 0.27 * wave)
            c = mix(soil, color("425e1f"), green)
            if 40 <= z <= 48:
                wet *= 1 - 0.58 * clamp((x - 10.6) * 0.85) * clamp((17 - x) * 0.65)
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


def paddle(mesh, base, heading, length, lift, droop, tint, split, rank):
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
            mesh.vertex(p, n, crown_tint(c, rank, tip), -13 - base[1], (base[0], base[2]))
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
    for i, (p, a, size, lift, droop, green) in enumerate((
        ((12.4, 1.08, 55.3), -0.67, 4.2, 1.57, 1.1, "448c19"),
        ((13.36, 0.81, 55.1), -0.66, 3.7, 1.21, 1.19, "78af24"),
        # Keep this paddle below the view of Piper at the nearest sites.
        ((12.3, 1.4, 56.1), 0.23, 4.07, 1.03, 0.96, "177938"),
        ((11.5, 1.72, 55.9), 2.76, 3.57, 1.91, 1.43, "4b9b20"),
        ((10.7, 0.79, 56.04), 3.02, 3.5, 0.88, 1.03, "598e13"),
        ((6.3, 0.93, 55.7), 2.3, 4.1, 1.86, 1.25, "2b801e"),
        ((5.1, 0.66, 54.88), -2.27, 3.2, 1.63, 1.64, "70b62c"),
        ((5.8, 1.5, 56.6), 0.25, 3.61, 1.23, 0.98, "176338"),
    )):
        stem(mesh, root if p[0] > 8 else (5.21, -0.1, 55.7), p, 0.076, color("79952a"), 6)
        paddle(mesh, p, a, size, lift, droop, color(green), p[1] < 1.25, i * 5 % 8)
    for i in range(start, len(mesh.vertices)):
        v = mesh.vertices[i]
        if v[1] > 0.8 and v[10] == 0 and v[11] == -2:
            mesh.vertices[i] = (*v[:9], x, -z, -2)


def glade(bank, backdrop=None):
    mesh = Banks()
    r = mesh.rng
    floor(mesh, bank)
    if backdrop is None:
        backdrop = set()
    # A complete hill closes the old horizon. The first foray into
    # Piper country exchanges it for the next section of forest.
    for i in range(0, len(mesh.indices), 3):
        if any(mesh.vertices[v][2] > 56 for v in mesh.indices[i:i + 3]):
            backdrop.add(i)

    heliconia(mesh)
    for x, z, s in (
        (4.4, 45, 2.5), (17.2, 46.7, 2.7), (17.4, 51.2, 3.6), (1.4, 52.3, 2.9),
        (1.7, 55.5, 4.1), (3.5, 58, 3.7), (7.1, 58.5, 3.4), (12, 59.7, 4.8),
        (15, 57, 4), (19.1, 56, 4.6), (21, 52, 2.7),
    ):
        start = len(mesh.indices)
        mesh.rosette(shift(mesh.soil.at(x, z), UP, -0.18), s)
        if z > 56:
            backdrop.update(range(start, len(mesh.indices), 3))
    for x, z, s in ((4.58, 48.3, 1.54), (14.88, 50.1, 1.43), (7.67, 55.68, 1.38)):
        start = len(mesh.indices)
        mesh.fern(shift(mesh.soil.at(x, z), UP, -0.04), s)
        if z > 55:
            backdrop.update(range(start, len(mesh.indices), 3))
    r.seed(709)
    for args in (
        (7.35, 44.8, 1.23, 2.0, 0.42, "b56323"),
        (13.8, 48.9, 1.54, 2.07, 0.49, "9a481d"),
        (6.3, 54.0, 0.15, 1.53, 0.46, "ce7932"),
        (10.67, 54.16, 1.46, 1.32, 0.47, "a56823"),
    ):
        start = len(mesh.indices)
        fallen(mesh, r, *args)
        if args[0] == 6.3:
            backdrop.update(range(start, len(mesh.indices), 3))
    nursery(mesh, r, 5.52, 51.38, 0.41, 3)
    moss(mesh, r, 13.5, 52.13)
    for _ in range(118):
        x = 9.6 + r.choice((-1, 1)) * r.uniform(3.86, 5.02)
        p = mesh.soil.at(x, r.uniform(49.7, 55.6))
        grain(mesh, r, p, r.triangular(0.018, 0.15, 0.027), color("a06034"))
    crossing(mesh)
    return mesh.vertices, mesh.indices


def path(z):
    """Match the two worker lanes and the walkable crown in root.rs."""
    phase = tau * 0.5 * clamp((z - 38) / 11)
    a = sin(phase) ** 2
    rise = max(0, (a - 0.56) / 0.44)
    rate = (tau / 22) * sin(2 * phase)
    return 9.6 + 4.45 * a, 1.06 * rise * rise, 4.45 * rate, 2.12 * rise * rate / 0.44


def flare(z):
    # On a bend, the leading feet spread farther across X than the
    # thorax. Widen there without raising the original flat trail.
    turn = clamp((abs(z - 43.5) - 0.11) * 0.49)
    return 0.06 + 0.365 * turn ** 1.53


def soil_tint(mesh):
    """Interpolate the two original soil triangles under a buried root."""
    pigment = {(v[0], v[2]): v[6:9] for v in mesh.vertices if v[10] == 5}
    xs = sorted({x for x, z in pigment})
    zs = sorted({z for x, z in pigment})

    def sample(x, z):
        i, j = bisect_right(xs, x), bisect_right(zs, z)
        a, b = xs[i-1], xs[i]
        c, d = zs[j-1], zs[j]
        u, v = (x - a) / (b - a), (z - c) / (d - c)
        if u + v > 1:
            a, b, c, d, u, v = b, a, d, c, 1 - u, 1 - v
        return tuple((1 - u - v) * p + u * q + v * r
                     for p, q, r in zip(pigment[a, c], pigment[b, c], pigment[a, d]))

    return sample


def crossing(mesh):
    soil = soil_tint(mesh)
    # Roll both sides steeply below a broad, nearly level crown. The wood
    # sinks under the earth at the two junctions with the low trail.
    cols = (-1.7, -1.55, -1.42, -1.32, -1.19, -0.94, -0.62, -0.32,
            0, 0.32, 0.62, 0.94, 1.19, 1.32, 1.42, 1.55, 1.7)
    for i in range(73):
        z = 39 + i / 8
        mid, y, dx, dy = path(z)
        row = len(mesh.vertices)
        for u in cols:
            side = -1 if u < 0 else 1
            a = abs(u)
            fold = sin(2.5 * z + side) + 0.42 * cos(5.9 * z - side)
            shoulder = clamp((a - 1.19) / 0.51)
            extra = flare(z)
            if side < 0:
                extra = min(extra, max(0, mid - 11.88))
            offset = u + side * extra * clamp((a - 0.62) / 0.57) + shoulder * 0.085 * fold
            x = mid + offset
            sink = (0.24 + y) * shoulder ** 1.7
            split = 0.44 * sin(4.72 * u + z) + 0.17 * cos(12 * u + 0.37 * z)
            dust = clamp((x - 10.76) * 3) * clamp((mid - 10.61 + split) * 1.2)
            h = y - sink + (1 - clamp(y * 32)) * (0.007 * dust - 0.004)
            slope = side * (0.24 + y) * 3.33 * shoulder ** 0.7
            n = normal(slope, 1, -dy * (1 - shoulder ** 1.7) - slope * dx)
            ridge = 0.45 + 0.32 * sin(12 * u + 0.6 * fold) + 0.17 * sin(z + 5 * u)
            c = mix(color("4b251a"), color("a86c3c"), ridge)
            lichen = clamp((a - 0.95) * 1.5) * clamp(0.46 + fold * 0.57)
            c = mix(c, color("578923"), lichen)
            exposed = clamp((mid - 12.08 + 0.19 * split) * 1.3)
            c = mix(soil(x, z), mul(c, 1 - 0.78 * shoulder), exposed)
            mesh.vertex((x, h, z), n, c, uv=(offset, 9))
        if i:
            mesh.surface(row - len(cols), len(cols))

    r = Random(4191)
    spring(mesh, r)
    fringe(mesh, r)


def pool_edge(a, radius, height):
    k = radius * (1 + 0.053 * sin(5 * a) + 0.037 * cos(7 * a))
    return 11.94 + 0.953 * k * cos(a), height, 43.5 + 1.655 * k * sin(a)


def spring(mesh, r):
    # A dark waterline below a broken rim. Rings nearest the trunk catch
    # less sky than the outer edge beneath a small opening in the canopy.
    count = 40
    center = mesh.vertex((11.94, 0.061, 43.5), UP, color("174c54"), uv=(0, 10))
    for radius in (0.27, 0.54, 0.78, 0.93, 1):
        row = len(mesh.vertices)
        for j in range(count):
            a = tau * j / count
            p = pool_edge(a, radius, 0.061)
            light = clamp(0.5 + 0.31 * sin(5 * p[0] + 0.7 * p[2]) + 0.17 * cos(5 * p[2]))
            c = mix(color("0a423e"), color("57c6b5"), light * (0.22 + radius))
            c = mix(c, color("202716"), clamp((radius - 0.76) * 3.5))
            shade = 0.38 + 0.62 * clamp((12.67 - p[0]) * 0.84)
            mesh.vertex(p, UP, mul(c, shade), uv=(radius, 10))
        for j in range(count):
            b, c = row + j, row + (j + 1) % count
            if radius == 0.27:
                mesh.triangle(center, c, b)
            else:
                mesh.triangle(b - count, c - count, b)
                mesh.triangle(b, c - count, c)

    for radius, y, tint, slope in (
        (0.915, 0.036, "302010", -1),
        (1, 0.094, "66482d", -0.47),
        (1.075, 0.132, "486629", 0),
        (1.18, 0.079, "78512b", 0.51),
        (1.26, -0.062, "462415", 1),
    ):
        row = len(mesh.vertices)
        for j in range(count):
            a = tau * j / count
            wave = 0.021 * sin(13 * a) + 0.016 * cos(6 * a)
            p = pool_edge(a, radius, y + wave)
            n = normal(slope * cos(a), 1, 0.58 * slope * sin(a))
            mesh.vertex(p, n, mul(color(tint), r.uniform(0.49, 1.32)))
        if radius > 0.915:
            for j in range(count):
                b, c = row + j, row + (j + 1) % count
                mesh.triangle(b - count, c - count, b)
                mesh.triangle(b, c - count, c)


def strand(mesh, points, radius, tint, sides=6):
    """Parallel transport a fluted rootlet across bends in its center line."""
    radial = UP
    for i, p in enumerate(points):
        t = i / (len(points) - 1)
        a, b = points[max(i - 1, 0)], points[min(i + 1, len(points) - 1)]
        axis = normal(*(y - x for x, y in zip(a, b)))
        other = normal(*cross(axis, radial))
        radial = cross(other, axis)
        width = radius * (1 - 0.78 * t) * (1 + 0.12 * sin(13 * t))
        row = len(mesh.vertices)
        for j in range(sides):
            phi = j * tau / sides
            n = shift(mul(radial, cos(phi)), other, sin(phi))
            q = shift(p, n, width * (1 + 0.1 * cos(3 * phi + 0.5 * t)))
            c = mul(tint, (0.69 + 0.27 * n[1]) * (1 + 0.28 * sin(3 * phi)))
            mesh.vertex(q, n, c, uv=(q[0] - path(q[2])[0], 9))
        if i:
            for j in range(sides):
                a, b = row + j, row + (j + 1) % sides
                mesh.triangle(a - sides, b - sides, a)
                mesh.triangle(a, b - sides, b)


def buttress(mesh):
    for side in (-1, 1):
        vine = []
        for i in range(29):
            u = i / 28
            z = 41.14 + u * 4.75
            mid, h, *_ = path(z)
            x = max(10.94, mid + side * (1.51 + flare(z) - 0.09 * sin(9 * u + side)))
            y = -0.08 + h * (0.75 + 0.18 * cos(12 * u - side)) - 0.115 * clamp((0.15 - h) * 13)
            vine.append((x, y, z))
        strand(mesh, vine, 0.147, color("a0592c"), 7)
        for j in (9, 13, 18):
            twig = []
            x, y, z = vine[j]
            for k in range(11):
                t = k / 10
                q = x + side * t * (0.42 + 0.15 * cos(j))
                w = z + t * (0.37 * sin(j) + 0.09 * cos(8 * t + j))
                twig.append((q, y - (y + 0.08) * t ** 1.68, w))
            strand(mesh, twig, 0.074, color("c68751"), 5)


def bloom(mesh, p, size, heading):
    """A little three-petaled spray above the wet moss."""
    d = angle(heading)
    q = shift(p, d, 0.23 * size, size * 0.68)
    cane = color("76951c")
    stem(mesh, p, q, size * 0.026, cane, 4)
    for i in range(3):
        b = heading + 2.4 * i
        center = shift(q, angle(b), size * (0.12 + 0.1 * i), size * (0.37 - i * 0.08))
        stem(mesh, q, center, 0.014 * size, cane, 4)
        for j in range(3):
            v = angle(b + tau * j / 3)
            w = (-v[2], 0, v[0])
            for k, width in enumerate((0.011, 0.098, 0.124, 0.022)):
                u = k / 3
                row = len(mesh.vertices)
                for s in (-1, 0, 1):
                    t = shift(center, v, 0.244 * size * u, 0.11 * size * u * (1.29 - u))
                    pt = shift(t, w, s * width * size, (0.012 if s else 0) * size)
                    c = mix(color("8930cf"), color("ffa4ef"), clamp(0.82 * u + 0.18 * abs(s)))
                    mesh.vertex(pt, UP, c)
                if k:
                    mesh.surface(row - 3, 3, True)
            tip = shift(center, v, 0.031 * size, 0.063 * size)
            stem(mesh, center, tip, 0.012 * size, color("ffa430"), 3)
            grain(mesh, mesh.rng, tip, 0.022 * size, color("ffdd35"))


def fringe(mesh, r):
    buttress(mesh)
    # Delicate lancelets, wet stones, curled tips and a few emergent sprays.
    for i in range(45):
        a = r.uniform(1.9, 4.36)
        p = pool_edge(a, r.uniform(1, 1.15), 0.087)
        s = r.uniform(0.04, 0.123)
        tint = mix(color("443225"), color("314921"), r.random())
        mesh.rock(p, s, s * 0.91, tint, 5, r.random())
        if i % 4:
            p = shift(p, UP, 0.5 * s)
            for k in range(4):
                d = angle(2.4 * k + a)
                tip = shift(p, d, s * r.uniform(0.45, 1.44), s * r.uniform(0.81, 2.03))
                mesh.blade(p, tip, 0.23 * s, mix(color("42752e"), color("d7dc32"), r.random()))
        else:
            dew(mesh, shift(p, UP, 0.83 * s), UP, 0.32 * s, color("749a41"))
    for a, s in ((2.57, 0.61), (2.91, 0.39), (3.77, 0.47)):
        p = pool_edge(a, 1.015, 0.086)
        bloom(mesh, p, s, -0.16)
    for x, z, size in ((15.63, 41.84, 1.07), (15.92, 44.2, 0.65)):
        mesh.fern(mesh.soil.at(x, z), size)
    for i in range(4):
        p = mesh.soil.at(15.76 + 0.13 * sin(i * 2.13), 42.88 + i * 0.25)
        mesh.mushroom(p, 0.61 - 0.08 * i, angle(i * 2.41))
