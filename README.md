# Sky Tonight

A web planetarium: an interactive, time-aware map of the night sky for a given
place and time. The look is inspired by Stellarium Web, but the rendering,
projection and data are built from scratch here.

- **Star field** — 41,487 stars from the HYG catalogue, projected in a Web
  worker and drawn as additive point sprites in WebGL2 (with a Canvas 2D
  fallback when WebGL2 is unavailable).
- **Sky** — gradient sky, horizon glow, and a photographic Milky Way, all
  evaluated per fragment in the shader.
- **Bodies** — Sun, Moon, planets, deep-sky objects and constellation figures.

## Develop

```bash
npm install
node scripts/processHYG.cjs      # regenerate src/data/hygStars.js from scripts/hygdata_v41.csv
npm run dev                      # Vite dev server
npm run build                    # production build
```

## Data & credits

- **Star catalogue** — HYG database (v4.1), CC BY-SA 4.0.
  `scripts/processHYG.cjs` turns `scripts/hygdata_v41.csv` into
  `src/data/hygStars.js`.
- **Milky Way panorama** — ESO/S. Brunier, *The Milky Way panorama*
  (GigaGalaxy Zoom, eso0932a), CC BY 4.0. The full image is not committed;
  `scripts/prepareMilkyway.cjs` cuts it into `public/textures/milkyway.jpg`
  (a 2:1 Galactic equirectangular map). A credit is shown in the app.
- **Ephemerides** — astronomy-engine.

## Legal

This project re-implements the look of Stellarium Web without reusing any of
its code or assets. Stellarium Web Engine is AGPL-3.0 and its landscapes and
constellation artwork carry their own restrictive licences, so none of it is
copied here.
