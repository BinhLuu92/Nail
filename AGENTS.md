# Lumière Beauty & Spa - Landing Page Test Project

## 1. Xưng hô và giao tiếp
* **Bắt buộc**: Luôn gọi người dùng là **Sếp**.

## 2. Môi trường triển khai
* Dự án này được triển khai trên VPS `ssh-vps-beauty` (`45.119.83.244`) dưới dạng **Docker container** và sử dụng **Docker Compose**. Mọi nâng cấp, phát triển tính năng và vá lỗi từ nay về sau BẮT BUỘC triển khai lên VPS này.
* Thông tin kết nối VPS được cấu hình trong MCP Server `ssh-vps-beauty`:
``` 
"ssh-vps-beauty": {
      "command": "npx",
      "args": [
        "-y",
        "@zibdie/ssh-mcp-server"
      ],
      "env": {
        "SSH_HOST": "45.119.83.244",
        "SSH_PORT": "22",
        "SSH_USERNAME": "root",
        "SSH_PASSWORD": "Nganha98@"
      },
      "disabled": false
    }
```
* Cổng (Port) được lựa chọn để triển khai dự án: **`9080`** (đã qua kiểm tra và xác định là cổng trống trên VPS).
* Địa chỉ Web (Domain) chính thức của dự án: **`app.thenailstory.studio`** (quản lý qua Cloudflare, Nginx reverse proxy trỏ về cổng `9080`).
* Công nghệ sử dụng (Tech base): **Node.js (Next.js 16 Standalone), SQLite, Docker**; đồng bộ dữ liệu chuẩn qua **React Query**.

## 3. Quy tắc can thiệp hệ thống VPS (Quan trọng)
* > [!IMPORTANT]
  > **Tuyệt đối không chỉnh sửa hoặc cấu hình bất kỳ thành phần nào trên VPS** nằm ngoài phạm vi các Docker container liên quan đến dự án này.
* Mọi thay đổi, cấu hình hệ thống chỉ được thực hiện thông qua môi trường Docker/Docker Compose của dự án.

## 4. Hướng dẫn đóng gói và triển khai tự động ứng dụng lên VPS
* **Tự động Deploy**: Sau khi hoàn thành việc phát triển tính năng hoặc sửa lỗi cho từng công việc, Agent BẮT BUỘC phải chạy script triển khai (`node scripts/deploy-vps.js`) để tự động đóng gói, cập nhật phiên bản và triển khai bản mới nhất lên VPS ngay lập tức mà không cần phải hỏi lại Sếp.
* **Quy tắc ngoại lệ `/codefirst` (Code-first mode)**: Khi Sếp sử dụng lệnh `/codefirst` hoặc nói "codefirst", "chỉnh code trước", "chưa đưa lên vps", "code trước ko đưa lên":
  * Agent **BẮT BUỘC CHỈ ĐƯỢC CHỈNH SỬA CODE, TEST VÀ BUILD CỤC BỘ** (`npm test`, `npm run build`).
  * **TUYỆT ĐỐI KHÔNG ĐƯỢC TỰ ĐỘNG CHẠY DEPLOY LÊN VPS**.
  * Agent chỉ được phép triển khai lên VPS khi Sếp ra lệnh xác nhận tiếp theo (ví dụ: "deploy", "update lên vps", "push prod").

## 5. Quy tắc đặt mã phiên bản (Versioning)
* **Cấu trúc phiên bản**: `v[A].[B].[C]-[timestamp]`
  * **`A`**: Phiên bản chính (do Sếp quyết định).
  * **`B`**: Thay đổi lớn (tính năng mới, cập nhật giao diện lớn).
  * **`C`**: Thay đổi nhỏ (sửa lỗi, cải tiến nhỏ).
  * **`timestamp`**: Lấy tự động tại thời điểm pushprod (triển khai lên production) theo định dạng `YYYYMMDD_HHmmss`.
* **Bắt buộc đồng bộ hiển thị phiên bản (Phiên bản Động)**:
  * File `src/lib/version.ts` chứa biến `APP_VERSION` phải **LUÔN LUÔN** được cập nhật đúng mã phiên bản mới nhất trước khi build / pushprod.
  * Tất cả các giao diện có hiển thị mã phiên bản (bao gồm **Trang Đăng Nhập `/login`**, **Thanh Sidebar**, **Footer**, **Giao diện mobile**) BẮT BUỘC phải import và hiển thị biến `APP_VERSION` từ `@/lib/version`. Tuyệt đối không được hardcode chuỗi phiên bản tĩnh.
  * Kịch bản triển khai `scripts/deploy-vps.js` BẮT BUỘC phải tự động cập nhật file `src/lib/version.ts` với `timestamp` hiện tại trước khi nén gói mã nguồn để đảm bảo bản build sản xuất luôn chính xác 100%.

