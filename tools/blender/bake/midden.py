"""A worn gallery and a heap of crumbling garden comb, in worker body lengths."""

from math import cos, hypot, pi, sin, tau
from random import Random

from banks import Banks
from chamber import clods, difference, root, smooth
from garden import Mesh, basis, grain, radial
from harvest import cross
from terrain import UP, clamp, color, mix, mul, normal, shift


def profile(x):
    """Trace the near bank, working floor, arched bore and low ceiling."""
    edge = smooth((abs(x) - 3.26) / 1.4)
    ceiling = 2.08 + 0.18 * sin(1.43 * x) + 0.065 * cos(5 * x) - 0.45 * edge
    for y in (-9, -3, -1.6, -1, -0.7, -0.46, -0.27, -0.12):
        yield y, 2.12, 0.41, 0.8
    for i in range(19):
        z = 2.08 - 0.2 * i
        yield edge * 0.46, z, 0.85 - 0.33 * smooth(-z - 0.45), 0.04
    for i in range(21):
        t = i / 20
        y = ceiling * t
        # Recede through the wall on the left without lifting the floor.
        u = (x + 2.42 + 0.045 * sin(6 * y)) / 0.78
        v = max(0, y - 0.31) / 0.77
        d = hypot(u, v)
        tunnel = smooth((1.07 - d) / 0.46)
        rim = smooth(1 - abs(d - 1.13) * 4)
        z = -1.81 - 0.33 * sin(pi * t) + 0.12 * rim - 2.41 * tunnel
        light = (0.49 + 0.19 * rim - 0.35 * t) * (1 - 0.986 * smooth(tunnel * 1.2))
        yield y + edge * 0.46, z, light, 0.75 * smooth(t * 6)
    for i in range(1, 9):
        u = i / 8
        yield ceiling + edge * 0.46 + 0.33 * sin(u * 2.7), -1.81 + 2.16 * u, 0.24, 0.69
    for y in (0.32, 0.52, 0.8, 1.2, 1.8, 3, 5, 10, 15):
        yield ceiling + edge * 0.46 + y, 0.35, 0.31, 0.7


def gallery(mesh, rng):
    shale, clay, iron, silt = map(color, ("4f4548", "98512d", "c98c53", "8e7664"))
    xs = [-16, -8, -5.8, -4.72] + [i * 0.13 for i in range(-32, 33)] + [4.72, 5.8, 8, 16]
    points, colors = [], []
    for x in xs:
        for y, z, light, rough in profile(x):
            noise = rng.uniform(-1, 1)
            layers = 4.2 * y + 1.2 * sin(x * 1.8) + 0.65 * cos(4 * x + y) + 0.94 * z
            ripple = sin(layers + 0.8 * sin(3 * layers + 2 * x)) + 0.36 * cos(8 * x + 2 * y + 2 * z)
            vein = sin(2.2 * layers + 0.91 * x - 2.7 * z) + 0.31 * noise
            p = (x, y + 0.04 * noise * rough, z + rough * (0.14 * ripple + 0.056 * noise))
            tint = mix(shale, clay, smooth(0.46 + 0.56 * ripple))
            tint = mix(tint, iron, 0.75 * smooth(0.7 * vein + 0.33 * ripple + 0.1))
            if abs(y) < 0.01:
                # A lighter scuffed track crosses the fine, grey valley floor.
                path = hypot((x + 2.42) / 1.55, (z + 0.28) / 1.28)
                track = 1 - smooth(abs(path - 1) * 1.29)
                stain = 0.6 * cos(3.8 * x + 1.8 * z) * sin(5 * z - x) + 0.25 * noise
                tint = mix(shale, silt, smooth(0.63 + stain * 0.62))
                tint = mix(tint, iron, 0.33 * track)
            edge = smooth((abs(x) - 2.95) / 1.23)
            points.append(p)
            colors.append(mul(tint, light * (1 - 0.92 * edge) * (1 + 0.21 * noise)))

    rows = len(points) // len(xs)
    normals = [(0, 0, 0)] * len(points)
    for i in range(rows, len(points)):
        if i % rows:
            a = i - rows - 1
            for j, k, m in ((a, a + rows, a + 1), (a + 1, a + rows, i)):
                mesh.triangle(j, k, m)
                face = normal(
                    *cross(difference(points[k], points[j]), difference(points[m], points[j]))
                )
                for idx in (j, k, m):
                    normals[idx] = shift(normals[idx], face, 1)
    for p, n, c in zip(points, normals, colors):
        # Mark only the gallery clay for the fine silt and damp seams.
        mesh.vertex(p, normal(*n), c, -101, (5, 0))


