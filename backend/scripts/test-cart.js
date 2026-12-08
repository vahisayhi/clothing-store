// backend/scripts/test-cart.js
// Run (with the server running in another terminal): npm run test:cart
// Uses ONLY its own temporary users and products (prefixes "test.cart." and "zz-cart-test-").
// Seed products, demo users and the demo cart are never modified.

import { prisma } from '../src/prisma/client.js';

const BASE = process.env.BASE_URL ?? 'http://localhost:5000/api';
const stamp = Date.now();
const emailA = `test.cart.a.${stamp}@example.com`;
const emailB = `test.cart.b.${stamp}@example.com`;
const password = 'Test@12345';
const SLUG = `zz-cart-test-${stamp}`;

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

const cartOf = (r) => r.json?.data?.cart;
const itemOf = (r, variantId) => cartOf(r)?.items?.find((i) => i.variant.id === variantId);
const errCode = (r) => r.json?.error?.code;

// Raw database reads (independent of the API)
const dbItems = (userId) =>
    prisma.cartItem.findMany({ where: { cart: { userId } }, select: { id: true, variantId: true, quantity: true }, orderBy: { id: 'asc' } });
const resetCart = (userId) => prisma.cartItem.deleteMany({ where: { cart: { userId } } });
const setVariant = (id, data) => prisma.productVariant.update({ where: { id }, data });

// Removes ONLY records created by this script (also leftovers from a crashed earlier run).
async function cleanup() {
    await prisma.product.deleteMany({ where: { slug: { startsWith: 'zz-cart-test-' } } }); // variants + cart items cascade
    await prisma.user.deleteMany({ where: { email: { startsWith: 'test.cart.' } } }); // carts cascade
}

