export interface SalesReportLineItemInput {
  id?: string
  dich_vu_id?: string
  ten_dich_vu?: string
  nhom_dich_vu_id?: string
  nhom_dich_vu_ten?: string
  so_luong?: number
  gia_niem_yet?: number
  gia_thuc_thu?: number
  giam_gia_phan_tram?: number
  completed_at?: string
}

export interface SalesReportGroupInput {
  nhan_vien_id?: string
  ten_nhom?: string
  tong_phu?: number
  giam_gia_phan_bo?: number
  hoa_hong?: number
  ty_le_hh_snapshot?: number | null
  tip?: number
  completed_at?: string
  items?: SalesReportLineItemInput[]
}

export interface SalesReportBillInput {
  id: string
  created_at: string
  updated_at?: string
  groups_json: string | SalesReportGroupInput[]
}

export interface SalesReportStaffInput {
  id: string
  ho_ten: string
  ten_hien_thi?: string | null
  bac_tho?: string | null
  dang_lam_viec?: boolean | number | null
}

export interface SalesDetailRow {
  bill_id: string
  nhan_vien_id: string
  nhan_vien_ten: string
  thoi_gian_dong: string
  thoi_gian_hoan_thanh: string
  ten_nhom_snapshot: string
  dich_vu_tom_tat: string
  so_luong_dv: number
  doanh_thu_truoc_giam: number
  giam_gia: number
  giam_gia_dich_vu: number
  giam_gia_bill: number
  doanh_thu_sau_giam: number
  /** Alias tương thích ngược (= doanh_thu_sau_giam) */
  tong_phu: number
  hoa_hong: number
  ty_le_hh_snapshot: number | null
  tip: number
}

export interface StaffSalesSummaryRow {
  nhan_vien_id: string
  nhan_vien_ten: string
  bac_tho: string
  dang_lam_viec: boolean
  so_bill: number
  so_luot_dich_vu: number
  doanh_thu_truoc_giam: number
  giam_gia: number
  doanh_thu_sau_giam: number
  hoa_hong: number
  tip: number
  tong_thuc_nhan: number
}

export interface ServiceSalesSummaryRow {
  dich_vu_key: string
  dich_vu_id: string
  ten_dich_vu: string
  nhom_dich_vu_ten: string
  so_bill: number
  so_luot: number
  tong_so_luong: number
  doanh_thu_truoc_giam: number
  giam_gia: number
  doanh_thu_sau_giam: number
  hoa_hong: number
}

export interface SalesReportSummary {
  thang: string
  nhan_vien_id: string | null
  tong_doanh_thu_truoc_giam: number
  tong_giam_gia: number
  tong_doanh_thu_sau_giam: number
  /** Alias tương thích ngược (= tong_doanh_thu_sau_giam) */
  tong_doanh_thu: number
  tong_hoa_hong: number
  tong_tip: number
  so_bill: number
  chi_tiet: SalesDetailRow[]
  danh_sach_nhan_vien: StaffSalesSummaryRow[]
  theo_dich_vu: ServiceSalesSummaryRow[]
}

const VN_OFFSET_MS = 7 * 60 * 60 * 1000

/** Trả về mốc UTC [startIso, endIso) ứng với tháng YYYY-MM theo giờ Việt Nam (UTC+7) */
export function getVietnamMonthRange(monthStr: string): { startIso: string; endIso: string } {
  const [year, month] = monthStr.split('-').map(Number)
  const startUtcMs = Date.UTC(year, month - 1, 1, 0, 0, 0, 0) - VN_OFFSET_MS
  const endUtcMs = Date.UTC(year, month, 1, 0, 0, 0, 0) - VN_OFFSET_MS
  return {
    startIso: new Date(startUtcMs).toISOString(),
    endIso: new Date(endUtcMs).toISOString(),
  }
}

/** Phân bổ số nguyên theo tỷ trọng (largest remainder), giữ tổng sau phân bổ khớp tuyệt đối */
export function allocateIntegerByWeights(totalAmount: number, weights: number[]): number[] {
  if (weights.length === 0) return []
  if (totalAmount === 0) return weights.map(() => 0)

  const absWeights = weights.map((w) => Math.abs(w))
  const totalWeight = absWeights.reduce((sum, w) => sum + w, 0)
  if (totalWeight <= 0) {
    return weights.map((_, idx) => (idx === 0 ? totalAmount : 0))
  }

  const sign = totalAmount < 0 ? -1 : 1
  const absTotal = Math.abs(totalAmount)
  const raw = absWeights.map((w) => (absTotal * w) / totalWeight)
  const floors = raw.map((v) => Math.floor(v))
  let remainder = absTotal - floors.reduce((sum, v) => sum + v, 0)

  const order = raw
    .map((v, i) => ({ i, frac: v - Math.floor(v) }))
    .sort((a, b) => b.frac - a.frac)

  for (const { i } of order) {
    if (remainder <= 0) break
    floors[i] += 1
    remainder -= 1
  }

  return floors.map((v) => v * sign)
}

