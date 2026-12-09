# TheStory CRM — Full Implementation Spec

> **Gửi:** Dev Antigravity  
> **Ngày:** 22/08/2026  
> **Mục đích:** Spec chi tiết tất cả phần chưa hoàn thiện, chia theo Phase. Mỗi task có prompt copy-paste được.

---

## Tổng quan tiến độ hiện tại

| Module | Tiến độ | Vấn đề chính |
|--------|---------|--------------|
| Gộp Bill & POS | 75% | Logic core tốt, NV + DV hardcode, timestamp sai format |
| Khách hàng | 35% | CRUD cơ bản có, thiếu hạng tự động, nạp thẻ, upload ảnh |
| Kho & Thu chi | 15% | Có UI nhưng không lưu — refresh mất hết |
| Chấm công | 10% | Gần như chỉ demo tĩnh |

**5 vấn đề nền tảng:**
1. Danh mục NV & DV không nối với POS (bill dùng hardcode riêng)
2. Kho, Chấm công, Ca làm việc, Booking không persist
3. Timestamp lưu dạng "14:20" thay vì ISO date → báo cáo theo tháng không hoạt động
4. 2 file bill trùng logic (~3500 dòng duplicate)
5. Notification đã code backend nhưng bell icon đã có UI rồi (sidebar + mobile header)

---

## PHASE 0 — Sửa nền tảng dữ liệu

> ⚠️ **Làm trước mọi thứ — các phase sau phụ thuộc vào đây**

### P0-1: Persist danh mục Nhân viên & Dịch vụ vào localStorage

**File:** `danh-muc/nhan-vien/page.tsx` · `danh-muc/dich-vu/page.tsx` · `bill-store.ts`

Hiện tại trang danh mục nhân viên và dịch vụ dùng `useState` với mảng rỗng — refresh là mất hết data.

**PROMPT:**

```
Trong file src/lib/bill-store.ts, thêm 2 cặp getter/setter mới:

• getStoredStaff(): NhanVien[] — đọc từ localStorage key ths_staff. Nếu chưa có, khởi tạo với danh sách 3 nhân viên mặc định (copy từ mockStaffList hiện tại ở bill/tao/page.tsx, nhưng dùng đúng interface NhanVien đầy đủ):
  { id: 'nv-1', ho_ten: 'Nguyễn Thị Mai Phương', sdt: '', bac_tho: 'Tho Chinh (Master)', ty_le_hh_mac_dinh: 0.45, luong_cung: 0, ngay_vao_lam: '2025-01-01', dang_lam_viec: true }
  { id: 'nv-2', ho_ten: 'Trần Thu Thủy', sdt: '', bac_tho: 'Tho Lanh nghe', ty_le_hh_mac_dinh: 0.40, ... }
  { id: 'nv-3', ho_ten: 'Lê Ngọc Ánh', sdt: '', bac_tho: 'Tho Phu', ty_le_hh_mac_dinh: 0.35, ... }

• saveStoredStaff(staff: NhanVien[]) — lưu vào ths_staff, dispatch event storage_staff_updated.

• getStoredServices(): DichVu[] — đọc từ key ths_services. Nếu chưa có, khởi tạo với 17 dịch vụ copy từ serviceCatalog hiện tại ở bill/tao/page.tsx, map sang đúng interface DichVu.

• saveStoredServices(services: DichVu[]) — lưu vào ths_services, dispatch event storage_services_updated.

• Tương tự cho nhóm dịch vụ: getStoredServiceGroups() / saveStoredServiceGroups(), key ths_service_groups.

Export interface NhanVien và DichVu từ bill-store.ts (move từ page component).

Sau đó, sửa danh-muc/nhan-vien/page.tsx: thay useState(mockNhanVien) thành useState(getStoredStaff()). Mỗi khi add/edit/toggle nhân viên, gọi saveStoredStaff().

Tương tự sửa danh-muc/dich-vu/page.tsx: dùng getStoredServices() và saveStoredServices().
```

