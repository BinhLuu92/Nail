import { getDb, withTransaction } from '@/lib/db'
import { withLogging } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import type { Database } from 'sqlite'
import type { BillData, ServiceGroup } from '@/lib/bill-store'
import { checkServerRecordLock } from '@/lib/chot-so-server'
import { ghiNhatKyThayDoi } from '@/lib/bill-audit'
import { syncBillImagesJson } from '@/lib/bill-images'

interface BillRow {
  id: string
  customer_name: string | null
  customer_phone: string | null
  customer_deposit: number | null
  customer_vip_balance: number | null
  groups_json: string | null
  discount_amount: number | null
  discount_type: string | null
  use_deposit: number | null
  status: string | null
  created_at: string | null
  updated_at: string | null
  last_service_added_at: string | null
  estimated_end_time: string | null
  created_by: string | null
  note: string | null
  refund_amount: number | null
  refund_reason: string | null
  refunded_at: string | null
  is_deleted: number | null
  deleted_reason: string | null
  voucher_code: string | null
  discount_voucher: number | null
  images_json: string | null
  payments_json: string | null
  image_note: string | null
  bill_dieu_chinh_cho_id: string | null
  thanh_toan_luc: string | null
  ca_id?: string | null
  assigned_staff_ids_json?: string | null
}

type Payment = NonNullable<BillData['payments']>[number]

const optStr = z.string().nullable().optional()
const optInt = z.number().nullable().optional()

// Khớp với BillData phía client; groups giữ nguyên cấu trúc (lưu dạng JSON)
const billPayloadSchema = z.looseObject({
  id: z.string().min(1),
  customer_name: z.string().default('Khách vãng lai'),
  customer_phone: z.string().default(''),
  customer_deposit: z.number().default(0),
  customer_vip_balance: z.number().default(0),
  groups: z.array(z.looseObject({ id: z.string(), nhan_vien_id: z.string(), items: z.array(z.looseObject({})) })),
  discount_amount: z.number().default(0),
  discount_type: z.string().default('VND'),
  use_deposit: z.boolean().default(false),
  status: z.enum(['dang_thuc_hien', 'cho_thanh_toan', 'da_thanh_toan', 'da_hoan_tien', 'da_huy']),
  created_at: z.string(),
  updated_at: z.string(),
  last_service_added_at: optStr,
  estimated_end_time: optStr,
  created_by: z.string().default('Lễ tân'),
  note: optStr,
  refund_amount: optInt,
  refund_reason: optStr,
  refunded_at: optStr,
  is_deleted: z.boolean().nullable().optional(),
  deleted_reason: optStr,
  voucher_code: optStr,
  discount_voucher: optInt,
  bill_dieu_chinh_cho_id: optStr,
  images: z.array(z.string()).nullable().optional(),
  image_note: optStr,
  payments: z
    .array(z.looseObject({ phuong_thuc: z.string(), so_tien: z.number(), tham_chieu: optStr }))
    .nullable()
    .optional(),
  assigned_staff_ids: z.array(z.string()).nullable().optional(),
})

type BillPayload = z.infer<typeof billPayloadSchema>

/** Nội dung tiền của bill đã thanh toán — không được đổi (rule 10.1) */
const IMMUTABLE_PAID_FIELDS = [
  'customer_name',
  'customer_phone',
  'discount_amount',
  'discount_type',
  'use_deposit',
  'voucher_code',
  'discount_voucher',
] as const

interface GroupMoneyShape {
  nhan_vien_id?: string
  hoa_hong?: number
  tip?: number
  items?: { dich_vu_id?: string; so_luong?: number; gia_thuc_thu?: number }[]
}

/** Phần tài chính của groups (bỏ qua cờ giao diện như isExpanded, is_done và thứ tự key JSON) */
function groupsMoneyFingerprint(groupsJson: string | null): string {
  return JSON.stringify(
    parseJsonArray<GroupMoneyShape>(groupsJson).map((g) => [
      g.nhan_vien_id ?? null,
      Math.round(Number(g.hoa_hong || 0)),
      Math.round(Number(g.tip || 0)),
      (g.items || []).map((i) => [i.dich_vu_id ?? null, Math.round(Number(i.so_luong || 0)), Math.round(Number(i.gia_thuc_thu || 0))]),
    ])
  )
}

