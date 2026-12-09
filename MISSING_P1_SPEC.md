# Spec chi tiết: Các tính năng P1 MISSING

> **TheStory CRM — Gửi Dev Antigravity**
> Ngày: 22/08/2026 | Ưu tiên: Cao (P1 — cần cho vận hành)
> Tài liệu này cover **4 tính năng P1 hoàn toàn chưa có code**, phải implement từ đầu.

---

## Quy tắc chung áp dụng cho TẤT CẢ task dưới đây

1. Data đọc/ghi qua Supabase (KHÔNG chỉ localStorage). Xem CLAUDE.md Rule 1.
2. Mọi API route PHẢI dùng `withLogging()` và validate input bằng Zod.
3. KHÔNG dùng `any`. Catch block dùng `unknown`.
4. Mỗi migration PHẢI có cả UP lẫn DOWN.
5. Test tay trên mobile 390px trước khi báo xong.

---

## 1. THS-093: Kiểm kê định kỳ kho

### Tình trạng hiện tại
- `/kho/page.tsx` đã có: CRUD vật tư, xuất kho (đã chặn vượt tồn ở line 146), tab "Lịch sử xuất nhập"
- DB migration `00006` đã có: bảng `phieu_kho` với `loai TEXT` hỗ trợ `'nhap'`, `'xuat'`, `'dieu_chinh'`
- `/api/inventory/route.ts` đã có action `create` và `transaction`
- **Chưa có:** UI kiểm kê, flow nhập tồn đếm thực tế, phiếu điều chỉnh tự động

### Mục đích
Chủ tiệm/lễ tân đếm tồn kho thực tế định kỳ (tuần/tháng). Hệ thống so sánh với tồn lý thuyết và tự sinh phiếu điều chỉnh cho chênh lệch.

### Interface mới

```typescript
// Thêm vào bill-store.ts
export interface KiemKeDong {
  vat_tu_id: string
  ten_vat_tu: string
  ton_ly_thuyet: number   // tồn kho hiện tại theo hệ thống
  ton_thuc_te: number     // NV đếm tay nhập vào
  chenh_lech: number      // = ton_thuc_te - ton_ly_thuyet
  ly_do?: string          // bắt buộc nếu chenh_lech != 0
}

export interface PhieuKiemKe {
  id: string
  ngay_kiem_ke: string    // ISO date
  nhan_vien_id: string    // ai kiểm kê
  nhan_vien_ten: string
  dong: KiemKeDong[]
  trang_thai: 'dang_kiem' | 'da_xac_nhan'
  phieu_dieu_chinh_ids: string[]  // danh sách phiếu kho điều chỉnh được sinh ra
  created_at: string
}
```

### Cần làm

#### A. Thêm tab "Kiểm kê" vào trang Kho

**File:** `src/app/kho/page.tsx`

Thêm tab thứ 3 bên cạnh "Kho hàng" và "Lịch sử": **"Kiểm kê"**

#### B. Flow kiểm kê

1. **Bấm "Bắt đầu kiểm kê"** → tạo `PhieuKiemKe` mới với `trang_thai: 'dang_kiem'`
2. **Hiện bảng kiểm kê**: Mỗi dòng là 1 vật tư:
   | Vật tư | Đơn vị | Tồn hệ thống | Tồn thực tế (nhập) | Chênh lệch | Lý do |
   |--------|--------|---------------|---------------------|------------|-------|
   - Cột "Tồn hệ thống": read-only, lấy từ `VatTu.ton_kho` hiện tại
   - Cột "Tồn thực tế": input số, bàn phím số (`inputMode="numeric"`)
   - Cột "Chênh lệch": auto-calculate = thực tế - hệ thống. Highlight đỏ nếu < 0, xanh nếu > 0, xám nếu = 0
   - Cột "Lý do": input text, **bắt buộc** nếu chênh lệch ≠ 0
