"""Vector arithmetic shared by the stream bank and foraging plants."""

from math import cos, sin, hypot

UP = (0, 1, 0)
WATER = -2.95


def mul(v, k):
    return tuple(x * k for x in v)


def shift(p, v, k, rise=0):
    return (p[0] + k * v[0], p[1] + k * v[1] + rise, p[2] + k * v[2])


def mix(a, b, t):
    return tuple(x + (y - x) * t for x, y in zip(a, b))


def normal(x, y, z):
    return mul((x, y, z), 1 / hypot(x, y, z))


def clamp(x):
    return min(1, max(0, x))


def angle(a):
    return (cos(a), 0, sin(a))


def color(hexcode):
    return tuple((v / 255) ** 2.2 for v in bytes.fromhex(hexcode))
