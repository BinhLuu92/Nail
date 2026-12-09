import { getDb } from '@/lib/db'
import { withLogging } from '@/lib/logger'
import { skillMatrixSchema } from '@/lib/schemas'
import { NextResponse } from 'next/server'
import { z } from 'zod'

export const GET = withLogging('/api/skill-matrix', 'GET_SKILL_MATRIX', async () => {
  try {
    const db = await getDb()
    const rows = await db.all<any[]>('SELECT * FROM skill_matrix')
    if (Array.isArray(rows)) {
      const mapped = rows.map(r => ({
        id: r.id,
        nhan_vien_id: r.nhan_vien_id,
        nhom_dich_vu_id: r.nhom_dich_vu_id,
        cap_do: typeof r.cap_do === 'string' ? r.cap_do : (r.cap_do === 2 ? 'dang_hoc' : r.cap_do === 3 ? 'lam_duoc' : r.cap_do === 4 ? 'thanh_thao' : 'chua_biet'),
        ty_le_hh_rieng: r.ty_le_hh_rieng || null
      }))
      return NextResponse.json(mapped)
    }
  } catch (err) {
    console.warn('Failed to fetch skill matrix from SQLite DB:', err)
  }
  return NextResponse.json([])
})

const postBodySchema = z.array(skillMatrixSchema)

export const POST = withLogging('/api/skill-matrix', 'UPDATE_SKILL_MATRIX', async (requestId, request: Request) => {
  try {
    const body = await request.json()
    const parsed = postBodySchema.parse(body)
    const db = await getDb()

    await db.run('DELETE FROM skill_matrix')

    for (const item of parsed) {
      const id = item.id || `sm-${item.nhan_vien_id}-${item.nhom_dich_vu_id}`
      const capDo = item.cap_do || 'chua_biet'
      await db.run(`
        INSERT INTO skill_matrix (id, nhan_vien_id, nhom_dich_vu_id, cap_do, ty_le_hh_rieng)
        VALUES (?, ?, ?, ?, ?)
      `, [id, item.nhan_vien_id, item.nhom_dich_vu_id, capDo, item.ty_le_hh_rieng || null])
    }

    return NextResponse.json({ success: true })
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Lỗi lưu ma trận năng lực' }, { status: 400 })
  }
})
