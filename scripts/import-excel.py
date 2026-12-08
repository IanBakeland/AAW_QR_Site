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
    "OmschrijvingEN",
    "CategorieEN",
    "SubcategorieEN",
    "Afbeeldingen",
)

CATEGORY_TRANSLATIONS = {
    "Interior finishing": ("Binnenafwerking", "Aménagement intérieur"),
    "Building systems": ("Technieken", "Techniques"),
    "Carcass, building envelope": ("Ruwbouw, gebouwschil", "Gros œuvre, enveloppe du bâtiment"),
    "Software & Digital Services": ("Software & digitale diensten", "Logiciels & services numériques"),
}

SUBCATEGORY_TRANSLATIONS = {
    "Ceilings": ("Plafonds", "Plafonds"),
    "Decorative panels": ("Decoratieve panelen", "Panneaux décoratifs"),
    "Door fittings": ("Deurbeslag", "Quincaillerie de bâtiment"),
    "Electricity and controls": ("Elektriciteit en domotica", "Électricité et domotique"),
    "Exterior joinery": ("Buitenschrijnwerk", "Menuiserie extérieure"),
    "Façade and exterior cladding": ("Gevel- en buitenbekleding", "Façades et bardages"),
    "Fixed lighting": ("Vaste verlichting", "Éclairage fixe"),
    "Hard Flooring": ("Harde vloerbekleding", "Sols durs"),
    "Heating, air conditioning": ("Verwarming, klimaatregeling", "Chauffage, climatisation"),
    "Insulation, air and water tightness": ("Isolatie, lucht- en waterdichtheid", "Isolation, étanchéité à l’air et à l’eau"),
    "Interior joinery": ("Binnenschrijnwerk", "Menuiserie intérieure"),
    "Interior layout/design": ("Interieurinrichting", "Agencement intérieur"),
    "Other Building systems": ("Overige technieken", "Autres techniques"),
    "Other Carcass, building envelope": ("Overige ruwbouw en gebouwschil", "Autres gros œuvre et enveloppe"),
    "Other Interior finishing": ("Overige binnenafwerking", "Autres aménagements intérieurs"),
    "Paints and adhesives": ("Verven en lijmen", "Peintures et colles"),
    "Partition walls and acoustic walls": ("Scheidingswanden en akoestische wanden", "Cloisons et parois acoustiques"),
    "Plumbing": ("Sanitaire leidingen en afvoer", "Plomberie et évacuation"),
    "Renewable energy": ("Hernieuwbare energie", "Énergies renouvelables"),
    "Roof construction, loadbearing structures": ("Dakconstructies en draagstructuren", "Charpentes et structures portantes"),
    "Roof covering": ("Dakbedekking", "Couverture de toiture"),
    "Sanitary ware": ("Sanitair", "Sanitaires"),
    "Services, ICT and media": ("Diensten, ICT en media", "Services, TIC et médias"),
    "Soft Flooring": ("Zachte vloerbekleding", "Sols souples"),
    "Wall coverings": ("Wandbekleding", "Revêtements muraux"),
}


def clean(value) -> str:
    """Collapse stray newlines, tabs, and double spaces from Excel cells into single-spaced text."""
    return " ".join(str(value).split()) if value is not None else ""


def clean_text(value) -> str:
    """Like clean(), but keeps the exhibitor's line breaks (paragraphs, bullet lists): each line is
    single-spaced, empty lines collapse to one blank line. The detail page lays the text out from them."""
    if value is None:
        return ""
    out = []
    for line in (" ".join(raw.split()) for raw in str(value).splitlines()):
        if line or (out and out[-1]):
            out.append(line)
    return "\n".join(out).strip()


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

        # Preserve existing NL/FR prototype translations when re-importing an export without NL/FR columns.
        dest = ROOT / "src/data/innovations.json"
        existing_by_key = {}
        if dest.is_file():
            for item in json.loads(dest.read_text(encoding="utf-8")):
                # with the description: two products can share exhibitor and title (ERNST WAGNER, LN-LINE)
                en = item.get("description", {}).get("en", "")
                existing_by_key[(item.get("exhibitor", ""), item.get("title", {}).get("en", ""), clean(en))] = item

        out, seen, dupes = [], set(), 0
        for r in rows:
            c = {h: clean_text(v) if h.startswith("Omschrijving") else clean(v) for h, v in zip(header, r)}
            if not c.get("TitelEN"):
                continue
            pin = c["Scan & Pin QR"]
            if pin and not pin.startswith("http"):
                pin = "https://" + pin
            # whitespace-blind, so rows that differ only in line breaks still count as duplicates
            key = (c["Exposant"], c["TitelEN"], clean(c["OmschrijvingEN"]))
            if key in seen:  # the export contains a few exact duplicate rows
                dupes += 1
                continue
            seen.add(key)
            # Excel numeric cells can arrive as floats like "42.0", so convert via float() before int().
            stand = int(float(c["Standnummer"]))

            prev = existing_by_key.get(key, {})
            cat_en = c["CategorieEN"]
            sub_en = c["SubcategorieEN"]
            cat_nl_default, cat_fr_default = CATEGORY_TRANSLATIONS.get(cat_en, (cat_en, cat_en))
            sub_nl_default, sub_fr_default = SUBCATEGORY_TRANSLATIONS.get(sub_en, (sub_en, sub_en))

            out.append({
                "id": f"{stand}-{len(out) + 1}",  # stable while the export order is stable
                "exhibitor": c["Exposant"],
                "stand": stand,
                "pinUrl": pin,  # Scan & Pin link is per exhibitor, not per product
                "title": {
                    "en": c["TitelEN"],
                    "nl": c.get("TitelNL") or prev.get("title", {}).get("nl") or c["TitelEN"],
                    "fr": c.get("TitelFR") or prev.get("title", {}).get("fr") or c["TitelEN"],
                },
                "description": {
                    "en": c["OmschrijvingEN"],
                    "nl": c.get("OmschrijvingNL") or prev.get("description", {}).get("nl") or c["OmschrijvingEN"],
                    "fr": c.get("OmschrijvingFR") or prev.get("description", {}).get("fr") or c["OmschrijvingEN"],
                },
                "category": {
                    "en": cat_en,
                    "nl": c.get("CategorieNL") or cat_nl_default,
                    "fr": c.get("CategorieFR") or cat_fr_default,
                },
                "subcategory": {
                    "en": sub_en,
                    "nl": c.get("SubcategorieNL") or sub_nl_default,
                    "fr": c.get("SubcategorieFR") or sub_fr_default,
                },
                # source uses http:// which redirects; the same files are served over https
                "images": [u.strip().replace("http://", "https://", 1) for u in c["Afbeeldingen"].split(",") if u.strip()],
            })
    finally:
        wb.close()

    dest.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{len(out)} innovations ({dupes} duplicate rows skipped) -> {dest.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
