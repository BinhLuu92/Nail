# Ca làm việc & Sổ quỹ tiền mặt — Spec nghiệp vụ và kế hoạch cải tiến

> **Phân hệ:** THS-060 / THS-061 / THS-062 (Epic 6 — Ca làm việc và sổ quỹ)
> **Trang:** `/ca-lam-viec` — `src/app/ca-lam-viec/page.tsx`
> **Ngày viết:** 04/10/2026
> **Đọc kèm:** `CLAUDE.md` (rules bắt buộc), `THESTORY_CRM_Technical_Brief.md` mục Epic 6

---

## 1. Module này dùng để làm gì?

**Một câu:** Ca làm việc là *một phiên giữ két tiền mặt*. Từ lúc mở ca đến lúc kết ca, **mọi đồng tiền mặt đi vào hoặc đi ra khỏi két** phải có một dòng ghi sổ. Khi kết ca, người trực đếm két và hệ thống so với sổ → ra chênh lệch → người trực phải giải trình.

Module trả lời 3 câu hỏi của chủ tiệm:

1. **Trong ca này, tiền mặt đi đâu?** → Sổ quỹ ca: từng dòng thu / chi, ai làm, lúc nào, vì sao.
2. **Két có đủ tiền không?** → Tồn lý thuyết (theo sổ) so với tồn thực tế (đếm tay).
3. **Ai chịu trách nhiệm?** → Ca gắn với người mở / người kết; chênh lệch có lý do và chủ tiệm duyệt.

Tiền chuyển khoản **không vào két**, nên không tham gia phép tính tồn két — chỉ hiển thị để tham khảo và để đối chiếu ngân hàng sau.

### Thuật ngữ

| Thuật ngữ | Nghĩa |
|---|---|
| **Két / quỹ tiền mặt** | Ngăn kéo tiền mặt tại quầy lễ tân |
| **Tồn đầu ca** | Tiền mặt có trong két lúc mở ca (thường là tiền lẻ để thối) |
| **Bút toán quỹ** | Một dòng trong sổ quỹ: +tiền vào hoặc −tiền ra, kèm nguồn |
| **Phiếu thu / phiếu chi** | Bút toán **ngoài bill**, lễ tân lập tay (mua vật tư, tạm ứng, trả tip…) |
| **Tồn lý thuyết** | Tồn đầu + tổng vào − tổng ra (theo sổ) |
| **Tồn thực tế** | Số tiền đếm được trong két lúc kết ca |
| **Chênh lệch** | Thực tế − lý thuyết (âm = thiếu, dương = thừa) |
| **Nộp chủ / để lại két** | Khi kết ca, tiền thực tế chia 2 phần: phần nộp cho chủ tiệm và phần để lại làm tồn đầu ca sau |

---

## 2. Hiện trạng — vì sao đang khó hiểu

Đã đọc code ngày 04/10/2026. Các vấn đề chính:

