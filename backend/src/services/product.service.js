// Public product catalog. Every query starts from isActive: true, so inactive products
// cannot leak through search, filters, sorting, related products or detail pages.
import { prisma } from '../prisma/client.js';
import { ApiError } from '../utils/ApiError.js';
import { effectivePrice, toNumber } from '../utils/pricing.js';

const IMAGE_ORDER = [{ isPrimary: 'desc' }, { sortOrder: 'asc' }, { id: 'asc' }];
const RELATED_POOL_SIZE = 200;

// Every sort ends with the unique id, so pages never overlap or skip rows.
const SORTS = {
  newest: [{ createdAt: 'desc' }, { id: 'desc' }],
  price_asc: [{ basePrice: 'asc' }, { id: 'asc' }],
  price_desc: [{ basePrice: 'desc' }, { id: 'desc' }],
  name_asc: [{ name: 'asc' }, { id: 'asc' }],
};

// ───────────── Selects (only public fields) ─────────────

const listSelect = {
  id: true,
  name: true,
  slug: true,
  basePrice: true,
  isFeatured: true,
  season: true,
  audience: true,
  occasions: true,
  createdAt: true,
  category: { select: { id: true, name: true, slug: true } },
  images: { select: { url: true, altText: true }, orderBy: IMAGE_ORDER, take: 1 },
  styles: { select: { style: { select: { id: true, name: true, slug: true } } } },
  variants: {
    where: { isActive: true },
    orderBy: { id: 'asc' },
    select: { size: true, colorName: true, colorHex: true, stockQuantity: true },
  },
};

const detailSelect = {
  id: true,
  name: true,
  slug: true,
  description: true,
  basePrice: true,
  isFeatured: true,
  season: true,
  audience: true,
  occasions: true,
  createdAt: true,
  category: { select: { id: true, name: true, slug: true, outfitSlot: true } },
  images: { select: { id: true, url: true, altText: true, color: true, sortOrder: true, isPrimary: true }, orderBy: IMAGE_ORDER },
  styles: { select: { style: { select: { id: true, name: true, slug: true } } } },
  variants: {
    where: { isActive: true },
    orderBy: { id: 'asc' },
    select: { id: true, sku: true, size: true, colorName: true, colorHex: true, stockQuantity: true, priceOverride: true },
  },
};

// ───────────── Serializers ─────────────

const flattenStyles = (links) =>
  links.map((link) => link.style).sort((a, b) => a.name.localeCompare(b.name) || a.id - b.id);

// Distinct values in first-seen order (variants are ordered by id, so sizes come out S, M, L, XL)
const uniqueSizes = (variants) => [...new Set(variants.map((v) => v.size))];

function uniqueColors(variants) {
  const colors = new Map();
  for (const v of variants) if (!colors.has(v.colorName)) colors.set(v.colorName, v.colorHex);
  return [...colors].map(([name, hex]) => ({ name, hex }));
}

function toListItem(p) {
  const available = p.variants.filter((v) => v.stockQuantity > 0);
  return {
    id: p.id,
    name: p.name,
    slug: p.slug,
    price: toNumber(p.basePrice), // base price; the detail page shows per-variant prices
    isFeatured: p.isFeatured,
    season: p.season,
    audience: p.audience,
    occasions: p.occasions,
    createdAt: p.createdAt,
    category: p.category,
    image: p.images[0] ?? null,
    styles: flattenStyles(p.styles),
    sizes: uniqueSizes(available), // only sizes that can be bought now
    colors: uniqueColors(available),
    inStock: available.length > 0,
  };
}

function toDetail(p) {
  const price = toNumber(p.basePrice);
  const variants = p.variants.map((v) => ({
    id: v.id,
    sku: v.sku,
    size: v.size,
    colorName: v.colorName,
    colorHex: v.colorHex,
    stockQuantity: v.stockQuantity,
    inStock: v.stockQuantity > 0,
    price: effectivePrice(v, p.basePrice),
  }));

  // A size/color is "inStock" when at least one variant with it can be bought
  const sizes = new Map();
  const colors = new Map();
  for (const v of variants) {
    sizes.set(v.size, (sizes.get(v.size) ?? false) || v.inStock);
    const color = colors.get(v.colorName) ?? { name: v.colorName, hex: v.colorHex, inStock: false };
    color.inStock = color.inStock || v.inStock;
    colors.set(v.colorName, color);
  }

  const prices = variants.map((v) => v.price);
  return {
    id: p.id,
    name: p.name,
    slug: p.slug,
    description: p.description,
    price,
    priceRange: prices.length ? { min: Math.min(...prices), max: Math.max(...prices) } : { min: price, max: price },
    isFeatured: p.isFeatured,
    season: p.season,
    audience: p.audience,
    occasions: p.occasions,
    createdAt: p.createdAt,
    category: p.category,
    images: p.images,
    styles: flattenStyles(p.styles),
    variants,
    sizes: [...sizes].map(([size, inStock]) => ({ size, inStock })),
    colors: [...colors.values()],
    inStock: variants.some((v) => v.inStock),
  };
}

