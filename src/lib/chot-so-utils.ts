// Dùng được ở cả trình duyệt lẫn server — KHÔNG import db ở đây (sqlite3/fs sẽ bị đóng gói vào client).
// Hàm đọc DB nằm ở chot-so-server.ts.

export interface ChotSoRecord {
  id: string
  thang: string             // "2026-08" (YYYY-MM)
  ngay_cuoi_thang: string   // ISO timestamp "2026-08-31T23:59:59.999Z"
  ngay_chot: string         // ISO timestamp
  nguoi_chot_id: string
  nguoi_chot_ten: string
  trang_thai: 'da_chot' | 'mo_chot'
  tong_doanh_thu: number
  tong_chi_phi: number
  loi_nhuan_thuan: number
  ghi_chu?: string
  created_at: string
  updated_at: string
}

/**
 * Get end of month timestamp (23:59:59.999) for month YYYY-MM
 */
export function getEndOfMonthTimestamp(monthStr: string): string {
  const [yearStr, monthNumStr] = monthStr.split('-')
  const year = parseInt(yearStr, 10)
  const month = parseInt(monthNumStr, 10)
  
  // Date constructor month is 0-indexed. Passing month as 2nd arg and 0 as 3rd arg gives last day of target month.
  const lastDay = new Date(year, month, 0)
  lastDay.setHours(23, 59, 59, 999)
  return lastDay.toISOString()
}

/**
 * Client-side helper for checking if a timestamp falls within closed periods
 */
export function isClientRecordLocked(
  recordDateOrMonth: string | Date,
  closedPeriods: ChotSoRecord[]
): { isLocked: boolean; closedPeriod?: ChotSoRecord; lockMessage?: string } {
  if (!closedPeriods || closedPeriods.length === 0) {
    return { isLocked: false }
  }

  const activeClosed = closedPeriods.filter(p => p.trang_thai === 'da_chot')
  if (activeClosed.length === 0) {
    return { isLocked: false }
  }

  let targetTime: number
  if (typeof recordDateOrMonth === 'string') {
    if (/^\d{4}-\d{2}$/.test(recordDateOrMonth)) {
      const endOfMonth = getEndOfMonthTimestamp(recordDateOrMonth)
      targetTime = new Date(endOfMonth).getTime()
    } else {
      targetTime = new Date(recordDateOrMonth).getTime()
    }
  } else {
    targetTime = recordDateOrMonth.getTime()
  }

  if (isNaN(targetTime)) {
    return { isLocked: false }
  }

  for (const period of activeClosed) {
    const closingEndTime = new Date(period.ngay_cuoi_thang).getTime()
    if (targetTime <= closingEndTime) {
      const closedDateFormatted = new Date(period.ngay_cuoi_thang).toLocaleDateString('vi-VN')
      return {
        isLocked: true,
        closedPeriod: period,
        lockMessage: `Kỳ kế toán tháng ${period.thang} đã CHỐT SỔ (tính đến 23:59:59 ngày ${closedDateFormatted}). Dữ liệu đã khóa, chỉ xem.`
      }
    }
  }

  return { isLocked: false }
}
