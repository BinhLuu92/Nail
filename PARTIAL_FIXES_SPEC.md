# Spec: Sửa các ticket PARTIAL + SCAFFOLD còn tồn đọng

> **TheStory CRM — Gửi Dev Antigravity**
> Ngày: 23/08/2026 | Re-audit lần 3
> Tài liệu này cover **16 ticket PARTIAL** và **6 ticket SCAFFOLD** cần hoàn thiện.
> Prerequisite: hoàn thành [BLOCKING_FIXES_SPEC.md](BLOCKING_FIXES_SPEC.md) trước (auth, types, `any`).

---

## Bản đồ tổng thể sau re-audit

| Trạng thái | Tickets | Ghi chú |
|-----------|---------|---------|
| **DONE** | 20 | THS-003, 004, 005, 022, 030, 032, 050, 052, 060, 061, 080, 081, 090, 091, 092, 093, 100, 102, 103, 111 |
| **PARTIAL** | 16 | Có code nhưng thiếu logic/tính năng cụ thể |
| **SCAFFOLD** | 6 | Chỉ có UI shell, thiếu backend/logic |
| **MISSING** | 3 | THS-071, 072, 112 — phát hiện mới |
| **Đã fix (trước đây MISSING)** | 3 | Nằm trong DONE |

---

## A. VẤN ĐỀ XUYÊN SUỐT — ảnh hưởng ~10 tickets cùng lúc

### A1. localStorage → Supabase (ảnh hưởng: THS-010, 011, 012, 020, 021, 031, 033, 110)

**Vấn đề:** Các trang danh mục, khách hàng, bill đều đọc/ghi qua `getStored*/saveStored*` trong `bill-store.ts`. API routes đã có và dùng Supabase, nhưng frontend vẫn call localStorage trước, chỉ fallback fetch API.

**Cần làm:**

Đảo ngược ưu tiên data source: **Supabase first, localStorage fallback (offline only)**.

Pattern chuẩn cho mỗi page:

```typescript
// TRƯỚC (sai — localStorage first):
const [data, setData] = useState(getStoredXxx())
useEffect(() => {
  fetch('/api/xxx').then(res => res.json())
    .then(d => { if (d.length > 0) setData(d); else setData(getStoredXxx()) })
    .catch(() => setData(getStoredXxx()))
}, [])

// SAU (đúng — Supabase first):
const [data, setData] = useState<Xxx[]>([])
const [loading, setLoading] = useState(true)

useEffect(() => {
  fetch('/api/xxx')
    .then(res => res.json())
    .then(d => {
      setData(d)
      localStorage.setItem('ths_xxx_cache', JSON.stringify(d)) // cache for offline
    })
    .catch(() => {
      // Offline fallback
      const cached = localStorage.getItem('ths_xxx_cache')
      if (cached) setData(JSON.parse(cached))
    })
    .finally(() => setLoading(false))
}, [])
```

**Danh sách file cần sửa:**

| File | Hàm localStorage cần đảo | API route tương ứng |
|------|--------------------------|---------------------|
| `src/app/danh-muc/dich-vu/page.tsx` | `getStoredServices()`, `getStoredServiceGroups()` | Cần tạo `/api/services` |
| `src/app/danh-muc/nhan-vien/page.tsx` | `getStoredStaff()` | Cần tạo `/api/staff` |
| `src/app/danh-muc/nang-luc/page.tsx` | `getStoredSkillMatrix()` | Cần tạo `/api/skill-matrix` |
| `src/app/khach-hang/page.tsx` | `getStoredCustomers()` | Cần tạo `/api/customers` |
| `src/app/bill/page.tsx` | `getStoredBills()` | `/api/bills` (đã có) |
| `src/app/bill/tao/page.tsx` | `getStoredBills()` | `/api/bills` (đã có) |
| `src/app/bao-cao/page.tsx` | `getStoredMonthlyCosts()` | Cần tạo `/api/costs` |
| `src/app/admin/log/page.tsx` | `getStoredSystemLogs()` | Đã có `he_thong_log` table |

**API routes cần tạo mới (4 routes):**

1. `/api/services/route.ts` — GET/POST cho `nhom_dich_vu` + `dich_vu`
2. `/api/staff/route.ts` — GET/POST cho `nhan_vien`
3. `/api/skill-matrix/route.ts` — GET/POST cho `nv_dich_vu`
4. `/api/customers/route.ts` — GET/POST cho `khach_hang`

Mỗi route phải có: `withLogging()`, Zod validation, không `any`.

