# Tính năng Booking: Quản lý trạng thái nhân viên & gắn vào Bill

> **Feature Spec — TheStory CRM**
> Gửi: Dev Antigravity | Ngày: 21/08/2026 | Ưu tiên: Cao

---

## 01. Mục tiêu tính năng

Trang **Booking** hiện tại (`src/app/booking/page.tsx`) sẽ được nâng cấp thành **bảng điều phối nhân viên real-time** cho người quản lý (chủ tiệm / lễ tân). Chưa mở cho khách hàng tự đặt lịch.

Khi mở trang Booking, người dùng phải **nhìn thấy ngay** nhân viên nào đang bận, nhân viên nào đang rảnh, và có thể **gắn nhân viên rảnh vào một bill đang hoạt động** chỉ với vài bước bấm.

---

## 02. Logic xác định trạng thái nhân viên

Mỗi nhân viên ở thời điểm hiện tại sẽ rơi vào **1 trong 3 trạng thái**:

| Trạng thái | Code | Màu |
|---|---|---|
| Đang bận | `SERVING` | Đỏ |
| Có lịch hẹn | `BOOKED` | Vàng |
| Đang rảnh | `AVAILABLE` | Xanh lá |

### Quy tắc xác định:

- **SERVING (Đang bận):** Nhân viên đang nằm trong ít nhất 1 bill có `status = 'dang_thuc_hien'` hoặc `'cho_thanh_toan'`, và bill đó **chưa bị xóa mềm** (`is_deleted = false`). Cụ thể: bill chứa một `ServiceGroup` có `nhan_vien_id` trùng với ID nhân viên, và trong group đó có ít nhất 1 item với `is_done = false`.

- **AVAILABLE (Đang rảnh):** Nhân viên **không xuất hiện trong bất kỳ bill nào đang hoạt động**, hoặc tất cả các item trong group của họ đều đã `is_done = true`.

- **BOOKED (Có lịch hẹn):** Trạng thái phụ — nếu có booking local đã tạo sẵn (giữ nguyên logic `localBookings` hiện tại). Trạng thái này không ảnh hưởng logic gắn bill.

> **⚠️ LƯU Ý QUAN TRỌNG:**
> Điều kiện "bận" KHÔNG CHỈ dựa vào `nhan_vien_id` có trong group — mà phải check thêm **các item trong group đó có item nào `is_done = false` không**. Nếu tất cả item đã Done rồi thì nhân viên đó được coi là **AVAILABLE** (dù bill chưa thanh toán).

---

## 03. Flow thao tác chính

Flow dưới đây mô tả từng bước khi người dùng muốn **gắn một nhân viên rảnh vào bill đang có**:

### Bước 1: Mở trang Booking

Hiển thị danh sách tất cả nhân viên dạng card/grid. Mỗi card hiện rõ trạng thái: `ĐANG BẬN` hoặc `ĐANG RẢNH`. Card nhân viên đang bận hiện thêm thông tin bill đang làm (tên khách, dịch vụ, thời gian bắt đầu).

### Bước 2: Bấm vào card nhân viên đang RẢNH

Mở ra một **modal / bottom-sheet** với tiêu đề: "Gắn [Tên NV] vào Bill". Bên trong hiện danh sách tất cả **bill đang hoạt động** (`status = 'dang_thuc_hien'`, `is_deleted = false`).

### Bước 3: Chọn bill muốn gắn nhân viên vào

Mỗi bill trong danh sách hiển thị: **Mã bill** • **Tên khách** • **Danh sách dịch vụ tóm tắt** • **Thời gian tạo**. Người dùng bấm chọn 1 bill.

### Bước 4: Xác nhận gắn → Bill tự cập nhật

Hệ thống tự động thêm một `ServiceGroup` mới vào bill được chọn, với:
- `nhan_vien_id` = ID nhân viên vừa chọn
- `ten_nhom` = "Phân vùng: [Tên NV]"
- `items` = mảng rỗng `[]` (lễ tân hoặc NV sẽ thêm dịch vụ sau)
- `isExpanded` = `true`

