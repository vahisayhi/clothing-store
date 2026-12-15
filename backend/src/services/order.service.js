// Checkout and customer order logic. Knows nothing about HTTP.
//  - The customer is always the userId passed in (taken from the verified session).
//  - Prices, totals and shipping are computed HERE from the database, never from the client.
//  - Checkout and cancellation each run in ONE transaction: everything commits or nothing does.
import { randomInt } from 'node:crypto';
import { calculateShippingFee } from '../config/shipping.js';
import { prisma } from '../prisma/client.js';
import { ApiError } from '../utils/ApiError.js';
import { CUSTOMER_CANCELLABLE } from '../utils/orderStatus.js';
import { effectivePrice, toNumber } from '../utils/pricing.js';
import { createOrderNotification } from './notification.service.js';
const TX_OPTIONS = { maxWait: 5000, timeout: 10000 };
const MAX_ATTEMPTS = 3;
const IMAGE_ORDER = [{ isPrimary: 'desc' }, { sortOrder: 'asc' }, { id: 'asc' }];

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

const orderNotFound = () => ApiError.notFound('Order not found.', 'ORDER_NOT_FOUND');
const emptyCart = () => ApiError.badRequest('Your cart is empty.', 'CART_EMPTY');

// ───────────── Transaction runner ─────────────
// Retries the WHOLE transaction when PostgreSQL reports a deadlock / write conflict (Prisma P2034),
// or when a random order number collided with an existing one (unique index on orderNumber).
async function runTransaction(work, conflict) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await prisma.$transaction(work, TX_OPTIONS);
    } catch (error) {
      const deadlock = error.code === 'P2034';
      const numberTaken = error.code === 'P2002' && String(error.meta?.target ?? '').includes('orderNumber');
      if (!deadlock && !numberTaken) throw error;
      if (attempt >= MAX_ATTEMPTS) {
        if (deadlock) throw new ApiError(409, conflict.code, conflict.message);
        throw error;
      }
    }
  }
}

const CHECKOUT_CONFLICT = { code: 'CHECKOUT_CONFLICT', message: 'Your order could not be completed because of heavy traffic. Please try again.' };
const CANCEL_CONFLICT = { code: 'CONFLICT', message: 'The order could not be cancelled right now. Please try again.' };

function generateOrderNumber() {
  const ymd = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  return `FS-${ymd}-${String(randomInt(0, 1_000_000)).padStart(6, '0')}`;
}

// ───────────── Availability rules (same rules as the cart) ─────────────

const PROBLEM_STATUS = { VARIANT_UNAVAILABLE: 400, OUT_OF_STOCK: 409, INSUFFICIENT_STOCK: 409 };

function classify(variant, quantity) {
  if (!variant || !variant.isActive || !variant.product.isActive) return 'VARIANT_UNAVAILABLE';
  if (variant.stockQuantity <= 0) return 'OUT_OF_STOCK';
  if (quantity > variant.stockQuantity) return 'INSUFFICIENT_STOCK';
  return null;
}

function toProblem(cartItemId, variant, quantity, code) {
  const name = `${variant.product.name} (${variant.size} / ${variant.colorName})`;
  const message =
    code === 'VARIANT_UNAVAILABLE'
      ? `${name} is no longer available.`
      : code === 'OUT_OF_STOCK'
        ? `${name} is out of stock.`
        : `Only ${variant.stockQuantity} of ${name} available (you have ${quantity} in your cart).`;
  return {
    field: 'cart',
    cartItemId,
    variantId: variant.id,
    code,
    message,
    availableStock: code === 'VARIANT_UNAVAILABLE' ? 0 : Math.max(variant.stockQuantity, 0),
  };
}

// The first problem decides the error code; `details` lists every problem item.
const problemError = (problems) =>
  new ApiError(PROBLEM_STATUS[problems[0].code], problems[0].code, problems[0].message, problems);

// A conditional stock update changed 0 rows: look again to say WHY (still inside the transaction).
async function deductionError(tx, item) {
  const fresh = await tx.productVariant.findUnique({
    where: { id: item.variant.id },
    select: {
      id: true,
      size: true,
      colorName: true,
      isActive: true,
      stockQuantity: true,
      product: { select: { name: true, isActive: true } },
    },
  });
  const code = classify(fresh, item.quantity);
  if (!code) return new ApiError(409, CHECKOUT_CONFLICT.code, 'Your cart changed while ordering. Please try again.');
  return problemError([toProblem(item.id, fresh, item.quantity, code)]);
}

// ───────────── Reading orders ─────────────