### A2. Tạo bảng chi_phi trên Supabase (ảnh hưởng: THS-110)

Hiện tại chi phí cố định nhập 3 ô đơn giản lưu localStorage. Cần migration mới:

```sql
-- Migration 00011: chi_phi (fixed costs)
CREATE TABLE IF NOT EXISTS chi_phi (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ten TEXT NOT NULL,                    -- "Mặt bằng", "Điện nước", "Marketing"
    so_tien INTEGER NOT NULL DEFAULT 0,   -- VND
    ky_phan_bo TEXT NOT NULL DEFAULT 'thang', -- 'thang', 'quy'
    thang INTEGER NOT NULL,               -- 1-12
    nam INTEGER NOT NULL,                 -- 2026
    ghi_chu TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE chi_phi ENABLE ROW LEVEL SECURITY;
CREATE POLICY policy_chu_tiem_all_chi_phi ON chi_phi FOR ALL
    USING (current_user_role() = 'chu_tiem');

-- DOWN
-- DROP TABLE IF EXISTS chi_phi;
```

---

## B. TICKET-BY-TICKET — Phần cụ thể còn thiếu

---

### THS-001 · Khởi tạo dự án · PARTIAL

**Đã có:** Next.js 16, TS, Tailwind 4, Zod, Vitest, Supabase client
**Còn thiếu:**

| # | Thiếu | Cách fix |
|---|-------|----------|
| 1 | shadcn/ui chưa cài | `npx shadcn@latest init` rồi dần migrate component tự viết sang shadcn |
| 2 | Prettier chưa cài | `npm i -D prettier` + tạo `.prettierrc` |
| 3 | Husky chưa cài | `npm i -D husky` + `npx husky init` + thêm pre-commit hook chạy `npx tsc --noEmit && npx prettier --check .` |
| 4 | PWA manifest + service worker | Tạo `public/manifest.json` + `public/sw.js` + thêm `<link rel="manifest">` vào layout |

**Lưu ý:** shadcn/ui yêu cầu `@radix-ui/*` packages. Chỉ cài component nào dùng, không cài hết. Ưu tiên: `Button`, `Dialog`, `Select`, `Input`, `Table`, `Tabs`, `Toast`.

---

### THS-002 · Auth · PARTIAL → xem [BLOCKING_FIXES_SPEC.md](BLOCKING_FIXES_SPEC.md) Task 1

Đã có spec riêng. Không lặp lại ở đây.

---

### THS-010 · Danh mục dịch vụ · PARTIAL

**Đã có:** CRUD UI, nhóm dịch vụ, dịch vụ con
**Còn thiếu:**

| # | Thiếu | Spec |
|---|-------|------|
| 1 | CSV import giả (hardcoded) | Phải parse file CSV thật |
| 2 | Data từ localStorage | Chuyển sang Supabase (mục A1) |

**CSV import thật:**

```typescript
import * as XLSX from 'xlsx'

async function handleCsvImport(file: File) {
  const data = await file.arrayBuffer()
  const wb = XLSX.read(data, { type: 'array' })
  const ws = wb.Sheets[wb.SheetNames[0]]
  const rows = XLSX.utils.sheet_to_json<Record<string, string>>(ws)

  const report = { total: rows.length, success: 0, errors: 0, errorRows: [] as number[] }

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]
    const ten = row['Tên dịch vụ'] || row['ten_dich_vu']
    const gia = parseInt(row['Giá'] || row['gia_niem_yet'] || '0')
    const nhom = row['Nhóm'] || row['nhom_dich_vu']

    if (!ten || !nhom || isNaN(gia)) {
      report.errors++
      report.errorRows.push(i + 2) // +2 vì header + 0-indexed
      continue
    }

    try {
      await fetch('/api/services', {
        method: 'POST',
        body: JSON.stringify({ action: 'import', ten_dich_vu: ten, gia_niem_yet: gia, nhom_dich_vu: nhom })
      })
      report.success++
    } catch {
      report.errors++
      report.errorRows.push(i + 2)
    }
  }

  // Rule 4.5: xuất report
  console.log(JSON.stringify(report))
  alert(`Import xong: ${report.success} thành công, ${report.errors} lỗi`)
}
```

---

### THS-011 · Quản lý nhân viên · PARTIAL

**Đã có:** Add/edit/toggle (soft delete), `dang_lam_viec` flag
**Còn thiếu:** Data từ localStorage → chuyển Supabase (mục A1)

Không có fix đặc biệt ngoài A1.

---

### THS-012 · Bảng năng lực NV × dịch vụ · PARTIAL

