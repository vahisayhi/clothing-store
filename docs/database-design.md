# Thiết kế cơ sở dữ liệu – Clothing Store

**Bản cập nhật theo schema ngày 14/12/2026 (chờ kiểm thử)** | PostgreSQL 17 (môi trường nhóm) | Prisma 6.19.3 (package-lock.json của bản 11/12) | 17 bảng nghiệp vụ.

Bản này kế thừa schema, migration và seed của `feature/backend` ngày 11/12 và bổ sung Review, Notification theo schema Hiệp gửi ngày 14/12; chưa có mã dịch vụ mới để đối chiếu. Không ghép lịch sử migration của bản Database 07/12 vào lịch sử này. Bản cũ vẫn nằm trong lịch sử Git (commit `6594fea`) và cơ sở dữ liệu cũ `clothing_store` không bị tác động. Chưa triển khai Wishlist.

## 1. Sơ đồ ERD

![ERD 17 bảng](erd.png)

Tên bảng PostgreSQL trùng tên model Prisma (số ít, phân biệt chữ hoa/thường khi viết SQL). `_prisma_migrations` là bảng kỹ thuật, không tính trong 17 bảng nghiệp vụ.

## 2. Danh sách bảng

| Bảng | Chức năng | Nội dung chính |
|---|---|---|
| `User` | Tài khoản và phân quyền | Email duy nhất, chữ thường; passwordHash, role, isActive, emailVerifiedAt, tokenVersion. |
| `Category` | Danh mục | name, slug duy nhất; outfitSlot xác định vị trí phối đồ. |
| `Product` | Sản phẩm | basePrice, slug, season, audience, occasions, isFeatured, isActive. |
| `ProductVariant` | Biến thể | SKU duy nhất; size, colorName, colorHex, stockQuantity, priceOverride, isActive. |
| `ProductImage` | Ảnh sản phẩm | url, altText, color tùy chọn, sortOrder, isPrimary. |
| `Style` | Phong cách | name và slug duy nhất; mô tả. |
| `ProductStyle` | Liên kết sản phẩm – phong cách | Khóa chính ghép productId + styleId. |
| `Cart` | Giỏ hàng | userId duy nhất; tối đa một giỏ mỗi tài khoản. |
| `CartItem` | Chi tiết giỏ | Một dòng cho mỗi cặp cartId + variantId; quantity > 0. |
| `Order` | Đơn hàng | orderNumber duy nhất; người nhận, điện thoại, địa chỉ, COD, subtotal, shippingFee, totalAmount, status. |
| `OrderItem` | Chi tiết đơn hàng | Snapshot tên, SKU, size, màu, ảnh, đơn giá; khóa ngoại sản phẩm/biến thể có thể NULL. |
| `OrderStatusHistory` | Lịch sử đơn hàng | Trạng thái, người thay đổi (tùy chọn), ghi chú và thời điểm. |
| `SavedOutfit` | Bộ phối đồ đã lưu | userId, tên, ngân sách, styleId/occasion tùy chọn. |
| `SavedOutfitItem` | Sản phẩm trong bộ phối đồ | savedOutfitId, productId, slot; không trùng sản phẩm trong một bộ. |
| `OtpCode` | Xác thực email / quên mật khẩu | Mã OTP và reset token dạng hash; mục đích, thời hạn, số lần thử, thời điểm sử dụng/xác minh. |
| `Review` | Đánh giá sản phẩm | userId, productId, rating, comment, isVisible, createdAt, updatedAt; unique theo cặp userId + productId. |
| `Notification` | Thông báo đơn hàng mới | type, orderId unique, title, data JSON, isRead, readAt, createdAt. |

## 3. Quan hệ và quy tắc xóa

