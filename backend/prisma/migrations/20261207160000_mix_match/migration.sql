BEGIN;

CREATE TYPE "OutfitSlot" AS ENUM ('TOP', 'BOTTOM', 'OUTERWEAR', 'FULL_BODY', 'SHOES', 'ACCESSORY');
CREATE TYPE "Occasion" AS ENUM ('SCHOOL', 'WORK', 'EVERYDAY', 'GOING_OUT', 'PARTY');
CREATE TYPE "Season" AS ENUM ('SPRING_SUMMER', 'FALL_WINTER', 'ALL_SEASON');
CREATE TYPE "Audience" AS ENUM ('MEN', 'WOMEN', 'UNISEX');

ALTER TABLE "Categories" ADD COLUMN "slug" VARCHAR(200), ADD COLUMN "outfitSlot" "OutfitSlot";
ALTER TABLE "Products" ADD COLUMN "slug" VARCHAR(250),
    ADD COLUMN "season" "Season" NOT NULL DEFAULT 'ALL_SEASON',
    ADD COLUMN "audience" "Audience" NOT NULL DEFAULT 'UNISEX',
    ADD COLUMN "occasions" "Occasion"[] NOT NULL DEFAULT ARRAY[]::"Occasion"[];
ALTER TABLE "ProductVariants" ADD COLUMN "colorHex" VARCHAR(7), ADD COLUMN "priceOverride" DECIMAL(12,2);

CREATE TABLE "Styles" (
    "id" SERIAL PRIMARY KEY,
    "name" VARCHAR(100) NOT NULL,
    "slug" VARCHAR(150) NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE TABLE "ProductStyles" (
    "productId" INTEGER NOT NULL,
    "styleId" INTEGER NOT NULL,
    CONSTRAINT "ProductStyles_pkey" PRIMARY KEY ("productId", "styleId"),
    CONSTRAINT "ProductStyles_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Products"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ProductStyles_styleId_fkey" FOREIGN KEY ("styleId") REFERENCES "Styles"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE TABLE "SavedOutfits" (
    "id" SERIAL PRIMARY KEY,
    "userId" INTEGER NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "budget" DECIMAL(12,2) NOT NULL,
    "styleId" INTEGER,
    "occasion" "Occasion",
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SavedOutfits_userId_fkey" FOREIGN KEY ("userId") REFERENCES "Users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "SavedOutfits_styleId_fkey" FOREIGN KEY ("styleId") REFERENCES "Styles"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "SavedOutfits_budget_check" CHECK ("budget" >= 0)
);
CREATE TABLE "SavedOutfitItems" (
    "id" SERIAL PRIMARY KEY,
    "savedOutfitId" INTEGER NOT NULL,
    "productId" INTEGER NOT NULL,
    "slot" "OutfitSlot" NOT NULL,
    CONSTRAINT "SavedOutfitItems_savedOutfitId_fkey" FOREIGN KEY ("savedOutfitId") REFERENCES "SavedOutfits"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "SavedOutfitItems_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Products"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE TABLE "OrderStatusHistories" (
    "id" SERIAL PRIMARY KEY,
    "orderId" INTEGER NOT NULL,
    "status" "OrderStatus" NOT NULL,
    "note" TEXT,
    "changedById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "OrderStatusHistories_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "OrderStatusHistories_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "Users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "Categories_slug_key" ON "Categories"("slug");
CREATE INDEX "Categories_outfitSlot_idx" ON "Categories"("outfitSlot");
CREATE UNIQUE INDEX "Products_slug_key" ON "Products"("slug");
CREATE INDEX "Products_occasions_idx" ON "Products" USING GIN ("occasions");
CREATE UNIQUE INDEX "Styles_name_key" ON "Styles"("name");
CREATE UNIQUE INDEX "Styles_slug_key" ON "Styles"("slug");
CREATE INDEX "ProductStyles_styleId_idx" ON "ProductStyles"("styleId");
CREATE INDEX "SavedOutfits_userId_createdAt_idx" ON "SavedOutfits"("userId", "createdAt");
CREATE INDEX "SavedOutfits_styleId_idx" ON "SavedOutfits"("styleId");
CREATE UNIQUE INDEX "SavedOutfitItems_savedOutfitId_productId_key" ON "SavedOutfitItems"("savedOutfitId", "productId");
CREATE INDEX "SavedOutfitItems_productId_idx" ON "SavedOutfitItems"("productId");
CREATE INDEX "OrderStatusHistories_orderId_createdAt_idx" ON "OrderStatusHistories"("orderId", "createdAt");
CREATE INDEX "OrderStatusHistories_changedById_idx" ON "OrderStatusHistories"("changedById");
ALTER TABLE "ProductVariants" ADD CONSTRAINT "ProductVariants_priceOverride_check" CHECK ("priceOverride" > 0);
ALTER TABLE "ProductVariants" ADD CONSTRAINT "ProductVariants_colorHex_check" CHECK ("colorHex" ~ '^#[0-9A-Fa-f]{6}$');
CREATE UNIQUE INDEX "SavedOutfitItems_one_slot_key" ON "SavedOutfitItems"("savedOutfitId", "slot") WHERE "slot" <> 'ACCESSORY';

COMMIT;
