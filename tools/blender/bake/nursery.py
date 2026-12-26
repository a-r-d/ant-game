"""Individual nursery occupants. One thousand sculpt units span one worker.

Both models face +Z and rest on a horizontal bed centered at the origin.
Use the smooth eye finish of the queen's lofts to bypass her cuticle shading.
The packed vertices use the same waxy brood material as the egg.
"""

from math import cos, hypot, sin, tau

from banks import Banks
from harvest import cross
from queen import delta, limb, loft, oval, shell
from terrain import clamp, color, mix, mul, normal, shift

BROOD = -104
IVORY, MILK, HONEY, FOLD, RUSSET = map(color, ("fff0d4", "fffce7", "e8a559", "af6536", "7a3719"))


def settle(mesh, masses):
    """Bake local occlusion from spheres inside the body and folded limbs."""
    xs, ys, zs = zip(*(v[:3] for v in mesh.vertices))
    origin = ((min(xs) + max(xs)) / 2, min(ys), (min(zs) + max(zs)) / 2)
    for i, v in enumerate(mesh.vertices):
        p = delta(v[:3], origin)
        shade = 0
        for x, y, z, radius in masses:
            dx, dy, dz = x - v[0], y - v[1], z - v[2]
            d = hypot(dx, dy, dz)
            if d < 3 * radius:
                facing = max(0, dx * v[3] + dy * v[4] + dz * v[5] + 0.32 * radius)
                shade += facing / max(d, radius) * (1 - clamp(0.5 * (d / radius - 1))) ** 2
        # The thin skin transmits amber through a crease. Keep the shoulders
        # pearly white and sink the contact patch into the warm earth.
        shade = min(shade, 0.86)
        # Leave room for the specular highlight from the open chamber.
        gain = 0.30 + 0.46 * clamp(p[1] / 48)
        tint = tuple(min(1, c * gain * (1 - k * shade)) for c, k in zip(v[6:9], (0.67, 0.84, 0.92)))
        mesh.vertices[i] = (*mul(p, 0.001), *v[3:6], *tint, 0, 0, BROOD)
    return mesh.vertices, mesh.indices


def larva():
    """Ten soft annuli bend around the yolk, lifting into a small head."""
    mesh = Banks()
    rows, masses, pores = [], [], []
    for i in range(41):
        t = i / 40
        a = -2.17 + 4.14 * t
        # Vary the breadth of the flank and taper the raised neck. The
        # bevel peaks just behind the midpoint of each abdominal segment.
        rise = clamp((t - 0.64) / 0.36)
        center = (100 * cos(a), 64 - 15 * sin(a) + 18 * rise * rise, 109 * sin(a))
        tangent = normal(-100 * sin(a), -15 * cos(a) + 36 * rise / (4.14 * 0.36), 109 * cos(a))
        flank = normal(tangent[2], 0, -tangent[0])
        up = cross(tangent, flank)
        radius = (61 + 9 * sin(tau * t) - 30 * t ** 3) * min(1, (i / 5) ** 0.48)
        if i == 0:
            rows.append(([center], HONEY))
            continue
        if i % 4 == 2:
            masses.append((*center, radius * 0.8))
        relief = (0.87, 0.97, 1.0, 0.95)[i % 4]
        tint = mix(IVORY, HONEY, (1 - relief) * 4.4)
        tint = mul(tint, 1 - 1.28 * (1 - relief))
        if i > 35:
            tint = mix(tint, HONEY, 0.24)
        ring = []
        for j in range(14):
            theta = tau * j / 14
            # Lobes along each flank divide the full back from the softer
            # belly inside the curl. A broken line of small spiracles follows.
            width = radius * relief * (1 + 0.043 * cos(4 * theta))
            p = shift(shift(center, flank, width * cos(theta)), up, 0.93 * width * sin(theta))
            ring.append(p)
            if j == 1 and i % 4 == 2 and 6 <= i <= 34:
                pores.append(p)
        rows.append((ring, tint))
    rows.append(([shift(center, tangent, 16)], FOLD))
    loft(mesh, rows, BROOD, 0, material=1)
    for p in pores:
        oval(mesh, BROOD, p, (2.8, 2.5, 2.7), FOLD, 6, material=1)

    # The blind head turns inward. The jaws meet close together beneath
    # the paler lip, visible from above and between the two ends of the C.
    head = shift(center, tangent, 17, 3)
    oval(mesh, BROOD, head, (29, 26, 28), color("efbd79"), 12, material=1)
    masses.append((*head, 23))
    for side in (-1, 1):
        start = shift(shift(head, tangent, 18), flank, 11 * side)
        knee = shift(start, tangent, 12, 7)
        tip = shift(shift(knee, flank, -10 * side), tangent, 7, 2)
        limb(mesh, BROOD, [(start, 9, FOLD), (knee, 6, RUSSET), (tip, 0, RUSSET)], 7, material=1)
    return settle(mesh, masses)


