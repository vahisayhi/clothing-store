// Outfit Finder: deterministic, rule-based recommendations from REAL database products.
// No AI, no randomness, no writes, and stock is never reserved or changed.
// The ranking rules are documented at the top of utils/outfitScoring.js.
import { prisma } from '../prisma/client.js';
import { ApiError } from '../utils/ApiError.js';
import {
  bySlotOrder,
  CORE_SLOTS,
  CORE_STRUCTURES,
  EXTRA_SLOTS,
  round2,
  validateOutfitSlots,
} from '../utils/outfitRules.js';
import { compareCandidates, evaluateOutfit, productReasons, scoreProduct } from '../utils/outfitScoring.js';
import { effectivePrice } from '../utils/pricing.js';

const MAX_CANDIDATES = 300; // products loaded per request (not the whole catalog)
const POOL_BY_SCORE = 8; // per slot: best-scored products...
const POOL_CHEAPEST = 3; // ...plus the cheapest ones, so an affordable outfit is never missed
const IMAGE_ORDER = [{ isPrimary: 'desc' }, { sortOrder: 'asc' }, { id: 'asc' }];
const AVAILABLE_VARIANT = { isActive: true, stockQuantity: { gt: 0 } };

const vnd = (n) => `${n.toLocaleString('en-US')} VND`;
const fail = (status, code, message, field) => new ApiError(status, code, message, [{ field, message }]);

// ───────────── Shared helpers (also used by saved outfits) ─────────────

export async function findStyleOrThrow(db, styleId) {
  const style = await db.style.findUnique({ where: { id: styleId }, select: { id: true, name: true } });
  if (!style) throw fail(400, 'STYLE_NOT_FOUND', 'This style does not exist.', 'styleId');
  return style;
}

export function assertValidOutfit(items) {
  const problem = validateOutfitSlots(items.map((i) => i.slot));
  if (problem) throw fail(400, 'INVALID_OUTFIT', problem, 'items');
}

// Turns a product row + its (already filtered) variants into a candidate with effective prices.
function toCandidate(row, variants) {
  const priced = variants.map((v) => ({
    id: v.id,
    size: v.size,
    colorName: v.colorName,
    colorHex: v.colorHex,
    stockQuantity: v.stockQuantity,
    price: round2(effectivePrice(v, row.basePrice)),
  }));
  let rep = priced[0]; // cheapest variant; the first one wins ties (variants are ordered by id)
  for (const v of priced) if (v.price < rep.price) rep = v;
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    slot: row.category.outfitSlot,
    image: row.images[0] ?? null,
    styleIds: row.styles.map((s) => s.styleId),
    season: row.season,
    audience: row.audience,
    variants: priced,
    rep,
    price: rep.price,
  };
}

const toItemView = (c) => ({
  slot: c.slot,
  product: { id: c.id, name: c.name, slug: c.slug, image: c.image },
  variant: {
    id: c.rep.id,
    size: c.rep.size,
    colorName: c.rep.colorName,
    colorHex: c.rep.colorHex,
    stockQuantity: c.rep.stockQuantity,
  },
  unitPrice: c.price,
  matchesStyle: c.matchesStyle ?? null,
});

const toOutfitView = (items, evaluation, extra = {}) => ({
  ...extra,
  score: evaluation.score,
  totalPrice: evaluation.totalPrice,
  remainingBudget: evaluation.remainingBudget,
  itemCount: items.length,
  reasons: evaluation.reasons,
  items: items.map(toItemView),
});

const resolveSelect = {
  id: true,
  productId: true,
  size: true,
  colorName: true,
  colorHex: true,
  stockQuantity: true,
  priceOverride: true,
  isActive: true,
  product: {
    select: {
      id: true,
      name: true,
      slug: true,
      basePrice: true,
      isActive: true,
      season: true,
      audience: true,
      category: { select: { outfitSlot: true } },
      styles: { select: { styleId: true } },
      images: { select: { url: true, altText: true }, orderBy: IMAGE_ORDER, take: 1 },
    },
  },
};

