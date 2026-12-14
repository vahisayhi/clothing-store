// backend/prisma/seed.js
// Resets the database content and fills it with demo data.
// WARNING: this deletes ALL existing rows. Development use only.

import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import {
  CATEGORIES,
  STYLES,
  PRODUCTS,
  COLOR_HEX,
  SIZE_SETS,
  slugify,
  productImageUrls,
  categoryImageUrl,
} from './seed-data/catalog.js';

const prisma = new PrismaClient();

const DAY_MS = 24 * 60 * 60 * 1000;
const SHIPPING_FEE = 30000; // VND, flat fee below the free-shipping threshold
const FREE_SHIPPING_FROM = 1000000; // VND

const OCC_LABEL = {
  SCHOOL: 'school',
  WORK: 'work',
  EVERYDAY: 'everyday wear',
  GOING_OUT: 'going out',
  PARTY: 'parties',
};

// Order matters only for readability. TRUNCATE ... CASCADE handles the foreign keys.
const ALL_TABLES = [
  'Notification', 'Review', 'OtpCode',
  'OrderStatusHistory', 'OrderItem', 'Order', 'SavedOutfitItem', 'SavedOutfit',
  'CartItem', 'Cart', 'ProductStyle', 'ProductImage', 'ProductVariant',
  'Product', 'Style', 'Category', 'User',
];

const sizeCode = (size) => (size === 'One Size' ? 'OS' : size.replace(/\s+/g, '').toUpperCase());
const colorCode = (color) => color.replace(/\s+/g, '').slice(0, 3).toUpperCase();
const ymd = (date) => date.toISOString().slice(0, 10).replace(/-/g, '');

// Deterministic stock so the demo is repeatable:
// about 1 in 11 variants is sold out, about 1 in 7 is low stock (2), the rest are well stocked.
function stockFor(productIndex, variantIndex) {
  if ((productIndex * 5 + variantIndex) % 11 === 0) return 0;
  if ((productIndex + variantIndex) % 7 === 0) return 2;
  return 8 + ((productIndex * 3 + variantIndex * 5) % 23);
}

async function firstInStock(slug, qty = 1) {
  const variant = await prisma.productVariant.findFirst({
    where: { product: { slug }, isActive: true, stockQuantity: { gte: qty } },
    orderBy: { id: 'asc' },
    include: { product: { include: { images: { where: { isPrimary: true } } } } },
  });
  if (!variant) throw new Error(`Seed error: no in-stock variant found for "${slug}"`);
  return variant;
}

