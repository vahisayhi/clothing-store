-- Local demo only. Run once after seed.sql, or on the original demo database.
-- Refuses to overwrite Mix & Match records or pre-existing product metadata.
DO $seed$
DECLARE
    customer_id INTEGER;
    outfit_id INTEGER;
    style_id INTEGER;
BEGIN
    SELECT "id" INTO customer_id FROM "Users" WHERE "email" = 'customer@clothing.example';
    IF customer_id IS NULL OR (SELECT COUNT(*) FROM "Products" WHERE "name" IN
        ('Basic Cotton T-Shirt', 'Oversized T-Shirt', 'Oxford Shirt', 'Casual Shirt', 'Straight Jeans', 'Slim Jeans', 'Denim Jacket', 'Windbreaker Jacket')) <> 8
        OR (SELECT COUNT(DISTINCT "name") FROM "Products" WHERE "name" IN
        ('Basic Cotton T-Shirt', 'Oversized T-Shirt', 'Oxford Shirt', 'Casual Shirt', 'Straight Jeans', 'Slim Jeans', 'Denim Jacket', 'Windbreaker Jacket')) <> 8
        OR (SELECT COUNT(*) FROM "Categories" WHERE "name" IN ('T-Shirts', 'Shirts', 'Jeans', 'Jackets')) <> 4 THEN
        RAISE EXCEPTION 'Original demo seed is required.';
    END IF;
    IF EXISTS (SELECT 1 FROM "Styles" UNION ALL SELECT 1 FROM "ProductStyles"
        UNION ALL SELECT 1 FROM "SavedOutfits" UNION ALL SELECT 1 FROM "SavedOutfitItems") THEN
        RAISE EXCEPTION 'Mix & Match tables are not empty. No data changed.';
    END IF;
    IF EXISTS (SELECT 1 FROM "Categories" WHERE "name" IN ('T-Shirts','Shirts','Jeans','Jackets') AND ("slug" IS NOT NULL OR "outfitSlot" IS NOT NULL))
       OR EXISTS (SELECT 1 FROM "Products" WHERE "name" IN ('Basic Cotton T-Shirt','Oversized T-Shirt','Oxford Shirt','Casual Shirt','Straight Jeans','Slim Jeans','Denim Jacket','Windbreaker Jacket')
           AND ("slug" IS NOT NULL OR "season" <> 'ALL_SEASON' OR "audience" <> 'UNISEX' OR cardinality("occasions") > 0)) THEN
        RAISE EXCEPTION 'Demo metadata already configured. No data changed.';
    END IF;

    UPDATE "Categories" c SET "slug" = v.slug, "outfitSlot" = v.slot::"OutfitSlot"
    FROM (VALUES ('T-Shirts','t-shirts','TOP'), ('Shirts','shirts','TOP'),
        ('Jeans','jeans','BOTTOM'), ('Jackets','jackets','OUTERWEAR')) v(name,slug,slot)
    WHERE c."name" = v.name;

    UPDATE "Products" p SET "slug" = v.slug, "season" = v.season::"Season", "occasions" = v.occasions::"Occasion"[], "updatedAt" = CURRENT_TIMESTAMP
    FROM (VALUES
        ('Basic Cotton T-Shirt','basic-cotton-t-shirt','ALL_SEASON','{SCHOOL,EVERYDAY}'),
        ('Oversized T-Shirt','oversized-t-shirt','SPRING_SUMMER','{SCHOOL,GOING_OUT}'),
        ('Oxford Shirt','oxford-shirt','ALL_SEASON','{WORK,SCHOOL}'),
        ('Casual Shirt','casual-shirt','ALL_SEASON','{EVERYDAY,WORK}'),
        ('Straight Jeans','straight-jeans','ALL_SEASON','{SCHOOL,EVERYDAY,GOING_OUT}'),
        ('Slim Jeans','slim-jeans','ALL_SEASON','{WORK,GOING_OUT}'),
        ('Denim Jacket','denim-jacket','FALL_WINTER','{SCHOOL,GOING_OUT}'),
        ('Windbreaker Jacket','windbreaker-jacket','FALL_WINTER','{EVERYDAY,GOING_OUT}')
    ) v(name,slug,season,occasions) WHERE p."name" = v.name;

    UPDATE "ProductVariants" v SET "colorHex" = CASE v."color" WHEN 'Black' THEN '#000000' WHEN 'White' THEN '#FFFFFF' END
    FROM "Products" p WHERE p."id" = v."productId" AND p."slug" IN ('basic-cotton-t-shirt','oversized-t-shirt','oxford-shirt','casual-shirt','straight-jeans','slim-jeans','denim-jacket','windbreaker-jacket')
        AND v."color" IN ('Black','White') AND v."colorHex" IS NULL;

    INSERT INTO "Styles" ("name","slug","description","updatedAt") VALUES
        ('Casual','casual','Everyday outfits',CURRENT_TIMESTAMP),
        ('Smart Casual','smart-casual','Neat everyday outfits',CURRENT_TIMESTAMP),
        ('Streetwear','streetwear','Relaxed street outfits',CURRENT_TIMESTAMP);
    INSERT INTO "ProductStyles" ("productId","styleId")
    SELECT p."id", s."id" FROM (VALUES
        ('basic-cotton-t-shirt','casual'),('oversized-t-shirt','streetwear'),
        ('oxford-shirt','smart-casual'),('casual-shirt','casual'),('casual-shirt','smart-casual'),
        ('straight-jeans','casual'),('straight-jeans','streetwear'),('slim-jeans','smart-casual'),
        ('denim-jacket','streetwear'),('windbreaker-jacket','casual')) v(product,style)
    JOIN "Products" p ON p."slug" = v.product JOIN "Styles" s ON s."slug" = v.style;

    SELECT "id" INTO style_id FROM "Styles" WHERE "slug" = 'casual';
    INSERT INTO "SavedOutfits" ("userId","name","budget","styleId","occasion")
    VALUES (customer_id,'School outfit',650000,style_id,'SCHOOL') RETURNING "id" INTO outfit_id;
    INSERT INTO "SavedOutfitItems" ("savedOutfitId","productId","slot")
    SELECT outfit_id,p."id",c."outfitSlot" FROM "Products" p JOIN "Categories" c ON p."categoryId" = c."id"
    WHERE p."slug" IN ('basic-cotton-t-shirt','straight-jeans');

    -- Record the current demo status only, not a fabricated historical timeline.
    INSERT INTO "OrderStatusHistories" ("orderId","status","note")
    SELECT o."id",o."status",'Demo: current status recorded at setup' FROM "Orders" o
    WHERE o."userId" = customer_id AND NOT EXISTS (SELECT 1 FROM "OrderStatusHistories" h WHERE h."orderId" = o."id");
END;
$seed$;
