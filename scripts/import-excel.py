"""Convert the A@W innovations export (.xlsx) into src/data/innovations.json.

Usage:  python3 scripts/import-excel.py [path/to/export.xlsx]
Needs:  pip install openpyxl
Columns are matched by header name, so column order may change.
"""
import json
import sys
from pathlib import Path
import openpyxl

ROOT = Path(__file__).resolve().parent.parent
REQUIRED_COLUMNS = (
    "Exposant",
    "Standnummer",
    "Scan & Pin QR",
    "TitelEN",
    "TitelDE",
    "OmschrijvingEN",
    "OmschrijvingDE",
    "CategorieEN",
    "CategorieDE",
    "SubcategorieEN",
    "SubcategorieDE",
    "Afbeeldingen",
)


def clean(value) -> str:
    """Collapse stray newlines, tabs, and double spaces from Excel cells into single-spaced text."""
    return " ".join(str(value).split()) if value is not None else ""


def main() -> None:
    src = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "data/source/innovations.xlsx"
    if not src.is_file():
        sys.exit(f"Error: Excel export not found at {src}")

    wb = openpyxl.load_workbook(src, read_only=True)
    try:
        ws = wb.worksheets[0]
        rows = ws.iter_rows(values_only=True)
        header_row = next(rows, None)
        if not header_row:
            sys.exit(f"Error: {src} is empty")
        header = [str(h).strip() for h in header_row]
        missing = [col for col in REQUIRED_COLUMNS if col not in header]
        if missing:
            sys.exit(f"Error: missing required column(s) in {src}: {', '.join(missing)}")

        out, seen, dupes = [], set(), 0
        for r in rows:
            c = {h: clean(v) for h, v in zip(header, r)}
            if not c.get("TitelEN"):
                continue
            pin = c["Scan & Pin QR"]
            if pin and not pin.startswith("http"):
                pin = "https://" + pin
            key = (c["Exposant"], c["TitelEN"], c["OmschrijvingEN"])
            if key in seen:  # the export contains a few exact duplicate rows
                dupes += 1
                continue
            seen.add(key)
            # Excel numeric cells can arrive as floats like "42.0", so convert via float() before int().
            stand = int(float(c["Standnummer"]))
            out.append({
                "id": f"{stand}-{len(out) + 1}",  # stable while the export order is stable
                "exhibitor": c["Exposant"],
                "stand": stand,
                "pinUrl": pin,  # Scan & Pin link is per exhibitor, not per product
                "title": {"en": c["TitelEN"], "de": c["TitelDE"]},
                "description": {"en": c["OmschrijvingEN"], "de": c["OmschrijvingDE"]},
                "category": {"en": c["CategorieEN"], "de": c["CategorieDE"]},
                "subcategory": {"en": c["SubcategorieEN"], "de": c["SubcategorieDE"]},
                # source uses http:// which redirects; the same files are served over https
                "images": [u.strip().replace("http://", "https://", 1) for u in c["Afbeeldingen"].split(",") if u.strip()],
            })
    finally:
        wb.close()

    dest = ROOT / "src/data/innovations.json"
    dest.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{len(out)} innovations ({dupes} duplicate rows skipped) -> {dest.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