| # | Vấn đề | Chỗ trong code | Hậu quả |
|---|---|---|---|
| H1 | **Không có sổ quỹ dạng dòng.** Màn hình chỉ có 4 ô tổng (tồn đầu, thu TM, chi TM, CK). Tiền mặt từ bill chỉ là một con số cộng dồn, không liệt kê bill nào | `page.tsx:559-576`, `bill-revenue.ts:142` `tinhQuyCa()` | Người dùng không thấy "thu-chi được ghi nhận ở đâu" — đúng phản hồi của chủ tiệm |
| H2 | Danh sách phiếu thu/chi chỉ hiện **phiếu của ca đang mở**. Kết ca xong là mất khỏi màn hình; **không có lịch sử ca** | `page.tsx:138`, `page.tsx:734` | Không tra lại được ca hôm qua |
| H3 | **Nạp thẻ VIP** nhận tiền mặt nhưng **không ghi vào quỹ ca** | `khach-hang/page.tsx:165` | Két thừa tiền vô lý do → chênh lệch dương mỗi lần có khách nạp thẻ |
| H4 | **Tip** có trên bill (`tip`, `tip_phuong_thuc`) nhưng không đi vào quỹ, không có phiếu trả tip cho KTV | `bill/tao/page.tsx:961`, brief THS-062 | Két lệch; không biết đã trả tip cho ai |
| H5 | Phiếu thu/chi **không có danh mục, không có người nhận, không hủy được** | `phieu_thu_chi` trong `db.ts:577` | Không phân loại được chi phí; lập sai phải sửa thẳng DB |
| H6 | Ca **không lưu tồn lý thuyết / chênh lệch** — chỉ lưu `ton_cuoi`. Muốn xem lại phải tính lại từ bill (bill có thể đã thay đổi) | `db.ts:560` | Báo cáo ca cũ không ổn định |
| H7 | Mở ca **chọn tên nhân viên trong dropdown** (kể cả KTV), lưu **tên** chứ không lưu id; người kết ca lấy từ user đăng nhập | `page.tsx:151-156` | Không chắc chắn ai chịu trách nhiệm két |
| H8 | Mọi phép tính và kiểm tra (chỉ 1 ca mở, chênh lệch phải có lý do) **làm ở trình duyệt**, rồi gửi cả danh sách ca lên route chung `/api/collections/ca-lam-viec` | `page.tsx:145-207` | 2 máy cùng mở ca được; client gửi số tùy ý; vi phạm Rule 1.3 / 3.1 |
| H9 | Tồn đầu ca nhập tay từ 0, **không lấy theo tiền để lại của ca trước** | `page.tsx:49` | Tiền "biến mất" giữa 2 ca mà không ai phát hiện |
| H10 | Bill thanh toán **không gắn `ca_id`**; quỹ ca tính theo khung giờ `thanh_toan_luc` | `bill-revenue.ts:145` | Bill thanh toán khi chưa mở ca thì không thuộc ca nào → tiền ngoài sổ |
| H11 | Sau khi kết ca, bill của ca **vẫn sửa được** (brief yêu cầu khóa) | — | Số liệu ca đã chốt bị thay đổi ngầm |
| H12 | Đối chiếu ngân hàng nằm chung trang ca nhưng không liên quan két, và lưu kiểu ghi đè cả danh sách | `page.tsx:280-433` | Làm rối tính chất module |
| H13 | Phiếu chi ở sổ quỹ và bảng `chi_phi` (`/api/costs`) **tách rời** | `api/costs/route.ts` | Báo cáo lợi nhuận có thể thiếu hoặc đếm trùng chi phí |

---

## 3. Nghiệp vụ mục tiêu

### 3.1 Luồng tổng quan một ca

```
 ┌──────────┐     ┌──────────────────────────────────────────┐     ┌───────────┐     ┌────────────┐
 │ MỞ CA    │ ──▶ │ TRONG CA                                 │ ──▶ │ KẾT CA    │ ──▶ │ CHỦ DUYỆT  │
 │          │     │  Tự động ghi sổ:                         │     │ Đếm két   │     │ (nếu lệch) │
 │ Tồn đầu  │     │   + Bill thu tiền mặt                    │     │ So sổ     │     │            │
 │ = để lại │     │   − Bill hoàn tiền mặt                   │     │ Giải trình│     │ Chấp nhận/ │
 │ ca trước │     │   + Nạp thẻ VIP bằng tiền mặt            │     │ Nộp chủ / │     │ ghi chú    │
 │          │     │  Lập tay:                                │     │ để lại két│     │            │
 │          │     │   + Phiếu thu   − Phiếu chi              │     │ Khóa ca   │     │            │
 └──────────┘     └──────────────────────────────────────────┘     └───────────┘     └────────────┘
```

Trạng thái ca: `dang_mo` → `da_dong` → (`da_duyet` nếu chủ duyệt). Không có trạng thái quay lại.

### 3.2 Mở ca

**Ai:** `le_tan`, `chu_tiem`.

**Thao tác:**
1. Vào `/ca-lam-viec`. Nếu chưa có ca mở → hiện form "Mở ca".
2. Chọn **tên ca** (danh sách cấu hình ở cài đặt tiệm, mặc định Ca sáng / Ca chiều / Cả ngày).
3. **Người mở ca = tài khoản đang đăng nhập** (không chọn dropdown).
4. **Tồn đầu ca** tự điền = `tien_de_lai` của ca kết gần nhất. Người mở **đếm lại két** và:
   - Khớp → bấm "Xác nhận mở ca".
   - Không khớp → sửa số, **bắt buộc ghi lý do** → hệ thống ghi nhật ký `LECH_BAN_GIAO` và báo chủ tiệm.

**Quy tắc (server kiểm tra):**
- Cả tiệm chỉ có **tối đa 1 ca `dang_mo`**. Máy thứ 2 bấm mở → 409 "Đang có ca X do Y mở lúc HH:mm".
- Tồn đầu là số nguyên ≥ 0.

### 3.3 Trong ca — nguồn tiền được ghi sổ

Mỗi dòng tiền dưới đây **phải hiện là một dòng trong Sổ quỹ ca** (mục 3.5).