> **Lưu ý:** Interface `NhanVien` có field `bac_tho`, `ty_le_hh_mac_dinh`, `luong_cung`, `ngay_vao_lam`, `dang_lam_viec`. Giữ nguyên tất cả. Còn `mockStaffList` cũ ở bill chỉ có `id`, `ho_ten`, `ty_le_hh` — sẽ được thay thế ở P0-2.

---

### P0-2: Nối POS Bill với danh mục (xóa hardcode)

**File:** `bill/page.tsx` · `bill/tao/page.tsx` · `booking/page.tsx`

Bill page hiện dùng `mockStaffList` (3 NV) và `serviceCatalog` (17 DV) hardcode. Thêm/sửa NV hoặc DV ở danh mục không ảnh hưởng gì đến bill.

**PROMPT:**

```
Trong bill/page.tsx và bill/tao/page.tsx:

1. XÓA biến mockStaffList và serviceCatalog hardcode.

2. THAY BẰNG đọc từ localStorage:
   const [staffList, setStaffList] = useState(getStoredStaff())
   const [serviceList, setServiceList] = useState(getStoredServices())

3. LISTEN EVENT để auto-refresh khi danh mục thay đổi:
   window.addEventListener('storage_staff_updated', () => setStaffList(getStoredStaff()))
   window.addEventListener('storage_services_updated', () => setServiceList(getStoredServices()))

4. MAP ĐÚNG FIELD NAME: mockStaffList cũ dùng ho_ten, ty_le_hh. Interface NhanVien mới dùng ho_ten, ty_le_hh_mac_dinh. Sửa tất cả chỗ reference.

5. SERVICE CATALOG MODAL (Grid Tiles): thay array serviceCatalog bằng serviceList.filter(s => !s.da_xoa). Map field: ten_dich_vu, gia_niem_yet, thoi_luong_phut → duration. Thêm field category bằng cách đọc tên nhóm dịch vụ từ getStoredServiceGroups().

6. BOOKING PAGE (booking/page.tsx): xóa initialStaffList hardcode, thay bằng getStoredStaff().filter(s => s.dang_lam_viec). Map field: name → ho_ten, role → bac_tho.
```

> ❗ **Test kỹ:** (1) Thêm NV mới ở /danh-muc/nhan-vien → vào /bill/tao tạo bill → dropdown NV phải thấy NV mới. (2) Thêm DV mới ở /danh-muc/dich-vu → vào bill → mở catalog modal → phải thấy DV mới. (3) Bill cũ đã lưu trước đó phải mở lại bình thường không lỗi.

---

### P0-3: Sửa timestamp bill sang ISO date

**File:** `bill/page.tsx` · `bill/tao/page.tsx` · `bao-cao/page.tsx` · `format-utils.ts`

Bill hiện lưu `created_at` và `updated_at` dạng `"14:20"` (chỉ giờ, không ngày). Báo cáo theo tháng không hoạt động.

**PROMPT:**

```
1. Trong bill/page.tsx và bill/tao/page.tsx, tìm tất cả chỗ gán created_at và updated_at. Thay:
   Cũ: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
   Mới: new Date().toISOString()

2. Tương tự cho last_service_added_at.

3. Ở tất cả nơi HIỂN THỊ timestamp, tạo helper format trong src/lib/format-utils.ts:
   function formatBillTime(iso: string): string {
     const d = new Date(iso)
     if (isNaN(d.getTime())) return iso // backward compat cho bill cũ
     return d.toLocaleString('vi-VN', { day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit' })
   }

4. Trong bao-cao/page.tsx: sửa logic filter theo tháng. Sau khi sửa sang ISO, filter:
   new Date(bill.created_at).getMonth() === selectedMonth && getFullYear()

5. BACKWARD COMPATIBLE: Bill cũ có timestamp dạng "14:20". Helper format phải handle cả 2 format — nếu new Date(iso) trả Invalid Date thì hiện string gốc. Không cần migrate bill cũ.
```

---

### P0-4: Tách logic bill trùng lặp thành shared module

**File:** `bill/page.tsx` · `bill/tao/page.tsx` · tạo mới `components/bill/*`

