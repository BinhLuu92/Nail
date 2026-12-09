# Code Review Notes — Các lỗi phát hiện, hướng khắc phục & Rules

> **Ngày review:** 2026-09-11
> **Phạm vi:** Code mới thêm gần đây: `bao-cao/don-hang`, `khach-hang`, `bill`, `thong-ke-anh`, `sidebar`, `use-queries`

---

## 🔴 Lỗi nghiêm trọng (Critical)

### 1. Upload ảnh bị duplicate khi save bill
- **File:** `src/app/bill/page.tsx` — `handleAddBillImages`
- **Nguyên nhân:** Hàm `handleAddBillImages` upload ảnh ngay lập tức (fire-and-forget), sau đó khi save bill (`handleSaveDraft` / `handleConfirmPayment`) lại upload lần nữa → mỗi ảnh upload 2 lần.
- **Đã fix:** Xóa phần upload fire-and-forget trong `handleAddBillImages`. Tách logic upload thành hàm shared `uploadPendingImages()` chỉ gọi khi save.
- **Rule:** Upload ảnh chỉ xảy ra tại 1 điểm duy nhất trong flow save. Không fire-and-forget.

### 2. API POST images không giới hạn số lượng
- **File:** `src/app/api/bills/[id]/images/route.ts`
- **Nguyên nhân:** Không check số ảnh hiện có trước khi insert → reload/re-save tạo thêm ảnh liên tục.
- **Đã fix:** Thêm guard check `existingCount >= 3` → trả 409 nếu đã đủ ảnh.
- **Rule:** API POST phải validate trạng thái hiện tại trước khi insert (idempotent-safe).

### 3. Dedup ảnh theo ID thay vì nội dung
- **File:** `src/app/api/bills/[id]/images/route.ts` (GET), `src/app/api/thong-ke-anh/route.ts`
- **Nguyên nhân:** 2 record khác ID nhưng cùng `storage_path` (cùng ảnh) → hiển thị duplicate.
- **Đã fix:** Dùng `Set<string>` theo `storage_path` để dedup trong cả GET và thống kê.
- **Rule:** Dedup ảnh luôn theo `storage_path`, không phải `id`.

### 4. SQLite image count luôn = 1
- **File:** `src/app/api/bao-cao/don-hang/route.ts` (line ~202)
- **Nguyên nhân:** `imageCountMap[bId] = 1` thay vì `(imageCountMap[bId] || 0) + 1` → mọi bill luôn hiện 1 ảnh dù có nhiều hơn.
- **Đã fix:** Sửa thành increment đúng.
- **Rule:** Khi đếm từ loop, luôn dùng pattern `(map[key] || 0) + 1`, không gán cứng.

---

## 🟡 Lỗi trung bình (Medium)

### 5. `le_tan` truy cập được `/bao-cao/don-hang`
- **File:** `src/components/layout/sidebar.tsx`
- **Nguyên nhân:** Menu sidebar hiện link `/bao-cao/don-hang` cho role `le_tan`.
- **Đã fix:** Xóa link khỏi menu `le_tan` (theo CLAUDE.md Rule 3.3: `/bao-cao` chỉ cho `chu_tiem`).
- **Rule:** Phân quyền trang phải kiểm tra ở cả sidebar LẪN middleware. Xem bảng Rule 3.3 trong CLAUDE.md.

### 6. `todayStr` bị stale sau nửa đêm
- **File:** `src/app/bao-cao/don-hang/page.tsx`
- **Nguyên nhân:** `const todayStr = new Date().toISOString().split('T')[0]` chạy 1 lần khi render → nếu user mở trang trước 12h đêm rồi dùng tiếp sau 12h, ngày vẫn là ngày cũ.
- **Đã fix:** Đổi thành `const getToday = () => new Date().toISOString().split('T')[0]` và gọi `getToday()` mỗi lần cần.
- **Rule:** Giá trị phụ thuộc thời gian thực phải tính lại mỗi lần dùng, không cache ở module-level.

### 7. Duplicate `getStatusBadge()` — cùng logic viết 2 lần
- **File:** `src/app/bao-cao/don-hang/page.tsx`
- **Nguyên nhân:** `getStatusBadge` được copy-paste trong cả `BaoCaoDonHangPage` component và `ReadOnlyBillDetailModal` component, với style khác nhau.
- **Đã fix:** Extract thành 1 function duy nhất ở module-level, xóa 2 bản copy bên trong.
- **Rule:** Không duplicate logic UI. Extract shared functions ra ngoài component.

### 8. `as any` trong Supabase insert
- **File:** `src/app/api/bills/[id]/images/route.ts` (POST)
- **Nguyên nhân:** Dùng `as any` để bypass TypeScript khi insert record.
- **Đã fix:** Thay `as any` bằng `?? undefined` cho nullable fields.
- **Rule:** CLAUDE.md Rule 6.1 — Cấm dùng `any`. Dùng `?? undefined` cho optional fields.