Bill được lưu lại qua `saveStoredBills()`.

### Bước 5: Nhân viên nhận thông báo

Sau khi gắn thành công, hệ thống lưu một **notification record** vào localStorage (key: `ths_notifications`). Khi nhân viên mở app / đang ở app, notification tự hiện dạng **toast/badge** trên giao diện của họ. Nội dung: *"Bạn vừa được gắn vào bill [Mã Bill] — khách [Tên Khách]"*.

### Bước 6: Trạng thái nhân viên tự cập nhật

Trang Booking tự re-render. Nhân viên vừa gắn chuyển từ `RẢNH` sang `ĐANG BẬN` (vì giờ đã có group trong bill, dù items rỗng thì vẫn coi là đang tham gia bill). Card của họ hiện thông tin bill mới.

> **ℹ️ Trường hợp bấm vào nhân viên đang BẬN:**
> Khi bấm vào card nhân viên đang bận, **không mở modal gắn bill**. Thay vào đó, hiện chi tiết bill đang làm (giống tooltip hiện tại nhưng rõ hơn — có thể mở rộng card hoặc hiện drawer). Cho phép bấm link để nhảy sang trang chỉnh sửa bill đó (`/bill/tao?id=[bill_id]`).

---

## 04. Cấu trúc dữ liệu liên quan

### A. ServiceGroup mới được thêm vào bill khi gắn nhân viên:

```typescript
// Tự động tạo khi gắn NV vào bill
{
  id: `grp-${Date.now()}`,
  nhan_vien_id: 'nv-2',           // ID nhân viên được gắn
  nhom_dich_vu_id: 'nhom-booking', // Hoặc dùng 'nhom-nail' mặc định
  ten_nhom: 'Phân vùng: Thủy',    // Lấy tên ngắn của NV
  isExpanded: true,
  items: []                        // Rỗng, NV/lễ tân thêm dịch vụ sau
}
```

### B. Notification record (thêm mới vào localStorage):

```typescript
// Key: ths_notifications — mảng các notification
{
  id: `noti-${Date.now()}`,
  nhan_vien_id: 'nv-2',            // Ai nhận
  type: 'ASSIGNED_TO_BILL',
  bill_id: 'BILL-0981',
  customer_name: 'Nguyễn Văn A',
  message: 'Bạn vừa được gắn vào bill BILL-0981 — khách Nguyễn Văn A',
  created_at: '2026-08-21T10:30:00',
  is_read: false
}
```

### C. Danh sách nhân viên hiện tại (hardcoded):

| ID | Họ tên | Vị trí | Station |
|---|---|---|---|
| `nv-1` | Nguyễn Thị Mai Phương | KTV / Master | Bàn Nail 01 |
| `nv-2` | Trần Thu Thủy | KTV / Thợ chính | Bàn Nail 02 |
| `nv-3` | Lê Ngọc Ánh | KTV / Thợ phụ | Ghế Mi 01 |

---

## 05. Yêu cầu UI chi tiết

- **Card nhân viên:** Giữ layout card hiện tại (station badge, avatar, tên, role). Bổ sung: khi `AVAILABLE`, card hiện nút "Gắn vào Bill" rõ ràng (không cần hover). Trên mobile, bấm card = mở modal luôn.

- **Modal "Chọn Bill":** Danh sách bill dạng list, mỗi dòng gồm: mã bill • tên khách • số dịch vụ đang có • thời gian tạo. Bill nào đã có nhiều NV thì hiện badge số NV. Có nút "Xác nhận gắn" và "Hủy".

- **Toast xác nhận:** Sau khi gắn thành công, hiện toast: *"Đã gắn [Tên NV] vào bill [Mã Bill] thành công!"* — dùng style toast hiện có trong app (rose/gold theme).

- **Notification badge:** Trên sidebar/header, nếu tài khoản đang đăng nhập có notification chưa đọc (`is_read = false`), hiện badge đỏ với số lượng. Bấm vào hiện danh sách notification.

