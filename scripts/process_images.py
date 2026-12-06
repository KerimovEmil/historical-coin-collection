"""
Coin Image Processing Pipeline
------------------------------
Processes raw obverse/reverse photos placed in ./staging/:
  1. Strips all EXIF/GPS metadata for privacy.
  2. Center-crops to a clean 1:1 square.
  3. Exports 1024x1024 WebP texture for the Three.js 3D viewer.
  4. Generates a high-contrast grayscale relief bump map for realistic 3D lighting.

Usage:
  pip install pillow
  python scripts/process_images.py --id 1893-uk-crown --obverse staging/front.jpg --reverse staging/back.jpg
"""

import argparse
from pathlib import Path
from PIL import Image, ImageFilter, ImageOps

OUT_DIR = Path(__file__).resolve().parent.parent / "public" / "images" / "coins"


def process_face(src_path: Path, out_base: Path, size: int = 1024) -> None:
    with Image.open(src_path) as img:
        # Respect camera orientation, then drop all EXIF/GPS metadata by converting cleanly
        img = ImageOps.exif_transpose(img).convert("RGBA")

        # Center square crop
        w, h = img.size
        side = min(w, h)
        left = (w - side) // 2
        top = (h - side) // 2
        cropped = img.crop((left, top, left + side, top + side))
        resized = cropped.resize((size, size), Image.Resampling.LANCZOS)

        # Save clean color texture (no EXIF)
        color_path = out_base.with_suffix(".webp")
        resized.save(color_path, "WEBP", quality=88, method=6)
        print(f"Saved texture:  {color_path}")

        # Generate grayscale relief bump map
        gray = ImageOps.grayscale(resized)
        gray = ImageOps.autocontrast(gray, cutoff=2)
        bump = gray.filter(ImageFilter.GaussianBlur(radius=0.8))
        bump_path = out_base.parent / f"{out_base.name}-bump.webp"
        bump.save(bump_path, "WEBP", quality=80, method=6)
        print(f"Saved bump map: {bump_path}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Process obverse/reverse coin photos for 3D rendering.")
    parser.add_argument("--id", required=True, help="Coin slug ID (e.g., 1893-uk-victoria-crown)")
    parser.add_argument("--obverse", required=True, type=Path, help="Path to raw front/obverse photo")
    parser.add_argument("--reverse", required=True, type=Path, help="Path to raw back/reverse photo")
    parser.add_argument("--size", type=int, default=1024, help="Output square resolution (default: 1024)")
    args = parser.parse_args()

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    process_face(args.obverse, OUT_DIR / f"{args.id}-obv", size=args.size)
    process_face(args.reverse, OUT_DIR / f"{args.id}-rev", size=args.size)


if __name__ == "__main__":
    main()
