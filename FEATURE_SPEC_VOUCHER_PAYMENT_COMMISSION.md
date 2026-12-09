# Spec bổ sung: Voucher, Thanh toán, Doanh số/Hoa hồng

> **Ngày:** 2026-08-26
> **Dự án:** TheStory CRM
> **Liên quan:** CLAUDE.md Rule 1.1, Rule 7, Rule 9, Rule 10

---

## Mục lục

1. [F-01: Voucher giảm giá (% hoặc VND)](#f-01-voucher-giảm-giá--hoặc-vnd)
2. [F-02: Nhiều phương thức thanh toán cho 1 đơn](#f-02-nhiều-phương-thức-thanh-toán-cho-1-đơn)
3. [F-03: Thống kê doanh số nhân viên & hoa hồng](#f-03-thống-kê-doanh-số-nhân-viên--hoa-hồng)
4. [Thứ tự triển khai](#thứ-tự-triển-khai)

---

## F-01: Voucher giảm giá (% hoặc VND)

### Hiện trạng

| Hạng mục | Trạng thái | Ghi chú |
|----------|-----------|---------|
| DB Table `vouchers` | ✅ Có | Chỉ có `gia_tri INTEGER` (VND cố định) |
| UI quản lý | ✅ Có | Tạo, import Excel, danh sách used/unused |
| API Route | ⚠️ Có nhưng sai | POST dùng DELETE ALL → INSERT (nguy hiểm concurrent) |
| Zod schema | ✅ Có | Validate `ma`, `gia_tri`, ngày |
| RLS | ✅ Có | Chủ tiệm + lễ tân CRUD, KTV chỉ đọc |
| Áp dụng vào bill | ❌ Chưa hoàn chỉnh | `voucher_code` + `discount_voucher` có trên BillData nhưng chưa wired đầy đủ |

**Thiếu:**
- Không có trường `loai_giam_gia` — chỉ hỗ trợ VND cố định, không có option %
- Không có `ngay_het_han` (ngày hết hạn)
- Không có giới hạn sử dụng (`so_lan_toi_da`) hoặc điều kiện áp dụng (`don_toi_thieu`)

**Files liên quan:**
- `supabase/migrations/00008_vouchers_and_permissions.sql`
- `src/app/danh-muc/voucher/page.tsx`
- `src/app/api/vouchers/route.ts`
- `src/lib/schemas/index.ts`
- `src/lib/bill-store.ts`

### Spec: Migration mới — Thêm trường cho vouchers

File: `supabase/migrations/00017_voucher_loai_giam_gia.sql`

```sql
-- UP
DO $$ BEGIN
  CREATE TYPE loai_giam_gia_enum AS ENUM ('phan_tram', 'vnd');
EXCEPTION WHEN duplicate_object THEN null;
END $$;

ALTER TABLE vouchers
  ADD COLUMN loai_giam_gia loai_giam_gia_enum NOT NULL DEFAULT 'vnd',
  ADD COLUMN ngay_het_han TIMESTAMPTZ,
  ADD COLUMN don_toi_thieu INTEGER DEFAULT 0,
  ADD COLUMN so_lan_toi_da INTEGER DEFAULT 1,
  ADD COLUMN so_lan_da_dung INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN mo_ta TEXT;

-- Constraint: nếu loại = phan_tram thì gia_tri phải 1-100
ALTER TABLE vouchers ADD CONSTRAINT chk_phan_tram
  CHECK (loai_giam_gia != 'phan_tram' OR (gia_tri >= 1 AND gia_tri <= 100));

-- DOWN
ALTER TABLE vouchers
  DROP COLUMN IF EXISTS loai_giam_gia,
  DROP COLUMN IF EXISTS ngay_het_han,
  DROP COLUMN IF EXISTS don_toi_thieu,
  DROP COLUMN IF EXISTS so_lan_toi_da,
  DROP COLUMN IF EXISTS so_lan_da_dung,
  DROP COLUMN IF EXISTS mo_ta;
DROP TYPE IF EXISTS loai_giam_gia_enum;
```

### Spec: Logic áp dụng voucher vào bill

File mới: `src/lib/voucher-engine.ts`

```typescript
interface VoucherInput {
  ma: string
  gia_tri: number
  loai_giam_gia: 'phan_tram' | 'vnd'
  ngay_het_han: string | null
  don_toi_thieu: number
  so_lan_toi_da: number
  so_lan_da_dung: number
}

interface VoucherResult {
  valid: boolean
  discount: number      // VND, đã làm tròn
  error?: string
}

function applyVoucher(voucher: VoucherInput, tongBill: number): VoucherResult
```

**Quy tắc:**
- Nếu `loai_giam_gia = 'phan_tram'`: giảm = `Math.round(tongBill * gia_tri / 100)`
- Nếu `loai_giam_gia = 'vnd'`: giảm = `gia_tri`
- Giảm tối đa = `tongBill` (không cho âm)
- `Math.round()` chỉ gọi 1 lần ở bước cuối (Rule 7.3)
- Validate trước khi áp dụng:
  - Chưa hết hạn (`ngay_het_han` null hoặc > now)
  - Chưa dùng hết (`so_lan_da_dung < so_lan_toi_da`)
  - Bill ≥ `don_toi_thieu`
- Khi bill thanh toán: cập nhật `ngay_su_dung`, `bill_id`, tăng `so_lan_da_dung`

### Spec: UI tạo voucher — Cập nhật form

File: `src/app/danh-muc/voucher/page.tsx`

- Thêm dropdown "Loại giảm giá": **VND cố định** | **Phần trăm (%)**
- Input `gia_tri`:
  - Nếu chọn %: hiện suffix "%" và giới hạn 1-100
  - Nếu VND: hiện suffix "đ", input tiền bình thường
- Thêm fields:
  - Ngày hết hạn (date picker, optional)
  - Đơn tối thiểu (VND input, optional)
  - Mô tả (text, optional)
- Danh sách voucher hiện thêm cột "Loại" và "Hết hạn"

### Spec: Sửa API route

File: `src/app/api/vouchers/route.ts`

- Thay DELETE ALL → INSERT bằng UPSERT (`ON CONFLICT(ma) DO UPDATE`)
- Thêm endpoint `PATCH /api/vouchers/[ma]/use` để đánh dấu đã dùng khi thanh toán
- Validate bằng Zod schema mới (thêm `loai_giam_gia`, `ngay_het_han`, `don_toi_thieu`, `so_lan_toi_da`)
- Bọc `withLogging()` (Rule 4.1)

### Spec: Zod schema cập nhật

File: `src/lib/schemas/index.ts`

```typescript
const voucherSchema = z.object({
  ma: z.string().min(1).max(50),
  gia_tri: z.number().int().positive(),
  loai_giam_gia: z.enum(['phan_tram', 'vnd']),
  ngay_phat_hanh: z.string().datetime().optional(),
  ngay_het_han: z.string().datetime().nullable().optional(),
  don_toi_thieu: z.number().int().min(0).default(0),
  so_lan_toi_da: z.number().int().min(1).default(1),
  mo_ta: z.string().max(500).optional(),
}).refine(
  (data) => data.loai_giam_gia !== 'phan_tram' || (data.gia_tri >= 1 && data.gia_tri <= 100),
  { message: 'Phần trăm phải từ 1-100' }
)
```

### Unit test bắt buộc (Rule 9.1)

File: `src/lib/voucher-engine.test.ts`

| # | Test case | Expected |
|---|-----------|----------|
| 1 | Voucher VND 50.000 trên bill 200.000 | Giảm 50.000 |
| 2 | Voucher 10% trên bill 350.000 | Giảm 35.000 |
| 3 | Voucher 50% trên bill 99.999 (lẻ) | Giảm 50.000 (Math.round) |
| 4 | Voucher VND 500.000 trên bill 200.000 | Giảm tối đa 200.000 |
| 5 | Voucher hết hạn hôm qua | `valid: false`, error message |
| 6 | Voucher đã dùng hết `so_lan_toi_da` | `valid: false`, error message |
| 7 | Bill 100.000 < `don_toi_thieu` 200.000 | `valid: false`, error message |
| 8 | Voucher chưa hết hạn, còn lượt, bill đủ | `valid: true` |

---

## F-02: Nhiều phương thức thanh toán cho 1 đơn

### Hiện trạng

| Hạng mục | Trạng thái | Ghi chú |
|----------|-----------|---------|
| DB Table `thanh_toan` | ✅ Có | Nhiều dòng/bill, enum 5 loại, constraint `so_tien > 0` |
| DB Enum | ✅ Có | `tien_mat`, `chuyen_khoan`, `the`, `tru_so_du_the`, `ghi_no` |
| TypeScript types | ✅ Có | `ThanhToan`, `ThanhToanInsert` |
| UI PaymentModal | ⚠️ Có nhưng thiếu | Chỉ 2 field cố định: `cashAmount` + `transferAmount` |
| Ghi vào DB | ❌ Không | API route không INSERT vào `thanh_toan` — chỉ lưu localStorage |

> **⛔ BLOCKING — Vi phạm CLAUDE.md Rule 1.1:** Payment data chỉ nằm trong localStorage, không ghi vào Supabase.

**Thiếu:**
- App code không bao giờ INSERT vào bảng `thanh_toan`
- UI không cho thêm nhiều dòng chuyển khoản
- Không có field tham chiếu (mã giao dịch CK) cho từng khoản
- DB hỗ trợ `the`, `tru_so_du_the`, `ghi_no` nhưng UI không hiện

**Files liên quan:**
- `supabase/migrations/00004_schema_bill_3_cap.sql:60-69`
- `src/app/bill/tao/page.tsx` (PaymentModal inline)
- `src/app/bill/page.tsx` (PaymentModal inline)
- `src/app/api/bills/route.ts`
- `src/lib/bill-store.ts` (`cash_amount`, `transfer_amount` flat fields)
- `src/types/supabase-helpers.ts`

### Spec: Kết nối UI → bảng thanh_toan (BLOCKING FIX)

**Bước 1: Sửa API POST /api/bills khi thanh toán**

```typescript
// Trong POST /api/bills — khi status = 'da_thanh_toan':

// 1. Insert bill header + groups + items (đã có)
// 2. INSERT INTO thanh_toan cho mỗi dòng thanh toán:
for (const payment of thanh_toan_items) {
  await supabase.from('thanh_toan').insert({
    bill_id: newBill.id,
    phuong_thuc: payment.phuong_thuc,
    so_tien: payment.so_tien,
    tham_chieu: payment.tham_chieu || null,
  })
}
// 3. Validate: SUM(so_tien) >= tong_bill
```

**Bước 2: Sửa GET /api/bills/[id]**

```typescript
// JOIN thanh_toan để trả về mảng payments[]
const { data: payments } = await supabase
  .from('thanh_toan')
  .select('*')
  .eq('bill_id', billId)
```

**Bước 3: Xóa flat fields khỏi BillData**

- Xóa `cash_amount` và `transfer_amount` khỏi interface `BillData`
- Ca làm việc (`thuTienMat`) tính từ `SUM(so_tien) WHERE phuong_thuc = 'tien_mat'`

### Spec: UI PaymentModal mới

File mới: `src/components/bill/PaymentModal.tsx`

Thay 2 input cố định bằng danh sách động:

```
┌─────────────────────────────────────────────┐
│ Thanh toán                          Tổng: X │
│                                             │
│ [Tiền mặt     ▾] [______ đ]           [✕]  │
│ [Chuyển khoản ▾] [______ đ] [Mã GD__] [✕]  │
│                                             │
│ [+ Thêm phương thức]                        │
│                                             │
│ Đã nhập: XXX đ / Cần trả: YYY đ            │
│ ┌─────────────────────────────────────────┐  │
│ │           Xác nhận thanh toán           │  │
│ └─────────────────────────────────────────┘  │
└─────────────────────────────────────────────┘
```

**Quy tắc UI:**
- Mặc định: 1 dòng "Tiền mặt" với input số tiền = tổng bill
- Nút **"+ Thêm phương thức"** → thêm dòng mới, chọn loại từ dropdown
- Mỗi dòng: `[Loại ▾] [Số tiền] [Mã tham chiếu (nếu CK/thẻ)] [✕ xóa]`
- Cho phép nhiều dòng cùng loại (VD: 2 lần chuyển khoản từ 2 TK khác nhau)
- Hiện tổng đã nhập vs. tổng cần thanh toán
- Validate đủ tiền mới cho submit — nút disable nếu chưa đủ
- Dòng cuối cùng không có nút xóa (phải có ít nhất 1 dòng)

**Các loại thanh toán hiện trong UI:**

| Enum value | Hiển thị | Cần tham chiếu? | Ghi chú |
|-----------|---------|----------------|---------|
| `tien_mat` | Tiền mặt | Không | Mặc định |
| `chuyen_khoan` | Chuyển khoản | Có (mã GD / ảnh) | Phổ biến nhất |
| `the` | Quẹt thẻ | Có (mã GD) | |
| `tru_so_du_the` | Trừ số dư thẻ KH | Không (tự động) | Chỉ hiện nếu KH có số dư > 0 |
| `ghi_no` | Ghi nợ | Không | Cần KH đã chọn |

### Spec: Zod schema thanh toán

File: `src/lib/schemas/index.ts`

```typescript
const thanhToanItemSchema = z.object({
  phuong_thuc: z.enum([
    'tien_mat', 'chuyen_khoan', 'the', 'tru_so_du_the', 'ghi_no'
  ]),
  so_tien: z.number().int().positive(),
  tham_chieu: z.string().max(200).optional(),
})

// Trong billSchema khi thanh toán:
// thanh_toan: z.array(thanhToanItemSchema).min(1)
```

---

## F-03: Thống kê doanh số nhân viên & hoa hồng

### Hiện trạng

| Hạng mục | Trạng thái | Ghi chú |
|----------|-----------|---------|
| Commission engine | ✅ Hoàn chỉnh | `tinhHoaHong()` — 15 unit tests pass |
| Trang /doanh-so-ca-nhan | ✅ Có | Tổng HH, doanh thu, số DV, chi tiết bill, Excel export |
| Trang /bao-cao | ✅ Có | Lợi nhuận ròng, bảng lương, Excel multi-sheet |
| DB snapshot | ✅ Có | `bill_nhom.hoa_hong` + `ty_le_hh_snapshot` ghi lúc đóng bill |
| Data source | ❌ localStorage | `getStoredBills()` — không cross-device, không persist |
| Server-side API | ❌ Không có | Tất cả tính client-side |
| Biểu đồ trend | ❌ Không có | Không so sánh tháng |

> **⛔ BLOCKING — Vi phạm CLAUDE.md Rule 1.1:** Thống kê đọc từ `getStoredBills()` (localStorage), không query Supabase.

**Files liên quan:**
- `src/lib/commission-engine.ts` + `.test.ts`
- `src/app/doanh-so-ca-nhan/page.tsx` (line 33: `getStoredBills()`)
- `src/app/bao-cao/page.tsx`
- `src/lib/bill-store.ts`

### Spec: Chuyển data source sang Supabase (BLOCKING FIX)

**Bước 1: Tạo DB View cho aggregation**

File: `supabase/migrations/00018_view_doanh_so_nhan_vien.sql`

```sql
-- UP
CREATE OR REPLACE VIEW v_doanh_so_nhan_vien AS
SELECT
  bn.nhan_vien_id,
  DATE_TRUNC('month', b.thoi_gian_dong) AS thang,
  COUNT(DISTINCT b.id)                  AS so_bill,
  SUM(bn.tong_phu)                      AS tong_doanh_thu,
  SUM(bn.hoa_hong)                      AS tong_hoa_hong,
  SUM(bn.tip)                           AS tong_tip,
  SUM(bn.giam_gia_phan_bo)             AS tong_giam_gia
FROM bill_nhom bn
JOIN bill b ON b.id = bn.bill_id
WHERE b.trang_thai = 'da_thanh_toan'
GROUP BY bn.nhan_vien_id,
         DATE_TRUNC('month', b.thoi_gian_dong);

-- DOWN
DROP VIEW IF EXISTS v_doanh_so_nhan_vien;
```

**Bước 2: Tạo API endpoint**

File mới: `src/app/api/doanh-so/route.ts`

```
GET /api/doanh-so?nhan_vien_id=X&thang=YYYY-MM
```

Response:
```typescript
{
  tong_doanh_thu: number   // VND
  tong_hoa_hong: number    // VND
  tong_tip: number         // VND
  so_bill: number
  chi_tiet: Array<{
    bill_id: string
    thoi_gian_dong: string
    ten_nhom_snapshot: string
    tong_phu: number
    hoa_hong: number
    ty_le_hh_snapshot: number
    tip: number
  }>
}
```

**Quy tắc:**
- RLS tự chặn: KTV chỉ query được `bill_nhom` có `nhan_vien_id` của mình
- Chủ tiệm query được tất cả NV
- Lễ tân: không được truy cập endpoint này
- Bọc `withLogging()` (Rule 4.1)
- Validate params bằng Zod (Rule 5.1)

**Bước 3: Cập nhật trang /doanh-so-ca-nhan**

File: `src/app/doanh-so-ca-nhan/page.tsx`

- Thay `getStoredBills()` (line 33) bằng `fetch('/api/doanh-so?...')`
- Thêm bảng so sánh tháng: cột "Tháng trước" bên cạnh "Tháng này", hiện delta %
- Giữ nguyên Excel export (đã hoạt động)

**Bước 4: Cập nhật trang /bao-cao**

File: `src/app/bao-cao/page.tsx`

- Thay `getStoredBills()` bằng query Supabase
- Thêm bảng tổng hợp hoa hồng tất cả NV:

| Tên NV | Doanh thu phục vụ | Tỷ lệ HH TB | Hoa hồng | Tip | Tổng thu nhập |
|--------|-------------------|-------------|----------|-----|---------------|
| ... | ... | ... | ... | ... | ... |

- **Check quyền `vai_tro = 'chu_tiem'` ở component level** (đang thiếu — CLAUDE.md mục 14.8)

---

## Thứ tự triển khai

| TT | Việc cần làm | Mức độ | Lý do |
|----|-------------|--------|-------|
| 1 | Kết nối PaymentModal → bảng `thanh_toan` | **⛔ BLOCKING** | Vi phạm Rule 1.1 — data chỉ nằm trong localStorage |
| 2 | Chuyển doanh số/hoa hồng sang query Supabase | **⛔ BLOCKING** | Vi phạm Rule 1.1 — `getStoredBills()` đọc từ localStorage |
| 3 | UI PaymentModal hỗ trợ nhiều dòng thanh toán | Feature | DB đã sẵn sàng, chỉ cần làm UI |
| 4 | Thêm loại giảm giá % cho voucher (migration + UI + engine) | Feature | Cần migration mới + sửa UI + logic |
| 5 | Thêm ngày hết hạn + điều kiện cho voucher | Feature | Gộp chung migration với mục 4 |
| 6 | View DB + biểu đồ trend doanh số tháng | Feature | Nice-to-have sau khi data đã trên Supabase |

> **Lưu ý:** Mục 1 & 2 là blocking theo CLAUDE.md Rule 1.1 — phải sửa trước khi làm feature mới.