| Bảng con | Khóa ngoại | Bảng cha | Số bản ghi cha cho mỗi bản ghi con | ON DELETE |
|---|---|---|---|---|
| `Product` | `categoryId` | `Category` | 1 | Restrict |
| `ProductVariant` | `productId` | `Product` | 1 | Cascade |
| `ProductImage` | `productId` | `Product` | 1 | Cascade |
| `ProductStyle` | `productId` | `Product` | 1 | Cascade |
| `ProductStyle` | `styleId` | `Style` | 1 | Cascade |
| `Cart` | `userId` | `User` | 1 | Cascade |
| `CartItem` | `cartId` | `Cart` | 1 | Cascade |
| `CartItem` | `variantId` | `ProductVariant` | 1 | Cascade |
| `Order` | `userId` | `User` | 1 | Restrict |
| `OrderItem` | `orderId` | `Order` | 1 | Cascade |
| `OrderItem` | `productId` | `Product` | 0..1 | SetNull |
| `OrderItem` | `variantId` | `ProductVariant` | 0..1 | SetNull |
| `OrderStatusHistory` | `orderId` | `Order` | 1 | Cascade |
| `OrderStatusHistory` | `changedById` | `User` | 0..1 | SetNull |
| `SavedOutfit` | `userId` | `User` | 1 | Cascade |
| `SavedOutfit` | `styleId` | `Style` | 0..1 | SetNull |
| `SavedOutfitItem` | `savedOutfitId` | `SavedOutfit` | 1 | Cascade |
| `SavedOutfitItem` | `productId` | `Product` | 1 | Cascade |
| `OtpCode` | `userId` | `User` | 1 | Cascade |
| `Review` | `userId` | `User` | 1 | Cascade |
| `Review` | `productId` | `Product` | 1 | Cascade |
| `Notification` | `orderId` | `Order` | 1 | Cascade |

Mỗi `Order` có tối đa một `Notification` do `Notification.orderId` unique. Mỗi cặp User–Product có tối đa một Review. Mỗi `User` có tối đa một `Cart` vì `Cart.userId` unique. `ProductStyle` biểu diễn quan hệ N–N. `OrderItem` giữ snapshot để đơn hàng cũ không đổi khi sửa sản phẩm; khóa ngoại nullable dùng `SetNull`. `User` được vô hiệu hóa qua `isActive` theo service, không xóa trực tiếp. Các quan hệ Cascade chỉ mô tả hành vi FK, không phải quyền xóa nghiệp vụ.

## 4. Kiểu dữ liệu và ràng buộc

- Tiền: `Decimal(12,2)`, đơn vị VND. Giá hiệu lực của biến thể = `priceOverride` nếu có, ngược lại `basePrice`. Backend có chuyển giá sang số khi tính/serialize, không khẳng định mọi phép tính đều dùng Decimal.
- Unique: email, tên/slug danh mục và phong cách, slug sản phẩm, SKU, orderNumber, resetTokenHash (nullable); cặp (productId, size, colorName), (cartId, variantId), (savedOutfitId, productId), cặp (userId, productId) của Review, orderId của Notification và khóa chính ghép của ProductStyle.
- 13 CHECK constraints kế thừa từ hai migration bổ sung của bản 11/12: giá gốc > 0; giá biến thể null hoặc > 0; tồn kho >= 0; colorHex null hoặc đúng mẫu #RRGGBB; sortOrder >= 0; quantity > 0 ở CartItem và OrderItem; unitPrice >= 0; subtotal và shippingFee >= 0; totalAmount = subtotal + shippingFee; budget > 0; email chữ thường; attempts OTP >= 0.
- Index phục vụ tìm kiếm theo danh mục, giá, trạng thái, size/màu, GIN cho occasions, lịch sử theo thời gian, ảnh theo (productId, color), OTP theo (userId, purpose, createdAt) và expiresAt; Review theo (productId, isVisible, createdAt) và (isVisible, createdAt); Notification theo (isRead, createdAt) và createdAt.
- Ảnh chính duy nhất và màu ảnh thuộc biến thể cùng sản phẩm do `adminImage.service.js` kiểm soát bằng transaction/khóa sản phẩm. Schema mới không có partial unique index ảnh chính như bản cũ; không tự thêm constraint để tránh lệch migration của nhóm.

## 5. Enum

- `UserRole`: `CUSTOMER`, `ADMIN`.
- `OutfitSlot`: `TOP`, `BOTTOM`, `OUTERWEAR`, `FULL_BODY`, `SHOES`, `ACCESSORY`.
- `Occasion`: `SCHOOL`, `WORK`, `EVERYDAY`, `GOING_OUT`, `PARTY`.
- `Season`: `SPRING_SUMMER`, `FALL_WINTER`, `ALL_SEASON`.
- `Audience`: `MEN`, `WOMEN`, `UNISEX`.
- `OrderStatus`: `PENDING`, `CONFIRMED`, `SHIPPING`, `DELIVERED`, `CANCELLED`.
- `PaymentMethod`: `COD`.
- `OtpPurpose`: `VERIFY_EMAIL`, `RESET_PASSWORD`.
- `NotificationType`: `ORDER_CREATED`.

