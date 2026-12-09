# Spec chi tiết: Các tính năng P2 MISSING

> **TheStory CRM — Gửi Dev Antigravity**
> Ngày: 22/08/2026 | Ưu tiên: Trung bình (P2 — làm sau khi tiệm chạy được)
> Tài liệu này cover **5 tính năng P2 hoàn toàn chưa có code**.

---

## Quy tắc chung — áp dụng cho TẤT CẢ task

Tuân thủ CLAUDE.md: Supabase data, withLogging(), Zod validation, không `any`, migration UP+DOWN, test mobile 390px.

**Lưu ý:** `zod` đã cài (`^4.4.3`), `xlsx` đã cài (`^0.18.5`), `vitest` đã cài (`^2.0.5`). Không cần cài thêm thư viện nào cho các task dưới đây.

---

## 1. THS-022: Thống kê khách mới / quay lại

### Tình trạng hiện tại
- `/khach-hang/page.tsx` có CRUD, search, nạp thẻ
- Interface `Customer` có `tong_chi_tieu`, `lan_den_cuoi`, `hang` — nhưng **không có** `so_lan_ghe` hay `ngay_tao`
- Không có chart library nào trong dự án
- Không có logic phân biệt khách mới vs quay lại

### Mục đích
Chủ tiệm xem biểu đồ theo tháng: bao nhiêu khách mới, bao nhiêu khách quay lại. Giúp đánh giá hiệu quả marketing và retention.

### Định nghĩa nghiệp vụ
- **Khách mới trong tháng X** = khách có bill đầu tiên (bill `da_thanh_toan` cũ nhất) rơi vào tháng X
- **Khách quay lại trong tháng X** = khách có ≥2 bill `da_thanh_toan` tổng cộng, VÀ có ít nhất 1 bill trong tháng X, VÀ bill đầu tiên KHÔNG nằm trong tháng X

### Interface mới

```typescript
// Thêm vào Customer interface (bill-store.ts line 349)
export interface Customer {
  // ... fields hiện có ...
  so_lan_ghe: number        // tổng số bill da_thanh_toan (mặc định 0 cho KH cũ)
  ngay_tao: string          // ISO date lần đầu vào hệ thống
}
```

### Cần làm

#### A. Thêm field `so_lan_ghe` và `ngay_tao` vào Customer

**File:** `src/lib/bill-store.ts`

- Thêm 2 field vào interface `Customer` (line 349)
- Trong `getStoredCustomers()`: khi đọc customer cũ không có field → default `so_lan_ghe: 0`, `ngay_tao: lan_den_cuoi || new Date().toISOString()`
- Trong `saveOrUpdateCustomer()` (nếu có): khi lưu bill → `so_lan_ghe += 1`

#### B. Tính toán thống kê từ bill data

**File:** `src/app/khach-hang/page.tsx`

Thêm section "Thống kê" phía trên danh sách khách, gồm:

1. **KPI strip** (3 cards ngang):
   - "KH mới tháng này": đếm từ bills
   - "KH quay lại tháng này": đếm từ bills
   - "Tỷ lệ quay lại": `(quay_lai / (moi + quay_lai)) * 100`%

2. **Biểu đồ 6 tháng gần nhất** — vẽ bằng inline SVG (không cần chart library):

```
Khách mới vs Quay lại (6 tháng)

    40 ┤
    30 ┤    ██         ██
    20 ┤ ██ ██ ██   ██ ██ ██
    10 ┤ ██ ██ ██ ██ ██ ██ ██
     0 └─────────────────────
       T3  T4  T5  T6  T7  T8

    ██ Khách mới   ██ Quay lại
```

#### C. Logic tính toán

```typescript
function getCustomerStats(bills: BillData[], month: string): { moi: number; quayLai: number } {
  // 1. Group bills da_thanh_toan theo customer_phone (unique identifier)
  const billsByCustomer: Record<string, BillData[]> = {}
  const paidBills = bills.filter(b => b.status === 'da_thanh_toan' && !b.is_deleted)
  
  for (const bill of paidBills) {
    const key = bill.customer_phone || bill.customer_name
    if (!billsByCustomer[key]) billsByCustomer[key] = []
    billsByCustomer[key].push(bill)
  }
  
  let moi = 0
  let quayLai = 0
  
  for (const [_, customerBills] of Object.entries(billsByCustomer)) {
    // Sort by created_at ascending
    customerBills.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
    
    const firstBillMonth = customerBills[0].created_at.substring(0, 7) // "2026-08"
    const hasInMonth = customerBills.some(b => b.created_at.startsWith(month))
    
    if (!hasInMonth) continue
    
    if (firstBillMonth === month) {
      moi++
    } else {
      quayLai++
    }
  }
  
  return { moi, quayLai }
}
```

