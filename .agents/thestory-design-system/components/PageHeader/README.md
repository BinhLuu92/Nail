# PageHeader

Đầu trang chuẩn cho mọi page và subpage: eyebrow/breadcrumb + tiêu đề + mô tả + vùng hành động.

Cấu trúc: card (`ts-card`, padding 0) chứa `ts-page-header`. Bên trái: `ts-page-header__eyebrow` (page cấp 1) HOẶC `ts-breadcrumb` (subpage), rồi `ts-page-header__title` (style `page-title`), tùy chọn `ts-page-header__meta`. Bên phải: `ts-page-header__actions` gồm nút `ts-btn--lg`.

- Page cấp 1 (mục trong sidebar): dùng eyebrow IN HOA màu `primary`.
- Subpage (chi tiết khách, sửa dịch vụ, một bill…): thay eyebrow bằng breadcrumb; tiêu đề = tên đối tượng.
- Hành động: tối đa 1 primary + 2 secondary; nút icon-only (Làm mới) đứng trước.