def root_mat(mesh, rng):
    umber, straw = color("855032"), color("cfac77")
    # Thick lateral root across the back wall with fine roots growing down
    # around the left entrance and disappearing behind the heap.
    points = []
    for i in range(80):
        t = i / 79
        x = -3.95 + 7.4 * t
        y = 1.59 + 0.28 * sin(7 * t) + 0.12 * sin(22 * t) + 0.023 * sin(54 * t)
        z = -1.67 - 0.34 * cos(18 * t) + 0.065 * cos(49 * t)
        points.append((x, y, z))
    root(mesh, points, 0.112, umber, 7)
    for i in (6, 9, 11, 23, 26, 29, 30, 32, 36, 44, 47, 64, 70, 73):
        fall = min(points[i][1] - 0.22, rng.uniform(0.47, 1.43))
        drift = rng.uniform(-0.23, 0.38)
        primary = []
        for j in range(12):
            t = j / 11
            dx = drift * t + 0.066 * sin(8 * t) + 0.018 * sin(18 * t)
            primary.append(shift(points[i], (dx, -fall * t, 0.15 * sin(4 * t) + 0.21 * t), 1))
        root(mesh, primary, 0.032, mix(umber, straw, 0.29), 5)
        for j in (3, 6, 8):
            s = rng.choice((-1, 1))
            lateral = [
                shift(primary[j], (s * 0.055 * k, -0.021 * k * k, 0.04 * sin(k)), 1)
                for k in range(5)
            ]
            root(mesh, lateral, 0.008, straw, 3)


def hollow():
    mesh = Banks()
    rng = Random(13614)
    gallery(mesh, rng)
    clods(mesh, rng)
    root_mat(mesh, rng)
    return mesh.vertices, mesh.indices


# The exposed veins and old leaf faces have separate material IDs. A folded
# clipping retains its texture coordinates through all the bends.
PULP, LEAF = -105, -106
STRAW = color("e3c080")
FRONDS = tuple(map(color, ("b08039", "86722c", "58331d", "575528", "3e2321", "ae5823", "79341e")))


def shard(mesh, rng, p, n, along, r, w, tint):
    """A small torn, cupped blade with a dry rolled tip."""
    across = cross(n, along)
    curl = rng.uniform(0.26, 0.83)
    tilt = rng.uniform(-0.26, 0.24)
    notch = rng.choice((-1, 1))
    mesh.marker = LEAF
    for j in range(7):
        u = j / 6
        f = u - 0.5
        mid = shift(shift(p, along, r * f), n, r * (curl * f * f + 0.18 * f))
        k = len(mesh.vertices)
        for side in (-1, 0, 1):
            width = w * (0.48 + 0.52 * sin(pi * u)) * rng.uniform(0.7, 1.11)
            if j == 4 and side == notch:
                width *= 0.38
            t = side * width
            roll = tilt + f * 0.38
            q = shift(shift(mid, across, t), n, t * (roll + side * 0.31))
            q = shift(q, along, t * 0.25)
            face = normal(
                *shift(shift(n, along, -2 * curl * f - 0.18), across, -roll - 0.62 * side)
            )
            c = mix(tint, STRAW, 0.29 if not side else 0.07)
            mesh.vertex(q, face, mul(c, 0.78 + 0.24 * u), (u, 0.5 + 0.5 * side))
        if j:
            for a in (k, k + 1):
                mesh.quad(a - 3, a, a + 1, a - 2)
    mesh.marker = PULP