#### D. SVG bar chart component

```typescript
// src/components/CustomerStatsChart.tsx
function CustomerStatsChart({ data }: { data: { month: string; moi: number; quayLai: number }[] }) {
  const maxVal = Math.max(...data.flatMap(d => [d.moi, d.quayLai]), 1)
  const barW = 24
  const gap = 8
  const chartH = 120
  const chartW = data.length * (barW * 2 + gap * 3)
  
  return (
    <svg viewBox={`0 0 ${chartW + 40} ${chartH + 30}`} className="w-full max-w-md">
      {data.map((d, i) => {
        const x = 40 + i * (barW * 2 + gap * 3)
        const hMoi = (d.moi / maxVal) * chartH
        const hQL = (d.quayLai / maxVal) * chartH
        return (
          <g key={d.month}>
            {/* Bar mới */}
            <rect x={x} y={chartH - hMoi} width={barW} height={hMoi} rx={3} fill="#4CAF50" />
            <text x={x + barW/2} y={chartH - hMoi - 4} textAnchor="middle" fontSize={10}>{d.moi}</text>
            {/* Bar quay lại */}
            <rect x={x + barW + gap} y={chartH - hQL} width={barW} height={hQL} rx={3} fill="#D4AF37" />
            <text x={x + barW + gap + barW/2} y={chartH - hQL - 4} textAnchor="middle" fontSize={10}>{d.quayLai}</text>
            {/* Label tháng */}
            <text x={x + barW + gap/2} y={chartH + 16} textAnchor="middle" fontSize={10}>T{d.month.split('-')[1]}</text>
          </g>
        )
      })}
    </svg>
  )
}
```

#### E. Phân quyền
- `chu_tiem`, `le_tan`: xem biểu đồ
- `ky_thuat_vien`: không thấy section thống kê

#### F. Test
- Tạo 3 KH mới (mỗi KH có 1 bill duy nhất trong tháng này) → KH mới = 3, quay lại = 0
- Cho 1 KH cũ (có bill tháng trước) tạo bill tháng này → KH quay lại = 1
- Biểu đồ hiển thị đúng 6 cột tháng, responsive trên 390px

---

## 2. THS-063: Đối chiếu ngân hàng

### Tình trạng hiện tại
- Ca làm việc (`/ca-lam-viec/page.tsx`) đã tính `thuChuyenKhoan` từ `bill.transfer_amount`
- `xlsx` đã cài sẵn — dùng được cho parse CSV/Excel
- Không có code đối chiếu nào

### Mục đích
Chủ tiệm import sao kê ngân hàng (CSV/Excel), hệ thống tự khớp với các giao dịch chuyển khoản đã ghi nhận. Giao dịch chưa khớp → danh sách chờ xử lý tay.

### Interface mới

```typescript
// Thêm vào bill-store.ts
export interface GiaoDichNganHang {
  id: string
  ngay: string              // ISO date từ sao kê
  so_tien: number           // VND integer
  noi_dung: string          // nội dung chuyển khoản
  nguon: string             // "Sao kê MB Bank 08/2026"
}

export interface DoiChieuResult {
  id: string
  giao_dich_id: string      // ID giao dịch ngân hàng
  bill_id: string | null    // bill khớp được, null nếu chưa khớp
  so_tien_ngan_hang: number
  so_tien_bill: number | null
  trang_thai: 'da_khop' | 'cho_xu_ly' | 'bo_qua'
  khop_tu_dong: boolean     // true nếu system auto-match
  ghi_chu?: string
  created_at: string
}

export interface PhienDoiChieu {
  id: string
  ten_file: string          // "saoke_mb_082026.csv"
  ngay_import: string
  tong_giao_dich: number
  da_khop: number
  cho_xu_ly: number
  bo_qua: number
  chi_tiet: DoiChieuResult[]
}

// Persist: key ths_doi_chieu, getter/setter
```

### Cần làm

