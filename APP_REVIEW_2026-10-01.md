# TheStory CRM — Báo cáo review app (01/10/2026)

> Phạm vi: đọc toàn bộ `src/` (23 trang, 28 API route), `src/lib/db.ts`, 20 migration trong `supabase/migrations/`.
> Chưa chạy app, chưa chạy `tsc`/`vitest` (ổ Z: phản hồi rất chậm).

---

## 0. Kết luận nhanh

App đang chạy **2 backend song song**: phần lớn dữ liệu nằm trong **SQLite** (`db/database.db`, khởi tạo trong `src/lib/db.ts`), một số API lại gọi **Supabase**. Dự án **không có file `.env`** (chỉ có `.env.example`), nên Supabase không được bật → mọi API chỉ dùng Supabase sẽ lỗi 500.

Hậu quả: **5 phân hệ có giao diện đầy đủ nhưng không lưu dữ liệu** (Ca làm việc, Sổ quỹ, Đối chiếu ngân hàng, Chấm công/Vệ sinh, Log hệ thống, Thông báo), và **4 tính năng bị lỗi khi bấm** (Kiểm kê kho, Doanh số cá nhân, Thu tiền bill qua `/pay`, Dùng voucher).

Ngoài ra có **3 lỗi bảo mật nghiêm trọng** cần sửa trước mọi việc khác (mục 4).

---

## 1. Đồng bộ UI / UX

### 1.1 Điều hướng (menu) — chưa đồng bộ

| Trang | Sidebar | Bottom nav (mobile) | Trang chủ | Ghi chú |
|---|---|---|---|---|
| `/kho` | ❌ | ❌ | ✅ (lối tắt) | Không có trong menu cho cả chủ tiệm lẫn lễ tân |
| `/cham-cong` | chỉ KTV | chỉ KTV | ❌ | Chủ tiệm/lễ tân (người duyệt đơn nghỉ) không có lối vào |
| `/danh-muc/nang-luc` | ❌ | ❌ | ❌ | **Trang mồ côi** — không có link nào dẫn tới |
| `/admin/hang-khach-hang` | ❌ | ❌ | ❌ | **Trang mồ côi** |
| `/dashboard` | ❌ | ❌ | ❌ | **Trang mồ côi**, trùng chức năng với `/` |
| `/thong-ke-anh` | — | — | — | Chỉ redirect sang `/bao-cao/don-hang`, có thể xóa |
| `/doanh-so-ca-nhan` | chỉ KTV | chỉ KTV | ❌ | Chủ tiệm có dropdown xem chéo thợ nhưng không có link vào |
| `/admin/tai-khoan`, `/admin/phan-quyen` | luôn hiện | — | — | Không theo ma trận quyền như `/bao-cao` và `/admin/log` |

Bottom nav của chủ tiệm chỉ có 4 mục (Tổng quan, Booking, Bill, Báo cáo) → trên mobile chủ tiệm không vào được Khách hàng, Ca, Kho, Danh mục trừ khi mở sidebar.

### 1.2 Giao diện — chưa đồng bộ

- **Dark mode**: nút chuyển sáng/tối có sẵn, nhưng chỉ **5/23 trang** có class `dark:` (bill, bill/tao, booking, khach-hang, bao-cao/don-hang). 18 trang còn lại vẫn nền sáng khi bật dark.
- **Màu viết cứng (hex)**: nhiều trang dùng `bg-[#faf7f5]`, `text-[#0f172a]`, `border-[#d4af37]`… thay vì token trong `globals.css` (`--brand-gold`, `--bg-main`). Nặng nhất: voucher (37), bill (30), bao-cao (24), bill/tao (23), tai-khoan (18), phan-quyen (17). Ngược lại `booking` và `bao-cao/don-hang` dùng token gần như hoàn toàn → đây nên là chuẩn.
- **Thông báo**: lẫn lộn `alert()` / `window.confirm()` của trình duyệt (kho, cham-cong, ca-lam-viec, bill, booking, nhan-vien, dich-vu, voucher…) với toast tự làm. Mỗi trang tự viết toast riêng, không có component chung.
- **Loading**: chỉ ~9 trang dùng `LoadingSpinner`; các trang còn lại hiện trống trong lúc tải.
- **Bố cục**: độ rộng nội dung khác nhau giữa trang (`max-w-md`, `max-w-2xl`, `max-w-4xl`, `max-w-5xl`, không giới hạn).
- **Trùng code**: `bill/page.tsx` (2.578 dòng) và `bill/tao/page.tsx` (1.719 dòng) copy gần như y nguyên logic thêm dịch vụ, voucher, thanh toán → sửa một chỗ dễ quên chỗ kia.
- **Thiếu bộ UI chuẩn**: chưa có shadcn/ui như brief yêu cầu.