interface AuditCols {
  status: string
  customer_name: string
  customer_phone: string
  groups_json: string
  discount_amount: number
  discount_type: string
  voucher_code: string | null
  is_deleted: number
  deleted_reason: string | null
  refund_amount: number | null
  refund_reason: string | null
  note: string | null
  image_note: string | null
}

function parseJsonArray<T>(value: string | null): T[] {
  if (!value) return []
  try {
    const parsed: unknown = JSON.parse(value)
    return Array.isArray(parsed) ? (parsed as T[]) : []
  } catch {
    return []
  }
}

function tongTienDichVu(groups: { items?: { so_luong?: number; gia_thuc_thu?: number }[] }[]): number {
  return groups.reduce(
    (sum, g) => sum + (g.items || []).reduce((s, i) => s + (Number(i.so_luong) || 0) * (Number(i.gia_thuc_thu) || 0), 0),
    0
  )
}

function rowToBill(r: BillRow, images: string[]): BillData {
  const payments = r.payments_json ? parseJsonArray<Payment>(r.payments_json) : undefined
  const sumBy = (method: string) =>
    (payments || []).filter((p) => p.phuong_thuc === method).reduce((s, p) => s + Number(p.so_tien || 0), 0)

  const groups = parseJsonArray<ServiceGroup>(r.groups_json)
  const assignedStaffIds = r.assigned_staff_ids_json
    ? parseJsonArray<string>(r.assigned_staff_ids_json)
    : Array.from(new Set(groups.map((g) => g.nhan_vien_id))).filter(Boolean)

  return {
    id: r.id,
    customer_name: r.customer_name || 'Khách vãng lai',
    customer_phone: r.customer_phone || '',
    customer_deposit: Number(r.customer_deposit || 0),
    customer_vip_balance: Number(r.customer_vip_balance || 0),
    groups,
    discount_amount: Number(r.discount_amount || 0),
    discount_type: r.discount_type === 'PERCENT' ? 'PERCENT' : 'VND',
    use_deposit: Boolean(r.use_deposit),
    status: (r.status || 'dang_thuc_hien') as BillData['status'],
    created_at: r.created_at || new Date().toISOString(),
    updated_at: r.updated_at || r.created_at || new Date().toISOString(),
    last_service_added_at: r.last_service_added_at || undefined,
    estimated_end_time: r.estimated_end_time || undefined,
    created_by: r.created_by || 'Lễ tân',
    note: r.note || undefined,
    refund_amount: r.refund_amount != null ? Number(r.refund_amount) : undefined,
    refund_reason: r.refund_reason || undefined,
    refunded_at: r.refunded_at || undefined,
    is_deleted: Boolean(r.is_deleted),
    deleted_reason: r.deleted_reason || undefined,
    voucher_code: r.voucher_code || undefined,
    discount_voucher: r.discount_voucher != null ? Number(r.discount_voucher) : undefined,
    bill_dieu_chinh_cho_id: r.bill_dieu_chinh_cho_id || undefined,
    thanh_toan_luc: r.thanh_toan_luc || undefined,
    images,
    image_note: r.image_note || undefined,
    payments,
    cash_amount: payments ? sumBy('tien_mat') : undefined,
    transfer_amount: payments ? sumBy('chuyen_khoan') : undefined,
    assigned_staff_ids: assignedStaffIds,
  }
}

function payloadToColumns(b: BillPayload) {
  return {
    customer_name: b.customer_name || 'Khách vãng lai',
    customer_phone: b.customer_phone || '',
    customer_deposit: Math.round(b.customer_deposit || 0),
    customer_vip_balance: Math.round(b.customer_vip_balance || 0),
    groups_json: JSON.stringify(b.groups || []),
    discount_amount: b.discount_amount || 0,
    discount_type: b.discount_type || 'VND',
    use_deposit: b.use_deposit ? 1 : 0,
    status: b.status,
    created_at: b.created_at,
    updated_at: b.updated_at || new Date().toISOString(),
    last_service_added_at: b.last_service_added_at || null,
    estimated_end_time: b.estimated_end_time || null,
    created_by: b.created_by || 'Lễ tân',
    note: b.note || null,
    refund_amount: b.refund_amount ?? null,
    refund_reason: b.refund_reason || null,
    refunded_at: b.refunded_at || null,
    is_deleted: b.is_deleted ? 1 : 0,
    deleted_reason: b.deleted_reason || null,
    voucher_code: b.voucher_code || null,
    discount_voucher: b.discount_voucher ?? null,
    // null = client không gửi payments → giữ nguyên giá trị đã lưu
    payments_json: b.payments ? JSON.stringify(b.payments) : null,
    image_note: b.image_note || null,
    bill_dieu_chinh_cho_id: b.bill_dieu_chinh_cho_id || null,
    assigned_staff_ids_json: b.assigned_staff_ids ? JSON.stringify(b.assigned_staff_ids) : null,
  }
}

