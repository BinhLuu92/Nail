# THESTORY CRM — Bản giao việc kỹ thuật

**Từ:** Senior Dev / Tech Lead  
**Cho:** Dev thực hiện  
**Ngày:** 22/07/2026  
**Nguồn yêu cầu:** THESTORY Project Brief CRM + phạm vi bổ sung (tài chính, phân quyền, audit)

---

## 0. Đọc trước khi code

Đây không phải app CRUD. Ba chỗ dễ làm sai và rất khó sửa về sau:

1. **Bill có 3 cấp** (Bill → Nhóm dịch vụ gắn KTV → Dòng dịch vụ). Đừng làm phẳng thành 1 bảng line item.
2. **Hoa hồng phải snapshot** tại thời điểm đóng bill. Không được tính lại từ tỷ lệ hiện hành, nếu không báo cáo tháng cũ sẽ đổi khi chủ tiệm sửa tỷ lệ.
3. **Tiền cọc và số dư thẻ là công nợ**, không phải doanh thu. Ghi nhận doanh thu tại thời điểm sử dụng dịch vụ, không phải lúc thu tiền.

Nếu có chỗ nào trong tài liệu này mâu thuẫn với hiểu biết của bạn về nghiệp vụ, hỏi trước khi code. Đừng tự quyết.

---

## 1. Quyết định kỹ thuật (đã chốt — không tự đổi)

### Stack

| Lớp | Công nghệ | Ghi chú |
|---|---|---|
| Frontend | Next.js 15 (App Router) + TypeScript | PWA, cài được lên tablet quầy và điện thoại thợ |
| UI | Tailwind + shadcn/ui | Không tự vẽ component từ đầu |
| State/Data | TanStack Query | Không dùng Redux |
| Validation | Zod | Dùng chung schema cho client và server |
| Backend | Supabase (Postgres + Auth + Storage + RLS) | |
| Migration | Supabase CLI migrations | **Cấm sửa schema trực tiếp trên dashboard** |
| Deploy | Vercel + Supabase cloud | |

### Quy ước bắt buộc

**Tiền tệ**
- Lưu `integer` (đơn vị VND, không có phần thập phân). **Cấm dùng `float`/`double`/`real` cho mọi trường tiền.**
- Tỷ lệ hoa hồng lưu `numeric(5,4)` (ví dụ 0.4500 = 45%).
- Mọi phép làm tròn dùng `ROUND(x)` về đơn vị đồng, làm tròn tại bước cuối cùng.

**Thời gian**
- Lưu `timestamptz`. Timezone nghiệp vụ: `Asia/Ho_Chi_Minh`.
- "Ngày làm việc" không bằng ngày lịch — tiệm có thể đóng ca sau 00:00. Ngày làm việc được xác định bởi ca (`ca_lam_viec`), không phải bởi `date(created_at)`.

**Đặt tên**
- Bảng và cột: `snake_case`, tiếng Việt không dấu (khớp ngôn ngữ nghiệp vụ).
- TypeScript type: generate tự động từ Supabase (`supabase gen types`), **cấm gõ tay type của DB**.
- Component và hàm trong code: tiếng Anh, `camelCase` / `PascalCase`.

**Bất biến dữ liệu**
- Bill ở trạng thái `da_thanh_toan` là **immutable**. Muốn sửa phải tạo bill điều chỉnh (`bill_dieu_chinh_cho_id`), không được UPDATE bill gốc.
- Danh mục (dịch vụ, nhân viên) dùng **soft delete** (`da_xoa boolean`), không hard delete — bill cũ còn tham chiếu tới.

**Logging (bắt buộc — mọi ticket đều áp dụng)**
- Mọi API route, server action, và background job phải ghi log dạng **JSON một dòng**, tối thiểu có: `timestamp`, `request_id`, `user_id`, `route`, `action`, `status`, `duration_ms`, và `error` (đầy đủ stack) khi lỗi.
- Log được ghi vào bảng `he_thong_log` trên Postgres, đồng thời `console.log` để xem trên Vercel.
- Mọi script migration/seed/tính toán hàng loạt phải xuất **file report JSON** ở cuối (số bản ghi xử lý, số lỗi, danh sách ID lỗi) để đọc lại được khi có sự cố.
- **Không có logging = ticket bị trả lại.** Đây là điều kiện DoD cứng.