**Đã có:** Skill matrix page UI, mappings nv × nhóm dịch vụ
**Còn thiếu:**

| # | Thiếu | Spec |
|---|-------|------|
| 1 | Data từ localStorage | Chuyển Supabase (mục A1) |
| 2 | Bill dropdown không filter KTV theo capability | Xem THS-031 bên dưới |

---

### THS-020 · CRUD khách hàng · PARTIAL

**Đã có:** Search (cả endsWith cho 3 số cuối), add/edit, tier badge
**Còn thiếu:**

| # | Thiếu | Spec |
|---|-------|------|
| 1 | Chuẩn hóa SĐT về VN format | Thêm hàm normalize |
| 2 | Chặn trùng SĐT | Check trước khi insert |
| 3 | Data từ localStorage | Chuyển Supabase (mục A1) |

**Chuẩn hóa SĐT:**

```typescript
// src/lib/phone-utils.ts
export function normalizePhone(raw: string): string {
  let cleaned = raw.replace(/[\s\-().]/g, '')

  // +84... → 0...
  if (cleaned.startsWith('+84')) cleaned = '0' + cleaned.slice(3)
  // 84... (no plus) → 0...
  if (cleaned.startsWith('84') && cleaned.length === 11) cleaned = '0' + cleaned.slice(2)

  // Validate: 10 digits starting with 0
  if (!/^0\d{9}$/.test(cleaned)) {
    throw new Error('Số điện thoại không hợp lệ. Yêu cầu 10 chữ số bắt đầu bằng 0.')
  }

  return cleaned
}
```

**Chặn trùng SĐT:**

```typescript
const handleAddCustomer = () => {
  const normalizedPhone = normalizePhone(newSdt)

  // Check trùng
  const existing = customers.find(c => c.sdt === normalizedPhone)
  if (existing) {
    alert(`SĐT ${normalizedPhone} đã tồn tại — khách "${existing.ho_ten}". Không thể thêm trùng.`)
    return
  }

  // ... proceed to save
}
```

---

### THS-021 · Hồ sơ khách · PARTIAL

**Đã có:** Card grid, tier badge, total spend, card balance
**Còn thiếu:**

| # | Thiếu | Spec |
|---|-------|------|
| 1 | Trang chi tiết khách | Tạo route `/khach-hang/[id]` hoặc drawer/modal detail |
| 2 | Lịch sử bill | Query bill theo `customer_phone` |
| 3 | Hiển thị `lan_den_cuoi` | Đã có field, chỉ cần hiện |
| 4 | KTV hay phục vụ | Đếm từ `bill_nhom.nhan_vien_id` |

**Detail panel/modal cần hiện:**

```
┌──────────────────────────────────────────┐
│ Nguyễn Văn A                    Vàng VIP │
│ 0901234567 · Sinh nhật: 15/03            │
│                                          │
│ Tổng chi tiêu: 12.500.000đ              │
│ Số lần ghé: 24 · Lần cuối: 20/08/2026   │
│ Số dư thẻ: 2.000.000đ                   │
│ KTV hay phục vụ: Linh (12 lần)           │
│                                          │
│ ─── Lịch sử bill ────────────────────── │
│ #B-260820-01  20/08  850.000đ  Linh      │
│ #B-260815-03  15/08  520.000đ  Hoa       │
│ ...                                      │
└──────────────────────────────────────────┘
```

**Logic KTV hay phục vụ:**

```typescript
function getFrequentKTV(customerPhone: string, bills: BillData[], staffList: NhanVien[]) {
  const ktvCount: Record<string, number> = {}

  bills
    .filter(b => b.customer_phone === customerPhone && b.status === 'da_thanh_toan')
    .forEach(b => b.groups.forEach(g => {
      ktvCount[g.nhan_vien_id] = (ktvCount[g.nhan_vien_id] || 0) + 1
    }))

  const sorted = Object.entries(ktvCount).sort((a, b) => b[1] - a[1])
  if (sorted.length === 0) return null

  const [ktvId, count] = sorted[0]
  const staff = staffList.find(s => s.id === ktvId)
  return { name: staff?.ho_ten || 'N/A', count }
}
```

---

### THS-031 · Màn hình tạo bill · PARTIAL

**Đã có:** Multi-group, KTV per group, sửa giá, tổng phụ/TOTAL realtime, offline draft
**Còn thiếu:**

