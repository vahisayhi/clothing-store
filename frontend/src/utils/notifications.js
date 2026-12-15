export function splitItems(items, max) {
  const shown = items.slice(0, max);
  return { shown, hiddenCount: items.length - shown.length };
}

export const itemLabel = (item) => `${item.productName} · ${item.colorName} · ${item.size}`;