// Validates client-supplied { productId, variantId } pairs against the database and returns
// candidates built from the DB values (never from client values).
// `lenientSlot`: the item in that slot may be unavailable (it is the one being replaced).
// `db` can be the prisma client or a transaction client.
export async function resolveOutfitItems(db, entries, { lenientSlot = null } = {}) {
  const ids = [...new Set(entries.map((e) => e.variantId))];
  const rows = await db.productVariant.findMany({ where: { id: { in: ids } }, select: resolveSelect });
  const byId = new Map(rows.map((r) => [r.id, r]));

  return entries.map((entry, index) => {
    const field = `items.${index}.variantId`;
    const variant = byId.get(entry.variantId);
    if (!variant) throw fail(400, 'VARIANT_UNAVAILABLE', 'This product is no longer available.', field);
    if (variant.productId !== entry.productId) {
      throw fail(400, 'VARIANT_PRODUCT_MISMATCH', 'This variant does not belong to the given product.', field);
    }
    const lenient = lenientSlot !== null && variant.product.category.outfitSlot === lenientSlot;
    if (!lenient) {
      if (!variant.isActive || !variant.product.isActive) {
        throw fail(400, 'VARIANT_UNAVAILABLE', 'This product is no longer available.', field);
      }
      if (variant.stockQuantity <= 0) throw fail(409, 'OUT_OF_STOCK', 'This item is out of stock.', field);
    }
    return toCandidate(variant.product, [variant]);
  });
}

async function buildPrefs({ styleId, occasion, season, audience }) {
  const style = styleId ? await findStyleOrThrow(prisma, styleId) : null;
  return {
    styleId: style?.id ?? null,
    styleName: style?.name ?? null,
    occasion: occasion ?? null,
    season: season ?? null,
    audience: audience ?? null,
  };
}

const echoFilters = (p) => ({ styleId: p.styleId, style: p.styleName, occasion: p.occasion, season: p.season, audience: p.audience });

// ───────────── Candidate loading ─────────────

const candidateSelect = {
  id: true,
  name: true,
  slug: true,
  basePrice: true,
  season: true,
  audience: true,
  category: { select: { outfitSlot: true } },
  styles: { select: { styleId: true } },
  images: { select: { url: true, altText: true }, orderBy: IMAGE_ORDER, take: 1 },
  variants: {
    where: AVAILABLE_VARIANT,
    orderBy: { id: 'asc' },
    select: { id: true, size: true, colorName: true, colorHex: true, stockQuantity: true, priceOverride: true },
  },
};

// One query. Hard filters run in the database; `maxPrice` (when not null) is applied
// as a safe SQL prefilter and then exactly in memory using the effective price.
async function loadCandidates({ slots, prefs, excludeIds, maxPrice }) {
  const where = {
    isActive: true,
    category: { outfitSlot: { in: slots } },
    variants: { some: AVAILABLE_VARIANT },
  };
  if (excludeIds.length > 0) where.id = { notIn: excludeIds };
  if (prefs.occasion) where.occasions = { has: prefs.occasion };
  if (prefs.season) where.season = { in: [prefs.season, 'ALL_SEASON'] };
  if (prefs.audience) where.audience = { in: [prefs.audience, 'UNISEX'] };
  if (maxPrice !== null) {
    where.OR = [
      { basePrice: { lte: maxPrice } },
      { variants: { some: { ...AVAILABLE_VARIANT, priceOverride: { lte: maxPrice } } } },
    ];
  }

  const rows = await prisma.product.findMany({ where, select: candidateSelect, orderBy: { id: 'asc' }, take: MAX_CANDIDATES });

  const candidates = [];
  for (const row of rows) {
    const candidate = toCandidate(row, row.variants);
    if (!candidate.rep) continue;
    if (maxPrice !== null && candidate.price > maxPrice) continue;
    candidates.push({ ...candidate, ...scoreProduct(candidate, prefs) });
  }
  return candidates;
}

function groupBySlot(candidates) {
  const bySlot = new Map();
  for (const c of candidates) bySlot.set(c.slot, [...(bySlot.get(c.slot) ?? []), c]);
  return bySlot;
}

// Per slot: the best-scored products plus the cheapest ones
function buildPools(bySlot) {
  const pools = new Map();
  for (const [slot, list] of bySlot) {
    const pool = [...list].sort(compareCandidates).slice(0, POOL_BY_SCORE);
    const inPool = new Set(pool.map((c) => c.id));
    const cheapest = [...list].sort((a, b) => a.price - b.price || a.id - b.id).slice(0, POOL_CHEAPEST);
    for (const c of cheapest) if (!inPool.has(c.id)) pool.push(c);
    pools.set(slot, pool);
  }
  return pools;
}

// ───────────── Complete outfits ─────────────

