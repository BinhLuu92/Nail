import { withLogging } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getDb, withTransaction } from '@/lib/db'
import { checkServerRecordLock } from '@/lib/chot-so-server'
import { thanhToanItemSchema } from '@/lib/schemas'
import { ghiNhatKyThayDoi } from '@/lib/bill-audit'
import { getStaffDisplayName } from '@/lib/format-utils'

interface BillRow {
  id: string
  customer_name: string | null
  customer_phone: string | null
  status: string | null
  created_at: string | null
  updated_at: string | null
  discount_amount: number | null
  groups_json: string | null
  payments_json: string | null
}

const updateStatusSchema = z.object({
  status: z.enum(['dang_thuc_hien', 'cho_thanh_toan', 'da_thanh_toan', 'da_hoan_tien', 'da_huy']).optional(),
  payments: z.array(thanhToanItemSchema).optional(),
})

function getBillId(request: Request): string {
  const segments = new URL(request.url).pathname.split('/')
  return decodeURIComponent(segments[segments.length - 1])
}

function parseArray(value: string | null): unknown[] {
  if (!value) return []
  try {
    const parsed: unknown = JSON.parse(value)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export const GET = withLogging('/api/bills/[id]', 'GET_BILL_BY_ID', async (requestId, request: Request) => {
  const id = getBillId(request)
  const db = await getDb()
  const row = await db.get<BillRow>('SELECT * FROM bills WHERE id = ?', [id])

  if (!row) {
    return NextResponse.json({ error: 'Bill not found' }, { status: 404 })
  }

  // Lấy danh sách nhân viên để map tên hiển thị cho các nhóm trong bill
  const staffMap: Record<string, string> = {}
  try {
    const staffRows = await db.all<{ id: string; ho_ten: string; ten_hien_thi?: string | null }[]>(
      'SELECT id, ho_ten, ten_hien_thi FROM nhan_vien'
    )
    staffRows?.forEach((s) => {
      staffMap[s.id] = getStaffDisplayName(s)
    })
  } catch {}

  const rawGroups = parseArray(row.groups_json) as any[]
  const enrichedGroups = rawGroups.map((g) => {
    let staffName = ''
    if (g.nhan_vien_id && staffMap[g.nhan_vien_id]) {
      staffName = staffMap[g.nhan_vien_id]
    } else if (g.nhan_vien_ten) {
      staffName = g.nhan_vien_ten
    } else if (g.ten_nhom && typeof g.ten_nhom === 'string') {
      // Trích xuất tên từ ten_nhom dạng "Phân vùng: Hồng Anh" hoặc "Tú Linh - Nail chân"
      const match = g.ten_nhom.replace(/^Phân vùng:\s*/i, '').split('-')[0].trim()
      if (match) staffName = match
    }
    return {
      ...g,
      nhan_vien_ten: staffName || (g.nhan_vien_id ? 'KTV' : 'Không gán KTV'),
    }
  })

  return NextResponse.json({
    id: row.id,
    customer_name: row.customer_name || 'Khách lẻ',
    customer_phone: row.customer_phone || '',
    status: row.status || 'da_thanh_toan',
    created_at: row.created_at || new Date().toISOString(),
    updated_at: row.updated_at || row.created_at || new Date().toISOString(),
    discount_amount: Number(row.discount_amount || 0),
    groups: enrichedGroups,
    payments: parseArray(row.payments_json),
  })
})

/** Cập nhật trạng thái / thanh toán của 1 bill */
export const POST = withLogging('/api/bills/[id]', 'POST_BILL_PAYMENT', async (requestId, request: Request) => {
  const id = getBillId(request)
  const parsed = updateStatusSchema.safeParse(await request.json().catch(() => ({})))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Dữ liệu không hợp lệ', issues: parsed.error.issues }, { status: 400 })
  }
  const newStatus = parsed.data.status || 'da_thanh_toan'

  const result = await withTransaction(async (db) => {
    const bill = await db.get<{ status: string; created_at: string }>('SELECT status, created_at FROM bills WHERE id = ?', [id])
    if (!bill) return { status: 404, error: 'Không tìm thấy hóa đơn' }

    const lock = await checkServerRecordLock(bill.created_at)
    if (lock.isLocked) {
      return { status: 403, error: lock.lockMessage || 'Hóa đơn thuộc kỳ đã chốt sổ, không được phép chỉnh sửa.' }
    }
    // Bill đã thanh toán là bất biến (rule 10.1) — chỉ được chuyển sang hoàn tiền/hủy
    if (bill.status === 'da_thanh_toan' && !['da_hoan_tien', 'da_huy'].includes(newStatus)) {
      return { status: 409, error: 'Hóa đơn đã thanh toán, không thể sửa. Hãy tạo bill điều chỉnh.' }
    }

    const now = new Date().toISOString()
    // Ghi thời điểm thanh toán 1 lần khi bill chuyển sang đã thanh toán
    const paidAt = newStatus === 'da_thanh_toan' ? now : null
    if (parsed.data.payments) {
      await db.run(
        'UPDATE bills SET status = ?, updated_at = ?, payments_json = ?, thanh_toan_luc = COALESCE(thanh_toan_luc, ?) WHERE id = ?',
        [newStatus, now, JSON.stringify(parsed.data.payments), paidAt, id]
      )
    } else {
      await db.run('UPDATE bills SET status = ?, updated_at = ?, thanh_toan_luc = COALESCE(thanh_toan_luc, ?) WHERE id = ?', [
        newStatus,
        now,
        paidAt,
        id,
      ])
    }
    await ghiNhatKyThayDoi(db, {
      ban_ghi_id: id,
      hanh_dong: 'UPDATE',
      du_lieu_cu: { status: bill.status },
      du_lieu_moi: { status: newStatus, payments: parsed.data.payments ?? null },
      request,
    })
    return { status: 200 }
  })

  if (result.status !== 200) {
    return NextResponse.json({ error: result.error }, { status: result.status })
  }
  return NextResponse.json({ success: true, message: `Cập nhật bill ${id} thành công` })
})

export const PATCH = POST
export const PUT = POST

/** Hủy bill (không xóa khỏi DB) */
export const DELETE = withLogging('/api/bills/[id]', 'DELETE_BILL', async (requestId, request: Request) => {
  const id = getBillId(request)

  const result = await withTransaction(async (db) => {
    const bill = await db.get<{ status: string; created_at: string }>('SELECT status, created_at FROM bills WHERE id = ?', [id])
    if (!bill) return { status: 404, error: 'Không tìm thấy hóa đơn' }

    const lock = await checkServerRecordLock(bill.created_at)
    if (lock.isLocked) {
      return { status: 403, error: lock.lockMessage || 'Hóa đơn thuộc kỳ đã chốt sổ, không được phép xóa.' }
    }

    await db.run("UPDATE bills SET status = 'da_huy', updated_at = ? WHERE id = ?", [new Date().toISOString(), id])
    await ghiNhatKyThayDoi(db, {
      ban_ghi_id: id,
      hanh_dong: 'UPDATE',
      du_lieu_cu: { status: bill.status },
      du_lieu_moi: { status: 'da_huy' },
      request,
    })
    return { status: 200 }
  })

  if (result.status !== 200) {
    return NextResponse.json({ error: result.error }, { status: result.status })
  }
  return NextResponse.json({ success: true, message: `Đã hủy hóa đơn ${id}` })
})