function cleanGroupLabel(tenNhom: string | undefined): string {
  return (tenNhom || '')
    .replace(/^Phân vùng:\s*/i, '')
    .replace(/^KTV:\s*/i, '')
    .trim()
}

function resolveStaffName(staff: SalesReportStaffInput | undefined, fallbackId: string): string {
  if (!staff) return fallbackId || 'Chưa phân công'
  const display = (staff.ten_hien_thi || '').trim()
  const full = (staff.ho_ten || '').trim()
  return full || display || fallbackId
}

export function buildSalesReport(params: {
  thang: string
  bills: SalesReportBillInput[]
  staffList: SalesReportStaffInput[]
  targetStaffId?: string
}): SalesReportSummary {
  const { thang, bills, staffList, targetStaffId } = params

  const staffMap = new Map<string, SalesReportStaffInput>()
  for (const s of staffList) {
    staffMap.set(s.id, s)
  }

  let tongTruocGiam = 0
  let tongGiamGia = 0
  let tongSauGiam = 0
  let tongHoaHong = 0
  let tongTip = 0
  const uniqueBills = new Set<string>()
  const chiTiet: SalesDetailRow[] = []

  const staffAccum = new Map<
    string,
    {
      nhan_vien_id: string
      nhan_vien_ten: string
      bac_tho: string
      dang_lam_viec: boolean
      billIds: Set<string>
      so_luot_dich_vu: number
      doanh_thu_truoc_giam: number
      giam_gia: number
      doanh_thu_sau_giam: number
      hoa_hong: number
      tip: number
    }
  >()

  // Khởi tạo sẵn nhân viên đang làm việc để Admin luôn thấy đầy đủ danh sách (kể cả 0đ) nếu xem toàn tiệm
  if (!targetStaffId) {
    for (const st of staffList) {
      if (st.dang_lam_viec === false || st.dang_lam_viec === 0) continue
      staffAccum.set(st.id, {
        nhan_vien_id: st.id,
        nhan_vien_ten: resolveStaffName(st, st.id),
        bac_tho: (st.bac_tho || 'Kỹ thuật viên').trim(),
        dang_lam_viec: true,
        billIds: new Set<string>(),
        so_luot_dich_vu: 0,
        doanh_thu_truoc_giam: 0,
        giam_gia: 0,
        doanh_thu_sau_giam: 0,
        hoa_hong: 0,
        tip: 0,
      })
    }
  }

  const serviceAccum = new Map<
    string,
    {
      dich_vu_key: string
      dich_vu_id: string
      ten_dich_vu: string
      nhom_dich_vu_ten: string
      billIds: Set<string>
      so_luot: number
      tong_so_luong: number
      doanh_thu_truoc_giam: number
      giam_gia: number
      doanh_thu_sau_giam: number
      hoa_hong: number
    }
  >()

  const getOrCreateStaffRow = (staffId: string) => {
    const existing = staffAccum.get(staffId)
    if (existing) return existing
    const st = staffMap.get(staffId)
    const created = {
      nhan_vien_id: staffId,
      nhan_vien_ten: resolveStaffName(st, staffId),
      bac_tho: (st?.bac_tho || 'Kỹ thuật viên').trim(),
      dang_lam_viec: st ? Boolean(st.dang_lam_viec ?? true) : false,
      billIds: new Set<string>(),
      so_luot_dich_vu: 0,
      doanh_thu_truoc_giam: 0,
      giam_gia: 0,
      doanh_thu_sau_giam: 0,
      hoa_hong: 0,
      tip: 0,
    }
    staffAccum.set(staffId, created)
    return created
  }

  for (const bill of bills) {
    let groups: SalesReportGroupInput[] = []
    if (Array.isArray(bill.groups_json)) {
      groups = bill.groups_json
    } else if (typeof bill.groups_json === 'string') {
      try {
        const raw: unknown = JSON.parse(bill.groups_json)
        groups = Array.isArray(raw) ? (raw as SalesReportGroupInput[]) : []
      } catch {
        groups = []
      }
    }

    for (const g of groups) {
      const staffId = g.nhan_vien_id || 'unknown'
      if (targetStaffId && staffId !== targetStaffId) continue

      const items = Array.isArray(g.items) ? g.items : []
      const staffObj = staffMap.get(staffId)
      const staffName = resolveStaffName(staffObj, staffId)

      // Tính doanh thu trước / sau giảm giá dịch vụ ở cấp item & group
      const itemMetrics = items.map((it) => {
        const qty = Number(it.so_luong ?? 1) || 0
        const thucThu = Number(it.gia_thuc_thu ?? 0) || 0
        const afterLine = Math.round(qty * thucThu)

        const niemYetRaw = Number(it.gia_niem_yet ?? 0) || 0
        // Chỉ xem là giảm giá dịch vụ nếu là giao dịch dương và giá niêm yết > giá thực thu
        const unitGross = afterLine >= 0 && niemYetRaw > thucThu ? niemYetRaw : thucThu
        const gross = Math.round(qty * unitGross)
        const lineDiscount = afterLine >= 0 ? Math.max(0, gross - afterLine) : 0

        return {
          item: it,
          qty,
          gross,
          afterLine,
          lineDiscount,
        }
      })

      const computedAfterLineSum = itemMetrics.reduce((s, m) => s + m.afterLine, 0)
      const groupAfterLine =
        items.length > 0 ? computedAfterLineSum : Number(g.tong_phu || 0)
      const groupGross =
        items.length > 0
          ? itemMetrics.reduce((s, m) => s + m.gross, 0)
          : groupAfterLine
      const groupLineDiscount = groupGross - groupAfterLine
      const groupBillDiscount = Number(g.giam_gia_phan_bo || 0)
      const groupTotalDiscount = groupLineDiscount + groupBillDiscount
      const groupNetAfterDiscount = groupAfterLine - groupBillDiscount
      const groupCommission = Number(g.hoa_hong || 0)
      const groupTip = Number(g.tip || 0)

      tongTruocGiam += groupGross
      tongGiamGia += groupTotalDiscount
      tongSauGiam += groupNetAfterDiscount
      tongHoaHong += groupCommission
      tongTip += groupTip
      uniqueBills.add(bill.id)

      const itemTimes = items
        .map((i) => i.completed_at)
        .filter((t): t is string => Boolean(t))
        .sort()
      const latestItemTime = itemTimes.length > 0 ? itemTimes[itemTimes.length - 1] : undefined
      const thoiGianHoanThanh = g.completed_at || latestItemTime || bill.updated_at || bill.created_at
      const soLuongDv = items.reduce((sum, it) => sum + (Number(it.so_luong ?? 1) || 0), 0) || 1
      const dichVuTomTat =
        items.length > 0
          ? items
              .map((it) => {
                const q = Number(it.so_luong ?? 1) || 1
                const name = (it.ten_dich_vu || 'Dịch vụ').trim()
                return q > 1 ? `${name} (×${q})` : name
              })
              .join(', ')
          : cleanGroupLabel(g.ten_nhom) || 'Dịch vụ'

      chiTiet.push({
        bill_id: bill.id,
        nhan_vien_id: staffId,
        nhan_vien_ten: staffName,
        thoi_gian_dong: bill.updated_at || bill.created_at,
        thoi_gian_hoan_thanh: thoiGianHoanThanh,
        ten_nhom_snapshot: g.ten_nhom || '',
        dich_vu_tom_tat: dichVuTomTat,
        so_luong_dv: soLuongDv,
        doanh_thu_truoc_giam: groupGross,
        giam_gia: groupTotalDiscount,
        giam_gia_dich_vu: groupLineDiscount,
        giam_gia_bill: groupBillDiscount,
        doanh_thu_sau_giam: groupNetAfterDiscount,
        tong_phu: groupNetAfterDiscount,
        hoa_hong: groupCommission,
        ty_le_hh_snapshot: g.ty_le_hh_snapshot ?? null,
        tip: groupTip,
      })

      // Cộng dồn theo nhân viên
      const stRow = getOrCreateStaffRow(staffId)
      stRow.billIds.add(bill.id)
      stRow.so_luot_dich_vu += items.length > 0 ? soLuongDv : 1
      stRow.doanh_thu_truoc_giam += groupGross
      stRow.giam_gia += groupTotalDiscount
      stRow.doanh_thu_sau_giam += groupNetAfterDiscount
      stRow.hoa_hong += groupCommission
      stRow.tip += groupTip

      // Phân bổ giảm giá cấp bill & hoa hồng xuống từng dịch vụ để tổng 2 view khớp tuyệt đối 100%
      if (items.length > 0) {
        const weights = itemMetrics.map((m) => m.afterLine)
        const billDiscAlloc = allocateIntegerByWeights(groupBillDiscount, weights)
        const commAlloc = allocateIntegerByWeights(groupCommission, weights)

        itemMetrics.forEach((m, idx) => {
          const itemName = (m.item.ten_dich_vu || 'Dịch vụ khác').trim()
          const itemGroupName =
            (m.item.nhom_dich_vu_ten || '').trim() || cleanGroupLabel(g.ten_nhom) || 'Dịch vụ'
          const itemId = (m.item.dich_vu_id || '').trim()
          const svcKey = itemId || itemName.toLowerCase()

          const itemBillDisc = billDiscAlloc[idx] || 0
          const itemTotalDisc = m.lineDiscount + itemBillDisc
          const itemNet = m.afterLine - itemBillDisc
          const itemComm = commAlloc[idx] || 0

          let svcRow = serviceAccum.get(svcKey)
          if (!svcRow) {
            svcRow = {
              dich_vu_key: svcKey,
              dich_vu_id: itemId,
              ten_dich_vu: itemName,
              nhom_dich_vu_ten: itemGroupName,
              billIds: new Set<string>(),
              so_luot: 0,
              tong_so_luong: 0,
              doanh_thu_truoc_giam: 0,
              giam_gia: 0,
              doanh_thu_sau_giam: 0,
              hoa_hong: 0,
            }
            serviceAccum.set(svcKey, svcRow)
          }

          svcRow.billIds.add(bill.id)
          svcRow.so_luot += 1
          svcRow.tong_so_luong += m.qty
          svcRow.doanh_thu_truoc_giam += m.gross
          svcRow.giam_gia += itemTotalDisc
          svcRow.doanh_thu_sau_giam += itemNet
          svcRow.hoa_hong += itemComm
        })
      } else {
        const fallbackName = cleanGroupLabel(g.ten_nhom) || 'Dịch vụ'
        const svcKey = `group:${fallbackName.toLowerCase()}`
        let svcRow = serviceAccum.get(svcKey)
        if (!svcRow) {
          svcRow = {
            dich_vu_key: svcKey,
            dich_vu_id: '',
            ten_dich_vu: fallbackName,
            nhom_dich_vu_ten: fallbackName,
            billIds: new Set<string>(),
            so_luot: 0,
            tong_so_luong: 0,
            doanh_thu_truoc_giam: 0,
            giam_gia: 0,
            doanh_thu_sau_giam: 0,
            hoa_hong: 0,
          }
          serviceAccum.set(svcKey, svcRow)
        }
        svcRow.billIds.add(bill.id)
        svcRow.so_luot += 1
        svcRow.tong_so_luong += 1
        svcRow.doanh_thu_truoc_giam += groupGross
        svcRow.giam_gia += groupTotalDiscount
        svcRow.doanh_thu_sau_giam += groupNetAfterDiscount
        svcRow.hoa_hong += groupCommission
      }
    }
  }

  const danh_sach_nhan_vien: StaffSalesSummaryRow[] = Array.from(staffAccum.values())
    .map((r) => ({
      nhan_vien_id: r.nhan_vien_id,
      nhan_vien_ten: r.nhan_vien_ten,
      bac_tho: r.bac_tho,
      dang_lam_viec: r.dang_lam_viec,
      so_bill: r.billIds.size,
      so_luot_dich_vu: r.so_luot_dich_vu,
      doanh_thu_truoc_giam: r.doanh_thu_truoc_giam,
      giam_gia: r.giam_gia,
      doanh_thu_sau_giam: r.doanh_thu_sau_giam,
      hoa_hong: r.hoa_hong,
      tip: r.tip,
      tong_thuc_nhan: r.hoa_hong + r.tip,
    }))
    .sort((a, b) => b.doanh_thu_sau_giam - a.doanh_thu_sau_giam || a.nhan_vien_ten.localeCompare(b.nhan_vien_ten, 'vi'))

  const theo_dich_vu: ServiceSalesSummaryRow[] = Array.from(serviceAccum.values())
    .map((r) => ({
      dich_vu_key: r.dich_vu_key,
      dich_vu_id: r.dich_vu_id,
      ten_dich_vu: r.ten_dich_vu,
      nhom_dich_vu_ten: r.nhom_dich_vu_ten,
      so_bill: r.billIds.size,
      so_luot: r.so_luot,
      tong_so_luong: r.tong_so_luong,
      doanh_thu_truoc_giam: r.doanh_thu_truoc_giam,
      giam_gia: r.giam_gia,
      doanh_thu_sau_giam: r.doanh_thu_sau_giam,
      hoa_hong: r.hoa_hong,
    }))
    .sort((a, b) => b.doanh_thu_sau_giam - a.doanh_thu_sau_giam || b.tong_so_luong - a.tong_so_luong)

  return {
    thang,
    nhan_vien_id: targetStaffId || null,
    tong_doanh_thu_truoc_giam: tongTruocGiam,
    tong_giam_gia: tongGiamGia,
    tong_doanh_thu_sau_giam: tongSauGiam,
    tong_doanh_thu: tongSauGiam,
    tong_hoa_hong: tongHoaHong,
    tong_tip: tongTip,
    so_bill: uniqueBills.size,
    chi_tiet: chiTiet,
    danh_sach_nhan_vien,
    theo_dich_vu,
  }
}
