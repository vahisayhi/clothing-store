import { prisma } from '../prisma/client.js';
import { ApiError } from '../utils/ApiError.js';

const notFoundProduct = () => ApiError.notFound('Product not found.', 'PRODUCT_NOT_FOUND');
const notFoundReview = () => ApiError.notFound('Review not found.', 'REVIEW_NOT_FOUND');

export function displayName(fullName) {
  const parts = String(fullName).trim().split(/\s+/);
  if (parts.length === 1) return parts[0];
  return `${parts.at(-1)} ${parts[0][0].toUpperCase()}.`;
}

const ownView = (r) => ({
  id: r.id,
  rating: r.rating,
  comment: r.comment,
  isVisible: r.isVisible,
  createdAt: r.createdAt,
  updatedAt: r.updatedAt,
});

async function findActiveProduct(slug) {
  const product = await prisma.product.findFirst({ where: { slug, isActive: true }, select: { id: true } });
  if (!product) throw notFoundProduct();
  return product;
}

const deliveredPurchases = (userId, productId) =>
  prisma.order.count({ where: { userId, status: 'DELIVERED', items: { some: { productId } } } });

export async function getSummary(slug) {
  const product = await findActiveProduct(slug);
  const groups = await prisma.review.groupBy({
    by: ['rating'],
    where: { productId: product.id, isVisible: true },
    _count: { _all: true },
  });
  const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let total = 0;
  let sum = 0;
  for (const group of groups) {
    distribution[group.rating] = group._count._all;
    total += group._count._all;
    sum += group.rating * group._count._all;
  }
  return { average: total ? Math.round((sum / total) * 10) / 10 : 0, total, distribution };
}

export async function listPublic(slug, { page, limit, sort }) {
  const product = await findActiveProduct(slug);
  const where = { productId: product.id, isVisible: true };
  const orderBy =
    sort === 'highest'
      ? [{ rating: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }]
      : [{ createdAt: 'desc' }, { id: 'desc' }];

  const [totalItems, rows] = await Promise.all([
    prisma.review.count({ where }),
    prisma.review.findMany({
      where,
      orderBy,
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true,
        rating: true,
        comment: true,
        createdAt: true,
        updatedAt: true,
        userId: true,
        user: { select: { fullName: true } },
      },
    }),
  ]);

  const buyers = rows.length
    ? await prisma.order.findMany({
        where: { status: 'DELIVERED', userId: { in: rows.map((r) => r.userId) }, items: { some: { productId: product.id } } },
        select: { userId: true },
        distinct: ['userId'],
      })
    : [];
  const verified = new Set(buyers.map((b) => b.userId));

  return {
    items: rows.map((r) => ({
      id: r.id,
      rating: r.rating,
      comment: r.comment,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
      displayName: displayName(r.user.fullName),
      isVerified: verified.has(r.userId),
    })),
    meta: { page, limit, totalItems, totalPages: Math.ceil(totalItems / limit) },
  };
}

export async function getMine(userId, slug) {
  const product = await findActiveProduct(slug);
  const review = await prisma.review.findUnique({ where: { userId_productId: { userId, productId: product.id } } });
  if (review) return { review: ownView(review), eligibility: { canReview: false, reason: 'ALREADY_REVIEWED' } };

  if ((await deliveredPurchases(userId, product.id)) > 0) return { review: null, eligibility: { canReview: true, reason: null } };

  const pending = await prisma.order.count({
    where: { userId, status: { in: ['PENDING', 'CONFIRMED', 'SHIPPING'] }, items: { some: { productId: product.id } } },
  });
  return { review: null, eligibility: { canReview: false, reason: pending > 0 ? 'AWAITING_DELIVERY' : 'NOT_PURCHASED' } };
}

export async function create(userId, slug, input) {
  const product = await findActiveProduct(slug);
  if ((await deliveredPurchases(userId, product.id)) === 0) {
    throw ApiError.forbidden('You can review a product after an order containing it has been delivered.', 'REVIEW_NOT_ELIGIBLE');
  }
  try {
    const review = await prisma.review.create({ data: { userId, productId: product.id, rating: input.rating, comment: input.comment } });
    return ownView(review);
  } catch (error) {
    if (error.code === 'P2002') throw ApiError.conflict('You have already reviewed this product.', 'REVIEW_EXISTS');
    throw error;
  }
}

export async function update(userId, id, input) {
  const data = {};
  if (input.rating !== undefined) data.rating = input.rating;
  if (input.comment !== undefined) data.comment = input.comment;
  const { count } = await prisma.review.updateMany({ where: { id, userId }, data });
  if (count === 0) throw notFoundReview();
  return ownView(await prisma.review.findUniqueOrThrow({ where: { id } }));
}

export async function remove(userId, id) {
  const { count } = await prisma.review.deleteMany({ where: { id, userId } });
  if (count === 0) throw notFoundReview();
}

const adminView = (r) => ({
  id: r.id,
  rating: r.rating,
  comment: r.comment,
  isVisible: r.isVisible,
  createdAt: r.createdAt,
  updatedAt: r.updatedAt,
  product: r.product,
  customer: { displayName: displayName(r.user.fullName) },
});

const adminSelect = {
  id: true,
  rating: true,
  comment: true,
  isVisible: true,
  createdAt: true,
  updatedAt: true,
  product: { select: { id: true, name: true, slug: true } },
  user: { select: { fullName: true } },
};

export async function listAdmin({ page, limit, search, visibility, rating }) {
  const where = {};
  if (visibility) where.isVisible = visibility === 'visible';
  if (rating) where.rating = rating;
  if (search) {
    where.OR = [
      { comment: { contains: search, mode: 'insensitive' } },
      { product: { name: { contains: search, mode: 'insensitive' } } },
      { user: { fullName: { contains: search, mode: 'insensitive' } } },
    ];
  }
  const [totalItems, rows] = await Promise.all([
    prisma.review.count({ where }),
    prisma.review.findMany({
      where,
      select: adminSelect,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);
  return { items: rows.map(adminView), meta: { page, limit, totalItems, totalPages: Math.ceil(totalItems / limit) } };
}

export async function setVisibility(id, isVisible) {
  const { count } = await prisma.review.updateMany({ where: { id }, data: { isVisible } });
  if (count === 0) throw notFoundReview();
  return adminView(await prisma.review.findUniqueOrThrow({ where: { id }, select: adminSelect }));
}

export async function removeAdmin(id) {
  const { count } = await prisma.review.deleteMany({ where: { id } });
  if (count === 0) throw notFoundReview();
}