# DataTable

Bảng dữ liệu trong card: header card (tiêu đề + mô tả + link), bảng `ts-table`, empty state.

Consumer cung cấp: cột, hàng, nội dung empty state.

- Header cột: style `overline`, nền `surface-subtle`. Cột tiền/số: class `is-num` (căn phải, tabular-nums). Thời gian/phụ: `is-muted`.
- Trạng thái luôn dùng `ts-badge`, không tô màu chữ trơn.
- Thao tác trong hàng: nút `ts-btn--sm` (secondary; primary chỉ cho hành động chính của hàng như "Thanh toán").
- Không có dữ liệu: một hàng `ts-table__empty` với câu tiếng Việt đầy đủ, vẫn giữ header cột.
