# Coin Photo Processing & Ingestion Guide

This guide documents the repeatable workflow for turning raw camera photos in `staging/` into organized per-coin folders (`coin_photos/`), 3D-ready WebP textures (`public/images/coins/`), and catalog entries (`data/coins.yaml`).

---

## 1. Directory Layout

| Directory | Tracked in Git? | Purpose |
| :--- | :--- | :--- |
| `staging/Coin Collection/` | **No** (`.gitignore`d) | Drop raw, unprocessed photos straight from your phone or Google Photos here. Raw files may contain GPS/EXIF metadata and should never be committed. |
| `coin_photos/<coin_folder>/` | **Yes** | Organized, **EXIF-stripped** high-resolution photos grouped by coin (2–3 photos per folder: `obverse.jpg`, `reverse.jpg`, and optional `card.jpg` / `edge.jpg`). |
| `public/images/coins/` | **Yes** | Processed `1024×1024` square WebP textures (`-obv.webp`, `-rev.webp`) and grayscale 3D relief bump maps (`-obv-bump.webp`, `-rev-bump.webp`) loaded by the Three.js 3D viewer. |
| `data/coins.yaml` | **Yes** | Single source of truth for all coin metadata, numismatic specs, inscriptions, and historical notes. |

---

## 2. Folder & File Naming Convention

Each coin gets its own folder under `coin_photos/` using lowercase `snake_case`:

```text
coin_photos/<country>_<year>_<denomination>[_<identifier>]/
```

### Examples
- `coin_photos/ghana_2007_50_pesewas/`
- `coin_photos/greece_1984_5_drachmes_aristotle/`
- `coin_photos/greece_1973_2_drachmai_constantine_ii/`
- `coin_photos/roman_empire_337-340AD_nummus_constantine_ii/`

### Rules
- **`<country>`**: Modern country or historical empire/state (`greece`, `ghana`, `roman_empire`, `ottoman_empire`, `uk`).
- **`<year>`**: 4-digit Gregorian year (`1976`, `1926`) or date range with era for ancient coins (`337-340AD`, `150-100BC`).
- **`<denomination>`**: Value + unit (`50_pesewas`, `2_drachmai`, `20_lepta`, `nummus`).
- **`<identifier>`** *(optional but recommended)*: Ruler, historical figure, mint, or distinguishing motif (`aristotle`, `homer`, `athena`, `constantine_ii`, `kingdom`, `horse`) to prevent collisions and make folders scannable.
- **Filenames inside each folder**:
  - `obverse.jpg` — Front / heads / portrait / coat-of-arms side
  - `reverse.jpg` — Back / tails / denomination side
  - `card.jpg` *(optional)* — Dealer card, slab label, or provenance note
  - `edge.jpg` *(optional)* — Rim / edge lettering closeup

---

## 3. Photography Tips for Future Batches

1. **Shoot each coin consecutively:** Take the front, back, and any label photo of a single coin back-to-back (seconds apart) before moving to the next coin. Camera timestamps make automatic grouping fast and unambiguous.
2. **Shoot straight down (90°):** Avoid shooting at an angle so circular coins don't warp when mapped onto the 3D cylinder.
3. **Matte dark background:** Black velvet or dark matte cardstock makes both silver/gold and copper coins pop cleanly and simplifies circular cropping.
4. **Keep coins upright:** Orient portraits and dates upright when shooting if possible (any remaining rotation can be corrected during processing).

---

## 4. Step-by-Step Workflow for Adding New Photos

### Step 1: Drop Raw Photos into Staging
Place your new batch of raw photos into:
```text
staging/Coin Collection/
```

### Step 2: Group, Identify & Organize into `coin_photos/`
> **Fastest option (with AI agent):** Ask your agent:
> *"Inspect the new photos in `staging/Coin Collection/` and organize them into `coin_photos/` following `PHOTO_PROCESSING.md`."*

What happens during this step:
1. Photos are grouped by coin using visual inspection + capture timestamp clusters.
2. Each coin is identified (country/empire, year, denomination, ruler/motif, obverse vs. reverse).
3. Every photo is oriented correctly (`ImageOps.exif_transpose`), **stripped of all EXIF/GPS metadata**, and saved at high quality (`JPEG quality=93`) into `coin_photos/<country>_<year>_<denomination>[_<identifier>]/`.
4. Once verified, you can move or clear processed raw photos out of `staging/Coin Collection/` so the next batch only contains new coins.

### Step 3: Generate 3D WebP Textures & Bump Maps
Run the included image processor for each coin you want to publish on the website:

```bash
python scripts/process_images.py \
  --id 1984-greece-5-drachmes-aristotle \
  --obverse coin_photos/greece_1984_5_drachmes_aristotle/obverse.jpg \
  --reverse coin_photos/greece_1984_5_drachmes_aristotle/reverse.jpg
```

This creates four files in `public/images/coins/`:
- `<id>-obv.webp` & `<id>-rev.webp` (`1024×1024` clean color textures)
- `<id>-obv-bump.webp` & `<id>-rev-bump.webp` (grayscale relief maps for realistic 3D specular lighting)

### Step 4: Research & Add Metadata to `data/coins.yaml`
Add a new entry to `data/coins.yaml` with the researched numismatic details:
- Core identity: `id`, `itemType` (`coin` | `banknote` | `bond`), `title`, `country`, `historicalEntity`, `region`, `year`, `yearDisplay`, `era`, `denomination`, `ruler`, `mint`
- **Geographic coordinates (`coordinates: [lat, lon]`)**: Always include decimal `[latitude, longitude]` for the mint city or national capital (e.g. `coordinates: [37.984, 23.728]` for Athens). This automatically plots the specimen on the **World Atlas (`/atlas`)** alongside automatic country shading. For non-geographic exonumia, set `region: "Special & Exonumia"`.
- Catalog references: `catalog.km`, `catalog.numista` (or `catalog.ric` for Roman coins)
- Physical specs (used to size & shade the 3D model and populate the **Physical Scale Lab**): `composition`, `metalCategory`, `weightGrams`, `diameterMm`, `thicknessMm`, `edge`, `alignment` (for banknotes/bonds, store width in `diameterMm` and height in `thicknessMm`)
- `inscriptions` (original script + English translation)
- `images` pointing to `/images/coins/<id>-obv.webp`, `-rev.webp`, `-obv-bump.webp`, `-rev-bump.webp`
- `historicalNotes` (concise story behind the coin or currency) and `tags`

> Once added to `data/coins.yaml`, the Catalogue Grid/Table, 3D Viewer, World Atlas (`/atlas`), Visual Timeline (`/timeline`), and Explore / Scale Lab (`/explore`) all update automatically on build.

### Step 5: Build Locally & Push to Deploy
Verify that `data/coins.yaml` passes Zod schema validation and preview the 3D models:

```bash
npm run build
npm run dev
```

Then commit and push to `main`:

```bash
git add coin_photos/ public/images/coins/ data/coins.yaml
git commit -m "Add new batch of coins"
git push
```

GitHub Actions (`.github/workflows/deploy.yml`) will automatically rebuild and publish the updated site to GitHub Pages.