function buildOutfitCombos({ pools, extraSlots, budget, prefs }) {
  const combos = [];

  for (const structure of CORE_STRUCTURES) {
    const lists = structure.map((slot) => pools.get(slot) ?? []);
    if (lists.some((list) => list.length === 0)) continue;
    const walk = (index, chosen, total) => {
      if (index === lists.length) {
        combos.push({ core: chosen, total });
        return;
      }
      for (const candidate of lists[index]) {
        const next = round2(total + candidate.price);
        if (next <= budget) walk(index + 1, [...chosen, candidate], next); // never exceed the budget
      }
    };
    walk(0, [], 0);
  }

  return combos.map(({ core, total }) => {
    const items = [...core];
    const missingExtras = [];
    let remaining = round2(budget - total);
    for (const slot of extraSlots) {
      const pick = (pools.get(slot) ?? []).find((c) => c.price <= remaining);
      if (pick) {
        items.push(pick);
        remaining = round2(remaining - pick.price);
      } else {
        missingExtras.push(slot);
      }
    }
    items.sort(bySlotOrder);
    return { coreIds: core.map((c) => c.id), items, missingExtras, evaluation: evaluateOutfit(items, budget, prefs) };
  });
}

function compareIdLists(a, b) {
  for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return a[i] - b[i];
  return a.length - b.length;
}

// Best score first (ties by ids). Skips near-duplicates: two results never share more than one core product.
function pickDiverse(combos, limit) {
  combos.sort((a, b) => b.evaluation.score - a.evaluation.score || compareIdLists(a.coreIds, b.coreIds));
  const chosen = [];
  for (const combo of combos) {
    const maxShared = Math.max(1, combo.coreIds.length - 2);
    const tooSimilar = chosen.some((other) => other.coreIds.filter((id) => combo.coreIds.includes(id)).length > maxShared);
    if (!tooSimilar) chosen.push(combo);
    if (chosen.length >= limit) break;
  }
  return chosen;
}

async function explainEmptyOutfit({ budget, prefs, excludeIds }) {
  const all = await loadCandidates({ slots: CORE_SLOTS, prefs, excludeIds, maxPrice: null });
  const cheapest = new Map();
  for (const c of all) if (!cheapest.has(c.slot) || c.price < cheapest.get(c.slot)) cheapest.set(c.slot, c.price);

  let minimum = null;
  for (const structure of CORE_STRUCTURES) {
    if (!structure.every((slot) => cheapest.has(slot))) continue;
    const total = round2(structure.reduce((sum, slot) => sum + cheapest.get(slot), 0));
    if (minimum === null || total < minimum) minimum = total;
  }

  if (minimum !== null && minimum > budget) {
    return {
      reason: 'BUDGET_TOO_LOW',
      suggestedMinimumBudget: minimum,
      message: `Your budget is too low for a complete outfit with these filters. The cheapest one costs ${vnd(minimum)}.`,
    };
  }
  return {
    reason: 'NO_MATCH',
    suggestedMinimumBudget: null,
    message: 'We could not find enough products for a complete outfit with these filters. Try removing the occasion, season or audience filter.',
  };
}

async function recommendOutfits({ budget, prefs, excludeIds, extras, limit }) {
  const extraSlots = EXTRA_SLOTS.filter((slot) => extras.includes(slot));
  const candidates = await loadCandidates({ slots: [...CORE_SLOTS, ...extraSlots], prefs, excludeIds, maxPrice: budget });
  const pools = buildPools(groupBySlot(candidates));
  const chosen = pickDiverse(buildOutfitCombos({ pools, extraSlots, budget, prefs }), limit);

  if (chosen.length > 0) {
    return {
      outfits: chosen.map((c, i) => toOutfitView(c.items, c.evaluation, { rank: i + 1, missingExtras: c.missingExtras })),
      message: null,
      reason: null,
      suggestedMinimumBudget: null,
    };
  }
  return { outfits: [], ...(await explainEmptyOutfit({ budget, prefs, excludeIds })) };
}

// ───────────── Single category ─────────────

