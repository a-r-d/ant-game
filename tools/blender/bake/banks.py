"""Deterministic stream banks, understorey and shallows in worker body lengths."""

from math import cos, sin, tau, hypot
from random import Random

from terrain import UP, WATER, angle, clamp, color, mix, mul, normal, shift
from harvest import ROOTS, planting
from litter import Soil, dress
from maidenhair import maidenhair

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


def fork_gap(x, z):
    """Lateral clearance from the center of the long trail in ant-client::walker."""
    return abs(x - 0.64 * (z - 12))


def ground(x, side, i):
    z, y = PROFILE[i]
    outside = clamp((abs(x) - 2) / 1.7)
    # Drift the shoreline without moving the walkable strip under the log ends.
    shore = (
        sin(0.41 * x + side) + 0.47 * cos(0.83 * x - 0.32 * z) + 0.28 * sin(1.7 * x + side * z)
    )
    z += outside * clamp((18 - z) / 7) * shore
    # Workers leave the flat trail for the right-hand fork at Z = 12.
    # Leave a wider level margin where the distant terrain grid gets coarser.
    if side > 0 and z > 11.5:
        margin = 2.6 + 0.33 * max(0, z - 17)
        outside *= clamp(fork_gap(x, z) - margin)
        if z >= 25:
            outside *= clamp(abs(x - 9.6) - 2.6)
    h = (
        0.27 * sin(z * 0.91 + side * x * 0.45)
        + 0.13 * cos(z * 2.28 + x)
        + 0.1 * sin(x * 4.1 + z * 3.2)
        + 0.06 * cos(x * 5.8 - side * z * 2.6)
    )
    if side > 0 and x < 0:
        # Guava turns back close to the creek. Flatten the last cells extending
        # under the left footpath, keeping the rest of the bank irregular.
        outside *= clamp(max(abs(x) - 6.0, 12 - z, z - 19))
    if side > 0 and 18 < z < 29:
        outside *= clamp(abs(x) - 3.5)
    y += outside * h
    return (x, y, side * z)


# (X, Z, outcrop radius, flowering). Keep sightlines across the main twig open.
FERN_ROCK = (-5.3, 1.26, 1.25, False)
OUTCROPS = (
    (9.5, -2.6, 1.62, True),
    (5.7, 5.4, 1.18, False),
    (13.9, 3.6, 1.05, False),
    FERN_ROCK,
    (-7.6, -5.75, 1.63, False),
    (5.9, -5.98, 0.94, False),
)


