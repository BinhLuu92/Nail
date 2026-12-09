import { withLogging } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { thongKeAnhQuerySchema } from '@/lib/schemas'
import { getDb } from '@/lib/db'

export interface BillImageItem {
  id: string
  public_url: string
  thu_tu: number
}

export interface BillReviewItem {
  bill_id: string
  khach_hang_ten: string | null
  nhan_vien_ten: string
  tong_bill: number
  thoi_gian_dong: string
  dich_vu: string[]
  hinh_anh: BillImageItem[]
  ghi_chu_anh: string | null
}

export interface KhachHangGroupItem {
  khach_hang_ten: string
  so_don: number
  doanh_thu: number
  bills: BillReviewItem[]
}

export interface NhanVienGroupItem {
  nhan_vien_id: string
  ten: string
  so_don: number
  doanh_thu: number
  bills: BillReviewItem[]
}

export interface ThongKeAnhResponseData {
  ngay: string
  tong_doanh_thu: number
  tong_don: number
  tong_anh: number
  don_thieu_anh: number
  theo_khach_hang: KhachHangGroupItem[]
  theo_nhan_vien?: NhanVienGroupItem[]
  don_chua_co_anh: {
    bill_id: string
    khach_hang_ten: string | null
    tong_bill: number
    nhan_vien_ten: string
    thoi_gian_dong: string
  }[]
}

export interface RawBillDong {
  ten_dich_vu?: string
  so_luong?: number
  gia_thuc_thu?: number
  gia_niem_yet?: number
  so_tien?: number
}

export interface RawBillNhom {
  nhan_vien_id?: string
  tong_phu?: number
  items?: RawBillDong[]
  bill_dong?: RawBillDong[]
  line_items?: RawBillDong[]
}

export interface RawBillData {
  id: string
  trang_thai?: string
  thoi_gian_dong?: string
  created_at?: string
  updated_at?: string
  customer_name?: string
  khach_hang?: { ho_ten: string | null } | null
  discount_amount?: number
  bill_nhom?: RawBillNhom[]
  images_json?: unknown
}


