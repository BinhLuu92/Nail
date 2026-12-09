import { describe, it, expect } from 'vitest'
import {
  tinhDoanhThuBill,
  tongDoanhThu,
  phanBoHoanTien,
  tyLeHoaHongNhom,
  tinhGiamGiaBill,
  tinhQuyCa,
  type RevenueBill,
} from './bill-revenue'

const item = (gia: number, sl = 1) => ({ so_luong: sl, gia_thuc_thu: gia })

const paid = (id: string, extra: Partial<RevenueBill> = {}): RevenueBill => ({
  id,
  status: 'da_thanh_toan',
  groups: [{ nhan_vien_id: 'nv-1', items: [item(300000), item(100000, 2)] }],
  discount_type: 'VND',
  discount_amount: 0,
  ...extra,
})

describe('tinhDoanhThuBill', () => {
  it('bill thường = tổng dịch vụ − giảm giá − voucher', () => {
    expect(tinhDoanhThuBill(paid('B1', { discount_amount: 50000, discount_voucher: 20000 }))).toBe(430000)
  })

  it('giảm theo % làm tròn 1 lần', () => {
    expect(tinhGiamGiaBill(333333, 'PERCENT', 10)).toBe(33333)
    expect(tinhDoanhThuBill(paid('B1', { discount_type: 'PERCENT', discount_amount: 10 }))).toBe(450000)
  })

  it('không âm khi giảm giá lớn hơn tổng', () => {
    expect(tinhDoanhThuBill(paid('B1', { discount_amount: 900000 }))).toBe(0)
  })

  it('bill điều chỉnh hoàn tiền trả về số âm', () => {
    const adj: RevenueBill = {
      id: 'B1-HT1',
      status: 'da_hoan_tien',
      bill_dieu_chinh_cho_id: 'B1',
      groups: [{ items: [item(-150000)] }],
    }
    expect(tinhDoanhThuBill(adj)).toBe(-150000)
  })

  it('dữ liệu cũ: trừ refund_amount ở bill gốc, bỏ qua bill -REF', () => {
    const goc = paid('B9', { status: 'da_hoan_tien', refund_amount: 100000 })
    const ref: RevenueBill = { id: 'B9-REF', status: 'da_hoan_tien', groups: [{ items: [item(-100000)] }] }
    expect(tongDoanhThu([goc, ref])).toBe(400000)
  })
})

describe('tongDoanhThu', () => {
  it('bỏ bill nháp, bill đã hủy, bill đã xóa; cộng bill điều chỉnh', () => {
    const bills: RevenueBill[] = [
      paid('B1'),
      paid('B2', { status: 'dang_thuc_hien' }),
      paid('B3', { status: 'da_huy' }),
      paid('B4', { is_deleted: true }),
      { id: 'B1-HT1', status: 'da_hoan_tien', bill_dieu_chinh_cho_id: 'B1', groups: [{ items: [item(-100000)] }] },
    ]
    expect(tongDoanhThu(bills)).toBe(400000)
  })
})

describe('phanBoHoanTien', () => {
  it('chia theo tỷ lệ doanh thu nhóm và tổng đúng bằng số tiền hoàn', () => {
    const parts = phanBoHoanTien([{ tong_phu: 200000 }, { tong_phu: 100000 }], 100000)
    expect(parts).toEqual([66667, 33333])
    expect(parts.reduce((s, x) => s + x, 0)).toBe(100000)
  })

  it('tính theo doanh thu sau giảm giá phân bổ', () => {
    expect(phanBoHoanTien([{ tong_phu: 200000, giam_gia_phan_bo: 100000 }, { tong_phu: 100000 }], 50000)).toEqual([25000, 25000])
  })

  it('không có cơ sở chia thì dồn vào nhóm đầu', () => {
    expect(phanBoHoanTien([{ tong_phu: 0 }, { tong_phu: 0 }], 30000)).toEqual([30000, 0])
  })
})

describe('tinhQuyCa', () => {
  const shift = { id: 'ca-1', ton_dau: 500000, mo_ca_luc: '2026-10-03T01:00:00.000Z', dong_ca_luc: '2026-10-03T06:00:00.000Z' }

  it('chỉ tính bill thanh toán trong khung giờ ca, gồm cả bill hoàn tiền (âm)', () => {
    const q = tinhQuyCa(
      shift,
      [
        { status: 'da_thanh_toan', thanh_toan_luc: '2026-10-03T02:00:00.000Z', cash_amount: 300000, transfer_amount: 200000 },
        { status: 'da_thanh_toan', thanh_toan_luc: '2026-10-03T07:00:00.000Z', cash_amount: 999000 }, // ca sau
        { status: 'da_thanh_toan', thanh_toan_luc: '2026-10-02T23:00:00.000Z', cash_amount: 888000 }, // ca trước
        { status: 'da_hoan_tien', thanh_toan_luc: '2026-10-03T03:00:00.000Z', cash_amount: -100000 },
        { status: 'dang_thuc_hien', thanh_toan_luc: '2026-10-03T02:30:00.000Z', cash_amount: 50000 },
        { status: 'da_thanh_toan', is_deleted: true, thanh_toan_luc: '2026-10-03T02:30:00.000Z', cash_amount: 70000 },
      ],
      [
        { ca_id: 'ca-1', loai: 'thu', so_tien: 20000 },
        { ca_id: 'ca-1', loai: 'chi', so_tien: 50000 },
        { ca_id: 'ca-2', loai: 'chi', so_tien: 999999 },
      ]
    )
    expect(q.thuTienMat).toBe(200000)
    expect(q.thuChuyenKhoan).toBe(200000)
    expect(q.tonLyThuyet).toBe(500000 + 200000 + 20000 - 50000)
  })

  it('bill cũ chưa có thanh_toan_luc dùng updated_at', () => {
    const q = tinhQuyCa(shift, [{ status: 'da_thanh_toan', updated_at: '2026-10-03T04:00:00.000Z', cash_amount: 10000 }], [])
    expect(q.thuTienMat).toBe(10000)
  })
})

describe('tyLeHoaHongNhom', () => {
  it('ưu tiên snapshot', () => {
    expect(tyLeHoaHongNhom({ ty_le_hh_snapshot: 0.45, tong_phu: 100000, hoa_hong: 1 })).toBe(0.45)
  })
  it('suy ra từ hoa hồng / doanh thu khi thiếu snapshot', () => {
    expect(tyLeHoaHongNhom({ tong_phu: 200000, giam_gia_phan_bo: 0, hoa_hong: 20000 })).toBe(0.1)
  })
})