#### A. Thêm tab "Đối chiếu NH" vào trang Ca làm việc

**File:** `src/app/ca-lam-viec/page.tsx`

Thêm section mới (hoặc route riêng `/ca-lam-viec/doi-chieu`). Chỉ hiện cho `chu_tiem`.

#### B. Flow import sao kê

1. **Nút "Import sao kê ngân hàng"** → `<input type="file" accept=".csv,.xlsx,.xls">`
2. **Parse file** bằng `xlsx`:
   ```typescript
   import * as XLSX from 'xlsx'
   
   function parseBankStatement(file: File): Promise<GiaoDichNganHang[]> {
     return new Promise((resolve) => {
       const reader = new FileReader()
       reader.onload = (e) => {
         const data = new Uint8Array(e.target!.result as ArrayBuffer)
         const wb = XLSX.read(data, { type: 'array' })
         const ws = wb.Sheets[wb.SheetNames[0]]
         const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws)
         
         const result: GiaoDichNganHang[] = rows
           .filter(row => {
             // Chỉ lấy dòng có số tiền > 0 (tiền vào)
             const amount = Number(row['Số tiền'] || row['Credit'] || row['Có'] || 0)
             return amount > 0
           })
           .map((row, i) => ({
             id: `gd-${Date.now()}-${i}`,
             ngay: String(row['Ngày'] || row['Date'] || ''),
             so_tien: Math.round(Number(row['Số tiền'] || row['Credit'] || row['Có'] || 0)),
             noi_dung: String(row['Nội dung'] || row['Description'] || row['Diễn giải'] || ''),
             nguon: file.name
           }))
         
         resolve(result)
       }
       reader.readAsArrayBuffer(file)
     })
   }
   ```
3. **Hiện preview**: bảng các giao dịch đã parse, cho xác nhận trước khi chạy đối chiếu

#### C. Logic khớp tự động

```typescript
function autoMatch(
  giaoDichNH: GiaoDichNganHang[],
  bills: BillData[]
): DoiChieuResult[] {
  const transferBills = bills.filter(
    b => b.status === 'da_thanh_toan' && (b.transfer_amount || 0) > 0 && !b.is_deleted
  )
  
  const results: DoiChieuResult[] = []
  const usedBillIds = new Set<string>()
  
  for (const gd of giaoDichNH) {
    // Tìm bill khớp: cùng số tiền, cùng ngày (±1 ngày)
    const gdDate = new Date(gd.ngay)
    
    const match = transferBills.find(bill => {
      if (usedBillIds.has(bill.id)) return false
      
      const billDate = new Date(bill.created_at)
      const dayDiff = Math.abs(gdDate.getTime() - billDate.getTime()) / (1000 * 60 * 60 * 24)
      
      return bill.transfer_amount === gd.so_tien && dayDiff <= 1
    })
    
    if (match) {
      usedBillIds.add(match.id)
      results.push({
        id: `dc-${Date.now()}-${gd.id}`,
        giao_dich_id: gd.id,
        bill_id: match.id,
        so_tien_ngan_hang: gd.so_tien,
        so_tien_bill: match.transfer_amount!,
        trang_thai: 'da_khop',
        khop_tu_dong: true,
        created_at: new Date().toISOString()
      })
    } else {
      results.push({
        id: `dc-${Date.now()}-${gd.id}`,
        giao_dich_id: gd.id,
        bill_id: null,
        so_tien_ngan_hang: gd.so_tien,
        so_tien_bill: null,
        trang_thai: 'cho_xu_ly',
        khop_tu_dong: false,
        created_at: new Date().toISOString()
      })
    }
  }
  
  return results
}
```

#### D. UI kết quả đối chiếu

Sau khi chạy match, hiện bảng kết quả chia 3 nhóm:

**Tab "Đã khớp" (xanh):**
| # | Ngày NH | Số tiền | Nội dung CK | Bill khớp | Khách |
|---|---------|---------|-------------|-----------|-------|

**Tab "Chờ xử lý" (vàng):**
| # | Ngày NH | Số tiền | Nội dung CK | Hành động |
|---|---------|---------|-------------|-----------|
- Hành động: dropdown chọn bill để khớp tay, hoặc "Bỏ qua"

**Tab "Bỏ qua" (xám):**
- Giao dịch đã đánh dấu bỏ qua (không phải thanh toán DV)

