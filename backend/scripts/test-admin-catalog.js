// Run (server running in another terminal): npm run test:admin-catalog
// Covers categories and styles. Uses ONLY its own records (users "test.acat.", everything else "zz-acat-").
// Seed categories and styles are never modified (conflict tests are REJECTED before any write).
import { createKit, eq, errCode, field0, GHOST, prisma, sameKeys } from './lib/testkit.js';
import { registerVerified } from './lib/session.js';
const kit = createKit();
const { check, section, call } = kit;
const stamp = Date.now();
const P = 'zz-acat-';
const mail = (label) => `test.acat.${label}.${stamp}@example.com`;
const CAT_KEYS = ['id', 'name', 'slug', 'description', 'imageUrl', 'outfitSlot', 'createdAt', 'updatedAt', 'productCount', 'activeProductCount'];
const STYLE_KEYS = ['id', 'name', 'slug', 'description', 'createdAt', 'updatedAt', 'productCount', 'savedOutfitCount'];

async function cleanup() {
  await prisma.savedOutfit.deleteMany({ where: { user: { email: { startsWith: 'test.acat.' } } } });
  await prisma.product.deleteMany({ where: { slug: { startsWith: P } } });
  await prisma.category.deleteMany({ where: { slug: { startsWith: P } } });
  await prisma.style.deleteMany({ where: { slug: { startsWith: P } } });
  await prisma.user.deleteMany({ where: { email: { startsWith: 'test.acat.' } } });
}

