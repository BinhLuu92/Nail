# ShortcutTile

Ô lối tắt mở nhanh một module: ô icon màu đặc + tên + mô tả 1 dòng.

Màu ô icon theo module, cố định toàn app: `--pos` (`primary`) Bill/POS · `--booking` (`accent-violet`) Booking/Sơ đồ ghế · `--shift` (`neutral-strong`) Ca/Quỹ · `--customer` (`success`) Khách hàng. Module mới dùng lại một trong bốn màu này theo nhóm gần nhất.

- Toàn bộ ô là một link (`<a class="ts-tile">`), hover nổi `shadow-raised`.
- Màu module chỉ xuất hiện ở ô icon và chip icon — không bao giờ ở nút.