---

## 2. Database của các phân hệ — ĐÃ CẬP NHẬT 02/10/2026

> **Quyết định:** toàn bộ dữ liệu lưu trên **SQLite** (`db/database.db`), **bỏ hẳn Supabase**.
> Bảng được tạo tự động khi server khởi động (`src/lib/db.ts` → `initDatabase`). Thư mục `supabase/migrations/` không còn được dùng.
> Bản sao lưu code trước khi sửa: `_backup_truoc_sqlite_2026-10-02/src`.

### 2.1 Danh sách bảng SQLite theo phân hệ

| Phân hệ | Bảng | API | Trạng thái |
|---|---|---|---|
| Tài khoản | `accounts` | `/api/accounts` | ✅ (mật khẩu vẫn dạng chữ thường — xem mục 4) |
| Phân quyền | `permissions` | `/api/permissions` | ✅ |
| Cấu hình tiệm | `cau_hinh` | `/api/store-profile` | ✅ |
| Bill | `bills` (dịch vụ trong `groups_json`, thanh toán trong `payments_json`) | `/api/bills`, `/api/bills/[id]`, `/api/bills/[id]/pay` | ✅ Đã sửa (2.3) |
| Ảnh bill | `bill_hinh_anh` + file trong `public/uploads/` | `/api/bills/[id]/images`, `/api/bills/images/batch` | ✅ |
| Lịch sử sửa bill | `nhat_ky_thay_doi` **(mới)** | `/api/bills/[id]/audit` | ✅ Ghi tự động khi tạo / sửa / thu tiền / hủy / xóa bill |
| Khách hàng | `customers` (+ cột `lan_den_cuoi`) | `/api/customers` | ✅ |
| Hạng KH | `hang_khach_hang` | `/api/hang-khach-hang` | ✅ |
| Nhân viên | `nhan_vien` (+ cột `da_xoa`) | `/api/staff` | ✅ Xóa mềm |
| Nhóm DV / Dịch vụ | `nhom_dich_vu`, `dich_vu` | `/api/services` | ✅ Hết bị reset hoa hồng 10% |
| Năng lực NV | `skill_matrix` | `/api/skill-matrix` | ✅ |
| Voucher | `vouchers` | `/api/vouchers`, `/api/vouchers/[ma]/use` | ✅ |
| Lịch hẹn | `lich_hen` | `/api/appointments` | ✅ |
| Vật tư | `vat_tu` | `/api/inventory` | ✅ |
| Lịch sử nhập/xuất kho | `phieu_kho` | `/api/inventory/lich-su` | ✅ **Mới được ghi**: nhập ban đầu, nhập, xuất, điều chỉnh, sửa tồn, kiểm kê |
| Kiểm kê | `phieu_kiem_ke` **(mới)** | `/api/inventory/kiem-ke` | ✅ Xác nhận kiểm kê → cập nhật tồn + sinh phiếu điều chỉnh |
| Mở / kết ca | `ca_lam_viec` **(mới)** | `/api/collections/ca-lam-viec` | ✅ |
| Phiếu thu / chi | `phieu_thu_chi` **(mới)** | `/api/collections/phieu-thu-chi` | ✅ |
| Đối chiếu ngân hàng | `phien_doi_chieu` **(mới)** | `/api/collections/doi-chieu-ngan-hang` | ✅ |
| Chấm công | `cham_cong` **(mới)** | `/api/collections/cham-cong` | ✅ 1 bản ghi / nhân viên / ngày |
| Báo cáo vệ sinh | `bao_cao_ve_sinh` **(mới)** | `/api/collections/bao-cao-ve-sinh` | ✅ |
| Lịch ca | `lich_ca` | `/api/schedule` | ✅ |
| Đơn nghỉ / đổi ca | `don_nghi_phep` | `/api/leave` | ✅ |
| Thông báo | `thong_bao` **(mới)** | `/api/collections/thong-bao` | ✅ Chuông tự cập nhật mỗi 30 giây |
| Nhật ký hoạt động | `nhat_ky_hoat_dong` **(mới)** | `/api/collections/nhat-ky-hoat-dong` | ✅ Hiển thị ở `/admin/log` |
| Log kỹ thuật API | `he_thong_log` **(mới)** | (ghi bởi `withLogging`) | ✅ Tự xóa log cũ hơn 30 ngày |
| Chi phí tháng | `chi_phi` | `/api/costs` | ✅ Đã sửa (2.3) |
| Chốt sổ | `chot_so_dinh_ky` | `/api/chot-so` | ✅ |
| Doanh số cá nhân | (đọc từ `bills`) | `/api/doanh-so` | ✅ Đọc snapshot hoa hồng, KTV chỉ xem của mình |

