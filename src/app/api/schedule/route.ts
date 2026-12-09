import { getDb } from '@/lib/db'
import { withLogging } from '@/lib/logger'
import { lichCaSchema } from '@/lib/schemas'
import { NextResponse } from 'next/server'
import { z } from 'zod'

export const GET = withLogging('/api/schedule', 'GET_SCHEDULE', async () => {
  try {
    const db = await getDb()
    const rows = await db.all<any[]>('SELECT * FROM lich_ca ORDER BY ngay ASC')
    if (Array.isArray(rows)) {
      return NextResponse.json(rows)
    }
  } catch (err) {
    console.warn('Failed to fetch schedule from SQLite DB:', err)
  }
  return NextResponse.json([])
})

const batchScheduleSchema = z.array(lichCaSchema)

export const POST = withLogging('/api/schedule', 'UPDATE_SCHEDULE', async (requestId, request: Request) => {
  try {
    const body = await request.json()
    const parsed = batchScheduleSchema.parse(body)
    const db = await getDb()

    for (const item of parsed) {
      const id = `lc-${item.nhan_vien_id}-${item.ngay}`
      await db.run(`
        INSERT INTO lich_ca (id, nhan_vien_id, ngay, ca, gio_bat_dau, gio_ket_thuc, ghi_chu)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(nhan_vien_id, ngay) DO UPDATE SET
          ca = excluded.ca,
          gio_bat_dau = excluded.gio_bat_dau,
          gio_ket_thuc = excluded.gio_ket_thuc,
          ghi_chu = excluded.ghi_chu
      `, [
        id,
        item.nhan_vien_id,
        item.ngay,
        item.ca,
        item.gio_bat_dau,
        item.gio_ket_thuc,
        item.ghi_chu || null
      ])
    }

    return NextResponse.json({ success: true })
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Lỗi lưu lịch ca' }, { status: 400 })
  }
})
