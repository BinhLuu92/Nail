import { withLogging } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { withTransaction } from '@/lib/db'
import { thanhToanItemSchema } from '@/lib/schemas'
import { checkServerRecordLock } from '@/lib/chot-so-server'
import { ghiNhatKyThayDoi } from '@/lib/bill-audit'

const payBodySchema = z.object({
  payments: z.array(thanhToanItemSchema).optional(),
})

export const POST = withLogging('/api/bills/[id]/pay', 'PAY_BILL_BY_ID', async (requestId, request: Request) => {
  const url = new URL(request.url)
  const segments = url.pathname.split('/')
  // url format: /api/bills/[id]/pay -> id is 2nd from end
  const id = segments[segments.length - 2]

  const parsed = payBodySchema.safeParse(await request.json().catch(() => ({})))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Dữ liệu thanh toán không hợp lệ', issues: parsed.error.issues }, { status: 400 })
  }

  const result = await withTransaction(async (db) => {
    const bill = await db.get<{ status: string; created_at: string; payments_json: string | null }>(
      'SELECT status, created_at, payments_json FROM bills WHERE id = ?',
      [id]
    )
    if (!bill) return { status: 404, error: 'Không tìm thấy hóa đơn' }
    if (bill.status === 'da_thanh_toan') return { status: 409, error: 'Hóa đơn đã thanh toán, không thể thu lại' }

    const lock = await checkServerRecordLock(bill.created_at)
    if (lock.isLocked) return { status: 403, error: lock.lockMessage || 'Hóa đơn thuộc kỳ đã chốt sổ' }

    const now = new Date().toISOString()
    const paymentsJson = parsed.data.payments ? JSON.stringify(parsed.data.payments) : bill.payments_json
    await db.run('UPDATE bills SET status = ?, updated_at = ?, payments_json = ?, thanh_toan_luc = COALESCE(thanh_toan_luc, ?) WHERE id = ?', [
      'da_thanh_toan',
      now,
      paymentsJson,
      now,
      id,
    ])
    await ghiNhatKyThayDoi(db, {
      ban_ghi_id: id,
      hanh_dong: 'UPDATE',
      du_lieu_cu: { status: bill.status },
      du_lieu_moi: { status: 'da_thanh_toan', payments: parsed.data.payments ?? null },
      request,
    })
    return { status: 200 }
  })

  if (result.status !== 200) {
    return NextResponse.json({ error: result.error }, { status: result.status })
  }
  return NextResponse.json({ success: true, message: `Thu tiền thành công cho hóa đơn ${id}` })
})