## 6. Luồng nghiệp vụ và đối chiếu Backend

| Nghiệp vụ | Database | Code đã đọc |
|---|---|---|
| Đăng ký, xác minh, đăng nhập, đặt lại mật khẩu | User, OtpCode | auth.service.js, otp.service.js, middleware/auth.js |
| Danh mục, tìm kiếm, ảnh, biến thể | Category, Product, ProductVariant, ProductImage, Style, ProductStyle | product.service.js, adminImage.service.js, adminVariant.service.js |
| Giỏ hàng | Cart, CartItem | cart.service.js dùng unique userId và khóa dòng khi cập nhật |
| Đặt/hủy hàng, quản lý tồn kho | Order, OrderItem, OrderStatusHistory, ProductVariant | order.service.js, adminOrder.service.js; transaction, kiểm tra tồn kho, hoàn kho khi hủy theo trạng thái |
| Gợi ý và lưu phối đồ | Category.outfitSlot, Product metadata, ProductStyle, SavedOutfit, SavedOutfitItem | outfitFinder.service.js, savedOutfit.service.js, outfitRules.js |
| Đánh giá sản phẩm | User, Product, Review | Schema 14/12; chưa đối chiếu service mới |
| Thông báo đơn hàng mới | Order, Notification | Schema 14/12; chưa đối chiếu service mới |

### Mix & Match

- Lọc sản phẩm theo phong cách, dịp, mùa, đối tượng; xét tồn kho và giá hiệu lực biến thể.
- Bộ hợp lệ: TOP + BOTTOM + SHOES hoặc FULL_BODY + SHOES; có thể thêm OUTERWEAR và ACCESSORY, tối đa một sản phẩm mỗi slot (kiểm tra ở service). Giới hạn 2–5 món.
- Lưu bộ bằng SavedOutfit và SavedOutfitItem. Không lưu giá hay biến thể cố định trong bộ; khi mở lại service tính theo giá và biến thể khả dụng hiện tại, khác với snapshot của OrderItem.
- Không đồng nhất SavedOutfit với Wishlist.

### OTP và ảnh theo màu

- OtpCode lưu codeHash (HMAC-SHA256), mục đích VERIFY_EMAIL / RESET_PASSWORD, expiresAt, attempts, usedAt/verifiedAt; reset token lưu hash và thời hạn riêng.
- Theo otp.service.js: OTP 5 phút, reset token 10 phút, tối đa 5 lần thử, gửi lại sau 60 giây và tối đa 5 lần/giờ cho mỗi user/purpose. Các giới hạn này thuộc service, không phải toàn bộ do CHECK ở DB.
- `User.emailVerifiedAt` dùng xác minh email; `tokenVersion` thay đổi khi đặt lại mật khẩu để vô hiệu hóa token cũ. Không ghi mã OTP thật hoặc secret vào Git.
- `ProductImage.color` tùy chọn; null là ảnh chung. Index hỗ trợ tìm ảnh theo màu. Seed hiện tạo 2 ảnh placeholder/sản phẩm và không gán màu, vì vậy cần kiểm thử riêng với ảnh theo màu khi tích hợp.

### Review và Notification (14/12)

- Review liên kết User và Product theo quan hệ 1–N, không trùng cặp user–product; `isVisible` mặc định true. Schema không có CHECK rating 1–5, điều kiện đã mua hàng hay độ dài comment. Cần xác nhận với Backend trước khi bổ sung quy tắc.
- Notification liên kết Order theo quan hệ 1–0..1, `type` chỉ có ORDER_CREATED, `data` lưu JSONB, `isRead` mặc định false và `readAt` có thể NULL. Chưa có recipientId hay quy tắc đồng bộ isRead/readAt ở DB; không khẳng định thông báo theo từng admin.
- Migration thứ 5 chỉ tạo đối tượng mới, không xóa hoặc backfill 15 bảng cũ. Không tự tạo thêm thông báo cho đơn cũ. Seed giữ nguyên catalog và số liệu cũ, bổ sung 2 bảng vào danh sách TRUNCATE, không tự đặt cấu trúc payload nghiệp vụ.
- Verify bổ sung kiểm tra tạo/ẩn Review, đọc Notification, JSON, unique và FK bằng transaction rollback; dữ liệu test không lưu lại (sequence ID vẫn có thể tăng). Chỉ chạy trên DB demo.