const detailSelect = {
  id: true,
  orderNumber: true,
  status: true,
  paymentMethod: true,
  receiverName: true,
  receiverPhone: true,
  shippingAddress: true,
  note: true,
  subtotal: true,
  shippingFee: true,
  totalAmount: true,
  createdAt: true,
  items: {
    orderBy: { id: 'asc' },
    select: {
      id: true,
      productName: true,
      sku: true,
      size: true,
      colorName: true,
      imageUrl: true,
      unitPrice: true,
      quantity: true,
      product: { select: { slug: true } }, // null if the product was removed later
    },
  },
  statusHistory: {
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: { status: true, note: true, createdAt: true },
  },
};

const listSelect = {
  id: true,
  orderNumber: true,
  status: true,
  paymentMethod: true,
  subtotal: true,
  shippingFee: true,
  totalAmount: true,
  createdAt: true,
  items: {
    orderBy: { id: 'asc' },
    select: { productName: true, imageUrl: true, size: true, colorName: true, quantity: true },
  },
};

const sumQuantity = (items) => items.reduce((sum, i) => sum + i.quantity, 0);

function toDetail(o) {
  return {
    id: o.id,
    orderNumber: o.orderNumber,
    status: o.status,
    paymentMethod: o.paymentMethod,
    receiverName: o.receiverName,
    receiverPhone: o.receiverPhone,
    shippingAddress: o.shippingAddress,
    note: o.note,
    subtotal: toNumber(o.subtotal),
    shippingFee: toNumber(o.shippingFee),
    totalAmount: toNumber(o.totalAmount),
    itemCount: sumQuantity(o.items),
    canCancel: CUSTOMER_CANCELLABLE.includes(o.status),
    createdAt: o.createdAt,
    // Purchase-time snapshots only: current product prices are never used here
    items: o.items.map((i) => {
      const unitPrice = toNumber(i.unitPrice);
      return {
        id: i.id,
        productName: i.productName,
        productSlug: i.product?.slug ?? null,
        sku: i.sku,
        size: i.size,
        colorName: i.colorName,
        imageUrl: i.imageUrl,
        unitPrice,
        quantity: i.quantity,
        subtotal: round2(unitPrice * i.quantity),
      };
    }),
    statusHistory: o.statusHistory,
  };
}

function toListItem(o) {
  return {
    id: o.id,
    orderNumber: o.orderNumber,
    status: o.status,
    paymentMethod: o.paymentMethod,
    itemCount: sumQuantity(o.items),
    subtotal: toNumber(o.subtotal),
    shippingFee: toNumber(o.shippingFee),
    totalAmount: toNumber(o.totalAmount),
    createdAt: o.createdAt,
    items: o.items.slice(0, 3), // preview for the history page
  };
}

// Ownership is part of the query: someone else's order is simply "not found"
async function readOrder(userId, orderId) {
  const row = await prisma.order.findFirst({ where: { id: orderId, userId }, select: detailSelect });
  if (!row) throw orderNotFound();
  return toDetail(row);
}

export const getOrder = readOrder;

export async function listOrders(userId, { page, limit }) {
  const where = { userId };
  const [totalItems, rows] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      select: listSelect,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], // unique tie-breaker
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);
  return {
    items: rows.map(toListItem),
    meta: { page, limit, totalItems, totalPages: Math.ceil(totalItems / limit) },
  };
}

// ───────────── Checkout ─────────────

const checkoutCartSelect = {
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
          isActive: true,
          stockQuantity: true,
          priceOverride: true,
          product: {
            select: {
              id: true,
              name: true,
              basePrice: true,
              isActive: true,
              images: { select: { url: true }, orderBy: IMAGE_ORDER, take: 1 },
            },
          },
        },
      },
    },
  },
};