| # | Thiếu | Spec |
|---|-------|------|
| 1 | KTV dropdown filter theo `nv_dich_vu` capability | Xem code bên dưới |
| 2 | UI ghi đè KTV per line (`nv_ghi_de_id`) | Menu phụ trên mỗi dòng |
| 3 | Data từ localStorage | Chuyển Supabase (mục A1) |

**Filter KTV theo capability:**

Khi chọn nhóm dịch vụ cho 1 group, dropdown KTV chỉ hiện NV có mapping trong `nv_dich_vu`:

```typescript
const getEligibleStaff = (nhomDichVuId: string) => {
  // skillMatrix = nv_dich_vu records
  const eligible = skillMatrix
    .filter(m => m.nhom_dich_vu_id === nhomDichVuId)
    .map(m => m.nhan_vien_id)

  return staffList.filter(s => eligible.includes(s.id) && s.dang_lam_viec)
}

// Trong dropdown:
<select onChange={e => handleChangeGroupKTV(groupIdx, e.target.value)}>
  <option value="">-- Chọn KTV --</option>
  {getEligibleStaff(group.nhom_dich_vu_id).map(staff => (
    <option key={staff.id} value={staff.id}>{staff.ho_ten}</option>
  ))}
</select>
```

**UI ghi đè KTV per line item:**

Trên mỗi `LineItem`, thêm icon nhỏ (ví dụ `UserCog`) bên phải. Tap → dropdown chọn KTV khác. Khi chọn → set `item.nv_ghi_de_id = selectedStaffId`.

Không bày mặc định, chỉ hiện khi tap icon → tránh làm rối UI mobile.

---

### THS-033 · Đóng bill · PARTIAL

**Đã có:** Snapshot hoa hồng (`ty_le_hh_snapshot`, `hoa_hong`), tính toán tổng
**Còn thiếu:**

| # | Thiếu | Spec |
|---|-------|------|
| 1 | Check ca đang mở trước khi đóng | Block nếu không có ca `dang_mo` |
| 2 | Block thanh toán thiếu | Tổng TT < tổng bill → chặn |
| 3 | Transaction (khi có Supabase thật) | Wrap trong `supabase.rpc()` hoặc transaction |

**Check ca đang mở:**

```typescript
const handleCloseBill = () => {
  // 1. Kiểm tra ca đang mở
  const activeCa = shifts.find(s => s.trang_thai === 'dang_mo')
  if (!activeCa) {
    alert('Không có ca đang mở! Vui lòng mở ca trước khi đóng bill.')
    return
  }

  // 2. Kiểm tra thanh toán đủ
  const totalBill = calculateBillTotal()
  const totalPaid = (cashAmount || 0) + (transferAmount || 0) + (vipCardDeduction || 0) + (depositUsed || 0)
  if (totalPaid < totalBill) {
    alert(`Thanh toán thiếu ${formatVND(totalBill - totalPaid)}. Vui lòng nhập đủ hoặc đánh dấu ghi nợ.`)
    return
  }

  // 3. Block overpayment
  if (totalPaid > totalBill) {
    alert(`Tổng thanh toán (${formatVND(totalPaid)}) vượt tổng bill (${formatVND(totalBill)}). Vui lòng kiểm tra lại.`)
    return
  }

  // 4. Proceed...
}
```

---

### THS-034 · Hủy bill / hoàn tiền · PARTIAL

**Đã có:** Tạo bill điều chỉnh với `bill_dieu_chinh_cho_id` + giá trị âm
**Còn thiếu:**

| # | Thiếu | Spec |
|---|-------|------|
| 1 | Bill gốc vẫn bị sửa inline (`refund_amount`, `refunded_at`, status → `da_hoan_tien`) | Phải IMMUTABLE |

**Cách fix:**

Bill gốc `da_thanh_toan` → KHÔNG ĐƯỢC set `status = 'da_hoan_tien'` hay ghi `refund_amount` lên bill gốc. Trigger DB đã chặn UPDATE trên bill `da_thanh_toan`, nên code frontend ghi lên localStorage sẽ lệch DB.

Thay vào đó:
- Bill gốc giữ nguyên `status = 'da_thanh_toan'`
- Bill điều chỉnh (đã tạo đúng) mang thông tin hoàn tiền
- Để biết bill gốc đã hoàn → query: `SELECT * FROM bill WHERE bill_dieu_chinh_cho_id = '<bill_goc_id>'`
- Frontend: hiện badge "Đã hoàn tiền" nếu tồn tại bill điều chỉnh, không ghi field lên bill gốc