def tuft(mesh, rng, p, n, length):
    """Soft strands grow out of a shared clump. Flattened tapered tips."""
    a, b = basis(n)
    for _ in range(rng.randint(3, 6)):
        axis = radial(a, b, rng.random() * tau)
        along = normal(*shift(n, axis, rng.uniform(0.5, 2.8)))
        across = cross(n, axis)
        tip = shift(p, along, length * rng.uniform(0.48, 1.35))
        face = cross(across, along)
        k = len(mesh.vertices)
        for sign in (-1, 1):
            q = shift(p, across, sign * 0.005)
            mesh.vertex(q, face, mul(STRAW, 0.45), (0, 2))
        mesh.vertex(tip, face, STRAW, (1, 2))
        mesh.indices.extend((k, k + 1, k + 2))


def stem(mesh, p, direction, radius, length):
    """A split stalk with a dark woody coat and a pale pith at the break."""
    a, b = basis(direction)
    bark = color("855024")
    start = len(mesh.vertices)
    for k in range(3):
        center = shift(p, direction, k * length * 0.5)
        for i in range(6):
            out = radial(a, b, i * tau / 6)
            q = shift(center, out, radius * (1 - 0.19 * k))
            c = STRAW if k == 2 else mul(bark, 0.86 + 0.27 * cos(i * 3))
            mesh.vertex(q, out, c, (k * 0.5, int(k == 2)))
        if k:
            for i in range(6):
                j = start + k * 6 + i
                m = start + k * 6 + (i + 1) % 6
                mesh.quad(j - 6, m - 6, m, j)
    tip = mesh.vertex(shift(p, direction, length + 0.25 * radius), direction, STRAW, (1, 1))
    for j in range(6):
        mesh.indices.extend((tip - 6 + j, tip - 6 + (j + 1) % 6, tip))


CRUST_SECTORS = 42


def crust(mesh, rng):
    """Irregular radial layers of compacted pulp under the fresh debris."""
    peat, loam = color("1f1517"), color("5d3925")
    top = mesh.vertex((0.27, 0.91, -0.15), UP, loam)
    count = CRUST_SECTORS
    for j in range(1, 16):
        t = j / 15
        k = len(mesh.vertices)
        for i in range(count):
            theta = tau * i / count
            radial_dir = (cos(theta), 0, sin(theta))
            noise = rng.uniform(-1, 1)
            fold = 0.53 * sin(theta * 5 + t * 1.9) + 0.34 * cos(theta * 9 - t * 5.4) + 0.44 * noise
            height = (0.91 + fold * 0.19) * (1 - t**1.74)
            p = shift((0.27 * (1 - t), height, -0.15 * (1 - t)), radial_dir, t * (1 + 0.13 * fold))
            n = normal(*shift(UP, radial_dir, 1.36 * t**0.55))
            mesh.vertex(p, n, mix(peat, loam, smooth(0.5 + fold * 0.55)))
        for i in range(count):
            a, b = k + i, k + (i + 1) % count
            if j == 1:
                mesh.indices.extend((top, b, a))
            else:
                mesh.quad(a - count, b - count, b, a)


def crumble(mesh, rng, p, n, size, tint):
    """A crushed fragment flattened against the crust, with a torn margin."""
    along = radial(*basis(n), rng.random() * tau)
    k = len(mesh.vertices)
    grain(mesh, p, n, size * 0.57, size, tint, 0, 6, 2)
    squash = rng.uniform(0.41, 0.81)
    for i in range(k, len(mesh.vertices)):
        v = mesh.vertices[i]
        d = difference(v[:3], p)
        u = sum(a * b for a, b in zip(d, along))
        # Irregular rim and lighter ruptured surfaces inside each chip.
        q = shift(p, shift(d, along, u * (squash - 1)), rng.uniform(0.72, 1.33))
        light = rng.uniform(0.57, 1.27) * (0.44 + 0.56 * clamp(0.65 + v[4]))
        mesh.vertices[i] = (*q, *v[3:6], *mul(v[6:9], light), *v[9:])


