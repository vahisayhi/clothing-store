# Clothing Store - Database Design

## 1. Overview

The Clothing Store database supports user accounts, role-based access, product categories, products, product images, size/color variants, shopping carts, orders, order status history, and Mix & Match outfit planning.

- Database: PostgreSQL
- ORM: Prisma
- Design status: v1.1 additive implementation for team review; original 10 tables retained, 5 tables added

## 2. Entity Relationship Diagram

![Database ERD](./erd.png)

PK = Primary Key, FK = Foreign Key, UQ = Unique constraint.

## 3. Database Tables (15 business tables)

### 3.1 Roles

Stores ADMIN, STAFF and CUSTOMER roles.

| Field | Data type | Constraints |
|---|---|---|
| id | INTEGER | PK |
| name | VARCHAR(50) | NOT NULL, UNIQUE |

### 3.2 Users

Stores user accounts and profile information.

| Field | Data type | Constraints |
|---|---|---|
| id | INTEGER | PK |
| roleId | INTEGER | NOT NULL, FK -> Roles.id |
| fullName | VARCHAR(100) | NOT NULL |
| email | VARCHAR(255) | NOT NULL, UNIQUE |
| passwordHash | VARCHAR(255) | NOT NULL |
| phone | VARCHAR(20) | Optional |
| createdAt | TIMESTAMP | NOT NULL, default current timestamp |
| updatedAt | TIMESTAMP | NOT NULL, updated on modification |

Passwords must be hashed with bcrypt before being stored. Public registration must not allow users to choose privileged roles.

### 3.3 Categories

Stores clothing categories.

| Field | Data type | Constraints |
|---|---|---|
| id | INTEGER | PK |
| name | VARCHAR(100) | NOT NULL, UNIQUE |
| description | TEXT | Optional |
| createdAt | TIMESTAMP | NOT NULL, default current timestamp |
| slug | VARCHAR(200) | Optional, UNIQUE |
| outfitSlot | OutfitSlot | Optional; required by service for outfit suggestions |

### 3.4 Products

Stores general product information and base prices.

| Field | Data type | Constraints |
|---|---|---|
| id | INTEGER | PK |
| categoryId | INTEGER | NOT NULL, FK -> Categories.id |
| name | VARCHAR(200) | NOT NULL |
| description | TEXT | Optional |
| price | DECIMAL(12,2) | NOT NULL, greater than 0 |
| isActive | BOOLEAN | NOT NULL, default true |
| createdAt | TIMESTAMP | NOT NULL, default current timestamp |
| updatedAt | TIMESTAMP | NOT NULL, updated on modification |
| slug | VARCHAR(250) | Optional, UNIQUE |
| season | Season | NOT NULL, default ALL_SEASON |
| audience | Audience | NOT NULL, default UNISEX |
| occasions | Occasion[] | NOT NULL, default empty array; GIN index |

### 3.5 ProductImages

Stores image URLs for each product.

| Field | Data type | Constraints |
|---|---|---|
| id | INTEGER | PK |
| productId | INTEGER | NOT NULL, FK -> Products.id |
| imageUrl | TEXT | NOT NULL |
| isPrimary | BOOLEAN | NOT NULL, default false |

A product may have multiple images, with at most one primary image.

### 3.6 ProductVariants

Stores size, color and stock for each product variant.

| Field | Data type | Constraints |
|---|---|---|
| id | INTEGER | PK |
| productId | INTEGER | NOT NULL, FK -> Products.id |
| sku | VARCHAR(50) | NOT NULL, UNIQUE |
| size | VARCHAR(20) | NOT NULL |
| color | VARCHAR(50) | NOT NULL |
| stock | INTEGER | NOT NULL, default 0, non-negative |
| colorHex | VARCHAR(7) | Optional, format #RRGGBB |
| priceOverride | DECIMAL(12,2) | Optional, greater than 0; null uses Products.price |

Unique combination: (productId, size, color).

### 3.7 Carts

Stores customer shopping carts.

| Field | Data type | Constraints |
|---|---|---|
| id | INTEGER | PK |
| userId | INTEGER | NOT NULL, FK -> Users.id |
| isActive | BOOLEAN | NOT NULL, default true |
| createdAt | TIMESTAMP | NOT NULL, default current timestamp |
| updatedAt | TIMESTAMP | NOT NULL, updated on modification |

Each customer can have at most one active cart.

### 3.8 CartItems

Stores variants and quantities in a cart.

| Field | Data type | Constraints |
|---|---|---|
| id | INTEGER | PK |
| cartId | INTEGER | NOT NULL, FK -> Carts.id |
| variantId | INTEGER | NOT NULL, FK -> ProductVariants.id |
| quantity | INTEGER | NOT NULL, greater than 0 |

