// backend/scripts/test-saved-outfits.js
// Run (with the server running in another terminal): npm run test:saved-outfits
// Uses ONLY its own temporary users, style and products (prefixes "test.outfit.s." and "zz-outfit-test-s-").
// Seed products, demo users and demo outfits are never modified.

import { prisma } from '../src/prisma/client.js';

const BASE = process.env.BASE_URL ?? 'http://localhost:5000/api';
const stamp = Date.now();
const PREFIX = 'zz-outfit-test-s-';
const PW = 'Test@12345';
const mail = (label) => `test.outfit.s.${label}.${stamp}@example.com`;

let failures = 0;
const pass = (message) => console.log(`  PASS  ${message}`);
const fail = (message) => {
  failures++;
  console.log(`  FAIL  ${message}`);
};
const check = (condition, message) => (condition ? pass(message) : fail(message));
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const sameKeys = (object, keys) => eq(Object.keys(object ?? {}).sort(), [...keys].sort());

async function call(method, path, { body, cookie } = {}) {
  const response = await fetch(`${BASE}${path}`, {
    method,
    headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}) },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* not JSON */
  }
  return { status: response.status, json, text, setCookie: response.headers.getSetCookie?.() ?? [] };
}

const cookieFrom = (setCookie) => {
  const header = setCookie.find((h) => h.startsWith('token='));
  return header ? header.split(';')[0] : null;
};
const errCode = (r) => r.json?.error?.code;
const so = (r) => r.json?.data?.savedOutfit;

async function cleanup() {
  await prisma.user.deleteMany({ where: { email: { startsWith: 'test.outfit.s.' } } }); // saved outfits cascade
  await prisma.product.deleteMany({ where: { slug: { startsWith: PREFIX } } }); // variants + saved items cascade
  await prisma.style.deleteMany({ where: { slug: { startsWith: PREFIX } } });
}

const DETAIL_KEYS = ['id', 'name', 'budget', 'occasion', 'style', 'itemCount', 'totalPrice', 'remainingBudget', 'withinBudget', 'hasIssues', 'createdAt', 'items'];
const LIST_KEYS = ['id', 'name', 'budget', 'occasion', 'style', 'itemCount', 'totalPrice', 'remainingBudget', 'withinBudget', 'hasIssues', 'createdAt', 'previewImages'];

