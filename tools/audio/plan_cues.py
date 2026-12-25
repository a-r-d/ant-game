"""Write a sparse CSV of proposed close-up sounds for one simulated camera shot."""

import argparse
import csv
from hashlib import blake2s
from pathlib import Path
import sys

TRIPS = ["side", "ant", "route", "scout", "depart", "arrive"]
OUTPUT = ["second", "side", "route", "ant", "depart", "cue", "gain_db"]
SIDES = ("West", "East")
ROUTES = ("Home", "Guava", "Cecropia", "Vine")
CUES = {
    "patch": ("leaf_snip", "leaf_nibble", "leaf_tear"),
    "nest": ("leaf_brush", "leaf_settle", "leaf_flick"),
}


def plan(source, side, route, at, start, duration):
    """Sample one colony's non-scout trips inside [start, start + duration)."""
    if start < 0 or duration <= 0:
        raise ValueError("start must be nonnegative and duration must be positive")
    variants = CUES[at]
    rows = csv.reader(source, strict=True)
    if next(rows, None) != TRIPS:
        raise ValueError("expected trips.csv header " + ",".join(TRIPS))

    # Keep only one contender per half second, independent of input row order.
    candidates = {}
    for row in rows:
        if (
            len(row) != len(TRIPS)
            or row[0] not in SIDES
            or row[2] not in ROUTES
            or row[3] not in ("0", "1")
            or not all(row[i].isdecimal() for i in (1, 4, 5))
        ):
            raise ValueError(f"invalid trip on line {rows.line_num}")
        depart, arrive = int(row[4]), int(row[5])
        if depart >= arrive:
            raise ValueError(f"nonpositive trip duration on line {rows.line_num}")
        if row[0] != side or row[2] != route or row[3] == "1":
            continue

        # Trip::carrying starts at the midpoint, including odd-duration trips.
        half = depart + arrive if at == "patch" else 2 * arrive
        if not 2 * start <= half < 2 * (start + duration):
            continue
        ant = int(row[1])
        key = f"{side}/{route}/{at}/{ant}/{depart}".encode()
        choice = (blake2s(key, digest_size=8).digest(), ant, depart)
        if half not in candidates or choice < candidates[half]:
            candidates[half] = choice

    previous = None
    ready = 2 * start
    for half in sorted(candidates):
        if half < ready:
            continue
        draw, ant, depart = candidates[half]
        choices = [cue for cue in variants if cue != previous]
        previous = choices[draw[0] % len(choices)]
        gain_db = -30 + draw[1] % 7
        yield (half / 2, side, route, ant, depart, previous, gain_db)
        ready = half + 12 + draw[2] % 15  # Leave 6 to 13 seconds before another cue.


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("trips", type=Path, help="simulator trips.csv")
    parser.add_argument("--side", choices=SIDES, required=True)
    parser.add_argument("--route", choices=ROUTES, required=True)
    parser.add_argument("--at", choices=tuple(CUES), required=True)
    parser.add_argument("--start", type=int, default=0, help="first simulation second")
    parser.add_argument("--duration", type=int, default=60, help="length in seconds")
    args = parser.parse_args()
    try:
        with args.trips.open(encoding="utf-8", newline="") as source:
            rows = plan(
                source, args.side, args.route, args.at, args.start, args.duration
            )
            writer = csv.writer(sys.stdout, lineterminator="\n")
            writer.writerow(OUTPUT)
            writer.writerows(rows)
    except (OSError, ValueError, csv.Error) as exc:
        parser.error(str(exc))


if __name__ == "__main__":
    main()