async function main() {
    console.log(`Testing ${BASE}\n`);
    await cleanup();

    // ───────────── Setup: dedicated test data ─────────────
    const category = await prisma.category.findFirstOrThrow({ orderBy: { id: 'asc' } });
    const product = await prisma.product.create({
        data: {
            name: `ZZ Cart Test Product ${stamp}`,
            slug: SLUG,
            description: 'Temporary product created by test-cart.js',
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
                    { sku: `ZZCT-${stamp}-S`, size: 'S', colorName: 'Test Black', stockQuantity: 20 },
                    { sku: `ZZCT-${stamp}-M`, size: 'M', colorName: 'Test Black', stockQuantity: 3, priceOverride: 250000 },
                    { sku: `ZZCT-${stamp}-L`, size: 'L', colorName: 'Test Black', stockQuantity: 0 },
                    { sku: `ZZCT-${stamp}-XL`, size: 'XL', colorName: 'Test Black', stockQuantity: 10, isActive: false },
                    { sku: `ZZCT-${stamp}-XXL`, size: 'XXL', colorName: 'Test Black', stockQuantity: 5 },
                ],
            },
        },
        include: { variants: true },
    });
    const inactiveProduct = await prisma.product.create({
        data: {
            name: `ZZ Cart Test Inactive ${stamp}`,
            slug: `${SLUG}-inactive`,
            basePrice: 100000,
            categoryId: category.id,
            isActive: false,
            variants: { create: [{ sku: `ZZCT-${stamp}-IN`, size: 'S', colorName: 'Test Black', stockQuantity: 10 }] },
        },
        include: { variants: true },
    });
    const bySize = Object.fromEntries(product.variants.map((v) => [v.size, v]));
    const V = {
        ok: bySize.S, // stock 20, base price 200,000
        priced: bySize.M, // stock 3, override 250,000
        soldOut: bySize.L, // stock 0
        inactive: bySize.XL, // inactive variant
        conc: bySize.XXL, // stock 5 (concurrency test)
        ofInactiveProduct: inactiveProduct.variants[0],
    };
    const initialStock = { ok: 20, priced: 3, soldOut: 0, inactive: 10, conc: 5 };

    let r = await call('POST', '/auth/register', { body: { email: emailA, password, fullName: 'Cart Tester A' } });
    const cookieA = cookieFrom(r.setCookie);
    const userA = r.json?.data?.user;
    r = await call('POST', '/auth/register', { body: { email: emailB, password, fullName: 'Cart Tester B' } });
    const cookieB = cookieFrom(r.setCookie);
    const userB = r.json?.data?.user;
    r = await call('POST', '/auth/login', { body: { email: 'admin@example.com', password: 'Admin@12345' } });
    const cookieAdmin = cookieFrom(r.setCookie);
    const adminUser = r.json?.data?.user;
    check(Boolean(cookieA && cookieB && userA?.id && userB?.id), 'setup: two temporary customers and 2 test products were created');
    check(Boolean(cookieAdmin) && adminUser?.role === 'ADMIN', 'setup: the seeded admin can log in (login only, nothing is modified)');
    if (!cookieA || !cookieB || !cookieAdmin) throw new Error('Setup failed, cannot continue.');
    const adminCartsBefore = await prisma.cart.count({ where: { userId: adminUser.id } });

    // ───────────── 1. Authentication and role ─────────────
    console.log('\n1. Only logged-in CUSTOMERS can use the cart');
    const endpoints = [
        ['GET', '/cart'],
        ['POST', '/cart/items', { variantId: V.ok.id, quantity: 1 }],
        ['POST', '/cart/items/bulk', { items: [{ variantId: V.ok.id, quantity: 1 }] }],
        ['PATCH', '/cart/items/1', { quantity: 1 }],
        ['DELETE', '/cart/items/1'],
    ];
    for (const [method, path, body] of endpoints) {
        r = await call(method, path, { body });
        check(r.status === 401, `${method} ${path} without a cookie returns 401`);
    }
    for (const [method, path, body] of endpoints) {
        r = await call(method, path, { body, cookie: cookieAdmin });
        check(r.status === 403 && errCode(r) === 'FORBIDDEN', `${method} ${path} as ADMIN returns 403 FORBIDDEN`);
    }
    check((await prisma.cart.count({ where: { userId: adminUser.id } })) === adminCartsBefore, 'the admin attempts created no cart');

    // ───────────── 2. Empty cart ─────────────
    console.log('\n2. Empty cart');
    r = await call('GET', '/cart', { cookie: cookieA });
    const empty = cartOf(r);
    check(r.status === 200 && r.json?.success === true && sameKeys(empty, ['id', 'items', 'itemCount', 'subtotal', 'hasIssues']), 'GET /cart returns the cart with the documented fields');
    check(Array.isArray(empty?.items) && empty.items.length === 0 && empty.itemCount === 0 && empty.subtotal === 0 && empty.hasIssues === false, 'a new cart is empty: no items, itemCount 0, subtotal 0');
    check((await prisma.cart.count({ where: { userId: userA.id } })) === 1, 'the cart row was created on first access');
    r = await call('GET', '/cart', { cookie: cookieA });
    check(cartOf(r)?.id === empty.id && (await prisma.cart.count({ where: { userId: userA.id } })) === 1, 'a second GET reuses the same cart (no duplicate carts)');

    // ───────────── 3. Add an item ─────────────
    console.log('\n3. Add an item');
    r = await call('POST', '/cart/items', { cookie: cookieA, body: { variantId: V.ok.id, quantity: 2 } });
    let item = itemOf(r, V.ok.id);
    check(r.status === 200 && r.json?.success === true && cartOf(r)?.items?.length === 1 && item?.quantity === 2, 'a valid variant is added with quantity 2');
    check(item && sameKeys(item, ['id', 'quantity', 'unitPrice', 'subtotal', 'isAvailable', 'issue', 'variant', 'product']), 'each item has exactly the documented fields');
    check(item && sameKeys(item.variant, ['id', 'sku', 'size', 'colorName', 'colorHex', 'stockQuantity']) && sameKeys(item.product, ['id', 'name', 'slug', 'image', 'category']), 'variant and product blocks have exactly the documented fields');
    check(item?.variant.size === 'S' && item.variant.colorName === 'Test Black' && item.variant.sku === V.ok.sku && item.variant.stockQuantity === 20, 'size, color, SKU and stock are included');
    check(item?.product.image?.url === '/placeholders/test-primary.svg', 'the primary image is chosen (primary first, then sortOrder)');
    check(item?.product.category?.slug === category.slug, 'the category is included');
    check(item?.unitPrice === 200000 && item.subtotal === 400000 && cartOf(r).subtotal === 400000 && cartOf(r).itemCount === 2, 'unit price, item subtotal, cart subtotal and itemCount are correct');
    check(!/passwordHash|priceOverride|basePrice|isActive|updatedAt|createdAt|userId|cartId/.test(r.text), 'no internal or sensitive fields are exposed');

    // ───────────── 4. Adding the same variant again ─────────────
    console.log('\n4. The same variant increases the quantity');
    r = await call('POST', '/cart/items', { cookie: cookieA, body: { variantId: V.ok.id, quantity: 3 } });
    check(r.status === 200 && cartOf(r).items.length === 1 && itemOf(r, V.ok.id)?.quantity === 5, '2 + 3 = 5 in a single cart row');
    const rows = await dbItems(userA.id);
    check(rows.length === 1 && rows[0].quantity === 5, 'the database has exactly one row for that variant');
    check((await prisma.productVariant.findUnique({ where: { id: V.ok.id } })).stockQuantity === 20, 'stock was not deducted or reserved');
    r = await call('POST', '/cart/items', { cookie: cookieA, body: { variantId: String(V.ok.id), quantity: '1' } });
    check(r.status === 200 && itemOf(r, V.ok.id)?.quantity === 6, 'digit strings are accepted for variantId and quantity');
    r = await call('PATCH', `/cart/items/${rows[0].id}`, { cookie: cookieA, body: { quantity: 5 } });
    check(r.status === 200 && itemOf(r, V.ok.id)?.quantity === 5, '(reset the quantity back to 5)');

    // ───────────── 5. Effective price ─────────────
    console.log('\n5. Effective price and totals');
    r = await call('POST', '/cart/items', { cookie: cookieA, body: { variantId: V.priced.id, quantity: 1 } });
    const priced = itemOf(r, V.priced.id);
    check(priced?.unitPrice === 250000 && priced.subtotal === 250000, 'a variant with priceOverride uses it (250,000, not the base price 200,000)');
    check(itemOf(r, V.ok.id)?.unitPrice === 200000, 'a variant without an override uses the product base price');
    check(cartOf(r).itemCount === 6 && cartOf(r).subtotal === 1250000, 'itemCount is total units (6) and subtotal is 5 x 200,000 + 250,000 = 1,250,000');
    check(typeof cartOf(r).subtotal === 'number' && typeof priced.unitPrice === 'number' && /"unitPrice":\d/.test(r.text) && !/"(unitPrice|subtotal)":"/.test(r.text), 'prices are JSON numbers, not strings');

    // ───────────── 6. Rejections ─────────────
    console.log('\n6. Invalid or unavailable items are rejected (and change nothing)');
    const before = await dbItems(userA.id);
    const rejections = [
        ['a variant of an inactive product', { variantId: V.ofInactiveProduct.id, quantity: 1 }, 400, 'VARIANT_UNAVAILABLE'],
        ['an inactive variant', { variantId: V.inactive.id, quantity: 1 }, 400, 'VARIANT_UNAVAILABLE'],
        ['a variant that does not exist', { variantId: 2000000000, quantity: 1 }, 400, 'VARIANT_UNAVAILABLE'],
        ['a sold-out variant', { variantId: V.soldOut.id, quantity: 1 }, 409, 'OUT_OF_STOCK'],
        ['a quantity above stock (5 wanted, 5 available is OK, 6 is not)', { variantId: V.conc.id, quantity: 6 }, 409, 'INSUFFICIENT_STOCK'],
        ['a quantity that pushes the cart above stock (1 in cart + 3 > 3)', { variantId: V.priced.id, quantity: 3 }, 409, 'INSUFFICIENT_STOCK'],
        ['quantity 0', { variantId: V.ok.id, quantity: 0 }, 400, 'VALIDATION_ERROR'],
        ['a negative quantity', { variantId: V.ok.id, quantity: -1 }, 400, 'VALIDATION_ERROR'],
        ['quantity 100 (maximum is 99)', { variantId: V.ok.id, quantity: 100 }, 400, 'VALIDATION_ERROR'],
        ['a fractional quantity', { variantId: V.ok.id, quantity: 1.5 }, 400, 'VALIDATION_ERROR'],
        ['a non-numeric quantity', { variantId: V.ok.id, quantity: 'abc' }, 400, 'VALIDATION_ERROR'],
        ['a boolean quantity', { variantId: V.ok.id, quantity: true }, 400, 'VALIDATION_ERROR'],
        ['a null quantity', { variantId: V.ok.id, quantity: null }, 400, 'VALIDATION_ERROR'],
        ['a missing quantity', { variantId: V.ok.id }, 400, 'VALIDATION_ERROR'],
        ['a missing variantId', { quantity: 1 }, 400, 'VALIDATION_ERROR'],
        ['variantId 0', { variantId: 0, quantity: 1 }, 400, 'VALIDATION_ERROR'],
        ['a non-numeric variantId', { variantId: 'abc', quantity: 1 }, 400, 'VALIDATION_ERROR'],
        ['a fractional variantId', { variantId: 1.5, quantity: 1 }, 400, 'VALIDATION_ERROR'],
    ];
    for (const [label, body, status, code] of rejections) {
        r = await call('POST', '/cart/items', { cookie: cookieA, body });
        check(r.status === status && errCode(r) === code, `${label} -> ${status} ${code}`);
    }
    r = await call('POST', '/cart/items', { cookie: cookieA, body: { variantId: V.ok.id, quantity: 0 } });
    check(r.json?.error?.details?.[0]?.field === 'quantity', 'a validation error names the failing field');
    r = await call('POST', '/cart/items', { cookie: cookieA, body: { variantId: V.priced.id, quantity: 3 } });
    check(r.json?.error?.details?.[0]?.availableStock === 3, 'a stock error reports availableStock');
    check(eq(await dbItems(userA.id), before), 'none of the rejected requests changed the cart');

    // ───────────── 7. Update quantity ─────────────
    console.log('\n7. Update the quantity of your own item');
    r = await call('GET', '/cart', { cookie: cookieA });
    const pricedRow = itemOf(r, V.priced.id);
    const okRow = itemOf(r, V.ok.id);
    r = await call('PATCH', `/cart/items/${pricedRow.id}`, { cookie: cookieA, body: { quantity: 2 } });
    check(r.status === 200 && itemOf(r, V.priced.id)?.quantity === 2, 'PATCH sets an ABSOLUTE quantity (1 became 2, not 3)');
    check(cartOf(r).itemCount === 7 && cartOf(r).subtotal === 1500000, 'totals are recalculated (7 units, 1,500,000)');
    r = await call('PATCH', `/cart/items/${pricedRow.id}`, { cookie: cookieA, body: { quantity: 4 } });
    check(r.status === 409 && errCode(r) === 'INSUFFICIENT_STOCK', 'a quantity above stock is rejected (409)');
    for (const bad of [0, -1, 100, 1.5, 'abc']) {
        r = await call('PATCH', `/cart/items/${pricedRow.id}`, { cookie: cookieA, body: { quantity: bad } });
        check(r.status === 400 && errCode(r) === 'VALIDATION_ERROR', `PATCH quantity ${JSON.stringify(bad)} is rejected with 400`);
    }
    r = await call('PATCH', '/cart/items/abc', { cookie: cookieA, body: { quantity: 1 } });
    check(r.status === 400, 'PATCH with a non-numeric item id is rejected with 400');
    r = await call('PATCH', '/cart/items/0', { cookie: cookieA, body: { quantity: 1 } });
    check(r.status === 400, 'PATCH with item id 0 is rejected with 400');
    r = await call('PATCH', '/cart/items/999999999', { cookie: cookieA, body: { quantity: 1 } });
    check(r.status === 404 && errCode(r) === 'CART_ITEM_NOT_FOUND', 'PATCH on a nonexistent item returns 404 CART_ITEM_NOT_FOUND');

    // ───────────── 8. Items that become unavailable ─────────────
    console.log('\n8. Stock or availability changes after an item was added');
    await setVariant(V.ok.id, { stockQuantity: 2 }); // the cart holds 5
    r = await call('GET', '/cart', { cookie: cookieA });
    check(itemOf(r, V.ok.id)?.issue === 'INSUFFICIENT_STOCK' && itemOf(r, V.ok.id)?.isAvailable === false && cartOf(r).hasIssues === true, 'quantity above stock is flagged INSUFFICIENT_STOCK and hasIssues is true');
    r = await call('PATCH', `/cart/items/${okRow.id}`, { cookie: cookieA, body: { quantity: 5 } });
    check(r.status === 409 && errCode(r) === 'INSUFFICIENT_STOCK', 'PATCH above the current stock is rejected');
    r = await call('PATCH', `/cart/items/${okRow.id}`, { cookie: cookieA, body: { quantity: 2 } });
    check(r.status === 200 && itemOf(r, V.ok.id)?.quantity === 2 && itemOf(r, V.ok.id)?.issue === null && cartOf(r).hasIssues === false, 'PATCH down to the available stock fixes the item');
    await setVariant(V.ok.id, { stockQuantity: 0 });
    r = await call('GET', '/cart', { cookie: cookieA });
    check(itemOf(r, V.ok.id)?.issue === 'OUT_OF_STOCK', 'stock 0 is flagged OUT_OF_STOCK');
    r = await call('PATCH', `/cart/items/${okRow.id}`, { cookie: cookieA, body: { quantity: 1 } });
    check(r.status === 409 && errCode(r) === 'OUT_OF_STOCK', 'PATCH on a sold-out variant returns 409 OUT_OF_STOCK');
    await setVariant(V.ok.id, { stockQuantity: 20, isActive: false });
    r = await call('GET', '/cart', { cookie: cookieA });
    check(itemOf(r, V.ok.id)?.issue === 'UNAVAILABLE', 'an inactive variant is flagged UNAVAILABLE');
    r = await call('PATCH', `/cart/items/${okRow.id}`, { cookie: cookieA, body: { quantity: 1 } });
    check(r.status === 400 && errCode(r) === 'VARIANT_UNAVAILABLE', 'PATCH on an inactive variant returns 400 VARIANT_UNAVAILABLE');
    await setVariant(V.ok.id, { isActive: true });
    r = await call('GET', '/cart', { cookie: cookieA });
    check(cartOf(r).hasIssues === false, 'after restoring the variant there are no issues');

    // ───────────── 9. Subtotal against the database ─────────────
    console.log('\n9. Totals match an independent calculation from the database');
    const dbRows = await prisma.cartItem.findMany({ where: { cart: { userId: userA.id } }, include: { variant: { include: { product: true } } } });
    const expectedSubtotal = dbRows.reduce((s, i) => s + Number(i.variant.priceOverride ?? i.variant.product.basePrice) * i.quantity, 0);
    const expectedCount = dbRows.reduce((s, i) => s + i.quantity, 0);
    check(cartOf(r).subtotal === expectedSubtotal && cartOf(r).itemCount === expectedCount, `subtotal ${expectedSubtotal} and itemCount ${expectedCount} match the database`);

    // ───────────── 10. Bulk add ─────────────
    console.log('\n10. Bulk add');
    await resetCart(userA.id);
    r = await call('POST', '/cart/items/bulk', {
        cookie: cookieA,
        body: { items: [{ variantId: V.ok.id, quantity: 1 }, { variantId: V.priced.id, quantity: 2 }, { variantId: V.conc.id, quantity: 1 }] },
    });
    check(r.status === 200 && cartOf(r)?.items?.length === 3, 'a valid bulk request adds all three items');
    check(cartOf(r)?.itemCount === 4 && cartOf(r)?.subtotal === 900000, 'bulk totals are correct (4 units, 200,000 + 2 x 250,000 + 200,000 = 900,000)');

    r = await call('POST', '/cart/items/bulk', {
        cookie: cookieA,
        body: { items: [{ variantId: V.ok.id, quantity: 2 }, { variantId: V.ok.id, quantity: 3 }] },
    });
    const okRows = (await dbItems(userA.id)).filter((x) => x.variantId === V.ok.id);
    check(r.status === 200 && okRows.length === 1 && okRows[0].quantity === 6 && itemOf(r, V.ok.id)?.quantity === 6, 'the same variantId twice is summed: 1 in cart + 2 + 3 = 6 in ONE row');

    const snapshot = await dbItems(userA.id);
    const atomic = [
        ['a valid item plus a sold-out item', [{ variantId: V.conc.id, quantity: 1 }, { variantId: V.soldOut.id, quantity: 1 }], 409, 'OUT_OF_STOCK', 'items.1.variantId'],
        ['a valid item plus an item of an inactive product', [{ variantId: V.ok.id, quantity: 1 }, { variantId: V.ofInactiveProduct.id, quantity: 1 }], 400, 'VARIANT_UNAVAILABLE', 'items.1.variantId'],
        ['duplicates whose total exceeds stock (2 in cart + 2 + 2 > 3)', [{ variantId: V.priced.id, quantity: 2 }, { variantId: V.priced.id, quantity: 2 }], 409, 'INSUFFICIENT_STOCK', 'items.0.quantity'],
        ['an item whose total with the cart exceeds stock (1 + 5 > 5)', [{ variantId: V.conc.id, quantity: 5 }], 409, 'INSUFFICIENT_STOCK', 'items.0.quantity'],
    ];
    for (const [label, items, status, code, field] of atomic) {
        r = await call('POST', '/cart/items/bulk', { cookie: cookieA, body: { items } });
        check(r.status === status && errCode(r) === code && r.json?.error?.details?.[0]?.field === field, `${label} -> ${status} ${code}, error points at ${field}`);
        check(eq(await dbItems(userA.id), snapshot), '   and NOTHING was saved (atomic, even the valid item)');
    }

    const bulkInvalid = [
        ['an empty items list', { items: [] }, 'items'],
        ['a missing items list', {}, 'items'],
        ['items that is not a list', { items: 'abc' }, 'items'],
        ['an item with quantity 0', { items: [{ variantId: V.ok.id, quantity: 0 }] }, 'items.0.quantity'],
        ['an item without variantId', { items: [{ quantity: 1 }] }, 'items.0.variantId'],
        ['more than 50 items', { items: Array.from({ length: 51 }, () => ({ variantId: V.ok.id, quantity: 1 })) }, 'items'],
    ];
    for (const [label, body, field] of bulkInvalid) {
        r = await call('POST', '/cart/items/bulk', { cookie: cookieA, body });
        check(r.status === 400 && errCode(r) === 'VALIDATION_ERROR' && r.json?.error?.details?.[0]?.field === field, `${label} -> 400 (${field})`);
    }
    check(eq(await dbItems(userA.id), snapshot), 'invalid bulk requests changed nothing');

    // ───────────── 11. Ownership ─────────────
    console.log('\n11. A customer cannot touch another customer\'s cart');
    r = await call('POST', '/cart/items', { cookie: cookieB, body: { variantId: V.ok.id, quantity: 1 } });
    const bItemId = itemOf(r, V.ok.id)?.id;
    const bCartId = cartOf(r)?.id;
    check(r.status === 200 && Number.isInteger(bItemId), 'customer B has an item in their own cart');
    r = await call('PATCH', `/cart/items/${bItemId}`, { cookie: cookieA, body: { quantity: 3 } });
    check(r.status === 404 && errCode(r) === 'CART_ITEM_NOT_FOUND', 'A cannot update B\'s item (404, same as a nonexistent item)');
    r = await call('DELETE', `/cart/items/${bItemId}`, { cookie: cookieA });
    check(r.status === 404 && errCode(r) === 'CART_ITEM_NOT_FOUND', 'A cannot delete B\'s item (404)');
    const bRow = await prisma.cartItem.findUnique({ where: { id: bItemId } });
    check(bRow?.quantity === 1, 'B\'s item still exists with quantity 1');
    r = await call('GET', '/cart', { cookie: cookieA });
    check(!cartOf(r).items.some((i) => i.id === bItemId), 'B\'s item never appears in A\'s cart');
    r = await call('POST', '/cart/items', { cookie: cookieA, body: { variantId: V.conc.id, quantity: 1, userId: userB.id, cartId: bCartId } });
    const bRows = await dbItems(userB.id);
    check(r.status === 200 && itemOf(r, V.conc.id)?.quantity === 2 && cartOf(r).id !== bCartId, 'a userId / cartId in the body is ignored: the item went to A\'s own cart');
    check(bRows.length === 1 && bRows[0].variantId === V.ok.id, 'B\'s cart was not modified');

    // ───────────── 12. Delete ─────────────
    console.log('\n12. Delete your own item');
    r = await call('GET', '/cart', { cookie: cookieA });
    const toDelete = itemOf(r, V.priced.id);
    r = await call('DELETE', `/cart/items/${toDelete.id}`, { cookie: cookieA });
    const afterDelete = cartOf(r);
    check(r.status === 200 && !afterDelete.items.some((i) => i.id === toDelete.id) && afterDelete.items.length === 2, 'DELETE removes the item and returns the updated cart');
    check((await prisma.cartItem.findUnique({ where: { id: toDelete.id } })) === null, 'the row is gone from the database');
    check(afterDelete.itemCount === 8 && afterDelete.subtotal === 1600000, 'totals are recalculated (6 + 2 units, 8 x 200,000 = 1,600,000)');
    r = await call('DELETE', `/cart/items/${toDelete.id}`, { cookie: cookieA });
    check(r.status === 404 && errCode(r) === 'CART_ITEM_NOT_FOUND', 'deleting the same item again returns 404');
    r = await call('DELETE', '/cart/items/abc', { cookie: cookieA });
    check(r.status === 400, 'DELETE with a non-numeric id returns 400');

    // ───────────── 13. GET reflects the changes ─────────────
    console.log('\n13. GET /cart returns the updated data');
    r = await call('GET', '/cart', { cookie: cookieA });
    check(eq(cartOf(r), afterDelete), 'GET /cart is identical to the cart returned by the last change');

    // ───────────── 14. Concurrency ─────────────
    console.log('\n14. Concurrent requests cannot exceed stock');
    await resetCart(userA.id);
    const results = await Promise.all(
        Array.from({ length: 8 }, () => call('POST', '/cart/items', { cookie: cookieA, body: { variantId: V.conc.id, quantity: 1 } })),
    );
    const accepted = results.filter((x) => x.status === 200).length;
    const refused = results.filter((x) => x.status === 409).length;
    const finalRows = await dbItems(userA.id);
    check(accepted === 5 && refused === 3, `8 parallel requests for stock 5: ${accepted} accepted, ${refused} refused (expected 5 and 3)`);
    check(finalRows.length === 1 && finalRows[0].quantity === 5, 'one row with quantity exactly 5: no duplicate rows, no overselling');

    // ───────────── 15. Stock untouched ─────────────
    console.log('\n15. The cart never changes inventory');
    const stocks = await prisma.productVariant.findMany({ where: { id: { in: Object.values(V).map((v) => v.id) } }, select: { id: true, stockQuantity: true } });
    const stockOf = (v) => stocks.find((s) => s.id === v.id)?.stockQuantity;
    check(Object.entries(initialStock).every(([key, qty]) => stockOf(V[key]) === qty), 'all test variants still have their original stock');
    check((await prisma.cart.count({ where: { userId: adminUser.id } })) === adminCartsBefore, 'the admin still has no cart');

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