### Definition of Done (áp dụng cho mọi ticket)

- [ ] Migration đã viết, chạy được cả `up` lẫn `down`
- [ ] RLS policy đã bật và test với đủ 3 role
- [ ] Zod schema validate cả client lẫn server
- [ ] Logging theo chuẩn ở mục trên
- [ ] Unit test cho mọi hàm tính tiền / tính hoa hồng (bắt buộc, không thương lượng)
- [ ] Test tay trên màn hình mobile 390px
- [ ] Không có lỗi TypeScript, không dùng `any`
- [ ] Đã tự review lại AC trong ticket trước khi tạo PR

---

## 2. Phân quyền (áp dụng xuyên suốt)

| Role | Quyền |
|---|---|
| `chu_tiem` | Toàn quyền. Xem lợi nhuận, chi phí, sửa tỷ lệ hoa hồng, xem log |
| `le_tan` | Tạo/sửa bill, thu tiền, mở-kết ca, quản lý khách, nhập-xuất kho. **Không xem lợi nhuận, không xem lương thợ khác** |
| `ky_thuat_vien` | Chỉ xem bill có tên mình, doanh số và hoa hồng của chính mình, chấm công của chính mình |

RLS phải chặn ở tầng database, không chỉ ẩn ở UI. Test bằng cách gọi thẳng API bằng token của KTV.

---

## 3. Backlog

Ký hiệu: **P0** = chặn các ticket khác, làm trước. **P1** = cần cho vận hành. **P2** = làm sau khi tiệm chạy được.
Ước lượng theo người-ngày (1 dev full-stack).

---

### EPIC 0 — Nền tảng (P0, ~8d)

#### THS-001 · Khởi tạo dự án · 1d
Next.js 15 + TS + Tailwind + shadcn/ui + Supabase client. Cấu hình PWA (manifest, service worker, cài được lên home screen). ESLint + Prettier + husky pre-commit.

**AC:** `npm run dev` chạy được; cài lên Android như app; commit bị chặn nếu có lỗi lint.

#### THS-002 · Auth và role · 2d
Supabase Auth (đăng nhập bằng số điện thoại hoặc email + mật khẩu). Bảng `nguoi_dung` map sang `nhan_vien`, cột `vai_tro` enum 3 giá trị ở mục 2.

**AC:** Đăng nhập xong route được bảo vệ theo role; KTV vào `/bao-cao` bị chặn ở cả middleware lẫn RLS; session giữ được sau khi đóng app.

#### THS-003 · Hạ tầng logging · 2d
Bảng `he_thong_log`. Wrapper `withLogging()` bọc mọi server action và API route. Helper `logger.info/warn/error` xuất JSON đúng định dạng ở mục 1. Trang `/admin/log` cho `chu_tiem` lọc theo ngày, level, user.

**AC:** Gọi bất kỳ action nào cũng sinh 1 dòng log có `request_id`; ném lỗi cố ý thì log có đầy đủ stack; trang log lọc và phân trang được.

#### THS-004 · Audit log · 2d
Bảng `nhat_ky_thay_doi` (`bang`, `ban_ghi_id`, `hanh_dong`, `du_lieu_cu` jsonb, `du_lieu_moi` jsonb, `nguoi_thuc_hien`, `thoi_gian`). Postgres trigger tự ghi cho các bảng: `bill`, `bill_nhom`, `bill_dong`, `thanh_toan`, `phieu_kho`, `khach_hang`.

**AC:** Sửa 1 bill sinh 1 bản ghi audit có diff cũ/mới; xem được lịch sử thay đổi của 1 bill trên UI.