`bill/page.tsx` (1971 dòng) và `bill/tao/page.tsx` (1498 dòng) chứa logic gần giống nhau. Sửa 1 chỗ quên chỗ kia.

**PROMPT:**

```
Tách thành các shared components/hooks:

1. src/lib/useBillForm.ts — custom hook chứa tất cả state và logic nghiệp vụ: groups, discount, voucher, deposit, refund, payment calculation, handleSaveDraft, handleConfirmPayment. Cả 2 page import hook này.

2. src/components/bill/ServiceGroupEditor.tsx — component hiển thị 1 ServiceGroup: header với dropdown NV, danh sách items, nút thêm DV, Done checkbox. Nhận props: group data, callbacks (onUpdateItem, onRemoveItem, onAddItem, onToggleDone), isEditable, staffList, serviceList.

3. src/components/bill/PaymentModal.tsx — modal thu tiền: input tiền mặt, chuyển khoản, check đủ tiền, nút xác nhận.

4. src/components/bill/CatalogModal.tsx — modal chọn dịch vụ dạng grid tiles: search, filter category, chọn số lượng, confirm.

5. src/components/bill/CustomerInfoStrip.tsx — strip nhập thông tin khách: tên, SĐT, ghi chú, autocomplete.

Sau khi tách xong, bill/page.tsx và bill/tao/page.tsx chỉ còn là page wrapper gọi các component trên. Logic nghiệp vụ nằm 100% trong useBillForm.

TEST: Mở /bill và /bill/tao — cả 2 phải hoạt động y hệt trước khi tách. Tạo bill mới, sửa bill cũ, thanh toán — tất cả phải work.
```

> **Thứ tự:** Làm P0-4 sau P0-2 (nối danh mục), vì lúc tách sẽ dùng luôn `getStoredStaff()` / `getStoredServices()` thay vì hardcode.

---

## PHASE 1 — Hoàn thiện Bill, Khách hàng, Booking

> Lõi nghiệp vụ — sau khi Phase 0 xong

### P1-1: Khôi phục tính năng Cọc tiền & Thẻ nạp trước

**File:** bill (shared hook) · `khach-hang/page.tsx` · `bill-store.ts`

Field `customer_deposit`, `customer_vip_balance`, `so_du_the` đã tồn tại nhưng UI toggle trừ cọc đã bị xóa, và không có cách nạp tiền vào thẻ.

**PROMPT:**

```
1. THÊM LẠI TOGGLE TRỪ CỌC trong POS sidebar (hoặc trong useBillForm nếu đã tách ở P0-4). Vị trí: dưới mục Giảm giá, trên block tổng tiền. UI: checkbox "Trừ cọc từ thẻ khách" + hiện số dư hiện tại so_du_the. Khi bật, depositDeduction = Math.min(so_du_the, grandSubtotal - discount - voucher) được trừ vào tổng.

2. TRỪ SỐ DƯ KHI THANH TOÁN: Trong handleConfirmPaymentSuccess, sau khi chốt bill, nếu useDeposit = true thì cập nhật Customer: so_du_the -= depositDeduction. Gọi saveStoredCustomers().

3. NẠP TIỀN THẺ Ở TRANG KHÁCH HÀNG: Thêm nút "Nạp thẻ" trên card chi tiết khách (hoặc trong edit modal). Bấm → mở modal nhỏ: nhập số tiền nạp (VND input), ghi chú (optional). Confirm → cộng so_du_the += soTienNap, lưu customer. Hiện toast "Nạp thẻ thành công: +xxx đ".

4. LỊCH SỬ NẠP THẺ (optional): Nếu có thời gian, lưu mảng lich_su_nap: {ngay: string, so_tien: number, ghi_chu: string}[] vào Customer object. Hiển thị dạng list nhỏ trong card chi tiết khách.
```

---

### P1-2: Hạng khách hàng tự động theo doanh số

**File:** `bill-store.ts` · `khach-hang/page.tsx`

