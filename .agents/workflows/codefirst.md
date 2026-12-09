---
description: Chế độ code trước và test local, tuyệt đối không tự động deploy lên VPS cho đến khi Sếp duyệt
---

# /codefirst - Code First (Chỉnh sửa mã nguồn và kiểm tra nội bộ)

Khi Sếp kích hoạt lệnh `/codefirst` hoặc gửi yêu cầu kèm từ khóa `codefirst`:

1. **Phạm vi thực hiện**:
   - Phân tích và thực hiện toàn bộ các thay đổi mã nguồn theo yêu cầu của Sếp.
   - Chạy kiểm tra chất lượng tại local: `npm test` và `npm run build` để đảm bảo không có lỗi cú pháp hoặc lỗi build.
   - Cập nhật CHANGELOG.md và chuẩn bị mã phiên bản mới.

2. **Quy tắc bắt buộc**:
   - **TUYỆT ĐỐI KHÔNG ĐƯỢC CHẠY SCRIPT DEPLOY LÊN VPS** (`node scripts/deploy-vps.js`).
   - Báo cáo rõ ràng cho Sếp: các thay đổi đã thực hiện, kết quả test và chờ Sếp ra lệnh deploy (`deploy vps`, `update lên vps`, `push prod`) mới được triển khai lên máy chủ.

