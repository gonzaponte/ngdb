"""Reproduce the Xe–He CSVs from HeliumPlots.pdf in arXiv:1902.05544v4."""

import argparse
import math
from pathlib import Path

from mcdonald_pdf import extract_panel, read_drawings, write_csv

FIGURE_SHA = "8fbec4ac5045b449e2758d130bb8dcf809fd9759b106ebddaca7bc478abd7647"
EXPECTED = {("velocity", 10): 35, ("velocity", 15): 36,
            ("diffusion", 10): 32, ("diffusion", 15): 34}


def panel_paths(drawings, observable, helium):
    is_velocity = observable == "velocity"
    left = {(True, 10): 46.567, (True, 15): 325.567,
            (False, 10): 45.665, (False, 15): 325.665}[is_velocity, helium]
    span = 221.898 if is_velocity else 223.477
    top, bottom = (4.067, 232.454) if is_velocity else (263.390, 502.897)
    x_ticks = (0, 50, 6) if is_velocity else (50, 50, 5)
    y_ticks = (0, 0.5, 8 if helium == 10 else 9) if is_velocity else (0, 1000, 8)
    return extract_panel(
        drawings, (left, top, left + span, bottom), helium,
        x_ticks, y_ticks, EXPECTED[observable, helium],
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("figure", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    drawings = read_drawings(args.figure, FIGURE_SHA)
    panels = {key: panel_paths(drawings, *key) for key in EXPECTED}
    for helium in (10, 15):
        velocity = panels["velocity", helium]
        for pressure, field, *_ in panels["diffusion", helium]:
            matches = [
                x for p, x, *_ in velocity
                if pressure == p and math.isclose(x, field, abs_tol=0.015)
            ]
            if len(matches) != 1:
                raise ValueError(f"Unmatched diffusion point at {helium}% He, {pressure} bar, {field:.2f} V/(cm bar)")
    for (observable, helium), rows in panels.items():
        name = f"xenon-helium-{helium}-mcdonald-{observable}.csv"
        write_csv(args.output / name, observable, rows)


if __name__ == "__main__":
    main()