def pupa():
    """Pharate worker lying on her back with the appendages folded in."""
    mesh = Banks()
    masses = [(0, 54, -112, 52), (0, 44, 18, 38), (0, 58, 100, 49)]
    # Abdominal bands overlap toward the tip. The two waist nodes are
    # visible between the folded feet and the edge of the propodeum.
    shell(mesh, BROOD, [
        (-174, 56, 0, 0, FOLD),
        (-168, 55, 20, 22, HONEY),
        (-158, 54, 33, 35, IVORY),
        (-153, 54, 36, 38, HONEY),
        (-150, 54, 42, 43, MILK),
        (-133, 54, 53, 50, IVORY),
        (-130, 54, 52, 49, HONEY),
        (-127, 54, 57, 53, MILK),
        (-106, 54, 61, 55, IVORY),
        (-86, 54, 53, 49, IVORY),
        (-70, 54, 32, 33, HONEY),
        (-62, 54, 0, 0, FOLD),
    ], 14, material=1)
    oval(mesh, BROOD, (0, 52, -57), (26, 26, 22), IVORY, 10, material=1)
    oval(mesh, BROOD, (0, 49, -31), (20, 19, 19), IVORY, 8, material=1)
    shell(mesh, BROOD, [
        (-24, 49, 0, 0, HONEY),
        (-17, 43, 30, 31, IVORY),
        (0, 41, 38, 37, MILK),
        (9, 41, 33, 36, HONEY),
        (25, 44, 43, 44, IVORY),
        (41, 48, 47, 40, MILK),
        (59, 51, 31, 30, HONEY),
        (72, 56, 0, 0, FOLD),
    ], 12, material=1)
    # Broad cheeks slope inward toward the paired mandibles.
    shell(mesh, BROOD, [
        (48, 54, 0, 0, FOLD),
        (57, 55, 39, 37, IVORY),
        (71, 55, 58, 51, MILK),
        (95, 55, 63, 55, IVORY),
        (113, 55, 60, 52, color("f7dfb7")),
        (135, 57, 46, 40, color("efcb97")),
        (151, 61, 23, 25, HONEY),
        (157, 62, 0, 0, FOLD),
    ], 14, material=1)
    for side in (-1, 1):
        def folded(points):
            path = [((side * x, y, z), r, tint) for x, y, z, r, tint in points]
            masses.extend((*p, 0.86 * r) for p, r, _ in path if r)
            limb(mesh, BROOD, path, 6, material=1)

        # Darkening eye pigment, under a clear exuvial lens.
        eye = (side * 51, 78, 117)
        oval(mesh, BROOD, eye, (14, 15, 17), RUSSET, 10, material=1)
        oval(mesh, BROOD, (side * 56, 89, 124), (3, 3, 3), MILK, 6, material=1)
        folded([(26, 63, 134, 16, HONEY), (20, 74, 153, 13, HONEY),
                (11, 83, 166, 8, FOLD), (0, 90, 167, 0, RUSSET)])
        # The knees fan out from three sockets. The shins turn back and
        # the threadlike tarsi lie side by side across the soft abdomen.
        for pair in range(3):
            x, z = 47 + 23 * pair, 54 - 19 * pair
            y = 110 - 15 * pair
            folded([(18 + 5 * pair, 72, 35 - 18 * pair, 9, HONEY),
                    (x - 13, y - 5, z - 3, 11, MILK), (x, y, z, 9, IVORY)])
            folded([(x, y, z, 9, IVORY), (x - 1, y + 6, z - 16, 9, MILK),
                    (x - 11, y + 10, z - 54, 6, IVORY),
                    (x - 15, y + 10, z - 62, 5, HONEY),
                    (x - 22, y + 4, z - 83 - 17 * pair, 4, IVORY),
                    (x - 32 - 4 * pair, y - 17 + 9 * pair, z - 93 - 21 * pair, 2, HONEY)])
        # Antennal scapes arch round the cheek. The bent funiculi track
        # the front legs, each finishing in a slightly swollen club.
        folded([(22, 87, 130, 6, FOLD), (43, 100, 132, 6, IVORY),
                (62, 108, 121, 6, MILK), (69, 109, 108, 6, HONEY),
                (70, 111, 84, 4, IVORY), (63, 113, 62, 4, HONEY),
                (61, 116, 49, 6, MILK), (56, 119, 36, 4, HONEY)])
    return settle(mesh, masses)
