import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CATEGORIES, PRODUCTS, STYLES, slugify } from '../prisma/seed-data/catalog.js';
import { registerVerified } from './lib/session.js';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(__dirname, '../../PRODUCT_IMAGE_MANIFEST.csv');

const categoryName = Object.fromEntries(CATEGORIES.map((c) => [c.slug, c.name]));
const styleName = Object.fromEntries(STYLES.map((s) => [s.slug, s.name]));

const KEYWORDS = {
  't-shirts': ['t-shirt flat lay', 't-shirt model studio', 't-shirt collar fabric close up'],
  shirts: ['shirt flat lay', 'shirt model studio', 'shirt collar buttons close up'],
  hoodies: ['hoodie flat lay', 'hoodie model studio', 'hoodie fabric hood close up'],
  jeans: ['jeans flat lay', 'jeans model studio', 'denim stitching pocket close up'],
  trousers: ['trousers flat lay', 'trousers model studio', 'trouser fabric waistband close up'],
  skirts: ['skirt flat lay', 'skirt model studio', 'skirt fabric pleats close up'],
  jackets: ['jacket flat lay', 'jacket model studio', 'jacket fabric zipper collar close up'],
  dresses: ['dress on hanger studio', 'dress model studio', 'dress fabric neckline close up'],
  sneakers: ['sneakers product white background', 'sneakers worn model feet', 'sneaker sole stitching close up'],
  loafers: ['loafers product white background', 'loafers worn model feet', 'loafer leather stitching close up'],
  bags: ['bag product studio', 'bag carried model', 'bag stitching zipper close up'],
  caps: ['cap product studio', 'cap worn model', 'cap stitching close up'],
  belts: ['belt product studio', 'belt worn model waist', 'belt buckle leather close up'],
};

const csv = (value) => `"${String(value).replaceAll('"', '""')}"`;
const header = [
  'product_id', 'name', 'slug', 'category', 'styles', 'colors', 'audience', 'active', 'priority',
  'current_images', 'studio_file', 'model_file', 'detail_file',
  'keywords_studio', 'keywords_model', 'keywords_detail', 'source_url', 'status',
];

const rows = PRODUCTS.map((p, index) => {
  const slug = slugify(p.name);
  const color = p.colors[0].toLowerCase();
  const [studio, model, detail] = KEYWORDS[p.cat];
  const prefix = `/products/${slug}`;
  return [
    index + 1,
    p.name,
    slug,
    categoryName[p.cat],
    p.styles.map((s) => styleName[s]).join(' / '),
    p.colors.join(' / '),
    p.aud ?? 'UNISEX',
    p.inactive ? 'inactive' : 'active',
    p.inactive ? 'skip' : 'normal',
    `/placeholders/${slug}-1.svg; /placeholders/${slug}-2.svg`,
    `${prefix}/studio.webp`,
    `${prefix}/model.webp`,
    `${prefix}/detail-01.webp`,
    `${color} ${studio}`,
    `${color} ${model}`,
    detail,
    '',
    'todo',
  ];
});

rows.sort((a, b) => (a[7] === b[7] ? a[0] - b[0] : a[7] === 'active' ? -1 : 1));

writeFileSync(OUT, '\uFEFF' + [header, ...rows].map((r) => r.map(csv).join(',')).join('\r\n') + '\r\n', 'utf8');
console.log(`Wrote ${rows.length} products to ${OUT}`);
console.log(`Active: ${rows.filter((r) => r[7] === 'active').length}, inactive: ${rows.filter((r) => r[7] === 'inactive').length}`);