async function main() {
  console.log(`Testing ${BASE}\n`);
  await cleanup();

  // ───────────── Setup ─────────────
  const cat = {};
  for (const slot of ['TOP', 'BOTTOM', 'OUTERWEAR', 'FULL_BODY', 'SHOES', 'ACCESSORY']) {
    cat[slot] = await prisma.category.findFirstOrThrow({ where: { outfitSlot: slot }, orderBy: { id: 'asc' } });
  }
  const styleA = await prisma.style.create({ data: { name: `ZZ Saved Style ${stamp}`, slug: `${PREFIX}${stamp}-a` } });

  async function makeProduct(d) {
    return prisma.product.create({
      data: {
        name: `ZZ Saved Test ${d.key} ${stamp}`,
        slug: `${PREFIX}${stamp}-${d.key}`,
        basePrice: d.price,
        categoryId: cat[d.slot].id,
        isActive: d.active ?? true,
        styles: { create: [{ styleId: styleA.id }] },
        images: { create: [{ url: `/placeholders/test-${d.key}.svg`, isPrimary: true }] },
        variants: {
          create: d.variants.map((v, i) => ({
            sku: `ZZSO-${stamp}-${d.key}-${i}`,
            size: v.size,
            colorName: 'Black',
            stockQuantity: v.stock ?? 20,
            priceOverride: v.override ?? null,
            isActive: v.active ?? true,
          })),
        },
      },
      include: { variants: { orderBy: { id: 'asc' } } },
    });
  }
  const defs = [
    { key: 'top', slot: 'TOP', price: 200000, variants: [{ size: 'S' }, { size: 'M', override: 250000 }] },
    { key: 'top2', slot: 'TOP', price: 180000, variants: [{ size: 'S' }] },
    { key: 'topSold', slot: 'TOP', price: 100000, variants: [{ size: 'S', stock: 0 }] },
    { key: 'topOff', slot: 'TOP', price: 100000, active: false, variants: [{ size: 'S' }] },
    { key: 'topInv', slot: 'TOP', price: 100000, variants: [{ size: 'S', active: false }] },
    { key: 'bottom', slot: 'BOTTOM', price: 300000, variants: [{ size: '30' }] },
    { key: 'shoes', slot: 'SHOES', price: 400000, variants: [{ size: '40' }] },
    { key: 'outer', slot: 'OUTERWEAR', price: 500000, variants: [{ size: 'M' }] },
    { key: 'acc', slot: 'ACCESSORY', price: 100000, variants: [{ size: 'One Size' }] },
    { key: 'dress', slot: 'FULL_BODY', price: 600000, variants: [{ size: 'M' }] },
  ];
  const T = {};
  for (const d of defs) T[d.key] = await makeProduct(d);
  const it = (key, i = 0) => ({ productId: T[key].id, variantId: T[key].variants[i].id });

  async function makeUser(label) {
    const r = await call('POST', '/auth/register', { body: { email: mail(label), password: PW, fullName: `Saved Tester ${label}` } });
    return { cookie: cookieFrom(r.setCookie), id: r.json?.data?.user?.id };
  }
  const A = await makeUser('a');
  const B = await makeUser('b');
  const C = await makeUser('c');
  let r = await call('POST', '/auth/login', { body: { email: 'admin@example.com', password: 'Admin@12345' } });
  const adminCookie = cookieFrom(r.setCookie);
  check(Boolean(A.cookie && B.cookie && C.cookie && adminCookie), 'setup: three temporary customers and 10 test products were created; admin can log in (login only)');
  if (!A.cookie || !B.cookie || !C.cookie || !adminCookie) throw new Error('Setup failed, cannot continue.');

  const variantIds = Object.values(T).flatMap((p) => p.variants.map((v) => v.id));
  const stockSnapshot = async () =>
    JSON.stringify(await prisma.productVariant.findMany({ where: { id: { in: variantIds } }, orderBy: { id: 'asc' }, select: { id: true, stockQuantity: true } }));
  const stockBefore = await stockSnapshot();
  const savedCount = (userId) => prisma.savedOutfit.count({ where: { userId } });
  const validBody = (extra = {}) => ({ name: 'Campus Look', budget: 1000000, items: [it('top'), it('bottom'), it('shoes')], ...extra });
  const create = (body, cookie = A.cookie) => call('POST', '/saved-outfits', { cookie, body });

  // ───────────── 1. Authentication ─────────────
  console.log('\n1. Only logged-in CUSTOMERS can use saved outfits');
  const endpoints = [['GET', '/saved-outfits'], ['POST', '/saved-outfits', validBody()], ['GET', '/saved-outfits/1'], ['DELETE', '/saved-outfits/1']];
  for (const [method, path, body] of endpoints) {
    r = await call(method, path, { body });
    check(r.status === 401, `${method} ${path} without a cookie returns 401`);
  }
  for (const [method, path, body] of endpoints) {
    r = await call(method, path, { body, cookie: adminCookie });
    check(r.status === 403 && errCode(r) === 'FORBIDDEN', `${method} ${path} as ADMIN returns 403 FORBIDDEN`);
  }
  r = await call('GET', '/saved-outfits', { cookie: A.cookie });
  check(r.status === 200 && eq(r.json?.data, []) && r.json?.meta?.totalItems === 0, 'a CUSTOMER can list (empty at first)');

  // ───────────── 2. Create ─────────────
  console.log('\n2. Create a saved outfit');
  r = await call('POST', '/saved-outfits', {
    cookie: A.cookie,
    body: {
      name: '  Campus Look  ', budget: 1000000, styleId: styleA.id, occasion: 'WORK',
      // none of these may be trusted
      userId: B.id, id: 1, totalPrice: 1, price: 1, remainingBudget: 999,
      items: [{ ...it('top'), unitPrice: 1, slot: 'ACCESSORY' }, { ...it('bottom'), price: 1 }, it('shoes')],
    },
  });
  const look1 = so(r);
  check(r.status === 201 && r.json?.success === true && Number.isInteger(look1?.id), 'a valid outfit is saved (201)');
  check(look1 && sameKeys(look1, DETAIL_KEYS), 'the saved outfit has exactly the documented fields');
  check(look1?.name === 'Campus Look' && look1.budget === 1000000 && look1.occasion === 'WORK' && eq(look1.style, { id: styleA.id, name: styleA.name }), 'name (trimmed), budget, occasion and style are saved');
  check(look1?.itemCount === 3 && eq(look1.items.map((i) => i.slot), ['TOP', 'BOTTOM', 'SHOES']), 'three items, slots derived from the categories in a fixed order (a client "slot" is ignored)');
  check(look1?.totalPrice === 900000 && look1.remainingBudget === 100000 && look1.withinBudget === true && look1.hasIssues === false, 'the total (900,000) is calculated by the server; client prices and totals were ignored');
  check(look1?.items?.every((i) => sameKeys(i, ['slot', 'isAvailable', 'issue', 'unitPrice', 'product', 'variant']) && sameKeys(i.product, ['id', 'name', 'slug', 'image']) && sameKeys(i.variant, ['id', 'size', 'colorName', 'colorHex', 'stockQuantity'])), 'items have exactly the documented fields');
  check(look1?.items?.[0]?.unitPrice === 200000 && look1.items[0].product.image?.url === '/placeholders/test-top.svg', 'unit price and the primary image come from the database');
  check(!/passwordHash|userId|"productId"|"variantId"/.test(r.text) && !/"(budget|totalPrice|unitPrice|remainingBudget)":"/.test(r.text), 'no internal fields, and prices are JSON numbers');
  const row = await prisma.savedOutfit.findUnique({ where: { id: look1.id }, include: { items: { include: { product: { include: { category: true } } } } } });
  check(row?.userId === A.id, 'the owner is the logged-in customer (a userId in the body was ignored)');
  check(row?.items.length === 3 && row.items.every((x) => x.slot === x.product.category.outfitSlot), 'the saved item rows hold the right products and slots');

  r = await create({ name: 'Dress night', budget: 1000000, items: [it('dress'), it('shoes')] });
  const dressLook = so(r);
  check(r.status === 201 && dressLook?.itemCount === 2 && dressLook.totalPrice === 1000000 && dressLook.withinBudget === true && dressLook.style === null && dressLook.occasion === null, 'a dress + shoes outfit can be saved (budget exactly equal to the total)');
  r = await create({ name: 'Full look', budget: 1500000, items: [it('top'), it('bottom'), it('shoes'), it('outer'), it('acc')] });
  const fullLook = so(r);
  check(r.status === 201 && fullLook?.itemCount === 5 && fullLook.totalPrice === 1500000, 'a 5-piece outfit with outerwear and an accessory can be saved');

  // ───────────── 3. Rejections ─────────────
  console.log('\n3. Invalid outfits are rejected and nothing is saved');
  const countA = await savedCount(A.id);
  const bad = [
    ['two items without shoes', validBody({ items: [it('top'), it('bottom')] }), 400, 'INVALID_OUTFIT'],
    ['two items in the same slot', validBody({ items: [it('top'), it('top2'), it('shoes')] }), 400, 'INVALID_OUTFIT'],
    ['a top together with a dress', validBody({ items: [it('top'), it('dress'), it('shoes')] }), 400, 'INVALID_OUTFIT'],
    ['a dress with a bottom', validBody({ items: [it('dress'), it('shoes'), it('outer'), it('acc'), it('bottom')] }), 400, 'INVALID_OUTFIT'],
    ['a variant of another product', validBody({ items: [{ productId: T.top.id, variantId: T.bottom.variants[0].id }, it('bottom'), it('shoes')] }), 400, 'VARIANT_PRODUCT_MISMATCH'],
    ['a variant that does not exist', validBody({ items: [{ productId: T.top.id, variantId: 2000000000 }, it('bottom'), it('shoes')] }), 400, 'VARIANT_UNAVAILABLE'],
    ['an inactive variant', validBody({ items: [it('topInv'), it('bottom'), it('shoes')] }), 400, 'VARIANT_UNAVAILABLE'],
    ['an inactive product', validBody({ items: [it('topOff'), it('bottom'), it('shoes')] }), 400, 'VARIANT_UNAVAILABLE'],
    ['a sold-out variant', validBody({ items: [it('topSold'), it('bottom'), it('shoes')] }), 409, 'OUT_OF_STOCK'],
    ['a total above the budget (899,999 < 900,000)', validBody({ budget: 899999 }), 400, 'OUTFIT_OVER_BUDGET'],
    ['a style that does not exist', validBody({ styleId: 2000000000 }), 400, 'STYLE_NOT_FOUND'],
    ['a missing items list', { name: 'x', budget: 1000000 }, 400, 'VALIDATION_ERROR'],
    ['an empty items list', validBody({ items: [] }), 400, 'VALIDATION_ERROR'],
    ['a single item', validBody({ items: [it('top')] }), 400, 'VALIDATION_ERROR'],
    ['six items', validBody({ items: [it('top'), it('bottom'), it('shoes'), it('outer'), it('acc'), it('top2')] }), 400, 'VALIDATION_ERROR'],
    ['items that is not a list', validBody({ items: 'abc' }), 400, 'VALIDATION_ERROR'],
    ['a missing name', { budget: 1000000, items: validBody().items }, 400, 'VALIDATION_ERROR'],
    ['an empty name', validBody({ name: '   ' }), 400, 'VALIDATION_ERROR'],
    ['a name longer than 100 characters', validBody({ name: 'x'.repeat(101) }), 400, 'VALIDATION_ERROR'],
    ['a zero budget', validBody({ budget: 0 }), 400, 'VALIDATION_ERROR'],
    ['a negative budget', validBody({ budget: -1 }), 400, 'VALIDATION_ERROR'],
    ['a missing budget', { name: 'x', items: validBody().items }, 400, 'VALIDATION_ERROR'],
    ['an invalid occasion', validBody({ occasion: 'BEACH' }), 400, 'VALIDATION_ERROR'],
    ['a zero styleId', validBody({ styleId: 0 }), 400, 'VALIDATION_ERROR'],
    ['a productId of 0', validBody({ items: [{ productId: 0, variantId: 1 }, it('bottom'), it('shoes')] }), 400, 'VALIDATION_ERROR'],
    ['a non-numeric variantId', validBody({ items: [{ productId: 1, variantId: 'abc' }, it('bottom'), it('shoes')] }), 400, 'VALIDATION_ERROR'],
  ];
  for (const [label, body, status, code] of bad) {
    r = await create(body);
    check(r.status === status && errCode(r) === code, `${label} -> ${status} ${code}`);
  }
  r = await create(validBody({ items: [it('topInv'), it('bottom'), it('shoes')] }));
  check(r.json?.error?.details?.[0]?.field === 'items.0.variantId', 'item errors name the item (items.0.variantId)');
  r = await create(validBody({ budget: 899999 }));
  check(r.json?.error?.details?.[0]?.totalPrice === 900000, 'the over-budget error reports the calculated total');
  check((await savedCount(A.id)) === countA, 'none of the rejected requests saved anything');

  // ───────────── 4. List ─────────────
  console.log('\n4. List');
  r = await create({ name: 'Bystander look', budget: 1000000, items: [it('top2'), it('bottom'), it('shoes')] }, B.cookie);
  const bLook = so(r);
  r = await call('GET', '/saved-outfits', { cookie: A.cookie });
  const ids = r.json?.data?.map((o) => o.id) ?? [];
  check(r.status === 200 && eq(ids, [fullLook.id, dressLook.id, look1.id]), 'customer A sees only their 3 outfits, newest first');
  check(!ids.includes(bLook.id), 'customer B\'s outfit is never in A\'s list');
  check(eq(Object.keys(r.json?.meta ?? {}).sort(), ['limit', 'page', 'totalItems', 'totalPages']) && r.json.meta.limit === 10 && r.json.meta.totalItems === 3, 'meta has page, limit (default 10), totalItems, totalPages');
  check(r.json?.data?.every((o) => sameKeys(o, LIST_KEYS)), 'list items have exactly the documented fields (no items array)');
  const listed = r.json?.data?.find((o) => o.id === look1.id);
  check(listed?.itemCount === 3 && listed.totalPrice === 900000 && listed.name === 'Campus Look' && listed.previewImages.length === 3 && listed.previewImages.every((i) => i?.url), 'the summary has name, itemCount, totalPrice and up to 3 preview images');
  check(r.json?.data?.find((o) => o.id === fullLook.id)?.previewImages?.length === 3, 'a 5-piece outfit shows at most 3 preview images');
  check(!/passwordHash|userId/.test(r.text), 'the list exposes no sensitive fields');
  r = await call('GET', '/saved-outfits?limit=2&page=1', { cookie: A.cookie });
  const p1 = r.json?.data?.map((o) => o.id);
  r = await call('GET', '/saved-outfits?limit=2&page=2', { cookie: A.cookie });
  const p2 = r.json?.data?.map((o) => o.id);
  check(eq(p1, [fullLook.id, dressLook.id]) && eq(p2, [look1.id]) && r.json?.meta?.totalPages === 2, 'pagination: pages of 2 and 1 in a stable order, no overlap');
  r = await call('GET', '/saved-outfits?page=999', { cookie: A.cookie });
  check(r.status === 200 && eq(r.json?.data, []), 'a page beyond the end returns an empty list');
  for (const qs of ['page=0', 'page=-1', 'page=abc', 'limit=0', 'limit=51', 'limit=abc']) {
    r = await call('GET', `/saved-outfits?${qs}`, { cookie: A.cookie });
    check(r.status === 400 && errCode(r) === 'VALIDATION_ERROR', `?${qs} is rejected with 400`);
  }
  r = await call('GET', '/saved-outfits', { cookie: B.cookie });
  check(eq(r.json?.data?.map((o) => o.id), [bLook.id]), 'customer B sees only their own outfit');

  // ───────────── 5. Detail ─────────────
  console.log('\n5. Detail');
  r = await call('GET', `/saved-outfits/${look1.id}`, { cookie: A.cookie });
  check(r.status === 200 && eq(so(r)?.id, look1.id) && sameKeys(so(r), DETAIL_KEYS) && eq(so(r)?.items, look1.items), 'the owner can read the detail');
  r = await call('GET', `/saved-outfits/${look1.id}`, { cookie: B.cookie });
  check(r.status === 404 && errCode(r) === 'SAVED_OUTFIT_NOT_FOUND', 'another customer gets 404 SAVED_OUTFIT_NOT_FOUND');
  r = await call('GET', '/saved-outfits/999999999', { cookie: A.cookie });
  check(r.status === 404 && errCode(r) === 'SAVED_OUTFIT_NOT_FOUND', 'an unknown id gets the same 404');
  for (const bad2 of ['abc', '0', '-1', '1.5']) {
    r = await call('GET', `/saved-outfits/${bad2}`, { cookie: A.cookie });
    check(r.status === 400, `GET /saved-outfits/${bad2} is rejected with 400`);
  }

  console.log('\n   Products that change after saving (prices and availability are live)');
  await prisma.product.update({ where: { id: T.top.id }, data: { basePrice: 250000 } });
  r = await call('GET', `/saved-outfits/${look1.id}`, { cookie: A.cookie });
  check(so(r)?.totalPrice === 950000 && so(r).remainingBudget === 50000 && so(r).items[0].unitPrice === 250000, 'a price change shows in the saved outfit (no price snapshot exists in the schema)');
  await prisma.product.update({ where: { id: T.top.id }, data: { basePrice: 200000 } });

  await prisma.product.update({ where: { id: T.bottom.id }, data: { isActive: false } });
  r = await call('GET', `/saved-outfits/${look1.id}`, { cookie: A.cookie });
  const offItem = so(r)?.items?.find((i) => i.slot === 'BOTTOM');
  check(r.status === 200 && offItem?.isAvailable === false && offItem.issue === 'UNAVAILABLE' && offItem.variant === null && so(r).hasIssues === true, 'a product that became inactive: 200, the item is flagged UNAVAILABLE (no crash)');
  check(so(r)?.totalPrice === 900000, 'the total still counts its listed price');
  r = await call('GET', '/saved-outfits', { cookie: A.cookie });
  check(r.status === 200 && r.json.data.find((o) => o.id === look1.id)?.hasIssues === true, 'the list flags it too');
  await prisma.product.update({ where: { id: T.bottom.id }, data: { isActive: true } });

  await prisma.productVariant.updateMany({ where: { productId: T.shoes.id }, data: { stockQuantity: 0 } });
  r = await call('GET', `/saved-outfits/${look1.id}`, { cookie: A.cookie });
  const soldItem = so(r)?.items?.find((i) => i.slot === 'SHOES');
  check(r.status === 200 && soldItem?.issue === 'OUT_OF_STOCK' && soldItem.isAvailable === false && soldItem.variant === null, 'a sold-out product: the item is flagged OUT_OF_STOCK');
  await prisma.productVariant.updateMany({ where: { productId: T.shoes.id }, data: { stockQuantity: 20 } });

  await prisma.productVariant.update({ where: { id: T.top.variants[0].id }, data: { stockQuantity: 0 } });
  r = await call('GET', `/saved-outfits/${look1.id}`, { cookie: A.cookie });
  const swapped = so(r)?.items?.[0];
  check(swapped?.isAvailable === true && swapped.variant?.id === T.top.variants[1].id && swapped.unitPrice === 250000, 'when the saved variant sells out, another in-stock variant is chosen (M at 250,000)');
  await prisma.productVariant.update({ where: { id: T.top.variants[0].id }, data: { stockQuantity: 20 } });
  r = await call('GET', `/saved-outfits/${look1.id}`, { cookie: A.cookie });
  check(eq(so(r), look1), 'after everything is restored the detail equals the original');

  // ───────────── 6. Delete ─────────────
  console.log('\n6. Delete');
  r = await call('DELETE', `/saved-outfits/${dressLook.id}`, { cookie: B.cookie });
  check(r.status === 404 && errCode(r) === 'SAVED_OUTFIT_NOT_FOUND', 'another customer cannot delete it (404)');
  check((await prisma.savedOutfit.findUnique({ where: { id: dressLook.id } })) !== null, 'and the outfit still exists');
  r = await call('DELETE', '/saved-outfits/999999999', { cookie: A.cookie });
  check(r.status === 404, 'deleting an unknown id returns 404');
  r = await call('DELETE', '/saved-outfits/abc', { cookie: A.cookie });
  check(r.status === 400, 'deleting with a non-numeric id returns 400');
  r = await call('DELETE', `/saved-outfits/${dressLook.id}`, { cookie: A.cookie });
  check(r.status === 200 && r.json?.success === true && r.json.data === null, 'the owner can delete it (200, data null)');
  check((await prisma.savedOutfit.findUnique({ where: { id: dressLook.id } })) === null && (await prisma.savedOutfitItem.count({ where: { savedOutfitId: dressLook.id } })) === 0, 'the outfit and its item rows are gone');
  check((await prisma.product.count({ where: { id: { in: [T.dress.id, T.shoes.id] } } })) === 2 && (await prisma.productVariant.count({ where: { productId: { in: [T.dress.id, T.shoes.id] } } })) === 2, 'the related products and variants are untouched');
  r = await call('DELETE', `/saved-outfits/${dressLook.id}`, { cookie: A.cookie });
  check(r.status === 404, 'deleting it again returns 404');
  r = await call('GET', '/saved-outfits', { cookie: A.cookie });
  check(eq(r.json?.data?.map((o) => o.id), [fullLook.id, look1.id]), 'the list no longer contains it');

  // ───────────── 7. Limit ─────────────
  console.log('\n7. At most 50 saved outfits per customer');
  await prisma.savedOutfit.createMany({ data: Array.from({ length: 50 }, (_, i) => ({ userId: C.id, name: `bulk ${i}`, budget: 1000000 })) });
  r = await create(validBody(), C.cookie);
  check(r.status === 409 && errCode(r) === 'SAVED_OUTFIT_LIMIT', 'the 51st outfit is refused (409 SAVED_OUTFIT_LIMIT)');
  const oldest = await prisma.savedOutfit.findFirst({ where: { userId: C.id }, orderBy: { id: 'asc' } });
  r = await call('DELETE', `/saved-outfits/${oldest.id}`, { cookie: C.cookie });
  r = await create(validBody(), C.cookie);
  check(r.status === 201, 'after deleting one, saving works again');

  // ───────────── 8. Nothing else changed ─────────────
  console.log('\n8. Saving never changes stock');
  check((await stockSnapshot()) === stockBefore, 'the stock of every test variant is exactly as before');
  check((await prisma.cartItem.count({ where: { cart: { userId: { in: [A.id, B.id, C.id] } } } })) === 0, 'no cart item was created');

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
    await cleanup().catch((error) => console.error('Cleanup failed (re-run the test to retry):', error));
    await prisma.$disconnect();
    if (failures > 0) process.exitCode = 1;
  });