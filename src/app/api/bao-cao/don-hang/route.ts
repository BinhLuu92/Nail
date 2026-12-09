import { withLogging } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { getDb } from '@/lib/db'
import { baoCaoDonHangQuerySchema } from '@/lib/schemas'
import { isRevenueBill, tinhDoanhThuBill, tinhGiamGiaBill, tongTienDichVu } from '@/lib/bill-revenue'
import { getStaffShortName, getStaffDisplayName } from '@/lib/format-utils'

export interface DonHangItem {
  bill_id: string
  khach_hang_ten: string | null
  khach_hang_sdt: string | null
  thoi_gian_mo: string
  thoi_gian_dong: string | null
  trang_thai: string
  tong_bill: number
  giam_gia: number
  dich_vu: string[]
  nhan_vien: string[]
  so_anh: number
  thanh_toan: {
    phuong_thuc: string
    so_tien: number
  }[]
}

export interface BaoCaoDonHangResponse {
  tong_don: number
  tong_doanh_thu: number
  tong_anh: number
  don_thieu_anh: number
  page: number
  per_page: number
  total_pages: number
  don_hang: DonHangItem[]
}

interface RawBillDong {
  ten_dich_vu?: string
  so_luong?: number
  gia_thuc_thu?: number
  gia_niem_yet?: number
  so_tien?: number
}

interface RawBillNhom {
  nhan_vien_id?: string
  tong_phu?: number
  items?: RawBillDong[]
  bill_dong?: RawBillDong[]
  line_items?: RawBillDong[]
}

interface RawPayment {
  phuong_thuc?: string
  so_tien?: number
}

interface RawBillData {
  id: string
  trang_thai?: string
  status?: string
  thoi_gian_dong?: string
  created_at?: string
  updated_at?: string
  customer_name?: string
  customer_phone?: string
  khach_hang?: { ho_ten: string | null; sdt?: string | null } | null
  discount_amount?: number
  bill_nhom?: RawBillNhom[]
  groups_json?: string | RawBillNhom[]
  payments?: RawPayment[]
  payments_json?: string | RawPayment[]
  images_json?: unknown
  discount_type?: string
  discount_voucher?: number | null
  refund_amount?: number | null
  bill_dieu_chinh_cho_id?: string | null
}

