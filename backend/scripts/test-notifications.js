import { createKit, eq, errCode, GHOST, prisma, sameKeys } from './lib/testkit.js';

const kit = createKit();
const { check, section, call } = kit;
const stamp = Date.now();
const P = 'zz-notif-';
const mail = (label) => `test.notif.${label}.${stamp}@example.com`;
const NOTIF_KEYS = ['id', 'type', 'title', 'isRead', 'readAt', 'createdAt', 'order', 'items', 'lowStockThreshold'];
const ORDER_KEYS = ['id', 'orderNumber', 'status', 'totalAmount', 'createdAt'];

async function cleanup() {
  await prisma.order.deleteMany({ where: { user: { email: { startsWith: 'test.notif.' } } } });
  await prisma.product.deleteMany({ where: { slug: { startsWith: P } } });
  await prisma.user.deleteMany({ where: { email: { startsWith: 'test.notif.' } } });
}

async function main() {
  const admin1 = await kit.makeAdmin(mail('admin1'), 'Notif Admin One');
  const admin2 = await kit.makeAdmin(mail('admin2'), 'Notif Admin Two');
  const A = await kit.makeCustomer(mail('a'), 'Notif Customer A');
  const B = await kit.makeCustomer(mail('b'), 'Notif Customer B');
  const category = await prisma.category.findFirstOrThrow({ orderBy: { id: 'asc' } });

  const makeProduct = (key, variants) =>
    prisma.product.create({
      data: {
        name: `ZZ Notif ${key} ${stamp}`,
        slug: `${P}${key}-${stamp}`,
        basePrice: 100000,
        categoryId: category.id,
        variants: { create: variants.map((v, i) => ({ sku: `ZZNT-${stamp}-${key}-${i}`, size: v.size, colorName: v.color, stockQuantity: v.stock })) },
      },
      include: { variants: { orderBy: { id: 'asc' } } },
    });
  const P1 = await makeProduct('one', [{ size: 'M', color: 'Black', stock: 10 }, { size: 'S', color: 'Beige', stock: 4 }]);
  const P2 = await makeProduct('two', [{ size: 'L', color: 'White', stock: 6 }]);
  const [v1, v2] = P1.variants;
  const [v3] = P2.variants;

  const stock = async (v) => (await prisma.productVariant.findUnique({ where: { id: v.id } })).stockQuantity;
  const bulk = (who, items) => call('POST', '/cart/items/bulk', { cookie: who.cookie, body: { items } });
  const checkout = (who) => call('POST', '/orders', { cookie: who.cookie, body: { receiverName: 'Notif Receiver', receiverPhone: '0912345678', shippingAddress: '12 Test Street, Hanoi' } });
  const feed = async (who) => (await call('GET', '/admin/notifications?limit=50', { cookie: who.cookie })).json?.data ?? [];
  const unread = async (who) => (await call('GET', '/admin/notifications/unread-count', { cookie: who.cookie })).json?.data?.count;
  const forOrder = async (who, id) => (await feed(who)).find((n) => n.order.id === id);
  const notifCount = (userId) => prisma.notification.count({ where: { order: { userId } } });
  const orderCount = (userId) => prisma.order.count({ where: { userId } });
  const bySku = (n, v) => n.items.find((i) => i.sku === v.sku);

  section('1. Authorization');
  await kit.checkGuards(
    [
      ['GET', '/admin/notifications'],
      ['GET', '/admin/notifications/unread-count'],
      ['PATCH', `/admin/notifications/${GHOST}/read`],
      ['PATCH', '/admin/notifications/read-all'],
    ],
    A.cookie,
  );

  section('2. A successful checkout creates exactly one notification with a stock snapshot');
  const unreadBefore = await unread(admin1);
  let r = await bulk(A, [{ variantId: v1.id, quantity: 2 }, { variantId: v2.id, quantity: 1 }, { variantId: v3.id, quantity: 1 }]);
  check(r.status === 200, 'setup: customer A fills the cart');
  r = await checkout(A);
  const order1 = r.json?.data?.order;
  check(r.status === 201, 'checkout succeeds (201)');
  check((await prisma.notification.count({ where: { orderId: order1.id } })) === 1, 'exactly one notification exists for the order');
  let n1 = await forOrder(admin1, order1.id);
  check(n1 && sameKeys(n1, NOTIF_KEYS) && sameKeys(n1.order, ORDER_KEYS), 'the notification has the documented fields');
  check(n1.type === 'ORDER_CREATED' && n1.isRead === false && n1.order.orderNumber === order1.orderNumber && n1.order.status === 'PENDING' && n1.title.includes(order1.orderNumber), 'order number, status PENDING and unread state are present');
  check(n1.items.length === 3, 'all three ordered variants are included');
  check(bySku(n1, v1)?.quantity === 2 && bySku(n1, v2)?.quantity === 1 && bySku(n1, v3)?.quantity === 1, 'ordered quantities are correct');
  check(bySku(n1, v1)?.productName === P1.name && bySku(n1, v1).colorName === 'Black' && bySku(n1, v1).size === 'M', 'product name, color and size are included');
  check(bySku(n1, v1)?.stockAfter === 8 && bySku(n1, v2)?.stockAfter === 3 && bySku(n1, v3)?.stockAfter === 5, 'stock-after snapshots are correct (8, 3 and 5)');
  check((await stock(v1)) === 8 && (await stock(v2)) === 3 && (await stock(v3)) === 5, 'the real stock deduction is unchanged (8, 3, 5)');
  check(n1.lowStockThreshold === 5 && bySku(n1, v1).isLowStock === false && bySku(n1, v2).isLowStock === true && bySku(n1, v3).isLowStock === true, 'the low-stock flag uses the documented threshold of 5');
  check(!/passwordHash|codeHash/.test(JSON.stringify(n1)), 'no private data in the notification');

  section('3. The snapshot is historical');
  r = await bulk(B, [{ variantId: v1.id, quantity: 3 }]);
  r = await checkout(B);
  const order2 = r.json?.data?.order;
  const n2 = await forOrder(admin1, order2.id);
  check(r.status === 201 && bySku(n2, v1)?.stockAfter === 5 && (await stock(v1)) === 5, 'the second order records stock 5');
  n1 = await forOrder(admin1, order1.id);
  check(bySku(n1, v1)?.stockAfter === 8, 'the first notification STILL shows 8 after later orders');
  r = await call('PATCH', `/orders/${order1.id}/cancel`, { cookie: A.cookie, body: {} });
  check(r.status === 200 && (await stock(v1)) === 7, 'cancelling order 1 restores stock as before (7)');
  n1 = await forOrder(admin1, order1.id);
  check(bySku(n1, v1)?.stockAfter === 8 && n1.order.status === 'CANCELLED', 'the snapshot is unchanged, while the order status shown is the current one');

  section('4. Global read state shared by all admins');
  const u1 = await unread(admin1);
  const u2 = await unread(admin2);
  check(u1 === u2 && u1 === unreadBefore + 2, 'both admins see the same unread count (+2)');
  check(eq((await feed(admin1)).map((n) => n.id), (await feed(admin2)).map((n) => n.id)), 'both admins see the same notifications');
  r = await call('GET', '/admin/notifications?unreadOnly=true&limit=50', { cookie: admin1.cookie });
  check(r.json.data.some((n) => n.id === n1.id) && r.json.data.every((n) => n.isRead === false), 'the unreadOnly filter works');
  r = await call('PATCH', `/admin/notifications/${n1.id}/read`, { cookie: admin1.cookie });
  check(r.status === 200 && r.json.data.notification.isRead === true && r.json.data.notification.readAt !== null, 'admin 1 marks a notification as read');
  check((await forOrder(admin2, order1.id)).isRead === true && (await unread(admin2)) === u1 - 1, 'admin 2 sees it as read too (global)');
  r = await call('PATCH', `/admin/notifications/${n1.id}/read`, { cookie: admin1.cookie });
  check(r.status === 200 && (await unread(admin1)) === u1 - 1, 'marking an already-read notification is harmless');
  r = await call('PATCH', `/admin/notifications/${GHOST}/read`, { cookie: admin1.cookie });
  check(r.status === 404 && errCode(r) === 'NOTIFICATION_NOT_FOUND', 'an unknown notification -> 404');
  r = await call('PATCH', '/admin/notifications/abc/read', { cookie: admin1.cookie });
  check(r.status === 400, 'a malformed id -> 400');
  r = await call('GET', '/admin/notifications?limit=1&page=2', { cookie: admin1.cookie });
  check(r.status === 200 && r.json.meta.limit === 1 && r.json.meta.page === 2, 'pagination meta is returned');
  r = await call('GET', '/admin/notifications?limit=51', { cookie: admin1.cookie });
  check(r.status === 400, 'limit 51 -> 400');

  section('5. A failed checkout creates no notification');
  const ordersB = await orderCount(B.id);
  const notifsB = await notifCount(B.id);
  r = await bulk(B, [{ variantId: v3.id, quantity: 2 }]);
  check(r.status === 200, 'setup: B puts 2 units of the last product in the cart');
  await call('PATCH', `/admin/variants/${v3.id}`, { cookie: admin1.cookie, body: { stockQuantity: 1 } });
  r = await checkout(B);
  check(r.status === 409 && errCode(r) === 'INSUFFICIENT_STOCK', 'checkout is refused (409 INSUFFICIENT_STOCK)');
  check((await orderCount(B.id)) === ordersB && (await notifCount(B.id)) === notifsB, 'no order and no notification were created');
  check((await stock(v3)) === 1, 'stock is untouched by the failed checkout');
  await call('PATCH', `/admin/variants/${v3.id}`, { cookie: admin1.cookie, body: { stockQuantity: 6 } });

  section('6. No duplicates');
  r = await bulk(A, [{ variantId: v1.id, quantity: 1 }]);
  const doubled = await Promise.all([checkout(A), checkout(A)]);
  check(doubled.map((x) => x.status).sort().join() === '201,400', 'a double-submitted checkout: one order, one refusal');
  check((await notifCount(A.id)) === (await orderCount(A.id)), 'every order of A has exactly one notification');
  let dup = null;
  try {
    await prisma.notification.create({ data: { type: 'ORDER_CREATED', orderId: order1.id, title: 'dup', data: { items: [] } } });
  } catch (error) {
    dup = error;
  }
  check(dup?.code === 'P2002', 'the database rejects a second notification for the same order');
  await feed(admin1);
  await unread(admin1);
  check((await prisma.notification.count({ where: { order: { userId: { in: [A.id, B.id] } } } })) === (await orderCount(A.id)) + (await orderCount(B.id)), 'reading notifications never creates new ones');

  section('7. Mark all as read');
  const mine = await prisma.notification.count({ where: { isRead: false, order: { userId: { in: [A.id, B.id] } } } });
  const total = await unread(admin1);
  if (total === mine) {
    r = await call('PATCH', '/admin/notifications/read-all', { cookie: admin2.cookie });
    check(r.status === 200 && r.json.data.updated === mine, 'mark-all-read updates every unread notification');
    check((await unread(admin1)) === 0 && (await feed(admin1)).every((n) => n.isRead), 'the unread count is 0 for every admin');
  } else {
    console.log(`  SKIP  mark-all-read (there are ${total - mine} unread notifications that are not from this test; marking them read would change your data)`);
  }
}

kit.run(main, cleanup);