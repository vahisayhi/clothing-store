// Shopping cart business logic. Knows nothing about HTTP.
//  - The cart owner is always the userId passed in (taken from the verified session).
//  - Stock is CHECKED here but never reserved or deducted (checkout does that, module 3.5).
//  - Prices use utils/pricing.js effectivePrice(): priceOverride ?? product.basePrice.
import { prisma } from '../prisma/client.js';
import { ApiError } from '../utils/ApiError.js';
import { effectivePrice } from '../utils/pricing.js';
import { MAX_ITEM_QUANTITY } from '../validators/cart.validators.js';

const TX_OPTIONS = { maxWait: 5000, timeout: 10000 };

// Same image rule as the catalog (module 3.3): primary first, then sortOrder, then id.
const IMAGE_ORDER = [{ isPrimary: 'desc' }, { sortOrder: 'asc' }, { id: 'asc' }];

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

// ───────────── Reading the cart (one query, no N+1) ─────────────

const cartSelect = {
  id: true,
  items: {
    orderBy: { id: 'asc' },
    select: {
      id: true,
      quantity: true,
      variant: {
        select: {
          id: true,
          sku: true,
          size: true,
          colorName: true,
          colorHex: true,
          stockQuantity: true,
          priceOverride: true,
          isActive: true,
          product: {
            select: {
              id: true,
              name: true,
              slug: true,
              basePrice: true,
              isActive: true,
              category: { select: { id: true, name: true, slug: true } },
              images: { select: { url: true, altText: true }, orderBy: IMAGE_ORDER, take: 1 },
            },
          },
        },
      },
    },
  },
};

function toItem(item) {
  const { variant } = item;
  const { product } = variant;
  const unitPrice = round2(effectivePrice(variant, product.basePrice));

  let issue = null;
  if (!variant.isActive || !product.isActive) issue = 'UNAVAILABLE';
  else if (variant.stockQuantity <= 0) issue = 'OUT_OF_STOCK';
  else if (item.quantity > variant.stockQuantity) issue = 'INSUFFICIENT_STOCK';

  return {
    id: item.id,
    quantity: item.quantity,
    unitPrice,
    subtotal: round2(unitPrice * item.quantity),
    isAvailable: issue === null,
    issue,
    variant: {
      id: variant.id,
      sku: variant.sku,
      size: variant.size,
      colorName: variant.colorName,
      colorHex: variant.colorHex,
      stockQuantity: variant.stockQuantity,
    },
    product: {
      id: product.id,
      name: product.name,
      slug: product.slug,
      image: product.images[0] ?? null,
      category: product.category,
    },
  };
}

function toCart(row) {
  const items = row.items.map(toItem);
  return {
    id: row.id,
    items,
    itemCount: items.reduce((sum, i) => sum + i.quantity, 0), // total units, not distinct rows
    subtotal: round2(items.reduce((sum, i) => sum + i.subtotal, 0)),
    hasIssues: items.some((i) => i.issue !== null),
  };
}

async function readCart(userId) {
  const row = await prisma.cart.findUniqueOrThrow({ where: { userId }, select: cartSelect });
  return toCart(row);
}

// ───────────── Cart row helpers ─────────────

// Returns the user's cart id, creating the cart on first use. Safe if two requests race:
// the unique index on Cart.userId rejects the second insert and we read the winner's row.
async function ensureCart(userId) {
  const existing = await prisma.cart.findUnique({ where: { userId }, select: { id: true } });
  if (existing) return existing.id;
  try {
    return (await prisma.cart.create({ data: { userId }, select: { id: true } })).id;
  } catch (error) {
    if (error.code !== 'P2002') throw error;
    return (await prisma.cart.findUniqueOrThrow({ where: { userId }, select: { id: true } })).id;
  }
}

// Locks the cart row until the transaction ends (an UPDATE takes a row lock in PostgreSQL),
// so concurrent changes to the same cart run one after another. Returns null if no cart exists.
async function lockCart(tx, userId) {
  const { count } = await tx.cart.updateMany({ where: { userId }, data: { updatedAt: new Date() } });
  if (count === 0) return null;
  const cart = await tx.cart.findUnique({ where: { userId }, select: { id: true } });
  return cart?.id ?? null;
}

// ───────────── Rules ─────────────

const cartItemNotFound = () => ApiError.notFound('Cart item not found.', 'CART_ITEM_NOT_FOUND');

const fail = (status, code, message, field, extra = {}) =>
  new ApiError(status, code, message, [{ field, message, ...extra }]);

const variantCheckSelect = {
  id: true,
  isActive: true,
  stockQuantity: true,
  product: { select: { isActive: true } },
};