```typescript
// Xóa các dòng sau khỏi logic hoàn tiền:
// ❌ bill.refund_amount = amount
// ❌ bill.refunded_at = new Date().toISOString()
// ❌ bill.status = 'da_hoan_tien'

// Thay bằng: chỉ check bill điều chỉnh
const isRefunded = (billId: string) => bills.some(b => b.bill_dieu_chinh_cho_id === billId)
```

---

### THS-040 · Thanh toán nhiều phương thức · PARTIAL

**Đã có:** Cash + transfer split, VIP card deduction
**Còn thiếu:**

| # | Thiếu | Spec |
|---|-------|------|
| 1 | Block overpayment | Đã cover trong THS-033 ở trên |

Không cần fix riêng — logic nằm trong `handleCloseBill()`.

---

### THS-051 · Bảng lương hoa hồng theo kỳ · PARTIAL

**Đã có:** Commission per KTV trong báo cáo tháng, Excel export, snapshot values
**Còn thiếu:**

| # | Thiếu | Spec |
|---|-------|------|
| 1 | Custom date range picker (start → end) | Thêm 2 date inputs thay vì chỉ month picker |

**Cách fix:**

Trong `bao-cao/page.tsx` (hoặc trang riêng `/bao-cao/hoa-hong`):

```typescript
const [startDate, setStartDate] = useState(firstDayOfMonth)
const [endDate, setEndDate] = useState(today)

// Filter bills by date range instead of just month
const filteredBills = bills.filter(b => {
  const d = b.updated_at || b.created_at
  return d >= startDate && d <= endDate + 'T23:59:59'
})
```

UI: 2 date inputs dạng `<input type="date">` cạnh nhau, nút "Xem" để apply.

---

### THS-101 · Check-in / check-out · PARTIAL

**Đã có:** Check-in/out, so sánh với `lich_ca` cho đi trễ, badge "ĐI TRỄ"
**Còn thiếu:**

| # | Thiếu | Spec |
|---|-------|------|
| 1 | Proxy check-in cho phép owner/reception chấm hộ | Brief nói "không chấm hộ" nhưng thực tế tiệm cần |
| 2 | Cảnh báo quên check-out | NV check-in mà không check-out cuối ngày |

**Quyết định proxy check-in:** Brief nói tự chấm (ràng buộc theo user đăng nhập), nhưng thực tế chủ tiệm/lễ tân cần chấm hộ khi NV quên. **Giữ nguyên logic hiện tại** (owner/reception chấm hộ được) nhưng thêm log ghi rõ ai chấm hộ:

```typescript
const handleCheckIn = (staffId: string) => {
  const isProxy = currentUser?.nhan_vien_id !== staffId
  // ... existing check-in logic ...
  if (isProxy) {
    addSystemLog({
      action: 'PROXY_CHECK_IN',
      message: `${currentUser?.ho_ten} chấm công hộ cho NV ${staffId}`,
      nhan_vien_id: currentUser?.id
    })
  }
}
```

**Cảnh báo quên check-out:**

Khi chủ tiệm/lễ tân mở trang chấm công, scan tất cả record ngày hôm nay:

```typescript
const missedCheckout = todayRecords.filter(
  r => r.check_in && !r.check_out && isEndOfDay() // isEndOfDay: sau 20:00
)

// Hiện banner:
{missedCheckout.length > 0 && (
  <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 mb-4">
    <p className="text-xs font-bold text-amber-800">
      ⚠️ {missedCheckout.length} NV chưa check-out: {missedCheckout.map(r => r.nhan_vien_ten).join(', ')}
    </p>
  </div>
)}
```

---

### THS-104 · Báo cáo vệ sinh · PARTIAL

**Đã có:** Checklist 4 mục, tick/untick
**Còn thiếu:**

| # | Thiếu | Spec |
|---|-------|------|
| 1 | Checklist hardcoded, không config được | Cho chủ tiệm sửa danh sách từ admin |
| 2 | Upload ảnh per item | Reuse `compressImage()` từ THS-080 |
| 3 | Xem lịch sử theo ngày | Calendar/date picker → hiện report cũ |

**Checklist configurable:**

```typescript
// Thay const CLEANING_TASKS = [...] bằng:
const [cleaningTasks, setCleaningTasks] = useState<string[]>([])

useEffect(() => {
  // Load from Supabase or localStorage
  const stored = localStorage.getItem('ths_cleaning_tasks')
  if (stored) {
    setCleaningTasks(JSON.parse(stored))
  } else {
    setCleaningTasks([
      'Lau sàn & bàn làm việc',
      'Lau gương, cửa kính, quầy lễ tân',
      'Vệ sinh dụng cụ (kéo, nhíp, dũa)',
      'Đổ rác & thay khăn'
    ])
  }
}, [])
```