#### THS-005 · Layout và navigation · 1d
Shell app, sidebar/bottom-nav theo role, trạng thái loading và error chuẩn, toast.

**AC:** Menu hiển thị khác nhau cho 3 role; hoạt động tốt ở 390px.

---

### EPIC 1 — Danh mục (P0, ~6d)

#### THS-010 · Danh mục dịch vụ 2 cấp · 2d
Bảng `nhom_dich_vu` (Nail, Chân, Uốn mi, Nối mi…) và `dich_vu` (thuộc 1 nhóm, có `gia_niem_yet`, `ty_le_hh`, `thoi_luong_phut`, `da_xoa`).

**AC:** CRUD đủ; xóa dịch vụ đang được dùng trong bill cũ chỉ set `da_xoa`, bill cũ vẫn hiển thị đúng tên và giá; import hàng loạt từ CSV có xuất file report JSON kết quả.

#### THS-011 · Quản lý nhân viên · 2d
Bảng `nhan_vien` (`ho_ten`, `bac_tho`, `ty_le_hh_mac_dinh`, `luong_cung`, `ngay_vao_lam`, `dang_lam_viec`).

**AC:** CRUD đủ; nghỉ việc thì set `dang_lam_viec = false`, không xóa; tên vẫn hiện đúng trên bill cũ.

#### THS-012 · Bảng năng lực NV × dịch vụ · 2d
Bảng `nv_dich_vu` (`nhan_vien_id`, `nhom_dich_vu_id`, `ty_le_hh_rieng` nullable).

**AC:** Gán được nhóm dịch vụ cho từng KTV; khi tạo bill, dropdown chọn KTV chỉ hiện người làm được nhóm đó; `ty_le_hh_rieng` khi có sẽ override `ty_le_hh_mac_dinh` của nhân viên.

---

### EPIC 2 — Khách hàng (P1, ~5d)

#### THS-020 · CRUD khách hàng · 2d
`ho_ten`, `sdt` (unique, chuẩn hóa về định dạng VN), `sinh_nhat`, `ghi_chu` (free text, dùng cho "thường book ai", "thường nối mi kiểu gì"), `nguon_biet_den`.

**AC:** Tìm khách bằng cách gõ 3 số cuối SĐT, kết quả trả về dưới 300ms với 5.000 khách; nhập trùng SĐT bị chặn với thông báo rõ ràng; số điện thoại nhập kiểu nào cũng chuẩn hóa về một dạng.

#### THS-021 · Hồ sơ khách · 2d
Trang chi tiết: lịch sử bill, tổng chi tiêu, lần đến gần nhất, KTV hay phục vụ, hạng hiện tại, số dư thẻ.

**AC:** Mở từ màn hình tạo bill được; hiển thị đúng khi khách chưa có bill nào.

#### THS-022 · Thống kê khách mới / quay lại · 1d — **P2 (optional theo brief)**
Định nghĩa: "khách quay lại" = có từ 2 bill trở lên trong kỳ báo cáo.

**AC:** Biểu đồ theo tháng, tách khách mới và khách quay lại.

---

### EPIC 3 — Bill 3 cấp (P0, ~12d) ← **Phần khó nhất, làm kỹ**

#### THS-030 · Schema bill · 2d

```
bill        id, khach_hang_id, ca_lam_viec_id, thoi_gian_mo,
            thoi_gian_dong, trang_thai, giam_gia_bill, da_coc,
            tong_bill, ghi_chu, bill_dieu_chinh_cho_id, nguoi_tao

bill_nhom   id, bill_id, nhan_vien_id, nhom_dich_vu_id,
            ten_nhom_snapshot, tong_phu, hoa_hong,
            ty_le_hh_snapshot, thu_tu

bill_dong   id, bill_nhom_id, dich_vu_id, ten_dich_vu_snapshot,
            nv_ghi_de_id, so_luong, gia_niem_yet, gia_thuc_thu,
            thanh_tien, thu_tu
```

Trạng thái bill: `dang_phuc_vu` → `cho_thanh_toan` → `da_thanh_toan` → (`da_huy` | `da_hoan_tien`).