| Nguồn | Cách phát sinh | Vào két? | Chiều | Ghi chú |
|---|---|---|---|---|
| Bill thanh toán | Tự động khi bill → `da_thanh_toan` | Phần `cash_amount` | + | Server gắn `ca_id` của ca đang mở vào bill |
| Bill chuyển khoản | Tự động, cùng lúc trên | Không | (hiển thị) | Phần `transfer_amount` — cột riêng, không cộng vào tồn két |
| Bill dùng số dư thẻ VIP | Tự động | Không | (hiển thị) | Không phải tiền mặt |
| Bill điều chỉnh hoàn tiền | Tự động khi tạo bill hoàn (Rule 10.2) | Phần tiền mặt hoàn | − | Số âm |
| Nạp thẻ VIP | Tự động khi nạp thẻ ở `/khach-hang` | Nếu nạp tiền mặt | + | **Mới** — sinh phiếu thu tự động, nguồn `nap_the` |
| Tip tiền mặt khách đưa vào két | Tự động theo bill (xem câu hỏi Q1) | Có | + | Là tiền **thu hộ** KTV, không phải doanh thu |
| Phiếu thu tay | Lễ tân lập | Có | + | VD: chủ bổ sung tiền lẻ, thu nợ cũ |
| Phiếu chi tay | Lễ tân lập | Có | − | VD: mua vật tư, chi vặt, tạm ứng lương, trả tip KTV |

**Chặn thanh toán khi chưa mở ca:** Thanh toán bill có `cash_amount > 0`, hoặc nạp thẻ tiền mặt, khi **không có ca mở** → API trả 409 "Chưa mở ca, không thể thu tiền mặt". Bill thuần chuyển khoản vẫn cho thanh toán (xem câu hỏi Q2).

### 3.4 Phiếu thu / phiếu chi (lập tay)

**Form lập phiếu:**

| Trường | Bắt buộc | Ghi chú |
|---|---|---|
| Loại | ✅ | Thu / Chi |
| Danh mục | ✅ | Chọn từ danh sách (bảng dưới) |
| Số tiền | ✅ | Số nguyên > 0 |
| Người nhận / người nộp | Tùy danh mục | Bắt buộc với *Tạm ứng lương*, *Trả tip* (chọn nhân viên) |
| Lý do / diễn giải | ✅ | Text tự do |
| Ảnh chứng từ | Không | Hóa đơn mua hàng… (dùng lại cơ chế upload ảnh bill) |

**Danh mục mặc định** (chủ tiệm thêm/sửa được, soft delete):

| Loại | Danh mục | Ảnh hưởng báo cáo |
|---|---|---|
| Chi | Mua vật tư / nguyên liệu | Chi phí vận hành |
| Chi | Chi vặt (nước, ăn uống, gửi xe…) | Chi phí vận hành |
| Chi | Tạm ứng lương | Trừ vào lương kỳ đó của NV |
| Chi | Trả tip cho KTV | Giảm khoản "tip phải trả" của KTV |
| Chi | Nộp tiền cho chủ tiệm (giữa ca) | Chỉ chuyển tiền, không phải chi phí |
| Chi | Khác | Chi phí khác |
| Thu | Chủ bổ sung quỹ / tiền lẻ | Chỉ chuyển tiền, không phải doanh thu |
| Thu | Hoàn tạm ứng | Giảm khoản tạm ứng của NV |
| Thu | Khác | Thu khác |

**Hủy phiếu (không xóa, không sửa):**
- Phiếu lập sai → bấm "Hủy phiếu", nhập lý do. Phiếu chuyển `da_huy`, vẫn hiện trong sổ (gạch ngang), không tính vào tồn.
- Chỉ hủy được khi **ca còn mở**. Ca đã kết → chỉ `chu_tiem` hủy được, và ca đó hiện cờ "Đã điều chỉnh sau kết ca".
- Phiếu tự động (nguồn `nap_the`, `bill`) **không hủy tay được** — phải hủy từ nghiệp vụ gốc.

### 3.5 Sổ quỹ ca (màn hình chính — đây là phần đang thiếu)

Một bảng liệt kê **theo thời gian** mọi bút toán của ca:

