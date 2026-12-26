"""An excavated chamber, in worker body lengths. The cut faces look toward +Z."""

from math import cos, hypot, sin, tau
from random import Random

from banks import Banks
from harvest import cross
from terrain import UP, clamp, color, mix, mul, normal, shift


# Keep these shelf heights, ramp endpoints and opening centers in sync with
# the workers. The lip is behind the working floor, which ends at Z = -1.7.
GALLERIES = ((-3.85, 1.61), (3.68, 1.36))
CLAY, OCHRE, PEAT = map(color, ("83452b", "c78547", "48281d"))


def smooth(t):
    t = clamp(t)
    return t * t * (3 - 2 * t)


def difference(a, b):
    return tuple(x - y for x, y in zip(a, b))


def section(x):
    """From the lower cut face to the roof, without seams at the tunnels."""
    a = abs(x)
    mouth, height = GALLERIES[x > 0]
    distance = x - mouth
    wing = smooth((a - 1.9) / 1.15)
    shelf = height * wing * clamp((5.46 - a) / 1.1)
    slope = smooth((a - 5.2) / 1.4)
    # Cut through several layers of packed soil at the near edge.
    for y in (-9, -4, -2, -1.6, -1.25, -1, -0.88, -0.76, -0.62, -0.47, -0.33, -0.22, -0.1):
        yield y, 1.93, 0.44, 1
    for i in range(17):
        # Keep the three beds and the workers' paths level.
        z = 1.88 - i * 0.227
        yield 0, z, 0.82, 0.09
    # An undercut ledge beneath each gallery. In the central bay, the rows
    # spread out towards the back to form the foot of the hollow.
    for i in range(1, 7):
        t = i / 6
        z = -1.752 - 0.205 * t - 0.154 * sin(t * 4.0) * clamp(shelf / 0.9)
        yield t * shelf, z, 0.42 + 0.26 * t, 0.62 * sin(t * tau / 2) * clamp(shelf / 1.1)
    for z, light in ((-2.04, 0.85), (-2.18, 0.82), (-2.38, 0.62), (-2.50, 0.41)):
        yield shelf, z, light, 0.035
    # Sink an arched channel into the solid wall. The floor of each bore
    # continues the shelf into the dark, beyond the workers' turnaround.
    crown = 3.83 + 0.11 * sin(x * 2.1) - 0.2 * slope
    for i in range(26):
        t = i / 25
        h = (crown - shelf) * t
        u = (distance + 0.055 * sin(5 * h + x) * smooth(h * 2.5)) / (0.86 + 0.07 * sin(3.2 * x))
        v = max(0, (h - 0.38) / 1.03)
        radius = hypot(u, v)
        depth = smooth((1.06 - radius) / 0.47)
        lip = max(0, 1 - abs(radius - 1.07) * 5)
        z = -2.9 + 0.117 * cos(1.85 * x + h) + 0.06 * lip - (1.53 + smooth(h * 2.0)) * depth
        light = (0.57 + 0.10 * lip - 0.21 * t) * (1 - 0.995 * smooth(depth * 1.6))
        if i == 0:
            yield shelf, -2.62 - 0.53 * depth, 0.29 * (1 - 0.79 * depth), 0
        yield shelf + h, z, light, 0.72 * smooth(t * 10) * smooth((1 - t) * 14)
    # A broken vault rolls forward into the top edge of the section.
    for y, z in (
        (4.02, -2.49),
        (4.12, -2.22),
        (4.26, -1.72),
        (4.36, -1.1),
        (4.4, -0.54),
        (4.42, -0.12),
        (4.33, 0.21),
        (4.29, 0.43),
    ):
        yield y + 0.068 * sin(2 * x + z) - 0.31 * slope, z, 0.43, 0.54
    for y in (4.51, 4.62, 4.75, 4.98, 5.2, 5.48, 5.77, 6.2, 7, 9, 16):
        yield y, 0.5, 0.47, 0.68