**AC:**
- Constraint chặn `so_luong <= 0` và `gia_thuc_thu < 0`
- Constraint chặn chuyển trạng thái không hợp lệ (ví dụ `da_thanh_toan` → `dang_phuc_vu`)
- `thanh_tien = so_luong * gia_thuc_thu`, cưỡng chế bằng generated column
- Bill `da_thanh_toan` không UPDATE được (chặn bằng trigger, không chỉ bằng code app)

#### THS-031 · Màn hình tạo bill · 4d
UI theo đúng cấu trúc brief mô tả: mỗi nhóm là một khối gập được, header có tên nhóm + dropdown chọn KTV + tổng phụ; bên trong là các dòng dịch vụ với ô sửa giá và ô số lượng; nút thêm nhóm; TOTAL cuối cùng.

**AC:**
- Thêm được nhiều nhóm, mỗi nhóm gán một KTV khác nhau
- Dropdown KTV lọc theo `nv_dich_vu` (THS-012)
- Sửa `gia_thuc_thu` từng dòng, `gia_niem_yet` vẫn giữ nguyên giá trị gốc
- Tổng phụ mỗi nhóm và TOTAL cập nhật tức thì khi gõ
- Cho phép ghi đè KTV ở từng dòng lẻ (`nv_ghi_de_id`) — mặc định kế thừa từ nhóm, UI để ở menu phụ, không bày ra mặc định
- Thao tác được bằng một tay trên điện thoại; ô nhập số bật bàn phím số
- Mất mạng giữa chừng: dữ liệu đang nhập không mất, có nút thử lại

#### THS-032 · Giảm giá cấp bill và phân bổ ngược · 2d
Giảm giá nhập ở cấp bill (số tiền hoặc %) phải được **phân bổ ngược về từng `bill_nhom`** theo tỷ trọng `tong_phu`, để tính hoa hồng đúng.

**AC:**
- Giảm 100.000đ trên bill có 3 nhóm (600k / 300k / 100k) → phân bổ 60k / 30k / 10k
- Chênh lệch do làm tròn được dồn vào nhóm có tổng phụ lớn nhất, đảm bảo tổng phân bổ **luôn bằng đúng** số tiền giảm
- Có unit test cho ít nhất 5 trường hợp lẻ (chia không hết, 1 nhóm, nhóm giá 0)

#### THS-033 · Đóng bill · 2d
Chốt bill: tính hoa hồng, snapshot mọi giá trị, khóa bill, cập nhật doanh số khách, gắn vào ca đang mở.

**AC:**
- Đóng bill khi chưa có ca mở → chặn, báo lỗi rõ
- Đóng bill khi tổng thanh toán chưa đủ → chặn (trừ khi đánh dấu ghi nợ)
- Sau khi đóng, mọi trường snapshot đã được điền, sửa danh mục sau đó không làm đổi bill này
- Toàn bộ thao tác nằm trong 1 transaction, lỗi giữa chừng thì rollback sạch

#### THS-034 · Hủy bill và hoàn tiền · 2d
Không sửa bill gốc. Tạo bill điều chỉnh với giá trị âm, liên kết qua `bill_dieu_chinh_cho_id`.

**AC:** Hoàn tiền sinh bill âm; hoa hồng của KTV bị trừ tương ứng trong kỳ; báo cáo doanh thu tự cấn trừ; ca đang mở ghi nhận chi tiền mặt nếu hoàn bằng tiền mặt.

---

### EPIC 4 — Thanh toán, cọc, thẻ liệu trình (P0, ~8d)

#### THS-040 · Thanh toán nhiều phương thức · 2d
Bảng `thanh_toan` (`bill_id`, `phuong_thuc`, `so_tien`, `tham_chieu`). Phương thức: `tien_mat`, `chuyen_khoan`, `the`, `tru_so_du_the`, `ghi_no`.

