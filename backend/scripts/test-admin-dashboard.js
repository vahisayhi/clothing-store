// Run (server running in another terminal): npm run test:admin-dashboard
// Uses ONLY its own records (users "test.adash.", products "zz-adash-"). Seed data is never modified.
// Aggregates are checked two ways: against an independent database query, and as a DELTA after
// creating known test orders (so existing seed orders do not matter).
import { createKit, eq, errCode, GHOST, prisma, sameKeys } from './lib/testkit.js';
import { registerVerified } from './lib/session.js';
const kit = createKit();
const { check, section, call } = kit;
const stamp = Date.now();
const mail = (label) => `test.adash.${label}.${stamp}@example.com`;
const PREFIX = 'zz-adash-';
const STATUSES = ['PENDING', 'CONFIRMED', 'SHIPPING', 'DELIVERED', 'CANCELLED'];

async function cleanup() {
  await prisma.order.deleteMany({ where: { user: { email: { startsWith: 'test.adash.' } } } });
  await prisma.product.deleteMany({ where: { slug: { startsWith: PREFIX } } });
  await prisma.user.deleteMany({ where: { email: { startsWith: 'test.adash.' } } });
}

async function main() {
  const admin = await kit.makeAdmin(mail('admin'), 'Dash Admin');
  const cust = await kit.makeCustomer(mail('cust'), 'Dash Customer');
  const dash = async () => (await call('GET', '/admin/dashboard', { cookie: admin.cookie })).json?.data?.dashboard;

  section('1. Authorization');
  await kit.checkGuards([['GET', '/admin/dashboard']], cust.cookie);
  let r = await call('GET', '/admin/dashboard', { cookie: admin.cookie });
  check(r.status === 200 && r.json?.success === true, 'ADMIN: GET /admin/dashboard -> 200');

  section('2. Structure');
  const before = await dash();
  check(sameKeys(before, ['users', 'products', 'orders', 'recentOrders', 'lowStock']), 'the dashboard has users, products, orders, recentOrders and lowStock');
  check(sameKeys(before.users, ['total', 'customers', 'admins', 'active', 'inactive']), 'users: total, customers, admins, active, inactive');
  check(sameKeys(before.products, ['total', 'active', 'inactive']), 'products: total, active, inactive');
  check(sameKeys(before.orders, ['total', 'byStatus', 'revenue', 'openOrdersValue']) && eq(Object.keys(before.orders.byStatus), STATUSES), 'orders: total, byStatus (all 5 statuses), revenue, openOrdersValue');
  check(typeof before.orders.revenue === 'number' && typeof before.orders.openOrdersValue === 'number', 'money values are JSON numbers');
  check(before.recentOrders.length <= 5 && before.recentOrders.every((o) => sameKeys(o, ['id', 'orderNumber', 'status', 'totalAmount', 'createdAt', 'customer']) && sameKeys(o.customer, ['id', 'fullName'])), 'recentOrders: at most 5, each with a customer id and name only');
  check(before.lowStock.threshold === 5 && Number.isInteger(before.lowStock.count) && before.lowStock.items.length <= 10, 'lowStock: threshold 5, a count and at most 10 items');
  check(!/passwordHash|email/.test(JSON.stringify(before)), 'no passwords or emails in the dashboard');

  section('3. Aggregates match the database');
  const now = await dash();
  const delivered = await prisma.order.aggregate({ where: { status: 'DELIVERED' }, _sum: { totalAmount: true } });
  check(now.users.total === (await prisma.user.count()) && now.users.admins === (await prisma.user.count({ where: { role: 'ADMIN' } })), 'user totals match the database');
  check(now.products.total === (await prisma.product.count()) && now.products.active === (await prisma.product.count({ where: { isActive: true } })), 'product totals match the database');
  check(now.orders.total === (await prisma.order.count()), 'the order total matches the database');
  check(now.orders.revenue === Number(delivered._sum.totalAmount ?? 0), 'revenue equals the sum of DELIVERED orders in the database');
  for (const s of STATUSES) {
    if (now.orders.byStatus[s] !== (await prisma.order.count({ where: { status: s } }))) check(false, `byStatus.${s} matches the database`);
  }
  check(true, 'byStatus counts match the database');

  section('4. Known test orders change the numbers by exactly the expected amount');
  const mk = (n, status, subtotal, shippingFee) =>
    prisma.order.create({
      data: {
        orderNumber: `ZZ-ADASH-${stamp}-${n}`,
        userId: cust.id,
        status,
        receiverName: 'Dash',
        receiverPhone: '0912345678',
        shippingAddress: '12 Test Street',
        subtotal,
        shippingFee,
        totalAmount: subtotal + shippingFee,
      },
    });
  await mk(1, 'DELIVERED', 270000, 30000); // 300,000 -> revenue
  await mk(2, 'DELIVERED', 500000, 30000); // 530,000 -> revenue
  await mk(3, 'PENDING', 170000, 30000); // 200,000 -> open
  await mk(4, 'CANCELLED', 900000, 0); // 900,000 -> NOT revenue, NOT open
  const last = await mk(5, 'SHIPPING', 1000000, 0); // 1,000,000 -> open
  const after = await dash();
  check(after.orders.total === before.orders.total + 5, 'order total +5');
  check(after.orders.byStatus.DELIVERED === before.orders.byStatus.DELIVERED + 2 && after.orders.byStatus.PENDING === before.orders.byStatus.PENDING + 1 && after.orders.byStatus.CANCELLED === before.orders.byStatus.CANCELLED + 1 && after.orders.byStatus.SHIPPING === before.orders.byStatus.SHIPPING + 1 && after.orders.byStatus.CONFIRMED === before.orders.byStatus.CONFIRMED, 'byStatus changed by exactly (DELIVERED +2, PENDING +1, CANCELLED +1, SHIPPING +1)');
  check(after.orders.revenue - before.orders.revenue === 830000, 'revenue +830,000 (300,000 + 530,000): the cancelled 900,000 order is excluded');
  check(after.orders.openOrdersValue - before.orders.openOrdersValue === 1200000, 'openOrdersValue +1,200,000 (200,000 pending + 1,000,000 shipping)');
  check(after.recentOrders[0]?.orderNumber === last.orderNumber && after.recentOrders[0].customer.id === cust.id && after.recentOrders.every((o, i, a) => i === 0 || a[i - 1].id > o.id || new Date(a[i - 1].createdAt) >= new Date(o.createdAt)), 'recentOrders: the newest order is first and the list is newest-first');

  section('5. Low stock');
  const category = await prisma.category.findFirstOrThrow({ orderBy: { id: 'asc' } });
  const product = await prisma.product.create({
    data: {
      name: `ZZ Adash Product ${stamp}`,
      slug: `${PREFIX}${stamp}`,
      basePrice: 100000,
      categoryId: category.id,
      variants: {
        create: [
          { sku: `ZZAD-${stamp}-A`, size: 'A', colorName: 'Black', stockQuantity: 0 },
          { sku: `ZZAD-${stamp}-B`, size: 'B', colorName: 'Black', stockQuantity: 3 },
          { sku: `ZZAD-${stamp}-C`, size: 'C', colorName: 'Black', stockQuantity: 50 },
        ],
      },
    },
  });
  let low = (await dash()).lowStock;
  check(low.count === before.lowStock.count + 2, 'two new low-stock variants (stock 0 and 3) raise the count by 2; stock 50 does not');
  await prisma.product.update({ where: { id: product.id }, data: { isActive: false } });
  low = (await dash()).lowStock;
  check(low.count === before.lowStock.count, 'variants of an inactive product are not counted');
  r = await call('GET', `/admin/dashboard?x=${GHOST}`, { cookie: admin.cookie });
  check(r.status === 200 && errCode(r) === undefined, 'unknown query parameters are ignored');
}

kit.run(main, cleanup);