Unique combination: (cartId, variantId).

### 3.9 Orders

Stores order details, delivery information and status.

| Field | Data type | Constraints |
|---|---|---|
| id | INTEGER | PK |
| userId | INTEGER | NOT NULL, FK -> Users.id |
| receiverName | VARCHAR(100) | NOT NULL |
| phone | VARCHAR(20) | NOT NULL |
| shippingAddress | TEXT | NOT NULL |
| totalAmount | DECIMAL(12,2) | NOT NULL, non-negative |
| status | ENUM | NOT NULL, default PENDING |
| createdAt | TIMESTAMP | NOT NULL, default current timestamp |
| updatedAt | TIMESTAMP | NOT NULL, updated on modification |

Proposed order statuses: PENDING, CONFIRMED, SHIPPING, COMPLETED, CANCELLED. Allowed transitions and cancellation rules require team review.

### 3.10 OrderItems

Stores purchased variants and purchase-time information.

| Field | Data type | Constraints |
|---|---|---|
| id | INTEGER | PK |
| orderId | INTEGER | NOT NULL, FK -> Orders.id |
| variantId | INTEGER | NOT NULL, FK -> ProductVariants.id |
| productName | VARCHAR(200) | NOT NULL |
| size | VARCHAR(20) | NOT NULL |
| color | VARCHAR(50) | NOT NULL |
| unitPrice | DECIMAL(12,2) | NOT NULL, greater than 0 |
| quantity | INTEGER | NOT NULL, greater than 0 |

Product name, size, color and price are saved at purchase time so later product updates do not change order history.

### 3.11 Styles

| Field | Data type | Constraints |
|---|---|---|
| id | INTEGER | PK |
| name | VARCHAR(100) | NOT NULL, UNIQUE |
| slug | VARCHAR(150) | NOT NULL, UNIQUE |
| description | TEXT | Optional |
| createdAt | TIMESTAMP(3) | NOT NULL, default current timestamp |
| updatedAt | TIMESTAMP(3) | NOT NULL, updated by Prisma |

### 3.12 ProductStyles

| Field | Data type | Constraints |
|---|---|---|
| productId | INTEGER | PK part, FK -> Products.id |
| styleId | INTEGER | PK part, FK -> Styles.id |

### 3.13 SavedOutfits

| Field | Data type | Constraints |
|---|---|---|
| id | INTEGER | PK |
| userId | INTEGER | NOT NULL, FK -> Users.id |
| name | VARCHAR(150) | NOT NULL |
| budget | DECIMAL(12,2) | NOT NULL, >= 0 |
| styleId | INTEGER | Optional, FK -> Styles.id |
| occasion | Occasion | Optional |
| createdAt | TIMESTAMP(3) | NOT NULL, default current timestamp |

### 3.14 SavedOutfitItems

| Field | Data type | Constraints |
|---|---|---|
| id | INTEGER | PK |
| savedOutfitId | INTEGER | NOT NULL, FK -> SavedOutfits.id |
| productId | INTEGER | NOT NULL, FK -> Products.id |
| slot | OutfitSlot | NOT NULL |

Unique pair (savedOutfitId, productId). A partial unique index allows at most one item per slot except ACCESSORY. Multiple accessories are allowed if products differ.

### 3.15 OrderStatusHistories

| Field | Data type | Constraints |
|---|---|---|
| id | INTEGER | PK |
| orderId | INTEGER | NOT NULL, FK -> Orders.id |
| status | OrderStatus | NOT NULL |
| note | TEXT | Optional |
| changedById | INTEGER | Optional, FK -> Users.id |
| createdAt | TIMESTAMP(3) | NOT NULL, default current timestamp |

The backend records each status change in the same transaction as Orders.status. Existing history is not invented during migration.

### 3.16 Mix & Match enums

| Enum | Values |
|---|---|
| OutfitSlot | TOP, BOTTOM, OUTERWEAR, FULL_BODY, SHOES, ACCESSORY |
| Occasion | SCHOOL, WORK, EVERYDAY, GOING_OUT, PARTY |
| Season | SPRING_SUMMER, FALL_WINTER, ALL_SEASON |
| Audience | MEN, WOMEN, UNISEX |

## 4. Relationships

All relationships below are one-to-many (one parent may have zero or many child records; each child references one parent unless its foreign key is optional).

| Parent | Child | Foreign key |
|---|---|---|
| Roles | Users | roleId |
| Users | Carts | userId |
| Users | Orders | userId |
| Categories | Products | categoryId |
| Products | ProductImages | productId |
| Products | ProductVariants | productId |
| Carts | CartItems | cartId |
| ProductVariants | CartItems | variantId |
| Orders | OrderItems | orderId |
| ProductVariants | OrderItems | variantId |

