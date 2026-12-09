import { getDb, withTransaction } from '@/lib/db'
import { withLogging } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { staffSchema } from '@/lib/schemas'
import type { NhanVien } from '@/lib/bill-store'

interface NhanVienRow {
  id: string
  ho_ten: string
  ten_hien_thi: string | null
  sdt: string | null
  bac_tho: string | null
  cap_bac_id: string | null
  luong_theo_gio: number | null
  ty_le_hh_mac_dinh: number | null
  luong_cung: number | null
  ngay_vao_lam: string | null
  dang_lam_viec: number
}

const deleteSchema = z.object({ id: z.string().min(1) })

/** Xóa mềm (rule 11.1): giữ dòng trong DB để bill cũ / báo cáo còn tra được tên */
async function softDeleteStaff(db: Awaited<ReturnType<typeof getDb>>, ids: string[]) {
  for (const id of ids) {
    await db.run('UPDATE nhan_vien SET da_xoa = 1, dang_lam_viec = 0 WHERE id = ?', [id])
  }
}

export const GET = withLogging('/api/staff', 'GET_STAFF', async () => {
  const db = await getDb()
  const rows = await db.all<NhanVienRow[]>('SELECT * FROM nhan_vien WHERE da_xoa = 0 ORDER BY rowid ASC')
  const mapped: NhanVien[] = rows.map((r) => ({
    id: r.id,
    ho_ten: r.ho_ten,
    ten_hien_thi: r.ten_hien_thi || undefined,
    sdt: r.sdt || '',
    bac_tho: r.bac_tho || 'Thợ Lành nghề',
    cap_bac_id: r.cap_bac_id || undefined,
    luong_theo_gio: Number(r.luong_theo_gio || 0),
    ty_le_hh_mac_dinh: r.ty_le_hh_mac_dinh ?? 0.4,
    luong_cung: Number(r.luong_cung || 0),
    ngay_vao_lam: r.ngay_vao_lam || new Date().toISOString().split('T')[0],
    dang_lam_viec: Boolean(r.dang_lam_viec),
  }))
  return NextResponse.json(mapped)
})

export const POST = withLogging('/api/staff', 'UPDATE_STAFF', async (requestId, request: Request) => {
  const body: unknown = await request.json()
  const isArrayInput = Array.isArray(body)
  const parsed = z.array(staffSchema).safeParse(isArrayInput ? body : [body])
  if (!parsed.success) {
    return NextResponse.json({ error: 'Dữ liệu nhân viên không hợp lệ', issues: parsed.error.issues }, { status: 400 })
  }
  const inputStaff = parsed.data

  await withTransaction(async (db) => {
    // Gửi cả danh sách = danh sách đầy đủ → nhân viên bị bỏ ra được xóa mềm (không xóa khỏi DB)
    if (isArrayInput && inputStaff.length > 0) {
      const keepIds = new Set(inputStaff.map((s) => s.id).filter((id): id is string => Boolean(id)))
      const current = await db.all<{ id: string }[]>('SELECT id FROM nhan_vien WHERE da_xoa = 0')
      await softDeleteStaff(db, current.map((c) => c.id).filter((id) => !keepIds.has(id)))
    }

    for (const st of inputStaff) {
      const staffId = st.id || `nv-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`
      await db.run(
        `INSERT INTO nhan_vien (id, ho_ten, ten_hien_thi, sdt, bac_tho, cap_bac_id, luong_theo_gio, ty_le_hh_mac_dinh, luong_cung, ngay_vao_lam, dang_lam_viec, da_xoa)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
         ON CONFLICT(id) DO UPDATE SET
           ho_ten = excluded.ho_ten,
           ten_hien_thi = excluded.ten_hien_thi,
           sdt = excluded.sdt,
           bac_tho = excluded.bac_tho,
           cap_bac_id = excluded.cap_bac_id,
           luong_theo_gio = excluded.luong_theo_gio,
           ty_le_hh_mac_dinh = excluded.ty_le_hh_mac_dinh,
           luong_cung = excluded.luong_cung,
           ngay_vao_lam = excluded.ngay_vao_lam,
           dang_lam_viec = excluded.dang_lam_viec,
           da_xoa = 0`,
        [
          staffId,
          st.ho_ten,
          st.ten_hien_thi?.trim() || null,
          st.sdt || '',
          st.bac_tho || 'Thợ Lành nghề',
          st.cap_bac_id || null,
          st.luong_theo_gio ?? 0,
          st.ty_le_hh_mac_dinh ?? 0.4,
          st.luong_cung ?? 0,
          st.ngay_vao_lam || new Date().toISOString().split('T')[0],
          st.dang_lam_viec === false ? 0 : 1,
        ]
      )
    }
  })

  return NextResponse.json({ success: true })
})

export const DELETE = withLogging('/api/staff', 'DELETE_STAFF', async (requestId, request: Request) => {
  const { searchParams } = new URL(request.url)
  const body: unknown = searchParams.get('id') ? { id: searchParams.get('id') } : await request.json().catch(() => ({}))
  const parsed = deleteSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Thiếu tham số ID nhân viên cần xóa' }, { status: 400 })
  }

  await withTransaction((db) => softDeleteStaff(db, [parsed.data.id]))
  return NextResponse.json({ success: true })
})
