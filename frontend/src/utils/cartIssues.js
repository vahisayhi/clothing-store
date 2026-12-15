export function cartIssueLabel(item) {
  if (item.issue === 'UNAVAILABLE') return 'No longer available';
  if (item.issue === 'OUT_OF_STOCK') return 'Out of stock';
  if (item.issue === 'INSUFFICIENT_STOCK') return `Only ${item.variant.stockQuantity} available`;
  return null;
}

export function problemLabel(problem) {
  if (problem.code === 'INSUFFICIENT_STOCK') return `Only ${problem.availableStock} available`;
  if (problem.code === 'OUT_OF_STOCK') return 'Out of stock';
  return 'No longer available';
}