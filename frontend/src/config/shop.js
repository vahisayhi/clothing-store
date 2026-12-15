export const SHIPPING_FEE = 30000;
export const FREE_SHIPPING_THRESHOLD = 1000000;
export const MAX_CART_QUANTITY = 99;

export const estimateShipping = (subtotal) => (subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE);