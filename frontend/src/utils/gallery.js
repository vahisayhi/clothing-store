export function galleryFor(images, color) {
  const list = images ?? [];
  if (color) {
    const specific = list.filter((image) => image.color === color);
    if (specific.length > 0) return specific;
  }
  return list.filter((image) => !image.color);
}

export function defaultColor(product) {
  return product.colors.find((color) => color.inStock)?.name ?? product.colors[0]?.name ?? null;
}