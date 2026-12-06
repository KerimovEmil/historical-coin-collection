"""
Export data/coins.yaml to a flat CSV spreadsheet (coins_export.csv).

Usage:
  pip install pyyaml
  python scripts/export_csv.py
"""

import csv
from pathlib import Path
import yaml

ROOT = Path(__file__).resolve().parent.parent
YAML_PATH = ROOT / "data" / "coins.yaml"
CSV_PATH = ROOT / "coins_export.csv"


def main() -> None:
    with YAML_PATH.open("r", encoding="utf-8") as f:
        coins = yaml.safe_load(f) or []

    fieldnames = [
        "id",
        "title",
        "country",
        "historicalEntity",
        "region",
        "year",
        "yearDisplay",
        "era",
        "denomination",
        "ruler",
        "mint",
        "km",
        "numista",
        "composition",
        "metalCategory",
        "weightGrams",
        "diameterMm",
        "thicknessMm",
        "edge",
        "alignment",
        "historicalNotes",
    ]

    with CSV_PATH.open("w", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        for c in coins:
            specs = c.get("specs", {})
            cat = c.get("catalog", {})
            writer.writerow(
                {
                    "id": c.get("id", ""),
                    "title": c.get("title", ""),
                    "country": c.get("country", ""),
                    "historicalEntity": c.get("historicalEntity", ""),
                    "region": c.get("region", ""),
                    "year": c.get("year", ""),
                    "yearDisplay": c.get("yearDisplay", ""),
                    "era": c.get("era", ""),
                    "denomination": c.get("denomination", ""),
                    "ruler": c.get("ruler", ""),
                    "mint": c.get("mint", ""),
                    "km": cat.get("km", ""),
                    "numista": cat.get("numista", ""),
                    "composition": specs.get("composition", ""),
                    "metalCategory": specs.get("metalCategory", ""),
                    "weightGrams": specs.get("weightGrams", ""),
                    "diameterMm": specs.get("diameterMm", ""),
                    "thicknessMm": specs.get("thicknessMm", ""),
                    "edge": specs.get("edge", ""),
                    "alignment": specs.get("alignment", ""),
                    "historicalNotes": " ".join(str(c.get("historicalNotes", "")).split()),
                }
            )

    print(f"Exported {len(coins)} coins to {CSV_PATH}")


if __name__ == "__main__":
    main()
