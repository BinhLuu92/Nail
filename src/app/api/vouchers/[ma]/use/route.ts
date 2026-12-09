import { withLogging } from '@/lib/logger'
import { withTransaction } from '@/lib/db'
import { NextResponse } from 'next/server'
import { z } from 'zod'

const useVoucherSchema = z.object({
  bill_id: z.string().optional(),
})

interface RouteContext {
  params: Promise<{ ma: string }>
}

export const PATCH = withLogging('/api/vouchers/[ma]/use', 'USE_VOUCHER', async (requestId, request: Request, context: RouteContext) => {
  const { ma } = await context.params
  if (!ma) {
    return NextResponse.json({ error: 'Mã voucher không hợp lệ' }, { status: 400 })
  }

  const parsed = useVoucherSchema.safeParse(await request.json().catch(() => ({})))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Dữ liệu không hợp lệ', issues: parsed.error.issues }, { status: 400 })
  }
  const billId = parsed.data.bill_id || null

  // Voucher dùng 1 lần: chỉ đánh dấu khi chưa dùng (hoặc dùng lại cho chính bill đó khi sửa bill)
  const result = await withTransaction(async (db) => {
    const voucher = await db.get<{ ma: string; ngay_su_dung: string | null; bill_id: string | null }>(
      'SELECT ma, ngay_su_dung, bill_id FROM vouchers WHERE ma = ?',
      [ma]
    )
    if (!voucher) return { status: 404, error: 'Voucher không tồn tại' }
    if (voucher.ngay_su_dung && voucher.bill_id !== billId) {
      return { status: 400, error: `Voucher đã được dùng cho hóa đơn ${voucher.bill_id || ''}`.trim() }
    }

    await db.run('UPDATE vouchers SET ngay_su_dung = ?, bill_id = ? WHERE ma = ?', [
      voucher.ngay_su_dung || new Date().toISOString(),
      billId,
      ma,
    ])
    return { status: 200 }
  })

  if (result.status !== 200) {
    return NextResponse.json({ error: result.error }, { status: result.status })
  }
  return NextResponse.json({ success: true, ma, bill_id: billId })
})
