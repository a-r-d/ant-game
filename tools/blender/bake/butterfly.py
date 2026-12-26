"""A blue morpho visitor and a torch of scarlet bracts, facing +Z."""

from math import cos, pi, sin, tau

from banks import Banks
from harvest import cross
from queen import delta, limb, oval, shell
from rainforest import lamina
from terrain import UP, angle, clamp, color, mix, mul, normal, shift


WING, BODY = -112, -114
HINGE, HEIGHT = .045, .15
INK, VELVET, TEAL, IVORY = map(color, ("090918", "282037", "23517a", "ffefbe"))

# The ends of the main veins, from trailing edge to leading edge. Carry
# the forewing across the leading edge of the hindwing like overlapping tiles.
FORE = (
    (.713, -.144), (.882, -.063), (1.002, .043), (1.103, .171),
    (1.17, .313), (1.206, .465), (1.173, .602), (1.056, .671),
    (.833, .66), (.574, .557), (.258, .335),
)
HIND = (
    (.101, -.445), (.176, -.548), (.313, -.627), (.484, -.624),
    (.652, -.556), (.773, -.449), (.842, -.317), (.877, -.184),
    (.858, -.035), (.739, .203),
)


def margin(outline, j):
    """Smooth the silhouette between vein ends with a cubic arc."""
    i = min(j // 3, len(outline) - 2)
    t = j / 3 - i
    a = outline[max(i - 1, 0)]
    b, c = outline[i:i + 2]
    d = outline[min(i + 2, len(outline) - 1)]
    return tuple(y + .5 * t * (z - x + t * (2*x - 5*y + 4*z - w + t * (3*(y-z) + w-x)))
                 for x, y, z, w in zip(a, b, c, d))


def membrane(mesh, side, fore):
    """U radiates from the hinge. V advances along each scalloped fan."""
    outline = FORE if fore else HIND
    z0 = .119 if fore else .108
    intervals = 3 * (len(outline) - 1)
    start, stop = (.5, 1) if fore else (0, .44)
    root = mesh.vertex((side * HINGE, HEIGHT, z0), UP, VELVET, WING, (0, (start + stop) / 2))
    # Rows in the blue panel, the velvet border, and the hairline fringe.
    bands = (.1, .43, .76, .949, 1, 1.412, 1.522, 1.626, 2)
    for j in range(intervals + 1):
        v = j / intervals
        x, z = margin(outline, j)
        scallop = sin(pi * j / 3) ** 2
        depth = (.029 if fore else .052) * clamp(2 - 2.7 * v)
        arc = 1 - depth * scallop
        apex = clamp(1 - ((v - .58) / .28) ** 2) if fore else 0
        width = .849 - .164 * apex + .027 * scallop
        rim = (x - HINGE) * arc
        tip = (z - z0) * arc
        blue = mix(color("1345da"), color("00d4f9"), .39 + .28 * sin(4 * v) + .27 * scallop)
        pigment = [color("173076"), color("0b55cd"), blue, color("1462ed"), VELVET,
                   INK, INK, color("1e1924"), color("705954")]
        # Pale subapical marks echo the much smaller turquoise pinpoints
        # just inside the fringe of the hindwing.
        if fore and j in (10, 13, 16, 19, 22):
            pigment[6] = IVORY if j in (13, 16, 19) else color("9acabf")
        if not fore and j in (2, 5, 8, 11, 14, 17, 20):
            pigment[6] = color("54c1dd") if j != 5 else IVORY
        row = len(mesh.vertices)
        for band, tint in zip(bands, pigment):
            u = width * band if band <= 1 else width + (1 - width) * (band - 1)
            camber = .017 * sin(pi * u) + u * (.006 * scallop + .007 * sin(5 * v))
            h = (.013 if fore else -.022) * u + .6 * camber
            p = side * (HINGE + u * rim), HEIGHT + h, z0 + tip * u
            shade = .87 + .13 * scallop if band < 1 else 1
            mesh.vertex(p, UP, mul(tint, shade), WING, (u, start + (stop - start) * v))
        if j:
            prev = row - len(bands)
            if side > 0:
                mesh.triangle(root, row, prev)
            else:
                mesh.triangle(root, prev, row)
            mesh.surface(prev, len(bands), reverse=side < 0)


def insect(mesh):
    # Velvet abdominals taper away behind the more muscular flight thorax.
    rings = [(-.466, .151, 0, 0, INK)]
    for j in range(7):
        t = j / 6
        z = -.446 + j * .057
        r = .02 + .029 * sin(.25 + 2.38 * t)
        rings.extend(((z, .146, .91 * r, r, VELVET),
                      (z + .039, .145, r, 1.06 * r, mix(TEAL, INK, .28 + .41 * t))))
    shell(mesh, BODY, rings + [(-.03, .146, 0, 0, INK)], 9, material=1)
    chest = (
        (-.104, .146, 0, 0, INK), (-.071, .157, .053, .05, VELVET),
        (-.015, .163, .073, .07, TEAL), (.022, .16, .071, .068, VELVET),
        (.067, .16, .085, .08, TEAL), (.113, .159, .079, .074, VELVET),
        (.165, .163, .054, .054, color("346983")), (.196, .167, 0, 0, INK),
    )
    shell(mesh, BODY, chest, 10, material=1)
    # Short tufts of swept-back scales break up the shoulder silhouette.
    for z, y, rx, ry, _ in chest[1:-1]:
        for j in range(12):
            a = (j + .5) * pi / 12
            n = (cos(a), sin(a), 0)
            edge = (-sin(a), cos(a), 0)
            p = (rx * .93 * n[0], y + ry * .93 * n[1], z)
            tip = shift(shift(p, n, mesh.rng.uniform(.009, .022)), (0, 0, -1), .039)
            tint = color(mesh.rng.choice(("4470ae", "182341", "82b8c3", "293364")))
            base = mesh.vertex(shift(p, edge, -.006), n, INK, BODY, (0, 1))
            mesh.vertex(tip, n, tint, BODY, (0, 1))
            mesh.vertex(shift(p, edge, .006), n, VELVET, BODY, (0, 1))
            mesh.triangle(base, base + 1, base + 2)
    oval(mesh, BODY, (0, .181, .211), (.062, .052, .057), VELVET, 10, material=1)
    for side in (-1, 1):
        oval(mesh, BODY, (.041 * side, .192, .237), (.034, .036, .034), INK, 10, material=3)
        oval(mesh, BODY, (.056 * side, .215, .197), (.012, .009, .013), IVORY, 6, material=1)
        for j in range(1, 6):
            z, y, rx, ry, _ = rings[2 * j + 1]
            p = (side * rx * .93, y + .42 * ry, z + .016)
            oval(mesh, BODY, p, (.005, .005, .008), color("9cb9ca"), 5, material=1)
        club = []
        for i in range(7):
            t = i / 6
            p = side * (.021 + .19 * t + .044 * sin(pi * t)), .219 + .244 * t - .118 * t*t, .232 + .426 * t
            club.append((p, .0065 if i == 0 else .004, VELVET))
        for i, (r, tint) in enumerate(((.008, INK), (.013, VELVET), (.011, IVORY), (0, INK))):
            club.append(((side * (.215 + .005 * i), .345 - .001 * i*i, .679 + .016 * i), r, tint))
        limb(mesh, BODY, club, 5, material=1)
        # Brush feet tuck under the head. The other two pairs take weight.
        limb(mesh, BODY, (
            ((.025 * side, .14, .126), .012, VELVET),
            ((.051 * side, .116, .18), .008, INK),
            ((.061 * side, .093, .194), .006, TEAL),
            ((.067 * side, .077, .18), .005, TEAL),
            ((.063 * side, .073, .145), 0, IVORY),
        ), 6, material=1)
        for sign in (-1, 1):
            leg = [
                ((side * .036, .117, .05 + sign * .054), .012, VELVET),
                ((side * .076, .079, .041 + sign * .085), .011, VELVET),
                ((side * .128, .107, .038 + sign * .121), .009, TEAL),
                ((side * .14, .062, .018 + sign * .153), .007, INK),
                ((side * .149, .013, sign * .174), .0055, VELVET),
                ((side * .158, .0042, sign * .193), .0038, IVORY),
                ((side * .161, 0, sign * .221), 0, INK),
            ]
            limb(mesh, BODY, leg, 4, material=1)

    # A short spiral of coiled proboscis, held beneath the palps.
    coil = [((0, .168, .243), .007, VELVET)]
    for i in range(16):
        a = 2.55 - i * .56
        radius = .05 - .0023 * i
        p = (0, .106 + radius * sin(a), .289 + radius * cos(a))
        coil.append((p, .005 - .00017 * i if i < 15 else 0, color("7d5b39")))
    limb(mesh, BODY, coil, 4, material=1)


def butterfly():
    mesh = Banks()
    insect(mesh)
    for side in (-1, 1):
        membrane(mesh, side, False)
        membrane(mesh, side, True)
    return mesh.vertices, mesh.indices


def stalk(t):
    bend = sin(pi * t)
    return (.7 * bend + .23 * sin(tau * t), -.15 + 3.88 * t, -.36 * bend)


def bract(mesh, t, azimuth, size):
    """A flaring scarlet boat, with both sides curling up to a yellow tip."""
    base = stalk(t)
    d = angle(azimuth)
    across = (d[2], 0, -d[0])
    rows = []
    colors = []
    for i, w in enumerate((.16, .53, .79, .99, 1, .88, .61, .28, .018)):
        u = i / 8
        p = shift(base, d, size * (.036 + .87 * u), size * (.26 * u + .33 * u**3))
        p = shift(p, across, size * .13 * u**2 * sin(3 * azimuth))
        row = []
        core = mix(color("6f0a11"), color("ff3907"), clamp(1.35 * u))
        for j in range(5):
            side = (j - 2) / 2
            lift = size * w * (.21 * side**2 + .037 * side * sin(azimuth) - .12)
            row.append(shift(p, across, size * side * w * .363, lift))
            tint = mix(core, color("ffbf1b"), clamp((u - .76) * 3.8 + .28 * side**2))
            colors.append(mul(tint, .65 + .36 * u + .37 * side**2))
        rows.append(row)
    for i, row in enumerate(rows):
        start = len(mesh.vertices)
        for j, p in enumerate(row):
            along = delta(rows[min(i+1, 8)][j], rows[max(0, i-1)][j])
            across = delta(row[min(j+1, 4)], row[max(0, j-1)])
            mesh.vertex(p, normal(*cross(along, across)), colors[5*i+j], uv=(i / 8, 17 + j / 4))
        if i:
            mesh.surface(start - 5, 5)


def nectar(mesh):
    """A low landing cup. The plane beneath all four tarsi is at Y=3.8."""
    count = 24
    center = mesh.vertex((0, 3.8, 0), UP, color("a33710"))
    for j, (radius, h, slope, shade) in enumerate((
        (.14, 3.8, 0, "db4e0b"), (.32, 3.8, 0, "ff921a"), (.45, 3.8, .17, "ffc330"),
        (.51, 3.76, .84, "ff901c"), (.47, 3.66, 1.82, "ee3906"), (.13, 3.45, 3, "a21c09"),
    )):
        start = len(mesh.vertices)
        for i in range(count):
            a = i * tau / count
            wave = (.062 * sin(9 * a) + .063 * cos(5 * a)) if j > 2 else 0
            r = radius * (1 + wave)
            p = (r * cos(a), h + wave * .29, 1.24 * r * sin(a))
            n = normal(sin(slope) * cos(a), cos(slope), sin(slope) * sin(a))
            mesh.vertex(p, n, mul(color(shade), .81 + .24 * cos(9 * a)))
        for i in range(count):
            a, b = start + i, start + (i + 1) % count
            if j == 0:
                mesh.triangle(center, b, a)
            else:
                mesh.triangle(a - count, b - count, a)
                mesh.triangle(a, b - count, b)
    for i in range(19):
        a = i * tau / 19
        p = (.42 * cos(a), 3.798, .52 * sin(a))
        oval(mesh, -2, p, (.019, .018, .024), color("ffdb53"), 5, material=1)


def perch():
    mesh = Banks()
    points = [(stalk(i / 16), .112 + .022 * cos(.9 * i), color("54761e")) for i in range(17)]
    limb(mesh, -2, points, 8, material=1)
    for i in range(11):
        t = .08 + .046 * i
        a = 1.31 + i * 2.4
        size = 1.4 + .63 * cos(i * 1.37)
        ink = mix(color("136139"), color("74b633"), .5 + .41 * sin(i * 4))
        lamina(mesh, stalk(t), a, size, size * .25, size * 1.35, size * 1.43, ink)
    for j in range(19):
        t = .56 + .019 * j
        size = .94 + .15 * sin(j * 1.78) - .016 * j
        bract(mesh, t, j * 2.4, size)
    nectar(mesh)
    return mesh.vertices, mesh.indices
