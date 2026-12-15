# Hướng dẫn cài đặt và kiểm thử Database

Bản cập nhật theo schema ngày 14/12/2026: 17 bảng (chờ kiểm thử). Bản nền đồng bộ Backend ngày 11/12/2026. Yêu cầu: Git, Node.js >=20 (khuyến nghị Node 24 theo môi trường nhóm), npm, PostgreSQL 17 và pgAdmin 4 (tùy chọn). Phiên bản Prisma và Client được khóa ở 6.19.3 trong `backend/package-lock.json`.

## 1. Chuẩn bị mã nguồn

Chạy PowerShell. Cần thư mục Backend đầy đủ có `package.json`, `package-lock.json`, `src/` và `prisma/`. Nhánh `feature/database` chỉ chứa Database và Docs nên không thể chạy `npm ci` từ nhánh đó một mình. Khi nhóm chưa merge, có thể kiểm thử trong bản clone riêng của `feature/backend`:

```powershell
git clone --single-branch -b feature/backend https://github.com/vahisayhi/clothing-store.git D:/clothing-store-backend-review
cd D:/clothing-store-backend-review/backend
npm.cmd ci
```

Nếu đã có bản clone hoặc nhóm đã tích hợp, mở thư mục `backend` của bản đó thay vì clone lại. Kiểm tra `git status` và commit/branch đang dùng. Không sửa `src/`, `package.json`, `package-lock.json` của người phụ trách Backend.

Nếu Backend chưa có Review/Notification, chỉ để kiểm thử Database, tạo **bản clone Backend riêng** `D:/clothing-store-db17-test` rồi chép thư mục Prisma của nhánh Database đã cập nhật vào bản đó (không commit/push bản clone). Không thay thế Prisma ở clone Backend đang dùng. Nếu Backend đã có migration Review/Notification riêng, dừng và thống nhất một lịch sử migration với Hiệp, không chép đè.

```powershell
git clone --single-branch -b feature/backend https://github.com/vahisayhi/clothing-store.git D:/clothing-store-db17-test
# Chỉ chạy tiếp nếu clone thành công và Backend vẫn dùng đúng 4 migration nền.
Copy-Item D:/clothing-store/backend/prisma/* D:/clothing-store-db17-test/backend/prisma -Recurse -Force
cd D:/clothing-store-db17-test/backend
npm.cmd ci
```

Kiểm tra có đủ 5 migration, schema mới và `verify.js` mới trước khi chạy. Đây là môi trường kiểm thử Database, không phải Backend tích hợp chính thức.

## 2. Tạo Database thử nghiệm mới

Trong pgAdmin 4, kết nối PostgreSQL local rồi chuột phải Databases → Create → Database. Tạo `fashion_store_review` (Owner: postgres trên máy cá nhân). Nếu tên này đã tồn tại, chọn tên mới chưa có dữ liệu và đổi tên trong URL bên dưới. Tuyệt đối không dùng `clothing_store` cũ, vì hai bộ migration khác nhau. Tên mặc định trong `.env.example` Backend là `fashion_store`; có thể dùng tên đó nếu xác nhận là DB demo trống và không phải DB của thành viên khác.

Tại thư mục `backend`, đặt biến kết nối trong Terminal hiện tại:

```powershell
$pw = Read-Host "Nhap mat khau PostgreSQL" -AsSecureString
$encoded = [uri]::EscapeDataString([System.Net.NetworkCredential]::new("", $pw).Password)
$env:DATABASE_URL = "postgresql://postgres:${encoded}@localhost:5432/fashion_store_review?schema=public"
Remove-Variable pw,encoded
```

Nếu dùng `.env` cục bộ, điền DATABASE_URL theo mẫu trong `.env.example` (không commit `.env`, mật khẩu, JWT_SECRET hay OTP_SECRET). Không chia sẻ URL thật. Biến môi trường ở trên chỉ tồn tại trong Terminal hiện tại. Khi mở Terminal mới, thiết lập lại. Tài khoản postgres chỉ dùng cho môi trường local; môi trường thật dùng quyền tối thiểu.

## 3. Kiểm tra schema và triển khai migration

Chỉ tiếp tục nếu DATABASE_URL trỏ tới Database mới, trống, được phép kiểm thử. Chạy từng lệnh, dừng lại nếu có lỗi:

```powershell
npx.cmd prisma --version
npx.cmd prisma validate
npx.cmd prisma generate
npx.cmd prisma migrate deploy
npx.cmd prisma migrate status
```

5 migration dự kiến theo thứ tự (4 migration đã có + 1 migration mới đề xuất):

