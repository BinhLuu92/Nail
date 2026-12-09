# StatCard

KPI card cho trang tổng quan và báo cáo: nhãn, chip icon, giá trị lớn, chân card có mô tả và link.

Consumer cung cấp: nhãn (IN HOA qua CSS), giá trị đã format theo vi-VN (`12.450.000 đ`), đơn vị tùy chọn trong `ts-stat__unit`, mô tả chân, link "Chi tiết".

- Chip icon dùng biến thể soft: `ts-chip-icon--success` (doanh thu), `--primary` (đơn hàng), `--violet` (ca/lịch), `--warning` (cảnh báo).
- Giá trị luôn tabular-nums, cùng font Be Vietnam Pro — không dùng font mono riêng cho số.
- Xếp 3–4 card mỗi hàng, gap `space-6`.
