BEGIN;
DO $test$
DECLARE
    outfit_id INTEGER;
    product_id INTEGER;
    other_top_id INTEGER;
    item_slot "OutfitSlot";
    variant_id INTEGER;
    missing_product_id INTEGER := -1;
BEGIN
    SELECT o."id" INTO STRICT outfit_id FROM "SavedOutfits" o
    JOIN "Users" u ON u."id" = o."userId"
    WHERE o."name" = 'School outfit' AND u."email" = 'customer@clothing.example';
    SELECT "productId", "slot" INTO STRICT product_id, item_slot
    FROM "SavedOutfitItems" WHERE "savedOutfitId" = outfit_id AND "slot" = 'TOP';
    SELECT p."id" INTO STRICT other_top_id FROM "Products" p WHERE p."slug" = 'oversized-t-shirt';
    SELECT MIN("id") INTO variant_id FROM "ProductVariants" WHERE "productId" = product_id;
    IF variant_id IS NULL OR EXISTS (SELECT 1 FROM "Products" WHERE "id" = missing_product_id) THEN
        RAISE EXCEPTION 'Demo prerequisites not met';
    END IF;

    BEGIN
        UPDATE "SavedOutfits" SET "budget" = -1 WHERE "id" = outfit_id;
        RAISE EXCEPTION 'FAIL: negative budget accepted';
    EXCEPTION WHEN check_violation THEN RAISE NOTICE 'PASS: negative budget rejected';
    END;
    BEGIN
        UPDATE "ProductVariants" SET "priceOverride" = 0 WHERE "id" = variant_id;
        RAISE EXCEPTION 'FAIL: invalid variant price accepted';
    EXCEPTION WHEN check_violation THEN RAISE NOTICE 'PASS: invalid variant price rejected';
    END;
    BEGIN
        UPDATE "ProductVariants" SET "colorHex" = 'invalid' WHERE "id" = variant_id;
        RAISE EXCEPTION 'FAIL: invalid hex color accepted';
    EXCEPTION WHEN check_violation THEN RAISE NOTICE 'PASS: invalid hex color rejected';
    END;
    BEGIN
        INSERT INTO "SavedOutfitItems" ("savedOutfitId", "productId", "slot") VALUES (outfit_id, product_id, 'ACCESSORY');
        RAISE EXCEPTION 'FAIL: duplicate product accepted';
    EXCEPTION WHEN unique_violation THEN RAISE NOTICE 'PASS: duplicate product rejected';
    END;
    BEGIN
        INSERT INTO "SavedOutfitItems" ("savedOutfitId", "productId", "slot") VALUES (outfit_id, other_top_id, item_slot);
        RAISE EXCEPTION 'FAIL: duplicate slot accepted';
    EXCEPTION WHEN unique_violation THEN RAISE NOTICE 'PASS: duplicate slot rejected';
    END;
    BEGIN
        INSERT INTO "SavedOutfitItems" ("savedOutfitId", "productId", "slot") VALUES (outfit_id, missing_product_id, 'ACCESSORY');
        RAISE EXCEPTION 'FAIL: missing product accepted';
    EXCEPTION WHEN foreign_key_violation THEN RAISE NOTICE 'PASS: missing product rejected';
    END;
END;
$test$;
ROLLBACK;
