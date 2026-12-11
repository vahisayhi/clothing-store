// Run (server running in another terminal): npm run test:admin-orders
// Orders are created through the REAL checkout API (so stock deduction is real), on a temporary
// product, by temporary customers. Seed orders and products are never modified.
import { createKit, eq, errCode, field0, GHOST, prisma, sameKeys, sameSet } from './lib/testkit.js';
import { registerVerified } from './lib/session.js';
const kit = createKit();
const { check, section, call } = kit;
const stamp = Date.now();
const P = 'zz-aord-';
const mail = (label) => `test.aord.${label}.${stamp}@example.com`;
const NAME = `Aord ${stamp}`;
const PHONE = `09${String(stamp).slice(-8)}`;

const LIST_KEYS = ['id', 'orderNumber', 'status', 'paymentMethod', 'receiverName', 'receiverPhone', 'itemCount', 'subtotal', 'shippingFee', 'totalAmount', 'createdAt', 'customer'];
const DETAIL_KEYS = ['id', 'orderNumber', 'status', 'paymentMethod', 'receiverName', 'receiverPhone', 'shippingAddress', 'note', 'subtotal', 'shippingFee', 'totalAmount', 'itemCount', 'createdAt', 'updatedAt', 'allowedNextStatuses', 'customer', 'items', 'statusHistory'];

async function cleanup() {
  await prisma.order.deleteMany({ where: { user: { email: { startsWith: 'test.aord.' } } } });
  await prisma.product.deleteMany({ where: { slug: { startsWith: P } } });
  await prisma.user.deleteMany({ where: { email: { startsWith: 'test.aord.' } } });
}

