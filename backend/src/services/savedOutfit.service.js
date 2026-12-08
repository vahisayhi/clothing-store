// Saved outfits. The schema stores only products + slots (no variant, no price), so
// variants and prices are resolved live every time an outfit is read.
// Ownership is always part of the database query: someone else's outfit is simply "not found".
import { prisma } from '../prisma/client.js';
import { ApiError } from '../utils/ApiError.js';
import { bySlotOrder, round2 } from '../utils/outfitRules.js';
import { effectivePrice, toNumber } from '../utils/pricing.js';
import { assertValidOutfit, findStyleOrThrow, resolveOutfitItems } from './outfitFinder.service.js';

const TX_OPTIONS = { maxWait: 5000, timeout: 10000 };
const MAX_SAVED_OUTFITS = 50;
const IMAGE_ORDER = [{ isPrimary: 'desc' }, { sortOrder: 'asc' }, { id: 'asc' }];

const notFound = () => ApiError.notFound('Saved outfit not found.', 'SAVED_OUTFIT_NOT_FOUND');

const savedSelect = {
  id: true,
  name: true,
  budget: true,
  occasion: true,
  createdAt: true,
  style: { select: { id: true, name: true } },
  items: {
    orderBy: { id: 'asc' },
    select: {
      slot: true,
      product: {
        select: {
          id: true,
          name: true,
          slug: true,
          basePrice: true,
          isActive: true,
          images: { select: { url: true, altText: true }, orderBy: IMAGE_ORDER, take: 1 },
          variants: {
            where: { isActive: true, stockQuantity: { gt: 0 } },
            orderBy: { id: 'asc' },
            select: { id: true, size: true, colorName: true, colorHex: true, stockQuantity: true, priceOverride: true },
          },
        },
      },
    },
  },
};

function toSavedItem(item) {
  const p = item.product;
  const variants = p.variants.map((v) => ({ ...v, price: round2(effectivePrice(v, p.basePrice)) }));
  let rep = variants[0];
  for (const v of variants) if (v.price < rep.price) rep = v;

  let issue = null;
  if (!p.isActive) issue = 'UNAVAILABLE';
  else if (!rep) issue = 'OUT_OF_STOCK';

  return {
    slot: item.slot,
    isAvailable: issue === null,
    issue,
    // Unavailable items show the product's listed price so the total stays meaningful
    unitPrice: issue === null ? rep.price : round2(toNumber(p.basePrice)),
    product: { id: p.id, name: p.name, slug: p.slug, image: p.images[0] ?? null },
    variant:
      issue === null
        ? { id: rep.id, size: rep.size, colorName: rep.colorName, colorHex: rep.colorHex, stockQuantity: rep.stockQuantity }
        : null,
  };
}

function toSummary(row) {
  const items = row.items.map(toSavedItem).sort(bySlotOrder);
  const budget = toNumber(row.budget);
  const totalPrice = round2(items.reduce((sum, i) => sum + i.unitPrice, 0));
  return {
    items,
    summary: {
      id: row.id,
      name: row.name,
      budget,
      occasion: row.occasion,
      style: row.style,
      itemCount: items.length,
      totalPrice, // current prices, not a snapshot
      remainingBudget: round2(budget - totalPrice),
      withinBudget: totalPrice <= budget,
      hasIssues: items.some((i) => !i.isAvailable),
      createdAt: row.createdAt,
    },
  };
}

const toDetail = (row) => {
  const { items, summary } = toSummary(row);
  return { ...summary, items };
};

const toListItem = (row) => {
  const { items, summary } = toSummary(row);
  return { ...summary, previewImages: items.slice(0, 3).map((i) => i.product.image) };
};

async function readSavedOutfit(userId, id) {
  const row = await prisma.savedOutfit.findFirst({ where: { id, userId }, select: savedSelect });
  if (!row) throw notFound();
  return toDetail(row);
}

export const getSavedOutfit = readSavedOutfit;

export async function listSavedOutfits(userId, { page, limit }) {
  const where = { userId };
  const [totalItems, rows] = await Promise.all([
    prisma.savedOutfit.count({ where }),
    prisma.savedOutfit.findMany({
      where,
      select: savedSelect,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);
  return { items: rows.map(toListItem), meta: { page, limit, totalItems, totalPages: Math.ceil(totalItems / limit) } };
}

export async function createSavedOutfit(userId, { name, budget, styleId, occasion, items }) {
  const id = await prisma.$transaction(async (tx) => {
    if ((await tx.savedOutfit.count({ where: { userId } })) >= MAX_SAVED_OUTFITS) {
      throw new ApiError(409, 'SAVED_OUTFIT_LIMIT', `You can save at most ${MAX_SAVED_OUTFITS} outfits. Delete one to save another.`);
    }
    if (styleId) await findStyleOrThrow(tx, styleId);

    // Every product and variant is checked against the database (belongs together, active, in stock)
    const resolved = await resolveOutfitItems(tx, items);
    assertValidOutfit(resolved); // only complete outfits can be saved

    const total = round2(resolved.reduce((sum, i) => sum + i.price, 0)); // computed here, never from the client
    if (total > budget) {
      throw new ApiError(400, 'OUTFIT_OVER_BUDGET', 'This outfit costs more than the budget.', [
        { field: 'budget', message: 'This outfit costs more than the budget.', totalPrice: total },
      ]);
    }

    const created = await tx.savedOutfit.create({
      data: {
        userId, // always the logged-in customer
        name,
        budget,
        styleId: styleId ?? null,
        occasion: occasion ?? null,
        items: { create: resolved.map((item) => ({ productId: item.id, slot: item.slot })) }, // slot comes from the category
      },
      select: { id: true },
    });
    return created.id;
  }, TX_OPTIONS);

  return readSavedOutfit(userId, id);
}

export async function deleteSavedOutfit(userId, id) {
  // Only the saved outfit and its item rows are removed (cascade); products and variants are untouched
  const { count } = await prisma.savedOutfit.deleteMany({ where: { id, userId } });
  if (count === 0) throw notFound();
}