## 6. Quy tắc backup dữ liệu
* **Sao lưu SQLite**: Trước khi chạy cập nhật mã nguồn (pushprod) hoặc thay đổi cấu trúc database, bắt buộc phải sao lưu file SQLite database (`.db` hoặc `.sqlite`) sang thư mục backup an toàn bên ngoài container trên VPS kèm theo timestamp dạng `database_YYYYMMDD_HHmmss.db`.
* **Sao lưu mã nguồn**: Trước khi đè mã nguồn mới lên VPS, phải tạo bản nén (.zip hoặc .tar.gz) của thư mục dự án hiện tại và lưu vào thư mục sao lưu lưu trữ trên VPS để có thể rollback ngay lập tức nếu xảy ra lỗi.

## 7. Quy tắc ghi log phát triển (Changelog)
* **Cập nhật file CHANGELOG.md**: Bắt buộc phải duy trì và cập nhật file `CHANGELOG.md` tại thư mục gốc dự án mỗi khi có thay đổi được triển khai.
* **Cấu trúc log**: Mỗi phiên bản ghi log phải tương ứng với mã phiên bản được định nghĩa ở mục 5 và ghi nhận rõ ràng các mục:
  * `### Added`: Các tính năng mới được phát triển.
  * `### Changed`: Các thay đổi cấu trúc, giao diện hoặc logic đã có.
  * `### Fixed`: Các lỗi đã được khắc phục.
* **Tính minh bạch**: Ghi chi tiết các file bị ảnh hưởng hoặc các API, bảng dữ liệu thay đổi để Sếp dễ dàng theo dõi.

## 8. Quy tắc lưu trữ bền vững & Nhất quán dữ liệu (Chống triệt để lỗi F5 mất dữ liệu)
* **Bắt buộc**: Sự nhất quán và tính bền vững của dữ liệu phải được đặt lên **hàng đầu** trong toàn bộ hệ thống.
* **Nguồn dữ liệu chuẩn duy nhất (Single Source of Truth)**:
  * Tất cả các phân hệ quản lý (Phân quyền, Tài khoản, Bill, Báo cáo, Khách hàng, Doanh số, Kho vật tư, Thu Chi, Ca làm việc...) BẮT BUỘC phải đọc và ghi dữ liệu trực tiếp từ **API Route Handler / Database SQLite Server**.
  * Tuyệt đối cấm việc chỉ cập nhật trạng thái tạm trong React State (`useState`) mà không persist dữ liệu xuống DB qua API.
* **Không phụ thuộc `localStorage` (Chống lưu nửa vời)**:
  * Dữ liệu nghiệp vụ và quyền hạn người dùng KHÔNG ĐƯỢC PHÉP phụ thuộc đơn lẻ vào `localStorage`.
  * `localStorage` CHỈ được dùng làm bộ nhớ đệm phụ (cache tạm giúp tăng tốc UI hoặc lưu thiết lập theme).
  * Mọi thay đổi quyền hạn hoặc dữ liệu phải được xác nhận lưu thành công vào SQLite trên server trước khi kết thúc tác vụ.
* **Đồng bộ tự động & Chống F5 mất dữ liệu (React Query)**:
  * Toàn bộ các trang/component phải sử dụng React Query (`@tanstack/react-query`) với cơ chế auto-refetch (`staleTime: 5000`, `refetchInterval: 5000` hoặc refetch khi window focus).
  * Sau khi thực hiện các tác vụ ghi (mutation), bắt buộc phải gọi `queryClient.invalidateQueries()` để ép buộc đồng bộ lại dữ liệu mới nhất từ server ngay lập tức.
  * Đảm bảo tính nhất quán thời gian thực: Khi người dùng nhấn **F5 (Reload)**, mở tab mới hoặc nhiều trình duyệt/thiết bị cùng truy cập, dữ liệu và quyền hạn hiển thị phải đồng nhất 100%.
