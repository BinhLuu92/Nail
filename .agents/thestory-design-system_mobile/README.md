Giao diện quản lý salon nail/spa: sáng, thoáng, một màu hành động duy nhất. Mọi page và subpage dùng chung một font, một bộ nút, một bộ card — nhìn vào bất kỳ màn hình nào cũng thấy cùng một hệ thống.

## Ba quy tắc đồng nhất

1. **Một font**: Be Vietnam Pro cho toàn bộ app (tiêu đề, menu, nút, bảng, số tiền). Không dùng font mono hay font thứ hai cho số — số dùng `font-variant-numeric: tabular-nums`.
2. **Một màu hành động**: `primary` (#2563eb) là màu nền DUY NHẤT của nút chính và màu của mọi link. Xanh lá, tím, xám đậm chỉ tô ô icon module, không bao giờ tô nút.
3. **Một bộ kích thước**: nút 32 / 40 / 44px (`control-sm` / `control-md` / `control-lg`), card bo `radius-xl` + padding `space-5`, khoảng cách giữa các khối `space-6`.

## Nội dung và giọng văn

- Tiếng Việt có dấu đầy đủ. Tiêu đề trang viết Hoa Mỗi Chữ ("Quản Lý Salon & POS"); nhãn nút, menu, mô tả viết hoa chữ đầu câu ("Tạo bill", "Xuất Excel").
- Eyebrow, nhãn KPI, header cột bảng và nhãn nhóm menu IN HOA qua CSS (`text-transform`), không gõ in hoa trong dữ liệu.
- Nút = động từ + đối tượng: "Tạo hóa đơn", "Thêm khách hàng", "Lưu thay đổi". Không thêm ký tự "+" vào chữ khi đã có icon +.
- Tiền: định dạng vi-VN, dấu chấm hàng nghìn, cách 1 khoảng rồi "đ": `1.250.000 đ`. Ngày `03/10/2026`, giờ `14:30`.
- Empty state là một câu đầy đủ, giọng nhẹ nhàng: "Chưa có hóa đơn nào phát sinh trong ngày hôm nay."
- Không dùng emoji trong giao diện.

## Màu sắc

- Nền vùng nội dung `surface-page`; card, sidebar, modal `surface` với viền `border` và `shadow-card`.
- Chữ: `ink` cho tiêu đề và số; `ink-secondary` cho menu, label, header bảng; `ink-muted` cho mô tả phụ — chỉ trên `surface`/`surface-page`.
- Hành động: `primary` → hover `primary-hover` → nhấn `primary-pressed`; chữ trên nền màu luôn `on-primary`.
- Trạng thái: cặp `*-soft` (nền) + `*-text` (chữ) cho badge — `success`, `warning`, `danger`; thông tin dùng `primary-soft` + `primary-hover`.
- Màu module (chỉ cho ô icon): Bill/POS `primary` · Booking `accent-violet` · Ca/Quỹ `neutral-strong` · Khách hàng `success`.
- Viền control (input, nút secondary) dùng `border-control`; `border` chỉ để chia card/hàng.

## Chữ

| Style | Dùng cho |
|---|---|
| `page-title` 28/36 700 | Tiêu đề trang, 1 lần mỗi trang |
| `section-title` 18/26 600 | Tiêu đề khối bảng, modal |
| `eyebrow` 13 600 IN HOA, `primary` | Dòng trên tiêu đề page cấp 1 |
| `card-label` 13 600 IN HOA, `ink-secondary` | Nhãn KPI |
| `kpi-value` 28/36 700 | Số KPI |
| `body` / `body-strong` 14/20 | Nội dung / nút, menu, link |
| `caption` 12/16 | Mô tả phụ, helper |
| `overline` 12 600 IN HOA | Header cột, nhóm menu |

## Bố cục page → subpage

- Khung: sidebar `sidebar-width` cố định bên trái; vùng nội dung padding `space-8`, rộng tối đa `content-max`.
- Mọi trang bắt đầu bằng **PageHeader** trong card. Page cấp 1: eyebrow + tiêu đề + nút `lg`. Subpage: **Breadcrumb** thay eyebrow, tiêu đề là tên đối tượng (khách, bill, dịch vụ).
- Dưới header: hàng KPI (**StatCard**), lối tắt (**ShortcutTile**), rồi **DataTable** hoặc form (**Field**). Gap giữa các khối luôn `space-6`.
- Modal/drawer: nền `surface`, bo `radius-xl`, `shadow-modal`; chân modal: ghost "Hủy" + primary "Lưu", căn phải.

## Mobile (≤ 640px)

- Sidebar thay bằng **tab bar** dưới cùng (5 mục) + **app bar** trên cùng; vùng nội dung padding `space-4`, gap giữa các khối `space-4`.
- Trang Tổng quan gói trong một màn hình: header gọn → KPI gộp → nút primary full chiều ngang → lưới 4 lối tắt → danh sách bill (xem **MobileOverview**).
- Bảng luôn đổi thành danh sách hàng (`ts-m-row`); không bao giờ cuộn ngang.
- Tiêu đề trang 22px; nút chính cao 48px; mọi vùng chạm ≥ `touch-min`.
- Cùng font, cùng màu, cùng token với desktop — chỉ đổi bố cục.

## Trạng thái tương tác

- Hover: nút đổi sang màu đậm hơn một bậc; tile/card bấm được nổi `shadow-raised`; hàng bảng nền `surface-page`.
- Focus bàn phím: viền 2px `focus-ring`, cách 2px — trên mọi nút, link, tile, input.
- Disabled: độ mờ 50%, bỏ shadow, con trỏ not-allowed. Đang xử lý: đổi nhãn ("Đang lưu…") và disable.

## Hình dạng và đổ bóng

`radius-sm` badge · `radius-md` nút, input, chip icon, mục menu · `radius-lg` tile, ô icon module · `radius-xl` card, modal · `radius-full` avatar. Bóng nhẹ, không gradient, không viền màu bên trái card.

## Icon

Bộ icon **Lucide** (outline, stroke 2, bo tròn đầu nét) cho toàn app: 18px trong menu và nút, 16px trong link/nút nhỏ. Icon đi trước chữ, khoảng cách `space-2`. Icon luôn kế thừa màu chữ (`currentColor`). Hệ thống chưa có file logo — avatar tenant hiển thị chữ cái đầu trên nền `neutral-strong`.

## Áp dụng vào code

Khai báo token làm biến CSS ở `:root` (tên giống hệt token: `--primary`, `--space-5`, `--radius-xl`…) và dùng class `ts-*` từ `components/bundle.css`. Nếu webapp dùng Tailwind, ánh xạ `theme.extend.colors.primary = 'var(--primary)'`, `fontFamily.sans = ['Be Vietnam Pro', …]`, và **xóa mọi class màu nút rải rác** (`bg-blue-500`, `bg-indigo-600`, `bg-emerald-600`…) thay bằng `ts-btn--primary` hoặc một component `<Button variant>` duy nhất.
