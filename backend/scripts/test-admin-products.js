// Run (server running in another terminal): npm run test:admin-products
// Covers products, variants, images and product-style associations.
// Uses ONLY its own records (users "test.aprod.", products/styles "zz-aprod-"). Seed data is never modified.
import { createKit, eq, errCode, field0, GHOST, prisma, sameKeys, sameSet } from './lib/testkit.js';
import { registerVerified } from './lib/session.js';
const kit = createKit();
const { check, section, call } = kit;
const stamp = Date.now();
const P = 'zz-aprod-';
const mail = (label) => `test.aprod.${label}.${stamp}@example.com`;

const LIST_KEYS = ['id', 'name', 'slug', 'basePrice', 'isActive', 'isFeatured', 'season', 'audience', 'createdAt', 'category', 'image', 'variantCount', 'activeVariantCount', 'totalStock'];
const DETAIL_KEYS = ['id', 'name', 'slug', 'description', 'basePrice', 'isActive', 'isFeatured', 'season', 'audience', 'occasions', 'createdAt', 'updatedAt', 'category', 'images', 'styles', 'variants'];
const VARIANT_KEYS = ['id', 'productId', 'sku', 'size', 'colorName', 'colorHex', 'stockQuantity', 'priceOverride', 'price', 'isActive'];
const IMAGE_KEYS = ['id', 'productId', 'url', 'altText', 'color', 'sortOrder', 'isPrimary'];

async function cleanup() {
  await prisma.order.deleteMany({ where: { user: { email: { startsWith: 'test.aprod.' } } } });
  await prisma.product.deleteMany({ where: { slug: { startsWith: P } } }); // variants, images, saved items cascade
  await prisma.user.deleteMany({ where: { email: { startsWith: 'test.aprod.' } } });
  await prisma.style.deleteMany({ where: { slug: { startsWith: P } } });
}