3. **Bấm "Xác nhận kiểm kê"** → check: mọi dòng có chênh lệch ≠ 0 phải có lý do → nếu thiếu, highlight dòng đó và toast lỗi
4. **Nếu OK** → với mỗi dòng có chênh lệch ≠ 0:
   - Gọi API tạo phiếu kho loại `'dieu_chinh'`:
     ```
     POST /api/inventory
     {
       action: 'transaction',
       loai: 'dieu_chinh',
       nhan_vien_id: currentUser.nhan_vien_id,
       vat_tu_id: dong.vat_tu_id,
       so_luong: Math.abs(dong.chenh_lech),
       don_gia: 0,
       ghi_chu: `Kiểm kê: ${dong.ly_do}. Chênh lệch: ${dong.chenh_lech > 0 ? '+' : ''}${dong.chenh_lech}`
     }
     ```
   - Cập nhật tồn kho: `VatTu.ton_kho = dong.ton_thuc_te`
5. **Lưu PhieuKiemKe** với `trang_thai: 'da_xac_nhan'`, ghi lại danh sách phiếu điều chỉnh đã sinh
6. **Toast**: "Kiểm kê hoàn tất. Đã tạo X phiếu điều chỉnh."

#### C. Lịch sử kiểm kê

- Dưới nút "Bắt đầu kiểm kê", hiện danh sách phiếu kiểm kê cũ (5 gần nhất)
- Bấm vào → xem chi tiết: bảng các dòng kiểm kê + phiếu điều chỉnh liên quan

#### D. API update

**File:** `src/app/api/inventory/route.ts`

Thêm xử lý `loai: 'dieu_chinh'` trong action `transaction`:
- Nếu `chenh_lech > 0` (thực tế nhiều hơn) → tăng tồn kho
- Nếu `chenh_lech < 0` (thực tế ít hơn) → giảm tồn kho
- Ghi log kiểm kê vào `he_thong_log`

#### E. Phân quyền
- Chỉ `chu_tiem` và `le_tan` được kiểm kê
- `ky_thuat_vien` không thấy tab kiểm kê

#### F. Test
- Kiểm kê 3 vật tư: 1 đúng (chênh lệch 0), 1 thừa (+2), 1 thiếu (-3) → phải sinh đúng 2 phiếu điều chỉnh
- Bấm xác nhận khi có dòng chênh lệch mà chưa nhập lý do → bị chặn
- Sau kiểm kê, tồn kho trên tab "Kho hàng" phải cập nhật đúng

---

## 2. THS-100: Lịch ca làm việc theo tuần

### Tình trạng hiện tại
- `/cham-cong/page.tsx` đã có: check-in/out hàng ngày, báo cáo vệ sinh
- DB migration `00006` có bảng `cham_cong` với `ngay DATE`, `gio_check_in`, `gio_check_out`
- Interface `ChamCong` đã có trong `bill-store.ts` (line 591)
- Giờ ca chuẩn hardcode 08:30-17:30 (line 209 cham-cong page)
- **Chưa có:** Bảng lịch ca tuần, giao ca cho NV, copy tuần

### Mục đích
Chủ tiệm xếp lịch ca cho từng NV theo tuần. Dùng để: biết ai làm ngày nào, phát hiện đi trễ chính xác hơn (so với ca được giao, không chỉ hardcode 08:30).

### Interface mới

```typescript
// Thêm vào bill-store.ts
export interface LichCa {
  id: string
  nhan_vien_id: string
  ngay: string              // ISO date "2026-08-22"
  ca: 'sang' | 'chieu' | 'ca_dai' | 'nghi'
  gio_bat_dau: string       // "08:30"
  gio_ket_thuc: string      // "17:30"
  ghi_chu?: string
}

// Persist: key ths_lich_ca, getter/setter + event storage_lich_ca_updated
```

### Cần làm

#### A. Thêm section "Lịch ca tuần" vào trang chấm công

**File:** `src/app/cham-cong/page.tsx`

Thêm tab/section mới phía trên bảng chấm công hiện tại. Chỉ hiện cho `chu_tiem` và `le_tan`.

#### B. UI lịch ca tuần

Bảng dạng grid:

