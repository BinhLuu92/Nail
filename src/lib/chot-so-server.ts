import { getDb } from '@/lib/db'
import { getEndOfMonthTimestamp, type ChotSoRecord } from '@/lib/chot-so-utils'

// Chỉ dùng phía server (API route): đọc kỳ đã chốt sổ từ SQLite.

/**
 * Check if a date or month string falls on or before a closed period timestamp.
 * Returns lock info if locked.
 */
export async function checkServerRecordLock(recordDateOrMonth: string | Date): Promise<{
  isLocked: boolean
  closedPeriod?: ChotSoRecord
  lockMessage?: string
}> {
  try {
    const db = await getDb()
    const closedRows = await db.all<ChotSoRecord[]>(
      "SELECT * FROM chot_so_dinh_ky WHERE trang_thai = 'da_chot' ORDER BY ngay_cuoi_thang DESC"
    )

    if (!closedRows || closedRows.length === 0) {
      return { isLocked: false }
    }

    let targetTime: number

    if (typeof recordDateOrMonth === 'string') {
      // Check if it's YYYY-MM format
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

    // Find any closed period where targetTime <= closedPeriod.ngay_cuoi_thang
    for (const period of closedRows) {
      const closingEndTime = new Date(period.ngay_cuoi_thang).getTime()
      if (targetTime <= closingEndTime) {
        const closedDateFormatted = new Date(period.ngay_cuoi_thang).toLocaleDateString('vi-VN', {
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit'
        })
        return {
          isLocked: true,
          closedPeriod: period,
          lockMessage: `Kỳ kế toán tháng ${period.thang} đã CHỐT SỔ (tính đến ${closedDateFormatted}). Dữ liệu từ thời điểm này trở về trước chỉ được XEM, không được sửa/xóa!`
        }
      }
    }
  } catch (err) {
    console.error('Error checking server record lock:', err)
  }

  return { isLocked: false }
}
