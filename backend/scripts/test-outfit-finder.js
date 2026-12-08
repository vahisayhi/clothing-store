// backend/scripts/test-outfit-finder.js
// Run (with the server running in another terminal): npm run test:outfit-finder
// Uses ONLY its own temporary users, style and products (prefixes "test.outfit.f." and "zz-outfit-test-f-").
// Seed products, demo users and demo outfits are never modified.

import { prisma } from '../src/prisma/client.js';

const BASE = process.env.BASE_URL ?? 'http://localhost:5000/api';
const stamp = Date.now();
const PREFIX = 'zz-outfit-test-f-';
const PW = 'Test@12345';
const slugOf = (key) => `${PREFIX}${stamp}-${key}`;
const keyOf = (slug) => slug.replace(`${PREFIX}${stamp}-`, '');
const mail = (label) => `test.outfit.f.${label}.${stamp}@example.com`;

let failures = 0;
const pass = (message) => console.log(`  PASS  ${message}`);
const fail = (message) => {
  failures++;
  console.log(`  FAIL  ${message}`);
};
const check = (condition, message) => (condition ? pass(message) : fail(message));
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const sameSet = (a, b) => eq([...a].sort(), [...b].sort());

async function call(method, path, { body, rawBody, cookie } = {}) {
  const hasBody = body !== undefined || rawBody !== undefined;
  const response = await fetch(`${BASE}${path}`, {
    method,
    headers: { ...(hasBody ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}) },
    body: rawBody ?? (body !== undefined ? JSON.stringify(body) : undefined),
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
const field0 = (r) => r.json?.error?.details?.[0]?.field;

async function cleanup() {
  await prisma.user.deleteMany({ where: { email: { startsWith: 'test.outfit.f.' } } });
  await prisma.product.deleteMany({ where: { slug: { startsWith: PREFIX } } }); // variants cascade
  await prisma.style.deleteMany({ where: { slug: { startsWith: PREFIX } } });
}

// Independent check of outfits against the DATABASE (not against the API's own numbers)
async function audit(outfits, budget) {
  const problems = [];
  for (const [n, o] of outfits.entries()) {
    const slots = o.items.map((i) => i.slot);
    const has = (s) => slots.includes(s);
    const shapeOk =
      new Set(slots).size === slots.length &&
      ((has('TOP') && has('BOTTOM') && has('SHOES') && !has('FULL_BODY')) || (has('FULL_BODY') && has('SHOES') && !has('TOP') && !has('BOTTOM')));
    if (!shapeOk) problems.push(`outfit ${n}: invalid structure (${slots.join(',')})`);
    const pids = o.items.map((i) => i.product.id);
    if (new Set(pids).size !== pids.length) problems.push(`outfit ${n}: duplicate product`);

    const rows = await prisma.productVariant.findMany({
      where: { id: { in: o.items.map((i) => i.variant.id) } },
      include: { product: { include: { category: true } } },
    });
    let total = 0;
    for (const item of o.items) {
      const row = rows.find((r) => r.id === item.variant.id);
      if (!row) {
        problems.push(`outfit ${n}: variant ${item.variant.id} not found`);
        continue;
      }
      if (row.productId !== item.product.id) problems.push(`outfit ${n}: variant does not belong to its product`);
      if (!row.isActive || !row.product.isActive || row.stockQuantity <= 0) problems.push(`outfit ${n}: unavailable item ${row.sku}`);
      if (row.product.category.outfitSlot !== item.slot) problems.push(`outfit ${n}: wrong slot for ${row.sku}`);
      const price = Number(row.priceOverride ?? row.product.basePrice);
      if (price !== item.unitPrice) problems.push(`outfit ${n}: price of ${row.sku} is ${item.unitPrice}, database says ${price}`);
      total += price;
    }
    if (total !== o.totalPrice) problems.push(`outfit ${n}: total ${o.totalPrice} != database sum ${total}`);
    if (o.totalPrice > budget) problems.push(`outfit ${n}: total ${o.totalPrice} exceeds the budget ${budget}`);
    if (o.remainingBudget !== budget - o.totalPrice) problems.push(`outfit ${n}: wrong remainingBudget`);
  }
  if (problems.length > 0) console.log(`        ${problems.join('\n        ')}`);
  return problems.length === 0;
}

async function main() {
  console.log(`Testing ${BASE}\n`);
  await cleanup();

  // ───────────── Setup ─────────────
  const cat = {};
  for (const slot of ['TOP', 'BOTTOM', 'OUTERWEAR', 'FULL_BODY', 'SHOES', 'ACCESSORY']) {
    cat[slot] = await prisma.category.findFirstOrThrow({ where: { outfitSlot: slot }, orderBy: { id: 'asc' } });
  }
  const styleA = await prisma.style.create({ data: { name: `ZZ Test Style A ${stamp}`, slug: `${PREFIX}${stamp}-a` } });
  const styleB = await prisma.style.create({ data: { name: `ZZ Test Style B ${stamp}`, slug: `${PREFIX}${stamp}-b` } });

  async function makeProduct(d) {
    return prisma.product.create({
      data: {
        name: `ZZ Outfit Test ${d.key} ${stamp}`,
        slug: slugOf(d.key),
        description: 'Temporary product created by test-outfit-finder.js',
        basePrice: d.price,
        categoryId: cat[d.slot].id,
        season: d.season ?? 'ALL_SEASON',
        audience: d.aud ?? 'UNISEX',
        occasions: d.occ ?? ['EVERYDAY'],
        isActive: d.active ?? true,
        styles: { create: d.styles.map((s) => ({ styleId: s.id })) },
        images: { create: [{ url: `/placeholders/test-${d.key}.svg`, isPrimary: true }] },
        variants: {
          create: d.variants.map((v, i) => ({
            sku: `ZZOF-${stamp}-${d.key}-${i}`,
            size: v.size,
            colorName: 'Black', // a neutral color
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
    { key: 'topA', slot: 'TOP', price: 300000, styles: [styleA], occ: ['WORK', 'EVERYDAY'], variants: [{ size: 'S' }, { size: 'L', stock: 0 }] },
    { key: 'topB', slot: 'TOP', price: 100000, styles: [styleB], occ: ['SCHOOL'], season: 'SPRING_SUMMER', variants: [{ size: 'S' }] },
    { key: 'topOv', slot: 'TOP', price: 200000, styles: [styleA], occ: ['WORK'], variants: [{ size: 'S' }, { size: 'M', override: 150000 }, { size: 'XL', override: 10000, active: false }] },
    { key: 'topHigh', slot: 'TOP', price: 100000, styles: [styleA], occ: ['EVERYDAY'], season: 'FALL_WINTER', variants: [{ size: 'S', override: 250000 }] },
    { key: 'topSold', slot: 'TOP', price: 120000, styles: [styleA], variants: [{ size: 'S', stock: 0 }] },
    { key: 'topOff', slot: 'TOP', price: 110000, styles: [styleA], active: false, variants: [{ size: 'S' }] },
    { key: 'bottomA', slot: 'BOTTOM', price: 400000, styles: [styleA], occ: ['WORK'], variants: [{ size: '30' }] },
    { key: 'bottomB', slot: 'BOTTOM', price: 150000, styles: [styleB], variants: [{ size: '30' }] },
    { key: 'shoesA', slot: 'SHOES', price: 500000, styles: [styleA], variants: [{ size: '40' }] },
    { key: 'shoesB', slot: 'SHOES', price: 200000, styles: [styleB], variants: [{ size: '40' }] },
    { key: 'outerA', slot: 'OUTERWEAR', price: 600000, styles: [styleA], variants: [{ size: 'M' }] },
    { key: 'accA', slot: 'ACCESSORY', price: 100000, styles: [styleA], variants: [{ size: 'One Size' }] },
    { key: 'dressA', slot: 'FULL_BODY', price: 700000, styles: [styleA], aud: 'WOMEN', occ: ['PARTY'], variants: [{ size: 'M' }] },
  ];
  const T = {};
  for (const d of defs) T[d.key] = await makeProduct(d);
  const item = (key, i = 0) => ({ productId: T[key].id, variantId: T[key].variants[i].id });

  async function makeUser(label) {
    const r = await call('POST', '/auth/register', { body: { email: mail(label), password: PW, fullName: `Outfit Tester ${label}` } });
    return { cookie: cookieFrom(r.setCookie), id: r.json?.data?.user?.id };
  }
  const A = await makeUser('a');
  let r = await call('POST', '/auth/login', { body: { email: 'admin@example.com', password: 'Admin@12345' } });
  const adminCookie = cookieFrom(r.setCookie);

  const others = await prisma.product.findMany({ where: { NOT: { slug: { startsWith: PREFIX } } }, select: { id: true } });
  const ISOLATE = others.map((o) => o.id);
  check(Boolean(A.cookie && A.id) && Boolean(adminCookie), `setup: temporary customer, style, ${defs.length} products created; admin can log in (login only)`);
  check(ISOLATE.length <= 200, `setup: ${ISOLATE.length} other products are excluded from the results to keep the tests exact (limit 200)`);
  if (!A.cookie || !adminCookie || ISOLATE.length > 200) throw new Error('Setup failed, cannot continue.');

  const testVariantIds = Object.values(T).flatMap((p) => p.variants.map((v) => v.id));
  const stockSnapshot = async () =>
    JSON.stringify(await prisma.productVariant.findMany({ where: { id: { in: testVariantIds } }, orderBy: { id: 'asc' }, select: { id: true, stockQuantity: true } }));
  const stockBefore = await stockSnapshot();

  const recRaw = (body, cookie = A.cookie) => call('POST', '/outfit-finder/recommend', { cookie, body });
  const rec = (extra = {}) => recRaw({ budget: 5000000, excludeProductIds: ISOLATE, ...extra });
  const baseItems = () => [item('topA'), item('bottomA'), item('shoesA')];
  const repRaw = (body, cookie = A.cookie) => call('POST', '/outfit-finder/replace', { cookie, body });
  const rep = (extra = {}) =>
    repRaw({ budget: 1500000, items: baseItems(), slotToReplace: 'TOP', styleId: styleA.id, excludeProductIds: ISOLATE, ...extra });
  const keys = (r) => (r.json?.data?.products ?? []).map((p) => keyOf(p.product.slug));
  const outfitKeys = (o) => o.items.map((i) => keyOf(i.product.slug));

  // ───────────── 1. Authentication ─────────────
  console.log('\n1. Authentication and role');
  const guestBody = { budget: 5000000 };
  const repBody = { budget: 1500000, items: baseItems(), slotToReplace: 'TOP' };
  r = await call('POST', '/outfit-finder/recommend', { body: guestBody });
  check(r.status === 401, 'a guest cannot call recommend (401)');
  r = await call('POST', '/outfit-finder/replace', { body: repBody });
  check(r.status === 401, 'a guest cannot call replace (401)');
  r = await call('POST', '/outfit-finder/recommend', { body: guestBody, cookie: adminCookie });
  check(r.status === 403 && errCode(r) === 'FORBIDDEN', 'ADMIN cannot call recommend (403 FORBIDDEN)');
  r = await call('POST', '/outfit-finder/replace', { body: repBody, cookie: adminCookie });
  check(r.status === 403 && errCode(r) === 'FORBIDDEN', 'ADMIN cannot call replace (403 FORBIDDEN)');
  r = await rec();
  check(r.status === 200 && r.json?.success === true, 'a CUSTOMER can call recommend (200)');
  r = await rep();
  check(r.status === 200 && r.json?.success === true, 'a CUSTOMER can call replace (200)');

  // ───────────── 2. Recommend: validation ─────────────
  console.log('\n2. Recommend: input validation');
  const tooMany = Array.from({ length: 201 }, (_, i) => i + 1);
  const badRec = [
    ['a missing budget', {}, 'budget'],
    ['a zero budget', { budget: 0 }, 'budget'],
    ['a negative budget', { budget: -5 }, 'budget'],
    ['a fractional budget', { budget: 1.5 }, 'budget'],
    ['a non-numeric budget', { budget: 'abc' }, 'budget'],
    ['a null budget', { budget: null }, 'budget'],
    ['a huge budget', { budget: 100000001 }, 'budget'],
    ['an unsupported need', { budget: 1000000, need: 'HAT' }, 'need'],
    ['a zero styleId', { budget: 1000000, styleId: 0 }, 'styleId'],
    ['a non-numeric styleId', { budget: 1000000, styleId: 'abc' }, 'styleId'],
    ['a fractional styleId', { budget: 1000000, styleId: 1.5 }, 'styleId'],
    ['an invalid occasion', { budget: 1000000, occasion: 'BEACH' }, 'occasion'],
    ['an invalid season', { budget: 1000000, season: 'WINTER' }, 'season'],
    ['an invalid audience', { budget: 1000000, audience: 'KIDS' }, 'audience'],
    ['an unsupported extras slot', { budget: 1000000, extras: ['SHOES'] }, 'extras.0'],
    ['extras that is not a list', { budget: 1000000, extras: 'ACCESSORY' }, 'extras'],
    ['limit 0', { budget: 1000000, limit: 0 }, 'limit'],
    ['limit 13', { budget: 1000000, limit: 13 }, 'limit'],
    ['excludeProductIds that is not a list', { budget: 1000000, excludeProductIds: 'x' }, 'excludeProductIds'],
    ['an invalid id in excludeProductIds', { budget: 1000000, excludeProductIds: [0] }, 'excludeProductIds.0'],
    ['more than 200 excluded ids', { budget: 1000000, excludeProductIds: tooMany }, 'excludeProductIds'],
  ];
  for (const [label, body, field] of badRec) {
    r = await recRaw(body);
    check(r.status === 400 && errCode(r) === 'VALIDATION_ERROR' && field0(r) === field, `${label} -> 400 VALIDATION_ERROR (${field})`);
  }
  r = await recRaw({ budget: 1000000, styleId: 2000000000 });
  check(r.status === 400 && errCode(r) === 'STYLE_NOT_FOUND', 'a styleId that does not exist -> 400 STYLE_NOT_FOUND');
  r = await call('POST', '/outfit-finder/recommend', { cookie: A.cookie, rawBody: '{ nope' });
  check(r.status === 400 && errCode(r) === 'INVALID_JSON', 'malformed JSON -> 400 INVALID_JSON');
  r = await rec({ budget: '5000000' });
  check(r.status === 200, 'a budget sent as a digit string is accepted');

  // ───────────── 3. Single category ─────────────
  console.log('\n3. Single category (need = TOP / BOTTOM / SHOES ...)');
  r = await rec({ need: 'TOP', styleId: styleA.id });
  const d = r.json?.data;
  check(r.status === 200 && d?.need === 'TOP' && Array.isArray(d?.products) && d.reason === null && d.message === null, 'need=TOP returns a products list');
  check(eq(keys(r), ['topOv', 'topHigh', 'topA', 'topB']), 'style A first, ties by lower price: [topOv 150k, topHigh 250k, topA 300k], then topB (no style match)');
  check(!keys(r).includes('topSold') && !keys(r).includes('topOff'), 'a fully sold-out product and an inactive product are excluded');
  check(d?.products?.every((p) => p.slot === 'TOP'), 'every result is in the requested slot');
  check(d?.products?.slice(0, 3).every((p) => p.matchesStyle === true) && d.products[3].matchesStyle === false, 'matchesStyle is true for style A pieces and false for topB');
  check(d?.products?.[0]?.rank === 1 && d.products[0].reasons.some((x) => x.includes('Matches the ZZ Test Style A')), 'each product carries rank and reasons');
  check(d?.filters?.styleId === styleA.id && d.filters.style === styleA.name, 'the response echoes the applied filters');
  const byKey = Object.fromEntries((d?.products ?? []).map((p) => [keyOf(p.product.slug), p]));
  check(byKey.topOv?.price === 150000, 'priceOverride is used (topOv: 150,000, not the base price 200,000)');
  check(byKey.topHigh?.price === 250000, 'an override above the base price is used too (topHigh: 250,000, not 100,000)');
  check(byKey.topA?.price === 300000, 'basePrice is used when priceOverride is null (topA: 300,000)');
  check(eq(byKey.topOv?.variants?.map((v) => v.id), [T.topOv.variants[0].id, T.topOv.variants[1].id]), 'an inactive variant is never listed (topOv: S and M only, not the cheap inactive XL)');
  check(eq(byKey.topOv?.variants?.map((v) => v.price), [200000, 150000]), 'variant prices are effective prices (S 200,000 / M 150,000)');
  check(eq(byKey.topA?.variants?.map((v) => v.id), [T.topA.variants[0].id]), 'a sold-out variant is never listed (topA: S only)');
  check(!/"price":"/.test(r.text) && typeof d?.products?.[0]?.price === 'number', 'Decimal prices are JSON numbers');
  check(!/passwordHash|isActive|userId|basePrice|priceOverride|updatedAt/.test(r.text), 'no internal fields are exposed');

  const variantRows = await prisma.productVariant.findMany({ where: { id: { in: (d?.products ?? []).flatMap((p) => p.variants.map((v) => v.id)) } }, include: { product: true } });
  check(
    variantRows.length > 0 && variantRows.every((v) => v.isActive && v.product.isActive && v.stockQuantity > 0) &&
      d.products.every((p) => p.variants.every((v) => v.price === Number(variantRows.find((x) => x.id === v.id).priceOverride ?? variantRows.find((x) => x.id === v.id).product.basePrice))),
    'database check: every listed variant is active, in stock, and priced as priceOverride ?? basePrice',
  );

  r = await rec({ need: 'TOP', styleId: styleB.id });
  check(eq(keys(r), ['topB', 'topOv', 'topHigh', 'topA']), 'switching the style to B re-ranks: topB first');
  r = await rec({ need: 'TOP' });
  check(eq(keys(r), ['topB', 'topOv', 'topHigh', 'topA']) && r.json.data.products.every((p) => p.matchesStyle === null), 'no style: equal scores, cheapest first; matchesStyle is null');
  r = await rec({ need: 'TOP', budget: 160000 });
  check(eq(keys(r), ['topB', 'topOv']), 'budget 160,000 keeps only topB (100k) and topOv (cheapest variant 150k)');
  check(eq(r.json?.data?.products?.[1]?.variants?.map((v) => v.id), [T.topOv.variants[1].id]), 'only variants within the budget are listed (topOv: M, not the 200k S)');
  r = await rec({ need: 'SHOES', budget: 300000 });
  check(eq(keys(r), ['shoesB']), 'need=SHOES with budget 300,000 returns only shoesB');
  r = await rec({ need: 'BOTTOM' });
  check(sameSet(keys(r), ['bottomA', 'bottomB']), 'need=BOTTOM returns the bottoms');
  r = await rec({ need: 'TOP', limit: 2 });
  check(r.json?.data?.products?.length === 2, 'limit=2 returns 2 products');
  r = await rec({ need: 'TOP', excludeProductIds: [...ISOLATE, T.topB.id] });
  check(!keys(r).includes('topB') && keys(r).length === 3, 'excludeProductIds removes a product (refresh)');
  r = await rec({ need: 'TOP', occasion: 'WORK' });
  check(sameSet(keys(r), ['topA', 'topOv']), 'occasion=WORK keeps only products listing WORK (topA, topOv)');
  r = await rec({ need: 'TOP', season: 'SPRING_SUMMER' });
  check(sameSet(keys(r), ['topA', 'topB', 'topOv']), 'season=SPRING_SUMMER keeps spring/summer and all-season products (not the fall/winter topHigh)');
  r = await rec({ need: 'FULL_BODY', audience: 'WOMEN' });
  check(eq(keys(r), ['dressA']), 'audience=WOMEN includes the women\'s dress');
  r = await rec({ need: 'FULL_BODY', audience: 'MEN' });
  check(r.status === 200 && eq(r.json?.data?.products, []) && r.json.data.reason === 'NO_MATCH' && typeof r.json.data.message === 'string', 'audience=MEN excludes it: an empty result with reason NO_MATCH and a message (not an error)');
  r = await rec({ need: 'TOP', budget: 50000 });
  check(r.status === 200 && eq(r.json?.data?.products, []) && r.json.data.reason === 'BUDGET_TOO_LOW' && r.json.data.suggestedMinimumBudget === 100000, 'a budget below every product -> BUDGET_TOO_LOW, suggestedMinimumBudget 100,000');

  // ───────────── 4. Complete outfits ─────────────
  console.log('\n4. Complete outfits');
  r = await rec({ styleId: styleA.id });
  let outfits = r.json?.data?.outfits ?? [];
  check(r.status === 200 && r.json?.data?.need === 'OUTFIT' && outfits.length >= 2 && outfits.length <= 5, `default need is OUTFIT; ${outfits.length} outfits returned (limit 5)`);
  check(await audit(outfits, 5000000), 'database audit: valid structure, no duplicate product, available variants, correct slots/prices, totals and budget');
  check(outfits.every((o, i) => o.rank === i + 1 && o.itemCount === o.items.length && Array.isArray(o.reasons) && o.reasons.length > 0 && Array.isArray(o.missingExtras)), 'each outfit has rank, itemCount, reasons and missingExtras');
  check(outfits.every((o, i) => i === 0 || outfits[i - 1].score >= o.score), 'outfits are sorted by score (best first)');
  check(outfits[0]?.items.every((i) => i.matchesStyle === true), 'with style A requested, the best outfit consists only of style A pieces');
  check(outfits[0]?.reasons.some((x) => x.startsWith('Every piece matches')), 'and its reasons say so');
  check(outfits[0]?.items.every((i) => i.product.slug.startsWith(PREFIX) && i.product.image), 'items include product id, slug, image, variant, slot and unit price');
  const orderOk = outfits.every((o) => eq(o.items.map((i) => i.slot), o.items.map((i) => i.slot).sort((a, b) => ['TOP', 'BOTTOM', 'FULL_BODY', 'OUTERWEAR', 'SHOES', 'ACCESSORY'].indexOf(a) - ['TOP', 'BOTTOM', 'FULL_BODY', 'OUTERWEAR', 'SHOES', 'ACCESSORY'].indexOf(b))));
  check(orderOk, 'items are listed in a fixed slot order (top, bottom, ..., shoes)');
  let shareOk = true;
  for (let i = 0; i < outfits.length; i++) {
    for (let j = i + 1; j < outfits.length; j++) {
      const shared = outfits[i].items.filter((x) => outfits[j].items.some((y) => y.product.id === x.product.id)).length;
      if (shared > 1) shareOk = false;
    }
  }
  check(shareOk, 'no two outfits share more than one product (no near-duplicates)');

  const first = r.json;
  const again = await rec({ styleId: styleA.id });
  check(eq(again.json, first), 'the same request returns the identical response (deterministic)');
  const noisy = await rec({ styleId: styleA.id, userId: 1, unitPrice: 1, price: 1, totalPrice: 1, items: [{ variantId: 1 }], stockQuantity: 999 });
  check(eq(noisy.json, first), 'unexpected fields (userId, prices, totals, stock) are ignored');

  r = await rec({ styleId: styleB.id });
  const bFirst = r.json?.data?.outfits?.[0];
  check(sameSet(outfitKeys(bFirst), ['topB', 'bottomB', 'shoesB']) && bFirst.items.every((i) => i.matchesStyle), 'with style B requested, the best outfit is the all-B outfit: the style changes the ranking');
  check(!eq(outfitKeys(bFirst), outfitKeys(outfits[0])), 'and it differs from the best style A outfit');

  r = await rec({ budget: 450000 });
  check(r.status === 200 && r.json?.data?.outfits?.length === 1 && sameSet(outfitKeys(r.json.data.outfits[0]), ['topB', 'bottomB', 'shoesB']), 'budget 450,000 allows exactly one outfit: the cheapest combination');
  check(r.json?.data?.outfits?.[0]?.totalPrice === 450000 && r.json.data.outfits[0].remainingBudget === 0, 'its total is 450,000 and the remaining budget is 0');
  r = await rec({ budget: 449999 });
  check(r.status === 200 && r.json?.success === true && eq(r.json.data.outfits, []) && r.json.data.reason === 'BUDGET_TOO_LOW', 'one dong less: a successful EMPTY result, never an outfit above the budget');
  check(r.json?.data?.suggestedMinimumBudget === 450000 && /450,000/.test(r.json.data.message), 'the empty result tells the person the cheapest outfit costs 450,000');
  r = await rec({ occasion: 'PARTY' });
  check(r.status === 200 && eq(r.json?.data?.outfits, []) && r.json.data.reason === 'NO_MATCH' && r.json.data.suggestedMinimumBudget === null, 'filters that leave a slot empty (only a PARTY dress exists) -> empty result, reason NO_MATCH');
  r = await rec({ occasion: 'EVERYDAY' });
  outfits = r.json?.data?.outfits ?? [];
  const everyday = await prisma.product.findMany({ where: { id: { in: outfits.flatMap((o) => o.items.map((i) => i.product.id)) } }, select: { occasions: true } });
  check(outfits.length > 0 && everyday.every((p) => p.occasions.includes('EVERYDAY')) && (await audit(outfits, 5000000)), 'occasion=EVERYDAY: every piece of every outfit lists EVERYDAY');

  r = await rec({ audience: 'MEN' });
  outfits = r.json?.data?.outfits ?? [];
  check(outfits.length > 0 && outfits.every((o) => !o.items.some((i) => i.slot === 'FULL_BODY')), 'audience=MEN: no outfit contains the women\'s dress');
  r = await rec({ audience: 'WOMEN', limit: 12 });
  outfits = r.json?.data?.outfits ?? [];
  check(outfits.some((o) => o.items.some((i) => i.slot === 'FULL_BODY')) && (await audit(outfits, 5000000)), 'audience=WOMEN: dress + shoes outfits appear and are valid');
  check(outfits.filter((o) => o.items.some((i) => i.slot === 'FULL_BODY')).every((o) => !o.items.some((i) => ['TOP', 'BOTTOM'].includes(i.slot))), 'a dress outfit never also contains a top or bottom');

  r = await rec({ extras: ['ACCESSORY', 'OUTERWEAR'], styleId: styleA.id });
  outfits = r.json?.data?.outfits ?? [];
  check(outfits.length > 0 && outfits.every((o) => ['OUTERWEAR', 'ACCESSORY'].every((s) => o.items.some((i) => i.slot === s)) && o.missingExtras.length === 0), 'extras: every outfit gets an outerwear piece and an accessory when the budget allows');
  check(await audit(outfits.map((o) => ({ ...o, items: o.items.filter((i) => ['TOP', 'BOTTOM', 'FULL_BODY', 'SHOES', 'OUTERWEAR', 'ACCESSORY'].includes(i.slot)) })), 5000000), 'outfits with extras still pass the database audit');
  r = await rec({ budget: 450000, extras: ['OUTERWEAR', 'ACCESSORY'] });
  check(r.json?.data?.outfits?.length === 1 && r.json.data.outfits[0].items.length === 3 && eq(r.json.data.outfits[0].missingExtras, ['OUTERWEAR', 'ACCESSORY']), 'extras that do not fit the budget are skipped and listed in missingExtras');

  const firstIds = first.data.outfits[0].items.map((i) => i.product.id);
  r = await rec({ styleId: styleA.id, excludeProductIds: [...ISOLATE, ...firstIds] });
  check(r.json?.data?.outfits?.every((o) => o.items.every((i) => !firstIds.includes(i.product.id))), 'refresh: excluding the products of the first outfit returns outfits without them');

  // ───────────── 5. Replace ─────────────
  console.log('\n5. Replace one item');
  const kept = [T.bottomA.variants[0].id, T.shoesA.variants[0].id];
  r = await rep();
  const rd = r.json?.data;
  check(r.status === 200 && rd?.slotToReplace === 'TOP' && rd.reason === null && rd.replaced?.productId === T.topA.id && rd.keptTotal === 900000, 'replace returns alternatives; keptTotal is 900,000 (bottom 400k + shoes 500k)');
  const altKeys = (rd?.alternatives ?? []).map((a) => keyOf(a.replacement.product.slug));
  check(eq(altKeys, ['topOv', 'topHigh', 'topB']), 'alternatives are ranked: style A pieces first, then topB; the current product (topA) is never offered');
  check(rd?.alternatives?.every((a) => eq(a.outfit.items.filter((i) => i.slot !== 'TOP').map((i) => i.variant.id), kept)), 'the other items are preserved (same products and variants) in every alternative');
  check(rd?.alternatives?.every((a) => a.outfit.items.length === 3 && a.outfit.items.some((i) => i.product.id === a.replacement.product.id && i.slot === 'TOP')), 'each alternative outfit contains the replacement in the TOP slot');
  check(rd?.alternatives?.every((a) => a.outfit.totalPrice === 900000 + a.replacement.unitPrice && a.outfit.remainingBudget === 1500000 - a.outfit.totalPrice), 'totals are recalculated: kept 900,000 + replacement price');
  check(await audit(rd?.alternatives?.map((a) => a.outfit) ?? [], 1500000), 'database audit of the alternative outfits passes');
  const ov = rd?.alternatives?.[0];
  check(ov?.replacement.variant.id === T.topOv.variants[1].id && ov.replacement.unitPrice === 150000, 'the replacement uses the cheapest ACTIVE variant (M at 150,000, not the inactive 10,000 one)');
  check(!altKeys.includes('topSold') && !altKeys.includes('topOff'), 'sold-out and inactive products are never offered');

  r = await rep({ budget: 1000000 });
  check(eq((r.json?.data?.alternatives ?? []).map((a) => keyOf(a.replacement.product.slug)), ['topB']) && r.json.data.alternatives[0].outfit.totalPrice === 1000000 && r.json.data.alternatives[0].outfit.remainingBudget === 0, 'budget 1,000,000: only the replacement that fits exactly (topB, total 1,000,000) is offered');
  r = await rep({ budget: 999999 });
  check(r.status === 200 && eq(r.json?.data?.alternatives, []) && r.json.data.reason === 'BUDGET_TOO_LOW' && r.json.data.suggestedMinimumBudget === 1000000 && typeof r.json.data.message === 'string', 'budget 999,999: no alternative fits -> empty result, BUDGET_TOO_LOW, suggested 1,000,000');
  r = await rep({ budget: 5000000, items: [...baseItems(), item('outerA')], slotToReplace: 'OUTERWEAR' });
  check(r.status === 200 && eq(r.json?.data?.alternatives, []) && r.json.data.reason === 'NO_ALTERNATIVE', 'replacing the only outerwear product: empty result, NO_ALTERNATIVE (never itself)');
  r = await rep({ excludeProductIds: [...ISOLATE, T.topOv.id] });
  check(!(r.json?.data?.alternatives ?? []).some((a) => a.replacement.product.id === T.topOv.id) && r.json.data.alternatives.length === 2, 'excludeProductIds is respected by replace');
  r = await rep({ items: [item('dressA'), item('shoesA')], slotToReplace: 'SHOES', budget: 1500000 });
  check(eq((r.json?.data?.alternatives ?? []).map((a) => keyOf(a.replacement.product.slug)), ['shoesB']) && r.json.data.alternatives[0].outfit.totalPrice === 900000, 'a dress outfit works too (dress 700k + shoesB 200k = 900,000)');

  r = await rep({ items: [item('topSold'), item('bottomA'), item('shoesA')], slotToReplace: 'TOP' });
  const soldKeys = (r.json?.data?.alternatives ?? []).map((a) => keyOf(a.replacement.product.slug));
  check(r.status === 200 && soldKeys.length > 0 && !soldKeys.includes('topSold') && !soldKeys.includes('topOff'), 'the item being replaced MAY be sold out (that is why it is replaced)');
  r = await rep({ items: [item('topSold'), item('bottomA'), item('shoesA')], slotToReplace: 'BOTTOM' });
  check(r.status === 409 && errCode(r) === 'OUT_OF_STOCK' && field0(r) === 'items.0.variantId', 'a KEPT sold-out item -> 409 OUT_OF_STOCK, pointing at it');
  r = await rep({ items: [item('topOff'), item('bottomA'), item('shoesA')], slotToReplace: 'BOTTOM' });
  check(r.status === 400 && errCode(r) === 'VARIANT_UNAVAILABLE', 'a kept item of an inactive product -> 400 VARIANT_UNAVAILABLE');
  r = await rep({ items: [item('topOv', 2), item('bottomA'), item('shoesA')], slotToReplace: 'BOTTOM' });
  check(r.status === 400 && errCode(r) === 'VARIANT_UNAVAILABLE', 'a kept inactive variant -> 400 VARIANT_UNAVAILABLE');
  r = await rep({ items: [{ productId: T.topA.id, variantId: T.topB.variants[0].id }, item('bottomA'), item('shoesA')] });
  check(r.status === 400 && errCode(r) === 'VARIANT_PRODUCT_MISMATCH' && field0(r) === 'items.0.variantId', 'a variant that belongs to another product -> 400 VARIANT_PRODUCT_MISMATCH');
  r = await rep({ items: [{ productId: T.topA.id, variantId: 2000000000 }, item('bottomA'), item('shoesA')] });
  check(r.status === 400 && errCode(r) === 'VARIANT_UNAVAILABLE', 'a variant id that does not exist -> 400 VARIANT_UNAVAILABLE');
  r = await rep({ slotToReplace: 'ACCESSORY' });
  check(r.status === 400 && errCode(r) === 'SLOT_NOT_IN_OUTFIT', 'a slot that the outfit does not have -> 400 SLOT_NOT_IN_OUTFIT');
  r = await rep({ items: [item('topA'), item('bottomA')] });
  check(r.status === 400 && errCode(r) === 'INVALID_OUTFIT', 'an outfit without shoes -> 400 INVALID_OUTFIT');
  r = await rep({ items: [item('topA'), item('topB'), item('shoesA')] });
  check(r.status === 400 && errCode(r) === 'INVALID_OUTFIT', 'two items in the same slot -> 400 INVALID_OUTFIT');
  r = await rep({ items: [item('topA'), item('dressA'), item('shoesA')] });
  check(r.status === 400 && errCode(r) === 'INVALID_OUTFIT', 'a top together with a dress -> 400 INVALID_OUTFIT');

  const badRep = [
    ['a missing budget', { items: baseItems(), slotToReplace: 'TOP' }, 'budget'],
    ['a zero budget', { budget: 0, items: baseItems(), slotToReplace: 'TOP' }, 'budget'],
    ['an unsupported slot', { budget: 1500000, items: baseItems(), slotToReplace: 'HAT' }, 'slotToReplace'],
    ['a missing slotToReplace', { budget: 1500000, items: baseItems() }, 'slotToReplace'],
    ['missing items', { budget: 1500000, slotToReplace: 'TOP' }, 'items'],
    ['items that is not a list', { budget: 1500000, items: 'abc', slotToReplace: 'TOP' }, 'items'],
    ['a single item', { budget: 1500000, items: [item('topA')], slotToReplace: 'TOP' }, 'items'],
    ['six items', { budget: 1500000, items: [...baseItems(), item('outerA'), item('accA'), item('topB')], slotToReplace: 'TOP' }, 'items'],
    ['a productId of 0', { budget: 1500000, items: [{ productId: 0, variantId: 1 }, item('bottomA'), item('shoesA')], slotToReplace: 'TOP' }, 'items.0.productId'],
    ['a non-numeric variantId', { budget: 1500000, items: [{ productId: 1, variantId: 'abc' }, item('bottomA'), item('shoesA')], slotToReplace: 'TOP' }, 'items.0.variantId'],
  ];
  for (const [label, body, field] of badRep) {
    r = await repRaw(body);
    check(r.status === 400 && errCode(r) === 'VALIDATION_ERROR' && field0(r) === field, `${label} -> 400 VALIDATION_ERROR (${field})`);
  }
  r = await rep();
  const clean = r.json;
  r = await rep({
    userId: 1, totalPrice: 1, price: 1,
    items: [{ ...item('topA'), unitPrice: 1, price: 1 }, { ...item('bottomA'), unitPrice: 1 }, { ...item('shoesA'), unitPrice: 1 }],
  });
  check(eq(r.json, clean), 'client-supplied prices and totals are ignored (identical response)');
  r = await call('POST', '/outfit-finder/replace', { cookie: A.cookie, rawBody: '{ nope' });
  check(r.status === 400 && errCode(r) === 'INVALID_JSON', 'malformed JSON -> 400 INVALID_JSON');

  // ───────────── 6. Nothing changed ─────────────
  console.log('\n6. Recommendations never change stock');
  check((await stockSnapshot()) === stockBefore, 'the stock of every test variant is exactly as before all these requests');
  check((await prisma.savedOutfit.count({ where: { userId: A.id } })) === 0, 'nothing was saved: recommendations are stateless');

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