| NV \ Ngày | T2 18/08 | T3 19/08 | T4 20/08 | T5 21/08 | T6 22/08 | T7 23/08 | CN 24/08 |
|-----------|----------|----------|----------|----------|----------|----------|----------|
| Mai Phương | Sáng | Sáng | Sáng | Chiều | Sáng | Nghỉ | Nghỉ |
| Thu Thủy | Chiều | Chiều | Chiều | Sáng | Chiều | Sáng | Nghỉ |

- **Header**: nút ◀ Tuần trước / Tuần sau ▶ để navigate
- **Cell**: bấm vào cell → dropdown chọn ca: Sáng (08:30-12:30), Chiều (13:00-17:30), Cả ngày (08:30-17:30), Nghỉ
- **Mặc định**: nếu NV chưa có lịch ca cho tuần đó → để trống (chưa xếp)
- **Responsive 390px**: scroll ngang cho bảng, NV name sticky bên trái

#### C. Copy tuần trước

Nút **"Copy tuần trước"** phía trên bảng:
1. Đọc lịch ca tuần trước (7 ngày trước tuần hiện tại)
2. Clone sang tuần hiện tại, thay đổi `ngay` cho đúng
3. Chỉ copy nếu tuần hiện tại chưa có lịch ca nào (nếu đã có → confirm "Ghi đè lịch tuần này?")
4. Toast: "Đã copy lịch từ tuần trước"

#### D. Tích hợp với check-in

Sửa logic phát hiện đi trễ trong `handleCheckIn()`:
```typescript
// TRƯỚC (hardcode):
const limitMinutes = 8 * 60 + 30

// SAU (đọc từ lịch ca):
const lichCa = getStoredLichCa().find(
  lc => lc.nhan_vien_id === staffId && lc.ngay === today
)
const limitTime = lichCa ? lichCa.gio_bat_dau : '08:30'
const [h, m] = limitTime.split(':').map(Number)
const limitMinutes = h * 60 + m
```

Hiển thị ca được giao thay vì hardcode "Ca chuẩn: 08:30 - 17:30":
```
Ca chuẩn: {lichCa.gio_bat_dau} - {lichCa.gio_ket_thuc}
```
Nếu chưa có lịch ca → hiện "Chưa xếp ca" (màu vàng cảnh báo).

#### E. Phân quyền
- `chu_tiem`, `le_tan`: xem và sửa lịch ca tất cả NV
- `ky_thuat_vien`: chỉ xem lịch ca của mình (read-only)

#### F. Test
- Xếp ca cho 3 NV tuần này → check-in NV đúng giờ ca → hiện "Đúng giờ"
- NV ca chiều (13:00) check-in lúc 12:50 → hiện "Đúng giờ" (không phải trễ theo 08:30)
- Copy tuần trước sang tuần này → verify lịch đúng
- Mobile 390px: bảng scroll ngang, tên NV không bị cắt

---

## 3. THS-102: Đổi ca, báo nghỉ, đơn nghỉ phép

### Tình trạng hiện tại
- Không có code nào liên quan
- Không có interface `LeaveRequest` hay `DonNghiPhep`
- Notification system đã có (`addNotification()` trong bill-store.ts, bell icon trên sidebar)

### Mục đích
NV tạo đơn xin nghỉ hoặc đổi ca. Chủ tiệm/lễ tân duyệt hoặc từ chối. Khi duyệt → tự cập nhật lịch ca (THS-100).

### Interface mới

```typescript
// Thêm vào bill-store.ts
export interface DonNghiPhep {
  id: string
  nhan_vien_id: string
  nhan_vien_ten: string
  loai: 'nghi_phep' | 'doi_ca'
  ngay_ap_dung: string        // ISO date — ngày muốn nghỉ hoặc đổi
  ly_do: string               // bắt buộc
  // Chỉ dùng cho 'doi_ca':
  doi_voi_nv_id?: string      // đổi ca với ai
  doi_voi_nv_ten?: string
  // Trạng thái duyệt:
  trang_thai: 'cho_duyet' | 'da_duyet' | 'tu_choi'
  nguoi_duyet_id?: string
  nguoi_duyet_ten?: string
  ly_do_tu_choi?: string      // chỉ khi từ chối
  created_at: string
  updated_at?: string
}

// Persist: key ths_don_nghi_phep, getter/setter + event storage_don_nghi_updated

// Mở rộng NotificationType:
type NotificationType =
  | 'ASSIGNED_TO_BILL'
  | 'LEAVE_REQUEST'       // NV gửi đơn → thông báo chủ tiệm
  | 'LEAVE_APPROVED'      // Đơn được duyệt → thông báo NV
  | 'LEAVE_REJECTED'      // Đơn bị từ chối → thông báo NV
```