**AC:** Một bill trả bằng nhiều phương thức (500k tiền mặt + 300k chuyển khoản); tổng thanh toán vượt tổng bill bị chặn; hiển thị số còn thiếu theo thời gian thực.

#### THS-041 · Tiền cọc · 2d
Khách cọc trước ngày làm. Cọc là **công nợ**, không phải doanh thu.

**AC:**
- Thu cọc sinh bút toán tiền vào ca hôm đó nhưng **không** cộng vào doanh thu hôm đó
- Khi tạo bill, chọn được khoản cọc của khách để cấn trừ, bill hiển thị "Tổng − Đã cọc = Còn phải thu"
- Doanh thu ghi nhận vào ngày đóng bill
- Cọc quá hạn không dùng có màn hình theo dõi riêng

#### THS-042 · Thẻ liệu trình VIP · 4d
Khách nạp tiền trước, trừ dần. Bảng `the_lieu_trinh` và `giao_dich_the` (sổ phụ ghi mọi biến động).

**AC:**
- Nạp tiền → tăng số dư, **không** ghi doanh thu, ghi nhận là công nợ phải trả khách
- Thanh toán bằng `tru_so_du_the` → trừ số dư, **ghi doanh thu tại thời điểm này**
- Số dư âm bị chặn tuyệt đối
- Trừ số dư và ghi bill nằm trong cùng 1 transaction, không được để lệch
- Báo cáo tổng công nợ thẻ đang treo tại một thời điểm bất kỳ
- Có unit test cho race condition: 2 request trừ tiền đồng thời không làm âm số dư

---

### EPIC 5 — Hoa hồng (P0, ~7d)

> **CHẶN:** Ticket này không được bắt đầu cho tới khi khách trả lời xong mục 5 "Câu hỏi chặn" ở cuối tài liệu.

#### THS-050 · Engine tính hoa hồng · 4d
Hàm thuần (pure function) `tinhHoaHong(billNhom, capHinh)` → số tiền. Tách riêng khỏi code UI và DB để test được.

**AC:**
- Tính trên giá **sau** giảm giá đã phân bổ (THS-032)
- Thứ tự ưu tiên tỷ lệ: `nv_dich_vu.ty_le_hh_rieng` → `dich_vu.ty_le_hh` → `nhan_vien.ty_le_hh_mac_dinh`
- Dòng có `nv_ghi_de_id` được tách khỏi hoa hồng của KTV chủ nhóm và cộng cho người được ghi đè
- Dịch vụ giá 0 (bảo hành, làm lại) → hoa hồng 0, có cờ đánh dấu riêng để chủ tiệm xem được
- **Tối thiểu 15 unit test**, gồm: giảm giá, ghi đè KTV, nhiều nhóm, làm tròn lẻ, dịch vụ miễn phí, bill hoàn tiền

#### THS-051 · Bảng lương hoa hồng theo kỳ · 2d
Báo cáo theo KTV theo khoảng ngày, xuất được Excel để in cho thợ ký.

**AC:** Số liệu khớp tuyệt đối với tổng snapshot trong `bill_nhom` (không tính lại); xuất file có ghi rõ kỳ và ngày xuất.

#### THS-052 · Màn hình doanh số cá nhân của KTV · 1d
KTV tự xem doanh số và hoa hồng tích lũy trong tháng của chính mình.

**AC:** KTV không thấy được số liệu của người khác — kiểm chứng bằng cách gọi API trực tiếp với token của họ.

---

### EPIC 6 — Ca làm việc và sổ quỹ (P1, ~8d)

#### THS-060 · Mở ca / kết ca · 3d
Bảng `ca_lam_viec` (`thoi_gian_mo`, `nguoi_mo`, `ton_dau`, `thoi_gian_dong`, `nguoi_dong`, `ton_ly_thuyet`, `ton_thuc_te`, `chenh_lech`, `ly_do_chenh_lech`).

