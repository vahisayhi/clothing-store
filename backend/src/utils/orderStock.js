// Puts the stock of an order back. Call it ONLY inside the transaction that has just won the
// conditional status update to CANCELLED, so it can never run twice for the same order.
// Variants are touched in ascending id order (same lock order as checkout: no deadlock cycles).
// Order items whose variant was deleted later (variantId null) cannot be restored.
export async function restoreOrderStock(tx, orderId) {
  const items = await tx.orderItem.findMany({
    where: { orderId, variantId: { not: null } },
    select: { variantId: true, quantity: true },
  });
  const perVariant = new Map();
  for (const item of items) perVariant.set(item.variantId, (perVariant.get(item.variantId) ?? 0) + item.quantity);

  let units = 0;
  for (const [variantId, quantity] of [...perVariant].sort((a, b) => a[0] - b[0])) {
    await tx.productVariant.updateMany({ where: { id: variantId }, data: { stockQuantity: { increment: quantity } } });
    units += quantity;
  }
  return units;
}