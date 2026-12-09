import { getDb, withTransaction } from '@/lib/db'
import { withLogging } from '@/lib/logger'
import { lichHenSchema } from '@/lib/schemas'
import { NextResponse } from 'next/server'
import { z } from 'zod'

interface LichHenRow {
  id: string
  khach_hang_id: string | null
  ten_khach: string | null
  sdt_khach: string | null
  nhan_vien_id: string
  ngay: string
  gio_bat_dau: string
  gio_ket_thuc: string
  dich_vu: string | null
  ghi_chu: string | null
  dat_coc_id: string | null
  trang_thai: string
  created_at: string
  khach_hang_ten: string | null
  khach_hang_sdt: string | null
  nhan_vien_ten: string | null
}

const querySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
})

const updateStatusSchema = z.object({
  id: z.string(),
  trang_thai: z.enum(['cho_xac_nhan', 'da_xac_nhan', 'dang_phuc_vu', 'da_hoan_thanh', 'da_huy']),
})

class OverlapError extends Error {}

export const GET = withLogging('/api/appointments', 'GET_APPOINTMENTS', async (requestId, request: Request) => {
  const url = new URL(request.url)
  const parsed = querySchema.safeParse(Object.fromEntries(url.searchParams.entries()))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Ngày không hợp lệ (YYYY-MM-DD)' }, { status: 400 })
  }
  const date = parsed.data.date || new Date().toISOString().split('T')[0]

  const db = await getDb()
  const rows = await db.all<LichHenRow[]>(
    `SELECT l.*, c.ho_ten as khach_hang_ten, c.sdt as khach_hang_sdt, n.ho_ten as nhan_vien_ten
     FROM lich_hen l
     LEFT JOIN customers c ON l.khach_hang_id = c.id
     LEFT JOIN nhan_vien n ON l.nhan_vien_id = n.id
     WHERE l.ngay = ?
     ORDER BY l.gio_bat_dau ASC`,
    [date]
  )

  return NextResponse.json(
    rows.map((r) => {
      const ten = r.khach_hang_ten || r.ten_khach
      return {
        ...r,
        khach_hang: ten ? { ho_ten: ten, sdt: r.khach_hang_sdt || r.sdt_khach || '' } : null,
        nhan_vien: r.nhan_vien_ten ? { ho_ten: r.nhan_vien_ten } : null,
      }
    })
  )
})

export const POST = withLogging('/api/appointments', 'CREATE_APPOINTMENT', async (requestId, request: Request) => {
  const parsed = lichHenSchema.safeParse(await request.json())
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Dữ liệu lịch hẹn không hợp lệ' }, { status: 400 })
  }
  const input = parsed.data

  try {
    const id = await withTransaction(async (db) => {
      // Trùng khung giờ với lịch khác của cùng KTV trong ngày
      const overlap = await db.get<{ id: string }>(
        `SELECT id FROM lich_hen
         WHERE nhan_vien_id = ? AND ngay = ? AND trang_thai NOT IN ('da_huy', 'da_hoan_thanh')
           AND gio_bat_dau < ? AND gio_ket_thuc > ?
         LIMIT 1`,
        [input.nhan_vien_id, input.ngay, input.gio_ket_thuc, input.gio_bat_dau]
      )
      if (overlap) {
        throw new OverlapError(`KTV đã có lịch hẹn trùng khung giờ ${input.gio_bat_dau}–${input.gio_ket_thuc} ngày ${input.ngay}!`)
      }

      // Gắn với khách hàng đã có theo SĐT
      let khachHangId = input.khach_hang_id || null
      const sdt = input.sdt_khach?.trim()
      if (!khachHangId && sdt) {
        const kh = await db.get<{ id: string }>('SELECT id FROM customers WHERE sdt = ? LIMIT 1', [sdt])
        khachHangId = kh?.id || null
      }

      const newId = `lh-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`
      await db.run(
        `INSERT INTO lich_hen (id, khach_hang_id, ten_khach, sdt_khach, nhan_vien_id, ngay, gio_bat_dau, gio_ket_thuc, dich_vu, ghi_chu, dat_coc_id, trang_thai, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'cho_xac_nhan', ?)`,
        [
          newId,
          khachHangId,
          input.ten_khach?.trim() || null,
          sdt || null,
          input.nhan_vien_id,
          input.ngay,
          input.gio_bat_dau,
          input.gio_ket_thuc,
          input.dich_vu || null,
          input.ghi_chu || null,
          input.dat_coc_id || null,
          new Date().toISOString(),
        ]
      )
      return newId
    })
    return NextResponse.json({ success: true, id })
  } catch (err: unknown) {
    if (err instanceof OverlapError) {
      return NextResponse.json({ error: err.message }, { status: 409 })
    }
    throw err
  }
})

export const PUT = withLogging('/api/appointments', 'UPDATE_APPOINTMENT_STATUS', async (requestId, request: Request) => {
  const parsed = updateStatusSchema.safeParse(await request.json())
  if (!parsed.success) {
    return NextResponse.json({ error: 'Dữ liệu không hợp lệ', issues: parsed.error.issues }, { status: 400 })
  }
  const db = await getDb()
  const result = await db.run('UPDATE lich_hen SET trang_thai = ? WHERE id = ?', [parsed.data.trang_thai, parsed.data.id])
  if (!result.changes) {
    return NextResponse.json({ error: 'Không tìm thấy lịch hẹn' }, { status: 404 })
  }
  return NextResponse.json({ success: true })
})