### Cần làm

#### A. Tab "Đơn nghỉ phép" trên trang chấm công

**File:** `src/app/cham-cong/page.tsx`

Thêm section/tab mới: **"Đơn nghỉ / Đổi ca"**

#### B. View cho KTV (gửi đơn)

1. **Nút "Gửi đơn nghỉ"** → mở modal:
   - Select loại: "Xin nghỉ phép" / "Đổi ca"
   - Date picker: chọn ngày áp dụng (chỉ cho chọn ngày tương lai hoặc hôm nay)
   - Nếu "Đổi ca": thêm dropdown chọn NV muốn đổi ca cùng (từ `getStoredStaff().filter(s => s.dang_lam_viec && s.id !== currentUser.nhan_vien_id)`)
   - Textarea lý do (bắt buộc, min 10 ký tự)
   - Nút "Gửi đơn" → lưu với `trang_thai: 'cho_duyet'` → gửi notification cho `chu_tiem`:
     ```
     addNotification({
       nhan_vien_id: 'all',  // hoặc ID chủ tiệm
       type: 'LEAVE_REQUEST',
       bill_id: don.id,
       customer_name: '',
       message: `${nhan_vien_ten} xin ${loai === 'nghi_phep' ? 'nghỉ phép' : 'đổi ca'} ngày ${ngay_ap_dung}`
     })
     ```

2. **Danh sách đơn của tôi**: hiện tất cả đơn của NV đang đăng nhập, sắp xếp mới nhất trước
   - Badge trạng thái: 🟡 Chờ duyệt / 🟢 Đã duyệt / 🔴 Từ chối
   - Nếu "Từ chối" → hiện lý do từ chối

#### C. View cho Chủ tiệm / Lễ tân (duyệt đơn)

1. **Danh sách đơn chờ duyệt**: filter `trang_thai === 'cho_duyet'`, sắp mới nhất trước
2. Mỗi đơn hiện: tên NV, loại đơn, ngày áp dụng, lý do
3. **2 nút hành động**:
   - ✅ **Duyệt**: 
     - Set `trang_thai: 'da_duyet'`, `nguoi_duyet_id/ten`
     - Nếu loại "nghỉ phép": tạo `LichCa` ngày đó cho NV với `ca: 'nghi'` (THS-100)
     - Nếu loại "đổi ca": swap `LichCa` giữa 2 NV ngày đó
     - Gửi notification cho NV: `type: 'LEAVE_APPROVED'`, message: "Đơn nghỉ ngày X đã được duyệt"
   - ❌ **Từ chối**:
     - Mở input nhập lý do từ chối (bắt buộc)
     - Set `trang_thai: 'tu_choi'`, `ly_do_tu_choi`
     - Gửi notification cho NV: `type: 'LEAVE_REJECTED'`, message: "Đơn nghỉ ngày X bị từ chối: {lý do}"

4. **Tab "Lịch sử đơn"**: tất cả đơn đã xử lý, filter theo tháng

#### D. Cập nhật Notification interface

**File:** `src/lib/bill-store.ts` (line 651)

```typescript
// Sửa type union:
export interface Notification {
  id: string
  nhan_vien_id: string      // 'all' = gửi cho tất cả
  type: 'ASSIGNED_TO_BILL' | 'LEAVE_REQUEST' | 'LEAVE_APPROVED' | 'LEAVE_REJECTED'
  bill_id: string            // dùng chung cho cả đơn nghỉ ID
  customer_name: string
  message: string
  created_at: string
  is_read: boolean
}
```

