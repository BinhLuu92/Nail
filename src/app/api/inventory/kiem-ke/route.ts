import { getDb, withTransaction } from '@/lib/db'
import { withLogging } from '@/lib/logger'
import { kiemKeSchema } from '@/lib/schemas'
import { ghiPhieuKho, tinhTonKho, dongBoTonKho } from '@/lib/kho'
import { NextResponse } from 'next/server'

interface PhieuKiemKeRow {
  id: string
  ngay_kiem_ke: string
  nhan_vien_id: string
  nhan_vien_ten: string
  dong_json: string
  trang_thai: string
  phieu_dieu_chinh_ids_json: string
  created_at: string
}

function parseArray(value: string): unknown[] {
  try {
    const parsed: unknown = JSON.parse(value)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export const GET = withLogging('/api/inventory/kiem-ke', 'GET_KIEM_KE', async () => {
  const db = await getDb()
  const rows = await db.all<PhieuKiemKeRow[]>('SELECT * FROM phieu_kiem_ke ORDER BY created_at DESC')
  return NextResponse.json(
    rows.map((r) => ({
      id: r.id,
      ngay_kiem_ke: r.ngay_kiem_ke,
      nhan_vien_id: r.nhan_vien_id,
      nhan_vien_ten: r.nhan_vien_ten,
      dong: parseArray(r.dong_json),
      trang_thai: r.trang_thai,
      phieu_dieu_chinh_ids: parseArray(r.phieu_dieu_chinh_ids_json),
      created_at: r.created_at,
    }))
  )
})

export const POST = withLogging('/api/inventory/kiem-ke', 'CREATE_KIEM_KE', async (requestId, request: Request) => {
  const parsedResult = kiemKeSchema.safeParse(await request.json())
  if (!parsedResult.success) {
    return NextResponse.json({ error: 'Dữ liệu kiểm kê không hợp lệ', issues: parsedResult.error.issues }, { status: 400 })
  }
  const parsed = parsedResult.data
  const phieuId = `kk-${Date.now()}`
  const now = new Date().toISOString()

  const adjustmentIds = await withTransaction(async (db) => {
    const ids: string[] = []

    if (parsed.trang_thai === 'da_xac_nhan') {
      for (const dong of parsed.dong) {
        // Tính lại chênh lệch theo tồn hiện tại trong DB (tránh lệch nếu có xuất kho trong lúc đang kiểm)
        const vt = await db.get<{ id: string }>('SELECT id FROM vat_tu WHERE id = ?', [dong.vat_tu_id])
        if (!vt) continue
        const chenhLech = dong.ton_thuc_te - (await tinhTonKho(db, dong.vat_tu_id))
        if (chenhLech === 0) continue

        ids.push(
          await ghiPhieuKho(db, {
            vat_tu_id: dong.vat_tu_id,
            ten_vat_tu: dong.ten_vat_tu,
            loai: 'dieu_chinh',
            so_luong: chenhLech,
            nhan_vien_id: parsed.nhan_vien_id,
            ly_do: `Kiểm kê ${phieuId}: ${dong.ly_do || 'Chênh lệch'}`,
          })
        )
        await dongBoTonKho(db, dong.vat_tu_id)
      }
    }

    await db.run(
      `INSERT INTO phieu_kiem_ke (id, ngay_kiem_ke, nhan_vien_id, nhan_vien_ten, dong_json, trang_thai, phieu_dieu_chinh_ids_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        phieuId,
        parsed.ngay_kiem_ke || now,
        parsed.nhan_vien_id,
        parsed.nhan_vien_ten,
        JSON.stringify(parsed.dong),
        parsed.trang_thai,
        JSON.stringify(ids),
        now,
      ]
    )
    return ids
  })

  return NextResponse.json({ success: true, id: phieuId, adjustment_ids: adjustmentIds })
})
