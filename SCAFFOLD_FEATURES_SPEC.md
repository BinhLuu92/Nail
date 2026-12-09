# Spec hoàn thiện các tính năng đang ở trạng thái SCAFFOLD

> **TheStory CRM — Gửi Dev Antigravity**
> Ngày: 22/08/2026 | Ưu tiên: Trung bình
> Tài liệu này cover những tính năng **có khung UI nhưng data hoàn toàn rỗng hoặc logic giả**. Khác với "MỘT PHẦN" (có data nhưng thiếu persist) — các phần này cần viết logic từ đầu.

---

## Mục lục

1. [Năng lực nhân viên (Skill Matrix)](#1-năng-lực-nhân-viên-skill-matrix)
2. [Báo cáo tài chính — Hoàn thiện](#2-báo-cáo-tài-chính--hoàn-thiện)
3. [Doanh số cá nhân — Nối data thực](#3-doanh-số-cá-nhân--nối-data-thực)
4. [System Log (Admin)](#4-system-log-admin)
5. [Export Excel thực](#5-export-excel-thực)
6. [Tài khoản — Nối danh mục NV](#6-tài-khoản--nối-danh-mục-nv)

---

## 1. Năng lực nhân viên (Skill Matrix)

### Tình trạng hiện tại
- **File:** `src/app/danh-muc/nang-luc/page.tsx`
- Có UI bảng matrix (NV x Nhóm dịch vụ) với nút toggle
- **NHƯNG** cả 3 mảng data đều rỗng: `mockStaff = []`, `mockGroups = []`, `mockSkills = []`
- Không đọc từ `getStoredStaff()` hay `getStoredServiceGroups()` dù chúng đã tồn tại
- Không persist — toggle chỉ thay đổi state local

### Mục đích tính năng
Bảng năng lực cho biết **nhân viên nào có thể làm nhóm dịch vụ nào** (VD: Mai Phương làm được Nail + Lash, Thu Thủy chỉ làm Nail). Dùng để:
- Khi gắn NV vào bill ở trang Booking, chỉ hiện NV có năng lực phù hợp
- Chủ tiệm biết NV nào cần đào tạo thêm

### Cần làm

#### A. Thêm interface vào `bill-store.ts`

```typescript
export interface NangLucNhanVien {
  id: string
  nhan_vien_id: string
  nhom_dich_vu_id: string
  cap_do: 'chua_biet' | 'dang_hoc' | 'lam_duoc' | 'thanh_thao'
}
```

**localStorage key:** `ths_skill_matrix` → `NangLucNhanVien[]`

Thêm helpers: `getStoredSkillMatrix()`, `saveStoredSkillMatrix()`

Dispatch event: `storage_skill_matrix_updated`

#### B. Sửa `danh-muc/nang-luc/page.tsx`

1. **Thay mảng rỗng:**
   - `mockStaff` → `getStoredStaff().filter(nv => nv.dang_lam_viec)` (chỉ NV đang làm)
   - `mockGroups` → `getStoredServiceGroups().filter(g => !g.da_xoa)` (chỉ nhóm chưa xóa)
   - `mockSkills` → `getStoredSkillMatrix()`

2. **Bảng matrix:**
   - Cột = Nhóm dịch vụ (Nail, Lash, Mày, Spa, Khác...)
   - Hàng = Nhân viên
   - Ô giao = Cấp độ năng lực

3. **Thao tác trên ô:**
   - Bấm vào ô → cycle qua các cấp độ: `chua_biet` → `dang_hoc` → `lam_duoc` → `thanh_thao` → `chua_biet`
   - Mỗi cấp có màu khác nhau:

   | Cấp độ | Hiển thị | Màu |
   |---|---|---|
   | `chua_biet` | — | Xám nhạt |
   | `dang_hoc` | Đang học | Vàng |
   | `lam_duoc` | Làm được | Xanh lá nhạt |
   | `thanh_thao` | Thành thạo | Xanh lá đậm |

4. **Persist:** Mỗi lần toggle → cập nhật mảng `NangLucNhanVien` → gọi `saveStoredSkillMatrix()`

5. **Auto-refresh:** Listen event `storage_staff_updated` và `storage_services_updated` để tự cập nhật khi thêm NV hoặc nhóm DV mới

#### C. Phân quyền
- `chu_tiem`: xem + sửa
- `le_tan`: xem, không sửa
- `ky_thuat_vien`: xem, không sửa

---

## 2. Báo cáo tài chính — Hoàn thiện

### Tình trạng hiện tại
- **File:** `src/app/bao-cao/page.tsx`
- **Hoạt động:** Doanh thu và hoa hồng tính từ bill thực (`ths_bills`)
- **Scaffold:** Chi phí vận hành (`luongCung`, `vatTuTieuHao`, `chiPhiCoDinh`) đều hardcode = 0
- **Scaffold:** Không có UI nhập chi phí
- **Scaffold:** Default tháng hardcode `'2026-07'`

### Cần làm

#### A. Thêm interface chi phí vận hành vào `bill-store.ts`

```typescript
export interface ChiPhiThang {
  id: string
  thang: string              // "2026-08" (YYYY-MM)
  luong_cung: number         // Tổng lương cứng tháng đó
  vat_tu_tieu_hao: number    // Chi phí vật tư tiêu hao
  chi_phi_co_dinh: number    // Thuê mặt bằng, điện nước...
  ghi_chu?: string
  updated_at: string         // ISO string
}
```

**localStorage key:** `ths_monthly_costs` → `ChiPhiThang[]`

#### B. Sửa `bao-cao/page.tsx`

1. **Default tháng:** Lấy tháng hiện tại thay vì hardcode
   ```typescript
   const now = new Date()
   const defaultMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
   ```

2. **Thêm section "Chi phí vận hành"** phía trên bảng lợi nhuận:
   - 3 ô input: Lương cứng | Vật tư tiêu hao | Chi phí cố định
   - Đọc từ `ths_monthly_costs` theo tháng đang chọn
   - Khi sửa → auto-save vào localStorage
   - Nếu tháng chưa có record → tạo mới với giá trị = 0

3. **Công thức lợi nhuận (đã đúng, chỉ cần nối data):**
   ```
   Lợi nhuận = Doanh thu - Hoa hồng NV - Lương cứng - Vật tư - Chi phí cố định
   ```

4. **Thêm dòng "Tổng lương cứng" tự tính (optional):**
   - Đọc `getStoredStaff()`, cộng `luong_cung` của tất cả NV `dang_lam_viec`
   - Hiện gợi ý: "Tổng lương cứng theo danh mục: xxx đ" — người dùng có thể dùng hoặc sửa lại

#### C. Phân quyền
- Chỉ `chu_tiem` mới thấy trang báo cáo (đã có permission `xem_bao_cao_tong`)
- Không thay đổi gì

---

## 3. Doanh số cá nhân — Nối data thực

### Tình trạng hiện tại
- **File:** `src/app/doanh-so-ca-nhan/page.tsx`
- **Hoạt động:** Tính doanh số + hoa hồng từ bill thực
- **Scaffold:** `staffList` hardcode 3 người, KHÔNG dùng `getStoredStaff()`
- **Bug:** KTV role luôn mặc định `nv-1` bất kể user đang login là ai
- **Thiếu:** Không có filter theo tháng — hiện tất cả bill mọi thời điểm

### Cần làm

#### A. Thay staffList hardcode

```diff
- const staffList = [
-   { id: 'nv-1', name: '...' },
-   ...
- ]
+ const staffList = getStoredStaff()
+   .filter(nv => nv.dang_lam_viec)
+   .map(nv => ({ id: nv.id, name: nv.ho_ten }))
```

#### B. Fix KTV role mapping

```diff
- if (role === 'ky_thuat_vien') setSelectedStaff('nv-1')
+ if (role === 'ky_thuat_vien') {
+   const user = getCurrentUser()
+   if (user?.nhan_vien_id) setSelectedStaff(user.nhan_vien_id)
+ }
```

#### C. Thêm filter theo tháng

- Thêm month picker giống trang `bao-cao` (dropdown hoặc input `type="month"`)
- Default = tháng hiện tại
- Filter bill theo `created_at` (ISO timestamp) thuộc tháng được chọn
- Hiện tổng doanh số + hoa hồng **của tháng đó**

#### D. Listen sự kiện cập nhật

```typescript
useEffect(() => {
  const handle = () => setStaffList(getStoredStaff().filter(...))
  window.addEventListener('storage_staff_updated', handle)
  return () => window.removeEventListener('storage_staff_updated', handle)
}, [])
```

---

## 4. System Log (Admin)

### Tình trạng hiện tại
- **File:** `src/app/admin/log/page.tsx`
- `mockLogs: LogItem[] = []` — mảng rỗng, bảng không có dòng nào
- Nút "Refresh Log" reset về mảng rỗng
- Không kết nối bất kỳ data source nào

### Mục đích tính năng
Ghi lại các hành động quan trọng trong hệ thống để chủ tiệm kiểm tra:
- Ai tạo/sửa/xóa bill
- Ai mở ca / kết ca
- Ai nạp tiền vào thẻ khách
- Ai thay đổi phân quyền

### Cần làm

#### A. Thêm interface vào `bill-store.ts`

```typescript
export interface SystemLog {
  id: string
  action: string           // 'TAO_BILL' | 'XOA_BILL' | 'MO_CA' | 'KET_CA' | 'NAP_THE' | 'SUA_QUYEN' | ...
  mo_ta: string            // "Lễ tân Ngọc Ánh tạo bill BILL-0985 cho khách Nguyễn Văn A"
  nguoi_thuc_hien: string  // Tên người thực hiện
  vai_tro: string          // 'chu_tiem' | 'le_tan' | 'ky_thuat_vien'
  doi_tuong_id?: string    // ID bill / khách / NV liên quan
  created_at: string       // ISO string
}
```

**localStorage key:** `ths_system_logs` → `SystemLog[]`

#### B. Hàm ghi log

```typescript
export function addSystemLog(log: Omit<SystemLog, 'id' | 'created_at'>): void {
  const logs = getStoredSystemLogs()
  const newLog: SystemLog = {
    ...log,
    id: `log-${Date.now()}`,
    created_at: new Date().toISOString(),
  }
  // Giữ tối đa 500 log gần nhất
  const updated = [newLog, ...logs].slice(0, 500)
  saveStoredSystemLogs(updated)
}
```

#### C. Gắn ghi log vào các hành động quan trọng

Gọi `addSystemLog()` tại các điểm sau:

| Hành động | File | Vị trí |
|---|---|---|
| Tạo/sửa bill | `bill/tao/page.tsx` | `handleSaveDraft()` và `handleConfirmPaymentSuccess()` |
| Xóa bill (soft delete) | `bill/page.tsx` | Hàm xóa bill |
| Mở ca / Kết ca | `ca-lam-viec/page.tsx` | Hàm mở ca và kết ca |
| Nạp tiền thẻ KH | `khach-hang/page.tsx` | Sau khi nạp thẻ thành công |
| Thay đổi phân quyền | `admin/phan-quyen/page.tsx` | Hàm lưu permission |
| Tạo/xóa tài khoản | `admin/tai-khoan/page.tsx` | Hàm tạo và xóa account |

#### D. Sửa `admin/log/page.tsx`

1. Thay `mockLogs = []` → `getStoredSystemLogs()`
2. Nút "Refresh" → gọi lại `getStoredSystemLogs()` và set state
3. Filter theo:
   - **Hành động** (dropdown: Tất cả / Tạo bill / Xóa bill / Mở ca / ...)
   - **Người thực hiện** (dropdown danh sách NV)
   - **Ngày** (date picker)
4. Hiện bảng log với cột: Thời gian | Người | Vai trò | Hành động | Mô tả

#### E. Phân quyền
- Chỉ `chu_tiem` mới thấy trang log (đã có permission `xem_log_he_thong`)

---

## 5. Export Excel thực

### Tình trạng hiện tại
- **File:** `src/app/bao-cao/page.tsx`
- Nút "Xuất Bảng Lương Excel" chỉ gọi `alert()` — không tạo file gì cả
- Thư viện `xlsx` đã được cài (dùng cho import voucher ở `danh-muc/voucher/page.tsx`)

### Cần làm

#### A. Thay `alert()` bằng export thực

**File:** `src/app/bao-cao/page.tsx` → hàm `handleExportExcelPayroll()`

Dùng thư viện `xlsx` (đã cài sẵn) để tạo file `.xlsx`:

```typescript
import * as XLSX from 'xlsx'

function handleExportExcelPayroll() {
  // Sheet 1: Tổng hợp doanh thu
  const sheetDoanhThu = [
    ['Báo cáo doanh thu tháng', selectedMonth],
    [''],
    ['Tổng doanh thu', doanhThu],
    ['Tổng hoa hồng NV', hoaHong],
    ['Lương cứng', luongCung],
    ['Vật tư tiêu hao', vatTuTieuHao],
    ['Chi phí cố định', chiPhiCoDinh],
    ['Lợi nhuận ròng', loiNhuan],
  ]

  // Sheet 2: Bảng lương từng NV
  const sheetBangLuong = [
    ['Tên NV', 'Lương cứng', 'Hoa hồng', 'Tổng nhận'],
    ...staffPayrollData.map(nv => [nv.ten, nv.luong, nv.hoaHong, nv.tong])
  ]

  // Sheet 3: Chi tiết bill
  const sheetBills = [
    ['Mã bill', 'Khách hàng', 'Ngày', 'Tổng tiền', 'Trạng thái'],
    ...filteredBills.map(b => [b.id, b.customer_name, b.created_at, tongTien, b.status])
  ]

  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(sheetDoanhThu), 'Doanh Thu')
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(sheetBangLuong), 'Bảng Lương')
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(sheetBills), 'Chi Tiết Bill')

  XLSX.writeFile(wb, `BaoCao_${selectedMonth}.xlsx`)
}
```

#### B. Thêm nút export ở trang Doanh số cá nhân

**File:** `src/app/doanh-so-ca-nhan/page.tsx`

Thêm nút "Xuất Excel" export doanh số + hoa hồng của NV đang chọn, theo tháng đang chọn.

---

## 6. Tài khoản — Nối danh mục NV

### Tình trạng hiện tại
- **File:** `src/app/admin/tai-khoan/page.tsx`
- Chức năng CRUD tài khoản hoạt động tốt
- **Scaffold:** Dropdown "Liên kết nhân viên" dùng `mockStaffList` hardcode 3 người, KHÔNG đọc từ `getStoredStaff()`

### Cần làm

Thay:

```diff
- const mockStaffList = [
-   { id: 'nv-1', ho_ten: '...' },
-   { id: 'nv-2', ho_ten: '...' },
-   { id: 'nv-3', ho_ten: '...' },
- ]
+ const [staffList, setStaffList] = useState<NhanVien[]>([])
+ useEffect(() => {
+   setStaffList(getStoredStaff().filter(nv => nv.dang_lam_viec))
+   const handle = () => setStaffList(getStoredStaff().filter(nv => nv.dang_lam_viec))
+   window.addEventListener('storage_staff_updated', handle)
+   return () => window.removeEventListener('storage_staff_updated', handle)
+ }, [])
```

Chỉ sửa **1 chỗ**, không ảnh hưởng logic còn lại.

---

## Tổng hợp thay đổi theo file

| File | Thay đổi | Độ phức tạp |
|---|---|---|
| `src/lib/bill-store.ts` | Thêm interface: `NangLucNhanVien`, `ChiPhiThang`, `SystemLog`. Thêm helpers get/save. Thêm `addSystemLog()`. | Vừa |
| `src/app/danh-muc/nang-luc/page.tsx` | Viết lại gần hết: nối `getStoredStaff()` + `getStoredServiceGroups()`, toggle cycle 4 cấp, persist | Cao |
| `src/app/bao-cao/page.tsx` | Thêm section chi phí vận hành, fix default tháng, thay `alert()` bằng XLSX export thực | Vừa |
| `src/app/doanh-so-ca-nhan/page.tsx` | Thay hardcode staff → `getStoredStaff()`, fix KTV mapping, thêm month filter | Thấp |
| `src/app/admin/log/page.tsx` | Thay mảng rỗng → `getStoredSystemLogs()`, thêm filter | Vừa |
| `src/app/admin/tai-khoan/page.tsx` | Thay `mockStaffList` → `getStoredStaff()` | Rất thấp |
| Nhiều file khác | Gắn `addSystemLog()` tại các điểm hành động quan trọng | Thấp (mỗi chỗ 3-5 dòng) |

---

## Thứ tự ưu tiên

1. **Tài khoản — nối NV** → 5 phút, sửa 1 chỗ, hết lỗi liên kết NV sai
2. **Doanh số cá nhân — nối data** → 15 phút, fix 3 bug, thêm month filter
3. **Báo cáo — chi phí + export Excel** → ảnh hưởng trực tiếp vận hành
4. **System Log** → cần gắn `addSystemLog()` nhiều chỗ, nhưng từng chỗ đơn giản
5. **Năng lực NV** → viết lại nhiều nhất, nhưng optional cho vận hành hàng ngày

---

## Lưu ý chung

- **Staff list phải luôn đọc từ `getStoredStaff()`** — KHÔNG hardcode ở bất kỳ đâu. Nếu thấy `mockStaffList` hoặc array NV hardcode ở file nào → thay hết.
- **Thư viện `xlsx` đã cài sẵn** — import bằng `import * as XLSX from 'xlsx'`, không cần cài thêm.
- **ISO timestamp** — mọi thời gian lưu mới phải dùng `new Date().toISOString()`.
- **Listen event pattern:** Mọi page đọc data từ localStorage nên listen event tương ứng (`storage_xxx_updated`) để tự refresh khi data thay đổi từ tab/page khác.
