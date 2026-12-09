import { withLogging } from '@/lib/logger'
import { NextResponse } from 'next/server'
import { getDb } from '@/lib/db'

export interface GalleryImageItem {
  id: string
  bill_id: string
  url: string
  customer_name: string
  customer_phone: string
  staff_names: string
  staff_ids: string[]
  services: string[]
  bill_total: number
  created_at: string
  ghi_chu?: string | null
}

export interface MissingPhotoBillItem {
  bill_id: string
  customer_name: string
  customer_phone: string
  staff_names: string
  services: string[]
  bill_total: number
  created_at: string
}

export const GET = withLogging('/api/gallery', 'GET_GALLERY_IMAGES', async (requestId, request: Request) => {
  const url = new URL(request.url)
  const timeRange = url.searchParams.get('time_range') || 'today'
  const tuNgay = url.searchParams.get('tu_ngay')
  const denNgay = url.searchParams.get('den_ngay')
  const filterNhanVienId = url.searchParams.get('nhan_vien_id')
  const searchQuery = (url.searchParams.get('q') || '').trim().toLowerCase()
  const filterType = url.searchParams.get('filter_type') || 'all' // 'all' | 'has_images' | 'missing_images'

  const db = await getDb()

  // 1. Fetch Staff Dictionary
  const staffMap: Record<string, string> = {}
  try {
    const staffRows = await db.all<{ id: string; ho_ten: string }[]>('SELECT id, ho_ten FROM nhan_vien')
    staffRows?.forEach((s) => {
      staffMap[s.id] = s.ho_ten
    })
  } catch {}

  // 2. Fetch Active Bills (non-deleted, not cancelled)
  const allBills = await db.all<any[]>(
    `SELECT * FROM bills 
     WHERE is_deleted = 0 
       AND status != 'da_huy'
     ORDER BY created_at DESC`
  )

  const now = new Date()

  // 3. Filter Bills by Time Range
  const filteredBills = allBills.filter((bill) => {
    const billDateStr = bill.created_at || bill.updated_at
    if (!billDateStr) return true
    const bDate = new Date(billDateStr)
    if (isNaN(bDate.getTime())) return true

    if (timeRange === 'today') {
      return (
        bDate.getFullYear() === now.getFullYear() &&
        bDate.getMonth() === now.getMonth() &&
        bDate.getDate() === now.getDate()
      )
    } else if (timeRange === 'week') {
      const startOfWeek = new Date(now)
      const day = startOfWeek.getDay() || 7 // Thứ 2 = 1, CN = 7
      startOfWeek.setDate(now.getDate() - day + 1)
      startOfWeek.setHours(0, 0, 0, 0)
      return bDate >= startOfWeek
    } else if (timeRange === 'month') {
      return (
        bDate.getFullYear() === now.getFullYear() &&
        bDate.getMonth() === now.getMonth()
      )
    } else if (timeRange === 'year') {
      return bDate.getFullYear() === now.getFullYear()
    } else if (timeRange === 'custom' && tuNgay && denNgay) {
      const dTu = new Date(`${tuNgay}T00:00:00`)
      const dDen = new Date(`${denNgay}T23:59:59`)
      return bDate >= dTu && bDate <= dDen
    }
    return true // 'all'
  })

  // 4. Fetch Images from table `bill_hinh_anh`
  const allImages = await db.all<any[]>(
    'SELECT id, bill_id, nhan_vien_id, storage_path, thu_tu, ghi_chu, created_at FROM bill_hinh_anh ORDER BY thu_tu ASC, created_at ASC'
  )

  const billImagesMap: Record<string, any[]> = {}
  for (const img of allImages) {
    if (!billImagesMap[img.bill_id]) billImagesMap[img.bill_id] = []
    billImagesMap[img.bill_id].push(img)
  }

  // 5. Build Gallery Items & Missing Bills
  const galleryItems: GalleryImageItem[] = []
  const missingBills: MissingPhotoBillItem[] = []

  let totalRevenueInPeriod = 0

  for (const bill of filteredBills) {
    const bId = String(bill.id)
    const customerName = bill.customer_name || 'Khách vãng lai'
    const customerPhone = bill.customer_phone || ''
    const billCreatedAt = bill.created_at || new Date().toISOString()

    // Parse Groups and Services
    let groups: any[] = []
    try {
      groups = typeof bill.groups_json === 'string' ? JSON.parse(bill.groups_json) : bill.groups_json || []
    } catch {}

    const staffIdsSet = new Set<string>()
    const servicesList: string[] = []
    let billTotal = 0

    for (const g of groups) {
      if (g.nhan_vien_id) staffIdsSet.add(g.nhan_vien_id)
      const items = g.items || g.bill_dong || g.line_items || []
      for (const it of items) {
        if (it.ten_dich_vu && !servicesList.includes(it.ten_dich_vu)) {
          servicesList.push(it.ten_dich_vu)
        }
        const qty = Number(it.so_luong || 1)
        const price = Number(it.gia_thuc_thu ?? it.gia_niem_yet ?? it.so_tien ?? 0)
        billTotal += qty * price
      }
    }

    if (bill.discount_amount && Number(bill.discount_amount) > 0) {
      billTotal = Math.max(0, billTotal - Number(bill.discount_amount))
    }

    totalRevenueInPeriod += billTotal

    const staffIds = Array.from(staffIdsSet)
    const staffNames = staffIds.map((sid) => staffMap[sid] || sid).join(', ') || 'Chưa phân công'

    // Get images for this bill
    let imgs = billImagesMap[bId] || []
    // Fallback: If no records in bill_hinh_anh, check images_json in bill
    if (imgs.length === 0 && bill.images_json) {
      try {
        const arr = typeof bill.images_json === 'string' ? JSON.parse(bill.images_json) : bill.images_json
        if (Array.isArray(arr) && arr.length > 0) {
          imgs = arr.map((url: string, idx: number) => ({
            id: `legacy-${bId}-${idx}`,
            bill_id: bId,
            storage_path: url,
            thu_tu: idx,
            created_at: billCreatedAt,
          }))
        }
      } catch {}
    }

    // Check if missing photo (cho bill đã thanh toán hoặc đang làm)
    if (imgs.length === 0) {
      missingBills.push({
        bill_id: bId,
        customer_name: customerName,
        customer_phone: customerPhone,
        staff_names: staffNames,
        services: servicesList,
        bill_total: billTotal,
        created_at: billCreatedAt,
      })
    } else {
      for (const img of imgs) {
        galleryItems.push({
          id: String(img.id),
          bill_id: bId,
          url: String(img.storage_path),
          customer_name: customerName,
          customer_phone: customerPhone,
          staff_names: staffNames,
          staff_ids: staffIds,
          services: servicesList,
          bill_total: billTotal,
          created_at: img.created_at || billCreatedAt,
          ghi_chu: img.ghi_chu,
        })
      }
    }
  }

  // 6. Apply Filter by Staff and Search Query
  let filteredItems = galleryItems
  if (filterNhanVienId && filterNhanVienId !== 'all') {
    filteredItems = filteredItems.filter((item) => item.staff_ids.includes(filterNhanVienId))
  }

  if (searchQuery) {
    filteredItems = filteredItems.filter((item) => {
      const matchCust = item.customer_name.toLowerCase().includes(searchQuery)
      const matchPhone = item.customer_phone.toLowerCase().includes(searchQuery)
      const matchBill = item.bill_id.toLowerCase().includes(searchQuery)
      const matchStaff = item.staff_names.toLowerCase().includes(searchQuery)
      const matchService = item.services.some((s) => s.toLowerCase().includes(searchQuery))
      const matchNote = (item.ghi_chu || '').toLowerCase().includes(searchQuery)
      return matchCust || matchPhone || matchBill || matchStaff || matchService || matchNote
    })
  }

  let filteredMissingBills = missingBills
  if (filterNhanVienId && filterNhanVienId !== 'all') {
    filteredMissingBills = filteredMissingBills.filter((b) => {
      const staffRows = b.staff_names.toLowerCase()
      const targetName = (staffMap[filterNhanVienId] || '').toLowerCase()
      return targetName && staffRows.includes(targetName)
    })
  }

  if (searchQuery) {
    filteredMissingBills = filteredMissingBills.filter((b) => {
      const matchCust = b.customer_name.toLowerCase().includes(searchQuery)
      const matchPhone = b.customer_phone.toLowerCase().includes(searchQuery)
      const matchBill = b.bill_id.toLowerCase().includes(searchQuery)
      const matchStaff = b.staff_names.toLowerCase().includes(searchQuery)
      const matchService = b.services.some((s) => s.toLowerCase().includes(searchQuery))
      return matchCust || matchPhone || matchBill || matchStaff || matchService
    })
  }

  // 7. Calculate KPI Statistics
  const totalBills = filteredBills.length
  const totalWithPhotos = totalBills - missingBills.length
  const totalMissingPhotos = missingBills.length
  const photoComplianceRate = totalBills > 0 ? Math.round((totalWithPhotos / totalBills) * 100) : 100

  return NextResponse.json({
    kpi: {
      tong_anh: galleryItems.length,
      tong_bill: totalBills,
      bill_co_anh: totalWithPhotos,
      bill_thieu_anh: totalMissingPhotos,
      ty_le_dat_chuan: photoComplianceRate,
      tong_doanh_thu: totalRevenueInPeriod,
    },
    images: filteredItems,
    missing_bills: filteredMissingBills,
    staff_list: Object.entries(staffMap).map(([id, ho_ten]) => ({ id, ho_ten })),
  })
})

