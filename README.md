# Historical International Coin Collection

An archival, interactive 3D digital catalog of historical international coins — built with **Astro**, **Tailwind CSS**, and **Three.js**, and deployed automatically to **GitHub Pages**.

## Highlights
- **Single-source YAML catalog (`data/coins.yaml`):** Every coin's metadata, numismatic specifications, inscriptions, and historical notes live in one schema-validated YAML file.
- **Procedural 3D Rotating Models:** Each coin is rendered in interactive 3D directly from its obverse/reverse photographs, true `diameterMm` / `thicknessMm` proportions, metallic finish, and edge style (reeded, lettered, or plain).
- **Archival Editorial UI:** Inspired by Stripe Press — warm archival paper theme with a Day / Night lighting toggle, monospace catalogue chrome, and serif editorial typography.

## Local Development

```bash
npm install
npm run dev
```

## Adding a New Coin
1. Place raw front & back photos in `./staging/` (gitignored so raw EXIF GPS metadata is never committed).
2. Process the photos into clean WebP textures + 3D relief bump maps:
   ```bash
   python scripts/process_images.py --id <coin-slug> --obverse staging/front.jpg --reverse staging/back.jpg
   ```
3. Add the coin or currency's researched metadata entry to `data/coins.yaml` — be sure to include `coordinates: [lat, lon]` (mint or capital city) so it automatically appears on the World Atlas, along with `itemType` (`coin` | `banknote` | `bond`).
4. Commit and push to `main` — GitHub Actions validates the schema and updates the live site (Catalogue, Atlas, Timeline, and Explore) automatically.
