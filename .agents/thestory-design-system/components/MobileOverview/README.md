# MobileOverview

Trang Tổng quan trên điện thoại (≤ 640px), gọn trong một màn hình 390×844, không cuộn ngang.

Thứ tự từ trên xuống:
1. **App bar** `ts-m-appbar` (cao `appbar-height`): logo, tên salon, chuông thông báo, avatar tài khoản. Nút đổi giao diện và đăng xuất chuyển vào menu avatar.
2. **Header gọn**: eyebrow gộp ngày (`Tổng quan · CN 04/10/2026`) + tiêu đề 22px. Bỏ dòng mô tả dài.
3. **KPI gộp** `ts-m-kpi`: doanh thu là số chính; "Đã thanh toán" và "Tồn quỹ ca" chia đôi bên dưới. Thay cho 3 card xếp dọc trên desktop. Mỗi ô bấm được để mở chi tiết.
4. **Hành động** `ts-m-actions`: nút primary "Tạo hóa đơn mới" kéo full chiều ngang, cao 48px; nút làm mới dạng icon bên phải.
5. **Lối tắt** `ts-m-shortcuts`: lưới 4 cột, ô icon 48px + nhãn 1 dòng. Không lặp lại hành động đã có ở nút primary hay tab bar.
6. **Danh sách bill** `ts-m-list` + `ts-m-row`: thay bảng. Trái: avatar chữ cái, tên khách, mã bill · giờ. Phải: số tiền + badge trạng thái. Tối đa 3–5 hàng, kèm link "Xem tất cả".
7. **Tab bar** `ts-m-tabbar` (cao `tabbar-height` + safe-area): Tổng quan, Booking, Bill, Ca quỹ, Thêm. Tab đang chọn: chữ `primary-hover`, icon trong viên `primary-soft`.

- DO: Mọi vùng chạm ≥ `touch-min` (44px). Số tiền tabular-nums.
- DON'T: Không dùng `ts-table` trên mobile — luôn đổi sang `ts-m-list`. Không xếp KPI thành nhiều card cao chồng nhau.
