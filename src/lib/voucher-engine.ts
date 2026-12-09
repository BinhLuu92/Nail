export interface VoucherInput {
  ma: string
  gia_tri: number
  loai_giam_gia: 'phan_tram' | 'vnd'
  ngay_het_han?: string | null
  don_toi_thieu?: number | null
  so_lan_toi_da?: number | null
  so_lan_da_dung?: number | null
}

export interface VoucherResult {
  valid: boolean
  discount: number // VND integer, single Math.round()
  error?: string
}

export function applyVoucher(voucher: VoucherInput, tongBill: number): VoucherResult {
  if (tongBill <= 0) {
    return { valid: false, discount: 0, error: 'Tổng bill phải lớn hơn 0' }
  }

  // 1. Check expiration date
  if (voucher.ngay_het_han) {
    const expireTime = new Date(voucher.ngay_het_han).getTime()
    const nowTime = Date.now()
    if (!isNaN(expireTime) && expireTime < nowTime) {
      return { valid: false, discount: 0, error: 'Voucher đã hết hạn sử dụng' }
    }
  }

  // 2. Check usage limit
  const maxUses = voucher.so_lan_toi_da ?? 1
  const usedCount = voucher.so_lan_da_dung ?? 0
  if (usedCount >= maxUses) {
    return { valid: false, discount: 0, error: 'Voucher đã hết lượt sử dụng' }
  }

  // 3. Check minimum bill amount
  const minBill = voucher.don_toi_thieu ?? 0
  if (tongBill < minBill) {
    return {
      valid: false,
      discount: 0,
      error: `Đơn hàng tối thiểu để dùng voucher này là ${minBill.toLocaleString('vi-VN')} đ`,
    }
  }

  // 4. Calculate discount with single Math.round() at the end
  let calculatedDiscount = 0
  if (voucher.loai_giam_gia === 'phan_tram') {
    calculatedDiscount = Math.round((tongBill * voucher.gia_tri) / 100)
  } else {
    calculatedDiscount = Math.round(voucher.gia_tri)
  }

  // Discount capped at total bill amount (no negative final total)
  const finalDiscount = Math.min(calculatedDiscount, tongBill)

  return {
    valid: true,
    discount: finalDiscount,
  }
}
