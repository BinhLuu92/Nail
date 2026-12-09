---
name: codefirst
description: Kích hoạt chế độ chỉnh sửa mã nguồn và kiểm tra nội bộ (chỉnh code trước, test local, tuyệt đối không tự động deploy lên VPS cho đến khi Sếp duyệt). Dùng khi Sếp yêu cầu "/codefirst", "codefirst", "chỉnh code trước", "ko đưa lên", "chưa đưa lên vps".
---

# Skill: /codefirst (Code-First Local Mode)

Kỹ năng này điều khiển Agent thực thi công việc ở chế độ kiểm tra và xác thực nội bộ:

## Quy trình làm việc:
1. Tiếp nhận và phân tích yêu cầu từ Sếp.
2. Thực hiện toàn bộ thay đổi mã nguồn và tinh chỉnh giao diện.
3. Chạy kiểm tra tự động tại máy local:
   - `npm test` (xác nhận mọi unit test vượt qua 100%).
   - `npm run build` (xác nhận không có bất kỳ lỗi biên dịch hoặc lỗi cú pháp Next.js nào).
4. Ghi nhận log thay đổi chi tiết vào `CHANGELOG.md`.
5. **ĐIỀU KIỆN TIÊN QUYẾT**: TUYỆT ĐỐI KHÔNG CHẠY `node scripts/deploy-vps.js` cho tới khi Sếp kiểm tra xong và chỉ thị "deploy", "update lên vps", "push prod".