**AC:**
- Không mở được ca mới khi còn ca chưa đóng
- Kết ca hiển thị: tồn đầu + thu tiền mặt − chi tiền mặt = tồn lý thuyết; ô nhập tồn thực tế; chênh lệch tự tính
- Chênh lệch khác 0 thì **bắt buộc** nhập lý do mới đóng được ca
- Sau khi đóng ca, các bill thuộc ca đó bị khóa hoàn toàn

#### THS-061 · Phiếu thu chi tiền mặt · 2d
Bảng `phieu_thu_chi` cho các khoản ngoài bill: mua vật tư, tạm ứng lương, trả tip, chi vặt.

**AC:** Mỗi phiếu gắn với 1 ca đang mở; có loại phiếu và ghi chú bắt buộc; ảnh hưởng ngay tới tồn lý thuyết.

#### THS-062 · Tip · 2d
Tip ghi ở cấp `bill_nhom` (bo cho KTV cụ thể). **Tip không phải doanh thu tiệm.**

**AC:**
- Tip nhận qua chuyển khoản tạo một khoản **phải trả KTV**, và khi trả bằng tiền mặt thì sinh phiếu chi làm giảm quỹ
- Báo cáo tip theo KTV theo kỳ
- Tip không được cộng vào cơ sở tính hoa hồng

#### THS-063 · Đối chiếu ngân hàng · 1d — **P2**
Import sao kê CSV, khớp tự động theo số tiền + ngày với các giao dịch `chuyen_khoan`.

**AC:** Giao dịch khớp được đánh dấu; giao dịch lệch hiện ở danh sách chờ xử lý tay; script import xuất file report JSON.

---

### EPIC 7 — Hạng khách hàng (P1, ~5d)

> **CHẶN:** Cần khách chốt câu hỏi Q3, Q4 ở mục 5.

#### THS-070 · Cấu hình hạng · 2d
Bảng `hang_khach_hang` (`ten`, `nguong_doanh_so`, `loai_uu_dai`, `gia_tri_uu_dai`, `ai_chiu_uu_dai`). Chủ tiệm tự cấu hình, không hardcode Vàng/Bạc/Đồng.

**AC:** Thêm/sửa/xóa hạng; đổi ngưỡng không làm thay đổi hồi tố hạng đã đạt trong quá khứ.

#### THS-071 · Tính hạng tự động · 2d
Job chạy sau mỗi lần đóng bill, tính lại hạng theo doanh số lũy kế trong cửa sổ thời gian đã cấu hình.

**AC:** Khách vượt ngưỡng được nâng hạng ngay; ghi lịch sử thay đổi hạng; job có log JSON đầy đủ.

#### THS-072 · Thông báo đạt hạng · 1d
Hiện banner trên màn hình lễ tân khi mở bill của khách vừa lên hạng. (Gửi Zalo/SMS để giai đoạn sau.)

**AC:** Thông báo hiện đúng một lần, có nút đánh dấu đã báo khách.

---

### EPIC 8 — Thư viện ảnh (P2, ~5d)

#### THS-080 · Upload ảnh · 3d
Ảnh sản phẩm (mẫu móng, mẫu mi) và ảnh bill. Lưu Supabase Storage, **không lưu base64 vào database**.

**AC:** Nén ảnh phía client về tối đa 1600px / 300KB trước khi upload; upload nhiều ảnh cùng lúc có thanh tiến trình; ảnh gắn được với bill hoặc với khách; xem được ở khu quản lý chung có bộ lọc theo ngày, KTV, khách.

#### THS-081 · Cảnh báo bill thiếu ảnh · 2d
Job chạy khi kết ca, liệt kê bill đã thanh toán mà chưa có ảnh.

**AC:** Danh sách bill thiếu ảnh hiện ở màn hình kết ca; mỗi bill cho phép bổ sung ảnh hoặc ghi lý do; không chặn việc kết ca.

---

### EPIC 9 — Kho (P1, ~6d)

#### THS-090 · Danh mục vật tư · 1d
`ten`, `don_vi_tinh`, `ton_toi_thieu`, `gia_nhap_gan_nhat`.

