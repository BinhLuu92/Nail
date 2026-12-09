/**
 * Định dạng số thành chuỗi tiền tệ VND có phân tách hàng nghìn bằng dấu chấm.
 * Ví dụ: 1000000 -> "1.000.000"
 */
export const formatVND = (value: number | string | undefined | null): string => {
  if (value === undefined || value === null || value === '') return ''
  
  // Loại bỏ các ký tự không phải số
  const cleanStr = value.toString().replace(/\D/g, '')
  if (!cleanStr) return ''
  
  // Chuyển sang số và định dạng theo chuẩn vi-VN
  return Number(cleanStr).toLocaleString('vi-VN')
}

/**
 * Chuyển chuỗi tiền tệ đã định dạng ngược lại thành số nguyên.
 * Ví dụ: "1.000.000" -> 1000000
 */
export const parseVND = (valueStr: string | undefined | null): number => {
  if (!valueStr) return 0
  
  // Loại bỏ các ký tự không phải số
  const cleanStr = valueStr.toString().replace(/\D/g, '')
  return cleanStr ? Number(cleanStr) : 0
}

/**
 * Định dạng thời gian hóa đơn sang định dạng Việt Nam DD/MM HH:mm, tương thích ngược với format cũ "HH:mm".
 * Luôn cố định múi giờ Asia/Ho_Chi_Minh (UTC+7) để chống lệch dữ liệu giữa Server (UTC) và Client.
 */
export function formatBillTime(iso: string | undefined | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (isNaN(d.getTime())) return iso // backward compat cho bill cũ
  try {
    const timeStr = d.toLocaleTimeString('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })
    const day = String(d.getDate()).padStart(2, '0')
    const month = String(d.getMonth() + 1).padStart(2, '0')
    return `${timeStr} ${day}-${month}`
  } catch {
    return d.toLocaleString('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })
  }
}

/**
 * Định dạng mốc thời gian hoàn thành dịch vụ của KTV (ví dụ: "19:15" hoặc "19:15 (06/11)").
 */
export function formatServiceDoneTime(iso: string | undefined | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (isNaN(d.getTime())) return iso
  try {
    const timeStr = d.toLocaleTimeString('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })
    const now = new Date()
    const isToday = d.toDateString() === now.toDateString()
    if (isToday) return timeStr
    const day = String(d.getDate()).padStart(2, '0')
    const month = String(d.getMonth() + 1).padStart(2, '0')
    return `${timeStr} (${day}/${month})`
  } catch {
    return iso
  }
}

const VIETNAMESE_SURNAMES = new Set([
  'nguyen', 'tran', 'le', 'pham', 'hoang', 'huynh', 'phan', 'vu', 'vo',
  'dang', 'bui', 'do', 'ho', 'ngo', 'duong', 'ly', 'dinh', 'doan'
])

export function removeVietnameseDiacritics(str: string): string {
  return str.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().trim()
}

/**
 * Làm sạch tên nhân viên, loại bỏ hoàn toàn các phần trong ngoặc đơn / ngoặc tròn (ví dụ biệt danh, chức vụ)
 * Ví dụ: "Bùi Tú Linh (TLinh)" -> "Bùi Tú Linh"
 * "Phạm Khánh Vi (Vy)" -> "Phạm Khánh Vi"
 * "Lê Ngọc Ánh (Thợ phụ)" -> "Lê Ngọc Ánh"
 */
export function cleanStaffName(fullName: string | undefined | null): string {
  if (!fullName) return ''
  return fullName.replace(/\s*\([^)]*\)/g, '').trim()
}

/**
 * Lấy TÊN chính của nhân viên (chỉ lấy phần Tên, loại bỏ hoàn toàn họ và ngoặc đơn)
 * để hiển thị chuẩn xác, gọn gàng và sang trọng trên hóa đơn.
 * Ví dụ:
 * - "Bùi Tú Linh (TLinh)" -> "Linh"
 * - "Phạm Khánh Vi (Vy)" -> "Vi"
 * - "Nguyễn Thị Mai Phương" -> "Phương"
 * - "Lê Ngọc Ánh (Thợ phụ)" -> "Ánh"
 * - "Lan Nguyễn" -> "Lan"
 * - "Nguyễn Thị Lan" -> "Lan"
 */
export function getStaffShortName(fullName: string | undefined | null): string {
  if (!fullName) return ''
  const clean = cleanStaffName(fullName)
  if (!clean) return ''
  const words = clean.split(/\s+/).filter(Boolean)
  if (words.length <= 1) return words[0] || clean

  // Nếu có 2 từ dạng "Tên Họ" (vd "Lan Nguyễn", "Tuấn Bùi") mà từ thứ hai là họ quen thuộc
  if (words.length === 2) {
    const firstWordNorm = removeVietnameseDiacritics(words[0])
    const secondWordNorm = removeVietnameseDiacritics(words[1])
    if (VIETNAMESE_SURNAMES.has(secondWordNorm) && !VIETNAMESE_SURNAMES.has(firstWordNorm)) {
      return words[0]
    }
  }

  // Tên truyền thống Việt Nam: Tên chính là từ cuối cùng
  return words[words.length - 1] || clean
}

/**
 * Lấy TÊN HIỂN THỊ ưu tiên của nhân viên để nhận diện trên toàn bộ giao diện (Bill, chọn thợ, in hóa đơn...):
 * 1. Nếu có tên hiển thị / tên gọi tại tiệm (`ten_hien_thi`, ví dụ: "Thố", "Bé Ba", "Tony"): Sử dụng ngay `ten_hien_thi`.
 * 2. Nếu không có: Rút gọn họ tên từ `ho_ten` qua `getStaffShortName`.
 */
export function getStaffDisplayName(
  staffOrName: { ho_ten?: string; ten_hien_thi?: string | null } | string | null | undefined,
  fallback: string = 'Thợ'
): string {
  if (!staffOrName) return fallback
  if (typeof staffOrName === 'string') {
    const trimmed = staffOrName.trim()
    // Nếu là mã ID hệ thống dạng nv-... hoặc grp-..., tuyệt đối không hiển thị mã ID thô cho người dùng
    if (trimmed.startsWith('nv-') || trimmed.startsWith('grp-') || trimmed.startsWith('staff-') || trimmed.startsWith('acc-')) {
      return fallback
    }
    return getStaffShortName(trimmed) || fallback
  }
  if (staffOrName.ten_hien_thi && staffOrName.ten_hien_thi.trim()) {
    return staffOrName.ten_hien_thi.trim()
  }
  return getStaffShortName(staffOrName.ho_ten) || fallback
}