```
SỔ QUỸ — Ca Sáng 04/10/2026 — Mở: 08:31 bởi Lan (lễ tân)
──────────────────────────────────────────────────────────────────────────────
Giờ    Nguồn          Diễn giải                         Tiền mặt     CK     Tồn két
08:31  Tồn đầu ca     Nhận bàn giao từ Ca Chiều 03/10                         500.000
09:12  Bill #B0412    Chị Hoa — Nail gel                +350.000              850.000
09:40  Bill #B0413    Anh Minh — Gội                              200.000     850.000
10:05  Phiếu chi      Mua bông tẩy trang (Lan)          −85.000               765.000
10:30  Nạp thẻ VIP    Chị Thảo nạp 2.000.000          +2.000.000            2.765.000
11:15  Bill #B0409-HT Hoàn tiền bill B0409              −150.000            2.615.000
11:20  Phiếu chi      Trả tip KTV Mai (bill B0412)      −30.000             2.585.000
11:45  Phiếu chi ✕    (Đã hủy) Nhập nhầm số tiền        −50.000             2.585.000
──────────────────────────────────────────────────────────────────────────────
Tổng vào tiền mặt: +2.350.000   Tổng ra: −265.000   CK: 200.000   Tồn lý thuyết: 2.585.000
```

- Mỗi dòng bấm được → mở bill / phiếu / khách hàng gốc.
- Bộ lọc nhanh: Tất cả · Bill · Phiếu thu · Phiếu chi · Nạp thẻ · Đã hủy.
- Trên **mobile 390px**: mỗi dòng là một thẻ 2 hàng (hàng 1: giờ + nguồn + số tiền; hàng 2: diễn giải + tồn két).
- Cùng một màn hình dùng cho **ca đang mở** và **xem lại ca cũ**.

### 3.6 Kết ca

**Ai:** `le_tan`, `chu_tiem`. Người kết ca có thể khác người mở (bàn giao).

**Thao tác:**
1. Bấm "Kết ca". Hệ thống hiển thị **Tóm tắt ca** (đọc từ server):
   - Số bill đã thanh toán; tổng doanh thu; trong đó tiền mặt / chuyển khoản / số dư thẻ
   - Tổng phiếu thu, tổng phiếu chi (theo danh mục)
   - Nạp thẻ VIP tiền mặt
   - **Tồn lý thuyết**
2. **Cảnh báo trước khi kết** (không chặn):
   - Bill thiếu ảnh (THS-081 — đã có)
   - Bill còn ở trạng thái `dang_thuc_hien` / `cho_thanh_toan` → "Còn N bill chưa thanh toán, sẽ chuyển sang ca sau"
   - Tip tiền mặt đã thu nhưng chưa có phiếu "Trả tip" tương ứng → liệt kê theo KTV, có nút "Lập phiếu trả tip" nhanh
3. **Đếm két:** nhập tồn thực tế. Tùy chọn bật **"Đếm theo mệnh giá"** (500k, 200k, 100k, 50k, 20k, 10k, 5k, 2k, 1k) → tự cộng.
4. Hệ thống tính **chênh lệch**. Nếu ≠ 0 → **bắt buộc lý do**.
5. **Bàn giao tiền:** nhập *Tiền để lại két* (mặc định = tồn đầu ca hôm đó). *Tiền nộp chủ* = thực tế − để lại (tự tính, không âm).
6. Xác nhận → server tính lại toàn bộ số liệu, **lưu snapshot** vào ca, đổi `da_dong`, ghi nhật ký `DONG_CA`.
7. Hiện **Biên bản kết ca** (in được / chia sẻ ảnh cho chủ qua Zalo).

**Sau khi kết ca (khóa):**
- Không lập / hủy phiếu cho ca đó (trừ chủ tiệm, mục 3.4).
- Bill có `ca_id` = ca đó: không sửa được bất kỳ trường tiền nào (bill đã thanh toán vốn đã immutable — Rule 10.1; bổ sung chặn sửa ảnh/ghi chú không cần).
- Muốn hoàn tiền bill của ca cũ → tạo bill điều chỉnh, bill này thuộc **ca hiện tại** (tiền ra khỏi két hôm nay).

### 3.7 Chủ tiệm duyệt ca

- Danh sách **Lịch sử ca** (lọc theo ngày, người, có/không chênh lệch).
- Ca có chênh lệch hiện badge đỏ "Chờ duyệt". Chủ mở ca → xem sổ quỹ + lý do → bấm **"Duyệt"** kèm ghi chú (VD: "Trừ lương Lan 50.000"). Ca → `da_duyet`.
- Thông báo cho chủ tiệm khi: kết ca có chênh lệch; mở ca lệch bàn giao.

### 3.8 Sổ quỹ tổng hợp (theo ngày / tháng) — cho chủ tiệm

