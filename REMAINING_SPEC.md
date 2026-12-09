# Spec hoàn thiện 100% — Các mục còn lại

> **TheStory CRM — Gửi Dev Antigravity**
> Ngày: 23/08/2026 | Ưu tiên: Cao
> Tài liệu này cover **tất cả mục chưa xong** từ audit 23/08. Hoàn thành hết = 100% brief.

---

## Mục lục

1. [R-01: Dọn `as any` — type-safe Supabase queries](#r-01-dọn-as-any--type-safe-supabase-queries)
2. [R-02: THS-062 Tip](#r-02-ths-062-tip)
3. [R-03: THS-121 Booking → tạo Bill + cọc](#r-03-ths-121-booking--tạo-bill--cọc)
4. [R-04: THS-070 Dọn dead code hạng KH](#r-04-ths-070-dọn-dead-code-hạng-kh)
5. [R-05: Cài Husky pre-commit hook](#r-05-cài-husky-pre-commit-hook)
6. [R-06: Quyết định shadcn/ui](#r-06-quyết-định-shadcnui)

---

## Quy tắc chung — áp dụng cho TẤT CẢ task

Tuân thủ CLAUDE.md: Supabase data, `withLogging()`, Zod validation, không `any`, migration UP+DOWN, test mobile 390px.

---

## R-01: Dọn `as any` — type-safe Supabase queries

### Tình trạng hiện tại

- ~104 chỗ `as any` rải khắp 29 file
- **Nguyên nhân gốc:** Các API routes tự khai báo interface cục bộ (`DBBill`, `DBBillNhom`, `DBBillDong`...) thay vì dùng types từ `src/types/database.types.ts`. Khi gọi `supabase.from('table').upsert(payload)`, payload không khớp generated type → cast `as any`.
- `database.types.ts` **đã có đủ** type cho tất cả 32 bảng mà API routes truy vấn.
- Ngoài API routes còn có: `(window as any).deferredPrompt` (PWA), `icon: any` (sidebar), `e.target.value as any` (select elements).

### Cần làm

#### A. Tạo type helpers từ generated types

**File mới:** `src/types/supabase-helpers.ts`

```typescript
import type { Database } from './database.types'

// Row types — dùng khi ĐỌC từ Supabase
export type Bill = Database['public']['Tables']['bill']['Row']
export type BillNhom = Database['public']['Tables']['bill_nhom']['Row']
export type BillDong = Database['public']['Tables']['bill_dong']['Row']
export type ThanhToan = Database['public']['Tables']['thanh_toan']['Row']
export type KhachHang = Database['public']['Tables']['khach_hang']['Row']
export type NhanVien = Database['public']['Tables']['nhan_vien']['Row']
export type DichVu = Database['public']['Tables']['dich_vu']['Row']
export type NhomDichVu = Database['public']['Tables']['nhom_dich_vu']['Row']
export type VatTu = Database['public']['Tables']['vat_tu']['Row']
export type PhieuKho = Database['public']['Tables']['phieu_kho']['Row']
export type ChamCong = Database['public']['Tables']['cham_cong']['Row']
export type CaLamViec = Database['public']['Tables']['ca_lam_viec']['Row']
export type HeThongLog = Database['public']['Tables']['he_thong_log']['Row']
export type LichHen = Database['public']['Tables']['lich_hen']['Row']
// ... tương tự cho các bảng còn lại

// Insert types — dùng khi GHI vào Supabase
export type BillInsert = Database['public']['Tables']['bill']['Insert']
export type BillNhomInsert = Database['public']['Tables']['bill_nhom']['Insert']
export type BillDongInsert = Database['public']['Tables']['bill_dong']['Insert']
// ... tương tự

// Update types — dùng khi UPDATE
export type BillUpdate = Database['public']['Tables']['bill']['Update']
// ... tương tự
```

#### B. Refactor từng API route

Thứ tự refactor (file có nhiều `as any` nhất trước):

| File | Số `as any` | Hướng sửa |
|------|-------------|-----------|
| `api/inventory/route.ts` | 12 | Xóa interface cục bộ, import `VatTu`, `PhieuKho`, `PhieuKhoInsert` |
| `api/leave/route.ts` | 10 | Import `DonNghiPhep`, `LichCa` |
| `api/services/route.ts` | 8 | Import `DichVu`, `NhomDichVu` |
| `api/bills/route.ts` | 7 | Xóa `DBBill`/`DBBillNhom`/`DBBillDong` cục bộ, import từ helpers |
| `api/staff/route.ts` | 6 | Import `NhanVien` |
| `api/customers/route.ts` | 5 | Import `KhachHang` |
| `api/accounts/route.ts` | 5 | Import `NguoiDung` |
| `api/schedule/route.ts` | 5 | Import `LichCa` |
| `api/costs/route.ts` | 4 | Import `ChiPhi` |
| `api/permissions/route.ts` | 4 | Import `Permissions` |
| `api/vouchers/route.ts` | 4 | Import `Vouchers` |
| `api/skill-matrix/route.ts` | 3 | Import `NvDichVu` |
| `api/inventory/kiem-ke/route.ts` | 3 | Import `PhieuKiemKe` |
| `api/bills/[id]/audit/route.ts` | 2 | Import `NhatKyThayDoi` |
| `lib/logger.ts` | ~5 | Import `HeThongLog` |
| `lib/bill-store.ts` | ~5 | Import Row types |

**Pattern sửa cho mỗi file:**

```typescript
// TRƯỚC (sai):
interface DBBill {
  id: string
  khach_hang_id: string | null
  // ... tự gõ tay, thiếu fields, sai type
}
const { data } = await (supabase.from('bill') as any).upsert(payload)

// SAU (đúng):
import type { Bill, BillInsert } from '@/types/supabase-helpers'
const payload: BillInsert = { khach_hang_id, trang_thai, ... }
const { data } = await supabase.from('bill').upsert(payload).select()
```

Nếu `database.types.ts` thiếu field nào đó (do chưa regen sau migration mới), chạy lại:

```bash
npx supabase gen types typescript --project-id <PROJECT_ID> > src/types/database.types.ts
```

#### C. Sửa các `as any` ngoài API routes

| Vị trí | Pattern | Sửa thành |
|--------|---------|-----------|
| `sidebar.tsx`, `bottom-nav.tsx` | `icon: any` | `icon: React.ComponentType<{ className?: string }>` |
| `app-shell.tsx`, `sidebar.tsx` | `(window as any).deferredPrompt` | Đã có `BeforeInstallPromptEvent` trong `global.d.ts` — cast `(window as unknown as { deferredPrompt?: BeforeInstallPromptEvent }).deferredPrompt` |
| `admin/*.tsx` | `e.target.value as any` | `(e.target as HTMLSelectElement).value` |
| `doanh-so-ca-nhan/page.tsx` | `(data as any).id` | Type query result properly |

#### D. Kiểm tra

```bash
# Phải trả về 0 kết quả
grep -rn "as any" src/ --include="*.ts" --include="*.tsx" | wc -l

# TypeScript phải pass sạch
npx tsc --noEmit
```

### Ước lượng: 1.5 ngày

---

## R-02: THS-062 Tip

### Tình trạng hiện tại

- DB field `bill_nhom.tip` tồn tại (integer, migration 00004)
- `database.types.ts` có field `tip: number` trong `bill_nhom` Row/Insert/Update
- Zod schema có `tip: z.number().int().nonnegative().optional()`
- API route `/api/bills` ghi `tip: g.tip || 0`
- **NHƯNG** không có UI nhập tip — field luôn = 0

### Quyết định nghiệp vụ cần có trước khi code

> **Q6 từ brief:** Tip chia thế nào khi khách bo chung cả bill? Chia đều hay theo tỷ trọng doanh thu?

**Nếu chưa có câu trả lời từ khách:** Implement mặc định = tip ghi ở cấp `bill_nhom`, tức mỗi KTV nhận riêng. Nếu khách bo chung → lễ tân tự phân chia khi nhập. Thêm note trong UI: "Nhập tip riêng cho từng nhân viên".

### Cần làm

#### A. Thêm UI nhập tip vào POS (màn hình tạo/sửa bill)

**File:** `src/app/bill/tao/page.tsx`

Vị trí: Trong mỗi ServiceGroup header, bên cạnh tên KTV và tổng phụ, thêm nút nhỏ "Tip":

```
┌─ Nhóm: Nail — KTV: Mai Phương ────── Tổng: 450.000đ ── [Tip] ─┐
│  Sơn gel tay         1 x 200.000đ                                │
│  Vẽ nail art         1 x 250.000đ                                │
└──────────────────────────────────────────────────────────────────┘
```

- Bấm [Tip] → mở input inline (hoặc popover nhỏ) nhập số tiền tip
- Tip hiển thị ngay trên header nhóm: "Tip: 50.000đ"
- Tip KHÔNG cộng vào tổng bill (tip không phải doanh thu tiệm)
- Tip KHÔNG tính vào cơ sở tính hoa hồng
- Lưu vào `ServiceGroup.tip` → API ghi vào `bill_nhom.tip`

#### B. Hiển thị tip trên bill đã thanh toán

**File:** `src/app/bill/page.tsx`

- Trong danh sách bill đã thanh toán, nếu bill có tip > 0 ở bất kỳ nhóm nào → hiện badge "Tip" nhỏ
- Trong chi tiết bill: hiện dòng tip ở mỗi nhóm KTV, và tổng tip cuối bill

#### C. Tip qua chuyển khoản → phiếu chi trả KTV

**File:** `src/app/ca-lam-viec/page.tsx` + `src/app/api/bills/route.ts`

Khi đóng bill có tip:
1. Nếu khách thanh toán tip qua **chuyển khoản** (tiền nằm trong tài khoản tiệm):
   - Hệ thống tạo bản ghi "tip chờ trả" cho KTV đó
   - Khi chủ tiệm/lễ tân trả tip bằng tiền mặt cho KTV → sinh `phieu_thu_chi` loại `chi_tip`, ghi chú "Trả tip [KTV] từ bill [Mã bill]"
   - Phiếu chi này làm giảm tồn quỹ tiền mặt
2. Nếu khách tip **tiền mặt** trực tiếp cho KTV:
   - Ghi nhận số liệu nhưng KHÔNG ảnh hưởng quỹ (tiền không qua quỹ tiệm)

Thêm field vào ServiceGroup và bill_nhom:

```typescript
// Thêm vào ServiceGroup interface (bill-store.ts)
tip_phuong_thuc?: 'tien_mat' | 'chuyen_khoan'
```

**Migration mới:** `00014_tip_phuong_thuc.sql`

```sql
-- UP
ALTER TABLE bill_nhom ADD COLUMN IF NOT EXISTS tip_phuong_thuc TEXT DEFAULT 'tien_mat';

-- DOWN
ALTER TABLE bill_nhom DROP COLUMN IF EXISTS tip_phuong_thuc;
```

#### D. Báo cáo tip theo KTV theo kỳ

**File:** `src/app/bao-cao/page.tsx`

Thêm tab/section "Tip" trong trang báo cáo (chỉ `chu_tiem`):

- Bảng: KTV | Số bill có tip | Tổng tip tiền mặt | Tổng tip CK | Tổng tip | Đã trả | Còn nợ
- Lọc theo khoảng ngày
- Nút xuất Excel

Query:

```sql
SELECT bn.nhan_vien_id, nv.ho_ten, 
  COUNT(CASE WHEN bn.tip > 0 THEN 1 END) as so_bill_tip,
  SUM(CASE WHEN bn.tip_phuong_thuc = 'tien_mat' THEN bn.tip ELSE 0 END) as tip_mat,
  SUM(CASE WHEN bn.tip_phuong_thuc = 'chuyen_khoan' THEN bn.tip ELSE 0 END) as tip_ck,
  SUM(bn.tip) as tong_tip
FROM bill_nhom bn
JOIN nhan_vien nv ON bn.nhan_vien_id = nv.id
JOIN bill b ON bn.bill_id = b.id
WHERE b.trang_thai = 'da_thanh_toan'
  AND b.thoi_gian_dong BETWEEN $1 AND $2
GROUP BY bn.nhan_vien_id, nv.ho_ten
ORDER BY tong_tip DESC
```

#### E. Zod schema update

Thêm `tip_phuong_thuc` vào `serviceGroupSchema` trong `src/lib/schemas/index.ts`:

```typescript
tip_phuong_thuc: z.enum(['tien_mat', 'chuyen_khoan']).optional()
```

#### F. Phân quyền

- `chu_tiem` + `le_tan`: nhập tip khi tạo/sửa bill, xem báo cáo tip (chỉ `chu_tiem`)
- `ky_thuat_vien`: xem tip của chính mình trên `/doanh-so-ca-nhan`, không nhập/sửa tip

### Ước lượng: 2 ngày

---

## R-03: THS-121 Booking → tạo Bill + cọc

### Tình trạng hiện tại

- Trang `/booking` chỉ hỗ trợ **gắn NV rảnh vào bill đang có**
- Bookings lưu trong React state (`localBookings`), **mất khi refresh**
- Bảng `lich_hen` (migration 00013) tồn tại với đầy đủ fields nhưng **không được sử dụng**
- Bảng `dat_coc` (migration 00012) có FK `bill_id` → hỗ trợ link cọc-bill
- API `/api/schedule/route.ts` tồn tại nhưng chỉ CRUD cho `lich_ca` (lịch ca), KHÔNG xử lý `lich_hen`

### Cần làm

#### A. Persist lịch hẹn vào Supabase

**File:** `src/app/booking/page.tsx`

Thay `localBookings` (React state) bằng query Supabase:

```typescript
// ĐỌC lịch hẹn hôm nay
const { data: lichHen } = await supabase
  .from('lich_hen')
  .select('*, khach_hang(ho_ten, sdt), nhan_vien(ho_ten)')
  .eq('ngay', today)
  .order('gio_bat_dau')

// TẠO lịch hẹn mới
const { data } = await supabase.from('lich_hen').insert({
  khach_hang_id: selectedCustomer?.id || null,
  nhan_vien_id: selectedStaff.id,
  ngay: selectedDate,
  gio_bat_dau: startTime,
  gio_ket_thuc: endTime,
  dich_vu: selectedService,
  ghi_chu: note,
  trang_thai: 'cho_xac_nhan'
}).select().single()
```

#### B. API route cho lịch hẹn

**File mới:** `src/app/api/appointments/route.ts`

Actions:
- `list` — danh sách lịch hẹn theo ngày/tuần, join khach_hang + nhan_vien
- `create` — tạo lịch hẹn mới, chặn trùng lịch (cùng KTV cùng khung giờ)
- `update` — cập nhật trạng thái: `cho_xac_nhan` → `da_xac_nhan` → `da_hoan_thanh` / `da_huy`
- `create_bill` — tạo bill từ lịch hẹn (xem phần C)

Zod schema mới trong `src/lib/schemas/index.ts`:

```typescript
export const lichHenSchema = z.object({
  khach_hang_id: z.string().uuid().nullable(),
  nhan_vien_id: z.string().uuid(),
  ngay: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  gio_bat_dau: z.string().regex(/^\d{2}:\d{2}$/),
  gio_ket_thuc: z.string().regex(/^\d{2}:\d{2}$/),
  dich_vu: z.string().optional(),
  ghi_chu: z.string().optional(),
  dat_coc_id: z.string().uuid().nullable().optional(),
})
```

#### C. Flow "Tạo bill từ lịch hẹn"

UI trên trang Booking, khi lịch hẹn ở trạng thái `da_xac_nhan`:

1. Hiện nút **"Tạo Bill"** trên card lịch hẹn
2. Bấm → hệ thống tạo bill mới với:
   - `khach_hang_id` = khách trong lịch hẹn (nếu có)
   - Tự động thêm 1 `ServiceGroup` với `nhan_vien_id` = KTV trong lịch hẹn
   - Nếu lịch hẹn có `dich_vu` text → pre-fill dịch vụ tương ứng vào group (best-effort match theo tên)
   - `trang_thai` = `dang_phuc_vu`
3. Redirect sang `/bill/tao?id={bill_id_moi}` để lễ tân hoàn thiện bill
4. Cập nhật `lich_hen.trang_thai` = `da_hoan_thanh`

#### D. Gắn cọc vào lịch hẹn

Nếu khách đã cọc trước (qua bảng `dat_coc`):

1. Khi tạo lịch hẹn, cho phép chọn khoản cọc từ dropdown (lọc cọc chưa sử dụng của khách)
2. Lưu `lich_hen.dat_coc_id`
3. Khi tạo bill từ lịch hẹn có cọc:
   - Link `dat_coc.bill_id` = bill mới
   - Bill tự hiện "Đã cọc: XXX đ" ở POS sidebar
   - Tổng phải thu = tổng bill - cọc

#### E. Chặn trùng lịch

Khi tạo lịch hẹn, check:

```sql
SELECT id FROM lich_hen
WHERE nhan_vien_id = $1
  AND ngay = $2
  AND trang_thai NOT IN ('da_huy', 'da_hoan_thanh')
  AND (gio_bat_dau, gio_ket_thuc) OVERLAPS ($3, $4)
```

Nếu có kết quả → chặn, toast: "Nhân viên [Tên] đã có lịch hẹn từ HH:MM đến HH:MM"

#### F. Hiển thị lịch hẹn trên trang Booking

Cập nhật UI booking page:

- Thêm tab/section **"Lịch hẹn hôm nay"** phía trên bảng trạng thái NV
- Card lịch hẹn hiện: giờ | KTV | khách (nếu có) | dịch vụ | trạng thái | nút hành động
- Trạng thái BOOKED của NV trên bảng điều phối = NV có lịch hẹn `da_xac_nhan` trong ngày
- Cho phép xem theo ngày (date picker) và tuần (calendar view đơn giản)

### Ước lượng: 3 ngày

---

## R-04: THS-070 Dọn dead code hạng KH

### Tình trạng hiện tại

- `bill-store.ts` line 472-477: `TIER_THRESHOLDS` hardcode — **dead code**, không được dùng
- `tinhHangKhachHang()` (line 479) đã đọc từ Supabase `hang_khach_hang` table — **đúng**
- `admin/hang-khach-hang/page.tsx` line 18-23: `defaultTiers` hardcode với ngưỡng **KHÁC** `TIER_THRESHOLDS` — gây confuse
- Khi Supabase chưa có data → admin page insert `defaultTiers` → OK
- Khi Supabase trả lỗi → `tinhHangKhachHang()` fallback trả `'Thanh Vien Moi'` — không dùng `TIER_THRESHOLDS`

### Cần làm

#### A. Xóa dead code

**File:** `src/lib/bill-store.ts`

- Xóa `export const TIER_THRESHOLDS = [...]` (line 472-477)
- Grep toàn project confirm không ai import `TIER_THRESHOLDS`:

```bash
grep -rn "TIER_THRESHOLDS" src/
```

#### B. Thống nhất default tiers

**File:** `src/app/admin/hang-khach-hang/page.tsx`

Giữ `defaultTiers` ở admin page (dùng khi DB rỗng lần đầu) — nhưng đảm bảo giá trị hợp lý:

```typescript
const defaultTiers = [
  { ten: 'Dong',     nguong_doanh_so: 0 },
  { ten: 'Bac',      nguong_doanh_so: 2000000 },
  { ten: 'Vang',     nguong_doanh_so: 5000000 },
  { ten: 'Vang VIP', nguong_doanh_so: 10000000 },
]
```

> Giá trị cuối cùng do chủ tiệm quyết định trên trang admin. Default chỉ dùng lần đầu.

#### C. Sửa fallback `tinhHangKhachHang()`

Khi Supabase query fail, thay vì trả cứng `'Thanh Vien Moi'`, fallback đọc từ localStorage cache `ths_hang_khach_hang` (admin page đã lưu ở đó):

```typescript
export async function tinhHangKhachHang(tongChiTieu: number): Promise<string> {
  // 1. Try Supabase
  const { data } = await supabase
    .from('hang_khach_hang')
    .select('ten, nguong_doanh_so')
    .order('nguong_doanh_so', { ascending: false })

  let tiers = data
  
  // 2. Fallback to localStorage cache
  if (!tiers?.length) {
    const cached = localStorage.getItem('ths_hang_khach_hang')
    if (cached) tiers = JSON.parse(cached)
  }

  // 3. Last resort
  if (!tiers?.length) return 'Thanh Vien Moi'
  
  const match = tiers.find(t => tongChiTieu >= t.nguong_doanh_so)
  return match?.ten || 'Thanh Vien Moi'
}
```

### Ước lượng: 0.5 ngày

---

## R-05: Cài Husky pre-commit hook

### Tình trạng hiện tại

- Brief yêu cầu: "commit bị chặn nếu có lỗi lint" (THS-001 AC)
- `.prettierrc` đã có
- `eslint.config.mjs` đã có
- Husky + lint-staged: **chưa cài**

### Cần làm

#### A. Cài đặt

```bash
npm install -D husky lint-staged
npx husky init
```

#### B. Cấu hình pre-commit hook

**File:** `.husky/pre-commit`

```bash
npx lint-staged
```

#### C. Cấu hình lint-staged

**File:** `package.json` (thêm section)

```json
{
  "lint-staged": {
    "*.{ts,tsx}": [
      "eslint --fix --max-warnings=0",
      "prettier --write"
    ],
    "*.{json,md,css}": [
      "prettier --write"
    ]
  }
}
```

#### D. Thêm script prepare

**File:** `package.json` (thêm vào scripts)

```json
{
  "scripts": {
    "prepare": "husky"
  }
}
```

#### E. Kiểm tra

1. Tạo file `.ts` với lỗi lint cố ý → `git commit` → phải bị chặn
2. Sửa lỗi → `git commit` → phải pass

### Ước lượng: 0.5 ngày

---

## R-06: Quyết định shadcn/ui

### Tình trạng hiện tại

- Brief gốc: "UI: Tailwind + shadcn/ui — Không tự vẽ component từ đầu"
- Thực tế: Toàn bộ UI dùng custom Tailwind, không có shadcn/ui hay Radix
- App đã hoàn thiện ~89% UI, look & feel thống nhất (luxury gold/stone theme)
- Cài shadcn/ui bây giờ = refactor lại hàng chục components đang hoạt động

### Đề xuất: KHÔNG migrate

**Lý do:**
1. Migrate ~22 pages + layout components sang shadcn/ui tốn ~5-7 ngày mà không thêm business value
2. UI hiện tại đã consistent, responsive, dark mode hoạt động
3. Risk regression cao khi thay component library trên app đang chạy
4. shadcn/ui sẽ thêm ~50+ component files vào `src/components/ui/` mà chỉ dùng một phần nhỏ

**Nếu khách yêu cầu bắt buộc phải dùng shadcn/ui:** Chỉ cài cho components MỚI từ giờ trở đi, không refactor components cũ. Cài bằng:

```bash
npx shadcn@latest init
npx shadcn@latest add button input dialog select
```

> **Ghi kết quả quyết định vào đây sau khi khách confirm.**

### Ước lượng: 0 ngày (nếu không migrate) / 5-7 ngày (nếu migrate)

---

## Tổng ước lượng

| Task | Ngày |
|------|------|
| R-01: Dọn `as any` | 1.5 |
| R-02: THS-062 Tip | 2.0 |
| R-03: THS-121 Booking → Bill + cọc | 3.0 |
| R-04: Dọn dead code hạng KH | 0.5 |
| R-05: Husky pre-commit | 0.5 |
| R-06: shadcn/ui | 0 (skip) |
| **Tổng** | **7.5 ngày** |

---

## Thứ tự thực hiện khuyến nghị

```
Ngày 1-2:     R-01 (dọn as any) — nền tảng, unblock TypeScript strict
Ngày 2-3:     R-04 (dead code hạng) + R-05 (Husky) — nhỏ, dọn nhanh
Ngày 3-5:     R-02 (Tip) — feature nghiệp vụ, cần Q6 từ khách
Ngày 5-7.5:   R-03 (Booking → Bill) — feature lớn nhất
```

R-01 làm trước vì sau khi dọn `as any`, `npx tsc --noEmit` pass sạch → Husky hook (R-05) có thể bật TypeScript check trong pre-commit mà không bị chặn.

---

## Câu hỏi chặn

| # | Câu hỏi | Chặn task |
|---|---------|-----------|
| Q6 | Tip chia thế nào khi khách bo chung cả bill? Chia đều hay theo tỷ trọng doanh thu? (Default: lễ tân tự chia khi nhập) | R-02 |
| Q8 | Có giữ demo mode (localStorage fallback khi thiếu Supabase env) không? | Không chặn task nào nhưng ảnh hưởng code cleanup |
| Q9 | shadcn/ui: chấp nhận bỏ qua hay bắt buộc migrate? | R-06 |
