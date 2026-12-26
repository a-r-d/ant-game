"""Cacao blossoms opening on a cushion of older trunk wood, in tree space."""

from math import cos, pi, sin, tau

from banks import Banks
from harvest import cross, stem
from queen import delta, limb, loft, oval
from terrain import color, mix, mul, normal, shift


PETAL, PROXY = -115, -116
# Center, origin in bark, scale, yaw tangent, roll.
BLOOMS = (
    ((-2.19, 2.655, -.282), (-2.22, 2.601, .119), 1, 0, 0),
    ((-2.471, 2.558, -.186), (-2.26, 2.552, .092), .69, -.53, .71),
    ((-1.925, 2.79, -.13), (-2.18, 2.783, .116), .75, .45, -.36),
)
BUDS = (
    ((-2.38, 2.817, -.14), .028), ((-2.328, 2.875, -.10), .022),
    ((-2.03, 2.497, -.162), .033), ((-2.08, 2.46, -.132), .017),
    ((-2.414, 2.69, -.185), .025),
)
BONE, PEARL, BLUSH, HONEY, WINE, RUSSET = map(
    color, ("ffebbc", "fffada", "d87b72", "ffcd4f", "76102d", "b63b35")
)


def proxy(mesh):
    """Small projected silhouettes for the ordinary grove draw."""
    first = len(mesh.vertices)
    for center, origin, scale, _, roll in BLOOMS:
        stem(mesh, origin, center, .013 * scale, BLUSH)
        for k in range(5):
            a = tau * k / 5 + roll
            d = (cos(a), sin(a), -.17)
            mesh.blade(center, shift(center, d, .16 * scale), .037 * scale, PEARL)
            stem(mesh, center, shift(center, (d[0], d[1], -1.08), .065 * scale),
                 .01 * scale, WINE, 3)
    for j, (center, size) in enumerate(BUDS):
        stem(mesh, BLOOMS[0][1], center, .006, BLUSH, 3)
        axis = normal(*delta(delta(center, BLOOMS[0][1]), mul(bud_bend(j), 3)))
        mesh.blade(center, shift(center, axis, size * 2.96), size, BLUSH)
    for i in range(first, len(mesh.vertices)):
        mesh.vertices[i] = (*mesh.vertices[i][:11], PROXY)


# Radius, projection toward the lens, half width, lip rise and pigment.
# Keep a broad, flat stretch on the right sepal for a visiting midge.
SEPAL = (
    (.006, -.005, .007, 0, BLUSH),
    (.026, 0, .016, .004, BLUSH),
    (.052, .011, .023, .007, BONE),
    (.08, .021, .029, 0, PEARL),
    (.112, .021, .028, 0, PEARL),
    (.129, .021, .026, 0, PEARL),
    (.142, .021, .023, 0, BONE),
    (.149, .018, .017, .001, PEARL),
    (.155, .015, .011, .002, PEARL),
    (.166, .007, .0007, 0, BONE),
)

# The basal pouch narrows to a ribbon before flaring into a yellow ligule.
HOOD = (
    (.012, .012, .009, .003, RUSSET),
    (.027, .018, .018, .013, BONE),
    (.046, .021, .024, .025, PEARL),
    (.061, .03, .025, .024, BONE),
    (.068, .044, .019, .011, PEARL),
    (.069, .056, .01, .002, BONE),
    (.071, .069, .004, 0, HONEY),
    (.08, .078, .006, .002, HONEY),
    (.088, .084, .013, .004, HONEY),
    (.095, .088, .017, .006, HONEY),
    (.113, .091, .02, .006, color("ffed75")),
    (.121, .09, .018, .006, color("ffe779")),
    (.127, .089, .013, .004, color("ffef8d")),
    (.134, .085, .002, 0, BONE),
)


def ribbon(mesh, point, hood, hero, k):
    rows = HOOD if hood else SEPAL
    columns = 7 if hero else 3
    first = len(mesh.vertices)
    surface = []
    for i, (radius, height, width, lip, _) in enumerate(rows):
        u = i / (len(rows) - 1)
        strip = []
        for j in range(columns):
            side = 2 * j / (columns - 1) - 1
            h = height + lip * side**2
            w = side * width
            if hood or k or not hero:
                h += u * (.006 * sin(4 * k + 5 * u) + .003 * side * sin(3 * k + i))
                w += .008 * u**2 * cos(k + u)
                # The two margins curl independently, especially at the
                # soft ends of the petal tongues and older outer sepals.
                w += width * side * (.09 * sin(i * 1.31 + k + side) - .074 * cos(2 * k))
                h += u**2 * (.007 * side * sin(k) + .004 * sin(i + 3 * side + k))
                radius_scale = 1 + .055 * sin(2 * k)
            else:
                radius_scale = 1
            strip.append(point(radius * radius_scale, w, h))
        surface.append(strip)

    for i, strip in enumerate(surface):
        row = len(mesh.vertices)
        u = i / (len(rows) - 1)
        for j, p in enumerate(strip):
            v = j / (columns - 1)
            along = delta(surface[min(i + 1, len(rows) - 1)][j], surface[max(0, i - 1)][j])
            across = delta(strip[min(j + 1, columns - 1)], strip[max(0, j - 1)])
            n = normal(*cross(along, across))
            c = rows[i][-1]
            shade = min(1, .43 + 1.25 * u) * (.97 + .105 * cos(v * tau))
            mesh.vertex(p, n, mul(c, shade), PETAL, (u, v + (2 if hood else 0)))
        if i:
            mesh.surface(row - columns, columns)
    if hero and not hood and k in (1, 3, 4):
        # Attach at a vertex near the spine. Even the largest bead
        # must retain a full ring of contact inside both rolled edges.
        mid = first + 4 * columns
        v = mesh.vertices[mid + (2 if k == 1 else 4)]
        bead(mesh, v, .011 if k == 3 else .0085)
        if k == 4:
            bead(mesh, mesh.vertices[mid + columns + 2], .0045)