#### THS-091 · Phiếu nhập / xuất kho · 3d
Bảng `phieu_kho` (`loai`, `nhan_vien_id`, `thoi_gian`, `ghi_chu`) và `phieu_kho_dong`.

**AC:**
- Mọi phiếu **bắt buộc** gắn tên nhân viên thực hiện (yêu cầu rõ trong brief)
- Xuất quá tồn hiện có bị chặn
- Tồn kho tính bằng tổng hợp từ phiếu, không lưu cột tồn rời rạc dễ lệch
- Nhân viên tự thao tác được trên điện thoại trong dưới 20 giây

#### THS-092 · Cảnh báo tồn thấp · 1d
**AC:** Vật tư dưới `ton_toi_thieu` hiện badge đỏ ở dashboard và trong danh sách kho.

#### THS-093 · Kiểm kê định kỳ · 1d
**AC:** Nhập tồn đếm thực tế, hệ thống sinh phiếu điều chỉnh chênh lệch kèm lý do.

---

### EPIC 10 — Chấm công và trực nhật (P1, ~9d)

#### THS-100 · Lịch ca làm việc · 2d
Bảng `lich_ca` phân ca cho từng nhân viên theo ngày.

**AC:** Xếp ca theo tuần; copy lịch tuần trước sang tuần sau.

#### THS-101 · Check-in / check-out · 3d
**AC:** Nhân viên tự chấm trên điện thoại; so với `lich_ca` để tự đánh dấu đi muộn / về sớm; không chấm hộ được (ràng buộc theo user đăng nhập); quên check-out thì có cảnh báo cho quản lý.

#### THS-102 · Đổi ca, báo nghỉ, đơn nghỉ phép · 3d
**AC:** Nhân viên tạo đơn; quản lý duyệt hoặc từ chối kèm lý do; đơn được duyệt tự cập nhật vào `lich_ca`; nhân viên xem được trạng thái đơn của mình.

#### THS-103 · Đối chiếu giờ check-out với bill cuối · 1d — **P2 (optional theo brief)**
**AC:** Cảnh báo khi giờ check-out lệch quá 30 phút so với thời điểm đóng bill cuối cùng của ca; ngưỡng cấu hình được.

#### THS-104 · Báo cáo vệ sinh trong ngày · 1d
Checklist trực nhật kèm ảnh.

**AC:** Checklist cấu hình được; mỗi mục tick kèm ảnh tùy chọn; xem lại theo ngày.

---

### EPIC 11 — Báo cáo và lợi nhuận (P1, ~8d)

#### THS-110 · Danh mục chi phí cố định · 2d
Mặt bằng, điện nước, lương cứng, marketing. Bảng `chi_phi` có kỳ phân bổ.

#### THS-111 · Báo cáo lợi nhuận · 3d
```
Doanh thu thuần (sau giảm giá, KHÔNG gồm tip, KHÔNG gồm cọc chưa dùng)
− Hoa hồng KTV
− Lương cứng
− Vật tư tiêu hao (theo giá trị xuất kho)
− Chi phí cố định phân bổ
= Lợi nhuận
```
**AC:** Chỉ `chu_tiem` xem được; xem theo tháng và tùy chọn khoảng ngày; bấm vào từng dòng xem được chi tiết cấu thành.

#### THS-112 · Dashboard vận hành · 2d
**AC:** Doanh thu hôm nay, số bill, khách mới, top dịch vụ, doanh số theo KTV, cảnh báo tồn kho — tất cả trên một màn hình.

#### THS-113 · Báo cáo doanh thu theo dịch vụ và theo KTV · 1d
**AC:** Lọc theo khoảng ngày, xuất Excel.

---

### EPIC 12 — Booking (P2, ~6d)

#### THS-120 · Lịch hẹn · 4d
**AC:** Đặt lịch theo KTV và khung giờ, chặn trùng lịch, xem theo ngày/tuần.

#### THS-121 · Lịch hẹn gắn với thanh toán · 2d
**AC:** Từ lịch hẹn tạo thẳng bill với khách và KTV điền sẵn; cọc trước gắn được vào lịch hẹn.