| Migration | Mục đích |
|---|---|
| `20261204060332_init` | Tạo 14 bảng ban đầu và các enum/index/FK |
| `20261204062820_add_missing_check_constraints` | 12 CHECK constraints |
| `20261210023106_add_product_image_color` | ProductImage.color và index |
| `20261211061958_add_email_otp` | OtpCode, OtpPurpose, emailVerifiedAt, tokenVersion, CHECK attempts; backfill emailVerifiedAt |
| `20261214000000_add_review_notification` | Review, Notification, NotificationType, index và FK |

Không chỉnh SQL migration đã chạy và không ghép với hai migration cũ. Dự kiến 17 bảng nghiệp vụ, cộng bảng `_prisma_migrations`. Không chạy `migrate reset`/`db push` để xử lý xung đột.

Nếu nâng cấp `fashion_store_review` đã seed bản 15 bảng: xác nhận đúng DB demo và đúng 4 migration nền đã áp dụng bằng `prisma migrate status`, sau đó `prisma migrate deploy`, `prisma generate`, `prisma migrate status`. Không chạy lại seed; dữ liệu cũ được giữ nguyên. Chỉ áp dụng sau khi thống nhất migration thứ 5 với Hiệp.

## 4. Nạp dữ liệu mẫu và kiểm thử

**Cảnh báo: `npm.cmd run db:seed` gọi seed.js, thực hiện TRUNCATE ... RESTART IDENTITY CASCADE và xóa dữ liệu hiện có (bao gồm OTP qua FK). Chỉ chạy trên DB demo mới/trống, không chạy trên DB thật hoặc DB chung.**

```powershell
npm.cmd run db:seed
npm.cmd run db:verify
```

Số lượng dự kiến theo seed-data/catalog.js và seed.js: 3 user, 13 category, 6 style, 48 product, 396 variant (tổng theo màu × size), 96 ảnh placeholder, 4 order, ít nhất 4 status history, 1 saved outfit Campus Casual (3 sản phẩm). OtpCode, Review và Notification dự kiến trống sau seed; tài khoản demo đã xác minh email. Ngày 11/12/2026, output seed xác nhận 3 user, 13 category, 6 style, 48 product, 396 variant và 4 order. Các số liệu chi tiết còn lại ở trên là dự kiến từ code, không phải kết quả đếm trực tiếp trong pgAdmin. Tài khoản và mật khẩu demo xem output seed; không dùng ngoài local. verify.js kiểm tra số lượng, tồn kho, catalog, tổng tiền, lịch sử đơn và ràng buộc; các thử nghiệm ghi dữ liệu sai được rollback. Verify bổ sung bài kiểm tra Review và Notification (tạo, cập nhật, unique, FK, JSON); không ghi dữ liệu kiểm thử lâu dài, nhưng sequence ID có thể tăng. Nếu có FAIL thì không coi bản mới đã kiểm thử đạt.

## 5. Kiểm tra pgAdmin (Query Tool tại fashion_store_review)

```sql
SELECT table_name FROM information_schema.tables
WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
  AND table_name <> '_prisma_migrations'
ORDER BY table_name;
```

Dự kiến 17 dòng. Kiểm tra các cột mới và CHECK OTP:

```sql
SELECT table_name, column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public' AND (
 (table_name = 'ProductImage' AND column_name = 'color') OR
 (table_name = 'User' AND column_name IN ('emailVerifiedAt', 'tokenVersion')) OR
 table_name IN ('OtpCode', 'Review', 'Notification'))
ORDER BY table_name, ordinal_position;

SELECT conname, pg_get_constraintdef(oid) AS definition
FROM pg_constraint
WHERE conrelid = 'public."OtpCode"'::regclass AND contype = 'c';

SELECT indexname, indexdef FROM pg_indexes
WHERE schemaname = 'public'
  AND indexname = 'ProductImage_productId_color_idx';
```

Thử CHECK OTP trên DB demo (không lưu OTP thật, mọi ghi thay đổi đều rollback):

```sql
BEGIN;
DO $$
DECLARE uid integer;
BEGIN
  SELECT id INTO STRICT uid FROM "User" WHERE email = 'admin@example.com';
  BEGIN
    INSERT INTO "OtpCode" ("userId", purpose, "codeHash", "expiresAt", attempts)
    VALUES (uid, 'VERIFY_EMAIL', 'test-only-hash', NOW() + interval '5 minutes', -1);
    RAISE EXCEPTION 'FAIL: negative OTP attempts accepted';
  EXCEPTION WHEN check_violation THEN
    RAISE NOTICE 'PASS: negative OTP attempts rejected';
  END;
END $$;
ROLLBACK;
```

