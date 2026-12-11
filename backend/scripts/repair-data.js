// backend/scripts/repair-data.js
// Run: npm run db:repair
// Repairs rows that the FIRST version of verify.js wrote into the database while the
// CHECK constraints were missing. Run it ONCE, BEFORE applying the constraints migration.
// It never deletes seed data and is safe to run repeatedly (a clean database is untouched).
import { registerVerified } from './lib/session.js';
import { PrismaClient } from '@prisma/client';
import { PRODUCTS, COLOR_HEX, slugify } from '../prisma/seed-data/catalog.js';

const prisma = new PrismaClient();

const catalog = new Map(PRODUCTS.map((p) => [slugify(p.name), p]));
const HEX = /^#[0-9A-Fa-f]{6}$/;
// Quantities the seed created for the sample cart of customer An
const SEED_CART_QTY = { 'relaxed-poplin-shirt': 1, 'washed-baseball-cap': 2 };

let fixed = 0;
let manual = 0;
const log = (message) => console.log(`  ${message}`);

async function main() {
  console.log('Repairing rows left behind by the first db:verify run...\n');

  // 1. Test user created by the "duplicate email" test (verify.js used passwordHash "x")
  const removed = await prisma.user.deleteMany({ where: { fullName: 'Duplicate', passwordHash: 'x' } });
  log(`test users removed: ${removed.count}`);
  fixed += removed.count;

  // 2. Emails must be lowercase (this must run AFTER step 1, or it could collide)
  for (const u of await prisma.user.findMany({ select: { id: true, email: true } })) {
    const lower = u.email.toLowerCase();
    if (lower === u.email) continue;
    try {
      await prisma.user.update({ where: { id: u.id }, data: { email: lower } });
      log(`user ${u.id}: email lowercased -> ${lower}`);
      fixed++;
    } catch (error) {
      if (error.code !== 'P2002') throw error;
      log(`user ${u.id}: MANUAL FIX NEEDED, "${lower}" already belongs to another account`);
      manual++;
    }
  }

  // 3. Negative stock -> 0 (the seeded value of the affected variant was 0)
  const stock = await prisma.productVariant.updateMany({
    where: { stockQuantity: { lt: 0 } },
    data: { stockQuantity: 0 },
  });
  log(`variants with negative stock reset to 0: ${stock.count}`);
  fixed += stock.count;

  // 4. Product price <= 0 -> restore the price from catalog.js
  const badProducts = await prisma.product.findMany({
    where: { basePrice: { lte: 0 } },
    select: { id: true, slug: true },
  });
  for (const p of badProducts) {
    const item = catalog.get(p.slug);
    if (!item) {
      log(`product ${p.id} (${p.slug}): MANUAL FIX NEEDED, not found in catalog.js`);
      manual++;
      continue;
    }
    await prisma.product.update({ where: { id: p.id }, data: { basePrice: item.price } });
    log(`product ${p.id} (${p.slug}): basePrice restored to ${item.price}`);
    fixed++;
  }

  // 5. Variant priceOverride <= 0 -> recompute exactly as the seed does (surcharge or null)
  const badOverrides = await prisma.productVariant.findMany({
    where: { priceOverride: { lte: 0 } },
    include: { product: { select: { slug: true } } },
  });
  for (const v of badOverrides) {
    const item = catalog.get(v.product.slug);
    const extra = item?.surcharge?.[v.size] ?? 0;
    const value = item && extra > 0 ? item.price + extra : null;
    await prisma.productVariant.update({ where: { id: v.id }, data: { priceOverride: value } });
    log(`variant ${v.id} (${v.sku}): priceOverride -> ${value}`);
    fixed++;
  }

  // 6. Invalid color hex -> restore from the color name
  const withHex = await prisma.productVariant.findMany({
    where: { colorHex: { not: null } },
    select: { id: true, sku: true, colorName: true, colorHex: true },
  });
  for (const v of withHex.filter((x) => !HEX.test(x.colorHex))) {
    const hex = COLOR_HEX[v.colorName] ?? null;
    await prisma.productVariant.update({ where: { id: v.id }, data: { colorHex: hex } });
    log(`variant ${v.id} (${v.sku}): colorHex "${v.colorHex}" -> ${hex}`);
    fixed++;
  }

  // 7. Cart quantity <= 0 -> the quantity the seed used
  const badCartItems = await prisma.cartItem.findMany({
    where: { quantity: { lte: 0 } },
    include: { variant: { include: { product: { select: { slug: true } } } } },
  });
  for (const item of badCartItems) {
    const qty = SEED_CART_QTY[item.variant.product.slug] ?? 1;
    await prisma.cartItem.update({ where: { id: item.id }, data: { quantity: qty } });
    log(`cart item ${item.id}: quantity -> ${qty}`);
    fixed++;
  }

  // 8. Order total must equal subtotal + shippingFee
  for (const o of await prisma.order.findMany()) {
    const expected = o.subtotal.plus(o.shippingFee);
    if (o.totalAmount.equals(expected)) continue;
    await prisma.order.update({ where: { id: o.id }, data: { totalAmount: expected } });
    log(`order ${o.orderNumber}: totalAmount ${o.totalAmount} -> ${expected}`);
    fixed++;
  }

  console.log(`\nDone. Rows repaired: ${fixed}. Needing manual attention: ${manual}.`);
  if (manual > 0) {
    console.log('Send me this output before running the migration.');
    process.exitCode = 1;
  } else {
    console.log('You can now apply the constraints migration.');
  }
}

main()
  .catch((error) => {
    console.error('Repair failed:', error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());