/** Tóm tắt bill để ghi lịch sử thay đổi */
function auditSnapshot(cols: AuditCols): Record<string, unknown> {
  const groups = parseJsonArray<{ items?: { so_luong?: number; gia_thuc_thu?: number }[] }>(cols.groups_json)
  return {
    status: cols.status,
    customer_name: cols.customer_name,
    customer_phone: cols.customer_phone,
    tong_tien_dich_vu: tongTienDichVu(groups),
    so_dich_vu: groups.reduce((s, g) => s + (g.items || []).length, 0),
    discount_amount: cols.discount_amount,
    discount_type: cols.discount_type,
    voucher_code: cols.voucher_code,
    is_deleted: Boolean(cols.is_deleted),
    deleted_reason: cols.deleted_reason,
    refund_amount: cols.refund_amount,
    refund_reason: cols.refund_reason,
    note: cols.note,
    image_note: cols.image_note,
  }
}

function diffSnapshots(oldSnap: Record<string, unknown>, newSnap: Record<string, unknown>) {
  const before: Record<string, unknown> = {}
  const after: Record<string, unknown> = {}
  for (const key of Object.keys(newSnap)) {
    if (JSON.stringify(oldSnap[key] ?? null) !== JSON.stringify(newSnap[key] ?? null)) {
      before[key] = oldSnap[key] ?? null
      after[key] = newSnap[key] ?? null
    }
  }
  return Object.keys(after).length > 0 ? { before, after } : null
}

/** Ảnh đã upload (đường dẫn /uploads hoặc http) mà bill_hinh_anh chưa có → thêm vào. Không xóa ảnh ở đây. */
async function addMissingImages(db: Database, billId: string, images: string[] | null | undefined) {
  const uploaded = (images || []).filter(
    (img) => img && !img.startsWith('data:') && !img.includes('mock') && !img.includes('placeholder')
  )
  if (uploaded.length === 0) return
  const existing = await db.all<{ storage_path: string }[]>('SELECT storage_path FROM bill_hinh_anh WHERE bill_id = ?', [billId])
  const existingPaths = new Set(existing.map((e) => e.storage_path))
  let thuTu = existing.length
  for (const img of uploaded) {
    if (existingPaths.has(img) || thuTu >= 3) continue
    await db.run('INSERT INTO bill_hinh_anh (id, bill_id, storage_path, thu_tu, created_at) VALUES (?, ?, ?, ?, ?)', [
      crypto.randomUUID(),
      billId,
      img,
      thuTu++,
      new Date().toISOString(),
    ])
  }
}

function readSessionUser(request: Request): { id?: string; ho_ten?: string; vai_tro?: string } | null {
  const match = (request.headers.get('cookie') || '').match(/(?:^|;\s*)ths_current_user=([^;]+)/)
  if (!match) return null
  try {
    return JSON.parse(decodeURIComponent(match[1]))
  } catch {
    return null
  }
}

class BillRejectedError extends Error {
  constructor(message: string, public readonly httpStatus: number) {
    super(message)
  }
}

export const GET = withLogging('/api/bills', 'GET_BILLS', async () => {
  const db = await getDb()
  // Trả cả bill đã xóa mềm — trang Bill có "Thùng rác" để khôi phục; các trang khác tự lọc is_deleted
  const rows = await db.all<BillRow[]>('SELECT * FROM bills ORDER BY created_at DESC')
  const imgRows = await db.all<{ bill_id: string; storage_path: string }[]>(
    'SELECT bill_id, storage_path FROM bill_hinh_anh ORDER BY thu_tu ASC, created_at ASC'
  )

  const imagesByBill = new Map<string, string[]>()
  for (const img of imgRows) {
    const list = imagesByBill.get(img.bill_id) || []
    list.push(img.storage_path)
    imagesByBill.set(img.bill_id, list)
  }

  return NextResponse.json(rows.map((r) => rowToBill(r, imagesByBill.get(r.id) || parseJsonArray<string>(r.images_json))))
})