def hollow(mesh, rng):
    """Weathered strata. Bake contact darkening from the surrounding relief."""
    half = [i * 0.125 for i in range(44)] + [5.46, 5.72, 6.12, 6.8, 8, 11, 16]
    # The ramp breaks at 4.36, slightly inside the nearest grid sample.
    half[35] = 4.36
    xs = [-x for x in half[:0:-1]] + half
    positions, tints = [], []
    for x in xs:
        for y, z, light, roughness in section(x):
            bedding = y + 0.11 * sin(x * 2.5 + z) + 0.18 * cos(x * 0.92 - z)
            band = sin(7 * bedding + sin(13 * bedding - x))
            ripple = sin(8 * x + 2 * y + 3 * z) + cos(4 * x - 11 * y + z)
            jut = 0.042 * ripple + 0.04 * band + rng.uniform(-0.055, 0.055)
            grain = rng.uniform(-0.026, 0.026) + 0.017 * ripple
            # The side walls curl around the ledges, leaving both ramps open.
            wall = smooth((abs(x) - 5.46) / 1.05)
            side = wall * smooth((1.85 - z) / 3.65)
            p = (x, y + grain * roughness + 0.77 * side, z + roughness * jut + 1.28 * side)
            # Diggers brace on the same panel as the bank retreats. Leave
            # the outer lip broken but grade the footholds to within a claw.
            if 2.875 <= x <= 4.25 and 0.18 < y < 1.18 and -2.035 < z < -1.75:
                p = (*p[:2], -1.95 + 0.14 * (p[2] + 1.95))
            positions.append(p)
            tint = mix(CLAY, OCHRE, smooth(0.38 + 0.21 * band + 0.18 * ripple))
            tint = mix(tint, PEAT, 0.69 * smooth(0.12 - 0.82 * band))
            edge = smooth((abs(x) - 4.6) / 1.98)
            light *= (1 - edge * 0.93) * (1 - 0.94 * smooth((abs(y - 1.4) - 3) / 1.6))
            # A little extra occlusion under the fungus, cache and brood.
            if abs(y) < 0.01:
                bed = min(
                    hypot(x / 2.04, (z + 0.64) / 1.19),
                    hypot((x + 3.45) / 0.95, (z + 0.24) / 0.77),
                    hypot((x - 3.47) / 0.95, (z + 0.22) / 0.77),
                )
                light *= 0.19 + 0.81 * smooth((bed - 0.64) / 0.61)
            tints.append(mul(tint, light * rng.uniform(0.69, 1.10)))

    count = len(positions) // len(xs)
    normals = [(0, 0, 0)] * len(positions)
    for i in range(count, len(positions)):
        if i % count:
            a = i - count - 1
            for j, k, end in ((a, a + count, a + 1), (a + 1, a + count, i)):
                mesh.triangle(j, k, end)
                face = normal(
                    *cross(
                        difference(positions[k], positions[j]),
                        difference(positions[end], positions[j]),
                    )
                )
                for idx in (j, k, end):
                    normals[idx] = shift(normals[idx], face, 1)
    for i, p in enumerate(positions):
        row = i % count
        adjacent = [
            j
            for j in (i + count, i + 1, i - count, i - 1)
            if 0 <= j < len(positions) and abs(j % count - row) <= 1
        ]
        n = normal(*normals[i])
        cavity = 0
        for j in adjacent:
            d = normal(*difference(positions[j], p))
            cavity += max(0, sum(a * b for a, b in zip(d, n)))
        # Only these five wall rows are behind the optional leaf pantry.
        # Its growth must leave the shelf road and the foot of the ramp fixed.
        door = int(-4.5 < p[0] < -2.6 and 30 <= row < 35)
        # Recess the last floor row too. Otherwise the stretched triangle
        # up to row 30 cuts through the floor behind the three wing beds.
        if 2.6 < p[0] < 4.5 and 29 <= row < 35:
            door = 2
        # The garden passage straddles the foot of the shelf and the
        # central wall. Clear the shelf and the wall above it together.
        if 1.5 <= abs(p[0]) <= 2.5 and row >= 29 and p[1] <= 1.09:
            door = 3 if p[0] < 0 else 4  # annex on the left, waste on the right
        mesh.vertex(p, n, mul(tints[i], 1 / (1 + 1.25 * cavity)), -101, (door, 0))