Field `hang` tồn tại nhưng là string tĩnh gán tay. Cần tự tính hạng dựa trên `tong_chi_tieu`.

**PROMPT:**

```
1. ĐỊNH NGHĨA BẬC HẠNG trong bill-store.ts:
   const HANG_CONFIG = [
     { hang: 'Kim Cương', min: 10000000 },
     { hang: 'Vàng VIP', min: 5000000 },
     { hang: 'Bạc', min: 2000000 },
     { hang: 'Đồng', min: 1000000 },
     { hang: 'Thành Viên', min: 0 },
   ]

2. THÊM FUNCTION tinhHangKhach(tong_chi_tieu: number): string — duyệt HANG_CONFIG từ cao xuống thấp, trả về hạng đầu tiên mà tong_chi_tieu >= min.

3. GỌI KHI LƯU BILL: Trong saveOrUpdateCustomer(), sau khi cộng tong_chi_tieu, tính hạng mới. Nếu hạng mới khác hạng cũ → cập nhật field hang + gọi addNotification() với:
   type: 'CUSTOMER_RANK_UP' (thêm type mới vào Notification interface)
   nhan_vien_id: nhan_vien_id của chủ tiệm (hoặc 'all')
   message: 'Khách hàng [tên] vừa đạt hạng [hạng mới]!'

4. UI TRANG KHÁCH HÀNG: Badge hạng hiện theo đúng màu. Không cho sửa hạng bằng tay nữa — field hạng trong edit modal chỉ hiện read-only hoặc ẩn đi.
```

> **Lưu ý:** Notification type hiện chỉ có `'ASSIGNED_TO_BILL'`. Cần mở rộng union type: `type: 'ASSIGNED_TO_BILL' | 'CUSTOMER_RANK_UP'`. Sidebar notification bell đã có UI rồi — chỉ cần notification mới hiện đúng.

---

### P1-3: Tần suất khách hàng mới / quay lại

**File:** `khach-hang/page.tsx` · `bill-store.ts`

Brief yêu cầu theo dõi KH mới vs quay lại. Hiện chỉ có `lan_den_cuoi`, không đếm số lần ghé.

**PROMPT:**

```
1. THÊM FIELD vào interface Customer:
   so_lan_ghe: number — tổng số lần đến (mặc định 0 cho KH cũ)

2. CẬP NHẬT KHI LƯU BILL: Trong saveOrUpdateCustomer(), ngoài cộng tong_chi_tieu, cũng so_lan_ghe += 1.

3. KPI STRIP ở trang /khach-hang: Thêm 2 stat card phía trên danh sách:
   • "KH mới tháng này": đếm customer có so_lan_ghe === 1 và lan_den_cuoi trong tháng hiện tại
   • "KH quay lại tháng này": đếm customer có so_lan_ghe > 1 và lan_den_cuoi trong tháng hiện tại

4. BADGE TRÊN CARD KH: Nếu so_lan_ghe === 1 → badge "KH Mới" (xanh lá). Nếu so_lan_ghe >= 5 → badge "Khách quen" (vàng gold).
```

---

### P1-4: Booking — Gắn NV rảnh vào Bill đang hoạt động

**File:** `booking/page.tsx` · `bill-store.ts`

Trang Booking cần hoạt động như bảng điều phối NV: xem ai rảnh, bấm gắn vào bill đang chạy.

**PROMPT:**