export const POST = withLogging('/api/bills', 'UPDATE_BILLS', async (requestId, request: Request) => {
  const body: unknown = await request.json()
  const parsed = z.array(billPayloadSchema).safeParse(Array.isArray(body) ? body : [body])
  if (!parsed.success) {
    return NextResponse.json({ error: 'Dữ liệu hóa đơn không hợp lệ', issues: parsed.error.issues }, { status: 400 })
  }
  const newBills = parsed.data

  try {
    await withTransaction(async (db) => {
      for (const b of newBills) {
        const cols = payloadToColumns(b)
        const existing = await db.get<BillRow>('SELECT * FROM bills WHERE id = ?', [b.id])

        // Bill thuộc kỳ đã chốt sổ không được thêm / sửa
        const lock = await checkServerRecordLock(existing?.created_at || b.created_at)
        if (lock.isLocked) {
          throw new BillRejectedError(
            lock.lockMessage || `Hóa đơn ${b.id} thuộc kỳ đã chốt sổ, không được phép chỉnh sửa hoặc xóa.`,
            403
          )
        }

        // Bill đã thanh toán và bill điều chỉnh hoàn tiền đều bất biến về tiền đối với nhân viên thường
        if (existing && (existing.status === 'da_thanh_toan' || existing.status === 'da_hoan_tien')) {
          const existingCols: Record<string, unknown> = { ...existing }
          const newCols: Record<string, unknown> = { ...cols }
          const changed: string[] = IMMUTABLE_PAID_FIELDS.filter(
            (k) => String(existingCols[k] ?? '') !== String(newCols[k] ?? '')
          )
          if (groupsMoneyFingerprint(existing.groups_json) !== groupsMoneyFingerprint(cols.groups_json)) {
            changed.push('dịch vụ / hoa hồng')
          }
          const statusAllowed = ['da_thanh_toan', 'da_hoan_tien', 'da_huy'].includes(cols.status)
          if (changed.length > 0 || !statusAllowed) {
            const user = readSessionUser(request)
            const isOwnerOrAdmin = user?.vai_tro === 'chu_tiem'
            if (!isOwnerOrAdmin) {
              throw new BillRejectedError(
                `Hóa đơn ${b.id} đã thanh toán, chỉ Quản trị viên / Chủ tiệm mới có quyền chỉnh sửa (${changed.join(', ') || 'trạng thái'}). Muốn hoàn tiền hãy dùng nút "Hoàn tiền".`,
                409
              )
            }
          }
        }

        // Kiểm tra ca làm việc khi thanh toán tiền mặt & Gán ca_id
        let assignedCaId = existing?.ca_id || b.ca_id || null
        if (b.status === 'da_thanh_toan') {
          const openCa = await db.get<any>('SELECT * FROM ca_lam_viec WHERE trang_thai = \'dang_mo\' LIMIT 1')
          const hasCash = (b.payments || []).some((p) => p.phuong_thuc === 'tien_mat' && p.so_tien > 0) || (b.customer_deposit > 0 && !b.payments?.length)
          
          if (hasCash && !openCa && !assignedCaId) {
            throw new BillRejectedError('Chưa có ca làm việc nào đang mở. Vui lòng mở ca trước khi thu tiền mặt!', 409)
          }

          if (openCa && !assignedCaId) {
            assignedCaId = openCa.id
          }
        }

        await db.run(
          `INSERT INTO bills (
            id, customer_name, customer_phone, customer_deposit, customer_vip_balance,
            groups_json, discount_amount, discount_type, use_deposit, status,
            created_at, updated_at, last_service_added_at, estimated_end_time, created_by,
            note, refund_amount, refund_reason, refunded_at, is_deleted,
            deleted_reason, voucher_code, discount_voucher, payments_json, image_note,
            bill_dieu_chinh_cho_id, thanh_toan_luc, ca_id, assigned_staff_ids_json
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            customer_name = excluded.customer_name,
            customer_phone = excluded.customer_phone,
            customer_deposit = excluded.customer_deposit,
            customer_vip_balance = excluded.customer_vip_balance,
            groups_json = excluded.groups_json,
            discount_amount = excluded.discount_amount,
            discount_type = excluded.discount_type,
            use_deposit = excluded.use_deposit,
            status = excluded.status,
            updated_at = excluded.updated_at,
            last_service_added_at = excluded.last_service_added_at,
            estimated_end_time = excluded.estimated_end_time,
            note = excluded.note,
            refund_amount = excluded.refund_amount,
            refund_reason = excluded.refund_reason,
            refunded_at = excluded.refunded_at,
            is_deleted = excluded.is_deleted,
            deleted_reason = excluded.deleted_reason,
            voucher_code = excluded.voucher_code,
            discount_voucher = excluded.discount_voucher,
            payments_json = COALESCE(excluded.payments_json, bills.payments_json),
            image_note = excluded.image_note,
            bill_dieu_chinh_cho_id = excluded.bill_dieu_chinh_cho_id,
            thanh_toan_luc = excluded.thanh_toan_luc,
            ca_id = COALESCE(bills.ca_id, excluded.ca_id),
            assigned_staff_ids_json = excluded.assigned_staff_ids_json`,
          [
            b.id, cols.customer_name, cols.customer_phone, cols.customer_deposit, cols.customer_vip_balance,
            cols.groups_json, cols.discount_amount, cols.discount_type, cols.use_deposit, cols.status,
            cols.created_at, cols.updated_at, cols.last_service_added_at, cols.estimated_end_time, cols.created_by,
            cols.note, cols.refund_amount, cols.refund_reason, cols.refunded_at, cols.is_deleted,
            cols.deleted_reason, cols.voucher_code, cols.discount_voucher, cols.payments_json, cols.image_note,
            cols.bill_dieu_chinh_cho_id,
            thanhToanLuc(existing, cols.status),
            assignedCaId,
            cols.assigned_staff_ids_json,
          ]
        )

        await addMissingImages(db, b.id, b.images)
        await syncBillImagesJson(db, b.id)

        // Lịch sử thay đổi (hiển thị ở nút "Lịch sử" trên trang Bill)
        const newSnap = auditSnapshot(cols)
        if (!existing) {
          await ghiNhatKyThayDoi(db, { ban_ghi_id: b.id, hanh_dong: 'INSERT', du_lieu_cu: null, du_lieu_moi: newSnap, request })
        } else {
          const oldCols = payloadToColumnsFromRow(existing)
          const diff = diffSnapshots(auditSnapshot(oldCols), newSnap)
          if (diff) {
            await ghiNhatKyThayDoi(db, {
              ban_ghi_id: b.id,
              hanh_dong: !existing.is_deleted && cols.is_deleted ? 'DELETE' : 'UPDATE',
              du_lieu_cu: diff.before,
              du_lieu_moi: diff.after,
              request,
            })
          }
        }
      }
    })
  } catch (err: unknown) {
    if (err instanceof BillRejectedError) {
      return NextResponse.json({ error: err.message }, { status: err.httpStatus })
    }
    throw err
  }

  return NextResponse.json({ success: true, saved: newBills.length })
})

