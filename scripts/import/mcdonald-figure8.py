"""Reproduce the Xe–He CSVs from HeliumPlots.pdf in arXiv:1902.05544v4."""
import argparse
import csv
import hashlib
import math
from pathlib import Path

import pymupdf

FIGURE_SHA = "8fbec4ac5045b449e2758d130bb8dcf809fd9759b106ebddaca7bc478abd7647"
PRESSURES = {"lll": 1, "llll": 3, "re": 6, "llllllllll": 9}
COLORS = {10: (0.2745, 0.5098, 0.7059), 15: (0.698, 0.1333, 0.1333)}
EXPECTED = {("velocity", 10): 35, ("velocity", 15): 36,
            ("diffusion", 10): 32, ("diffusion", 15): 34}


def center(rect):
    return (rect.x0 + rect.x1) / 2, (rect.y0 + rect.y1) / 2


def shape(path):
    return "".join(item[0] for item in path["items"])


def close(a, b, tolerance=0.01):
    return abs(a - b) < tolerance


def exactly_one(items):
    if len(items) != 1:
        raise ValueError(f"Expected exactly one PDF path, found {len(items)}")
    return items[0]


def vertical(rect):
    return rect.width < 0.001 and rect.height > 0.001


def horizontal(rect):
    return rect.height < 0.001 and rect.width > 0.001


def panel_paths(drawings, observable, helium):
    is_velocity = observable == "velocity"
    left = {(True, 10): 46.567, (True, 15): 325.567,
            (False, 10): 45.665, (False, 15): 325.665}[is_velocity, helium]
    span = 221.898 if is_velocity else 223.477
    top, bottom = (4.067, 232.454) if is_velocity else (263.390, 502.897)

    def within(b):
        x, y = center(b)
        return left - 0.01 <= x <= left + span + 0.01 and top - 0.01 <= y <= bottom + 0.01

    panel = [d for d in drawings if within(d["rect"])]
    grid = []
    for path in panel:
        color = path["color"]
        if path["type"] == "s" and color and all(0.68 < c < 0.70 for c in color):
            grid.append(path["rect"])

    # The upper panels show grid marks from 0 to 250 in increments of 50.
    # The lower panels show 50 to 250, with the zero outside the plotted area.
    xs = sorted(b.x0 for b in grid if vertical(b) and b.height > 200)
    ys = sorted((b.y0 for b in grid if horizontal(b) and b.width > 200), reverse=True)
    first_x = 0 if is_velocity else 50
    y_step = 0.5 if is_velocity else 1000
    expected_y = (8 if helium == 10 else 9) if is_velocity else 8
    if len(xs) != (6 if is_velocity else 5) or len(ys) != expected_y:
        raise ValueError("Unexpected grid size")
    dx = (xs[-1] - xs[0]) / (len(xs) - 1)
    dy = (ys[-1] - ys[0]) / (len(ys) - 1)
    if any(not close(pos, positions[0] + i * step)
           for positions, step in [(xs, dx), (ys, dy)]
           for i, pos in enumerate(positions)):
        raise ValueError("Expected regularly spaced linear grid marks")

    target = COLORS[helium]
    paths = [d for d in panel if d["color"] and
             all(close(c, ref, 0.002) for c, ref in zip(d["color"], target, strict=True))]
    markers = [d for d in paths if d["type"] == "fs" and shape(d) in PRESSURES
               and d["rect"].width < 6]
    dots = [d["rect"] for d in paths if d["type"] == "fs" and shape(d) == "cccccccc"]
    bars = [d["rect"] for d in paths if d["type"] == "s" and shape(d) == "l"
            and d["dashes"] == "[] 0"]
    rows = []
    for dot in dots:
        x, y = center(dot)
        marker = exactly_one([
            d for d in markers if close(center(d["rect"])[0], x)
            and close(center(d["rect"])[1], y, 0.4)
        ])
        crossing = [b for b in bars if close(center(b)[0], x) and close(center(b)[1], y)]
        error_x = exactly_one([b for b in crossing if horizontal(b)])
        error_y = exactly_one([b for b in crossing if vertical(b)])
        if not (error_x.x0 < x < error_x.x1 and error_y.y0 < y < error_y.y1):
            raise ValueError("Error bars must cross at the data marker")
        rows.append((PRESSURES[shape(marker)], first_x + (x - xs[0]) * 50 / dx,
                     error_x.width * 25 / dx, (y - ys[0]) * y_step / dy,
                     error_y.height * 0.5 * y_step / abs(dy)))
    positions = {(row[0], round(row[1], 2)) for row in rows}
    if len(rows) != EXPECTED[observable, helium] or len(positions) != len(rows):
        raise ValueError("Unexpected number of distinct data points")
    return sorted(rows)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("figure", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    figure = args.figure.read_bytes()
    if hashlib.sha256(figure).hexdigest() != FIGURE_SHA:
        raise ValueError("Expected the archived HeliumPlots.pdf from arXiv:1902.05544v4")
    with pymupdf.open(stream=figure, filetype="pdf") as doc:
        drawings = doc[0].get_drawings()
    panels = {key: panel_paths(drawings, *key) for key in EXPECTED}
    for helium in COLORS:
        velocity = panels["velocity", helium]
        for pressure, field, *_ in panels["diffusion", helium]:
            matches = [x for p, x, *_ in velocity if pressure == p and math.isclose(x, field, abs_tol=0.015)]
            if len(matches) != 1:
                raise ValueError(f"Unmatched diffusion point at {helium}% He, {pressure} bar, {field:.2f} V/(cm bar)")
    for (observable, helium), rows in panels.items():
        precision = 4 if observable == "velocity" else 1
        stem = f"xenon-helium-{helium}-mcdonald-{observable}"
        with (args.output / f"{stem}.csv").open("w", newline="") as file:
            writer = csv.writer(file, lineterminator="\n")
            writer.writerow(["nominal_pressure", "field_over_pressure", "field_error", observable, "reported_error"])
            for p, x, dx, y, dy in rows:
                writer.writerow([p, f"{x:.2f}", f"{dx:.2f}", f"{y:.{precision}f}", f"{dy:.{precision}f}"])


if __name__ == "__main__":
    main()
