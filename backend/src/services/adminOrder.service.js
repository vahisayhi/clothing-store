// Admin order management. Status changes follow ALLOWED_TRANSITIONS (utils/orderStatus.js), the same
// map the customer cancel rules come from. Stock is restored ONLY when an order becomes CANCELLED,
// in the same transaction as the status change and the history row.
//
// Exactly-once restore: the status change is a CONDITIONAL update (WHERE id AND status = <status we
// read>). Concurrent requests (admin or customer) queue on the row lock; after the first one commits
// the others match 0 rows and fail, so only the winner restores stock.
import { prisma } from '../prisma/client.js';
import { ApiError } from '../utils/ApiError.js';
import { fieldError } from '../utils/dbErrors.js';
import { ALLOWED_TRANSITIONS } from '../utils/orderStatus.js';
import { restoreOrderStock } from '../utils/orderStock.js';
import { toNumber } from '../utils/pricing.js';

const TX = { maxWait: 5000, timeout: 10000 };
const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const notFound = () => ApiError.notFound('Order not found.', 'ORDER_NOT_FOUND');

const customerSelect = { id: true, fullName: true, email: true };

const listSelect = {
  id: true,
  orderNumber: true,
  status: true,
  paymentMethod: true,
  receiverName: true,
  receiverPhone: true,
  subtotal: true,
  shippingFee: true,
  totalAmount: true,
  createdAt: true,
  user: { select: customerSelect },
  items: { select: { quantity: true } },
};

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
  updatedAt: true,
  user: { select: { ...customerSelect, phone: true } },
  items: {
    orderBy: { id: 'asc' },
    select: { id: true, productId: true, variantId: true, productName: true, sku: true, size: true, colorName: true, imageUrl: true, unitPrice: true, quantity: true },
  },
  statusHistory: {
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: { status: true, note: true, createdAt: true, changedBy: { select: { id: true, fullName: true } } },
  },
};

const units = (items) => items.reduce((sum, i) => sum + i.quantity, 0);

function toListItem(o) {
  return {
    id: o.id,
    orderNumber: o.orderNumber,
    status: o.status,
    paymentMethod: o.paymentMethod,
    itemCount: units(o.items),
    subtotal: toNumber(o.subtotal),
    shippingFee: toNumber(o.shippingFee),
    totalAmount: toNumber(o.totalAmount),
    createdAt: o.createdAt,
    receiverName: o.receiverName,
    receiverPhone: o.receiverPhone,
    customer: o.user,
  };
}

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
    itemCount: units(o.items),
    createdAt: o.createdAt,
    updatedAt: o.updatedAt,
    allowedNextStatuses: ALLOWED_TRANSITIONS[o.status] ?? [],
    customer: o.user,
    // Purchase-time snapshots only: current product prices are never used
    items: o.items.map((i) => {
      const unitPrice = toNumber(i.unitPrice);
      return { ...i, unitPrice, subtotal: round2(unitPrice * i.quantity) };
    }),
    statusHistory: o.statusHistory.map((h) => ({ status: h.status, note: h.note, createdAt: h.createdAt, changedBy: h.changedBy })),
  };
}

export async function listOrders({ page, limit, status, search }) {
  const where = {};
  if (status) where.status = status;
  if (search) {
    where.OR = [
      { orderNumber: { contains: search, mode: 'insensitive' } },
      { receiverName: { contains: search, mode: 'insensitive' } },
      { receiverPhone: { contains: search } },
      { user: { email: { contains: search, mode: 'insensitive' } } },
      { user: { fullName: { contains: search, mode: 'insensitive' } } },
    ];
  }
  const [totalItems, rows] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      select: listSelect,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);
  return { items: rows.map(toListItem), meta: { page, limit, totalItems, totalPages: Math.ceil(totalItems / limit) } };
}

export async function getOrder(id) {
  const row = await prisma.order.findUnique({ where: { id }, select: detailSelect });
  if (!row) throw notFound();
  return toDetail(row);
}

export async function updateOrderStatus(adminId, orderId, { status, note }) {
  await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId }, select: { id: true, status: true } });
    if (!order) throw notFound();

    const allowed = ALLOWED_TRANSITIONS[order.status] ?? [];
    if (order.status === status) {
      throw fieldError(409, 'INVALID_STATUS_TRANSITION', `The order is already ${status}.`, 'status', { allowed });
    }
    if (!allowed.includes(status)) {
      throw fieldError(
        409,
        'INVALID_STATUS_TRANSITION',
        `An order that is ${order.status} cannot become ${status}.`,
        'status',
        { allowed },
      );
    }

    // The gate: only matches while the status is still what we read
    const { count } = await tx.order.updateMany({ where: { id: orderId, status: order.status }, data: { status } });
    if (count === 0) {
      throw new ApiError(409, 'ORDER_STATUS_CONFLICT', 'This order was changed by someone else. Please reload and try again.');
    }

    if (status === 'CANCELLED') await restoreOrderStock(tx, orderId); // only the winner gets here

    await tx.orderStatusHistory.create({
      data: {
        orderId,
        status,
        changedById: adminId, // the logged-in admin, never a client-supplied id
        note: note ?? (status === 'CANCELLED' ? 'Cancelled by admin' : null),
      },
    });
  }, TX);

  return getOrder(orderId);
}