- **Auto-refresh:** Trang Booking phải listen event `storage_bills_updated` (đã có sẵn) để tự cập nhật khi bill thay đổi từ tab khác hoặc từ API sync. Không cần người dùng refresh tay.

---

## 06. Quy tắc nghiệp vụ cần tuân thủ

- **Không gắn trùng:** Nếu nhân viên đã có group trong bill đó rồi, **không cho gắn thêm lần nữa**. Hiện cảnh báo: "Nhân viên này đã có trong bill này."

- **Chỉ gắn vào bill đang thực hiện:** Modal chỉ hiện bill có `status = 'dang_thuc_hien'`. Không hiện bill đã thanh toán, đã hủy, hoặc đã xóa mềm.

- **Phân quyền:** Chỉ `chu_tiem` và `le_tan` mới được thao tác gắn nhân viên từ trang Booking. Tài khoản `ky_thuat_vien` vào trang Booking chỉ được **xem** trạng thái, không có nút gắn.

- **Group items rỗng vẫn là "bận":** Khi NV vừa được gắn vào bill (group có `items = []`), NV đó vẫn được tính là SERVING. Lý do: NV đã được assign, chỉ chưa thêm dịch vụ cụ thể.

- **Notification chỉ hiện cho đúng người:** Khi đọc notification, so sánh `nhan_vien_id` trong notification với `nhan_vien_id` của tài khoản đang đăng nhập (`getCurrentUser().nhan_vien_id`). Chỉ hiện notification của chính mình.

---

## 07. Các file cần thay đổi

| File | Thay đổi | Mức độ |
|---|---|---|
| `src/app/booking/page.tsx` | Viết lại phần lớn: thêm modal chọn bill, logic gắn NV, cập nhật trạng thái NV (dùng `is_done` để xác định rảnh/bận) | Sửa nhiều |
| `src/lib/bill-store.ts` | Thêm interface `Notification`, thêm helper: `getStoredNotifications()`, `saveNotification()`, `markNotificationRead()` | Thêm mới |
| `src/components/layout/*` | Thêm notification badge icon trên header/sidebar, listen event cập nhật | Sửa vừa |
| `src/app/bill/tao/page.tsx` | Không cần sửa — logic `saveStoredBills()` đã dispatch event, bill page sẽ tự thấy group mới khi mở lại | Không sửa |

---

## 08. Scope giới hạn — Những gì KHÔNG làm

- **Không làm booking cho khách hàng:** Khách hàng không tự đặt lịch được. Tính năng này chỉ dành cho quản lý nội bộ (lễ tân / chủ tiệm) điều phối nhân viên.

- **Không push notification thực (FCM, WebSocket):** Chỉ dùng localStorage + custom event (`window.dispatchEvent`). Notification chỉ hiện khi NV đang mở app trên cùng trình duyệt hoặc khi data sync từ SQLite về.

- **Không cần trang notification riêng:** Chỉ cần dropdown/popover nhỏ khi bấm icon chuông trên header.

- **Không thay đổi flow tạo bill hiện tại:** Trang `/bill/tao` giữ nguyên. Booking chỉ "inject" thêm group vào bill đã tồn tại.

---

## 09. Tóm tắt một dòng

> **Trang Booking = bảng xem nhân viên rảnh/bận theo bill real-time. Bấm NV rảnh → chọn bill → hệ thống tự thêm group NV vào bill đó → NV nhận notification trên app.**

---

## 10. Kế hoạch công việc Phase 2: Phân Bổ Nhân Viên Vào Bill & Nhóm DV 2 Chiều (Note Tối Làm)

> **Mục tiêu**: Nâng cấp UI/UX điều phối thợ dành cho quyền Admin (`chu_tiem`) và Thu ngân / Lễ tân (`le_tan`), hỗ trợ phân bổ 2 chiều giữa **Sơ đồ ghế & Booking** và **Hóa đơn POS (WebBillForm)**.

### A. Chiều 1: Tại Sơ Đồ Ghế & Lịch Booking (`/booking`)