export async function checkout(userId, input) {
  const orderId = await runTransaction(async (tx) => {
    // 1) Lock the cart row: a second checkout by the same customer waits here, then sees an empty cart
    const locked = await tx.cart.updateMany({ where: { userId }, data: { updatedAt: new Date() } });
    if (locked.count === 0) throw emptyCart();

    const cart = await tx.cart.findUnique({ where: { userId }, select: checkoutCartSelect });
    if (!cart || cart.items.length === 0) throw emptyCart();

    // 2) Validate every item; report ALL problems at once
    const problems = [];
    for (const item of cart.items) {
      const code = classify(item.variant, item.quantity);
      if (code) problems.push(toProblem(item.id, item.variant, item.quantity, code));
    }
    if (problems.length > 0) throw problemError(problems);

    // 3) Prices and totals, calculated here (nothing from the client)
    const lines = cart.items.map((item) => {
      const { variant } = item;
      const unitPrice = round2(effectivePrice(variant, variant.product.basePrice));
      return { item, unitPrice };
    });
    const subtotal = round2(lines.reduce((sum, l) => sum + round2(l.unitPrice * l.item.quantity), 0));
    const shippingFee = calculateShippingFee(subtotal);
    const totalAmount = round2(subtotal + shippingFee);

    // 4) Deduct stock. Conditional update = the real guard against overselling.
    //    Ascending variant id keeps the lock order identical across checkouts (no deadlock cycles).
    for (const item of [...cart.items].sort((a, b) => a.variant.id - b.variant.id)) {
      const { count } = await tx.productVariant.updateMany({
        where: {
          id: item.variant.id,
          isActive: true,
          stockQuantity: { gte: item.quantity },
          product: { isActive: true },
        },
        data: { stockQuantity: { decrement: item.quantity } },
      });
      if (count !== 1) throw await deductionError(tx, item); // aborts and rolls back everything
    }

    // 5) Order + snapshots + first history row
    const order = await tx.order.create({
      data: {
        orderNumber: generateOrderNumber(),
        userId,
        status: 'PENDING',
        paymentMethod: input.paymentMethod,
        receiverName: input.receiverName,
        receiverPhone: input.receiverPhone,
        shippingAddress: input.shippingAddress,
        note: input.note ?? null,
        subtotal,
        shippingFee,
        totalAmount,
        items: {
          create: lines.map(({ item, unitPrice }) => ({
            productId: item.variant.product.id,
            variantId: item.variant.id,
            productName: item.variant.product.name, // snapshot
            sku: item.variant.sku, // snapshot
            size: item.variant.size, // snapshot
            colorName: item.variant.colorName, // snapshot
            imageUrl: item.variant.product.images[0]?.url ?? null, // snapshot
            unitPrice, // snapshot of the price at purchase time
            quantity: item.quantity,
          })),
        },
        statusHistory: { create: { status: 'PENDING', changedById: userId, note: null } },
      },
      select: { id: true },
    });
    await createOrderNotification(
      tx,
      order.id,
      lines.map(({ item }) => ({ variantId: item.variant.id, quantity: item.quantity })),
    );
    // 6) Clear the cart (the cart row itself stays). Only reached when everything above succeeded.
    await tx.cartItem.deleteMany({ where: { cartId: cart.id } });

    return order.id;
  }, CHECKOUT_CONFLICT);

  return readOrder(userId, orderId);
}

// ───────────── Cancellation ─────────────
// No payment is captured for Cash on Delivery, so there is nothing to refund here.
// A future payment gateway would add its refund call to this function.

export async function cancelOrder(userId, orderId, reason) {
  await runTransaction(async (tx) => {
    // The conditional update is the gate: it only matches a PENDING order owned by this user.
    // Concurrent requests queue on the row lock; after the first commits, the others match 0 rows.
    const { count } = await tx.order.updateMany({
      where: { id: orderId, userId, status: { in: CUSTOMER_CANCELLABLE } },
      data: { status: 'CANCELLED' },
    });

    if (count === 0) {
      const existing = await tx.order.findFirst({ where: { id: orderId, userId }, select: { status: true } });
      if (!existing) throw orderNotFound();
      throw new ApiError(
        409,
        'ORDER_NOT_CANCELLABLE',
        existing.status === 'CANCELLED'
          ? 'This order has already been cancelled.'
          : `This order can no longer be cancelled because it is ${existing.status.toLowerCase()}. Please contact support.`,
      );
    }

    // Restore stock once (we only get here for the one request that won the gate)
    const items = await tx.orderItem.findMany({
      where: { orderId, variantId: { not: null } }, // a deleted variant cannot be restored
      select: { variantId: true, quantity: true },
    });
    const perVariant = new Map();
    for (const i of items) perVariant.set(i.variantId, (perVariant.get(i.variantId) ?? 0) + i.quantity);
    for (const [variantId, quantity] of [...perVariant].sort((a, b) => a[0] - b[0])) {
      await tx.productVariant.updateMany({ where: { id: variantId }, data: { stockQuantity: { increment: quantity } } });
    }

    await tx.orderStatusHistory.create({
      data: {
        orderId,
        status: 'CANCELLED',
        changedById: userId,
        note: reason ? `Cancelled by customer: ${reason}` : 'Cancelled by customer',
      },
    });
  }, CANCEL_CONFLICT);

  return readOrder(userId, orderId);
}