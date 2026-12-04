#!/usr/bin/env python3
"""
Build src/data/wall-ids.json: the wall's numeric ids for every subcategory and innovation.

The touch wall (TouchWall, and the phone server it shares with ThreeToTouchDesigner) knows the
products by their row in its photo library: subcategory = group id 0..24, innovation = photo id
0..212. This site knows them by Excel id ("91-1") and English subcategory name. When a visitor
picks something here, src/state/wall-link.ts sends the wall's id, looked up in this file.

Input : <wall project>/public/photos/photos.csv (id,file,group,group_id,source_nr,exhibitor,title,category)
Output: { "groups": { "<subcategory en>": <group id> }, "photos": { "<innovation id>": <photo id> } }

Photos are matched to innovations on exhibitor + English title (both normalised), like
extract-palettes.py. Fails if a subcategory or an innovation has no match, so the site never
sends the wrong product to the wall. Rerun after the Excel export or the wall's photos change.

Usage: python3 scripts/import-wall-ids.py [path/to/wall/public/photos]
"""

import csv
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_PHOTOS = ROOT.parent / "TouchWall" / "public" / "photos"
DEST = ROOT / "src" / "data" / "wall-ids.json"


def norm(text: str) -> str:
    return re.sub(r"\W+", "", text or "").upper()


def main() -> None:
    photos_dir = Path(sys.argv[1]).expanduser() if len(sys.argv) > 1 else DEFAULT_PHOTOS
    rows = list(csv.DictReader((photos_dir / "photos.csv").open(encoding="utf-8")))
    innovations = json.loads((ROOT / "src" / "data" / "innovations.json").read_text(encoding="utf-8"))

    groups = {row["group"]: int(row["group_id"]) for row in rows}
    photo_by_key = {(norm(row["exhibitor"]), norm(row["title"])): int(row["id"]) for row in rows}

    photos: dict[str, int] = {}
    errors = []
    for item in innovations:
        if item["subcategory"]["en"] not in groups:
            errors.append(f'subcategory not on the wall: {item["subcategory"]["en"]}')
        photo = photo_by_key.get((norm(item["exhibitor"]), norm(item["title"]["en"])))
        if photo is None:
            errors.append(f'innovation not on the wall: {item["id"]} {item["exhibitor"]} / {item["title"]["en"]}')
        else:
            photos[item["id"]] = photo
    if errors:
        sys.exit("\n".join(sorted(set(errors))))

    out = {"groups": dict(sorted(groups.items())), "photos": dict(sorted(photos.items()))}
    DEST.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"{len(groups)} subcategories, {len(photos)} / {len(innovations)} innovations -> {DEST.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