```
LOGIC TRẠNG THÁI NV (sửa lại logic hiện tại):
• SERVING: NV có nhan_vien_id trong ít nhất 1 bill status='dang_thuc_hien', is_deleted=false, và trong group đó có ít nhất 1 item is_done=false HOẶC group có items=[] (vừa được assign, chưa thêm DV).
• AVAILABLE: Không nằm trong bill nào đang hoạt động, hoặc tất cả items đã is_done=true.

FLOW KHI BẤM VÀO NV RẢNH:
1. Mở modal "Gắn [Tên NV] vào Bill"
2. Hiện danh sách bill đang dang_thuc_hien, is_deleted=false. Mỗi dòng: mã bill, tên khách, số DV, giờ tạo, danh sách NV đã có trong bill.
3. User chọn 1 bill → check trùng: nếu NV đã có group trong bill đó → toast lỗi "NV này đã có trong bill này".
4. Nếu OK → thêm ServiceGroup mới vào bill:
   { id: 'grp-' + Date.now(), nhan_vien_id: nvId, nhom_dich_vu_id: 'nhom-booking', ten_nhom: 'Phân vùng: [tên ngắn NV]', isExpanded: true, items: [] }
5. Gọi saveStoredBills() → bill tự cập nhật.
6. Gọi addNotification(): { nhan_vien_id: nvId, type: 'ASSIGNED_TO_BILL', bill_id: billId, customer_name: tenKhach, message: 'Bạn vừa được gắn vào bill [mã bill] — khách [tên khách]' }
7. Toast thành công, modal đóng, card NV chuyển sang SERVING.

KHI BẤM NV ĐANG BẬN: Không mở modal gắn. Mở drawer/expand hiện chi tiết bill đang làm + link nhảy sang /bill/tao?id=[bill_id] để chỉnh sửa.

PHÂN QUYỀN: Chỉ chu_tiem và le_tan thấy nút gắn. ky_thuat_vien chỉ xem.
```

> Sau P0-2, booking page đã đọc NV từ `getStoredStaff()`. Danh sách NV phải filter `dang_lam_viec=true`.

---

### P1-5: Persist Booking vào localStorage

**File:** `booking/page.tsx` · `bill-store.ts`

Booking tạo qua modal "Đặt Lịch Booking Mới" hiện chỉ lưu trong React state — refresh mất.

**PROMPT:**

```
1. Thêm interface vào bill-store.ts:
   interface BookingRecord {
     id: string
     nhan_vien_id: string
     customer_name: string
     customer_phone: string
     booking_time: string // ISO datetime
     service_summary: string
     status: 'pending' | 'completed' | 'cancelled'
     created_at: string
   }

2. Thêm getStoredBookings() / saveStoredBookings(), key ths_bookings, event storage_bookings_updated.

3. Sửa handleCreateBooking ở booking page: thay vì lưu vào localBookings state, lưu vào localStorage qua saveStoredBookings().

4. Khi bill được thanh toán xong (status chuyển da_thanh_toan), các booking liên quan có thể mark status='completed' — hoặc bỏ qua nếu phức tạp quá.
```

---

## PHASE 2 — Kho, Thu chi & Ca làm việc

> Vận hành hàng ngày

### P2-1: Persist Kho vật tư & Log xuất nhập

**File:** `kho/page.tsx` · `bill-store.ts`

**PROMPT:**

```
1. Thêm vào bill-store.ts:

   interface VatTu {
     id: string
     ten: string
     don_vi_tinh: string
     ton_kho: number
     ton_toi_thieu: number
     gia_nhap: number
   }

   interface InventoryLog {
     id: string
     vat_tu_id: string
     ten_vat_tu: string
     loai: 'nhap' | 'xuat'
     so_luong: number
     nhan_vien_id: string
     nhan_vien_ten: string
     ghi_chu: string
     created_at: string // ISO
   }

2. Getter/setter: getStoredInventory() / saveStoredInventory() key ths_inventory. getStoredInventoryLogs() / saveStoredInventoryLogs() key ths_inventory_logs.

3. Sửa kho/page.tsx: thay useState(mockVatTu) → useState(getStoredInventory()). Mỗi khi thêm/sửa/xuất kho → gọi save. Khi xuất kho, tạo InventoryLog entry kèm NV tên + ID.

4. Thêm tab "Lịch sử xuất nhập" hiển thị ths_inventory_logs dạng bảng: ngày giờ, tên vật tư, nhập/xuất, số lượng, NV thực hiện.

5. CẢNH BÁO TỒN KHO THẤP: Logic hiện tại đã có (ton_kho < ton_toi_thieu). Thêm: khi có vật tư dưới ngưỡng, gửi notification cho chu_tiem: type: 'LOW_STOCK', message: '[Tên vật tư] chỉ còn [số lượng] [đơn vị] — dưới mức tối thiểu'.
```

