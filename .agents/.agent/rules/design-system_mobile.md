---
trigger: always_on
---

# Quy tắc giao diện THESTORY CRM (bắt buộc cho mọi page và subpage)

Design system nằm ở thư mục `thestory-design-system/`. Trước khi viết hoặc sửa bất kỳ giao diện nào, đọc `thestory-design-system/README.md` và README của component liên quan trong `thestory-design-system/components/<Tên>/README.md`.

## Bắt buộc
1. Import `tokens.css` rồi `components.css` một lần ở layout gốc. Không khai báo lại màu, font, bo góc ở nơi khác.
2. Font duy nhất: Be Vietnam Pro (`var(--font-sans)`). Không dùng font mono hay font khác cho số; số tiền dùng `tabular-nums`, định dạng `1.250.000 đ`.
3. Nút chỉ dùng class `ts-btn` + một biến thể: `ts-btn--primary` | `ts-btn--secondary` | `ts-btn--ghost` | `ts-btn--danger`; kích thước `ts-btn--sm` (trong bảng) / mặc định / `ts-btn--lg` (page header). Tối đa 1 nút primary mỗi page/modal.
4. Màu nền nút chính CHỈ là `var(--primary)`. Cấm hard-code hex hoặc class màu Tailwind (bg-blue-*, bg-indigo-*, bg-emerald-*, bg-violet-*…) cho nút, link, viền.
5. `--success`, `--accent-violet`, `--neutral-strong` chỉ dùng cho ô icon module (`ts-tile__icon--*`, `ts-chip-icon--*`), không dùng cho nút.
6. Mọi trang bắt đầu bằng PageHeader trong card. Page cấp 1: eyebrow + tiêu đề. Subpage: Breadcrumb thay eyebrow, tiêu đề là tên đối tượng.
7. Card: `ts-card` (bo `--radius-xl`, padding `--space-5`). Khoảng cách giữa các khối: `--space-6`. Vùng nội dung padding `--space-8`.
8. Bảng: `ts-table-card` + `ts-table`; cột tiền `is-num`; trạng thái luôn dùng `ts-badge--success|warning|danger|info|neutral`; không có dữ liệu dùng `ts-table__empty`.
9. Form: `ts-field` + `ts-input` (cả input và select). Lỗi: `aria-invalid="true"` + `ts-field__error`.
10. Icon: Lucide, stroke 2, 18px trong menu/nút, 16px trong link/nút nhỏ, đặt trước chữ. Không dùng emoji.
11. Chữ tiếng Việt có dấu; tiêu đề trang Viết Hoa Mỗi Chữ; nút = động từ + đối tượng ("Tạo bill"), không gõ ký tự "+" khi đã có icon +.

12. Mobile (≤ 640px): sidebar → tab bar dưới (`ts-m-tabbar`) + app bar (`ts-m-appbar`); bảng → danh sách `ts-m-list`/`ts-m-row`, không cuộn ngang; trang Tổng quan theo mẫu `components/MobileOverview` (gọn trong 1 màn hình); vùng chạm ≥ 44px.

Khi cần giá trị mới (màu, khoảng cách) mà token chưa có: hỏi người dùng, không tự thêm hex.
