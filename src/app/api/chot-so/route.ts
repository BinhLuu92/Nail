import { getDb } from '@/lib/db'
import { withLogging } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { ChotSoRecord, getEndOfMonthTimestamp } from '@/lib/chot-so-utils'
import { ghiNhatKyHoatDong } from '@/lib/sqlite-collections'
import { tinhDoanhThuBill, type RevenueGroup } from '@/lib/bill-revenue'

// GET: List all closed periods
export const GET = withLogging('/api/chot-so', 'GET_CHOT_SO', async () => {
  try {
    const db = await getDb()
    const rows = await db.all<ChotSoRecord[]>(
      'SELECT * FROM chot_so_dinh_ky ORDER BY thang DESC'
    )
    return NextResponse.json(rows || [])
  } catch (err: any) {
    console.error('Failed to fetch chot_so from SQLite DB:', err)
    return NextResponse.json([], { status: 500 })
  }
})

// POST: Execute Chốt Sổ for a month YYYY-MM
export const POST = withLogging('/api/chot-so', 'POST_CHOT_SO', async (requestId, request: Request) => {
  try {
    const body = await request.json()
    const { thang, nguoi_chot_id, nguoi_chot_ten, ghi_chu } = body

    if (!thang || !/^\d{4}-\d{2}$/.test(thang)) {
      return NextResponse.json({ error: 'Tháng chốt sổ không hợp lệ (định dạng YYYY-MM)' }, { status: 400 })
    }

    if (!nguoi_chot_ten) {
      return NextResponse.json({ error: 'Thiếu thông tin người thực hiện chốt sổ' }, { status: 400 })
    }

    const db = await getDb()

    // 1. Calculate revenue and costs up to end of selected month for snapshot
    const ngayCuoiThang = getEndOfMonthTimestamp(thang)

    // Calculate revenue from non-deleted bills created in this month
    const [year, monthNum] = thang.split('-').map(Number)
    const startDateStr = new Date(year, monthNum - 1, 1).toISOString()
    const endDateStr = ngayCuoiThang

    const bills = await db.all<any[]>(
      `SELECT * FROM bills 
       WHERE is_deleted = 0 
         AND status IN ('da_thanh_toan', 'da_hoan_tien')
         AND created_at >= ? AND created_at <= ?`,
      [startDateStr, endDateStr]
    )

    let totalRevenue = 0
    let totalCommission = 0

    for (const b of bills) {
      let groups: RevenueGroup[] = []
      try {
        const parsedGroups: unknown = typeof b.groups_json === 'string' ? JSON.parse(b.groups_json) : b.groups_json
        groups = Array.isArray(parsedGroups) ? (parsedGroups as RevenueGroup[]) : []
      } catch {}

      // Cùng công thức với mọi báo cáo; bill điều chỉnh hoàn tiền trả số âm
      totalRevenue += tinhDoanhThuBill({ ...b, groups })
      totalCommission += groups.reduce((sum, g) => sum + (g.hoa_hong || 0), 0)
    }

    // Get operating costs for this month
    const costRow = await db.get<{ tong: number | null }>(
      'SELECT SUM(so_tien) AS tong FROM chi_phi WHERE thang = ? AND nam = ?',
      [monthNum, year]
    )
    const operatingCosts = Number(costRow?.tong || 0)
    const totalCosts = totalCommission + operatingCosts
    const loiNhuanThuan = totalRevenue - totalCosts

    const now = new Date().toISOString()
    const recordId = `cs-${thang}-${Date.now()}`

    // Insert or update closed period in SQLite
    await db.run(
      `INSERT INTO chot_so_dinh_ky (
        id, thang, ngay_cuoi_thang, ngay_chot, nguoi_chot_id, nguoi_chot_ten,
        trang_thai, tong_doanh_thu, tong_chi_phi, loi_nhuan_thuan, ghi_chu, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, 'da_chot', ?, ?, ?, ?, ?, ?)
      ON CONFLICT(thang) DO UPDATE SET
        ngay_cuoi_thang = excluded.ngay_cuoi_thang,
        ngay_chot = excluded.ngay_chot,
        nguoi_chot_id = excluded.nguoi_chot_id,
        nguoi_chot_ten = excluded.nguoi_chot_ten,
        trang_thai = 'da_chot',
        tong_doanh_thu = excluded.tong_doanh_thu,
        tong_chi_phi = excluded.tong_chi_phi,
        loi_nhuan_thuan = excluded.loi_nhuan_thuan,
        ghi_chu = excluded.ghi_chu,
        updated_at = excluded.updated_at`,
      [
        recordId,
        thang,
        ngayCuoiThang,
        now,
        nguoi_chot_id || 'acc-admin',
        nguoi_chot_ten,
        totalRevenue,
        totalCosts,
        loiNhuanThuan,
        ghi_chu || `Chốt sổ định kỳ tháng ${thang}`,
        now,
        now
      ]
    )

    // Log to system audit log
    await ghiNhatKyHoatDong({
      action: 'CHOT_SO_DINH_KY',
      mo_ta: `${nguoi_chot_ten} đã THỰC HIỆN CHỐT SỔ tháng ${thang}. Doanh thu: ${totalRevenue.toLocaleString()}đ, Lợi nhuận: ${loiNhuanThuan.toLocaleString()}đ. Tất cả dữ liệu trước 23:59:59 ngày cuối tháng đã bị KHÓA SỬA.`,
      nguoi_thuc_hien: nguoi_chot_ten,
      vai_tro: 'chu_tiem',
      doi_tuong_id: recordId,
    })

    return NextResponse.json({
      success: true,
      message: `Đã chốt sổ thành công tháng ${thang}! Dữ liệu kể từ 23:59:59 ngày ${new Date(ngayCuoiThang).toLocaleDateString('vi-VN')} trở về trước đã được chuyển sang chế độ CHỈ XEM.`
    })

  } catch (err: any) {
    console.error('Lỗi khi chốt sổ:', err)
    return NextResponse.json({ error: err.message || 'Lỗi xử lý chốt sổ' }, { status: 500 })
  }
})

