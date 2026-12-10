// Admin product management. Products are never deleted when history or customer data depends on
// them: the admin deactivates them instead (isActive: false).
import { prisma } from '../prisma/client.js';
import { ApiError } from '../utils/ApiError.js';
import { fieldError, translateUniqueError } from '../utils/dbErrors.js';
import { toNumber } from '../utils/pricing.js';
import { slugify } from '../utils/slug.js';
import { toAdminVariant } from './adminVariant.service.js';

const TX = { maxWait: 5000, timeout: 10000 };
const IMAGE_ORDER = [{ isPrimary: 'desc' }, { sortOrder: 'asc' }, { id: 'asc' }];
const SLUG_RULES = [['slug', 'SLUG_TAKEN', 'This slug is already used by another product.', 'slug']];
const EDITABLE = ['name', 'slug', 'description', 'basePrice', 'categoryId', 'season', 'audience', 'isActive', 'isFeatured'];

const notFound = () => ApiError.notFound('Product not found.', 'PRODUCT_NOT_FOUND');
const sortStyles = (links) => links.map((l) => l.style).sort((a, b) => a.name.localeCompare(b.name) || a.id - b.id);

const listSelect = {
  id: true,
  name: true,
  slug: true,
  basePrice: true,
  isActive: true,
  isFeatured: true,
  season: true,
  audience: true,
  createdAt: true,
  category: { select: { id: true, name: true } },
  images: { select: { url: true, altText: true }, orderBy: IMAGE_ORDER, take: 1 },
  variants: { select: { stockQuantity: true, isActive: true } },
};

const detailSelect = {
  id: true,
  name: true,
  slug: true,
  description: true,
  basePrice: true,
  isActive: true,
  isFeatured: true,
  season: true,
  audience: true,
  occasions: true,
  createdAt: true,
  updatedAt: true,
  category: { select: { id: true, name: true, slug: true, outfitSlot: true } },
  images: { select: { id: true, url: true, altText: true, color: true, sortOrder: true, isPrimary: true }, orderBy: IMAGE_ORDER },
  styles: { select: { style: { select: { id: true, name: true, slug: true } } } },
  variants: {
    orderBy: { id: 'asc' }, // admins see ALL variants, inactive ones included
    select: { id: true, productId: true, sku: true, size: true, colorName: true, colorHex: true, stockQuantity: true, priceOverride: true, isActive: true },
  },
};

function toListItem(p) {
  const active = p.variants.filter((v) => v.isActive);
  return {
    id: p.id,
    name: p.name,
    slug: p.slug,
    basePrice: toNumber(p.basePrice),
    isActive: p.isActive,
    isFeatured: p.isFeatured,
    season: p.season,
    audience: p.audience,
    createdAt: p.createdAt,
    category: p.category,
    image: p.images[0] ?? null,
    variantCount: p.variants.length,
    activeVariantCount: active.length,
    totalStock: active.reduce((sum, v) => sum + v.stockQuantity, 0),
  };
}

function toDetail(p) {
  return {
    id: p.id,
    name: p.name,
    slug: p.slug,
    description: p.description,
    basePrice: toNumber(p.basePrice),
    isActive: p.isActive,
    isFeatured: p.isFeatured,
    season: p.season,
    audience: p.audience,
    occasions: p.occasions,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
    category: p.category,
    images: p.images,
    styles: sortStyles(p.styles),
    variants: p.variants.map((v) => toAdminVariant(v, p.basePrice)),
  };
}

async function readProduct(db, id) {
  const row = await db.product.findUnique({ where: { id }, select: detailSelect });
  if (!row) throw notFound();
  return toDetail(row);
}

// ───────────── Reference checks ─────────────

async function assertCategory(db, categoryId) {
  const category = await db.category.findUnique({ where: { id: categoryId }, select: { id: true } });
  if (!category) throw fieldError(400, 'INVALID_CATEGORY', 'This category does not exist.', 'categoryId');
}

export async function assertStylesExist(db, styleIds) {
  if (styleIds.length === 0) return;
  const found = await db.style.findMany({ where: { id: { in: styleIds } }, select: { id: true } });
  if (found.length === styleIds.length) return;
  const have = new Set(found.map((s) => s.id));
  const missing = styleIds.find((id) => !have.has(id));
  throw fieldError(400, 'STYLE_NOT_FOUND', `Style ${missing} does not exist.`, `styleIds.${styleIds.indexOf(missing)}`);
}

