// Shipping policy (VND). One place, so checkout and later modules agree.
// The demo seed (prisma/seed.js) uses the same numbers for its sample orders.
export const SHIPPING_FEE = 30000;
export const FREE_SHIPPING_THRESHOLD = 1000000;

// The rule applies to the merchandise subtotal: at or above the threshold, shipping is free.
export function calculateShippingFee(subtotal) {
  return subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
}