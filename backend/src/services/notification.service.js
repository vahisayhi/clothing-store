import { LOW_STOCK_THRESHOLD } from '../config/inventory.js';
import { prisma } from '../prisma/client.js';
import { ApiError } from '../utils/ApiError.js';
import { toNumber } from '../utils/pricing.js';

const select = {
  id: true,
  type: true,
  title: true,
  data: true,
  isRead: true,
  readAt: true,
  createdAt: true,
  order: { select: { id: true, orderNumber: true, status: true, totalAmount: true, createdAt: true } },
};

export async function createOrderNotification(tx, orderId, lines) {
  const order = await tx.order.findUniqueOrThrow({ where: { id: orderId }, select: { orderNumber: true } });
  const variants = await tx.productVariant.findMany({
    where: { id: { in: lines.map((line) => line.variantId) } },
    select: { id: true, sku: true, size: true, colorName: true, stockQuantity: true, product: { select: { id: true, name: true } } },
  });
  const byId = new Map(variants.map((variant) => [variant.id, variant]));

  const items = lines.map((line) => {
    const variant = byId.get(line.variantId);
    return {
      productId: variant.product.id,
      variantId: variant.id,
      productName: variant.product.name,
      sku: variant.sku,
      colorName: variant.colorName,
      size: variant.size,
      quantity: line.quantity,
      stockAfter: variant.stockQuantity,
    };
  });

  await tx.notification.create({
    data: { type: 'ORDER_CREATED', orderId, title: `New order ${order.orderNumber}`, data: { items } },
  });
}

function toView(row) {
  const items = Array.isArray(row.data?.items) ? row.data.items : [];
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    isRead: row.isRead,
    readAt: row.readAt,
    createdAt: row.createdAt,
    order: {
      id: row.order.id,
      orderNumber: row.order.orderNumber,
      status: row.order.status,
      totalAmount: toNumber(row.order.totalAmount),
      createdAt: row.order.createdAt,
    },
    items: items.map((item) => ({ ...item, isLowStock: item.stockAfter <= LOW_STOCK_THRESHOLD })),
    lowStockThreshold: LOW_STOCK_THRESHOLD,
  };
}

export async function listNotifications({ page, limit, unreadOnly }) {
  const where = unreadOnly ? { isRead: false } : {};
  const [totalItems, rows] = await Promise.all([
    prisma.notification.count({ where }),
    prisma.notification.findMany({
      where,
      select,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);
  return { items: rows.map(toView), meta: { page, limit, totalItems, totalPages: Math.ceil(totalItems / limit) } };
}

export const unreadCount = () => prisma.notification.count({ where: { isRead: false } });

export async function markRead(id) {
  await prisma.notification.updateMany({ where: { id, isRead: false }, data: { isRead: true, readAt: new Date() } });
  const row = await prisma.notification.findUnique({ where: { id }, select });
  if (!row) throw ApiError.notFound('Notification not found.', 'NOTIFICATION_NOT_FOUND');
  return toView(row);
}

export async function markAllRead() {
  const { count } = await prisma.notification.updateMany({ where: { isRead: false }, data: { isRead: true, readAt: new Date() } });
  return count;
}