export const GET = withLogging('/api/bao-cao/don-hang', 'GET_BAO_CAO_DON_HANG', async (requestId, request: Request) => {
  const url = new URL(request.url)
  const todayStr = new Date().toISOString().split('T')[0]

  const queryParams = {
    tu_ngay: url.searchParams.get('tu_ngay') || todayStr,
    den_ngay: url.searchParams.get('den_ngay') || todayStr,
    nhan_vien_id: url.searchParams.get('nhan_vien_id') || undefined,
    trang_thai: url.searchParams.get('trang_thai') || undefined,
    search: url.searchParams.get('search') || undefined,
    page: url.searchParams.get('page') || '1',
    per_page: url.searchParams.get('per_page') || '20',
  }

  const parsed = baoCaoDonHangQuerySchema.safeParse(queryParams)
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 })
  }

  const { tu_ngay, den_ngay, nhan_vien_id: filterNhanVienId, trang_thai: filterTrangThai, search: filterSearch, page, per_page } = parsed.data
  const startDay = tu_ngay || todayStr
  const endDay = den_ngay || todayStr

  // 1. Staff Map
  const staffMap: Record<string, string> = {}
  try {
    const db = await getDb()
    const staffRows = await db.all<{ id: string; ho_ten: string; ten_hien_thi?: string | null }[]>('SELECT id, ho_ten, ten_hien_thi FROM nhan_vien')
    staffRows?.forEach((s) => {
      staffMap[s.id] = getStaffDisplayName(s)
    })
  } catch {}

  // 2. Fetch Raw Bills
  let rawBills: RawBillData[] = []

  {
    try {
      const db = await getDb()
      const sqliteBills = await db.all<Record<string, unknown>[]>(
        `SELECT * FROM bills 
         WHERE is_deleted = 0 
           AND (
             (substr(datetime(created_at, '+7 hours'), 1, 10) >= ? AND substr(datetime(created_at, '+7 hours'), 1, 10) <= ?)
             OR (substr(created_at, 1, 10) >= ? AND substr(created_at, 1, 10) <= ?)
           ) 
         ORDER BY created_at DESC`,
        [startDay, endDay, startDay, endDay]
      )
      if (sqliteBills && sqliteBills.length > 0) {
        rawBills = sqliteBills.map((b) => {
          let groups: RawBillNhom[] = []
          try {
            groups = typeof b.groups_json === 'string' ? JSON.parse(b.groups_json as string) : (b.groups_json as RawBillNhom[]) || []
          } catch {}

          let payments: RawPayment[] = []
          try {
            payments = typeof b.payments_json === 'string' ? JSON.parse(b.payments_json as string) : (b.payments_json as RawPayment[]) || []
          } catch {}

          return {
            id: String(b.id),
            trang_thai: String(b.status || 'da_thanh_toan'),
            status: String(b.status || 'da_thanh_toan'),
            created_at: String(b.created_at || new Date().toISOString()),
            thoi_gian_dong: String(b.updated_at || b.created_at || new Date().toISOString()),
            customer_name: String(b.customer_name || 'Khách lẻ'),
            customer_phone: String(b.customer_phone || ''),
            khach_hang: { ho_ten: String(b.customer_name || 'Khách lẻ'), sdt: String(b.customer_phone || '') },
            discount_amount: Number(b.discount_amount || 0),
            discount_type: String(b.discount_type || 'VND'),
            discount_voucher: b.discount_voucher != null ? Number(b.discount_voucher) : null,
            refund_amount: b.refund_amount != null ? Number(b.refund_amount) : null,
            bill_dieu_chinh_cho_id: b.bill_dieu_chinh_cho_id ? String(b.bill_dieu_chinh_cho_id) : null,
            bill_nhom: groups.map((g) => ({
              nhan_vien_id: g.nhan_vien_id,
              tong_phu: g.tong_phu,
              items: g.items || g.line_items || g.bill_dong || [],
              bill_dong: g.items || g.line_items || g.bill_dong || [],
            })),
            payments,
            images_json: b.images_json,
          }
        })
      }
    } catch (err) {
      console.error('Error fetching SQLite bills for order report:', err)
    }
  }

  // 3. Count image count per bill (`so_anh`)
  const billIds = rawBills.map((b) => String(b.id))
  const imageCountMap: Record<string, number> = {}

  if (billIds.length > 0) {
    try {
      const db = await getDb()
      // Đếm theo từng lô để không vượt giới hạn số tham số của SQLite
      for (let i = 0; i < billIds.length; i += 500) {
        const chunk = billIds.slice(i, i + 500)
        const counts = await db.all<{ bill_id: string; so_anh: number }[]>(
          `SELECT bill_id, COUNT(*) AS so_anh FROM bill_hinh_anh WHERE bill_id IN (${chunk.map(() => '?').join(',')}) GROUP BY bill_id`,
          chunk
        )
        for (const c of counts) {
          imageCountMap[String(c.bill_id)] = Number(c.so_anh)
        }
      }
    } catch {}

    for (const b of rawBills) {
      const bId = String(b.id)
      if (!imageCountMap[bId] && b.images_json) {
        try {
          const imgs: unknown = typeof b.images_json === 'string' ? JSON.parse(b.images_json) : b.images_json
          if (Array.isArray(imgs) && imgs.length > 0) {
            imageCountMap[bId] = imgs.length
          }
        } catch {}
      }
    }
  }

  // 4. Process and Filter Bills
  const filteredDonHang: DonHangItem[] = []
  let totalRevenue = 0
  let totalPhotos = 0
  let missingPhotoCount = 0

  const searchKey = filterSearch ? filterSearch.trim().toLowerCase() : ''

  for (const bill of rawBills) {
    const billId = String(bill.id)
    const status = String(bill.trang_thai || bill.status || 'da_thanh_toan')

    // Lọc đơn BẮT BUỘC theo NGÀY TẠO ĐƠN (theo múi giờ Việt Nam Asia/Ho_Chi_Minh)
    const createdAtStr = bill.created_at || ''
    let billCreatedDate = ''
    try {
      const d = new Date(createdAtStr)
      if (!isNaN(d.getTime())) {
        billCreatedDate = d.toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' })
      }
    } catch {}
    if (!billCreatedDate) {
      billCreatedDate = createdAtStr.slice(0, 10)
    }

    if (billCreatedDate < startDay || billCreatedDate > endDay) {
      continue
    }

    // Filter by Status if provided
    if (filterTrangThai && filterTrangThai !== 'all' && status !== filterTrangThai) {
      continue
    }

    const customerName = bill.khach_hang?.ho_ten || bill.customer_name || 'Khách lẻ'
    const customerPhone = bill.khach_hang?.sdt || bill.customer_phone || ''

    // Filter by Search Key (name, phone, bill ID)
    if (searchKey) {
      const matchId = billId.toLowerCase().includes(searchKey)
      const matchName = customerName.toLowerCase().includes(searchKey)
      const matchPhone = customerPhone.toLowerCase().includes(searchKey)
      if (!matchId && !matchName && !matchPhone) {
        continue
      }
    }

    const groups = bill.bill_nhom || []
    let billTotalAmount = 0
    const servicesList: string[] = []
    const staffInBillSet = new Set<string>()

    for (const g of groups) {
      if (g.nhan_vien_id) staffInBillSet.add(g.nhan_vien_id)
      const dongs = g.items || g.bill_dong || g.line_items || []
      let groupSum = 0
      for (const d of dongs) {
        if (d.ten_dich_vu && !servicesList.includes(d.ten_dich_vu)) {
          servicesList.push(d.ten_dich_vu)
        }
        const qty = Number(d.so_luong || 1)
        const price = Number(d.gia_thuc_thu ?? d.gia_niem_yet ?? d.so_tien ?? 0)
        groupSum += qty * price
      }
      if (groupSum === 0 && g.tong_phu) {
        groupSum = Number(g.tong_phu)
      }
      billTotalAmount += groupSum
    }

    // Cùng công thức với mọi báo cáo: giảm % / VND, voucher, bill điều chỉnh hoàn tiền (số âm)
    const revenueBill = {
      id: billId,
      status,
      groups: groups.map((g) => ({ items: g.items || g.bill_dong || g.line_items || [] })),
      discount_type: bill.discount_type,
      discount_amount: bill.discount_amount,
      discount_voucher: bill.discount_voucher,
      refund_amount: bill.refund_amount,
      bill_dieu_chinh_cho_id: bill.bill_dieu_chinh_cho_id,
    }
    billTotalAmount = tinhDoanhThuBill(revenueBill)
    const tinhVaoDoanhThu = isRevenueBill(revenueBill)

    // Filter by Staff ID if provided
    if (filterNhanVienId && filterNhanVienId !== 'all' && !staffInBillSet.has(filterNhanVienId)) {
      continue
    }

    const staffNames: string[] = []
    for (const sid of staffInBillSet) {
      if (staffMap[sid]) {
        staffNames.push(staffMap[sid])
      } else {
        // Fallback trích xuất từ ten_nhom nếu có
        const matchingGroup = groups.find((g) => g.nhan_vien_id === sid)
        let extracted = ''
        if (matchingGroup?.ten_nhom && typeof matchingGroup.ten_nhom === 'string') {
          extracted = matchingGroup.ten_nhom.replace(/^Phân vùng:\s*/i, '').split('-')[0].trim()
        }
        staffNames.push(extracted || 'KTV')
      }
    }
    const photoCount = imageCountMap[billId] || 0

    // Thiếu ảnh: chỉ xét bill đã thanh toán thật (không tính nháp / bill điều chỉnh)
    if (photoCount === 0 && status === 'da_thanh_toan' && !bill.bill_dieu_chinh_cho_id) {
      missingPhotoCount += 1
    }

    // Chỉ bill đã thanh toán / điều chỉnh mới vào doanh thu (không cộng nháp, bill hủy)
    if (tinhVaoDoanhThu) totalRevenue += billTotalAmount
    totalPhotos += photoCount

    const rawPayments = bill.payments || []
    const formattedPayments = rawPayments.map((p) => ({
      phuong_thuc: String(p.phuong_thuc || 'tien_mat'),
      so_tien: Math.round(Number(p.so_tien || 0)),
    }))

    filteredDonHang.push({
      bill_id: billId,
      khach_hang_ten: customerName,
      khach_hang_sdt: customerPhone,
      thoi_gian_mo: bill.created_at || new Date().toISOString(),
      thoi_gian_dong: bill.thoi_gian_dong || bill.updated_at || null,
      trang_thai: status,
      tong_bill: Math.round(billTotalAmount),
      // Giảm giá thực tế của bill (đã quy % ra tiền) + voucher
      giam_gia: revenueBill.bill_dieu_chinh_cho_id
        ? 0
        : tinhGiamGiaBill(tongTienDichVu(revenueBill.groups), revenueBill.discount_type, revenueBill.discount_amount) +
          Number(revenueBill.discount_voucher || 0),
      dich_vu: servicesList,
      nhan_vien: staffNames.length > 0 ? staffNames : ['Không gán KTV'],
      so_anh: photoCount,
      thanh_toan: formattedPayments.length > 0 ? formattedPayments : [{ phuong_thuc: 'tien_mat', so_tien: Math.round(billTotalAmount) }],
    })
  }

  // 5. Pagination
  const totalBills = filteredDonHang.length
  const totalPages = Math.ceil(totalBills / per_page) || 1
  const startIndex = (page - 1) * per_page
  const paginatedDonHang = filteredDonHang.slice(startIndex, startIndex + per_page)

  const response: BaoCaoDonHangResponse = {
    tong_don: totalBills,
    tong_doanh_thu: totalRevenue,
    tong_anh: totalPhotos,
    don_thieu_anh: missingPhotoCount,
    page,
    per_page,
    total_pages: totalPages,
    don_hang: paginatedDonHang,
  }

  return NextResponse.json(response)
})
