// Makes responsive WebP and JPEG sizes of the landing-page photos.
//   node scripts/landing-images.mjs
// Sources: design/landing/assets/*.jpg (Unsplash). Output: public/landing/.
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const SRC = fileURLToPath(new URL('../design/landing/assets/', import.meta.url));
const OUT = fileURLToPath(new URL('../public/landing/', import.meta.url));
mkdirSync(OUT, { recursive: true });

const PHOTOS = {
  'hero-pantry': [800, 1400, 2200],
  'donor-letter': [640, 1000, 1600],
  'volunteers-cans': [440, 800, 1400, 2000],
};

for (const [name, widths] of Object.entries(PHOTOS)) {
  for (const w of widths) {
    const img = sharp(`${SRC}${name}.jpg`).resize({ width: w, withoutEnlargement: true });
    await img.clone().webp({ quality: 74 }).toFile(`${OUT}${name}-${w}.webp`);
    await img.clone().jpeg({ quality: 78, mozjpeg: true }).toFile(`${OUT}${name}-${w}.jpg`);
  }
}
console.log('done');
