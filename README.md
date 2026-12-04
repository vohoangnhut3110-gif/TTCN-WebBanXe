# Neural Auto Showroom — React + Vite + Node.js + MySQL

## 1. Công nghệ
- Frontend: React 19, Vite, Motion, Lucide React, CSS.
- Backend: Node.js, Express, mysql2, bcryptjs.
- Database: MySQL/MariaDB, sử dụng file `showroom_db.sql`.
- API mặc định: `http://localhost:5000`.
- Frontend mặc định: Vite hiển thị địa chỉ `http://localhost:5173`.

## 2. Cài đặt database
1. Mở phpMyAdmin hoặc MySQL Workbench.
2. Import file `showroom_db.sql` trong thư mục dự án.
3. Kiểm tra tên database là `showroom_db`.
4. Nếu thông tin MySQL trên máy khác cấu hình mẫu, chỉnh `server/.env`:
   - `DB_HOST`
   - `DB_PORT`
   - `DB_USER`
   - `DB_PASSWORD`
   - `DB_NAME`

## 3. Chạy backend
Mở terminal tại thư mục `server`:
```bash
npm install
npm start
```
Backend chạy tại `http://localhost:5000`. Có thể kiểm tra bằng cách mở địa chỉ trên trình duyệt; API trả về thông báo Neural Auto API đang hoạt động.

## 4. Chạy frontend
Mở terminal tại thư mục gốc dự án:
```bash
npm install
npm run dev
```
Mở địa chỉ Vite hiển thị trong terminal.

## 5. Dashboard phân quyền
Dashboard tải dữ liệu trực tiếp từ API backend/MySQL. Đăng nhập được xác thực qua `POST /api/auth/login`; thông tin tài khoản có `user_id` để lọc lịch và yêu cầu được phân công.

- **Admin:** tổng quan, khách hàng & tư vấn, lịch hẹn, đơn hàng, thanh toán, báo cáo doanh thu, kho phụ tùng, danh sách khách hàng và nhân sự.
- **Nhân viên tư vấn (sale):** khách cần tư vấn, nhận và cập nhật trạng thái yêu cầu, lịch lái thử/lịch được giao, xem đơn hàng.
- **Kỹ thuật viên:** chỉ xem lịch có `assigned_employee_id` trùng với tài khoản đang đăng nhập; nhận việc, bắt đầu và hoàn thành lịch.
- **Nhân viên phụ tùng:** danh mục phụ tùng, cảnh báo tồn kho thấp, thêm phụ tùng, nhập kho và xuất kho.
- **Kế toán:** xem đơn hàng, theo dõi giao dịch, xác nhận thanh toán/tiền cọc và báo cáo doanh thu 6 tháng.

## 6. Các API dashboard đang sử dụng
- `POST /api/auth/login`, `POST /api/auth/register`
- `GET /api/consultations`, `PATCH /api/consultations/:id`
- `GET /api/appointments`, `PATCH /api/appointments/:id/status`
- `GET /api/orders`
- `GET /api/payments`, `PATCH /api/payments/:id/status`
- `GET /api/parts`, `POST /api/parts`, `POST /api/parts/:id/stock`
- `GET /api/admin/customers`, `GET /api/admin/staff`

Các endpoint và kết nối MySQL hiện có trong `server/server.js` được giữ lại. Dashboard không dùng dữ liệu demo `localStorage` để hiển thị số liệu nghiệp vụ.

## 7. Lưu ý quan trọng về phân quyền
Giao diện ẩn các chức năng không thuộc vai trò và lọc lịch theo nhân viên được phân công. Backend hiện tại chưa có middleware xác thực token/session và kiểm tra role cho từng API; do đó đây là phân quyền ở tầng giao diện, chưa phải bảo mật phân quyền hoàn chỉnh cho môi trường production. Trước khi triển khai thật, cần bổ sung xác thực phiên/JWT và middleware kiểm tra quyền tại backend.