def bead(mesh, vertex, radius):
    """A rounded macro lens seated just inside the sepal. Keep the glade dew UVs."""
    p, n = vertex[:3], vertex[3:6]
    u = normal(*cross(n, (1, 0, 0)))
    v = cross(u, n)
    sides = 20
    for j, (h, width) in enumerate(((-.09, .85), (.23, 1), (.56, .86), (.82, .54))):
        start = len(mesh.vertices)
        for i in range(sides):
            a = tau * i / sides
            ray = shift(mul(u, cos(a)), v, sin(a))
            position = shift(shift(p, ray, radius * width), n, radius * h)
            face = normal(*shift(mul(ray, width), n, 1.26 * h))
            mesh.vertex(position, face, BONE, uv=(h, 8))
        if j:
            for i in range(sides):
                a, b = start + i, start + (i + 1) % sides
                mesh.triangle(a - sides, a, b)
                mesh.triangle(a - sides, b, b - sides)
    top = mesh.vertex(shift(p, n, .97 * radius), n, BONE, uv=(1, 8))
    for i in range(sides):
        mesh.triangle(start + i, top, start + (i + 1) % sides)


def bud_bend(index):
    return (-.047 * cos(index * 1.8), .074 + .026 * sin(index * 1.23), -.015)


def pedicel(mesh, origin, end, bend, radius):
    """Arch from a shared attachment on the bark, then nod under the bud."""
    path = []
    for j in range(7):
        t = j / 6
        p = shift(mix(origin, end, t), bend, sin(pi * t))
        tint = mix(color("78813a"), color("d6815d"), t)
        path.append((p, radius * (1 + .2 * cos(t * tau)), tint))
    limb(mesh, -2, path, 6, material=1)
    return normal(*delta(end, path[-2][0]))


def bud(mesh, end, size, index):
    """Five folded seams taper to the pale beak of an unopened calyx."""
    bend = bud_bend(index)
    axis = pedicel(mesh, BLOOMS[0][1], end, bend, .0042)
    right = normal(*cross(axis, (0, 1, 0)))
    up = cross(axis, right)
    rows = [([shift(end, axis, -.25 * size)], color("626327"))]
    for t, radius, c in (
        (0, .4, color("9a7c33")), (.32, .72, RUSSET), (.93, .97, color("e9737b")),
        (1.54, 1, color("ff9896")), (2.1, .75, color("ffbfad")), (2.55, .35, BONE),
    ):
        ring = []
        for j in range(15):
            a = tau * j / 15 + .18 * t
            ray = shift(mul(right, cos(a)), up, sin(a))
            fold = .87 if j % 3 == 0 else 1.025
            ring.append(shift(shift(end, axis, t * size), ray, radius * size * fold))
        rows.append((ring, c))
    rows.append(([shift(end, axis, 2.96 * size)], PEARL))
    loft(mesh, rows, PETAL, .5, material=4)


def flower(mesh, center, origin, scale, lean, roll):
    hero = scale == 1
    right = normal(1, 0, lean)
    up = (0, 1, 0)
    face = cross(up, right)

    def frame(a):
        d = shift(mul(right, cos(a)), up, sin(a))
        side = cross(face, d)

        def point(radius, width, height):
            return shift(shift(shift(center, d, scale * radius), side, scale * width), face, scale * height)

        return point

    base = shift(center, face, -.012 * scale)
    pedicel(mesh, origin, base, (.02 * lean, .064, .009), .008 * scale)
    sides = 7 if hero else 4
    for k in range(5):
        a = roll + tau * k / 5
        sepal = frame(a)
        petal = frame(a + tau / 10)
        ribbon(mesh, sepal, False, hero, k)
        ribbon(mesh, petal, True, hero, k)
        # The dark, sterile fingers stand clear of the style. The actual
        # pollen-bearing anthers fold back into the surrounding pouches.
        limb(mesh, PETAL, (
            (sepal(.01, 0, .007), .008 * scale, RUSSET),
            (sepal(.018, 0, .028), .0057 * scale, WINE),
            (sepal(.022, .002, .052), .0046 * scale, WINE),
            (sepal(.034, .004, .081), .0038 * scale, color("4d1123")),
            (sepal(.054, .007, .103), .0018 * scale, WINE),
            (sepal(.066, .008, .121 + .012 * sin(k)), 0, WINE),
        ), sides, material=4)
        limb(mesh, PETAL, (
            (petal(.009, 0, .009), .004 * scale, RUSSET),
            (petal(.019, 0, .044), .0032 * scale, BLUSH),
            (petal(.037, 0, .039), .005 * scale, HONEY),
            (petal(.047, 0, .036), 0, HONEY),
        ), 5 if hero else 3, material=4)
    oval(mesh, PETAL, center, mul((.024, .024, .025), scale), BONE, 12, material=4)
    point = frame(0)
    limb(mesh, PETAL, (
        (point(0, 0, .015), .013 * scale, color("b7892c")),
        (point(0, 0, .032), .008 * scale, color("d6b34d")),
        (point(0, 0, .064), .0038 * scale, HONEY),
        (point(0, 0, .071), .0051 * scale, BONE),
    ), 8, material=4)


def blossom():
    mesh = Banks()
    for bloom in BLOOMS:
        flower(mesh, *bloom)
    for i, (end, size) in enumerate(BUDS):
        bud(mesh, end, size, i)
    return mesh.vertices, mesh.indices
