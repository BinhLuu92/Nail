/**
 * Tính doanh thu của bill — dùng chung cho mọi báo cáo (dashboard, báo cáo, chốt sổ, cân đối, doanh số).
 *
 * Hoàn tiền (rule 10.2): tạo bill điều chỉnh có `bill_dieu_chinh_cho_id` = bill gốc, dòng dịch vụ mang giá âm.
 * Bill gốc giữ nguyên. Doanh thu kỳ = tổng doanh thu bill thường + tổng (âm) các bill điều chỉnh.
 *
 * Dữ liệu cũ (trước 03/10/2026): hoàn tiền ghi `refund_amount` trên bill gốc và tạo bill "{id}-REF"
 * không có liên kết → trừ `refund_amount` ở bill gốc, bỏ qua bill "-REF" để không trừ 2 lần.
 */

export interface RevenueItem {
  so_luong?: number
  gia_thuc_thu?: number
}

export interface RevenueGroup {
  nhan_vien_id?: string
  tong_phu?: number
  giam_gia_phan_bo?: number
  hoa_hong?: number
  ty_le_hh_snapshot?: number
  items?: RevenueItem[]
}

export interface RevenueBill {
  id: string
  status?: string
  is_deleted?: boolean | number | null
  groups: RevenueGroup[]
  discount_type?: string | null
  discount_amount?: number | null
  discount_voucher?: number | null
  refund_amount?: number | null
  bill_dieu_chinh_cho_id?: string | null
}

/** Trạng thái bill được tính vào doanh thu */
export const REVENUE_STATUSES = ['da_thanh_toan', 'da_hoan_tien'] as const

export function isRevenueBill(b: Pick<RevenueBill, 'status' | 'is_deleted'>): boolean {
  return !b.is_deleted && (REVENUE_STATUSES as readonly string[]).includes(b.status || '')
}

export function isAdjustmentBill(b: Pick<RevenueBill, 'bill_dieu_chinh_cho_id'>): boolean {
  return Boolean(b.bill_dieu_chinh_cho_id)
}

/** Tổng tiền dịch vụ trước giảm giá (số lượng × giá thực thu) */
export function tongTienDichVu(groups: RevenueGroup[]): number {
  return groups.reduce(
    (sum, g) => sum + (g.items || []).reduce((s, i) => s + (Number(i.so_luong) || 0) * (Number(i.gia_thuc_thu) || 0), 0),
    0
  )
}

/** Giảm giá cấp bill (VND hoặc %), làm tròn 1 lần */
export function tinhGiamGiaBill(subtotal: number, discountType: string | null | undefined, discountAmount: number | null | undefined): number {
  const amount = Number(discountAmount || 0)
  if (discountType === 'PERCENT' || discountType === 'percent') return Math.round((subtotal * amount) / 100)
  return amount
}

/** Doanh thu bill trước khi trừ hoàn tiền (bill thường) */
export function doanhThuGoc(b: RevenueBill): number {
  const subtotal = tongTienDichVu(b.groups)
  return Math.max(0, subtotal - tinhGiamGiaBill(subtotal, b.discount_type, b.discount_amount) - Number(b.discount_voucher || 0))
}

/** Doanh thu đóng góp vào kỳ của 1 bill (bill điều chỉnh trả số âm) */
export function tinhDoanhThuBill(b: RevenueBill): number {
  const subtotal = tongTienDichVu(b.groups)
  if (isAdjustmentBill(b)) return subtotal
  if (/-REF$/.test(b.id) && subtotal < 0) return 0 // bill hoàn tiền kiểu cũ, đã trừ qua refund_amount
  return doanhThuGoc(b) - Number(b.refund_amount || 0)
}

/** Tổng doanh thu các bill hợp lệ (đã thanh toán / điều chỉnh, chưa xóa) */
export function tongDoanhThu(bills: RevenueBill[]): number {
  return bills.filter(isRevenueBill).reduce((sum, b) => sum + tinhDoanhThuBill(b), 0)
}

/**
 * Chia số tiền hoàn cho các nhóm (KTV) theo tỷ lệ doanh thu sau giảm giá của nhóm.
 * Dùng phương pháp phần dư lớn nhất để tổng các phần đúng bằng số tiền hoàn.
 */
