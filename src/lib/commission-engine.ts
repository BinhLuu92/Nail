/**
 * THS-050: Engine tính hoa hồng KTV (Pure Function)
 * Đáp ứng đầy đủ các quy tắc snapshot, thứ tự ưu tiên tỷ lệ, giảm giá phân bổ, và ghi đè KTV.
 */

export interface LineItemForCommission {
  id: string
  dich_vu_id: string
  ten_dich_vu: string
  nv_ghi_de_id?: string | null
  so_luong: number
  gia_thuc_thu: number // VND integer
  ty_le_hh_dich_vu?: number | null // Dich vu level rate
}

export interface GroupForCommission {
  id: string
  nhan_vien_id: string
  nhom_dich_vu_id: string
  tong_phu_sau_giam: number // VND integer after discount allocation
  ty_le_hh_nhan_vien: number // Nhan vien default rate
  ty_le_hh_rieng_matrix?: number | null // Nv_dich_vu override matrix rate
  line_items: LineItemForCommission[]
}

export interface CommissionCalculationResult {
  group_nhan_vien_id: string
  total_commission_group_staff: number // VND integer
  override_commissions: {
    nhan_vien_id: string
    commission_amount: number
    dich_vu_name: string
  }[]
  effective_rate: number
}

export function tinhHoaHong(
  group: GroupForCommission
): CommissionCalculationResult {
  // Determine primary rate based on priority order:
  // 1. Matrix override (nv_dich_vu.ty_le_hh_rieng)
  // 2. Staff default (nhan_vien.ty_le_hh_mac_dinh)
  const baseRate =
    group.ty_le_hh_rieng_matrix !== null && group.ty_le_hh_rieng_matrix !== undefined
      ? group.ty_le_hh_rieng_matrix
      : group.ty_le_hh_nhan_vien

  const groupTotalSub = group.line_items.reduce(
    (acc, item) => acc + item.so_luong * item.gia_thuc_thu,
    0
  )

  // Calculate discount ratio for line items
  const discountRatio =
    groupTotalSub > 0 ? group.tong_phu_sau_giam / groupTotalSub : 0

  let totalGroupStaffCommission = 0
  const overrideCommissions: {
    nhan_vien_id: string
    commission_amount: number
    dich_vu_name: string
  }[] = []

  group.line_items.forEach((item) => {
    const itemSubtotal = item.so_luong * item.gia_thuc_thu
    if (itemSubtotal <= 0) return // Warranty / Free 0 VND -> 0 commission

    const itemSubtotalAfterDiscount = itemSubtotal * discountRatio

    // Rate priority for this line item:
    // 1. Item level rate override (if provided)
    // 2. Base group rate
    const itemRate =
      item.ty_le_hh_dich_vu !== null && item.ty_le_hh_dich_vu !== undefined
        ? item.ty_le_hh_dich_vu
        : baseRate

    const commissionAmount = Math.round(itemSubtotalAfterDiscount * itemRate)

    if (item.nv_ghi_de_id && item.nv_ghi_de_id !== group.nhan_vien_id) {
      // Allocated to override staff
      overrideCommissions.push({
        nhan_vien_id: item.nv_ghi_de_id,
        commission_amount: commissionAmount,
        dich_vu_name: item.ten_dich_vu,
      })
    } else {
      // Allocated to primary group staff
      totalGroupStaffCommission += commissionAmount
    }
  })

  return {
    group_nhan_vien_id: group.nhan_vien_id,
    total_commission_group_staff: totalGroupStaffCommission,
    override_commissions: overrideCommissions,
    effective_rate: baseRate,
  }
}
