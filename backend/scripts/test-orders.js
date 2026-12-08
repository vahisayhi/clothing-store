// backend/scripts/test-orders.js
// Run (with the server running in another terminal): npm run test:orders
// Uses ONLY its own temporary users and product (prefixes "test.orders." and "zz-order-test-").
// Seed products, demo users and the demo cart/orders are never modified.

import { prisma } from '../src/prisma/client.js';

const BASE = process.env.BASE_URL ?? 'http://localhost:5000/api';
const stamp = Date.now();
const password = 'Test@12345';
const mail = (label) => `test.orders.${label}.${stamp}@example.com`;
const SLUG = `zz-order-test-${stamp}`;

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
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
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

const orderOf = (r) => r.json?.data?.order;
const errCode = (r) => r.json?.error?.code;

async function makeUser(label) {
  const r = await call('POST', '/auth/register', { body: { email: mail(label), password, fullName: `Order Tester ${label}` } });
  return { cookie: cookieFrom(r.setCookie), id: r.json?.data?.user?.id, email: mail(label) };
}

const validBody = (extra = {}) => ({
  receiverName: 'Test Receiver',
  receiverPhone: '0912345678',
  shippingAddress: '12 Test Street, Hanoi',
  ...extra,
});
const checkout = (cookie, extra) => call('POST', '/orders', { cookie, body: validBody(extra) });

async function addToCart(cookie, items) {
  const r = await call('POST', '/cart/items/bulk', { cookie, body: { items } });
  if (r.status !== 200) throw new Error(`setup: could not fill the cart (${r.status} ${errCode(r)})`);
}

// Raw database reads (independent of the API)
const stockOf = async (variantId) => (await prisma.productVariant.findUnique({ where: { id: variantId } })).stockQuantity;
const dbCartRows = (userId) =>
  prisma.cartItem.findMany({ where: { cart: { userId } }, select: { variantId: true, quantity: true }, orderBy: { id: 'asc' } });
const orderCount = (userId) => prisma.order.count({ where: { userId } });
const snapshot = async (userId, variantIds) =>
  JSON.stringify({ stocks: await Promise.all(variantIds.map(stockOf)), cart: await dbCartRows(userId), orders: await orderCount(userId) });

// Removes ONLY records created by this script. Orders first: Order -> User is RESTRICT.
async function cleanup() {
  await prisma.order.deleteMany({ where: { user: { email: { startsWith: 'test.orders.' } } } });
  await prisma.product.deleteMany({ where: { slug: { startsWith: 'zz-order-test-' } } });
  await prisma.user.deleteMany({ where: { email: { startsWith: 'test.orders.' } } });
}

const ORDER_KEYS = ['id', 'orderNumber', 'status', 'paymentMethod', 'receiverName', 'receiverPhone', 'shippingAddress', 'note',
  'subtotal', 'shippingFee', 'totalAmount', 'itemCount', 'canCancel', 'createdAt', 'items', 'statusHistory'];
const ITEM_KEYS = ['id', 'productName', 'productSlug', 'sku', 'size', 'colorName', 'imageUrl', 'unitPrice', 'quantity', 'subtotal'];
const LIST_KEYS = ['id', 'orderNumber', 'status', 'paymentMethod', 'itemCount', 'subtotal', 'shippingFee', 'totalAmount', 'createdAt', 'items'];