async function main() {
  const admin = await kit.makeAdmin(mail('admin'), 'Acat Admin');
  const cust = await kit.makeCustomer(mail('cust'), 'Acat Customer');
  const api = (method, path, body) => call(method, path, { body, cookie: admin.cookie });
  const rejected = async (label, method, path, body, status, code, field) => {
    const r = await api(method, path, body);
    check(r.status === status && errCode(r) === code && (field === undefined || field0(r) === field), `${label} -> ${status} ${code}${field ? ` (${field})` : ''}`);
    return r;
  };
  const seedCats = await prisma.category.findMany({ where: { NOT: { slug: { startsWith: P } } }, orderBy: { id: 'asc' }, select: { id: true, name: true, slug: true, outfitSlot: true } });
  const seedStyles = await prisma.style.findMany({ where: { NOT: { slug: { startsWith: P } } }, orderBy: { id: 'asc' }, select: { id: true, name: true, slug: true } });
  const baseCategory = seedCats[0];

  section('1. Authorization (non-existent ids)');
  await kit.checkGuards([
    ['GET', '/admin/categories'], ['POST', '/admin/categories', {}], ['PATCH', `/admin/categories/${GHOST}`, { name: 'xx' }], ['DELETE', `/admin/categories/${GHOST}`],
    ['GET', '/admin/styles'], ['POST', '/admin/styles', {}], ['PATCH', `/admin/styles/${GHOST}`, { name: 'xx' }], ['DELETE', `/admin/styles/${GHOST}`],
  ], cust.cookie);

  // ───────────── Categories ─────────────
  section('2. Categories: list and create');
  let r = await api('GET', '/admin/categories');
  const expected = await prisma.category.findMany({ orderBy: [{ name: 'asc' }, { id: 'asc' }], select: { id: true } });
  check(r.status === 200 && r.json.data.length >= 13 && r.json.data.every((c) => sameKeys(c, CAT_KEYS)), 'GET /admin/categories lists every category with counts');
  check(eq(r.json.data.map((c) => c.id), expected.map((c) => c.id)), 'the order is stable (name, then id)');
  const withProducts = r.json.data.find((c) => c.id === baseCategory.id);
  check(withProducts.productCount === (await prisma.product.count({ where: { categoryId: baseCategory.id } })) && withProducts.activeProductCount === (await prisma.product.count({ where: { categoryId: baseCategory.id, isActive: true } })), 'productCount counts all products, activeProductCount only active ones');

  const catBody = { name: `ZZ Acat Cat ${stamp}`, description: '  Test category  ', imageUrl: '/placeholders/zz.svg', outfitSlot: 'ACCESSORY', id: 1, createdAt: '2000-01-01' };
  r = await api('POST', '/admin/categories', catBody);
  const c1 = r.json?.data?.category;
  check(r.status === 201 && sameKeys(c1, CAT_KEYS) && c1.slug === `${P}cat-${stamp}` && c1.description === 'Test category' && c1.outfitSlot === 'ACCESSORY' && c1.id !== 1 && c1.productCount === 0, 'a category is created: slug generated, text trimmed, client id ignored');
  r = await call('GET', '/categories');
  check(r.json?.data?.some((c) => c.slug === c1.slug), 'the PUBLIC category list shows it');
  await rejected('a duplicate name', 'POST', '/admin/categories', { ...catBody, slug: `${P}other-${stamp}` }, 409, 'NAME_TAKEN', 'name');
  await rejected('a duplicate slug', 'POST', '/admin/categories', { ...catBody, name: `ZZ Acat Other ${stamp}`, slug: c1.slug }, 409, 'SLUG_TAKEN', 'slug');
  await rejected('the name of a seed category', 'POST', '/admin/categories', { ...catBody, name: baseCategory.name, slug: `${P}x-${stamp}` }, 409, 'NAME_TAKEN', 'name');
  const okCat = { name: `ZZ Acat Invalid ${stamp}`, outfitSlot: 'TOP' };
  const badCats = [
    ['a missing name', { ...okCat, name: undefined }, 'name'], ['a one-letter name', { ...okCat, name: 'A' }, 'name'], ['a 61-character name', { ...okCat, name: 'x'.repeat(61) }, 'name'],
    ['a symbols-only name', { ...okCat, name: '!!!' }, 'name'], ['a missing outfitSlot', { ...okCat, outfitSlot: undefined }, 'outfitSlot'], ['an unsupported outfitSlot', { ...okCat, outfitSlot: 'HAT' }, 'outfitSlot'],
    ['a javascript: image URL', { ...okCat, imageUrl: 'javascript:alert(1)' }, 'imageUrl'], ['a too-long description', { ...okCat, description: 'x'.repeat(501) }, 'description'], ['a malformed slug', { ...okCat, slug: 'Bad Slug!' }, 'slug'],
  ];
  for (const [label, body, field] of badCats) await rejected(label, 'POST', '/admin/categories', body, 400, 'VALIDATION_ERROR', field);
  check((await prisma.category.count({ where: { slug: { startsWith: P } } })) === 1, 'rejected requests created nothing');

  section('3. Categories: update');
  r = await api('PATCH', `/admin/categories/${c1.id}`, { description: null, outfitSlot: 'TOP', imageUrl: 'https://example.com/c.jpg' });
  check(r.status === 200 && r.json.data.category.description === null && r.json.data.category.outfitSlot === 'TOP' && r.json.data.category.imageUrl === 'https://example.com/c.jpg' && r.json.data.category.name === c1.name && r.json.data.category.slug === c1.slug, 'a partial update changes only the sent fields (null clears)');
  r = await api('PATCH', `/admin/categories/${c1.id}`, { imageUrl: '' });
  check(r.json?.data?.category?.imageUrl === null, 'an empty string clears the image URL');
  await rejected('renaming it to a seed category name', 'PATCH', `/admin/categories/${c1.id}`, { name: baseCategory.name }, 409, 'NAME_TAKEN', 'name');
  await rejected('giving it a seed category slug', 'PATCH', `/admin/categories/${c1.id}`, { slug: baseCategory.slug }, 409, 'SLUG_TAKEN', 'slug');
  await rejected('an empty body', 'PATCH', `/admin/categories/${c1.id}`, {}, 400, 'VALIDATION_ERROR', 'body');
  await rejected('an unknown category', 'PATCH', `/admin/categories/${GHOST}`, { name: 'Nothing here' }, 404, 'CATEGORY_NOT_FOUND');
  await rejected('a malformed id', 'PATCH', '/admin/categories/abc', { name: 'Nothing here' }, 400, 'VALIDATION_ERROR');

  section('4. Categories: delete');
  const inactive = await prisma.product.create({ data: { name: `ZZ Acat Product ${stamp}`, slug: `${P}p1-${stamp}`, basePrice: 100000, categoryId: c1.id, isActive: false } });
  r = await rejected('deleting a category that has an INACTIVE product', 'DELETE', `/admin/categories/${c1.id}`, undefined, 409, 'CATEGORY_HAS_PRODUCTS');
  check(r.json?.error?.details?.[0]?.productCount === 1 && (await prisma.category.findUnique({ where: { id: c1.id } })) !== null, '...it reports the product count and the category still exists');
  await prisma.product.delete({ where: { id: inactive.id } });
  r = await api('DELETE', `/admin/categories/${c1.id}`);
  check(r.status === 200 && r.json?.data === null && (await prisma.category.findUnique({ where: { id: c1.id } })) === null, 'an empty category is deleted');
  await rejected('deleting it again', 'DELETE', `/admin/categories/${c1.id}`, undefined, 404, 'CATEGORY_NOT_FOUND');

  // ───────────── Styles ─────────────
  section('5. Styles: list, create, update');
  r = await api('GET', '/admin/styles');
  check(r.status === 200 && r.json.data.length >= 6 && r.json.data.every((s) => sameKeys(s, STYLE_KEYS)), 'GET /admin/styles lists every style with usage counts');
  r = await api('POST', '/admin/styles', { name: `ZZ Acat Style ${stamp}`, description: ' A style ', userId: 1 });
  const s1 = r.json?.data?.style;
  check(r.status === 201 && sameKeys(s1, STYLE_KEYS) && s1.slug === `${P}style-${stamp}` && s1.description === 'A style' && s1.productCount === 0 && s1.savedOutfitCount === 0, 'a style is created');
  r = await call('GET', '/styles');
  check(r.json?.data?.some((s) => s.slug === s1.slug), 'the PUBLIC style list shows it');
  await rejected('a duplicate style name', 'POST', '/admin/styles', { name: s1.name, slug: `${P}x-${stamp}` }, 409, 'NAME_TAKEN', 'name');
  await rejected('a duplicate style slug', 'POST', '/admin/styles', { name: `ZZ Acat Other ${stamp}`, slug: s1.slug }, 409, 'SLUG_TAKEN', 'slug');
  await rejected('a seed style name', 'POST', '/admin/styles', { name: seedStyles[0].name, slug: `${P}y-${stamp}` }, 409, 'NAME_TAKEN', 'name');
  for (const [label, body, field] of [['a missing name', {}, 'name'], ['a one-letter name', { name: 'A' }, 'name'], ['a too-long description', { name: 'Valid name', description: 'x'.repeat(501) }, 'description'], ['a malformed slug', { name: 'Valid name', slug: 'Bad Slug' }, 'slug']]) {
    await rejected(label, 'POST', '/admin/styles', body, 400, 'VALIDATION_ERROR', field);
  }
  r = await api('PATCH', `/admin/styles/${s1.id}`, { description: null });
  check(r.json?.data?.style?.description === null && r.json.data.style.name === s1.name, 'a style can be updated (null clears the description)');
  await rejected('renaming it to a seed style name', 'PATCH', `/admin/styles/${s1.id}`, { name: seedStyles[0].name }, 409, 'NAME_TAKEN', 'name');
  await rejected('an empty style body', 'PATCH', `/admin/styles/${s1.id}`, {}, 400, 'VALIDATION_ERROR');
  await rejected('an unknown style', 'PATCH', `/admin/styles/${GHOST}`, { name: 'Nothing here' }, 404, 'STYLE_NOT_FOUND');

  section('6. Styles: delete (products and saved outfits block it)');
  const product = await prisma.product.create({ data: { name: `ZZ Acat Product B ${stamp}`, slug: `${P}p2-${stamp}`, basePrice: 100000, categoryId: baseCategory.id, styles: { create: [{ styleId: s1.id }] } } });
  r = await rejected('deleting a style used by a product', 'DELETE', `/admin/styles/${s1.id}`, undefined, 409, 'STYLE_IN_USE');
  check(r.json?.error?.details?.[0]?.productCount === 1 && (await prisma.productStyle.count({ where: { styleId: s1.id } })) === 1, '...it reports the product count and the link is intact');
  await prisma.productStyle.deleteMany({ where: { styleId: s1.id } });
  const saved = await prisma.savedOutfit.create({ data: { userId: cust.id, name: 'zz saved', budget: 1000000, styleId: s1.id } });
  r = await rejected('deleting a style used by a saved outfit', 'DELETE', `/admin/styles/${s1.id}`, undefined, 409, 'STYLE_IN_USE');
  check(r.json?.error?.details?.[0]?.savedOutfitCount === 1 && (await prisma.savedOutfit.findUnique({ where: { id: saved.id } }))?.styleId === s1.id, '...it reports the saved-outfit count and the saved outfit keeps its style');
  await prisma.savedOutfit.delete({ where: { id: saved.id } });
  r = await api('DELETE', `/admin/styles/${s1.id}`);
  check(r.status === 200 && (await prisma.style.findUnique({ where: { id: s1.id } })) === null, 'an unused style is deleted');
  await rejected('deleting it again', 'DELETE', `/admin/styles/${s1.id}`, undefined, 404, 'STYLE_NOT_FOUND');
  await prisma.product.delete({ where: { id: product.id } });

  section('7. Seed data untouched');
  const seedCatsAfter = await prisma.category.findMany({ where: { NOT: { slug: { startsWith: P } } }, orderBy: { id: 'asc' }, select: { id: true, name: true, slug: true, outfitSlot: true } });
  const seedStylesAfter = await prisma.style.findMany({ where: { NOT: { slug: { startsWith: P } } }, orderBy: { id: 'asc' }, select: { id: true, name: true, slug: true } });
  check(eq(seedCatsAfter, seedCats) && eq(seedStylesAfter, seedStyles), 'every seed category and style has exactly the same id, name, slug and slot as before');
}

kit.run(main, cleanup);