import { getDb, withTransaction } from '@/lib/db'
import { withLogging } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { z } from 'zod'

interface NhomRow {
  id: string
  ten_nhom: string
  thu_tu: number
  da_xoa: number
  so_luong_dich_vu?: number
}

const nhomSchema = z.object({
  id: z.string().optional(),
  ten_nhom: z.string().min(1, 'Tên nhóm không được để trống'),
  thu_tu: z.number().int().optional(),
  da_xoa: z.boolean().optional(),
})

export const GET = withLogging('/api/nhom-dich-vu', 'GET_NHOM_DICH_VU', async () => {
  const db = await getDb()
  const rows = await db.all<NhomRow[]>(`
    SELECT g.id, g.ten_nhom, g.thu_tu, g.da_xoa,
           COUNT(s.id) as so_luong_dich_vu
    FROM nhom_dich_vu g
    LEFT JOIN dich_vu s ON s.nhom_dich_vu_id = g.id AND s.da_xoa = 0
    WHERE g.da_xoa = 0
    GROUP BY g.id, g.ten_nhom, g.thu_tu, g.da_xoa
    ORDER BY g.thu_tu ASC, g.rowid ASC
  `)

  const groups = rows.map((g) => ({
    id: g.id,
    ten_nhom: g.ten_nhom,
    thu_tu: Number(g.thu_tu || 0),
    da_xoa: Boolean(g.da_xoa),
    so_luong_dich_vu: Number(g.so_luong_dich_vu || 0),
  }))

  return NextResponse.json({ groups })
})

export const POST = withLogging('/api/nhom-dich-vu', 'UPSERT_NHOM_DICH_VU', async (requestId, request: Request) => {
  const json = await request.json()
  const parsed = nhomSchema.safeParse(json)

  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Dữ liệu nhóm dịch vụ không hợp lệ', issues: parsed.error.issues },
      { status: 400 }
    )
  }

  const { id, ten_nhom, thu_tu, da_xoa } = parsed.data
  const groupGroupId = id || `nhom-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`

  await withTransaction(async (db) => {
    let orderToSet = thu_tu
    if (orderToSet === undefined) {
      const maxRow = await db.get<{ max_order: number }>('SELECT MAX(thu_tu) as max_order FROM nhom_dich_vu')
      orderToSet = (maxRow?.max_order || 0) + 1
    }

    await db.run(
      `INSERT INTO nhom_dich_vu (id, ten_nhom, thu_tu, da_xoa)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         ten_nhom = excluded.ten_nhom,
         thu_tu = excluded.thu_tu,
         da_xoa = excluded.da_xoa`,
      [groupGroupId, ten_nhom.trim(), orderToSet, da_xoa ? 1 : 0]
    )
  })

  return NextResponse.json({ success: true, id: groupGroupId })
})

export const DELETE = withLogging('/api/nhom-dich-vu', 'DELETE_NHOM_DICH_VU', async (requestId, request: Request) => {
  const url = new URL(request.url)
  const id = url.searchParams.get('id')

  if (!id) {
    return NextResponse.json({ error: 'Thiếu ID nhóm dịch vụ cần xóa' }, { status: 400 })
  }

  await withTransaction(async (db) => {
    // Chuyển tất cả dịch vụ thuộc nhóm này sang nhóm khác "nhom-khac" trước khi xóa mềm nhóm
    await db.run('UPDATE dich_vu SET nhom_dich_vu_id = ? WHERE nhom_dich_vu_id = ?', ['nhom-khac', id])
    // Xóa mềm nhóm
    await db.run('UPDATE nhom_dich_vu SET da_xoa = 1 WHERE id = ?', [id])
  })

  return NextResponse.json({ success: true, message: 'Đã xóa nhóm dịch vụ' })
})