**KPI strip phía trên:**
- Tổng giao dịch: X | Đã khớp: Y | Chờ xử lý: Z | Bỏ qua: W

#### E. Lưu phiên đối chiếu

Lưu `PhienDoiChieu` vào localStorage (`ths_doi_chieu`). Hiện lịch sử các phiên đối chiếu cũ.

#### F. Phân quyền
- Chỉ `chu_tiem` truy cập được

#### G. Test
- Import CSV có 5 dòng, trong đó 3 dòng khớp số tiền + ngày với bill → auto-match 3, chờ xử lý 2
- Khớp tay 1 giao dịch chờ → chuyển sang "Đã khớp"
- Bỏ qua 1 giao dịch → chuyển sang "Bỏ qua"
- KPI strip cập nhật đúng sau mỗi hành động

---

## 3. THS-080: Upload ảnh sản phẩm/bill

### Tình trạng hiện tại
- Không có code upload nào
- Supabase Storage chưa kết nối (Supabase URL là placeholder)
- `BillData` không có field ảnh

### Mục đích
Sau khi thanh toán bill, NV chụp ảnh sản phẩm (mẫu móng, mẫu mi) gắn vào bill. Chủ tiệm xem gallery theo ngày/KTV/khách.

### Giới hạn kỹ thuật
- **Tạm thời dùng base64 localStorage** (vì Supabase chưa kết nối)
- Tối đa **3 ảnh / bill**, resize xuống **800px width**, quality 0.7
- localStorage ~5MB → ước tính chứa được ~30-50 ảnh
- **Khi chuyển Supabase**: migrate sang Supabase Storage, xóa base64

### Interface mới

```typescript
// Thêm vào BillData interface (bill-store.ts line 28)
export interface BillData {
  // ... fields hiện có ...
  images?: string[]          // base64 ảnh (tạm, chuyển URL Supabase sau)
  image_note?: string        // ghi chú nếu chưa có ảnh
}
```

### Cần làm

#### A. Helper compress ảnh

**File:** `src/lib/image-utils.ts` (tạo mới)

```typescript
export function compressImage(file: File, maxWidth = 800, quality = 0.7): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      const img = new Image()
      img.onload = () => {
        const canvas = document.createElement('canvas')
        const ratio = Math.min(maxWidth / img.width, 1)
        canvas.width = img.width * ratio
        canvas.height = img.height * ratio
        const ctx = canvas.getContext('2d')!
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        resolve(canvas.toDataURL('image/jpeg', quality))
      }
      img.onerror = reject
      img.src = e.target!.result as string
    }
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}
```

#### B. Section ảnh trong bill detail

**File:** `src/app/bill/page.tsx` (hoặc component bill detail)

Sau khi bill chuyển `da_thanh_toan`, hiện section "Ảnh sản phẩm" ở cuối bill detail:

```
┌─────────────────────────────────────────┐
│ 📸 Ảnh sản phẩm                        │
│                                         │
│ [ảnh 1] [ảnh 2] [+ Thêm ảnh]          │
│                                         │
│ Hoặc: _____ Ghi chú lý do chưa có ảnh │
└─────────────────────────────────────────┘
```

1. **Nút "+ Thêm ảnh"**: `<input type="file" accept="image/*" capture="environment" multiple>`
   - `capture="environment"` → mở camera trên điện thoại
   - Cho chọn tối đa 3 ảnh
   - Mỗi ảnh → `compressImage()` → push vào `bill.images[]` → `saveStoredBills()`
2. **Preview**: thumbnail grid 3 cột, bấm vào → xem full size (modal lightbox đơn giản)
3. **Xóa ảnh**: nút X góc trên mỗi thumbnail → confirm → xóa khỏi mảng
4. **Ghi chú**: nếu `images` rỗng, hiện input "Lý do chưa có ảnh" → lưu vào `image_note`

#### C. Icon cảnh báo trên danh sách bill

**File:** `src/app/bill/page.tsx` (bill list)

Bill `da_thanh_toan` mà `images` rỗng/undefined VÀ `image_note` rỗng → hiện icon 📷⚠️ nhỏ cạnh mã bill.

#### D. Gallery ảnh chung (optional)

Thêm section "Thư viện ảnh" vào `/khach-hang` hoặc trang riêng:
- Grid ảnh từ tất cả bills có images
- Filter theo: ngày, KTV (từ bill groups), khách
- Mỗi ảnh hiện kèm: mã bill, tên khách, ngày