---

### P2-2: Persist Ca làm việc & Phiếu thu chi

**File:** `ca-lam-viec/page.tsx` · `bill-store.ts`

**PROMPT:**

```
1. Thêm interfaces:

   interface CaLamViec {
     id: string
     ngay: string // ISO date (chỉ ngày)
     nguoi_mo_ca: string
     ton_dau: number
     ton_thuc_te: number
     chenh_lech: number
     ly_do_chenh_lech: string
     trang_thai: 'dang_mo' | 'da_dong'
     gio_mo: string // ISO
     gio_dong: string | null
   }

   interface PhieuThuChi {
     id: string
     loai: 'thu' | 'chi'
     so_tien: number
     ly_do: string
     nguoi_tao: string
     created_at: string // ISO
     ca_id: string // liên kết với ca nào
   }

2. Persist: key ths_shifts cho CaLamViec[], key ths_cash_vouchers cho PhieuThuChi[].

3. Sửa ca-lam-viec/page.tsx:
   • Mở ca: tạo record CaLamViec mới, nhập ton_dau, lưu. Chỉ cho mở 1 ca / ngày.
   • Trong ca: hiện danh sách PhieuThuChi của ca hiện tại. Nút "Thêm phiếu thu" / "Thêm phiếu chi" → modal nhập số tiền + lý do → lưu.
   • TỰ TÍNH TIỀN TỪ BILL: thuTienMat = tổng cashAmount từ các bill da_thanh_toan trong ngày. Cần thêm field cash_amount và transfer_amount vào BillData khi thanh toán.
   • Kết ca: nhập ton_thuc_te, tính chênh lệch, bắt buộc ghi lý do nếu chênh lệch ≠ 0. Đổi trang_thai='da_dong'.

4. LỊCH SỬ CA: Hiện danh sách ca đã đóng (7 ngày gần nhất), bấm vào xem chi tiết.
```

> **Lưu ý:** Cần thêm field `cash_amount: number` và `transfer_amount: number` vào interface `BillData` trong bill-store.ts. Lưu giá trị này khi `handleConfirmPaymentSuccess` ở trang bill.

---

## PHASE 3 — Chấm công, Upload ảnh & Báo cáo

> Hoàn thiện — có thể chia nhỏ giao từng phần

### P3-1: Chấm công — Check-in/out thực + persist

**File:** `cham-cong/page.tsx` · `bill-store.ts`

**PROMPT:**

```
1. Thêm interface:
   interface AttendanceRecord {
     id: string
     nhan_vien_id: string
     nhan_vien_ten: string
     ngay: string // ISO date
     gio_check_in: string | null // ISO datetime
     gio_check_out: string | null
     trang_thai: 'dung_gio' | 'di_tre' | 'nghi_phep' | 'chua_cham'
     ghi_chu: string
   }

2. Persist: key ths_attendance. Getter/setter + event storage_attendance_updated.

3. Sửa cham-cong/page.tsx hoàn toàn:
   • Khi NV mở trang: check xem hôm nay đã có record chưa. Nếu chưa → hiện nút "Check-in". Bấm → tạo record mới với gio_check_in = new Date().toISOString().
   • Tự so sánh giờ check-in với giờ bắt đầu ca chuẩn (hardcode 8:30 hoặc đọc từ config). Nếu trễ → trang_thai = 'di_tre'. Hiện badge "Trễ [X phút]".
   • Nếu đã check-in → hiện nút "Check-out". Bấm → ghi gio_check_out.
   • Hiện lịch sử 7 ngày gần nhất của NV đang đăng nhập.

4. VIEW CHO CHỦ TIỆM / LỄ TÂN: Thêm trang xem chấm công tất cả NV theo ngày. Bảng: NV | Check-in | Check-out | Trạng thái.
```

---

### P3-2: Đơn xin nghỉ phép

**File:** `cham-cong/page.tsx` hoặc tạo route mới

**PROMPT:**