async function main() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to run the demo seed with NODE_ENV=production.');
  }

  console.log('Clearing existing data...');
  await prisma.$executeRawUnsafe(
    `TRUNCATE TABLE ${ALL_TABLES.map((t) => `"${t}"`).join(', ')} RESTART IDENTITY CASCADE`,
  );

  // ───── Users ─────
  console.log('Creating users...');
  const admin = await prisma.user.create({
    data: {
      email: 'admin@example.com',
      passwordHash: await bcrypt.hash('Admin@12345', 10),
      fullName: 'Store Admin',
      phone: '0901000001',
      role: 'ADMIN',
      emailVerifiedAt: new Date(),
    },
  });
  const an = await prisma.user.create({
    data: {
      email: 'an.nguyen@example.com',
      passwordHash: await bcrypt.hash('Customer@12345', 10),
      fullName: 'Nguyen Van An',
      phone: '0901000002',
      defaultAddress: '12 Nguyen Trai, Thanh Xuan, Hanoi',
      role: 'CUSTOMER',
      emailVerifiedAt: new Date(),
    },
  });
  const binh = await prisma.user.create({
    data: {
      email: 'binh.tran@example.com',
      passwordHash: await bcrypt.hash('Customer@12345', 10),
      fullName: 'Tran Thi Binh',
      phone: '0901000003',
      defaultAddress: '45 Le Loi, District 1, Ho Chi Minh City',
      role: 'CUSTOMER',
      emailVerifiedAt: new Date(),
    },
  });

  // ───── Categories & styles ─────
  console.log('Creating categories and styles...');
  const categoryIds = {};
  for (const c of CATEGORIES) {
    const row = await prisma.category.create({
      data: {
        name: c.name,
        slug: c.slug,
        description: c.blurb,
        imageUrl: categoryImageUrl(c.slug),
        outfitSlot: c.slot,
      },
    });
    categoryIds[c.slug] = row.id;
  }

  const styleIds = {};
  const styleNames = {};
  for (const s of STYLES) {
    const row = await prisma.style.create({
      data: { name: s.name, slug: s.slug, description: s.description },
    });
    styleIds[s.slug] = row.id;
    styleNames[s.slug] = s.name;
  }

  // ───── Products, images, variants ─────
  console.log(`Creating ${PRODUCTS.length} products with variants and images...`);
  const catBySlug = Object.fromEntries(CATEGORIES.map((c) => [c.slug, c]));
  const perCategory = {};
  let variantTotal = 0;

  for (const [index, p] of PRODUCTS.entries()) {
    const cat = catBySlug[p.cat];
    if (!cat) throw new Error(`Seed error: unknown category "${p.cat}" for "${p.name}"`);

    perCategory[p.cat] = (perCategory[p.cat] ?? 0) + 1;
    const code = `${cat.code}${String(perCategory[p.cat]).padStart(2, '0')}`; // e.g. TS01
    const slug = slugify(p.name);

    const variants = [];
    let v = 0;
    for (const color of p.colors) {
      for (const size of SIZE_SETS[cat.sizes]) {
        const surcharge = p.surcharge?.[size] ?? 0;
        variants.push({
          sku: `${code}-${sizeCode(size)}-${colorCode(color)}`,
          size,
          colorName: color,
          colorHex: COLOR_HEX[color],
          stockQuantity: p.soldOut ? 0 : stockFor(index, v),
          priceOverride: surcharge > 0 ? p.price + surcharge : null,
          isActive: true,
        });
        v++;
      }
    }
    variantTotal += variants.length;

    const description =
      `${cat.blurb} A ${p.styles.map((s) => styleNames[s]).join(' / ').toLowerCase()} piece ` +
      `that works for ${p.occ.map((o) => OCC_LABEL[o]).join(', ')}.`;

    await prisma.product.create({
      data: {
        name: p.name,
        slug,
        description,
        basePrice: p.price,
        categoryId: categoryIds[p.cat],
        season: p.season ?? 'ALL_SEASON',
        audience: p.aud ?? 'UNISEX',
        occasions: p.occ,
        isActive: !p.inactive,
        isFeatured: Boolean(p.featured),
        // Spread creation dates so "newest" sorting is meaningful (later in the list = newer)
        createdAt: new Date(Date.now() - (PRODUCTS.length - index) * DAY_MS),
        styles: { create: p.styles.map((s) => ({ styleId: styleIds[s] })) },
        images: {
          create: productImageUrls(slug).map((url, i) => ({
            url,
            altText: `${p.name} - view ${i + 1}`,
            sortOrder: i,
            isPrimary: i === 0,
          })),
        },
        variants: { create: variants },
      },
    });
  }

  // ───── Sample cart (customer An) ─────
  console.log('Creating sample cart...');
  const cartShirt = await firstInStock('relaxed-poplin-shirt', 1);
  const cartCap = await firstInStock('washed-baseball-cap', 2);
  await prisma.cart.create({
    data: {
      userId: an.id,
      items: {
        create: [
          { variantId: cartShirt.id, quantity: 1 },
          { variantId: cartCap.id, quantity: 2 },
        ],
      },
    },
  });

  // ───── Sample orders (with price snapshots, status history and stock deduction) ─────
  console.log('Creating sample orders...');
  let orderSeq = 0;
  const STATUS_PATH = {
    PENDING: ['PENDING'],
    CONFIRMED: ['PENDING', 'CONFIRMED'],
    SHIPPING: ['PENDING', 'CONFIRMED', 'SHIPPING'],
    DELIVERED: ['PENDING', 'CONFIRMED', 'SHIPPING', 'DELIVERED'],
    CANCELLED: ['PENDING', 'CANCELLED'],
  };

  async function createSeedOrder({ user, status, daysAgo, lines, receiverName, receiverPhone, shippingAddress, note }) {
    const createdAt = new Date(Date.now() - daysAgo * DAY_MS);

    const items = [];
    for (const { slug, qty } of lines) {
      items.push({ variant: await firstInStock(slug, qty), qty });
    }
    const priceOf = (variant) => (variant.priceOverride ?? variant.product.basePrice).toNumber();

    const subtotal = items.reduce((sum, { variant, qty }) => sum + priceOf(variant) * qty, 0);
    const shippingFee = subtotal >= FREE_SHIPPING_FROM ? 0 : SHIPPING_FEE;
    orderSeq += 1;

    await prisma.order.create({
      data: {
        orderNumber: `FS-${ymd(createdAt)}-${String(orderSeq).padStart(4, '0')}`,
        userId: user.id,
        status,
        paymentMethod: 'COD',
        receiverName,
        receiverPhone,
        shippingAddress,
        note: note ?? null,
        subtotal,
        shippingFee,
        totalAmount: subtotal + shippingFee,
        createdAt,
        items: {
          create: items.map(({ variant, qty }) => ({
            productId: variant.productId,
            variantId: variant.id,
            productName: variant.product.name, // snapshot
            sku: variant.sku, // snapshot
            size: variant.size, // snapshot
            colorName: variant.colorName, // snapshot
            imageUrl: variant.product.images[0]?.url ?? null, // snapshot
            unitPrice: priceOf(variant), // snapshot of the price at purchase time
            quantity: qty,
          })),
        },
        statusHistory: {
          create: STATUS_PATH[status].map((s, i) => ({
            status: s,
            changedById: i === 0 ? user.id : admin.id,
            note: s === 'CANCELLED' ? 'Cancelled at the customer\'s request' : null,
            createdAt: new Date(createdAt.getTime() + i * 6 * 60 * 60 * 1000),
          })),
        },
      },
    });

    // Cancelled orders have their stock restored, so only deduct for the others
    if (status !== 'CANCELLED') {
      for (const { variant, qty } of items) {
        await prisma.productVariant.update({
          where: { id: variant.id },
          data: { stockQuantity: { decrement: qty } },
        });
      }
    }
  }

  await createSeedOrder({
    user: an, status: 'DELIVERED', daysAgo: 20,
    lines: [
      { slug: 'essential-cotton-tee', qty: 2 },
      { slug: 'straight-fit-jeans', qty: 1 },
      { slug: 'everyday-canvas-sneakers', qty: 1 },
    ],
    receiverName: 'Nguyen Van An', receiverPhone: '0901000002',
    shippingAddress: '12 Nguyen Trai, Thanh Xuan, Hanoi',
  });
  await createSeedOrder({
    user: an, status: 'SHIPPING', daysAgo: 3,
    lines: [
      { slug: 'classic-fleece-hoodie', qty: 1 },
      { slug: 'jogger-sweatpants', qty: 1 },
    ],
    receiverName: 'Nguyen Van An', receiverPhone: '0901000002',
    shippingAddress: '12 Nguyen Trai, Thanh Xuan, Hanoi',
    note: 'Please call before delivery.',
  });
  await createSeedOrder({
    user: binh, status: 'PENDING', daysAgo: 0,
    lines: [
      { slug: 'oxford-button-down-shirt', qty: 1 },
      { slug: 'classic-penny-loafers', qty: 1 },
    ],
    receiverName: 'Tran Thi Binh', receiverPhone: '0901000003',
    shippingAddress: '45 Le Loi, District 1, Ho Chi Minh City',
  });
  await createSeedOrder({
    user: binh, status: 'CANCELLED', daysAgo: 10,
    lines: [{ slug: 'wide-leg-baggy-jeans', qty: 1 }],
    receiverName: 'Tran Thi Binh', receiverPhone: '0901000003',
    shippingAddress: '45 Le Loi, District 1, Ho Chi Minh City',
  });

  // ───── Sample saved outfit (customer An) ─────
  console.log('Creating sample saved outfit...');
  const outfitProducts = await prisma.product.findMany({
    where: { slug: { in: ['essential-cotton-tee', 'straight-fit-jeans', 'everyday-canvas-sneakers'] } },
    include: { category: true },
  });
  await prisma.savedOutfit.create({
    data: {
      userId: an.id,
      name: 'Campus Casual',
      budget: 2000000,
      styleId: styleIds['casual'],
      occasion: 'SCHOOL',
      items: { create: outfitProducts.map((p) => ({ productId: p.id, slot: p.category.outfitSlot })) },
    },
  });

  console.log('\nSeed complete.');
  console.log(`  Users: 3 | Categories: ${CATEGORIES.length} | Styles: ${STYLES.length}`);
  console.log(`  Products: ${PRODUCTS.length} | Variants: ${variantTotal} | Orders: 4`);
  console.log('\nDemo accounts:');
  console.log('  Admin     admin@example.com         Admin@12345');
  console.log('  Customer  an.nguyen@example.com     Customer@12345');
  console.log('  Customer  binh.tran@example.com     Customer@12345');
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());