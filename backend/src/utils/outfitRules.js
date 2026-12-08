// Fixed vocabulary and composition rules for outfits.
// Shared by the Outfit Finder and Saved Outfits.

export const OUTFIT_SLOTS = ['TOP', 'BOTTOM', 'OUTERWEAR', 'FULL_BODY', 'SHOES', 'ACCESSORY'];
export const OCCASIONS = ['SCHOOL', 'WORK', 'EVERYDAY', 'GOING_OUT', 'PARTY'];
export const SEASONS = ['SPRING_SUMMER', 'FALL_WINTER', 'ALL_SEASON'];
export const AUDIENCES = ['MEN', 'WOMEN', 'UNISEX'];

// A complete outfit needs ONE of these core structures...
export const CORE_STRUCTURES = [
  ['TOP', 'BOTTOM', 'SHOES'],
  ['FULL_BODY', 'SHOES'], // a dress replaces top + bottom
];
export const CORE_SLOTS = ['TOP', 'BOTTOM', 'FULL_BODY', 'SHOES'];
// ...and may add these (at most one item per slot).
export const EXTRA_SLOTS = ['OUTERWEAR', 'ACCESSORY'];

export const SLOT_DISPLAY_ORDER = ['TOP', 'BOTTOM', 'FULL_BODY', 'OUTERWEAR', 'SHOES', 'ACCESSORY'];
export const MIN_OUTFIT_ITEMS = 2;
export const MAX_OUTFIT_ITEMS = 5;

// Colors that go with almost anything (used for the color-harmony bonus)
export const NEUTRAL_COLORS = new Set(['White', 'Black', 'Grey', 'Beige', 'Cream', 'Navy', 'Denim Blue', 'Brown', 'Camel']);

export const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

export const bySlotOrder = (a, b) => SLOT_DISPLAY_ORDER.indexOf(a.slot) - SLOT_DISPLAY_ORDER.indexOf(b.slot);

// Returns null when the slots form a valid outfit, otherwise a message explaining why not.
export function validateOutfitSlots(slots) {
  if (new Set(slots).size !== slots.length) return 'An outfit can have only one item per slot.';
  const valid = CORE_STRUCTURES.some(
    (core) => core.every((slot) => slots.includes(slot)) && slots.every((slot) => core.includes(slot) || EXTRA_SLOTS.includes(slot)),
  );
  return valid
    ? null
    : 'An outfit needs TOP + BOTTOM + SHOES, or FULL_BODY + SHOES. OUTERWEAR and ACCESSORY are optional.';
}