async function main() {
  console.log(`Testing ${BASE}\n`);
  await cleanup();

  // ───────────── Setup: dedicated test data ─────────────
  const category = await prisma.category.findFirstOrThrow({ orderBy: { id: 'asc' } });
  const product = await prisma.product.create({
    data: {
      name: `ZZ Order Test Product ${stamp}`,
      slug: SLUG,
      description: 'Temporary product created by test-orders.js',
      basePrice: 200000,
      categoryId: category.id,
      images: {
        create: [
          { url: '/placeholders/test-secondary.svg', sortOrder: 0, isPrimary: false },
          { url: '/placeholders/test-primary.svg', sortOrder: 1, isPrimary: true },
        ],
      },
      variants: {
        create: [
          { sku: `ZZOT-${stamp}-A`, size: 'A', colorName: 'Test Black', stockQuantity: 20 },
          { sku: `ZZOT-${stamp}-B`, size: 'B', colorName: 'Test Black', stockQuantity: 10, priceOverride: 250000 },
          { sku: `ZZOT-${stamp}-C`, size: 'C', colorName: 'Test Black', stockQuantity: 3 },
          { sku: `ZZOT-${stamp}-D`, size: 'D', colorName: 'Test Black', stockQuantity: 5 },
          { sku: `ZZOT-${stamp}-T`, size: 'T', colorName: 'Test Black', stockQuantity: 50, priceOverride: 500000 },
          { sku: `ZZOT-${stamp}-U`, size: 'U', colorName: 'Test Black', stockQuantity: 50, priceOverride: 999999 },
          { sku: `ZZOT-${stamp}-X`, size: 'X', colorName: 'Test Black', stockQuantity: 50 },
          { sku: `ZZOT-${stamp}-W`, size: 'W', colorName: 'Test Black', stockQuantity: 2 },
        ],
      },
    },
    include: { variants: true },
  });
  const V = Object.fromEntries(product.variants.map((v) => [v.size, v]));
  // For the concurrency test: the LOWER id has plenty of stock, the HIGHER id is scarce (stock 2).
  // Checkout deducts in ascending id order, so losers deduct the plentiful one first, then fail.
  const [plentiful, scarce] = [V.X, V.W].sort((a, b) => a.id - b.id);
  await prisma.productVariant.update({ where: { id: plentiful.id }, data: { stockQuantity: 50 } });
  await prisma.productVariant.update({ where: { id: scarce.id }, data: { stockQuantity: 2 } });

  const A = await makeUser('a');
  const B = await makeUser('b');
  const C = await makeUser('c');
  let r = await call('POST', '/auth/login', { body: { email: 'admin@example.com', password: 'Admin@12345' } });
  const adminCookie = cookieFrom(r.setCookie);
  const adminId = r.json?.data?.user?.id;
  check(Boolean(A.cookie && B.cookie && C.cookie && A.id && B.id && C.id), 'setup: three temporary customers and a test product with 8 variants were created');
  check(Boolean(adminCookie) && r.json?.data?.user?.role === 'ADMIN', 'setup: the seeded admin can log in (login only, nothing is modified)');
  if (!A.cookie || !B.cookie || !C.cookie || !adminCookie) throw new Error('Setup failed, cannot continue.');
  const adminOrdersBefore = await orderCount(adminId);

  // ───────────── 1. Authentication and role ─────────────
  console.log('\n1. Only logged-in CUSTOMERS can use the order endpoints');
  const endpoints = [
    ['POST', '/orders', validBody()],
    ['GET', '/orders'],
    ['GET', '/orders/1'],
    ['PATCH', '/orders/1/cancel', {}],
  ];
  for (const [method, path, body] of endpoints) {
    r = await call(method, path, { body });
    check(r.status === 401, `${method} ${path} without a cookie returns 401`);
  }
  for (const [method, path, body] of endpoints) {
    r = await call(method, path, { body, cookie: adminCookie });
    check(r.status === 403 && errCode(r) === 'FORBIDDEN', `${method} ${path} as ADMIN returns 403 FORBIDDEN`);
  }
  check((await orderCount(adminId)) === adminOrdersBefore, 'the admin attempts created no order');

  // ───────────── 2. Checkout body validation ─────────────
  console.log('\n2. Checkout body validation');
  const invalidBodies = [
    ['an empty body', {}, null],
    ['a one-letter receiver name', validBody({ receiverName: 'A' }), 'receiverName'],
    ['a receiver name that is not text', validBody({ receiverName: 123 }), 'receiverName'],
    ['an invalid phone number', validBody({ receiverPhone: '12345' }), 'receiverPhone'],
    ['a too-short address', validBody({ shippingAddress: 'abc' }), 'shippingAddress'],
    ['a too-long address', validBody({ shippingAddress: 'x'.repeat(301) }), 'shippingAddress'],
    ['a too-long note', validBody({ note: 'x'.repeat(501) }), 'note'],
    ['an unsupported payment method', validBody({ paymentMethod: 'CARD' }), 'paymentMethod'],
  ];
  for (const [label, body, field] of invalidBodies) {
    r = await call('POST', '/orders', { cookie: A.cookie, body });
    const fieldOk = field === null ? r.json?.error?.details?.length >= 3 : r.json?.error?.details?.[0]?.field === field;
    check(r.status === 400 && errCode(r) === 'VALIDATION_ERROR' && fieldOk, `${label} -> 400 VALIDATION_ERROR${field ? ` (${field})` : ''}`);
  }
  check((await orderCount(A.id)) === 0, 'rejected bodies created no order');

  // ───────────── 3. Empty cart ─────────────
  console.log('\n3. Empty cart');
  r = await checkout(A.cookie);
  check(r.status === 400 && errCode(r) === 'CART_EMPTY', 'a customer without a cart cannot check out (400 CART_EMPTY)');
  await call('GET', '/cart', { cookie: A.cookie }); // creates the empty cart row
  r = await checkout(A.cookie);
  check(r.status === 400 && errCode(r) === 'CART_EMPTY', 'a customer with an empty cart cannot check out (400 CART_EMPTY)');
  check((await orderCount(A.id)) === 0, 'no order was created');

  // ───────────── 4. First valid checkout (below the free-shipping threshold) ─────────────
  console.log('\n4. Valid checkout');
  await addToCart(A.cookie, [{ variantId: V.A.id, quantity: 2 }, { variantId: V.B.id, quantity: 1 }]);
  const stockBefore = { A: await stockOf(V.A.id), B: await stockOf(V.B.id), C: await stockOf(V.C.id) };
  r = await call('POST', '/orders', {
    cookie: A.cookie,
    body: validBody({
      note: '  Please call first  ',
      // None of these may be trusted: they must be ignored
      userId: B.id, cartId: 1, status: 'DELIVERED', unitPrice: 1, subtotal: 1, shippingFee: 0, totalAmount: 1,
      items: [{ variantId: V.C.id, quantity: 1, unitPrice: 1 }],
    }),
  });
  const a1 = orderOf(r);
  check(r.status === 201 && r.json?.success === true && Number.isInteger(a1?.id), 'POST /orders returns 201 with the created order');
  check(a1 && sameKeys(a1, ORDER_KEYS), 'the order has exactly the documented fields');
  check(a1 && sameKeys(a1.items[0], ITEM_KEYS) && sameKeys(a1.statusHistory[0], ['status', 'note', 'createdAt']), 'items and status history have exactly the documented fields');
  check(/^FS-\d{8}-\d{6}$/.test(a1?.orderNumber ?? ''), `the order number looks like FS-YYYYMMDD-NNNNNN (${a1?.orderNumber})`);
  check(a1?.status === 'PENDING' && a1.paymentMethod === 'COD' && a1.canCancel === true, 'the order is PENDING, paid by COD (the default) and cancellable');
  check(a1?.receiverName === 'Test Receiver' && a1.receiverPhone === '0912345678' && a1.shippingAddress === '12 Test Street, Hanoi' && a1.note === 'Please call first', 'shipping details are saved (trimmed)');
  check(a1?.subtotal === 650000 && a1.shippingFee === 30000 && a1.totalAmount === 680000, 'below 1,000,000: subtotal 650,000 + shipping 30,000 = 680,000 (client-sent prices and totals were ignored)');
  const a1ItemA = a1?.items.find((i) => i.sku === V.A.sku);
  const a1ItemB = a1?.items.find((i) => i.sku === V.B.sku);
  check(a1?.items.length === 2 && a1.itemCount === 3, 'the order has 2 lines and 3 units (the injected extra item was ignored)');
  check(a1ItemA?.unitPrice === 200000 && a1ItemA.quantity === 2 && a1ItemA.subtotal === 400000 && a1ItemA.size === 'A' && a1ItemA.colorName === 'Test Black', 'line 1: base price 200,000 x 2 with size and color snapshots');
  check(a1ItemB?.unitPrice === 250000 && a1ItemB.quantity === 1 && a1ItemB.subtotal === 250000, 'line 2: priceOverride 250,000 is used');
  check(a1ItemA?.productName === product.name && a1ItemA.imageUrl === '/placeholders/test-primary.svg' && a1ItemA.productSlug === SLUG, 'product name and primary image are snapshotted; the slug links back to the product');
  check(a1?.statusHistory.length === 1 && a1.statusHistory[0].status === 'PENDING', 'the status history starts with PENDING');
  const a1Db = await prisma.order.findUnique({ where: { id: a1?.id }, include: { statusHistory: true, items: true } });
  check(a1Db?.userId === A.id && a1Db.status === 'PENDING', 'the order belongs to the logged-in customer (a userId in the body was ignored)');
  check(a1Db?.statusHistory[0]?.changedById === A.id && a1Db.items.length === 2, 'the history row records who created the order');
  check(!/passwordHash|userId|changedById|"productId"|"variantId"/.test(r.text), 'no internal or sensitive fields are exposed');
  check(/"unitPrice":\d/.test(r.text) && !/"(unitPrice|subtotal|shippingFee|totalAmount)":"/.test(r.text) && typeof a1?.totalAmount === 'number', 'Decimal prices are serialized as JSON numbers, not strings');
  check((await stockOf(V.A.id)) === stockBefore.A - 2 && (await stockOf(V.B.id)) === stockBefore.B - 1, 'stock was deducted exactly (A: -2, B: -1)');
  check((await stockOf(V.C.id)) === stockBefore.C, 'a variant that was only named in the ignored body was not touched');
  r = await call('GET', '/cart', { cookie: A.cookie });
  check(r.json?.data?.cart?.items?.length === 0 && r.json.data.cart.itemCount === 0, 'the cart is empty after checkout');
  check((await prisma.cart.count({ where: { userId: A.id } })) === 1 && (await dbCartRows(A.id)).length === 0, 'the cart row still exists, with no items');

  // ───────────── 5. Snapshot immutability ─────────────
  console.log('\n5. Order prices are purchase-time snapshots');
  await prisma.product.update({ where: { id: product.id }, data: { basePrice: 300000 } });
  await prisma.productVariant.update({ where: { id: V.B.id }, data: { priceOverride: 400000 } });
  r = await call('GET', `/orders/${a1.id}`, { cookie: A.cookie });
  const a1After = orderOf(r);
  check(a1After?.items.find((i) => i.sku === V.A.sku)?.unitPrice === 200000 && a1After.items.find((i) => i.sku === V.B.sku)?.unitPrice === 250000, 'after the catalog prices changed, the order still shows the old unit prices');
  check(a1After?.subtotal === 650000 && a1After.totalAmount === 680000, 'and the old totals');
  await prisma.product.update({ where: { id: product.id }, data: { basePrice: 200000 } });
  await prisma.productVariant.update({ where: { id: V.B.id }, data: { priceOverride: 250000 } });

  // ───────────── 6. Shipping thresholds ─────────────
  console.log('\n6. Shipping fee thresholds');
  await addToCart(B.cookie, [{ variantId: V.T.id, quantity: 2 }]);
  r = await checkout(B.cookie);
  const b1 = orderOf(r);
  check(r.status === 201 && b1?.subtotal === 1000000 && b1.shippingFee === 0 && b1.totalAmount === 1000000, 'subtotal EXACTLY 1,000,000 -> free shipping (total 1,000,000)');
  await addToCart(B.cookie, [{ variantId: V.U.id, quantity: 1 }]);
  r = await checkout(B.cookie);
  const b2 = orderOf(r);
  check(r.status === 201 && b2?.subtotal === 999999 && b2.shippingFee === 30000 && b2.totalAmount === 1029999, 'subtotal 999,999 (just below) -> shipping 30,000 (total 1,029,999)');
  await addToCart(B.cookie, [{ variantId: V.T.id, quantity: 3 }]);
  r = await checkout(B.cookie);
  const b3 = orderOf(r);
  check(r.status === 201 && b3?.subtotal === 1500000 && b3.shippingFee === 0 && b3.totalAmount === 1500000, 'subtotal above 1,000,000 -> free shipping (total 1,500,000)');
  check((await stockOf(V.U.id)) === 49 && (await stockOf(V.T.id)) === 45, 'stock of the thresholds variants was deducted (U: 49, T: 45)');

  // ───────────── 7. Order history and detail ─────────────
  console.log('\n7. Order history and order detail');
  r = await call('GET', '/orders', { cookie: A.cookie });
  check(r.status === 200 && r.json?.success === true && Array.isArray(r.json?.data), 'GET /orders returns a list');
  check(eq(Object.keys(r.json?.meta ?? {}).sort(), ['limit', 'page', 'totalItems', 'totalPages']) && r.json.meta.page === 1 && r.json.meta.limit === 10 && r.json.meta.totalItems === 1, 'meta has page, limit (default 10), totalItems, totalPages');
  check(r.json?.data?.length === 1 && r.json.data[0].id === a1.id, 'customer A sees only their own order');
  check(r.json?.data?.every((o) => sameKeys(o, LIST_KEYS)) && sameKeys(r.json?.data?.[0]?.items?.[0], ['productName', 'imageUrl', 'size', 'colorName', 'quantity']), 'list items have exactly the documented fields');
  check(r.json?.data?.[0]?.itemCount === 3 && r.json.data[0].totalAmount === 680000 && r.json.data[0].status === 'PENDING' && r.json.data[0].paymentMethod === 'COD', 'the list shows item count, total, status and payment method');
  check(!/passwordHash|userId|changedById|"productId"|"variantId"|sku/.test(r.text), 'the list exposes no internal fields');
  r = await call('GET', '/orders', { cookie: B.cookie });
  const bIds = r.json?.data?.map((o) => o.id) ?? [];
  check(eq(bIds, [b3.id, b2.id, b1.id]) && !bIds.includes(a1.id), 'customer B sees only their 3 orders, newest first, never A\'s');
  const owners = await prisma.order.findMany({ where: { id: { in: bIds } }, select: { userId: true } });
  check(owners.length === 3 && owners.every((o) => o.userId === B.id), 'the database confirms they all belong to B');
  r = await call('GET', '/orders?limit=2&page=1', { cookie: B.cookie });
  const page1 = r.json?.data?.map((o) => o.id) ?? [];
  r = await call('GET', '/orders?limit=2&page=2', { cookie: B.cookie });
  const page2 = r.json?.data?.map((o) => o.id) ?? [];
  check(eq(page1, [b3.id, b2.id]) && eq(page2, [b1.id]) && r.json?.meta?.totalItems === 3 && r.json.meta.totalPages === 2, 'pagination: limit 2 gives pages of 2 and 1 with no overlap (totalPages 2)');
  r = await call('GET', '/orders?page=9999', { cookie: B.cookie });
  check(r.status === 200 && eq(r.json?.data, []), 'a page beyond the end returns an empty list');
  for (const qs of ['page=0', 'page=-1', 'page=abc', 'limit=0', 'limit=51', 'limit=abc', 'limit=1.5']) {
    r = await call('GET', `/orders?${qs}`, { cookie: B.cookie });
    check(r.status === 400 && errCode(r) === 'VALIDATION_ERROR', `?${qs} is rejected with 400`);
  }

  r = await call('GET', `/orders/${a1.id}`, { cookie: A.cookie });
  const detail = orderOf(r);
  check(r.status === 200 && detail?.id === a1.id && sameKeys(detail, ORDER_KEYS), 'GET /orders/:id returns the detail with the documented fields');
  check(detail?.statusHistory?.length === 1 && detail.statusHistory[0].status === 'PENDING' && typeof detail.statusHistory[0].createdAt === 'string', 'the detail includes the status history');
  check(detail?.items?.length === 2 && detail.canCancel === true, 'the detail includes the items');
  r = await call('GET', '/orders/999999999', { cookie: A.cookie });
  check(r.status === 404 && errCode(r) === 'ORDER_NOT_FOUND' && r.json?.success === false, 'an unknown order id returns 404 ORDER_NOT_FOUND');
  r = await call('GET', `/orders/${b1.id}`, { cookie: A.cookie });
  check(r.status === 404 && errCode(r) === 'ORDER_NOT_FOUND', 'another customer\'s order returns 404 (same as a nonexistent one)');
  r = await call('GET', `/orders/${a1.id}`, { cookie: B.cookie });
  check(r.status === 404, 'and the other way around');
  for (const bad of ['abc', '0', '-1', '1.5']) {
    r = await call('GET', `/orders/${bad}`, { cookie: A.cookie });
    check(r.status === 400, `GET /orders/${bad} is rejected with 400`);
  }

  // ───────────── 8. Failed checkouts change nothing ─────────────
  console.log('\n8. A failed checkout changes nothing (stock, orders and cart stay as they were)');
  await addToCart(C.cookie, [{ variantId: V.A.id, quantity: 2 }, { variantId: V.C.id, quantity: 3 }, { variantId: V.D.id, quantity: 1 }]);
  const ids = [V.A.id, V.C.id, V.D.id];
  const stockA = await stockOf(V.A.id);
  const baseline = await snapshot(C.id, ids);

  await prisma.productVariant.update({ where: { id: V.C.id }, data: { stockQuantity: 2 } }); // cart holds 3
  r = await checkout(C.cookie);
  check(r.status === 409 && errCode(r) === 'INSUFFICIENT_STOCK' && r.json?.error?.details?.[0]?.availableStock === 2, 'quantity above stock -> 409 INSUFFICIENT_STOCK (reports availableStock 2)');
  check(r.json?.error?.details?.[0]?.variantId === V.C.id && Number.isInteger(r.json.error.details[0].cartItemId), 'the error names the variant and the cart item');
  const afterInsufficient = await snapshot(C.id, ids);
  check(afterInsufficient === baseline.replace(`,${3},`, `,${2},`) || JSON.parse(afterInsufficient).orders === 0 && eq(JSON.parse(afterInsufficient).cart, JSON.parse(baseline).cart) && JSON.parse(afterInsufficient).stocks[0] === stockA && JSON.parse(afterInsufficient).stocks[2] === 5, 'no order, no stock change on the other items, cart untouched');
  await prisma.productVariant.update({ where: { id: V.C.id }, data: { stockQuantity: 3 } });

  await prisma.productVariant.update({ where: { id: V.A.id }, data: { stockQuantity: 0 } });
  r = await checkout(C.cookie);
  check(r.status === 409 && errCode(r) === 'OUT_OF_STOCK', 'a sold-out item -> 409 OUT_OF_STOCK');
  await prisma.productVariant.update({ where: { id: V.A.id }, data: { stockQuantity: stockA } });
  check((await snapshot(C.id, ids)) === baseline, 'after restoring the stock the database is exactly as before the failed attempts');

  await prisma.productVariant.update({ where: { id: V.D.id }, data: { isActive: false } });
  r = await checkout(C.cookie);
  check(r.status === 400 && errCode(r) === 'VARIANT_UNAVAILABLE' && r.json?.error?.details?.[0]?.variantId === V.D.id, 'an inactive variant -> 400 VARIANT_UNAVAILABLE');
  await prisma.productVariant.update({ where: { id: V.D.id }, data: { isActive: true } });
  check((await snapshot(C.id, ids)) === baseline, 'and nothing changed');

  await prisma.product.update({ where: { id: product.id }, data: { isActive: false } });
  r = await checkout(C.cookie);
  check(r.status === 400 && errCode(r) === 'VARIANT_UNAVAILABLE' && r.json?.error?.details?.length === 3, 'an inactive product -> 400 VARIANT_UNAVAILABLE, with all 3 cart items listed');
  await prisma.product.update({ where: { id: product.id }, data: { isActive: true } });
  check((await snapshot(C.id, ids)) === baseline, 'and nothing changed');

  await prisma.productVariant.update({ where: { id: V.C.id }, data: { stockQuantity: 2 } });
  await prisma.productVariant.update({ where: { id: V.D.id }, data: { isActive: false } });
  r = await checkout(C.cookie);
  check(r.status === 409 && errCode(r) === 'INSUFFICIENT_STOCK' && r.json?.error?.details?.length === 2, 'several problems: the first one sets the code, details list both');
  await prisma.productVariant.update({ where: { id: V.C.id }, data: { stockQuantity: 3 } });
  await prisma.productVariant.update({ where: { id: V.D.id }, data: { isActive: true } });
  check((await snapshot(C.id, ids)) === baseline, 'everything restored, the cart is intact');

  r = await checkout(C.cookie);
  const c1 = orderOf(r);
  check(r.status === 201 && c1?.subtotal === 1200000 && c1.shippingFee === 0 && c1.totalAmount === 1200000 && c1.items.length === 3, 'once the problems are gone, the same cart checks out (3 lines, 1,200,000, free shipping)');
  check((await stockOf(V.A.id)) === stockA - 2 && (await stockOf(V.C.id)) === 0 && (await stockOf(V.D.id)) === 4, 'stock was deducted for all 3 items (A: -2, C: 3 -> 0, D: -1)');
  check((await dbCartRows(C.id)).length === 0, 'the cart was cleared');

  // ───────────── 9. Cancellation ─────────────
  console.log('\n9. Cancellation');
  r = await call('PATCH', `/orders/${b2.id}/cancel`, { cookie: B.cookie, body: { reason: 'x'.repeat(201) } });
  check(r.status === 400 && errCode(r) === 'VALIDATION_ERROR', 'a reason longer than 200 characters is rejected with 400');
  r = await call('PATCH', `/orders/${a1.id}/cancel`, { cookie: B.cookie });
  check(r.status === 404 && errCode(r) === 'ORDER_NOT_FOUND', 'B cannot cancel A\'s order (404)');
  check((await prisma.order.findUnique({ where: { id: a1.id } })).status === 'PENDING', 'A\'s order is still PENDING');
  r = await call('PATCH', '/orders/999999999/cancel', { cookie: A.cookie });
  check(r.status === 404 && errCode(r) === 'ORDER_NOT_FOUND', 'cancelling an unknown order returns 404');
  r = await call('PATCH', '/orders/abc/cancel', { cookie: A.cookie });
  check(r.status === 400, 'cancelling with a non-numeric id returns 400');

  const sA = await stockOf(V.A.id);
  const sB = await stockOf(V.B.id);
  r = await call('PATCH', `/orders/${a1.id}/cancel`, { cookie: A.cookie, body: { reason: 'Changed my mind' } });
  const cancelled = orderOf(r);
  check(r.status === 200 && cancelled?.status === 'CANCELLED' && cancelled.canCancel === false, 'a PENDING order can be cancelled by its owner (200, status CANCELLED)');
  check((await stockOf(V.A.id)) === sA + 2 && (await stockOf(V.B.id)) === sB + 1, 'stock was restored to the right variants (A: +2, B: +1)');
  check(cancelled?.statusHistory.length === 2 && cancelled.statusHistory[1].status === 'CANCELLED' && cancelled.statusHistory[1].note === 'Cancelled by customer: Changed my mind', 'a CANCELLED status-history row with the reason was added');
  const cancelRow = await prisma.orderStatusHistory.findFirst({ where: { orderId: a1.id, status: 'CANCELLED' } });
  check(cancelRow?.changedById === A.id, 'the history row records who cancelled');
  check(cancelled?.items.length === 2 && cancelled.totalAmount === 680000, 'the cancelled order keeps its items and totals');

  r = await call('PATCH', `/orders/${a1.id}/cancel`, { cookie: A.cookie });
  check(r.status === 409 && errCode(r) === 'ORDER_NOT_CANCELLABLE', 'cancelling the same order again -> 409 ORDER_NOT_CANCELLABLE');
  check((await stockOf(V.A.id)) === sA + 2 && (await stockOf(V.B.id)) === sB + 1, 'stock was NOT restored a second time');
  check((await prisma.orderStatusHistory.count({ where: { orderId: a1.id, status: 'CANCELLED' } })) === 1, 'and no second history row was written');

  const sU = await stockOf(V.U.id);
  for (const status of ['CONFIRMED', 'SHIPPING', 'DELIVERED']) {
    await prisma.order.update({ where: { id: b2.id }, data: { status } });
    r = await call('PATCH', `/orders/${b2.id}/cancel`, { cookie: B.cookie });
    check(r.status === 409 && errCode(r) === 'ORDER_NOT_CANCELLABLE', `a ${status} order cannot be cancelled by the customer (409)`);
  }
  check((await stockOf(V.U.id)) === sU && (await prisma.order.findUnique({ where: { id: b2.id } })).status === 'DELIVERED', 'rejected cancellations changed neither stock nor status');
  r = await call('GET', `/orders/${b2.id}`, { cookie: B.cookie });
  check(orderOf(r)?.canCancel === false, 'canCancel is false for a non-PENDING order');

  console.log('\n   Concurrent cancellation');
  const sT = await stockOf(V.T.id);
  const cancels = await Promise.all(Array.from({ length: 5 }, () => call('PATCH', `/orders/${b1.id}/cancel`, { cookie: B.cookie })));
  const okCancels = cancels.filter((x) => x.status === 200).length;
  const refusedCancels = cancels.filter((x) => x.status === 409 && errCode(x) === 'ORDER_NOT_CANCELLABLE').length;
  check(okCancels === 1 && refusedCancels === 4, `5 parallel cancels of the same order: ${okCancels} succeeded, ${refusedCancels} refused (expected 1 and 4)`);
  check((await stockOf(V.T.id)) === sT + 2, 'stock was restored exactly once (T: +2)');
  check((await prisma.orderStatusHistory.count({ where: { orderId: b1.id, status: 'CANCELLED' } })) === 1, 'exactly one CANCELLED history row exists');

  // ───────────── 10. Concurrent checkouts ─────────────
  console.log('\n10. Concurrent checkouts cannot oversell');
  const racers = [];
  for (let i = 1; i <= 4; i++) racers.push(await makeUser(`r${i}`));
  for (const u of racers) {
    await addToCart(u.cookie, [{ variantId: plentiful.id, quantity: 1 }, { variantId: scarce.id, quantity: 1 }]);
  }
  const results = await Promise.all(racers.map((u) => checkout(u.cookie)));
  const winners = results.filter((x) => x.status === 201);
  const losers = results.filter((x) => x.status !== 201);
  check(winners.length === 2 && losers.length === 2, `4 parallel checkouts for a variant with stock 2: ${winners.length} succeeded, ${losers.length} refused (expected 2 and 2)`);
  check(losers.every((x) => x.status === 409 && ['OUT_OF_STOCK', 'INSUFFICIENT_STOCK'].includes(errCode(x))), 'the refused checkouts got 409 OUT_OF_STOCK / INSUFFICIENT_STOCK');
  check((await stockOf(scarce.id)) === 0, 'the scarce variant is at exactly 0 (never negative)');
  check((await stockOf(plentiful.id)) === 48, 'the plentiful variant lost exactly 2: the refused checkouts were fully rolled back');
  const raceOrders = await prisma.order.count({ where: { userId: { in: racers.map((u) => u.id) } } });
  check(raceOrders === 2, 'exactly 2 orders exist for the 4 racing customers');
  const cartSizes = await Promise.all(racers.map(async (u, i) => ({ ok: results[i].status === 201, rows: (await dbCartRows(u.id)).length })));
  check(cartSizes.every((c) => (c.ok ? c.rows === 0 : c.rows === 2)), 'winners\' carts are empty, losers\' carts are untouched');

  console.log('\n   Double submit by the same customer');
  await addToCart(A.cookie, [{ variantId: V.A.id, quantity: 1 }]);
  const sA2 = await stockOf(V.A.id);
  const ordersBefore = await orderCount(A.id);
  const dbl = await Promise.all([checkout(A.cookie), checkout(A.cookie)]);
  check(eq(dbl.map((x) => x.status).sort(), [201, 400]) && dbl.some((x) => errCode(x) === 'CART_EMPTY'), 'two simultaneous checkouts of one cart: one 201 and one 400 CART_EMPTY');
  check((await orderCount(A.id)) === ordersBefore + 1 && (await stockOf(V.A.id)) === sA2 - 1, 'only one order was created and stock dropped by 1');

  // ───────────── 11. Final checks ─────────────
  console.log('\n11. Final checks');
  check((await orderCount(adminId)) === adminOrdersBefore, 'the admin still has no orders');
  check((await prisma.order.count({ where: { user: { email: { startsWith: 'test.orders.' } } } })) === 8, 'the 8 test orders exist and will be removed by the cleanup');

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