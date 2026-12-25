"""The low vault next to the nursery, in the same units as the main cutaway."""

from math import cos, hypot, pi, sin
from random import Random

from banks import Banks
from chamber import clods, difference, root, smooth
from garden import Mesh, grain
from harvest import cross
from terrain import color, mix, mul, normal, shift


def egg():
    """Jaw-centred pivot. The long axis lies across the mandibles."""
    mesh = Mesh(-104)
    ivory = color("f4e9cc")
    grain(mesh, (0, 0, 0), (1, 0, 0), 0.093, 0.057, ivory, 1, 12, 8)
    # The reusable grain has a shaded base at its negative pole. Here the
    # axis is horizontal. Darken the underside and both poles equally.
    for i, v in enumerate(mesh.vertices):
        light = 0.39 + 0.61 * smooth(0.57 + 0.69 * v[4])
        mesh.vertices[i] = (*v[:6], *mul(ivory, light), *v[9:])
    return mesh.vertices, mesh.indices


def profile(x):
    """The cut face curls back into a narrower room with a single low arch."""
    side = smooth((abs(x) - 3.05) / 1.25)
    width = x + 2.48
    for y in (-9, -3, -1.3, -0.93, -0.72, -0.53, -0.34, -0.19, -0.09):
        yield y, 2.28, 0.33, 0.63
    for i in range(25):
        z = 2.24 - 0.17 * i
        # Compact the floor along the nurse's path.
        wear = smooth((z + 1.95) / 1.6)
        yield side * 0.53, z, 0.42 + 0.36 * wear, 0.06
    ceiling = 2.37 - 0.44 * side + 0.08 * cos(x * 2.7)
    for i in range(26):
        t = i / 25
        y = ceiling * t + side * 0.53
        arch = hypot((width + 0.05 * sin(8 * y)) / 0.69, max(0, y - 0.22) / 0.79)
        depth = smooth((1.11 - arch) / 0.51)
        lip = 0.15 * smooth(1 - abs(arch - 1.04) * 3.2)
        z = -2.17 - 0.34 * sin(pi * t) - 2.38 * depth + lip + 0.62 * side * smooth(t * 4)
        light = (0.56 + lip - 0.32 * t) * (1 - 0.985 * smooth(depth * 1.7))
        if i == 0:
            yield y, z, 0.35 * (1 - depth), 0.05
        else:
            yield y, z, light, 0.66 - 0.39 * smooth((1 - abs(width)) * 4)
    for i in range(1, 12):
        t = i / 11
        yield ceiling + 0.53 * side + 0.49 * sin(
            t * 2.6
        ), -2.17 + 0.62 * side + 2.51 * t, 0.29, 0.71
    for y in (3, 3.23, 3.51, 3.82, 4.5, 6, 9, 15):
        yield y + 0.53 * side, 0.34 + 0.62 * side, 0.28, 0.72


def vault(mesh, rng):
    sand, clay, coal = map(color, ("d99a63", "9f5534", "472a23"))
    silt, loam = map(color, ("c6854f", "78472e"))
    xs = [-16, -9, -6, -4.75] + [i / 10 for i in range(-42, 43)] + [4.75, 6, 9, 16]
    points, tints = [], []
    for x in xs:
        for y, z, light, roughness in profile(x):
            # Rounded bands of ochre follow the curve of the hollow.
            height = y + 0.18 * sin(1.7 * x + 0.31 * z) + 0.06 * sin(5 * x - z)
            band = sin(8.3 * height) + 0.38 * cos(14 * height - x)
            grain = rng.uniform(-0.045, 0.045)
            ridge = 0.047 * band + 0.059 * cos(7 * x + 4 * z - y) + grain
            points.append((x, y + grain * roughness, z + ridge * roughness))
            tint = mix(clay, sand, smooth(0.41 + 0.29 * band + 4 * grain))
            tint = mix(tint, coal, 0.67 * smooth(0.21 - band))
            edge = 1 - 0.95 * smooth((abs(x) - 2.81) / 1.29)
            # Soft contact under the queen's body. Legs have their own depth shadows.
            if abs(y) < 0.04:
                mottling = sin(5 * x - z) * cos(7 * z + x) + 0.45 * sin(13 * x + 5 * z)
                bed = mix(loam, silt, smooth(0.57 + 0.22 * mottling + 4 * grain))
                tint = mix(tint, bed, 0.82)
                crosswise = 0.927 * (z + 0.28) - 0.375 * (x - 0.12)
                edge *= 0.22 + 0.78 * smooth(hypot(x / 1.7, crosswise / 0.8))
            tints.append(mul(tint, edge * light * (1 + 3 * grain)))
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
                for index in (j, k, m):
                    normals[index] = shift(normals[index], face, 1)
    for p, n, tint in zip(points, normals, tints):
        mesh.vertex(p, normal(*n), tint, -101)


def tendrils(mesh, rng):
    """A decaying main root frames the entrance and exposes fine lateral roots."""
    bark, ivory = color("a9774c"), color("d7ab73")
    for x, z, drop, drift, radius in (
        (-3.04, -1.07, 2.23, -0.19, 0.066),
        (-1.96, -1.54, 1.13, 0.19, 0.036),
        (-1.59, -1.33, 0.72, -0.09, 0.016),
        (0.43, -1.32, 0.86, -0.37, 0.025),
        (1.83, -1.46, 1.43, 0.66, 0.047),
        (2.64, -1.23, 2.52, -0.17, 0.082),
        (2.79, -1.31, 1.98, 0.13, 0.031),
    ):
        trunk = []
        for j in range(17):
            t = j / 16
            dx = drift * t + 0.061 * sin(x * 3 + t * 9) + 0.034 * sin(t * 22)
            trunk.append((x + dx, 3.02 - drop * t, z + 0.097 * sin(5 * x + t * 11)))
        root(mesh, trunk, radius, bark, 6)
        for j in range(4, 16, 2):
            direction = rng.choice((-1, 1))
            reach = rng.uniform(0.18, 0.48)
            branch = []
            for k in range(7):
                t = k / 6
                dx = direction * reach * (0.89 * t + 0.13 * sin(6 * t))
                branch.append(shift(trunk[j], (dx, -reach * t**1.4, 0.11 * sin(t * 4)), 1))
            root(mesh, branch, radius * 0.27, mix(bark, ivory, 0.45), 4)
            p = branch[3]
            fork = [shift(p, (0, -1, 0.39), k * 0.052, -0.01 * k * k) for k in range(4)]
            root(mesh, fork, radius * 0.11, ivory, 3)

    # An older broken root exposed where the gallery intersects the wall.
    vine = []
    for i in range(23):
        t = i / 22
        vine.append(
            (
                -3.7 + t * 1.66 + 0.075 * sin(13 * t),
                1.64 - t * 0.39 + 0.055 * sin(19 * t),
                -2.72 + 0.73 * sin(pi * t) + 0.073 * cos(14 * t),
            )
        )
    root(mesh, vine, 0.062, mul(bark, 0.55), 6)
    for i, reach in ((7, 0.77), (9, 0.38), (12, 0.27), (16, 0.22)):
        branch = []
        for j in range(10):
            t = j / 9
            dx = 0.05 * (sin(9 * t + i) - sin(i)) - 0.34 * t * reach
            branch.append(shift(vine[i], (dx, -reach * t, 0.07 * sin(t * 6)), 1))
        root(mesh, branch, 0.016, bark, 4)


def alcove():
    mesh = Banks()
    rng = Random(7418)
    vault(mesh, rng)
    clods(mesh, rng)
    tendrils(mesh, rng)
    return mesh.vertices, mesh.indices
