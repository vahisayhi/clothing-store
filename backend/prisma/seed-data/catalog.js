// backend/prisma/seed-data/catalog.js
// Demo catalog data. Prices are in VND.
// To add or change demo products, edit this file and run `npm run db:reset`.

export const slugify = (text) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

// Placeholder image locations (served from frontend/public/placeholders).
// To use real photos later: change the `url` in the ProductImage table
// (or in the admin product form) to any image link.
export const productImageUrls = (slug) => [
  `/placeholders/${slug}-1.svg`,
  `/placeholders/${slug}-2.svg`,
];
export const categoryImageUrl = (slug) => `/placeholders/category-${slug}.svg`;

export const COLOR_HEX = {
  White: '#FFFFFF',
  Black: '#111111',
  Grey: '#9CA3AF',
  Beige: '#D8C3A5',
  Cream: '#F3EAD7',
  Navy: '#1F2A44',
  'Denim Blue': '#3B5B8C',
  'Light Blue': '#9DB9DD',
  Olive: '#6B7B4B',
  Sage: '#A3B18A',
  Brown: '#7B5B3A',
  Camel: '#B88A55',
  Red: '#C0392B',
  Pink: '#F4B6C2',
};

export const SIZE_SETS = {
  tops: ['S', 'M', 'L', 'XL'],
  waist: ['28', '30', '32', '34'],
  skirt: ['S', 'M', 'L'],
  shoes: ['38', '39', '40', '41', '42', '43'],
  one: ['One Size'],
};

export const CATEGORIES = [
  { slug: 't-shirts', name: 'T-Shirts', slot: 'TOP', sizes: 'tops', code: 'TS', blurb: 'Soft, breathable cotton with an easy everyday fit.' },
  { slug: 'shirts', name: 'Shirts', slot: 'TOP', sizes: 'tops', code: 'SH', blurb: 'Crisp, well-structured shirts that dress up or down.' },
  { slug: 'hoodies', name: 'Hoodies', slot: 'TOP', sizes: 'tops', code: 'HD', blurb: 'Warm, comfortable layers for cooler days.' },
  { slug: 'jeans', name: 'Jeans', slot: 'BOTTOM', sizes: 'waist', code: 'JN', blurb: 'Durable denim cut for a flattering, comfortable fit.' },
  { slug: 'trousers', name: 'Trousers', slot: 'BOTTOM', sizes: 'waist', code: 'TR', blurb: 'Versatile bottoms that move easily from day to night.' },
  { slug: 'skirts', name: 'Skirts', slot: 'BOTTOM', sizes: 'skirt', code: 'SK', blurb: 'Light, flowing skirts in modern silhouettes.' },
  { slug: 'jackets', name: 'Jackets', slot: 'OUTERWEAR', sizes: 'tops', code: 'JK', blurb: 'Outer layers that finish any look.' },
  { slug: 'dresses', name: 'Dresses', slot: 'FULL_BODY', sizes: 'skirt', code: 'DR', blurb: 'One-piece outfits that need no styling effort.' },
  { slug: 'sneakers', name: 'Sneakers', slot: 'SHOES', sizes: 'shoes', code: 'SN', blurb: 'Comfortable, all-day sneakers.' },
  { slug: 'loafers', name: 'Loafers', slot: 'SHOES', sizes: 'shoes', code: 'LF', blurb: 'Polished slip-ons with a refined shape.' },
  { slug: 'bags', name: 'Bags', slot: 'ACCESSORY', sizes: 'one', code: 'BG', blurb: 'Practical bags with a clean design.' },
  { slug: 'caps', name: 'Caps & Hats', slot: 'ACCESSORY', sizes: 'one', code: 'CP', blurb: 'Easy headwear for sunny days.' },
  { slug: 'belts', name: 'Belts', slot: 'ACCESSORY', sizes: 'one', code: 'BL', blurb: 'Quiet details that pull an outfit together.' },
];

export const STYLES = [
  { slug: 'casual', name: 'Casual', description: 'Relaxed, comfortable pieces for everyday life.' },
  { slug: 'minimalist', name: 'Minimalist', description: 'Clean lines and neutral palettes with nothing extra.' },
  { slug: 'streetwear', name: 'Streetwear', description: 'Bold, oversized and urban-inspired.' },
  { slug: 'smart-casual', name: 'Smart Casual', description: 'Polished enough for work, relaxed enough for after.' },
  { slug: 'korean', name: 'Korean Style', description: 'Soft layers, clean proportions and a youthful feel.' },
  { slug: 'sporty', name: 'Sporty', description: 'Athletic-inspired and built to move.' },
];

// Short aliases to keep the product list readable
const SCH = 'SCHOOL', WRK = 'WORK', DAY = 'EVERYDAY', OUT = 'GOING_OUT', PTY = 'PARTY';
const SS = 'SPRING_SUMMER', FW = 'FALL_WINTER';
const MEN = 'MEN', WOMEN = 'WOMEN';
const CAS = 'casual', MIN = 'minimalist', STR = 'streetwear', SMT = 'smart-casual', KOR = 'korean', SPT = 'sporty';

