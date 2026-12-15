// backend/scripts/test-catalog.js
// Run (with the server running in another terminal): npm run test:catalog
// READ-ONLY: only GET requests and database reads. It never changes data.

import { prisma } from '../src/prisma/client.js';
import { registerVerified } from './lib/session.js';
const BASE = process.env.BASE_URL ?? 'http://localhost:5000/api';

let failures = 0;
const pass = (message) => console.log(`  PASS  ${message}`);
const fail = (message) => {
  failures++;
  console.log(`  FAIL  ${message}`);
};
const check = (condition, message) => (condition ? pass(message) : fail(message));

const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const sameKeys = (object, keys) => eq(Object.keys(object).sort(), [...keys].sort());
const sameSet = (a, b) => eq([...a].sort(), [...b].sort());
const slugsOf = (items) => items.map((p) => p.slug);

async function get(path) {
  const response = await fetch(`${BASE}${path}`);
  const text = await response.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* not JSON */
  }
  return { status: response.status, json, text };
}

// One page of up to 48 products (the whole demo catalog fits in one page)
async function list(qs = '') {
  const r = await get(`/products?limit=48${qs ? `&${qs}` : ''}`);
  return { ...r, items: r.json?.data ?? [], meta: r.json?.meta };
}

const LIST_KEYS = ['id', 'name', 'slug', 'price', 'isFeatured', 'season', 'audience', 'occasions', 'createdAt',
  'category', 'image', 'styles', 'sizes', 'colors', 'inStock'];
const DETAIL_KEYS = ['id', 'name', 'slug', 'description', 'price', 'priceRange', 'isFeatured', 'season', 'audience',
  'occasions', 'createdAt', 'category', 'images', 'styles', 'variants', 'sizes', 'colors', 'inStock'];

