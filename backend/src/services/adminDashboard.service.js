// Dashboard numbers come from database aggregation (groupBy / count), never from loading all rows.
//
// REVENUE = sum of totalAmount of DELIVERED orders. Only Cash on Delivery exists, so money is
// collected at delivery. CANCELLED orders are never revenue. Orders that are still in progress
// (PENDING, CONFIRMED, SHIPPING) are reported separately as openOrdersValue.
import { prisma } from '../prisma/client.js';
import { ORDER_STATUSES } from '../utils/orderStatus.js';
import { toNumber } from '../utils/pricing.js';

const LOW_STOCK_THRESHOLD = 5;
const LOW_STOCK_LIST_SIZE = 10;
const RECENT_ORDERS = 5;
const OPEN_STATUSES = ['PENDING', 'CONFIRMED', 'SHIPPING'];

const lowStockWhere = { isActive: true, stockQuantity: { lte: LOW_STOCK_THRESHOLD }, product: { isActive: true } };

export async function getDashboard() {
  const [userGroups, productTotal, productActive, orderGroups, recent, lowStockCount, lowStockRows] = await Promise.all([
    prisma.user.groupBy({ by: ['role', 'isActive'], _count: { _all: true } }),
    prisma.product.count(),
    prisma.product.count({ where: { isActive: true } }),
    prisma.order.groupBy({ by: ['status'], _count: { _all: true }, _sum: { totalAmount: true } }),
    prisma.order.findMany({
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: RECENT_ORDERS,
      select: {
        id: true,
        orderNumber: true,
        status: true,
        totalAmount: true,
        createdAt: true,
        user: { select: { id: true, fullName: true } },
      },
    }),
    prisma.productVariant.count({ where: lowStockWhere }),
    prisma.productVariant.findMany({
      where: lowStockWhere,
      orderBy: [{ stockQuantity: 'asc' }, { id: 'asc' }],
      take: LOW_STOCK_LIST_SIZE,
      select: {
        id: true,
        sku: true,
        size: true,
        colorName: true,
        stockQuantity: true,
        product: { select: { id: true, name: true, slug: true } },
      },
    }),
  ]);

  const sumUsers = (predicate) => userGroups.filter(predicate).reduce((sum, g) => sum + g._count._all, 0);

  const byStatus = Object.fromEntries(ORDER_STATUSES.map((s) => [s, 0]));
  const value = Object.fromEntries(ORDER_STATUSES.map((s) => [s, 0]));
  for (const g of orderGroups) {
    byStatus[g.status] = g._count._all;
    value[g.status] = toNumber(g._sum.totalAmount) ?? 0;
  }

  return {
    users: {
      total: sumUsers(() => true),
      customers: sumUsers((g) => g.role === 'CUSTOMER'),
      admins: sumUsers((g) => g.role === 'ADMIN'),
      active: sumUsers((g) => g.isActive),
      inactive: sumUsers((g) => !g.isActive),
    },
    products: { total: productTotal, active: productActive, inactive: productTotal - productActive },
    orders: {
      total: Object.values(byStatus).reduce((a, b) => a + b, 0),
      byStatus,
      revenue: value.DELIVERED,
      openOrdersValue: OPEN_STATUSES.reduce((sum, s) => sum + value[s], 0),
    },
    recentOrders: recent.map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      status: o.status,
      totalAmount: toNumber(o.totalAmount),
      createdAt: o.createdAt,
      customer: o.user,
    })),
    lowStock: {
      threshold: LOW_STOCK_THRESHOLD,
      count: lowStockCount,
      items: lowStockRows.map((v) => ({
        variantId: v.id,
        sku: v.sku,
        size: v.size,
        colorName: v.colorName,
        stockQuantity: v.stockQuantity,
        product: v.product,
      })),
    },
  };
}