// PUT: Toggle lock status (e.g., Mở chốt sổ for owner)
export const PUT = withLogging('/api/chot-so', 'UPDATE_CHOT_SO_STATUS', async (requestId, request: Request) => {
  try {
    const body = await request.json()
    const { thang, trang_thai, nguoi_thuc_hien, ly_do } = body

    if (!thang || !trang_thai || !['da_chot', 'mo_chot'].includes(trang_thai)) {
      return NextResponse.json({ error: 'Trạng thái hoặc tháng không hợp lệ' }, { status: 400 })
    }

    const db = await getDb()
    const now = new Date().toISOString()

    await db.run(
      'UPDATE chot_so_dinh_ky SET trang_thai = ?, updated_at = ? WHERE thang = ?',
      [trang_thai, now, thang]
    )

    const actionText = trang_thai === 'mo_chot' ? 'MỞ CHỐT SỔ' : 'TÁI CHỐT SỔ'
    await ghiNhatKyHoatDong({
      action: trang_thai === 'mo_chot' ? 'MO_CHOT_SO' : 'CHOT_SO_DINH_KY',
      mo_ta: `${nguoi_thuc_hien || 'Chủ tiệm'} đã thực hiện ${actionText} tháng ${thang}. Lý do: ${ly_do || 'Điều chỉnh kế toán'}`,
      nguoi_thuc_hien: nguoi_thuc_hien || 'Chủ tiệm',
      vai_tro: 'chu_tiem',
      doi_tuong_id: `cs-${thang}`,
    })

    return NextResponse.json({
      success: true,
      message: `Đã ${actionText.toLowerCase()} tháng ${thang} thành công!`
    })
  } catch (err: any) {
    console.error('Lỗi khi cập nhật trạng thái chốt sổ:', err)
    return NextResponse.json({ error: err.message || 'Lỗi cập nhật chốt sổ' }, { status: 500 })
  }
})
