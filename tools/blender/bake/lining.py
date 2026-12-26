"""A thin scattering of clay crumbs, quartz and fibres around a brood place."""

from math import cos, sin, tau
from random import Random

from garden import Mesh, grain
from terrain import color, mix, mul, normal


def lining():
    rng = Random(7316)
    mesh = Mesh(-108)
    # Clustered rather than evenly distributed. Keep a bare, flat patch
    # at the center and sink the wider ends into the floor.
    dark, clay, sand = map(color, ("382019", "93532c", "d29f60"))
    for i in range(12):
        a = rng.random() * tau
        radius = rng.uniform(0.15, 0.244)
        x, z = cos(a) * radius, sin(a) * radius
        for n in range(rng.randrange(3, 9)):
            angle = rng.random() * tau
            spread = rng.random() * 0.063
            size = rng.uniform(0.006, 0.015) if n else rng.uniform(0.017, 0.031)
            tint = mix(dark, clay, rng.random())
            tint = mix(tint, sand, rng.random() ** 7)
            pos = (x + spread * cos(angle), size * 0.19, z + spread * sin(angle))
            axis = normal(0.29 * cos(angle), 1, 0.29 * sin(angle))
            grain(mesh, pos, axis, size * 0.76, size, tint, 1, 5, 2)
        # Strands catch between grains. Taper the tips and turn one edge
        # away from the light so they resolve as narrow curls up close.
        if i % 3 == 1:
            continue
        radius = rng.uniform(0.039, 0.086)
        tint = mix(clay, sand, rng.random() * 0.84)
        for j in range(8):
            t = j / 7
            angle = a + 2.1 * t
            y = -0.003 + (0.016 + 0.004 * sin(9 * t)) * sin(t * tau / 2)
            for edge in (-1, 1):
                r = radius + edge * (0.003 - 0.002 * t)
                p = (x + r * cos(angle), y, z + r * sin(angle))
                vec = normal(edge * cos(angle), 1, edge * sin(angle))
                k = mesh.vertex(p, vec, mul(tint, 0.83 + edge * 0.16))
            if j:
                mesh.quad(k - 3, k - 1, k, k - 2)
    return mesh.vertices, mesh.indices
