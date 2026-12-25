"""Deterministic stream banks, understorey and shallows in worker body lengths."""

from math import cos, sin, tau, hypot
from random import Random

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


# Cross section from submerged silt to the clear trail, then up to the forest.
PROFILE = [
    (5, -4.6),
    (6.5, -3.7),
    (7.6, -3.1),
    (8.3, -2.78),
    (9, -2.27),
    (9.7, -1.77),
    (10.2, -1.12),
    (10.7, -0.67),
    (11.15, -0.35),
    (11.5, -0.15),
    (12.25, -0.075),
    (13, 0),
    (14, 0),
    (15, 0),
    (16, 0),
    (17.5, 0),
    (19, 0),
    (21, 0),
    (23, 0),
    (25, 0),
    (28, 0),
    (31, 0),
    (34, 0),
    (38, 0),
]


def ground(x, side, i):
    z, y = PROFILE[i]
    outside = clamp((abs(x) - 2) / 1.7)
    # Drift the shoreline without moving the walkable strip under the log ends.
    shore = (
        sin(0.41 * x + side) + 0.47 * cos(0.83 * x - 0.32 * z) + 0.28 * sin(1.7 * x + side * z)
    )
    z += outside * clamp((18 - z) / 7) * shore
    h = (
        0.27 * sin(z * 0.91 + side * x * 0.45)
        + 0.13 * cos(z * 2.28 + x)
        + 0.1 * sin(x * 4.1 + z * 3.2)
        + 0.06 * cos(x * 5.8 - side * z * 2.6)
    )
    y += outside * h
    return (x, y, side * z)


