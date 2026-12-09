import { getDb, withTransaction } from '@/lib/db'
import { withLogging } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { z } from 'zod'

const categorySchema = z.object({
  id: z.string().optional(),
  loai: z.enum(['thu', 'chi']),
  ten: z.string().min(1, 'Tên danh mục không được để trống'),
  nhom_bao_cao: z.string().default('khac'),
  thu_tu: z.number().int().optional().default(0),
})

function getUserFromCookie(request: Request): { role: string } {
  const cookieHeader = request.headers.get('cookie') || ''
  const match = cookieHeader.match(/(?:^|;\s*)ths_current_user=([^;]+)/)
  if (!match) return { role: 'le_tan' }
  try {
    const parsed = JSON.parse(decodeURIComponent(match[1]))
    return { role: parsed.vai_tro || 'le_tan' }
  } catch {
    return { role: 'le_tan' }
  }
}

export const GET = withLogging('/api/danh-muc-thu-chi', 'GET_CASHBOOK_CATEGORIES', async () => {
  const db = await getDb()
  const rows = await db.all<any[]>('SELECT * FROM danh_muc_thu_chi WHERE da_xoa = 0 ORDER BY loai ASC, thu_tu ASC')
  return NextResponse.json({ categories: rows })
})

export const POST = withLogging('/api/danh-muc-thu-chi', 'UPSERT_CASHBOOK_CATEGORY', async (requestId, request: Request) => {
  const user = getUserFromCookie(request)
  if (user.role !== 'chu_tiem') {
    return NextResponse.json({ error: 'Chỉ có Chủ tiệm mới được thêm/sửa danh mục thu/chi' }, { status: 403 })
  }

  const body = await request.json()
  const parsed = categorySchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Dữ liệu danh mục không hợp lệ', issues: parsed.error.issues }, { status: 400 })
  }

  const { id, loai, ten, nhom_bao_cao, thu_tu } = parsed.data
  const catId = id || `dm-${loai}-${Date.now()}`

  await withTransaction(async (db) => {
    await db.run(
      `INSERT INTO danh_muc_thu_chi (id, loai, ten, nhom_bao_cao, thu_tu, da_xoa)
       VALUES (?, ?, ?, ?, ?, 0)
       ON CONFLICT(id) DO UPDATE SET
         loai = excluded.loai,
         ten = excluded.ten,
         nhom_bao_cao = excluded.nhom_bao_cao,
         thu_tu = excluded.thu_tu`,
      [catId, loai, ten, nhom_bao_cao, thu_tu || 0]
    )
  })

  return NextResponse.json({ success: true, id: catId })
})
