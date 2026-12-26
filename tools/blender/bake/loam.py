"""Continuous relief and pigment for the clay under the outdoor trails."""

from math import ceil, cos, sin, sqrt, tau
from random import Random


SIZE = 512
MASK = SIZE - 1


def field(rng, spacing):
    """Smoothly interpolate one octave across both seams of the tile."""
    count = SIZE // spacing
    grid = [rng.uniform(-1, 1) for _ in range(count * count)]
    weights = [t*t*(3 - 2*t) for t in (i / spacing for i in range(spacing))]
    result = []
    for y in range(SIZE):
        first = y // spacing * count
        second = (first + count) % len(grid)
        a = weights[y % spacing]
        row = [(1-a) * grid[first+i] + a * grid[second+i] for i in range(count)]
        for i, right in enumerate(row):
            left = row[i-1]
            result.extend(left + (right - left) * w for w in weights)
    return result


def clods(rng, relief, tone, rough):
    """Crumbling lips of larger lumps, mixed with grit pressed into the mud."""
    for count, low, high in ((225, 6, 21), (1350, 2, 7), (5000, .75, 2.6)):
        for _ in range(count):
            x, y = rng.random() * SIZE, rng.random() * SIZE
            radius = rng.uniform(low, high)
            squash = rng.uniform(.48, 1)
            angle = rng.random() * tau
            c, s = cos(angle) / radius, sin(angle) / radius
            height = rng.uniform(.14, .49) * radius
            light = rng.uniform(-.18, .33)
            limit = ceil(1.17 * radius)
            for j in range(int(y) - limit, int(y) + limit + 1):
                row = (j & MASK) * SIZE
                su, cv = s * (j-y), c * (j-y)
                for i in range(int(x) - limit, int(x) + limit + 1):
                    k = row + (i & MASK)
                    u = c * (i-x) + su
                    v = (cv - s * (i-x)) / squash
                    edge = 1 - u*u - v*v + .33 * rough[k]
                    if edge <= 0:
                        continue
                    dome = sqrt(edge)
                    relief[k] += height * dome
                    # A darker seam under the lip remains visible after
                    # mip filtering has averaged out the surface normals.
                    tone[k] += light * dome - .18 * max(0, 1 - 3 * edge)


def fragments(rng, relief, tone, stain, rough):
    """Scatter torn flakes and curved woody splinters in the same heightfield."""
    for j in range(610):
        x, y = rng.random() * SIZE, rng.random() * SIZE
        angle = rng.random() * tau
        c, s = cos(angle), sin(angle)
        length = rng.uniform(4, 23)
        blade = j < 270
        width = length * rng.uniform(.14, .42) if blade else rng.uniform(.45, 1.35)
        bend = length * rng.uniform(-.14, .14)
        chip = rng.uniform(.66, .96) if blade else rng.uniform(.83, 1)
        lift = rng.uniform(.65, 1.48)
        # A tiny fleck may straddle two or four edges of the tile.
        rx = ceil(length * abs(c) + (width + abs(bend)) * abs(s) + 1)
        ry = ceil(length * abs(s) + (width + abs(bend)) * abs(c) + 1)
        for iy in range(int(y)-ry, int(y)+ry+1):
            row = (iy & MASK) * SIZE
            for ix in range(int(x)-rx, int(x)+rx+1):
                t = (c * (ix-x) + s * (iy-y)) / length
                if abs(t) >= 1:
                    continue
                k = row + (ix & MASK)
                v = abs(c * (iy-y) - s * (ix-x) - bend * t*t)
                margin = width * (1 - abs(t)**1.45) - v + .45 * rough[k]
                if margin < -1:
                    continue
                cover = min(1, max(0, margin + .47))
                rib = max(0, 1 - v)
                relief[k] += lift * cover * (.85 + .42 * rib)
                tone[k] += cover * (.08 + .21 * rib) - (1 - cover) * .18
                stain[k] += cover * (chip - stain[k])


def loam():
    """Linear RGBA8. RG is the signed slope, B tone, A moss to dry litter."""
    rng = Random(47973)
    broad = field(rng, 32)
    coarse = field(rng, 8)
    rough = field(rng, 4)
    relief, tone, stain = [], [], []
    for a, b, c in zip(broad, coarse, rough):
        dust = rng.random() - .5
        relief.append(2.3 * a + 1.04 * b + .62 * c + .48 * dust)
        tone.append(.46 + .12 * b + .084 * a + .115 * c + .17 * dust)
        stain.append(.425 + .21 * a - .19 * b + .087 * c)
    clods(rng, relief, tone, rough)
    fragments(rng, relief, tone, stain, rough)
    result = bytearray()
    for y in range(SIZE):
        row = y * SIZE
        for x in range(SIZE):
            k = row + x
            dx = relief[row + ((x-1) & MASK)] - relief[row + ((x+1) & MASK)]
            dy = relief[k-SIZE] - relief[(k+SIZE) % len(relief)]
            scale = 127 / sqrt(2.7 + dx*dx + dy*dy)
            result.append(round(127.5 + dx * scale))
            result.append(round(127.5 + dy * scale))
            result.append(max(0, min(255, round(255 * tone[k]))))
            result.append(max(0, min(255, round(255 * stain[k]))))
    return bytes(result)
