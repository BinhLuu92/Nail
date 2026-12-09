import { getDb } from '@/lib/db'
import { withLogging } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import {
  buildSalesReport,
  getVietnamMonthRange,
  type SalesReportBillInput,
  type SalesReportStaffInput,
} from '@/lib/doanh-so-report'

const querySchema = z.object({
  nhan_vien_id: z.string().optional(),
  thang: z.string().regex(/^\d{4}-\d{2}$/, 'Tháng phải có định dạng YYYY-MM').optional(),
})

interface SessionUser {
  vai_tro?: 'chu_tiem' | 'le_tan' | 'ky_thuat_vien'
  nhan_vien_id?: string | null
}

function readSessionUser(request: Request): SessionUser | null {
  const match = (request.headers.get('cookie') || '').match(/(?:^|;\s*)ths_current_user=([^;]+)/)
  if (!match) return null
  try {
    return JSON.parse(decodeURIComponent(match[1])) as SessionUser
  } catch {
    return null
  }
}

export const GET = withLogging('/api/doanh-so', 'GET_DOANH_SO', async (requestId, request: Request) => {
  const url = new URL(request.url)
  const parsed = querySchema.safeParse(Object.fromEntries(url.searchParams.entries()))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Tham số không hợp lệ', issues: parsed.error.issues }, { status: 400 })
  }
  const { nhan_vien_id, thang } = parsed.data

  const sessionUser = readSessionUser(request)
  if (!sessionUser?.vai_tro) {
    return NextResponse.json({ error: 'Chưa đăng nhập' }, { status: 401 })
  }

  // Lễ tân không xem doanh số cá nhân (spec F-03); KTV chỉ xem của chính mình
  if (sessionUser.vai_tro === 'le_tan') {
    return NextResponse.json({ error: 'Lễ tân không có quyền truy cập báo cáo doanh số cá nhân' }, { status: 403 })
  }
  const targetStaffId =
    sessionUser.vai_tro === 'ky_thuat_vien'
      ? sessionUser.nhan_vien_id || '__none__'
      : nhan_vien_id || undefined

  const nowVn = new Date(Date.now() + 7 * 60 * 60 * 1000)
  const targetMonth = thang || nowVn.toISOString().slice(0, 7)
  const { startIso, endIso } = getVietnamMonthRange(targetMonth)

  const db = await getDb()
  const [bills, staffList] = await Promise.all([
    db.all<SalesReportBillInput[]>(
      `SELECT id, created_at, updated_at, groups_json FROM bills
       WHERE is_deleted = 0
         AND (status = 'da_thanh_toan' OR (status = 'da_hoan_tien' AND bill_dieu_chinh_cho_id IS NOT NULL))
         AND created_at >= ? AND created_at < ?
       ORDER BY created_at DESC`,
      [startIso, endIso]
    ),
    db.all<SalesReportStaffInput[]>(
      'SELECT id, ho_ten, ten_hien_thi, bac_tho, dang_lam_viec FROM nhan_vien ORDER BY ho_ten ASC'
    ),
  ])

  const report = buildSalesReport({
    thang: targetMonth,
    bills,
    staffList,
    targetStaffId,
  })

  return NextResponse.json(report)
})
