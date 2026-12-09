import { getDb, withTransaction } from '@/lib/db'
import { withLogging } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { z } from 'zod'

interface RouteContext {
  params: Promise<{ id: string }>
}

const duyetSchema = z.object({
  ghi_chu: z.string().nullable().optional(),
})

function getUserFromCookie(request: Request): { id: string; name: string; role: string } {
  const cookieHeader = request.headers.get('cookie') || ''
  const match = cookieHeader.match(/(?:^|;\s*)ths_current_user=([^;]+)/)
  if (!match) return { id: 'acc-admin', name: 'Chủ tiệm', role: 'chu_tiem' }
  try {
    const parsed = JSON.parse(decodeURIComponent(match[1]))
    return {
      id: parsed.id || 'acc-admin',
      name: parsed.ho_ten || 'Chủ tiệm',
      role: parsed.vai_tro || 'chu_tiem',
    }
  } catch {
    return { id: 'acc-admin', name: 'Chủ tiệm', role: 'chu_tiem' }
  }
}

export const POST = withLogging('/api/ca/[id]/duyet', 'APPROVE_SHIFT', async (requestId, request: Request, context: RouteContext) => {
  const { id } = await context.params
  if (!id) {
    return NextResponse.json({ error: 'ID ca không hợp lệ' }, { status: 400 })
  }

  const user = getUserFromCookie(request)
  if (user.role !== 'chu_tiem') {
    return NextResponse.json({ error: 'Chỉ có Chủ tiệm mới có quyền duyệt chênh lệch ca' }, { status: 403 })
  }

  const body = await request.json().catch(() => ({}))
  const parsed = duyetSchema.safeParse(body)
  const ghiChu = parsed.success ? parsed.data.ghi_chu : null

  const nowIso = new Date().toISOString()

  await withTransaction(async (db) => {
    const ca = await db.get<any>('SELECT * FROM ca_lam_viec WHERE id = ?', [id])
    if (!ca) throw new Error('Không tìm thấy ca làm việc')

    await db.run(
      `UPDATE ca_lam_viec SET 
        trang_thai = 'da_duyet',
        duyet_boi_id = ?,
        duyet_luc = ?,
        ghi_chu_duyet = ?
       WHERE id = ?`,
      [user.id, nowIso, ghiChu || null, id]
    )
  })

  return NextResponse.json({ success: true, message: 'Đã duyệt ca làm việc' })
})