// Optional fields: season (default ALL_SEASON), aud (default UNISEX), featured,
// soldOut (all variants at stock 0), inactive (hidden from customers),
// surcharge ({ size: extraVND } -> becomes the variant's priceOverride).
export const PRODUCTS = [
  // T-Shirts
  { name: 'Essential Cotton Tee', cat: 't-shirts', price: 199000, styles: [CAS, MIN], occ: [DAY, SCH], colors: ['White', 'Black', 'Grey'], featured: true },
  { name: 'Boxy Graphic Tee', cat: 't-shirts', price: 279000, styles: [STR, CAS], occ: [DAY, OUT], colors: ['Black', 'White'], season: SS },
  { name: 'Cropped Ribbed Tee', cat: 't-shirts', price: 149000, styles: [KOR, CAS], occ: [DAY, OUT], colors: ['White', 'Pink', 'Cream'], season: SS, aud: WOMEN },
  { name: 'Performance Dry-Fit Tee', cat: 't-shirts', price: 229000, styles: [SPT, CAS], occ: [DAY, SCH], colors: ['Black', 'Navy', 'Grey'], season: SS },
  { name: 'Pocket Linen-Blend Tee', cat: 't-shirts', price: 329000, styles: [MIN, SMT], occ: [WRK, DAY], colors: ['Cream', 'Olive', 'Navy'], season: SS },
  { name: 'Discontinued Logo Tee', cat: 't-shirts', price: 189000, styles: [CAS], occ: [DAY], colors: ['White'], inactive: true },

  // Shirts
  { name: 'Oxford Button-Down Shirt', cat: 'shirts', price: 459000, styles: [SMT, MIN], occ: [WRK, DAY], colors: ['White', 'Light Blue'], featured: true },
  { name: 'Relaxed Poplin Shirt', cat: 'shirts', price: 399000, styles: [KOR, MIN], occ: [DAY, OUT], colors: ['White', 'Beige', 'Sage'], season: SS },
  { name: 'Flannel Check Shirt', cat: 'shirts', price: 429000, styles: [CAS, STR], occ: [DAY, SCH], colors: ['Red', 'Navy'], season: FW },
  { name: 'Satin Evening Shirt', cat: 'shirts', price: 599000, styles: [SMT], occ: [OUT, PTY], colors: ['Black', 'Cream'], aud: WOMEN },

  // Hoodies
  { name: 'Classic Fleece Hoodie', cat: 'hoodies', price: 549000, styles: [CAS, STR], occ: [DAY, SCH], colors: ['Grey', 'Black', 'Navy'], season: FW, featured: true },
  { name: 'Oversized Street Hoodie', cat: 'hoodies', price: 649000, styles: [STR, KOR], occ: [DAY, OUT], colors: ['Black', 'Cream'], season: FW },
  { name: 'Zip Track Hoodie', cat: 'hoodies', price: 599000, styles: [SPT, CAS], occ: [DAY, SCH], colors: ['Navy', 'Black', 'Grey'], season: FW },
  { name: 'Minimal Pullover Hoodie', cat: 'hoodies', price: 699000, styles: [MIN, KOR], occ: [DAY, OUT], colors: ['Beige', 'Grey'], season: FW },

  // Jeans
  { name: 'Straight Fit Jeans', cat: 'jeans', price: 499000, styles: [CAS, MIN], occ: [DAY, SCH], colors: ['Denim Blue', 'Black'], featured: true, surcharge: { 34: 30000 } },
  { name: 'Wide-Leg Baggy Jeans', cat: 'jeans', price: 599000, styles: [STR, KOR], occ: [DAY, OUT], colors: ['Light Blue', 'Black'] },
  { name: 'Slim Tapered Jeans', cat: 'jeans', price: 549000, styles: [SMT, CAS], occ: [WRK, DAY, OUT], colors: ['Denim Blue', 'Black'], aud: MEN },
  { name: 'High-Waist Mom Jeans', cat: 'jeans', price: 529000, styles: [KOR, CAS], occ: [DAY, OUT, SCH], colors: ['Light Blue', 'Denim Blue'], aud: WOMEN },

  // Trousers
  { name: 'Pleated Tailored Trousers', cat: 'trousers', price: 649000, styles: [SMT, MIN], occ: [WRK, OUT], colors: ['Black', 'Beige', 'Navy'] },
  { name: 'Cotton Chino Pants', cat: 'trousers', price: 449000, styles: [CAS, SMT], occ: [WRK, DAY, SCH], colors: ['Beige', 'Olive', 'Navy'] },
  { name: 'Jogger Sweatpants', cat: 'trousers', price: 399000, styles: [SPT, STR, CAS], occ: [DAY, SCH], colors: ['Grey', 'Black'] },
  { name: 'Wide-Leg Linen Pants', cat: 'trousers', price: 479000, styles: [MIN, KOR], occ: [DAY, OUT], colors: ['Cream', 'Beige', 'Black'], season: SS, aud: WOMEN },

  // Skirts
  { name: 'Pleated Midi Skirt', cat: 'skirts', price: 399000, styles: [KOR, SMT], occ: [WRK, OUT, SCH], colors: ['Black', 'Beige'], aud: WOMEN },
  { name: 'Denim A-Line Skirt', cat: 'skirts', price: 349000, styles: [CAS, KOR], occ: [DAY, SCH], colors: ['Denim Blue', 'Light Blue'], season: SS, aud: WOMEN },
  { name: 'Satin Slip Skirt', cat: 'skirts', price: 499000, styles: [MIN, SMT], occ: [OUT, PTY], colors: ['Black', 'Cream', 'Pink'], aud: WOMEN },

  // Jackets
  { name: 'Classic Denim Jacket', cat: 'jackets', price: 799000, styles: [CAS, STR], occ: [DAY, OUT], colors: ['Denim Blue', 'Black'], featured: true },
  { name: 'Lightweight Bomber Jacket', cat: 'jackets', price: 899000, styles: [STR, SPT, KOR], occ: [DAY, OUT], colors: ['Olive', 'Black'], season: FW },
  { name: 'Wool-Blend Blazer', cat: 'jackets', price: 1199000, styles: [SMT, MIN], occ: [WRK, OUT, PTY], colors: ['Black', 'Navy', 'Beige'], season: FW },
  { name: 'Windbreaker Shell', cat: 'jackets', price: 699000, styles: [SPT, CAS], occ: [DAY, SCH], colors: ['Navy', 'Black'], season: SS },
  { name: 'Vintage Wash Denim Jacket', cat: 'jackets', price: 849000, styles: [STR, CAS], occ: [DAY, OUT], colors: ['Light Blue'], soldOut: true },

  // Dresses
  { name: 'Floral Wrap Dress', cat: 'dresses', price: 599000, styles: [CAS, KOR], occ: [DAY, OUT], colors: ['Pink', 'Sage'], season: SS, aud: WOMEN },
  { name: 'Little Black Dress', cat: 'dresses', price: 799000, styles: [SMT, MIN], occ: [OUT, PTY, WRK], colors: ['Black'], aud: WOMEN },
  { name: 'Knit Sweater Dress', cat: 'dresses', price: 549000, styles: [KOR, CAS], occ: [DAY, OUT, SCH], colors: ['Beige', 'Grey'], season: FW, aud: WOMEN },

  // Sneakers
  { name: 'Everyday Canvas Sneakers', cat: 'sneakers', price: 549000, styles: [CAS, MIN], occ: [DAY, SCH], colors: ['White', 'Black'], featured: true },
  { name: 'Chunky Street Sneakers', cat: 'sneakers', price: 1099000, styles: [STR, KOR], occ: [DAY, OUT], colors: ['White', 'Grey'] },
  { name: 'Running Trainers', cat: 'sneakers', price: 1299000, styles: [SPT], occ: [DAY], colors: ['Black', 'Red'] },
  { name: 'Leather Low-Top Sneakers', cat: 'sneakers', price: 899000, styles: [MIN, SMT], occ: [WRK, DAY, OUT], colors: ['White', 'Black'] },
  { name: 'Retro Court Sneakers', cat: 'sneakers', price: 749000, styles: [CAS, KOR, SPT], occ: [DAY, SCH, OUT], colors: ['Cream', 'Navy'] },

  // Loafers
  { name: 'Classic Penny Loafers', cat: 'loafers', price: 899000, styles: [SMT, MIN], occ: [WRK, OUT], colors: ['Black', 'Brown'] },
  { name: 'Chunky Sole Loafers', cat: 'loafers', price: 999000, styles: [KOR, STR], occ: [DAY, OUT], colors: ['Black'] },
  { name: 'Suede Driving Loafers', cat: 'loafers', price: 1099000, styles: [SMT, CAS], occ: [WRK, OUT, PTY], colors: ['Camel', 'Navy'] },

  // Bags
  { name: 'Canvas Tote Bag', cat: 'bags', price: 299000, styles: [CAS, MIN], occ: [DAY, SCH], colors: ['Cream', 'Black'] },
  { name: 'Crossbody Mini Bag', cat: 'bags', price: 449000, styles: [KOR, MIN], occ: [OUT, PTY, DAY], colors: ['Black', 'Pink', 'Camel'], aud: WOMEN },
  { name: 'Everyday Backpack', cat: 'bags', price: 599000, styles: [CAS, SPT, STR], occ: [SCH, DAY, WRK], colors: ['Black', 'Navy', 'Grey'] },

  // Caps & Hats
  { name: 'Washed Baseball Cap', cat: 'caps', price: 149000, styles: [CAS, STR, SPT], occ: [DAY, SCH], colors: ['Black', 'Beige', 'Navy'] },
  { name: 'Minimal Bucket Hat', cat: 'caps', price: 189000, styles: [KOR, MIN], occ: [DAY, OUT], colors: ['Beige', 'Black'] },

  // Belts
  { name: 'Leather Dress Belt', cat: 'belts', price: 299000, styles: [SMT, MIN], occ: [WRK, OUT], colors: ['Black', 'Brown'] },
  { name: 'Canvas Web Belt', cat: 'belts', price: 199000, styles: [CAS, STR], occ: [DAY, SCH], colors: ['Black', 'Olive', 'Navy'] },
];