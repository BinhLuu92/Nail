import { getDb, withTransaction } from '@/lib/db'
import { withLogging } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { checkServerRecordLock } from '@/lib/chot-so-server'
import { ghiNhatKyThayDoi, getActorName } from '@/lib/bill-audit'
import {
  doanhThuGoc,
  phanBoHoanTien,
  tinhDoanhThuBill,
  tyLeHoaHongNhom,
  type RevenueBill,
  type RevenueGroup,
} from '@/lib/bill-revenue'

const refundSchema = z.object({
  so_tien: z.number().int().positive('Số tiền hoàn phải lớn hơn 0'),
  ly_do: z.string().trim().min(3, 'Vui lòng nhập lý do hoàn tiền'),
  phuong_thuc: z.enum(['tien_mat', 'chuyen_khoan', 'the']).default('tien_mat'),
})

interface BillRow {
  id: string
  customer_name: string
  customer_phone: string
  groups_json: string
  discount_type: string
  discount_amount: number
  discount_voucher: number | null
  refund_amount: number | null
  status: string
  is_deleted: number
  bill_dieu_chinh_cho_id: string | null
}

interface StoredGroup extends RevenueGroup {
  id?: string
  nhom_dich_vu_id?: string
  ten_nhom?: string
}

class RefundError extends Error {
  constructor(message: string, public readonly httpStatus: number) {
    super(message)
  }
}

function parseGroups(json: string): StoredGroup[] {
  try {
    const parsed: unknown = JSON.parse(json)
    return Array.isArray(parsed) ? (parsed as StoredGroup[]) : []
  } catch {
    return []
  }
}

function toRevenueBill(r: BillRow): RevenueBill {
  return {
    id: r.id,
    status: r.status,
    is_deleted: r.is_deleted,
    groups: parseGroups(r.groups_json),
    discount_type: r.discount_type,
    discount_amount: r.discount_amount,
    discount_voucher: r.discount_voucher,
    refund_amount: r.refund_amount,
    bill_dieu_chinh_cho_id: r.bill_dieu_chinh_cho_id,
  }
}

/** GET: số tiền đã hoàn / còn được hoàn của bill */
export const GET = withLogging('/api/bills/[id]/refund', 'GET_BILL_REFUND', async (requestId, request: Request) => {
  const segments = new URL(request.url).pathname.split('/')
  const id = decodeURIComponent(segments[segments.length - 2])
  const db = await getDb()
  const goc = await db.get<BillRow>('SELECT * FROM bills WHERE id = ?', [id])
  if (!goc) return NextResponse.json({ error: 'Không tìm thấy hóa đơn' }, { status: 404 })
  const adjustments = await db.all<BillRow[]>('SELECT * FROM bills WHERE bill_dieu_chinh_cho_id = ? AND is_deleted = 0', [id])
  const daHoan = Number(goc.refund_amount || 0) - adjustments.reduce((s, a) => s + tinhDoanhThuBill(toRevenueBill(a)), 0)
  const tong = doanhThuGoc(toRevenueBill(goc))
  return NextResponse.json({ tong_bill: tong, da_hoan: daHoan, con_lai: Math.max(0, tong - daHoan), bill_dieu_chinh: adjustments.map((a) => a.id) })
})

/**
 * POST: hoàn tiền cho bill đã thanh toán (rule 10.2).
 * Không sửa bill gốc — tạo bill điều chỉnh {id}-HT{n} mang giá trị âm, liên kết qua bill_dieu_chinh_cho_id.
 * Doanh số & hoa hồng của từng KTV giảm theo tỷ lệ phần doanh thu của họ trong bill gốc.
 */