class Banks:
    def __init__(self):
        self.rng = Random(8801)
        self.vertices = []
        self.indices = []
        self.soil = Soil()

    def vertex(self, p, n, c, tag=-2, uv=(0, 0)):
        self.vertices.append((*p, *n, *c, *uv, tag))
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
        for i in range(9):
            z = (i - 4) * 3
            row = len(self.vertices)
            for x in xs:
                shallow = clamp(
                    (abs(z) - 2.3 + 0.75 * sin(x * 0.51) + cos(0.89 * z - x)) * 0.16
                )
                c = mix(color("0c3638"), color("427765"), shallow)
                shade = 0.76 + 0.18 * cos(0.7 * x + 0.64 * z) + 0.07 * sin(1.2 * x - 1.3 * z)
                # Soft ambient occlusion below the twig is independent of sun direction.
                shade *= 0.54 + 0.46 * clamp((abs(x) - 1) / 3)
                for ox, oz, radius, _ in OUTCROPS:
                    gap = hypot(x - ox, z - oz) / radius
                    shade *= 0.2 + 0.8 * clamp((gap - 0.52) * 0.59)
                self.vertex((x, WATER, z), UP, mul(c, shade), -3)
            if i:
                self.surface(row - len(xs), len(xs))

    def nest(self, boundary):
        """Join the trail grid to a shaded gallery with a low ramp on the creek side."""
        start = len(self.indices)
        r = Random(402)
        rings = [boundary]
        count = len(boundary)
        wobble = [r.uniform(0.94, 1.05) for _ in boundary]
        # The central groove falls into the tunnel. Each shoulder slopes
        # toward it gradually so a worker can clamber past a loaded sister.
        def trough(x, z):
            d = z + 15.4
            ramp = max(-0.62, -0.32 * max(0, 1.5 - d))
            lip = min(0.99, 0.63 * max(0, abs(x) - 0.12) ** 2)
            return ramp + (lip + 0.12 * clamp((abs(x) - 1) * 4)) * clamp(1.0 - max(0, d) / 1.62)

        # The excavation rises behind the opening and subsides on the path.
        for radius, height, tint, slope in (
            (1.62, 0.20, "80442b", -0.4),
            (1.28, 0.54, "bd6c36", 0.1),
            (1.00, 0.39, "6f321c", 1.0),
            (0.76, -0.04, "2d140e", 2.2),
            (0.59, -0.37, "130b08", 1.3),
            (0.42, -0.70, "050303", 0.0),
        ):
            ring = []
            for j, idx in enumerate(boundary):
                x, _, z = self.vertices[idx][:3]
                d = normal(x, 0, z + 15.4)
                v = shift((0, 0, -15.4), d, radius * wobble[j])
                bank = clamp((0.85 - d[2]) * 2.9)
                ramp = -0.32 * max(0, -13.9 - v[2])
                h = height * (0.84 + 0.26 * r.random())
                y = bank * h + (1 - bank) * ramp
                face = normal(-slope * d[0] * bank, 1, -slope * d[2] * bank - 0.32 * (1 - bank))
                blend = clamp((v[2] + 16.66) / 0.30) * clamp((1.83 - abs(v[0])) / 0.36)
                if blend:
                    # Blend into the rough back of the mound outside the
                    # walking surface. Keep the depression under the arch.
                    x, _, z = v
                    y += (trough(x, z) - y) * blend
                    plane = normal(trough(x - 0.05, z) - trough(x + 0.05, z), 0.10,
                                   trough(x, z - 0.05) - trough(x, z + 0.05))
                    face = normal(*mix(face, plane, blend))
                c = mix(mul(color("633019"), clamp((v[2] + 15.45) * 0.73)), color(tint), bank)
                ring.append(self.vertex((v[0], y, v[2]), face, mul(c, r.uniform(0.67, 1.21)), uv=(0, 4)))
            rings.append(ring)
        middle = self.vertex((0, -0.51, -15.4), UP, color("030201"), uv=(0, 4))
        for j in range(count):
            for a, b in zip(rings, rings[1:]):
                self.triangle(a[j - 1], b[j - 1], a[j])
                self.triangle(a[j], b[j - 1], b[j])
            self.triangle(rings[-1][j - 1], middle, rings[-1][j])

        self.soil.capture(self, start)

        # Excavate little clods onto the berm. Interpolate the real rim so
        # the dark side of each clod is buried even along the ragged lip.
        for _ in range(135):
            j = r.randrange(count)
            a, b = r.choice(((0, 1), (0, 1), (1, 2), (2, 3)))
            u = r.random()

            def edge(i):
                row = rings[i]
                return mix(self.vertices[row[j - 1]][:3], self.vertices[row[j]][:3], u)

            p = mix(edge(a), edge(b), r.random())
            if abs(p[0]) < 1.41 and p[2] > -16.22:
                continue
            size = r.uniform(0.037, 0.195)
            c = mix(color("592a16"), color("d68144"), r.random())
            self.rock(p, size, size * r.uniform(0.5, 1.2), c, 5)
        for _ in range(37):
            t = r.uniform(2.3, 7.05)
            d = angle(t)
            p = shift((0, -0.012, -15.4), d, r.uniform(1.75, 1.98))
            self.blade(
                p,
                shift(p, angle(t + r.uniform(-1.7, 1.7)), r.uniform(0.17, 0.42), 0.09),
                r.uniform(0.03, 0.11),
                mix(color("65872a"), color("eca342"), r.random()),
            )

    def terrain(self, xs, side):
        r = self.rng
        index_start = len(self.indices)
        surface = []
        first = len(self.vertices)
        start, end = xs.index(-2), xs.index(2)
        near, far = PROFILE.index((13, 0)), PROFILE.index((17.5, 0))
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
                # The distant trees lie outside the twig's shadow map. Ground
                # the lower stems with a broad patch of occlusion in the soil.
                if side > 0:
                    for ox, oz in ROOTS:
                        damp *= 0.18 + 0.82 * clamp(hypot(x - ox, z - oz) * 0.37)
                # V = 4 marks the continuous ground, including the nest ramp.
                self.vertex(p, n, mul(c, damp * r.uniform(0.7, 1.2)), uv=(0, 4))
            surface.append(edge)
            if side < 0 and near < i <= far:
                for j in (*range(start), *range(end, len(xs) - 1)):
                    a = row - len(xs) + j
                    self.triangle(a, a + 1, row + j)
                    self.triangle(row + j, a + 1, row + j + 1)
            elif i:
                self.surface(row - len(xs), len(xs), side < 0)

        # Keep the far hillside under both the glade and its level extensions.
        # The first row of the glade duplicates the exact shared edge.
        for distance, rise, tint in (
            (41, 0.16, "4d4121"),
            (46, 1.4, "274128"),
            (54, 6, "183421"),
            (72, 13, "0c2218"),
        ):
            row = len(self.vertices)
            for x in xs:
                h = rise * (1 + 0.23 * cos(x * 1.54) + 0.24 * sin(x * 0.67))
                if side > 0:
                    h = {41: -0.3, 46: -0.36, 54: -1.75, 72: -0.24}[distance]
                self.vertex((x, h, distance * side), UP, mul(color(tint), 1 + 0.3 * cos(x)), uv=(0, 4))
            self.surface(row - len(xs), len(xs), side < 0)

        self.soil.capture(self, index_start)
        if side < 0:
            corners = (
                [(i, end) for i in range(far, near, -1)]
                + [(near, j) for j in range(end, start, -1)]
                + [(i, start) for i in range(near, far)]
                + [(far, j) for j in range(start, end)]
            )
            # Rock variation also consumes the layout RNG. Preserve downstream
            # creek details if the number of excavated pellets changes.
            state = r.getstate()
            self.nest([first + i * len(xs) + j for i, j in corners])
            r.setstate(state)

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
                if p[2] > 12 and fork_gap(p[0], p[2]) < 2.12:
                    continue
                # Keep the same random stream for all the creek props.
                if p[2] > 23 and abs(p[0] - 9.6) < 3.1:
                    p = self.soil.at(5.5 + (p[0] - 9.6) * 0.31, p[2])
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

    def blade(self, base, end, width, tint, *, folded=True):
        dx, dy, dz = (a - b for a, b in zip(end, base))
        across = normal(dz, 0, -dx)
        direction = normal(-dx * dy, dx * dx + dz * dz, -dz * dy)
        # Petals and buds also use this fan, but only foliage gets a midrib.
        green = tint[1] > tint[0]
        skew = sin(17 * end[0] + 13 * base[1] - 31 * end[2]) if green else 0

        def point(p, n, shade, u, v=0):
            uv = (u, 46.5 + 0.5 * v) if green else (0, 0)
            return self.vertex(p, n, mul(tint, shade), uv=uv)

        def shoulder(side, shade):
            u = 0.46 + side * 0.091 * skew
            edge = shift(mix(base, end, u), across, width * (side + 0.11 * skew))
            n = normal(*mix(direction, mul(across, side), 0.28))
            return point(edge, n, shade, u, side)

        root = point(base, direction, 0.32, 0)
        left = shoulder(-1, 1)
        tip = point(end, direction, 1.34 + 0.13 * skew, 1)
        right = shoulder(1, 0.8)
        if not folded:
            self.triangle(root, left, tip)
            self.triangle(tip, right, root)
            return
        mid = shift(mix(base, end, 0.46), direction, width * (0.29 + 0.12 * skew))
        rib = point(mid, direction, 1.1, 0.46)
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

    def strap(self, p, direction, length, rise, drop, width, tint):
        """A cupped leaf with an arched midrib and a drooping drip tip."""
        across = (direction[2], 0, -direction[0])

        def face(t):
            slope = rise - 2 * t * drop
            return normal(-direction[0] * slope, length, -direction[2] * slope)

        green = tint[1] > tint[0]
        roll = sin(3 * p[0] - p[2] + 7 * direction[0]) if green else 0
        sides = (-1, 0, 1)
        profile = ((0.19, 0.77), (0.46, 1), (0.78, 0.66))
        if green and p[2] < -16 and width > 0.21:
            # The two clumps at the nest lip fill the frame on approach.
            # Curl the older, spreading outer whorl around a broad trough.
            profile = ((0.11, 0.53), (0.22, 0.81), (0.34, 0.95), (0.47, 1),
                       (0.61, 0.95), (0.74, 0.78), (0.85, 0.5), (0.93, 0.19))
            if length > 0.52 * rise:
                sides = (-1, -0.53, 0, 0.53, 1)
        elif green and width > 0.21:
            profile = ((0.15, 0.68), (0.41, 1), (0.71, 0.78), (0.91, 0.24))

        def uv(u, side=0):
            return (u, 44.5 + 0.5 * side) if green else (0, 0)

        root = self.vertex(p, face(0), mul(tint, 0.26), uv=uv(0))
        for i, (u, w) in enumerate(profile):
            center = shift(p, direction, length * u, u * (rise - drop * u))
            center = shift(center, across, roll * width * u * u)
            n = face(u)
            row = len(self.vertices)
            for side in sides:
                # An older outer lip curls up while the opposite one flattens.
                curl = 0.32 + 0.11 * roll * cos(15 * u + side)
                tilt = curl * side + roll * (u - 0.23)
                worn = u == 0.74 and side * roll > 0.73
                v = 0.76 * side if worn else side
                span = v * width * w * (1 + v * roll * 0.11 * sin(10 * u))
                edge = shift(shift(center, across, span), n, span * tilt)
                c = mix(tint, color("b8c754"), 0.035 if not side else 0)
                if worn or (u > 0.67 and side * roll > 0.91):
                    c = mix(c, color("b58132"), 0.26)
                self.vertex(edge, normal(*shift(n, across, -tilt)), mul(c, 0.4 + u), uv=uv(u, v))
            if i:
                self.surface(row - len(sides), len(sides))
            else:
                for k in range(len(sides) - 1):
                    self.triangle(root, row + k, row + k + 1)
        end = shift(shift(p, direction, length, rise - drop), across, roll * width)
        tip = self.vertex(end, face(1), mul(tint, 1.26), uv=uv(1))
        for k in range(len(sides) - 1):
            self.triangle(row + k, tip, row + k + 1)

    def rosette(self, p, size, bloom=False):
        """Overlapping whorls of green straps around a cup of scarlet bracts."""
        r = self.rng
        azimuth = r.random() * tau
        for i in range(10):
            u = i / 9
            d = angle(azimuth + 2.4 * i + r.uniform(-0.14, 0.14))
            s = size * r.uniform(0.86, 1.1)
            c = mix(color("105843"), color("81a321"), clamp(u + r.uniform(-0.28, 0.28)))
            self.strap(
                p,
                d,
                s * (1 - u * 0.7),
                s * (1.35 + 0.25 * u),
                s * (1.39 - 0.84 * u),
                s * 0.107,
                c,
            )
        if bloom:
            for i in range(7):
                u = i / 6
                d = angle(azimuth + 2.4 * i)
                c = mix(color("ac1a16"), color("ff6821"), u)
                self.strap(
                    p,
                    d,
                    size * (0.46 - 0.27 * u),
                    size * 1.4,
                    size * (0.71 - 0.37 * u),
                    size * 0.106,
                    c,
                )
            for i in range(3):
                d = angle(azimuth + i * tau / 3)
                self.blade(
                    shift(p, UP, size * 0.85),
                    shift(p, d, size * 0.093, size * r.uniform(1.09, 1.22)),
                    size * 0.04,
                    color("ffcc46"),
                )

    def mushroom(self, p, size, tilt):
        """Saffron bonnet with a pale stem, a rolled rim and a fluted cap."""
        r = self.rng
        sides = 7
        radii = [r.uniform(0.87, 1.08) for _ in range(sides)]
        rings = (
            (-0.24, 0.085, -0.15, "765431"),
            (0.64, 0.068, -0.86, "ffe6b6"),
            (0.55, 0.47, -0.69, "ef9647"),
            (0.71, 0.39, 0.57, "fc6818"),
        )
        start = len(self.vertices)
        for h, radius, slope, tint in rings:
            center = shift(p, tilt, size * h * 0.18, size * h)
            for j in range(sides):
                d = angle(j * tau / sides)
                c = mul(color(tint), radii[j])
                self.vertex(
                    shift(center, d, radius * size * radii[j]), normal(d[0], slope, d[2]), c
                )
        top = self.vertex(shift(p, tilt, size * 0.18, size), UP, color("b33610"))
        for j in range(sides):
            a, b = start + j, start + (j + 1) % sides
            for _ in range(len(rings) - 1):
                self.triangle(a, a + sides, b)
                self.triangle(b, a + sides, b + sides)
                a, b = a + sides, b + sides
            self.triangle(a, top, b)

    def islands(self):
        """Low moss-covered outcrops on the wet margins of the crossing."""
        r = self.rng
        for x, z, size, bloom in OUTCROPS:
            p = (x, WATER - size * 0.18, z)
            self.rock(p, size, 0.87 * size, color("454735"), 10, 0.92)
            self.rosette(shift(p, UP, 0.82 * size), size * 1.11, bloom)
            caps = r.randrange(6)
            for j in range(6):
                d = angle(j * tau / 6 + r.random() * 0.43)
                s = size * r.uniform(0.27, 0.61)
                q = shift(p, d, size * r.uniform(0.77, 1.27), size * 0.18 - s * 0.19)
                self.rock(q, s, s * 0.91, color("423b30"), 7, r.uniform(0.5, 1))
                base = shift(q, UP, s * 0.82)
                if j == caps:
                    for i in range(3):
                        direction = angle(i * tau / 3 + r.random() * 0.24)
                        self.mushroom(
                            shift(base, direction, s * 0.16),
                            s * r.uniform(0.32, 0.59),
                            direction,
                        )
                else:
                    tint = mix(color("487717"), color("a1b632"), r.random())
                    for i in range(6):
                        d = angle(i * tau / 6 + r.random() * 0.5)
                        self.blade(
                            base,
                            shift(base, d, s * 0.6, s * r.uniform(0.24, 0.87)),
                            s * 0.096,
                            tint,
                        )

    def waterline(self, xs):
        """Mats of gravel and young sedges soften the edge where soil meets water."""
        r = self.rng
        for side in (-1, 1):
            for x in xs:
                if not 2.5 <= abs(x) <= 10:
                    continue
                # Interpolate along the actual bank mesh, including its ripples.
                for i in range(1, 6):
                    a, b = ground(x, side, i - 1), ground(x, side, i)
                    if a[1] < WATER <= b[1]:
                        p = mix(a, b, (WATER - a[1]) / (b[1] - a[1]))
                        break
                else:
                    continue
                size = r.uniform(0.19, 0.52)
                moss = r.random()
                self.rock(p, size, size * 0.63, color("584132"), 6, moss)
                d = angle(r.uniform(0, tau))
                q = shift(p, d, size * 0.96)
                self.rock(q, size * 0.57, size * 0.3, color("775437"), 5, moss * 0.45)
                if moss > 0.38:
                    tint = mix(color("265c25"), color("86a533"), moss)
                    for j in range(5):
                        d = angle(j * tau / 5 + r.random())
                        tip = shift(p, d, size * 0.74, size * r.uniform(0.65, 1.6))
                        self.blade(shift(p, UP, size * 0.43), tip, size * 0.099, tint)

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
            14.5,
            18,
            22,
            27,
            33,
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
            for _ in range(69):
                p = sample(r.random() < 0.65)
                s = r.uniform(0.06, 0.29)
                c = mix(color("432c1c"), color("b59163"), r.random())
                self.rock(p, s, s * r.uniform(0.42, 0.92), c, 4)
            for _ in range(3):
                self.fern(sample(), r.uniform(0.84, 1.9))
            for _ in range(26):
                p = sample()
                scale = r.uniform(0.22, 0.87)
                tint = mix(color("29621a"), color("8a991e"), r.random())
                for i in range(6):
                    d = angle(r.random() * tau)
                    tip = shift(
                        p, d, scale * r.uniform(0.3, 0.82), scale * r.uniform(0.34, 1.03)
                    )
                    self.blade(p, tip, scale * r.uniform(0.05, 0.14), tint)
            for _ in range(18):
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
            # Irregular groups of bromeliads on both sides of the approach.
            for x, i, size, flower in (
                (5.3, 8, 1.73, True),
                (4.6, 7, 1.1, False),
                (9, 5, 1.32, False),
                (-4, 9, 1.23, False),
                (-5.3, 8, 1.29, True),
                (-7, 6, 1.56, False),
            ):
                p = ground(x, side, i)
                self.rosette(shift(p, UP, -0.075), size * r.uniform(0.8, 1.15), flower)
        self.islands()
        self.waterline(xs)
        planting(self)
        dress(self)
        x, z, radius, _ = FERN_ROCK
        # Sink the root just under the moss on the creek side.
        maidenhair(self, (x + 0.10 * radius, WATER + 0.59 * radius, z - 0.11 * radius))
        return self.vertices, self.indices
