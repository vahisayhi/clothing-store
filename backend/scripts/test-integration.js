import { createKit, eq, errCode, GHOST, PW, prisma } from './lib/testkit.js';
import { registerVerified } from './lib/session.js';
const kit = createKit();
const { check, section, call } = kit;
const stamp = Date.now();
const P = 'zz-integ-';
const mail = (label) => `test.integ.${label}.${stamp}@example.com`;

async function cleanup() {
  await prisma.order.deleteMany({ where: { user: { email: { startsWith: 'test.integ.' } } } });
  await prisma.product.deleteMany({ where: { slug: { startsWith: P } } });
  await prisma.user.deleteMany({ where: { email: { startsWith: 'test.integ.' } } });
}

async function main() {
  const admin = await kit.makeAdmin(mail('admin'), 'Integ Admin');
  const A = await kit.makeCustomer(mail('a'), 'Integ Customer A');
  const B = await kit.makeCustomer(mail('b'), 'Integ Customer B');
  const api = (method, path, body, who = admin) => call(method, path, { body, cookie: who.cookie });

  const top = await prisma.category.findFirstOrThrow({ where: { outfitSlot: 'TOP' }, orderBy: { id: 'asc' } });
  const others = await prisma.product.findMany({ where: { NOT: { slug: { startsWith: P } } }, select: { id: true } });
  const isolate = others.map((o) => o.id);
  if (isolate.length > 200) throw new Error('More than 200 other products: the Outfit Finder isolation trick needs adjusting.');
  const seedProducts = others.length;

  let r = await api('POST', '/admin/products', { name: `ZZ Integ Product ${stamp}`, basePrice: 123000, categoryId: top.id });
  const product = r.json?.data?.product;
  if (!product) throw new Error(`setup: product not created (${r.status} ${errCode(r)})`);
  r = await api('POST', `/admin/products/${product.id}/variants`, { sku: `ZZINT-${stamp}-M`, size: 'M', colorName: 'Black', stockQuantity: 5 });
  const variant = r.json?.data?.variant;
  if (!variant) throw new Error(`setup: variant not created (${r.status} ${errCode(r)})`);

  const stock = async () => (await prisma.productVariant.findUnique({ where: { id: variant.id } })).stockQuantity;
  const finderHas = async () => {
    const x = await api('POST', '/outfit-finder/recommend', { budget: 200000, need: 'TOP', limit: 12, excludeProductIds: isolate }, A);
    return (x.json?.data?.products ?? []).some((entry) => entry.product.id === product.id);
  };
  const cartItem = async () => (await api('GET', '/cart', undefined, A)).json?.data?.cart?.items?.find((i) => i.variant.id === variant.id);
  const checkout = (who) => api('POST', '/orders', { receiverName: 'Integ Receiver', receiverPhone: '0912345678', shippingAddress: '12 Test Street, Hanoi' }, who);
  const publicProduct = () => call('GET', `/products/${product.slug}`);
  const inPublicList = async () => (await call('GET', `/products?search=${stamp}&limit=48`)).json?.data?.some((p) => p.id === product.id);

  section('1. A product created by the admin is visible everywhere');
  r = await publicProduct();
  check(r.status === 200 && r.json.data.product.inStock === true, 'the public product page shows it, in stock');
  check(await inPublicList(), 'it appears in the public catalog search');
  check(await finderHas(), 'the Outfit Finder can recommend it');

  section('2. Admin stock changes reach the cart, checkout and catalog');
  r = await api('POST', '/cart/items', { variantId: variant.id, quantity: 2 }, A);
  check(r.status === 200 && r.json.data.cart.itemCount === 2, 'customer A adds 2 units');
  await api('PATCH', `/admin/variants/${variant.id}`, { stockQuantity: 1 });
  check((await cartItem())?.issue === 'INSUFFICIENT_STOCK', 'admin lowers stock to 1: the cart flags INSUFFICIENT_STOCK');
  r = await checkout(A);
  check(r.status === 409 && errCode(r) === 'INSUFFICIENT_STOCK', 'checkout is refused (409 INSUFFICIENT_STOCK)');
  check((await stock()) === 1 && (await cartItem())?.quantity === 2, 'the failed checkout changed neither stock nor the cart');
  await api('PATCH', `/admin/variants/${variant.id}`, { stockQuantity: 0 });
  check((await cartItem())?.issue === 'OUT_OF_STOCK', 'stock 0: the cart flags OUT_OF_STOCK');
  r = await publicProduct();
  check(r.json?.data?.product?.inStock === false, 'the public page shows it sold out');
  check(!(await finderHas()), 'the Outfit Finder no longer recommends it');
  await api('PATCH', `/admin/variants/${variant.id}`, { stockQuantity: 5 });
  check((await cartItem())?.issue === null, 'stock restored: the cart issue clears');

  section('3. Deactivating a product');
  await api('PATCH', `/admin/products/${product.id}`, { isActive: false });
  r = await publicProduct();
  check(r.status === 404 && errCode(r) === 'PRODUCT_NOT_FOUND', 'the public page returns 404');
  check(!(await inPublicList()), 'it disappears from the public catalog');
  check(!(await finderHas()), 'it disappears from Outfit Finder results');
  const item = await cartItem();
  check(item?.issue === 'UNAVAILABLE', 'the cart flags it UNAVAILABLE');
  r = await api('PATCH', `/cart/items/${item.id}`, { quantity: 1 }, A);
  check(r.status === 400 && errCode(r) === 'VARIANT_UNAVAILABLE', 'changing its quantity is refused');
  r = await checkout(A);
  check(r.status === 400 && errCode(r) === 'VARIANT_UNAVAILABLE', 'checkout is refused (400 VARIANT_UNAVAILABLE)');
  await api('PATCH', `/admin/products/${product.id}`, { isActive: true });
  check((await publicProduct()).status === 200 && (await cartItem())?.issue === null, 'reactivated: visible again and the cart issue clears');

  section('4. Checkout, snapshots and ownership');
  r = await checkout(A);
  const order = r.json?.data?.order;
  check(r.status === 201 && order?.subtotal === 246000 && order.shippingFee === 30000 && order.totalAmount === 276000, 'checkout succeeds: 246,000 + 30,000 shipping = 276,000');
  check((await stock()) === 3, 'stock was deducted (5 to 3)');
  check((await cartItem()) === undefined, 'the cart is empty afterwards');
  r = await api('GET', `/admin/orders?search=${encodeURIComponent(order.orderNumber)}`);
  check(r.json?.data?.some((o) => o.id === order.id), 'the admin finds the order by its number');
  r = await api('GET', `/orders/${order.id}`, undefined, B);
  check(r.status === 404, "customer B cannot see A's order (404)");
  r = await api('PATCH', `/orders/${order.id}/cancel`, {}, B);
  check(r.status === 404, "customer B cannot cancel A's order (404)");

  section('5. Admin status changes reach the customer; cancellation restores stock once');
  r = await api('PATCH', `/admin/orders/${order.id}/status`, { status: 'CONFIRMED', note: 'Integration' });
  check(r.status === 200, 'admin confirms the order');
  r = await api('GET', `/orders/${order.id}`, undefined, A);
  check(r.json?.data?.order?.status === 'CONFIRMED' && r.json.data.order.canCancel === false && r.json.data.order.statusHistory.length === 2, 'the customer sees CONFIRMED, cannot cancel, and the history has 2 entries');
  r = await api('PATCH', `/orders/${order.id}/cancel`, {}, A);
  check(r.status === 409 && errCode(r) === 'ORDER_NOT_CANCELLABLE', 'the customer cannot cancel a CONFIRMED order');
  await api('PATCH', `/admin/products/${product.id}`, { basePrice: 999000 });
  r = await api('GET', `/orders/${order.id}`, undefined, A);
  check(r.json?.data?.order?.items?.[0]?.unitPrice === 123000 && r.json.data.order.totalAmount === 276000, 'a later price change does not change the order');
  await api('PATCH', `/admin/products/${product.id}`, { basePrice: 123000 });
  r = await api('PATCH', `/admin/orders/${order.id}/status`, { status: 'CANCELLED' });
  check(r.status === 200 && (await stock()) === 5, 'admin cancels: stock restored (3 to 5)');
  r = await api('GET', `/orders/${order.id}`, undefined, A);
  check(r.json?.data?.order?.status === 'CANCELLED', 'the customer sees CANCELLED');
  r = await api('PATCH', `/admin/orders/${order.id}/status`, { status: 'CANCELLED' });
  check(r.status === 409 && errCode(r) === 'INVALID_STATUS_TRANSITION' && (await stock()) === 5, 'a second cancel is refused and stock is not restored twice');

  section('6. Saved outfits and historical data survive product changes');
  const saved = await prisma.savedOutfit.create({ data: { userId: A.id, name: 'zz integ', budget: 1000000, items: { create: [{ productId: product.id, slot: 'TOP' }] } } });
  r = await api('GET', `/saved-outfits/${saved.id}`, undefined, B);
  check(r.status === 404, "customer B cannot see A's saved outfit (404)");
  r = await api('GET', `/saved-outfits/${saved.id}`, undefined, A);
  check(r.status === 200 && r.json.data.savedOutfit.hasIssues === false, 'the owner sees it with no issues');
  await api('PATCH', `/admin/products/${product.id}`, { isActive: false });
  r = await api('GET', `/saved-outfits/${saved.id}`, undefined, A);
  check(r.status === 200 && r.json.data.savedOutfit.items[0].issue === 'UNAVAILABLE' && r.json.data.savedOutfit.hasIssues === true, 'an inactive product: the saved outfit still loads, flagged UNAVAILABLE');
  r = await api('GET', '/saved-outfits', undefined, A);
  check(r.status === 200, 'the saved outfit list still loads');
  r = await api('GET', `/orders/${order.id}`, undefined, A);
  check(r.status === 200 && r.json.data.order.items[0].productName === product.name, 'the historical order still loads');
  r = await api('DELETE', `/admin/products/${product.id}`);
  check(r.status === 409 && errCode(r) === 'PRODUCT_HAS_ORDERS', 'the admin cannot delete a product that is in an order');

  section('7. Authorization and sessions');
  r = await api('GET', '/admin/dashboard', undefined, A);
  check(r.status === 403, 'a customer is refused on admin APIs (403)');
  r = await api('GET', '/cart', undefined, admin);
  check(r.status === 403, 'an admin is refused on the cart (403)');
  r = await api('PATCH', '/users/me', { fullName: 'Integ Renamed' }, A);
  r = await api('GET', '/auth/me', undefined, A);
  check(r.json?.data?.user?.fullName === 'Integ Renamed', 'a profile update shows up in /auth/me');
  r = await api('PATCH', '/users/me/password', { currentPassword: PW, newPassword: 'NewInteg@123' }, A);
  check(r.status === 200, 'the password is changed');
  r = await call('POST', '/auth/login', { body: { email: A.email, password: PW } });
  check(r.status === 401, 'the old password no longer works');
  r = await call('POST', '/auth/login', { body: { email: A.email, password: 'NewInteg@123' } });
  check(r.status === 200, 'the new password works');
  r = await api('PATCH', `/admin/users/${B.id}`, { isActive: false });
  check(r.status === 200, 'admin deactivates customer B');
  r = await api('GET', '/auth/me', undefined, B);
  check(r.status === 401, "B's existing session stops working immediately");
  r = await call('POST', '/auth/login', { body: { email: B.email, password: PW } });
  check(r.status === 403 && errCode(r) === 'ACCOUNT_DISABLED', 'B cannot log in (403 ACCOUNT_DISABLED)');
  r = await api('GET', `/admin/orders/${GHOST}`);
  check(r.status === 404, 'an unknown order id returns 404');

  section('8. Seed data untouched');
  check((await prisma.product.count({ where: { NOT: { slug: { startsWith: P } } } })) === seedProducts, 'the seed product count is unchanged');
}

kit.run(main, cleanup);