---

## 4. Thứ tự thực hiện

```
Sprint 1 (2 tuần):  EPIC 0 + EPIC 1
Sprint 2 (2 tuần):  EPIC 3 (THS-030 → 033)  ← ưu tiên cao nhất
Sprint 3 (2 tuần):  EPIC 4 + THS-034
Sprint 4 (2 tuần):  EPIC 5 + EPIC 6
Sprint 5 (2 tuần):  EPIC 2 + EPIC 7 + EPIC 9
Sprint 6 (2 tuần):  EPIC 10 + EPIC 11
Sau đó:             EPIC 8 + EPIC 12 + các mục P2
```

Tổng ước lượng phần P0 + P1: **khoảng 75–85 người-ngày**. Với 1 dev full-time là 4–4,5 tháng. Nếu khách cần sớm hơn, cắt phạm vi chứ đừng cắt test của EPIC 5 — sai hoa hồng là mất niềm tin của cả tiệm.

**Có thể cho tiệm chạy thật từ cuối Sprint 4.** Lúc đó đã đủ: tạo bill, thu tiền, tính hoa hồng, chốt quỹ. Các phần còn lại bổ sung dần trong lúc tiệm đang dùng.

---

## 5. Câu hỏi chặn — phải hỏi khách trước khi code EPIC 5 và 7

| # | Câu hỏi | Chặn ticket |
|---|---|---|
| Q1 | Hoa hồng tính trên giá trước hay sau giảm giá? (Khuyến nghị: sau, nếu không KTV sẽ tùy tiện giảm giá cho khách) | THS-050 |
| Q2 | Dịch vụ bảo hành / làm lại miễn phí có tính hoa hồng không? | THS-050 |
| Q3 | Doanh số xét hạng tính lũy kế toàn thời gian hay 12 tháng gần nhất? Có hạ hạng không? | THS-070, 071 |
| Q4 | Ưu đãi giảm giá theo hạng: tiệm chịu hay trừ vào hoa hồng KTV? | THS-070, 050 |
| Q5 | Vật tư tiêu hao trừ vào doanh thu chung hay trừ trực tiếp phần của thợ? | THS-111 |
| Q6 | Tip chia thế nào khi khách bo chung cả bill? Chia đều hay theo tỷ trọng doanh thu? | THS-062 |
| Q7 | Có ghi nợ khách không? Nếu có thì hạn mức và ai được duyệt? | THS-040 |

Không có câu trả lời thì **không tự giả định**. Ghi lại câu trả lời vào file này và commit cùng code.

---

## 6. Rủi ro đã lường trước

| Rủi ro | Cách xử lý |
|---|---|
| Wifi tiệm chập chờn giữa lúc tạo bill | PWA + optimistic UI + hàng đợi retry; dữ liệu đang nhập lưu localStorage |
| Nhân viên nhập sai giá rồi bill đã đóng | Cơ chế bill điều chỉnh (THS-034) + audit log (THS-004) |
| Chủ tiệm đổi tỷ lệ hoa hồng giữa tháng | Snapshot tỷ lệ trong `bill_nhom`, báo cáo cũ không đổi |
| Số dư thẻ bị trừ hai lần do double-click | Transaction + optimistic locking + idempotency key trên request |
| Dữ liệu ngày càng lớn, báo cáo chậm | Index trên `bill.thoi_gian_dong`, `bill_nhom.nhan_vien_id`; materialized view cho báo cáo tháng nếu vượt 50k bill |

---

## 7. Quy trình làm việc

- Mỗi ticket một branch: `feat/THS-030-schema-bill`
- PR phải link ticket và tự đánh dấu đủ checklist DoD
- Không merge PR chưa có test cho phần tính tiền
- Demo cuối mỗi sprint với chủ tiệm, không chờ tới cuối dự án
- Có gì không rõ thì hỏi ngay, đừng đoán rồi làm — sửa sau tốn gấp năm lần