Phân hệ trong migration Supabase cũ nhưng **chưa có màn hình** nên chưa tạo bảng: thẻ liệu trình (`the_lieu_trinh`), đặt cọc (`dat_coc`), giao dịch thẻ (`giao_dich_the`).

### 2.2 Cách lưu chung

- Mọi trang đọc dữ liệu từ SQLite qua API; trình duyệt chỉ giữ cache tạm, tự tải lại sau 15 giây.
- Khi lưu, trình duyệt **chỉ gửi bản ghi mới hoặc đã thay đổi**, server upsert theo `id`. Trước đây mỗi lần lưu gửi cả danh sách, và khách hàng bị ghi lại toàn bộ mỗi 5 giây.
- Các thao tác nhiều bước (lưu bill, nhập/xuất kho, kiểm kê, thu tiền, dùng voucher) chạy trong **transaction**: lỗi giữa chừng thì không ghi gì.
- Mọi API đều validate bằng Zod và ghi log qua `withLogging()` vào `he_thong_log`.

### 2.3 Lỗi mất / sai dữ liệu đã sửa

| Lỗi | Hậu quả trước đây | Đã sửa |
|---|---|---|
| `GET /api/bills` dùng biến `images` chưa khai báo | Đọc bill từ SQLite luôn lỗi, API chỉ trả bộ nhớ tạm → **restart server là mất danh sách bill** | Đọc đúng từ `bills` + `bill_hinh_anh` |
| Mã bill `BILL-098{số bill + 1}` | Danh sách trống sau restart → bill mới trùng mã → **ghi đè bill cũ** | Mã duy nhất `BILL-YYMMDD-HHMMSSXXXX` |
| `db.ts` chạy `UPDATE dich_vu SET ty_le_hh = 0.10` mỗi lần khởi động | Tỷ lệ hoa hồng chủ tiệm cài bị reset | Đã bỏ |
| Lưu bill xóa rồi chèn lại `bill_hinh_anh` | Ảnh mới upload có thể bị xóa | Lưu bill không xóa ảnh; xóa ảnh chỉ qua API ảnh |
| `cash_amount`, `transfer_amount`, `image_note`, `bill_dieu_chinh_cho_id` không có cột | Thu tiền mặt/CK trong ca luôn = 0, ghi chú ảnh mất, bill điều chỉnh mất liên kết | Thêm cột; tiền mặt/CK tính từ `payments_json` |
| Bill đã thanh toán vẫn sửa được | Vi phạm rule 10.1 | Server chặn sửa tiền / dịch vụ / khách của bill `da_thanh_toan` (vẫn cho xóa mềm, ghi chú ảnh, hoàn tiền) |
| Chi phí tháng gửi sai định dạng cho `/api/costs` | Luôn lỗi 400 → **chi phí tháng không bao giờ được lưu** | Lưu thành 3 dòng `chi_phi`/tháng; chốt sổ cộng đủ các dòng (trước chỉ lấy 1 dòng) |
| Bảng cân đối tính kho với đơn giá cứng 10.000đ | Giá trị kho sai | Dùng giá nhập của từng vật tư |
| Xóa nhân viên = xóa cứng; lưu 1 nhân viên có thể xóa tất cả nhân viên khác | Mất nhân viên, bill cũ mất tên thợ | Xóa mềm (`da_xoa`) |
| Lưu khách hàng không kiểm tra SĐT | Khách trùng SĐT | Gộp theo SĐT |
| Đếm ảnh ở báo cáo đơn hàng tối đa 1 ảnh/bill | Thống kê ảnh sai | Đếm đúng |
| Dashboard `\|\| true // Show all for demo` | "Doanh thu hôm nay" cộng tất cả bill | Chỉ tính bill hôm nay |