async function uniqueSlug(db, name) {
  const base = slugify(name).slice(0, 110);
  if (!base) throw fieldError(400, 'VALIDATION_ERROR', 'Name must contain at least one letter or number.', 'name');
  for (let n = 1; n <= 50; n++) {
    const slug = n === 1 ? base : `${base}-${n}`;
    if (!(await db.product.findUnique({ where: { slug }, select: { id: true } }))) return slug;
  }
  throw fieldError(409, 'SLUG_TAKEN', 'Could not generate a unique slug. Please provide one.', 'slug');
}

// ───────────── Public API of the service ─────────────

export async function listProducts({ page, limit, search, categoryId, isActive }) {
  const where = {};
  if (search) {
    where.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { slug: { contains: search, mode: 'insensitive' } },
    ];
  }
  if (categoryId !== undefined) where.categoryId = categoryId;
  if (isActive !== undefined) where.isActive = isActive;

  const [totalItems, rows] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      select: listSelect,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);
  return { items: rows.map(toListItem), meta: { page, limit, totalItems, totalPages: Math.ceil(totalItems / limit) } };
}

export const getProduct = (id) => readProduct(prisma, id);

export async function createProduct(input) {
  try {
    const id = await prisma.$transaction(async (tx) => {
      await assertCategory(tx, input.categoryId);
      await assertStylesExist(tx, input.styleIds);
      const slug = input.slug ?? (await uniqueSlug(tx, input.name));
      const created = await tx.product.create({
        data: {
          name: input.name,
          slug,
          description: input.description ?? null,
          basePrice: input.basePrice,
          categoryId: input.categoryId,
          season: input.season,
          audience: input.audience,
          occasions: input.occasions,
          isActive: input.isActive,
          isFeatured: input.isFeatured,
          styles: { create: input.styleIds.map((styleId) => ({ styleId })) },
        },
        select: { id: true },
      });
      return created.id;
    }, TX);
    return readProduct(prisma, id);
  } catch (error) {
    throw translateUniqueError(error, SLUG_RULES);
  }
}

// Changing basePrice never touches existing orders: they hold their own price snapshots.
export async function updateProduct(id, input) {
  try {
    await prisma.$transaction(async (tx) => {
      const existing = await tx.product.findUnique({ where: { id }, select: { id: true } });
      if (!existing) throw notFound();
      if (input.categoryId !== undefined) await assertCategory(tx, input.categoryId);

      const data = {};
      for (const key of EDITABLE) if (input[key] !== undefined) data[key] = input[key]; // description null clears it
      if (input.occasions !== undefined) data.occasions = { set: input.occasions };
      await tx.product.update({ where: { id }, data });
    }, TX);
    return readProduct(prisma, id);
  } catch (error) {
    throw translateUniqueError(error, SLUG_RULES);
  }
}

export async function deleteProduct(id) {
  await prisma.$transaction(async (tx) => {
    const product = await tx.product.findUnique({ where: { id }, select: { id: true } });
    if (!product) throw notFound();

    // Order history first: the schema would only null the references (SetNull), which we never want.
    const orderItems = await tx.orderItem.count({ where: { OR: [{ productId: id }, { variant: { productId: id } }] } });
    if (orderItems > 0) {
      throw fieldError(
        409,
        'PRODUCT_HAS_ORDERS',
        'This product appears in existing orders and cannot be deleted. Deactivate it instead (isActive: false).',
        'id',
        { orderItemCount: orderItems },
      );
    }
    // Saved outfits would silently lose the item (Cascade): refuse instead.
    const savedItems = await tx.savedOutfitItem.count({ where: { productId: id } });
    if (savedItems > 0) {
      throw fieldError(
        409,
        'PRODUCT_IN_SAVED_OUTFITS',
        'This product is part of customers\' saved outfits and cannot be deleted. Deactivate it instead (isActive: false).',
        'id',
        { savedOutfitItemCount: savedItems },
      );
    }
    await tx.product.delete({ where: { id } }); // variants, images, style links and cart rows cascade
  }, TX);
}

// Replaces the whole set of styles of a product (atomic).
export async function setProductStyles(productId, styleIds) {
  await prisma.$transaction(async (tx) => {
    const product = await tx.product.findUnique({ where: { id: productId }, select: { id: true } });
    if (!product) throw notFound();
    await assertStylesExist(tx, styleIds);

    // Row lock: two admins editing the same product's styles queue up
    await tx.product.updateMany({ where: { id: productId }, data: { updatedAt: new Date() } });
    await tx.productStyle.deleteMany({ where: { productId, styleId: { notIn: styleIds } } });
    if (styleIds.length > 0) {
      await tx.productStyle.createMany({ data: styleIds.map((styleId) => ({ productId, styleId })), skipDuplicates: true });
    }
  }, TX);

  const links = await prisma.productStyle.findMany({
    where: { productId },
    select: { style: { select: { id: true, name: true, slug: true } } },
  });
  return { productId, styles: sortStyles(links) };
}