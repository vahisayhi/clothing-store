# MỘC Studio — Frontend

Giao diện cửa hàng quần áo viết bằng React, React Router, Axios và Vite. Đây chỉ là **frontend**: sản phẩm demo nằm trong `src/data`, giỏ hàng được lưu trong `localStorage`, chưa có backend hay thanh toán thật.

## Chạy trên máy

```bash
npm install
npm run dev
```

Mở địa chỉ Vite in ra trong terminal (thường là `http://localhost:5173`).

## Build để đưa lên hosting

```bash
npm run build
npm run preview
```

Thư mục build là `dist/`. Khi deploy SPA lên hosting, bật rewrite để các đường dẫn như `/shop`, `/outfit` và `/cart` cùng trả về `index.html`.

## Nối API sau này

Mặc định giao diện dùng dữ liệu mẫu nên có thể chạy độc lập. Khi có API, tạo file `.env` từ `.env.example`, đặt `VITE_API_URL` và endpoint `GET /products`; lớp gọi API nằm ở `src/services/api.js`.

## Cấu trúc chính

```text
src/
├── components/   # Header, footer, thẻ sản phẩm, icon
├── context/      # Trạng thái giỏ hàng
├── data/         # Sản phẩm mẫu
├── pages/        # Trang chủ, cửa hàng, phối đồ, giỏ hàng
├── services/     # Cấu hình Axios và tải sản phẩm
├── styles/       # CSS giao diện
├── App.jsx
└── main.jsx
```