### 2.4 Đã gỡ Supabase

- Xóa `src/lib/supabase/`. Bỏ Supabase khỏi `logger.ts`, `middleware.ts`, `useCurrentUser`, sidebar, và 10 API route.
- `middleware.ts` giờ thực sự áp dụng phân quyền theo vai trò. Trước đây khi chưa cấu hình Supabase nó thoát sớm và bỏ qua toàn bộ kiểm tra.
- Còn lại cần dọn: package `@supabase/*` trong `package.json`, `scripts/seed-auth-users.ts`, `scripts/migrate-bill-images.ts`, thư mục `supabase/migrations/`, `src/types/database.types.ts`, `src/types/supabase-helpers.ts`.
- **`CLAUDE.md` mục 1–3 và 8 vẫn ghi "Supabase là nguồn duy nhất"** → cần sửa cho khớp quyết định mới.

---

## 3. Lỗi logic nghiệp vụ — ĐÃ SỬA 03/10/2026

| # | Lỗi | Hậu quả | Đã sửa |
|---|---|---|---|
| 1 | **Hoàn tiền sửa trên bill gốc** (`refund_amount` trên bill, đổi trạng thái bill gốc) — vi phạm rule 10.2 | Mất dấu vết, bill đã thanh toán bị sửa | API mới `POST /api/bills/[id]/refund` tạo bill điều chỉnh `{id}-HT{n}` mang giá trị âm, liên kết `bill_dieu_chinh_cho_id`; bill gốc giữ nguyên. Chặn hoàn quá số khách đã trả, chặn khi kỳ hiện tại đã chốt sổ. Nút "Hoàn tiền" ở trang Bill và Tạo bill |
| 2 | Hoàn tiền không trừ doanh số / hoa hồng KTV, không trừ chi tiêu khách | Hoa hồng & hạng khách sai | Số tiền hoàn chia cho các KTV theo tỷ lệ doanh thu nhóm, hoa hồng trừ theo **tỷ lệ snapshot** của bill gốc; trừ `tong_chi_tieu` của khách |
| 3 | Mỗi báo cáo tự tính doanh thu một kiểu (Trang chủ, Dashboard, Báo cáo, Chốt sổ, Cân đối, Báo cáo đơn hàng, Doanh số) | Các con số lệch nhau | Một hàm chung `src/lib/bill-revenue.ts` (có unit test) dùng ở mọi nơi |
| 4 | Trang chủ: "Doanh thu hôm nay" cộng **mọi bill** (comment "mock"); "Tồn quỹ" = 1.000.000đ cố định + doanh thu | Số liệu sai hoàn toàn | Chỉ tính bill hôm nay; tồn quỹ = quỹ tiền mặt của ca đang mở |
| 5 | Ca làm việc tính tiền thu theo **ngày tạo bill**, cộng cả bill của ca trước, không trừ tiền hoàn | Chênh lệch kết ca sai | Thêm cột `thanh_toan_luc` (server ghi khi thanh toán); quỹ ca chỉ tính bill thanh toán trong khung giờ ca, gồm bill hoàn tiền. Chặn mở ca thứ 2 khi ca trước chưa kết |
| 6 | Báo cáo đơn hàng: giảm giá % bị trừ như VND, bỏ qua voucher; tổng doanh thu cộng cả bill nháp / đã hủy; "thiếu ảnh" đếm cả bill nháp | Doanh thu báo cáo sai | Dùng hàm chung; chỉ bill đã thanh toán vào doanh thu |
| 7 | Bảng cân đối: bill hoàn tiền cộng vào doanh thu gộp; *trừ số dư thẻ* / *ghi nợ* bị tính là tiền mặt | Quỹ tiền mặt sai | Hoàn tiền vào khoản hoàn; tiền mặt chỉ gồm `tien_mat`, ngân hàng = chuyển khoản + thẻ |
| 8 | Bảng lương chỉ lấy **nhóm đầu tiên** của KTV trong mỗi bill | KTV làm 2 nhóm trong 1 bill bị thiếu hoa hồng | Cộng mọi nhóm |
| 9 | Dashboard: hiệu suất KTV gom theo **tên nhóm dịch vụ**; "khách mới" đếm cả khách cũ quay lại; ngày theo UTC | Bảng KTV sai, bill 0h–7h tính sang hôm trước | Gom theo nhân viên; khách mới = tạo hôm nay; ngày theo giờ VN |
| 10 | **Đặt lịch hẹn luôn lỗi**: schema bắt mã nhân viên là UUID trong khi mã là `nv-1` | Không đặt được lịch | Schema nhận mã thật |
| 11 | Lịch hẹn: giờ kết thúc cứng 17:30 → 1 KTV chỉ nhận 1 lịch/ngày; trang Booking không đọc lại lịch từ DB → tải lại là mất | Booking không dùng được | Giờ kết thúc = giờ bắt đầu + thời lượng dịch vụ; Booking đọc lịch hôm nay từ DB; lưu tên/SĐT khách, gắn khách theo SĐT; tạo bill từ lịch → lịch chuyển "đang phục vụ" |
| 12 | Tạo bill từ lịch hẹn đặt **giá giả 200.000đ** | Doanh thu sai nếu quên sửa | Lấy giá từ danh mục; không khớp tên thì để 0 cho lễ tân nhập |
| 13 | Cache danh mục dịch vụ & nhân viên khởi tạo bằng **dữ liệu mẫu**; POS mở trực tiếp hiển thị dịch vụ/giá mẫu | Bán theo giá sai | Cache rỗng, tải từ SQLite |
| 14 | Lưu bill khi danh sách nhân viên chưa tải xong → hoa hồng rơi về **mặc định 40%** và bị snapshot | Hoa hồng sai vĩnh viễn | Tải nhân viên trước khi tính hoa hồng |
| 15 | Áp voucher kiểm tra trên cache có thể rỗng / cũ; sửa lại bill đã dùng voucher bị báo "đã sử dụng" | Không áp được voucher, hoặc áp voucher đã dùng ở máy khác | Kiểm tra trên dữ liệu server mới nhất; cho dùng lại trên chính bill đó |
| 16 | Lưu nháp bill **+1 lượt ghé** cho khách mỗi lần; thanh toán +1 nữa | Số lượt ghé sai | Chỉ tính lượt ghé khi thanh toán |
| 17 | Thanh toán bằng "trừ số dư thẻ" không trừ số dư (trang Bill) | Số dư thẻ sai | Trừ số dư thẻ ở cả 2 trang |
| 18 | Hạng khách lưu cứng tên hạng lúc mua | Đổi ngưỡng / tên hạng không áp dụng | Server tính hạng từ bảng `hang_khach_hang` mỗi lần đọc |
| 19 | Import CSV dịch vụ **giả** (chèn 2 dịch vụ cố định) | Không import được | Đọc file CSV / Excel thật, kiểm tra từng dòng, trùng tên → cập nhật, xuất report JSON (rule 4.5) |
| 20 | Tồn kho lưu cột rời | Không đối chiếu được | Tồn = tổng `phieu_kho`; vật tư cũ được tạo phiếu "Số dư đầu kỳ" khi khởi động |
| 21 | Giờ dự kiến xong bill cứng `15:45`; `created_by` cứng "Lễ tân Ngọc Ánh"; ngày sinh khách mặc định giả `1998-01-01` | Dữ liệu giả lẫn vào thật | Tính theo thời lượng dịch vụ; lấy người đăng nhập; để trống |
| 22 | Đã sửa trước đó (02/10) | | Hoa hồng reset 10%, mã bill trùng, chi phí tháng không lưu, xóa cứng nhân viên, chặn sửa bill đã thanh toán, chặn xuất vượt tồn |

