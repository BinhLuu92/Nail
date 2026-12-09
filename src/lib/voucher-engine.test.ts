import { describe, it, expect } from 'vitest'
import { applyVoucher, VoucherInput } from './voucher-engine'

describe('Voucher Engine Unit Tests', () => {
  it('#1: Voucher VND 50.000 trên bill 200.000 -> Giảm 50.000', () => {
    const voucher: VoucherInput = {
      ma: 'VND50K',
      gia_tri: 50000,
      loai_giam_gia: 'vnd',
    }
    const result = applyVoucher(voucher, 200000)
    expect(result.valid).toBe(true)
    expect(result.discount).toBe(50000)
  })

  it('#2: Voucher 10% trên bill 350.000 -> Giảm 35.000', () => {
    const voucher: VoucherInput = {
      ma: 'PCT10',
      gia_tri: 10,
      loai_giam_gia: 'phan_tram',
    }
    const result = applyVoucher(voucher, 350000)
    expect(result.valid).toBe(true)
    expect(result.discount).toBe(35000)
  })

  it('#3: Voucher 50% trên bill 99.999 (lẻ) -> Giảm 50.000 (Math.round)', () => {
    const voucher: VoucherInput = {
      ma: 'HALF',
      gia_tri: 50,
      loai_giam_gia: 'phan_tram',
    }
    const result = applyVoucher(voucher, 99999)
    expect(result.valid).toBe(true)
    // 99999 * 0.5 = 49999.5 -> rounded to 50000
    expect(result.discount).toBe(50000)
  })

  it('#4: Voucher VND 500.000 trên bill 200.000 -> Giảm tối đa 200.000', () => {
    const voucher: VoucherInput = {
      ma: 'BIG500K',
      gia_tri: 500000,
      loai_giam_gia: 'vnd',
    }
    const result = applyVoucher(voucher, 200000)
    expect(result.valid).toBe(true)
    expect(result.discount).toBe(200000)
  })

  it('#5: Voucher hết hạn hôm qua -> valid: false', () => {
    const yesterday = new Date(Date.now() - 86400000).toISOString()
    const voucher: VoucherInput = {
      ma: 'EXPIRED',
      gia_tri: 50000,
      loai_giam_gia: 'vnd',
      ngay_het_han: yesterday,
    }
    const result = applyVoucher(voucher, 200000)
    expect(result.valid).toBe(false)
    expect(result.error).toContain('hết hạn')
  })

  it('#6: Voucher đã dùng hết so_lan_toi_da -> valid: false', () => {
    const voucher: VoucherInput = {
      ma: 'USEDUP',
      gia_tri: 20,
      loai_giam_gia: 'phan_tram',
      so_lan_toi_da: 5,
      so_lan_da_dung: 5,
    }
    const result = applyVoucher(voucher, 200000)
    expect(result.valid).toBe(false)
    expect(result.error).toContain('hết lượt')
  })

  it('#7: Bill 100.000 < don_toi_thieu 200.000 -> valid: false', () => {
    const voucher: VoucherInput = {
      ma: 'MIN200K',
      gia_tri: 30000,
      loai_giam_gia: 'vnd',
      don_toi_thieu: 200000,
    }
    const result = applyVoucher(voucher, 100000)
    expect(result.valid).toBe(false)
    expect(result.error).toContain('tối thiểu')
  })

  it('#8: Voucher chưa hết hạn, còn lượt, bill đủ -> valid: true', () => {
    const tomorrow = new Date(Date.now() + 86400000).toISOString()
    const voucher: VoucherInput = {
      ma: 'VALID_ONE',
      gia_tri: 15,
      loai_giam_gia: 'phan_tram',
      ngay_het_han: tomorrow,
      don_toi_thieu: 100000,
      so_lan_toi_da: 10,
      so_lan_da_dung: 2,
    }
    const result = applyVoucher(voucher, 200000)
    expect(result.valid).toBe(true)
    expect(result.discount).toBe(30000) // 15% of 200,000
  })
})