def clods(mesh, rng):
    """Scatter broken aggregates and small mineral inclusions on the cut."""
    slate = color("84756b")
    bank = mesh.vertices.copy()
    for _ in range(466):
        v = rng.choice(bank)
        x, y, z = v[:3]
        if abs(x) > 5.58 or y > 5.2 or y < -1.35 or z < -3.28:
            continue
        # Avoid both roads and leave the stage clear between the beds.
        if -2.48 < z < -1.77 and abs(x) >= 3.05:
            continue
        if -1.77 <= z <= 1.89 and abs(y) < 0.02:
            if z < 1.55 and abs(x) < 4.8:
                continue
        n = v[3:6]
        u = normal(*cross(n, UP if abs(n[1]) < 0.75 else (1, 0, 0)))
        w = cross(n, u)
        tint = mix(v[6:9], slate, 0.034 if rng.random() > 0.12 else 0.26)
        size = 0.025 + rng.random() ** 2 * 0.118
        if y < 0.12 and z < 1.89:
            size *= 0.24
        p = shift(v[:3], n, -size * 0.12)
        h = size * rng.uniform(0.53, 1.13)
        phase = rng.random() * tau
        facets = 5
        # Inclusions on either passage must recede with their host clay.
        door = v[9] if v[9] in (2, 3, 4) else 0
        for j in range(facets):
            t = phase + j * tau / facets
            out = shift(mul(u, cos(t)), w, sin(t))
            d = size * rng.uniform(0.78, 1.22)
            for k, rise in ((1.15, -0.41), (0.72, 0.53)):
                q = shift(shift(p, out, k * d), n, h * rise)
                g = normal(*shift(out, n, rise))
                c = mul(tint, 0.14 if rise < 0 else rng.uniform(0.53, 1.36))
                mesh.vertex(q, g, c, -101, (door, 1))
        top = mesh.vertex(shift(p, n, h), n, mul(tint, 1.34), -101, (door, 1))
        for j in range(facets):
            a = top - 2 * facets + 2 * j
            b = top - 2 * facets + 2 * ((j + 1) % facets)
            mesh.triangle(a, b, a + 1)
            mesh.triangle(a + 1, b, b + 1)
            mesh.triangle(a + 1, b + 1, top)


def root(mesh, points, radius, tint, sides):
    """A tapering, fluted strand with a continuous frame through its bends."""
    u = (0, 0, 1)
    for i, p in enumerate(points):
        t = i / (len(points) - 1)
        before, after = points[max(0, i - 1)], points[min(i + 1, len(points) - 1)]
        axis = normal(*difference(after, before))
        v = normal(*cross(axis, u))
        u = cross(v, axis)
        width = radius * (1 - 0.94 * t) * (1 + 0.15 * sin(26 * t))
        start = len(mesh.vertices)
        for j in range(sides):
            a = tau * j / sides
            n = shift(mul(u, cos(a)), v, sin(a))
            q = shift(p, n, width * (1 + 0.11 * cos(a * 3)))
            c = mul(tint, (0.92 + 0.27 * cos(a * 3)) * (0.49 + 0.76 * t))
            mesh.vertex(q, n, c, -101, (0, 2))
        if i:
            for j in range(sides):
                a = start + j
                b = start + (j + 1) % sides
                mesh.triangle(a - sides, b - sides, a)
                mesh.triangle(a, b - sides, b)


