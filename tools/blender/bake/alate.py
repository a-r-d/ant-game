"""Build a winged ant from the low-detail worker, in worker body lengths."""

from math import pi, sin


def alate(worker, faces):
    body, indices = [], list(faces)
    for x, y, z, nx, ny, nz, r, g, b, u, v, joint in worker:
        if joint == 1:  # fuller gaster
            x *= 1.22
            y += 0.15 * (y - 0.13)
        # Fold the lower legs aft. Use a continuous deformation to keep
        # neighboring segments joined and a static joint tag during flight.
        if joint >= 9:
            tuck = min(1, max(0, (0.18 - y) / 0.18))
            x *= 1 - 0.35 * tuck
            z -= 0.24 * tuck
        body.append((x, y, z, nx, ny, nz, r * 0.72, g * 0.70, b * 0.8, u, v, -7))

    for side in (-1, 1):
        for length, chord, root, sweep in [(0.67, 0.22, 0.015, 0.53), (0.92, 0.28, 0.11, 0.21)]:
            start = len(body)
            # Cambered membrane. UV coordinates carry the venation in flight.
            for i in range(13):
                t = i / 12
                width = chord * (0.07 + sin(pi * t) ** 0.54) * (0.61 + 0.59 * t)
                for j, across in enumerate((0, 0.075, 0.38, 0.72, 0.96, 1)):
                    x = side * (0.035 + length * t)
                    y = 0.242 + 0.05 * t * t + 0.024 * sin(pi * across)
                    z = root - sweep * t + width * (across - 0.5) + 0.042 * sin(pi * t)
                    tint = (0.38, 0.28, 0.13) if j in (0, 5) else (0.66, 0.71, 0.63)
                    body.append((x, y, z, 0, 1, 0, *tint, t, across, -6))
                    if i and j:
                        k = start + i * 6 + j
                        tri = [k - 7, k - 6, k, k - 7, k, k - 1]
                        indices.extend(tri if side == 1 else reversed(tri))
    return body, indices