def midden():
    """Torn cuttings, daubs of old comb, twig pith and tufts of fibre."""
    rng = Random(5716)
    mesh = Mesh(PULP)
    crust(mesh, rng)
    foot_vertex = len(mesh.vertices) - 1
    bed = mesh.vertices[:-CRUST_SECTORS]
    clumps = tuple(map(color, ("72402b", "936a41", "695236", "897765", "45261e", "584c30")))
    for v in rng.sample(bed, 142):
        p, n = v[:3], v[3:6]
        size = rng.uniform(0.04, 0.155)
        tint = rng.choice(clumps)
        crumble(mesh, rng, p, n, size, tint)
        for _ in range(2):
            if rng.random() < 0.78:
                axis = radial(*basis(n), rng.random() * tau)
                tuft(
                    mesh,
                    rng,
                    shift(shift(p, axis, size * 0.34), n, size * 0.34),
                    n,
                    size * rng.uniform(0.32, 1.18),
                )
    for v in rng.sample(bed, 214):
        p, n = v[:3], v[3:6]
        along = radial(*basis(n), rng.random() * tau)
        shard(
            mesh,
            rng,
            p,
            n,
            along,
            rng.uniform(0.11, 0.45),
            rng.uniform(0.016, 0.114),
            rng.choice(FRONDS),
        )
    for v in rng.sample(bed, 33):
        p, n = v[:3], v[3:6]
        direction = normal(*shift(n, radial(*basis(n), rng.random() * tau), 1.87))
        stem(mesh, p, direction, rng.uniform(0.006, 0.026), rng.uniform(0.09, 0.28))
    # Old crumbs flat on the gallery floor, settling around the perimeter.
    for _ in range(90):
        theta = rng.uniform(0, tau)
        radius = rng.uniform(0.86, 1.21)
        p = (radius * cos(theta), 0.012, radius * sin(theta))
        axis = radial(*basis(UP), rng.random() * tau)
        if rng.random() < 0.64:
            shard(
                mesh,
                rng,
                p,
                UP,
                axis,
                rng.uniform(0.04, 0.19),
                rng.uniform(0.02, 0.055),
                rng.choice(FRONDS),
            )
        else:
            crumble(mesh, rng, p, UP, rng.uniform(0.018, 0.066), rng.choice(clumps))
    for i, v in enumerate(mesh.vertices):
        x, y, z = v[:3]
        # Expose torn ridges. Bury the skirt in the floor so no light leaks
        # between the damp foot and the surrounding flakes.
        light = (0.22 + 0.72 * smooth(y / 0.44)) * (0.47 + 0.53 * clamp(0.61 + v[4]))
        mesh.vertices[i] = (x, y, z, *v[3:6], *mul(v[6:9], light), *v[9:])
    vertices, indices = mesh.finish(2.45, 1.25, 1.95)
    foot = vertices[foot_vertex][1] + 0.004
    return [(x, y - foot, z, *attrs) for x, y, z, *attrs in vertices], indices


def husk():
    """A bare central rib gives each worker a grip on a different end."""
    mesh = Mesh(PULP)
    rng = Random(9043)
    p = (0, 0.058, 0.135)
    for _ in range(10):
        center = shift(
            p, radial((1, 0, 0), (0, 0, 1), rng.random() * tau), rng.uniform(0.027, 0.074)
        )
        n = normal(*difference(shift(center, UP, 0.032), p))
        crumble(mesh, rng, center, n, 0.061, rng.choice((color("b57535"), color("cd9a59"))))
        tuft(mesh, rng, shift(center, n, 0.027), n, 0.052)
    # Fold an uneven stack of papery remnants around the comb. Leave
    # patches of dark pulp and the separate bare ends of the stalk visible.
    for i, tint in enumerate(("c68e32", "72591f", "9b4925", "d2a342", "796127")):
        along = radial((1, 0, 0), (0, 0, 1), tau * i / 5 + rng.uniform(-0.32, 0.32))
        n = normal(*shift(UP, along, rng.uniform(0.18, 0.76)))
        along = normal(*cross(cross(n, along), n))
        base = shift(shift(p, n, 0.021 + 0.009 * i), along, rng.uniform(-0.018, 0.026))
        shard(mesh, rng, base, n, along, rng.uniform(0.15, 0.31),
              rng.uniform(0.043, 0.083), color(tint))
        tuft(mesh, rng, base, n, 0.055)
    verts, indices = mesh.finish(0.31, 0.19, 0.244)
    mesh.vertices = [(x, y - 0.02, z + 0.122, *row) for x, y, z, *row in verts]
    stem(mesh, (0, 0, -0.03), (0, 0, 1), 0.045, 0.299)
    return mesh.vertices, indices