def roots(mesh, rng):
    """Taproots enter the vault in groups. Fine laterals uncurl in the air."""
    cinnamon, straw = color("a6693e"), color("e3bf86")
    for x, z, length, drift, radius in (
        (-5.26, -0.26, 2.79, 0.45, 0.088),
        (-4.94, -0.37, 1.41, -0.41, 0.044),
        (-4.08, -1.07, 0.87, -0.41, 0.022),
        (-2.25, -1.32, 1.75, 0.41, 0.055),
        (-1.96, -1.10, 1.13, -0.26, 0.023),
        (-0.93, -0.37, 0.91, -0.46, 0.031),
        (0.79, -1.28, 1.06, 0.48, 0.033),
        (1.8, -1.27, 1.34, 0.59, 0.045),
        (3.43, -0.21, 0.92, -0.24, 0.037),
        (4.65, -1.22, 2.25, -0.34, 0.075),
        (4.93, -1.66, 1.48, 0.13, 0.037),
        (5.23, -0.31, 2.65, -0.19, 0.044),
    ):
        trunk = []
        tint = mix(cinnamon, straw, 0.48 - 4 * radius)
        for j in range(14):
            t = j / 13
            wobble = sin(8 * t + z) * 0.091 + cos(19 * t + x) * 0.051
            trunk.append((x + drift * t + wobble, 4.74 - t * length, z + 0.11 * sin(x + t * 9)))
        root(mesh, trunk, radius, tint, 6)
        for j in range(3, 13, 2):
            p = trunk[j]
            reach = rng.uniform(0.24, 0.67) * (1.26 - j * 0.05)
            s = rng.choice((-1, 1))
            curl = rng.uniform(0.02, 0.071)
            branch = []
            for k in range(6):
                t = k / 5
                dx = s * (reach * 0.69 * t + 0.066 * reach * sin(8 * t))
                height = curl * sin(3.65 * t) - reach * (0.49 * t + 0.46 * t * t)
                branch.append((p[0] + dx, p[1] + height, p[2] + 0.13 * reach * sin(5 * t)))
            root(mesh, branch, 0.24 * radius, mix(tint, straw, 0.28), 3)
            if j in (5, 9):
                tip = branch[2]
                fork = [shift(tip, (-s, -2, 0.2), 0.052 * k, -0.023 * k * k) for k in range(3)]
                root(mesh, fork, 0.12 * radius, straw, 3)

    # Two shallow perennial roots trapped in the exposed near bank.
    for left, y, reach in ((-5.4, -0.43, 4.7), (1.4, -0.67, 4.2)):
        points = []
        for j in range(29):
            x = left + reach * j / 28
            h = y + 0.077 * sin(x * 3.4) + 0.039 * sin(8 * x)
            points.append((x, h, 1.93 + 0.085 * sin(x * 3.2)))
        root(mesh, points, 0.059, mul(cinnamon, 0.37), 5)


def chamber():
    """Static cutaway. Vertex UV.y distinguishes soil (0), clods (1) and roots (2).

    Each road runs from (mouth, shelf, -3.6) to (mouth, shelf, -2.18),
    then out to |X| = 4.36. The ramp descends linearly to |X| = 5.46.
    """
    mesh = Banks()
    rng = Random(52013)
    hollow(mesh, rng)
    clods(mesh, rng)
    roots(mesh, rng)
    return mesh.vertices, mesh.indices


def clod():
    """One jawful of laterite with smaller, damp aggregates on its skin."""
    from garden import Mesh, grain

    mesh = Mesh(-108)
    rng = Random(6348)
    clay, sand, shale = map(color, ("e68838", "ffbc59", "865138"))
    grain(mesh, (0, 0, 0), UP, 0.78, 0.91, clay, 0, 8, 4)
    for i in range(7):
        a = 2.4 * i
        n = normal(cos(a), rng.uniform(-0.65, 0.65), sin(a))
        c = mix(clay, shale if i % 2 else sand, rng.random())
        grain(mesh, mul(n, 0.79), n, 0.24, rng.uniform(0.19, 0.36), c, 1, 5, 2)
    for i, v in enumerate(mesh.vertices):
        p = mul(v[:3], rng.uniform(0.91, 1.07))
        mesh.vertices[i] = (*p, *v[3:6], *mul(v[6:9], rng.uniform(0.54, 1.31)), *v[9:])
    return mesh.vertices, mesh.indices
