# Button

Nút bấm — một bộ class duy nhất `ts-btn` cho mọi hành động trong webapp.

**Biến thể** (bắt buộc chọn 1): `ts-btn--primary` (nền `primary`, chữ `on-primary`) · `ts-btn--secondary` (nền `surface`, viền `border-control`) · `ts-btn--ghost` (chữ `primary`, không nền) · `ts-btn--danger` (nền `danger`).
**Kích thước**: `ts-btn--sm` (32px, trong bảng/toolbar) · mặc định md (40px, form, modal) · `ts-btn--lg` (44px, chỉ ở page header). Thêm `ts-btn--icon` cho nút chỉ có icon (bắt buộc `aria-label`).

Consumer cung cấp: nhãn chữ (động từ + đối tượng: "Tạo bill", "Lưu", "Xuất Excel"), icon Lucide tùy chọn đặt TRƯỚC chữ.

- DO: Mỗi page/subpage/modal tối đa **1** nút primary. Nút xác nhận đặt bên phải nút Hủy.
- DO: Hành động xóa/hủy bill dùng `danger`, luôn kèm hộp xác nhận.
- DON'T: Không tô nút bằng `success`, `accent-violet`, `neutral-strong` hay màu tự chọn — các màu đó chỉ dành cho ô icon module.
- DON'T: Không vừa có icon `+` vừa gõ ký tự "+" trong nhãn (bản hiện tại "+ Tạo Hóa Đơn Mới" bị lặp dấu +).
