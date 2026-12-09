import { getDb, withTransaction } from '@/lib/db'
import { withLogging } from '@/lib/logger'
import { dungSoQuyCa } from '@/lib/so-quy'
import { NextResponse } from 'next/server'
import { z } from 'zod'

interface RouteContext {
  params: Promise<{ id: string }>
}

const ketCaSchema = z.object({
  ton_thuc_te: z.number().int().nonnegative('Tồn thực tế phải là số không âm'),
  tien_de_lai: z.number().int().nonnegative('Tiền để lại két phải là số không âm'),
  ly_do_chenh_lech: z.string().nullable().optional(),
  kiem_dem_json: z.string().nullable().optional(),
})

function getStaffNameFromCookie(request: Request): { id: string; name: string } {
  const cookieHeader = request.headers.get('cookie') || ''
  const match = cookieHeader.match(/(?:^|;\s*)ths_current_user=([^;]+)/)
  if (!match) return { id: 'acc-letan', name: 'Lễ tân' }
  try {
    const parsed = JSON.parse(decodeURIComponent(match[1]))
    return {
      id: parsed.id || 'acc-letan',
      name: parsed.ho_ten || 'Lễ tân',
    }
  } catch {
    return { id: 'acc-letan', name: 'Lễ tân' }
  }
}

export const POST = withLogging('/api/ca/[id]/ket', 'CLOSE_SHIFT', async (requestId, request: Request, context: RouteContext) => {
  const { id } = await context.params
  if (!id) {
    return NextResponse.json({ error: 'ID ca không hợp lệ' }, { status: 400 })
  }

  const body = await request.json()
  const parsed = ketCaSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Dữ liệu kết ca không hợp lệ', issues: parsed.error.issues }, { status: 400 })
  }

  const { ton_thuc_te, tien_de_lai, ly_do_chenh_lech, kiem_dem_json } = parsed.data
  const user = getStaffNameFromCookie(request)

  const result = await withTransaction(async (db) => {
    const ca = await db.get<any>('SELECT * FROM ca_lam_viec WHERE id = ?', [id])
    if (!ca) {
      return { status: 404, error: 'Không tìm thấy ca làm việc' }
    }
    if (ca.trang_thai !== 'dang_mo') {
      return { status: 400, error: 'Ca này đã được kết thúc trước đó.' }
    }

    const soQuy = await dungSoQuyCa(db, id)
    const tonLyThuyet = soQuy.ton_ly_thuyet
    const chenhLech = ton_thuc_te - tonLyThuyet

    if (chenhLech !== 0 && !ly_do_chenh_lech?.trim()) {
      return {
        status: 400,
        error: `Két tiền bị ${chenhLech > 0 ? 'thừa' : 'thiếu'} ${Math.abs(chenhLech).toLocaleString()}đ so với sổ sách. Bắt buộc phải nhập lý do giải trình chênh lệch!`,
      }
    }

    const tienNopChu = Math.max(0, ton_thuc_te - tien_de_lai)
    const dongCaLuc = new Date().toISOString()
    const newStatus = chenh_lech_status(chenhLech)

    await db.run(
      `UPDATE ca_lam_viec SET
        nhan_vien_dong_ca = ?,
        nhan_vien_dong_ca_id = ?,
        ton_cuoi = ?,
        ton_ly_thuyet = ?,
        chenh_lech = ?,
        tien_de_lai = ?,
        tien_nop_chu = ?,
        tong_thu_tien_mat = ?,
        tong_chi_tien_mat = ?,
        tong_chuyen_khoan = ?,
        tong_quet_the = ?,
        tong_the_vip = ?,
        so_bill = ?,
        trang_thai = ?,
        dong_ca_luc = ?,
        ly_do_chenh_lech = ?,
        kiem_dem_json = ?
       WHERE id = ?`,
      [
        user.name,
        user.id,
        ton_thuc_te,
        tonLyThuyet,
        chenhLech,
        tien_de_lai,
        tienNopChu,
        soQuy.tong_thu_tien_mat,
        soQuy.tong_chi_tien_mat,
        soQuy.tong_chuyen_khoan,
        soQuy.tong_quet_the,
        soQuy.tong_the_vip,
        soQuy.so_bill,
        newStatus,
        dongCaLuc,
        ly_do_chenh_lech || null,
        kiem_dem_json || null,
        id,
      ]
    )

    // Backfill ca_id onto any unassigned paid bills within this shift time
    await db.run(
      `UPDATE bills SET ca_id = ? 
       WHERE ca_id IS NULL AND is_deleted = 0 
         AND ((status = 'da_thanh_toan' AND thanh_toan_luc BETWEEN ? AND ?) OR (status = 'da_hoan_tien' AND refunded_at BETWEEN ? AND ?))`,
      [id, ca.mo_ca_luc, dongCaLuc, ca.mo_ca_luc, dongCaLuc]
    )

    return { status: 200, chenh_lech: chenhLech }
  })

  if (result.status !== 200) {
    return NextResponse.json({ error: result.error }, { status: result.status })
  }

  return NextResponse.json({ success: true, message: 'Đã kết thúc ca làm việc thành công', chenh_lech: result.chenh_lech })
})

function chenh_lech_status(chenhLech: number): string {
  // Nếu có chênh lệch -> chuyển sang da_dong (cần chủ duyệt -> da_duyet), nếu không chênh lệch -> da_dong
  return 'da_dong'
}
