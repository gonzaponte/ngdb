"""Vector extraction for the versioned McDonald et al. transport figures."""

import csv
import hashlib

import pymupdf

PRESSURES = {"lll": 1, "llll": 3, "re": 6, "llllllllll": 9}
COLORS = {0: (0.502, 0, 0.502), 10: (0.2745, 0.5098, 0.7059), 15: (0.698, 0.1333, 0.1333)}


def read_drawings(path, sha256):
    content = path.read_bytes()
    if hashlib.sha256(content).hexdigest() != sha256:
        raise ValueError(f"{path.name} does not match the figure from arXiv:1902.05544v4")
    with pymupdf.open(stream=content, filetype="pdf") as doc:
        return doc[0].get_drawings()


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


def grid_scale(positions, tick_step, expected_count):
    if len(positions) != expected_count:
        raise ValueError(f"Expected {expected_count} grid marks, found {len(positions)}")
    step = (positions[-1] - positions[0]) / (len(positions) - 1)
    if any(not close(pos, positions[0] + i * step) for i, pos in enumerate(positions)):
        raise ValueError("Expected regularly spaced linear grid marks")
    return tick_step / step


def extract_panel(drawings, bounds, helium, x_ticks, y_ticks, expected):
    """Match the dots, pressure markers and two error bars of one series.

    The panel bounds are PDF coordinates; ticks are (first, step, count) starting
    at the left or bottom. Only this paper's own series use the supplied colors.
    """
    left, top, right, bottom = bounds

    def within(b):
        x, y = center(b)
        return left - 0.01 <= x <= right + 0.01 and top - 0.01 <= y <= bottom + 0.01

    panel = [d for d in drawings if within(d["rect"])]
    grid = [
        d["rect"] for d in panel if d["type"] == "s" and d["color"]
        and all(0.68 < c < 0.70 for c in d["color"])
    ]
    xs = sorted(
        b.x0 for b in grid if vertical(b) and close(b.height, bottom - top)
    )
    ys = sorted(
        (b.y0 for b in grid if horizontal(b) and close(b.width, right - left)),
        reverse=True,
    )
    scale_x = grid_scale(xs, x_ticks[1], x_ticks[2])
    scale_y = grid_scale(ys, y_ticks[1], y_ticks[2])

    target = COLORS[helium]
    paths = [
        d for d in panel if d["color"]
        and all(close(c, ref, 0.002) for c, ref in zip(d["color"], target, strict=True))
    ]
    markers = [
        d for d in paths if d["type"] == "fs" and shape(d) in PRESSURES
        and d["rect"].width < 10
    ]
    dots = [d["rect"] for d in paths if d["type"] == "fs" and shape(d) == "cccccccc"]
    bars = [
        d["rect"] for d in paths if d["type"] == "s" and shape(d) == "l"
        and d["dashes"] == "[] 0"
    ]
    rows = []
    for dot in dots:
        x, y = center(dot)
        marker = exactly_one([
            d for d in markers if close(center(d["rect"])[0], x)
            and close(center(d["rect"])[1], y, 1)
        ])
        crossing = [b for b in bars if close(center(b)[0], x) and close(center(b)[1], y)]
        error_x = exactly_one([b for b in crossing if horizontal(b)])
        error_y = exactly_one([b for b in crossing if vertical(b)])
        if not (error_x.x0 < x < error_x.x1 and error_y.y0 < y < error_y.y1):
            raise ValueError("Error bars must cross at the data marker")
        rows.append((
            PRESSURES[shape(marker)],
            x_ticks[0] + (x - xs[0]) * scale_x,
            error_x.width * scale_x / 2,
            y_ticks[0] + (y - ys[0]) * scale_y,
            error_y.height * abs(scale_y) / 2,
        ))
    positions = {(row[0], round(row[1], 2)) for row in rows}
    if len(rows) != expected or len(positions) != len(rows):
        raise ValueError(f"Expected {expected} distinct data points, found {len(positions)}")
    return sorted(rows)


def write_csv(path, observable, rows):
    precision = 4 if observable == "velocity" else 1
    with path.open("w", newline="") as file:
        writer = csv.writer(file, lineterminator="\n")
        writer.writerow(["nominal_pressure", "field_over_pressure", "field_error", observable, "reported_error"])
        for p, x, dx, y, dy in rows:
            writer.writerow([p, f"{x:.2f}", f"{dx:.2f}", f"{y:.{precision}f}", f"{dy:.{precision}f}"])
