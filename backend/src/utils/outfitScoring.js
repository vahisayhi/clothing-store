// Pure scoring functions (no database). This file IS the documentation of the ranking rules.
//
// PRODUCT SCORE  (used to order candidates inside one slot)
//   +40  matches the requested style              (style is a PREFERENCE, never a hard filter)
//   +10  audience equals the requested one, +5 if the product is UNISEX
//   +10  season equals the requested one,   +5 if the product is ALL_SEASON
//   +5   healthy stock (the chosen variant has more than 5 units)
//   Occasion is a hard filter in the database query, so it adds no points.
//   Ties: lower price first, then lower product id.
//
// OUTFIT SCORE  = average product score of its items, plus
//   +10  all pieces share at least one style
//   +5   at most one non-neutral color (a single accent color is fine)
//   +5   no spring/summer item mixed with a fall/winter item
//   +0..10  budget usage: full 10 when the total is at least 60% of the budget
//           (avoids suggesting a tiny outfit when the person can afford a better one)
import { NEUTRAL_COLORS, round2 } from './outfitRules.js';

export const POINTS = Object.freeze({
  STYLE_MATCH: 40,
  AUDIENCE_EXACT: 10,
  AUDIENCE_UNISEX: 5,
  SEASON_EXACT: 10,
  SEASON_ALL: 5,
  HEALTHY_STOCK: 5,
  SHARED_STYLE: 10,
  COLOR_HARMONY: 5,
  SEASON_CONSISTENT: 5,
  BUDGET_USAGE: 10,
});
const HEALTHY_STOCK_MIN = 5;
const BUDGET_USAGE_TARGET = 0.6;

const OCCASION_LABEL = { SCHOOL: 'school', WORK: 'work', EVERYDAY: 'everyday wear', GOING_OUT: 'going out', PARTY: 'parties' };
const SEASON_LABEL = { SPRING_SUMMER: 'spring and summer', FALL_WINTER: 'fall and winter', ALL_SEASON: 'all seasons' };
const AUDIENCE_LABEL = { MEN: 'men', WOMEN: 'women', UNISEX: 'everyone' };

// candidate = { styleIds[], audience, season, rep: { stockQuantity } }
// prefs     = { styleId, styleName, occasion, season, audience }  (null when not requested)
export function scoreProduct(candidate, prefs) {
  let score = 0;
  let matchesStyle = null; // null = no style was requested
  if (prefs.styleId) {
    matchesStyle = candidate.styleIds.includes(prefs.styleId);
    if (matchesStyle) score += POINTS.STYLE_MATCH;
  }
  if (prefs.audience) score += candidate.audience === prefs.audience ? POINTS.AUDIENCE_EXACT : POINTS.AUDIENCE_UNISEX;
  if (prefs.season) score += candidate.season === prefs.season ? POINTS.SEASON_EXACT : POINTS.SEASON_ALL;
  if (candidate.rep.stockQuantity > HEALTHY_STOCK_MIN) score += POINTS.HEALTHY_STOCK;
  return { score, matchesStyle };
}

// Order inside a slot: best score, then cheapest, then lowest id (stable, never random)
export const compareCandidates = (a, b) => b.score - a.score || a.price - b.price || a.id - b.id;

export function productReasons(candidate, prefs) {
  const reasons = [];
  if (prefs.styleId && candidate.matchesStyle) reasons.push(`Matches the ${prefs.styleName} style`);
  if (prefs.occasion) reasons.push(`Suitable for ${OCCASION_LABEL[prefs.occasion]}`);
  if (prefs.season) reasons.push(`Right for ${SEASON_LABEL[prefs.season]}`);
  if (prefs.audience) reasons.push(`Made for ${AUDIENCE_LABEL[prefs.audience]}`);
  reasons.push('In stock and within your budget');
  return reasons;
}

// items = scored candidates (each with price, score, styleIds, season, rep, matchesStyle)
export function evaluateOutfit(items, budget, prefs) {
  const totalPrice = round2(items.reduce((sum, i) => sum + i.price, 0));
  const average = items.reduce((sum, i) => sum + i.score, 0) / items.length;
  const reasons = [];
  let bonus = 0;

  if (prefs.styleId) {
    const matched = items.filter((i) => i.matchesStyle).length;
    reasons.push(
      matched === items.length
        ? `Every piece matches the ${prefs.styleName} style`
        : `${matched} of ${items.length} pieces match the ${prefs.styleName} style`,
    );
  }
  if (prefs.occasion) reasons.push(`Suitable for ${OCCASION_LABEL[prefs.occasion]}`);
  if (prefs.season) reasons.push(`Right for ${SEASON_LABEL[prefs.season]}`);
  if (prefs.audience) reasons.push(`Made for ${AUDIENCE_LABEL[prefs.audience]}`);

  const sharedStyles = items.reduce((shared, i) => shared.filter((id) => i.styleIds.includes(id)), items[0].styleIds);
  if (sharedStyles.length > 0) {
    bonus += POINTS.SHARED_STYLE;
    reasons.push('All pieces share a style');
  }

  const accents = items.filter((i) => !NEUTRAL_COLORS.has(i.rep.colorName)).length;
  if (accents <= 1) {
    bonus += POINTS.COLOR_HARMONY;
    reasons.push(accents === 0 ? 'Neutral color palette' : 'One accent color with neutral basics');
  }

  const mixesSeasons = items.some((i) => i.season === 'SPRING_SUMMER') && items.some((i) => i.season === 'FALL_WINTER');
  if (!mixesSeasons) {
    bonus += POINTS.SEASON_CONSISTENT;
    reasons.push('No clashing seasons');
  }

  const usage = budget > 0 ? totalPrice / budget : 0;
  bonus += POINTS.BUDGET_USAGE * Math.min(1, usage / BUDGET_USAGE_TARGET);
  reasons.push(`Uses ${Math.round(usage * 100)}% of your budget`);

  return {
    totalPrice,
    remainingBudget: round2(budget - totalPrice),
    score: round2(average + bonus),
    reasons,
  };
}