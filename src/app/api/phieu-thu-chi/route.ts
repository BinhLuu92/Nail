import { getDb, withTransaction } from '@/lib/db'
import { withLogging } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { z } from 'zod'

const createPhieuSchema = z.object({
  loai: z.enum(['thu', 'chi']),
  danh_muc_id: z.string().min(1, 'Vui lòng chọn danh mục thu/chi'),
  so_tien: z.number().int().positive('Số tiền phải lớn hơn 0'),
  ly_do: z.string().min(1, 'Vui lòng nhập lý do / diễn giải'),
  doi_tuong_id: z.string().nullable().optional(),
  nhan_vien_lien_quan_id: z.string().nullable().optional(),
  anh_chung_tu: z.string().nullable().optional(),
  items_nhap_kho: z.array(
    z.object({
      vat_tu_id: z.string().min(1),
      bien_the_id: z.string().nullable().optional(),
      ten_vat_tu: z.string().min(1),
      ten_bien_the: z.string().nullable().optional(),
      dac_tinh_tom_tat: z.string().nullable().optional(),
      so_luong: z.number().int().positive(),
      don_gia: z.number().int().nonnegative(),
      thanh_tien: z.number().int().nonnegative().optional(),
    })
  ).optional().default([]),
})

function getUserFromCookie(request: Request): { id: string; name: string; role: string } {
  const cookieHeader = request.headers.get('cookie') || ''
  const match = cookieHeader.match(/(?:^|;\s*)ths_current_user=([^;]+)/)
  if (!match) return { id: 'acc-letan', name: 'Lễ tân', role: 'le_tan' }
  try {
    const parsed = JSON.parse(decodeURIComponent(match[1]))
    return {
      id: parsed.id || 'acc-letan',
      name: parsed.ho_ten || 'Lễ tân',
      role: parsed.vai_tro || 'le_tan',
    }
  } catch {
    return { id: 'acc-letan', name: 'Lễ tân', role: 'le_tan' }
  }
}

export const GET = withLogging('/api/phieu-thu-chi', 'GET_PHIEU_THU_CHI', async (requestId, request: Request) => {
  const url = new URL(request.url)
  const caId = url.searchParams.get('ca_id')
  const db = await getDb()

  if (caId) {
    const rows = await db.all<any[]>(
      `SELECT p.*, d.ten as danh_muc_ten 
       FROM phieu_thu_chi p
       LEFT JOIN danh_muc_thu_chi d ON p.danh_muc_id = d.id
       WHERE p.ca_id = ?
       ORDER BY p.created_at DESC`,
      [caId]
    )
    return NextResponse.json({ items: rows })
  }

  const rows = await db.all<any[]>(
    `SELECT p.*, d.ten as danh_muc_ten 
     FROM phieu_thu_chi p
     LEFT JOIN danh_muc_thu_chi d ON p.danh_muc_id = d.id
     ORDER BY p.created_at DESC LIMIT 200`
  )
  return NextResponse.json({ items: rows })
})

export const POST = withLogging('/api/phieu-thu-chi', 'CREATE_PHIEU_THU_CHI', async (requestId, request: Request) => {
  const body = await request.json()
  const parsed = createPhieuSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Dữ liệu phiếu thu/chi không hợp lệ', issues: parsed.error.issues }, { status: 400 })
  }

  const { loai, danh_muc_id, so_tien, ly_do, doi_tuong_id, nhan_vien_lien_quan_id, anh_chung_tu, items_nhap_kho } = parsed.data
  const user = getUserFromCookie(request)

  const result = await withTransaction(async (db) => {
    // Require active open shift
    const openCa = await db.get<any>('SELECT * FROM ca_lam_viec WHERE trang_thai = \'dang_mo\' LIMIT 1')
    if (!openCa) {
      return {
        status: 409,
        error: 'Chưa có ca làm việc nào đang mở. Vui lòng mở ca trước khi lập phiếu thu/chi tiền mặt.',
      }
    }

    // Verify category
    const dm = await db.get<any>('SELECT * FROM danh_muc_thu_chi WHERE id = ?', [danh_muc_id])
    if (!dm) {
      return { status: 400, error: 'Danh mục thu/chi không hợp lệ' }
    }

    const newId = `ptc-${Date.now()}`
    const nowIso = new Date().toISOString()
    const itemsJson = items_nhap_kho && items_nhap_kho.length > 0 ? JSON.stringify(items_nhap_kho) : null

    // Resolve fresh user name from DB if account was renamed
    let realUserName = user.name
    if (user.id) {
      const dbAcc = await db.get<any>('SELECT ho_ten FROM accounts WHERE id = ?', [user.id])
      if (dbAcc?.ho_ten) realUserName = dbAcc.ho_ten
    }

    await db.run(
      `INSERT INTO phieu_thu_chi (
        id, ca_id, loai, danh_muc_id, so_tien, ly_do, doi_tuong_id, nhan_vien_lien_quan_id,
        nguoi_tao, nguoi_tao_id, anh_chung_tu, trang_thai, items_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'hieu_luc', ?, ?)`,
      [
        newId,
        openCa.id,
        loai,
        danh_muc_id,
        so_tien,
        ly_do,
        doi_tuong_id || null,
        nhan_vien_lien_quan_id || null,
        realUserName,
        user.id,
        anh_chung_tu || null,
        itemsJson,
        nowIso,
      ]
    )

    // Tự động nhập kho nếu có vật tư được điền trong bảng Nhập Kho
    if (loai === 'chi' && items_nhap_kho && items_nhap_kho.length > 0) {
      const { ghiPhieuKho, dongBoTonKho, dongBoTonKhoBienThe } = await import('@/lib/kho')
      for (const item of items_nhap_kho) {
        if (item.so_luong > 0 && item.vat_tu_id) {
          await ghiPhieuKho(db, {
            vat_tu_id: item.vat_tu_id,
            ten_vat_tu: item.ten_vat_tu,
            bien_the_id: item.bien_the_id || null,
            ten_bien_the: item.ten_bien_the || null,
            dac_tinh_tom_tat: item.dac_tinh_tom_tat || null,
            loai: 'nhap',
            so_luong: item.so_luong,
            don_gia: item.don_gia,
            nhan_vien_id: user.id || null,
            ly_do: `Nhập kho từ Phiếu Chi #${newId}: ${ly_do}`,
            ma_phieu: newId,
          })

          if (item.bien_the_id) {
            await dongBoTonKhoBienThe(db, item.bien_the_id)
          } else {
            await dongBoTonKho(db, item.vat_tu_id)
          }
        }
      }
    }

    return { status: 200, phieu_id: newId, ca_id: openCa.id }
  })

  if (result.status !== 200) {
    return NextResponse.json({ error: result.error }, { status: result.status })
  }

  return NextResponse.json({ success: true, phieu_id: result.phieu_id, ca_id: result.ca_id })
})