Kiểm tra bộ phối đồ và tổng giá cơ bản (không khẳng định đây là giá biến thể hiệu lực trong service):

```sql
SELECT o.name AS outfit, s.name AS style, o.occasion, o.budget,
       p.name AS product, i.slot, p."basePrice"
FROM "SavedOutfit" o
JOIN "SavedOutfitItem" i ON i."savedOutfitId" = o.id
JOIN "Product" p ON p.id = i."productId"
LEFT JOIN "Style" s ON s.id = o."styleId"
ORDER BY o.id, i.id;
```

Kiểm tra index và khóa ngoại của hai bảng mới:

```sql
SELECT tablename, indexname, indexdef FROM pg_indexes
WHERE schemaname = 'public' AND tablename IN ('Review', 'Notification')
ORDER BY tablename, indexname;

SELECT conrelid::regclass AS table_name, conname, pg_get_constraintdef(oid) AS definition
FROM pg_constraint
WHERE conrelid IN ('public."Review"'::regclass, 'public."Notification"'::regclass)
ORDER BY conrelid, conname;
```

## 6. Kết nối Backend và kiểm thử API (phối hợp người phụ trách Backend)

Trong cùng Terminal có DATABASE_URL, cấu hình local. Hai secret phải khác nhau và ít nhất 32 ký tự theo env.js; lệnh dưới tạo giá trị riêng cho phiên thử nghiệm, không in ra màn hình:

```powershell
$env:NODE_ENV = 'development'
$env:JWT_SECRET = (node -e "console.log(require('crypto').randomBytes(48).toString('hex'))")
$env:OTP_SECRET = (node -e "console.log(require('crypto').randomBytes(48).toString('hex'))")
$env:CLIENT_ORIGIN = 'http://localhost:5173'
$env:PORT = '5000'
$env:MAIL_TRANSPORT = 'capture'
npm.cmd run dev
```

Chế độ capture chỉ dùng local, không gửi email thật; có thể lưu mã kiểm thử vào file tạm, không commit hoặc chia sẻ file đó. Nếu cần gửi email thật, người phụ trách Backend cấu hình SMTP trong môi trường riêng. Mở `http://localhost:5000/api/health`; dự kiến database: up. Cần kiểm thử riêng đăng ký, xác minh OTP, reset mật khẩu, ảnh theo màu, đặt/hủy hàng, Mix & Match và tích hợp giao diện. Các file `backend/scripts/test-*.js` không nằm trong ZIP review, nên chỉ chạy các script API nếu chúng thực sự có trong bản clone đầy đủ. Không coi health check là kiểm thử toàn bộ chức năng.

## 7. Trạng thái kiểm thử

Bảng dưới ghi kết quả lịch sử bản 15 bảng ngày 11/12, không phải bản 17 bảng. Bản mới chưa chạy validate/deploy/verify; API Review và Notification chưa được kiểm thử, cần Backend mới.

| Hạng mục | Trạng thái |
|---|---|
| Schema/migration/seed so với Backend 11/12 | Đã đối chiếu tĩnh từ ZIP |
| PostgreSQL bản 07/12 trên PC | Đã chạy thành công; không áp dụng kết quả này cho bản 11/12 |
| Validate / generate Prisma Client 6.19.3 | Thành công trên laptop ngày 11/12/2026 |
| Deploy trên PostgreSQL 17, DB fashion_store_review | Thành công cả 4 migration |
| Seed | Thành công: 3 user, 13 category, 6 style, 48 product, 396 variant, 4 order |
| npm.cmd run db:verify | All checks passed. |
| pgAdmin | 15 bảng nghiệp vụ; xác nhận 11 cột OtpCode, ProductImage.color, User.emailVerifiedAt, User.tokenVersion |
| CHECK/index và thử CHECK OTP riêng | Chưa chạy riêng các truy vấn bổ sung ở mục 5 |
| Gửi OTP thực tế, hiển thị ảnh theo màu, API, Frontend | Chờ kiểm thử tích hợp |
| npm ci | Cài thành công; báo 8 lỗ hổng thư viện (2 moderate, 6 high), cần Backend đánh giá |

Kết quả trên được ghi nhận từ Terminal và pgAdmin của bản clone Backend dùng để kiểm thử; không áp dụng cho Database cũ. Không chạy audit fix hoặc sửa lockfile trong phạm vi Database.

Xem [thiết kế](database-design.md) và [ERD](erd.png). Nếu muốn di chuyển dữ liệu từ DB 07/12, không dùng seed hoặc reset để chuyển đổi; cần kế hoạch chuyển dữ liệu được nhóm thống nhất.
