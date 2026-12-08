// Order status rules. Module 3.5 (customer cancel) and module 3.7 (admin status changes) share this file.
export const ORDER_STATUSES = ['PENDING', 'CONFIRMED', 'SHIPPING', 'DELIVERED', 'CANCELLED'];

// Which status may follow which
export const ALLOWED_TRANSITIONS = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['SHIPPING', 'CANCELLED'],
  SHIPPING: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
};

// A customer may cancel only before the store has confirmed the order.
export const CUSTOMER_CANCELLABLE = ['PENDING'];