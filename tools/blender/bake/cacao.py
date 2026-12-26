"""Cauliflorous cacao with furrowed pods and a pendent copper flush."""

from math import cos, sin, tau

from banks import Banks
from cacao_grove import root_garden
from glade import dew
from harvest import cross, leaf, stem
from terrain import UP, angle, color, mix, mul, normal, shift
from wilds import footing


# A short neck, swollen shoulders and a beaked end. Adjacent flutes
# alternate in depth. The ten ridges wander together along the pod.
PROFILE = (0.15, 0.55, 0.75, 0.91, 1, 0.98, 0.90, 0.78, 0.59, 0.32, 0.117, 0.012)


def pod(mesh, spur, base, direction, length, radius, shadows, ridges):
    stem(mesh, spur, base, 0.056, color("85822a"), 7)
    along = normal(*direction)
    right = normal(*cross(along, (1, 0, 0)))
    front = cross(along, right)
    sections = 40
    last = len(PROFILE) - 1
    low, high = color(shadows), color(ridges)
    for i, h in enumerate(PROFILE):
        row = len(mesh.vertices)
        t = i / last
        slope = radius * last * (PROFILE[min(last, i + 1)] - PROFILE[max(0, i - 1)]) / (2 * length)
        middle = shift(shift(base, along, t * length), right, radius * 0.19 * t * t)
        for j in range(sections):
            a = tau * j / sections
            theta = a + 0.14 * sin(3.9 * t + a) + 0.24 * t
            axis = shift(mul(right, cos(theta)), front, sin(theta))
            tangent = cross(along, axis)
            rib = cos(10 * a)
            depth = 0.09 + 0.018 * cos(5 * a)
            fleck = mesh.rng.uniform(-0.032, 0.032)
            width = h * radius * (0.93 + depth * rib + fleck)
            p = shift(middle, axis, width)
            n = normal(*shift(shift(axis, tangent, 7.1 * depth * sin(10 * a)), along, -slope))
            tint = mix(low, high, 0.51 + 0.34 * rib + 0.12 * sin(3 * a + t * 8) + fleck)
            mesh.vertex(p, n, mul(tint, 0.62 + 0.44 * sin(3.15 * t)), uv=(t, 11))
            if i == 5 and axis[2] < -0.82 and rib > 0.8:
                bead = p, n
        if i:
            for j in range(sections):
                a, b = row + j, row + (j + 1) % sections
                mesh.triangle(a - sections, b - sections, a)
                mesh.triangle(a, b - sections, b)
    dew(mesh, *bead, radius * 0.084, high)


