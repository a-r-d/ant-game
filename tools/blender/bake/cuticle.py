"""Bake soft contact shading into the worker's existing linear vertex colors."""

from math import sqrt


# Inscribed spheres in the bind pose, measured in worker body lengths. Use only
# the large, relatively fixed masses. A swinging leg should not stain the body.
# Color never depends on world-space sunlight, which is resolved in the shaders.
SHELLS = (
    # Gaster and the two raised waist segments.
    (0, 0.21, -0.385, 0.113),
    (0, 0.20, -0.219, 0.037),
    (0, 0.20, -0.164, 0.033),
    # Thorax and cheeks.
    (0, 0.19, -0.081, 0.058),
    (0, 0.19, 0.008, 0.060),
    (0, 0.19, 0.086, 0.076),
    (0, 0.22, 0.236, 0.110),
    (0, 0.18, 0.326, 0.064),
    # Eye rims, antennal sockets, and the hinges of the two cutters.
    *(
        (s * x, y, z, r)
        for s in (-1, 1)
        for x, y, z, r in (
            (0.119, 0.225, 0.287, 0.024),
            (0.054, 0.239, 0.342, 0.019),
            (0.072, 0.144, 0.376, 0.023),
        )
    ),
)


def shade_cuticle(p, normal, color):
    """Approximate the fraction of the sky blocked by adjacent body parts."""
    x, y, z = p
    nx, ny, nz = normal
    blocked = 0
    for a, b, c, radius in SHELLS:
        u, v, w = a - x, b - y, c - z
        # Give near-tangent surfaces a soft transition at the horizon.
        projected = u * nx + v * ny + w * nz + 0.28 * radius
        if projected > 0:
            d2 = max(radius * radius, u * u + v * v + w * w)
            blocked += projected * radius * radius / (d2 * sqrt(d2))
    # Leave some warm reflected light in the joints, even under the head.
    occlusion = min(1.0, blocked)
    return tuple(c * (1 - k * occlusion) for c, k in zip(color, (0.61, 0.72, 0.78)))