**Quyết định nghiệp vụ (chủ tiệm đã xác nhận 03/10/2026):**
- Hoàn tiền **trừ hoa hồng KTV** theo tỷ lệ phần hoàn (theo tỷ lệ snapshot của bill gốc).
- Bill hoàn tiền ghi vào **kỳ hiện tại**, không sửa số liệu tháng đã chốt.

---

## 4. Bảo mật — CẦN SỬA NGAY

1. **Mật khẩu vạn năng `123456`** — `src/app/login/page.tsx:79-82`: `passwordInput === '123456'` là đủ để đăng nhập **bất kỳ tài khoản nào**, kể cả chủ tiệm. Tài khoản không có mật khẩu cũng đăng nhập được với bất kỳ mật khẩu nào.
2. **Lộ toàn bộ mật khẩu** — `GET /api/accounts` trả về danh sách tài khoản kèm `mat_khau` dạng chữ thường. Middleware (chế độ không Supabase) **cho mọi request `/api/*` đi qua mà không cần đăng nhập** → ai biết URL cũng lấy được.
3. **Quyền giả mạo được** — đăng nhập kiểm tra ở trình duyệt, rồi lưu cả object user (có `vai_tro`) vào cookie `ths_current_user` không ký. Middleware đọc vai trò từ cookie này → KTV sửa cookie thành `chu_tiem` là vào được `/bao-cao`, `/admin`.
4. Gần như toàn bộ API không kiểm tra vai trò (KTV gọi thẳng `/api/bills`, `/api/customers`, `/api/staff` được).