async function main() {
  const admin = await kit.makeAdmin(mail('admin'), 'Aprod Admin');
  const cust = await kit.makeCustomer(mail('cust'), 'Aprod Customer');
  const A = admin.cookie;
  const api = (method, path, body) => call(method, path, { body, cookie: A });
  const rejected = async (label, method, path, body, status, code, field) => {
    const r = await api(method, path, body);
    check(r.status === status && errCode(r) === code && (field === undefined || field0(r) === field), `${label} -> ${status} ${code}${field ? ` (${field})` : ''}`);
    return r;
  };

  const category = await prisma.category.findFirstOrThrow({ orderBy: { id: 'asc' } });
  const otherCategory = await prisma.category.findFirstOrThrow({ where: { id: { not: category.id } }, orderBy: { id: 'asc' } });
  const styleA = await prisma.style.create({ data: { name: `ZZ Aprod Style A ${stamp}`, slug: `${P}${stamp}-a` } });
  const styleB = await prisma.style.create({ data: { name: `ZZ Aprod Style B ${stamp}`, slug: `${P}${stamp}-b` } });
  const seedProducts = () => prisma.product.count({ where: { NOT: { slug: { startsWith: P } } } });
  const testProducts = () => prisma.product.count({ where: { slug: { startsWith: P } } });
  const seedBefore = await seedProducts();
  check(Boolean(admin.cookie && cust.cookie), 'setup: a temporary admin, a temporary customer and 2 temporary styles were created');

  // ───────────── 1. Authorization ─────────────
  section('1. Authorization (all ids are non-existent, nothing real can change)');
  await kit.checkGuards([
    ['GET', '/admin/products'], ['POST', '/admin/products', {}], ['GET', `/admin/products/${GHOST}`],
    ['PATCH', `/admin/products/${GHOST}`, { name: 'xx' }], ['DELETE', `/admin/products/${GHOST}`],
    ['POST', `/admin/products/${GHOST}/variants`, {}], ['PATCH', `/admin/variants/${GHOST}`, { stockQuantity: 1 }],
    ['DELETE', `/admin/variants/${GHOST}`], ['POST', `/admin/products/${GHOST}/images`, {}],
    ['PATCH', `/admin/images/${GHOST}`, { altText: 'x' }], ['DELETE', `/admin/images/${GHOST}`],
    ['PUT', `/admin/products/${GHOST}/styles`, { styleIds: [] }],
  ], cust.cookie);

  // ───────────── 2. Create ─────────────
  section('2. Create a product');
  let r = await api('POST', '/admin/products', {
    name: `ZZ Aprod Product ${stamp}`, description: '  A test product  ', basePrice: 450000, categoryId: category.id,
    occasions: ['WORK', 'EVERYDAY'], season: 'FALL_WINTER', audience: 'MEN', isFeatured: true, styleIds: [styleA.id],
    id: 1, createdAt: '2000-01-01', userId: 1, // must be ignored
  });
  const p1 = r.json?.data?.product;
  check(r.status === 201 && r.json?.success === true && sameKeys(p1, DETAIL_KEYS), 'a valid product is created (201) with exactly the documented fields');
  check(p1?.slug === `${P}product-${stamp}` && p1.description === 'A test product' && p1.basePrice === 450000 && typeof p1.basePrice === 'number', 'slug is generated from the name; description is trimmed; the price is a JSON number');
  check(p1?.id !== 1 && p1?.isActive === true && p1.isFeatured === true && p1.season === 'FALL_WINTER' && p1.audience === 'MEN' && eq(p1.occasions, ['WORK', 'EVERYDAY']), 'client-sent id is ignored; defaults and chosen values are stored');
  check(p1?.category?.id === category.id && eq(p1.styles.map((s) => s.id), [styleA.id]) && eq(p1.variants, []) && eq(p1.images, []), 'category and styles are linked; no variants or images yet');
  check(!/passwordHash/.test(r.text), 'no sensitive data in the response');

  r = await api('POST', '/admin/products', { name: `ZZ Aprod Product ${stamp}`, basePrice: 100000, categoryId: category.id, isActive: false });
  const p2 = r.json?.data?.product;
  check(r.status === 201 && p2?.slug === `${P}product-${stamp}-2` && p2.isActive === false, 'a second product with the same name gets the slug "...-2" (and can be created inactive)');
  await rejected('an explicit slug that is already used', 'POST', '/admin/products', { name: `ZZ Aprod Other ${stamp}`, slug: p1.slug, basePrice: 1000, categoryId: category.id }, 409, 'SLUG_TAKEN', 'slug');

  const n0 = await testProducts();
  const ok = { name: `ZZ Aprod Invalid ${stamp}`, basePrice: 1000, categoryId: category.id };
  const invalid = [
    ['a missing name', { ...ok, name: undefined }, 'name'], ['a one-letter name', { ...ok, name: 'A' }, 'name'],
    ['a symbols-only name', { ...ok, name: '!!!' }, 'name'], ['a missing price', { ...ok, basePrice: undefined }, 'basePrice'],
    ['price 0', { ...ok, basePrice: 0 }, 'basePrice'], ['a fractional price', { ...ok, basePrice: 1.5 }, 'basePrice'],
    ['a non-numeric price', { ...ok, basePrice: 'abc' }, 'basePrice'], ['a price above the maximum', { ...ok, basePrice: 10000000000 }, 'basePrice'],
    ['a missing categoryId', { ...ok, categoryId: undefined }, 'categoryId'], ['an invalid occasion', { ...ok, occasions: ['BEACH'] }, 'occasions.0'],
    ['an invalid season', { ...ok, season: 'WINTER' }, 'season'], ['an invalid audience', { ...ok, audience: 'KIDS' }, 'audience'],
    ['isActive as text', { ...ok, isActive: 'yes' }, 'isActive'], ['a too-long description', { ...ok, description: 'x'.repeat(2001) }, 'description'],
    ['a malformed slug', { ...ok, slug: 'Bad Slug!' }, 'slug'], ['duplicate styleIds', { ...ok, styleIds: [styleA.id, styleA.id] }, 'styleIds'],
    ['styleIds that is not a list', { ...ok, styleIds: 'x' }, 'styleIds'],
  ];
  for (const [label, body, field] of invalid) await rejected(label, 'POST', '/admin/products', body, 400, 'VALIDATION_ERROR', field);
  await rejected('a category that does not exist', 'POST', '/admin/products', { ...ok, categoryId: GHOST }, 400, 'INVALID_CATEGORY', 'categoryId');
  await rejected('a style that does not exist', 'POST', '/admin/products', { ...ok, styleIds: [styleA.id, GHOST] }, 400, 'STYLE_NOT_FOUND', 'styleIds.1');
  check((await testProducts()) === n0, 'none of the rejected requests created a product');

  // ───────────── 3. List and detail ─────────────
  section('3. List and detail');
  r = await api('GET', `/admin/products?search=${stamp}&limit=50`);
  const slugs = (r.json?.data ?? []).map((p) => p.slug);
  check(r.status === 200 && Array.isArray(r.json?.data) && r.json.data.every((p) => sameKeys(p, LIST_KEYS)), 'GET /admin/products returns a list with exactly the documented fields');
  check(eq(Object.keys(r.json?.meta ?? {}).sort(), ['limit', 'page', 'totalItems', 'totalPages']) && sameSet(slugs, [p1.slug, p2.slug]), 'search finds both products (the inactive one too) and meta is present');
  r = await api('GET', `/admin/products?search=${stamp}&isActive=false`);
  check(eq(r.json?.data?.map((p) => p.slug), [p2.slug]), 'isActive=false returns only the inactive product');
  r = await api('GET', `/admin/products?search=${stamp}&isActive=true`);
  check(eq(r.json?.data?.map((p) => p.slug), [p1.slug]), 'isActive=true returns only the active product');
  r = await api('GET', `/admin/products?search=${stamp}&categoryId=${category.id}`);
  check(sameSet(r.json?.data?.map((p) => p.slug) ?? [], [p1.slug, p2.slug]), 'the categoryId filter works');
  r = await api('GET', `/admin/products?search=${stamp}&limit=1&page=2`);
  check(r.json?.data?.length === 1 && r.json.meta.totalItems === 2 && r.json.meta.totalPages === 2, 'pagination: limit 1, page 2, totalPages 2');
  for (const qs of ['page=0', 'limit=51', 'limit=abc', 'isActive=maybe', 'categoryId=abc']) {
    const x = await api('GET', `/admin/products?${qs}`);
    check(x.status === 400 && errCode(x) === 'VALIDATION_ERROR', `?${qs} -> 400`);
  }
  r = await call('GET', `/products?search=${stamp}&limit=48`);
  check(r.json?.data?.some((p) => p.slug === p1.slug) && !r.json.data.some((p) => p.slug === p2.slug), 'the PUBLIC catalog shows the active product but never the inactive one');
  r = await api('GET', `/admin/products/${p1.id}`);
  check(r.status === 200 && sameKeys(r.json?.data?.product, DETAIL_KEYS) && r.json.data.product.id === p1.id, 'GET /admin/products/:id returns the detail');
  await rejected('an unknown product id', 'GET', `/admin/products/${GHOST}`, undefined, 404, 'PRODUCT_NOT_FOUND');
  await rejected('a malformed product id', 'GET', '/admin/products/abc', undefined, 400, 'VALIDATION_ERROR');

  // ───────────── 4. Update ─────────────
  section('4. Update a product');
  r = await api('PATCH', `/admin/products/${p1.id}`, { name: `ZZ Aprod Renamed ${stamp}`, basePrice: 500000, isFeatured: false, description: null, occasions: ['PARTY'], categoryId: otherCategory.id, userId: 5, id: 7 });
  let u = r.json?.data?.product;
  check(r.status === 200 && u?.name === `ZZ Aprod Renamed ${stamp}` && u.basePrice === 500000 && u.isFeatured === false && u.description === null && eq(u.occasions, ['PARTY']) && u.category.id === otherCategory.id && u.id === p1.id, 'several fields change together (description null clears it; a client id is ignored)');
  check(u?.slug === p1.slug && u.season === 'FALL_WINTER' && u.audience === 'MEN' && u.isActive === true && eq(u.styles.map((s) => s.id), [styleA.id]), 'fields that were not sent are unchanged (slug, season, audience, isActive, styles)');
  r = await api('PATCH', `/admin/products/${p1.id}`, { isActive: false });
  check(r.json?.data?.product?.isActive === false, 'a product can be deactivated');
  r = await call('GET', `/products/${p1.slug}`);
  check(r.status === 404, '...and then disappears from the public catalog');
  r = await api('PATCH', `/admin/products/${p1.id}`, { isActive: true, slug: `${P}new-${stamp}` });
  p1.slug = r.json?.data?.product?.slug;
  check(r.status === 200 && p1.slug === `${P}new-${stamp}` && r.json.data.product.isActive === true, 'reactivated, and the slug changed');
  await rejected('a slug used by another product', 'PATCH', `/admin/products/${p1.id}`, { slug: p2.slug }, 409, 'SLUG_TAKEN', 'slug');
  await rejected('an empty body', 'PATCH', `/admin/products/${p1.id}`, {}, 400, 'VALIDATION_ERROR', 'body');
  await rejected('a body with only unknown fields', 'PATCH', `/admin/products/${p1.id}`, { id: 9 }, 400, 'VALIDATION_ERROR');
  await rejected('price 0', 'PATCH', `/admin/products/${p1.id}`, { basePrice: 0 }, 400, 'VALIDATION_ERROR', 'basePrice');
  await rejected('an unknown category', 'PATCH', `/admin/products/${p1.id}`, { categoryId: GHOST }, 400, 'INVALID_CATEGORY', 'categoryId');
  await rejected('an unknown product', 'PATCH', `/admin/products/${GHOST}`, { name: 'Nothing here' }, 404, 'PRODUCT_NOT_FOUND');

  // ───────────── 5. Variants ─────────────
  section('5. Variants');
  const vBody = { sku: `ZZAPROD-${stamp}-S`, size: 'S', colorName: 'Black', colorHex: '#111111', stockQuantity: 10 };
  r = await api('POST', `/admin/products/${p1.id}/variants`, vBody);
  const v1 = r.json?.data?.variant;
  check(r.status === 201 && sameKeys(v1, VARIANT_KEYS) && v1.productId === p1.id && v1.stockQuantity === 10 && v1.priceOverride === null && v1.price === 500000 && v1.isActive === true, 'a variant is created; its effective price is the product price (500,000)');
  r = await api('POST', `/admin/products/${p1.id}/variants`, { sku: `ZZAPROD-${stamp}-M`, size: 'M', colorName: 'Black', stockQuantity: 0, priceOverride: 550000 });
  const v2 = r.json?.data?.variant;
  check(r.status === 201 && v2?.stockQuantity === 0 && v2.priceOverride === 550000 && v2.price === 550000, 'a variant with stock 0 and a price override: the effective price is the override');
  await rejected('a duplicate SKU', 'POST', `/admin/products/${p1.id}/variants`, { ...vBody, size: 'XL' }, 409, 'SKU_TAKEN', 'sku');
  await rejected('the same size and color on this product', 'POST', `/admin/products/${p1.id}/variants`, { ...vBody, sku: `ZZAPROD-${stamp}-DUP` }, 409, 'VARIANT_EXISTS', 'size');
  await rejected('a variant for an unknown product', 'POST', `/admin/products/${GHOST}/variants`, vBody, 404, 'PRODUCT_NOT_FOUND');
  const vOk = { sku: `ZZAPROD-${stamp}-X`, size: 'XL', colorName: 'Black' };
  const badVariants = [
    ['stock -1', { ...vOk, stockQuantity: -1 }, 'stockQuantity'], ['a fractional stock', { ...vOk, stockQuantity: 1.5 }, 'stockQuantity'],
    ['a non-numeric stock', { ...vOk, stockQuantity: 'abc' }, 'stockQuantity'], ['stock above the maximum', { ...vOk, stockQuantity: 1000001 }, 'stockQuantity'],
    ['a null stock', { ...vOk, stockQuantity: null }, 'stockQuantity'], ['an invalid color hex', { ...vOk, colorHex: 'red' }, 'colorHex'],
    ['an SKU with a space', { ...vOk, sku: 'BAD SKU' }, 'sku'], ['a missing size', { ...vOk, size: undefined }, 'size'],
    ['a missing color', { ...vOk, colorName: undefined }, 'colorName'], ['a price override of 0', { ...vOk, priceOverride: 0 }, 'priceOverride'],
    ['a non-numeric price override', { ...vOk, priceOverride: 'abc' }, 'priceOverride'], ['isActive as text', { ...vOk, isActive: 'yes' }, 'isActive'],
  ];
  for (const [label, body, field] of badVariants) await rejected(label, 'POST', `/admin/products/${p1.id}/variants`, body, 400, 'VALIDATION_ERROR', field);

  r = await call('GET', `/products/${p1.slug}`);
  const pv = r.json?.data?.product?.variants ?? [];
  check(pv.find((v) => v.id === v1.id)?.stockQuantity === 10 && pv.find((v) => v.id === v2.id)?.inStock === false, 'the PUBLIC product page shows the new variants and their stock');

  r = await api('PATCH', `/admin/variants/${v1.id}`, { stockQuantity: 25 });
  check(r.status === 200 && r.json.data.variant.stockQuantity === 25 && r.json.data.variant.sku === v1.sku && r.json.data.variant.size === 'S' && r.json.data.variant.colorHex === '#111111' && r.json.data.variant.priceOverride === null, 'PATCH stock only changes the stock (SKU, size, color, override untouched)');
  r = await api('PATCH', `/admin/variants/${v1.id}`, { priceOverride: 480000 });
  check(r.json?.data?.variant?.price === 480000 && r.json.data.variant.stockQuantity === 25, 'a price override is set (effective price 480,000)');
  r = await api('PATCH', `/admin/variants/${v1.id}`, { priceOverride: null, colorHex: null });
  check(r.json?.data?.variant?.priceOverride === null && r.json.data.variant.price === 500000 && r.json.data.variant.colorHex === null, 'null clears the override (back to the product price) and the color hex');
  r = await api('PATCH', `/admin/variants/${v1.id}`, { isActive: false });
  check(r.json?.data?.variant?.isActive === false, 'a variant can be deactivated');
  r = await call('GET', `/products/${p1.slug}`);
  check(!r.json?.data?.product?.variants?.some((v) => v.id === v1.id), '...and then disappears from the public product page');
  await api('PATCH', `/admin/variants/${v1.id}`, { isActive: true });
  await rejected('a SKU used by another variant', 'PATCH', `/admin/variants/${v1.id}`, { sku: v2.sku }, 409, 'SKU_TAKEN', 'sku');
  await rejected('a size/color used by another variant', 'PATCH', `/admin/variants/${v1.id}`, { size: 'M' }, 409, 'VARIANT_EXISTS', 'size');
  await rejected('negative stock on update', 'PATCH', `/admin/variants/${v1.id}`, { stockQuantity: -5 }, 400, 'VALIDATION_ERROR', 'stockQuantity');
  await rejected('an empty variant body', 'PATCH', `/admin/variants/${v1.id}`, {}, 400, 'VALIDATION_ERROR');
  await rejected('an unknown variant', 'PATCH', `/admin/variants/${GHOST}`, { stockQuantity: 1 }, 404, 'VARIANT_NOT_FOUND');
  check((await prisma.productVariant.findUnique({ where: { id: v1.id } })).stockQuantity === 25, 'rejected updates changed nothing');

  r = await api('POST', `/admin/products/${p1.id}/variants`, { sku: `ZZAPROD-${stamp}-DEL`, size: 'L', colorName: 'Black', stockQuantity: 1 });
  const vDel = r.json?.data?.variant;
  r = await api('DELETE', `/admin/variants/${vDel.id}`);
  check(r.status === 200 && r.json?.data === null && (await prisma.productVariant.findUnique({ where: { id: vDel.id } })) === null, 'a variant without orders can be deleted');
  await rejected('deleting it again', 'DELETE', `/admin/variants/${vDel.id}`, undefined, 404, 'VARIANT_NOT_FOUND');

  // ───────────── 6. Images ─────────────
  section('6. Images (exactly one primary image per product)');
  const primaries = () => prisma.productImage.count({ where: { productId: p1.id, isPrimary: true } });
  r = await api('POST', `/admin/products/${p1.id}/images`, { url: '/placeholders/zz-1.svg', altText: 'First' });
  const i1 = r.json?.data?.image;
  check(r.status === 201 && sameKeys(i1, IMAGE_KEYS) && i1.isPrimary === true && i1.sortOrder === 0 && r.json.data.images.length === 1, 'the FIRST image becomes primary automatically (sortOrder 0)');
  r = await api('POST', `/admin/products/${p1.id}/images`, { url: 'https://example.com/b.jpg' });
  const i2 = r.json?.data?.image;
  check(r.status === 201 && i2.isPrimary === false && i2.sortOrder === 1 && i2.altText === null, 'the second image is not primary; sortOrder defaults to the next number');
  r = await api('POST', `/admin/products/${p1.id}/images`, { url: 'https://example.com/c.jpg', isPrimary: true, sortOrder: 5 });
  const i3 = r.json?.data?.image;
  check(i3?.isPrimary === true && r.json.data.images[0].id === i3.id && r.json.data.images.filter((x) => x.isPrimary).length === 1 && (await primaries()) === 1, 'a new primary image replaces the old one (still exactly one primary) and is listed first');
  const badImages = [
    ['a javascript: URL', { url: 'javascript:alert(1)' }, 'url'], ['a protocol-relative URL', { url: '//evil.com/x.png' }, 'url'],
    ['an ftp: URL', { url: 'ftp://example.com/a.png' }, 'url'], ['text that is not a URL', { url: 'not a url' }, 'url'],
    ['an empty URL', { url: '' }, 'url'], ['a missing URL', {}, 'url'], ['a too-long alt text', { url: '/a.png', altText: 'x'.repeat(201) }, 'altText'],
    ['a negative sortOrder', { url: '/a.png', sortOrder: -1 }, 'sortOrder'], ['a non-numeric sortOrder', { url: '/a.png', sortOrder: 'abc' }, 'sortOrder'],
    ['isPrimary as text', { url: '/a.png', isPrimary: 'yes' }, 'isPrimary'],
  ];
  for (const [label, body, field] of badImages) await rejected(label, 'POST', `/admin/products/${p1.id}/images`, body, 400, 'VALIDATION_ERROR', field);
  await rejected('an image for an unknown product', 'POST', `/admin/products/${GHOST}/images`, { url: '/a.png' }, 404, 'PRODUCT_NOT_FOUND');

  r = await api('PATCH', `/admin/images/${i2.id}`, { altText: 'Second', sortOrder: 2, url: '/placeholders/zz-new.svg' });
  check(r.status === 200 && r.json.data.image.altText === 'Second' && r.json.data.image.sortOrder === 2 && r.json.data.image.url === '/placeholders/zz-new.svg' && r.json.data.image.isPrimary === false, 'image metadata (alt text, order, URL) can be edited');
  await rejected('unsetting the only primary image', 'PATCH', `/admin/images/${i3.id}`, { isPrimary: false }, 409, 'IMAGE_PRIMARY_REQUIRED', 'isPrimary');
  r = await api('PATCH', `/admin/images/${i2.id}`, { isPrimary: true });
  check(r.json?.data?.image?.isPrimary === true && r.json.data.images.find((x) => x.id === i3.id).isPrimary === false && (await primaries()) === 1, 'setting another image as primary moves the flag (still exactly one)');
  await rejected('an empty image body', 'PATCH', `/admin/images/${i2.id}`, {}, 400, 'VALIDATION_ERROR');
  await rejected('an unknown image', 'PATCH', `/admin/images/${GHOST}`, { altText: 'x' }, 404, 'IMAGE_NOT_FOUND');

  r = await api('DELETE', `/admin/images/${i2.id}`); // the primary one
  check(r.status === 200 && r.json.data.images.length === 2 && r.json.data.images.find((x) => x.id === i1.id)?.isPrimary === true && (await primaries()) === 1, 'deleting the primary image promotes the next one (sortOrder 0) to primary');
  r = await api('DELETE', `/admin/images/${i3.id}`);
  check(r.json?.data?.images?.length === 1 && r.json.data.images[0].isPrimary === true, 'deleting a non-primary image keeps the primary');
  r = await api('DELETE', `/admin/images/${i1.id}`);
  check(r.status === 200 && eq(r.json?.data?.images, []), 'the last image can be deleted too');
  await rejected('deleting it again', 'DELETE', `/admin/images/${i1.id}`, undefined, 404, 'IMAGE_NOT_FOUND');

  // ───────────── 7. Product styles ─────────────
  section('7. Product styles (replace the whole set)');
  const linked = async () => (await prisma.productStyle.findMany({ where: { productId: p1.id } })).map((l) => l.styleId);
  r = await api('PUT', `/admin/products/${p1.id}/styles`, { styleIds: [styleA.id, styleB.id] });
  check(r.status === 200 && r.json.data.productId === p1.id && sameSet(r.json.data.styles.map((s) => s.id), [styleA.id, styleB.id]) && sameKeys(r.json.data.styles[0], ['id', 'name', 'slug']), 'two styles can be assigned');
  r = await call('GET', `/products/${p1.slug}`);
  check(sameSet(r.json?.data?.product?.styles?.map((s) => s.id) ?? [], [styleA.id, styleB.id]), 'the public product page shows both styles');
  r = await api('PUT', `/admin/products/${p1.id}/styles`, { styleIds: [styleB.id] });
  check(sameSet(await linked(), [styleB.id]) && eq(r.json?.data?.styles?.map((s) => s.id), [styleB.id]), 'replacing the set removes the old association and keeps the new one');
  await rejected('an unknown style id in the list', 'PUT', `/admin/products/${p1.id}/styles`, { styleIds: [styleA.id, GHOST] }, 400, 'STYLE_NOT_FOUND', 'styleIds.1');
  check(sameSet(await linked(), [styleB.id]), '...and nothing changed');
  await rejected('duplicate style ids', 'PUT', `/admin/products/${p1.id}/styles`, { styleIds: [styleB.id, styleB.id] }, 400, 'VALIDATION_ERROR', 'styleIds');
  await rejected('styleIds that is not a list', 'PUT', `/admin/products/${p1.id}/styles`, { styleIds: 'abc' }, 400, 'VALIDATION_ERROR', 'styleIds');
  await rejected('a missing styleIds', 'PUT', `/admin/products/${p1.id}/styles`, {}, 400, 'VALIDATION_ERROR', 'styleIds');
  await rejected('more than 20 styles', 'PUT', `/admin/products/${p1.id}/styles`, { styleIds: Array.from({ length: 21 }, (_, i) => i + 1) }, 400, 'VALIDATION_ERROR', 'styleIds');
  await rejected('styles for an unknown product', 'PUT', `/admin/products/${GHOST}/styles`, { styleIds: [] }, 404, 'PRODUCT_NOT_FOUND');
  check((await prisma.productStyle.count({ where: { productId: p1.id } })) === 1, 'the database has no duplicate associations');
  r = await api('PUT', `/admin/products/${p1.id}/styles`, { styleIds: [] });
  check(r.status === 200 && eq(r.json.data.styles, []) && (await linked()).length === 0, 'an empty list removes every style');
  await api('PUT', `/admin/products/${p1.id}/styles`, { styleIds: [styleA.id] });

  // ───────────── 8. Deleting products ─────────────
  section('8. Deleting products (history and customer data are protected)');
  await prisma.order.create({
    data: {
      orderNumber: `ZZ-APROD-${stamp}`, userId: cust.id, status: 'PENDING', receiverName: 'T', receiverPhone: '0912345678', shippingAddress: '12 Test Street',
      subtotal: 500000, shippingFee: 30000, totalAmount: 530000,
      items: { create: [{ productId: p1.id, variantId: v1.id, productName: p1.name, sku: v1.sku, size: 'S', colorName: 'Black', unitPrice: 500000, quantity: 1 }] },
    },
  });
  r = await rejected('deleting a variant that is in an order', 'DELETE', `/admin/variants/${v1.id}`, undefined, 409, 'VARIANT_HAS_ORDERS');
  check((await prisma.productVariant.findUnique({ where: { id: v1.id } })) !== null, '...the variant still exists');
  r = await rejected('deleting a product that is in an order', 'DELETE', `/admin/products/${p1.id}`, undefined, 409, 'PRODUCT_HAS_ORDERS');
  check(r.json?.error?.details?.[0]?.orderItemCount === 1 && (await prisma.product.findUnique({ where: { id: p1.id } })) !== null && (await prisma.orderItem.count({ where: { productId: p1.id } })) === 1, '...the product and the order item are intact');

  r = await api('POST', '/admin/products', { name: `ZZ Aprod Deletable ${stamp}`, basePrice: 200000, categoryId: category.id, styleIds: [styleA.id] });
  const p3 = r.json?.data?.product;
  await api('POST', `/admin/products/${p3.id}/variants`, { sku: `ZZAPROD-${stamp}-P3`, size: 'S', colorName: 'Black', stockQuantity: 5 });
  await api('POST', `/admin/products/${p3.id}/images`, { url: '/placeholders/zz-p3.svg' });
  const saved = await prisma.savedOutfit.create({ data: { userId: cust.id, name: 'zz saved', budget: 1000000, items: { create: [{ productId: p3.id, slot: 'TOP' }] } } });
  r = await rejected('deleting a product that is in a customer\'s saved outfit', 'DELETE', `/admin/products/${p3.id}`, undefined, 409, 'PRODUCT_IN_SAVED_OUTFITS');
  check((await prisma.savedOutfit.findUnique({ where: { id: saved.id } })) !== null && (await prisma.savedOutfitItem.count({ where: { productId: p3.id } })) === 1, '...the saved outfit is untouched');
  await prisma.savedOutfit.delete({ where: { id: saved.id } });
  r = await api('DELETE', `/admin/products/${p3.id}`);
  check(r.status === 200 && r.json?.data === null && (await prisma.product.findUnique({ where: { id: p3.id } })) === null, 'a product with no dependencies is deleted');
  check((await prisma.productVariant.count({ where: { productId: p3.id } })) === 0 && (await prisma.productImage.count({ where: { productId: p3.id } })) === 0 && (await prisma.productStyle.count({ where: { productId: p3.id } })) === 0, '...with its variants, images and style links');
  await rejected('deleting it again', 'DELETE', `/admin/products/${p3.id}`, undefined, 404, 'PRODUCT_NOT_FOUND');
  r = await api('DELETE', `/admin/products/${p2.id}`);
  check(r.status === 200, 'the inactive product without dependencies is deleted');
  check((await seedProducts()) === seedBefore, 'seed products were not touched');
}

kit.run(main, cleanup);