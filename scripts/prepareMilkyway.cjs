/**
 * prepareMilkyway.cjs
 *
 * Converts the ESO/S. Brunier all-sky panorama (GigaGalaxy Zoom, eso0932a)
 * into the web texture the renderer samples. The source image is a 2:1
 * equirectangular map in Galactic coordinates with the Galactic Plane running
 * horizontally, which is exactly what starFieldGL.js expects.
 *
 * The original is not committed (it is 8 MB and only needed to cut the
 * texture). To regenerate:
 *
 *   node scripts/prepareMilkyway.cjs path\to\eso0932a.jpg
 *
 * Credit: ESO/S. Brunier - CC BY 4.0 - https://www.eso.org/public/images/eso0932a/
 */
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const OUT_W = 4096;
const OUT_H = 2048;

async function main() {
  const src = process.argv[2];
  if (!src) {
    console.error('usage: node scripts/prepareMilkyway.cjs <eso0932a.jpg>');
    process.exit(1);
  }

  const outDir = path.join(__dirname, '..', 'public', 'textures');
  fs.mkdirSync(outDir, { recursive: true });
  const out = path.join(outDir, 'milkyway.jpg');

  const meta = await sharp(src).metadata();
  console.log(`source ${meta.width}x${meta.height}`);

  await sharp(src)
    .resize(OUT_W, OUT_H, { kernel: 'lanczos3', fit: 'fill' })
    .jpeg({ quality: 86, chromaSubsampling: '4:4:4', mozjpeg: true })
    .toFile(out);

  const { size } = fs.statSync(out);
  console.log(`wrote ${path.relative(process.cwd(), out)} ${OUT_W}x${OUT_H} ${(size / 1048576).toFixed(2)} MB`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