- Gộp sổ quỹ của nhiều ca: đầu kỳ, tổng thu, tổng chi theo danh mục, tổng nộp chủ, cuối kỳ.
- Xuất Excel.
- Báo cáo lợi nhuận (`/bao-cao`) lấy **phiếu chi thuộc danh mục "chi phí vận hành"** từ đây. Bảng `chi_phi` hiện tại giữ cho **chi phí cố định theo tháng** (thuê nhà, điện, lương cứng…) — **không nhập trùng** khoản đã chi bằng phiếu chi.

---

## 4. Công thức (server là nguồn tính duy nhất)

```
Tiền mặt vào  = Σ bill.cash_amount (bill thường, ca_id = ca)
              + Σ phiếu thu hiệu lực (gồm nạp thẻ tiền mặt tự động)
              + Σ tip tiền mặt thu qua két            ← tùy Q1

Tiền mặt ra   = Σ |tiền mặt hoàn| (bill điều chỉnh, ca_id = ca)
              + Σ phiếu chi hiệu lực

Tồn lý thuyết = Tồn đầu + Tiền mặt vào − Tiền mặt ra
Chênh lệch    = Tồn thực tế − Tồn lý thuyết
Tiền nộp chủ  = Tồn thực tế − Tiền để lại két         (≥ 0)
Tồn đầu ca sau (gợi ý) = Tiền để lại két
```

- Tất cả là `INTEGER` VND (Rule 7.1). Không làm tròn giữa chừng.
- Hàm tính đặt trong `src/lib/bill-revenue.ts` (mở rộng `tinhQuyCa`) hoặc file mới `src/lib/so-quy.ts`, **có unit test** (Rule 9.1).
- Phiếu `da_huy` không tính.

---

## 5. Phân quyền

| Hành động | chu_tiem | le_tan | ky_thuat_vien |
|---|---|---|---|
| Xem trang `/ca-lam-viec` | ✅ | ✅ | ❌ (middleware chặn) |
| Mở ca / kết ca | ✅ | ✅ | ❌ |
| Lập phiếu thu/chi trong ca mở | ✅ | ✅ | ❌ |
| Hủy phiếu khi ca còn mở | ✅ | ✅ (phiếu do mình lập) | ❌ |
| Hủy phiếu sau kết ca | ✅ | ❌ | ❌ |
| Xem lịch sử ca | ✅ | ✅ (7 ngày gần nhất) | ❌ |
| Duyệt chênh lệch | ✅ | ❌ | ❌ |
| Sổ quỹ tổng hợp / xuất Excel | ✅ | ❌ | ❌ |
| Quản lý danh mục thu/chi | ✅ | ❌ | ❌ |
| Đối chiếu ngân hàng | ✅ | ❌ | ❌ |

Kiểm tra ở **cả middleware lẫn API** (Rule 3.3). KTV gọi API ca/phiếu → 403.

---

## 6. Thay đổi dữ liệu (chỉ THÊM — Rule 8.1)

Tất cả trong `initDatabase()` của `src/lib/db.ts`, `ALTER TABLE ... ADD COLUMN` trong `try/catch`.

### 6.1 `ca_lam_viec` — thêm cột

| Cột | Kiểu | Ghi chú |
|---|---|---|
| `nhan_vien_mo_ca_id` | TEXT | id tài khoản mở ca (giữ cột tên cũ để hiển thị) |
| `nhan_vien_dong_ca_id` | TEXT | |
| `ton_dau_goi_y` | INTEGER | = tiền để lại ca trước, để so lệch bàn giao |
| `ly_do_lech_ban_giao` | TEXT | |
| `tong_thu_tien_mat` | INTEGER | snapshot lúc kết ca |
| `tong_chi_tien_mat` | INTEGER | snapshot |
| `tong_chuyen_khoan` | INTEGER | snapshot |
| `tong_the_vip` | INTEGER | snapshot, tiền trừ số dư thẻ |
| `so_bill` | INTEGER | snapshot |
| `ton_ly_thuyet` | INTEGER | snapshot |
| `chenh_lech` | INTEGER | snapshot |
| `tien_de_lai` | INTEGER | |
| `tien_nop_chu` | INTEGER | |
| `kiem_dem_json` | TEXT | `{"500000":2,"100000":5,...}` nếu đếm theo mệnh giá |
| `duyet_boi_id` / `duyet_luc` / `ghi_chu_duyet` | TEXT | |
| `dieu_chinh_sau_ket_ca` | INTEGER (0/1) | cờ khi chủ hủy phiếu sau kết |