---

## 5. Chất lượng code so với `CLAUDE.md`

| Rule | Hiện trạng |
|---|---|
| Supabase là nguồn duy nhất | ❌ SQLite là chính |
| Supabase Auth | ❌ Đăng nhập tự viết ở client |
| withLogging() | ⚠️ 27/28 route có; thiếu `/api/hang-khach-hang` |
| Zod validate | ❌ 17/28 route chưa validate |
| Không dùng `any` | ❌ ~107 chỗ |
| Unit test | ⚠️ 4 file test (hoa hồng, voucher, p1, p2); chưa có test cho tổng bill, lương, lợi nhuận, cân đối |
| Migration UP/DOWN | ✅ Đủ cặp cho 20 migration |

---

## 6. Tính năng từng module

### 6.1 Đăng nhập & phân quyền
- **Đăng nhập** (`/login`): tên đăng nhập + mật khẩu; KTV vào thẳng "Hoa hồng của tôi", người khác vào trang chủ. Hiện logo/tên tiệm từ cấu hình.
- **Quản lý tài khoản** (`/admin/tai-khoan`): tạo tài khoản, gán vai trò (Chủ tiệm / Lễ tân / KTV), liên kết nhân viên, khóa/mở khóa, xóa.
- **Ma trận phân quyền** (`/admin/phan-quyen`): bật/tắt 6 quyền theo vai trò — xem báo cáo tổng, xem doanh số cá nhân, tạo/sửa bill, nhập hoàn tiền, xóa bill, xem log.
- **Log hệ thống** (`/admin/log`): lọc theo hành động, nhân viên, ngày, từ khóa *(hiện luôn trống)*.

### 6.2 Trang chủ / Tổng quan (`/`, `/dashboard`)
- Lối tắt vận hành: Bán hàng, Lịch & Bàn, Đơn hàng, Thu chi, Kho, Sản phẩm, Khách hàng, Nhân viên, Khuyến mãi.
- Chỉ số doanh thu, dịch vụ bán chạy, hiệu suất KTV, cảnh báo tồn kho thấp.

