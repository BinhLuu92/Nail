import { getDb } from '@/lib/db'
import { withLogging } from '@/lib/logger'
import { NextResponse } from 'next/server'

export const GET = withLogging('/api/ca', 'GET_SHIFT_HISTORY', async (requestId, request: Request) => {
  const url = new URL(request.url)
  const tu = url.searchParams.get('tu')
  const den = url.searchParams.get('den')
  const nguoi = url.searchParams.get('nguoi')
  const coLechOnly = url.searchParams.get('co_lech') === 'true'

  const db = await getDb()

  let sql = 'SELECT * FROM ca_lam_viec WHERE 1=1'
  const params: any[] = []

  if (tu) {
    sql += ' AND ngay >= ?'
    params.push(tu)
  }
  if (den) {
    sql += ' AND ngay <= ?'
    params.push(den)
  }
  if (nguoi) {
    sql += ' AND (nhan_vien_mo_ca_id = ? OR nhan_vien_dong_ca_id = ? OR nhan_vien_mo_ca LIKE ?)'
    params.push(nguoi, nguoi, `%${nguoi}%`)
  }
  if (coLechOnly) {
    sql += ' AND chenh_lech != 0'
  }

  sql += ' ORDER BY mo_ca_luc DESC LIMIT 200'

  const rows = await db.all<any[]>(sql, params)

  return NextResponse.json({
    shifts: rows.map((r) => ({
      id: r.id,
      ngay: r.ngay,
      ten_ca: r.ten_ca,
      nhan_vien_mo_ca: r.nhan_vien_mo_ca,
      nhan_vien_mo_ca_id: r.nhan_vien_mo_ca_id,
      nhan_vien_dong_ca: r.nhan_vien_dong_ca,
      nhan_vien_dong_ca_id: r.nhan_vien_dong_ca_id,
      ton_dau: Number(r.ton_dau || 0),
      ton_cuoi: Number(r.ton_cuoi || 0),
      ton_ly_thuyet: Number(r.ton_ly_thuyet || 0),
      chenh_lech: Number(r.chenh_lech || 0),
      tien_de_lai: Number(r.tien_de_lai || 0),
      tien_nop_chu: Number(r.tien_nop_chu || 0),
      tong_thu_tien_mat: Number(r.tong_thu_tien_mat || 0),
      tong_chi_tien_mat: Number(r.tong_chi_tien_mat || 0),
      tong_chuyen_khoan: Number(r.tong_chuyen_khoan || 0),
      tong_quet_the: Number(r.tong_quet_the || 0),
      tong_the_vip: Number(r.tong_the_vip || 0),
      so_bill: Number(r.so_bill || 0),
      trang_thai: r.trang_thai,
      mo_ca_luc: r.mo_ca_luc,
      dong_ca_luc: r.dong_ca_luc,
      ly_do_chenh_lech: r.ly_do_chenh_lech,
      ly_do_lech_ban_giao: r.ly_do_lech_ban_giao,
      duyet_boi_id: r.duyet_boi_id,
      duyet_luc: r.duyet_luc,
      ghi_chu_duyet: r.ghi_chu_duyet,
      dieu_chinh_sau_ket_ca: Boolean(r.dieu_chinh_sau_ket_ca),
    })),
  })
})
