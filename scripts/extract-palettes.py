#!/usr/bin/env python3
"""
Build src/data/particle-palettes.json: an 8 x 8 colour grid per innovation photo.

The wall installation (ThreeToTouchDesigner, port of AW_materiaalmuur.toe) colours every
particle by sampling the product photo it belongs to. The phone site cannot read pixels of
the exhibitor images at runtime (the image host sends no CORS headers), so the colours are
sampled here once, from the wall's own photo library, and shipped as a tiny generated file.

Input : <wall project>/public/photos/photos.csv + the 213 JPEGs next to it
        (the same photos the wall loads; stretched to a square like photo_lib does)
Output: { "<innovation id>": "<64 x rrggbb, row by row, top row first>" }

Photos are matched to innovations on exhibitor + English title (both normalised), which
matches all 213 rows of the current export. Needs macOS `sips` (no Python packages).

Usage: python3 scripts/extract-palettes.py [path/to/wall/public/photos]
"""

import csv
import json
import re
import struct
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_PHOTOS = ROOT.parent / "TouchWall" / "public" / "photos"  # the wall this site steers
DEST = ROOT / "src" / "data" / "particle-palettes.json"
GRID = 8


def norm(text: str) -> str:
    return re.sub(r"\W+", "", text or "").upper()


def read_bmp(path: Path) -> list[tuple[int, int, int]]:
    """Pixels of an uncompressed 24/32-bit BMP, top row first."""
    data = path.read_bytes()
    offset = struct.unpack_from("<I", data, 10)[0]
    width, height = struct.unpack_from("<ii", data, 18)
    bpp = struct.unpack_from("<H", data, 28)[0]
    if bpp not in (24, 32):
        raise ValueError(f"{path.name}: unsupported BMP depth {bpp}")
    step = bpp // 8
    stride = (width * step + 3) & ~3
    bottom_up = height > 0
    height = abs(height)
    pixels = []
    for row in range(height):
        src_row = height - 1 - row if bottom_up else row
        base = offset + src_row * stride
        for x in range(width):
            b, g, r = data[base + x * step : base + x * step + 3]
            pixels.append((r, g, b))
    return pixels


def grid_of(photo: Path, tmp: Path) -> str:
    out = tmp / "grid.bmp"
    subprocess.run(
        ["sips", "-s", "format", "bmp", "-z", str(GRID), str(GRID), str(photo), "--out", str(out)],
        check=True,
        capture_output=True,
    )
    pixels = read_bmp(out)
    if len(pixels) != GRID * GRID:
        raise ValueError(f"{photo.name}: expected {GRID * GRID} pixels, got {len(pixels)}")
    return "".join(f"{r:02x}{g:02x}{b:02x}" for r, g, b in pixels)


def main() -> None:
    photos_dir = Path(sys.argv[1]).expanduser() if len(sys.argv) > 1 else DEFAULT_PHOTOS
    rows = list(csv.DictReader((photos_dir / "photos.csv").open(encoding="utf-8")))
    innovations = json.loads((ROOT / "src" / "data" / "innovations.json").read_text(encoding="utf-8"))

    by_key: dict[tuple[str, str], list[str]] = {}
    for item in innovations:
        by_key.setdefault((norm(item["exhibitor"]), norm(item["title"]["en"])), []).append(item["id"])

    palettes: dict[str, str] = {}
    missing = []
    with tempfile.TemporaryDirectory() as tmp:
        for row in rows:
            ids = by_key.get((norm(row["exhibitor"]), norm(row["title"])))
            if not ids:
                missing.append(f'{row["exhibitor"]} / {row["title"]}')
                continue
            grid = grid_of(photos_dir / row["file"], Path(tmp))
            for innovation_id in ids:
                palettes.setdefault(innovation_id, grid)

    DEST.write_text(json.dumps(palettes, separators=(",", ":"), sort_keys=True) + "\n", encoding="utf-8")
    print(f"{len(palettes)} / {len(innovations)} innovations have a palette -> {DEST.relative_to(ROOT)}")
    if missing:
        print(f"{len(missing)} photos without a matching innovation:", *missing, sep="\n  ")


if __name__ == "__main__":
    main()
