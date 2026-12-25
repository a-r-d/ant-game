"""A fresh cutting separated along two scalloped seams, in jaw coordinates."""

from math import cos, pi, sin

from chamber import difference
from garden import Mesh
from harvest import cross
from terrain import color, mix, mul, normal


# The worker holds the near end at the origin. The gardener works backward
# from the tip. Keep these sockets aligned with both workers in the client.
GRIPS = (0.0, 0.27, 0.45, 0.62)
WIDTHS = (0.0, 0.038, 0.083, 0.22, 0.38, 0.55, 0.72, 0.87, 0.975, 1.0)
COLUMNS = tuple(-x for x in reversed(WIDTHS[1:])) + WIDTHS
GREEN, LIME, RIB, PITH = map(color, ("277333", "68aa37", "b1d345", "e6e270"))


def seam(index, f):
    """One boundary sampled by both sides of a cut, including each tooth."""
    teeth = 0.005 * f * f * sin(29 * f + index)
    if index == 0:
        return 0.095 * f * f + teeth
    if index == 3:
        return GRIPS[index] - 0.091 * f * f + teeth
    bow = 0.026 * cos(pi * f + 0.46 * index) - 0.026 * cos(0.46 * index)
    return GRIPS[index] + bow + 0.019 * f + teeth


def surface(z, f, side):
    """Two thin skins cup around a thick rib. Fold back the bitten edge."""
    u = z / GRIPS[-1]
    a = abs(f)
    span = 0.132 + 0.058 * sin(pi * u) + 0.008 * sin(17 * z + f)
    # Two small bites and a torn shoulder left by the forager.
    notch = max(0, 1 - abs(z - 0.168) * 26) if f < 0 else max(0, 1 - abs(z - 0.518) * 35)
    width = span - a**2 * (0.021 * notch + 0.004 * sin(88 * z + f))
    rib = max(0, 1 - (a / 0.085) ** 2)
    curl = 0.021 * f * f + 0.009 * f * sin(12 * z) + 0.003 * a * cos(56 * z + f)
    return (f * width, curl + side * (0.003 + 0.009 * rib), z)


def blade(mesh, segment, rows, side):
    start = len(mesh.vertices)
    for j in range(rows + 1):
        t = j / rows
        for i, f in enumerate(COLUMNS):
            lo, hi = seam(segment, f), seam(segment + 1, f)
            z = (1 - t) * lo + t * hi
            p = surface(z, f, side)
            du = difference(surface(z + 0.001, f, side), surface(z - 0.001, f, side))
            dv = difference(surface(z, f + 0.001, side), surface(z, f - 0.001, side))
            n = mul(normal(*cross(du, dv)), side)
            u = z / GRIPS[-1]
            c = mix(GREEN, LIME, 0.52 + 0.26 * sin(17 * z + f) + 0.14 * f)
            if abs(f) < 0.08:
                c = mix(c, RIB, 0.82 if f == 0 else 0.43)
            if abs(f) == 1 or z == seam(0, f) or z == seam(3, f):
                c = mix(c, PITH, 0.58)
            k = mesh.vertex(p, n, c, (u, 0.5 + f / 2))
            if i and j:
                a = k - len(COLUMNS)
                if side == 1:
                    mesh.quad(a - 1, k - 1, k, a)
                else:
                    mesh.quad(a - 1, a, k, k - 1)
    return start


def piece(segment, rows):
    mesh = Mesh(-107)
    top = blade(mesh, segment, rows, 1)
    bottom = blade(mesh, segment, rows, -1)
    stride = len(COLUMNS)
    # Close the outer edge and each tear with a pale line of exposed tissue.
    boundary = [
        *range(stride - 1),
        *(j * stride + stride - 1 for j in range(rows)),
        *range((rows + 1) * stride - 1, rows * stride, -1),
        *(j * stride for j in range(rows, 0, -1)),
    ]
    for a, b in zip(boundary, boundary[1:] + boundary[:1]):
        x, _, z = difference(mesh.vertices[b][:3], mesh.vertices[a][:3])
        n = normal(z, 0, -x)
        k = len(mesh.vertices)
        for i in (top + a, top + b, bottom + b, bottom + a):
            v = mesh.vertices[i]
            mesh.vertex(v[:3], n, PITH, v[9:11])
        mesh.quad(k, k + 1, k + 2, k + 3)
    return mesh.vertices, mesh.indices


def ration():
    return piece(0, 14)


def flake():
    return piece(1, 9)


def tip():
    return piece(2, 9)
