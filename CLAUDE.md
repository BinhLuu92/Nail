# TheStory CRM — Quy tắc phát triển bắt buộc

> **Dự án:** TheStory CRM cho tiệm nail/spa
> **Brief gốc:** `THESTORY_CRM_Technical_Brief.md`
> **Spec chi tiết:** `FULL_SPEC.md`, `PARTIAL_FEATURES_SPEC.md`, `SCAFFOLD_FEATURES_SPEC.md`, `BOOKING_SPEC.md`

---

## 0. Đọc trước khi code — KHÔNG ĐƯỢC BỎ QUA

Mọi thay đổi code PHẢI tuân thủ tất cả rules bên dưới. Vi phạm bất kỳ rule nào = ticket bị trả lại.

---

## 1. SQLITE LÀ NGUỒN DỮ LIỆU DUY NHẤT

> Quyết định 02/10/2026: bỏ Supabase, toàn bộ dữ liệu lưu SQLite trên server (`db/database.db`).
> Cấm thêm lại `@supabase/*` hoặc bất kỳ DB thứ hai nào khi chưa có quyết định mới.

### Rule 1.1: Mọi dữ liệu nghiệp vụ đọc/ghi qua API → SQLite
- **Tất cả data nghiệp vụ** (bill, khách hàng, nhân viên, dịch vụ, kho, ca làm việc, sổ quỹ, chấm công, booking, thông báo, log) PHẢI đọc/ghi qua API route trong `src/app/api/`, API ghi vào SQLite.
- Client **không** truy cập DB trực tiếp; chỉ server import `src/lib/db.ts`.
- Cache phía trình duyệt (`src/lib/bill-store.ts`) CHỈ là bản sao tạm; nguồn đúng luôn là SQLite.
- **Cấm** hàm lưu "rỗng" (no-op) hoặc trả dữ liệu mẫu cứng thay cho dữ liệu thật.
- localStorage/sessionStorage CHỈ dùng cho: draft bill chưa lưu, UI preferences.

### Rule 1.2: Schema SQLite
- Bảng tạo trong `initDatabase()` của `src/lib/db.ts` bằng `CREATE TABLE IF NOT EXISTS`.
- Thêm cột cho bảng đã có: `ALTER TABLE ... ADD COLUMN` trong `try/catch`, đặt **sau** lệnh tạo bảng đó.
- **Cấm** câu lệnh sửa/xóa dữ liệu chạy mỗi lần khởi động (VD: `UPDATE dich_vu SET ty_le_hh = ...`).
- Phân hệ dạng danh sách có `id` → đăng ký trong `src/lib/sqlite-collections.ts` (dùng chung route `/api/collections/[name]`).
- Ghi nhiều bước (bill + ảnh + lịch sử, nhập/xuất kho, kiểm kê...) PHẢI bọc trong `withTransaction()` của `db.ts`.

### Rule 1.3: Lưu theo bản ghi, server quyết định
- Client chỉ gửi bản ghi mới/đã đổi; server upsert theo `id`. **Cấm** "xóa hết rồi chèn lại cả danh sách".
- Khi có conflict giữa cache và server, server wins.
- Lỗi lưu PHẢI báo cho người dùng (toast), không nuốt lỗi rồi trả `success: true`.

### Rule 1.4: Sao lưu
- File `db/database.db` là toàn bộ dữ liệu của tiệm → PHẢI có lịch sao lưu định kỳ trên server.

---

## 2. AUTH PHẢI XÁC THỰC Ở SERVER

### Rule 2.1: Đăng nhập kiểm tra ở server
- Đăng nhập qua API (VD: `POST /api/auth/login`) — server so mật khẩu, client không bao giờ nhận được mật khẩu.
- Mật khẩu lưu dạng **hash** (bcrypt/argon2), cấm lưu chữ thường.
- **Cấm** mật khẩu vạn năng / tài khoản hardcode / so mật khẩu ở trình duyệt.
- **Cấm** API trả về trường `mat_khau`.

