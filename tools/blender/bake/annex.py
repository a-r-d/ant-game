"""A vaulted leaf pantry under the left gallery. X and Y are in worker lengths,
Z is a fraction of the depth excavated so far. The opening faces positive Z.
"""

from math import copysign, cos, exp, sin, tau
from random import Random

from banks import Banks
from chamber import difference, root
from garden import Mesh, grain
from harvest import cross
from terrain import UP, clamp, color, mix, mul, normal, shift


def arch(a, width, height, z):
    """Flatten the sill so the lowest layer of cuttings rests on the clay."""
    u, v = cos(a), sin(a)
    # The two shoulders erode at different rates. A low, almost level
    # floor curves into a roof with short crumbling lips on either side.
    x = width * copysign(abs(u) ** (0.86 if v > 0 else 0.61), u)
    y = height * copysign(abs(v) ** (0.86 if v > 0 else 0.54), v)
    ledge = 1 + 0.049 * sin(3 * a) + 0.027 * cos(7 * a - 0.8) + 0.017 * sin(11 * a)
    x = x * ledge - 0.135 * width * v
    y *= 1 + max(0, v) * (0.085 * cos(5 * a + 0.7) + 0.094 * sin(2 * a))
    return x, 0.59 + y, z


def under_gallery(x, y, z):
    # A small margin under the delivery road, from the flat gallery at
    # y=1.61 down the left ramp to its foot at x=-5.46. Work in local
    # coordinates relative to the sill at (-3.54, 0.28, -1.71).
    if y > 1.095:
        y = 1.30 - 0.205 * exp((1.095 - y) / 0.205)
    limit = -1.68 + 0.683 * y
    if x < limit + 0.24:
        x = limit + 0.24 * exp((x - limit - 0.24) / 0.24)
    return x, y, z