```
1. Thêm interface:
   interface LeaveRequest {
     id: string
     nhan_vien_id: string
     nhan_vien_ten: string
     ngay_nghi: string // ISO date — ngày muốn nghỉ
     ly_do: string
     trang_thai: 'cho_duyet' | 'da_duyet' | 'tu_choi'
     nguoi_duyet: string | null
     created_at: string
   }

2. Persist key ths_leave_requests.

3. KTV VIEW: Trong trang chấm công, thêm section "Đơn nghỉ phép". Nút "Gửi đơn nghỉ" → modal: chọn ngày nghỉ, nhập lý do → lưu với trang_thai='cho_duyet'. Gửi notification cho chủ tiệm.

4. CHỦ TIỆM VIEW: Danh sách đơn nghỉ chờ duyệt. Nút Duyệt / Từ chối. Khi duyệt → tự tạo AttendanceRecord ngày đó với trang_thai='nghi_phep'. Gửi notification ngược lại cho NV.
```

---

### P3-3: Báo cáo vệ sinh + upload ảnh

**File:** `cham-cong/page.tsx`

**PROMPT:**

```
1. Thêm interface:
   interface CleaningReport {
     id: string
     nhan_vien_id: string
     ngay: string
     tasks: { ten: string, hoan_thanh: boolean }[]
     anh_base64: string[] // ảnh chụp convert sang base64
     created_at: string
   }

2. Persist key ths_cleaning_reports.

3. Sửa section vệ sinh trong cham-cong/page: checklist giữ nguyên 4 mục, thêm nút "Chụp ảnh" dùng <input type="file" accept="image/*" capture="environment">. Ảnh convert base64 bằng FileReader, lưu vào mảng anh_base64. Hiện preview thumbnail.

4. Nút "Gửi báo cáo" → lưu persist + gửi notification cho chủ tiệm.

5. CHỦ TIỆM VIEW: Xem báo cáo vệ sinh theo ngày, mỗi báo cáo có ảnh.
```

> **Lưu ý:** Ảnh base64 có thể lớn. Giới hạn tối đa 3 ảnh, mỗi ảnh resize xuống 800px width trước khi lưu.

---

### P3-4: Upload ảnh cho Bill sau thanh toán

**File:** bill (shared) · `bill-store.ts`

**PROMPT:**

```
1. Thêm field vào BillData:
   images?: string[] // base64 ảnh sản phẩm sau thanh toán
   image_note?: string // ghi chú nếu chưa có ảnh

2. UI: Sau khi bill chuyển sang da_thanh_toan, hiện section "Ảnh sản phẩm" ở cuối bill detail. Nút "Thêm ảnh" → input file → convert base64 → push vào images[] → save bill.

3. CẢNH BÁO BILL CHƯA CÓ ẢNH (optional): Ở danh sách bill, bill đã thanh toán mà images rỗng/undefined → hiện icon cảnh báo nhỏ (camera icon + dấu chấm than). Bấm vào → popup nhập lý do chưa có ảnh, lưu vào image_note.

4. GALLERY ẢNH CHUNG: Trang mới /anh-san-pham hoặc tab trong /khach-hang: hiện tất cả ảnh từ tất cả bill, filter theo ngày. Mỗi ảnh hiện kèm: mã bill, tên khách, ngày.
```

> **Giới hạn:** Tối đa 5 ảnh / bill, resize 800px. localStorage 5MB — nếu nhiều bill có ảnh, cần migrate sang Supabase Storage sau.

---

### P3-5: Export báo cáo Excel thực

**File:** `bao-cao/page.tsx` · `doanh-so-ca-nhan/page.tsx`

**PROMPT:**