Sidebar notification bell đã có UI (`sidebar.tsx`). Chỉ cần thêm xử lý `nhan_vien_id === 'all'` — hiện notification cho mọi user.

#### E. Phân quyền
- `ky_thuat_vien`: chỉ thấy đơn của mình, chỉ gửi đơn
- `chu_tiem`, `le_tan`: thấy tất cả đơn, duyệt/từ chối
- KTV không có nút duyệt/từ chối

#### F. Test
- KTV gửi đơn nghỉ → chủ tiệm nhận notification → bấm duyệt → KTV nhận notification "đã duyệt"
- Kiểm tra lịch ca ngày đó đã chuyển thành "Nghỉ"
- Gửi đơn đổi ca giữa 2 NV → sau duyệt, lịch ca 2 người swap đúng
- Từ chối đơn → KTV thấy lý do từ chối
- KTV không thấy nút duyệt (chỉ thấy đơn của mình)

---

## 4. THS-004 (UI): Xem lịch sử thay đổi bill

### Tình trạng hiện tại
- DB migration `00001` đã có: bảng `nhat_ky_thay_doi` với đầy đủ fields
- Trigger function `fn_ghi_nhat_ky_thay_doi()` đã tự ghi audit log cho: `bill`, `bill_nhom`, `bill_dong`, `thanh_toan`, `nhan_vien`, `nhom_dich_vu`, `dich_vu`, `khach_hang`, `the_lieu_trinh`, `ca_lam_viec`, `phieu_thu_chi`, `phieu_kho`, `phieu_kho_dong`
- Type `NhatKyThayDoi` đã có trong `database.types.ts` (line 205)
- **Chưa có:** UI hiển thị audit log cho bill cụ thể

### Mục đích
Chủ tiệm bấm vào 1 bill → xem toàn bộ lịch sử thay đổi: ai sửa gì, lúc nào, giá trị cũ vs mới.

### Cần làm

#### A. Nút "Lịch sử thay đổi" trên bill detail

**File:** `src/app/bill/page.tsx` (hoặc component bill detail nếu đã tách)

Thêm nút/icon 🕐 "Lịch sử" trên header của bill detail view. Chỉ hiện cho `chu_tiem`.

#### B. Modal/Drawer lịch sử

Bấm "Lịch sử" → mở drawer/modal hiện timeline thay đổi:

```
┌─────────────────────────────────────────────────┐
│ 📋 Lịch sử thay đổi — Bill #B-1724...          │
├─────────────────────────────────────────────────┤
│                                                 │
│ 22/08 15:30 — Thanh toán                        │
│ Người thực hiện: Nguyễn Thị Mai Phương          │
│ • trang_thai: cho_thanh_toan → da_thanh_toan    │
│ • tong_bill: 0 → 850000                         │
│                                                 │
│ 22/08 14:45 — Sửa bill                          │
│ Người thực hiện: Trần Thu Thủy                  │
│ • giam_gia_bill: 0 → 100000                     │
│                                                 │
│ 22/08 14:20 — Tạo bill                          │
│ Người thực hiện: Trần Thu Thủy                  │
│ • Tạo mới bill cho khách Nguyễn Văn A           │
│                                                 │
│ --- Thay đổi bill_nhom ---                      │
│                                                 │
│ 22/08 14:25 — Thêm nhóm dịch vụ                │
│ • Nhóm: Nail — KTV: Mai Phương                  │
│ • hoa_hong: null → 382500                       │
│                                                 │
│ --- Thay đổi thanh_toan ---                     │
│                                                 │
│ 22/08 15:30 — Ghi nhận thanh toán               │
│ • phuong_thuc: tien_mat — so_tien: 750000       │
│                                                 │
└─────────────────────────────────────────────────┘
```

#### C. Logic query

**Vì app hiện tại dùng localStorage, chưa nối Supabase:**

Tạm thời (cho đến khi chuyển sang Supabase): ghi audit log vào localStorage.