def annex():
    mesh = Mesh(-109)
    r = Random(4186)
    count = 56
    positions = []
    colors = []
    # Blend the outer skirt into the chamber, roll into the excavated wall
    # and close the blind end with a broad planar patch for the two diggers.
    for width, height, z, tint, rough in (
        (1.589, 0.972, -0.21, "3c2417", 0.097),
        (1.384, 0.892, -0.07, "593321", 0.095),
        (1.174, 0.812, -0.013, "653821", 0.068),
        (1.041, 0.720, 0.023, "8f552e", 0.044),
        (0.974, 0.672, 0.071, "a06135", 0.031),
        (0.935, 0.665, -0.031, "693720", 0.025),
        (0.921, 0.641, -0.307, "925731", 0.021),
        (0.908, 0.636, -0.511, "6f4528", 0.02),
        (0.905, 0.622, -0.77, "95582c", 0.018),
        (0.87, 0.599, -0.97, "654027", 0.008),
        (0.795, 0.571, -1., "8f6439", 0.003),
        (0.578, 0.403, -1., "ddb676", 0.007),
        (0.24, 0.185, -1., "c39352", 0.005),
    ):
        row = len(positions)
        for j in range(count):
            a = tau * j / count
            x, y, _ = arch(a, width, height, z)
            tooth = rough * (0.42 * sin(9 * a) + r.uniform(-0.61, 0.61))
            if 5 * count <= row <= 8 * count and y < 0.13 and abs(x) < 0.705:
                y = 0.
            else:
                y += tooth * sin(a)
            # Sink the skirt under the gallery and curl the sill out onto
            # the ground. Only the face, at z=-1, has graded footholds.
            depth = z + r.uniform(-rough, rough)
            if 0 < row <= 5 * count:
                depth += 0.044 * sin(4 * a) + (0.13 * sin(3 * a + 1) - 0.07) * clamp(y)
                depth += 0.17 * clamp(-y * 3)
            if row <= 5 * count:
                depth = max(depth, -0.249)
                if row < 4 * count:
                    depth += (z - depth) * 0.83 * clamp((-x - 0.47) * 3.3)
            positions.append(under_gallery(x + tooth * cos(a), y, depth))
            edge = 0.68 + 0.18 * sin(3 * x + 9 * y) + r.uniform(-0.12, 0.19)
            colors.append(mul(color(tint), edge if row < 10 * count else 0.86 + 0.22 * edge))
        if row:
            for j in range(count):
                a, b = row + j, row + (j + 1) % count
                mesh.quad(a - count, b - count, b, a)
    middle = len(positions)
    positions.append((0., 0.58, -1.))
    colors.append(color("b37042"))
    for j in range(count):
        mesh.indices.extend((row + j, row + (j + 1) % count, middle))
    normals = [(0, 0, 0)] * len(positions)
    for i in range(0, len(mesh.indices), 3):
        tri = mesh.indices[i:i + 3]
        a, b, c = [positions[k] for k in tri]
        face = normal(*cross(difference(b, a), difference(c, a)))
        for k in tri:
            normals[k] = shift(normals[k], face, 1)
    for p, n, c in zip(positions, normals, colors):
        mesh.vertex(p, normal(*n), c)

    # Tiny quartz flecks in the broken lip. Keep the sill and back wall free.
    for j in range(91):
        k = r.randrange(count, count * 6)
        x, y, z, nx, ny, nz, *_ = mesh.vertices[k]
        if y < -0.13 or y > 1.20 or x < -1.58 + 0.683 * y:
            continue
        size = r.uniform(0.018, 0.074 if k < count * 4 else 0.043)
        p = (x + size * nx * 0.54, y + size * ny * 0.54, z + size * nz * 0.54)
        c = mix(color("6b351b"), color("d4b575"), r.random() ** 7)
        grain(mesh, p, (nx, ny, nz), size * 0.75, size, c, 1, 5, 2)

    # Tapering roots crossing the rim. Convert the chamber root markers to
    # the annex material so only this instance follows the excavation.
    roots = Banks()
    line = []
    for j in range(25):
        t = j / 24
        a = 0.70 + 2.34 * t
        x, y, z = arch(a, 1.08, 0.706, 0.066 + sin(t * 19) * 0.024)
        line.append(under_gallery(x, y, z + 0.044 * sin(4 * a) + 0.13 * sin(3 * a + 1) - 0.07))
    root(roots, line, 0.033, color("c39155"), 6)
    for j in (1, 3, 6, 14, 18, 20, 22):
        strand = [shift(line[j], (0.02 * sin(i * 1.84), -0.024 * i, 0.01 * i), 1) for i in range(6)]
        root(roots, strand, 0.012, color("d6ad68"), 4)
    # An exposed root follows the crumbling margin of the delivery road.
    # Tuck its lower tip back into the clay. The thinner laterals hang
    # loose over the lip rather than tracking the same slope.
    trail = []
    for j in range(17):
        t = j / 16
        x = -0.71 - 0.773 * t + 0.042 * sin(16 * t)
        y = 1.233 - 1.19 * t - 0.032 * cos(12 * t)
        z = 0.052 - 0.161 * t + 0.036 * sin(21 * t)
        trail.append((x, y, z))
    root(roots, trail, 0.042, color("b27949"), 5)
    for j in (3, 7, 11):
        strand = [shift(trail[j], (0.025 * sin(i * 1.41), -0.046 * i, 0.019 * i), 1) for i in range(5)]
        root(roots, strand, 0.015, color("d6ae68"), 4)

    # Small aggregates on the upper ledge and ramp. Clamp each radius
    # against the road envelope so no stone penetrates a worker's stance.
    for j in range(24):
        if j < 10:
            x = r.uniform(-0.79, 0.55)
            y = r.uniform(1.226, 1.28)
            z = r.uniform(-0.153, -0.083)
            axis = UP
        else:
            x, y, z = trail[j - 8]
            x -= r.uniform(0.005, 0.041)
            z -= 0.047
            axis = normal(-1.61, 1.10, 0.42)
        clearance = min(1.33 - y, ((1.92 + x) * 1.61 - (y + 0.28) * 1.1) / 1.95)
        size = min(clearance, r.uniform(0.052, 0.112))
        c = mix(color("67351a"), color("c98a56"), r.random() ** 3)
        grain(mesh, (x, y, z), axis, 0.92 * size, size, c, 1, 5, 1)
    start = len(mesh.vertices)
    for v in roots.vertices:
        mesh.vertex(v[:3], v[3:6], v[6:9], (0, 2))
    mesh.indices.extend(start + i for i in roots.indices)
    return mesh.vertices, mesh.indices


def store_leaf():
    """Cupped green scrap. A light broken rim surrounds an oblique midrib."""
    mesh = Mesh(-110)
    cols = (-1, -0.945, -0.61, -0.068, 0, 0.068, 0.63, 0.95, 1)
    for i in range(19):
        u = i / 18
        row = len(mesh.vertices)
        w = 0.135 + 0.054 * sin(3.6 * u)
        for v in cols:
            torn = v > 0.8 and i in (4, 5, 6)
            bevel = 0.02 * cos(i * 2.6) if abs(v) == 1 else 0
            side = v * (0.79 if torn else 1.0) + bevel
            x = 0.545 * (u - 0.5) + 0.045 * side + 0.034 * side * side
            z = -side * w
            fold = 0.12 * (u - 0.5) ** 2 + 0.049 * side ** 2
            h = fold + 0.017 * side * sin(5 * u) + (0.004 if not v else 0)
            n = normal(-0.41 * (u - 0.5), 1, 0.57 * side + 0.11 * sin(5 * u))
            c = mix(color("378325"), color("96c933"), clamp(u + 0.17 * v))
            if v == 0 or abs(v) == 1 or i in (0, 18):
                c = mix(c, color("d8e355"), 0.67)
            mesh.vertex((x, h, z), n, c, (u, 0.5 + 0.5 * v))
        if i:
            for j in range(len(cols) - 1):
                a = row + j
                mesh.quad(a - len(cols), a, a + 1, a + 1 - len(cols))
    return mesh.vertices, mesh.indices