### Rule 2.2: Session management
- Session là cookie **httpOnly, có ký** (hoặc session id lưu trong bảng SQLite), không phải JSON user tự do trong cookie.
- Vai trò (`vai_tro`) lấy từ DB phía server, **không** tin vai trò client gửi lên.

### Rule 2.3: Middleware phải chặn thật
- `src/middleware.ts` chặn mọi trang khi chưa đăng nhập và áp dụng bảng phân quyền ở Rule 3.3.
- `/api/*` (trừ đăng nhập) trả 401 khi chưa đăng nhập.

---

## 3. PHÂN QUYỀN PHẢI CHẶN Ở SERVER (SQLite không có RLS)

### Rule 3.1: Mỗi API route tự kiểm tra quyền
SQLite không có Row Level Security → mọi API PHẢI lọc dữ liệu theo vai trò trước khi trả về:
- `bills` — KTV chỉ xem bill có nhóm của mình
- `customers` — KTV không xem được
- `ca_lam_viec`, `phieu_thu_chi`, `phien_doi_chieu` — KTV không xem được
- `cham_cong` — KTV chỉ xem của mình
- `/api/doanh-so` — KTV chỉ xem của mình, lễ tân bị chặn

### Rule 3.2: Test phân quyền bắt buộc
Mỗi khi viết/sửa API có phân quyền, PHẢI có test tích hợp (Vitest, DB tạm qua biến `THS_DB_DIR`):
1. Gọi API với cookie của 3 role khác nhau
2. Verify KTV / lễ tân bị chặn đúng chỗ
3. Ghi kết quả test vào PR description