class Banks:
    def __init__(self):
        self.rng = Random(8801)
        self.vertices = []
        self.indices = []

    def vertex(self, p, n, c, tag=-2):
        self.vertices.append((*p, *n, *c, 0, 0, tag))
        return len(self.vertices) - 1

    def triangle(self, a, b, c):
        self.indices.extend((a, b, c))

    def surface(self, row, columns, reverse=False):
        for j in range(columns - 1):
            a = row + j
            b = a + columns
            if reverse:
                self.triangle(a, a + 1, b)
                self.triangle(b, a + 1, b + 1)
            else:
                self.triangle(a, b, a + 1)
                self.triangle(b, b + 1, a + 1)

    def water(self, xs):
        for i in range(17):
            z = (i - 8) * 1.5
            row = len(self.vertices)
            for x in xs:
                shallow = clamp(
                    (abs(z) - 2.3 + 0.75 * sin(x * 0.51) + cos(0.89 * z - x)) * 0.16
                )
                c = mix(color("103b3d"), color("29594e"), shallow)
                shade = 0.76 + 0.18 * cos(0.7 * x + 0.64 * z) + 0.07 * sin(1.2 * x - 1.3 * z)
                # Soft ambient occlusion below the twig is independent of sun direction.
                shade *= 0.54 + 0.46 * clamp((abs(x) - 1) / 3)
                self.vertex((x, WATER, z), UP, mul(c, shade), -3)
            if i:
                self.surface(row - len(xs), len(xs))

    def terrain(self, xs, side):
        r = self.rng
        surface = []
        for i, (z, _) in enumerate(PROFILE):
            edge = []
            row = len(self.vertices)
            for x in xs:
                p = ground(x, side, i)
                edge.append(p)
                a = ground(x - 0.3, side, i)
                b = ground(x + 0.3, side, i)
                u = ground(x, side, max(i - 1, 0))
                v = ground(x, side, min(i + 1, len(PROFILE) - 1))
                n = normal((a[1] - b[1]) / 0.6, 1, (u[1] - v[1]) / (v[2] - u[2]))
                moss = clamp(
                    (0.72 * sin(1.35 * x + z) + 0.55 * cos(x * 0.36 - z * 0.82) + 0.35)
                    * clamp((abs(x) - 2) / 1.4)
                )
                soil = mix(color("40281a"), color("724929"), r.random())
                c = mix(soil, color("475719"), moss)
                damp = 0.43 + 0.57 * clamp((p[1] - WATER) * 0.49)
                self.vertex(p, n, mul(c, damp * r.uniform(0.7, 1.2)))
            surface.append(edge)
            if i:
                self.surface(row - len(xs), len(xs), side < 0)

        def sample(near=False, shoulder=False):
            # Place roots on a real triangle, including the ragged shoreline.
            while True:
                j = r.randrange(len(xs) - 1)
                if shoulder:
                    j = len(xs) // 2 + r.choice((-8, -7, -6, 5, 6, 7))
                    i = r.randrange(9, 16)
                else:
                    i = r.randrange(4, 11 if near else len(PROFILE) - 1)
                a, b = surface[i][j : j + 2]
                c, d = surface[i + 1][j : j + 2]
                if r.random() < 0.5:
                    a = d
                p = mix(a, mix(b, c, r.random()), r.random())
                if abs(p[0]) > (2.65 if shoulder else 3.3):
                    return p

        return sample

    def rock(self, p, radius, height, tint, sides, moss=0):
        """Two uneven rings with sunk bases, damp rims and sunlit caps."""
        r = self.rng
        start = len(self.vertices)
        rot = r.random() * tau
        squash = r.uniform(0.62, 1)
        peaks = [r.uniform(0.75, 1.14) for _ in range(sides)]
        for k, (w, h) in enumerate(((1, -1.15), (0.78, 0.61))):
            for j, peak in enumerate(peaks):
                a = tau * j / sides + rot
                d = (cos(a), 0, squash * sin(a))
                v = shift(p, d, radius * w * peak, height * h * peak)
                n = normal(height * d[0], radius * (0.85 if k else 0.14), height * d[2])
                c = mix(tint, color("6b831f"), moss * k * r.uniform(0.5, 1))
                self.vertex(v, n, mul(c, (0.87 if k else 0.34) * r.uniform(0.8, 1.2)))
        top = self.vertex(shift(p, UP, height), UP, mix(tint, color("849832"), moss))
        for j in range(sides):
            a = start + j
            b = start + (j + 1) % sides
            self.triangle(a, a + sides, b)
            self.triangle(a + sides, b + sides, b)
            self.triangle(a + sides, top, b + sides)

    def blade(self, base, end, width, tint):
        dx, dy, dz = (a - b for a, b in zip(end, base))
        across = normal(dz, 0, -dx)
        direction = normal(-dx * dy, dx * dx + dz * dz, -dz * dy)
        mid = mix(base, end, 0.46)
        root = self.vertex(base, direction, mul(tint, 0.32))
        left = self.vertex(
            shift(mid, across, -width), normal(*mix(direction, mul(across, -1), 0.28)), tint
        )
        tip = self.vertex(end, direction, mul(tint, 1.34))
        right = self.vertex(
            shift(mid, across, width), normal(*mix(direction, across, 0.28)), mul(tint, 0.8)
        )
        rib = self.vertex(shift(mid, direction, width * 0.29), direction, mul(tint, 1.1))
        for a, b in ((root, left), (left, tip), (tip, right), (right, root)):
            self.triangle(a, b, rib)

    def fern(self, p, scale):
        r = self.rng
        for j in range(5):
            t = j * tau / 5 + r.uniform(-0.29, 0.29)
            d = angle(t)
            size = scale * r.uniform(0.7, 1.15)
            green = mix(color("356615"), color("97b731"), r.random())

            def point(u):
                return shift(p, d, size * u, size * (1.1 * u - 0.76 * u * u))

            self.blade(p, point(0.5), size * 0.017, green)
            self.blade(point(0.5), point(1), size * 0.014, green)
            for i, u in enumerate((0.2, 0.36, 0.51, 0.64, 0.76)):
                for side in (-1, 1):
                    w = size * (0.27 - 0.015 * i)
                    tip = shift(point(u), angle(t + side * (1.31 - 0.15 * i)), w, 0.17 * w)
                    self.blade(point(u), tip, w * 0.235, mul(green, 0.6 + u * 0.52))

    def build(self):
        xs = [
            0,
            0.55,
            1,
            1.5,
            2,
            2.5,
            3,
            3.5,
            4,
            4.6,
            5.3,
            6.1,
            7,
            8,
            9,
            10,
            11,
            12,
            13.2,
            14.5,
            16,
            18,
            20,
            22,
            24,
            27,
            30,
            33,
            36,
            39,
            42,
        ]
        xs = [-x for x in xs[:0:-1]] + xs
        r = self.rng
        self.water(xs)
        for side in (-1, 1):
            sample = self.terrain(xs, side)
            for _ in range(22):
                p = sample(True)
                s = r.uniform(0.4, 1.28)
                self.rock(p, s, 0.78 * s, color("554536"), 7, r.random() * 0.8)
            for _ in range(114):
                p = sample(r.random() < 0.65)
                s = r.uniform(0.06, 0.29)
                c = mix(color("432c1c"), color("b59163"), r.random())
                self.rock(p, s, s * r.uniform(0.42, 0.92), c, 4)
            for _ in range(8):
                self.fern(sample(), r.uniform(0.84, 1.9))
            for _ in range(42):
                p = sample()
                scale = r.uniform(0.22, 0.87)
                tint = mix(color("29621a"), color("8a991e"), r.random())
                for i in range(6):
                    d = angle(r.random() * tau)
                    tip = shift(
                        p, d, scale * r.uniform(0.3, 0.82), scale * r.uniform(0.34, 1.03)
                    )
                    self.blade(p, tip, scale * r.uniform(0.05, 0.14), tint)
            for _ in range(25):
                x = side * r.uniform(3.4, 27)
                z = r.uniform(-7.5, 7.5)
                s = r.uniform(0.18, 1.42)
                p = (x, WATER - s * 0.23, z)
                self.rock(p, s, s * 0.77, color("3a3730"), 7, r.random() * 0.73)
            for _ in range(4):
                p = sample(shoulder=True)
                self.fern(p, min(0.86 * (abs(p[0]) - 2), r.uniform(0.63, 1.4)))
            for _ in range(29):
                p = sample(shoulder=True)
                s = r.uniform(0.09, 0.32)
                self.rock(p, s, 0.56 * s, color("714d2f"), 5, r.uniform(0.15, 1))
                for _ in range(2):
                    d = angle(r.random() * tau)
                    self.blade(p, shift(p, d, s * 1.3, s * 0.82), s * 0.29, color("889929"))
        return self.vertices, self.indices
