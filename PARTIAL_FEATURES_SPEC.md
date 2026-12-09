# Spec hoàn thiện các tính năng đang làm MỘT PHẦN

> **TheStory CRM — Gửi Dev Antigravity**
> Ngày: 22/08/2026 | Ưu tiên: Cao
> Tài liệu này chỉ cover những tính năng **đã có code/UI nhưng chưa hoạt động đúng**. Không bao gồm tính năng hoàn toàn mới.

---

## Mục lục

1. [Cọc tiền & Thẻ nạp trước (Khách hàng)](#1-cọc-tiền--thẻ-nạp-trước)
2. [Hạng khách hàng tự tính](#2-hạng-khách-hàng-tự-tính)
3. [Kho — Persist dữ liệu](#3-kho--persist-dữ-liệu)
4. [Ca làm việc — Persist & nối bill](#4-ca-làm-việc--persist--nối-bill)
5. [Chấm công — Persist & logic thực](#5-chấm-công--persist--logic-thực)
6. [Báo cáo vệ sinh — Persist & upload ảnh](#6-báo-cáo-vệ-sinh--persist)

---

## 1. Cọc tiền & Thẻ nạp trước

### Tình trạng hiện tại
- Interface `Customer` có sẵn field `so_du_the: number` (số dư thẻ) — đang persist vào `ths_customers`
- Bill có field `customer_deposit`, `use_deposit` và logic trừ cọc — **nhưng UI toggle đã bị xóa**
- Trang `/khach-hang` hiển thị `so_du_the` nhưng **không có UI nạp tiền**

### Cần làm

#### A. Khôi phục toggle trừ cọc trong Bill

**File:** `src/app/bill/tao/page.tsx`

Thêm lại toggle "Trừ cọc" vào phần POS sidebar (bên phải), đặt ngay trên mục Giảm giá:

- Hiện số dư hiện tại của khách: `"Số dư thẻ: xxx đ"`
- Toggle bật → `useDeposit = true` → trừ `Math.min(custDeposit, tổng_bill_sau_giảm)` vào tổng phải thu
- Toggle chỉ hiện khi `custDeposit > 0`
- Khi thanh toán xong (chốt bill), **trừ số tiền đã dùng** khỏi `so_du_the` của khách và gọi `saveStoredCustomers()`

> Logic trừ cọc đã có sẵn trong biến `depositDeduction` ở file hiện tại (dòng ~305). Chỉ cần thêm lại UI toggle.

#### B. Thêm UI nạp tiền ở trang Khách hàng

**File:** `src/app/khach-hang/page.tsx`

Trong drawer/modal chi tiết khách hàng, thêm nút **"Nạp thẻ"**:

1. Bấm "Nạp thẻ" → mở modal nhỏ:
   - Input số tiền nạp (dùng `formatVND` / `parseVND`)
   - Input ghi chú (VD: "Nạp liệu trình 10 buổi")
   - Nút "Xác nhận nạp"
2. Khi xác nhận:
   - Cộng số tiền vào `customer.so_du_the`
   - Gọi `saveStoredCustomers()`
   - Hiện toast: `"Đã nạp xxx đ vào thẻ [Tên KH]"`
3. **Không cần** lưu lịch sử nạp tiền ở giai đoạn này (optional cho sau)

#### C. Phân quyền
- Chỉ `chu_tiem` và `le_tan` mới thấy nút "Nạp thẻ"
- `ky_thuat_vien` chỉ xem số dư, không nạp được

---

## 2. Hạng khách hàng tự tính

### Tình trạng hiện tại
- Field `hang: string` tồn tại trong `Customer` interface — nhưng là string tĩnh, gán tay
- Khách mới tự động nhận `'Thanh Viên Mới'` — không bao giờ thay đổi
- `tong_chi_tieu` được cộng dồn khi thanh toán bill (qua `saveOrUpdateCustomer()`)

### Cần làm

#### A. Định nghĩa bậc thang hạng

Thêm hằng số vào `src/lib/bill-store.ts`:

```typescript
export const TIER_THRESHOLDS = [
  { hang: 'Đồng',     min: 0,        max: 999999   },
  { hang: 'Bạc',      min: 1000000,  max: 4999999  },
  { hang: 'Vàng',     min: 5000000,  max: 9999999  },
  { hang: 'Vàng VIP', min: 10000000, max: Infinity  },
]
```

#### B. Hàm tính hạng

Thêm helper vào `src/lib/bill-store.ts`:

```typescript
export function tinhHangKhachHang(tongChiTieu: number): string {
  const tier = TIER_THRESHOLDS.find(t => tongChiTieu >= t.min && tongChiTieu <= t.max)
  return tier?.hang || 'Thành Viên Mới'
}
```

#### C. Tự cập nhật hạng khi thanh toán bill

**File:** `src/lib/bill-store.ts` → hàm `saveOrUpdateCustomer()`

Sau khi cộng `tong_chi_tieu`, gọi `tinhHangKhachHang()`:

```
- Tính hạng mới = tinhHangKhachHang(tong_chi_tieu mới)
- Nếu hạng mới !== hạng cũ:
    - Cập nhật customer.hang = hạng mới
    - Gọi addNotification() gửi cho chu_tiem:
      "Khách hàng [Tên] vừa đạt hạng [Hạng mới]! Tổng chi tiêu: xxx đ"
```

#### D. Hiển thị ở trang Khách hàng

**File:** `src/app/khach-hang/page.tsx`

- Badge hạng dùng màu theo bậc: Đồng (nâu), Bạc (xám), Vàng (vàng gold), Vàng VIP (vàng + viền đặc biệt)
- Hiện thanh progress bar: `tong_chi_tieu / mức_tiếp_theo` — VD: "Còn 2.500.000đ nữa để lên hạng Vàng"

#### E. Không làm
- Không cần ưu đãi theo hạng ở giai đoạn này
- Không cần cho phép chủ tiệm tùy chỉnh mức hạng (hardcode là đủ)

---

## 3. Kho — Persist dữ liệu

### Tình trạng hiện tại
- File `src/app/kho/page.tsx` có UI hoàn chỉnh: thêm vật tư, chỉnh sửa, xuất kho, cảnh báo tồn thấp
- **NHƯNG** dùng `useState` thuần, khởi tạo từ mảng rỗng `[]` — mất hết khi refresh
- Không có localStorage key nào cho kho
- Danh sách NV trong modal xuất kho là hardcode

### Cần làm

#### A. Thêm interface & helpers vào `bill-store.ts`

```typescript
export interface VatTu {
  id: string
  ten: string
  don_vi_tinh: string   // "hộp", "chai", "cái"
  ton_kho: number
  ton_toi_thieu: number // cảnh báo khi ton_kho < giá trị này
  gia_nhap: number
}

export interface KhoLog {
  id: string
  vat_tu_id: string
  ten_vat_tu: string
  loai: 'nhap' | 'xuat'
  so_luong: number
  nhan_vien_id: string   // ai thực hiện
  nhan_vien_ten: string
  ly_do: string          // "Dùng cho khách" / "Nhập thêm hàng"
  created_at: string     // ISO string
}
```

**localStorage keys:**
- `ths_inventory` → `VatTu[]`
- `ths_inventory_log` → `KhoLog[]`

Thêm helpers giống pattern hiện có: `getStoredInventory()`, `saveStoredInventory()`, `getStoredInventoryLog()`, `saveStoredInventoryLog()`

Dispatch custom event: `storage_inventory_updated`

#### B. Sửa `kho/page.tsx`

1. **Thay `useState(mockVatTu)`** bằng `useState(getStoredInventory())`
2. **Mỗi thao tác CRUD** → gọi `saveStoredInventory(updated)`
3. **Modal xuất kho:**
   - Đổi hardcode staff list → dùng `getStoredStaff()` (đã có sẵn)
   - Khi xác nhận xuất kho → lưu 1 record `KhoLog` vào `ths_inventory_log`
4. **Thêm tab "Lịch sử xuất/nhập":**
   - Đọc từ `getStoredInventoryLog()`
   - Hiện danh sách: ngày giờ | NV | vật tư | SL | loại (nhập/xuất)
   - Filter theo ngày, theo vật tư

#### C. Cảnh báo tồn kho thấp
- Logic đã có (`ton_kho < ton_toi_thieu`) — chỉ cần đảm bảo data persist để cảnh báo không mất
- Thêm notification cho `chu_tiem` khi vật tư xuống dưới mức tối thiểu:
  `"Cảnh báo: [Tên vật tư] chỉ còn [SL] [đơn vị] (tối thiểu: [mức])"`

---

## 4. Ca làm việc — Persist & nối bill

### Tình trạng hiện tại
- File `src/app/ca-lam-viec/page.tsx` có UI mở ca / kết ca hoàn chỉnh
- Logic tính chênh lệch tiền mặt có
- **NHƯNG** tất cả giá trị (`tonDau`, `thuTienMat`, `chiTienMat`) đều hardcode = 0
- Phiếu thu/chi render mảng rỗng `([] as ...)`
- Shift ID hardcode, không persist

### Cần làm

#### A. Thêm interface & helpers vào `bill-store.ts`

```typescript
export interface CaLamViec {
  id: string
  ngay: string              // ISO date "2026-08-22"
  ten_ca: string            // "Ca Sáng", "Ca Chiều"
  nhan_vien_mo_ca: string   // tên người mở ca
  ton_dau: number           // tiền mặt đầu ca (đếm tay)
  ton_cuoi: number          // tiền mặt cuối ca (đếm tay khi kết ca)
  trang_thai: 'dang_mo' | 'da_dong'
  mo_ca_luc: string         // ISO string
  dong_ca_luc?: string      // ISO string
  ly_do_chenh_lech?: string
}

export interface PhieuThuChi {
  id: string
  ca_id: string             // thuộc ca nào
  loai: 'thu' | 'chi'
  so_tien: number
  ly_do: string
  nguoi_tao: string
  created_at: string        // ISO string
}
```

**localStorage keys:**
- `ths_shifts` → `CaLamViec[]`
- `ths_cash_vouchers` → `PhieuThuChi[]`

#### B. Sửa `ca-lam-viec/page.tsx`

1. **Mở ca:**
   - Người dùng nhập `ton_dau` (tiền mặt đầu ca, đếm tay)
   - Tạo record `CaLamViec` với `trang_thai = 'dang_mo'`
   - Lưu vào `ths_shifts`

2. **Trong ca — tự tính số liệu:**
   - `thuTienMat` = tổng `cashAmount` của tất cả bill `da_thanh_toan` trong ngày hôm nay (dùng ISO timestamp đã sửa)
   - `thuChuyenKhoan` = tổng `transferAmount` của bill trong ngày
   - `chiTienMat` = tổng phiếu chi trong ca hiện tại
   - `tonLyThuyet` = `tonDau` + `thuTienMat` - `chiTienMat`

   > **Cách lấy tiền mặt từ bill:** Hiện tại bill KHÔNG lưu `cashAmount` và `transferAmount` riêng. Cần thêm 2 field này vào `BillData` interface và lưu khi thanh toán ở `handleConfirmPaymentSuccess()`.

3. **Phiếu thu / phiếu chi:**
   - Thêm nút "Tạo phiếu thu" và "Tạo phiếu chi"
   - Modal: nhập số tiền, lý do, tự gắn `nguoi_tao` = user đang login
   - Lưu vào `ths_cash_vouchers`
   - Hiện danh sách phiếu trong ca

4. **Kết ca:**
   - Người dùng nhập `ton_cuoi` (đếm tiền mặt thực tế)
   - Hệ thống tính `chenhLech = ton_cuoi - tonLyThuyet`
   - Nếu chênh lệch ≠ 0 → bắt buộc nhập lý do
   - Cập nhật `trang_thai = 'da_dong'`, lưu lại

5. **Phân quyền:**
   - `chu_tiem` và `le_tan`: mở ca, kết ca, tạo phiếu
   - `ky_thuat_vien`: chỉ xem, không thao tác

#### C. Bổ sung field cho Bill

**File:** `src/lib/bill-store.ts` → interface `BillData`

Thêm:
```typescript
cash_amount?: number      // Tiền mặt thực nhận
transfer_amount?: number  // Tiền chuyển khoản thực nhận
```

**File:** `src/app/bill/tao/page.tsx` → hàm `handleConfirmPaymentSuccess()`

Khi lưu bill, gán thêm:
```
cash_amount: cashAmount,
transfer_amount: transferAmount,
```

---

## 5. Chấm công — Persist & logic thực

### Tình trạng hiện tại
- File `src/app/cham-cong/page.tsx` chỉ hiện cho **1 nhân viên hardcode** (Mai Phương)
- Check-in hardcode `"08:28:15"`, không có nút check-in thực
- Trạng thái "Đúng giờ" hardcode, không so sánh với giờ ca
- Không persist — refresh mất hết

### Cần làm

#### A. Thêm interface & helpers vào `bill-store.ts`

```typescript
export interface ChamCong {
  id: string
  nhan_vien_id: string
  nhan_vien_ten: string
  ngay: string              // ISO date "2026-08-22"
  check_in?: string         // ISO string khi bấm check-in
  check_out?: string        // ISO string khi bấm check-out
  trang_thai: 'chua_cham' | 'da_check_in' | 'da_check_out'
  di_muon: boolean          // true nếu check_in > giờ bắt đầu ca
  ghi_chu?: string
}
```

**localStorage key:** `ths_attendance` → `ChamCong[]`

#### B. Sửa `cham-cong/page.tsx`

1. **Hiện danh sách TẤT CẢ nhân viên** (đọc từ `getStoredStaff()`)
   - Mỗi NV 1 dòng/card
   - Hiện trạng thái: Chưa chấm / Đã check-in / Đã check-out

2. **Nút Check-in:**
   - NV bấm check-in → lưu `check_in = new Date().toISOString()`
   - So sánh với giờ bắt đầu ca (tạm hardcode `08:30`):
     - Check-in trước hoặc đúng 08:30 → `di_muon = false`, badge "Đúng giờ"
     - Check-in sau 08:30 → `di_muon = true`, badge "Trễ [X phút]"
   - Lưu vào `ths_attendance`

3. **Nút Check-out:**
   - NV bấm check-out → lưu `check_out = new Date().toISOString()`
   - Cập nhật `trang_thai = 'da_check_out'`

4. **Ai thao tác được:**
   - `ky_thuat_vien`: chỉ check-in/check-out cho **chính mình** (so sánh `nhan_vien_id` với `getCurrentUser().nhan_vien_id`)
   - `chu_tiem` / `le_tan`: xem tất cả, có thể check-in/out hộ cho NV khác

5. **Lịch sử chấm công:**
   - Filter theo ngày
   - Hiện bảng: Tên NV | Giờ vào | Giờ ra | Trạng thái | Ghi chú

#### C. Không làm ở giai đoạn này
- Đổi ca (cần hệ thống ca phức tạp hơn)
- Đơn nghỉ phép (làm ở phase sau)
- So sánh check-out vs bill cuối (optional)

---

## 6. Báo cáo vệ sinh — Persist

### Tình trạng hiện tại
- Trong `cham-cong/page.tsx` có checklist 4 mục vệ sinh hardcode
- Dùng `defaultChecked` (uncontrolled) → không lưu được trạng thái
- Không upload ảnh
- Không persist

### Cần làm

#### A. Thêm interface vào `bill-store.ts`

```typescript
export interface BaoCaoVeSinh {
  id: string
  ngay: string             // ISO date
  nhan_vien_id: string
  nhan_vien_ten: string
  items: {
    ten: string            // "Lau sàn", "Lau bàn"...
    da_lam: boolean
  }[]
  ghi_chu?: string
  created_at: string       // ISO string
}
```

**localStorage key:** `ths_cleaning_reports` → `BaoCaoVeSinh[]`

#### B. Sửa checklist vệ sinh

**File:** `src/app/cham-cong/page.tsx` (phần checklist hiện tại)

1. Chuyển từ `defaultChecked` (uncontrolled) sang `checked` + `onChange` (controlled)
2. Danh sách mục vệ sinh lấy từ hằng số (có thể mở rộng sau):

```typescript
const CLEANING_TASKS = [
  'Quét & lau sàn salon',
  'Lau bàn làm việc & gương',
  'Vệ sinh dụng cụ (kéo, nhíp, dũa)',
  'Đổ rác & thay khăn',
]
```

3. Khi NV bấm "Hoàn tất báo cáo":
   - Lưu `BaoCaoVeSinh` vào `ths_cleaning_reports`
   - Hiện toast: "Đã gửi báo cáo vệ sinh"

4. `chu_tiem` có thể xem lịch sử báo cáo vệ sinh theo ngày

#### C. Upload ảnh — Chưa làm
- Bỏ qua upload ảnh vệ sinh ở giai đoạn này
- Chỉ cần checklist + persist là đủ

---

## Tổng hợp thay đổi theo file

| File | Thay đổi |
|---|---|
| `src/lib/bill-store.ts` | Thêm interface: `VatTu`, `KhoLog`, `CaLamViec`, `PhieuThuChi`, `ChamCong`, `BaoCaoVeSinh`. Thêm helpers get/save cho mỗi loại. Thêm hằng số `TIER_THRESHOLDS`. Thêm hàm `tinhHangKhachHang()`. Sửa `saveOrUpdateCustomer()` để tự cập nhật hạng. Thêm field `cash_amount`, `transfer_amount` vào `BillData`. |
| `src/app/bill/tao/page.tsx` | Thêm lại UI toggle trừ cọc. Lưu `cash_amount` / `transfer_amount` khi thanh toán. |
| `src/app/khach-hang/page.tsx` | Thêm nút "Nạp thẻ" + modal. Thêm badge hạng có màu. Thêm progress bar lên hạng. |
| `src/app/kho/page.tsx` | Thay useState thuần → đọc/ghi localStorage. Đổi staff list hardcode → `getStoredStaff()`. Thêm tab lịch sử xuất/nhập kho. |
| `src/app/ca-lam-viec/page.tsx` | Thay hardcode → đọc/ghi localStorage. Nối tiền thu từ bill thực. Thêm form phiếu thu/chi. |
| `src/app/cham-cong/page.tsx` | Thay 1 NV hardcode → danh sách từ `getStoredStaff()`. Check-in/out thực. Logic trễ. Persist. Sửa checklist vệ sinh sang controlled + persist. |

---

## Thứ tự ưu tiên thực hiện

1. **`bill-store.ts`** — Thêm tất cả interface + helpers trước (nền tảng cho mọi thứ)
2. **Kho** — Đơn giản nhất, chỉ cần nối localStorage
3. **Cọc tiền + Nạp thẻ** — Liên quan trực tiếp đến doanh thu
4. **Hạng KH tự tính** — Dựa trên data đã có
5. **Chấm công** — Cần viết lại nhiều hơn
6. **Ca làm việc** — Phức tạp nhất, cần thêm field vào Bill trước

---

## Lưu ý chung cho Dev

- **Không tạo file mới** nếu không cần thiết — sửa file hiện có
- **Pattern persist** làm đúng theo cách đã có: `getStoredX()` / `saveStoredX()` + `window.dispatchEvent(new Event('storage_x_updated'))`
- **Timestamp** luôn dùng `new Date().toISOString()` — KHÔNG dùng `toLocaleTimeString()`
- **Staff list** luôn đọc từ `getStoredStaff()` — KHÔNG hardcode
- **Test trên mobile** — app chủ yếu dùng trên điện thoại