```
1. Thư viện xlsx đã được cài (dùng cho voucher import). Import: import * as XLSX from 'xlsx'.

2. TRANG BÁO CÁO (bao-cao/page.tsx): thay alert('Xuất Excel...') bằng logic thật:
   • Sheet 1 "Tổng hợp": Tổng doanh thu, tổng hoa hồng, tổng giảm giá, lợi nhuận ròng.
   • Sheet 2 "Chi tiết bill": Mỗi dòng 1 bill: mã, tên KH, ngày, tổng tiền, giảm giá, thực thu, trạng thái.
   • Sheet 3 "Hoa hồng NV": Mỗi dòng 1 NV: tên, tổng doanh thu phục vụ, tổng hoa hồng, số bill tham gia.

3. Tạo workbook → XLSX.writeFile(wb, 'BaoCao_TheStory_[thang].xlsx').

4. TRANG DOANH SỐ CÁ NHÂN (doanh-so-ca-nhan/page.tsx): thêm nút "Xuất Excel" cho NV đang xem. 1 sheet: danh sách bill, dịch vụ, hoa hồng.
```

---

### P3-6: So sánh giờ check-out NV vs bill cuối cùng (Optional)

**File:** `cham-cong` (chủ tiệm view)

**PROMPT:**

```
Trong view chấm công cho chủ tiệm (P3-1 bước 4), thêm cột "Bill cuối" hiển thị thời gian bill cuối cùng mà NV tham gia trong ngày đó.

Logic: Lọc tất cả bill có status='da_thanh_toan' trong ngày, tìm bill cuối cùng (theo updated_at) mà NV có group trong đó. Hiện giờ updated_at của bill đó.

Nếu gio_check_out sớm hơn giờ bill cuối > 30 phút → highlight đỏ (NV check-out rồi nhưng vẫn còn bill chưa xong).
Ngược lại nếu check-out muộn hơn bill cuối > 2 giờ → highlight vàng (NV ở lại quá lâu sau bill cuối).
```

---

## PHỤ LỤC A — Notification types cần mở rộng

Interface `Notification` hiện chỉ có `type: 'ASSIGNED_TO_BILL'`. Qua các phase cần mở rộng:

```typescript
// src/lib/bill-store.ts
type NotificationType =
  | 'ASSIGNED_TO_BILL'     // NV được gắn vào bill (P1-4)
  | 'CUSTOMER_RANK_UP'     // KH đạt hạng mới (P1-2)
  | 'LOW_STOCK'            // Vật tư sắp hết (P2-1)
  | 'LEAVE_REQUEST'        // NV gửi đơn nghỉ (P3-2)
  | 'LEAVE_APPROVED'       // Đơn nghỉ được duyệt (P3-2)
  | 'LEAVE_REJECTED'       // Đơn nghỉ bị từ chối (P3-2)
  | 'CLEANING_SUBMITTED'   // NV gửi báo cáo vệ sinh (P3-3)

interface Notification {
  id: string
  nhan_vien_id: string  // 'all' = gửi cho tất cả
  type: NotificationType
  bill_id?: string
  customer_name?: string
  message: string
  created_at: string
  is_read: boolean
}
```

Sidebar notification bell đã có UI lọc theo `nhan_vien_id`. Cần thêm xử lý `nhan_vien_id = 'all'` — hiện cho mọi user.

---

## PHỤ LỤC B — Tổng hợp localStorage keys

```
# Đã có sẵn
ths_bills             # BillData[]
ths_vouchers          # Voucher[]
ths_accounts          # TaiKhoan[]
ths_permissions       # PermissionMatrix
ths_customers         # Customer[]
ths_notifications     # Notification[]
ths_current_user      # TaiKhoan (session)

# Thêm mới
ths_staff             # NhanVien[]           (P0-1)
ths_services          # DichVu[]             (P0-1)
ths_service_groups    # NhomDichVu[]         (P0-1)
ths_bookings          # BookingRecord[]      (P1-5)
ths_inventory         # VatTu[]              (P2-1)
ths_inventory_logs    # InventoryLog[]       (P2-1)
ths_shifts            # CaLamViec[]          (P2-2)
ths_cash_vouchers     # PhieuThuChi[]        (P2-2)
ths_attendance        # AttendanceRecord[]   (P3-1)
ths_leave_requests    # LeaveRequest[]       (P3-2)
ths_cleaning_reports  # CleaningReport[]     (P3-3)
```
