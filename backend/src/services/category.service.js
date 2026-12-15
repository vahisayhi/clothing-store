// Public categories. Only fields the storefront needs are selected, so admin-only data
// (createdAt, updatedAt) never leaves the server.
import { prisma } from '../prisma/client.js';
import { ApiError } from '../utils/ApiError.js';

const publicSelect = {
  id: true,
  name: true,
  slug: true,
  description: true,
  imageUrl: true,
  outfitSlot: true,
  // Counts ACTIVE products only, so hidden products are never revealed.
  _count: { select: { products: { where: { isActive: true } } } },
};

const toPublic = ({ _count, ...category }) => ({ ...category, productCount: _count.products });

export async function listCategories() {
  const rows = await prisma.category.findMany({
    select: publicSelect,
    // id is a tie-breaker, so the order is the same on every request
    orderBy: [{ name: 'asc' }, { id: 'asc' }],
  });
  return rows.map(toPublic);
}

export async function getCategoryBySlug(slug) {
  const row = await prisma.category.findUnique({ where: { slug }, select: publicSelect });
  if (!row) throw ApiError.notFound('Category not found.', 'CATEGORY_NOT_FOUND');
  return toPublic(row);
}