def blade(mesh, base, azimuth, rank, copper):
    """Long sun leaves and smaller, drooping, translucent young blades."""
    size = mesh.rng.uniform(0.88, 1.13)
    tint = mix(color("a63323" if copper else "125231"),
               color("ea8953" if copper else "8bb42e"), mesh.rng.random())
    start = len(mesh.vertices)
    droop = 1.42 + 0.27 * sin(2.67 * azimuth)
    leaf(mesh, base, azimuth, (1.47 if copper else 2.06) * size, 0.54 * size,
         0.16 if copper else 0.77, droop if copper else 1.05, tint, rank=rank)

    # Each raised shoulder vein arches away from the central rib before
    # curling back toward the drip tip. Keep the attachment and rank on
    # all the added triangles, so the last vein leaves with its blade.
    along = angle(azimuth)
    # harvest.leaf ends with six opposing pairs of triangular veins.
    veins = mesh.indices[-36:]
    del mesh.indices[-36:]
    if copper:
        # Roll the tender margins. The tip is still furled and catches
        # the light very differently from the flesh beside the stalk.
        for row in range(9):
            t = row / 8
            for j in (-2, -1, 0, 1, 2):
                i = start + 5 * row + 2 + j
                v = mesh.vertices[i]
                fold = sin(azimuth + 2.23 * row + 0.61 * j) if abs(j) == 2 else 0
                p = shift(v[:3], UP, 0.082 * fold * sin(3.14 * t))
                face = normal(*shift(v[3:6], along, -0.15 * fold))
                warm = mix(color("963319"), color("ff9543"), 0.51 + 0.28 * fold + 0.19 * t)
                code = (2 * rank, 0, 2 * int(abs(j) == 2))
                shade = mix(v[6:9], shift(code, warm, 1), 0.62 if j else 0)
                mesh.vertices[i] = (*p, *face, *shade, *v[9:])
    for i in range(0, len(veins), 3):
        u, v, w = veins[i:i + 3]
        if copper:
            # Ribbons trace a shallow arc just above the rolled surface.
            side = 1 if i % 6 else -1
            row = start + (1 + i // 6) * 5 + 2
            near, far = mesh.vertices[row + side], mesh.vertices[row + 5 + 2 * side]
            amber = shift((2 * rank, 0, 0), color("ffbb6a"), 1)
            for index, t, delta in ((u, 0, -side * 0.023), (v, 0, side * 0.023), (w, 0.89, 0)):
                face = normal(*mix(near[3:6], far[3:6], t))
                p = shift(shift(mix(near, far, t), face, 0.022), along, delta)
                mesh.vertices[index] = (*p, *face, *mix(amber, near[6:9], 0.67 * t), *near[9:])
        a, b, tip = (mesh.vertices[k] for k in (u, v, w))
        mid = shift(mix(b[:3], tip[:3], 0.46), along, (-0.038 if copper else -0.079) * size)
        face = normal(*mix(a[3:6], tip[3:6], 0.46))
        tint = mix(a[6:9], tip[6:9], 0.41)
        left = len(mesh.vertices)
        for sign in ((-1, 1) if i % 6 else (1, -1)):
            p = shift(mid, along, sign * (0.016 if copper else 0.008) * size)
            mesh.vertices.append((*p, *face, *tint, *a[9:]))
        mesh.triangle(u, v, left)
        mesh.triangle(left, v, left + 1)
        mesh.triangle(left, left + 1, w)


def cacao():
    mesh = Banks()
    bark = color("71422a")
    knee = footing(mesh, -2.24, bark)
    shoulder = (-2.28, 2.33, 0.13)
    top = (-2.06, 3.48, 0.27)
    stem(mesh, knee, shoulder, 0.247, bark, 12)
    stem(mesh, shoulder, top, 0.169, bark, 9)
    for i in range(9):
        ray = angle(tau * i / 9)
        base = shift((-2.24, 0.011, 0.16), ray, 0.43)
        spur = shift(mix(knee, shoulder, 0.14 + 0.09 * (i % 3)), ray, 0.136)
        tint = mix(bark, color("926324"), mesh.rng.random() * 0.54)
        stem(mesh, base, spur, 0.116, tint, 5)
        stem(mesh, base, shift(base, ray, 0.83, -0.072), 0.078, tint, 5)

    pod(mesh, shoulder, (-1.99, 2.30, -0.29), (0.32, -1, -0.31),
        1.81, 0.51, "9c380f", "ffc720")
    pod(mesh, mix(shoulder, top, 0.17), (-2.56, 2.45, -0.10), (-0.47, -1, -0.1),
        1.52, 0.423, "681421", "e8751d")
    pod(mesh, mix(knee, shoulder, 0.48), (-1.71, 1.29, 0.27), (0.78, -1, 0.31),
        0.94, 0.278, "40531c", "c3ae20")

    # Cacao flowers straight out of the trunk below the leafy branches.
    for j in range(4):
        origin = mix(shoulder, top, 0.17 + 0.083 * j)
        center = shift(origin, angle(4.15 + 0.52 * j), 0.41, -0.032 * (j % 2))
        stem(mesh, origin, center, 0.021, color("cc703f"))
        for k in range(5):
            a = tau * k / 5 + 0.81 * j
            d = (cos(a), sin(a), -0.17)
            mesh.blade(center, shift(center, d, 0.124), 0.044, color("ffedbd"))
            stem(mesh, center, shift(center, (d[0], d[1], -1.08), 0.058),
                 0.012, color("820d2c"), 3)

    for i, az in enumerate((0.38, 2.84, 1.67, -0.31, 3.52)):
        origin = mix(shoulder, top, 0.45 + 0.13 * i)
        axis = angle(az)
        tip = shift(origin, axis, 1.18 if i < 3 else 1.45, 0.48 if i < 3 else 0.24)
        stem(mesh, origin, tip, 0.079, bark, 6)
        for j in range(4 if i == 0 else 3):
            k = 3 * i + j + int(i > 0)
            offset = (0.82, -0.97, 0.05, 1.67)[j]
            if i == 0 and j == 1:
                offset = -0.47  # The green blade passes behind the copper flush.
            attach = mix(origin, tip, (0.52, 0.79, 1, 0.25)[j])
            base = shift(attach, angle(az + offset), 0.18, 0.044)
            stem(mesh, attach, base, 0.023, color("b29038"))
            blade(mesh, base, az + offset, (5 * k + 2) % 16, i >= 3 and j != 0)
    root_garden(mesh)
    return mesh.vertices, mesh.indices
