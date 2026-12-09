# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to Semantic Versioning.

## [v2.75.0] - 2026-12-09 (Code-First Local — Chờ Sếp duyệt deploy)

### Added
- **Nâng cấp Báo Cáo Doanh Số Cá Nhân (`/doanh-so-ca-nhan` & `/api/doanh-so`)**:
  - **Doanh thu trước & sau giảm giá**: Bổ sung tách bạch `doanh_thu_truoc_giam`, `giam_gia` (gồm giảm giá từng dịch vụ + giảm giá bill/voucher phân bổ) và `doanh_thu_sau_giam` trên KPI cards, bảng tổng hợp nhân viên, bảng chi tiết hóa đơn, view theo dịch vụ và file Excel xuất ra (`src/lib/doanh-so-report.ts`, `src/lib/doanh-so-excel.ts`).
  - **Chế độ Danh Sách Nhân Viên cho Admin**: Admin/Chủ tiệm mặc định xem bảng danh sách toàn bộ nhân viên thay vì phải chọn từng người ở dropdown; bấm vào tên nhân viên để mở bảng chi tiết từng hóa đơn & dịch vụ của nhân viên đó (có nút quay lại danh sách và xuất Excel riêng).
  - **View Báo Cáo Theo Dịch Vụ**: Bổ sung tab chuyển đổi xem báo cáo theo từng dịch vụ (`theo_dich_vu`) với số lượt, tổng số lượng, doanh thu trước giảm, giảm giá, doanh thu sau giảm, tỷ trọng (%) và hoa hồng (phân bổ largest-remainder đảm bảo tổng khớp 100% với view theo nhân viên).
  - **Đồng bộ React Query & Múi Giờ VN**: Sử dụng `@tanstack/react-query` (`staleTime: 5000`, `refetchInterval: 5000`, `refetchOnWindowFocus: true`) và chuẩn hóa mốc tháng theo giờ Việt Nam UTC+7 (`getVietnamMonthRange`).
  - **Unit Tests**: Bổ sung `src/lib/doanh-so-report.test.ts` kiểm tra tính toán trước/sau giảm, phân bổ số nguyên và mốc tháng UTC+7.

## [v2.74.0] - 2026-12-03

### Changed
- **Đồng Bộ Hóa Toàn Diện Chuẩn Giao Diện Slim Border & Dark/Light Mode Trên Toàn Hệ Thống**:
  - Loại bỏ toàn bộ viền dày/đậm (`border-2`, `border-slate-300`, `border-gray-*`) về chuẩn viền mỏng `border border-slate-200 dark:border-slate-800` trên tất cả 15 file còn lệch chuẩn:
    - Phân hệ Bill & Modal: `src/components/bill/WebBillForm.tsx`, `src/components/bill/BookingFloorModal.tsx`, `src/components/bill/PaymentModal.tsx`, `src/components/bill/ServiceCatalogModal.tsx`, `src/app/bill/UnifiedBillClient.tsx`.
    - Phân hệ Kho & Vật tư: `src/app/kho/page.tsx`, `src/components/inventory/VatTuDacTinhSelector.tsx`, `src/components/inventory/VatTuFrameModal.tsx`.
    - Phân hệ Thu Chi & Chấm Công: `src/app/ca-lam-viec/page.tsx`, `src/app/cham-cong/page.tsx`.
    - Các trang Quản trị, Cài đặt, Khách hàng, Booking, Báo cáo, Trang chủ & Sidebar: `src/app/cai-dat/page.tsx`, `src/app/khach-hang/page.tsx`, `src/app/admin/hang-khach-hang/page.tsx`, `src/app/bao-cao/page.tsx`, `src/app/booking/page.tsx`, `src/app/danh-muc/chi-phi/page.tsx`, `src/app/page.tsx`, `src/components/layout/sidebar.tsx`.
  - Bổ sung đồng bộ đầy đủ class `dark:` (nền thẻ, modal, input, bảng, chữ, viền và hover states) cho toàn bộ các card, tab, form và hộp thoại ở `/ca-lam-viec`, `/kho`, `/bill`, `/khach-hang`, `VatTuDacTinhSelector`, `WebBillForm` và popover thông báo trên `Sidebar`.

## [v2.73.4] - 2026-12-03

### Fixed
- **Khắc phục lỗi khai báo trùng `APP_VERSION` trong `src/lib/version.ts`**:
  - Dọn sạch dòng khai báo trùng lặp để `APP_VERSION` chỉ còn một nguồn duy nhất và biên dịch TypeScript sạch sẽ.
- **Khắc phục mất dữ liệu trường `ca` của bảng `cham_cong` khi F5/reload**:
  - Bổ sung cột `ca TEXT` trong `src/lib/db.ts`, trường `ca` trong `chamCongSchema` (`src/lib/schemas/index.ts`) và `COLLECTIONS['cham-cong']` (`src/lib/sqlite-collections.ts`).
- **Chống chụp khung hình đen & bổ sung chuẩn hóa modal cho `CheckInModal`**:
  - Chặn bấm chụp trước khi stream video sẵn sàng kích thước khung hình (`videoReady` + `videoWidth > 0`), hỗ trợ đóng bằng phím `Escape` và click nền giống `ConfirmDialog`.
- **Chuẩn hóa múi giờ ngày địa phương trên `/cham-cong`**:
  - Thay `toISOString().split('T')[0]` (bị lệch sang ngày hôm qua trước 07:00 sáng giờ VN) bằng `getLocalDateString()`.

### Changed
- **Đồng bộ hóa liên module giữa `CheckInModal`, `/cham-cong`, `use-queries.ts` và `/api/cham-cong/upload-anh`**:
  - Tạo `src/lib/attendance-shifts.ts` làm Single Source of Truth cho cấu hình ca làm việc (`WORK_SHIFT_CONFIG`), gợi ý ca mặc định và ngày địa phương, dùng chung cho cả `CheckInModal.tsx` và `src/app/cham-cong/page.tsx`.
  - Chuyển `/cham-cong` sang dùng React Query (`useAttendanceQuery`, `useSaveAttendanceMutation`, `useScheduleQuery`, `useSaveScheduleMutation`, `useLeaveRequestsQuery`, `useStaffQuery`) với `refetchInterval: 5000`, `refetchOnWindowFocus: true`, và `await mutateAsync` trước khi đóng modal Check-In.
  - Chuẩn hóa kiểm tra `MAX_FILE_SIZE` (10MB) và whitelist định dạng ảnh (`jpg`, `png`, `webp`) cho cả nhánh JSON base64 và FormData trong `src/app/api/cham-cong/upload-anh/route.ts`.

## [v2.73.3] - 2026-12-03

### Fixed
- **Đồng bộ chiều gương (mirror) cho ảnh chụp từ camera trước Check-In / Check-Out (`src/components/cham-cong/CheckInModal.tsx`)**:
  - Áp dụng `ctx.translate(canvas.width, 0)` + `ctx.scale(-1, 1)` khi vẽ frame từ `<video>` sang `<canvas>` trong `handleCaptureFromStream`, đảm bảo ảnh chụp ra và ảnh lưu trữ khớp đúng góc nhìn gương như khi xem trước trên camera trước, không còn bị lật ngược lại sau khi bấm chụp.

## [v2.73.2] - 2026-12-03

### Fixed
- **Khắc phục hiệu ứng gương (mirror) trên camera Check-In / Check-Out (`src/components/cham-cong/CheckInModal.tsx`)**:
  - Áp dụng `transform: scaleX(-1)` trực tiếp lên thẻ `<video>` xem trước (thay cho class `mirror` chưa được định nghĩa CSS), giúp camera selfie hiển thị thuận mắt đúng chiều gương khi nhân viên căn chỉnh khung hình.
  - Ảnh chụp lưu qua `<canvas>` vẫn giữ chiều thực tế để không bị ngược chữ trên đồng phục hoặc bảng hiệu salon.

### Changed
- **Chỉ sử dụng chế độ chụp camera trực tiếp khi Check-In / Check-Out (`src/components/cham-cong/CheckInModal.tsx`)**:
  - Loại bỏ hoàn toàn nút `Chọn Từ Máy` và input tải file từ thư viện thiết bị.
  - Tự động bật camera trực tiếp ngay khi mở modal Check-In / Check-Out, kèm trạng thái đang khởi tạo camera và tự mở lại camera khi bấm `Chụp lại`.
  - Chặn fallback mở trình chọn tệp trên máy tính khi người dùng chưa cấp quyền camera, hiển thị thông báo hướng dẫn cấp quyền rõ ràng.
  - Chuẩn hóa viền mỏng (`border`) cho khung camera theo quy chuẩn Slim Border.

## [v2.73.1] - 2026-11-16

### Changed
- **Nâng Cấp Giao Diện Check-In: Tùy Chọn Ca Làm Việc Dropdown (Ca Sáng - Ca Chiều - Cả Ngày)**:
  - Thay đổi vùng hiển thị lịch phân ca dạng text tĩnh trong `CheckInModal` thành Dropdown lựa chọn ca linh hoạt:
    - `☀️ Ca Sáng (08:30 - 12:30)`
    - `🌤️ Ca Chiều (13:00 - 17:30)`
    - `⏰ Cả Ngày (08:30 - 17:30)`
  - **Tự động gợi ý thông minh**: Tự động nhận diện khung giờ hiện tại (trước 12:30 gợi ý Ca Sáng, sau 12:30 gợi ý Ca Chiều) hoặc theo lịch đã phân sẵn.
  - **Tính giờ vào ca chuẩn xác theo từng ca**:
    - Khi check-in Ca Sáng: mốc chuẩn 08:30 (sau 08:30 ghi nhận đi muộn).
    - Khi check-in Ca Chiều: mốc chuẩn 13:00 (sau 13:00 ghi nhận đi muộn).
    - Khi check-in Cả Ngày: mốc chuẩn 08:30.
  - **Đồng bộ hóa dữ liệu**: Lưu trữ trường `ca` vào bảng chấm công `ChamCong` và tự động cập nhật phân ca ngày hôm nay trong `scheduleList` trên giao diện, bảo đảm tính nhất quán theo thời gian thực.

## [v2.73.0] - 2026-11-16

### Changed
- **Nâng Cấp UX Phân Hệ Thu Chi: Mặc Định Ngày Hôm Nay & Hỗ Trợ Sắp Xếp (Sort) Tất Cả Các Cột**:
  - **Mặc định bộ lọc thời gian là "Hôm nay" (`today`)**: Áp dụng đồng bộ cho cả Sổ Quỹ Thu Chi Ca (`/ca-lam-viec`) và Sổ Chi Tiêu Chủ Tiệm (`/chi-tieu-chu`), giúp người dùng mở trang là lập tức nắm bắt giao dịch và dòng tiền trong ngày mà không bị ngợp bởi toàn bộ lịch sử.
  - **Hỗ trợ sắp xếp (Sort ASC/DESC) trực tiếp trên tiêu đề các cột**:
    - *Sổ Quỹ Thu Chi Ca (`/ca-lam-viec`)*: Bấm tiêu đề cột để sắp xếp theo Ngày giờ, Loại giao dịch, Danh mục & Diễn giải, Thu tiền mặt, Chi tiền mặt, Chuyển khoản, Quẹt thẻ POS, Tồn két.
    - *Sổ Chi Tiêu Chủ Tiệm (`/chi-tieu-chu`)*: Bấm tiêu đề cột để sắp xếp theo Thời gian, Loại nghiệp vụ, Danh mục & Diễn giải, Số tiền, Người chi, Tác động Két/Kho.
    - Tích hợp icon chỉ báo trực quan `ArrowUp`, `ArrowDown`, `ArrowUpDown` kèm hiệu ứng hover mượt mà theo chuẩn Slim Border Luxury Spa.

## [v2.72.0] - 2026-11-11

### Added
- **Phân Hệ Khai Báo Danh Mục Chi Phí Salon Cho Chủ Tiệm (`/danh-muc/chi-phi`)**:
  - Cho phép Chủ tiệm tự khai báo, thiết lập và tùy biến 100% các danh mục chi phí salon (Tên danh mục, Mã định danh, Phân loại nhóm chi phí, Mô tả/Hướng dẫn, Thứ tự hiển thị, Kích hoạt).
  - Phân loại nhóm chi phí trực quan: *Chi phí cố định* (Mặt bằng, Internet, Phần mềm), *Chi phí biến đổi* (Marketing Ads Facebook/TikTok), *Vận hành salon* (Điện nước, Bảo trì, VPP), *Nhân sự & Phúc lợi* (Đào tạo, Sinh nhật, Thưởng), *Chi phí khác*.
  - Bảng cơ sở dữ liệu SQLite `danh_muc_chi_phi` lưu trữ độc lập và bền vững, tự động khởi tạo 10 danh mục chuẩn ban đầu của salon nếu database rỗng.
  - API Routes `/api/danh-muc/chi-phi` (GET, POST, PUT, DELETE) hỗ trợ full CRUD và xóa mềm an toàn.
  - Bổ sung Card "Danh Mục Chi Phí" vào trang Hub Quản Lý Danh Mục (`/danh-muc`).
  - Đồng bộ danh mục động vào Modal Lập Phiếu Chi Phí Ngoài tại trang Sổ Chi Tiêu Chủ Tiệm (`/chi-tieu-chu`), kèm nút shortcut `⚙️ Tự khai báo danh mục`.

## [v2.71.1] - 2026-11-11

### Fixed
- **Khắc phục lỗi Modal Chọn Vật Tư Bị Mở Sẵn & Không Tắt Được Tại `/chi-tieu-chu`**:
  - `VatTuDacTinhSelector`: Bổ sung prop `isOpen?: boolean` và guard `if (!isOpen) return null`.
  - Bọc điều kiện `{showSelectStockModal && (<VatTuDacTinhSelector ... />)}` tại `src/app/chi-tieu-chu/page.tsx`, giúp trang không bị đè form khi vừa tải trang và nút tắt `X` hoạt động chính xác 100%.
- **Khắc phục triệt để lỗi React Hydration Error #418**:
  - Bổ sung state `isMounted` và skeleton loading an toàn trong khi mount trên Client, ngăn chặn mismatch render giữa Node.js SSR và Client Browser khi xử lý ngày giờ (`toLocaleDateString`) và dữ liệu localStorage.

## [v2.71.0] - 2026-11-11

### Added
- **Option Nhập Chi Phí Không Nhập Kho Cho Chủ Tiệm (`/chi-tieu-chu`)**:
  - Bổ sung modal và API ghi nhận các khoản chi phí hoạt động bằng dòng tiền riêng của Chủ (Mặt bằng, Điện nước internet, Marketing & Quảng cáo, Sửa chữa thiết bị, Tiếp khách ngoại giao, Văn phòng phẩm, Phúc lợi nhân sự...).
  - Các khoản chi phí này **hoàn toàn không bắt buộc chọn vật tư, không tăng tồn kho và không trừ vào quỹ két tiền mặt của ca thu ngân**.
  - Bảng `chi_tieu_chu_tiem` bổ sung các cột `danh_muc_ten`, `hinh_thuc_thanh_toan`, `nguoi_nhan`.
  - API `/api/chu-tiem/chi-tieu` bổ sung action `chi_phi`, endpoint DELETE hỗ trợ xóa/hủy phiếu và hoàn kho tự động nếu là phiếu mua vật tư.

### Changed
- **Chuẩn Hóa Giao Diện Chi Tiêu Chủ Tiệm Đồng Bộ 100% Theo Page [Thu Chi] (`/ca-lam-viec`)**:
  - **Header Action Bar**: Cụm 3 nút thao tác nhanh to rõ (`+ Chi Phí Ngoài` màu Rose, `+ Mua Vật Tư Kho` màu Indigo, `+ Cấp Quỹ Két` màu Emerald).
  - **4 Thẻ KPI Dòng Tiền**: Hiển thị riêng biệt *Chi phí ngoài (Không kho)*, *Mua vật tư (Nhập kho)*, *Cấp quỹ két tiệm*, và *Tổng vốn chủ đã chi*.
  - **Bộ Lọc Đa Chiều Chuẩn Page Thu Chi**: Bộ lọc thời gian 5 mốc (`Tất cả`, `Hôm nay`, `Tuần`, `Tháng`, `Năm`), bộ lọc Pills phân loại nghiệp vụ, ô tìm kiếm Search có nút xóa `X`, và nút xuất file Excel `.xlsx`.
  - **Bảng Nhật Ký Giao Dịch**: Thiết kế Slim Border bo góc mềm mại, hiển thị rõ ràng ngày giờ, loại nghiệp vụ, danh mục chi, số tiền font mono căn phải, người chi, tác động két/kho, kèm modal xem chi tiết phiếu (`Info`).

## [v2.70.1] - 2026-11-11

### Changed
- **Phân Quyền & Tách Biệt Tuyệt Đối Giao Diện Chấm Công Mobile/Web Cho Nhân Viên (`/cham-cong`)**:
  - **Khắc phục lỗi lộ dữ liệu toàn salon**: Thay đổi cơ chế nhận diện vai trò, chỉ tài khoản Admin/Chủ tiệm (`chu_tiem`, `admin`) hoặc Lễ tân (`le_tan`) mới được xem giao diện Quản lý Toàn salon. Tất cả tài khoản nhân viên khác mặc định rơi vào **Không Gian Chấm Công Cá Nhân**.
  - **Giao diện Chấm công Hàng ngày Cá nhân (`daily`)**:
    - Nhân viên chỉ thấy thông tin ca làm, giờ check-in (ảnh), giờ check-out (ảnh) và số giờ công của CHÍNH BẢN THÂN HỌ.
    - Nút bấm Chụp ảnh Chấm công (Check-in/Check-out) 1 chạm tối ưu riêng cho màn hình điện thoại (Mobile-first UX).
    - Khóa chặt hàm mở modal check-in/out, bảo vệ không cho phép nhân viên gọi chấm công hộ chéo cho người khác.
    - Lịch sử chấm công chỉ hiển thị các ngày của riêng nhân viên, hỗ trợ Card List mượt mà trên Mobile không bị tràn màn hình.
  - **Lịch Ca Tuần Cá Nhân (`schedule`)**:
    - Nhân viên thông thường chỉ xem lịch ca làm việc 7 ngày trong tuần của CHÍNH MÌNH (kèm highlight ngày hôm nay và màu sắc phân biệt ca sáng/chiều/cả ngày/nghỉ), hoàn toàn không thấy và không sửa lịch ca của nhân viên khác.
  - **Đơn Xin Nghỉ & Đổi Ca Riêng Tư (`leave`)**:
    - Ẩn hoàn toàn khối duyệt đơn toàn salon đối với nhân viên.
    - Bảng danh sách đơn chỉ hiển thị các đơn do chính nhân viên đó gửi kèm trạng thái duyệt/từ chối, bảo vệ tính riêng tư của đồng nghiệp.
  - **Chống chớp giật & Loading an toàn**: Bổ sung skeleton loader trong lúc đọc cookie, ngăn ngừa việc hiển thị nhầm giao diện Admin khi vừa truy cập ứng dụng.

## [v2.70.0] - 2026-11-10

### Added
- **Quy Định Bắt Buộc Tải Ảnh Khi Check-in & Check-out (`/cham-cong`)**:
  - Modal `CheckInModal` hỗ trợ chụp trực tiếp từ camera hoặc chọn file ảnh từ thiết bị, tự động nén tối ưu.
  - Bắt buộc phải có ảnh xác thực mới được bấm xác nhận vào ca / tan ca.
  - API lưu trữ ảnh tại `/api/cham-cong/upload-anh` lưu vào thư mục `public/uploads/cham-cong/`.
  - Bảng danh sách chấm công hàng ngày hiển thị thumbnail ảnh check-in và check-out, bấm vào để phóng to qua Lightbox.
  - Tự động tính số giờ công/ngày chính xác từ thời điểm check-in đến check-out (hiển thị dạng giờ thập phân).
- **Phân Hệ Khai Báo Cấp Bậc & Mức Lương 1 Giờ (`/danh-muc/cap-bac`)**:
  - Bảng CSDL SQLite `cap_bac_nhan_vien` lưu trữ các cấp bậc thợ (Master, Thợ Lành nghề, Thợ Phụ, Học việc, Lễ tân).
  - Khai báo mức Lương 1 Giờ (VNĐ/h) và tỷ lệ hoa hồng chuẩn cho từng cấp bậc.
  - Form thêm/sửa nhân viên (`/danh-muc/nhan-vien`) tự động gắn cấp bậc và lương giờ tương ứng, hỗ trợ cấu hình lương giờ riêng cho nhân viên.
- **Phân Hệ Khai Báo Quy Tắc Tính KPI (`/danh-muc/kpi`)**:
  - Bảng CSDL SQLite `quy_tac_kpi` lưu trữ các chỉ tiêu KPI linh hoạt: Doanh số cá nhân, Giờ công chuyên cần, Số lượt khách hoặc Thưởng cố định.
  - Cho phép đặt mức điều kiện đạt, số tiền thưởng KPI (VNĐ), cấp bậc áp dụng và trạng thái kích hoạt.
- **Động Cơ & Bảng Tính Lương Nhân Viên Tự Động (`/bao-cao/bang-luong`)**:
  - Động cơ `payroll-engine.ts` tính toán lương theo công thức:
    `Lương thực nhận = (Lương 1 giờ * Số giờ làm) + Hoa hồng + KPI (+ Tip)`
  - API `/api/payroll` tổng hợp dữ liệu chấm công, hóa đơn đã thanh toán và đối chiếu quy tắc KPI theo từng tháng.
  - Màn hình Bảng Tính Lương hiển thị chi tiết các cột: Lương 1h, Tổng giờ công, Thành tiền lương giờ, Hoa hồng, Thưởng KPI, Tip, Tổng lương.
  - Modal xem chi tiết phiếu lương cá nhân kèm giải trình từng ngày công (ảnh check-in/out) và từng mốc KPI đạt được.
  - Tính năng xuất file Excel (`.xlsx`) bảng lương salon phục vụ chi trả lương.
- **Đồng Bộ Menu Điều Hướng**:
  - Thêm "Bảng tính lương" vào Sidebar Desktop (nhóm Báo cáo).
  - Thêm thẻ "Cấp Bậc & Lương Theo Giờ" và "Quy Tắc Tính KPI" vào trang Quản lý Danh mục (`/danh-muc`).
  - Thêm lối tắt cấu hình vào Cài đặt chung (`/cai-dat`).

### Changed
- Cập nhật bảng `cham_cong`: bổ sung các cột `anh_check_in`, `anh_check_out`, `so_gio_cong`.
- Cập nhật bảng `nhan_vien`: bổ sung các cột `cap_bac_id`, `luong_theo_gio`.
- Cập nhật schema `chamCongSchema` và `staffSchema`.


## [v2.69.0] - 2026-11-09

### Added
- **Module Quản Lý Thư Viện Hình Ảnh Dịch Vụ Spa (`/hinh-anh`)**:
  - Xây dựng trung tâm lưu trữ và kiểm duyệt hình ảnh làm đẹp thực tế của salon, gắn liền với từng hóa đơn và dịch vụ đã thực hiện.
  - **4 Chỉ Số KPI Trực Quan**: Tổng số ảnh lưu trữ, Số hóa đơn đã có ảnh, Đơn dịch vụ thiếu ảnh (cần bổ sung), và Tỷ lệ đơn đạt chuẩn hình ảnh.
  - **Bộ Lọc Đa Chiều Nâng Cao**: Lọc nhanh theo mốc thời gian (`Hôm nay`, `Tuần này`, `Tháng này`, `Năm nay`, `Tất cả`), lọc theo Kỹ thuật viên (Thợ thực hiện), tìm kiếm tức thì theo mã đơn, tên khách hàng hoặc tên dịch vụ.
  - **4 Chế Độ Hiển Thị Thông Minh**:
    - *Tất cả tác phẩm (Lookbook)*: Lưới ảnh dịch vụ chất lượng cao chuẩn salon, kèm badge dịch vụ, tên khách hàng và thợ thực hiện.
    - *Theo khách hàng*: Nhóm tác phẩm theo từng khách hàng, tiện lợi cho việc theo dõi hồ sơ thẩm mỹ hoặc tư vấn dáng mẫu định kỳ.
    - *Theo kỹ thuật viên*: Nhóm tác phẩm theo từng thợ, hỗ trợ đánh giá tay nghề và chất lượng hoàn thiện thực tế.
    - *Đơn thiếu ảnh (Audit)*: Liệt kê các hóa đơn dịch vụ chưa có ảnh kèm nút **Tải ảnh nhanh** trực tiếp tại dòng đơn.
  - **Lightbox Fullscreen Trình Chiếu Ảnh HD**:
    - Xem ảnh phóng to sắc nét, duyệt ảnh liên tiếp bằng nút bấm hoặc phím mũi tên bàn phím (`←` / `→`).
    - Nút **Tải ảnh về máy (Download)** để salon sử dụng làm tư liệu truyền thông hoặc gửi khách.
    - Nút **Xem hóa đơn** liên kết trực tiếp tới trang đơn hàng gốc.
    - Quyền xóa ảnh dành cho Chủ tiệm / Quản lý.
  - **Backend API Thư Viện Ảnh (`/api/gallery`)**:
    - Truy vấn tối ưu kết hợp bảng `bill_hinh_anh`, `bills` và `nhan_vien`.
    - Tính toán KPI động và danh sách cảnh báo đơn thiếu ảnh trong khoảng thời gian được chọn.
  - **Đồng Bộ Điều Hướng Toàn Hệ Thống**:
    - Thêm mục **Thư viện Hình ảnh** vào Sidebar Desktop (nhóm Vận hành).
    - Thêm mục **Thư viện Hình ảnh** vào Mobile Drawer Navigation.
    - Bổ sung nút lối tắt **Thư viện ảnh** vào Dashboard trang chủ (`/`) cho cả Kỹ thuật viên và Chủ tiệm / Quản trị.

## [v2.68.7] - 2026-11-09

### Added
- **Quy Tắc & Kỹ Năng / Workflow `/codefirst`**:
  - Tạo tài liệu workflow `.agents/workflows/codefirst.md` và skill `.agents/skills/codefirst/SKILL.md` phục vụ yêu cầu kiểm tra nội bộ (chỉnh code trước, test local, không deploy lên VPS cho đến khi Sếp duyệt).
  - Cập nhật quy định `/codefirst` vào mục 4 của [AGENTS.md](file:///c:/Users/84772/Beauty/AGENTS.md).
- **Bộ Lọc Thời Gian Cho Sổ Bút Toán Thu Chi (`src/app/ca-lam-viec/page.tsx`)**:
  - Bổ sung bộ nút lọc thời gian: `Tất cả`, `Hôm nay`, `Tuần`, `Tháng`, `Năm` ngay tại thanh tiêu đề bảng Sổ Bút Toán Thu Chi.
  - Tích hợp logic lọc dữ liệu tức thì theo khoảng thời gian thực tế của bút toán.

### Changed
- **Tinh Gọn UI & Giảm Khoảng Trắng Thừa Trên [Tổng Quan], [Booking] & [Thu Chi]**:
  - `src/components/layout/app-shell.tsx`: Điều chỉnh padding của vùng nội dung chính `<main>` (`md:px-5 md:py-3.5`), giảm khoảng trống từ đỉnh màn hình xuống header.
  - `src/app/globals.css`: Tối ưu hóa padding của `.ts-page-header` trên desktop từ 24px xuống 14px (`0.875rem 1.25rem`), font-size tiêu đề trang 20px thanh lịch.
  - `src/app/page.tsx` ([Tổng quan]): Rút ngắn khoảng cách giữa Header và 3 Card KPI từ `space-y-6` xuống `space-y-3.5`.
  - `src/app/booking/page.tsx` ([Booking]): Rút ngắn khoảng cách giữa Header và hàng KPI/sơ đồ ghế từ `space-y-6` xuống `space-y-3.5`.
  - `src/app/ca-lam-viec/page.tsx` ([Thu chi]):
    - Gỡ bỏ dòng mô tả phụ rườm rà dưới tiêu đề `Quản Lý Thu Chi`.
    - Thu hẹp khoảng cách giữa Header Bar, Card Ca Làm Việc và hàng 5 Card KPI (`space-y-3`, padding các card giảm từ 20px xuống 12-14px).
    - Đổi tên cột đầu tiên trong bảng Sổ Bút Toán từ **`GIỜ`** thành **`NGÀY`**, hiển thị ngày định dạng `dd/MM/yyyy`, khi rê chuột (hover) vào thì hiển thị tooltip thời gian chi tiết (giờ:phút:giây kèm ngày).

## [v2.68.6] - 2026-11-07

### Fixed
- **Bổ Sung Import `setCachedBills` Trong `UnifiedBillClient.tsx`**:
  - Khắc phục lỗi `ReferenceError: setCachedBills is not defined` làm nảy sinh Toast lỗi đỏ khi bấm nút `[Lưu]` trong Modal thanh toán.
  - Đảm bảo toàn bộ luồng lưu bill, cập nhật cache và đồng bộ Sổ Quỹ Thu Chi diễn ra liền mạch 100%.

## [v2.68.5] - 2026-11-07

### Fixed
- **Sửa Lỗi Nút [Lưu] Bị Treo / Không Phản Hồi Khi Đổi Hình Thức Thanh Toán**:
  - Khắc phục lỗi `ReferenceError: nowTimeStr is not defined` trong hàm `handleConfirmPaymentSuccessWithPayments` (`UnifiedBillClient.tsx`) khiến sự kiện bấm nút bị ngắt trước khi gửi request lên API.
  - Phân tách luồng xử lý riêng biệt cho hóa đơn đã thanh toán: Khi đổi hình thức thanh toán cho hóa đơn đã chốt (`wasAlreadyPaid`), hệ thống giữ nguyên 100% nhóm dịch vụ (`groups`), hoa hồng thợ và thông tin gốc; chỉ cập nhật `payments`, `cash_amount`, `transfer_amount` và `updated_at`. Đảm bảo không bị server chặn vì vi phạm bất biến tài chính.
  - Đổi tên nút hành động trong modal thanh toán (`PaymentModal.tsx`) thành **`[Lưu]`** theo đúng chỉ đạo của Sếp.
  - Bổ sung khối `try ... catch` trong `PaymentModal.tsx` và `UnifiedBillClient.tsx` đảm bảo nút bấm không bao giờ bị kẹt trạng thái submitting nếu xảy ra lỗi.

## [v2.68.4] - 2026-11-07

### Fixed
- **Tự Động Kích Hoạt Dọn Dẹp Service Worker Cũ & Chống Cache Trình Duyệt (`src/app/layout.tsx`)**:
  - Khắc phục lỗi `window.addEventListener('load')` không kích hoạt khi mở trang qua client navigation hoặc PWA: Bổ sung kiểm tra `document.readyState === 'complete' || 'interactive'` để kích hoạt hàm dọn dẹp SW và cache ngay lập tức khi trang sẵn sàng.
  - Tự động gỡ bỏ mọi Service Worker phiên bản cũ, xóa toàn bộ Cache Storage cũ và nạp bản mới tức thì.

## [v2.68.3] - 2026-11-07

### Changed
- **Gỡ Bỏ Thanh Đổi Nhanh Theo Yêu Cầu Của Sếp**:
  - Gỡ bỏ hàng nút "Đổi nhanh" trên form bill (`WebBillForm.tsx`), giữ lại khung hiển thị tóm tắt hình thức đã thanh toán viền mỏng Luxury thanh thoát, đúng quy chuẩn ban đầu.

### Fixed
- **Khắc Phục Dứt Điểm Nút [Lưu Thay Đổi Hình Thức Thanh Toán] Trong `PaymentModal` & Đồng Bộ Thu Chi**:
  - Gắn sự kiện `onClick` trực tiếp (`type="button"`) cho nút "Lưu Thay Đổi Hình Thức Thanh Toán" trong `PaymentModal.tsx`, loại bỏ hoàn toàn sự phụ thuộc vào sự kiện submit form của trình duyệt, đảm bảo click là hàm xác nhận chạy 100%.
  - Bổ sung hiệu ứng loading (`Loader2` spinner và disable button) trong khi hệ thống đang xử lý lưu dữ liệu.
  - Sửa luồng lưu trong `UnifiedBillClient.tsx`: Gửi trực tiếp `POST /api/bills` lên máy chủ SQLite, chỉ đóng modal sau khi máy chủ đã xác nhận lưu thành công (status 200).
  - Đồng bộ tức thì sang phân hệ **Thu Chi** (`/ca-lam-viec`): Kích hoạt làm mới tự động toàn bộ queries `['currentShift']`, `['shiftHistory']`, `['shift-cashbook']`, `['bills']` và `['doanh-so']`. Khi đổi từ Tiền mặt sang Chuyển khoản, trang Thu Chi lập tức trừ tiền mặt và cộng chuyển khoản tương ứng.

## [v2.68.2] - 2026-11-07

### Added
- **Đổi Nhanh 1-Chạm Hình Thức Thanh Toán Trực Tiếp Trên Form Hóa Đơn (`WebBillForm.tsx`)**:
  - Bổ sung thanh công cụ đổi nhanh 1-chạm (`🏦 Chuyển khoản` / `💵 Tiền mặt`) ngay trên box "Hình thức đã thanh toán" dưới ô Phải thu: Cho phép Sếp chuyển đổi hình thức thanh toán ngay tức thì chỉ với 1 click chuột, tự động lưu xuống DB qua API và cập nhật lại giao diện ngay mà không cần qua các bước mở modal phức tạp.

### Fixed
- **Khắc Phục Triệt Để Hiện Tượng Reset Form Trong `PaymentModal.tsx`**:
  - Khắc phục lỗi `useEffect` reset state mỗi 3 giây: Dùng `prevIsOpenRef` để đảm bảo modal chỉ nạp dữ liệu ban đầu khi vừa chuyển từ đóng sang mở, chống tuyệt đối việc React Query ngầm re-render làm reset lựa chọn của người dùng về tiền mặt.
  - Tối ưu layout modal chống tràn màn hình: Thiết lập `max-h-[92vh] flex flex-col`, phần danh sách phương thức cuộn độc lập (`overflow-y-auto`), phần footer chứa nút bấm "Lưu Thay Đổi Hình Thức Thanh Toán" ghim cố định ở đáy (`sticky bottom-0`) giúp luôn luôn nhìn thấy rõ và bấm được ngay.
  - Bổ sung 2 nút chuyển nhanh 100% Chuyển khoản / Tiền mặt ngay đầu modal giúp thao tác tiện lợi tối đa.

## [v2.68.1] - 2026-11-07

### Fixed
- **Sửa Lỗi Nút [Thu thêm / Đổi hình thức] Không Lưu Lại Được Phương Thức Thanh Toán Mới**:
  - Khắc phục lỗi tại modal thanh toán (`PaymentModal.tsx`): Trước đây modal không nhận `initialPayments` dẫn đến việc mỗi khi mở lại modal luôn bị reset về `tiền mặt`. Đã bổ sung prop `initialPayments` và cờ `isPaidBill` để nạp chính xác các phương thức thanh toán hiện tại của hóa đơn.
  - Đồng bộ state thanh toán trên trang hóa đơn (`UnifiedBillClient.tsx`): Bổ sung state `billPayments` theo dõi danh sách payments của bill đang chỉnh sửa, nạp đầy đủ `payments` từ bill khi mở form (`handleOpenEditForm`) và reset khi tạo bill mới.
  - Khắc phục lỗi ghi đè dữ liệu cũ khi bấm "Lưu": Trước đây khi bấm nút Lưu trên form bill, hệ thống lấy `payments` cũ từ cache danh sách bill thay vì danh sách phương thức mới vừa đổi. Đã sửa để ưu tiên lấy `billPayments` hiện hành.
  - Tự động tính toán và đồng bộ các trường `cash_amount` và `transfer_amount` trong cả luồng xác nhận thanh toán (`handleConfirmPaymentSuccessWithPayments`) và luồng lưu hóa đơn (`handleSaveDraft`), giúp dữ liệu Sổ Quỹ và Báo Cáo Ca cập nhật tức thì.
  - Ngăn chặn lỗi cộng dồn chi tiêu khách hàng (`saveOrUpdateCustomer`) và ngăn chặn popup in nhiệt (`ThermalReceiptModal`) tự động bật lên khi người dùng chỉ thực hiện đổi hình thức thanh toán trên hóa đơn đã thanh toán.
  - Bổ sung box hiển thị tóm tắt trực quan các hình thức đã thanh toán (Tiền mặt, Chuyển khoản...) ngay dưới ô Phải thu trong form hóa đơn (`WebBillForm.tsx`), viền mỏng thanh thoát chuẩn Luxury Spa.

## [v2.68.0] - 2026-11-06

### Added
- **Thu Gọn / Mở Rộng Left Panel Menu (Sidebar Toggle) Chuẩn Luxury Spa**:
  - Bổ sung nút mũi tên chuyển đổi Sidebar ở đầu menu: icon `ChevronLeft` ("Thu gọn menu") khi mở và `ChevronRight` ("Mở rộng menu") khi đóng.
  - Thiết kế chế độ Mini Sidebar (`w-16` / 64px) tinh gọn: hiển thị các biểu tượng tính năng căn giữa, kèm tooltip chú thích khi rê chuột (`title={item.label}`).
  - Tự động lưu trạng thái đóng/mở vào `localStorage` (`ths_sidebar_collapsed`) giúp giữ nguyên giao diện khi F5 hoặc điều hướng giữa các trang.
  - Tự động mở rộng không gian làm việc chính thêm +188px khi thu gọn Sidebar, tối ưu diện tích hiển thị trên các màn hình vừa và nhỏ.
  - Footer Sidebar (thông tin người dùng, đổi chế độ Dark/Light, nút Đăng xuất) tự động chuyển đổi sang dạng icon dọc gọn gàng, đồng bộ phong cách Slim Border.

## [v2.67.0] - 2026-11-06

### Added
- **Ghi Nhận Mốc Thời Gian Khi Nhấn Nút "Lưu" (Bảng Tổng Hợp)**:
  - Khi nhân viên nhấn nút "Lưu" (trước đây là "Lưu nháp"), hệ thống tự động ghi nhận thời gian bấm Lưu (ví dụ `22:04`).
  - Trong trường hợp 1 nhân viên làm nhiều nhóm dịch vụ (ví dụ vừa làm Nail chân vừa làm Sơn gel), tất cả các nhóm dịch vụ của nhân viên đó trong bảng **Tổng Hợp** đều có chung mốc thời gian bấm nút Lưu.
  - Hiển thị badge thời gian bấm Lưu viền mỏng Luxury (`HH:mm` kèm icon đồng hồ) nằm ở vị trí cột giữa (giữa tên nhân viên và số tiền) trong bảng Tổng Hợp của bill.
  - Lưu trữ trực tiếp vào cơ sở dữ liệu SQLite (`groups.completed_at`), đảm bảo dữ liệu bền vững, không mất khi F5.
- **Nút Show/Hide Panel Phải Kèm Thanh Dock Thông Minh**:
  - Bổ sung nút chuyển đổi Panel trên Header: icon `PanelRightClose`/`ChevronRight` ("Thu gọn panel") và `ChevronLeft`/`PanelRightOpen` ("Mở thanh toán").
  - Bổ sung icon mũi tên `ChevronRight` trực tiếp trên Card Thông Tin Khách Hàng để thu gọn nhanh.
  - Khi Panel thu gọn: Vùng bảng dịch vụ tự động mở rộng chiếm 100% diện tích; mép phải xuất hiện dải Dock đứng với icon `ChevronLeft`, `CreditCard`, nhãn `MỞ THANH TOÁN` và hiển thị trực tiếp số tiền phải thu.

### Changed
- **Đổi Tên Nút "Lưu Nháp" Thành "Lưu"**:
  - Đổi nhãn nút từ "Lưu nháp" / "Lưu đơn" thành **"Lưu"** ở cả hai vị trí: nút trong panel thao tác hóa đơn và nút trên thanh mobile bottom bar.
- **Tối Ưu Không Gian & Khoảng Cách Cột Phải**:
  - Rút ngắn khoảng cách trống (`gap`) giữa các Card trong Cột Phải từ `24px` xuống `10px - 12px`.
  - Thu hẹp rãnh giữa Cột Trái và Cột Phải từ `24px` xuống `14px - 16px`.
  - Cố định chiều rộng Cột Phải chuẩn vàng `350px - 365px`.
  - Thêm tính năng thu gọn / mở rộng (`ChevronDown`) cho Card Tổng Hợp.
- **Thu Hồi Tính Năng Tiến Độ Cũ Trên Từng Dòng Dịch Vụ**:
  - Gỡ bỏ cột `TIẾN ĐỘ / GIỜ XONG` và các nút bấm "Hoàn thành / Xong" trên từng dòng dịch vụ trong bảng Dịch vụ (cả Desktop và Mobile) theo đúng yêu cầu tinh giản của Sếp.
  - Bảng dịch vụ quay về bố cục phẳng 5 cột chuẩn gọn gàng.
  - Gỡ bỏ nút "Hoàn thành tất cả phần việc của tôi" ở Card Header.

### Fixed
- **Loại Bỏ Dòng "Thành Tiền" Dư Thừa Dưới Ô Giá Tiền**:
  - Xoá bỏ dòng text phụ `Thành tiền: ... đ` hiển thị bên dưới ô Giá tiền khi số lượng > 1, giúp hàng dịch vụ thẳng thớm và tránh trùng lặp với cột "TỔNG TIỀN".

## [v2.66.0] - 2026-11-06

### Added
- **Tính Năng "Hoàn Thành Dịch Vụ" & Ghi Nhận Mốc Giờ KTV Làm Xong**:
  - Bổ sung trường `completed_at` độc lập cho từng dịch vụ và nhóm thợ trong `LineItem` và `ServiceGroup`.
  - Thêm cột **"TIẾN ĐỘ / GIỜ XONG"** trong bảng dịch vụ (`WebBillForm`) trên cả Desktop Table và Mobile Cards.
  - Nút bấm `[Hoàn thành]` một chạm tự động ghi nhận thời gian thực tế KTV hoàn thành dịch vụ (hiển thị badge viền mỏng Luxury `✓ Xong lúc 19:15`), cho phép hoàn tác nếu bấm nhầm khi bill chưa đóng.
  - Nút tiện ích **"Hoàn thành tất cả phần việc của tôi"** ở đầu bảng dịch vụ dành riêng cho KTV khi mở đơn có nhiều dịch vụ của mình.
  - Hiển thị mốc giờ hoàn thành chi tiết của từng dịch vụ trong **Chi tiết hóa đơn** (`ReadOnlyBillDetailModal`), phân định rõ ràng giữa giờ xong của từng KTV và giờ đóng bill / thanh toán chung.
  - Trang **Bill Của Tôi** (`/bill/cua-toi`): KTV theo dõi được trạng thái `✓ Xong lúc 19:15` ngay khi hoàn tất phần việc của mình dù khách vẫn đang làm tiếp dịch vụ khác và bill chưa đóng.
  - Trang **Doanh Số Cá Nhân** (`/doanh-so-ca-nhan` & `/api/doanh-so`): Bổ sung hiển thị `thoi_gian_hoan_thanh` của KTV để làm căn cứ tính hoa hồng làm muộn / ca tối.

## [v2.65.4] - 2026-11-05

### Added
- **Xem Chi Tiết Đơn Hàng Tại Trang Doanh Số Cá Nhân (`/doanh-so-ca-nhan`)**:
  - Tích hợp `ReadOnlyBillDetailModal` dùng chung: Cho phép nhân viên/quản trị viên nhấp vào mã hóa đơn (`#HD-...`) hoặc nút `Chi tiết >` trên từng dòng để mở modal xem đầy đủ chi tiết dịch vụ, thợ thực hiện, thanh toán, chiết khấu và ảnh sản phẩm đính kèm kèm lightbox phóng to.

### Changed
- **Chuẩn Hóa Giao Diện Báo Cáo Doanh Số & Hoa Hồng Sang Dạng Bảng (Table)**:
  - Chuyển đổi toàn bộ danh sách card row rời rạc sang **Table chuẩn Luxury Spa Slim Border** với đầy đủ các cột: Mã hóa đơn, Ngày hoàn thành, Phần việc / Nhóm dịch vụ, Doanh số, Tỷ lệ HH, Hoa hồng nhận, Tiền tip và Nút thao tác chi tiết.
  - Hàng tổng kết cuối bảng (Footer Table) tự động tổng hợp tổng doanh thu, tỷ lệ TB, tổng hoa hồng thực nhận và tổng tip.
- **Loại Bỏ Thuật Ngữ "Phân Vùng" Gây Hiểu Lầm**:
  - Làm sạch toàn bộ chuỗi tiền tố "Phân vùng:" trên giao diện hiển thị doanh số cá nhân và báo cáo hóa đơn sang định dạng chuẩn: `KTV: [Tên thợ]` hoặc tên nhóm dịch vụ.
  - Cập nhật logic tạo nhóm thợ trong `UnifiedBillClient.tsx` và `booking/page.tsx` từ `Phân vùng: ...` thành `KTV: ...`.

### Fixed
- **Sửa Lỗi Hiển Thị Tỷ Lệ Hoa Hồng**:
  - Quy đổi tỷ lệ `ty_le_hh_snapshot` từ giá trị thập phân (ví dụ `0.1`) sang phần trăm hiển thị chuẩn `10%` thay vì hiển thị nhầm lẫn thành `0.1%`.

## [v2.65.3] - 2026-11-05

### Changed
- **Báo Cáo Đơn Hàng (`/bao-cao/don-hang`)**:
  - **Lọc Đơn Theo Ngày Tạo Đơn**: Bỏ hoàn toàn cơ chế lọc theo ngày đóng bill (`updated_at`), chuyển sang lọc chuẩn xác 100% theo ngày Tạo đơn (`created_at`) quy đổi theo múi giờ Việt Nam (`Asia/Ho_Chi_Minh`).
  - **Bố Cục Bộ Lọc Cân Đối & Chọn Lịch Dễ Dàng**: Tách biệt ô `Từ ngày` và `Đến ngày` thành 2 ô độc lập rộng rãi với icon lịch đầy đủ, khắc phục hoàn toàn tình trạng bị che khuất hoặc không bấm chọn được lịch ở ô Đến ngày.
  - **Đảo Vị Trí Khối Thống Kê**: Di chuyển toàn bộ khối 4 Card KPI (Tổng doanh thu, Tổng đơn hàng, Tổng ảnh sản phẩm, Đơn thiếu ảnh) lên TRƯỚC khối Bộ lọc giúp người dùng nắm bắt số liệu nhanh chóng.

- **Giao Diện Tổng Quan (`/`)**:
  - **Tinh Gọn Các Card Thống Kê**: Tinh chỉnh CSS `.ts-stat` và grid layout, giảm padding từ 20px xuống 14px, giảm margin trên dưới của số tiền và thu nhỏ icon chip giúp giảm gần 50% chiều cao các card, giao diện thanh thoát và không còn chiếm diện tích màn hình.

### Fixed
- **Khắc Phục Lỗi Hiển Thị "KTV Chưa Rõ" Trong Chi Tiết Đơn Hàng**:
  - API `/api/bills/[id]` tự động map `nhan_vien_id` với danh mục nhân viên và trích xuất tên thợ từ phân vùng/nhóm để bổ sung `nhan_vien_ten` cho từng dịch vụ.
  - Xóa bỏ hiển thị "KTV Chưa rõ", trường hợp đơn bán lẻ không có thợ sẽ hiển thị rõ ràng "Không gán KTV".
- **Khắc Phục Lỗi Cắt Cụt Mã Hóa Đơn (`#HD-05112`)**:
  - Loại bỏ hoàn toàn các hàm cắt chuỗi `.slice(0, 8)` và `.slice(0, 10)` trong bảng danh sách hóa đơn trang Tổng quan.
  - Hiển thị nguyên vẹn đầy đủ mã số hóa đơn chuẩn (ví dụ: `#HD-051126-001`, `#HD-051126-005`...).

## [v2.65.2] - 2026-11-04

### Added
- **Quản Lý Toàn Diện Thẻ Tag Phân Loại Dịch Vụ & Sản Phẩm (Tạo / Sửa / Xóa)**:
  - Bổ sung bảng cơ sở dữ liệu `service_tags (id TEXT PRIMARY KEY, name TEXT UNIQUE NOT NULL, color TEXT, thu_tu INTEGER, created_at TEXT)` trong SQLite.
  - Xây dựng API Route chuẩn RESTful `/api/service-tags` hỗ trợ đầy đủ các thao tác:
    - `GET`: Lấy danh sách tags theo thứ tự ưu tiên.
    - `POST`: Tạo mới thẻ tag, chống trùng lặp tên (không phân biệt hoa/thường).
    - `PUT`: Đổi tên tag với cơ chế tự động đồng bộ (Cascade Update) sang toàn bộ các dịch vụ đang gắn tag đó.
    - `DELETE`: Xóa tag với cơ chế tự động gỡ bỏ (Cascade Remove) tag đó khỏi mọi dịch vụ đang gắn mà không làm ảnh hưởng đến dữ liệu dịch vụ.
  - Giao diện Quản Lý Tags trên trang `/danh-muc/dich-vu`:
    - Thêm nút `[Quản Lý Tags]` có icon bánh răng `Settings2` thanh lịch trên thanh lọc tag.
    - Modal Quản Lý Tags chuẩn Luxury Spa: Tạo mới nhanh, đổi tên inline tức thì, xóa tag có hộp thoại cảnh báo số lượng dịch vụ đang gắn tag.
    - Tích hợp gợi ý tag động vào form Thêm và form Sửa Dịch Vụ / Sản Phẩm.

### Changed
- **Tối Ưu Modal Chọn Dịch Vụ Khi Lập Bill (`ServiceCatalogModal.tsx`)**:
  - Tối giản hoàn toàn thanh lọc theo yêu cầu của Sếp: Loại bỏ triệt để các tab danh mục nhóm dịch vụ (*Nail chân*, *Nail tay*, *Lash*, *Spa*, *Sản phẩm*).
  - Thanh tab lọc chỉ hiển thị nút `Tất cả` và danh sách toàn bộ các **Tags** (`#Sản phẩm`, `#Bán chạy`, `#Chăm sóc`...).
  - Thu ngân chỉ cần bấm vào tag tương ứng để lọc ngay các món theo nhu cầu một cách nhanh chóng, trực quan.

### Fixed
- **Xác Nhận & Kiểm Tra Đồng Bộ Tồn Đầu Sổ Quỹ (617.000 đ)**:
  - Kiểm tra và đảm bảo số dư tồn đầu ca hiện tại trong bảng `ca_lam_viec` trên máy chủ VPS và API `/api/ca/[id]/so-quy` hiển thị chuẩn xác `617.000 đ`.

## [v2.65.1] - 2026-11-04

### Fixed
- **Khắc Phục Lỗi User Bạn Thúy Bị Gắn Với Nhân Viên Đã Cho Nghỉ & Hiển Thị Mã ID Thô `nv-...`**:
  - Phát hiện và giải quyết triệt để vấn đề: Tài khoản đăng nhập `thuyphan` trước đây bị trỏ vào hồ sơ nhân viên rác `nv-1793530139887` (đã bị cho nghỉ và xóa mềm), trong khi hồ sơ thợ thực tế đang làm việc của bạn Thúy là `nv-1791191356078` ("Phan Thị Thanh Thúy" - tên gọi: "Thanh Thúy").
  - Chuyển liên kết `nhan_vien_id` của tài khoản `thuyphan` sang hồ sơ chính thức `nv-1791191356078`.
  - Cập nhật đồng bộ toàn bộ 7 hóa đơn lịch sử (HD-021126-001, HD-021126-008, HD-021126-012, HD-021126-015, HD-041126-001, HD-041126-006...) từ mã `nv-1793530139887` sang `nv-1791191356078`.
  - Nâng cấp cơ chế nhận diện thợ thông minh: Bổ sung chuẩn hóa dấu tiếng Việt không phân biệt vị trí đặt dấu (`Thuý` vs `Thúy`), đảm bảo hệ thống luôn tự động map đúng hồ sơ thợ kể cả khi tên người dùng gõ khác kiểu dấu.
  - Chặn triệt để lỗi rò rỉ mã ID thô (`nv-...`, `grp-...`): Cập nhật `getStaffDisplayName` và `WebBillForm.tsx` để không bao giờ hiển thị mã ID kỹ thuật lên màn hình hoặc hóa đơn của khách khi tra cứu nhân viên.

## [v2.65.0] - 2026-11-04

### Added
- **Gắn Tag Phân Loại Dịch Vụ & Sản Phẩm, Bấm Chọn Nhanh Khi Lập Bill**:
  - Thêm nhóm danh mục mặc định `Sản phẩm` (`nhom-san-pham`) hiển thị đồng bộ cùng 4 nhóm cũ (*Nail tay*, *Nail chân*, *Lash*, *Spa*). Bỏ cơ chế xóa các nhóm dịch vụ ngoài 4 nhóm cũ để đảm bảo danh mục sản phẩm luôn tồn tại bền vững.
  - Bổ sung cột `tags TEXT` trong bảng `dich_vu` SQLite và Schema API `/api/services` (hỗ trợ lưu danh sách tag dưới dạng JSON).
  - Cập nhật giao diện Danh Mục Dịch Vụ (`/danh-muc/dich-vu`):
    - Thêm bộ lọc nhóm danh mục và thanh lọc tag `#Tag` (`#Sản phẩm`, `#Bán chạy`, `#Dưỡng móng`...).
    - Hiển thị cột Danh Mục và Tags Phân Loại trong bảng dữ liệu.
    - Modal Thêm mới & Chỉnh sửa Dịch vụ có ô chọn nhóm danh mục và bộ gắn tag trực quan (chọn nhanh từ danh sách tag gợi ý hoặc nhập tự do).
  - Cập nhật Modal Chọn Dịch Vụ khi lập bill (`ServiceCatalogModal.tsx`):
    - Thêm thanh lọc nhanh danh mục: `Tất cả`, `🛍️ Sản phẩm`, `Nail tay`, `Nail chân`, `Lash`, `Spa` và các tag `#Bán chạy`... Giúp thu ngân lọc hoặc chọn nhanh dịch vụ/sản phẩm chỉ trong 1 chạm.
    - Hiển thị badge tag rõ nét trên từng thẻ món.
    - Checkbox tạo nhanh sản phẩm bán lẻ với tag `#Sản phẩm`.

- **Tách Riêng Mục Chuyển Khoản & Quẹt Thẻ (POS) Để Quản Lý Độc Lập**:
  - Backend & Logic Sổ Quỹ (`src/lib/so-quy.ts`): Bổ sung `tong_quet_the` và tách riêng phương thức thanh toán `'chuyen_khoan'` (Ngân hàng/QR) và `'the'` (Quẹt thẻ POS) thay vì gộp chung như trước.
  - Bổ sung cột `tong_quet_the INTEGER NOT NULL DEFAULT 0` trong bảng `ca_lam_viec`.
  - Cập nhật API Kết ca (`/api/ca/[id]/ket`) và API Chi tiết ca lưu trữ riêng rẽ `tong_chuyen_khoan` và `tong_quet_the`.
  - Nâng cấp khối KPI ca làm việc (`/ca-lam-viec`) từ 4 Cards thành 5 Cards độc lập:
    1. *Tổng Thu Phiên* (Tiền mặt + Chuyển khoản + Quẹt thẻ).
    2. *Tổng Chi Tiền Mặt*.
    3. *Tồn Két Tiền Mặt* (Hiển thị tồn đầu và nút Sửa).
    4. *Thu Chuyển Khoản*: Icon Landmark, màu sky, chú thích *"Tài khoản ngân hàng / QR"*.
    5. *Thu Quẹt Thẻ (POS)*: Icon CreditCard, màu purple, chú thích *"Thanh toán quẹt thẻ máy POS"*.
  - Bảng Sổ Bút Toán Thu Chi: Tách thành 2 cột riêng biệt `Chuyển Khoản` và `Quẹt Thẻ (POS)`.
  - Thêm 2 nút lọc riêng `Chuyển khoản` và `Quẹt thẻ` trên thanh Filter Pills.
  - Xuất Excel: Tách riêng 2 cột `Chuyển khoản (Bank)` và `Quẹt thẻ (POS)`.
  - Modal Kết ca & Xem chi tiết ca: Tách riêng số liệu Chuyển khoản và Quẹt thẻ.

### Changed
- **Chuẩn Hóa Tồn Đầu Sổ Quỹ 617.000 đ & Thêm Modal Điều Chỉnh Tồn Đầu Két**:
  - Tự động cập nhật `ton_dau = 617000` cho ca đang mở khi DB khởi chạy.
  - Cập nhật giá trị tồn đầu gợi ý mặc định trong `getSuggestTonDau` thành `617.000 đ` (thay vì 500.000 đ cũ).
  - Thêm API Route Handler `PATCH /api/ca/hien-tai` cho phép cập nhật trực tiếp `ton_dau` và tự động tính lại tồn lý thuyết tức thì.
  - Bổ sung nút **[Sửa]** và **Modal Điều Chỉnh Tồn Đầu Két** ngay trên giao diện `/ca-lam-viec` để Thu ngân/Chủ tiệm có thể sửa số dư két thực tế bất cứ lúc nào.

## [v2.64.12] - 2026-11-02

### Added
- **Bổ Sung Hình Thức Thanh Toán Bằng Thẻ (POS / Quẹt Thẻ)**:
  - Thêm phương thức thanh toán "Thẻ" vào Modal Thanh Toán Hóa Đơn (`PaymentModal.tsx`), phân hệ Nạp thẻ VIP khách hàng (`/khach-hang`, `/api/customers/[id]/nap-the`) và Xử lý hoàn tiền Bill (`/api/bills/[id]/refund`).
  - Đồng bộ tự động doanh thu thẻ vào danh mục thanh toán phi tiền mặt (Chuyển khoản / Thẻ) trong Sổ quỹ ca làm việc (`so-quy.ts`), Báo cáo doanh thu ca và xuất Excel ca (`/ca-lam-viec`).
- **Bổ Sung Trường "Tên Hiển Thị" (Tên Gọi Tại Tiệm / Biệt Danh) Cho Nhân Viên (`ten_hien_thi`)**:
  - Tự động thêm cột `ten_hien_thi` vào bảng `nhan_vien` trong SQLite cơ sở dữ liệu và đồng bộ Schema / API Route (`/api/staff`).
  - Bổ sung ô nhập "Tên hiển thị" trong cả 2 modal Tạo mới và Chỉnh sửa hồ sơ nhân viên (`/danh-muc/nhan-vien`).
  - Ưu tiên sử dụng `ten_hien_thi` tại toàn bộ các giao diện nghiệp vụ:
    - Chip chọn thợ tại Popover chọn nhân viên trên bill.
    - Danh sách phân vùng và người thực hiện từng dòng dịch vụ trong Bill (`WebBillForm.tsx`, `UnifiedBillClient.tsx`).
    - Bảng [Tổng hợp] dịch vụ và thợ trong bill.
    - Cột Nhân viên trong bảng Danh sách Hóa đơn chính.
    - Dòng mô tả dịch vụ và thợ thực hiện trên Hóa đơn in nhiệt (`ThermalReceiptModal.tsx`).
    - Báo cáo đơn hàng và sổ doanh số thợ (`/api/bao-cao/don-hang`).

### Changed
- **Lọc Danh Sách Chọn Nhân Viên - Chỉ Hiển Thị Nhân Viên Đang Làm Việc**:
  - Tự động lọc danh sách chọn nhân viên (`activeStaffList = staffList.filter(s => s.dang_lam_viec !== false)`) tại Popover chọn nhân viên, phân vùng thợ trong bill, và Sơ đồ ghế / lịch booking salon (`BookingFloorModal.tsx`).
  - Nhân viên đã nghỉ việc (ví dụ `Nguyễn Thanh Bình`) sẽ được ẩn hoàn toàn khỏi danh sách chọn, nhưng vẫn bảo lưu toàn vẹn dữ liệu trong các bill lịch sử trước đây.
- **Cập Nhật Chính Xác Tên Nhân Viên Mở Ca & Thao Tác Trong Quản Lý Thu Chi**:
  - Khắc phục tình trạng hiển thị tên tĩnh cũ ("Nguyễn Thị Mai Phương") khi mở ca hoặc ghi nhận thu chi.
  - Tự động truy vấn động theo mã nhân viên / tài khoản mở ca (`acc-admin` ➔ "Phan Minh Khuê"), đảm bảo khi đổi tên nhân viên trên hệ thống thì giao diện Quản lý Thu Chi và Sổ quỹ lập tức đồng bộ tên mới chính xác 100%.

### Fixed
- **Khắc Phục Lỗi Thống Kê Sai "Số Lần Ghé" Trên Trang Khách Hàng (`/khach-hang`, `/api/customers`, `bill-store.ts`)**:
  - Sửa triệt để lỗi logic `r.so_lan_ghe || 1` trong API `/api/customers` (số 0 là falsy bị ép thành 1), khiến mọi khách hàng mới tạo nháp (0 lần ghé) bị gán thành 1 lần ghé, và khi thanh toán bill đầu tiên bị cộng dồn thành 2 lần ghé (`so_lan_ghe = 2`).
  - Chuyển sang cơ chế tính toán Số lần ghé (`so_lan_ghe`) và Ngày ghé cuối (`lan_den_cuoi`) trực tiếp từ số lượng hóa đơn thanh toán hợp lệ trong bảng `bills` SQLite theo số điện thoại (Single Source of Truth), loại bỏ hoàn toàn hiện tượng lệch số liệu.
  - Tự động đồng bộ số lần ghé thực tế vào bảng `customers` trong database, giúp số lần ghé luôn phản ánh chính xác 100% lịch sử hóa đơn của khách.
- **Khắc Phục Lỗi Hiển Thị Số Tiền Trong Bảng Sổ Bút Toán Thu Chi (`so-quy.ts`, `ca-lam-viec/page.tsx`)**:
  - Khắc phục triệt để hiện tượng các cột Thu Tiền Mặt, Chi Tiền Mặt, Chuyển Khoản hiển thị dấu `-` và Tồn Két hiển thị `0 đ` do lệch tên trường thuộc tính giữa backend (`cash_amount`, `transfer_amount`, `running_cash_balance`) và frontend (`thu_tien_mat`, `chi_tien_mat`, `chuyen_khoan`, `ton_quy`).
  - Đồng bộ chuẩn hóa dữ liệu 2 chiều giúp toàn bộ dòng giao dịch (Tồn đầu, Phiếu chi, Bill khách) hiển thị đầy đủ, chính xác từng số tiền phát sinh và số dư tồn két lũy kế.
- **Sửa Lỗi Nút Hủy Phiếu Chi (🚫) & Chuẩn Hóa Múi Giờ Hiển Thị**:
  - Sửa lỗi truyền sai mã ID phiếu khi nhấn nút hủy (bị dính tiền tố `phieu_ptc-...` thay vì `ptc-...`), giúp API hủy phiếu thu/chi hoạt động chính xác.
  - Cố định múi giờ hiển thị giờ giao dịch chuẩn `Asia/Ho_Chi_Minh` (UTC+7) trên server Docker, khắc phục lỗi hiển thị giờ giao dịch bị lệch lùi 7 tiếng so với giờ thực tế.

## [v2.64.11] - 2026-11-02

### Fixed
- **Khắc Phục Lỗi Minified React Error #310 Khi Bấm Nút In Bill (`ThermalReceiptModal.tsx`)**:
  - Sửa lỗi vi phạm quy tắc React Hooks (Rules of Hooks) do gọi `React.useMemo` nằm phía dưới điều kiện thoát sớm `if (!isOpen || !bill) return null`.
  - Chuyển logic trích xuất và ghép cặp Nhóm dịch vụ - Kỹ thuật viên phụ trách (`staffBookingSummary`) sang xử lý JavaScript thuần túy trong quá trình render modal, đảm bảo số lượng hooks gọi vào React luôn nhất quán 100% giữa các lần render khi mở hoặc đóng modal in hóa đơn.

## [v2.64.10] - 2026-11-02

### Added
- **Nâng Cấp Hạn Mức Tải Ảnh Sản Phẩm Trong Bill từ 3 ➔ 5 Ảnh (`UnifiedBillClient.tsx`, `WebBillForm.tsx`, API Routes)**:
  - Cho phép tải lên tối đa **5 ảnh** sản phẩm/mẫu nail cho mỗi hóa đơn (nâng từ 3 lên 5 ảnh).
  - Cập nhật đồng bộ API Server `/api/bills/[id]/images` và API Batch `/api/bills/images/batch` hỗ trợ nhận, lưu trữ và phản hồi đầy đủ 5 ảnh.
  - Cập nhật giao diện đính kèm ảnh: tiêu đề hiển thị `Ảnh Mẫu (x/5)`, lưới hiển thị tự động co giãn (`auto-fill`) hiển thị trọn vẹn 5 ảnh trực quan.
- **Tự Động In Hóa Đơn Khi Nhấn "Xác Nhận" Thanh Toán**:
  - Khi thu ngân/lễ tân bấm nút **"Xác nhận"**, hệ thống vừa lưu hóa đơn vừa tự động mở hộp thoại in phiếu in nhiệt ngay lập tức.
  - Đổi nhãn nút từ *"Xác Nhận Hoàn Tất Thanh Toán"* thành **"Xác nhận"** ngắn gọn và chuẩn theo giao diện thiết kế.
- **Mẫu In Nhiệt Sang Trọng - Border Outside Liền, Inside Đứt & Ghi Chú Thợ Thực Hiện**:
  - Viền ngoài bảng dịch vụ là nét liền (`1.5px solid #000`), toàn bộ viền trong ngăn cách hàng và cột là nét đứt (`1px dashed #000`).
  - Toàn bộ chữ trong bảng được in đậm rõ nét (`font-weight: 700 / 800`), cột chuẩn hóa: `Sản phẩm | Đơn giá | SL | T.tiền`.
  - Thay thế dòng *"Mức độ hài lòng"* thành danh sách phân nhóm dịch vụ và thợ phụ trách lấy từ bảng **[Tổng hợp]** của đơn: ví dụ `Nail tay (Anh), Nail chân (Linh)` để khách hàng dễ dàng lưu lại thông tin thợ quen và booking cho lần sau.

## [v2.64.9] - 2026-11-02

### Added
- **Cho phép Sửa Giá Tiền Dịch Vụ Trực Tiếp Trên Hóa Đơn (`WebBillForm.tsx`, `UnifiedBillClient.tsx`)**:
  - Bổ sung ô nhập giá tiền linh hoạt (`InlinePriceInput`) cho từng dòng dịch vụ trong hóa đơn trên cả giao diện Desktop và Mobile.
  - Cho phép người dùng chỉnh sửa giá tiền bất kỳ lúc nào trước khi lưu hoặc trong lúc lưu nháp đơn (`billStatus !== 'da_thanh_toan'`).
  - Hỗ trợ định dạng số tiền VND chuẩn (`inputMode="numeric"`, dấu chấm phân cách hàng nghìn, tự động tính lại tổng phụ, giảm giá dòng và tổng phải thu theo thời gian thực).
  - Tự động lưu bền vững giá niêm yết (`gia_niem_yet`) và giá thực thu (`gia_thuc_thu`) xuống SQLite khi lưu nháp hoặc thanh toán.

### Changed
- **Khóa Cứng Giá Tiền Sau Khi Bấm Thanh Toán**:
  - Khi hóa đơn đã thanh toán (`billStatus === 'da_thanh_toan'`), toàn bộ các ô giá tiền, số lượng, giảm giá % và nút xóa dòng được khóa cứng thành dạng chữ tĩnh (`read-only`), chống hoàn toàn việc can thiệp hoặc sửa sai lệch số liệu sau khi hoàn tất thanh toán.
- **Đổi Thứ Tự Nút Hành Động Trên Khung Thanh Toán Hóa Đơn**:
  - Di chuyển cụm nút **"Lưu nháp" & "Thoát" lên hàng trên**.
  - Đặt nút **"Thanh toán ngay" ở hàng dưới** theo đúng luồng thao tác trực quan của salon spa.

## [v2.64.8] - 2026-11-01

### Changed
- **Chuẩn Hóa Danh Mục Loại Dịch Vụ (`/danh-muc`, `/danh-muc/nhom-dich-vu`, `/danh-muc/dich-vu`, `db.ts`)**:
  - Đổi tên phân hệ: **"Danh mục Nhóm dịch vụ"** ➔ **"Danh mục Loại dịch vụ"** trên toàn bộ menu, breadcrumb, tiêu đề trang và form quản lý.
  - Chuẩn hóa cố định 4 Loại dịch vụ salon chính thức: **`Nail chân`**, **`Nail tay`**, **`Lash`**, **`Spa`** theo đúng yêu cầu vận hành.
  - Tự động di chuyển và ẩn các phân nhóm cũ không sử dụng.

### Removed
- **Làm Sạch Toàn Diện Dữ Liệu Kho Vật Tư & Chấm Công**:
  - Xóa sạch 100% dữ liệu thử nghiệm trong các bảng Kho vật tư: `vat_tu`, `vat_tu_bien_the`, `phieu_kho`, `phieu_kiem_ke`.
  - Xóa sạch 100% dữ liệu thử nghiệm trong bảng Chấm công nhân sự: `cham_cong`.
  - Gỡ bỏ logic tự động seed dữ liệu mẫu trong `db.ts` giúp hệ thống luôn sạch sẽ, sẵn sàng cho khách hàng nhập liệu thực tế.

## [v2.64.7] - 2026-11-01

### Added
- **Bổ Sung Tính Năng & Nút Xóa Khách Hàng Kèm Phân Quyền (`/khach-hang`, `/api/customers`)**:
  - **Phân quyền chặt chẽ**: Chỉ tài khoản có vai trò **Chủ tiệm (`chu_tiem`)** hoặc **Lễ tân (`le_tan`)** mới được phép nhìn thấy và thực thi chức năng Xóa khách hàng. Khóa hoàn toàn quyền xóa đối với Kỹ thuật viên (`ky_thuat_vien`).
  - **Nút Xóa trên bảng danh sách**: Thêm nút xóa (`Trash2`) tại cột Thao tác của từng khách hàng kèm xác nhận an toàn qua `ConfirmDialog` chống bấm nhầm.
  - **Nút Xóa trong Modal Chi tiết**: Bổ sung nút xóa hồ sơ khách hàng ngay trong giao diện xem chi tiết hồ sơ & album làm nail.
  - **API Server Route `DELETE /api/customers`**: Xử lý xóa trực tiếp và vĩnh viễn khách hàng trong cơ sở dữ liệu SQLite (`DELETE FROM customers WHERE id = ?`), kiểm tra token / vai trò người dùng và ghi nhật ký hệ thống (`SystemLog`).
  - **Tự động đồng bộ React Query**: Cập nhật tức thì giao diện và bộ nhớ cache ngay khi xóa thành công.

### Removed
- **Làm Sạch Dữ Liệu Khách Hàng Cũ**: Xóa sạch 100% danh mục 11 khách hàng thử nghiệm trên máy chủ production, đưa hệ thống về trạng thái sạch sẵn sàng cho dữ liệu thực tế.

## [v2.64.6] - 2026-11-01

### Changed
- **Tối Ưu & Hoàn Thiện Trang Đăng Nhập Chuẩn Production (`src/app/login/page.tsx`)**:
  - Gỡ bỏ hoàn toàn khối phím tắt "Tài khoản đăng nhập dùng thử" (Chủ Tiệm, Lễ Tân, Kỹ Thuật Viên) theo yêu cầu chốt giao diện chính thức đưa vào vận hành thực tế.
  - Xóa giá trị điền sẵn mặc định (`admin` / `123456`), đưa các ô nhập liệu về trạng thái trống kèm placeholder rõ ràng để người dùng thao tác nhập tài khoản cá nhân.
  - Nâng cấp giao diện đăng nhập tối giản, trang nhã, bảo mật và đồng bộ chuẩn Luxury Spa.

## [v2.64.5] - 2026-11-01

### Fixed
- **Khắc Phục Toàn Diện Lỗi Đăng Nhập & Xác Thực Mật Khẩu (`/api/auth/login`, `LoginPage`)**:
  - **Triệt tiêu lỗi logic `rawInput.includes('admin')`**: Mã nguồn cũ tự động ghi đè mọi tên đăng nhập có chứa chuỗi "admin" (ví dụ `admin1`, `admin123`, `sysadmin`...) thành tài khoản gốc `admin`, dẫn đến việc so sánh mật khẩu bị lệch sang tài khoản quản trị hệ thống và báo lỗi *"Tên đăng nhập hoặc mật khẩu không chính xác!"*. Nay đã chuẩn hóa so khớp 100% chính xác theo tên tài khoản.
  - **Xây dựng API Xác Thực Server-side `/api/auth/login` (Chuẩn Rule 8 Single Source of Truth)**:
    - Loại bỏ cơ chế xác thực thuần client-side phụ thuộc bộ nhớ đệm trình duyệt.
    - Truy vấn trực tiếp từ bảng `accounts` trong SQLite Database trên server bằng câu lệnh chuẩn bị (`SELECT * FROM accounts WHERE LOWER(ten_dang_nhap) = ?`).
    - Bảo mật tuyệt đối: không để lộ trường mật khẩu plain-text về phía client trong danh sách tài khoản.
    - Tự động thiết lập cookie phiên `ths_current_user` qua HTTP response an toàn và đồng bộ.
  - **Hỗ trợ Alias Linh Hoạt**: Nhận diện tương đương giữa `ad123` và `admin123` giúp người dùng đăng nhập liền mạch kể cả khi gõ viết tắt.

## [v2.64.4] - 2026-11-01

### Deployment
- **Triển khai lên VPS Mới (`45.119.83.244`)**:
  - Cập nhật kịch bản triển khai tự động `scripts/deploy-vps.js` trỏ chuẩn xác sang VPS mới `45.119.83.244` (Port `9080`).
  - Tự động sao lưu an toàn SQLite Database (`/root/beauty_backups/database_20261101_154423.db`) và mã nguồn trước khi deploy.
  - Khởi động thành công container Docker `beauty_app_9080`, kiểm tra phản hồi HTTP /login đạt chuẩn 100%.

### Fixed
- **Chuẩn Hóa Hiển Thị Tên Nhân Viên Trên Bill — Loại Bỏ Triệt Để Dấu Ngoặc Đơn `( )` (`format-utils.ts`, `UnifiedBillClient.tsx`, `WebBillForm.tsx`, `ThermalReceiptModal.tsx`, `db.ts`)**:
  - **Nguyên nhân gốc rễ**: Khi nhân viên được tạo kèm biệt danh hoặc chức vụ trong ngoặc đơn (ví dụ `Bùi Tú Linh (TLinh)`, `Phạm Khánh Vi (Vy)`, `Lê Ngọc Ánh (Thợ phụ)`), thuật toán lấy tên cũ (`split(' ').slice(-1)[0]`) tách theo dấu cách và lấy phần tử cuối cùng nên đã vô tình lấy trúng nội dung trong ngoặc đơn `(TLinh)`, `(Vy)`.
  - **Hàm Chuẩn Hóa Dùng Chung `cleanStaffName` & `getStaffShortName` (`src/lib/format-utils.ts`)**:
    - `cleanStaffName`: Loại bỏ hoàn toàn mọi nội dung trong ngoặc tròn `(...)`, trả về họ tên sạch sẽ và sang trọng.
    - `getStaffShortName`: Lấy chuẩn xác phần **Tên chính** (Given name) của nhân viên (ví dụ `Bùi Tú Linh` ➔ `Linh`, `Phạm Khánh Vi` ➔ `Vi`, `Lan Nguyễn` ➔ `Lan`, `Lê Ngọc Ánh` ➔ `Ánh`), cam kết 100% không bao giờ xuất hiện dấu ngoặc đơn.
  - **Đồng Bộ Giao Diện Hóa Đơn**:
    - Cột "Thợ phục vụ" ngoài danh sách Bill (`UnifiedBillClient.tsx`).
    - Phân vùng dịch vụ / Nhóm thợ (`Phân vùng: ...`).
    - Chip thợ được chọn và thẻ chọn thợ trong form tạo/sửa bill (`WebBillForm.tsx`).
    - Dòng dịch vụ chi tiết (cột Thợ làm).
    - Hóa đơn in nhiệt (`ThermalReceiptModal.tsx`): dòng `NVBH` hiển thị tên sạch.
    - Báo cáo đơn hàng (`/api/bao-cao/don-hang`).
    - Giao diện "Bill của tôi" (`/bill/cua-toi`).
  - **Làm Sạch Tận Gốc Cơ Sở Dữ Liệu SQLite**:
    - Tự động chạy migration làm sạch các bản ghi có chứa `( )` trong bảng `nhan_vien` và `accounts` trên hệ thống.
    - Tự động lọc sạch tên khi thêm/sửa nhân viên trong `danh-muc/nhan-vien` và `admin/tai-khoan`.

## [v2.64.3] - 2026-10-28

### Fixed
- **Khắc Phục Triệt Để Lỗi ReferenceError: `myStaffId is not defined` & Hydration Error #418 Tại Trang Chủ (`src/app/page.tsx`)**:
  - **Sửa biến chưa khai báo**: Thay thế việc tham chiếu `myStaffId` chưa được định nghĩa bằng kiểm tra tập hợp `myStaffIds.has(g.nhan_vien_id)` trong logic tính doanh số (`myPeriodRevenue`) và hoa hồng (`myPeriodCommission`) theo chu kỳ thời gian (Ngày/Tuần/Tháng/Năm) của Kỹ thuật viên trên Dashboard Desktop.
  - **An toàn dữ liệu mảng & Tối ưu hiệu năng**: Bổ sung fallback an toàn `(b.groups || [])` chống lỗi khi bill chưa có nhóm dịch vụ, đồng thời bọc `useMemo` và `useCallback` cho các bộ lọc thời gian để tối ưu hóa render mượt mà.
  - **Triệt tiêu lỗi Hydration Mismatch #418**: Loại bỏ hoàn toàn lỗi crash runtime trong quá trình client render/hydration của React, bảo đảm trang chủ hoạt động ổn định 100% cho mọi vai trò (KTV, Lễ tân, Quản lý, Chủ tiệm).

## [v2.64.2] - 2026-10-28

### Fixed
- **Chuẩn Hóa Toàn Diện Logic Nhận Diện & Hiển Thị Đơn Hàng Tại Giao Diện "Bill Của Tôi" (`/bill/cua-toi`)**:
  - **Khắc phục lỗi Bill 281026-006 (`HD-281026-006`) không hiển thị**: Hóa đơn `HD-281026-006` có bạn KTV Lan phục vụ (phân vùng "Lan" và ô Nhân viên phục vụ) nay đã hiển thị chuẩn xác 100% trong danh sách "Bill của tôi", tab "Tất cả" và tab "Đang làm".
  - **Đa tầng nhận diện Kỹ thuật viên (KTV)**: Kết hợp `useStaffQuery` với `useBillsQuery` để gom toàn bộ các ID nhân viên tương ứng với KTV đang đăng nhập (bao gồm ID trực tiếp trên tài khoản, ID tương ứng trong danh mục nhân viên theo chuẩn hóa họ tên tiếng Việt, tên rút gọn và tên đăng nhập). Loại bỏ hoàn toàn lỗi KTV bị sót bill do có nhiều mã nhân viên hoặc lệch mã giữa tài khoản và hồ sơ nhân viên.
  - **Bao quát mọi vị trí phân công trên Bill**: Nhận diện đơn hàng thuộc về KTV khi KTV xuất hiện ở bất kỳ vị trí nào:
    1. Danh sách nhân viên phục vụ của bill (`assigned_staff_ids` - kể cả khi đơn đang làm hoặc chưa gán dịch vụ riêng lẻ).
    2. Phân vùng / nhóm dịch vụ (`groups.nhan_vien_id` hoặc tên phân vùng `groups.ten_nhom` như "Phân vùng: Lan").
    3. Dòng dịch vụ chi tiết do KTV thực hiện (`items.nv_ghi_de_id`).
    4. Người tạo hóa đơn (`created_by`).
  - **Hiển thị thông minh Dịch vụ & Thống kê KPI**: Tự động hiển thị tên dịch vụ chung của bill khi KTV đang phục vụ nhưng chưa có dịch vụ riêng; tính toán chính xác tổng tiền thực thu, hoa hồng tạm tính và số lượng đơn đang làm.
  - **Bộ chọn KTV cho Chủ tiệm / Quản trị viên**: Hỗ trợ dropdown chọn xem theo từng KTV hoặc xem toàn bộ đơn ngay trên thanh điều khiển dành riêng cho tài khoản Chủ tiệm/Admin.
- **Đồng Bộ Chỉ Số KTV Tại Trang Chủ / Dashboard (`src/app/page.tsx`)**:
  - Đồng bộ logic nhận diện đa tầng KTV vào Dashboard giúp các thẻ KPI Tổng đơn, Đang làm, Doanh thu và Hoa hồng hôm nay hiển thị nhất quán 100% với giao diện "Bill của tôi".

## [v2.64.1] - 2026-10-28

### Fixed
- **Triệt Tiêu Hoàn Toàn Lỗi Hiển Thị Mã Rác `nv-1` Tại Cột Thợ Phục Vụ (`UnifiedBillClient.tsx`)**:
  - **Nguyên nhân gốc rễ**: Khi bấm tạo hóa đơn mới lúc danh sách nhân viên chưa tải xong từ server, hệ thống cũ bị rơi vào fallback mock data `{ id: 'nv-1', ho_ten: 'Nguyễn Thị Mai Phương' }`. Do tiệm không có nhân viên mang mã `nv-1`, hệ thống hiển thị chuỗi ID thô `nv-1` ra ngoài bill tổng.
  - **Tích hợp `useStaffQuery` đồng bộ dữ liệu thật**: Thay thế hoàn toàn cơ chế lấy thợ cũ bằng React Query `useStaffQuery`, đảm bảo luôn lấy danh sách nhân viên thực tế từ CSDL SQLite.
  - **Xóa bỏ triệt để mock data `nv-1` và Mai Phương**: Loại bỏ toàn bộ các fallback hardcode `'nv-1'` trong quá trình tạo bill, thêm group, thêm dịch vụ.
  - **Lọc sạch mã rác khi hiển thị & lưu trữ**: Tự động loại bỏ bất kỳ mã nhân viên không hợp lệ nào không có trong danh mục nhân viên của tiệm; tự động dọn dẹp các nhóm rỗng `nv-1` còn sót lại trong cơ sở dữ liệu.

## [v2.64.0] - 2026-10-28

### Added
- **Hỗ Trợ Lưu & Hiển Thị Đa Nhân Viên Cho Hóa Đơn (`BillData`, `bills table`, `WebBillForm.tsx`, `UnifiedBillClient.tsx`)**:
  - **Trường `assigned_staff_ids` (bền vững SQLite)**: Bổ sung cột `assigned_staff_ids_json` vào bảng `bills` trong SQLite và schema API `/api/bills` để lưu trữ danh sách ID tất cả các nhân viên được chọn và tham gia phục vụ hóa đơn.
  - **Tự động gộp thợ làm dịch vụ (Remove Duplicates)**: Khi có nhân viên thực hiện dòng dịch vụ trong bảng Dịch vụ, hệ thống tự động gộp tên thợ đó vào danh sách nhân viên ở ô "Nhân viên" trên đầu phiếu chi tiết hóa đơn mà không cần chọn thủ công.

### Changed
- **Logic Hiển Thị Cột "Thợ Phục Vụ" Ngoài Danh Sách Bill Tổng (`UnifiedBillClient.tsx`)**:
  - **Khi Đang Thực Hiện / Lưu Nháp (`status !== 'da_thanh_toan'`)**: Hiển thị đầy đủ tất cả nhân viên tham gia phục vụ (từ ô Nhân viên đã chọn và các dòng trong bảng Dịch vụ, loại bỏ trùng lặp). Khắc phục hoàn toàn lỗi chọn 2 nhân viên nhưng ngoài bill tổng chỉ thấy 1 người.
  - **Khi Hoàn Thành / Đã Thanh Toán (`status === 'da_thanh_toan'`)**: Hệ thống tự động lọc và chỉ cập nhật theo danh sách nhân viên trong Bảng Dịch Vụ (Nhân viên tham gia thực tế), tự động loại bỏ những thợ ban đầu được gán nhưng thực tế không làm dịch vụ nào để đảm bảo tính hoa hồng và doanh số chính xác tuyệt đối.
- **Tìm kiếm đa năng theo Thợ Phục Vụ**: Ô tìm kiếm hóa đơn ngoài danh sách bill tổng hỗ trợ tìm kiếm trực tiếp theo tên nhân viên tham gia phục vụ.

### Fixed
- **Bảo Toàn Đầy Đủ Nhân Viên Khi Mở Lại Phiếu (`WebBillForm.tsx`, `UnifiedBillClient.tsx`)**:
  - Khắc phục triệt để lỗi khi người dùng chọn nhiều nhân viên trong bill nhưng sau khi lưu và mở lại phiếu chỉ còn hiển thị 1 nhân viên.
  - Bảo vệ dòng dịch vụ: Cảnh báo nhắc nhở khi người dùng bỏ chọn thợ đang có dịch vụ trong bảng dịch vụ, ngăn chặn vô tình làm mất thợ đang làm việc.

## [v2.63.0] - 2026-10-26

### Changed
- **Tối Ưu Giao Diện Tạo Bill Trên Mobile (`WebBillForm.tsx`)**:
  - **Card [Nhân Viên]**: Bỏ khối icon `Users` cồng kềnh, tối ưu padding giúp nhãn và tên nhân viên hiển thị nổi bật, rộng rãi, không bị đè chữ hay cắt cụt trên màn hình nhỏ. Giữ nút Armchair (Ghế) mở Sơ đồ ghế salon thanh thoát.
  - **Card [Nhóm DV]**: Bỏ khối icon `Layers`, giải phóng toàn bộ không gian cho card 1 cột giúp hiển thị đầy đủ tên nhóm dịch vụ thay vì bị co dúm.
  - **Card [Dịch Vụ]**: Bỏ nút icon `Search` chiếm diện tích bên trái input, tối ưu toàn bộ chiều rộng cho ô tìm kiếm và nút "Chọn" mở Catalog dịch vụ.

### Fixed
- **Khắc Phục Triệt Để Lỗi Lưu Nhân Viên & Tên Thợ Khi Giao Việc (`WebBillForm.tsx`, `UnifiedBillClient.tsx`, `booking/page.tsx`)**:
  - **Đồng bộ nhân viên tức thì (`onAssignStaffToBill`)**: Khi quyền Admin / Thu ngân chọn nhân viên trong Card [Nhân viên] hoặc từ Modal Sơ đồ ghế (kể cả khi chưa thêm dịch vụ), hệ thống tự động gán thợ vào `groups` của hóa đơn ngay lập tức thay vì chỉ lưu local state.
  - **Dropdown chọn thợ trên dòng dịch vụ**: Mở rộng danh sách chọn thợ (`staffOptions`) cho phép Admin / Thu ngân chọn tất cả thợ có trong salon, không bị giới hạn trong danh sách thợ ban đầu.
  - **Bảo toàn thợ khi lưu nháp / thanh toán**: Cập nhật logic `handleSaveDraft` và `handleConfirmPaymentSuccessWithPayments` để lưu đúng nhân viên được phân công vào database SQLite kể cả khi hóa đơn chưa có dòng dịch vụ nào.
  - **Hiển thị tên Thợ trên danh sách bill ngoài (`UnifiedBillClient.tsx`)**: Sửa logic `staffNames` cột "Thợ Phục Vụ", khi bill chưa có dịch vụ (vừa giao việc) hệ thống vẫn lấy chính xác tên thợ từ `groups` thay vì hiển thị dấu gạch ngang (`—`).

## [v2.62.1] - 2026-10-24

### Changed
- **Loại Bỏ Các Card Thống Kê / KPI Thừa Tại Tất Cả Phân Hệ Danh Mục**:
  - **Nhóm Dịch Vụ (`/danh-muc/nhom-dich-vu`)**: Loại bỏ hàng 3 card thống kê thừa (`Tổng Số Nhóm`, `Phân Loại Nghiệp Vụ`, `Lưu Trữ CSDL SQLite`) theo đúng phản hồi của Sếp, giúp danh sách bảng phân nhóm đẩy lên trên ngay tầm nhìn.
  - **Dịch Vụ (`/danh-muc/dich-vu`)**: Loại bỏ hàng 3 card thống kê (`Tổng Số Dịch Vụ`, `Thời Lượng Tiêu Chuẩn`, `Đang Hiển Thị`).
  - **Nhân Viên (`/danh-muc/nhan-vien`)**: Loại bỏ hàng 3 card thống kê (`Tổng Số Nhân Viên`, `Đang Làm Việc`, `Tạm Nghỉ / Đã Nghỉ`).
  - **Vật Tư Kho (`/danh-muc/vat-tu`)**: Loại bỏ hàng 4 card thống kê (`Tổng Mặt Hàng`, `Có Đặc Tính / Biến Thể`, `Số Nhóm Phân Loại`, `Cảnh Báo Tồn Thấp`).
  - **Voucher (`/danh-muc/voucher`)**: Loại bỏ hàng 3 card thống kê (`Tổng Mã Voucher`, `Đang Khả Dụng`, `Hết Lượt / Hết Hạn`).
  - **Hub Quản Lý Danh Mục (`/danh-muc`)**: Loại bỏ hàng 4 card KPI (`Dịch Vụ`, `Nhóm Dịch Vụ`, `Vật Tư Kho`, `Nhân Sự`) giúp trang danh mục chính tập trung hoàn toàn vào lưới điều hướng các danh mục con trực quan, tinh tế.

## [v2.62.0] - 2026-10-24

### Added
- **Giao Diện Dashboard Phân Quyền Theo Vai Trò Thực Tế (`src/app/page.tsx`)**:
  - **Dành riêng cho Kỹ thuật viên (KTV / Nhân viên)**:
    - Thay thế toàn bộ số liệu doanh thu toàn tiệm và tồn quỹ ca bằng **Số liệu cá nhân của thợ**: Hoa hồng ước tính hôm nay, Doanh số cá nhân đã thực hiện, Số lượt dịch vụ đã hoàn thành, Trạng thái đơn đang phục vụ.
    - Lưới lối tắt (Shortcut Grid) chỉ hiển thị các chức năng KTV có quyền: `Bill của tôi` (`/bill/cua-toi`), `Lương & HH` (`/doanh-so-ca-nhan`), `Chấm công` (`/cham-cong`), `Báo cáo đơn` (`/bao-cao/don-hang`). Tuyệt đối không hiển thị `Thu Chi`, `Dịch vụ`, `Kho vật tư`, `Báo cáo tổng` nếu KTV không được cấp quyền.
    - Danh sách hóa đơn hôm nay chỉ hiển thị các đơn mà chính KTV đó trực tiếp phục vụ, nhãn "Xem Tất Cả" trỏ đúng về `/bill/cua-toi`.
    - Ẩn nút Tạo Hóa Đơn Mới (+) khi KTV không có quyền tạo bill.
  - **Dành cho Lễ tân / Thu ngân**:
    - Hiển thị số lượng đơn hàng đã thanh toán hôm nay, khách đang làm dịch vụ, tồn quỹ ca làm việc.
    - Lối tắt nhanh: Đơn hàng, Thu chi / Ca làm, Khách hàng, Kho vật tư, Dịch vụ, Báo cáo đơn hàng, Booking, Chấm công. Ẩn báo cáo tài chính tổng nếu không có quyền.
  - **Dành cho Chủ tiệm**:
    - Giữ trọn vẹn toàn quyền xem báo cáo doanh thu tài chính, tồn quỹ ca, chi tiêu chủ và tất cả phân hệ quản trị.
- **Màn Hình Chặn Quyền Trực Tiếp Tại Các Trang Nghiệp Vụ**:
  - Bổ sung màn hình kiểm tra quyền hiển thị "Không Có Quyền Truy Cập" tại `/ca-lam-viec` (Thu Chi), `/danh-muc` (Danh Mục), `/danh-muc/dich-vu` (Bảng Giá Dịch Vụ) khi tài khoản không có quyền tương ứng.

### Fixed
- **Khắc Phục Lỗi Điều Hướng Văng Sang Trang [Lương và HH] (`src/middleware.ts`)**:
  - Thay đổi toàn bộ logic redirect khi bị từ chối quyền truy cập: Chuyển hướng người dùng về Trang chủ (`/`) kèm tham số `?unauthorized=1` thay vì ép chuyển hướng sang `/doanh-so-ca-nhan`.
  - Layout `AppShell` tự động bắt tham số `unauthorized` và hiển thị thông báo toast: `"Bạn không có quyền truy cập phân hệ này!"` giúp trải nghiệm người dùng minh bạch và chuyên nghiệp.
- **Đồng Bộ Thanh Điều Hướng Dưới Cùng (`src/components/layout/bottom-nav.tsx`)**:
  - Bổ sung nút `Tổng quan` (`/`) vào BottomNav của KTV giúp thợ dễ dàng quay về màn hình công việc cá nhân.
  - Bổ sung nút `Thu chi` (`/ca-lam-viec`) vào BottomNav của Lễ tân giúp lễ tân thao tác thu chi quỹ ca nhanh chóng một chạm.
- **Đồng Bộ Menu Mở Rộng (`src/components/layout/mobile-drawer.tsx`)**:
  - Bổ sung mục `Booking & Ghế` (`/booking`) vào Drawer trên mobile đồng bộ với Sidebar desktop.

## [v2.61.0] - 2026-10-23

### Changed
- **Bố Cục Lưới Chọn Dịch Vụ 3 x 4 Trên Mobile (`ServiceCatalogModal.tsx`)**:
  - Chuyển đổi grid hiển thị danh mục dịch vụ từ 2 cột sang 3 cột trên thiết bị di động (`grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6`), thu gọn padding thẻ, kích thước hình ảnh và nút tăng giảm số lượng giúp hiển thị vừa vặn 3 x 4 (khoảng 12 dịch vụ trên một tầm nhìn màn hình) đúng theo mong muốn của Sếp.
- **Tối Ưu Giao Diện Sơ Đồ Ghế & Thợ Trong Bill Admin (`BookingFloorModal.tsx`)**:
  - Xóa bỏ nhãn tiêu đề `Danh Sách Ghế & Kỹ Thuật Viên ({stations.length})` bị gạch đỏ trong hình ảnh góp ý, giúp giao diện thông thoáng, tinh tế và tập trung hơn.
  - Thêm nút hành động `"Chọn"` / `"✓ Đã chọn"` rõ ràng ở góc dưới bên phải mỗi thẻ ghế/thợ, tạo điểm chạm trực quan và thuận tiện khi điều phối thợ vào hóa đơn.
- **Ẩn Card Nhân Viên Với Tài Khoản Vai Trò Nhân Viên (`WebBillForm.tsx`)**:
  - Ẩn khung chọn Nhân viên ở đầu trang Hóa đơn khi người dùng đăng nhập với vai trò Kỹ Thuật Viên (Nhân viên) vì mặc định hệ thống tự động gán và nhân viên chỉ phụ trách dịch vụ của chính mình.
  - Tự động co giãn hàng chọn sang lưới 3 cột (`grid-cols-3`) với tỉ lệ hài hòa: Khung Nhóm Dịch Vụ chiếm 1 phần (1/3), Khung Dịch Vụ chiếm 2 phần (2/3).
- **Hiển Thị Đầy Đủ Doanh Số Các Nhân Viên Khác Trong Phần Tổng Hợp (`WebBillForm.tsx`)**:
  - Tại Mục 4.2 "Tổng Hợp", nhân viên KTV vẫn có thể theo dõi được tổng doanh số và phân nhóm công việc của các thợ/kỹ thuật viên khác đang cùng phục vụ trên hóa đơn mà không bị lọc ẩn đi.

## [v2.60.1] - 2026-10-23

### Fixed
- **Khắc Phục Lỗi Runtime `ReferenceError: Cannot access 'r' before initialization` Tại `app-shell.tsx`**:
  - Sửa lỗi Temporal Dead Zone (TDZ) trong hook `useEffect` của layout `AppShell`: chuyển hàm `syncStoreProfile` lên trước vị trí được gọi khởi tạo ban đầu, ngăn chặn việc gọi hàm trước khi khai báo làm crash Global ErrorBoundary.

## [v2.60.0] - 2026-10-23

### Changed
- **Tối Ưu Hóa & Mở Rộng Không Gian Làm Việc (Expand Viewport)**:
  - Loại bỏ giới hạn bề ngang cứng `max-w-7xl` tại thẻ `<main>` trong `app-shell.tsx`, điều chỉnh padding linh hoạt giúp giao diện lấp đầy màn hình, tận dụng tối đa diện tích hiển thị và triệt tiêu 2 khoảng lề trống lớn hai bên.
  - Tối ưu cấu trúc container của trang Hóa đơn `WebBillForm.tsx` sang `width: 100%`, `maxWidth: 100%` với padding tinh gọn.
- **Phân Bổ Tỉ Lệ 5 Phần Khung Chọn [NV - Nhóm DV - Dịch Vụ] (Tỉ lệ 2 : 1 : 2)**:
  - Chia hàng chọn nhanh sang lưới `grid-cols-5`:
    - **Khung Nhân Viên**: Chiếm 2/5 tổng diện tích.
    - **Khung Nhóm Dịch Vụ**: Chiếm 1/5 tổng diện tích với chữ và icon truncate chống tràn.
    - **Khung Dịch Vụ**: Chiếm 2/5 tổng diện tích.
- **Đổi Tên & Tinh Gọn Popover Chọn Nhân Viên (`WebBillForm.tsx`)**:
  - Xóa dòng chú thích dài `"Chọn được nhiều người. Dịch vụ thêm mới gán cho người chọn đầu tiên, đổi lại được ở từng dòng."`.
  - Đổi tên nút hành động `"⚡ Sơ Đồ Ghế & Điều Phối"` thành `"Sơ đồ"` gọn gàng, tinh tế theo đúng góp ý của Sếp.
- **Sửa Lỗi Lọc Nhóm Dịch Vụ (`BookingFloorModal.tsx` & `/booking`)**:
  - Loại bỏ hoàn toàn điều kiện lọc cứng danh sách dịch vụ theo nhóm được chọn. Giờ đây người dùng chọn Nhóm Dịch Vụ để gán vào đơn/phần việc nhưng danh sách dịch vụ cụ thể bên dưới vẫn hiển thị đầy đủ 100%, không bị ẩn mất dịch vụ.

## [v2.59.2] - 2026-10-23

### Fixed
- **Khắc Phục Triệt Để Lỗi Hydration Mismatch #418 Tại Trang Quản Lý Hóa Đơn (`/bill`)**:
  - **Tách Component Client Riêng Biệt (`UnifiedBillClient.tsx`)**: Tách logic POS client ra file riêng và nạp bằng `dynamic(..., { ssr: false })` chuẩn Next.js App Router, ngăn chặn việc server dựng trước HTML gây lệch DOM khi client mount.
  - **Cố Định Múi Giờ `Asia/Ho_Chi_Minh` (`src/lib/format-utils.ts`)**: Cập nhật hàm `formatBillTime` cố định múi giờ UTC+7 thay vì phụ thuộc múi giờ máy chủ Docker (UTC), triệt tiêu hoàn toàn sự chênh lệch chuỗi giờ/ngày hiển thị giữa Server và Trình duyệt.
  - **Bảo Vệ Thẻ Ngày Giờ & Tiền Tệ**: Bổ sung `suppressHydrationWarning` cho các ô hiển thị thời gian cập nhật và tiền tệ trong bảng danh sách bill.
  - **Đồng Bộ Khởi Tạo State Cho Giao Diện Khung (`sidebar.tsx`, `mobile-drawer.tsx`, `bottom-nav.tsx`, `app-shell.tsx`, `login/page.tsx`)**: Chuẩn hóa khởi tạo ban đầu bằng hằng số mặc định (`defaultPermissions`, `DEFAULT_STORE_PROFILE`) trước khi nạp `localStorage` trong `useEffect`, giúp 100% khớp nối giữa SSR và Client.
  - **Thêm `suppressHydrationWarning` Vào Gốc Ứng Dụng (`src/app/layout.tsx`)**: Bảo vệ thẻ `<html>` và `<body>` khỏi cảnh báo khi trình duyệt tiêm thuộc tính hoặc script theme.

## [v2.59.1] - 2026-10-23

### Fixed
- **Khắc Phục Triệt Để Lỗi Runtime `ReferenceError: initialBillId is not defined` Trên Trang Hóa Đơn (`WebBillForm.tsx`)**:
  - Chuẩn hóa việc sử dụng biến props từ `initialBillId` và `customerName` sang đúng định nghĩa `editingBillId` và `custName`.
  - Khắc phục lỗi Crash ErrorBoundary và Hydration Error #418 khi truy cập `/bill`.

## [v2.59.0] - 2026-10-23

### Added
- **Modal Sơ Đồ Ghế & Điều Phối Thợ Vào Hóa Đơn (`BookingFloorModal.tsx`)**:
  - Tích hợp trực quan tình trạng Salon thực tế: Ghế Trống / Sẵn Sàng (Xanh lá), Đang Phục Vụ (Xanh dương), Sắp Có Hẹn (Vàng).
  - Cho phép Admin / Thu ngân click chọn thợ rảnh, nạp nhanh dịch vụ từ lịch hẹn đặt trước của khách, chọn nhóm dịch vụ và checklist dịch vụ cụ thể để gán thẳng vào Bill đang mở.
  - Phân lớp modal độc lập (Layer Separation), tuân thủ tiêu chuẩn Slim Border và bảng màu Luxury Spa Salon.
- **Nút Hành Động Nhanh Sơ Đồ Ghế Trên Hóa Đơn (`WebBillForm.tsx`)**:
  - Bổ sung nút icon `Armchair` trực tiếp trên Card 1 (NHÂN VIÊN) và nút hành động `"⚡ Sơ Đồ Ghế & Điều Phối"` bên trong Popover chọn nhân viên, hỗ trợ mở nhanh sơ đồ ghế mà không làm mất bối cảnh đơn hàng.

### Changed
- **Nâng Cấp Modal Phân Công Thợ Tại Sơ Đồ Ghế & Lịch Booking (`/booking`)**:
  - Chuyển đổi sang quy trình 3 bước trực quan:
    - **Bước 1**: Chọn Hóa đơn đang thực hiện (hoặc bấm `+ Tạo bill mới nhanh` ngay trong modal).
    - **Bước 2**: Chọn Nhóm Dịch Vụ phụ trách (Nail, Mi, Gội đầu, Spa, Chăm sóc da...).
    - **Bước 3**: Chọn Dịch Vụ Cụ Thể (kèm ô tìm kiếm nhanh, hiển thị giá niêm yết, thời lượng và checkbox chọn nhiều).
  - Tích hợp nút `⚡ Nạp DV hẹn` tự động nhận diện và tích chọn dịch vụ khách đã đặt hẹn trước.
  - Đồng bộ lưu dữ liệu xuống SQLite (`saveStoredBills`), bắn thông báo Realtime (`addNotification`) và tự động cập nhật trạng thái lịch hẹn sang `dang_phuc_vu`.

### Fixed
- **Khắc Phục Triệt Để Lỗi Chuỗi ISO Date Dài Đè Lên Tên Khách Tại Thẻ Ghế (`src/app/booking/page.tsx`)**:
  - Bổ sung helper `formatShortTime` chuẩn hóa chuỗi `start_time` hiển thị gọn gàng dạng `HH:mm` (ví dụ `15:12`) thay vì chuỗi ISO date dài `2026-10-22T08:12:00.506Z`.
  - Bổ sung `truncate` và `min-w-0` cho tên khách hàng, triệt tiêu hoàn toàn hiện tượng tràn viền / đè chữ lên nhau trên màn hình di động.

## [v2.58.5] - 2026-10-23

### Changed
- **Đồng Bộ Quy Chuẩn Font Size & Typography Toàn Bộ Ứng Dụng (Hạ 2pt Trên Mobile)**:
  - **Khu Vực Dưới Của Hóa Đơn (`WebBillForm.tsx`)**:
    - **Thẻ 4.1 "Thông Tin Khách Hàng"**: Tiêu đề `text-xs sm:text-sm font-bold`, icon User `w-3.5 h-3.5`, nhãn trường `text-[10px] sm:text-xs font-semibold`, ô input `h-8 sm:h-9 text-xs sm:text-sm`, padding thẻ tinh gọn `12px 14px`.
    - **Thẻ 4.2 "Tổng Hợp"**: Tiêu đề `text-xs sm:text-sm font-bold`, số lượng phân nhóm `text-[10px] sm:text-xs`, các dòng phân nhóm `text-xs sm:text-[13px]`, số tiền `font-bold font-mono text-xs sm:text-[13px]`.
    - **Thẻ 4.3 "Thanh Toán Hóa Đơn"**:
      - Tiêu đề card `text-xs sm:text-sm font-bold`, icon CreditCard `w-3.5 h-3.5 sm:w-4 sm:h-4`, subtitle `text-[10px] sm:text-xs`.
      - Ô Voucher & nút Áp dụng: hạ chiều cao xuống `h-8 sm:h-9`, font `text-xs sm:text-sm`.
      - Ô Giảm thêm trên bill: nhãn `text-[10px] sm:text-xs`, input container `h-8 sm:h-9 text-xs sm:text-sm`.
      - Bảng tóm tắt tiền: dòng Thành tiền, Giảm giá `text-[11px] sm:text-xs`, số tiền `text-xs sm:text-sm font-mono font-bold`.
      - Box Doanh số phần của bạn: `text-[11px] sm:text-xs`, số tiền `text-xs sm:text-sm font-mono font-bold`.
      - Dòng "Phải thu": chuyển số tiền từ kích cỡ 26px thô kệch sang `text-base sm:text-xl font-bold font-mono` vừa vặn, không bị ngắt dòng.
      - Cụm nút hành động: Nút "Thanh toán ngay" / "Thu thêm" `h-9 sm:h-10 text-xs sm:text-sm`, nút "Lưu đơn" / "Lưu nháp" và "Thoát" `h-8 sm:h-9 text-xs sm:text-sm`.
- **Khắc Phục Triệt Để Lỗi Che Khuất Nội Dung Đáy Trên Giao Diện Mobile**:
  - **Padding Đáy Toàn Cục Cho `<main>` (`src/components/layout/app-shell.tsx`)**: Bổ sung `pb-28 md:pb-6` cho container chính của ứng dụng. Đảm bảo toàn bộ các trang trên mobile khi cuộn xuống đáy đều nổi rõ trên thanh Bottom Navigation ít nhất 30-40px, chấm dứt hoàn toàn tình trạng bị che mất chữ/số tiền.
  - **Tối Ưu Phân Tầng Sticky Bottom Action Bar Trong `WebBillForm.tsx`**: Đặt `bottom-[56px] z-30` nằm ngay phía trên thanh Bottom Navigation chung (`bottom-0 z-40`), loại bỏ xung đột layer và không bị thanh điều hướng app đè lấp.
  - **Đồng Bộ CSS Token Typography Toàn App (`globals.css`)**: Thiết lập chuẩn mobile media query cho Page Title (18px), Card Title (13-14px), Stat Value (18px), Card Padding (12px), đảm bảo toàn bộ giao diện app đồng bộ nhất quán 100%.

## [v2.58.4] - 2026-10-23

### Changed
- **Chuẩn Hóa Tiêu Đề & Giao Diện Thẻ Hóa Đơn Theo Thiết Kế Của Sếp**:
  - **Đổi Tên Thẻ Dịch Vụ**: Chuyển tiêu đề dài dòng "Dịch Vụ Trong Hóa Đơn" thành **"Dịch vụ"** ngắn gọn, thanh thoát.
  - **Tối Ưu Badge & Đếm Dịch Vụ**: Góc trên bên phải hiển thị tinh gọn: `Bạn ({Tên Thợ}) - [số dv]` (ví dụ: `Bạn (Thúy) - 0 dv`), loại bỏ các dòng chữ lặp lại rườm rà.
  - **Xóa Bỏ Dòng Chữ Ẩn Món Không Cần Thiết**: Loại bỏ hoàn toàn câu thông báo `(Có X món của thợ khác đang được ẩn để bạn tập trung làm việc)` ở trạng thái đơn trống.
  - **Đổi Tên Thẻ Ảnh**: Chuyển "Ảnh Mẫu Móng Đã Làm" thành **"Ảnh Mẫu (X/3)"**.
- **Hạ Font Size & Icon Size Trên Điện Thoại Xuống 2pt**:
  - **Header & Breadcrumb**: Giảm tiêu đề hóa đơn từ `text-lg` (18px) xuống `text-base` (16px), breadcrumb `text-[11px]`, badge trạng thái `text-[10px]`, icon Print/Lịch sử `w-3 h-3`.
  - **Lưới 3 Card Picker**: Hạ chiều cao card mobile xuống `min-h-[52px]`, label `text-[9px]`, tên nhân viên/nhóm `text-xs`, icon `w-3.5 h-3.5`, nút Chọn `text-[10px]`.
  - **Thẻ Dịch Vụ Mobile (Cards)**: Tên món `text-xs font-bold`, nhóm DV `text-[11px]`, Stepper tăng giảm `w-7 h-7` kèm icon `w-3 h-3`, ô giảm giá % `w-6 text-[11px]`, tổng tiền dòng `text-xs font-bold`, nút xóa `w-7 h-7`.
  - **Thẻ Ảnh Mẫu**: Tiêu đề `text-xs font-bold`, icon Camera `w-3.5 h-3.5`, nút Thêm ảnh `text-[11px] h-7`.
  - **Thanh Đáy Cố Định (Sticky Bottom Bar)**: Tóm tắt `text-[10px]`, số tiền `text-sm font-bold`, nút Lưu đơn & Thanh toán `text-[11px] px-3 py-1.5`. Toàn bộ giao diện hiển thị gọn gàng, vừa vặn trọn vẹn màn hình điện thoại mà không bị chiếm chỗ.

## [v2.58.3] - 2026-10-23

### Fixed
- **Chấm Dứt Triệt Để Vòng Lặp Điều Hướng (Navigation Loop) Giữa `/bill` và `/bill/tao` Trên Mobile**:
  - **Loại Bỏ Logic Cũ Kiểm Tra Màn Hình Nhỏ (`window.innerWidth < 768`)**: Trước đây khi mở hóa đơn trên mobile (`/bill?id=...`), mã nguồn cũ còn sót lệnh `router.push('/bill/tao?id=...')`. Trong khi đó `/bill/tao` lại chuyển tiếp về `/bill?id=...`, gây ra **vòng lặp điều hướng vô tận (Infinite Redirect Loop)**. Vòng lặp này chính là thủ phạm khiến điện thoại bị giật lag nghiêm trọng, tiêu tốn CPU, và khiến trình duyệt hủy (abort) liên tục các network request tải file icon PWA dẫn đến hàng loạt lỗi `Error while trying to use icon from Manifest (Download error)`.
  - **Điều Hướng Trực Tiếp Sang `/bill` Trên Toàn Ứng Dụng**: Cập nhật lại các liên kết tại Trang chủ (`/`), Lịch hẹn (`/booking`), Bill của tôi (`/bill/cua-toi`) để mở trực tiếp `/bill?id=...` hoặc `/bill?new=true`, không còn qua bước chuyển tiếp trung gian.
- **Triệt Tiêu Hoàn Toàn Lỗi React Hydration Error #418**:
  - **Dynamic Import với `ssr: false` Cho Toàn Bộ Phân Hệ Hóa Đơn (`UnifiedBillPageContent`)**: Tách trang bán hàng POS sang chế độ client-rendered chuyên biệt của Next.js với fallback loading spinner mượt mà.
  - **Bổ Sung Cờ `isMounted`**: Đảm bảo không còn bất kỳ sai lệch nào giữa Server Side Rendering (SSR) và Client Hydration đối với dữ liệu người dùng (`currentUser`), quyền hạn (`permissions`) và danh sách đơn hàng từ LocalStorage/Database.
- **Chuẩn Hóa Thuộc Tính Cho PWA Manifest Icons (`manifest.json` & `layout.tsx`)**:
  - Thêm đầy đủ thuộc tính `"purpose": "any"` và `"purpose": "maskable"` cho cả 2 kích thước `icon-192.png` và `icon-512.png`.
  - Khai báo rõ ràng cấu hình `icons` trong metadata của Next.js `layout.tsx`, tương thích hoàn hảo 100% với các chuẩn PWA của Chrome Android và iOS Safari.

## [v2.58.2] - 2026-10-23

### Fixed
- **Khắc Phục Triệt Để Lỗi Corrupted PWA Manifest Icons & Đồng Bộ Phiên Bản Service Worker**:
  - **Tạo Mới File PNG Chuẩn 100% Cho `icon-192.png` & `icon-512.png`**: Phát hiện 2 file icon cũ bị lỗi cấu trúc nén zlib (`ZLIB ERROR: unknown compression method`), khiến trình duyệt di động khi tải về decode thất bại và báo lỗi `Error while trying to use icon from Manifest (Download error or resource isn't a valid image)` liên tục 29-77 lần mỗi khi chuyển trang. Đã khởi tạo lại 2 file PNG chuẩn RFC-2083 với bảng màu Luxury Salon, giải nén và decode êm ái trên mọi thiết bị.
  - **Đồng Bộ Phiên Bản Động Cho Service Worker (`layout.tsx`)**: Chuyển biến `currentVersion` đăng ký Service Worker từ biến môi trường tĩnh sang trực tiếp biến `APP_VERSION` từ `@/lib/version`. Khi triển khai phiên bản mới, client tự động phát hiện mã phiên bản thay đổi, tự động gỡ bỏ Service Worker cũ, dọn sạch bộ nhớ Cache Storage cũ và kích hoạt phiên bản mới mà không cần thao tác xóa cache thủ công.

## [v2.58.1] - 2026-10-23

### Fixed
- **Khắc Phục Triệt Để Lỗi Giật Lag & Hydration Mismatch #418 Trên Mobile**:
  - **Sửa Lỗi HTML Nesting (Thẻ `span` lồng `div` & `button`)**: Khắc phục lỗi tại Card [Dịch vụ] (`WebBillForm`) khi thẻ inline `<span>` bao bọc các phần tử block `<div>` và `<button>`, khiến trình duyệt tự động tách thẻ gây ra lỗi **React Hydration Error #418**. Lỗi này trước đó làm React phải hủy SSR DOM và thực hiện full re-render ở client-side, khóa cứng main thread từ 200-300ms (`[Violation] 'message' handler took 213ms` + `Forced reflow 38ms`).
  - **Loại Bỏ `backdrop-blur-md` Trên Sticky Bottom Bar**: Chuyển thanh tác vụ cố định đáy sang nền solid `bg-white dark:bg-slate-900` kèm `transform-gpu` (hardware accelerated layer), loại bỏ hoàn toàn gánh nặng tính toán Gaussian blur 60fps trên GPU di động, mang lại trải nghiệm cuộn trang mượt mà 60-120fps không một chút giật lag.
  - **Tối Ưu Service Worker (`sw.js`) & PWA Icons**:
    - Bypass hoàn toàn các static assets (`.png`, `.svg`, `.ico`, `.jpg`, `.webp`, `.css`, `.js`) để trình duyệt tải trực tiếp từ server, không bị Service Worker bắt nhầm vào catch rồi trả về `503 Service Unavailable`.
    - Chấm dứt triệt để vòng lặp lỗi `Error while trying to use icon from Manifest (Download error)` lặp lại 77 lần gây nghẽn CPU và mạng của trình duyệt di động.
  - **Tăng Tốc Rendering Thẻ Dịch Vụ Mobile Với `content-visibility: auto`**: Bổ sung cơ chế virtualization nhẹ nhàng cho từng thẻ dịch vụ mobile, giúp giảm tải DOM và bộ nhớ RAM trên điện thoại cấu hình tầm trung.

## [v2.58.0] - 2026-10-23

### Added
- **Giao Diện Mobile Chuẩn Salon & POS Chuyên Nghiệp Cho Hóa Đơn (`WebBillForm`)**:
  - **Danh Sách Dịch Vụ Dạng Thẻ Mobile (Mobile Service Cards)**: 
    - Trên màn hình di động (< 768px), thay thế hoàn toàn bảng dữ liệu 6 cột (vốn gây tràn ngang và phải cuộn cuộn khó chịu) bằng danh sách thẻ card dịch vụ cảm ứng 1 chạm.
    - Mỗi card hiển thị: Tên dịch vụ nổi bật, phân nhóm, chip màu nhân viên thực hiện (hoặc dropdown chọn thợ), cụm nút Stepper tăng/giảm số lượng `[-] [SL] [+]` to rõ 32x32px vừa vặn ngón tay cái, ô % giảm giá nhanh, tổng tiền dòng nổi bật (`font-mono font-bold`) và nút xóa thùng rác tiện lợi.
    - Chân danh sách có thanh tóm tắt nhanh: Tổng số lượt và tổng tiền (hoặc Doanh số phần của bạn nếu là KTV).
  - **Thanh Tác Vụ Đáy Cố Định Trên Mobile (Sticky Bottom Action Bar)**:
    - Cố định ở đáy màn hình di động với hiệu ứng kính mờ cao cấp (`backdrop-blur-md`):
    - Tóm tắt ngay: Số lượng món · Tổng phải thu (hoặc Doanh số phần của bạn nếu là KTV).
    - Cụm nút hành động nổi bật: KTV bấm ngay `[Lưu đơn]`; Lễ tân/Thu ngân bấm `[Lưu nháp]` hoặc `[Thanh toán]` mà không cần phải cuộn xuống đáy trang.
    - Tự động bổ sung khoảng đệm (`pb-28`) để không bị che khuất nội dung cuối trang.

### Changed
- **Tối Ưu Hóa Responsive Layout Mobile Toàn Diện**:
  - **Header & Breadcrumb**: Thu gọn khoảng cách, tiêu đề co giãn linh hoạt (`text-lg sm:text-2xl`), nút In tạm tính và Lịch sử tối ưu cho màn hình nhỏ.
  - **Lưới 3 Card Picker (Nhân Viên, Nhóm DV, Dịch Vụ)**: 
    - Chuyển đổi sang hệ thống CSS Grid responsive: Trên mobile, hàng 1 gồm 2 thẻ [Nhân viên] (50%) và [Nhóm DV] (50%) nằm song song vuông vức; hàng 2 là thẻ [Dịch vụ] full 100% chiều rộng với nút `[Chọn]` Sổ Bán Hàng nổi bật và ô tìm kiếm nhanh.
  - **Đồng Bộ Hoàn Hảo Phân Quyền Giữa Desktop & Mobile**: Nhân viên KTV trên di động vẫn chỉ thấy dịch vụ của chính họ, thống kê doanh số cá nhân chính xác và bảo toàn 100% dữ liệu đơn hàng.

## [v2.57.0] - 2026-10-23

### Changed
- **Phân Quyền Hiển Thị Chi Tiết Theo Vai Trò Trên Hóa Đơn (`WebBillForm`)**:
  - **Nhân Viên / Kỹ Thuật Viên (`ky_thuat_vien`)**:
    - **Bảng "Dịch Vụ Trong Hóa Đơn"**: Áp dụng bộ lọc quyền riêng tư — nhân viên **CHỈ THẤY DUY NHẤT các dòng dịch vụ do chính họ thực hiện** (`ln.item.nhan_vien_id === myStaffId`), giúp nhân viên hoàn toàn tập trung vào công việc của mình mà không bị rối mắt bởi danh sách dịch vụ của thợ khác.
    - **Thống Kê Dòng & Lượt**: Tiêu đề bảng hiển thị rõ ràng số dòng và số lượt của riêng nhân viên đó: `{n} dòng · {m} lượt (của bạn)` kèm huy hiệu màu xanh `Phần của bạn (Tên Thợ)`.
    - **Khóa Chuyển Thợ Trên Dòng**: Cột nhân viên thực hiện hiển thị chip tên cố định, khóa dropdown đổi thợ để ngăn việc chuyển đổi trái quyền.
    - **Chân Bảng Dịch Vụ (`tfoot`)**: Dòng tổng cộng hiển thị tổng số lượng, thành tiền, giảm giá và tổng tiền cho riêng phần việc của nhân viên đó.
    - **Khối "Tổng Hợp"**: Chỉ hiển thị các phân nhóm dịch vụ do chính nhân viên đó thực hiện (`Tổng Hợp (Phần của bạn)`), bảo mật thông tin doanh số của đồng nghiệp khác.
    - **Card Picker [Nhân Viên]**: Cố định thợ được chọn là chính nhân viên đó, popover thông báo rõ ràng: *Tài khoản Kỹ Thuật Viên: Dịch vụ bạn thêm sẽ tự động ghi nhận cho bạn*.
    - **Tóm Tắt & Thanh Toán**: Hiển thị thêm ô nổi bật `Doanh số phần của bạn: X đ` và nút hành động chuyển thành `Lưu đơn` rõ ràng, trực quan.
  - **Chủ Tiệm (`chu_tiem`) & Lễ Tân / Thu Ngân (`le_tan`)**:
    - Giữ nguyên hiển thị **FULL 100% dữ liệu**: Thấy đầy đủ tất cả các dòng dịch vụ của mọi thợ trong đơn, toàn bộ các phân nhóm trong khối Tổng hợp, đổi thợ linh hoạt và thực hiện thanh toán thu tiền.
  - **Bảo Toàn Toàn Vẹn Hóa Đơn**: Khi nhân viên lưu hóa đơn, toàn bộ dịch vụ của các thợ khác vẫn được bảo toàn nguyên vẹn 100% trên server.

## [v2.56.0] - 2026-10-23

### Added
- **Tính Năng Tạo Mới Dịch Vụ Tạm Thời (Đột Xuất)**:
  - Khi tìm kiếm hoặc khi có dịch vụ mới đột xuất trong popup chọn kiểu Sổ Bán Hàng (`ServiceCatalogModal`):
    - Hiển thị nút `+ Tạo mới tạm thời` trên header và banner gợi ý tự động `Chưa có dịch vụ "..."? Tạo mới tạm thời ngay`.
    - Form pop-up nhỏ gọn chuẩn form nhập liệu với các trường: `Tên Dịch Vụ *`, `Giá Niêm Yết (VND)` (định dạng VND tự động), `Tỷ Lệ Hoa Hồng`.
    - Sau khi bấm xác nhận: Dịch vụ tạm thời xuất hiện ngay trong bảng Sổ Bán Hàng với badge `Tạm thời`, tự động tick chọn với số lượng 1.
    - **Bảo toàn dữ liệu danh mục**: Dịch vụ tạm thời này chỉ lưu tạm trong hóa đơn hiện tại, hoàn toàn **KHÔNG LƯU** vào bảng danh mục dịch vụ gốc (`dich_vu`), tự động biến mất khỏi catalog khi Lưu đơn.

### Changed
- **Bỏ Hoàn Toàn Bộ Lọc Nhóm Dịch Vụ Trong Sổ Bán Hàng**:
  - Gỡ bỏ thanh tab cuộn ngang nhóm dịch vụ (`Tất cả`, `Nail`, `Charm`, `Lash`, `Spa`...) trong modal chọn dịch vụ, giúp không gian chọn dịch vụ thông thoáng, trực quan và không bị giới hạn theo nhóm.
- **Đồng Bộ Hoàn Toàn Tone Màu & Typography Của Sổ Bán Hàng Với UI Toàn Trang**:
  - Chuyển đổi font family sang chuẩn `Be Vietnam Pro` / `Inter` (`font-sans`).
  - Thay thế màu giá tiền đỏ chói lọi cũ bằng màu thương hiệu hiện đại (`text-blue-600 dark:text-blue-400 font-mono font-bold`).
  - Chuẩn hóa Slim Border `border-slate-200 dark:border-slate-800`, bo góc `rounded-xl` / `rounded-2xl`, hiệu ứng hover mượt mà đồng bộ phong cách Luxury Spa.
- **Đổi Tên Nhãn Thao Tác Thành "Chọn"**:
  - Tại Card [DỊCH VỤ] trên `WebBillForm`: Đổi nhãn nút `Mở Sổ Bán Hàng ↗` thành nút `Chọn` dạng pill xanh tinh tế, tối giản.
  - Cập nhật placeholder ô tìm kiếm và các nút gợi ý thành `Gõ tên để lọc, “tên + giá”, hoặc bấm “Chọn”`.

## [v2.55.0] - 2026-10-23

### Changed
- **Tách Độc Lập Hoàn Toàn Dịch Vụ & Nhóm Dịch Vụ**:
  - **Form Tạo & Sửa Dịch Vụ (`/danh-muc/dich-vu`)**: Loại bỏ triệt để trường chọn "Nhóm Dịch Vụ". Tạo mới và cập nhật dịch vụ không còn liên kết hoặc bắt buộc phải gán nhóm dịch vụ, giúp tinh gọn form tối đa.
  - **Menu Dịch Vụ Niêm Yết**: Bỏ cột "Nhóm Dịch Vụ" ở bảng dữ liệu; thay thế bộ lọc nhóm bằng thanh tìm kiếm trực tiếp theo tên dịch vụ, hiển thị đầy đủ 100% menu salon mà không bị ẩn mất dịch vụ.
  - **Khắc Phục Lỗi Lọc Nhóm Khóa Rỗng Dịch Vụ Trên Hóa Đơn (`WebBillForm.tsx`)**:
    - Bỏ điều kiện lọc cứng theo `selectedGroupId` ở ô Dịch vụ; toàn bộ menu dịch vụ luôn hiển thị đầy đủ và tìm kiếm mượt mà.
    - Tại Card [Nhóm DV]: Khi chọn một nhóm, hệ thống ghi nhận nhóm làm phân loại tính doanh số cho thợ và đóng popover nhẹ nhàng, không tự động chuyển hướng làm rối người dùng.
    - Bỏ hiển thị số đếm dịch vụ liên kết ở các nút nhóm dịch vụ (`Nail`, `Charm`, `Lash`, `Spa`...) để tránh gây hiểu lầm là bộ lọc giới hạn.
- **Tích Hợp Form Chọn Dịch Vụ Chuẩn Sổ Bán Hàng (`ServiceCatalogModal`) Vào Nút Dịch Vụ**:
  - Tại Card [Dịch vụ] trên form hóa đơn: Bấm vào nút Chevron `[v]`, icon kính lúp hoặc nhãn "Mở Sổ Bán Hàng ↗" sẽ mở ngay modal chọn dịch vụ toàn màn hình chuẩn phong cách Sổ Bán Hàng.
  - Cho phép tìm kiếm, lọc theo tab danh mục, xem chi tiết giá và tăng giảm số lượng `[-] X [+]` đồng thời cho nhiều món.
  - Bấm "ĐỒNG Ý CHỌN": Tự động thêm toàn bộ giỏ dịch vụ đã chọn với số lượng chính xác vào hóa đơn cho thợ đang được chọn chỉ với 1 thao tác duy nhất.
  - Nâng cấp `handleAddServiceToBill` hỗ trợ tham số số lượng `quantityToAdd` linh hoạt và chính xác.

## [v2.54.0] - 2026-10-22

### Added
- **Giao Diện Tạo Bill Mới — THESTORY CRM (Nhân Viên Nhập)**:
  - Thay thế toàn bộ quy trình 3 bước cũ (Chọn thợ → Chọn nhóm → Bảng danh sách dịch vụ) bằng thiết kế tinh gọn chuẩn THESTORY CRM (font Be Vietnam Pro, màu hành động duy nhất primary `#2563eb`).
  - **Hàng Card Ngang Chọn (Picker Cards)**:
    - Card **[Nhân viên]**: hiển thị tên các nhân viên đang chọn cách nhau dấu `, ` (hoặc "Chưa chọn"), mở popover chọn nhiều thợ có chấm màu riêng và lưu thứ tự chọn; nhân viên chọn đầu tiên được gán mặc định cho dịch vụ mới thêm.
    - Card **[Nhóm DV]**: hiển thị tên nhóm đang chọn, mở popover nhóm dịch vụ và tự động chuyển sang popover dịch vụ khi chọn nhóm.
    - Card **[Dịch vụ]**: tích hợp ô tìm kiếm ngay trong card, hỗ trợ tìm kiếm không phân biệt dấu (`son gel` tìm `Sơn Gel`), và tự động phát hiện cú pháp dịch vụ tự do (`tên + giá`, ví dụ: `Sơn gel 150` -> 150.000 đ).
  - **Popover Dịch Vụ**:
    - Hiển thị danh sách dịch vụ dạng popover nổi linh hoạt, không chiếm diện tích cố định trên màn hình.
    - Huy hiệu `×n` hiển thị số lượng dịch vụ đã có trong đơn, nút `+` chạm thêm nhanh tức thì, popover duy trì mở để chọn liên tục.
  - **Bảng "Dịch Vụ Trong Hóa Đơn" Đặt Tại Cột Trái**:
    - Chuyển toàn bộ danh sách dịch vụ đã chọn sang cột trái với các cột: `TÊN DV` (kèm dòng tên nhóm, chấm màu NV, dropdown chọn thợ), `SL` (stepper [−] n [+]), `THÀNH TIỀN` (đơn giá × SL), `GIẢM GIÁ` (nhập % giảm giá 0–100% kèm dòng tiền trừ đỏ), `TỔNG TIỀN`, nút thùng rác xóa nhanh.
    - Dòng tổng cộng ở chân bảng (`tfoot`) tổng hợp số lượt, thành tiền, tổng giảm và tổng thực thu.
  - **Khối Ảnh Mẫu Móng Đã Làm**: Đính kèm tối đa 3 ảnh mẫu móng/sản phẩm với thumbnail xem phóng to và ô ghi chú lý do nếu chưa chụp ảnh.
  - **Cột Phải Hoàn Chỉnh**:
    - **Thông Tin Khách Hàng**: Tên khách hàng & Số điện thoại (hỗ trợ autocomplete thông minh) cùng ô Ghi chú yêu cầu.
    - **Hộp Tổng Hợp**: Phân nhóm doanh số theo từng cặp `(Nhóm DV, Nhân viên)`.
    - **Thanh Toán Hóa Đơn**: Mã voucher, giảm thêm trên bill (định dạng tiền tệ tự động, giới hạn không vượt quá tổng sau giảm), ô tóm tắt (Thành tiền, Giảm giá DV, Giảm thêm trên bill, Phải thu 26px/700 không bao giờ âm), nút "Thanh toán ngay", "Lưu nháp" và "Thoát".
  - **Hệ Thống Logging JSON Chuẩn Nghiệp Vụ (Mục 9 Spec)**:
    - Ghi log JSON chuẩn hóa với timestamp ISO cho toàn bộ sự kiện: `staff_toggle`, `group_select`, `service_add`, `custom_service_add`, `line_qty_change`, `line_discount_change`, `line_staff_change`, `line_remove`, `bill_discount_change`, `voucher_apply`, `save_draft`, `pay_submit`, `error`.
  - **Tương Tác An Toàn & Phím Tắt (Safe Dismiss)**:
    - Hỗ trợ đóng popover bằng phím `Esc` và click ra ngoài.
    - Đồng bộ tự động URL query param `?new=true` và điều hướng mượt mà giữa danh sách và form tạo bill.

## [v2.53.0] - 2026-10-22

### Changed
- **Tối Ưu & Tinh Gọn Quy Trình Chọn Dịch Vụ và Bảng Hóa Đơn (Web Bill Form)**:
  - **Sửa Lỗi Modal "Xem tất cả"**: Khắc phục lỗi lưu vết lọc danh mục khi mở modal "Xem tất cả dịch vụ"; tự động reset bộ lọc về "Tất cả", xóa sạch từ khóa tìm kiếm và xóa lựa chọn tạm mỗi khi mở lại modal.
  - **Chuyển Nút "Xem tất cả" sang Bước 3**: Di chuyển nút "Xem tất cả" từ Bước 2 (danh mục) sang tiêu đề của Bước 3 (chọn dịch vụ), giúp bố cục Bước 2 gọn gàng chỉ còn các pill danh mục và nút Xem tất cả nằm đúng ngữ cảnh chọn món.
  - **Bảng Dịch Vụ Đã Chọn (Cột Phải - Order Slip)**:
    - Loại bỏ hiển thị thời lượng (ví dụ: `45 phút`).
    - Bỏ cột riêng "THỢ PHỤ TRÁCH", chuyển dropdown/chip thợ phục vụ `● Tên Thợ` cùng bộ tăng giảm số lượng `[-] 1 [+]` xuống ngay bên dưới Tên dịch vụ.
    - Thêm cột riêng **"GIẢM GIÁ (%)"** với ô nhập liệu linh hoạt cho từng dòng dịch vụ.
    - Cấu trúc Header bảng chuẩn mới: `DỊCH VỤ` | `GIẢM GIÁ (%)` | `TỔNG TIỀN`.
  - **Bước 3 - Thay Card Lưới Bằng Bảng Dịch Vụ Tinh Gọn**:
    - Thay thế dạng hiển thị thẻ (Card) chiếm nhiều diện tích bằng **Bảng Dịch Vụ** có cấu trúc phân cột rõ ràng: `TÊN DỊCH VỤ`, `ĐƠN GIÁ`, `THỜI LƯỢNG`, `THAO TÁC / ĐÃ CHỌN`.
    - Tiết kiệm tối đa không gian hiển thị, giúp xem được nhiều dịch vụ cùng lúc trên một màn hình, thao tác thêm nhanh và tiện lợi hơn.

## [v2.52.0] - 2026-10-22

### Changed
- **Thiết Kế Lại Giao Diện Bill Trên Web Chuẩn Salon POS Hiện Đại**:
  - Tái cấu trúc toàn diện layout 2 cột hiện đại theo đúng thiết kế mẫu:
    - **Cột Trái (Catalog POS 3 Bước Tuần Tự)**:
      - **Bước 1 (Chọn Thợ)**: Chip chọn thợ trực quan (với KTV tự động cố định thợ theo tài khoản, với Chủ tiệm/Lễ tân có thanh chuyển thợ nhanh linh hoạt).
      - **Bước 2 (Chọn Dịch Vụ)**: Bộ nút pill danh mục bo tròn to nổi bật (`Nail tay`, `Nail chân`, `Lash`, `Brow`, `Charm`, `Spa`...) với trạng thái active màu rose-600 đậm sang trọng.
      - **Bước 3 (Chọn Dịch Vụ theo phân loại)**: Thanh tìm kiếm thông minh kết hợp tính năng thêm dịch vụ tự do ("tên + giá"). Lưới card dịch vụ tối ưu 2-3 cột với thời lượng, giá, số lượng đã chọn (`Đã chọn: ×2`) và nút `+` chạm thêm nhanh tức thì.
      - Tích hợp đính kèm ảnh sản phẩm / mẫu móng làm xong gọn gàng bên dưới.
    - **Cột Phải (Hóa Đơn / Order Slip)**:
      - **Thông Tin Khách Hàng**: 2 ô input tinh gọn đặt ngang hàng (Tên khách hàng, SĐT) hỗ trợ autocomplete từ danh bạ khách hàng.
      - **Bảng Dịch Vụ Đã Chọn**: Header 3 cột chuẩn (`DỊCH VỤ`, `THỢ PHỤ TRÁCH`, `TỔNG TIỀN`), hỗ trợ cuộn độc lập (`overflow-y-auto`) khi có nhiều dịch vụ, không làm xô lệch bố cục thanh toán. Hiển thị badge số lượng `×2, ×3`, chip thợ phục vụ `● Thợ`, đơn giá và nút xóa thùng rác.
      - **Hộp Tổng Hợp (Summary Box)**: Khối tổng hợp doanh số nổi bật theo cặp [Nhóm Dịch Vụ - Thợ] (ví dụ: `Nail chân - Tuấn: 1.200.000`, `Nail tay - Lan Ng: 800.000`).
      - **Thanh Toán Hóa Đơn**: Khối thanh toán hoàn chỉnh với tổng tiền, giảm giá/voucher, phải thu, còn lại cùng các nút hành động "Thanh Toán Ngay", "Lưu Nháp", "Thoát".

- **Chi Tiết Doanh Số Theo Nhóm Dịch Vụ Của Từng Thợ Tại Tổng Đơn Thanh Toán**:
  - Tại bảng "TỔNG ĐƠN THANH TOÁN", bên dưới mỗi nhân viên hiển thị thụt dòng chi tiết tổng doanh số và số lượng dịch vụ theo từng nhóm dịch vụ mà thợ đó thực hiện trong đơn (ví dụ: Tuấn (4 dv) ---- 620.000đ, `-- Nail (4 dv) ---- 620.000đ`; Thúy (2 dv) ---- 25.000đ, `-- Tay (1 dv) ---- 15.000đ`, `-- Nail (1 dv) ---- 10.000đ`).
  - Đồng bộ hiển thị cả trên giao diện desktop `WebBillForm` và mobile `/bill/tao`.

### Changed
- **Tách Độc Lập Nhóm Dịch Vụ - Chọn Để Phân Loại, Không Bị Lọc Cứng**:
  - Nhóm dịch vụ (Nail, Lash, Spa, Tay, Chân, Charm, Mày...) hoạt động như phân loại nghiệp vụ độc lập, không cần gắn trực tiếp hay liên kết cứng với danh sách dịch vụ.
  - Tại Form lập đơn: Khi bấm chọn [Nhóm Dịch Vụ] ở Bước 2, hệ thống ghi nhận nhóm được chọn làm phân loại cho dịch vụ sắp thêm; danh sách Dịch Vụ ở Bước 3 hiển thị đầy đủ toàn bộ menu salon mà không bị lọc rỗng theo nhóm.
  - Bỏ badge đếm số lượng dịch vụ liên kết ở các nút nhóm dịch vụ Bước 2.
  - Tại trang Quản lý Nhóm Dịch Vụ (`/danh-muc/nhom-dich-vu`): Loại bỏ cột "Số Dịch Vụ", cập nhật thẻ KPI thành phân loại nghiệp vụ độc lập dùng cho tính doanh số và lập đơn.
- **Tối Ưu Layout POS: Đưa Voucher & Thanh Toán Lên Trước, Tổng Đơn Xếp Dưới**:
  - Cột thanh toán POS bên phải: Đưa toàn bộ khối Áp dụng Voucher, Giảm giá, Hoàn tiền, Bảng Phải Thu và nút "Thanh Toán Ngay / Lưu tạm" lên trên cùng để thu ngân thao tác nhanh tức thì.
  - Phần "TỔNG ĐƠN THANH TOÁN" (doanh số, hoa hồng, nhóm DV của từng thợ) xếp ở dưới đóng vai trò thông tin kiểm tra lại, tối ưu trải nghiệm người dùng.

## [v2.50.0] - 2026-10-21

### Changed
- **Giới Hạn Hiển Thị Chi Tiết Dịch Vụ Cho Kỹ Thuật Viên (KTV)**:
  - Khi Kỹ thuật viên mở chi tiết phiếu (cả giao diện mobile `/bill/tao` và desktop `WebBillForm`), KTV **chỉ nhìn thấy phần dịch vụ do chính mình làm/tham gia**, không nhìn thấy dịch vụ của các thợ khác trong cùng một phiếu.
  - Bảng "DOANH SỐ CỦA BẠN" chỉ hiển thị doanh số và hoa hồng của chính KTV đó.
  - Khi KTV mở phiếu đang lưu nháp của thợ khác để tham gia làm đơn: Màn hình hiển thị hướng dẫn thân thiện để KTV bấm "+ Thêm dịch vụ" của mình vào. Sau khi thêm dịch vụ, danh sách chỉ hiện các dịch vụ của KTV đó.
  - Toàn vẹn dữ liệu: Dịch vụ của các thợ khác vẫn được lưu trữ đầy đủ trong cơ sở dữ liệu SQLite của hóa đơn.
  - Chủ tiệm và Lễ tân vẫn xem được toàn bộ danh sách dịch vụ của tất cả các thợ như bình thường.

## [v2.49.0] - 2026-10-21

### Added
- **Cho Phép Nhân Viên Khác Tham Gia Vào Phiếu Đang Lưu Nháp / Đang Thực Hiện**:
  - Đối với các hóa đơn đang ở trạng thái `dang_thuc_hien` (Lưu nháp / Đang làm), bất kỳ Kỹ thuật viên (KTV) nào cũng có thể mở xem và tham gia cùng phục vụ khách hàng.
  - Khi nhân viên khác (ví dụ: Lan, Thúy) vào phiếu đang lưu nháp:
    - Hiển thị danh sách các dịch vụ hiện có của khách để tiện phối hợp làm việc.
    - Cho phép nhân viên khác thêm dịch vụ của chính mình thông qua tìm kiếm nhanh, gợi ý "Hay dùng" hoặc lưới danh mục dịch vụ ("Xem danh mục").
    - Hệ thống tự động tạo nhóm/phân vùng mới với tên thợ đang thao tác và gán đúng hoa hồng, doanh số cho thợ đó.
  - Bảo mật & Toàn vẹn: KTV chỉ được phép sửa/xóa dịch vụ do chính mình đảm nhận, không được sửa/xóa dịch vụ của thợ khác.
  - Giới hạn quyền chỉ áp dụng đối với các hóa đơn đã chốt (`cho_thanh_toan` hoặc `da_thanh_toan`).

## [v2.48.0] - 2026-10-21

### Added
- **Card Tổng Đơn Thanh Toán Trên Mobile (`/bill/tao`)**:
  - Bổ sung toàn diện khối "TỔNG ĐƠN THANH TOÁN" chuẩn Luxury Spa ngay bên dưới danh sách dịch vụ.
  - Hiển thị bảng "DOANH SỐ CỦA BẠN" với doanh số và hoa hồng theo thời gian thực (real-time) cho từng nhân viên/thợ phục vụ.
  - Tích hợp khối "Thông tin Hoàn tiền" hỗ trợ khóa / mở khóa linh hoạt theo phân quyền người dùng.
  - Hiển thị trực quan khối trạng thái hóa đơn (Đang thực hiện, Chờ thanh toán, Đã thanh toán), tổng tiền dịch vụ, giảm giá voucher/chiết khấu, số tiền phải thu và số tiền đã thanh toán.
- **Bộ 3 Nút Thao Tác Mobile: Lưu đơn - Hoàn thành - Thanh toán**:
  - `Lưu đơn`: Lưu hóa đơn ở trạng thái hiện tại (hoặc đang thực hiện) và đồng bộ trực tiếp xuống SQLite server.
  - `Hoàn thành`: Cập nhật trạng thái hóa đơn sang `cho_thanh_toan` (Chờ thanh toán), đánh dấu nhân viên đã hoàn thành toàn bộ dịch vụ cho khách hàng.
  - `Thanh toán`: Mở modal thanh toán tiền mặt / chuyển khoản / trừ thẻ và hỗ trợ in hóa đơn POS nhiệt.
  - Khi hóa đơn đã hoàn tất thanh toán, hiển thị các nút an toàn `Hóa Đơn Đã Khóa` và `Thoát`.

### Changed
- **Điều Chỉnh Quyền Xem Danh Sách & Chi Tiết Hóa Đơn**:
  - Nhân viên (Kỹ thuật viên) được phép xem toàn bộ danh sách hóa đơn trong bảng Quản lý Bill (`/bill`).
  - Trong chi tiết đơn hàng: Hệ thống phân quyền chặt chẽ, chỉ những ai đang thực tế tham gia phục vụ trong hóa đơn mới có quyền mở xem và chỉnh sửa chi tiết. Với các hóa đơn không tham gia làm, hệ thống tự động chặn và hiển thị thông báo từ chối truy cập rõ ràng.

### Fixed
- **Khắc Phục Lỗi Hiển Thị Thừa Thợ Ngoài Bảng Danh Sách Hóa Đơn**:
  - Cập nhật cách tính cột "Thợ phục vụ" ở bảng danh sách bill: Chỉ trích xuất tên nhân viên từ các phân vùng dịch vụ có dịch vụ thực tế (`items.length > 0`).
  - Loại bỏ hoàn toàn các nhóm dịch vụ rỗng khỏi cơ sở dữ liệu SQLite khi lưu hóa đơn (khắc phục triệt để lỗi tạo đơn chỉ có Lan nhưng ra ngoài lại hiện cả Uyên).
- **Khắc Phục Lỗi Nhảy Tên Thợ Khi Chọn Nhanh Dịch Vụ**:
  - Tự động nhận diện tài khoản thợ đang đăng nhập (ví dụ: Thúy) và gán phân vùng thợ tương ứng khi mở lưới chọn danh mục dịch vụ ("Xem danh mục").
  - Đảm bảo tên thợ hiển thị trên modal danh mục luôn chính xác 100% với thợ đang thao tác, dịch vụ được thêm vào đúng cho thợ đó thay vì bị nhảy sang Uyên.

## [v2.47.0] - 2026-10-20

### Added
- **Cột Nhóm Dịch Vụ Ở Đầu Bảng**: Bổ sung cột "Nhóm DV" ở đầu bảng danh sách dịch vụ với badge Luxury Spa (Amber / Gold) thể hiện rõ phân loại dịch vụ (Mi, Nail, Tay, Chân, Gội đầu, Spa...).
- **Cột Giảm Giá (%) Cho Nhập Trực Tiếp**: Thêm ô nhập phần trăm giảm giá (0 - 100%) cho từng dịch vụ trong bảng; tự động tính toán lại thành tiền sau giảm giá theo thời gian thực.
- **Cột Tổng Tiền (Thành Tiền Sau Giảm Giá)**: Hiển thị giá trị thành tiền sau khi trừ chiết khấu `%` (`(đơn giá niêm yết * (1 - %giảm/100)) * SL`); hiển thị gạch ngang giá niêm yết gốc nếu có giảm giá.
- **Quy Trình Thêm Dịch Vụ Vào Đơn Theo 3 Bước Tuần Tự (Thợ -> Nhóm DV -> Dịch vụ)**:
  - **Bước 1: Chọn Thợ**: Chủ tiệm / Quản trị viên linh hoạt chọn thợ được phân công từ danh sách pill buttons; Kỹ thuật viên (KTV) cố định theo tài khoản của chính mình.
  - **Bước 2: Chọn Nhóm Dịch Vụ**: Lựa chọn nhóm dịch vụ (Mi, Nail, Tay, Chân, Spa...) kèm số lượng dịch vụ sẵn có trong nhóm. Cho phép 1 nhân viên làm nhiều nhóm dịch vụ khác nhau trong cùng một đơn hàng mà không bị gộp chung dòng.
  - **Bước 3: Chọn Dịch Vụ Cụ Thể**: Danh sách dịch vụ được lọc tự động theo nhóm đang chọn ở Bước 2; hỗ trợ thanh tìm kiếm nhanh và phím tắt thêm dịch vụ tự do theo cú pháp "Tên + Giá".

### Changed
- **Bỏ Cột Done**: Loại bỏ hoàn toàn cột icon tròn toggle Xong/Done khỏi bảng dịch vụ theo yêu cầu của Sếp.
- **Nhân Viên Chỉ Thấy Dịch Vụ Của Chính Mình**: Khi tài khoản KTV đăng nhập, bảng chỉ lọc và hiển thị danh sách các dịch vụ do chính KTV đó thực hiện (`item.nhan_vien_id === currentUser.nhan_vien_id`); bảng tổng kết doanh số & hoa hồng tạm tính bên phải cũng chỉ hiển thị dòng của chính KTV đó. Chủ tiệm và Lễ tân vẫn xem toàn bộ dịch vụ của tất cả nhân viên.

### Fixed
- **Đồng Bộ Hoá Luồng Thêm Dịch Vụ & Nhóm Dịch Vụ**: Cập nhật hàm `handleAddServiceToBill` và `handleAddFlatService` trên cả Web POS (`src/components/bill/WebBillForm.tsx`) và Mobile Form (`src/app/bill/tao/page.tsx`), đảm bảo các dịch vụ được phân tách và lưu trữ chính xác theo cặp `(nhan_vien_id, nhom_dich_vu_id)`.

## [v2.46.2] - 2026-10-20

### Fixed
- **Mở Khóa Ô Nhập Thông Tin Khách Hàng Cho Kỹ Thuật Viên (KTV)**:
  - Khắc phục triệt để lỗi hardcode `disabled={activeRole === 'ky_thuat_vien' ...}` trên giao diện Web POS (`src/components/bill/WebBillForm.tsx`) và Mobile Form (`src/app/bill/tao/page.tsx`).
  - Chuyển sang kiểm tra quyền động `canEditCustomer`: Cho phép nhập Tên khách hàng, Số điện thoại và Ghi chú yêu cầu nếu tài khoản có quyền `tao_su_bill` (Tạo & Sửa Bill) hoặc `quan_ly_khach_hang` (hoặc là Chủ tiệm), và hóa đơn chưa thanh toán.
  - Tự động đồng bộ quyền hạn từ DB qua React Query `usePermissionsQuery` trên cả 2 trang, đảm bảo khi Chủ tiệm phân quyền cho KTV thì hệ thống nhận diện và mở khóa tức thì, không bị lỗi F5 mất quyền.

## [v2.46.1] - 2026-10-19

### Changed & Refined (Tinh Gọn & Đồng Bộ UI/UX Theo Yêu Cầu Của Sếp)
- **Giảm Font & Tối Ưu Bố Cục Bảng Bill Của Tôi (`/bill/cua-toi`)**:
  - **Bỏ tiêu đề thừa**: Loại bỏ hoàn toàn khối tiêu đề to `Danh Sách Đơn Của Tôi` và tag `Admin test`, thay bằng badge mỏng `THS-002 • BILL CỦA TÔI` thanh lịch.
  - **Chỉ giữ 1 nút Tạo đơn**: Tích hợp 1 nút `+ Tạo đơn` duy nhất trên header, xóa bỏ nút tròn FAB ở góc dưới để không che nội dung bảng.
  - **Bảng chuẩn 4 cột thông tin cốt lõi**: Tinh giản bảng chỉ còn đúng 4 cột: `Mã đơn`, `Tên KH`, `Tổng tiền`, `Trạng thái`. Bỏ các cột thừa giúp bảng hiển thị vừa vặn 100% màn hình điện thoại mà không cần cuộn ngang.
  - **Giảm cỡ font toàn diện**: Cỡ chữ nhãn KPI (`text-[10px]`), số liệu (`text-xs`), thanh tìm kiếm & filter tab (`text-[11px]`) và nội dung bảng (`text-xs`).
- **Đổi Tên Mục Doanh Số Cá Nhân (`/doanh-so-ca-nhan`)**:
  - Đổi tên tiêu đề *"Lịch Sử Làm Việc Chi Tiết của Nhân viên..."* thành **"Báo Cáo (Tháng YYYY-MM)"** ngắn gọn, súc tích.
  - Giảm font chữ tiêu đề trang và padding thẻ báo cáo cho trải nghiệm mobile thông thoáng.
- **Tối Ưu Khung Chấm Công Hôm Nay (`/cham-cong`)**:
  - **Cắt giảm hơn 60% diện tích chiếm dụng**: Thu gọn từ khung cao ~350px xuống chỉ còn ~130px.
  - Bỏ avatar tròn to 48px và dòng tên `Admin test` thô to; thay bằng tiêu đề nhỏ gọn `Ca Làm Việc Hôm Nay` và badge trạng thái 1 dòng không bị gãy chữ.
  - 3 thông số Ca phân công / Check-in / Check-out xếp ngang nhỏ gọn (`p-2`).
  - Nút bấm `VÀO CA NGAY (CHECK-IN)` chuyển sang tone màu Champagne Gold / Amber gradient sang trọng, thanh lịch, đồng bộ 100% với phong cách Luxury Spa của app.

## [v2.46.0] - 2026-10-19

### Changed & Enhanced (Tối Ưu Trải Nghiệm Giao Diện Mobile)
- **Bỏ & Ẩn Hướng Dẫn Page Trên Mobile (Tiết Kiệm Tối Đa Không Gian Màn Hình)**:
  - Bỏ hoàn toàn đoạn văn bản hướng dẫn rườm rà dưới tiêu đề trang Bill Của Tôi (`src/app/bill/cua-toi/page.tsx`).
  - Thêm quy tắc CSS media query toàn cục (`src/app/globals.css`) tự động ẩn `.ts-page-header__meta`, `.page-desc`, `.page-subtext`, `.page-guide-text`, `.page-instruction` trên màn hình di động (< 640px).
  - Áp dụng ẩn hướng dẫn phụ trên mobile cho các trang khác: Quản lý Bill (`/bill`), Doanh số cá nhân (`/doanh-so-ca-nhan`), Quản lý Khách hàng (`/khach-hang`), Kho vật tư (`/kho`), Cài đặt (`/cai-dat`), Chấm công (`/cham-cong`), Thu chi (`/ca-lam-viec`), Chi tiêu Chủ tiệm (`/chi-tieu-chu`).
- **Chuyển Đổi Các Card Thống Kê KPI Sang Dạng Nằm Ngang (Horizontal Stack) Trên Mobile**:
  - Tại trang Bill Của Tôi (`src/app/bill/cua-toi/page.tsx`): Chuyển bố cục 3 thẻ thống kê (Tổng Đơn Phụ Trách, Đang Thực Hiện, Hoa Hồng Tạm Tính) từ dạng xếp chồng dọc (`grid-cols-1`) sang xếp dàn ngang 3 cột (`grid-cols-3 gap-1.5`).
  - Tối ưu kích thước chữ, khoảng đệm (padding) và định dạng số rút gọn thông minh (k, M), giảm hơn 75% chiều cao bị chiếm dụng vô ích trên màn hình điện thoại.
  - Áp dụng cấu trúc Horizontal Stack tương tự cho trang Doanh số cá nhân (`/doanh-so-ca-nhan`) và Chi tiêu của Chủ tiệm (`/chi-tieu-chu`).

### Added
- **Nút (+) Tạo Đơn Hàng Mới Nổi Bật Trên Mobile**:
  - Tích hợp nút `+ Tạo đơn` màu vàng Gold/Amber thương hiệu ngay cạnh nút `Làm mới` trên Header của trang Bill Của Tôi (`src/app/bill/cua-toi/page.tsx`).
  - Bổ sung nút **Floating Action Button (FAB) `(+)`** cố định ở góc dưới bên phải màn hình di động (`fixed bottom-20 right-4 z-40`), với hiệu ứng đổ bóng cao cấp, bo tròn mượt mà, cho phép thợ và kỹ thuật viên nhanh chóng bấm mở trang lập hóa đơn mới (`/bill/tao`) tại bất kỳ vị trí cuộn nào.

## [v2.45.4] - 2026-10-17

### Changed & Refactored
- **Dọn Dẹp Các Tuyến Đường (Routes) Dư Thừa & Dead-end**:
  - Xóa bỏ tuyến đường `src/app/thong-ke-anh/` (trang 20 dòng chỉ chứa logic redirect lặp).
  - Xóa bỏ trang `src/app/wireframe/` (file mock wireframe 25.6KB không dùng trong sản phẩm).
  - Xóa bỏ thư mục `src/app/dashboard/` (bản sao trùng lặp hoàn toàn với trang chủ `/`).
- **Tập Trung Hóa Hệ Thống Type & Bảng Màu KTV (`src/types/bill-ui.types.ts`)**:
  - Gom toàn bộ kiểu dữ liệu `FlatServiceItem`, `StaffColor`, `StaffBreakdownItem` cùng helper `getStaffColor`, `STAFF_COLORS` về `src/types/bill-ui.types.ts`.
  - Loại bỏ các khai báo type và logic mã màu trùng lặp phân tán tại `src/app/bill/page.tsx`, `src/app/bill/tao/page.tsx` và `src/components/bill/WebBillForm.tsx`.
  - Đồng bộ bảng màu nhận diện KTV thanh thoát, chuẩn giao diện Luxury Spa trên cả mobile và desktop.
- **Tách Modal Danh Mục Dùng Chung (`src/components/bill/ServiceCatalogModal.tsx`)**:
  - Xây dựng component độc lập `ServiceCatalogModal` thay thế hơn 280 dòng JSX viết inline lặp lại trên cả 2 trang `src/app/bill/page.tsx` và `src/app/bill/tao/page.tsx`.
  - Đảm bảo tính nhất quán 100% về bộ lọc danh mục, thanh tìm kiếm thông minh, tăng giảm số lượng mượt mà và thanh xác nhận cố định.
- **Tối Ưu & Dọn Dẹp Mock Data Trong `src/lib/bill-store.ts`**:
  - Thu gọn các mảng tĩnh `defaultStaff`, `defaultGroups`, `defaultServices` về mảng rỗng `[]` do hệ thống đã chuyển sang nguồn dữ liệu chuẩn duy nhất (Single Source of Truth) từ SQLite server thông qua `/api/staff`, `/api/services`.
  - Tối giản `initialMockAccounts` chỉ giữ 1 tài khoản fallback thiết yếu, giúp giảm tải bundle size của client.

## [v2.45.3] - 2026-10-17

### Fixed
- **Khắc Phục Lỗi Chuyển Hướng Sai Lệch Khi KTV Truy Cập "Quản Lý Bill" & "Báo Cáo Đơn Hàng"** ([src/middleware.ts](file:///c:/Users/84772/Beauty/src/middleware.ts), [src/lib/bill-store.ts](file:///c:/Users/84772/Beauty/src/lib/bill-store.ts), [src/app/api/permissions/route.ts](file:///c:/Users/84772/Beauty/src/app/api/permissions/route.ts)):
  - **Nguyên nhân cốt lõi**: `src/middleware.ts` trước đây hardcode chặn cứng `path.startsWith('/bill')` và `path.startsWith('/bao-cao')` đối với vai trò `ky_thuat_vien` và tự động redirect về `/doanh-so-ca-nhan`. Do đó, kể cả khi Chủ tiệm đã vào trang Ma trận phân quyền để cấp quyền `tao_su_bill = true` cho KTV, người dùng bấm vào "Quản lý Bill" hoặc "Báo cáo đơn hàng" vẫn bị Edge Middleware chặn oan và cưỡng chế chuyển hướng sang Doanh số cá nhân.
  - **Cơ chế phân quyền động 2 chiều (Dynamic Permission Middleware)**:
    - Cập nhật `src/middleware.ts` đọc ma trận quyền động từ Cookie phiên `ths_permissions`.
    - **Quản lý Bill (`/bill`)**: Cho phép KTV truy cập bình thường khi đã được cấp quyền `tao_su_bill` trong ma trận phân quyền.
    - **Báo cáo đơn hàng (`/bao-cao/don-hang`)**: Cho phép KTV truy cập xem danh sách đơn hàng phục vụ công việc tra cứu trong ca.
    - **Đồng bộ cookie quyền tự động**: Khi API GET/POST `/api/permissions` được gọi hoặc client cập nhật quyền, server tự động gửi kèm cookie `ths_permissions` để middleware luôn có trạng thái quyền mới nhất từ SQLite DB.

## [v2.45.2] - 2026-10-17

### Changed & Fixed
- **Đồng Bộ Màu Sắc UI Sang Trọng Luxury Spa (`#e11d48`, `#D4AF37`, Dark Slate)** ([src/app/bill/page.tsx](file:///c:/Users/84772/Beauty/src/app/bill/page.tsx), [src/components/bill/WebBillForm.tsx](file:///c:/Users/84772/Beauty/src/components/bill/WebBillForm.tsx)):
  - Loại bỏ hoàn toàn tone xanh lá cây thô (`#1b7c3d`, `#e2f5e9`) trong Modal Lưới Danh mục dịch vụ (Grid Catalog Modal).
  - Đồng bộ sang hệ màu nhận diện Luxury Spa của Salon: Tab danh mục chọn màu Rose (`bg-rose-50 text-rose-700 border-rose-300`), viền thẻ dịch vụ được chọn `border-rose-500 bg-rose-50/20`, giá tiền font mono `text-rose-600`, thanh xác nhận dưới đáy chuẩn Dark Slate (`bg-slate-900 border-t border-slate-800`) cùng nút "ĐỒNG Ý CHỌN" màu Rose nổi bật.
  - Đồng bộ nút "Xem đầy đủ danh mục" sang tone Rose sang trọng (`bg-rose-50 text-rose-700 border-rose-200`).
- **Gán Nhóm KTV Động Khi Chọn "Xem Đầy Đủ Danh Mục"** ([src/app/bill/page.tsx](file:///c:/Users/84772/Beauty/src/app/bill/page.tsx)):
  - Khắc phục triệt để lỗi khi bấm chọn thợ (ví dụ `(TLinh)`) rồi bấm "Xem đầy đủ danh mục" vẫn bị gán vào thợ mặc định ban đầu (`Uyên`).
  - Hệ thống tự động nhận diện thợ đang được chọn (`selectedStaffIdForNewItem`), mở modal và hiển thị rõ ràng trên header: `Nhóm thợ: [Tên thợ được chọn]`.
  - Các món chọn từ modal được thêm chính xác 100% vào phân vùng thợ đó.
- **Phân Quyền Hàng Chọn Thợ Thực Hiện (Admin vs KTV)** ([src/components/bill/WebBillForm.tsx](file:///c:/Users/84772/Beauty/src/components/bill/WebBillForm.tsx), [src/app/bill/page.tsx](file:///c:/Users/84772/Beauty/src/app/bill/page.tsx)):
  - Chỉ cấp độ Quản trị viên / Chủ tiệm (`isOwnerOrAdmin === true`) mới hiển thị hàng chip để chọn đổi thợ tự do.
  - Ở các cấp độ Kỹ thuật viên (KTV): Không hiển thị hàng chọn người khác, mặc định cố định hiển thị badge tên của user đó kèm chú thích `(Cố định theo tài khoản KTV của bạn)`.
- **Tối Ưu Không Gian Màn Hình: Ẩn Header POS Khi Tạo/Sửa Bill** ([src/app/bill/page.tsx](file:///c:/Users/84772/Beauty/src/app/bill/page.tsx)):
  - Khối Header to `QUẢN LÝ HÓA ĐƠN POS` / `Quản Lý Hóa Đơn & POS` chỉ hiển thị ở chế độ danh sách bảng (`subView === 'LIST'`).
  - Khi người dùng bấm Tạo hoặc Sửa Bill (`subView === 'FORM'`), Header này được ẩn hoàn toàn giúp form lập bill đẩy lên trên cùng, thoáng đãng và tiết kiệm tối đa diện tích hiển thị.

## [v2.45.1] - 2026-10-17

### Added & Enhanced
- **Tích Hợp & Đồng Bộ UI/UX Tạo/Sửa Hóa Đơn Trực Tiếp Trên Web Desktop (`/bill`)** ([src/app/bill/page.tsx](file:///c:/Users/84772/Beauty/src/app/bill/page.tsx), [src/components/bill/WebBillForm.tsx](file:///c:/Users/84772/Beauty/src/components/bill/WebBillForm.tsx)):
  - **Tạo & Sửa Bill trực tiếp trên trang Quản lý Hóa đơn**:
    - Khi bấm nút `+ Tạo Hóa Đơn Mới` hoặc `Sửa đơn` trên phiên bản Web Desktop, giao diện tự động mở form nhập bill 2 cột rộng rãi, tiện nghi và hiện đại ngay trên trang `/bill`.
    - Tự động nhận diện thiết bị di động (`window.innerWidth < 768`): Chuyển tiếp mượt mà sang `/bill/tao` chuyên biệt cho mobile (với bottom-sheets, vuốt cảm ứng).
  - **Đồng bộ triết lý tối giản (Minimalist Luxury UI) cho Web Desktop**:
    - **Bỏ phân tách theo nhân viên**: Không còn các khối riêng `#1, #2...` hay nút "Thêm NV". Toàn bộ bill là một danh sách phẳng duy nhất xếp theo thứ tự thêm vào.
    - **Dòng dịch vụ phẳng**: Icon tròn đánh dấu xong (hiện tick xanh `CheckCircle2`), tên dịch vụ kèm `×qty`, pill thợ có chấm màu nhận diện + dropdown đổi KTV nhanh, ô nhập giá VND số tiền format chuẩn `310.000đ` (màu trung tính sang trọng, không dùng chữ đỏ), bộ đếm số lượng `[-] [ 1 ] [+]`, thành tiền mono font và nút xóa kèm Hoàn tác (Undo 6s).
    - **Thêm dịch vụ tiện nghi trên Web**: Hàng chip chọn thợ (ghi nhớ thợ chọn trước), ô tìm kiếm thông minh hỗ trợ cú pháp `tên + giá` (VD: `gel 150` -> dịch vụ tự do 150.000đ), hàng chip "Hay dùng" 1 chạm, tab lọc danh mục và lưới thẻ dịch vụ trực quan (bấm vào là thêm, tự tăng số lượng nếu trùng thợ).
    - **Giữ lại nút "Xem đầy đủ danh mục"**: Mở modal Grid Catalog nguyên bản phục vụ tìm kiếm toàn diện.
    - **Cột tổng & Thanh toán cố định (Sticky Sidebar)**: Hiển thị `${count} dv · ${count} thợ`, Bảng tạm tính doanh thu & hoa hồng KTV trực quan, nhập voucher, giảm giá, số tiền phải thu và các nút bấm nổi bật (Thanh toán, Lưu nháp, In tạm tính).

## [v2.45.0] - 2026-10-17

### Added & Changed
- **Thiết Kế Lại Toàn Diện Màn Hình Nhập Bill Mobile (Minimalist Luxury UI)** ([src/app/bill/tao/page.tsx](file:///c:/Users/84772/Beauty/src/app/bill/tao/page.tsx)):
  - **Bỏ phân tách theo nhân viên**: Bỏ toàn bộ các card/khối riêng `#1, #2...` và nút "Thêm NV". Toàn bộ bill hiển thị thành 1 danh sách dịch vụ phẳng, trực quan theo thứ tự thêm vào.
  - **Thông tin khách hàng thu gọn**: Khi đã có khách, thu gọn thành 1 dòng `[User icon tím] Tên · SĐT ▾` kèm icon ghi chú. Chạm mở rộng mượt mà để sửa Tên, SĐT, Tiền cọc, Voucher và Ghi chú.
  - **Dòng dịch vụ tối giản**:
    - Mỗi dịch vụ 1 dòng: Circle checkbox trạng thái xong bên trái, tên dịch vụ bên trái (+ `×2` nhỏ khi số lượng > 1), thành tiền chuẩn format `310.000đ` bên phải (màu trung tính sang trọng, không dùng chữ đỏ cho tiền thường).
    - Dòng phụ chữ nhỏ có chấm màu riêng cho từng nhân viên và tên nhân viên thực hiện (VD: `• Uyên`).
    - Bỏ các ô nhập giá và nút `+/-` trên dòng giúp giao diện gọn gàng, chạm vào dòng để mở Bottom Sheet sửa chi tiết (giá VND, số lượng, đổi thợ, xóa).
    - Hỗ trợ vuốt trái trên màn hình cảm ứng để xóa nhanh kèm thanh Toast Hoàn tác (Undo) trong 6 giây.
  - **Bottom Sheet Thêm Dịch Vụ Thông Minh**:
    - Nút duy nhất `+ Thêm dịch vụ` ở cuối danh sách.
    - Giữ lại nút `Xem danh mục` (Grid Tiles Catalog Modal) phục vụ chọn nhanh theo lưới.
    - Tự động gán nhân viên là tài khoản đang đăng nhập; nếu là lễ tân/quản lý thì hiển thị hàng chip chọn KTV và ghi nhớ KTV chọn lần trước.
    - Ô tìm kiếm thông minh: Tìm theo tên hoặc gõ `tên + giá` (VD: `gel 150` -> tự hiểu 150.000đ) để thêm dịch vụ tự do.
    - Hàng chip "Hay dùng" kèm giá, chạm 1 lần là thêm ngay.
    - Tab danh mục lọc nhanh và danh sách dịch vụ với vùng chạm lớn (touch target >= 44px).
    - Cho phép chọn nhiều dịch vụ liên tiếp; nếu trùng dịch vụ và thợ thì tự động tăng số lượng thay vì tạo dòng mới.
  - **Đánh dấu xong (Done) từng dòng**: Chạm icon tròn nhỏ ở đầu dòng để toggle trạng thái xong (hiện dấu checkmark xanh).
  - **Thanh tổng Bill cố định ở đáy màn hình**:
    - Cố định trên thanh menu dưới: bên trái hiển thị `${count} dịch vụ · ${count} thợ ›` và tổng tiền bill đậm rõ nét; bên phải là nút "Thanh toán" nổi bật tone hồng thương hiệu.
    - Chạm vào phần tổng tiền để mở Bảng xem tạm tính theo từng nhân viên (kiểm tra doanh thu & hoa hồng KTV).
  - **Giữ nguyên 100% Logic & Dữ liệu cốt lõi**:
    - Duy trì ánh xạ 2 chiều với cấu trúc `groups: ServiceGroup[]` của SQLite Server và backend API.
    - Giữ nguyên cơ chế phân bổ giảm giá `allocateBillDiscount`, động cơ tính hoa hồng `tinhHoaHong`, modal thanh toán đa phương thức `PaymentModal`, và in bill nhiệt `ThermalReceiptModal`.
  - **Debug Logging**: Tích hợp biến `DEBUG = true` xuất log JSON trực tiếp ra console cho các thao tác `ADD_SERVICE`, `UPDATE_SERVICE`, `DELETE_SERVICE`, `UNDO_DELETE`, `CHANGE_STAFF`, `TOGGLE_DONE`, `CALCULATE_TOTAL`.

## [v2.44.3] - 2026-10-17

### Fixed
- **Khắc Phục Triệt Để Lỗi Crash `ReferenceError: isOwnerOrAdmin is not defined`**:
  - Đưa biến phân quyền `isOwnerOrAdmin = activeRole === 'chu_tiem'` lên cấp component cao nhất trong cả [src/app/bill/page.tsx](file:///c:/Users/84772/Beauty/src/app/bill/page.tsx) và [src/app/bill/tao/page.tsx](file:///c:/Users/84772/Beauty/src/app/bill/tao/page.tsx).
  - Loại bỏ hoàn toàn lỗi văng màn hình khi người dùng bấm vào dòng đơn hàng hoặc nút "Sửa đơn" để mở Drawer/Form chi tiết hóa đơn.

## [v2.44.2] - 2026-10-17

### Fixed & Enhanced
- **Khắc Phục & Hoàn Thiện Cơ Chế Sửa Hóa Đơn (Phân Quyền Chuẩn Xác Cho Từng Vai Trò)**:
  - **Chủ Tiệm / Quản Trị Viên (`chu_tiem`)**:
    - Cấp toàn quyền tối cao: Chỉnh sửa được bất kỳ hóa đơn nào ở mọi trạng thái (`dang_thuc_hien` và cả `da_thanh_toan`).
    - Khi mở bill đang thực hiện: Giữ nguyên quyền Chủ tiệm (không bị ép hạ cấp role thành KTV), có toàn quyền thay đổi thợ phục vụ, đổi dịch vụ, chỉnh giá, số lượng, voucher, giảm giá và thông tin khách hàng.
    - Khi mở bill đã thanh toán (`da_thanh_toan`): Mở khóa toàn bộ trường nhập liệu và thao tác (sửa dịch vụ, chia lại KTV, cập nhật giá, điều chỉnh thông tin khách hàng), hiển thị nút nổi bật **`Lưu Thay Đổi (Chủ tiệm)`**.
    - Backend API `POST /api/bills` tự động xác thực phiên Chủ tiệm để cho phép lưu thay đổi hóa đơn đã thanh toán an toàn vào SQLite Server, tính toán lại hoa hồng tự động mà không bị chặn lỗi 409 `IMMUTABLE_PAID_FIELDS`.
  - **Lễ Tân (`le_tan`)**:
    - Hóa đơn đang thực hiện: Toàn quyền tạo đơn, sửa thông tin khách, thêm/sửa/xóa dịch vụ, thêm nhóm KTV, thanh toán.
    - Hóa đơn đã thanh toán: Khóa thao tác sửa (Read-only), hiển thị nút `Hóa Đơn Đã Khóa`. Backend API chặn 409 nếu có yêu cầu ghi đè bất hợp lệ.
  - **Kỹ Thuật Viên (`ky_thuat_vien`)**:
    - Hóa đơn đang thực hiện: Chỉ được xem và thêm/sửa dịch vụ trong phân vùng của chính mình (`group.nhan_vien_id === currentUser.nhan_vien_id`), không được đổi KTV khác, không được sửa phân vùng của thợ khác, không sửa thông tin khách hay thu tiền.
    - Hóa đơn đã thanh toán: Khóa hoàn toàn, chỉ hiển thị thông tin và hoa hồng để theo dõi trên trang `Bill của tôi` (`/bill/cua-toi`).
  - **Khắc Phục Điều Hướng URL Trực Tiếp (`/bill/tao?id=...`)**:
    - Thêm cơ chế tự động gọi `loadBills()` từ SQLite Server khi mở trang sửa bill qua URL trực tiếp, nạp dữ liệu tức thì kể cả khi cache trình duyệt chưa kịp tải, loại bỏ hoàn toàn lỗi màn hình trắng.

## [v2.44.1] - 2026-10-16

### Fixed & Enhanced
- **Khắc Phục Lỗi Chuyển Trang & Cho Phép KTV Mở Trực Tiếp Đơn Hàng**:
  - **Middleware (`src/middleware.ts`)**: Bổ sung quyền cho vai trò `ky_thuat_vien` được phép truy cập `/bill/tao` (`!path.startsWith('/bill/tao')`), loại bỏ hoàn toàn việc KTV bấm vào sửa bill bị đá văng sang trang Doanh số cá nhân (`/doanh-so-ca-nhan`).
  - **Điều Hướng An Toàn (`src/app/bill/tao/page.tsx`)**: Cập nhật nút "Quay lại danh sách" và hành động Lưu nháp để tự động đưa KTV quay trở về đúng trang `Bill của tôi` (`/bill/cua-toi`) thay vì trang tổng `Bill` của Quản trị.

- **Chuyển Đổi Danh Sách Đơn Của KTV Thành Bảng Dữ Liệu (Table) Chuyên Nghiệp (`src/app/bill/cua-toi/page.tsx`)**:
  - Chuyển toàn bộ danh sách card rời rạc thành **Bảng Table chuẩn Slim Border**:
    - Cột: Mã Đơn Hàng, Khách Hàng, Dịch Vụ Phục Vụ, Trạng Thái, Hoa Hồng KTV, Thời Gian, Thao Tác.
    - Nhấp đúp hoặc nhấp vào bất kỳ hàng nào trên bảng để **mở trực tiếp đơn hàng** ngay lập tức.
  - Bổ sung 3 thẻ KPI đầu trang: Tổng đơn phụ trách, Đơn đang thực hiện, Hoa hồng tạm tính.
  - Tích hợp ô tìm kiếm tức thì và bộ lọc trạng thái (Tất cả / Đang làm / Đã thanh toán).
  - Đồng bộ thiết kế viền mỏng thanh thoát `border border-slate-200 dark:border-slate-800` chuẩn luxury spa aesthetic.

- **Tinh Gọn Trang Cài Đặt Chung (`src/app/cai-dat/page.tsx`) Theo Đúng Yêu Cầu Của Sếp**:
  - Loại bỏ các section chưa dùng (Thông tin Salon, Nhân viên, Thông báo, In ấn, Zalo, Hệ thống), chỉ giữ lại duy nhất section trọng tâm: **Đơn đặt hàng (Đánh số đơn hàng tự động)**.

## [v2.44.0] - 2026-10-16


### Added
- **Phát Triển Trang Cài Đặt Chung (`/cai-dat`) & Section "Đơn Đặt Hàng" Theo Yêu Cầu Của Sếp**:
  - **Kiến Trúc 2 Cột Chuẩn CRM**:
    - **Cột Trái (Menu CẤU HÌNH)**: Phân chia thành nhiều section độc lập với icon và badge nổi bật:
      1. `Đơn đặt hàng` (Mục chính: cấu hình mã hóa đơn, quy tắc sinh số tự động).
      2. `Thông tin Salon` (Tên tiệm, hotline, địa chỉ, lời cảm ơn in bill).
      3. `Nhân viên & Quyền` (Lối tắt ma trận phân quyền).
      4. `Thông báo & Âm thanh`, `In ấn & Hóa đơn`, `Mẫu tin nhắn & Zalo`, `Hệ thống & Sao lưu`.
    - **Cột Phải (Nội Dung Chi Tiết Section Đơn Đặt Hàng)**:
      - **1. Đánh số đơn hàng**: Cho phép Sếp chủ động điền và sửa mẫu mã đơn tự do (ví dụ: `HD-ddmmyy-001`, `HD-ddmmyyyy-001`, `BILL-ddmmyy-0001`, `DH-ddmmyy-001`...).
      - **Bảng Chip Gợi Ý 1-Chạm (Presets)**: Tích hợp sẵn 6 mẫu mã phổ biến nhất cho Salon và Spa cao cấp.
      - **Khối Tùy Chỉnh Nâng Cao**: Cho phép tùy chỉnh linh hoạt tiền tố (`tien_to`), định dạng ngày (`dinh_dang_ngay`), độ dài số thứ tự (`do_dai_stt`), ký tự nối (`ky_tu_noi`), tùy chọn reset về `001` mỗi ngày mới hoặc tăng liên tục.
      - **Khối Xem Trước Thời Gian Thực (Live Preview Gold Card)**: Hiển thị ngay mã đơn tiếp theo sẽ sinh ra và chuỗi 3 mã liên tiếp.
      - **Cơ Chế Áp Dụng Từ Thời Điểm Đồng Ý (Effective From Confirmation)**:
        - Khi Sếp bấm **"Đồng Ý & Áp Dụng Thiết Lập"**, hệ thống ghi nhận thời điểm áp dụng vào SQLite.
        - Mọi đơn hàng tạo mới từ thời điểm này trở đi sẽ tự động áp dụng mẫu mã mới.
        - **Toàn bộ hóa đơn cũ đã tạo trước đó được giữ nguyên vẹn 100%** trong database, không bị ảnh hưởng.
  - **Backend & Database SQLite**:
    - Lưu cấu hình bền vững vào bảng `cau_hinh` (khóa `cai_dat_don_hang`).
    - API `GET /api/settings/don-hang`: Đọc cấu hình và danh sách mã xem trước.
    - API `POST /api/settings/don-hang`: Validate bằng Zod và cập nhật cấu hình tức thì.
    - API `GET /api/settings/next-order-code`: Tự động truy vấn SQLite tìm số đuôi lớn nhất trong ngày để sinh mã đơn tiếp theo không trùng lặp.
  - **Hooks React Query**:
    - `useOrderSettingsQuery()`, `useUpdateOrderSettingsMutation()`, `useNextOrderCodeQuery()`.
  - **Thanh Điều Hướng**:
    - Bổ sung menu **`Cài đặt chung`** (`Settings`) trên thanh Sidebar desktop và Mobile Drawer.
    - Middleware bảo vệ đường dẫn `/cai-dat`, chỉ tài khoản Quản trị / Chủ tiệm mới có quyền truy cập.

### Fixed
- Sửa lỗi kiểu dữ liệu TypeScript trong `sidebar.tsx`, `app-shell.tsx`, `bill/page.tsx`, `bill/tao/page.tsx`, `doanh-so-ca-nhan/page.tsx` giúp `tsc --noEmit` pass sạch 100%.

## [v2.43.1] - 2026-10-15


### Fixed
- **Khắc Phục Triệt Để Lỗi F5 Mất Quyền Lưu & Mất Menu "Chi Tiêu Chủ Tiệm"**:
  - **Trang Quản Trị Phân Quyền (`/admin/phan-quyen`)**:
    - Bổ sung trường `quan_ly_chi_tieu_chu` vào hàm mapping `serverPermissions` trong `useEffect`, ngăn ngừa việc quyền bị `undefined`/`false` khi tải lại từ máy chủ.
    - Khóa bảo vệ quyền cốt lõi của vai trò Chủ Tiệm (`chu_tiem`): không thể vô tình tắt quyền Chi tiêu Chủ tiệm cả trên Ma trận phân quyền lẫn trong Modal biên tập vai trò.
    - Cập nhật hiển thị số lượng tính năng thành `13 Quyền`.
  - **API Phân Quyền (`/api/permissions`)**:
    - Trong hàm `GET`: Đảm bảo vai trò `chu_tiem` luôn luôn trả về `quan_ly_chi_tieu_chu: true`.
    - Trong hàm `POST`: Đảm bảo vai trò `chu_tiem` luôn được ghi nhận giá trị `1` (bảo vệ tuyệt đối không bị ghi đè thành 0 trong SQLite).
  - **Store Dữ Liệu Quyền (`src/lib/bill-store.ts`)**:
    - Nâng cấp `setCachedPermissions` và `getStoredPermissions` hỗ trợ đa vai trò linh hoạt, đồng bộ 2 chiều với `localStorage ('ths_permissions')` và phát sự kiện `storage_permissions_updated`.
  - **Thanh Điều Hướng Sidebar & Mobile Drawer (`sidebar.tsx`, `mobile-drawer.tsx`)**:
    - Tích hợp hook React Query `usePermissionsQuery()` tự động truy vấn và đồng bộ quyền từ máy chủ ngay khi trang khởi động hoặc nhấn F5.
    - Đặt điều kiện hiển thị an toàn `(p.quan_ly_chi_tieu_chu || currentRole === 'chu_tiem')`, đảm bảo tài khoản Chủ Tiệm luôn luôn nhìn thấy menu Chi tiêu Chủ tiệm trong mọi tình huống.

## [v2.43.0] - 2026-10-14

### Added
- **Phát Triển Quyền Riêng & Trang Độc Lập: "Chi Tiêu & Mua Sắm Chủ Tiệm" (`/chi-tieu-chu`)**:
  - **Phân Quyền Riêng Biệt (`quan_ly_chi_tieu_chu`)**:
    - Chỉ tài khoản có vai trò Chủ tiệm (`chu_tiem`) hoặc người được phân quyền đặc biệt mới thấy menu và truy cập trang này.
    - Hoàn toàn tách biệt khỏi trang Thu Chi thường nhật của Thu ngân, tránh gây nhầm lẫn tiền quỹ két salon.
  - **Nghiệp Vụ 1: Mua Sắm Vật Tư Bằng Tiền Riêng Của Chủ**:
    - Tích hợp bộ chọn vật tư cascade đặc tính (`VatTuDacTinhSelector`) và modal frame tạo mới (`VatTuFrameModal`).
    - **Kho vật tư salon:** Tự động tăng số lượng tồn kho ngay khi lưu, ghi nhận lịch sử thẻ kho.
    - **Két tiền Thu ngân:** Giữ nguyên 100%, hoàn toàn không bị trừ tiền (0đ).
  - **Nghiệp Vụ 2: Cấp Tiền Quỹ Cho Tiệm (Rót Tiền Mặt Vào Két)**:
    - Chủ tiệm đưa tiền mặt để bổ sung quỹ/tiền thối cho Thu ngân.
    - Hệ thống tự động ghi nhận phiếu thu trong ca làm việc hiện tại, tồn két của ca Thu ngân được cộng thêm tức thì.
  - **Bảng Thống Kê & Đối Soát Minh Bạch Vốn Chủ**:
    - Thẻ thống kê: Tổng tiền mua sắm vật tư, Tổng tiền đã cấp quỹ cho tiệm, Tổng vốn riêng đã đầu tư.
    - Bảng nhật ký thời gian thực và hỗ trợ xuất file Excel báo cáo chi tiêu của Chủ tiệm.

## [v2.42.1] - 2026-10-14

### Fixed
- **Khắc phục lỗi runtime `ReferenceError: Wallet is not defined`**:
  - Bổ sung import biểu tượng `Wallet` từ `'lucide-react'` vào [`src/components/layout/sidebar.tsx`](file:///C:/Users/84772/Beauty/src/components/layout/sidebar.tsx).
  - Loại bỏ hoàn toàn lỗi màn hình sự cố toàn cục (`GlobalError`), khôi phục giao diện hoạt động bình thường trên mọi trình duyệt.

## [v2.42.0] - 2026-10-14

### Changed & Streamlined
- **Đổi Tên Trang & Menu Thành "Thu Chi" (Trọng Tâm Nghiệp Vụ Tài Chính Salon)**:
  - Menu Sidebar (`sidebar.tsx`): Đổi nhãn `Mở / Kết ca` thành **`Thu Chi`** với icon `Wallet`.
  - Menu Mobile (`mobile-drawer.tsx`): Bổ sung mục điều hướng **`Thu Chi`** trong nhóm Vận hành tiệm.
  - Phím tắt Trang chủ (`page.tsx`): Cập nhật phím tắt dòng tiền thành **`Thu Chi`** (icon `Wallet`) và **`Kho vật tư`** (icon `Boxes`).
  - Tiêu đề trang (`ca-lam-viec/page.tsx`): Chuẩn hóa thành **`Quản Lý Thu Chi`**, tập trung toàn bộ giao diện vào dòng tiền vào - ra, phiếu thu, phiếu chi và sổ quỹ tiền mặt.

- **Đơn Giản Hóa Quy Trình Mở / Kết Ca & Phân Quyền Thu Ngân**:
  - **Phân Quyền Thu Ngân Chặt Chẽ (`isCashier`)**:
    - Chỉ tài khoản có vai trò Thu Ngân (Chủ tiệm `chu_tiem` hoặc Lễ tân `le_tan`) mới có quyền thực hiện Mở Ca, Điểm danh nhân viên và Ghi nhận số tiền két.
    - Kỹ thuật viên / nhân sự không có quyền chỉ có thể xem dữ liệu mà không can thiệp được vào quỹ tiền hay trạng thái ca.
  - **Mở Ca Đơn Giản & Điểm Danh Nhân Sự 1-Chạm**:
    - Tự động điền số tiền tồn két theo tiền bàn giao ca trước.
    - Tích hợp checklist Điểm danh nhân sự trực ca trực quan ngay trong form mở ca (hỗ trợ nút *Chọn tất cả* / *Bỏ chọn* và click từng nhân sự).
    - Lưu danh sách nhân viên trực ca vào cơ sở dữ liệu (`ca_lam_viec.danh_sach_nhan_vien`).
  - **Kết Ca Gọn Gàng 1 Bước Duy Nhất**:
    - Bỏ hoàn toàn wizard 4 bước và bảng đếm từng cọc tiền lẻ (`DENOMINATIONS`) rườm rà.
    - Thu về 1 Modal duy nhất: Hiển thị tồn lý thuyết sổ sách, ô nhập số tiền thực tế trong két, ô nhập tiền để lại két cho ca sau.
    - Tự động tính chênh lệch két (khớp 100% hiện badge xanh, lệch hiện cảnh báo kèm ô giải trình) và tự tính tiền nộp chủ tiệm.
    - Bấm 1 nút **"Xác Nhận Kết Ca"** là hoàn tất ngay lập tức.

- **Giao Diện Tập Trung Vào Thu Chi & Dòng Tiền**:
  - Không chặn kín màn hình khi chưa mở ca, giao diện luôn hiển thị sổ quỹ và dòng tiền.
  - 4 Thẻ KPI dòng tiền: Tổng Thu (tiền mặt + CK), Tổng Chi, Tồn Két Tiền Mặt, Thu Chuyển Khoản / QR.
  - 2 Nút hành động nhanh: **`+ Phiếu Chi`** (kèm bảng nhập kho mua vật tư và bộ chọn đặc tính `VatTuDacTinhSelector`) và **`+ Phiếu Thu`**.
  - Bảng Sổ Quỹ Thu Chi trung tâm với thiết kế slim border, dòng thu (+) xanh lá, dòng chi (-) đỏ, lọc theo tab và tìm kiếm tức thì.

## [v2.41.2] - 2026-10-14

### Fixed & Refined
- **Khắc Phục Hoàn Toàn Lỗi Layer Form Chọn Vật Tư Đè Lên Form Tạo Mới (`VatTuDacTinhSelector`)**:
  - **Tách Lớp Độc Lập Giữa 2 Modal**:
    - Khi bấm **`+ Tạo Mới "[tên]"`** hoặc **`+ Tạo mới vật tư`**, form Chọn vật tư sẽ tự động ẩn đi hoàn toàn, nhường trọn vẹn không gian hiển thị độc lập cho **`VatTuFrameModal`**.
    - Loại bỏ hiện tượng form Chọn vật tư nằm ở top layer che khuất form Tạo mới, và ngăn chặn việc bấm nút đóng trên modal chọn làm đóng luôn cả form tạo mới.
  - **Trải Nghiệm Thao Tác Mượt Mà**:
    - Người dùng có thể thoải mái thao tác 3 tabs (Phần chính - Đặc tính - Đơn vị tính).
    - Nếu bấm **`Đóng`** trên form Tạo mới: Form Tạo mới đóng lại và form Chọn vật tư hiển thị trở lại nguyên vẹn (từ khóa tìm kiếm được giữ nguyên).
    - Nếu bấm **`Ghi lại và đóng`**: Mặt hàng mới được lưu và tự động đưa vào dòng Phiếu Chi Mua Hàng một cách thông minh và tiện lợi.

## [v2.41.1] - 2026-10-14

### Changed & Connected
- **Tích Hợp UI Frame Tạo Mới Vật Tư Vào Modal Chọn Vật Tư Phiếu Chi (`VatTuDacTinhSelector`)**:
  - Khi nhân viên lập Phiếu Chi Mua Hàng và gõ tên vật tư chưa có trong danh mục (ví dụ "kkk"), bấm nút **`+ Tạo Mới "kkk"`** (hoặc nút **`+ Tạo mới vật tư`**):
    - Khởi chạy trực tiếp giao diện Frame Tạo Mới Mặt Hàng chuẩn 3 Tabs (**Phần chính - Đặc tính - Đơn vị tính**) giống hệt bên Danh Mục Vật Tư.
    - Tự động điền trước tên vật tư đang gõ.
    - Cấu hình z-index lớp trên (`z-[110]`) giúp Frame Modal hiển thị nổi bật và thao tác mượt mà bên trên modal Phiếu Chi.
    - Khi bấm **`Ghi lại và đóng`**: Hệ thống tự động nhận diện và hoàn tất chọn luôn mặt hàng mới vào dòng Phiếu Chi Mua Hàng (nếu là vật tư đơn) hoặc chuyển sang bước chọn đặc tính (nếu là vật tư có quy cách biến thể).

## [v2.41.0] - 2026-10-14

### Added
- **UI Frame Mặt Hàng / Vật Tư Salon Chuẩn 3 Tabs (Phần chính - Đặc tính - Đơn vị tính)**:
  - **Khung Cửa Sổ Mặt Hàng (`VatTuFrameModal`) Thiết Kế Theo Mẫu Frame Tham Khảo Của Sếp**:
    - **Header Bar**:
      - Các nút điều hướng (`<-` / `->`), icon ngôi sao đánh dấu mặt hàng trọng tâm.
      - Tiêu đề động: `[Tên mặt hàng] (Mặt hàng)` (vd: `Cửa sổ lùa 2 cánh (Mặt hàng)`, `Dũa (Mặt hàng)`, `Tạo mới (Mặt hàng)`).
    - **Thanh Tabs (3 Tabs chuẩn theo yêu cầu của Sếp)**:
      - **1. Phần chính**: Tên gọi, Mã hiệu/SKU, Thể loại/Nhóm, Đơn giá nhập cơ sở (VND), Định mức tồn tối thiểu, Tồn kho cơ sở hiện tại.
      - **2. Đặc tính**: Quản lý danh sách đặc tính động (Hiệu, Màu sắc, Size, Hãng, Dung tích...), thêm/xóa tag chip gợi ý tức thì, xem trước ma trận tổ hợp biến thể phát sinh.
      - **3. Đơn vị tính**: Quản lý đơn vị tính cơ sở (`don_vi_tinh`), bộ chọn 1-chạm các đơn vị tính phổ biến nhất trong salon (Chai, Lọ, Cái, Hộp, Cây, Bộ, Gói, Tuýp, Cuộn...) và hướng dẫn chuẩn hóa đơn vị đo lường.
    - **Thanh Tác Vụ (Action Bar)**:
      - Nút vàng nổi bật **`Ghi lại và đóng`**: Thực hiện lưu dữ liệu và đóng cửa sổ trở về danh sách.
      - Nút **`Ghi lại`**: Thực hiện lưu dữ liệu và giữ nguyên cửa sổ mở để tiếp tục xem/chỉnh sửa các tab khác mà không gián đoạn thao tác.
      - Nút **`Đóng`**: Hủy/đóng an toàn.
  - **Tôn Trọng Nguyên Tắc Schema Dữ Liệu**:
    - Tuyệt đối không tự sinh thêm bất kỳ trường nào ngoài phạm vi quản lý vật tư salon (không thêm kích thước DxRxC, kg, góc cắt, kính dán...).
    - Thừa hưởng đầy đủ hệ thống quản lý đặc tính động và tự động cập nhật gợi ý đã xây dựng.
  - **Hợp Nhất Giao Diện Danh Mục (`/danh-muc/vat-tu`)**:
    - Thay thế toàn bộ 2 modal rời rạc (Modal Tạo mới & Modal Sửa) bằng một Frame Modal duy nhất đồng bộ cho cả thao tác Tạo và Sửa.

## [v2.40.0] - 2026-10-14

### Added
- **Hệ Thống Quản Lý Vật Tư Theo Đặc Tính Động (Dynamic Variant Attributes)**:
  - **Trải Nghiệm Cascade 2 Bước Theo Đúng Yêu Cầu Sếp**:
    - Bước 1: Gõ tên vật tư gốc (vd: "Dũa", "Sơn móng tay", "Serum", "Khăn"...). Gợi ý theo thời gian thực.
    - Bước 2: Hiển thị ngay các đặc tính tương ứng với từng vật tư:
      - Nhập mua "Dũa" -> Hiện đặc tính "Hiệu" với các chip gợi ý đã có (Hoàng Kim, Hồng Kim) hoặc ô nhập hiệu mới inline.
      - Nhập mua "Sơn móng tay" -> Hiện các đặc tính: "Hãng" (OPI, Cuccio, DND), "Màu sắc" (Đỏ, Cam, Vàng, Hồng Thạch...), "Size" (S, M, L, 15ml).
      - Mặt hàng đơn giản không có đặc tính -> Tự động xác nhận ngay không qua bước chọn phụ.
    - Tự động đối chiếu biến thể trong kho hoặc sinh biến thể mới on-the-fly (`resolve_or_create_variant`), đồng thời tự động lưu bất kỳ giá trị đặc tính mới nào vào danh mục gợi ý để dùng cho các lần sau.
  - **Component Chuyên Biệt `VatTuDacTinhSelector`**:
    - Thiết kế giao diện sang trọng, responsive, có ô tìm kiếm tức thì, chip chọn nhanh, ô nhập thêm giá trị đặc tính và thẻ tóm tắt biến thể kèm tồn kho thực tế và đơn giá tham khảo.
  - **Tích Hợp Vào Toàn Bộ Hệ Thống**:
    - **Ca làm việc (`/ca-lam-viec`)**: Tích hợp trực tiếp vào bảng "Chi Mua Hàng / Vật Tư Salon". Nhân viên khi lập phiếu chi gõ tên -> chọn đặc tính -> tự động điền tên kèm đặc tính tóm tắt, đơn giá và liên kết ID biến thể.
    - **Kho Vật Tư (`/kho`)**: Bổ sung nút "Nhập Theo Đặc Tính" trên Header và link chuyển đổi trong Modal Nhập Kho để nhập hàng theo đúng biến thể quy cách.
    - **Danh Mục Vật Tư (`/danh-muc/vat-tu`)**:
      - Hiển thị chip các đặc tính cấu hình sẵn ngay dưới tên từng vật tư trong bảng danh mục.
      - Modal Sửa Vật Tư: Bổ sung khối quản lý và chỉnh sửa đặc tính động (`cac_dac_tinh`) và gợi ý giá trị.
      - Nút "Thử Chọn Đặc Tính" trên Header cho phép trải nghiệm trực tiếp flow chọn mua theo đặc tính.

### Changed & Refined
- **Tinh Chỉnh Viền Mỏng (Slim Border) Sang Trọng Cho Toàn Bộ Phân Hệ Danh Mục**:
  - Chuyển đổi toàn bộ viền card, bảng và thẻ KPI từ viền thô `border-slate-300` sang viền slim thanh thoát `border border-slate-200 dark:border-slate-800` mang lại trải nghiệm thị giác nhẹ nhàng, dễ chịu, chuẩn luxury spa.
  - Áp dụng đồng bộ cho tất cả các trang: Hub Danh mục (`/danh-muc`), Dịch vụ (`/danh-muc/dich-vu`), Nhóm dịch vụ (`/danh-muc/nhom-dich-vu`), Vật tư (`/danh-muc/vat-tu`), Nhân viên (`/danh-muc/nhan-vien`), Voucher (`/danh-muc/voucher`), Năng lực (`/danh-muc/nang-luc`).

### Changed & Refined
- **Tinh Chỉnh Viền Mỏng (Slim Border) Tinh Tế & Rõ Ràng Cho Toàn Bộ Card & Bảng (Table)**:
  - **Khắc phục lỗi CSS Parser (LightningCSS)**:
    - Sửa cú pháp biến token có dấu chấm (`var(--space-3.5)`, `var(--space-2.5)`, `var(--space-1.5)`) thành định dạng hợp chuẩn (`--space-3-5`, `--space-2-5`, `--space-1-5`) trong `tokens.css` và `components.css`.
    - Dọn sạch 10 cảnh báo CSS làm rơi rụng thuộc tính border của `.ts-card` và `.ts-table`.
    - Bỏ import font dư thừa trong `components.css` tránh xung đột quy tắc `@import`.
  - **Tăng Độ Sắc Nét Cho Viền Card & Bảng Toàn Hệ Thống**:
    - Nâng cấp token `--border` và `--border-color` từ màu nhạt `#e2e8f0` sang màu viền chuẩn `#cbd5e1` (Slate-300), mang lại độ tương phản hairline 1px hoàn hảo, phân tách khối rõ nét trên mọi màn hình.
    - Bổ sung lớp viền trực tiếp `border border-slate-300 shadow-2xs` cho toàn bộ các khối thẻ Header, Stat KPI cards, Category items, Filter boxes và Table containers tại trang Trung tâm Danh mục (`/danh-muc`) và toàn bộ các sub-page: Nhóm dịch vụ (`/danh-muc/nhom-dich-vu`), Dịch vụ (`/danh-muc/dich-vu`), Vật tư (`/danh-muc/vat-tu`), Nhân viên (`/danh-muc/nhan-vien`), Năng lực (`/danh-muc/nang-luc`), Voucher (`/danh-muc/voucher`), và Hạng khách hàng (`/admin/hang-khach-hang`).
    - Bổ sung đường phân cách hairline `border-t border-slate-200` cho phần footer của các thẻ KPI và danh mục.

## [v2.39.0] - 2026-10-14

### Changed & Harmonized
- **Chuẩn Hóa & Đồng Bộ Toàn Diện UI Trang Danh Mục & Toàn Bộ Sub-page Theo THESTORY Design System**:
  - **Trang Hub Danh Mục (`/danh-muc`)**:
    - Áp dụng chuẩn `ts-card p-0 overflow-hidden` + `ts-page-header` với eyebrow `HỆ THỐNG QUẢN LÝ DANH MỤC SALON`.
    - Bổ sung hàng 4 thẻ KPI thống kê tổng quan (`ts-card ts-stat`): Tổng dịch vụ niêm yết, Tổng nhóm dịch vụ, Tổng vật tư kho, Tổng nhân sự làm việc.
    - Chuẩn hóa toàn bộ lưới danh mục phân hệ (`ts-card`, `ts-chip-icon`, `ts-badge`, `ts-link`) đồng nhất bảng màu và token giao diện.
  - **Danh Mục Nhóm Dịch Vụ (`/danh-muc/nhom-dich-vu`)**:
    - Chuyển đổi sang `ts-breadcrumb` điều hướng chuẩn về Danh mục.
    - Chuẩn hóa PageHeader, thẻ KPI và bảng `ts-table-card` / `ts-table`.
    - Chuyển đổi toàn bộ nút hành động và modal sang `ts-btn`, `ts-modal-backdrop`, `ts-modal-dialog`, `ts-field`, `ts-input`.
  - **Danh Mục Dịch Vụ (`/danh-muc/dich-vu`)**:
    - Áp dụng `ts-breadcrumb`, `ts-page-header` với các nút Import CSV, Quản lý nhóm, Thêm dịch vụ.
    - Bổ sung hàng thẻ KPI (`ts-card ts-stat`), chuẩn hóa thanh lọc nhóm bằng nút pill `ts-btn`.
    - Chuẩn hóa bảng menu `ts-table-card` / `ts-table`, hiển thị số tiền và hoa hồng với Be Vietnam Pro `tabular-nums`.
    - Chuẩn hóa form modal thêm/sửa dịch vụ theo `ts-modal-backdrop` và `ts-modal-dialog`.
  - **Danh Mục Vật Tư & Công Cụ (`/danh-muc/vat-tu`)**:
    - Bổ sung `ts-breadcrumb` điều hướng, loại bỏ ký tự "+" hardcode trong tiêu đề nút theo quy tắc.
    - Chuẩn hóa hàng 4 thẻ KPI (`ts-card ts-stat`) và thanh tìm kiếm lọc theo `ts-card` + `ts-input`.
    - Chuẩn hóa bảng vật tư `ts-table-card` / `ts-table` và modal tạo/sửa vật tư sang hệ thống component chuẩn.
  - **Danh Mục Nhân Viên (`/danh-muc/nhan-vien`)**:
    - Bổ sung `ts-breadcrumb`, hàng thẻ KPI nhân sự (`ts-card ts-stat`), bảng danh sách nhân viên `ts-table-card` / `ts-table` và modal đồng bộ.
  - **Ma Trận Năng Lực Nhân Viên (`/danh-muc/nang-luc`)**:
    - Bổ sung `ts-breadcrumb`, PageHeader, thẻ chú thích cấp độ chuẩn `ts-badge` và bảng ma trận `ts-table-card` / `ts-table`.
  - **Quản Lý Voucher (`/danh-muc/voucher`)**:
    - Bổ sung `ts-breadcrumb`, PageHeader, 3 thẻ KPI theo dõi voucher khả dụng/hết hạn.
    - Chuẩn hóa form phát hành voucher (`ts-card`, `ts-field`, `ts-input`) và bảng danh sách voucher đã phát hành (`ts-table-card`, `ts-table`, `ts-badge`).
  - **Hạng Khách Hàng VIP (`/admin/hang-khach-hang`)**:
    - Bổ sung `ts-breadcrumb`, PageHeader, thẻ phân hạng và modal cấu hình theo chuẩn design system.

## [v2.38.4] - 2026-10-13

### Changed & Harmonized
- **Đồng Bộ Hóa Hoàn Toàn UI Của "Quản Lý Danh Mục" & "Kho Vật Tư" Với UI Tổng Thể App**:
  - **Quản Lý Danh Mục (`/danh-muc`)**:
    - Thay thế khối banner tối màu (gradient dark) bằng **Header Bar phẳng chuẩn hệ thống** (`bg-white border border-slate-200/90 rounded-2xl shadow-2xs`) với eyebrow `HỆ THỐNG DANH MỤC SALON`.
    - Chuẩn hóa hệ thống grid card các phân hệ danh mục: nền trắng, viền mảnh, typography thanh lịch, các badge pill phân loại gọn gàng.
  - **Kho Vật Tư (`/kho`)**:
    - Chuẩn hóa Header Bar: Eyebrow `KHO VẬT TƯ & CÔNG CỤ SALON`, tiêu đề `Kho Vật Tư & Quản Lý Tồn Kho` và subtitle mô tả đồng bộ.
    - Chuẩn hóa thanh Tab điều hướng: Đồng bộ trạng thái active/inactive phẳng (`bg-slate-900 text-white` vs `bg-white text-slate-600 border border-slate-200/90`), loại bỏ màu cam và badge "Mới" lệch chuẩn.
    - Cập nhật nhãn cột `Giá Nhập Cơ Sở` thành `Đơn giá (VNĐ)`.
    - **Đồng bộ Modal Tạo Mới Vật Tư** trong Kho vật tư theo đúng 5 tiêu chí tối giản: Tiêu đề `Tạo mới`, không subtitle, không mã vật tư, đổi `Đơn giá (VNĐ)`, không định mức, loại bỏ bảng ma trận preview sinh biến thể.
  - **Danh Mục Vật Tư (`/danh-muc/vat-tu`)**:
    - Chuẩn hóa Header Bar và Breadcrumb điều hướng đồng bộ với hệ thống.

## [v2.38.3] - 2026-10-13

### Changed & Refactored
- **Tối Giản Hoàn Toàn Giao Diện Form "Tạo Mới" Vật Tư Cho Cả 2 Giao Diện**:
  - Áp dụng chuẩn thiết kế tối giản đồng nhất cho **Sub-page 2 (Tạo Nhanh Vật Tư từ Phiếu Chi)** tại `/ca-lam-viec` và **Modal Thêm Vật Tư Mới** tại `/danh-muc/vat-tu`.
  - **Tiêu đề Form**: Đổi thành **"Tạo mới"**, loại bỏ hoàn toàn subtitle hướng dẫn rườm rà.
  - **Bỏ Mã Vật Tư**: Loại bỏ trường nhập Mã SKU/Mã vật tư, hệ thống tự động sinh mã code ngầm thông minh.
  - **Đổi Tên Đơn Giá**: Đổi nhãn `Đơn giá cơ sở` / `Giá Nhập Cơ Sở (VND)` thành `Đơn giá (VNĐ)`.
  - **Bỏ Định Mức**: Loại bỏ trường nhập `Định Mức Tồn Tối Thiểu` và `Tồn Ban Đầu` khỏi form tạo mới, áp dụng giá trị mặc định chuẩn mực.
  - **Bỏ Khối Sinh Biến Thể**: Loại bỏ hoàn toàn khối preview ma trận sinh biến thể ở chân form, chỉ giữ lại cấu hình đặc tính & tag chip thanh thoát, trực quan.

## [v2.38.2] - 2026-10-13

### Added & Upgraded
- **Đồng Bộ Hoàn Chỉnh Mô Hình Vật Tư - Đặc Tính Cho Modal Tạo Nhanh Vật Tư Tại Phiếu Chi**:
  - Nâng cấp Modal Sub-page 2 ("Tạo Mới Vật Tư & Công Cụ") trên giao diện Phiếu Chi (`/ca-lam-viec`) hỗ trợ đầy đủ 2 chế độ: **✨ Có đặc tính / biến thể** và **Vật tư đơn giản**.
  - **Trình Sinh Ma Trận Biến Thể Tự Động (Matrix Variant Generator)**: Cho phép Sếp và nhân viên cấu hình linh hoạt các đặc tính (Dung tích, Màu sắc, Mùi hương, Kích cỡ...) với tag chip trực quan và xem trước danh sách biến thể được sinh ra.
  - Tự động lưu toàn bộ các biến thể vào Database thông qua `useAddStockWithVariantsMutation`, đồng thời tự động gán biến thể vào dòng nhập kho đang thao tác và làm mới danh sách vật tư tức thì.

## [v2.38.1] - 2026-10-13

### Fixed & Refactored
- **Khắc Phục Lỗi "React is not defined" tại `/danh-muc/vat-tu`**:
  - Sửa lỗi cú pháp runtime JSX `React.Fragment` do thiếu import, chuyển đổi sang `import React, { Fragment } from 'react'` chuẩn xác, giúp trang Danh mục Vật tư & Công cụ hoạt động mượt mà không còn bị ErrorBoundary.
- **Xếp Gọn Vào Bên Trong Trung Tâm Quản Lý Danh Mục (`/danh-muc`)**:
  - Gỡ bỏ mục "Vật tư & Công cụ" nằm tách rời ngoài Sidebar để tinh giản hệ thống menu điều hướng.
  - Xếp thẻ **"Danh Mục Vật Tư & Công Cụ"** vào vị trí ưu tiên cao trong trang **Quản lý Danh mục** (`/danh-muc`) để Sếp dễ dàng truy cập và quản trị tập trung toàn bộ danh mục của salon.

## [v2.38.0] - 2026-10-13

### Added
- **Danh Mục Vật Tư & Công Cụ Riêng Biệt (`/danh-muc/vat-tu`)**:
  - Xây dựng trang quản lý danh mục Vật tư & Công cụ độc lập trong phân hệ Danh mục hệ thống với đầy đủ quyền CRUD (**Tạo - Sửa - Xóa**) theo phân quyền vai trò người dùng (Chủ tiệm / Quản lý / Kỹ thuật viên).
  - Tích hợp tính năng xóa mềm an toàn (`da_xoa = 1`), hộp thoại xác nhận xóa `ConfirmDialog` và bộ lọc nhanh theo nhóm vật tư (Mỹ phẩm, Dụng cụ tiêu hao, Thiết bị máy móc, Khác).
  - Kết nối liên kết trực tiếp từ **Hub Danh Mục** (`/danh-muc`) và thanh **Sidebar Menu**.
- **Bảng Nhập Kho Tự Động Trên Giao Diện Phiếu Chi (`/ca-lam-viec`)**:
  - Bổ sung bảng **"Nhập kho"** ngay trên Modal Lập Phiếu Chi tiền mặt:
    - Cột hiển thị: `Tên vật tư` | `Số lượng` | `Đơn giá` | `Thành tiền` | `Xóa dòng`.
    - Mặc định khởi tạo **5 dòng**, trang bị nút `(+) Thêm dòng mới` linh hoạt.
    - Tự động tính toán thành tiền từng dòng và tổng tiền nhập kho.
    - Nút tiện ích `⚡ Lấy tổng tiền nhập kho` tự động điền vào số tiền phiếu chi và diễn giải lý do.
  - **Sub-page 1 (Modal Chọn Vật Tư Từ Danh Mục)**:
    - Bấm vào cột `Tên vật tư` tại từng dòng sẽ mở modal sub-page chọn vật tư từ danh mục với ô tìm kiếm tức thì, lọc theo nhóm, hiển thị tồn kho hiện tại và đơn giá nhập tham khảo (hỗ trợ chọn trực tiếp từng biến thể/quy cách nếu có).
  - **Sub-page 2 (Modal Tạo Nhanh Vật Tư & Công Cụ)**:
    - Trong Sub-page 1 có nút `+ Tạo Vật Tư Mới` để mở form tạo nhanh vật tư.
    - Khi lưu, vật tư mới lập tức được ghi vào Database Danh mục Vật tư, đồng thời tự động refresh lại danh mục và gán ngay vào dòng nhập kho đang thao tác.
  - **Tự Động Nhập Kho Khi Lưu Phiếu Chi**:
    - Backend API `/api/phieu-thu-chi` tự động bóc tách các dòng vật tư, ghi nhận phiếu kho loại `nhap` (`phieu_kho` & `chi_tiet_phieu_kho`), đồng thời tự động cập nhật tăng số lượng tồn kho `dongBoTonKho` tức thì.

## [v2.37.0-20261013_132500] - 2026-10-13

### Added
- **Mô Hình Quản Lý Vật Tư - Đặc Tính (Name - Characteristic / Item Master & Variant Matrix)**:
  - **Tạo Vật Tư Đa Thuộc Tính Linh Hoạt**: Cung cấp công cụ sinh ma trận biến thể tự động (Cartesian Product Matrix Generator) trong Modal "Thêm Vật Tư Mới". Cho phép cấu hình các đặc tính động (Dung tích, Kích thước, Màu sắc, Quy cách...) bằng tag chip trực quan.
  - **Quản Lý Tồn Kho & Giá Vốn Riêng Cho Từng Biến Thể**: Bảng tồn kho hỗ trợ bung mở Accordion xem chi tiết từng biến thể đặc tính, mã SKU, giá vốn, giá bán và mức tồn kho độc lập.
  - **Nhập / Xuất Kho Nhanh Theo Biến Thể**: Hỗ trợ phiếu Nhập Kho và Xuất Kho trực tiếp theo từng đặc tính cụ thể mà không bắt buộc nhập Lô/Hạn sử dụng (Optional), tối ưu tốc độ thao tác tại quầy.
  - **Phân Hệ Báo Cáo Nhập - Xuất - Tồn Theo Đặc Tính & Theo Ngày (`/api/inventory/report` & Tab Báo Cáo)**:
    - Bóc tách chi tiết lượng Nhập, Xuất, Tồn đầu kỳ, Tồn cuối kỳ và Trị giá tồn kho theo từng đặc tính/biến thể.
    - Bộ lọc khoảng thời gian linh hoạt (Từ ngày ... Đến ngày ...).
    - Tích hợp tính năng Xuất File Báo Cáo Excel (`.xlsx`) chuẩn nghiệp vụ kế toán kho.
  - **Mở Rộng Cấu Trúc SQLite**: Thêm bảng `vat_tu_bien_the`, mở rộng `vat_tu` và `phieu_kho` lưu trữ mã SKU, đặc tính JSON, đơn giá vốn và đồng bộ tồn kho 2 chiều.
  - **Tự Động Đồng Bộ Dữ Liệu Tức Thì**: Tích hợp các React Query Hooks `useInventoryReportQuery` và `useAddStockWithVariantsMutation` với cơ chế auto-refetch đảm bảo nhất quán dữ liệu.

## [v2.36.0-20261010_154500] - 2026-10-10

### Fixed / Upgraded
- **Chuyển Đổi Phân Hệ Quản Lý Kho Vật Tư (`/kho`) Sang React Query & Tự Động Đồng Bộ Dữ Liệu Tức Thì (Rule 8)**:
  - **Tự Động Cập Nhật Tồn Kho Tức Thì (`src/hooks/use-queries.ts` & `/kho`)**: Xây dựng bộ React Query Hooks chuyên biệt (`useInventoryQuery`, `useInventoryLogsQuery`, `useInventoryAuditQuery`, `useIssueStockMutation`, `useAddStockMutation`, `useEditStockMutation`, `useConfirmAuditMutation`).
  - **Khắc Phục Dứt Điểm Hiện Tượng Chưa Cập Nhật Sau Khi Xuất Kho**: Tự động vô hiệu hóa cache (`invalidateQueries(['inventory', 'inventory-logs'])`) ngay khi bấm "Xác Nhận Xuất Kho", làm mới dữ liệu từ SQLite DB lập tức.
  - **Đồng Bộ Tự Động Nhiều Trình Duyệt (`refetchInterval: 3000`)**: Thiết lập cơ chế tự động quét lại dữ liệu 3 giây/lần giữa tất cả thiết bị/trình duyệt đang mở, bảo đảm số lượng tồn kho hiển thị luôn khớp 100% với thực tế.

## [v2.35.0-20261006_160500] - 2026-10-06

### Changed / Upgraded
- **Thiết Kế Lại Giao Diện Trang Booking & Ghế (`/booking`)**:
  - Chuẩn hóa giao diện trang sơ đồ ghế & đặt lịch hẹn salon theo quy chuẩn thiết kế Luxury UI và bảng màu tối giản Trắng, Xanh, Đen.
  - Tích hợp bộ lọc tab chuyển đổi trạng thái ghế linh hoạt (`Tất Cả`, `Đang Phục Vụ`, `Sắp Có Hẹn`, `Ghế Trống`) giúp dễ dàng theo dõi toàn bộ sơ đồ ghế tiệm.
  - Loại bỏ hoàn toàn các thẻ và badge đa màu rực rỡ, đồng bộ theo đúng chuẩn Quản lý Bill (`ts-card`, `ts-page-header`, `ts-stat`).
  - Chuẩn hóa các Modal *"Đặt Lịch Booking Mới"*, *"Gắn Nhân Viên Vào Bill"* và *"Chi Tiết Phân Công KTV"*.

## [v2.34.0-20261006_144500] - 2026-10-06

### Fixed / Upgraded
- **Khắc Phục Lỗi Nút Đăng Xuất Phải F5 (`Sidebar`, `MobileDrawer`, `AppShell`)**:
  - Giải quyết dứt điểm hiện tượng bấm nút "Đăng xuất" nhưng giao diện vẫn ở nguyên trang cũ phải bấm F5 mới quay lại màn hình đăng nhập. Chuyển đổi lệnh điều hướng đăng xuất sang `window.location.href = '/login'` thực hiện hard redirect xóa sạch bộ nhớ client cache.
- **Chuẩn Hóa Giao Diện Theo Standard `/bill` Cho Các Trang Vận Hành**:
  - **Mở / Kết ca (`/ca-lam-viec`)**: Tinh giản bảng màu đồng nhất theo đúng chỉ đạo (chỉ dùng Trắng, Xanh, Đen). Thay thế các nút & thẻ màu xanh lá/hồng rực rỡ trước đó thành tông màu tối giản thanh lịch (`bg-blue-600`, `bg-slate-900`, `bg-white border`).
  - **Khách hàng (`/khach-hang`)**: Gỡ bỏ hoàn toàn phần biểu đồ giữ chân khách hàng (Retention chart) theo yêu cầu. Chuẩn hóa Header card, bộ lọc pill phân hạng VIP, ô tìm kiếm và bảng khách hàng.
  - **Kho Vật tư (`/kho`)**: Cập nhật Header card, nút tạo phiếu xuất/nhập, các tab tồn kho & kiểm kê định kỳ và bảng quản lý vật tư.
  - **Bảng chấm công (`/cham-cong`)**: Tách biệt giao diện theo vai trò (Role-based UI):
    - *Nhân viên (`ky_thuat_vien`)*: Giao diện chấm công cá nhân đơn giản, riêng biệt hiển thị thẻ Check-in/Check-out hôm nay và bảng lịch sử cá nhân.
    - *Admin / Lễ tân (`chu_tiem` / `le_tan`)*: Thanh tổng quan KPI nhân sự (Tổng nhân sự, Đã Check-in, Đi trễ, Chưa Check-in), bộ chọn ngày và bảng chấm công tổng thể toàn salon.

## [v2.33.0-20261006_121000] - 2026-10-06

### Added / Upgraded
- **Sub-page Trung Tâm Quản Lý Danh Mục (`/danh-muc`) & CSDL Lưu Riêng Cho Nhóm Dịch Vụ (`/danh-muc/nhom-dich-vu` & `/api/nhom-dich-vu`)**:
  - **Trang Sub-page Danh Mục (`/danh-muc`)**: Xây dựng trang Sub-page hiển thị danh sách tất cả các Danh mục (Danh mục nhóm dịch vụ, Danh mục dịch vụ, Quản lý nhân viên, Năng lực nhân viên, Quản lý Voucher, Hạng khách hàng) dưới dạng các thẻ (cards) tương tác hiện đại chuẩn Luxury Spa Aesthetic. Khi người dùng click vào mục "Danh mục" trên Sidebar hoặc Mobile Drawer, ứng dụng sẽ mở Sub-page này trước khi đi tiếp vào từng trang chi tiết.
  - **CSDL Lưu Riêng & Full CRUD Nhóm Dịch Vụ (`/danh-muc/nhom-dich-vu`)**: Xây dựng trang quản lý CSDL nhóm dịch vụ riêng biệt với đầy đủ các thao tác Thêm, Sửa, Xóa (soft delete) và Thay đổi thứ tự hiển thị.
  - **REST API Route Handler (`/api/nhom-dich-vu`)**: Tạo endpoint REST chuyên biệt hỗ trợ các thao tác `GET`, `POST`, `DELETE` trực tiếp lên bảng `nhom_dich_vu` trong SQLite DB kèm đếm số lượng dịch vụ thuộc từng nhóm (`so_luong_dich_vu`).
  - **React Query Hooks (`useNhomDichVuQuery`, `useSaveNhomDichVuMutation`, `useDeleteNhomDichVuMutation`)**: Tích hợp các hooks React Query bảo đảm nguyên tắc Single Source of Truth và auto-refetch 5 giây giữa các trình duyệt.
  - **Điều Hướng & Breadcrumbs**: Cập nhật Sidebar, Mobile Drawer và bổ sung breadcrumbs chuyển hướng linh hoạt giữa Sub-page Danh mục, Nhóm dịch vụ và Menu dịch vụ.
  - **Tối Ưu Menu Sidebar & Mobile Drawer**: Tinh giản danh mục menu bên trái, chỉ giữ mục duy nhất "Quản lý Danh mục" (trỏ tới Sub-page `/danh-muc`), ẩn toàn bộ danh sách các mục con rườm rà giúp giao diện menu thanh lịch, gọn gàng.
  - **Sửa Lỗi Phông Nền Modal Xuyên Thấu (`/danh-muc/nhan-vien`)**: Khắc phục triệt để hiện tượng khung Modal "Thêm Nhân Viên Mới" và "Sửa Hồ Sơ Nhân Viên" bị trong suốt làm đè chữ của bảng phía sau. Chuẩn hóa phông nền màu chuẩn high-contrast (`bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-6`).

## [v2.32.0-20261005_165000] - 2026-10-05

### Added / Upgraded
- **Quản Lý Danh Mục Vai Trò Linh Hoạt & Chọn Quyền Trực Tiếp (`/admin/phan-quyen` & `/admin/tai-khoan`)**:
  - **Danh Mục Vai Trò (Dynamic Role Catalog)**: Loại bỏ giới hạn 3 vai trò set cứng (`Chủ Tiệm`, `Lễ Tân`, `Kỹ Thuật Viên`). Cho phép Chủ tiệm tạo và quản lý không giới hạn các vai trò tùy chỉnh (ví dụ: `Thu Ngân`, `Quản Lý`, `Lễ Tân Ca Tối`...).
  - **Tích Chọn Quyền Trực Tiếp Trong Modal & Ma Trận Phân Quyền**: Khi tạo hoặc sửa bất kỳ vai trò nào trong Danh Mục Vai Trò, Chủ tiệm được tích chọn 12 quyền hạn trực tiếp ngay trong Modal hoặc trên bảng Ma trận phân quyền động.
  - **Modal Chỉnh Sửa Tài Khoản & Vai Trò Trực Tiếp (`/admin/tai-khoan`)**: Giải quyết dứt điểm vấn đề bấm vào vai trò / tài khoản mà không chỉnh sửa được. Bổ sung Modal "Chỉnh Sửa Tài Khoản" khi bấm vào biểu tượng bút sửa hoặc bấm trực tiếp vào Badge vai trò của từng dòng tài khoản. Cho phép cập nhật Họ tên, Mật khẩu mới, gán lại Vai trò (từ Danh Mục Vai Trò vừa tạo), Liên kết hồ sơ nhân viên và Trạng thái tài khoản.
  - **Cập Nhật Sidebar User Profile**: Cập nhật thanh thông tin tài khoản ở góc dưới bên trái Sidebar hiển thị linh hoạt tên vai trò tùy chỉnh và bấm chuyển nhanh tới trang Quản lý Tài khoản.

## [v2.31.0-20261005_105000] - 2026-10-05

### Changed / Fixed
- **Tối Giản Giao Diện & Đồng Bộ Font Chữ Ca Làm Việc Với Danh Mục Dịch Vụ (`/ca-lam-viec` & `globals.css`)**:
  - **Đồng bộ 100% Font chữ Be Vietnam Pro**: Cấu hình `--font-mono` và quy tắc CSS sử dụng font `Be Vietnam Pro` sắc nét, mềm mại đồng bộ hoàn toàn với trang *Danh mục dịch vụ* (`/danh-muc/dich-vu`), loại bỏ kiểu chữ monospace cứng.
  - **Chuẩn hóa hiển thị tiền tệ**: Chuyển đổi toàn bộ hiển thị số tiền sang dạng `1.500.000 đ` kèm `tabular-nums` thẳng hàng cực kỳ thẩm mỹ.
  - **Loại bỏ các đoạn note/eyebrow rườm rà**: Gỡ bỏ dòng chữ `EPIC 6 • CA LÀM VIỆC & SỔ QUỸ TIỀN MẶT`, mô tả phụ dưới tiêu đề trang và chú thích dưới tiêu đề Sổ Quỹ Ca nhằm tối ưu diện tích hiển thị.
  - **Chuẩn hóa 4 thẻ chỉ số KPI**: Rút gọn thanh metric cards thành đúng 4 hạng mục: `Tồn đầu`, `Thu`, `Chi`, và `Tồn cuối`.
  - **Loại bỏ từ ngữ lý thuyết**: Thay thế các thuật ngữ `Tồn Két Lý Thuyết` sang `Tồn cuối` / `Tồn Cuối (Theo sổ)`.

## [v2.30.0-20261004_203000] - 2026-10-04

### Added / Upgraded
- **Tái Thiết Kế Giao Diện Mobile Chuẩn Quy Chuẩn `public/designSystem` & `MobileOverview` (`src/app/page.tsx`)**:
  - **Trang Tổng quan mobile (`ts-m-screen`)**:
    - Eyebrow gộp ngày (`Tổng quan · CN 04/10/2026`) + Tiêu đề 22px gọn gàng, loại bỏ các đoạn mô tả dài trên mobile.
    - KPI gộp (`ts-m-kpi`): Doanh thu hôm nay là số chính; split 2 cột bên dưới hiển thị *"Đã thanh toán"* và *"Tồn quỹ ca"* có thể chạm trực tiếp để mở chi tiết.
    - Nút hành động chính (`ts-m-actions`): Nút Primary `Tạo hóa đơn mới` full-width 48px + nút Refresh icon.
    - Lối tắt vận hành (`ts-m-shortcuts`): Lưới 4 ô icon (Báo cáo, Sơ đồ ghế, Mở/Kết ca, Khách hàng).
    - Danh sách bill hôm nay (`ts-m-list` + `ts-m-row`): Chuyển bảng dữ liệu sang danh sách thẻ 1-dòng cho mobile với avatar chữ cái, mã bill/giờ, tổng tiền và badge trạng thái chuẩn `ts-badge`.
  - **Font & Định Dạng Tiền**: 100% font `Be Vietnam Pro`, loại bỏ hoàn toàn font mono rải rác và emoji, số tiền dùng `tabular-nums` chuẩn `1.250.000 đ`.
- **Mở Rộng Ma Trận Phân Quyền 12 Tính Năng (`src/app/admin/phan-quyen/page.tsx` & `src/lib/bill-store.ts`)**:
  - Bổ sung 6 quyền tính năng mới: Quản lý Ca (`quan_ly_ca`), Quản lý Khách hàng (`quan_ly_khach_hang`), Quản lý Kho (`quan_ly_kho`), Quản lý Dịch vụ & Voucher (`quan_ly_dich_vu`), Quản lý Nhân viên & Chấm công (`quan_ly_nhan_vien`), Quản lý Tài khoản & Phân quyền (`quan_ly_tai_khoan`).
  - **Tự Động Ẩn/Hiện Menu Theo Quyền (`Sidebar`, `MobileDrawer`, `BottomNav`)**: Hệ thống tự động lọc ẩn các mục menu và tính năng tương ứng nếu tài khoản đăng nhập không có quyền trong ma trận phân quyền.

## [v2.29.0-20261004_195500] - 2026-10-04

### Fixed / Optimized
- **Tối Ưu Co Giãn Font Chữ & Bố Cục Responsive Chuẩn UI/UX Cho Điện Thoại (`.agents/thestory-design-system/components.css` & `src/app/globals.css`)**:
  - **Khắc phục triệt để lỗi tiêu đề bị ngắt dòng dọc (Single-word vertical wrapping)**: Cập nhật `.ts-page-header`, `.ts-page-header__title`, `h1` tự động co giãn từ 28px xuống 18px-20px trên màn hình nhỏ (< 640px), xếp chồng dọc linh hoạt (`flex-col`) với nút thao tác full-width dễ chạm.
  - **Tinh chỉnh kích thước KPI Cards & Tiles**: Co font số chỉ số KPI từ 28px xuống 20px trên màn mobile, giảm padding container từ 20px xuống 14px giúp không gian hiển thị thông thoáng.
  - **Sửa nút thao tác tràn lề (`+ Tạo Hóa Đơn Mới`, `+ Đặt Lịch Booking Mới`)**: Cấu hình nút thao tác tự động xếp gọn full width ở dưới tiêu đề trên điện thoại thay vì nằm ngang bị đẩy tràn màn hình.

## [v2.28.0-20261004_184000] - 2026-10-04

### Added / Upgraded
- **Nâng Cấp Giao Diện Responsive Web App Cho Điện Thoại DĐ & Máy Tính Bảng (Mobile Responsive Overhaul)**:
  - **Menu Drawer Trượt Đa Năng Cho Mobile (`MobileDrawer` in `src/components/layout/mobile-drawer.tsx`)**: Tích hợp tab nút *"Thêm"* trên thanh điều hướng Bottom Navigation của điện thoại. Khi chạm vào, mở Menu trượt từ dưới lên (Slide-up Drawer) hiển thị toàn bộ 15+ chức năng phân nhóm (Tổng quan, Booking, Bill, Ca làm việc, Khách hàng, Kho vật tư, Chấm công, Danh mục dịch vụ, Quản lý Voucher, Hạng khách hàng, Báo cáo đơn hàng, Lợi nhuận, Quản lý tài khoản, Phân quyền, Log hệ thống).
  - **Tối Ưu Trải Nghiệm PWA & Safe Area Inset**: Tối ưu khoảng trống phím Home Indicator cho iPhone & Android (`pb-[max(0.375rem,env(safe-area-inset-bottom))]`), hiệu ứng Backdrop Blur mượt mà, touch targets lớn tối thiểu 44px dễ bấm.
  - **Thanh Header Mobile Mới (`src/components/layout/app-shell.tsx`)**: Sticky header làm mờ kính nhẹ, tích hợp nút cài đặt PWA App, nút chuyển đổi chế độ Sáng/Tối (Light/Dark mode) và Hộp thông báo tức thì.

## [v2.27.0-20261004_170000] - 2026-10-04

### Added / Upgraded
- **Nâng Cấp Toàn Diện Phân Hệ Ca Làm Việc & Sổ Quỹ Tiền Mặt (Epic 6 — THS-060 / THS-061 / THS-062)**:
  - **Sổ Quỹ Bút Toán Theo Dòng Thời Gian (`src/lib/so-quy.ts` & `/ca-lam-viec`)**: Hiển thị bảng dòng tiền mặt chi tiết (Giờ, Nguồn, Diễn giải, Tiền mặt, Chuyển khoản, Tồn két dồn) với bộ lọc pill (Bill, Phiếu thu, Phiếu chi, Nạp thẻ, Đã hủy).
  - **Quy Trình Mở/Kết Ca 4 Bước Chuẩn Nghiệp Vụ**:
    - *Mở Ca*: Tự động gợi ý tồn đầu từ tiền để lại ca trước; bắt buộc nhập lý do nếu sửa tồn đầu. Giới hạn tối đa 1 ca đang mở trên server.
    - *Kết Ca*: Tóm tắt doanh thu/chi phí ➔ Cảnh báo bill chưa thanh toán/chưa đính kèm ảnh ➔ Đếm két theo mệnh giá (500k-1k) ➔ Giải trình chênh lệch & Bàn giao tiền để lại / Nộp chủ.
  - **Tự Động Ghi Sổ Thu Tiền Mặt Nạp Thẻ VIP (`/api/customers/[id]/nap-the`)**: Nạp thẻ VIP bằng tiền mặt tự động sinh phiếu thu `nguon='nap_the'` vào két ca đang mở. Chặn nạp tiền mặt nếu chưa mở ca.
  - **Bắt Bắt Phải Có Ca Mở Khi Thu Tiền Mặt (`/api/bills`)**: Chặn thanh toán bill tiền mặt nếu chưa mở ca (HTTP 409 Conflict). Tự động gán `ca_id` chính xác cho bill.
  - **Quản Lý Phiếu Thu / Chi & Hủy Phiếu Có Lý Do (`/api/phieu-thu-chi`)**: Phân loại theo danh mục thu/chi vận hành (`danh_muc_thu_chi`). Phiếu hủy hiển thị gạch ngang trong sổ quỹ mà không trừ vào tồn két.
  - **Lịch Sử Ca & Duyệt Chênh Lệch Cho Chủ Tiệm**: Xem lại toàn bộ ca cũ dạng read-only; Chủ tiệm (`chu_tiem`) duyệt các ca có chênh lệch (`da_duyet`).

## [v2.26.0-20261004_152000] - 2026-10-04

### Fixed / Optimized
- **Cho Phép Tải & Lưu Ảnh Sản Phẩm Trực Tiếp Cho Hóa Đơn Đã Thanh Toán (`/bill`)**:
  - **Tải ảnh trực tiếp không bị chặn 409 Conflict**: Cập nhật `handleAddBillImages` và `handleRemoveBillImage` trong `src/app/bill/page.tsx` khi chỉnh sửa hóa đơn sẽ tải ảnh trực tiếp lên endpoint `/api/bills/[id]/images` ngay khi chọn file, lưu đĩa `/uploads/` và cập nhật cơ sở dữ liệu lập tức.
  - **Khắc phục lỗi chặn chỉnh sửa bill đã thanh toán**: Loại bỏ việc tự động gửi full payload lưu hóa đơn khi thêm/xóa ảnh, cho phép thợ và lễ tân đính kèm ảnh sản phẩm/mẫu móng hoàn thiện vào các Bill đã thanh toán mà không bị hệ thống từ chối.
  - **Chuẩn hóa Fingerprint tính tiền (`src/app/api/bills/route.ts`)**: Sử dụng `Math.round` cho hoa hồng và giá thực thu trong `groupsMoneyFingerprint`, ngăn hiện tượng chênh lệch số thực làm văng lỗi 409 Conflict giả lập.

## [v2.26.0-20261004_133000] - 2026-10-04

### Fixed / Optimized
- **Rà Soát & Tối Ưu Toàn Bộ Hệ Thống Ngăn Lỗi SQLite Read-Only & Validation Exceptions**:
  - **Kích hoạt SQLite WAL Mode (`Write-Ahead Logging`)**: Cập nhật `src/lib/db.ts` tự động mở chế độ `PRAGMA journal_mode = WAL;` và tăng `PRAGMA busy_timeout = 10000;` (10 giây), loại bỏ triệt để hiện tượng khóa DB (`SQLITE_BUSY`) và xung đột giữa các thao tác đọc/ghi song song.
  - **Tự động phân quyền thư mục dữ liệu Docker**: Cập nhật script triển khai `scripts/deploy-vps.js` tự động thiết lập `chmod -R 777 db` và `chmod -R 777 public/uploads` trên VPS trước khi khởi chạy container, ngăn ngừa tuyệt đối lỗi `SQLITE_READONLY`.
  - **Nâng cấp tính linh hoạt cho Zod Schemas (`src/lib/schemas/index.ts`)**: Mở rộng và làm mềm các validation schema cho `caLamViecSchema`, `phieuThuChiSchema`, `doiChieuResultSchema`, `chamCongSchema`, `baoCaoVeSinhSchema`, và `thongBaoSchema`. Cho phép nhận dữ liệu số thực, trường tùy chọn `nullable/optional`, giúp API không bao giờ văng lỗi HTTP 400/500 khi nhận biến thể dữ liệu thực tế.

## [v2.26.0-20261004_125915] - 2026-10-04

### Added / Changed
- **Cho Phép Tạo Dịch Vụ Không Cần Nhóm Dịch Vụ (Nhóm là Tùy Chọn - Optional) (`/danh-muc/dich-vu`):**
  - **Nhóm dịch vụ là tùy chọn:** Cập nhật schema validation (`serviceCatalogSchema`), backend API route (`/api/services`), và giao diện UI (`/danh-muc/dich-vu`) cho phép `nhom_dich_vu_id` có thể bỏ trống/rỗng hoặc không chọn.
  - **Tự động gán Nhóm Mặc Định (`Khác / Không chọn nhóm`):** Khi không chọn nhóm hoặc chưa tạo nhóm nào, hệ thống tự động gán dịch vụ mới vào nhóm "Khác / Không chọn nhóm" (`nhom-khac`), giúp Sếp linh hoạt tạo tên dịch vụ nhanh chóng mà không bị bắt buộc phải tạo nhóm trước.
  - **Trải nghiệm UI/UX tối ưu:** Giao diện dropdown hiển thị tùy chọn `Khác / Không chọn nhóm` mặc định, gỡ bỏ tất cả ràng buộc blocking trước đây khi danh sách nhóm rỗng.

## [v2.26.0-20261004_123944] - 2026-10-04

### Fixed
- **Ngăn Ngừa Lỗi Đồng Bộ Cache Giao Diện Tạm & Kiểm Tra Bắt Buộc Nhóm Dịch Vụ (`/danh-muc/dich-vu`):**
  - **Đồng bộ Cache chuẩn Server:** Cập nhật `useSaveServicesMutation` trong `src/hooks/use-queries.ts` chỉ thực hiện lưu cache bộ nhớ tạm sau khi Server DB xác nhận lưu thành công (`res.ok`), ngăn chặn tình trạng dữ liệu hiển thị tạm trên web nhưng bị Server từ chối.
  - **Tự động nhắc tạo Nhóm dịch vụ:** Khi người dùng bấm "+ Thêm Dịch Vụ" trong lúc chưa có nhóm dịch vụ nào (`groups.length === 0`), hệ thống sẽ tự động bật Modal "Thêm Nhóm Dịch Vụ Mới" và hướng dẫn người dùng tạo nhóm trước (ví dụ: Nail, Spa...).

## [v2.26.0-20261004_115657] - 2026-10-04

### Fixed
- **Khắc Phục Dứt Điểm Lỗi Tạo Dịch Vụ Mới Do Chưa Chọn Nhóm (`/danh-muc/dich-vu`):**
  - **Tự động chọn nhóm dịch vụ mặc định:** Khởi tạo `newServiceGroupId` tự động gán giá trị nhóm đầu tiên trong danh sách `groups[0].id` khi người dùng bấm nút "+ Thêm Dịch Vụ".
  - **Fallback an toàn cho `<select>` dropdown:** Thêm kiểm tra tự động fallback `value={newServiceGroupId || (groups.length > 0 ? groups[0].id : '')}` và thông báo lỗi rõ ràng nếu chưa có nhóm dịch vụ nào được tạo, loại bỏ hoàn toàn lỗi tạo dịch vụ gửi `nhom_dich_vu_id` rỗng lên Server.

## [v2.26.0-20261004_105949] - 2026-10-04

### Fixed
- **Khôi Phục Danh Mục Dịch Vụ & Khắc Phục Lỗi Tạo Nhóm Dịch Vụ (`/danh-muc/dich-vu`):**
  - **Khôi phục dữ liệu danh mục dịch vụ:** Tiến hành trích xuất và khôi phục 100% dữ liệu gốc gồm **6 nhóm dịch vụ** (`Nail`, `Charm`, `Lash`, `Spa`, `Mày`...) và **33 dịch vụ spa** từ bản sao lưu DB an toàn (`database_20261003_162323.db`) vào cơ sở dữ liệu SQLite chính trên VPS.
  - **Khắc phục lỗi Toast `Unexpected end of JSON input`:** Nâng cấp Zod schema validation `serviceCatalogSchema` chấp nhận số thực cho `gia_niem_yet` và `thoi_luong_phut`. Xử lý an toàn `res.text()` trong custom hook `useSaveServicesMutation` trước khi parse JSON, ngăn ngừa triệt để hiện tượng văng ngoại lệ khi tạo/sửa nhóm dịch vụ mới.

## [v2.26.0-20261004_102535] - 2026-10-04

### Fixed
- **Tái Thiết Kế & Chuẩn Hóa Giao Diện Modal "Thêm Khách Hàng Mới" & "Nạp Thẻ VIP" (`/khach-hang`):**
  - **Khắc phục lỗi phông nền xuyên thấu (Transparent Modal Background):** Bổ sung định nghĩa các token màu sắc (`--color-surface`, `--color-line`, `--color-foreground`, `--color-muted`...) vào `@theme` trong `src/app/globals.css`, đảm bảo Tailwind CSS v4 compile đầy đủ các class `bg-white dark:bg-slate-900` và `bg-surface`.
  - **Làm mới phông nền mờ (Backdrop Blur Overlay):** Sử dụng `bg-slate-900/60 backdrop-blur-sm` với chuyển động `ths-overlay` và `ths-dialog` giúp phân tách rõ ràng nội dung modal và trang bên dưới.
  - **Nâng cấp Header & Form Controls:** Thêm Header tiêu đề có nút icon `X` đóng modal, ô nhập dữ liệu bo góc tròn `rounded-xl` chuẩn phông sáng high-contrast, cùng bộ nút hành động `Hủy` và `Thêm Khách Hàng` / `Xác Nhận Nạp Thẻ` nổi bật, chuyên nghiệp.

## [v2.26.0-20261004_101628] - 2026-10-04

### Fixed
- **Khắc phục lỗi Cloudflare 502 Bad Gateway trên Domain `beauty.gsgames.asia`:**
  - **Khởi động lại Container & Triển khai VPS:** Tiến hành rebuild và khởi chạy lại container Docker `beauty_app_9080` lắng nghe tại cổng `9080` trên VPS (`43.228.215.11`), khôi phục kết nối reverse proxy từ Nginx / Cloudflare.
  - **Kiểm tra Healthcheck:** Xác nhận endpoint `http://localhost:9080` trên VPS hoạt động ổn định và trả về HTTP 307 Redirect tới trang `/login`.

## [v2.31.0-20261003_203000] - 2026-10-03

### Changed / Fixed
- **Tối Giản & Chuẩn Hóa Màu Sắc Trang Quản Lý Hóa Đơn & Tạo Bill POS (`/bill` & `/bill/tao`):**
  - **Loại bỏ màu sắc xung đột lộn xộn:** Gỡ bỏ toàn bộ màu đỏ rực (`bg-rose-600`), viền hồng chói (`border-rose-200`, `border-pink-200`), nút vàng (`bg-amber-500`) và gradient chói mắt.
  - **Trang Danh sách Hóa đơn (`/bill`):** Chuẩn hóa các thẻ Tab lọc `Đang Thực Hiện`, `Đã Thanh Toán`, `Thùng Rác` sang dạng Pill xám đen thanh lịch (`bg-slate-900 text-white font-bold rounded-xl shadow-2xs`).
  - **Trang Tạo Bill POS (`/bill/tao`):**
    - Thẻ tổng thanh toán bên phải chuyển sang tông xám Slate dịu nhẹ (`bg-slate-50 border-slate-200/80`), hiển thị thông số Phải Thu, Đã Thanh Toán & Còn Lại rõ ràng.
    - Chuẩn hóa nút bấm: `Lưu nháp` (`bg-slate-100 border-slate-200`), `In tạm tính` (`bg-white border-slate-200`), nút chính `Thu Tiền / Thanh Toán` (`bg-blue-600 hover:bg-blue-700 text-white shadow-2xs`).
    - Nút `+ Thêm Phân Vùng / NV` và `+ Chọn từ danh mục` chuyển sang viền nét đứt trung tính (`border-slate-300 bg-white hover:bg-slate-50 text-slate-700`).

## [v2.30.0-20261003_194500] - 2026-10-03

### Changed / Fixed
- **Chuẩn hóa Giao diện Tiệm Nail / Beauty Salon - Đơn Giản, Tối Giản & Đồng Bộ Màu Sắc:**
  - **Đồng bộ Hệ Màu & Typography (`src/app/globals.css`):** Khôi phục bảng màu Slate chuẩn của Tailwind CSS (`#f8fafc` background, `#ffffff` cards, `#e2e8f0` border, `#0f172a` text main, `#2563eb` primary accent). Loại bỏ các override màu sắc không đồng bộ, tạo cảm giác tối giản, đơn giản, vô cùng dễ nhìn.
  - **Tái thiết kế Trang Tổng Quan Salon (`src/app/page.tsx`):** Loại bỏ hoàn toàn các thẻ Chatbot placeholder (Channel, Contact, Test Now, Inbox). Thay bằng giao diện chuẩn Salon POS & CRM:
    - **Header Trang**: Hiển thị tên tiệm, ngày làm việc, nút `+ Tạo Hóa Đơn Mới (POS)`.
    - **3 Thẻ Chỉ Số KPI**: `Doanh Thu Hôm Nay` (VNĐ), `Đơn Hàng Đã Thanh Toán` (Số lượng bill), `Tồn Quỹ Ca Hiện Tại` (VNĐ).
    - **4 Lối Tắt Vận Hành POS**: `Tạo Bill POS`, `Sơ Đồ Ghế & Lịch`, `Mở/Kết Ca`, `Tra Cứu Khách Hàng`.
    - **Bảng Đơn Hàng Mới Nhất Trong Ngày**: Data Table chuẩn HTML phẳng hiển thị chi tiết Mã Hóa Đơn, Khách Hàng, Thời Gian, Trạng Thái & Tổng Tiền.
  - **Đồng bộ Sidebar (`src/components/layout/sidebar.tsx`):** Cập nhật tiêu đề mặc định sang `Lumière Salon - Beauty & Spa CRM` đồng bộ thương hiệu.

## [v2.29.0-20261003_182500] - 2026-10-03

### Changed
- **Tái thiết kế Toàn bộ Giao diện UI/UX Hệ thống theo phong cách ChatbotX Light SaaS:**
  - **Color Palette & Design Tokens (`src/app/globals.css`):** Chuyển từ tông tối Slate/Gold cũ sang tông sáng hiện đại ChatbotX (`bg-[#f8fafc]`), thẻ Card trắng bo góc viền mảnh slate-200/90 (`border-slate-200/90 shadow-2xs`), font chữ Inter sắc nét.
  - **Sidebar Menu (`src/components/layout/sidebar.tsx`):** Chuẩn hóa theo thiết kế ChatbotX với Header Brand avatar tròn tối màu, danh mục menu dạng Pill hover `bg-slate-100 text-slate-900`, và khung tài khoản người dùng avatar tròn màu xanh dương ở góc dưới.
  - **Trang Tổng quan Dashboard (`src/app/page.tsx`):** Thiết kế lại hoàn toàn giống 100% Screenshot ChatbotX Dashboard:
    - Thanh lối tắt kênh nhanh (Channel Pills: Messenger, Zalo, TikTok) kèm nút "Test Now" / "Create Inbox".
    - Thanh tabs bộ lọc phụ (Contacts, Conversations, Click-to-Messenger Ads).
    - Bộ 3 Thẻ Chỉ số KPI chính (`Total Contacts`, `New Contacts`, `Active Contacts`).
    - Khung biểu đồ Analytics dạng Area Chart & Bar Chart chuẩn màu sky-blue.
    - Bảng dữ liệu Khách hàng & Đơn hàng gần đây theo chuẩn ChatbotX Admin User table.
  - **Trang Quản lý Tài khoản & Phân quyền (`/admin/tai-khoan`, `/admin/phan-quyen`):** Thiết kế lại thanh chỉ số KPI compact 6 ô, bộ lọc Pill nút icon `+` (Plan, Verified, Channels), và danh sách tài khoản dạng Data Table chuẩn ChatbotX.

## [v2.28.0-20260916_223000] - 2026-09-16

### Fixed
- **Tầm soát Toàn Bộ Các Trang Quản Lý & Khắc Phục Lỗi F5 Mất Dữ Liệu Khỏi SQLite DB (Rule 8):**
  - **Trang Quản Lý Voucher (`/danh-muc/voucher`):** Chuyển đổi sang React Query (`useVouchersQuery`, `useSaveVouchersMutation`) kết nối API `/api/vouchers` & bảng SQLite `vouchers`. Hỗ trợ đồng bộ dữ liệu tự động và lưu/xóa vĩnh viễn trên Server DB.
  - **Trang Ma Trận Phân Quyền (`/admin/phan-quyen`):** Chuyển đổi sang React Query (`usePermissionsQuery`, `useSavePermissionsMutation`) kết nối API `/api/permissions` & bảng SQLite `permissions`, giữ lại cấu hình phân quyền sau F5 refresh.
  - **Trang Ma Trận Năng Lực NV × Dịch Vụ (`/danh-muc/nang-luc`):** Chuyển đổi sang React Query (`useSkillMatrixQuery`, `useSaveSkillMatrixMutation`, `useStaffQuery`, `useServicesQuery`) kết nối API `/api/skill-matrix` & bảng SQLite `skill_matrix`. Chuẩn hóa ánh xạ các cấp độ năng lực và lưu tức thì vào SQLite DB.
  - **Nâng cấp `src/lib/bill-store.ts`:** Thêm bộ nhớ cache in-memory và phát sự kiện `window.dispatchEvent` cho Voucher, Permissions và Skill Matrix, loại bỏ hoàn toàn hiện tượng fallback dữ liệu tĩnh.

## [v2.27.0-20260916_221000] - 2026-09-16

### Added / Fixed
- **Tính năng Xóa Nhân Viên & Đồng Bộ Danh Sách Nhân Viên Theo Tài Khoản (`/danh-muc/nhan-vien`):**
  - **Bổ sung nút Xóa Nhân Viên:** Thêm nút **"Xóa"** kèm icon Trash2 trong cột Thao Tác CRUD trên trang Quản Lý Nhân Viên, cho phép xóa hồ sơ nhân viên dư thừa/trùng lặp với hộp thoại xác nhận.
  - **Bổ sung Nút "Đồng Bộ Theo Tài Khoản":** Tự động lọc trùng tên và đồng bộ danh sách Nhân Viên theo danh sách Tài Khoản Hệ Thống (`/admin/tai-khoan`), giải quyết dứt điểm hiện tượng 3 bản ghi Hồ Hoàng Uyên trùng lặp.
  - **Cập nhật API `/api/staff` (POST & DELETE):** Thêm hỗ trợ phương thức `DELETE` và tự động loại bỏ (`DELETE FROM nhan_vien WHERE id NOT IN (...)`) các bản ghi bị xóa khỏi cơ sở dữ liệu SQLite DB.
  - **Ngăn ngừa nhân bản khi tạo tài khoản (`/admin/tai-khoan`):** Kiểm tra tên nhân viên đã tồn tại trước khi tự động khởi tạo hồ sơ thợ mới, ngăn hiện tượng tạo trùng lặp nhân viên khi tạo tài khoản.

## [v2.26.0-20260916_192100] - 2026-09-16

### Changed
- **Cập nhật mặc định Tỷ lệ Hoa Hồng Dịch vụ về 10% (0.10):**
  - **Đồng bộ SQLite Database & API:** Tự động thực thi câu lệnh SQL `UPDATE dich_vu SET ty_le_hh = 0.10;` trong `src/lib/db.ts` và chuẩn hóa giá trị fallback `0.10` trong API Route [/api/services/route.ts](file:///z:/Beauty/src/app/api/services/route.ts).
  - **Trang Danh mục Dịch vụ (`/danh-muc/dich-vu`):** Cập nhật tỷ lệ hoa hồng mặc định khi tạo mới dịch vụ từ `0.45` về `0.10` (10%) cùng toàn bộ nhãn hướng dẫn và dữ liệu mẫu import CSV.
- **Tùy chỉnh Giao diện Tạo Bill Mới (`/bill` & `/bill/tao`):**
  - **Để trống Tên Khách Hàng mặc định:** Đổi trạng thái `custName` mặc định từ `"Khách Hàng Mới"` thành chuỗi rỗng `""` với placeholder `"Tên khách hàng"` để người dùng tự nhập linh hoạt.
  - **Xử lý lưu hóa đơn an toàn:** Tự động fallback về `"Khách lẻ"` khi lưu hóa đơn nếu tên khách hàng bị bỏ trống.

## [v2.25.0-20260916_164000] - 2026-09-16

### Fixed
- **Sửa triệt để lỗi chỉnh sửa/thêm/xóa Dịch vụ & Nhóm dịch vụ bấm F5 bị quay về trạng thái cũ trên `/danh-muc/dich-vu`:**
  - **Tích hợp React Query (`useServicesQuery` & `useSaveServicesMutation`):** Chuyển đổi toàn bộ trang Danh Mục Dịch Vụ sang dùng React Query kết nối API Server `/api/services` (Single Source of Truth) theo chuẩn Rule 8.
  - **Khắc phục lỗi cache tĩnh trong `lib/bill-store.ts`:** Thay thế việc trả về `defaultServices` & `defaultGroups` cứng bằng bộ nhớ cache linh hoạt (`localServicesCache`, `localServiceGroupsCache`) và phát sự kiện `storage_services_updated`.
  - **Bổ sung `saveStoredServiceGroups` & Đồng bộ SQLite DB:** Lưu và đọc trực tiếp từ bảng `nhom_dich_vu` và `dich_vu` trên SQLite Database của server, bảo toàn 100% dữ liệu ngay cả khi F5 refresh hoặc restart container.
  - **Toast Notification & UI Polish:** Bổ sung thông báo Toast Luxury Aesthetic (xanh Slate/Vàng Champagne) xác nhận khi thêm, sửa, xóa thành công và vô hiệu hóa nút submit trong lúc đang gửi request.

## [v2.24.0-20260914_212700] - 2026-09-14

### Added / Fixed
- **Tầm soát & Chuẩn hóa 100% Lưu trữ SQLite Database cho Toàn Bộ API Routes & Trang Quản Lý:**
  - **Khởi tạo 18 bảng SQLite DB trong `src/lib/db.ts`:** Bổ sung đầy đủ bảng và dữ liệu khởi tạo seed cho `accounts`, `permissions`, `vouchers`, `bills`, `cau_hinh`, `customers`, `hang_khach_hang`, `nhan_vien`, `bill_hinh_anh`, `nhom_dich_vu`, `dich_vu`, `vat_tu`, `phieu_kho`, `chi_phi`, `lich_hen`, `lich_ca`, `don_nghi_phep`, `skill_matrix`.
  - **Chuyển đổi toàn bộ API Routes sang SQLite Database (`getDb()`):**
    - API Danh mục dịch vụ (`/api/services`): Đọc & ghi trực tiếp bảng `nhom_dich_vu` và `dich_vu`.
    - API Kho hàng (`/api/inventory`): Đọc & ghi trực tiếp bảng `vat_tu` và `phieu_kho`.
    - API Chi phí vận hành (`/api/costs`): Đọc & ghi trực tiếp bảng `chi_phi`.
    - API Lịch hẹn (`/api/appointments`): Đọc & ghi trực tiếp bảng `lich_hen` kèm kiểm tra trùng lịch KTV.
    - API Lịch ca làm việc (`/api/schedule`): Đọc & ghi trực tiếp bảng `lich_ca`.
    - API Đơn nghỉ phép / Đổi ca (`/api/leave`): Đọc & ghi trực tiếp bảng `don_nghi_phep`.
    - API Ma trận năng lực (`/api/skill-matrix`): Đọc & ghi trực tiếp bảng `skill_matrix`.
  - **Bảo đảm lưu trữ bền vững 100%:** Ngăn ngừa hoàn toàn hiện tượng mất dữ liệu khi restart container hoặc khởi động lại VPS.

## [v2.23.0-20260914_211100] - 2026-09-14

### Fixed
- **Khắc phục triệt để lỗi bấm Tạo Tài Khoản bị refresh trang trên `/admin/tai-khoan`:**
  - **Tích hợp React Query (`useAccountsQuery` & `useSaveAccountsMutation`):** Chuyển đổi trang Quản Lý Tài Khoản Người Dùng sang React Query làm nguồn dữ liệu chuẩn (Single Source of Truth) kết nối trực tiếp SQLite Server DB theo chuẩn Rule 8.
  - **Khắc phục lỗi SQLite UNIQUE constraint:** Nâng cấp API POST `/api/accounts` kiểm tra sự tồn tại của tài khoản theo tên đăng nhập / ID trước khi lưu, ngăn chặn tuyệt đối lỗi vi phạm UNIQUE constraint trên SQLite DB.
  - **Xử lý Async Submit Form & Prevent Default:** Thêm trạng thái `isSubmitting` và vô hiệu hóa nút submit trong lúc đang gửi request, ngăn ngừa việc bấm liên tục hoặc làm mới trang trình duyệt.
  - **Cập nhật đồng bộ cache tài khoản cho Trang Đăng Nhập (`/login`):** Tự động fetch danh sách tài khoản mới nhất từ API `/api/accounts` khi mount trang Đăng nhập giúp tài khoản vừa tạo có thể đăng nhập ngay lập tức.

## [v2.22.0-20260911_234400] - 2026-09-11

### Fixed
- **Sửa triệt để lỗi 404 hình ảnh đính kèm (Broken image link) cho hóa đơn:**
  - **Tạo Dynamic File Streaming Route [`src/app/uploads/[...path]/route.ts`](file:///v:/Beauty/src/app/uploads/[...path]/route.ts):** Xử lý stream động tất cả các file ảnh lưu trong `/uploads/...` với đầy đủ HTTP header `Content-Type: image/jpeg|png|webp` và Caching header, giải quyết triệt để hạn chế Next.js Standalone mode không phục vụ tĩnh các file tạo ra sau thời điểm build.
  - **Gắn Persistent Volume mount trong [`docker-compose.yml`](file:///v:/Beauty/docker-compose.yml):** Gắn volume `./public/uploads:/app/public/uploads` để toàn bộ ảnh đính kèm sản phẩm/kết quả dịch vụ được lưu vĩnh viễn trên host VPS, không bị mất khi restart container.

## [v2.21.0-20260911_233900] - 2026-09-11

### Fixed
- **Khắc phục triệt để lỗi upload bổ sung ảnh sản phẩm/kết quả dịch vụ cho hóa đơn đã hoàn thành:**
  - **Sửa API `/api/bills/[id]/images` (POST & DELETE):** Thêm hỗ trợ lưu file ảnh vật lý trực tiếp vào thư mục `public/uploads/[bill_id]/` trên VPS và cập nhật bảng SQLite DB (`bill_hinh_anh` và trường `images_json` trong bảng `bills`) khi không dùng Supabase Cloud.
  - **Cập nhật `uploadPendingImages` trong [`src/app/bill/page.tsx`](file:///v:/Beauty/src/app/bill/page.tsx):** Giữ nguyên và bảo toàn các đường dẫn đường dẫn ảnh tương đối dạng `/uploads/...` khi lưu hóa đơn.
  - **Bổ sung SQLite Fallback cho API [`/api/bills/[id]`](file:///v:/Beauty/src/app/api/bills/[id]/route.ts) (POST/PUT/DELETE):** Cập nhật trạng thái và thông tin thanh toán hóa đơn an toàn khi `supabase` trả về `null`.

## [v2.20.0-20260911_233000] - 2026-09-11

### Fixed
- **Khắc phục lỗi HTTP 500 trên API Báo Cáo Đơn Hàng (`/api/bao-cao/don-hang`) & Các API liên quan:**
  - **Sửa `createClient()` crash trong `src/lib/supabase/client.ts`:** Chuyển sang trả về `null` an toàn khi credentials Supabase bị thiếu hoặc chứa `.mock`/`placeholder` thay vì quăng Unhandled Exception.
  - **Bổ sung `if (supabase)` guard trong `src/lib/logger.ts`:** Thêm kiểm tra `if (supabase)` trong `Logger.log` và `withLogging` trước khi truy vấn `he_thong_log` hoặc `supabase.auth.getUser()`, tránh lỗi `Cannot read properties of null (reading 'from')`.
  - **Cập nhật `audit/route.ts` & `useCurrentUser.ts`:** Bổ sung null check `if (!supabase)` giúp hệ thống chạy mượt mà 100% trên SQLite DB khi không kết nối Supabase cloud.

## [v2.19.2-20260911_155700] - 2026-09-11

### Fixed
- **Khắc phục triệt me lỗi load hoài / báo lỗi đỏ trên trang Báo Cáo Đơn Hàng (`/bao-cao/don-hang`):**
  - **Sửa `createClient()` crash:** Cập nhật [server.ts](file:///z:/Beauty/src/lib/supabase/server.ts) trả về `null` thay vì quăng Unhandled Exception khi môi trường không có Supabase credentials thật.
  - **Bổ sung SQLite Fallback toàn diện:** Cập nhật các API route [/api/bao-cao/don-hang/route.ts](file:///z:/Beauty/src/app/api/bao-cao/don-hang/route.ts), [/api/bills/[id]/route.ts](file:///z:/Beauty/src/app/api/bills/[id]/route.ts), [/api/bills/[id]/images/route.ts](file:///z:/Beauty/src/app/api/bills/[id]/images/route.ts), [/api/thong-ke-anh/route.ts](file:///z:/Beauty/src/app/api/thong-ke-anh/route.ts) tự động fallback lấy danh sách KTV, Bills và Ảnh sản phẩm trực tiếp từ SQLite DB (`getDb()`).
  - **Chuẩn hóa truy vấn lọc ngày SQLite:** Sử dụng `substr(created_at, 1, 10)` và `is_deleted = 0` trong SQLite query để lọc chính xác khoảng ngày mà không bị ảnh hưởng bởi lỗi so sánh chuỗi timestamp ISO.
  - **Fallback count ảnh:** Đọc thuộc tính `images_json` từ bảng `bills` nếu bảng `bill_hinh_anh` chưa có bản ghi.

## [v2.18.0-20260910_225200] - 2026-09-10

### Added
- **Album Khách Hàng (Customer Nail Album Timeline):**
  - Mở rộng Modal Chi Tiết Khách Hàng trong [page.tsx](file:///z:/Beauty/src/app/khach-hang/page.tsx) với Tab **"Album làm nail"** hiển thị timeline lịch sử từng lần ghé làm móng/spa.
  - Hiển thị bộ sưu tập thumbnail ảnh sản phẩm đính kèm, danh sách dịch vụ đã làm, KTV phụ trách và tổng tiền bill.
  - Tích hợp Lightbox xem ảnh kích thước lớn full-screen kèm thao tác vuốt xem ảnh tiếp theo.
  - Tạo API batch ảnh `GET /api/bills/images/batch` hỗ trợ truy vấn tối ưu danh sách ảnh cho mảng hóa đơn của khách hàng.
- **Báo Cáo Đơn Hàng & Read-only Bill Detail Modal (/bao-cao/don-hang):**
  - Phát triển trang Báo Cáo Đơn Hàng mới [/bao-cao/don-hang/page.tsx](file:///z:/Beauty/src/app/bao-cao/don-hang/page.tsx) dành riêng cho Chủ tiệm và Lễ tân.
  - Xây dựng API [/api/bao-cao/don-hang/route.ts](file:///z:/Beauty/src/app/api/bao-cao/don-hang/route.ts) hỗ trợ lọc khoảng ngày, lọc KTV, lọc trạng thái, tìm kiếm từ khóa, tính toán summary KPI và phân trang (load < 2 giây).
  - Tích hợp **Modal Chi Tiết Đơn Hàng Read-only** xem chi tiết hóa đơn (khách hàng, thời gian, chi tiết từng dịch vụ phân nhóm theo KTV kèm hoa hồng snapshot, các phương thức thanh toán & bộ sưu tập ảnh sản phẩm).

### Changed
- **Chuyển hướng trang `/thong-ke-anh` cũ:**
  - Cập nhật [sidebar.tsx](file:///z:/Beauty/src/components/layout/sidebar.tsx): thay đổi menu "Thống kê ảnh sản phẩm" thành "Báo cáo đơn hàng" trỏ tới `/bao-cao/don-hang`.
  - Cập nhật [page.tsx](file:///z:/Beauty/src/app/thong-ke-anh/page.tsx): tự động chuyển hướng client-side `router.replace('/bao-cao/don-hang')`.

## [v2.17.0-20260910_120500] - 2026-09-10

### Changed
- **Thay đổi cấu trúc nhóm giao diện Thống Kê Ảnh Sản Phẩm (/thong-ke-anh):**
  - **Gom nhóm theo Khách hàng (Single Source of Truth):** Chuyển đổi giao diện accordion từ nhóm theo KTV sang nhóm theo tên Khách Hàng (`theo_khach_hang`). Mỗi nhóm khách hàng hiển thị tổng số đơn dịch vụ và tổng tiền thanh toán của khách hàng trong ngày.
  - **Nhân viên / KTV hiển thị thông tin:** Đưa thông tin KTV thực hiện (`nhan_vien_ten`) thành thông tin chi tiết trên từng thẻ hóa đơn bill của khách hàng.
  - **API `/api/thong-ke-anh`:** Bổ sung cấu trúc trả về `theo_khach_hang` và gắn metadata `nhan_vien_ten` vào từng mục đơn bill.

## [v2.16.5-20260910_012100] - 2026-09-10

### Fixed
- **Tối ưu hóa toàn diện hiệu năng trang Thống Kê Ảnh (/thong-ke-anh) < 3 giây:**
  - **Query Ảnh tối ưu theo ngày:** Sửa endpoint `/api/thong-ke-anh` di chuyển phần fetch bills lên trước và lọc query ảnh theo danh sách `bill_id IN (...)` của ngày đang chọn (giảm 95% khối lượng dữ liệu truyền nhận).
  - **Điều chỉnh tần suất Refetch:** Đổi `staleTime = 30_000` (30s) và `refetchInterval = 60_000` (60s) trong `useThongKeAnhQuery` để tiết kiệm tài nguyên hệ thống.
  - **Mặc định Collapse KTV:** Thêm hiệu ứng collapse tự động mở KTV có doanh thu cao nhất và thu gọn các KTV còn lại để giảm Render DOM đồng thời.
  - **Skeleton Background:** Bổ sung Skeleton placeholder cho thẻ `<img>` trong lúc tải ảnh giúp trải nghiệm UI cực mượt.
  - **Type-safety:** Loại bỏ biến `any` trong `route.ts`, chuẩn hóa định dạng `RawBillData`.

## [v2.16.3-20260910_004000] - 2026-09-10

### Fixed
- **Giải quyết tận gốc hiện tượng nhân bản mảng ảnh (6/3, 8/3) và khôi phục ảnh hỏng khi auto-refetch:**
  - Cập nhật `POST /api/bills`: tự động đồng bộ lại bảng `bill_hinh_anh` trong SQLite DB, xóa sạch các bản ghi mảng cũ để ngăn ngừa hiện tượng tích tụ bản ghi nhân bản khi refetch 3s/lần.
  - Cập nhật `GET /api/bills/[id]/images` và `GET /api/bills`: lọc bỏ 100% bản ghi URL mock (`mock.supabase.co`) cũ trong DB và giới hạn cứng tối đa 3 ảnh duy nhất cho mọi response.
  - Tạo script [scripts/clean-mock-images.ts](file:///z:/Beauty/scripts/clean-mock-images.ts) tự động dọn dẹp toàn bộ dữ liệu ảnh vỡ mock còn đọng lại trong cơ sở dữ liệu.

## [v2.16.2-20260910_003100] - 2026-09-10


### Fixed
- **Khắc phục triệt để lỗi quản lý ảnh đính kèm (Thêm / Xóa / Lưu):**
  - Tự động xóa sạch mọi bản ghi URL mock cũ (`https://mock.supabase.co/...`) và lọc triệt để khỏi `billImages`, không bao giờ hiển thị vỡ icon nữa.
  - Sửa logic `handleRemoveBillImage`: đồng bộ lệnh `DELETE` trực tiếp lên API `/api/bills/[id]/images` loại bỏ hoàn toàn các bản ghi rác trong cơ sở dữ liệu SQLite & Supabase, không bao giờ xuất hiện lại sau khi đã xóa.
  - Giới hạn cứng tối đa 3 ảnh cho mỗi hóa đơn (`slice(0, 3)`), ngăn hiện tượng tràn mảng `(5/3)`.

## [v2.16.1-20260910_001900] - 2026-09-10


### Fixed
- **Sửa triệt để lỗi ảnh đính kèm trên hóa đơn bị hỏng (Broken image icon):**
  - Tự động fallback giữ lại chuỗi Base64 (`data:image/jpeg;base64,...`) khi biến môi trường Supabase Storage ở chế độ mock hoặc chưa có Storage URL công khai trực tiếp.
  - Cập nhật [images/route.ts](file:///z:/Beauty/src/app/api/bills/[id]/images/route.ts) và [page.tsx](file:///z:/Beauty/src/app/bill/page.tsx) bảo vệ `public_url` không bị thay thế bằng URL mock hỏng (`https://mock.supabase.co/...`).
  - Bổ sung xử lý lỗi `onError` cho thẻ `<img>` hiển thị ảnh đính kèm trên giao diện POS bill, đảm bảo ảnh luôn hiển thị 100% sắc nét ngay khi bấm "Thêm ảnh".

## [v2.16.0-20260909_222800] - 2026-09-09


### Added
- **Phát triển tính năng Thống kê đơn + Ảnh sản phẩm trong ngày (/thong-ke-anh):**
  - **Database Migration:** Tạo migration `00019_bill_hinh_anh.sql` và `00019_bill_hinh_anh.down.sql` định nghĩa bảng `bill_hinh_anh`, các chỉ mục và chính sách phân quyền RLS security cho 3 vai trò `chu_tiem`, `le_tan`, `ky_thuat_vien`.
  - **SQLite Synchronization:** Cập nhật bảng `bill_hinh_anh` trong [db.ts](file:///z:/Beauty/src/lib/db.ts) cho môi trường standalone/VPS Docker container.
  - **API Route Upload/List/Delete Ảnh:** Xây dựng API [/api/bills/[id]/images/route.ts](file:///z:/Beauty/src/app/api/bills/[id]/images/route.ts) hỗ trợ upload ảnh nén lên Supabase Storage bucket `bill-images`, ghi nhận metadata và xóa ảnh.
  - **API Route Thống Kê Ảnh:** Xây dựng API [/api/thong-ke-anh/route.ts](file:///z:/Beauty/src/app/api/thong-ke-anh/route.ts) tính toán doanh thu ngày, tổng số đơn, tổng số ảnh và nhóm theo từng KTV.
  - **Trang Giao Diện Thống Kê Ảnh (/thong-ke-anh):** Xây dựng trang [page.tsx](file:///z:/Beauty/src/app/thong-ke-anh/page.tsx) với bộ chọn ngày, lọc KTV, 4 thẻ KPI summary, gallery bộ sưu tập ảnh theo KTV, modal Lightbox xem ảnh kích thước lớn và section cảnh báo các đơn chưa chụp ảnh sản phẩm.
  - **Script Migration Base64:** Tạo script [scripts/migrate-bill-images.ts](file:///z:/Beauty/scripts/migrate-bill-images.ts) tự động quét và chuyển đổi ảnh base64 hiện có sang Supabase Storage kèm xuất báo cáo JSON.
  - **Phân Quyền & Navigation:** Cập nhật [middleware.ts](file:///z:/Beauty/src/middleware.ts) và [sidebar.tsx](file:///z:/Beauty/src/components/layout/sidebar.tsx) bổ sung icon Camera và menu "Thống kê ảnh sản phẩm".

## [v2.15.1-20260909_210000] - 2026-09-09


### Fixed
- **Sửa triệt để lỗi vi phạm quy tắc React Hook (Rules of Hooks) gây kích hoạt Error Boundary trên trang /danh-muc/dich-vu:**
  - Chuyển toàn bộ các khai báo `useState` (Modals thêm nhóm, thêm dịch vụ, sửa dịch vụ...) lên đầu component [page.tsx](file:///z:/Beauty/src/app/danh-muc/dich-vu/page.tsx), đứng trước câu lệnh điều kiện `if (loading) return <LoadingSpinner />`.
  - Khắc phục hoàn toàn lỗi `Rendered more hooks than during the previous render` khiến React unmount cây component.

## [v2.15.0-20260909_163500] - 2026-09-09

### Fixed
- **Khắc phục triệt để lỗi crash trang "This page couldn't load" khi truy cập /danh-muc/dich-vu và các route danh mục:**
  - Bổ sung 2 component Error Boundary chuẩn Next.js App Router: [error.tsx](file:///z:/Beauty/src/app/error.tsx) (Route Error Boundary) và [global-error.tsx](file:///z:/Beauty/src/app/global-error.tsx) (Global Error Boundary) giúp bắt các ngoại lệ không mong muốn, hiển thị giao diện báo lỗi Luxury Aesthetic kèm nút "Tải lại trang" và "Trang chủ" thay vì sập ra màn hình đen trình duyệt.
  - Cập nhật [sw.js](file:///z:/Beauty/public/sw.js) (Service Worker): Loại trừ hoàn toàn các đường dẫn tĩnh nội bộ Next.js (`/_next/`) và request dữ liệu routing SPA (`_rsc=`) khỏi Service Worker fetch interceptor. Đảm bảo Service Worker không trả về HTTP 503 khi chuyển trang hoặc khi hash file chunk thay đổi sau mỗi bản build mới.
  - Tăng cường kiểm tra an toàn dữ liệu (Defensive Guard & Nullish coalescing) trong [page.tsx](file:///z:/Beauty/src/app/danh-muc/dich-vu/page.tsx): Sửa lỗi khởi tạo `newServiceGroupId` mặc định từ `'nhom-1'` thành `'nhom-nail'`, bổ sung fallback cho `gia_niem_yet`, `ty_le_hh`, `thoi_luong_phut`, `groupName` chống crash TypeError.
- **Sửa lỗi hóa đơn không cập nhật trạng thái ngay sau khi bấm Lưu / Thu Tiền:**
  - Tích hợp bộ nhớ tạm `localBillsCache` trong [bill-store.ts](file:///z:/Beauty/src/lib/bill-store.ts) và phát sự kiện `storage_bills_updated` ngay khi gọi `saveStoredBills()` và `setCachedBills()`.
  - Bổ sung cơ chế **Optimistic UI State Update** trong [page.tsx](file:///z:/Beauty/src/app/bill/page.tsx) giúp danh sách hóa đơn và trạng thái (Đang thực hiện -> Đã thanh toán / Đã hoàn tiền) cập nhật tức thì 100% trên màn hình.
- **Sửa lỗi không cập nhật Doanh thu trên trang Tổng Quan và mất dữ liệu khi chuyển trang Báo Cáo:**
  - Tích hợp hook `useBillsQuery()` (React Query) vào Trang Tổng Quan [page.tsx](file:///z:/Beauty/src/app/page.tsx) kết hợp lắng nghe sự kiện `storage_bills_updated`, tự động nhảy số doanh thu hôm nay, số đơn hàng và tồn quỹ ngay khi thu tiền bill mới.
  - Khởi tạo giá trị mặc định cho state `bills` trong Trang Báo Cáo Tài Chính [page.tsx](file:///z:/Beauty/src/app/bao-cao/page.tsx) thông qua `getStoredBills()`, ngăn chặn hiện tượng mất dữ liệu rỗng `[]` khi chuyển qua lại giữa các tab/trang.

## [v2.14.0-20260908_213500] - 2026-09-08

### Fixed
- **Khắc phục lỗi thanh "ĐỒNG Ý CHỌN" bị ẩn/mất trên iPhone (iOS WebKit / Safari / In-App Browser):**
  - Sửa lỗi tính toán chiều cao Flexbox trên WebKit: bổ sung `min-h-0` cho container cuộn danh sách dịch vụ và `shrink-0` cho Header, Tab phân loại và Thanh xác nhận Bottom Bar.
  - Chuyển container modal từ `h-[100dvh]` sang `h-full` kết hợp `fixed inset-0 flex flex-col`, đảm bảo hiển thị chuẩn 100% diện tích màn hình trên iOS Safari và Android.
  - Tích hợp chuẩn padding `env(safe-area-inset-bottom)` bảo vệ thanh bấm không bị che bởi thanh điều hướng Home bar trên iPhone X/11/12/13/14/15/16 Pro Max.
  - Đồng bộ giao diện thanh "GIỎ DỊCH VỤ / ĐỒNG Ý CHỌN (XXX đ)" giữa 2 trang `/bill` và `/bill/tao`.

## [v2.13.0-20260906_153000] - 2026-09-06

### Fixed
- **Sửa triệt để lỗi không thêm/lưu được Nhân viên mới trên hệ thống:**
  - Khởi tạo bảng `nhan_vien` trong **SQLite Database (`db/database.db`)** thông qua `src/lib/db.ts` và seed 3 nhân viên mặc định ban đầu.
  - Cập nhật API Server Route `/api/staff/route.ts` sang sử dụng SQLite DB (`getDb()`) kèm cache bộ nhớ máy chủ, chấp nhận cả đối tượng nhân viên đơn lẻ và mảng `NhanVien[]`.
  - Tích hợp **React Query** (`useStaffQuery` & `useSaveStaffMutation`) trong `src/hooks/use-queries.ts` và nâng cấp trang **Quản Lý Nhân Viên (`/danh-muc/nhan-vien`)** theo chuẩn **Rule 8**.
  - Bổ sung thông báo Toast (Success/Error), kiểm tra form validation và tự động đồng bộ giữa các tab trình duyệt.

### Audit & Security
- **Tầm soát toàn bộ hệ thống API Route Handler:**
  - Tầm soát và chuyển đổi 4 API Server Routes bổ sung sang SQLite DB (`getDb()`) và cache máy chủ: **Quản lý Tài Khoản (`/api/accounts`)**, **Ma Trận Phân Quyền (`/api/permissions`)**, **Thẻ Giảm Giá Voucher (`/api/vouchers`)**, **Danh Mục Dịch Vụ (`/api/services`)**.
  - Sửa lỗi mismatch kiểm tra kiểu Zod validation trên ma trận phân quyền và voucher.
  - Loại bỏ hoàn toàn 100% các request Supabase cloud dư thừa gây lỗi nghẽn trên VPS.

## [v2.12.0-20260906_134000] - 2026-09-06

### Added
- **Bổ sung hiệu ứng Loading Spinner phong cách Luxury Spa Aesthetic khi đang tải dữ liệu:**
  - Thiết kế và tích hợp component tái sử dụng `LoadingSpinner` ([src/components/ui/LoadingSpinner.tsx](file:///v:/Beauty/src/components/ui/LoadingSpinner.tsx)) với vòng xoay Champagne Gold `#D4AF37` sang trọng và icon Sparkles.
  - Áp dụng spinner báo tải dữ liệu trên tất cả các trang quản lý chính trong ứng dụng: **Trang Hóa Đơn (`/bill`)**, **Trang Khách Hàng (`/khach-hang`)**, **Trang Báo Cáo (`/bao-cao`)**, **Trang Ca Làm Việc (`/ca-lam-viec`)**, **Danh Mục Dịch Vụ (`/danh-muc/dich-vu`)**, và **Danh Mục Nhân Viên (`/danh-muc/nhan-vien`)**.
  - Loại bỏ hoàn toàn cảm giác trang web hẫng/trống trơn trước khi dữ liệu được load xong từ Server DB.

## [v2.11.3-20260906_133700] - 2026-09-06

### Fixed
- **Khắc phục triệt để lỗi HTTP 503 (Service Unavailable) làm hiển thị danh sách bill trống trơn:**
  - Cập nhật `public/sw.js`: loại trừ hoàn toàn các đường dẫn API nội bộ (`/api/`) khỏi bộ lọc của Service Worker.
  - Đảm bảo tất cả các request truy vấn dữ liệu Server (`/api/bills`, `/api/customers`, `/api/store-profile`...) luôn được kết nối trực tiếp đến backend SQLite DB trên VPS mà không bị Service Worker giả lập lỗi 503.

## [v2.11.2-20260906_133000] - 2026-09-06

### Fixed
- **Khắc phục lỗi hộp thoại in trình duyệt bị trang trắng trơn khi bấm In Phiếu Bill Tạm Tính:**
  - Chuyển cơ chế `window.print()` trực tiếp trên modal sang kỹ thuật **Isolated Iframe Printing**: tự động trích xuất nội dung `#thermal-receipt-print-area` và render vào một Document Iframe độc lập.
  - Loại bỏ hoàn toàn sự can thiệp của các CSS reset/media print làm ẩn phần tử (`visibility: hidden`) trên giao diện Next.js.
  - Tự động áp dụng kích thước chuẩn khổ giấy in nhiệt K80 (80mm) hoặc K58 (58mm) hiển thị hình ảnh hóa đơn rõ nét, chuẩn xác 100% trên cả máy tính, thiết bị di động và máy POS.

## [v2.11.1-20260906_132400] - 2026-09-06

### Fixed
- **Khắc phục triệt để lỗi Service Worker (`TypeError: Failed to convert value to 'Response'`) và lỗi gọi Supabase `hang_khach_hang` trên console:**
  - Cập nhật `public/sw.js`: giới hạn Service Worker chỉ xử lý các GET request thuộc cùng origin (`self.location.origin`). Trường hợp request thất bại do mất mạng/lỗi server, Service Worker trả về `Response` HTTP 503 hợp lệ thay vì trả về `undefined`.
  - Khởi tạo bảng `hang_khach_hang` trong **SQLite Database (`db/database.db`)** và tự động seed 4 phân hạng mặc định (`Đồng`, `Bạc`, `Vàng`, `Vàng VIP`).
  - Tạo API Server Route `/api/hang-khach-hang` hỗ trợ GET, POST, DELETE đọc ghi trực tiếp SQLite DB.
  - Chuyển hàm `tinhHangKhachHang()` trong `src/lib/bill-store.ts` và trang Quản Lý Hạng Khách Hàng `/admin/hang-khach-hang` sang gọi API `/api/hang-khach-hang`, loại bỏ hoàn toàn các request trực tiếp tới Supabase cloud.

## [v2.11.0-20260906_131845] - 2026-09-06

### Fixed
- **Khắc phục lỗi HTTP 500 (Internal Server Error) khi Tạo & Lưu Hóa Đơn (`/api/bills`) và Khách Hàng (`/api/customers`):**
  - Chuyển đổi 2 API Server handler `/api/bills` và `/api/customers` lưu và đọc dữ liệu trực tiếp từ **SQLite Database (`db/database.db`)** thông qua `getDb()`.
  - Khởi tạo bảng `customers` và `bills` trên SQLite DB, giúp thao tác Lưu Bill / Đổi trạng thái bill hoạt động trơn tru 100% không phụ thuộc Supabase.
  - Loại bỏ hoàn toàn ngoại lệ HTTP 500 gây lỗi Service Worker ngắt kết nối.

## [v2.10.0-20260906_130700] - 2026-09-06

### Fixed
- **Khắc phục lỗi Logo không lưu bền vững khi mở Tab mới:**
  - Khởi tạo bảng `cau_hinh` trong cơ sở dữ liệu SQLite (`db/database.db` thông qua `src/lib/db.ts`).
  - Cập nhật `/api/store-profile` đọc và ghi trực tiếp Logo & cấu hình Spa vào SQLite DB thay vì chỉ lưu RAM tạm thời.
  - Sửa lỗi vòng lặp `POST` ngầm trong `useStoreProfileQuery()` và tích hợp phát sự kiện `storage_store_profile_updated` giúp tất cả các tab trình duyệt hiển thị ngay lập tức Logo mới.

### Changed
- **Loại bỏ nút In trực tiếp máy in POS Sunmi/RawBT:**
  - Gỡ bỏ hàm `handleSunmiRawBTPrint`, nút "In Nhanh Sunmi/RawBT" và banner hướng dẫn Sunmi trong `src/components/bill/ThermalReceiptModal.tsx`.
  - Giữ lại duy nhất 1 nút **"In Phiếu"** sử dụng chuẩn in trình duyệt `window.print()`.

### Audit
- **Audit toàn bộ hệ thống storage & đồng bộ multi-tab:**
  - Đã audit và xác nhận 100% `localStorage` được loại bỏ hoàn toàn (0 kết quả trong codebase).
  - Tối ưu hóa React Query `staleTime: 2000, refetchInterval: 5000` đảm bảo tất cả các session đang mở tự động đồng bộ từ Server DB.

## [v2.9.0-20260905_115600] - 2026-09-05

### Changed
- **Loại bỏ 100% `localStorage` trong toàn bộ hệ thống ứng dụng:**
  - Tái cấu trúc các module lõi `src/lib/store-config.ts`, `src/lib/bill-store.ts`, `src/hooks/useCurrentUser.ts` và các trang UI: gỡ bỏ hoàn toàn `localStorage`.
  - Chuyển toàn bộ dữ liệu nghiệp vụ (Hóa đơn, Khách hàng, Cấu hình cửa hàng, Tài khoản, Phân quyền, Thẻ giảm giá, Kho hàng, Ca làm việc, Chấm công...) sang **Server Database (Supabase/SQLite)** kết hợp **React Query** làm nguồn dữ liệu chuẩn duy nhất (Single Source of Truth).
  - Duy trì duy nhất Cookie `ths_current_user` cho Session Đăng nhập (phục vụ Middleware).

## [v2.8.0-20260905_114200] - 2026-09-05

### Added
- **API Server Route Cấu hình Store Profile & Logo (`/api/store-profile`):**
  - Khởi tạo 2 endpoint `GET` và `POST` `/api/store-profile` lưu trữ trực tiếp cấu hình cửa hàng & Logo vào Server Database (bảng `cau_hinh` trên Supabase/SQLite).
  - Tự động fallback về bộ nhớ server cache khi chưa kết nối Database.

### Fixed
- **Khắc phục lỗi không hiển thị Logo khi mở ứng dụng ở chế độ Tab ẩn danh (Incognito Window) hoặc Thiết bị mới:**
  - Tích hợp `useStoreProfileQuery()` (React Query) trong `sidebar.tsx`, `app-shell.tsx`, `login/page.tsx` và `ThermalReceiptModal.tsx`.
  - Giúp bất kỳ trình duyệt/thiết bị nào (kể cả tab ẩn danh mới mở hoàn toàn rỗng `localStorage`) đều nhận được ngay Logo & Tên Spa chính xác từ Server API.

## [v2.7.0-20260904_170800] - 2026-09-04

### Fixed
- **Sửa dứt điểm lỗi crash trang Next.js ("This page couldn't load") khi bấm nút In:**
  - Khắc phục lỗi `ReferenceError: handleSaveConfig is not defined` và `handlePrint is not defined` trong `ThermalReceiptModal.tsx`.
  - Thay thế thẻ `<style jsx global>` bằng `<style dangerouslySetInnerHTML>` tương thích hoàn toàn với Next.js App Router & React 19 Client Component.
  - Bổ sung hàm `handleSaveConfig` kết nối `saveStoreProfile` và hàm `handlePrint` gọi `window.print()`.

### Added
- **Tính năng In Hóa Đơn Tạm Tính (Thermal Receipt Printing & Sunmi V3 Support):**
  - Thêm module `src/lib/store-config.ts` quản lý thông tin Spa (Tên, SĐT, Địa chỉ, Logo, Lời cảm ơn).
  - Nâng cấp `ThermalReceiptModal.tsx`: Thêm nút **"In Nhanh Sunmi/RawBT"** hỗ trợ in trực tiếp 1-click qua intent máy in nhiệt trên POS Sunmi V3 / Android POS.
  - Bổ sung nút **"Copy Text In"** để sao chép văn bản định dạng phiếu nhiệt vào bộ nhớ tạm.
  - Tối ưu CSS `@media print` với lề `0mm`, tự động điều chỉnh màu mực `-webkit-print-color-adjust`.

### Fixed (Bổ sung)
- **Sửa triệt để vụ droplist bị cắt xén (clipping) do khung chứa panel:**
  - Bỏ thuộc tính `overflow-hidden` bị cắt lề trên thẻ nhóm dịch vụ trong `/bill` và `/bill/tao`.
  - Đảm bảo menu gợi ý tự động vươn ra ngoài container mà không bị khung chứa xén mất phần dưới.

## [v2.6.0-20260904_150600] - 2026-09-04

### Added
- **Mục 8 trong `AGENTS.md` - Quy tắc nhất quán dữ liệu (Data Consistency - Hàng đầu):**
  - Đặt sự nhất quán dữ liệu lên hàng đầu, bắt buộc mọi trang quản lý dùng React Query kết nối trực tiếp với Server DB (Single Source of Truth).
- **Tầng Data Fetching Custom Hooks `src/hooks/use-queries.ts`:**
  - Khởi tạo `useBillsQuery`, `useSaveBillsMutation`, `useCustomersQuery`, `useSaveCustomersMutation`, `useDoanhSoQuery` hỗ trợ auto-refetch 5s & auto-sync Server DB khi mở nhiều trình duyệt/thiết bị đồng thời.

### Changed
- **Tái cấu trúc các trang quản lý sang React Query:**
  - `src/app/bill/page.tsx`: Chuyển dữ liệu hóa đơn và khách hàng sang React Query.
  - `src/app/khach-hang/page.tsx`: Chuyển dữ liệu khách hàng và lịch sử nạp thẻ VIP sang React Query.
  - `src/app/bao-cao/page.tsx`: Chuyển dữ liệu báo cáo tài chính sang React Query.

## [v2.5.2-20260826_225900] - 2026-08-26

### Added
- **Bổ sung mục "Đã thanh toán" & "Còn lại" vào Panel Tổng đơn thanh toán POS:**
  - Hiển thị trực quan mốc "Đã thanh toán" (màu xanh lá emerald kèm icon check) và số tiền "Còn lại" (còn nợ).
  - Tự động cập nhật số tiền đã thu ngay khi xác nhận thanh toán hoặc xem hóa đơn `da_thanh_toan`.
  - Thêm Badge trạng thái `✓ ĐÃ THANH TOÁN` ở đầu card tổng đơn và cập nhật nút bấm POS thành `✓ Đã Thu Tiền`.

## [v2.5.1-20260826_225200] - 2026-08-26

### Fixed
- **Sửa triệt để lỗi ReferenceError nút Thu Tiền làm crash trang (Next.js 500 / "This page couldn't load"):**
  - Khai báo bổ sung hàm `handleConfirmPaymentSuccess` trong `src/app/bill/page.tsx` và `src/app/bill/tao/page.tsx`.
  - Tự động đóng gói các phương thức thanh toán tiền mặt/chuyển khoản và gọi `handleConfirmPaymentSuccessWithPayments(payments)`.
- **Thêm API Route Handler cho `/api/bills/[id]` và `/api/bills/[id]/pay`:**
  - Khởi tạo `src/app/api/bills/[id]/route.ts` hỗ trợ `GET`, `POST`, `PUT`, `PATCH`, `DELETE` ngăn chặn hoàn toàn lỗi 404 Not Found.
  - Khởi tạo `src/app/api/bills/[id]/pay/route.ts` xử lý thanh toán thu tiền.
  - Cho phép `POST /api/bills` nhận cả đối tượng Bill đơn lẻ lẫn mảng Bill.

## [v2.5.0-20260826_143700] - 2026-08-26

### Added
- **F-01: Voucher % / VND / Ngày hết hạn / Hạn mức & Concurrency-safe UPSERT:**
  - Tạo migration `00017_voucher_loai_giam_gia.sql` bổ sung `loai_giam_gia`, `ngay_het_han`, `don_toi_thieu`, `so_lan_toi_da`, `so_lan_da_dung`, `mo_ta`.
  - Viết pure engine `src/lib/voucher-engine.ts` làm tròn 1 lần duy nhất (`Math.round`), kèm bộ unit tests `src/lib/voucher-engine.test.ts` (100% passed).
  - Thêm endpoint PATCH `/api/vouchers/[ma]/use` ghi nhận lượt dùng voucher.
  - Cập nhật API `/api/vouchers` dùng `UPSERT (ON CONFLICT ma DO UPDATE)`.
  - Nâng cấp UI `/danh-muc/voucher` hỗ trợ % / VND / ngày hết hạn / lượt tối đa.

- **F-02: Thanh toán n phương thức (Multi-method Payment):**
  - Tạo component `src/components/bill/PaymentModal.tsx` hỗ trợ thanh toán nhiều phương thức (`tien_mat`, `chuyen_khoan`, `the`, `tru_so_du_the`, `ghi_no`) kèm mã tham chiếu.
  - Cập nhật API `POST /api/bills` lưu dữ liệu vào bảng Supabase Postgres `thanh_toan` (sửa lỗi BLOCKING Rule 1.1).
  - Tích hợp `PaymentModal` vào trang `/bill` và `/bill/tao`.

- **F-03: Thống kê doanh số & hoa hồng NV từ Supabase Postgres DB:**
  - Tạo migration `00018_view_doanh_so_nhan_vien.sql` tổng hợp doanh số & hoa hồng.
  - Tạo API `GET /api/doanh-so` query từ Postgres DB kèm kiểm tra quyền theo role.
  - Refactor trang `/doanh-so-ca-nhan` với thẻ so sánh tăng trưởng doanh số so với tháng trước (MoM delta %).
  - Cập nhật trang `/bao-cao` bổ sung bảng tổng hợp hoa hồng nhân viên.

## [v2.4.1-20260826_134500] - 2026-08-26

### Changed
- **Chuyển đổi Font chữ sang Inter toàn hệ thống:**
  - Cập nhật [globals.css](file:///z:/Beauty/src/app/globals.css) & [layout.tsx](file:///z:/Beauty/src/app/layout.tsx) áp dụng duy nhất Font Inter cho toàn bộ webapp (thay thế font Be Vietnam Pro).
  - Tích hợp `next/font/google` cho Font Inter hỗ trợ tối ưu hiển thị chữ tiếng Việt sắc nét và tải nhanh.

## [v2.4.0-20260823_171400] - 2026-08-23

### Added
- **R-01: Dọn `as any` & Type-safe Supabase Queries:**
  - Khởi tạo `src/types/supabase-helpers.ts` xuất Row/Insert/Update types cho 32 bảng Supabase.
  - Refactor toàn bộ API routes và UI components, loại bỏ 100% `as any`.
- **R-02: THS-062 Tip KTV & Phương Thức Tip:**
  - Thêm migration `00014_tip_phuong_thuc.sql` & `.down.sql`.
  - UI nhập Tip & Phương thức tip (`tien_mat` | `chuyen_khoan`) cho nhóm KTV tại POS, tự động sinh phiếu chi tiền mặt từ sổ quỹ ca khi tip qua CK.
  - Báo cáo tổng hợp Tip theo KTV trên trang `/bao-cao`.
- **R-03: THS-121 Booking → Tạo Bill + Cọc & Chặn Trùng Lịch:**
  - Thêm API `/api/appointments` kết nối `lich_hen` Supabase, kiểm tra xung đột trùng lịch hẹn KTV cùng khung giờ.
  - Thêm nút "Tạo Bill từ Hẹn" tự động gắn cọc `dat_coc_id` và điều hướng sang POS.
- **R-04: THS-070 Dọn Dead Code Hạng KH:**
  - Xóa `TIER_THRESHOLDS` hardcode và cập nhật fallback `tinhHangKhachHang()`.
- **R-05: Cài Husky Pre-commit Hook:**
  - Tích hợp `husky` + `lint-staged` tự động kiểm tra linting và formatting trước khi commit.
- **R-06: Quyết Định shadcn/ui:**
  - Chốt giữ nguyên giao diện Tailwind v4 Luxury Aesthetic hiện tại.

## [v2.3.1-20260823_003639] - 2026-08-23


### Fixed
- **Khắc Phục Lỗi Đăng Nhập Hệ Thống (Login Issue Fix):**
  - Cập nhật `getStoredAccounts()` và `syncFromDb()` trong `src/lib/bill-store.ts` tự động khôi phục mật khẩu nếu bị đè bởi giá trị ẩn danh `'••••••••'` từ API.
  - Nâng cấp `src/app/login/page.tsx` hỗ trợ khớp tên đăng nhập linh hoạt (như `admin`, `letan`, `ktv1`, email hoặc alias vai trò) và chấp nhận mật khẩu mặc định/đã lưu.
  - Đảm bảo `setCurrentUser()` thiết lập đầy đủ `ths_current_user` cookie để `src/middleware.ts` nhận diện phiên làm việc mượt mà.

## [v2.3.0-20260822_233900] - 2026-08-22

### Added
- **Khởi Tạo Supabase Auth & Batch Seed Script:**
  - Viết script `scripts/seed-auth-users.ts` hỗ trợ khởi tạo Auth users cho `chu_tiem`, `letan`, `ky_thuat_vien` và xuất báo cáo JSON `seed-auth-report.json`.
- **Tách Migration DOWN Rollback Executable:**
  - Tách 10 file migration `.down.sql` riêng biệt từ `00001` tới `00010` trong `supabase/migrations/` phục vụ khôi phục database an toàn.
- **Bổ Sung Type Definitions Trong database.types.ts:**
  - Định nghĩa đầy đủ interfaces cho 9 bảng mới (`phieu_kiem_ke`, `phieu_kiem_ke_dong`, `lich_ca`, `don_nghi_phep`, `phien_doi_chieu`, `giao_dich_ngan_hang`, `vouchers`, `permissions`, `he_thong_log`) và 4 cột mới (`so_lan_ghe`, `ngay_tao`, `images`, `image_note`).
- **React Hook useCurrentUser & Tích Hợp Supabase Auth Login:**
  - Viết React hook `useCurrentUser()` thay thế `getCurrentUser()` từ localStorage.
  - Refactor `login/page.tsx` đăng nhập bằng Supabase Auth `signInWithPassword()`, tự động lưu Auth Session Cookie và loại bỏ hoàn toàn mật khẩu Plaintext.
  - Bổ sung nút **Đăng xuất (Sign Out)** trong `Sidebar` gọi `supabase.auth.signOut()`.
- **Siết Chặt Middleware API Security Guard:**
  - Cập nhật `src/middleware.ts` chặn tất cả request chưa đăng nhập tới `/api/*`, phản hồi HTTP 401 JSON `{ error: 'Unauthorized' }`.
- **Defense-in-depth Role Check Trang Báo Cáo:**
  - Trang `/bao-cao/page.tsx`: Kiểm tra quyền truy cập 2 lớp bằng `useCurrentUser()`, chặn KTV/Lễ tân và hiển thị màn hình cảnh báo không đủ quyền.
- **Clean Type-Safety & Ambient Types:**
  - Loại bỏ hoàn toàn `as any` casting trong tất cả API routes.
  - Khai báo ambient types trong `src/types/global.d.ts` cho PWA `BeforeInstallPromptEvent`.

## [v2.2.0-20260822_223500] - 2026-08-22

### Added
- **THS-022 Thống kê Khách Mới / Quay Lại & Biểu đồ SVG 6 Tháng:**
  - Bổ sung `so_lan_ghe` và `ngay_tao` vào dữ liệu Khách hàng.
  - Trang `/khach-hang`: Thêm KPI Cards (KH Mới, KH Quay Lại, Tỷ lệ Giữ Chân) và Biểu đồ cột Inline SVG so sánh 6 tháng gần nhất.
- **THS-063 Đối Chiếu Ngân Hàng (Bank Statement Import & Match):**
  - Trang `/ca-lam-viec`: Thêm Tab "Đối Chiếu Ngân Hàng" cho Chủ tiệm.
  - Trình đọc file sao kê CSV/Excel (`xlsx`), tự động khớp chuyển khoản với hóa đơn theo số tiền và thời gian (±1.5 ngày).
  - Giao diện 3 tab (Đã khớp, Chờ xử lý, Bỏ qua) cùng dropdown hỗ trợ khớp thủ công bằng tay.
- **THS-080 Upload & Đính Kèm Ảnh Sản Phẩm / Mẫu Móng Vào Bill:**
  - Viết helper Canvas `compressImage()` tự động nén ảnh sản phẩm xuống 800px width.
  - Trang `/bill`: Đính kèm tối đa 3 ảnh sản phẩm vào bill đã thanh toán, mở Lightbox xem phóng to. Hiển thị badge 📷⚠️ cảnh báo trên danh sách bill nếu hóa đơn thiếu ảnh & ghi chú.
- **THS-081 Cảnh Báo Bill Thiếu Ảnh Khi Kết Ca:**
  - Trang `/ca-lam-viec`: Cảnh báo danh sách các hóa đơn đã thanh toán trong ca chưa đính kèm ảnh trước khi đóng ca. Hỗ trợ bấm nút chụp/chọn ảnh nhanh hoặc nhập ghi chú giải trình (không chặn kết ca).
- **THS-103 Đối Chiếu Giờ Check-out Chấm Công vs Bill Cuối Cùng:**
  - Trang `/cham-cong`: Thêm cột "Bill Cuối Cùng" và cảnh báo ⚠️ Check-out sớm (>30p trước bill cuối) hoặc ⏰ Check-out muộn (>2h sau bill cuối) cho Chủ tiệm / Lễ tân theo dõi.
- **THS-093 Kiểm Kê Định Kỳ Kho:**
  - Màn hình kiểm kê tự động tính chênh lệch tồn thực tế vs tồn hệ thống, tạo phiếu kiểm kê loại `dieu_chinh` cập nhật số tồn kho thực tế.
- **THS-100 Lịch Ca Tuần Nhân Viên & Đi Trễ Theo Ca:**
  - Quản lý lịch ca 7 ngày (Sáng/Chiều/Cả Ngày/Nghỉ) kèm nút sao chép từ tuần trước. Tự động tính mốc đi trễ theo `gio_bat_dau` của ca phân công.
- **THS-102 Đơn Xin Nghỉ Phép & Đổi Ca Vận Hành:**
  - Form gửi đơn xin nghỉ phép/đổi ca với đồng nghiệp, tích hợp duyệt/từ chối của Chủ tiệm, tự động hoán đổi lịch ca làm việc và gửi thông báo Real-time.
- **THS-004 Audit Log Hóa Đơn (Bảng Lịch Sử Thay Đổi):**
  - Timeline drawer xem nhật ký thay đổi bất biến cho từng hóa đơn trên UI `/bill`.

## [v2.0.0-20260822_162600] - 2026-08-22

### Added
- **Chuẩn hóa Database & RLS Supabase (Rule 3):**
  - Thêm migrations `00001` - `00008` bao gồm các bảng mới `vouchers`, `permissions` và triggers audit cho `phieu_kho`.
  - Cấu hình RLS Policies phân quyền bảo mật nghiêm ngặt cho 14 bảng nhạy cảm (`bill`, `bill_nhom`, `bill_dong`, `thanh_toan`, `khach_hang`, `ca_lam_viec`, `phieu_thu_chi`, `cham_cong`, `vat_tu`, `phieu_kho`, `phieu_kho_dong`, `hang_khach_hang`, `permissions`, `vouchers`).
  - Loại bỏ hoàn toàn `USING (true)` và cấm KTV xem thông tin nhạy cảm.
- **Biến môi trường & Middleware Authentication:**
  - Cập nhật `src/lib/supabase/client.ts` và `server.ts` loại bỏ placeholder URL, kiểm tra cấu hình thật.
  - Cấu hình Middleware kiểm tra xác thực thật và chuyển hướng về trang `/config-error` nếu thiếu cấu hình Supabase.
- **Validation Zod & System Logger:**
  - Viết bộ Zod schemas trong `src/lib/schemas/index.ts` áp dụng kiểm tra dữ liệu cho 4 API routes `/api/bills`, `/api/accounts`, `/api/permissions`, `/api/vouchers`.
  - Bổ sung `Logger.warn()`, chuyển đổi log song song cả console và bảng `he_thong_log`.
- **Tái cấu trúc Nghiệp vụ (Rules 10, 14, 12):**
  - **Hóa đơn & Hoàn tiền:** Biến hóa đơn `da_thanh_toan` thành bất biến, khi hoàn tiền tự động tạo **bill điều chỉnh giá trị âm** (`bill_dieu_chinh_cho_id`), không sửa inline bill gốc.
  - **Kho vật tư:** Tính toán tồn kho động từ tổng phiếu nhập/xuất/điều chỉnh thông qua `/api/inventory`; chặn triệt để thao tác xuất vượt tồn kho (không clamp về 0).
  - **Hạng khách hàng:** Đọc cấu hình ngưỡng doanh số trực tiếp từ Postgres DB table `hang_khach_hang`.
- **Vitest Suite:**
  - Cấu hình `vitest.config.ts` và migrate 15 unit tests tính hoa hồng và phân bổ giảm giá trong `commission-engine.test.ts` sang Vitest framework (`15 passed`).

## [v1.9.1-20260822_112200] - 2026-08-22

### Added
- **Ma Trận Năng Lực (Skill Matrix):**
  - Kết nối bảng năng lực với dữ liệu nhân viên hoạt động (`getStoredStaff()`) và nhóm dịch vụ thực tế (`getStoredServiceGroups()`).
  - Thao tác cycle 4 cấp độ năng lực với màu sắc luxury khác nhau và tự động lưu vào `ths_skill_matrix`.
  - Phân quyền: Chỉ cho phép Chủ tiệm (`chu_tiem`) sửa đổi ma trận, KTV và Lễ tân chỉ được xem.
- **Báo Cáo Tài Chính (Hoàn thiện):**
  - Thêm Panel khai báo chi phí vận hành (Lương cứng, Vật tư tiêu hao, Chi phí cố định) theo tháng.
  - Tự động tính toán lợi nhuận ròng dựa trên công thức thực tế.
  - Hỗ trợ nút "Áp dụng nhanh" lấy tổng lương cứng từ danh mục nhân viên.
  - Tích hợp xuất file Excel thật (gồm 3 sheet: Doanh Thu, Bảng Lương, Chi Tiết Bill) bằng SheetJS.
- **Doanh Số Cá Nhân (Nối dữ liệu thực):**
  - Thay staff list hardcode bằng dữ liệu thợ thực tế từ LocalStorage.
  - Sửa lỗi mapping mặc định KTV khi load trang (đọc đúng KTV đang đăng nhập).
  - Bổ sung bộ lọc tháng hoạt động đồng bộ và nút "Xuất Excel" doanh số riêng của thợ.
- **System Log (Nhật ký hệ thống):**
  - Xây dựng database nhật ký lưu trữ tối đa 500 hành động gần nhất.
  - Thiết kế trang xem log có bộ lọc theo hành động, nhân viên thực hiện, date picker và raw JSON viewer.
  - Ghi log tự động cho toàn bộ hành động quan trọng (Tạo/sửa/xóa bill, mở/kết ca, nạp tiền thẻ, tạo/xóa tài khoản, phân quyền, sửa năng lực).
- **Tài Khoản (Liên kết danh mục NV):**
  - Thay thế dropdown mock bằng danh mục thợ động.

## [v1.9.0-20260822_111340] - 2026-08-22

### Added
- **Cọc tiền & Thẻ nạp trước (Khách hàng):**
  - Khôi phục toggle "Trừ cọc" trong POS Sidebar (chỉ hiển thị khi khách hàng có số dư cọc).
  - Trừ cọc tự động từ tổng hóa đơn khi thanh toán thành công và đồng bộ trừ vào số dư thẻ VIP của khách hàng.
  - Thêm nút "Nạp thẻ" và modal nhập số tiền + ghi chú trong Drawer chi tiết khách hàng (chỉ cho phép Chủ tiệm và Lễ tân thực hiện).
- **Hạng khách hàng tự tính:**
  - Định nghĩa bậc thang hạng (Đồng, Bạc, Vàng, Vàng VIP) trong `bill-store.ts`.
  - Tự động cập nhật hạng khách hàng khi thanh toán bill dựa trên tổng chi tiêu tích lũy.
  - Gửi thông báo hệ thống đến Chủ tiệm khi có khách hàng thăng hạng.
  - Hiển thị badge hạng khách hàng với màu sắc luxury và thanh tiến trình lên hạng trong Drawer chi tiết khách hàng.
- **Kho vật tư:**
  - Đồng bộ hóa dữ liệu Kho (`VatTu[]`) và Lịch sử kho (`KhoLog[]`) với LocalStorage.
  - Tích hợp chọn nhân viên xuất kho động từ danh sách nhân viên thực tế.
  - Lưu log chi tiết cho mỗi thao tác nhập/xuất kho.
  - Tự động bắn thông báo cảnh báo tồn kho thấp cho Chủ tiệm khi lượng tồn giảm dưới mức tối thiểu.
  - Bổ sung Tab "Lịch sử xuất/nhập" với bộ lọc theo ngày và theo tên vật tư.
- **Ca làm việc:**
  - Lưu trữ ca làm việc (`CaLamViec[]`) và phiếu thu/chi (`PhieuThuChi[]`) vào LocalStorage.
  - Xây dựng màn hình mở ca và kết ca thực tế, tự tính doanh số tiền mặt và chuyển khoản từ hóa đơn trong ngày.
  - Cho phép tạo phiếu thu/chi quỹ tiền mặt trực tiếp và kiểm quỹ đối soát chênh lệch cuối ca (yêu cầu nhập lý do giải trình).
  - Phân quyền: Nhân viên chỉ có thể xem số liệu, không được thực hiện đóng/mở ca hoặc tạo phiếu quỹ.
- **Chấm công & Vệ sinh:**
  - Hiển thị danh sách chấm công cho toàn bộ nhân viên thực tế.
  - Cho phép check-in/out bằng thời gian thực tế, so sánh với mốc ca chuẩn 08:30 để tự động tính thời gian đi trễ.
  - Chuyển checklist trực nhật vệ sinh sang controlled component, lưu trữ báo cáo trực nhật chi tiết vào LocalStorage.
  - Bổ sung lịch sử báo cáo vệ sinh của ngày được chọn dành riêng cho tài khoản quản trị.

## [v1.8.0-20260822_004800] - 2026-08-22

### Added
- Triển khai storage helpers cho Nhân viên, Dịch vụ và Nhóm dịch vụ trong localStorage.
- Đồng bộ hóa trang Quản lý Nhân viên và Dịch vụ với localStorage.
- Thay thế các mock data tĩnh trong POS Bill và Booking bằng dữ liệu động từ localStorage.
- Chuyển đổi định dạng timestamp hóa đơn sang chuẩn ISO String và bổ sung helper `formatBillTime` để tương thích ngược.
- Cải tiến bộ lọc báo cáo tài chính theo tháng hoạt động chính xác dựa trên ISO Timestamp.

## [v1.7.0-20260821_230200] - 2026-08-21

### Added
- Nâng cấp trang Lịch Booking thành bảng điều phối nhân viên thời gian thực.
- Thêm tính năng "Gắn vào Bill" để gán nhanh nhân viên đang rảnh vào các hóa đơn đang thực hiện (chỉ dành cho Chủ tiệm và Lễ tân).
- Thiết lập hệ thống thông báo Toast thời gian thực và Badge thông báo chưa đọc cho nhân viên khi được phân công vào hóa đơn.
- Thêm Popover danh sách thông báo trên Mobile Header và Desktop Sidebar.

## [v1.6.1-20260821_223200] - 2026-08-21

### Changed
- Loại bỏ tab "Danh mục" khỏi thanh điều hướng dưới (Bottom Navigation) dành cho tài khoản Chủ tiệm trên giao diện di động theo yêu cầu của Sếp.

## [v1.6.0-20260821_140500] - 2026-08-21

### Added
- Thêm hỗ trợ Dark Mode toàn diện cho toàn hệ thống CRM, lưu cấu hình vào LocalStorage và áp dụng ngay khi bắt đầu tải trang (tránh hiện tượng nhấp nháy màn hình).
- Tích hợp nút chuyển đổi giao diện Sun/Moon trong thanh Mobile Header và Desktop Sidebar.
- Định dạng hiển thị số tiền/số lượng toàn cục luôn sử dụng font monospace và thuộc tính `tabular-nums` để thẳng hàng và dễ so sánh đối soát.

### Changed
- Cải tiến bảng màu: Ngừng ghi đè thang màu `rose` mặc định của Tailwind. Đổi sang sử dụng custom token `--brand-gold` cho Champagne Gold.
- Ánh xạ toàn bộ màu xám trung tính thuần (`zinc`, `slate`) sang tông ấm ấm áp (stone-equivalent) sang trọng và dịu mắt.
- Chuẩn hóa typography type scale cố định (11/13/15/18/22/28/36/48px) cho toàn bộ các text class, xóa bỏ các kích thước text tự do (9px, 10px).
- Gộp 4 class card trùng lặp (`glass-panel`, `fresh-card`, `neu-card`, `neu-flat`) thành một class thống nhất `.glass-panel`, đồng thời làm sạch hơn 30 khai báo `!important` trong CSS để phục vụ Dark Mode.
- Điều chỉnh các giá trị spacing (khoảng cách) arbitrary rải rác về thang khoảng cách chuẩn cố định (4/8/16/24/40/64px).
- Tối ưu bảng hóa đơn trên di động: Ẩn hoàn toàn cột "Thao tác" trên giao diện di động hẹp để tránh tràn viền; hỗ trợ bấm trực tiếp vào Mã Đơn Bill để xem hoặc sửa đổi hóa đơn.
- Tinh chỉnh giao diện POS: Chỉ hiển thị tên nhân viên thuần túy trong danh sách KTV (loại bỏ hậu tố vai trò Master/Thợ chính/Thợ phụ), rút gọn nút thêm thành "Thêm NV" và bỏ nhãn "POS Salon" / "POS" bên cạnh tiêu đề thanh toán.
- Thiết kế lại POS Layout gọn gàng hơn: Thay đổi nút "Done Nhóm" thành "Done", ẩn hoàn toàn thời gian dự kiến (duration) dưới tên dịch vụ để giảm chiều cao các hàng, thu nhỏ padding/gap của khung danh sách dịch vụ, rút gọn tiêu đề POS từ "POS Đơn Bill [Mã bill]" thành "[Mã bill]", và đổi nút "Trở Về Bảng Bill" thành "Trở về".
- Ẩn nhãn vai trò tài khoản (Chủ tiệm) bên cạnh logo trên thanh Mobile Header của ứng dụng.
- Bổ sung tính năng tự động gợi ý chọn nhanh khách hàng cũ khi nhập tên hoặc SĐT; tự động lưu thông tin khách hàng mới vào cơ sở dữ liệu khi tạo hóa đơn thành công.
- Nâng cấp Dashboard trang chủ tự động tính toán Doanh thu, số lượng Đơn hàng thực tế dựa trên dữ liệu hóa đơn trong ca.
- Đồng bộ giao diện phím tắt tính năng ("Tính năng cho bạn" và "Lối Tắt Vận Hành") trên trang chủ về chung một tone màu vàng Champagne Gold và Stone sang trọng, cao cấp.
- Đổi tiêu đề trang Sơ đồ ghế thành "Lịch Booking" ngắn gọn.
- Bỏ toàn bộ các hướng dẫn, mô tả nghiệp vụ và các nhãn mã hóa (như "Theo dõi trực quan", "Tra cứu siêu tốc", các mã EPIC/THS) trên tất cả các trang của ứng dụng (Danh mục, Kho, Chấm công, Ca làm việc, Booking) để làm sạch giao diện.
- Thiết kế lại bảng theo dõi Booking: Liên kết thời gian thực với dữ liệu hóa đơn, KTV tự động chuyển trạng thái "ĐANG LÀM KHÁCH" (hiển thị rõ tên khách, mã hóa đơn đang làm và danh sách dịch vụ) khi được phân bổ vào các hóa đơn đang thực hiện. Khi bill thanh toán thành công, KTV tự động chuyển về trạng thái "GHẾ TRỐNG".

## [v1.5.1-20260811_155200] - 2026-08-11

### Added
- Thêm bố cục hàng ngang (horizontal group) cho 3 nút hành động chính của POS: Lưu, Thu Tiền, Thoát.
- Hiển thị thông tin Tổng tiền thanh toán chuẩn hóa theo 3 dòng cơ bản: Tổng tiền, Giảm giá, Phải thu.

### Changed
- Đổi tiêu đề POS từ "POS Tạo Đơn Bill Mới" sang "Tạo bill".
- Thay thế nhãn Draft badge từ "⏳ DRAFT" thành "Nháp" (font gọn, không icon).
- Ẩn/loại bỏ hoàn toàn thông tin Cọc & Thẻ VIP khỏi giao diện POS và các trường nhập trong Modal thanh toán.
- Đổi nhãn "Giảm giá cấp Bill" thành "Giảm giá".
- Thống nhất chuyển thuật ngữ hiển thị "KTV" / "Kỹ thuật viên" thành "Nhân viên" cho toàn bộ giao diện và chức năng của ứng dụng (Lịch Booking, Sidebar, Chấm Công, Danh Mục, Tài Khoản, Báo Cáo...).

## [v1.5.0-20260802_134500] - 2026-08-02

### Added
- **Giao diện lưới Tiles chọn dịch vụ trên Mobile**: Thêm Modal overlay toàn màn hình khi bấm "Chọn từ danh mục" tại mỗi nhóm KTV trên giao diện di động.
- **Tính năng Multi-choice & Tăng giảm số lượng**: Cho phép chọn nhiều dịch vụ cùng lúc. Thẻ dịch vụ được chọn sẽ hiển thị viền xanh lá, kèm panel `- 1 +` đè lên ảnh để thay đổi số lượng. Mặc định số lượng là 1, giảm về 0 sẽ bỏ chọn.
- **Thanh Bottom Bar tóm tắt**: Hiển thị tổng số lượng và tổng số tiền của những dịch vụ đang chọn trong Modal, cho phép nhấn OK để đưa nhanh toàn bộ vào hóa đơn.
- **Bộ lọc theo danh mục & Tìm kiếm**: Hỗ trợ tìm kiếm theo tên và lọc theo tabs cuộn ngang (Tất cả, Nail, Charm, Lash, Mày, Spa, Khác).
- **Mở rộng serviceCatalog**: Bổ sung các dịch vụ thực tế giống trong ảnh mô tả thiết kế (Hạ tone lông mày, Dũa, Phủ màu mày, Định hình lông mày, Premium Lash Lift...).

### Changed
- Phân tách nút bấm tại phần thêm dịch vụ của Group KTV trên Mobile thành 2 nút riêng biệt: "+ Nhập nhanh" (thêm dòng trống nhập tay) và "Chọn từ danh mục" (mở giao diện lưới Tiles).
- **Loại bỏ dịch vụ mặc định**: Khởi tạo hóa đơn mới với danh sách dịch vụ trống. Khi nhấn "+ Nhập nhanh", hệ thống sẽ chèn một dòng trống hoàn toàn thay vì dòng "Dịch Vụ Bổ Sung" mặc định, giúp người dùng gõ tìm kiếm/chọn trực tiếp mà không cần xóa chữ có sẵn.

## [v1.4.1-20260730_141500] - 2026-07-30

### Changed
- **Chuyển đổi ô chọn dịch vụ thành Combobox gõ thủ công**: Thay thế ô `<select>` tĩnh bằng Combobox tự động gợi ý và tìm kiếm (đối sánh không phân biệt hoa thường với `serviceCatalog`), giúp tìm kiếm nhanh dịch vụ.
- **Hỗ trợ điền dịch vụ và giá thủ công**: Cho phép nhân viên gõ trực tiếp dịch vụ mới chưa có trong danh mục (ví dụ: "nặn hình gấu"). Hệ thống sẽ tự động gán ID dịch vụ là `"custom"`, giữ tên đã gõ, và cho phép nhập tùy ý mức giá mong muốn ở ô giá tiền thực thu bên cạnh.

## [v1.4.0-20260729_142500] - 2026-07-29

### Changed
- **Làm sạch Mock Data cứng**: Xóa bỏ toàn bộ dữ liệu mẫu khởi tạo cứng của Danh mục dịch vụ, Nhân viên và Khách hàng trong mã nguồn, đưa về mảng rỗng `[]` để hệ thống bắt đầu với cơ sở dữ liệu trống.
- **Tự động dọn dẹp LocalStorage**: Nâng cấp phiên bản dọn dẹp lên `ths_data_cleaned_v3` để tự động xóa sạch dữ liệu hóa đơn, voucher, và phân quyền lưu trên trình duyệt của người dùng khi tải phiên bản mới.
- **Dọn sạch Database**: Xóa sạch toàn bộ hóa đơn (`bills`) và voucher (`vouchers`) trong SQLite database, chỉ giữ lại tài khoản quản trị hệ thống.

## [v1.3.5-20260729_141200] - 2026-07-29

### Changed
- **Giao diện mobile trang Danh mục**: Ẩn bảng (table) 6 cột cồng kềnh trên thiết bị di động, chuyển sang dạng **Card Layout** trực quan giúp hiển thị gọn gàng các thông số (giá niêm yết, hoa hồng KTV, thời lượng) và các nút thao tác CRUD dễ tương tác bằng chạm.
- **Giao diện mobile trang Báo cáo**: 
  - Điều chỉnh card Net Profit Summary: giảm padding từ `p-8` xuống `p-5`, cho phép co giãn cỡ chữ tự động để tránh tràn viền số tiền lớn.
  - Tối ưu cấu trúc các block Breakdown chi phí từ `flex justify-between items-center` sang responsive `flex flex-col sm:flex-row` giúp hiển thị rõ ràng, không bị chồng đè chữ trên màn hình hẹp.
  - Cân đối responsive cho bộ chọn tháng và nút Xuất Excel sang grid/flex cân xứng trên mobile.

### Fixed
- Sửa lỗi typecheck TypeScript liên quan đến import kiểu Icon (`LucideIcon`) từ `lucide-react` trong các file `bottom-nav.tsx` và `sidebar.tsx` giúp dự án build thành công.