const PAID_STATUSES = ['da_thanh_toan', 'da_hoan_tien']

/**
 * Thời điểm thanh toán do server quyết định, client không ghi đè được:
 * - đã có → giữ nguyên
 * - bill cũ đã thanh toán nhưng chưa có → lấy updated_at cũ (không kéo bill cũ sang ca hiện tại)
 * - vừa chuyển sang đã thanh toán → bây giờ
 */
function thanhToanLuc(existing: BillRow | undefined, newStatus: string): string | null {
  if (existing?.thanh_toan_luc) return existing.thanh_toan_luc
  if (existing && PAID_STATUSES.includes(existing.status || '')) return existing.updated_at || existing.created_at
  return PAID_STATUSES.includes(newStatus) ? new Date().toISOString() : null
}

function payloadToColumnsFromRow(r: BillRow): AuditCols {
  return {
    status: r.status || '',
    customer_name: r.customer_name || '',
    customer_phone: r.customer_phone || '',
    groups_json: r.groups_json || '[]',
    discount_amount: Number(r.discount_amount || 0),
    discount_type: r.discount_type || 'VND',
    voucher_code: r.voucher_code,
    is_deleted: Number(r.is_deleted || 0),
    deleted_reason: r.deleted_reason,
    refund_amount: r.refund_amount,
    refund_reason: r.refund_reason,
    note: r.note,
    image_note: r.image_note,
  }
}
