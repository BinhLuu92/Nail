import { getDb } from '@/lib/db'
import { withLogging } from '@/lib/logger'
import { costSchema } from '@/lib/schemas'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { checkServerRecordLock } from '@/lib/chot-so-server'

export const GET = withLogging('/api/costs', 'GET_COSTS', async () => {
  try {
    const db = await getDb()
    const rows = await db.all<any[]>('SELECT * FROM chi_phi ORDER BY created_at DESC')
    if (Array.isArray(rows)) {
      return NextResponse.json(rows)
    }
  } catch (err) {
    console.warn('Failed to fetch costs from SQLite DB:', err)
  }
  return NextResponse.json([])
})

const postArraySchema = z.array(costSchema)

export const POST = withLogging('/api/costs', 'UPDATE_COSTS', async (requestId, request: Request) => {
  try {
    const body = await request.json()
    const parsed = Array.isArray(body) ? postArraySchema.parse(body) : [costSchema.parse(body)]

    for (const item of parsed) {
      if (item.thang && item.nam) {
        const monthStr = `${item.nam}-${String(item.thang).padStart(2, '0')}`
        const lockStatus = await checkServerRecordLock(monthStr)
        if (lockStatus.isLocked) {
          return NextResponse.json(
            { error: lockStatus.lockMessage || 'Chi phí thuộc tháng đã chốt sổ, không được phép chỉnh sửa.' },
            { status: 403 }
          )
        }
      }
    }

    const db = await getDb()

    for (const item of parsed) {
      const id = item.id || `cp-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`
      const now = new Date().toISOString()

      await db.run(`
        INSERT INTO chi_phi (id, ten, so_tien, ky_phan_bo, thang, nam, ghi_chu, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          ten = excluded.ten,
          so_tien = excluded.so_tien,
          ky_phan_bo = excluded.ky_phan_bo,
          thang = excluded.thang,
          nam = excluded.nam,
          ghi_chu = excluded.ghi_chu
      `, [
        id,
        item.ten,
        item.so_tien || 0,
        item.ky_phan_bo || 'thang',
        item.thang,
        item.nam,
        item.ghi_chu || null,
        now
      ])
    }

    return NextResponse.json({ success: true })
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Lỗi lưu thông tin chi phí' }, { status: 400 })
  }
})