async function recommendSingle({ need, budget, prefs, excludeIds, limit }) {
  const candidates = await loadCandidates({ slots: [need], prefs, excludeIds, maxPrice: budget });
  const top = candidates.sort(compareCandidates).slice(0, limit);

  if (top.length > 0) {
    return {
      products: top.map((c, i) => ({
        rank: i + 1,
        slot: c.slot,
        score: c.score,
        matchesStyle: c.matchesStyle,
        reasons: productReasons(c, prefs),
        product: { id: c.id, name: c.name, slug: c.slug, image: c.image },
        price: c.price, // price of the cheapest available variant
        variants: c.variants.filter((v) => v.price <= budget), // only variants the budget allows
      })),
      message: null,
      reason: null,
      suggestedMinimumBudget: null,
    };
  }

  const all = await loadCandidates({ slots: [need], prefs, excludeIds, maxPrice: null });
  if (all.length === 0) {
    return {
      products: [],
      reason: 'NO_MATCH',
      suggestedMinimumBudget: null,
      message: 'We could not find products that match these filters. Try removing the occasion, season or audience filter.',
    };
  }
  const minimum = Math.min(...all.map((c) => c.price));
  return {
    products: [],
    reason: 'BUDGET_TOO_LOW',
    suggestedMinimumBudget: minimum,
    message: `Nothing fits this budget. The cheapest matching product costs ${vnd(minimum)}.`,
  };
}

// ───────────── Public API of the service ─────────────

export async function recommend(input) {
  const { budget, need, extras, limit } = input;
  const excludeIds = [...new Set(input.excludeProductIds)];
  const prefs = await buildPrefs(input);
  const base = { need, budget, filters: echoFilters(prefs) };

  if (need === 'OUTFIT') return { ...base, ...(await recommendOutfits({ budget, prefs, excludeIds, extras, limit })) };
  return { ...base, ...(await recommendSingle({ need, budget, prefs, excludeIds, limit })) };
}

// Replaces ONE item of an outfit. Stateless: the client sends the current outfit, the server
// re-validates every item against the database, keeps the others untouched and recalculates totals.
export async function replaceItem(input) {
  const { budget, items: entries, slotToReplace, limit } = input;
  const prefs = await buildPrefs(input);
  const userExcluded = [...new Set(input.excludeProductIds)];

  const resolved = await resolveOutfitItems(prisma, entries, { lenientSlot: slotToReplace });
  assertValidOutfit(resolved);
  const current = resolved.find((item) => item.slot === slotToReplace);
  if (!current) {
    throw fail(400, 'SLOT_NOT_IN_OUTFIT', `This outfit has no ${slotToReplace} item to replace.`, 'slotToReplace');
  }

  const kept = resolved.filter((item) => item !== current).map((item) => ({ ...item, ...scoreProduct(item, prefs) }));
  const keptTotal = round2(kept.reduce((sum, item) => sum + item.price, 0));
  const remaining = round2(budget - keptTotal);
  // Never offer the product being replaced (or any other piece of this outfit)
  const excludeIds = [...new Set([...resolved.map((item) => item.id), ...userExcluded])];

  const result = { budget, slotToReplace, filters: echoFilters(prefs), replaced: { slot: slotToReplace, productId: current.id }, keptTotal };

  const pool = remaining > 0 ? await loadCandidates({ slots: [slotToReplace], prefs, excludeIds, maxPrice: remaining }) : [];

  if (pool.length === 0) {
    const any = await loadCandidates({ slots: [slotToReplace], prefs, excludeIds, maxPrice: null });
    if (any.length === 0) {
      return { ...result, alternatives: [], reason: 'NO_ALTERNATIVE', suggestedMinimumBudget: null, message: 'There is no other product that fits this slot and these filters.' };
    }
    const minimum = round2(keptTotal + Math.min(...any.map((c) => c.price)));
    return {
      ...result,
      alternatives: [],
      reason: 'BUDGET_TOO_LOW',
      suggestedMinimumBudget: minimum,
      message: `No replacement fits the budget. The cheapest option would bring the outfit to ${vnd(minimum)}.`,
    };
  }

  const alternatives = pool
    .map((candidate) => {
      const items = [...kept, candidate].sort(bySlotOrder);
      return { candidate, items, evaluation: evaluateOutfit(items, budget, prefs) };
    })
    .sort((a, b) => b.evaluation.score - a.evaluation.score || a.candidate.id - b.candidate.id)
    .slice(0, limit)
    .map(({ candidate, items, evaluation }) => ({
      replacement: toItemView(candidate),
      outfit: toOutfitView(items, evaluation),
    }));

  return { ...result, alternatives, reason: null, suggestedMinimumBudget: null, message: null };
}