### 9. Duplicate interface `BillImageItem`
- **File:** `src/app/api/thong-ke-anh/route.ts`
- **Nguyên nhân:** Interface `BillImageItem` được khai báo 2 lần trong cùng file.
- **Đã fix:** Xóa bản khai báo thứ 2.
- **Rule:** Mỗi interface chỉ khai báo 1 lần. Dùng import nếu cần ở nhiều file.

---

## 🟠 Lỗi nhẹ (Low) — Cần fix

### 10. 6+ chỗ dùng `any` trong `bao-cao/don-hang/page.tsx`
- **Nguyên nhân:** `useState<any>`, `group: any`, `item: any` trong map/reduce.
- **Đã fix:** Tạo interfaces `BillDetailData`, `BillGroup`, `BillLineItem` và thay thế tất cả `any`.
- **Rule:** CLAUDE.md Rule 6.1 — Cấm dùng `any`. Định nghĩa interface cho mọi data shape.

### 11. 5+ chỗ dùng `any` trong `khach-hang/page.tsx`
- **Chưa fix** — cần developer xử lý tiếp.
- **Rule:** Tương tự #10.

### 12. 7 empty `catch {}` blocks trong `bao-cao/don-hang/route.ts`
- **Nguyên nhân:** Error bị nuốt hoàn toàn, không log, khó debug.
- **Chưa fix** — cần thêm `console.error` tối thiểu trong mỗi catch.
- **Rule:** CLAUDE.md Rule 4 — Logging bắt buộc. Empty catch block = mất trace khi có lỗi.

### 13. `parseVND` import nhưng không dùng trong `khach-hang/page.tsx`
- **Chưa fix** — cần xóa unused import.
- **Rule:** Không để unused imports. `tsc --noEmit` + ESLint sẽ bắt.

### 14. `useBaoCaoDonHangQuery` và `useBatchBillImagesQuery` thiếu generic type params
- **File:** `src/hooks/use-queries.ts`
- **Chưa fix** — cần thêm `<BaoCaoDonHangResponse>` etc. vào `useQuery<>`.
- **Rule:** TanStack Query hooks luôn khai báo generic type cho data.

---

## ✅ Rules bắt buộc cho lần sau

### R1: Không dùng `any` (CLAUDE.md Rule 6.1)
- Dùng `unknown` + type narrowing cho catch blocks
- Định nghĩa interface cho mọi API response shape
- `as any` → tìm cách khác (conditional types, `?? undefined`, proper generics)

### R2: Mọi API route bọc `withLogging()` (CLAUDE.md Rule 4.1)
- Không viết `export async function GET()` trần
- Phải dùng `export const GET = withLogging(...)` pattern

### R3: Empty `catch {}` phải có logging
- Tối thiểu: `catch (err) { console.error('Mô tả context:', err) }`
- Lý tưởng: gọi `logger.error()` với requestId

### R4: Upload ảnh chỉ ở 1 điểm trong flow
- Không fire-and-forget upload
- Không upload trùng ở cả onChange và onSave
- API POST phải check `existingCount` trước khi insert

### R5: Dedup ảnh theo `storage_path`, không theo `id`
- Dùng `Set<string>` track `storage_path` đã thấy
- Giới hạn tối đa 3 ảnh/bill ở cả client và server

### R6: Không duplicate logic giữa components
- Extract shared functions ra module-level hoặc `src/lib/`
- Nếu 2 component dùng cùng logic → 1 function shared

### R7: Giá trị thời gian phải tính fresh
- Không `const today = new Date()` ở top-level rồi dùng lại
- Dùng function getter: `const getToday = () => ...`

### R8: Phân quyền phải check ở cả sidebar VÀ middleware
- Ẩn menu ở sidebar là chưa đủ
- Middleware phải chặn truy cập route
- Xem bảng phân quyền Rule 3.3 trong CLAUDE.md

### R9: Zod validate input ở mọi API route (CLAUDE.md Rule 5.1)
- Schema đặt tại `src/lib/schemas/`
- Import và `.safeParse()` trước khi dùng data

### R10: Tiền lưu INTEGER (CLAUDE.md Rule 7.1)
- Không dùng float/double cho tiền VND
- `Math.round()` chỉ gọi 1 lần cuối cùng

---

## Tổng kết

| Hạng mục | Đã fix | Cần fix thêm |
|----------|--------|--------------|
| Critical bugs | 4/4 | 0 |
| Medium bugs | 5/5 | 0 |
| Low issues | 1/5 | 4 (xem #11, #12, #13, #14) |

**Việc cần làm tiếp:**
1. Fix `any` trong `khach-hang/page.tsx` (#11)
2. Thêm `console.error` vào 7 empty `catch {}` trong `bao-cao/don-hang/route.ts` (#12)
3. Xóa unused import `parseVND` trong `khach-hang/page.tsx` (#13)
4. Thêm generic type params cho React Query hooks (#14)