export const GET = withLogging('/api/thong-ke-anh', 'GET_THONG_KE_ANH', async (requestId, request: Request) => {
  const url = new URL(request.url)
  const queryParams = {
    ngay: url.searchParams.get('ngay') || new Date().toISOString().split('T')[0],
    nhan_vien_id: url.searchParams.get('nhan_vien_id') || undefined,
  }

  const parsed = thongKeAnhQuerySchema.safeParse(queryParams)
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 })
  }

  const { ngay, nhan_vien_id: filterNhanVienId } = parsed.data

  // 1. Fetch staff dictionary map
  const staffMap: Record<string, string> = {}
  try {
    const db = await getDb()
    const staffRows = await db.all<{ id: string; ho_ten: string }[]>('SELECT id, ho_ten FROM nhan_vien')
    staffRows?.forEach((s) => {
      staffMap[s.id] = s.ho_ten
    })
  } catch {}

  // 2. Fetch Paid Bills for the requested date (`ngay`) FIRST
  let rawBills: RawBillData[] = []

  {
    try {
      const db = await getDb()
      const sqliteBills = await db.all<Record<string, unknown>[]>(
        `SELECT * FROM bills 
         WHERE is_deleted = 0 
           AND status = 'da_thanh_toan' 
           AND (substr(created_at, 1, 10) = ? OR substr(updated_at, 1, 10) = ?)` ,
        [ngay, ngay]
      )
      if (sqliteBills && sqliteBills.length > 0) {
        rawBills = sqliteBills.map((b) => {
          let groups: RawBillNhom[] = []
          try {
            groups = typeof b.groups_json === 'string' ? JSON.parse(b.groups_json as string) : (b.groups_json as RawBillNhom[]) || []
          } catch {}

          return {
            id: String(b.id),
            trang_thai: String(b.status || 'da_thanh_toan'),
            created_at: String(b.created_at || new Date().toISOString()),
            thoi_gian_dong: String(b.updated_at || b.created_at || new Date().toISOString()),
            customer_name: String(b.customer_name || 'Khách lẻ'),
            khach_hang: { ho_ten: String(b.customer_name || 'Khách lẻ') },
            discount_amount: Number(b.discount_amount || 0),
            bill_nhom: groups.map((g) => ({
              nhan_vien_id: g.nhan_vien_id,
              tong_phu: g.tong_phu,
              items: g.items || g.line_items || g.bill_dong || [],
              bill_dong: g.items || g.line_items || g.bill_dong || [],
            })),
            images_json: b.images_json,
          }
        })
      }
    } catch (err) {
      console.error('Error fetching SQLite bills for thong-ke-anh:', err)
    }
  }

  // Extract bill IDs to filter images query
  const billIds = rawBills.map((b) => String(b.id))

  // 3. Fetch images ONLY for the bills on this day
  const billImagesMap: Record<string, BillImageItem[]> = {}
  const seenPaths: Record<string, Set<string>> = {}

  if (billIds.length > 0) {
    try {
      const db = await getDb()
      const placeholders = billIds.map(() => '?').join(',')
      const sqliteImgs = await db.all<Record<string, unknown>[]>(
        `SELECT id, bill_id, storage_path, thu_tu FROM bill_hinh_anh WHERE bill_id IN (${placeholders}) ORDER BY thu_tu ASC`,
        billIds
      )
      if (sqliteImgs && sqliteImgs.length > 0) {
        for (const img of sqliteImgs) {
          const bId = String(img.bill_id)
          if (!billImagesMap[bId]) billImagesMap[bId] = []
          if (billImagesMap[bId].length >= 3) continue

          const path = String(img.storage_path || '')
          if (!path) continue
          if (!seenPaths[bId]) seenPaths[bId] = new Set()
          if (seenPaths[bId].has(path)) continue
          seenPaths[bId].add(path)

          billImagesMap[bId].push({
            id: String(img.id),
            public_url: path,
            thu_tu: Number(img.thu_tu || 0),
          })
        }
      }
    } catch {}

    for (const b of rawBills) {
      const bId = String(b.id)
      if ((!billImagesMap[bId] || billImagesMap[bId].length === 0) && b.images_json) {
        try {
          const arr: unknown = typeof b.images_json === 'string' ? JSON.parse(b.images_json) : b.images_json
          if (Array.isArray(arr)) {
            billImagesMap[bId] = arr.map((url: string, idx: number) => ({
              id: `img_${bId}_${idx}`,
              public_url: String(url),
              thu_tu: idx,
            }))
          }
        } catch {}
      }
    }
  }

  // Process & Group by Customer & Staff
  const khachHangGroupMap: Record<string, KhachHangGroupItem> = {}
  const staffGroupMap: Record<string, NhanVienGroupItem> = {}
  let totalRevenue = 0
  let totalBillsCount = 0
  let totalPhotosCount = 0
  let missingPhotoBillsCount = 0
  const missingPhotoBillsList: {
    bill_id: string
    khach_hang_ten: string | null
    tong_bill: number
    nhan_vien_ten: string
    thoi_gian_dong: string
  }[] = []

  for (const bill of rawBills) {
    const billId = String(bill.id)
    const customerName = bill.khach_hang?.ho_ten || bill.customer_name || 'Khách lẻ'
    const thoiGianDong = bill.thoi_gian_dong || bill.updated_at || bill.created_at || new Date().toISOString()

    const images = billImagesMap[billId] || []
    totalPhotosCount += images.length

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

    if (bill.discount_amount && Number(bill.discount_amount) > 0) {
      billTotalAmount = Math.max(0, billTotalAmount - Number(bill.discount_amount))
    }

    // Filter by staff if nhan_vien_id filter param is set
    if (filterNhanVienId && filterNhanVienId !== 'all') {
      if (!staffInBillSet.has(filterNhanVienId)) {
        continue
      }
    }

    totalRevenue += billTotalAmount
    totalBillsCount += 1

    const staffNames = Array.from(staffInBillSet)
      .map((sid) => staffMap[sid] || 'KTV Chưa rõ')
      .join(', ') || 'KTV Chưa rõ'

    if (images.length === 0) {
      missingPhotoBillsCount += 1
      missingPhotoBillsList.push({
        bill_id: billId,
        khach_hang_ten: customerName,
        tong_bill: billTotalAmount,
        nhan_vien_ten: staffNames,
        thoi_gian_dong: thoiGianDong,
      })
    }

    const billItem: BillReviewItem = {
      bill_id: billId,
      khach_hang_ten: customerName,
      nhan_vien_ten: staffNames,
      tong_bill: billTotalAmount,
      thoi_gian_dong: thoiGianDong,
      dich_vu: servicesList,
      hinh_anh: images,
      ghi_chu_anh: null,
    }

    // Group by Customer
    if (!khachHangGroupMap[customerName]) {
      khachHangGroupMap[customerName] = {
        khach_hang_ten: customerName,
        so_don: 0,
        doanh_thu: 0,
        bills: [],
      }
    }
    khachHangGroupMap[customerName].so_don += 1
    khachHangGroupMap[customerName].doanh_thu += billTotalAmount
    khachHangGroupMap[customerName].bills.push(billItem)

    // Group by Staff (for fallback/backward compat)
    for (const sid of Array.from(staffInBillSet)) {
      if (!staffGroupMap[sid]) {
        staffGroupMap[sid] = {
          nhan_vien_id: sid,
          ten: staffMap[sid] || 'Nhân viên ' + sid,
          so_don: 0,
          doanh_thu: 0,
          bills: [],
        }
      }
      staffGroupMap[sid].so_don += 1
      staffGroupMap[sid].doanh_thu += billTotalAmount
      staffGroupMap[sid].bills.push(billItem)
    }
  }

  const sortedKhachHangGroups = Object.values(khachHangGroupMap).sort((a, b) => b.doanh_thu - a.doanh_thu)
  const sortedStaffGroups = Object.values(staffGroupMap).sort((a, b) => b.doanh_thu - a.doanh_thu)

  const response: ThongKeAnhResponseData = {
    ngay,
    tong_doanh_thu: totalRevenue,
    tong_don: totalBillsCount,
    tong_anh: totalPhotosCount,
    don_thieu_anh: missingPhotoBillsCount,
    theo_khach_hang: sortedKhachHangGroups,
    theo_nhan_vien: sortedStaffGroups,
    don_chua_co_anh: missingPhotoBillsList,
  }

  return NextResponse.json(response)
})

