# Field

Trường nhập liệu cho mọi form (thêm khách, dịch vụ, nhân viên, voucher…): label + input/select + helper hoặc lỗi.

Consumer cung cấp: label, placeholder dạng "VD: …", helper hoặc thông báo lỗi.

- Input và select cùng class `ts-input`, cao `control-md`, viền `border-control`, focus viền `primary`.
- Trường bắt buộc: `<span class="req">*</span>` sau label.
- Lỗi: `aria-invalid="true"` + `ts-field__error` ngay dưới, câu nói rõ cách sửa.
- Form 2–3 cột trên desktop, gap `space-4`; nút Lưu (primary) + Hủy (ghost) ở chân form, căn phải.
