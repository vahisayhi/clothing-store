// Single place for money conversion and the "effective price" rule.
// Prisma returns Decimal objects; the API sends plain JSON numbers (safe for whole-dong VND).

export const toNumber = (value) => (value === null || value === undefined ? null : Number(value));

// Effective variant price = priceOverride ?? product.basePrice.
// Cart, checkout and Outfit Finder (later modules) must use this same helper.
export const effectivePrice = (variant, basePrice) => toNumber(variant.priceOverride ?? basePrice);