export const POST = withLogging('/api/bills/[id]/refund', 'REFUND_BILL', async (requestId, request: Request) => {
  const segments = new URL(request.url).pathname.split('/')
  const id = decodeURIComponent(segments[segments.length - 2])

  const parsed = refundSchema.safeParse(await request.json().catch(() => ({})))
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Dữ liệu hoàn tiền không hợp lệ' }, { status: 400 })
  }
  const { so_tien, ly_do, phuong_thuc } = parsed.data
  const actor = getActorName(request) || 'Không rõ'

  try {
    const result = await withTransaction(async (db) => {
      const goc = await db.get<BillRow>('SELECT * FROM bills WHERE id = ?', [id])
      if (!goc) throw new RefundError('Không tìm thấy hóa đơn', 404)
      if (goc.is_deleted) throw new RefundError('Hóa đơn đã bị xóa', 409)
      if (goc.bill_dieu_chinh_cho_id) throw new RefundError('Không thể hoàn tiền trên bill điều chỉnh', 409)
      if (!['da_thanh_toan', 'da_hoan_tien'].includes(goc.status)) {
        throw new RefundError('Chỉ hoàn tiền được cho hóa đơn đã thanh toán', 409)
      }

      // Bill điều chỉnh ghi vào kỳ hiện tại → kỳ hiện tại phải chưa chốt sổ
      const now = new Date().toISOString()
      const lock = await checkServerRecordLock(now)
      if (lock.isLocked) throw new RefundError(lock.lockMessage || 'Kỳ hiện tại đã chốt sổ', 403)

      // Không hoàn quá số tiền khách đã trả
      const gocBill = toRevenueBill(goc)
      const adjustments = await db.all<BillRow[]>('SELECT * FROM bills WHERE bill_dieu_chinh_cho_id = ? AND is_deleted = 0', [id])
      const daHoan = Number(goc.refund_amount || 0) - adjustments.reduce((s, a) => s + tinhDoanhThuBill(toRevenueBill(a)), 0)
      const conLai = doanhThuGoc(gocBill) - daHoan
      if (so_tien > conLai) {
        throw new RefundError(`Số tiền hoàn (${so_tien.toLocaleString('vi-VN')}đ) vượt số còn được hoàn (${Math.max(0, conLai).toLocaleString('vi-VN')}đ)`, 400)
      }

      // Chia số tiền hoàn cho các KTV, trừ hoa hồng theo tỷ lệ snapshot của bill gốc (làm tròn 1 lần/nhóm)
      const groupsGoc = gocBill.groups as StoredGroup[]
      const shares = phanBoHoanTien(groupsGoc, so_tien)
      const adjId = `${id}-HT${adjustments.length + 1}`
      const adjGroups = groupsGoc
        .map((g, i) => ({ g, share: shares[i] }))
        .filter(({ share }) => share > 0)
        .map(({ g, share }, i) => {
          const rate = tyLeHoaHongNhom(g)
          return {
            id: `${adjId}-g${i + 1}`,
            nhan_vien_id: g.nhan_vien_id || '',
            nhom_dich_vu_id: g.nhom_dich_vu_id || 'hoan-tien',
            ten_nhom: `Hoàn tiền: ${g.ten_nhom || ''}`.trim(),
            isExpanded: false,
            tong_phu: -share,
            giam_gia_phan_bo: 0,
            hoa_hong: -Math.round(share * rate),
            ty_le_hh_snapshot: rate,
            items: [
              {
                id: `${adjId}-i${i + 1}`,
                dich_vu_id: 'hoan-tien',
                ten_dich_vu: `Hoàn tiền bill ${id}: ${ly_do}`,
                gia_niem_yet: -share,
                gia_thuc_thu: -share,
                so_luong: 1,
              },
            ],
          }
        })

      await db.run(
        `INSERT INTO bills (
          id, customer_name, customer_phone, customer_deposit, customer_vip_balance, groups_json,
          discount_amount, discount_type, use_deposit, status, created_at, updated_at, created_by,
          note, is_deleted, payments_json, bill_dieu_chinh_cho_id, images_json, thanh_toan_luc
        ) VALUES (?, ?, ?, 0, 0, ?, 0, 'VND', 0, 'da_hoan_tien', ?, ?, ?, ?, 0, ?, ?, '[]', ?)`,
        [
          adjId,
          goc.customer_name,
          goc.customer_phone,
          JSON.stringify(adjGroups),
          now,
          now,
          actor,
          `Hoàn tiền cho hóa đơn ${id}. Lý do: ${ly_do}`,
          JSON.stringify([{ phuong_thuc, so_tien: -so_tien }]),
          id,
          now, // tiền trả lại khách tính vào ca hiện tại
        ]
      )

      // Giảm tổng chi tiêu của khách (không âm)
      if (goc.customer_phone) {
        await db.run('UPDATE customers SET tong_chi_tieu = MAX(0, tong_chi_tieu - ?) WHERE sdt = ?', [so_tien, goc.customer_phone])
      }

      await ghiNhatKyThayDoi(db, {
        ban_ghi_id: adjId,
        hanh_dong: 'INSERT',
        du_lieu_cu: null,
        du_lieu_moi: { bill_goc: id, so_tien_hoan: so_tien, ly_do, phuong_thuc },
        request,
      })
      await ghiNhatKyThayDoi(db, {
        ban_ghi_id: id,
        hanh_dong: 'UPDATE',
        du_lieu_cu: { da_hoan: daHoan },
        du_lieu_moi: { da_hoan: daHoan + so_tien, bill_dieu_chinh: adjId, ly_do },
        request,
      })
      await db.run(
        `INSERT INTO nhat_ky_hoat_dong (id, action, mo_ta, nguoi_thuc_hien, vai_tro, doi_tuong_id, created_at)
         VALUES (?, 'HOAN_TIEN', ?, ?, '', ?, ?)`,
        [
          `log-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          `${actor} hoàn ${so_tien.toLocaleString('vi-VN')}đ cho hóa đơn ${id} (${phuong_thuc === 'tien_mat' ? 'tiền mặt' : 'chuyển khoản'}). Lý do: ${ly_do}. Bill điều chỉnh: ${adjId}`,
          actor,
          id,
          now,
        ]
      )

      return { bill_dieu_chinh_id: adjId, da_hoan: daHoan + so_tien, con_lai: conLai - so_tien }
    })

    return NextResponse.json({ success: true, ...result })
  } catch (err: unknown) {
    if (err instanceof RefundError) {
      return NextResponse.json({ error: err.message }, { status: err.httpStatus })
    }
    throw err
  }
})
