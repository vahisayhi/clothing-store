import { MAX_PRICE } from '../config/catalog.js';
import { compact } from './validators.js';

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SKU = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const HEX = /^#[0-9A-Fa-f]{6}$/;
const URL_OK = (value) => /^https?:\/\/[^\s/$.?#][^\s]*$/i.test(value) || /^\/(?!\/)[^\s]*$/.test(value);

function text(value, label, min, max) {
  const length = value.trim().length;
  if (length < min) return min <= 1 ? `${label} is required.` : `${label} must be at least ${min} characters.`;
  return length > max ? `${label} must be at most ${max} characters.` : '';
}

const optionalText = (value, label, max) => (value.trim().length > max ? `${label} must be at most ${max} characters.` : '');

function whole(value, label, min, max, required = true) {
  const v = value.trim();
  if (!v) return required ? `${label} is required.` : '';
  if (!/^\d+$/.test(v)) return `${label} must be a whole number.`;
  const number = Number(v);
  if (number < min) return `${label} must be at least ${min}.`;
  return number > max ? `${label} must be at most ${max}.` : '';
}

function slugError(value) {
  const slug = value.trim().toLowerCase();
  if (!slug) return '';
  if (slug.length > 120) return 'Slug is too long.';
  return SLUG.test(slug) ? '' : 'Slug can only contain lowercase letters, numbers and single dashes.';
}

function urlError(value, required = false) {
  const v = value.trim();
  if (!v) return required ? 'URL is required.' : '';
  if (v.length > 500) return 'URL must be at most 500 characters.';
  return URL_OK(v) ? '' : 'URL must start with http://, https:// or a single "/" (a path on this site).';
}

const sameSet = (a, b) => [...a].sort().join('|') === [...b].sort().join('|');

export const emptyProductForm = {
  name: '', slug: '', description: '', basePrice: '', categoryId: '', audience: 'UNISEX', season: 'ALL_SEASON',
  occasions: [], isActive: true, isFeatured: false, styleIds: [],
};

export const toProductForm = (product) => ({
  name: product.name,
  slug: product.slug,
  description: product.description ?? '',
  basePrice: String(product.basePrice),
  categoryId: String(product.category.id),
  audience: product.audience,
  season: product.season,
  occasions: [...product.occasions],
  isActive: product.isActive,
  isFeatured: product.isFeatured,
  styleIds: [],
});

export const validateProduct = (form) =>
  compact({
    name: text(form.name, 'Name', 2, 150),
    slug: slugError(form.slug),
    description: optionalText(form.description, 'Description', 2000),
    basePrice: whole(form.basePrice, 'Price', 1, MAX_PRICE),
    categoryId: form.categoryId ? '' : 'Please choose a category.',
  });

export function productCreatePayload(form) {
  const description = form.description.trim();
  const slug = form.slug.trim().toLowerCase();
  return {
    name: form.name.trim(),
    ...(slug && { slug }),
    ...(description && { description }),
    basePrice: Number(form.basePrice.trim()),
    categoryId: Number(form.categoryId),
    audience: form.audience,
    season: form.season,
    occasions: form.occasions,
    isActive: form.isActive,
    isFeatured: form.isFeatured,
    styleIds: form.styleIds,
  };
}

export function productChanges(product, form) {
  const changes = {};
  const name = form.name.trim();
  const slug = form.slug.trim().toLowerCase();
  const description = form.description.trim();
  const price = Number(form.basePrice.trim());
  const categoryId = Number(form.categoryId);
  if (name !== product.name) changes.name = name;
  if (slug && slug !== product.slug) changes.slug = slug;
  if (description !== (product.description ?? '')) changes.description = description;
  if (price !== product.basePrice) changes.basePrice = price;
  if (categoryId !== product.category.id) changes.categoryId = categoryId;
  if (form.audience !== product.audience) changes.audience = form.audience;
  if (form.season !== product.season) changes.season = form.season;
  if (!sameSet(form.occasions, product.occasions)) changes.occasions = form.occasions;
  if (form.isActive !== product.isActive) changes.isActive = form.isActive;
  if (form.isFeatured !== product.isFeatured) changes.isFeatured = form.isFeatured;
  return changes;
}

export const emptyVariantForm = { sku: '', size: '', colorName: '', colorHex: '', stockQuantity: '0', priceOverride: '', isActive: true };

export const toVariantForm = (variant) => ({
  sku: variant.sku,
  size: variant.size,
  colorName: variant.colorName,
  colorHex: variant.colorHex ?? '',
  stockQuantity: String(variant.stockQuantity),
  priceOverride: variant.priceOverride === null ? '' : String(variant.priceOverride),
  isActive: variant.isActive,
});

export function validateVariant(form) {
  const sku = form.sku.trim();
  let skuMessage = text(form.sku, 'SKU', 1, 50);
  if (!skuMessage && !SKU.test(sku)) skuMessage = 'SKU can only contain letters, numbers, dot, dash and underscore.';
  const hex = form.colorHex.trim();
  return compact({
    sku: skuMessage,
    size: text(form.size, 'Size', 1, 20),
    colorName: text(form.colorName, 'Color name', 1, 40),
    colorHex: hex && !HEX.test(hex) ? 'Color hex must look like #A1B2C3.' : '',
    stockQuantity: whole(form.stockQuantity, 'Stock', 0, 1000000),
    priceOverride: whole(form.priceOverride, 'Price override', 1, MAX_PRICE, false),
  });
}

export function variantCreatePayload(form) {
  const hex = form.colorHex.trim();
  const override = form.priceOverride.trim();
  return {
    sku: form.sku.trim(),
    size: form.size.trim(),
    colorName: form.colorName.trim(),
    stockQuantity: Number(form.stockQuantity.trim()),
    isActive: form.isActive,
    ...(hex && { colorHex: hex }),
    ...(override && { priceOverride: Number(override) }),
  };
}

export function variantChanges(variant, form) {
  const changes = {};
  const sku = form.sku.trim();
  const size = form.size.trim();
  const colorName = form.colorName.trim();
  const hex = form.colorHex.trim();
  const stock = Number(form.stockQuantity.trim());
  const override = form.priceOverride.trim();
  if (sku !== variant.sku) changes.sku = sku;
  if (size !== variant.size) changes.size = size;
  if (colorName !== variant.colorName) changes.colorName = colorName;
  if (hex !== (variant.colorHex ?? '')) changes.colorHex = hex || null;
  if (stock !== variant.stockQuantity) changes.stockQuantity = stock;
  if (override !== (variant.priceOverride === null ? '' : String(variant.priceOverride))) {
    changes.priceOverride = override ? Number(override) : null;
  }
  if (form.isActive !== variant.isActive) changes.isActive = form.isActive;
  return changes;
}

export const emptyImageForm = { url: '', altText: '', sortOrder: '', isPrimary: false, color: '' };

export const toImageForm = (image) => ({
  url: image.url,
  altText: image.altText ?? '',
  sortOrder: String(image.sortOrder),
  isPrimary: image.isPrimary,
  color: image.color ?? '',
});

export const validateImage = (form) =>
  compact({
    url: urlError(form.url, true),
    altText: optionalText(form.altText, 'Alt text', 200),
    sortOrder: whole(form.sortOrder, 'Order', 0, 1000, false),
  });

export function imageCreatePayload(form) {
  const alt = form.altText.trim();
  const order = form.sortOrder.trim();
  return {
    url: form.url.trim(),
    ...(alt && { altText: alt }),
    ...(form.color && { color: form.color }),
    ...(order && { sortOrder: Number(order) }),
    ...(form.isPrimary && { isPrimary: true }),
  };
}

export function imageChanges(image, form) {
  const changes = {};
  const url = form.url.trim();
  const alt = form.altText.trim();
  const order = form.sortOrder.trim();
  if (url !== image.url) changes.url = url;
  if (alt !== (image.altText ?? '')) changes.altText = alt;
  if (order && Number(order) !== image.sortOrder) changes.sortOrder = Number(order);
  if (form.isPrimary && !image.isPrimary) changes.isPrimary = true;
  if (form.color !== (image.color ?? '')) changes.color = form.color || null;
  return changes;
}

export const emptyCategoryForm = { name: '', slug: '', description: '', imageUrl: '', outfitSlot: '' };

export const toCategoryForm = (category) => ({
  name: category.name,
  slug: category.slug,
  description: category.description ?? '',
  imageUrl: category.imageUrl ?? '',
  outfitSlot: category.outfitSlot,
});

export const validateCategory = (form) =>
  compact({
    name: text(form.name, 'Name', 2, 60),
    slug: slugError(form.slug),
    description: optionalText(form.description, 'Description', 500),
    imageUrl: urlError(form.imageUrl),
    outfitSlot: form.outfitSlot ? '' : 'Please choose an outfit slot.',
  });

export function categoryCreatePayload(form) {
  const slug = form.slug.trim().toLowerCase();
  const description = form.description.trim();
  const imageUrl = form.imageUrl.trim();
  return {
    name: form.name.trim(),
    ...(slug && { slug }),
    ...(description && { description }),
    ...(imageUrl && { imageUrl }),
    outfitSlot: form.outfitSlot,
  };
}

export function categoryChanges(category, form) {
  const changes = {};
  const name = form.name.trim();
  const slug = form.slug.trim().toLowerCase();
  const description = form.description.trim();
  const imageUrl = form.imageUrl.trim();
  if (name !== category.name) changes.name = name;
  if (slug && slug !== category.slug) changes.slug = slug;
  if (description !== (category.description ?? '')) changes.description = description;
  if (imageUrl !== (category.imageUrl ?? '')) changes.imageUrl = imageUrl;
  if (form.outfitSlot !== category.outfitSlot) changes.outfitSlot = form.outfitSlot;
  return changes;
}

export const emptyStyleForm = { name: '', slug: '', description: '' };

export const toStyleForm = (style) => ({ name: style.name, slug: style.slug, description: style.description ?? '' });

export const validateStyle = (form) =>
  compact({
    name: text(form.name, 'Name', 2, 60),
    slug: slugError(form.slug),
    description: optionalText(form.description, 'Description', 500),
  });

export function styleCreatePayload(form) {
  const slug = form.slug.trim().toLowerCase();
  const description = form.description.trim();
  return { name: form.name.trim(), ...(slug && { slug }), ...(description && { description }) };
}

export function styleChanges(style, form) {
  const changes = {};
  const name = form.name.trim();
  const slug = form.slug.trim().toLowerCase();
  const description = form.description.trim();
  if (name !== style.name) changes.name = name;
  if (slug && slug !== style.slug) changes.slug = slug;
  if (description !== (style.description ?? '')) changes.description = description;
  return changes;
}