#### E. Phân quyền
- Tất cả role có thể thêm ảnh vào bill (sau thanh toán)
- Gallery ảnh: `chu_tiem` và `le_tan`

#### F. Test
- Chụp 2 ảnh từ camera điện thoại → ảnh hiện trong bill → refresh → ảnh vẫn còn
- Thêm ảnh thứ 4 → toast "Tối đa 3 ảnh"
- Ảnh compress đúng (kiểm tra size base64 < 200KB mỗi ảnh)
- Bill không có ảnh → icon cảnh báo hiện trên danh sách

---

## 4. THS-081: Cảnh báo bill thiếu ảnh khi kết ca

### Tình trạng hiện tại
- Kết ca (`/ca-lam-viec/page.tsx`) đã có flow đóng ca: nhập tồn thực tế, tính chênh lệch
- THS-080 chưa có → THS-081 phụ thuộc THS-080

### Mục đích
Khi kết ca, hệ thống liệt kê bill đã thanh toán trong ca mà chưa có ảnh. Không chặn kết ca, chỉ cảnh báo.

### Cần làm

#### A. Thêm section cảnh báo trước nút "Kết ca"

**File:** `src/app/ca-lam-viec/page.tsx`

Trước form kết ca (nhập tồn thực tế), thêm block:

```typescript
// Lọc bill trong ca hiện tại thiếu ảnh
const billsThieuAnh = todayBills.filter(
  b => b.status === 'da_thanh_toan' && (!b.images || b.images.length === 0) && !b.image_note
)
```

```
┌─────────────────────────────────────────────────┐
│ ⚠️ {billsThieuAnh.length} bill chưa có ảnh     │
│                                                 │
│ #B-172401 — Nguyễn Văn A — 850.000đ  [Bổ sung] │
│ #B-172402 — Trần Thị B — 320.000đ    [Bổ sung] │
│                                                 │
│ Bạn vẫn có thể kết ca mà không cần ảnh.         │
└─────────────────────────────────────────────────┘
```

- **Nút [Bổ sung]**: mở modal upload ảnh cho bill đó (reuse logic THS-080)
- **Hoặc nút [Ghi lý do]**: input text → lưu vào `bill.image_note`
- Section chỉ hiện khi `billsThieuAnh.length > 0`
- **Không chặn kết ca** — chỉ hiện cảnh báo

#### B. Đếm bill thiếu ảnh trên KPI kết ca

Thêm 1 dòng vào summary kết ca:
```
Tổng bill: 8 | Có ảnh: 5 | Thiếu ảnh: 3
```

#### C. Phân quyền
- Hiện cho tất cả role có quyền kết ca (`chu_tiem`, `le_tan`)

#### D. Test
- Tạo 3 bill, 1 có ảnh, 1 có image_note, 1 không có gì → cảnh báo chỉ hiện 1 bill
- Bổ sung ảnh từ cảnh báo → bill biến mất khỏi danh sách thiếu
- Bấm kết ca khi vẫn còn bill thiếu ảnh → cho kết ca bình thường (không chặn)

---

## 5. THS-103: Đối chiếu check-out vs bill cuối cùng

### Tình trạng hiện tại
- Chấm công (`/cham-cong/page.tsx`) có check-in/out, hiện giờ vào/ra
- Bills có `created_at` (ISO), `updated_at`, `status`, và `groups[].nhan_vien_id`
- Không có logic so sánh giờ check-out với bill cuối

### Mục đích
Cảnh báo chủ tiệm khi:
- NV check-out rồi nhưng vẫn còn bill chưa xong (check-out sớm hơn bill cuối > 30 phút)
- NV ở lại quá lâu sau bill cuối (check-out muộn hơn > 2 giờ)

### Cần làm

#### A. Thêm cột "Bill cuối" vào bảng chấm công (view chủ tiệm)

**File:** `src/app/cham-cong/page.tsx`

Trong view chấm công cho `chu_tiem`/`le_tan`, thêm cột mới sau check-out:

| NV | Check-in | Check-out | Bill cuối | Cảnh báo |
|----|----------|-----------|-----------|----------|

#### B. Logic tính giờ bill cuối