Chủ tiệm có nút "Sửa checklist" → modal thêm/xóa/sắp xếp mục.

**Upload ảnh per item:**

Mỗi mục checklist có nút camera nhỏ. Khi chụp → `compressImage(file)` → lưu base64 kèm report.

```typescript
interface CleaningItem {
  task: string
  done: boolean
  photo?: string  // base64
}
```

**Xem lịch sử:**

Thêm tab "Lịch sử" với date picker. Hiện report cũ từ `getStoredCleaningReports()` filter theo ngày.

---

### THS-110 · Danh mục chi phí cố định · PARTIAL

**Đã có:** 3 ô nhập đơn giản (lương cứng, vật tư tiêu hao, chi phí cố định)
**Còn thiếu:**

| # | Thiếu | Spec |
|---|-------|------|
| 1 | Bảng `chi_phi` trên Supabase | Migration ở mục A2 |
| 2 | CRUD chi phí theo loại | UI thêm/sửa/xóa từng khoản |
| 3 | Phân bổ theo kỳ | Chi phí quý → chia 3 tháng |

**UI cần:**

Thay 3 ô input đơn giản bằng bảng chi tiết:

```
┌────────────────────────────────────────────────────┐
│ Chi phí cố định — Tháng 08/2026          [+ Thêm] │
│                                                    │
│ Mặt bằng             8.000.000đ    /tháng  [Sửa]  │
│ Điện nước             2.500.000đ    /tháng  [Sửa]  │
│ Marketing             5.000.000đ    /quý    [Sửa]  │
│   → Phân bổ tháng:    1.666.667đ                   │
│ Lương cứng tổng      15.000.000đ    /tháng  [Sửa]  │
│                                                    │
│ Tổng tháng này:      27.166.667đ                   │
└────────────────────────────────────────────────────┘
```

---

### THS-113 · Báo cáo doanh thu theo DV/KTV · PARTIAL

**Đã có:** Excel export có sheet lương KTV
**Còn thiếu:**

| # | Thiếu | Spec |
|---|-------|------|
| 1 | Báo cáo on-screen (không chỉ Excel) | Bảng interactive trên web |
| 2 | Filter theo date range | 2 date inputs |
| 3 | Báo cáo theo dịch vụ | Group by `ten_dich_vu` |

**UI báo cáo on-screen:**

Thêm 2 tab trong `/bao-cao`:

**Tab "Theo KTV":**
| KTV | Số bill | Doanh thu | Hoa hồng | Tip |
|-----|---------|-----------|----------|-----|

**Tab "Theo dịch vụ":**
| Dịch vụ | Số lượt | Doanh thu | % tổng |
|---------|---------|-----------|--------|

Cả 2 tab có date range picker + nút "Xuất Excel".

---

## C. SCAFFOLD — Cần viết logic từ đầu

---

### THS-041 · Tiền cọc · SCAFFOLD

**Đã có:** Field `da_coc` trên bill schema, toggle `useDeposit` trên form
**Cần viết:**