`trang_thai` thêm giá trị `da_duyet`. `ton_cuoi` giữ nguyên nghĩa = tồn thực tế.
Index: `CREATE UNIQUE INDEX ... ON ca_lam_viec(trang_thai) WHERE trang_thai = 'dang_mo'` để **DB chặn 2 ca mở cùng lúc**.

### 6.2 `phieu_thu_chi` — thêm cột

| Cột | Kiểu | Ghi chú |
|---|---|---|
| `danh_muc_id` | TEXT | FK `danh_muc_thu_chi` |
| `nguon` | TEXT | `thu_cong` · `nap_the` · `tra_tip` (mặc định `thu_cong`) |
| `doi_tuong_id` | TEXT | id khách (nạp thẻ) / id bill (trả tip) |
| `nhan_vien_lien_quan_id` | TEXT | người nhận tạm ứng / tip |
| `nguoi_tao_id` | TEXT | |
| `anh_chung_tu` | TEXT | đường dẫn ảnh |
| `trang_thai` | TEXT | `hieu_luc` (mặc định) · `da_huy` |
| `ly_do_huy` / `huy_boi_id` / `huy_luc` | TEXT | |

### 6.3 Bảng mới `danh_muc_thu_chi`

`id, loai ('thu'|'chi'), ten, nhom_bao_cao ('chi_phi_van_hanh'|'tam_ung'|'tip'|'chuyen_quy'|'khac'), thu_tu, da_xoa`. Seed danh mục mặc định ở mục 3.4 bằng `INSERT OR IGNORE` với id cố định (không phải lệnh sửa dữ liệu mỗi lần khởi động).

### 6.4 `bills` — thêm cột

| Cột | Ghi chú |
|---|---|
| `ca_id` | Server gán khi bill chuyển `da_thanh_toan` (và khi tạo bill điều chỉnh hoàn tiền). Client không gửi được |

**Dữ liệu cũ:** script `scripts/backfill-ca-id.ts` gán `ca_id` cho bill cũ theo khung giờ (logic hiện tại của `tinhQuyCa`), sao lưu DB trước, xuất report JSON (Rule 4.5, 8.1). Bill không rơi vào ca nào → ghi vào report, để `NULL`.

### 6.5 Ngừng ghi qua route chung

`ca-lam-viec` và `phieu-thu-chi` trong `src/lib/sqlite-collections.ts`: chỉ cho **GET** (hoặc gỡ hẳn), mọi ghi đi qua API riêng ở mục 7 — tránh client gửi số tùy ý.

---

## 7. API mới

Tất cả bọc `withLogging()`, validate Zod (schema ở `src/lib/schemas/`), kiểm quyền theo mục 5, ghi nhiều bước dùng `withTransaction()`.

| Method | Route | Mô tả |
|---|---|---|
| GET | `/api/ca/hien-tai` | Ca đang mở (hoặc `null`) + gợi ý tồn đầu nếu chưa mở |
| POST | `/api/ca/mo` | Body `{ ten_ca, ton_dau, ly_do_lech_ban_giao? }`. Người mở lấy từ session. 409 nếu đã có ca mở |
| GET | `/api/ca/[id]/so-quy` | Danh sách bút toán đã sắp theo giờ + tổng (mục 3.5). Server dựng từ bills (`ca_id`) + phiếu |
| GET | `/api/ca/[id]/tom-tat` | Số liệu cho màn hình kết ca + danh sách cảnh báo |
| POST | `/api/ca/[id]/ket` | Body `{ ton_thuc_te, ly_do_chenh_lech?, tien_de_lai, kiem_dem? }`. Server tự tính, từ chối nếu lệch mà thiếu lý do, lưu snapshot |
| POST | `/api/ca/[id]/duyet` | Chỉ `chu_tiem`. Body `{ ghi_chu }` |
| GET | `/api/ca?tu=&den=&nguoi=&co_lech=` | Lịch sử ca |
| POST | `/api/phieu-thu-chi` | Lập phiếu. Server gán `ca_id` = ca đang mở; 409 nếu không có ca mở |
| POST | `/api/phieu-thu-chi/[id]/huy` | Body `{ ly_do }` |
| GET/POST | `/api/danh-muc-thu-chi` | Danh mục (POST chỉ chủ tiệm) |
| GET | `/api/so-quy?tu=&den=` | Sổ quỹ tổng hợp (chủ tiệm), có `?format=xlsx` |