## 7. Các thay đổi so với Database 07/12

| Trước | Sau |
|---|---|
| Prisma 7.10.1, prisma.config.mjs | Prisma 6.19.3, datasource URL trong schema |
| Bảng số nhiều, @@map | Tên model số ít, không @@map |
| Roles + roleId; ADMIN/STAFF/CUSTOMER | UserRole enum ADMIN/CUSTOMER; bỏ Roles/STAFF theo Backend |
| price, stock, color, imageUrl | basePrice, stockQuantity, colorName, url; ảnh có color riêng |
| Cart có isActive, có thể nhiều bản ghi | Cart.userId unique, tối đa một giỏ/user |
| COMPLETED, phone, tổng tiền đơn | DELIVERED, receiverPhone, orderNumber, subtotal, shippingFee, COD; snapshot mở rộng |
| Không OTP | OtpCode + emailVerifiedAt + tokenVersion |
| 2 migration và seed SQL | 4 migration kế thừa từ Backend + 1 migration đề xuất Review/Notification; seed.js/verify.js |

## 8. Kiểm tra và các điểm cần nhóm xác nhận

- Bản 17 bảng chưa được chạy trên PostgreSQL. Cần thống nhất tên/nội dung migration thứ 5 với Hiệp trước khi tích hợp, tránh hai migration cùng tạo bảng. Prisma schema giữ nguyên header v1.1 theo bản Hiệp gửi.

- Đã đối chiếu tĩnh schema, khóa ngoại, migration, package-lock, seed và các service trong hai ZIP ngày 11/12. Bản 07/12 đã chạy PostgreSQL trên PC; kết quả đó **không phải** kết quả kiểm thử bản 11/12.
- Ngày 11/12/2026 đã kiểm thử bản Backend mới trên laptop với PostgreSQL 17 và DB riêng `fashion_store_review`: validate, generate Prisma Client 6.19.3, deploy cả 4 migration, seed và verify đều thành công. `verify.js` báo `All checks passed.`; pgAdmin xác nhận 15 bảng nghiệp vụ. Seed báo 3 user, 13 category, 6 style, 48 product, 396 variant, 4 order. Kiểm thử API và giao diện vẫn chưa thực hiện.
- `verify.js` của Backend kiểm tra dữ liệu mẫu, catalog, đơn hàng và 12 CHECK cũ; chưa có bài kiểm tra riêng OTP hoặc màu ảnh mới. Đã xác nhận 11 cột của OtpCode, ProductImage.color, User.emailVerifiedAt và User.tokenVersion bằng truy vấn metadata trên pgAdmin. Chưa chạy riêng truy vấn CHECK/index hoặc thử CHECK OTP ở database-setup.md. Không khẳng định kiểm thử OTP end-to-end đã hoàn tất.
- Migration OTP đánh dấu mọi user có trước migration là đã xác minh (`emailVerifiedAt = NOW()`); chỉ phù hợp nếu nhóm chủ động chấp nhận tài khoản cũ đã được tin cậy. Nếu có dữ liệu thật cần xác nhận chính sách trước triển khai.
- Các script kiểm thử API tham chiếu `backend/scripts/` không có trong ZIP được gửi; không thể xác nhận chúng hay tài nguyên ảnh frontend. Chưa thấy Wishlist; không bổ sung ngoài phạm vi.
- Hai lịch sử migration không tương thích. Không chạy bản mới vào `clothing_store` cũ, không `migrate reset`/`db push` để chữa xung đột. Nếu cần chuyển dữ liệu cũ thật sự, phải có kế hoạch mapping và backup riêng.

Xem [hướng dẫn cài đặt và kiểm thử](database-setup.md).
