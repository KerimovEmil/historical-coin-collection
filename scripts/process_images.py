"""
Coin Image Processing Pipeline
------------------------------
Processes raw or organized obverse/reverse coin photos:
  1. Respects EXIF orientation, then strips all EXIF/GPS metadata.
  2. Applies optional upright rotation (--obverse-rotate / --reverse-rotate).
  3. Auto-detects the bright coin against a dark background and crops tightly
     to a centered 1:1 square so the coin rim maps cleanly onto the 3D cylinder.
  4. Exports 1024x1024 WebP texture + grayscale relief bump map to public/images/coins/.

Usage:
  python scripts/process_images.py \
    --id 1984-greece-5-drachmes-aristotle \
    --obverse coin_photos/greece_1984_5_drachmes_aristotle/obverse.jpg \
    --reverse coin_photos/greece_1984_5_drachmes_aristotle/reverse.jpg \
    --reverse-rotate 90
"""

import argparse
from pathlib import Path
from PIL import Image, ImageFilter, ImageOps

OUT_DIR = Path(__file__).resolve().parent.parent / "public" / "images" / "coins"


def detect_coin_square(img: Image.Image) -> tuple[int, int, int, int]:
    """
    Detect the circular coin against a dark background by downsampling,
    thresholding above the background luminance, and finding the robust
    bounding box (ignoring isolated lint/dust specks on dark velvet).
    """
    w, h = img.size
    scale = 256 / max(w, h)
    sw, sh = max(1, int(w * scale)), max(1, int(h * scale))
    small = img.convert("L").resize((sw, sh), Image.Resampling.BILINEAR)
    # Median blur removes single-pixel velvet lint specks
    small = small.filter(ImageFilter.MedianFilter(size=5))
    px = small.load()

    # Estimate background brightness from image border pixels
    border_vals = []
    for x in range(sw):
        border_vals.append(px[x, 2])
        border_vals.append(px[x, sh - 3])
    for y in range(sh):
        border_vals.append(px[2, y])
        border_vals.append(px[sw - 3, y])
    border_vals.sort()
    bg_med = border_vals[len(border_vals) // 2]

    # Dynamic threshold above dark background
    thresh = max(bg_med + 34, 56)

    # Ignore outer 4% margin (avoids table edges/glare at extreme corners)
    mx, my = int(sw * 0.04), int(sh * 0.04)
    binary = [[False] * sw for _ in range(sh)]
    for y in range(my, sh - my):
        for x in range(mx, sw - mx):
            if px[x, y] > thresh:
                binary[y][x] = True

    # Find largest connected component (the coin itself, ignoring velvet glare/edges)
    visited = [[False] * sw for _ in range(sh)]
    best_comp: list[tuple[int, int]] = []
    for y in range(my, sh - my):
        for x in range(mx, sw - mx):
            if binary[y][x] and not visited[y][x]:
                comp = []
                stack = [(x, y)]
                visited[y][x] = True
                while stack:
                    cx0, cy0 = stack.pop()
                    comp.append((cx0, cy0))
                    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                        nx, ny = cx0 + dx, cy0 + dy
                        if mx <= nx < sw - mx and my <= ny < sh - my and binary[ny][nx] and not visited[ny][nx]:
                            visited[ny][nx] = True
                            stack.append((nx, ny))
                if len(comp) > len(best_comp):
                    best_comp = comp

    if len(best_comp) < 100:
        # Fallback to centered square crop
        side = min(w, h)
        left = (w - side) // 2
        top = (h - side) // 2
        return (left, top, left + side, top + side)

    xs = [p[0] for p in best_comp]
    ys = [p[1] for p in best_comp]
    x0, x1 = min(xs), max(xs)
    y0, y1 = min(ys), max(ys)

    # Map back to original coordinates
    ox0 = x0 / scale
    ox1 = x1 / scale
    oy0 = y0 / scale
    oy1 = y1 / scale

    cx = (ox0 + ox1) / 2.0
    cy = (oy0 + oy1) / 2.0
    diam = max(ox1 - ox0, oy1 - oy0)

    # Tight square with 1.5% margin around coin rim
    half = (diam * 1.015) / 2.0
    left = int(round(cx - half))
    top = int(round(cy - half))
    right = int(round(cx + half))
    bottom = int(round(cy + half))

    # Clamp inside image bounds while preserving square aspect
    if left < 0:
        right -= left
        left = 0
    if top < 0:
        bottom -= top
        top = 0
    if right > w:
        left -= (right - w)
        right = w
    if bottom > h:
        top -= (bottom - h)
        bottom = h

    left = max(0, left)
    top = max(0, top)
    side = min(right - left, bottom - top)
    return (left, top, left + side, top + side)


def process_face(src_path: Path, out_base: Path, rotate_deg: float = 0.0, size: int = 1024) -> None:
    with Image.open(src_path) as img:
        img = ImageOps.exif_transpose(img).convert("RGB")
        if rotate_deg:
            img = img.rotate(rotate_deg, expand=True, resample=Image.Resampling.BICUBIC)

        box = detect_coin_square(img)
        cropped = img.crop(box)
        resized = cropped.resize((size, size), Image.Resampling.LANCZOS)

        # Save clean color texture (no EXIF)
        color_path = out_base.with_suffix(".webp")
        resized.save(color_path, "WEBP", quality=88, method=6)
        print(f"Saved texture:  {color_path.name}")

        # Generate grayscale relief bump map
        gray = ImageOps.grayscale(resized)
        gray = ImageOps.autocontrast(gray, cutoff=2)
        bump = gray.filter(ImageFilter.GaussianBlur(radius=0.8))
        bump_path = out_base.parent / f"{out_base.name}-bump.webp"
        bump.save(bump_path, "WEBP", quality=80, method=6)
        print(f"Saved bump map: {bump_path.name}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Process obverse/reverse coin photos for 3D rendering.")
    parser.add_argument("--id", required=True, help="Coin slug ID (e.g., 1984-greece-5-drachmes-aristotle)")
    parser.add_argument("--obverse", required=True, type=Path, help="Path to obverse photo")
    parser.add_argument("--reverse", required=True, type=Path, help="Path to reverse photo")
    parser.add_argument("--obverse-rotate", type=float, default=0.0, help="CCW rotation degrees for obverse")
    parser.add_argument("--reverse-rotate", type=float, default=0.0, help="CCW rotation degrees for reverse")
    parser.add_argument("--size", type=int, default=1024, help="Output square resolution (default: 1024)")
    args = parser.parse_args()

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    process_face(args.obverse, OUT_DIR / f"{args.id}-obv", rotate_deg=args.obverse_rotate, size=args.size)
    process_face(args.reverse, OUT_DIR / f"{args.id}-rev", rotate_deg=args.reverse_rotate, size=args.size)


if __name__ == "__main__":
    main()
