import { getDb, withTransaction } from '@/lib/db'
import { withLogging } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { z } from 'zod'

interface RouteContext {
  params: Promise<{ id: string }>
}

const cancelPhieuSchema = z.object({
  ly_do_huy: z.string().min(1, 'Vui lòng nhập lý do hủy phiếu'),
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

export const POST = withLogging('/api/phieu-thu-chi/[id]/huy', 'CANCEL_PHIEU_THU_CHI', async (requestId, request: Request, context: RouteContext) => {
  const { id } = await context.params
  if (!id) {
    return NextResponse.json({ error: 'ID phiếu không hợp lệ' }, { status: 400 })
  }

  const body = await request.json()
  const parsed = cancelPhieuSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Lý do hủy không hợp lệ', issues: parsed.error.issues }, { status: 400 })
  }

  const user = getUserFromCookie(request)
  const nowIso = new Date().toISOString()

  const rawId = id || ''
  const cleanId = rawId.replace(/^phieu_/, '')

  const result = await withTransaction(async (db) => {
    const phieu = await db.get<any>('SELECT * FROM phieu_thu_chi WHERE id = ? OR id = ?', [cleanId, rawId])
    if (!phieu) {
      return { status: 404, error: 'Không tìm thấy phiếu thu/chi' }
    }
    if (phieu.trang_thai === 'da_huy') {
      return { status: 400, error: 'Phiếu này đã được hủy trước đó' }
    }
    if (phieu.nguon && phieu.nguon !== 'thu_cong') {
      return { status: 400, error: 'Phiếu tự động (nạp thẻ, trả tip) không được hủy tay tại đây. Vui lòng hủy tại nghiệp vụ gốc.' }
    }

    const ca = await db.get<any>('SELECT * FROM ca_lam_viec WHERE id = ?', [phieu.ca_id])

    // If shift is closed: Only owner (chu_tiem) can cancel, and mark shift as modified after close
    if (ca && ca.trang_thai !== 'dang_mo') {
      if (user.role !== 'chu_tiem') {
        return { status: 403, error: 'Ca này đã kết thúc. Chỉ có Chủ tiệm mới được hủy phiếu sau khi đã kết ca.' }
      }
      await db.run('UPDATE ca_lam_viec SET dieu_chinh_sau_ket_ca = 1 WHERE id = ?', [ca.id])
    } else {
      // Shift is open: User can cancel if created by them or if receptionist/owner
      if (user.role !== 'chu_tiem' && phieu.nguoi_tao_id && phieu.nguoi_tao_id !== user.id) {
        return { status: 403, error: 'Bạn chỉ có thể hủy phiếu do chính mình tạo ra' }
      }
    }

    await db.run(
      `UPDATE phieu_thu_chi SET 
        trang_thai = 'da_huy',
        ly_do_huy = ?,
        huy_boi_id = ?,
        huy_luc = ?
       WHERE id = ?`,
      [parsed.data.ly_do_huy, user.id, nowIso, phieu.id]
    )

    return { status: 200 }
  })

  if (result.status !== 200) {
    return NextResponse.json({ error: result.error }, { status: result.status })
  }

  return NextResponse.json({ success: true, message: 'Đã hủy phiếu thu/chi' })
})
