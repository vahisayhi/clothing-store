// Category management. Category has no isActive field, so it is really deleted, but only when
// no product (active or not) belongs to it.
import { prisma } from '../prisma/client.js';
import { ApiError } from '../utils/ApiError.js';
import { fieldError, translateUniqueError } from '../utils/dbErrors.js';
import { slugify } from '../utils/slug.js';

const TX = { maxWait: 5000, timeout: 10000 };
const UNIQUE_RULES = [
  ['slug', 'SLUG_TAKEN', 'This slug is already used by another category.', 'slug'],
  ['name', 'NAME_TAKEN', 'A category with this name already exists.', 'name'],
];
const EDITABLE = ['name', 'slug', 'description', 'imageUrl', 'outfitSlot'];
const notFound = () => ApiError.notFound('Category not found.', 'CATEGORY_NOT_FOUND');

const select = {
  id: true,
  name: true,
  slug: true,
  description: true,
  imageUrl: true,
  outfitSlot: true,
  createdAt: true,
  updatedAt: true,
  _count: { select: { products: true } }, // ALL products, inactive included
};

const toAdmin = ({ _count, ...category }, activeProductCount) => ({
  ...category,
  productCount: _count.products,
  activeProductCount,
});

export async function listCategories() {
  const [rows, active] = await Promise.all([
    prisma.category.findMany({ select, orderBy: [{ name: 'asc' }, { id: 'asc' }] }),
    prisma.product.groupBy({ by: ['categoryId'], where: { isActive: true }, _count: { _all: true } }),
  ]);
  const activeBy = new Map(active.map((g) => [g.categoryId, g._count._all]));
  return rows.map((row) => toAdmin(row, activeBy.get(row.id) ?? 0));
}

async function readCategory(id) {
  const [row, activeCount] = await Promise.all([
    prisma.category.findUnique({ where: { id }, select }),
    prisma.product.count({ where: { categoryId: id, isActive: true } }),
  ]);
  if (!row) throw notFound();
  return toAdmin(row, activeCount);
}

export async function createCategory(input) {
  const slug = input.slug ?? slugify(input.name);
  if (!slug) throw fieldError(400, 'VALIDATION_ERROR', 'Name must contain at least one letter or number.', 'name');
  try {
    const created = await prisma.category.create({
      data: {
        name: input.name,
        slug,
        description: input.description ?? null,
        imageUrl: input.imageUrl ?? null,
        outfitSlot: input.outfitSlot,
      },
      select: { id: true },
    });
    return readCategory(created.id);
  } catch (error) {
    throw translateUniqueError(error, UNIQUE_RULES);
  }
}

// Note: changing outfitSlot changes how the Outfit Finder uses the category's products.
// Already-saved outfits keep the slot they were saved with.
export async function updateCategory(id, input) {
  const data = {};
  for (const key of EDITABLE) if (input[key] !== undefined) data[key] = input[key]; // null clears description / imageUrl
  try {
    await prisma.category.update({ where: { id }, data, select: { id: true } });
  } catch (error) {
    if (error?.code === 'P2025') throw notFound();
    throw translateUniqueError(error, UNIQUE_RULES);
  }
  return readCategory(id);
}

export async function deleteCategory(id) {
  await prisma.$transaction(async (tx) => {
    const category = await tx.category.findUnique({ where: { id }, select: { id: true } });
    if (!category) throw notFound();
    const productCount = await tx.product.count({ where: { categoryId: id } });
    if (productCount > 0) {
      throw fieldError(409, 'CATEGORY_HAS_PRODUCTS', `This category still has ${productCount} product(s). Move or delete them first.`, 'id', { productCount });
    }
    await tx.category.delete({ where: { id } });
  }, TX);
}