**Sửa API có sẵn:**
- `POST /api/bills` khi chuyển `da_thanh_toan`: gán `ca_id`; nếu `cash_amount > 0` mà không có ca mở → 409.
- Nạp thẻ VIP (hiện ghi qua `/api/customers`): tách thành `POST /api/customers/[id]/nap-the` với `{ so_tien, phuong_thuc, ghi_chu }`; nếu tiền mặt → trong cùng transaction tạo phiếu thu `nguon='nap_the'`; không có ca mở → 409.

---

## 8. Giao diện

Trang `/ca-lam-viec` chia **3 tab**:

1. **Ca hiện tại** — chưa mở: form Mở ca (3.2). Đang mở: thẻ tóm tắt (4 số) + nút **[+ Phiếu thu] [+ Phiếu chi] [Kết ca]** + **Sổ quỹ ca** (3.5) ngay bên dưới.
2. **Lịch sử ca** — bảng ca cũ: ngày, tên ca, người mở/kết, tồn lý thuyết, thực tế, chênh lệch (màu), trạng thái. Bấm → mở sổ quỹ + biên bản ca đó (chỉ đọc).
3. **Sổ quỹ tổng hợp** (chỉ chủ tiệm) — mục 3.8.

**Đối chiếu ngân hàng** chuyển sang `/bao-cao/doi-chieu-ngan-hang` (không phải nghiệp vụ két). Ngoài phạm vi spec này, chỉ di chuyển nguyên trạng.

Màn hình **Kết ca** là một bước riêng (modal toàn màn hình trên mobile): Tóm tắt → Cảnh báo → Đếm két → Bàn giao → Xác nhận → Biên bản.

Bắt buộc test tay ở 390px.

---

## 9. Chia việc cho dev

Thứ tự gợi ý; mỗi ticket phải đạt Definition of Done ở `CLAUDE.md` mục 12.

### CA-01 · Schema + hàm tính sổ quỹ · 1.5d
- Thêm cột / bảng mục 6.1–6.4, index unique ca mở, seed danh mục.
- Hàm `dungSoQuyCa()` (bút toán + tổng) và `tinhKetCa()` trong `src/lib/so-quy.ts`.
- **AC:** unit test Vitest cho: chỉ bill tiền mặt; bill trộn TM+CK; bill hoàn tiền; phiếu đã hủy không tính; nạp thẻ TM; chênh lệch âm/dương; tiền nộp chủ không âm.

### CA-02 · API mở / kết / duyệt ca · 2d
- Route mục 7 nhóm `/api/ca/*`. Khóa route chung (6.5).
- **AC:** 2 request mở ca đồng thời → 1 thành công, 1 nhận 409. Kết ca với số client gửi sai → server dùng số tự tính. Lệch ≠ 0 không lý do → 400. Test tích hợp 3 role (Rule 3.2).

### CA-03 · Phiếu thu/chi có danh mục + hủy phiếu · 1.5d
- API phiếu, danh mục; form lập phiếu mới; hủy phiếu có lý do.
- **AC:** không lập phiếu khi chưa mở ca; lễ tân không hủy phiếu người khác; ca đã kết → chỉ chủ hủy, ca bật cờ điều chỉnh; phiếu tự động không hủy tay được.

### CA-04 · Gắn bill & nạp thẻ vào ca · 1.5d
- Gán `ca_id` khi thanh toán / hoàn tiền; chặn thu tiền mặt khi chưa mở ca; API nạp thẻ tạo phiếu thu tự động.
- Script backfill `ca_id` cho bill cũ (+ report JSON).
- **AC:** nạp thẻ 2.000.000 TM → sổ quỹ ca có dòng +2.000.000, tồn lý thuyết tăng tương ứng; thanh toán bill TM khi chưa mở ca → 409 + toast.

### CA-05 · Màn hình Sổ quỹ ca + Lịch sử ca · 2d
- Tab "Ca hiện tại" với bảng sổ quỹ (3.5), tab "Lịch sử ca", xem lại ca cũ chỉ đọc.
- **AC:** mọi bill/phiếu/nạp thẻ của ca hiện ra đúng 1 dòng, cột "Tồn két" cộng dồn đúng; bấm dòng mở được chứng từ gốc; hiển thị ổn ở 390px.

### CA-06 · Luồng kết ca mới + bàn giao · 2d
- Tóm tắt, cảnh báo (bill chưa thanh toán, tip chưa trả, bill thiếu ảnh), đếm theo mệnh giá, tiền để lại / nộp chủ, biên bản in được.
- Mở ca tự gợi ý tồn đầu = tiền để lại ca trước; lệch phải ghi lý do.
- **AC:** kết ca xong, mở ca sau thấy tồn đầu gợi ý đúng; ca đã kết không lập phiếu được; biên bản hiển thị đủ số liệu snapshot.