async function main() {
  const admin = await kit.makeAdmin(mail('admin'), 'Aord Admin');
  const c1 = await kit.makeCustomer(mail('c1'), 'Aord Customer One');
  const c2 = await kit.makeCustomer(mail('c2'), 'Aord Customer Two');
  const api = (method, path, body) => call(method, path, { body, cookie: admin.cookie });
  const status = (orderId, to, note) => api('PATCH', `/admin/orders/${orderId}/status`, { status: to, note });
  const stockOf = async (id) => (await prisma.productVariant.findUnique({ where: { id } })).stockQuantity;
  const historyCount = (orderId, s) => prisma.orderStatusHistory.count({ where: { orderId, status: s } });

  const category = await prisma.category.findFirstOrThrow({ orderBy: { id: 'asc' } });
  const product = await prisma.product.create({
    data: {
      name: `ZZ Aord Product ${stamp}`, slug: `${P}${stamp}`, basePrice: 200000, categoryId: category.id,
      images: { create: [{ url: '/placeholders/zz-aord.svg', isPrimary: true }] },
      variants: {
        create: [
          { sku: `ZZAO-${stamp}-A`, size: 'A', colorName: 'Black', stockQuantity: 40 },
          { sku: `ZZAO-${stamp}-B`, size: 'B', colorName: 'Black', stockQuantity: 40, priceOverride: 300000 },
        ],
      },
    },
    include: { variants: { orderBy: { id: 'asc' } } },
  });
  const [V1, V2] = product.variants;

  async function place(user, lines, receiverPhone = PHONE) {
    let r = await call('POST', '/cart/items/bulk', { cookie: user.cookie, body: { items: lines } });
    if (r.status !== 200) throw new Error(`setup: cart failed (${r.status} ${errCode(r)})`);
    r = await call('POST', '/orders', { cookie: user.cookie, body: { receiverName: NAME, receiverPhone, shippingAddress: '12 Test Street, Hanoi' } });
    if (r.status !== 201) throw new Error(`setup: checkout failed (${r.status} ${errCode(r)})`);
    return r.json.data.order;
  }

  section('1. Authorization (non-existent ids)');
  await kit.checkGuards([['GET', '/admin/orders'], ['GET', `/admin/orders/${GHOST}`], ['PATCH', `/admin/orders/${GHOST}/status`, { status: 'CONFIRMED' }]], c1.cookie);

  const o1 = await place(c1, [{ variantId: V1.id, quantity: 1 }]);
  check(o1.status === 'PENDING' && (await stockOf(V1.id)) === 39, 'setup: a real checkout created a PENDING order and deducted stock (40 -> 39)');

  section('2. List and detail');
  let r = await api('GET', `/admin/orders?search=${encodeURIComponent(o1.orderNumber)}`);
  check(r.status === 200 && eq(r.json.data.map((o) => o.id), [o1.id]) && sameKeys(r.json.data[0], LIST_KEYS), 'search by order number finds exactly that order; list items have the documented fields');
  check(sameKeys(r.json.data[0].customer, ['id', 'fullName', 'email']) && r.json.data[0].customer.email === c1.email && r.json.data[0].itemCount === 1 && r.json.data[0].totalAmount === 230000, 'the list shows the customer (id, name, email), item count and totals');
  check(!/passwordHash/.test(r.text) && eq(Object.keys(r.json.meta).sort(), ['limit', 'page', 'totalItems', 'totalPages']), 'no password data; pagination meta is present');
  r = await api('GET', `/admin/orders?search=${encodeURIComponent(`test.aord.c1.${stamp}`)}`);
  check(eq(r.json?.data?.map((o) => o.id), [o1.id]), 'search by customer email works');
  r = await api('GET', `/admin/orders?search=${NAME.replace(' ', '%20')}`);
  check(eq(r.json?.data?.map((o) => o.id), [o1.id]), 'search by receiver name works');
  r = await api('GET', `/admin/orders?search=${PHONE}`);
  check(eq(r.json?.data?.map((o) => o.id), [o1.id]), 'search by receiver phone works');
  r = await api('GET', `/admin/orders?status=PENDING&search=${stamp}`);
  check(eq(r.json?.data?.map((o) => o.id), [o1.id]), 'the status filter works together with search');
  r = await api('GET', `/admin/orders?status=CANCELLED&search=${stamp}`);
  check(eq(r.json?.data, []), '...and returns nothing for another status');
  r = await api('GET', '/admin/orders?limit=2&page=1');
  check(r.json?.data?.length === 2 && r.json.meta.totalItems === (await prisma.order.count()), 'pagination works over all orders (seed orders included)');
  for (const qs of ['page=0', 'limit=51', 'status=DONE', 'limit=abc']) {
    const x = await api('GET', `/admin/orders?${qs}`);
    check(x.status === 400 && errCode(x) === 'VALIDATION_ERROR', `?${qs} -> 400`);
  }
  r = await api('GET', `/admin/orders/${o1.id}`);
  const d = r.json?.data?.order;
  check(r.status === 200 && sameKeys(d, DETAIL_KEYS), 'GET /admin/orders/:id returns the documented fields');
  check(d?.customer?.id === c1.id && d.customer.email === c1.email && sameKeys(d.customer, ['id', 'fullName', 'email', 'phone']), 'it includes the customer');
  check(d?.items?.length === 1 && d.items[0].productName === product.name && d.items[0].unitPrice === 200000 && d.items[0].subtotal === 200000 && d.items[0].variantId === V1.id, 'items are purchase-time snapshots with prices as numbers');
  check(d?.statusHistory?.length === 1 && d.statusHistory[0].status === 'PENDING' && d.statusHistory[0].changedBy?.id === c1.id, 'the status history starts with PENDING, created by the customer');
  check(eq(d?.allowedNextStatuses, ['CONFIRMED', 'CANCELLED']), 'allowedNextStatuses comes from ALLOWED_TRANSITIONS');
  await prisma.productVariant.update({ where: { id: V1.id }, data: { stockQuantity: { increment: 0 } } });
  await prisma.product.update({ where: { id: product.id }, data: { basePrice: 999000 } });
  r = await api('GET', `/admin/orders/${o1.id}`);
  check(r.json.data.order.items[0].unitPrice === 200000 && r.json.data.order.totalAmount === 230000, 'a later product price change does not change the order');
  await prisma.product.update({ where: { id: product.id }, data: { basePrice: 200000 } });
  r = await api('GET', `/admin/orders/${GHOST}`);
  check(r.status === 404 && errCode(r) === 'ORDER_NOT_FOUND', 'an unknown order -> 404 ORDER_NOT_FOUND');
  r = await api('GET', '/admin/orders/abc');
  check(r.status === 400, 'a malformed id -> 400');

  section('3. Status transitions (stock never changes except on cancel)');
  const stock1 = await stockOf(V1.id);
  for (const [to, label] of [['SHIPPING', 'PENDING -> SHIPPING'], ['DELIVERED', 'PENDING -> DELIVERED'], ['PENDING', 'PENDING -> PENDING']]) {
    r = await status(o1.id, to);
    check(r.status === 409 && errCode(r) === 'INVALID_STATUS_TRANSITION' && field0(r) === 'status', `${label} is rejected (409 INVALID_STATUS_TRANSITION)`);
  }
  r = await status(o1.id, 'BOGUS');
  check(r.status === 400 && errCode(r) === 'VALIDATION_ERROR' && field0(r) === 'status', 'an unknown status -> 400');
  r = await api('PATCH', `/admin/orders/${o1.id}/status`, {});
  check(r.status === 400 && field0(r) === 'status', 'a missing status -> 400');
  r = await status(o1.id, 'CONFIRMED', 'x'.repeat(201));
  check(r.status === 400 && field0(r) === 'note', 'a note over 200 characters -> 400');
  check((await prisma.order.findUnique({ where: { id: o1.id } })).status === 'PENDING', 'rejected requests changed nothing');

  r = await status(o1.id, 'CONFIRMED', 'Packed and ready');
  const conf = r.json?.data?.order;
  check(r.status === 200 && conf?.status === 'CONFIRMED' && eq(conf.allowedNextStatuses, ['SHIPPING', 'CANCELLED']), 'PENDING -> CONFIRMED works');
  const last = conf?.statusHistory?.at(-1);
  check(conf?.statusHistory?.length === 2 && last?.status === 'CONFIRMED' && last.note === 'Packed and ready' && last.changedBy?.id === admin.id, 'a history row records the status, the note and the acting admin');
  check((await stockOf(V1.id)) === stock1, 'CONFIRMED does not change stock');
  r = await call('GET', `/orders/${o1.id}`, { cookie: c1.cookie });
  check(r.json?.data?.order?.status === 'CONFIRMED' && r.json.data.order.canCancel === false, 'the CUSTOMER sees the new status (existing order API)');
  r = await call('PATCH', `/orders/${o1.id}/cancel`, { cookie: c1.cookie });
  check(r.status === 409 && errCode(r) === 'ORDER_NOT_CANCELLABLE', 'the customer can no longer cancel a CONFIRMED order (module 3.5 rule intact)');
  r = await status(o1.id, 'CANCELLED');
  check(r.status === 200, 'but an ADMIN may cancel a CONFIRMED order (CONFIRMED -> CANCELLED is allowed)');
  // use a fresh order for the rest of the happy path
  const o2 = await place(c1, [{ variantId: V1.id, quantity: 1 }]);
  await status(o2.id, 'CONFIRMED');
  r = await status(o2.id, 'SHIPPING');
  check(r.status === 200 && r.json.data.order.status === 'SHIPPING' && eq(r.json.data.order.allowedNextStatuses, ['DELIVERED']), 'CONFIRMED -> SHIPPING works');
  const stockShip = await stockOf(V1.id);
  r = await status(o2.id, 'CANCELLED');
  check(r.status === 409 && errCode(r) === 'INVALID_STATUS_TRANSITION', 'SHIPPING -> CANCELLED is rejected');
  r = await status(o2.id, 'DELIVERED');
  check(r.status === 200 && r.json.data.order.status === 'DELIVERED' && eq(r.json.data.order.allowedNextStatuses, []), 'SHIPPING -> DELIVERED works; no next status');
  for (const to of ['CONFIRMED', 'CANCELLED', 'SHIPPING']) {
    r = await status(o2.id, to);
    check(r.status === 409 && errCode(r) === 'INVALID_STATUS_TRANSITION', `DELIVERED -> ${to} is rejected`);
  }
  check((await stockOf(V1.id)) === stockShip, 'no stock change for CONFIRMED / SHIPPING / DELIVERED, and none for rejected cancellations');
  await status(GHOST, 'CONFIRMED').then((x) => check(x.status === 404 && errCode(x) === 'ORDER_NOT_FOUND', 'changing an unknown order -> 404'));

  section('4. Cancellation restores stock exactly once');
  const o3 = await place(c1, [{ variantId: V1.id, quantity: 2 }, { variantId: V2.id, quantity: 1 }]);
  const [b1, b2] = [await stockOf(V1.id), await stockOf(V2.id)];
  r = await status(o3.id, 'CANCELLED');
  const cancelled = r.json?.data?.order;
  check(r.status === 200 && cancelled?.status === 'CANCELLED' && eq(cancelled.allowedNextStatuses, []), 'an admin cancels a PENDING order');
  check((await stockOf(V1.id)) === b1 + 2 && (await stockOf(V2.id)) === b2 + 1, 'stock is restored to the right variants (+2 and +1)');
  check(cancelled?.statusHistory?.at(-1)?.status === 'CANCELLED' && cancelled.statusHistory.at(-1).note === 'Cancelled by admin' && cancelled.statusHistory.at(-1).changedBy?.id === admin.id, 'a CANCELLED history row is written (default note, acting admin)');
  r = await status(o3.id, 'CANCELLED');
  check(r.status === 409 && errCode(r) === 'INVALID_STATUS_TRANSITION', 'cancelling again -> 409');
  check((await stockOf(V1.id)) === b1 + 2 && (await stockOf(V2.id)) === b2 + 1 && (await historyCount(o3.id, 'CANCELLED')) === 1, 'stock was NOT restored twice and there is one CANCELLED history row');
  r = await call('GET', `/orders/${o3.id}`, { cookie: c1.cookie });
  check(r.json?.data?.order?.status === 'CANCELLED', 'the customer sees CANCELLED');

  const o4 = await place(c2, [{ variantId: V1.id, quantity: 1 }], PHONE);
  await status(o4.id, 'CONFIRMED');
  const s4 = await stockOf(V1.id);
  r = await status(o4.id, 'CANCELLED', 'Out of stock at warehouse');
  check(r.status === 200 && (await stockOf(V1.id)) === s4 + 1 && r.json.data.order.statusHistory.at(-1).note === 'Out of stock at warehouse', 'cancelling a CONFIRMED order also restores stock and keeps the custom note');

  section('5. Concurrency');
  const o5 = await place(c2, [{ variantId: V2.id, quantity: 2 }]);
  await status(o5.id, 'CONFIRMED');
  const s5 = await stockOf(V2.id);
  const racers = await Promise.all(Array.from({ length: 5 }, () => status(o5.id, 'CANCELLED')));
  const wins = racers.filter((x) => x.status === 200).length;
  const refused = racers.filter((x) => x.status === 409).length;
  check(wins === 1 && refused === 4, `5 parallel admin cancellations: ${wins} succeeded, ${refused} refused (expected 1 and 4)`);
  check((await stockOf(V2.id)) === s5 + 2 && (await historyCount(o5.id, 'CANCELLED')) === 1, 'stock was restored exactly once (+2) with one history row');

  const o6 = await place(c1, [{ variantId: V1.id, quantity: 1 }]);
  const s6 = await stockOf(V1.id);
  const [byAdmin, byCustomer] = await Promise.all([status(o6.id, 'CANCELLED'), call('PATCH', `/orders/${o6.id}/cancel`, { cookie: c1.cookie })]);
  check([byAdmin.status, byCustomer.status].filter((s) => s === 200).length === 1 && [byAdmin.status, byCustomer.status].filter((s) => s === 409).length === 1, `admin and customer cancel at the same moment: exactly one succeeds (admin ${byAdmin.status}, customer ${byCustomer.status})`);
  check((await stockOf(V1.id)) === s6 + 1 && (await historyCount(o6.id, 'CANCELLED')) === 1, 'stock restored once (+1), one history row');

  const o7 = await place(c1, [{ variantId: V1.id, quantity: 1 }]);
  r = await call('PATCH', `/orders/${o7.id}/cancel`, { cookie: c1.cookie });
  const s7 = await stockOf(V1.id);
  check(r.status === 200 && r.json.data.order.status === 'CANCELLED', 'the customer can still cancel a PENDING order (module 3.5 intact)');
  r = await status(o7.id, 'CANCELLED');
  check(r.status === 409 && (await stockOf(V1.id)) === s7, 'an admin cancelling it afterwards -> 409 and no second restore');

  section('6. Search covers every test order');
  r = await api('GET', `/admin/orders?search=${NAME.replace(' ', '%20')}&limit=50`);
  const ids = (await prisma.order.findMany({ where: { user: { email: { startsWith: 'test.aord.' } } }, select: { id: true } })).map((o) => o.id);
  check(sameSet(r.json?.data?.map((o) => o.id) ?? [], ids), `search finds all ${ids.length} test orders and nothing else`);
}

kit.run(main, cleanup);