### 6.3 Booking & Sơ đồ ghế (`/booking`)
- 4 thẻ KPI: số booking, đang phục vụ, ghế trống, tổng trạm.
- Sơ đồ trạm theo từng KTV: khách đang làm, booking sắp tới, trạng thái trống; tooltip chi tiết khi rê chuột.
- Tạo lịch hẹn, gán nhân viên vào bill, xem chi tiết đơn đang làm, **tạo bill từ lịch hẹn**.
- KTV chỉ xem.

### 6.4 Bán hàng / Tạo bill (`/bill/tao`)
- Giao diện POS: nhập tên + SĐT khách có gợi ý tự động.
- Bill 3 cấp: nhiều **nhóm** (mỗi nhóm một KTV) → nhiều **dòng dịch vụ**; chọn dịch vụ từ catalog theo nhóm, chỉnh số lượng/giá.
- Gợi ý KTV đã phục vụ khách gần đây; đánh dấu nhóm đã xong; nhập tip theo nhóm.
- Áp voucher, giảm giá (số tiền / %), trừ tiền cọc / số dư thẻ VIP.
- Lưu nháp; thanh toán nhiều phương thức (tiền mặt, chuyển khoản, thẻ…); in hóa đơn nhiệt.

### 6.5 Quản lý bill (`/bill`, `/bill/cua-toi`)
- Danh sách bill theo tab trạng thái + tìm kiếm; mở sửa bill nháp/đang làm.
- Đính kèm / xóa ảnh sản phẩm cho bill; xem lịch sử thay đổi (audit).
- Hoàn tiền (số tiền + lý do), xóa mềm có lý do, khôi phục bill.
- Khóa chỉnh sửa bill thuộc tháng đã chốt sổ.
- **Bill của tôi** (KTV): các bill mình tham gia, dịch vụ đã làm, hoa hồng từng bill.

### 6.6 Báo cáo đơn hàng (`/bao-cao/don-hang`)
- Lọc nhanh: hôm nay, hôm qua, N ngày gần nhất, tháng này; lọc theo khoảng ngày, KTV, trạng thái, từ khóa.
- KPI: tổng doanh thu, số bill, số ảnh, số bill thiếu ảnh.
- Danh sách có phân trang; xem chi tiết bill chỉ đọc (dịch vụ theo KTV, thanh toán, ảnh, lightbox).

### 6.7 Ca làm việc & Quỹ tiền (`/ca-lam-viec`) *(chưa lưu DB)*
- Mở ca (tên ca, người mở, tồn quỹ đầu ca); chỉ số trong ca; cảnh báo bill thiếu ảnh, upload ảnh/ghi chú nhanh.
- Kết ca: đếm tiền thực tế, ghi lý do chênh lệch.
- Phiếu thu / chi tiền mặt trong ca.
- **Đối chiếu sao kê ngân hàng**: import file sao kê, tự khớp với thanh toán chuyển khoản; tab Đã khớp / Chờ xử lý / Bỏ qua; khớp tay.

### 6.8 Khách hàng (`/khach-hang`, `/admin/hang-khach-hang`)
- Thống kê + biểu đồ 6 tháng khách mới / khách quay lại.
- Tìm kiếm, danh sách thẻ khách; thêm/sửa khách (tên, SĐT, sinh nhật, ghi chú).
- Chi tiết khách: tổng chi tiêu, số dư thẻ, hạng, số lần ghé, lịch sử bill; nạp cọc.
- **Album ảnh** theo dòng thời gian (ảnh từng lần làm, dịch vụ, KTV), lightbox.
- **Hạng khách hàng**: định nghĩa hạng theo ngưỡng doanh số, loại & giá trị ưu đãi, ai chịu ưu đãi.