// `wanted` is the quantity the cart row would end up with.
function assertCanHold(variant, wanted, alreadyInCart, fields) {
  if (!variant || !variant.isActive || !variant.product.isActive) {
    throw fail(400, 'VARIANT_UNAVAILABLE', 'This product is no longer available.', fields.variant);
  }
  if (variant.stockQuantity <= 0) {
    throw fail(409, 'OUT_OF_STOCK', 'This item is out of stock.', fields.variant, { availableStock: 0 });
  }
  if (wanted > variant.stockQuantity) {
    const message =
      alreadyInCart > 0
        ? `You already have ${alreadyInCart} in your cart and only ${variant.stockQuantity} are available.`
        : `Only ${variant.stockQuantity} available.`;
    throw fail(409, 'INSUFFICIENT_STOCK', message, fields.quantity, { availableStock: variant.stockQuantity });
  }
  if (wanted > MAX_ITEM_QUANTITY) {
    throw fail(409, 'CART_QUANTITY_LIMIT', `You can have at most ${MAX_ITEM_QUANTITY} of one item in your cart.`, fields.quantity);
  }
}

// Same variantId several times in one request -> one entry with the summed quantity.
// `index` remembers the first position so errors can point at it.
function aggregate(items) {
  const byVariant = new Map();
  items.forEach((item, index) => {
    const entry = byVariant.get(item.variantId);
    if (entry) entry.quantity += item.quantity;
    else byVariant.set(item.variantId, { variantId: item.variantId, quantity: item.quantity, index });
  });
  return [...byVariant.values()];
}

// ───────────── Public API of the service ─────────────

export async function getCart(userId) {
  await ensureCart(userId);
  return readCart(userId);
}

// Used by POST /cart/items (one item) and POST /cart/items/bulk (many). All or nothing.
export async function addItems(userId, items, { bulk = false } = {}) {
  const entries = aggregate(items);
  await ensureCart(userId);

  await prisma.$transaction(async (tx) => {
    const cartId = await lockCart(tx, userId);
    if (!cartId) throw ApiError.notFound('Cart not found.', 'CART_NOT_FOUND');

    const ids = entries.map((e) => e.variantId);
    const variants = await tx.productVariant.findMany({ where: { id: { in: ids } }, select: variantCheckSelect });
    const existing = await tx.cartItem.findMany({
      where: { cartId, variantId: { in: ids } },
      select: { variantId: true, quantity: true },
    });
    const variantById = new Map(variants.map((v) => [v.id, v]));
    const inCart = new Map(existing.map((c) => [c.variantId, c.quantity]));

    // 1) Validate everything first; the first problem aborts the whole operation
    for (const entry of entries) {
      const already = inCart.get(entry.variantId) ?? 0;
      const field = (name) => (bulk ? `items.${entry.index}.${name}` : name);
      assertCanHold(variantById.get(entry.variantId), already + entry.quantity, already, {
        variant: field('variantId'),
        quantity: field('quantity'),
      });
    }

    // 2) Write. The cart row is locked, so no other request can change these rows meanwhile.
    for (const entry of entries) {
      const quantity = (inCart.get(entry.variantId) ?? 0) + entry.quantity;
      await tx.cartItem.upsert({
        where: { cartId_variantId: { cartId, variantId: entry.variantId } },
        create: { cartId, variantId: entry.variantId, quantity },
        update: { quantity },
      });
    }
  }, TX_OPTIONS);

  return readCart(userId);
}

// Sets an ABSOLUTE quantity (not an increment) on one of the caller's own items.
export async function updateItemQuantity(userId, itemId, quantity) {
  await prisma.$transaction(async (tx) => {
    const cartId = await lockCart(tx, userId);
    if (!cartId) throw cartItemNotFound();

    // Ownership is part of the query: another user's item simply is not found
    const item = await tx.cartItem.findFirst({
      where: { id: itemId, cart: { userId } },
      select: { id: true, variant: { select: variantCheckSelect } },
    });
    if (!item) throw cartItemNotFound();

    assertCanHold(item.variant, quantity, 0, { variant: 'id', quantity: 'quantity' });
    await tx.cartItem.update({ where: { id: item.id }, data: { quantity } });
  }, TX_OPTIONS);

  return readCart(userId);
}

export async function removeItem(userId, itemId) {
  // Ownership inside the query; no cart or someone else's item -> count 0 -> 404
  const { count } = await prisma.cartItem.deleteMany({ where: { id: itemId, cart: { userId } } });
  if (count === 0) throw cartItemNotFound();
  return readCart(userId);
}