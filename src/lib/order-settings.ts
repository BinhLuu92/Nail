/**
 * Quản lý Cấu hình Đơn đặt hàng & Quy tắc Đánh số Mã Đơn
 * Single Source of Truth: Bảng SQLite `cau_hinh` (khóa `cai_dat_don_hang`)
 */

export interface OrderSettings {
  /** Mẫu định dạng người dùng tùy ý điền (vd: "HD-ddmmyy-001", "BILL-ddmmyyyy-0001", "DH-ddmmyy-001") */
  mau_dinh_dang: string
  /** Tiền tố (vd: "HD", "BILL", "DH", "SPA") */
  tien_to: string
  /** Định dạng ngày tháng */
  dinh_dang_ngay: 'ddmmyy' | 'ddmmyyyy' | 'yymmdd' | 'yyyymmdd' | 'none'
  /** Ký tự phân cách (vd: "-", "_", "/", "") */
  ky_tu_noi: string
  /** Độ dài số thứ tự: 3 cho "001", 4 cho "0001", 5 cho "00001" */
  do_dai_stt: number
  /** Số thứ tự bắt đầu (mặc định 1) */
  bat_dau_tu: number
  /** Reset số thứ tự về số bắt đầu khi sang ngày mới */
  reset_theo_ngay: boolean
  /** Thời điểm người dùng nhấn "Đồng ý" (ISO string). Mẫu này CHỈ áp dụng cho các đơn tạo sau thời điểm này */
  ap_dung_tu: string
  /** Tên người thiết lập */
  nguoi_thiet_lap?: string
  /** Ghi chú bổ sung */
  ghi_chu?: string
}

export const DEFAULT_ORDER_SETTINGS: OrderSettings = {
  mau_dinh_dang: 'HD-ddmmyy-001',
  tien_to: 'HD',
  dinh_dang_ngay: 'ddmmyy',
  ky_tu_noi: '-',
  do_dai_stt: 3,
  bat_dau_tu: 1,
  reset_theo_ngay: true,
  ap_dung_tu: '2026-10-16T00:00:00.000Z',
  ghi_chu: 'Mặc định salon',
}

/**
 * Định dạng chuỗi ngày tháng theo mẫu
 */
export function formatDatePart(date: Date, format: OrderSettings['dinh_dang_ngay']): string {
  if (format === 'none') return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  const dd = pad(date.getDate())
  const mm = pad(date.getMonth() + 1)
  const yyyy = String(date.getFullYear())
  const yy = yyyy.slice(-2)

  switch (format) {
    case 'ddmmyy':
      return `${dd}${mm}${yy}`
    case 'ddmmyyyy':
      return `${dd}${mm}${yyyy}`
    case 'yymmdd':
      return `${yy}${mm}${dd}`
    case 'yyyymmdd':
      return `${yyyy}${mm}${dd}`
    default:
      return `${dd}${mm}${yy}`
  }
}

/**
 * Đệm số thứ tự với số 0 ở đầu theo độ dài yêu cầu
 */
export function padSequence(seq: number, length: number): string {
  return String(Math.max(1, seq)).padStart(Math.max(1, length), '0')
}

/**
 * Sinh mã đơn hàng hoàn chỉnh dựa theo cấu hình
 */
export function formatOrderCode(settings: OrderSettings, date: Date, seq: number): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  const dd = pad(date.getDate())
  const mm = pad(date.getMonth() + 1)
  const yyyy = String(date.getFullYear())
  const yy = yyyy.slice(-2)
  const seqPadded = padSequence(seq, settings.do_dai_stt || 3)

  const template = (settings.mau_dinh_dang || '').trim()

  // Nếu người dùng nhập mẫu dạng chuỗi chứa biến số
  if (template) {
    let result = template
    // Thay thế ngày tháng (case-insensitive)
    result = result.replace(/ddmmyyyy/gi, `${dd}${mm}${yyyy}`)
    result = result.replace(/ddmmyy/gi, `${dd}${mm}${yy}`)
    result = result.replace(/yyyymmdd/gi, `${yyyy}${mm}${dd}`)
    result = result.replace(/yymmdd/gi, `${yy}${mm}${dd}`)
    // Thay thế biến {dd}, {mm}, {yy}, {yyyy}
    result = result.replace(/\{dd\}/gi, dd)
    result = result.replace(/\{mm\}/gi, mm)
    result = result.replace(/\{yy\}/gi, yy)
    result = result.replace(/\{yyyy\}/gi, yyyy)

    // Thay thế biến số thứ tự {SEQ}, {001}, 001, 0001, v.v.
    if (/\{seq\}/i.test(result)) {
      result = result.replace(/\{seq\}/gi, seqPadded)
    } else if (/\{0+\d+\}/.test(result)) {
      result = result.replace(/\{0+\d+\}/, seqPadded)
    } else if (/\b0{2,}\d+\b/.test(result)) {
      result = result.replace(/\b0{2,}\d+\b/, seqPadded)
    } else if (result.endsWith('-001') || result.endsWith('-0001')) {
      result = result.replace(/-\d+$/, `-${seqPadded}`)
    } else {
      // Nếu không có phần số trong mẫu, tự động nối thêm
      const sep = settings.ky_tu_noi ?? '-'
      result = `${result}${sep}${seqPadded}`
    }

    return result
  }

  // Fallback cấu trúc từng thành phần
  const pre = (settings.tien_to || 'HD').trim()
  const sep = settings.ky_tu_noi ?? '-'
  const dateStr = formatDatePart(date, settings.dinh_dang_ngay)

  if (dateStr) {
    return `${pre}${sep}${dateStr}${sep}${seqPadded}`
  }
  return `${pre}${sep}${seqPadded}`
}

/**
 * Sinh danh sách ví dụ các mã tiếp theo để xem trước (Preview)
 */
export function generateSampleCodes(settings: OrderSettings, count: number = 3): string[] {
  const now = new Date()
  const start = settings.bat_dau_tu || 1
  const samples: string[] = []
  for (let i = 0; i < count; i++) {
    samples.push(formatOrderCode(settings, now, start + i))
  }
  return samples
}