### 6.9 Danh mục
- **Dịch vụ** (`/danh-muc/dich-vu`): nhóm dịch vụ (thêm/sửa), dịch vụ (giá niêm yết, % hoa hồng, thời lượng), xóa mềm, import CSV *(đang giả lập)*. Có giao diện riêng cho mobile.
- **Nhân viên** (`/danh-muc/nhan-vien`): thêm/sửa, bậc thợ, % hoa hồng mặc định, lương cứng, ngày vào làm, đánh dấu nghỉ việc, đồng bộ với tài khoản.
- **Năng lực** (`/danh-muc/nang-luc`): ma trận nhân viên × nhóm dịch vụ, cấp độ tay nghề, % hoa hồng riêng *(chưa có link vào)*.
- **Voucher** (`/danh-muc/voucher`): tạo voucher, import file, theo dõi ngày phát hành / ngày dùng / bill đã dùng, xóa.

### 6.10 Kho (`/kho`)
- Danh sách vật tư (đơn vị, tồn, tồn tối thiểu, giá nhập); thêm/sửa vật tư.
- Nhập / xuất / điều chỉnh kho; chặn xuất vượt tồn.
- Kiểm kê: bắt đầu phiên, nhập số thực tế, xác nhận chênh lệch; xem 5 phiên gần nhất *(API kiểm kê đang lỗi)*.

### 6.11 Chấm công & Lịch ca (`/cham-cong`)
- Check-in / check-out; đối chiếu giờ check-out với bill cuối cùng.
- Báo cáo vệ sinh cuối ca.
- Lịch ca theo tuần dạng lưới; sao chép lịch tuần trước.
- Đơn xin nghỉ / đổi ca; chủ tiệm & lễ tân duyệt hoặc từ chối có lý do.
- *(Check-in/out và vệ sinh chưa lưu DB; lịch ca và đơn nghỉ đã lưu.)*

### 6.12 Doanh số cá nhân (`/doanh-so-ca-nhan`) *(API đang lỗi)*
- Chọn tháng, so sánh với tháng trước; thống kê doanh số, hoa hồng, tip.
- Chi tiết các bill đã phục vụ; xuất Excel.
- Chủ tiệm xem chéo được từng thợ; lễ tân bị chặn.

### 6.13 Báo cáo & Lợi nhuận (`/bao-cao`, chỉ chủ tiệm)
- **Lợi nhuận**: doanh thu − hoa hồng − lương cứng − vật tư − chi phí cố định; nhập chi phí vận hành hàng tháng; bảng hoa hồng theo nhân viên; áp lương cứng từ danh mục; xuất Excel bảng lương.
- **Chốt sổ định kỳ**: chốt tháng (khóa sửa bill), mở lại sổ, lịch sử các kỳ đã chốt, snapshot doanh thu / chi phí / lợi nhuận.
- **Bảng cân đối kế toán**: theo tháng hoặc khoảng ngày, xuất Excel.

---

## 7. Đề xuất thứ tự xử lý

1. **Bảo mật (1–2 ngày)**: bỏ mật khẩu vạn năng, không trả `mat_khau` từ API, hash mật khẩu, đăng nhập ở server + cookie có ký (hoặc Supabase Auth), chặn `/api/*` khi chưa đăng nhập, kiểm tra vai trò trong từng API.
2. **Bỏ `UPDATE dich_vu SET ty_le_hh = 0.10`** ở `db.ts:357`.
3. **Chọn một backend** (Supabase theo `CLAUDE.md`) và chuyển dần; trong lúc chờ, thêm `if (!supabase)` cho 4 route Supabase để không trả 500.
4. **Lưu DB cho các phân hệ đang rỗng**: Ca & Sổ quỹ → Chấm công → Phiếu kho/Kiểm kê → Log → Thông báo → Đối chiếu ngân hàng.
5. Sửa logic bill (immutable, hoàn tiền bằng bill điều chỉnh), xóa mềm nhân viên, CSV import thật.
6. **UI**: bổ sung menu cho Kho / Chấm công / Năng lực / Hạng KH; thay hex bằng token + dark mode; một component Toast/ConfirmDialog chung thay `alert`/`confirm`; tách phần soạn bill dùng chung cho `/bill` và `/bill/tao`.