1. **Khắc phục lỗi UI đè chữ**:
   - **Vị trí**: Dòng 617-626 trong `src/app/booking/page.tsx`.
   - **Hiện tượng**: Trường `staff.current_customer.start_time` hiển thị nguyên chuỗi ISO date dài `2026-10-22T08:12:00.506Z` khiến chữ bị đè chồng lên tên khách `Phương`.
   - **Giải pháp**: Format giờ phút ngắn gọn `HH:mm` (ví dụ `15:12`), tách cột rõ ràng với `truncate` tên khách.

2. **Nâng cấp Modal Gắn Thợ (`showAssignModal`)**:
   - Hiện tại: Chỉ chọn Bill rồi tạo một nhóm rỗng `Phân vùng: [Tên NV]`, `items = []`.
   - Cải tiến 3 bước trong 1 modal:
     - **Bước 1**: Chọn Hóa đơn đang thực hiện (hoặc bấm nút `+ Tạo Bill Mới` nhanh).
     - **Bước 2**: Chọn **Nhóm dịch vụ** mà thợ sẽ phụ trách (Nail, Mi, Spa, Gội đầu...).
     - **Bước 3**: Chọn **Dịch vụ cụ thể** từ danh mục của nhóm DV đó (kèm giá niêm yết, thời lượng).
     - **Xác nhận**: Thêm `ServiceGroup` vào Bill với đúng `nhan_vien_id`, `nhom_dich_vu_id`, `ten_nhom` và danh sách dịch vụ `items` đã chọn. Lưu xuống DB, bắn notification và cập nhật sơ đồ ghế sang `SERVING`.

### B. Chiều 2: Tại Giao Diện Lập Hóa Đơn (`WebBillForm.tsx`)

1. **Thêm điểm mở form phụ tại khu vực "Chọn NV"**:
   - Thêm nút hành động nhanh **"⚡ Sơ đồ ghế & Booking"** (icon `CalendarDays` / `Armchair`) tại Card **NHÂN VIÊN** (dòng 783) và bên trong Popover Chọn nhân viên (dòng 970).
2. **Form phụ / Modal: "Sơ Đồ Ghế & Điều Phối Thợ Vào Bill" (`BookingFloorModal`)**:
   - Hiển thị trực quan trạng thái thực tế của salon:
     - Ghế Trống (Thợ đang sẵn sàng nhận việc).
     - Đang Phục Vụ (Thợ đang làm khách khác).
     - Sắp Có Hẹn (Thợ có lịch khách đặt trước, kèm giờ hẹn và dịch vụ hẹn).
   - Cho phép Admin/Thu ngân click chọn thợ đang rảnh (hoặc thợ sắp tới):
     - Chọn Nhóm DV + Dịch vụ muốn phân bổ.
     - Nếu thợ có khách hẹn trước: nút nạp nhanh dịch vụ khách đã đặt hẹn vào bill.
     - Bấm **"Gán vào Bill này"**: Hệ thống tự động thêm thợ vào `selectedStaffIds`, thêm group/item vào Bill hiện tại và cập nhật danh sách thợ tham gia hóa đơn ngay lập tức.

### C. Checklist triển khai cụ thể

- [x] **Task 1**: Format lại giờ `start_time` tại các thẻ ghế trong `src/app/booking/page.tsx`.
- [x] **Task 2**: Mở rộng state & UI modal `showAssignModal` trong `src/app/booking/page.tsx` cho phép chọn Nhóm DV và Dịch vụ.
- [x] **Task 3**: Xây dựng component modal phụ `BookingFloorModal.tsx` và gắn trigger mở modal tại khu vực "Chọn NV" trong `src/components/bill/WebBillForm.tsx`.
- [x] **Task 4**: Kết nối luồng thêm thợ + nhóm DV + dịch vụ từ `BookingFloorModal` vào bill (`onAddService` / `setGroups`).
- [x] **Task 5**: Build kiểm tra và deploy lên VPS (`node scripts/deploy-vps.js`).

