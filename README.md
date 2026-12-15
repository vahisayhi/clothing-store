# clothing-store
Online Clothing Store built with ReactJS, Node.js and Database.

## Cài đặt cơ sở dữ liệu (Database)

Database cập nhật theo schema Hiệp gửi ngày 14/12/2026: PostgreSQL, Prisma 6.19.3, 17 bảng nghiệp vụ, bổ sung Review và Notification trên nền Mix & Match và OTP. Bản 17 bảng chờ kiểm thử và thống nhất migration với Backend. Yêu cầu Git, Node.js >=20 (khuyến nghị 24), npm, PostgreSQL 17; pgAdmin 4 để xem DB.

### 1. Lấy mã nguồn và cài thư viện

Khi chưa merge các nhánh, dùng bản clone Backend riêng để chạy thử. Nhánh `feature/database` chỉ chứa schema/migration/seed và tài liệu, không có toàn bộ ứng dụng.

```powershell
git clone --single-branch -b feature/backend https://github.com/vahisayhi/clothing-store.git D:/clothing-store-backend-review
cd D:/clothing-store-backend-review/backend
npm.cmd ci
```

Nếu nhóm đã merge, dùng nhánh tích hợp được nhóm thống nhất và chạy lệnh cài trong thư mục `backend` thay vì clone thêm. Giữ nguyên lockfile. Bản clone Backend phải có schema và đủ 5 migration của bản 17 bảng; nếu chưa tích hợp, xem hướng dẫn tạo bản kiểm thử riêng trong docs/database-setup.md.

### 2. Cấu hình PostgreSQL

Tạo DB local mới/trống `fashion_store_review` bằng pgAdmin. Không dùng DB `clothing_store` của bản 07/12; migration không tương thích. Nếu tên đã tồn tại, dùng tên mới và đổi URL tương ứng.

```powershell
$pw = Read-Host "Nhap mat khau PostgreSQL" -AsSecureString
$encoded = [uri]::EscapeDataString([System.Net.NetworkCredential]::new("", $pw).Password)
$env:DATABASE_URL = "postgresql://postgres:${encoded}@localhost:5432/fashion_store_review?schema=public"
Remove-Variable pw,encoded
```

Không commit `.env`, mật khẩu hoặc secret. Thiết lập lại DATABASE_URL khi mở Terminal mới.

### 3. Khởi tạo và kiểm thử Database

Chạy tại thư mục `backend`, dừng nếu có lỗi:

```powershell
npx.cmd prisma validate
npx.cmd prisma generate
npx.cmd prisma migrate deploy
npx.cmd prisma migrate status
```

Chỉ trên DB demo mới/trống:

```powershell
npm.cmd run db:seed
npm.cmd run db:verify
```

**Seed xóa dữ liệu nghiệp vụ hiện có bằng TRUNCATE ... CASCADE. Không chạy trên DB thật, DB cũ hay DB dùng chung.** Dự kiến 17 bảng nghiệp vụ, 5 migration. Review và Notification trống sau seed; verify kiểm thử chúng trong transaction rollback. Không chạy seed lại trên DB demo đã có dữ liệu chỉ để nâng từ 15 lên 17 bảng.

### 4. Chạy Backend local (nếu cần)

Trong Terminal đã cấu hình DATABASE_URL:

```powershell
$env:NODE_ENV = 'development'
$env:JWT_SECRET = (node -e "console.log(require('crypto').randomBytes(48).toString('hex'))")
$env:OTP_SECRET = (node -e "console.log(require('crypto').randomBytes(48).toString('hex'))")
$env:CLIENT_ORIGIN = 'http://localhost:5173'
$env:PORT = '5000'
$env:MAIL_TRANSPORT = 'capture'
npm.cmd run dev
```

Kiểm tra `http://localhost:5000/api/health`. Capture chỉ dành cho local; không commit file email/OTP tạm. Hướng dẫn chạy Frontend do người phụ trách Frontend cung cấp. Bản 11/12 đã vượt qua kiểm thử Database local trên PostgreSQL 17; kiểm thử API và Frontend vẫn cần phối hợp thực hiện.

### Kết quả kiểm thử Database (11/12/2026)

- PostgreSQL 17, Prisma Client 6.19.3: validate và generate thành công.
- Áp dụng thành công cả 4 migration trên DB riêng `fashion_store_review`; pgAdmin xác nhận 15 bảng nghiệp vụ.
- Seed thành công: 3 user, 13 category, 6 style, 48 product, 396 variant, 4 order.
- `npm.cmd run db:verify`: `All checks passed.`
- Đã xác nhận cấu trúc OtpCode, ProductImage.color, User.emailVerifiedAt và User.tokenVersion. Chưa kiểm thử gửi OTP thật, hiển thị ảnh theo màu hoặc toàn bộ website.
- npm ci báo 8 cảnh báo lỗ hổng thư viện (2 moderate, 6 high); cần người phụ trách Backend đánh giá riêng. Không tự chạy audit fix để thay đổi lockfile.

### Bản bổ sung Review và Notification (14/12/2026)

- Giữ nguyên 4 migration đã áp dụng; thêm `20261214000000_add_review_notification` để tạo 2 bảng, 1 enum, index và FK. Đây là migration đề xuất theo schema được gửi qua chat; thống nhất với Backend để chỉ dùng một migration tạo hai bảng.
- Schema 17 bảng chưa có kết quả validate/deploy/verify trên PostgreSQL. Không coi kết quả 11/12 của bản 15 bảng là kết quả của bản mới.
- Chưa có code Backend mới để xác nhận cấu trúc payload Notification, người nhận và nghiệp vụ Review. Không tự sửa Backend hoặc Frontend.

### Tài liệu Database

- [Thiết kế Database](docs/database-design.md)
- [Hướng dẫn cài đặt, migration, seed và kiểm thử](docs/database-setup.md)
- [Sơ đồ ERD 17 bảng](docs/erd.png)