export function phanBoHoanTien(groups: RevenueGroup[], soTienHoan: number): number[] {
  const bases = groups.map((g) => {
    const tongPhu = typeof g.tong_phu === 'number' ? g.tong_phu : tongTienDichVu([g])
    return Math.max(0, tongPhu - Number(g.giam_gia_phan_bo || 0))
  })
  const total = bases.reduce((s, x) => s + x, 0)
  if (groups.length === 0) return []
  if (total <= 0) {
    // Không có cơ sở chia → dồn hết vào nhóm đầu
    return groups.map((_, i) => (i === 0 ? soTienHoan : 0))
  }

  const raw = bases.map((b) => (soTienHoan * b) / total)
  const floors = raw.map(Math.floor)
  let remainder = soTienHoan - floors.reduce((s, x) => s + x, 0)
  const order = raw.map((r, i) => ({ i, frac: r - Math.floor(r) })).sort((a, b) => b.frac - a.frac)
  for (const { i } of order) {
    if (remainder <= 0) break
    floors[i] += 1
    remainder -= 1
  }
  return floors
}

export interface ShiftWindow {
  id: string
  ton_dau: number
  mo_ca_luc: string
  dong_ca_luc?: string
}

export interface ShiftBill {
  status?: string
  is_deleted?: boolean | number | null
  thanh_toan_luc?: string
  updated_at?: string
  created_at?: string
  cash_amount?: number
  transfer_amount?: number
}

export interface ShiftVoucher {
  ca_id: string
  loai: 'thu' | 'chi'
  so_tien: number
}

/** Thời điểm tiền vào/ra của bill: lúc thanh toán (cũ: lúc cập nhật cuối) */
export function thoiDiemThanhToan(b: ShiftBill): string {
  return b.thanh_toan_luc || b.updated_at || b.created_at || ''
}

/**
 * Quỹ tiền mặt của 1 ca: tồn đầu + tiền mặt thu từ bill thanh toán TRONG ca (kể cả bill hoàn tiền, số âm)
 * + phiếu thu − phiếu chi của ca.
 */
export function tinhQuyCa<B extends ShiftBill>(shift: ShiftWindow, bills: B[], phieu: ShiftVoucher[], now: Date = new Date()) {
  const start = new Date(shift.mo_ca_luc).getTime()
  const end = shift.dong_ca_luc ? new Date(shift.dong_ca_luc).getTime() : now.getTime()
  const billsTrongCa = bills.filter((b) => {
    if (!isRevenueBill(b)) return false
    const t = new Date(thoiDiemThanhToan(b)).getTime()
    return t >= start && t <= end
  })
  const thuTienMat = billsTrongCa.reduce((s, b) => s + Number(b.cash_amount || 0), 0)
  const thuChuyenKhoan = billsTrongCa.reduce((s, b) => s + Number(b.transfer_amount || 0), 0)
  const phieuCa = phieu.filter((p) => p.ca_id === shift.id)
  const thuPhieu = phieuCa.filter((p) => p.loai === 'thu').reduce((s, p) => s + p.so_tien, 0)
  const chiPhieu = phieuCa.filter((p) => p.loai === 'chi').reduce((s, p) => s + p.so_tien, 0)
  return {
    billsTrongCa,
    thuTienMat,
    thuChuyenKhoan,
    thuPhieu,
    chiPhieu,
    tonLyThuyet: Number(shift.ton_dau || 0) + thuTienMat + thuPhieu - chiPhieu,
  }
}

/** Tỷ lệ hoa hồng snapshot của nhóm (ưu tiên ty_le_hh_snapshot, không thì suy từ hoa_hong / doanh thu nhóm) */
export function tyLeHoaHongNhom(g: RevenueGroup): number {
  if (typeof g.ty_le_hh_snapshot === 'number') return g.ty_le_hh_snapshot
  const tongPhu = typeof g.tong_phu === 'number' ? g.tong_phu : tongTienDichVu([g])
  const base = tongPhu - Number(g.giam_gia_phan_bo || 0)
  return base > 0 ? Number(g.hoa_hong || 0) / base : 0
}
