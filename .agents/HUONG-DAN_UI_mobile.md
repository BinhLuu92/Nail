# Đưa THESTORY Design System vào Antigravity

1. Giải nén, chép CẢ HAI thứ vào thư mục gốc project webapp:
   - `thestory-design-system/`  (tokens, CSS, hướng dẫn component, preview)
   - `.agent/rules/design-system.md`  (quy tắc để agent của Antigravity luôn tuân theo)
   Thư mục `.agent` bị ẩn trên macOS/Linux — bật hiện file ẩn khi chép.
2. Mở project trong Antigravity, gửi agent câu lệnh:
   "Áp dụng design system trong thestory-design-system/ cho toàn bộ webapp theo .agent/rules/design-system.md:
    import tokens.css + components.css ở layout gốc, thay mọi nút/card/bảng/form/header hiện có bằng class ts-*,
    xóa các màu hard-code. Làm từng page một, bắt đầu từ trang Tổng quan, liệt kê file đã sửa."
3. Nếu webapp dùng Tailwind: thêm `presets: [require('./thestory-design-system/tailwind.preset.js')]` vào tailwind.config.js.
4. Xem mẫu từng component: mở `thestory-design-system/components/<Tên>/preview.html` bằng trình duyệt.