1. **Bảng `dat_coc`** (migration mới):
```sql
CREATE TABLE IF NOT EXISTS dat_coc (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    khach_hang_id UUID NOT NULL REFERENCES khach_hang(id),
    so_tien INTEGER NOT NULL,
    trang_thai TEXT NOT NULL DEFAULT 'chua_dung', -- 'chua_dung', 'da_dung', 'da_hoan'
    bill_id UUID REFERENCES bill(id),             -- bill đã sử dụng cọc
    ca_lam_viec_id UUID REFERENCES ca_lam_viec(id),
    ghi_chu TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

2. **Thu cọc**: sinh phiếu thu (tiền vào ca) nhưng KHÔNG cộng doanh thu
3. **Dùng cọc**: khi đóng bill, hiện dropdown "Khoản cọc khả dụng" → cấn trừ vào tổng bill
4. **Theo dõi**: trang cọc chưa dùng (list `dat_coc WHERE trang_thai = 'chua_dung'`)

---

### THS-042 · Thẻ liệu trình VIP · SCAFFOLD

**Đã có:** `so_du_the` trên customer, deposit modal top-up
**Cần viết:**

1. **Bảng `giao_dich_the`** (đã có trong migration 00003 nhưng chưa dùng):
   - Mỗi nạp/trừ → insert record vào `giao_dich_the`
   - Không chỉ append vào `ghi_chu` text

2. **Prevent negative balance:**
```typescript
if (currentBalance - deductAmount < 0) {
  alert(`Số dư thẻ không đủ. Hiện có: ${formatVND(currentBalance)}`)
  return
}
```

3. **Transaction log UI**: modal "Lịch sử giao dịch thẻ" hiện bảng:
| Ngày | Loại | Số tiền | Bill | Ghi chú |
|------|------|---------|------|---------|

4. **Nạp tiền = công nợ**: hiện rõ trong báo cáo:
```
Tổng công nợ thẻ đang treo: Σ(so_du_the) tất cả KH có số dư > 0
```

---

### THS-062 · Tip · SCAFFOLD

**Đã có:** `tip` field trong DB types và `ServiceGroup` interface
**Cần viết:**

1. **UI nhập tip** trong bill form: input số bên dưới mỗi group header
2. **Tip ≠ doanh thu**: không cộng vào `tong_bill`, không tính hoa hồng
3. **Tip CK → phải trả KTV tiền mặt**: khi bill có tip qua chuyển khoản:
```typescript
if (tipAmount > 0 && paymentMethod === 'chuyen_khoan') {
  // Tự sinh phiếu chi tiền mặt trả tip cho KTV
  addPhieuThuChi({
    ca_id: activeCa.id,
    loai: 'chi',
    so_tien: tipAmount,
    ly_do: `Trả tip CK cho ${ktvName} — Bill #${billId}`,
    nguoi_tao: currentUser.id
  })
}
```
4. **Báo cáo tip**: tab riêng trong `/bao-cao` hoặc thêm cột Tip vào bảng lương KTV

---

### THS-070 · Cấu hình hạng KH · SCAFFOLD

**Đã có:** Bảng `hang_khach_hang` trong migration, hardcoded badge UI
**Cần viết:**

1. **Admin CRUD** tại `/admin/hang-khach-hang`:
   - Thêm/sửa/xóa hạng
   - Config: `ten`, `nguong_doanh_so` (VND), `loai_uu_dai` (giảm giá % / VND), `gia_tri_uu_dai`
2. **Đọc từ DB**: thay hardcoded `getTierBadgeClass()` bằng query `hang_khach_hang`
3. **Seed mặc định**: Đồng (0đ), Bạc (5M), Vàng (15M), Vàng VIP (30M)

---

### THS-120 · Lịch hẹn · SCAFFOLD

**Đã có:** Floor plan view, staff cards with status, local state bookings
**Cần viết:**

1. **Bảng `lich_hen`** (migration mới):
```sql
CREATE TABLE IF NOT EXISTS lich_hen (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    khach_hang_id UUID REFERENCES khach_hang(id),
    nhan_vien_id UUID NOT NULL REFERENCES nhan_vien(id),
    ngay DATE NOT NULL,
    gio_bat_dau TIME NOT NULL,
    gio_ket_thuc TIME NOT NULL,
    dich_vu TEXT,
    ghi_chu TEXT,
    trang_thai TEXT NOT NULL DEFAULT 'cho_xac_nhan',
    dat_coc_id UUID REFERENCES dat_coc(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT no_overlap EXCLUDE USING gist (
        nhan_vien_id WITH =,
        tsrange(ngay + gio_bat_dau, ngay + gio_ket_thuc) WITH &&
    )
);
```

2. **Calendar view**: hiện theo ngày (mặc định) hoặc tuần
3. **Chặn trùng lịch**: `EXCLUDE USING gist` ở DB + check frontend
4. **Persist qua Supabase**: không dùng React state

---

### THS-121 · Lịch hẹn → Bill · SCAFFOLD

**Đã có:** Nút "Gán vào Bill" (chỉ gán staff vào bill đang mở)
**Cần viết:**

1. **Nút "Tạo Bill từ hẹn"**: prefill `customer_name`, `customer_phone`, `nhan_vien_id` từ `lich_hen`
2. **Gắn cọc**: nếu `lich_hen.dat_coc_id` → auto chọn cọc khi mở bill
3. **Cập nhật trạng thái**: khi tạo bill → `lich_hen.trang_thai = 'dang_phuc_vu'`

---

## D. MISSING MỚI PHÁT HIỆN (3 tickets)

---

### THS-071 · Tính hạng tự động · MISSING

Sau khi đóng bill → tính lại hạng KH theo doanh số lũy kế so với `hang_khach_hang.nguong_doanh_so`.

```typescript
async function recalcCustomerTier(customerId: string) {
  // 1. Tính tổng chi tiêu
  const totalSpend = bills
    .filter(b => b.customer_id === customerId && b.status === 'da_thanh_toan')
    .reduce((sum, b) => sum + calculateBillTotal(b), 0)

  // 2. Tìm hạng cao nhất đạt ngưỡng
  const tiers = await supabase.from('hang_khach_hang').select('*').order('nguong_doanh_so', { ascending: false })
  const newTier = tiers.data?.find(t => totalSpend >= t.nguong_doanh_so)

  // 3. Update nếu thay đổi
  if (newTier && newTier.ten !== currentTier) {
    await supabase.from('khach_hang').update({ hang: newTier.ten }).eq('id', customerId)
    // Ghi log thay đổi hạng
    addSystemLog({ action: 'TIER_UPGRADE', message: `KH ${customerId}: ${currentTier} → ${newTier.ten}` })
  }
}
```

Gọi `recalcCustomerTier()` trong `handleCloseBill()` sau khi snapshot hoa hồng.

---

### THS-072 · Thông báo đạt hạng · MISSING

Khi mở bill cho KH vừa lên hạng → hiện banner 1 lần:

```typescript
// Trong bill page, khi select customer:
const recentUpgrade = notifications.find(
  n => n.type === 'TIER_UPGRADE' && n.customer_id === selectedCustomer.id && !n.is_read
)

{recentUpgrade && (
  <div className="bg-gradient-to-r from-amber-50 to-yellow-50 border border-amber-300 rounded-xl p-3 flex items-center justify-between">
    <span className="text-sm font-bold text-amber-900">
      🎉 {selectedCustomer.ho_ten} vừa lên hạng {selectedCustomer.hang}!
    </span>
    <button onClick={() => markNotificationRead(recentUpgrade.id)}
      className="text-xs text-amber-700 underline">Đã báo khách</button>
  </div>
)}
```

---

### THS-112 · Dashboard vận hành · MISSING

Trang `/dashboard` hoặc trang chủ `/` cho `chu_tiem`:

```
┌──────────────────────────────────────────────────┐
│ Dashboard — Hôm nay 23/08/2026                   │
│                                                  │
│ ┌──────┐ ┌──────┐ ┌──────┐ ┌──────────┐         │
│ │12.5M │ │ 8    │ │ 3    │ │ 2 ⚠️     │         │
│ │DT    │ │Bills │ │KH mới│ │Tồn thấp  │         │
│ └──────┘ └──────┘ └──────┘ └──────────┘         │
│                                                  │
│ Top dịch vụ hôm nay:                             │
│ 1. Gel móng tay (12 lượt) — 3.600.000đ          │
│ 2. Nối mi (8 lượt) — 4.800.000đ                 │
│                                                  │
│ Doanh số theo KTV:                               │
│ Linh: 4.200.000đ · Hoa: 3.800.000đ · ...       │
│                                                  │
│ Cảnh báo tồn kho:                                │
│ 🔴 Keo nối mi: 2 (min: 5) · 🔴 Gel: 1 (min: 3) │
└──────────────────────────────────────────────────┘
```

Chỉ `chu_tiem` truy cập. Tất cả data tính từ bills + inventory ngày hôm nay.

---

## Thứ tự thực hiện

```
PHASE 0: BLOCKING_FIXES_SPEC.md (auth, types, any, middleware) ← PHẢI XONG TRƯỚC

PHASE 1 — Cross-cutting (unblock nhiều ticket):
  A1: Tạo 4 API routes mới + đảo data source
  A2: Migration chi_phi

PHASE 2 — Logic sửa nhanh (< 1 ngày mỗi ticket):
  THS-020: normalizePhone + duplicate check
  THS-033: check ca + block underpayment
  THS-034: xóa inline refund trên bill gốc
  THS-051: date range picker
  THS-101: missed checkout warning + proxy log
  THS-113: on-screen report tables

PHASE 3 — Feature build (1-2 ngày mỗi ticket):
  THS-001: shadcn + Prettier + Husky + PWA manifest
  THS-010: CSV import thật
  THS-021: customer detail panel
  THS-031: KTV filter + nv_ghi_de_id UI
  THS-104: configurable checklist + photo + history
  THS-110: chi_phi CRUD

PHASE 4 — Scaffold → Done (2-3 ngày mỗi ticket):
  THS-070 + 071 + 072: hạng KH (config → auto calc → notification)
  THS-041 + 042: cọc + thẻ liệu trình
  THS-062: tip
  THS-120 + 121: booking
  THS-112: dashboard

GATE: Sau mỗi phase, chạy npx tsc --noEmit + test mobile 390px.
```
