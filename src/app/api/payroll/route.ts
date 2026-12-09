import { getDb } from '@/lib/db'
import { withLogging } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import {
  tinhLuongNhanVien,
  StaffPayrollItem,
  StaffSpec,
  CapBacSpec,
  AttendanceSpec,
  KpiRuleSpec,
  StaffRevenueSummary
} from '@/lib/payroll-engine'

const querySchema = z.object({
  thang: z.string().regex(/^\d{4}-\d{2}$/, 'Tháng phải có định dạng YYYY-MM').optional(),
  nhan_vien_id: z.string().optional(),
})

interface BillGroup {
  nhan_vien_id?: string
  tong_phu?: number
  hoa_hong?: number
  tip?: number
  items?: { id?: string; completed_at?: string }[]
}

export const GET = withLogging('/api/payroll', 'GET_PAYROLL', async (requestId, request: Request) => {
  const url = new URL(request.url)
  const parsed = querySchema.safeParse(Object.fromEntries(url.searchParams.entries()))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Tham số không hợp lệ', issues: parsed.error.issues }, { status: 400 })
  }

  const targetMonth = parsed.data.thang || new Date().toISOString().slice(0, 7)
  const [year, month] = targetMonth.split('-').map(Number)
  const startDate = `${targetMonth}-01`
  const nextMonthYear = month === 12 ? year + 1 : year
  const nextMonthNum = month === 12 ? 1 : month + 1
  const endDate = `${nextMonthYear}-${String(nextMonthNum).padStart(2, '0')}-01`

  const targetStaffId = parsed.data.nhan_vien_id

  const db = await getDb()

  // 1. Tải danh sách nhân viên
  let staffListQuery = 'SELECT id, ho_ten, ten_hien_thi, cap_bac_id, bac_tho, luong_theo_gio, dang_lam_viec FROM nhan_vien WHERE da_xoa = 0'
  const staffParams: unknown[] = []
  if (targetStaffId) {
    staffListQuery += ' AND id = ?'
    staffParams.push(targetStaffId)
  }
  const staffRows = await db.all<StaffSpec[]>(staffListQuery, staffParams)

  // 2. Tải danh mục cấp bậc
  const capBacRows = await db.all<CapBacSpec[]>('SELECT id, ten_cap_bac, luong_theo_gio, ty_le_hoa_hong FROM cap_bac_nhan_vien')
  const capBacMap: Record<string, CapBacSpec> = {}
  for (const cb of capBacRows) {
    capBacMap[cb.id] = cb
  }

  // 3. Tải các quy tắc KPI đang active
  const kpiRules = await db.all<KpiRuleSpec[]>(
    'SELECT id, ten_quy_tac, loai_tieu_chi, gia_tri_dieu_kien, tien_thuong, ap_dung_cap_bac_id, is_active FROM quy_tac_kpi WHERE is_active = 1 ORDER BY thu_tu ASC'
  )

  // 4. Tải dữ liệu chấm công trong tháng
  const attRows = await db.all<AttendanceSpec[]>(
    `SELECT id, nhan_vien_id, ngay, check_in, check_out, anh_check_in, anh_check_out, so_gio_cong, di_muon
     FROM cham_cong
     WHERE ngay >= ? AND ngay < ?
     ORDER BY ngay ASC, check_in ASC`,
    [startDate, endDate]
  )

  // Gom chấm công theo nhân viên
  const staffAttendanceMap: Record<string, AttendanceSpec[]> = {}
  for (const att of attRows) {
    if (!staffAttendanceMap[att.nhan_vien_id]) {
      staffAttendanceMap[att.nhan_vien_id] = []
    }
    staffAttendanceMap[att.nhan_vien_id].push(att)
  }

  // 5. Tải doanh số, hoa hồng, tip từ hóa đơn trong tháng
  const bills = await db.all<{ id: string; groups_json: string }[]>(
    `SELECT id, groups_json FROM bills
     WHERE is_deleted = 0
       AND (status = 'da_thanh_toan' OR (status = 'da_hoan_tien' AND bill_dieu_chinh_cho_id IS NOT NULL))
       AND created_at >= ? AND created_at < ?`,
    [new Date(year, month - 1, 1).toISOString(), new Date(year, month, 1).toISOString()]
  )

  const staffRevenueMap: Record<string, StaffRevenueSummary> = {}
  for (const bill of bills) {
    let groups: BillGroup[] = []
    try {
      const raw = JSON.parse(bill.groups_json)
      groups = Array.isArray(raw) ? raw : []
    } catch {}

    for (const g of groups) {
      if (!g.nhan_vien_id) continue
      if (!staffRevenueMap[g.nhan_vien_id]) {
        staffRevenueMap[g.nhan_vien_id] = {
          tong_doanh_thu: 0,
          tong_hoa_hong: 0,
          tong_tip: 0,
          so_luot_dich_vu: 0,
        }
      }
      staffRevenueMap[g.nhan_vien_id].tong_doanh_thu += g.tong_phu || 0
      staffRevenueMap[g.nhan_vien_id].tong_hoa_hong += g.hoa_hong || 0
      staffRevenueMap[g.nhan_vien_id].tong_tip += g.tip || 0
      staffRevenueMap[g.nhan_vien_id].so_luot_dich_vu += (g.items || []).length || 1
    }
  }

  // 6. Tính toán lương cho từng nhân viên
  const payroll: StaffPayrollItem[] = []
  let tongChiLuong = 0
  let tongGioCongToanTiem = 0
  let tongKpiToanTiem = 0
  let tongHoaHongToanTiem = 0

  for (const staff of staffRows) {
    const staffAtt = staffAttendanceMap[staff.id] || []
    const staffRev = staffRevenueMap[staff.id] || {
      tong_doanh_thu: 0,
      tong_hoa_hong: 0,
      tong_tip: 0,
      so_luot_dich_vu: 0,
    }

    const item = tinhLuongNhanVien(staff, staffAtt, staffRev, kpiRules, capBacMap)
    payroll.push(item)

    tongChiLuong += item.tong_luong
    tongGioCongToanTiem += item.tong_gio_cong
    tongKpiToanTiem += item.kpi_thuong
    tongHoaHongToanTiem += item.tong_hoa_hong
  }

  // Sắp xếp theo tổng lương giảm dần
  payroll.sort((a, b) => b.tong_luong - a.tong_luong)

  return NextResponse.json({
    thang: targetMonth,
    so_nhan_vien: payroll.length,
    tong_chi_luong: Math.round(tongChiLuong),
    tong_gio_cong: Math.round(tongGioCongToanTiem * 100) / 100,
    tong_hoa_hong: Math.round(tongHoaHongToanTiem),
    tong_kpi: Math.round(tongKpiToanTiem),
    payroll,
  })
})