```typescript
// Thêm vào bill-store.ts
export interface AuditEntry {
  id: string
  bang: string              // 'bill', 'bill_nhom', 'thanh_toan'
  ban_ghi_id: string        // bill ID hoặc bill_nhom ID
  hanh_dong: 'INSERT' | 'UPDATE' | 'DELETE'
  du_lieu_cu: Record<string, unknown> | null
  du_lieu_moi: Record<string, unknown> | null
  nguoi_thuc_hien: string   // tên người thực hiện
  thoi_gian: string         // ISO string
}

// Key: ths_audit_log
// Getter/setter: getStoredAuditLog() / saveStoredAuditLog()
```

**Ghi audit log tại các điểm:**
1. `saveStoredBills()` — khi tạo/sửa bill: so sánh old vs new, ghi diff
2. `handleConfirmPaymentSuccess()` — khi thanh toán: ghi INSERT thanh_toan
3. Khi hoàn tiền, hủy bill: ghi UPDATE bill với trạng thái mới

**Khi chuyển sang Supabase:** Xóa localStorage audit, query trực tiếp `nhat_ky_thay_doi` theo `ban_ghi_id = bill.id` AND `bang IN ('bill', 'bill_nhom', 'bill_dong', 'thanh_toan')`.

#### D. Format diff

Hàm helper format diff giữa `du_lieu_cu` và `du_lieu_moi`:

```typescript
function formatAuditDiff(old: Record<string, unknown> | null, new_: Record<string, unknown> | null): string[] {
  if (!old) return ['Tạo mới']
  if (!new_) return ['Xóa']
  
  const changes: string[] = []
  const allKeys = new Set([...Object.keys(old), ...Object.keys(new_)])
  
  for (const key of allKeys) {
    if (JSON.stringify(old[key]) !== JSON.stringify(new_[key])) {
      // Format giá trị tiền:
      if (key.includes('tien') || key.includes('tong') || key.includes('gia') || key.includes('hoa_hong')) {
        changes.push(`${key}: ${formatVND(old[key] as number)} → ${formatVND(new_[key] as number)}`)
      } else {
        changes.push(`${key}: ${old[key] ?? 'null'} → ${new_[key] ?? 'null'}`)
      }
    }
  }
  return changes
}
```

#### E. Phân quyền
- Chỉ `chu_tiem` thấy nút "Lịch sử thay đổi"
- `le_tan` và `ky_thuat_vien` không thấy

#### F. Test
- Tạo bill → sửa giảm giá → thanh toán → mở lịch sử → phải thấy 3 entries theo thứ tự thời gian
- Hoàn tiền bill → lịch sử phải ghi nhận thay đổi trạng thái
- Diff hiển thị đúng: giá trị tiền format VND, trạng thái hiện tiếng Việt

---

## Phụ lục: Tổng hợp localStorage keys mới

```
# Keys mới cho 4 tính năng trên
ths_phieu_kiem_ke     # PhieuKiemKe[]     (THS-093)
ths_lich_ca           # LichCa[]          (THS-100)
ths_don_nghi_phep     # DonNghiPhep[]     (THS-102)
ths_audit_log         # AuditEntry[]      (THS-004 UI) — tạm, xóa khi chuyển Supabase
```

## Phụ lục: Notification types cần thêm

```typescript
type NotificationType =
  | 'ASSIGNED_TO_BILL'     // đã có
  | 'LEAVE_REQUEST'        // mới — THS-102
  | 'LEAVE_APPROVED'       // mới — THS-102
  | 'LEAVE_REJECTED'       // mới — THS-102
```

Sidebar notification bell đã có UI lọc theo `nhan_vien_id`. Cần thêm xử lý `nhan_vien_id === 'all'` — hiện cho mọi user.

---

## Thứ tự thực hiện khuyến nghị

```
1. THS-100 (Lịch ca tuần)          ← THS-102 phụ thuộc vào đây
2. THS-102 (Đơn nghỉ phép / đổi ca)
3. THS-004 UI (Lịch sử thay đổi bill)
4. THS-093 (Kiểm kê kho)           ← độc lập, làm song song được
```