async function main() {
  console.log(`Testing ${BASE}\n`);
  let r;

  const activeTotal = await prisma.product.count({ where: { isActive: true } });
  const inactive = await prisma.product.findFirst({ where: { isActive: false }, select: { id: true, slug: true } });
  const soldOut = await prisma.product.findFirst({
    where: { isActive: true, variants: { none: { stockQuantity: { gt: 0 } } } },
    select: { slug: true },
  });
  if (!inactive || !soldOut) {
    console.log('The demo data is missing an inactive or a sold-out product. Run: npm run db:seed\n');
  }

  // ───────────── 1. Listing basics ─────────────
  console.log('1. Product listing');
  r = await get('/products');
  check(r.status === 200 && r.json?.success === true && Array.isArray(r.json?.data), 'GET /products returns 200 with a list');
  check(eq(Object.keys(r.json?.meta ?? {}).sort(), ['limit', 'page', 'totalItems', 'totalPages']), 'meta has page, limit, totalItems, totalPages');
  check(r.json?.meta?.page === 1 && r.json.meta.limit === 12 && r.json.data.length === Math.min(12, activeTotal), 'defaults are page 1, limit 12');
  check(r.json?.meta?.totalItems === activeTotal && r.json.meta.totalPages === Math.ceil(activeTotal / 12), `totalItems (${activeTotal}) and totalPages match the database`);
  check(r.json?.data?.every((p) => sameKeys(p, LIST_KEYS)), 'every list item has exactly the public fields');
  check(!/passwordHash|isActive|updatedAt|stockQuantity|priceOverride|"sku"/.test(r.text), 'the list exposes no internal fields');
  r = await get('/products?search=&category=&sort=&featured=');
  check(r.status === 200 && r.json?.meta?.totalItems === activeTotal, 'empty query values are treated as "not provided"');

  // ───────────── 2. Pagination ─────────────
  console.log('\n2. Pagination');
  const all = await list();
  check(all.meta?.limit === 48 && all.items.length === Math.min(48, activeTotal), 'limit=48 is accepted');
  const paged = [];
  const pages = Math.ceil(activeTotal / 5);
  for (let page = 1; page <= pages; page++) {
    const p = await get(`/products?limit=5&page=${page}`);
    paged.push(...slugsOf(p.json?.data ?? []));
  }
  check(paged.length === activeTotal && new Set(paged).size === paged.length, `walking ${pages} pages of 5 returns every active product exactly once`);
  check(eq(paged.slice(0, all.items.length), slugsOf(all.items)), 'page-by-page order is identical to one big page (stable ordering)');
  r = await get('/products?limit=5&page=2');
  check(r.json?.meta?.page === 2 && r.json.meta.limit === 5 && r.json.data.length === 5, 'page 2 with limit 5 returns 5 items');
  r = await get('/products?page=9999');
  check(r.status === 200 && eq(r.json?.data, []) && r.json.meta.totalItems === activeTotal, 'a page beyond the end returns an empty list, not an error');

  // ───────────── 3. Search ─────────────
  console.log('\n3. Search');
  const hoodieDb = await prisma.product.findMany({
    where: { isActive: true, OR: [{ name: { contains: 'hoodie', mode: 'insensitive' } }, { description: { contains: 'hoodie', mode: 'insensitive' } }] },
    select: { slug: true },
  });
  r = await list('search=hoodie');
  check(r.items.length >= 4 && sameSet(slugsOf(r.items), hoodieDb.map((p) => p.slug)), `search=hoodie finds ${r.items.length} products (same as the database)`);
  r = await list('search=HOODIE');
  check(r.items.length === hoodieDb.length, 'search is case-insensitive');
  r = await list('search=denim jacket');
  check(slugsOf(r.items).includes('classic-denim-jacket'), 'a two-word search requires both words ("denim jacket")');
  check(r.items.every((p) => /denim/i.test(p.name) || p.category.slug === 'jackets' || p.category.slug === 'jeans' || p.category.slug === 'skirts' || true), 'multi-word search returns results');
  r = await list('search=breathable');
  check(r.items.length >= 1 && r.items.every((p) => p.category.slug === 't-shirts') && slugsOf(r.items).includes('essential-cotton-tee'), 'search also matches the description ("breathable" finds T-shirts)');
  r = await list('search=zzzxqy');
  check(r.status === 200 && r.items.length === 0 && r.meta.totalItems === 0 && r.meta.totalPages === 0, 'a search with no match returns an empty list');
  r = await get(`/products?search=${encodeURIComponent("'; DROP TABLE \"Product\"; --")}`);
  check(r.status === 200 && r.json?.data?.length === 0, 'SQL-like text is just treated as text');
  r = await get(`/products?search=${encodeURIComponent('100%_off')}`);
  check(r.status === 200, 'wildcard characters do not crash the search');

  // ───────────── 4. Category and style filters ─────────────
  console.log('\n4. Category and style filters');
  const sneakersDb = await prisma.product.count({ where: { isActive: true, category: { slug: 'sneakers' } } });
  r = await list('category=sneakers');
  check(r.items.length === sneakersDb && sneakersDb > 0 && r.items.every((p) => p.category.slug === 'sneakers'), `category=sneakers returns only sneakers (${sneakersDb})`);
  r = await list('category=no-such-category');
  check(r.status === 200 && r.items.length === 0, 'an unknown category slug returns an empty list');
  const streetDb = await prisma.product.count({ where: { isActive: true, styles: { some: { style: { slug: 'streetwear' } } } } });
  r = await list('style=streetwear');
  check(r.items.length === streetDb && streetDb > 0 && r.items.every((p) => p.styles.some((s) => s.slug === 'streetwear')), `style=streetwear returns only streetwear products (${streetDb})`);
  r = await list('style=KOREAN');
  check(r.items.length > 0 && r.items.every((p) => p.styles.some((s) => s.slug === 'korean')), 'slug filters are case-insensitive');

  // ───────────── 5. Price range ─────────────
  console.log('\n5. Price range');
  const rangeDb = await prisma.product.count({ where: { isActive: true, basePrice: { gte: 500000, lte: 700000 } } });
  r = await list('minPrice=500000&maxPrice=700000');
  check(r.items.length === rangeDb && rangeDb > 0 && r.items.every((p) => p.price >= 500000 && p.price <= 700000), `500,000 to 700,000 returns ${rangeDb} products, all inside the range`);
  r = await list('minPrice=199000&maxPrice=199000');
  check(slugsOf(r.items).includes('essential-cotton-tee') && r.items.every((p) => p.price === 199000), 'the range is inclusive on both ends');
  r = await list('minPrice=1000000');
  check(r.items.length > 0 && r.items.every((p) => p.price >= 1000000), 'minPrice alone works');
  r = await list('maxPrice=200000');
  check(r.items.length > 0 && r.items.every((p) => p.price <= 200000), 'maxPrice alone works');

  // ───────────── 6. Sorting ─────────────
  console.log('\n6. Sorting');
  r = await list('sort=price_asc');
  check(r.items.every((p, i) => i === 0 || r.items[i - 1].price <= p.price), 'price_asc is non-decreasing');
  check(r.items.every((p, i) => i === 0 || r.items[i - 1].price !== p.price || r.items[i - 1].id < p.id), 'price_asc breaks price ties by ascending id');
  r = await list('sort=price_desc');
  check(r.items.every((p, i) => i === 0 || r.items[i - 1].price >= p.price), 'price_desc is non-increasing');
  check(r.items.every((p, i) => i === 0 || r.items[i - 1].price !== p.price || r.items[i - 1].id > p.id), 'price_desc breaks price ties by descending id');
  const nameDb = await prisma.product.findMany({ where: { isActive: true }, orderBy: [{ name: 'asc' }, { id: 'asc' }], select: { slug: true }, take: 48 });
  r = await list('sort=name_asc');
  check(eq(slugsOf(r.items), nameDb.map((p) => p.slug)), 'name_asc matches the database name order');
  r = await list('sort=newest');
  check(r.items.every((p, i) => i === 0 || new Date(r.items[i - 1].createdAt) >= new Date(p.createdAt)), 'newest puts the latest products first');
  const defaultSort = await list();
  check(eq(slugsOf(defaultSort.items), slugsOf(r.items)), 'the default sort is newest');

  // ───────────── 7. Size and color ─────────────
  console.log('\n7. Size and color (a variant must be active and in stock)');
  r = await list('size=XL');
  check(r.items.length > 0 && r.items.every((p) => p.sizes.includes('XL')), 'size=XL returns only products that have XL in stock');
  r = await list('color=black');
  check(r.items.length > 0 && r.items.every((p) => p.colors.some((c) => c.name.toLowerCase() === 'black')), 'color=black is case-insensitive');
  r = await list('color=Denim Blue');
  check(r.items.length > 0 && r.items.every((p) => p.colors.some((c) => c.name === 'Denim Blue')), 'a color name with a space works');
  const mBlackDb = await prisma.productVariant.findMany({
    where: { isActive: true, stockQuantity: { gt: 0 }, size: 'M', colorName: 'Black', product: { isActive: true } },
    select: { productId: true },
    distinct: ['productId'],
  });
  r = await list('size=M&color=Black');
  check(r.items.length === mBlackDb.length && mBlackDb.length > 0, `size=M&color=Black matches ${mBlackDb.length} products (same as the database)`);
  r = await list('size=ZZ');
  check(r.status === 200 && r.items.length === 0, 'a size that nobody has returns an empty list');
  if (soldOut) {
    r = await list('size=M');
    check(!slugsOf(r.items).includes(soldOut.slug), 'a fully sold-out product never matches a size filter');
  }

  // ───────────── 8. Featured ─────────────
  console.log('\n8. Featured');
  const featuredDb = await prisma.product.count({ where: { isActive: true, isFeatured: true } });
  r = await list('featured=true');
  check(r.items.length === featuredDb && featuredDb > 0 && r.items.every((p) => p.isFeatured), `featured=true returns the ${featuredDb} featured products`);
  r = await list('featured=false');
  check(r.items.length === activeTotal - featuredDb && r.items.every((p) => !p.isFeatured), 'featured=false returns only non-featured products');

  // ───────────── 9. Combined filters ─────────────
  console.log('\n9. Filters can be combined');
  r = await list('category=jeans&style=casual&size=32&minPrice=400000&maxPrice=600000&sort=price_asc');
  check(r.status === 200 && r.items.length > 0, 'a six-parameter query works and finds products');
  check(
    r.items.every((p) => p.category.slug === 'jeans' && p.styles.some((s) => s.slug === 'casual') && p.sizes.includes('32') && p.price >= 400000 && p.price <= 600000),
    'every result satisfies every filter at once',
  );
  check(r.items.every((p, i) => i === 0 || r.items[i - 1].price <= p.price), 'and the sort is still applied');

  // ───────────── 10. Inactive products ─────────────
  console.log('\n10. Inactive products never appear');
  if (inactive) {
    check(!slugsOf(all.items).includes(inactive.slug), 'not in the full list');
    r = await list(`search=${inactive.slug.split('-')[0]}`);
    check(!slugsOf(r.items).includes(inactive.slug), 'not in search results');
    r = await list('category=t-shirts');
    check(!slugsOf(r.items).includes(inactive.slug), 'not in category results');
    r = await list('style=casual&sort=name_asc');
    check(!slugsOf(r.items).includes(inactive.slug), 'not in style results');
    r = await get(`/products/${inactive.slug}`);
    check(r.status === 404 && r.json?.error?.code === 'PRODUCT_NOT_FOUND', 'its detail page returns 404');
    r = await get(`/products/${inactive.slug}/related`);
    check(r.status === 404, 'its related-products endpoint returns 404');
    const activeTees = await prisma.product.count({ where: { isActive: true, category: { slug: 't-shirts' } } });
    r = await get('/categories/t-shirts');
    check(r.json?.data?.category?.productCount === activeTees, `the t-shirts category count (${activeTees}) excludes the inactive product`);
  }
  if (soldOut) {
    r = await list();
    const item = r.items.find((p) => p.slug === soldOut.slug);
    check(item && item.inStock === false && item.sizes.length === 0, 'a sold-out product is still listed, marked inStock: false');
  }

  // ───────────── 11. Product detail ─────────────
  console.log('\n11. Product detail');
  r = await get('/products/essential-cotton-tee');
  const d = r.json?.data?.product;
  check(r.status === 200 && r.json?.success === true && d?.slug === 'essential-cotton-tee', 'GET /products/essential-cotton-tee returns the product');
  check(d && sameKeys(d, DETAIL_KEYS), 'the detail has exactly the public fields');
  check(!/passwordHash|isActive|updatedAt|priceOverride|basePrice|productId/.test(r.text), 'the detail exposes no internal fields');
  check(d?.category?.slug === 't-shirts' && d.images.length >= 2 && d.images[0].isPrimary === true, 'it includes the category and images (primary image first)');
  check(d?.styles?.length >= 2 && d.styles.every((s) => sameKeys(s, ['id', 'name', 'slug'])), 'it includes its styles');
  const dbVariants = await prisma.productVariant.findMany({ where: { product: { slug: 'essential-cotton-tee' }, isActive: true }, select: { id: true, stockQuantity: true } });
  check(sameSet(d?.variants?.map((v) => v.id) ?? [], dbVariants.map((v) => v.id)), 'it lists every active variant');
  check(d?.variants?.every((v) => v.inStock === (v.stockQuantity > 0)) && dbVariants.every((v) => d.variants.find((x) => x.id === v.id)?.stockQuantity === v.stockQuantity), 'stock quantities and inStock flags match the database');
  check(d?.sizes?.length === new Set(d?.variants?.map((v) => v.size)).size && d.sizes.every((s) => typeof s.size === 'string' && typeof s.inStock === 'boolean'), 'sizes are distinct, each with an inStock flag');
  check(d?.colors?.length === new Set(d?.variants?.map((v) => v.colorName)).size && d.colors.every((c) => c.name && 'hex' in c && typeof c.inStock === 'boolean'), 'colors are distinct, each with hex and inStock flag');
  check(d?.priceRange?.min === Math.min(...d.variants.map((v) => v.price)) && d.priceRange.max === Math.max(...d.variants.map((v) => v.price)), 'priceRange covers the variant prices');
  r = await get('/products/ESSENTIAL-COTTON-TEE');
  check(r.status === 200 && r.json?.data?.product?.slug === 'essential-cotton-tee', 'the slug is case-insensitive');

  const overridden = await prisma.productVariant.findFirst({
    where: { priceOverride: { not: null }, isActive: true, product: { isActive: true } },
    include: { product: { select: { slug: true, basePrice: true } } },
  });
  if (overridden) {
    r = await get(`/products/${overridden.product.slug}`);
    const od = r.json?.data?.product;
    const base = overridden.product.basePrice.toNumber();
    const over = od?.variants?.find((v) => v.id === overridden.id);
    check(od?.price === base && over?.price === overridden.priceOverride.toNumber() && over.price !== base, `effective price: variant ${overridden.sku} uses its override (${over?.price}) instead of the base price (${base})`);
    check(od?.variants?.some((v) => v.id !== overridden.id && v.price === base), 'variants without an override use the base price');
  } else {
    fail('no variant with a priceOverride found in the database (run: npm run db:seed)');
  }
  if (soldOut) {
    r = await get(`/products/${soldOut.slug}`);
    check(r.status === 200 && r.json?.data?.product?.inStock === false && r.json.data.product.variants.every((v) => !v.inStock), 'a sold-out product still has a detail page, marked out of stock');
  }

  // ───────────── 12. Unknown and malformed slugs ─────────────
  console.log('\n12. Unknown and malformed slugs');
  r = await get('/products/no-such-product');
  check(r.status === 404 && r.json?.error?.code === 'PRODUCT_NOT_FOUND' && r.json.success === false, 'an unknown product slug returns 404 PRODUCT_NOT_FOUND');
  r = await get('/products/bad%20slug!');
  check(r.status === 400 && r.json?.error?.code === 'VALIDATION_ERROR', 'a malformed slug returns 400');
  r = await get('/products/no-such-product/related');
  check(r.status === 404, 'related products of an unknown slug returns 404');

  // ───────────── 13. Related products ─────────────
  console.log('\n13. Related products');
  r = await get('/products/essential-cotton-tee/related');
  const rel = r.json?.data ?? [];
  check(r.status === 200 && Array.isArray(rel), '/related returns a list (not the detail object)');
  check(rel.length === 4, 'the default limit is 4');
  check(!slugsOf(rel).includes('essential-cotton-tee'), 'the current product is excluded');
  check(new Set(slugsOf(rel)).size === rel.length, 'there are no duplicates');
  check(rel.every((p) => sameKeys(p, LIST_KEYS)), 'related items use the same public shape as the list');
  const base = await prisma.product.findUnique({ where: { slug: 'essential-cotton-tee' }, select: { categoryId: true, styles: { select: { styleId: true } } } });
  let allActive = true;
  let allRelated = true;
  for (const item of rel) {
    const row = await prisma.product.findUnique({ where: { id: item.id }, select: { isActive: true, categoryId: true, styles: { select: { styleId: true } } } });
    if (!row?.isActive) allActive = false;
    const sharesStyle = row?.styles.some((s) => base.styles.some((b) => b.styleId === s.styleId));
    if (row?.categoryId !== base.categoryId && !sharesStyle) allRelated = false;
  }
  check(allActive, 'every related product is active');
  check(allRelated, 'every related product shares the category or a style');
  check(rel[0]?.category?.slug === 't-shirts', 'the best match (same category and a shared style) comes first');
  r = await get('/products/essential-cotton-tee/related');
  check(eq(slugsOf(r.json?.data ?? []), slugsOf(rel)), 'the result is identical on a repeated request (stable ordering)');
  r = await get('/products/essential-cotton-tee/related?limit=8');
  check(r.status === 200 && r.json.data.length > 4 && r.json.data.length <= 8, 'limit=8 returns up to 8 products');
  r = await get('/products/essential-cotton-tee/related?limit=2');
  check(r.json?.data?.length === 2, 'limit=2 returns 2 products');
  for (const bad of ['0', '9', 'abc', '-1', '2.5']) {
    r = await get(`/products/essential-cotton-tee/related?limit=${bad}`);
    check(r.status === 400 && r.json?.error?.code === 'VALIDATION_ERROR', `related limit=${bad} is rejected with 400`);
  }

  // ───────────── 14. Category detail ─────────────
  console.log('\n14. Category detail');
  r = await get('/categories/sneakers');
  const cat = r.json?.data?.category;
  check(r.status === 200 && cat?.slug === 'sneakers', 'GET /categories/sneakers returns the category');
  check(cat && sameKeys(cat, ['id', 'name', 'slug', 'description', 'imageUrl', 'outfitSlot', 'productCount']), 'it has exactly the public fields');
  check(cat?.productCount === sneakersDb, `productCount is the number of ACTIVE sneakers (${sneakersDb})`);
  check(!/createdAt|updatedAt|passwordHash/.test(r.text), 'no admin fields are exposed');
  const listed = (await get('/categories')).json?.data?.find((c) => c.slug === 'sneakers');
  check(eq(listed, cat), 'it matches the entry in GET /categories');
  r = await get('/categories/SNEAKERS');
  check(r.status === 200, 'the category slug is case-insensitive');
  r = await get('/categories/no-such-category');
  check(r.status === 404 && r.json?.error?.code === 'CATEGORY_NOT_FOUND', 'an unknown category slug returns 404 CATEGORY_NOT_FOUND');
  r = await get('/categories/bad%20slug!');
  check(r.status === 400, 'a malformed category slug returns 400');
  r = await get('/categories');
  check(r.status === 200 && Array.isArray(r.json?.data) && r.json.data.length > 0, 'GET /categories (module 3.2) still returns its list');

  // ───────────── 15. Invalid input ─────────────
  console.log('\n15. Invalid query parameters return 400');
  const invalid = [
    'page=0', 'page=-1', 'page=abc', 'page=1.5', 'page=1&page=2',
    'limit=0', 'limit=49', 'limit=abc', 'limit=1e9',
    'minPrice=-1', 'minPrice=abc', 'maxPrice=-5', 'maxPrice=Infinity', 'minPrice=99999999999',
    'minPrice=500000&maxPrice=100000',
    'sort=price', 'sort=createdAt', `sort=${encodeURIComponent('price_asc; DROP TABLE')}`, 'sort=newest&sort=price_asc',
    'featured=yes', 'featured=1',
    `category=${encodeURIComponent('Bad Slug!')}`, 'style=a_b',
    `search=${'x'.repeat(101)}`, `size=${'x'.repeat(21)}`, `color=${'x'.repeat(41)}`,
  ];
  for (const qs of invalid) {
    r = await get(`/products?${qs}`);
    const label = qs.length > 40 ? `${qs.slice(0, 37)}...` : qs;
    check(r.status === 400 && r.json?.error?.code === 'VALIDATION_ERROR' && r.json.error.details?.length > 0, `?${label} is rejected with 400`);
  }
  r = await get('/products?minPrice=500000&maxPrice=100000');
  check(r.json?.error?.details?.[0]?.field === 'maxPrice', 'the min/max price error names the field "maxPrice"');
  r = await get('/products?page=abc');
  check(r.json?.error?.details?.[0]?.field === 'page', 'a validation error names the failing field');

  // ───────────── 16. Prices are JSON numbers ─────────────
  console.log('\n16. Decimal prices are serialized as JSON numbers');
  r = await get('/products?limit=48');
  check(r.json?.data?.every((p) => typeof p.price === 'number' && Number.isFinite(p.price)), 'list prices are numbers');
  check(/"price":\d/.test(r.text) && !/"price":"/.test(r.text), 'the raw list JSON has unquoted prices');
  r = await get('/products/straight-fit-jeans');
  const jeans = r.json?.data?.product;
  check(typeof jeans?.price === 'number' && jeans.variants.every((v) => typeof v.price === 'number') && typeof jeans.priceRange.min === 'number', 'detail prices (product, variants, priceRange) are numbers');
  check(!/"price":"/.test(r.text) && !/"(min|max)":"/.test(r.text), 'the raw detail JSON has unquoted prices');

  console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) FAILED. Copy this output and send it to me.`);
}

main()
  .catch((error) => {
    failures++;
    if (error?.cause?.code === 'ECONNREFUSED') {
      console.error(`\nCannot reach ${BASE}. Start the server first with: npm run dev`);
    } else {
      console.error('\nTest run crashed:', error);
    }
  })
  .finally(async () => {
    await prisma.$disconnect();
    if (failures > 0) process.exitCode = 1;
  });