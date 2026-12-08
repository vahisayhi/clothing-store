// Product variant management. Stock is DEDUCTED only by checkout (module 3.5); here an admin
// sets an absolute stock value (restocking) and edits the other variant fields.
import { prisma } from '../prisma/client.js';
import { ApiError } from '../utils/ApiError.js';
import { fieldError, translateUniqueError } from '../utils/dbErrors.js';
import { effectivePrice, toNumber } from '../utils/pricing.js';

const TX = { maxWait: 5000, timeout: 10000 };

const variantSelect = {
  id: true,
  productId: true,
  sku: true,
  size: true,
  colorName: true,
  colorHex: true,
  stockQuantity: true,
  priceOverride: true,
  isActive: true,
};

const UNIQUE_RULES = [
  ['sku', 'SKU_TAKEN', 'This SKU is already used by another variant.', 'sku'],
  ['size', 'VARIANT_EXISTS', 'This product already has a variant with this size and color.', 'size'],
];

const productNotFound = () => ApiError.notFound('Product not found.', 'PRODUCT_NOT_FOUND');
const variantNotFound = () => ApiError.notFound('Variant not found.', 'VARIANT_NOT_FOUND');
const EDITABLE = ['sku', 'size', 'colorName', 'colorHex', 'stockQuantity', 'priceOverride', 'isActive'];

// Shared with the admin product detail. price = effective price (priceOverride ?? product base price).
export const toAdminVariant = (v, basePrice) => ({
  id: v.id,
  productId: v.productId,
  sku: v.sku,
  size: v.size,
  colorName: v.colorName,
  colorHex: v.colorHex,
  stockQuantity: v.stockQuantity,
  priceOverride: toNumber(v.priceOverride),
  price: toNumber(effectivePrice(v, basePrice)),
  isActive: v.isActive,
});

export async function createVariant(productId, input) {
  try {
    return await prisma.$transaction(async (tx) => {
      const product = await tx.product.findUnique({ where: { id: productId }, select: { basePrice: true } });
      if (!product) throw productNotFound();
      const created = await tx.productVariant.create({
        data: {
          productId,
          sku: input.sku,
          size: input.size,
          colorName: input.colorName,
          colorHex: input.colorHex ?? null,
          stockQuantity: input.stockQuantity,
          priceOverride: input.priceOverride ?? null,
          isActive: input.isActive,
        },
        select: variantSelect,
      });
      return toAdminVariant(created, product.basePrice);
    }, TX);
  } catch (error) {
    throw translateUniqueError(error, UNIQUE_RULES);
  }
}

export async function updateVariant(variantId, input) {
  const data = {};
  for (const key of EDITABLE) if (input[key] !== undefined) data[key] = input[key]; // null clears colorHex / priceOverride
  try {
    const updated = await prisma.productVariant.update({
      where: { id: variantId },
      data,
      select: { ...variantSelect, product: { select: { basePrice: true } } },
    });
    return toAdminVariant(updated, updated.product.basePrice);
  } catch (error) {
    if (error?.code === 'P2025') throw variantNotFound();
    throw translateUniqueError(error, UNIQUE_RULES);
  }
}

export async function deleteVariant(variantId) {
  await prisma.$transaction(async (tx) => {
    const variant = await tx.productVariant.findUnique({ where: { id: variantId }, select: { id: true } });
    if (!variant) throw variantNotFound();

    const orderItems = await tx.orderItem.count({ where: { variantId } });
    if (orderItems > 0) {
      throw fieldError(
        409,
        'VARIANT_HAS_ORDERS',
        'This variant appears in existing orders and cannot be deleted. Deactivate it instead (isActive: false).',
        'id',
        { orderItemCount: orderItems },
      );
    }
    await tx.productVariant.delete({ where: { id: variantId } }); // cart rows of this variant cascade
  }, TX);
}