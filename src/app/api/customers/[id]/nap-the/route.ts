import { getDb, withTransaction } from '@/lib/db'
import { withLogging } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { z } from 'zod'

interface RouteContext {
  params: Promise<{ id: string }>
}

const napTheSchema = z.object({
  so_tien: z.number().int().positive('Số tiền nạp phải lớn hơn 0'),
  phuong_thuc: z.enum(['tien_mat', 'chuyen_khoan', 'the']).default('tien_mat'),
  ghi_chu: z.string().nullable().optional(),
})

function getUserFromCookie(request: Request): { id: string; name: string } {
  const cookieHeader = request.headers.get('cookie') || ''
  const match = cookieHeader.match(/(?:^|;\s*)ths_current_user=([^;]+)/)
  if (!match) return { id: 'acc-letan', name: 'Lễ tân' }
  try {
    const parsed = JSON.parse(decodeURIComponent(match[1]))
    return { id: parsed.id || 'acc-letan', name: parsed.ho_ten || 'Lễ tân' }
  } catch {
    return { id: 'acc-letan', name: 'Lễ tân' }
  }
}

export const POST = withLogging('/api/customers/[id]/nap-the', 'VIP_CARD_TOPUP', async (requestId, request: Request, context: RouteContext) => {
  const { id } = await context.params
  if (!id) {
    return NextResponse.json({ error: 'ID khách hàng không hợp lệ' }, { status: 400 })
  }

  const body = await request.json()
  const parsed = napTheSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Dữ liệu nạp thẻ không hợp lệ', issues: parsed.error.issues }, { status: 400 })
  }

  const { so_tien, phuong_thuc, ghi_chu } = parsed.data
  const user = getUserFromCookie(request)
  const nowIso = new Date().toISOString()

  const result = await withTransaction(async (db) => {
    const customer = await db.get<any>('SELECT * FROM customers WHERE id = ?', [id])
    if (!customer) {
      return { status: 404, error: 'Không tìm thấy khách hàng' }
    }

    let openCa: any = null
    if (phuong_thuc === 'tien_mat') {
      openCa = await db.get<any>('SELECT * FROM ca_lam_viec WHERE trang_thai = \'dang_mo\' LIMIT 1')
      if (!openCa) {
        return {
          status: 409,
          error: 'Chưa có ca làm việc nào đang mở. Không thể nhận nạp thẻ bằng tiền mặt khi chưa mở ca!',
        }
      }
    }

    const currentBalance = Number(customer.so_du_the || 0)
    const newBalance = currentBalance + so_tien

    await db.run('UPDATE customers SET so_du_the = ? WHERE id = ?', [newBalance, id])

    // If cash top-up, auto create cash receipt in active shift
    if (phuong_thuc === 'tien_mat' && openCa) {
      const phieuId = `ptc-nap-${Date.now()}`
      await db.run(
        `INSERT INTO phieu_thu_chi (
          id, ca_id, loai, danh_muc_id, so_tien, ly_do, nguon, doi_tuong_id, nguoi_tao, nguoi_tao_id, trang_thai, created_at
        ) VALUES (?, ?, 'thu', 'dm-thu-3', ?, ?, 'nap_the', ?, ?, ?, 'hieu_luc', ?)`,
        [
          phieuId,
          openCa.id,
          so_tien,
          `Nạp thẻ VIP cho ${customer.ho_ten} (${customer.sdt})${ghi_chu ? ` - ${ghi_chu}` : ''}`,
          customer.id,
          user.name,
          user.id,
          nowIso,
        ]
      )
    }

    return { status: 200, new_balance: newBalance }
  })

  if (result.status !== 200) {
    return NextResponse.json({ error: result.error }, { status: result.status })
  }

  return NextResponse.json({ success: true, new_balance: result.new_balance })
})
