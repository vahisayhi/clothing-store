// backend/scripts/generate-placeholders.js
// Generates placeholder SVG images into frontend/public/placeholders.
// Run: npm run placeholders
// To use real photos later, change the image URLs in the database
// (ProductImage.url) or in the admin product form. These files can then be deleted.
import { registerVerified } from './lib/session.js';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CATEGORIES,
  PRODUCTS,
  COLOR_HEX,
  slugify,
  productImageUrls,
  categoryImageUrl,
} from '../prisma/seed-data/catalog.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, '../../frontend/public/placeholders');

const SLOT_COLORS = {
  TOP: '#D8C3A5',
  BOTTOM: '#3B5B8C',
  OUTERWEAR: '#6B7B4B',
  FULL_BODY: '#F4B6C2',
  SHOES: '#1F2A44',
  ACCESSORY: '#B88A55',
};

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function luminance(hex) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function lighten(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const channels = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) =>
    Math.round(c + (255 - c) * amount),
  );
  return `#${channels.map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

function wrap(text, max = 16) {
  const lines = [];
  let current = '';
  for (const word of text.split(' ')) {
    const next = current ? `${current} ${word}` : word;
    if (next.length > max && current) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function buildSvg({ bg, title, subtitle }) {
  const fg = luminance(bg) > 0.4 ? '#1F2937' : '#FFFFFF';
  const lines = wrap(title);
  const startY = 400 - ((lines.length - 1) * 56) / 2;
  const texts = lines
    .map(
      (line, i) =>
        `<text x="300" y="${startY + i * 56}" text-anchor="middle" font-family="Georgia, serif" font-size="44" fill="${fg}">${esc(line)}</text>`,
    )
    .join('\n  ');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800" viewBox="0 0 600 800" role="img" aria-label="${esc(title)}">
  <rect width="600" height="800" fill="${bg}"/>
  <rect x="24" y="24" width="552" height="752" fill="none" stroke="${fg}" stroke-opacity="0.25" stroke-width="2"/>
  ${texts}
  <text x="300" y="740" text-anchor="middle" font-family="Arial, sans-serif" font-size="20" fill="${fg}" fill-opacity="0.6">${esc(subtitle)}</text>
</svg>
`;
}

function write(url, svg) {
  const file = path.join(OUT_DIR, url.replace('/placeholders/', ''));
  writeFileSync(file, svg, 'utf8');
}

mkdirSync(OUT_DIR, { recursive: true });
let count = 0;

for (const c of CATEGORIES) {
  write(categoryImageUrl(c.slug), buildSvg({ bg: SLOT_COLORS[c.slot], title: c.name, subtitle: 'Category placeholder' }));
  count++;
}

for (const p of PRODUCTS) {
  const [url1, url2] = productImageUrls(slugify(p.name));
  const base = COLOR_HEX[p.colors[0]];
  const second = p.colors[1] ? COLOR_HEX[p.colors[1]] : lighten(base, 0.35);
  write(url1, buildSvg({ bg: base, title: p.name, subtitle: 'Placeholder - front view' }));
  write(url2, buildSvg({ bg: second, title: p.name, subtitle: 'Placeholder - alternate view' }));
  count += 2;
}

console.log(`Generated ${count} placeholder images in ${OUT_DIR}`);