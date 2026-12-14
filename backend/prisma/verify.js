// backend/prisma/verify.js
// Run: npm run db:verify
// Checks the seeded data and proves the database constraints really work.
// Every "must be rejected" attempt runs inside a transaction that is ALWAYS rolled back,
// so this script can never leave bad data behind, even when a constraint is missing.

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
let failures = 0;

const ok = (message) => console.log(`  PASS  ${message}`);
const bad = (message) => {
  failures++;
  console.log(`  FAIL  ${message}`);
};
const check = (condition, message) => (condition ? ok(message) : bad(message));
const section = (title) => console.log(`\n${title}`);

const ROLLBACK = new Error('ROLLBACK');

// Runs `action(tx)` inside a transaction that is always rolled back.
// If the action throws, the matcher decides whether it was the expected rejection.
// If the action succeeds, the database ACCEPTED bad data (the rollback undoes it).
async function expectRejected(label, action, matcher) {
  try {
    await prisma.$transaction(async (tx) => {
      await action(tx);
      throw ROLLBACK;
    });
  } catch (error) {
    if (error === ROLLBACK) {
      bad(`${label}: the database ACCEPTED this, but it should have been rejected (rolled back)`);
    } else if (matcher(error)) {
      ok(label);
    } else {
      bad(`${label}: rejected, but with an unexpected error: ${error.code ?? ''} ${String(error.message).trim().split('\n').pop()}`);
    }
  }
}

async function inRolledBackTransaction(work) {
  try {
    await prisma.$transaction(async (tx) => {
      await work(tx);
      throw ROLLBACK;
    });
  } catch (error) {
    if (error !== ROLLBACK) throw error;
  }
}

// CHECK violation = SQLSTATE 23514
const isCheckViolation = (e) => /check constraint|23514/i.test(String(e.message));
// UNIQUE violation = Prisma P2002
const isUniqueViolation = (e) => e.code === 'P2002';
// Foreign key blocks. Prisma onDelete: Restrict creates "ON DELETE RESTRICT", which PostgreSQL
// reports as SQLSTATE 23001 (restrict_violation). Prisma maps only 23503 to P2003, so 23001
// arrives as a raw connector error. Both mean "still referenced, delete refused".
const isForeignKeyBlock = (e) =>
  e.code === 'P2003' || /23001|23503|violates RESTRICT setting|foreign key constraint/i.test(String(e.message));

const EXPECTED_CHECKS = [
  'Product_basePrice_positive',
  'ProductVariant_priceOverride_positive',
  'ProductVariant_stock_nonnegative',
  'ProductVariant_colorHex_format',
  'ProductImage_sortOrder_nonnegative',
  'CartItem_quantity_positive',
  'OrderItem_quantity_positive',
  'OrderItem_unitPrice_nonnegative',
  'Order_amounts_nonnegative',
  'Order_total_matches',
  'SavedOutfit_budget_positive',
  'User_email_lowercase',
];

const EXPECTED_INDEXES = [
  'User_email_key',
  'ProductVariant_sku_key',
  'ProductVariant_productId_size_colorName_key',
  'CartItem_cartId_variantId_key',
  'Cart_userId_key',
  'Review_userId_productId_key',
  'Notification_orderId_key',
];