* **Kiểm tra tính toàn vẹn 2 chiều (Verify Round-trip)**: Sau khi thêm/sửa logic lưu trữ, bắt buộc phải test kịch bản F5 trang và mở cửa sổ ẩn danh mới để đảm bảo dữ liệu không bị reset về mặc định.

## 9. Quy tắc quản lý Layer Modal & Tránh xung đột tương tác UI
* **Tách lớp độc lập giữa các Modal (Tuyệt đối không đè layer)**:
  * Không để modal con/phụ đè trực tiếp lên modal cha làm che khuất nội dung hoặc gây kẹt tương tác người dùng.
  * Khi mở modal tạo mới/chi tiết từ một modal chọn (ví dụ: mở `VatTuFrameModal` từ `VatTuDacTinhSelector` trong Phiếu Chi):
    * Bắt buộc phải **tạm ẩn modal cũ** hoặc thiết lập cấu trúc `z-index` phân tầng rõ ràng (modal thao tác hiện tại luôn ở lớp trên cùng nổi bật).
    * Khi người dùng thao tác trên modal mới, modal cũ không được nhận sự kiện click gây xung đột.
* **Xử lý sự kiện Đóng / Hủy an toàn (Safe Dismiss)**:
  * Khi người dùng nhấn nút "Đóng" hoặc "Hủy" trên modal con: CHỈ đóng riêng modal con đó và hiển thị lại modal cha nguyên vẹn (giữ nguyên từ khóa tìm kiếm và trạng thái đang thao tác dở).
  * Tuyệt đối cấm hành vi đóng tất cả các modal (close-all) làm mất sạch bối cảnh làm việc của người dùng.
* **Xử lý luồng lưu dữ liệu liên hoàn (Seamless Cascade Flow)**:
  * Khi nhấn "Ghi lại và đóng" ở modal con: Hệ thống phải tự động lưu dữ liệu mới vào DB, làm mới danh mục gợi ý, và tự động chọn/điền luôn bản ghi mới vào dòng dữ liệu đang lập ở modal cha mà không bắt người dùng phải gõ tìm lại.

## 10. Quy chuẩn thẩm mỹ Slim Border & Đồng bộ giao diện Luxury Spa
* **Quy tắc Viền mỏng (Slim Border Standard)**:
  * Toàn bộ Card, Bảng dữ liệu (Table), Modal, Ô nhập liệu (Input) BẮT BUỘC sử dụng viền mỏng thanh thoát: `border border-slate-200 dark:border-slate-800` (hoặc `divide-slate-200 dark:divide-slate-800`).
  * Tuyệt đối cấm sử dụng viền thô, đậm màu (`border-slate-300`, `border-gray-400`, `border-2`) gây cảm giác nặng nề, cục mịch, làm mất đi tính sang trọng của ứng dụng salon/spa.
* **Đồng bộ hóa 100% phong cách giao diện (Visual Consistency)**:
  * Mọi phân hệ (Kho vật tư, Danh mục, Thu Chi, Bill, Báo cáo, Khách hàng...) phải tuân thủ nghiêm ngặt cùng một tiêu chuẩn layout, khoảng cách (padding/gap), bo góc (`rounded-xl` / `rounded-2xl`) và typography.
  * Tuyệt đối không để xảy ra tình trạng mỗi trang một phong cách viền, lệch màu sắc hoặc không đồng bộ Dark/Light mode.
* **Bảng màu & Visual chuẩn Luxury Spa**:
  * Main Accent: `#D4AF37` (Champagne Gold), `#E8C5C8` (Rose Pearl).
  * Dark Tone: `#0F172A` (Deep Slate / Charcoal).
  * Light Tone: `#FAF7F5` (Silk Cream), `#FFFFFF`.
  * Typography: Google Fonts `Inter` & `Be Vietnam Pro` (Minimalist Sans-serif style).

---

## Cấu trúc thư mục dự án
- `src/app`: Toàn bộ Pages & API Routes của Next.js App Router.
- `src/components`: UI Components dùng chung (Sidebar, Modal, Tables, Forms...).
- `src/lib`: Logic dùng chung, kết nối SQLite (`db.ts`), xử lý phiên bản (`version.ts`), store dữ liệu (`bill-store.ts`).
- `db/database.db`: File cơ sở dữ liệu SQLite duy nhất của dự án.
- `scripts/deploy-vps.js`: Kịch bản tự động đóng gói, backup và deploy lên VPS.
- `Dockerfile` & `docker-compose.yml`: Cấu hình container phục vụ ứng dụng trên cổng 9080.

