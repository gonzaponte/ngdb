"""Extract the pure xenon curves and the diffusion spreads in Figures 7 and 9."""

import argparse
from pathlib import Path

from mcdonald_pdf import extract_panel, read_drawings, write_csv

VELOCITY_SHA = "8791e68911c0491f40e8849e931a4985f3a6fcba377767a58f3e34b20641165d"
DIFFUSION_SHA = "ccddcf636c8fc92edada65b31fbd0a1937f9c17c22d91c6dbef6da2a0ad9cc95"
SPREAD_SHA = "aa7fb15ac11e2ded710ab8f7593f37baeadf2fb999107b67b040444b7156ca87"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("figures", type=Path, help="directory with the three source PDFs")
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    velocity = read_drawings(args.figures / "100XE00HE-VEL.pdf", VELOCITY_SHA)
    diffusion = read_drawings(args.figures / "100XE00HE-DIFL.pdf", DIFFUSION_SHA)
    spread = read_drawings(args.figures / "XEHE-DIFL-STAR-2.pdf", SPREAD_SHA)
    # The left diffusion panel is the full range. The right is an enlarged
    # view of the same points and must not be counted twice.
    panels = [
        ("xenon", "velocity", velocity, (83, 14.3, 561.7, 507), 0, (0, 50, 6), (0, 0.2, 8), 31),
        ("xenon", "diffusion", diffusion, (135, 69.12, 553.5, 504), 0, (50, 50, 5), (0, 500, 7), 30),
    ]
    for helium, medium, count in [(0, "xenon", 23), (10, "xenon-helium-10", 22), (15, "xenon-helium-15", 24)]:
        bounds = (135, 69.12, 551.418, 504) if helium == 0 else (555.582, 69.12, 972, 504)
        panels.append((medium, "spread", spread, bounds, helium, (10, 10, 6), (500, 500, 9), count))
    for medium, observable, *spec in panels:
        rows = extract_panel(*spec)
        write_csv(args.output / f"{medium}-mcdonald-{observable}.csv", observable, rows)


if __name__ == "__main__":
    main()