async function main() {
  // ───────────── 1. Row counts ─────────────
  section('1. Row counts');
  const counts = {
    users: await prisma.user.count(),
    categories: await prisma.category.count(),
    styles: await prisma.style.count(),
    products: await prisma.product.count(),
    variants: await prisma.productVariant.count(),
    images: await prisma.productImage.count(),
    productStyles: await prisma.productStyle.count(),
    carts: await prisma.cart.count(),
    cartItems: await prisma.cartItem.count(),
    orders: await prisma.order.count(),
    orderItems: await prisma.orderItem.count(),
    statusHistory: await prisma.orderStatusHistory.count(),
    savedOutfits: await prisma.savedOutfit.count(),
    reviews: await prisma.review.count(),
    notifications: await prisma.notification.count(),
  };
  console.table(counts);
  check(counts.users === 3, '3 demo users exist');
  check(counts.categories === 13 && counts.styles === 6, '13 categories and 6 styles exist');
  check(counts.products >= 45, 'at least 45 products exist');
  check(counts.orders === 4 && counts.statusHistory >= 4, '4 sample orders with status history exist');

  // ───────────── 2. Catalog integrity ─────────────
  section('2. Catalog integrity');
  const products = await prisma.product.findMany({
    select: {
      slug: true,
      isActive: true,
      category: { select: { outfitSlot: true } },
      images: { select: { isPrimary: true } },
      styles: { select: { styleId: true } },
      variants: { select: { stockQuantity: true, isActive: true } },
    },
  });
  const active = products.filter((p) => p.isActive);
  check(
    active.every((p) => p.images.length > 0 && p.images.filter((i) => i.isPrimary).length === 1),
    'every active product has images and exactly one primary image',
  );
  check(active.every((p) => p.styles.length > 0), 'every active product has at least one style');
  check(active.every((p) => p.variants.length > 0), 'every active product has at least one variant');
  check(products.some((p) => !p.isActive), 'an inactive product exists (to test hiding it from customers)');
  check(
    active.some((p) => p.variants.every((v) => v.stockQuantity === 0)),
    'a fully sold-out product exists (to test excluding it from recommendations)',
  );
  const otherActive = active.filter((p) => !p.variants.every((v) => v.stockQuantity === 0));
  check(
    otherActive.every((p) => p.variants.some((v) => v.stockQuantity > 0)),
    'every other active product has at least one in-stock variant',
  );
  check(
    active.some((p) => p.variants.some((v) => v.stockQuantity === 0)) &&
      active.some((p) => p.variants.some((v) => v.stockQuantity > 0 && v.stockQuantity <= 3)),
    'sold-out and low-stock variants both exist (to test stock handling)',
  );

  // ───────────── 3. Outfit Finder readiness ─────────────
  section('3. Outfit Finder readiness (in-stock active products per slot)');
  const perSlot = {};
  for (const p of active) {
    if (p.variants.some((v) => v.isActive && v.stockQuantity > 0)) {
      const slot = p.category.outfitSlot;
      perSlot[slot] = (perSlot[slot] ?? 0) + 1;
    }
  }
  console.table(perSlot);
  for (const slot of ['TOP', 'BOTTOM', 'OUTERWEAR', 'FULL_BODY', 'SHOES', 'ACCESSORY']) {
    check((perSlot[slot] ?? 0) >= 2, `slot ${slot} has at least 2 in-stock products`);
  }
  const perStyle = await prisma.productStyle.groupBy({ by: ['styleId'], _count: { productId: true } });
  check(
    perStyle.length === 6 && perStyle.every((s) => s._count.productId >= 3),
    'every style is tagged on at least 3 products',
  );

  // ───────────── 4. Order consistency ─────────────
  section('4. Order consistency');
  const orders = await prisma.order.findMany({
    include: { items: true, statusHistory: { orderBy: { createdAt: 'asc' } } },
  });
  for (const o of orders) {
    const itemsTotal = o.items.reduce((sum, i) => sum + i.unitPrice.toNumber() * i.quantity, 0);
    check(itemsTotal === o.subtotal.toNumber(), `${o.orderNumber}: items add up to the subtotal`);
    check(
      o.totalAmount.toNumber() === o.subtotal.toNumber() + o.shippingFee.toNumber(),
      `${o.orderNumber}: total = subtotal + shipping`,
    );
    check(
      o.statusHistory.at(-1)?.status === o.status,
      `${o.orderNumber}: last history entry matches current status (${o.status})`,
    );
  }

  // ───────────── 5. Constraint inventory (read-only) ─────────────
  section('5. Constraint inventory in PostgreSQL');
  const checkRows = await prisma.$queryRaw`SELECT conname FROM pg_constraint WHERE contype = 'c'`;
  const checkNames = new Set(checkRows.map((r) => r.conname));
  for (const name of EXPECTED_CHECKS) check(checkNames.has(name), `CHECK ${name} exists`);

  const indexRows = await prisma.$queryRaw`SELECT indexname FROM pg_indexes WHERE schemaname = 'public'`;
  const indexNames = new Set(indexRows.map((r) => r.indexname));
  for (const name of EXPECTED_INDEXES) check(indexNames.has(name), `UNIQUE index ${name} exists`);

  // ───────────── 6. Constraints must reject bad data ─────────────
  section('6. Constraints (each write must be REJECTED; everything is rolled back)');
  const variant = await prisma.productVariant.findFirstOrThrow({ orderBy: { id: 'asc' } });
  const lastVariant = await prisma.productVariant.findFirstOrThrow({ orderBy: { id: 'desc' } });
  const product = await prisma.product.findFirstOrThrow({ orderBy: { id: 'asc' } });
  const cartItem = await prisma.cartItem.findFirstOrThrow({ orderBy: { id: 'asc' } });
  const cart = await prisma.cart.findFirstOrThrow({ orderBy: { id: 'asc' } });
  const order = await prisma.order.findFirstOrThrow({ orderBy: { id: 'asc' } });
  const admin = await prisma.user.findFirstOrThrow({ where: { role: 'ADMIN' } });
  const productStyle = await prisma.productStyle.findFirstOrThrow();
  const categoryInUse = await prisma.category.findFirstOrThrow({ where: { products: { some: {} } } });

  await expectRejected('negative stock', (tx) =>
    tx.productVariant.update({ where: { id: variant.id }, data: { stockQuantity: -1 } }), isCheckViolation);
  await expectRejected('product price of 0', (tx) =>
    tx.product.update({ where: { id: product.id }, data: { basePrice: 0 } }), isCheckViolation);
  await expectRejected('variant price override of 0', (tx) =>
    tx.productVariant.update({ where: { id: variant.id }, data: { priceOverride: 0 } }), isCheckViolation);
  await expectRejected('invalid color hex', (tx) =>
    tx.productVariant.update({ where: { id: variant.id }, data: { colorHex: 'red' } }), isCheckViolation);
  await expectRejected('cart quantity of 0', (tx) =>
    tx.cartItem.update({ where: { id: cartItem.id }, data: { quantity: 0 } }), isCheckViolation);
  await expectRejected('order total that does not equal subtotal + shipping', (tx) =>
    tx.order.update({ where: { id: order.id }, data: { totalAmount: order.totalAmount.toNumber() + 1 } }), isCheckViolation);
  await expectRejected('uppercase email', (tx) =>
    tx.user.update({ where: { id: admin.id }, data: { email: admin.email.toUpperCase() } }), isCheckViolation);

  await expectRejected('duplicate email', (tx) =>
    tx.user.create({ data: { email: admin.email, passwordHash: 'x', fullName: 'Duplicate' } }), isUniqueViolation);
  await expectRejected('duplicate SKU', (tx) =>
    tx.productVariant.update({ where: { id: lastVariant.id }, data: { sku: variant.sku } }), isUniqueViolation);
  await expectRejected('duplicate size + color on the same product', (tx) =>
    tx.productVariant.create({
      data: { productId: variant.productId, size: variant.size, colorName: variant.colorName, sku: 'VERIFY-DUP-SKU' },
    }), isUniqueViolation);
  await expectRejected('same variant twice in one cart', (tx) =>
    tx.cartItem.create({ data: { cartId: cartItem.cartId, variantId: cartItem.variantId } }), isUniqueViolation);
  await expectRejected('second cart for the same user', (tx) =>
    tx.cart.create({ data: { userId: cart.userId } }), isUniqueViolation);
  await expectRejected('same style tagged twice on a product', (tx) =>
    tx.productStyle.create({ data: { productId: productStyle.productId, styleId: productStyle.styleId } }), isUniqueViolation);

  await expectRejected('deleting a category that still has products (RESTRICT)', (tx) =>
    tx.category.delete({ where: { id: categoryInUse.id } }), isForeignKeyBlock);
  await expectRejected('deleting a user who has orders (RESTRICT)', (tx) =>
    tx.user.delete({ where: { id: order.userId } }), isForeignKeyBlock);

  // ───────────── 7. Patterns Phase 3 will rely on ─────────────
  section('7. Order and stock patterns (rolled back afterwards)');
  const item = await prisma.orderItem.findFirstOrThrow({ where: { productId: { not: null } } });
  await inRolledBackTransaction(async (tx) => {
    await tx.product.update({ where: { id: item.productId }, data: { basePrice: { increment: 100000 } } });
    const after = await tx.orderItem.findUniqueOrThrow({ where: { id: item.id } });
    check(after.unitPrice.equals(item.unitPrice), 'changing a product price does not change existing order items');
  });

  await inRolledBackTransaction(async (tx) => {
    const tooMany = variant.stockQuantity + 1;
    const result = await tx.productVariant.updateMany({
      where: { id: variant.id, stockQuantity: { gte: tooMany } },
      data: { stockQuantity: { decrement: tooMany } },
    });
    check(result.count === 0, 'conditional stock decrement refuses to oversell (0 rows updated)');
  });

  // ───────────── 8. Reviews and order notifications ─────────────
  section('8. Reviews and order notifications (rolled back afterwards)');
  const reviewData = { userId: order.userId, productId: product.id, rating: 5, comment: 'Verification only' };
  const notificationData = { orderId: order.id, type: 'ORDER_CREATED', title: 'Verification only', data: { test: true } };

  // Remove matching rows only inside the transaction, so existing demo data is preserved.
  await inRolledBackTransaction(async (tx) => {
    await tx.review.deleteMany({ where: { userId: reviewData.userId, productId: reviewData.productId } });
    const review = await tx.review.create({ data: reviewData });
    check(review.isVisible && review.rating === 5, 'review is visible by default and stores rating');
    const hidden = await tx.review.update({ where: { id: review.id }, data: { isVisible: false } });
    check(!hidden.isVisible, 'review can be hidden');
    await tx.notification.deleteMany({ where: { orderId: order.id } });
    const notice = await tx.notification.create({ data: notificationData });
    check(!notice.isRead && notice.readAt === null && notice.data.test === true, 'new notification is unread and stores JSON');
    const read = await tx.notification.update({ where: { id: notice.id }, data: { isRead: true, readAt: new Date() } });
    check(read.isRead && read.readAt !== null, 'notification can be marked read');
  });

  await expectRejected('duplicate review for the same user and product', async (tx) => {
    await tx.review.deleteMany({ where: { userId: reviewData.userId, productId: reviewData.productId } });
    await tx.review.create({ data: reviewData });
    await tx.review.create({ data: reviewData });
  }, isUniqueViolation);
  await expectRejected('second notification for the same order', async (tx) => {
    await tx.notification.deleteMany({ where: { orderId: order.id } });
    await tx.notification.create({ data: notificationData });
    await tx.notification.create({ data: notificationData });
  }, isUniqueViolation);
  await expectRejected('review references a nonexistent user', (tx) =>
    tx.review.create({ data: { ...reviewData, userId: -1 } }), isForeignKeyBlock);
  await expectRejected('review references a nonexistent product', (tx) =>
    tx.review.create({ data: { ...reviewData, productId: -1 } }), isForeignKeyBlock);
  await expectRejected('notification references a nonexistent order', (tx) =>
    tx.notification.create({ data: { ...notificationData, orderId: -1 } }), isForeignKeyBlock);

  console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) FAILED. Copy this output and send it to me.`);
}

main()
  .catch((error) => {
    failures++;
    console.error('Verification crashed:', error);
  })
  .finally(async () => {
    await prisma.$disconnect();
    if (failures > 0) process.exitCode = 1;
  });