-- Adds the CHECK constraints that Prisma cannot express in schema.prisma (schema v1.1).
-- Idempotent: safe even if some of them were already created by hand.

ALTER TABLE "Product" DROP CONSTRAINT IF EXISTS "Product_basePrice_positive";
ALTER TABLE "Product" ADD CONSTRAINT "Product_basePrice_positive"
  CHECK ("basePrice" > 0);

ALTER TABLE "ProductVariant" DROP CONSTRAINT IF EXISTS "ProductVariant_priceOverride_positive";
ALTER TABLE "ProductVariant" ADD CONSTRAINT "ProductVariant_priceOverride_positive"
  CHECK ("priceOverride" IS NULL OR "priceOverride" > 0);

ALTER TABLE "ProductVariant" DROP CONSTRAINT IF EXISTS "ProductVariant_stock_nonnegative";
ALTER TABLE "ProductVariant" ADD CONSTRAINT "ProductVariant_stock_nonnegative"
  CHECK ("stockQuantity" >= 0);

ALTER TABLE "ProductVariant" DROP CONSTRAINT IF EXISTS "ProductVariant_colorHex_format";
ALTER TABLE "ProductVariant" ADD CONSTRAINT "ProductVariant_colorHex_format"
  CHECK ("colorHex" IS NULL OR "colorHex" ~ '^#[0-9A-Fa-f]{6}$');

ALTER TABLE "ProductImage" DROP CONSTRAINT IF EXISTS "ProductImage_sortOrder_nonnegative";
ALTER TABLE "ProductImage" ADD CONSTRAINT "ProductImage_sortOrder_nonnegative"
  CHECK ("sortOrder" >= 0);

ALTER TABLE "CartItem" DROP CONSTRAINT IF EXISTS "CartItem_quantity_positive";
ALTER TABLE "CartItem" ADD CONSTRAINT "CartItem_quantity_positive"
  CHECK ("quantity" > 0);

ALTER TABLE "OrderItem" DROP CONSTRAINT IF EXISTS "OrderItem_quantity_positive";
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_quantity_positive"
  CHECK ("quantity" > 0);

ALTER TABLE "OrderItem" DROP CONSTRAINT IF EXISTS "OrderItem_unitPrice_nonnegative";
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_unitPrice_nonnegative"
  CHECK ("unitPrice" >= 0);

ALTER TABLE "Order" DROP CONSTRAINT IF EXISTS "Order_amounts_nonnegative";
ALTER TABLE "Order" ADD CONSTRAINT "Order_amounts_nonnegative"
  CHECK ("subtotal" >= 0 AND "shippingFee" >= 0);

ALTER TABLE "Order" DROP CONSTRAINT IF EXISTS "Order_total_matches";
ALTER TABLE "Order" ADD CONSTRAINT "Order_total_matches"
  CHECK ("totalAmount" = "subtotal" + "shippingFee");

ALTER TABLE "SavedOutfit" DROP CONSTRAINT IF EXISTS "SavedOutfit_budget_positive";
ALTER TABLE "SavedOutfit" ADD CONSTRAINT "SavedOutfit_budget_positive"
  CHECK ("budget" > 0);

ALTER TABLE "User" DROP CONSTRAINT IF EXISTS "User_email_lowercase";
ALTER TABLE "User" ADD CONSTRAINT "User_email_lowercase"
  CHECK ("email" = lower("email"));