```typescript
function getLastBillTime(staffId: string, date: string, bills: BillData[]): string | null {
  // Tìm tất cả bill da_thanh_toan trong ngày, mà NV có group trong đó
  const staffBills = bills.filter(b => {
    if (b.status !== 'da_thanh_toan' || b.is_deleted) return false
    if (!b.updated_at.startsWith(date) && !b.created_at.startsWith(date)) return false
    return b.groups.some(g => g.nhan_vien_id === staffId)
  })
  
  if (staffBills.length === 0) return null
  
  // Sắp theo updated_at giảm dần, lấy bill cuối cùng
  staffBills.sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime())
  
  return staffBills[0].updated_at
}
```

#### C. Logic cảnh báo

```typescript
function getCheckoutWarning(
  checkOutTime: string | undefined,
  lastBillTime: string | null
): { type: 'normal' | 'early' | 'late'; message: string } | null {
  if (!checkOutTime || !lastBillTime) return null
  
  const coTime = new Date(checkOutTime).getTime()
  const billTime = new Date(lastBillTime).getTime()
  const diffMinutes = (coTime - billTime) / (1000 * 60)
  
  if (diffMinutes < -30) {
    // Check-out TRƯỚC bill cuối > 30 phút → NV check-out sớm, vẫn còn bill
    return {
      type: 'early',
      message: `Check-out sớm hơn bill cuối ${Math.abs(Math.round(diffMinutes))} phút`
    }
  }
  
  if (diffMinutes > 120) {
    // Check-out SAU bill cuối > 2 giờ → NV ở lại quá lâu
    return {
      type: 'late',
      message: `Check-out muộn hơn bill cuối ${Math.round(diffMinutes / 60)} giờ ${Math.round(diffMinutes % 60)} phút`
    }
  }
  
  return { type: 'normal', message: '' }
}
```

#### D. UI hiển thị

Trong dòng chấm công của mỗi NV:

```tsx
const lastBill = getLastBillTime(staff.id, selectedDate, bills)
const warning = getCheckoutWarning(record?.check_out, lastBill)

// Cột Bill cuối:
{lastBill ? (
  <span className="font-mono text-xs">
    {new Date(lastBill).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
  </span>
) : (
  <span className="text-zinc-400 text-xs">Không có bill</span>
)}

// Cột Cảnh báo:
{warning?.type === 'early' && (
  <span className="text-xs px-2 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200 font-bold">
    ⚠️ {warning.message}
  </span>
)}
{warning?.type === 'late' && (
  <span className="text-xs px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 font-bold">
    ⏰ {warning.message}
  </span>
)}
```

#### E. Cấu hình ngưỡng (optional)

Cho chủ tiệm config ngưỡng cảnh báo (mặc định: sớm 30 phút, muộn 120 phút):

```typescript
const WARNING_CONFIG = {
  early_threshold_minutes: 30,   // cảnh báo nếu check-out sớm hơn bill cuối X phút
  late_threshold_minutes: 120,   // cảnh báo nếu check-out muộn hơn bill cuối X phút
}
```

Có thể lưu vào localStorage key `ths_checkout_warning_config`, cho sửa ở trang admin.

#### F. Phân quyền
- Chỉ `chu_tiem` và `le_tan` thấy cột "Bill cuối" và cảnh báo
- `ky_thuat_vien` không thấy (tránh gây áp lực)

#### G. Test
- NV check-out lúc 16:00, bill cuối lúc 16:30 → cảnh báo đỏ "Check-out sớm hơn 30 phút"
- NV check-out lúc 20:00, bill cuối lúc 17:00 → cảnh báo vàng "Check-out muộn hơn 3 giờ"
- NV check-out lúc 17:30, bill cuối lúc 17:15 → không cảnh báo (15 phút, trong ngưỡng)
- NV không có bill trong ngày → cột hiện "Không có bill", không cảnh báo

---

## Thứ tự thực hiện khuyến nghị

```
1. THS-080 (Upload ảnh)          ← THS-081 phụ thuộc
2. THS-081 (Cảnh báo thiếu ảnh)  ← làm ngay sau THS-080
3. THS-022 (Thống kê KH)         ← độc lập
4. THS-103 (Check-out vs bill)   ← độc lập
5. THS-063 (Đối chiếu NH)        ← phức tạp nhất, làm cuối
```

Task 3, 4, 5 độc lập — có thể làm song song.