| Products | ProductStyles | productId |
| Styles | ProductStyles | styleId |
| Users | SavedOutfits | userId |
| Styles | SavedOutfits | styleId (optional) |
| SavedOutfits | SavedOutfitItems | savedOutfitId |
| Products | SavedOutfitItems | productId |
| Orders | OrderStatusHistories | orderId |
| Users | OrderStatusHistories | changedById (optional) |

## 5. Constraints and Data Integrity

- Primary keys are generated integer IDs except ProductStyles, which uses a composite key.
- Email and SKU must be unique. Email should be normalized before registration.
- Stock cannot be negative. Product prices and item quantities must be positive.
- Use PostgreSQL CHECK constraints for numeric rules and partial unique indexes for one active cart per user and one primary image per product. These are implemented in the initial SQL migration. The new migration adds a positive priceOverride check, colorHex format check, non-negative outfit budget and one non-accessory product per slot.
- Index foreign key columns and commonly used search/filter fields where appropriate. Avoid duplicate indexes on columns already covered by unique constraints.
- Use decimal values instead of floating-point values for money.
- Keep product information separate from categories, images and variants to reduce unnecessary duplication.
- Order snapshots and stored order totals intentionally preserve historical transaction information. The backend must calculate totals from trusted prices and quantities.
- Create orders and deduct stock in a transaction with concurrency-safe stock checks to prevent overselling.

## 6. Deletion Rules

| Relationship | On delete |
|---|---|
| Roles -> Users | RESTRICT |
| Users -> Carts | RESTRICT |
| Users -> Orders | RESTRICT |
| Categories -> Products | RESTRICT |
| Products -> ProductImages | CASCADE |
| Products -> ProductVariants | RESTRICT |
| Carts -> CartItems | CASCADE |
| ProductVariants -> CartItems | RESTRICT |
| Orders -> OrderItems | RESTRICT |
| ProductVariants -> OrderItems | RESTRICT |

| Products -> ProductStyles | CASCADE |
| Styles -> ProductStyles | CASCADE |
| Users -> SavedOutfits | CASCADE |
| Styles -> SavedOutfits | SET NULL |
| SavedOutfits -> SavedOutfitItems | CASCADE |
| Products -> SavedOutfitItems | CASCADE |
| Orders -> OrderStatusHistories | RESTRICT |
| Users -> OrderStatusHistories | SET NULL |

Use Products.isActive to remove a product from the storefront without destroying purchase history. Order history should not be hard-deleted through normal application operations. Final deletion behavior must be reviewed with Backend before implementation.

## 7. Security and Access

- ADMIN, STAFF and CUSTOMER permissions must be enforced by the backend.
- Customers can only access their own carts, orders and saved outfits.
- Password hashes must never be returned by the API.
- Database credentials must be stored in .env and excluded from Git.

## 8. Mix & Match business rules (for Backend review)

- Filter active products by category slot, occasion, season, audience and style. Categories without a slot are excluded until classified; empty occasions mean unclassified, not every occasion.
- Use a product's base price or the selected variant priceOverride when present. A saved outfit references products, not specific size/color variants; select valid in-stock variants before adding to cart.
- Budget is the customer's target, not an order total or a locked price. Calculate actual outfit cost from current eligible variants; verify stock and budget at application level.
- TOP + BOTTOM is an alternative to FULL_BODY. Do not combine these in the same outfit; the service must enforce this and check that item slot matches the product category. OUTERWEAR, SHOES and ACCESSORY are optional. These cross-row rules are not enforced by SQL CHECK.
- Saved outfits are not a wishlist and do not reserve inventory. No Wishlist tables are included.
- Order status history uses the existing COMPLETED status (not DELIVERED); preserve the existing role table, STAFF, cart design, field names, and deletion rules for old relations. Do not hard-delete orders. Product removal from a saved outfit follows the new cascade relationship; prefer deactivation in ordinary use.
- Optional slugs and category slots avoid breaking existing product/category create operations; existing real records should be classified by authorized staff rather than guessed in migration.
- New Prisma Client generation and application integration are for Backend coordination. The original migration is unchanged; the new migration is additive.

## 9. Review checklist

- [x] Preserve the original ten tables and initial migration.
- [x] Add five models and Mix & Match metadata.
- [x] Update ERD, migration, demo seed and setup documentation.
- [ ] Validate and deploy on PostgreSQL/Prisma on the team's machine.
- [ ] Review new model/field names, business rules and integration with Backend.