### CA-07 · Tip vào quỹ (phụ thuộc trả lời Q1) · 1.5d
- Theo dõi "tip phải trả" theo KTV; phiếu chi danh mục *Trả tip* giảm khoản phải trả; nút lập nhanh ở màn kết ca.
- **AC:** tip không vào doanh thu, không vào cơ sở hoa hồng (đã có — giữ nguyên); báo cáo tip theo KTV khớp tổng phiếu trả tip + còn nợ.

### CA-08 · Chủ tiệm: duyệt chênh lệch, sổ quỹ tổng hợp, liên thông báo cáo · 2d
- Duyệt ca, thông báo khi có lệch; sổ quỹ theo kỳ + xuất Excel; `/bao-cao` đọc phiếu chi nhóm `chi_phi_van_hanh`.
- Di chuyển đối chiếu ngân hàng sang `/bao-cao/doi-chieu-ngan-hang`.
- **AC:** tổng chi phí trong báo cáo lợi nhuận = `chi_phi` cố định + phiếu chi vận hành, không trùng.

**Tổng ước lượng:** ~14 ngày công.

---

## 10. Kịch bản kiểm thử nghiệp vụ (QA chạy tay)

| # | Kịch bản | Kết quả mong đợi |
|---|---|---|
| T1 | Mở ca tồn đầu 500k → bill A 350k TM → bill B 200k CK → phiếu chi 85k → kết ca đếm 765k | Chênh lệch 0, sổ quỹ 4 dòng, CK 200k hiện riêng |
| T2 | Như T1 nhưng đếm 715k | Chênh −50k, bắt buộc lý do, ca "Chờ duyệt" ở màn chủ |
| T3 | Khách nạp thẻ 2tr tiền mặt trong ca | Sổ quỹ +2tr, tồn lý thuyết tăng 2tr |
| T4 | Hoàn 150k tiền mặt cho bill của **hôm qua** | Bill điều chỉnh thuộc ca hôm nay, sổ quỹ hôm nay −150k; ca hôm qua không đổi |
| T5 | Lập phiếu chi 50k nhầm → hủy | Dòng gạch ngang, tồn không đổi |
| T6 | Hai máy lễ tân bấm mở ca cùng lúc | Chỉ 1 ca được mở |
| T7 | Chưa mở ca, thanh toán bill tiền mặt | Bị chặn, toast hướng dẫn mở ca |
| T8 | Kết ca để lại 500k, nộp chủ phần còn lại → ca sau mở | Tồn đầu gợi ý 500k |
| T9 | KTV vào `/ca-lam-viec` / gọi `/api/ca/hien-tai` | Bị chuyển hướng / 403 |
| T10 | Kết ca khi còn 2 bill `cho_thanh_toan` | Cảnh báo nhưng vẫn kết được; 2 bill thanh toán sau sẽ thuộc ca sau |

---

## 11. Câu hỏi cần chủ tiệm chốt trước khi làm

| # | Câu hỏi | Mặc định nếu chưa trả lời |
|---|---|---|
| Q1 | Tip tiền mặt: khách đưa **thẳng KTV** hay **bỏ vào két** rồi lễ tân trả lại? | Bỏ vào két → vào quỹ như tiền thu hộ, cuối ca lập phiếu "Trả tip" |
| Q2 | Có cho thanh toán bill **chuyển khoản** khi chưa mở ca không? | Cho phép; bill được gán vào ca mở kế tiếp |
| Q3 | Tiệm chạy **1 ca / ngày hay nhiều ca**? Có bao giờ 2 quầy thu tiền song song (2 két)? | Nhiều ca/ngày, **1 két** duy nhất |
| Q4 | Chênh lệch bao nhiêu thì cần chủ duyệt? Có ngưỡng bỏ qua (VD ±10k tiền lẻ)? | Mọi chênh lệch ≠ 0 đều chờ duyệt |
| Q5 | Tạm ứng lương qua phiếu chi có cần **tự trừ vào bảng lương** không? | Có — báo cáo lương trừ tổng tạm ứng trong kỳ |
| Q6 | Lễ tân có được xem lịch sử ca của người khác không, bao lâu? | Được xem 7 ngày gần nhất |
| Q7 | Nhập hàng kho trả bằng tiền mặt tại quầy có cần tự sinh phiếu chi không? | Chưa làm ở đợt này; lễ tân lập phiếu chi tay danh mục "Mua vật tư" |