// ───────────── Listing ─────────────

function buildWhere(q) {
  const where = { isActive: true };

  if (q.category) where.category = { slug: q.category };
  if (q.style) where.styles = { some: { style: { slug: q.style } } };
  if (q.featured !== undefined) where.isFeatured = q.featured;

  if (q.minPrice !== undefined || q.maxPrice !== undefined) {
    where.basePrice = {
      ...(q.minPrice !== undefined && { gte: q.minPrice }),
      ...(q.maxPrice !== undefined && { lte: q.maxPrice }),
    };
  }

  // One variant must satisfy size AND color together, and must be buyable
  if (q.size || q.color) {
    where.variants = {
      some: {
        isActive: true,
        stockQuantity: { gt: 0 },
        ...(q.size && { size: { equals: q.size, mode: 'insensitive' } }),
        ...(q.color && { colorName: { equals: q.color, mode: 'insensitive' } }),
      },
    };
  }

  // Every word must appear in the name or the description
  if (q.search) {
    const words = q.search.split(/\s+/).slice(0, 5);
    where.AND = words.map((word) => ({
      OR: [
        { name: { contains: word, mode: 'insensitive' } },
        { description: { contains: word, mode: 'insensitive' } },
      ],
    }));
  }

  return where;
}

export async function listProducts(query) {
  const { page, limit, sort } = query;
  const where = buildWhere(query);

  const [totalItems, rows] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      select: listSelect,
      orderBy: SORTS[sort] ?? SORTS.newest,
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);

  return {
    items: rows.map(toListItem),
    meta: { page, limit, totalItems, totalPages: Math.ceil(totalItems / limit) },
  };
}

// ───────────── Detail ─────────────

export async function getProductBySlug(slug) {
  const product = await prisma.product.findFirst({ where: { slug, isActive: true }, select: detailSelect });
  if (!product) throw ApiError.notFound('Product not found.', 'PRODUCT_NOT_FOUND');
  return toDetail(product);
}

// ───────────── Related products ─────────────
// 3 queries total (no per-product queries):
//   1. the current product (also the 404 check)
//   2. a lightweight candidate pool: same category OR a shared style
//   3. full data for the winners only
// Score = 3 for the same category + 2 for each shared style. Ties: newest first, then highest id.

export async function getRelatedProducts(slug, limit) {
  const current = await prisma.product.findFirst({
    where: { slug, isActive: true },
    select: { id: true, categoryId: true, styles: { select: { styleId: true } } },
  });
  if (!current) throw ApiError.notFound('Product not found.', 'PRODUCT_NOT_FOUND');

  const styleIds = current.styles.map((s) => s.styleId);
  const candidates = await prisma.product.findMany({
    where: {
      isActive: true,
      id: { not: current.id },
      OR: [
        { categoryId: current.categoryId },
        ...(styleIds.length > 0 ? [{ styles: { some: { styleId: { in: styleIds } } } }] : []),
      ],
    },
    select: { id: true, categoryId: true, createdAt: true, styles: { select: { styleId: true } } },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: RELATED_POOL_SIZE,
  });

  const ranked = candidates
    .map((c) => ({
      id: c.id,
      createdAt: c.createdAt,
      score: (c.categoryId === current.categoryId ? 3 : 0) + 2 * c.styles.filter((s) => styleIds.includes(s.styleId)).length,
    }))
    .sort((a, b) => b.score - a.score || b.createdAt - a.createdAt || b.id - a.id)
    .slice(0, limit);

  if (ranked.length === 0) return []; // fewer results instead of an error

  const rows = await prisma.product.findMany({
    where: { id: { in: ranked.map((r) => r.id) }, isActive: true },
    select: listSelect,
  });
  const byId = new Map(rows.map((row) => [row.id, row]));
  return ranked.map((r) => byId.get(r.id)).filter(Boolean).map(toListItem); // keep the ranking order
}