### Rule 3.3: Phân quyền trang
| Route | chu_tiem | le_tan | ky_thuat_vien |
|-------|----------|--------|---------------|
| /bao-cao | ✅ | ❌ | ❌ |
| /admin/* | ✅ | ❌ | ❌ |
| /bill | ✅ | ✅ | ❌ (chỉ /bill/cua-toi) |
| /khach-hang | ✅ | ✅ | ❌ |
| /kho | ✅ | ✅ | ❌ |
| /doanh-so-ca-nhan | ✅ | ❌ | ✅ (chỉ của mình) |
| /cham-cong | ✅ | ✅ | ✅ (chỉ của mình) |
| /booking | ✅ | ✅ | ✅ (chỉ xem) |

Kiểm tra quyền PHẢI thực hiện ở CẢ middleware LẪN API route. Không được chỉ ẩn menu ở sidebar.

---

## 4. LOGGING — KHÔNG CÓ LOG = KHÔNG MERGE

### Rule 4.1: Mọi server action và API route PHẢI dùng withLogging()
```typescript
// ĐÚNG:
export const POST = withLogging(async (req: Request) => { ... })

// SAI:
export async function POST(req: Request) { ... } // không có logging
```

### Rule 4.2: Format log bắt buộc
Mỗi log entry PHẢI có đủ: `timestamp`, `request_id`, `user_id`, `route`, `action`, `status`, `duration_ms`, `error` (có stack khi lỗi).

### Rule 4.3: Logger phải có đủ 3 level
`logger.info()`, `logger.warn()`, `logger.error()` — hiện đang thiếu `warn()`, phải thêm.

### Rule 4.4: Log ghi vào cả 2 nơi
- Bảng `he_thong_log` trong SQLite (log kỹ thuật, tự xóa sau 30 ngày); log nghiệp vụ hiển thị ở /admin/log nằm trong `nhat_ky_hoat_dong`
- `console.log` (để xem trên PM2 / terminal server)

### Rule 4.5: Script batch phải xuất report JSON
Mọi migration, seed, script tính toán hàng loạt PHẢI xuất file JSON cuối cùng gồm: số bản ghi xử lý, số lỗi, danh sách ID lỗi.

---

## 5. VALIDATION VỚI ZOD — BẮT BUỘC

### Rule 5.1: Mọi API route PHẢI validate input bằng Zod
```typescript
// ĐÚNG:
const schema = z.object({ so_tien: z.number().int().positive(), ... })
const data = schema.parse(await req.json())

// SAI:
const data = await req.json() // không validate
```

### Rule 5.2: Schema dùng chung client và server
Định nghĩa Zod schema tại `src/lib/schemas/` và import ở cả 2 phía.

### Rule 5.3: Cài Zod nếu chưa có
```bash
npm install zod
```

---

## 6. TYPESCRIPT NGHIÊM NGẶT

### Rule 6.1: Cấm dùng `any`
- Không dùng `any` ở bất kỳ đâu: function params, return types, catch blocks, generics.
- Catch block dùng `unknown` rồi narrow type.
- Hiện có 15 chỗ dùng `any` — phải sửa hết.

```typescript
// SAI:
catch (error: any) { return error.message }

// ĐÚNG:
catch (error: unknown) {
  const message = error instanceof Error ? error.message : 'Unknown error'
  return message
}
```

### Rule 6.2: Type cho bảng DB
- Mỗi API route khai báo interface `XxxRow` khớp đúng cột SQLite và map sang type nghiệp vụ trong `src/lib/bill-store.ts`.
- **Cấm** `db.all<any[]>` — luôn truyền kiểu dòng cụ thể.
- `src/types/database.types.ts` là type Supabase cũ, không còn được sinh lại — không dùng cho bảng mới.

### Rule 6.3: Không có lỗi TypeScript
`npx tsc --noEmit` phải pass sạch trước khi tạo PR.

---

## 7. TIỀN TỆ VÀ SỐ HỌC

### Rule 7.1: Tiền lưu INTEGER (VND)
- Mọi trường tiền trong DB: `INTEGER`. Cấm `float`, `double`, `real`, `NUMERIC` cho tiền.
- Ngoại lệ: `gia_tri_uu_dai` đang dùng `NUMERIC(10,2)` — phải sửa về `INTEGER`.

### Rule 7.2: Tỷ lệ hoa hồng lưu NUMERIC(5,4)
- 0.4500 = 45%. Đã đúng, giữ nguyên.

### Rule 7.3: Làm tròn cuối cùng
- `Math.round()` chỉ gọi 1 lần ở bước cuối, không làm tròn giữa chừng.

---

## 8. THAY ĐỔI SCHEMA

### Rule 8.1: Mọi thay đổi schema nằm trong `initDatabase()`
- Chỉ **thêm** (bảng mới, cột mới, index). Không DROP / RENAME cột đang chứa dữ liệu thật.
- Đổi cấu trúc dữ liệu cũ → viết script trong `scripts/` có bước sao lưu `db/database.db` trước và xuất report JSON (Rule 4.5).

### Rule 8.2: Cấm sửa schema tay trên server
Mọi thay đổi schema qua code trong `src/lib/db.ts`, không chạy SQL tay trên `database.db` của server.

### Rule 8.3: Migration Supabase cũ
Thư mục `supabase/migrations/` chỉ còn giá trị tham khảo, không chạy nữa.

---

## 9. UNIT TEST — BẮT BUỘC CHO TÍNH TIỀN

### Rule 9.1: Mọi hàm tính tiền / tính hoa hồng PHẢI có unit test
- `tinhHoaHong()` — đã có 15 tests ✅
- `allocateBillDiscount()` — đã có 7 tests ✅
- Các hàm mới: tính tổng bill, phân bổ giảm giá, tính lương, tính lợi nhuận → PHẢI có test

### Rule 9.2: Dùng test framework chuẩn
- Cài Vitest hoặc Jest. Hiện đang dùng test framework tự viết — cần migrate.

---

## 10. BILL — QUY TẮC BẤT BIẾN

### Rule 10.1: Bill `da_thanh_toan` là IMMUTABLE
- `POST /api/bills` chặn sửa tiền / dịch vụ / khách của bill đã thanh toán (trả 409) ✅. Frontend cũng KHÔNG ĐƯỢC gửi UPDATE cho bill đã thanh toán.
- Muốn sửa → tạo bill điều chỉnh qua `bill_dieu_chinh_cho_id`.

### Rule 10.2: Hoàn tiền PHẢI tạo bill điều chỉnh
- **Cấm** sửa inline trên bill gốc (đang sai — refund_amount, refunded_at nằm trên bill gốc).
- PHẢI tạo bill mới với giá trị âm, liên kết qua `bill_dieu_chinh_cho_id`.

### Rule 10.3: Hoa hồng PHẢI snapshot
- Khi đóng bill, `ty_le_hh_snapshot` và `hoa_hong` của từng nhóm (trong `bills.groups_json`) PHẢI được ghi.
- Báo cáo tháng cũ đọc từ snapshot, KHÔNG tính lại từ tỷ lệ hiện hành.

---

## 11. DANH MỤC — SOFT DELETE

### Rule 11.1: Không hard delete danh mục
- Dịch vụ, nhóm dịch vụ: set `da_xoa = true`
- Nhân viên: nghỉ việc → `dang_lam_viec = false`; xóa → `da_xoa = 1` (giữ dòng trong DB)
- Bill cũ vẫn hiển thị đúng tên và giá từ snapshot.

---

## 12. DEFINITION OF DONE — CHECKLIST BẮT BUỘC

Mỗi PR/ticket PHẢI đáp ứng TẤT CẢ:

- [ ] Data đọc/ghi qua API → SQLite (không hàm lưu rỗng, không dữ liệu mẫu cứng)
- [ ] Thay đổi schema nằm trong `initDatabase()`, chỉ thêm không xóa
- [ ] Phân quyền API đã test với 3 role
- [ ] Zod schema validate input
- [ ] withLogging() bọc mọi server action/API route
- [ ] Unit test cho hàm tính tiền/hoa hồng
- [ ] Không có lỗi TypeScript, không dùng `any`
- [ ] Test tay trên mobile 390px
- [ ] Đã tự review AC trong ticket trước khi tạo PR

**Thiếu bất kỳ mục nào = PR bị reject.**

---

## 13. NAMING CONVENTIONS

### Rule 13.1: Database
- Bảng và cột: `snake_case`, tiếng Việt không dấu (ví dụ: `khach_hang`, `ty_le_hh`)

### Rule 13.2: TypeScript
- Component và function: tiếng Anh, PascalCase/camelCase
- **Ngoại lệ duy nhất:** Tên hàm nghiệp vụ đặc thù VN có thể giữ tiếng Việt nếu đã có sẵn (`tinhHoaHong`)

### Rule 13.3: File
- Page components: `page.tsx` (Next.js convention)
- Shared components: `src/components/` — PascalCase
- Lib/utils: `src/lib/` — kebab-case

---

## 14. CÁC LỖI CỤ THỂ CẦN SỬA NGAY

### Ưu tiên 1 — Chặn vận hành (phải fix trước khi làm feature mới):
1. ~~Kết nối Supabase thật~~ → đã chuyển hẳn sang SQLite (02/10/2026) ✅
2. Bỏ mật khẩu vạn năng `123456` ở `login/page.tsx`; đăng nhập kiểm tra ở server, hash mật khẩu
3. `GET /api/accounts` không được trả `mat_khau`; chặn `/api/*` khi chưa đăng nhập
4. Cookie phiên có ký, vai trò lấy từ DB (Rule 2.2)
5. Thêm kiểm tra quyền trong từng API route (Rule 3.1)
6. Sửa các chỗ dùng `any` còn lại
7. Sửa `src/app/wireframe/page.tsx` (`class` → `className`) để `tsc` / `next build` pass

### Ưu tiên 2 — Logic sai:
9. Hoàn tiền phải tạo bill điều chỉnh, không sửa bill gốc
10. Kho: chặn xuất vượt tồn (không clamp về 0)
11. Tồn kho phải tính từ tổng phiếu, không lưu cột rời
12. Hạng KH phải đọc từ bảng hang_khach_hang, không hardcode
13. CSV import dịch vụ phải parse file thật, không insert hardcode

### Ưu tiên 3 — Thiếu:
14. Gỡ package `@supabase/*`, `scripts/seed-auth-users.ts`, `scripts/migrate-bill-images.ts`
15. Lịch sao lưu `db/database.db` trên VPS
18. Cài shadcn/ui, Prettier, Husky theo brief
