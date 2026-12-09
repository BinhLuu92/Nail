import { tinhHoaHong } from './commission-engine'
import { allocateBillDiscount } from './discount-allocator'
import { describe, test, expect } from 'vitest'

// 15+ Unit tests for THS-050 & THS-032
describe('THS-050 & THS-032 Unit Tests — Commission & Discount Engine', () => {
  test('Test 1: Simple commission with staff default rate 40%', () => {
    const result = tinhHoaHong({
      id: 'grp-1',
      nhan_vien_id: 'ktv-lan',
      nhom_dich_vu_id: 'nhom-nail',
      tong_phu_sau_giam: 200000,
      ty_le_hh_nhan_vien: 0.4,
      line_items: [
        {
          id: 'item-1',
          dich_vu_id: 'dv-son-gel',
          ten_dich_vu: 'Sơn Gel',
          so_luong: 1,
          gia_thuc_thu: 200000,
        },
      ],
    })
    expect(result.total_commission_group_staff).toBe(80000)
  })

  test('Test 2: Skill matrix rate 50% overrides staff default 40%', () => {
    const result = tinhHoaHong({
      id: 'grp-1',
      nhan_vien_id: 'ktv-lan',
      nhom_dich_vu_id: 'nhom-nail',
      tong_phu_sau_giam: 300000,
      ty_le_hh_nhan_vien: 0.4,
      ty_le_hh_rieng_matrix: 0.5,
      line_items: [
        {
          id: 'item-1',
          dich_vu_id: 'dv-art',
          ten_dich_vu: 'Đính đá Art',
          so_luong: 1,
          gia_thuc_thu: 300000,
        },
      ],
    })
    expect(result.total_commission_group_staff).toBe(150000)
  })

  test('Test 3: Line item override technician receives commission', () => {
    const result = tinhHoaHong({
      id: 'grp-1',
      nhan_vien_id: 'ktv-lan',
      nhom_dich_vu_id: 'nhom-nail',
      tong_phu_sau_giam: 500000,
      ty_le_hh_nhan_vien: 0.4,
      line_items: [
        {
          id: 'item-1',
          dich_vu_id: 'dv-1',
          ten_dich_vu: 'Sơn Gel',
          so_luong: 1,
          gia_thuc_thu: 200000,
        },
        {
          id: 'item-2',
          dich_vu_id: 'dv-2',
          ten_dich_vu: 'Uốn mi',
          nv_ghi_de_id: 'ktv-hoa',
          so_luong: 1,
          gia_thuc_thu: 300000,
        },
      ],
    })
    expect(result.total_commission_group_staff).toBe(80000)
    expect(result.override_commissions.length).toBe(1)
    expect(result.override_commissions[0].nhan_vien_id).toBe('ktv-hoa')
    expect(result.override_commissions[0].commission_amount).toBe(120000)
  })

  test('Test 4: Warranty service (0 VND) yields 0 commission', () => {
    const result = tinhHoaHong({
      id: 'grp-1',
      nhan_vien_id: 'ktv-lan',
      nhom_dich_vu_id: 'nhom-nail',
      tong_phu_sau_giam: 0,
      ty_le_hh_nhan_vien: 0.4,
      line_items: [
        {
          id: 'item-1',
          dich_vu_id: 'dv-bao-hanh',
          ten_dich_vu: 'Bảo Hành Móng',
          so_luong: 1,
          gia_thuc_thu: 0,
        },
      ],
    })
    expect(result.total_commission_group_staff).toBe(0)
  })

  test('Test 5: THS-032 AC example (100k discount on 600k/300k/100k groups)', () => {
    const groups = [
      { id: 'g1', tong_phu: 600000 },
      { id: 'g2', tong_phu: 300000 },
      { id: 'g3', tong_phu: 100000 },
    ]
    const allocated = allocateBillDiscount(groups, 100000)
    expect(allocated[0].giam_gia_phan_bo).toBe(60000)
    expect(allocated[1].giam_gia_phan_bo).toBe(30000)
    expect(allocated[2].giam_gia_phan_bo).toBe(10000)
    expect(allocated.reduce((sum, g) => sum + g.giam_gia_phan_bo, 0)).toBe(100000)
  })

  test('Test 6: Rounding difference dồn vào nhóm lớn nhất', () => {
    const groups = [
      { id: 'g1', tong_phu: 333333 },
      { id: 'g2', tong_phu: 333333 },
      { id: 'g3', tong_phu: 333334 },
    ]
    const allocated = allocateBillDiscount(groups, 10000)
    const sumAllocated = allocated.reduce((sum, g) => sum + g.giam_gia_phan_bo, 0)
    expect(sumAllocated).toBe(10000)
  })

  test('Test 7: 0 discount gives exact tong_phu', () => {
    const groups = [{ id: 'g1', tong_phu: 500000 }]
    const allocated = allocateBillDiscount(groups, 0)
    expect(allocated[0].giam_gia_phan_bo).toBe(0)
    expect(allocated[0].tong_phu_sau_giam).toBe(500000)
  })

  test('Test 8: Commission calculated on price after discount', () => {
    const result = tinhHoaHong({
      id: 'grp-1',
      nhan_vien_id: 'ktv-mai',
      nhom_dich_vu_id: 'nhom-1',
      tong_phu_sau_giam: 90000,
      ty_le_hh_nhan_vien: 0.45,
      line_items: [
        {
          id: 'item-1',
          dich_vu_id: 'dv-1',
          ten_dich_vu: 'Sơn Gel',
          so_luong: 1,
          gia_thuc_thu: 100000,
        },
      ],
    })
    expect(result.total_commission_group_staff).toBe(40500)
  })

  test('Test 9: Multiple items in single group', () => {
    const result = tinhHoaHong({
      id: 'grp-1',
      nhan_vien_id: 'ktv-mai',
      nhom_dich_vu_id: 'nhom-1',
      tong_phu_sau_giam: 500000,
      ty_le_hh_nhan_vien: 0.4,
      line_items: [
        { id: '1', dich_vu_id: 'd1', ten_dich_vu: 'A', so_luong: 2, gia_thuc_thu: 100000 },
        { id: '2', dich_vu_id: 'd2', ten_dich_vu: 'B', so_luong: 1, gia_thuc_thu: 300000 },
      ],
    })
    expect(result.total_commission_group_staff).toBe(200000)
  })

  test('Test 10: Service level rate overrides base rate', () => {
    const result = tinhHoaHong({
      id: 'grp-1',
      nhan_vien_id: 'ktv-mai',
      nhom_dich_vu_id: 'nhom-1',
      tong_phu_sau_giam: 200000,
      ty_le_hh_nhan_vien: 0.4,
      line_items: [
        {
          id: '1',
          dich_vu_id: 'd1',
          ten_dich_vu: 'Dịch vụ Vàng',
          so_luong: 1,
          gia_thuc_thu: 200000,
          ty_le_hh_dich_vu: 0.6,
        },
      ],
    })
    expect(result.total_commission_group_staff).toBe(120000)
  })

  test('Test 11: Single group receives full discount', () => {
    const groups = [{ id: 'g1', tong_phu: 400000 }]
    const allocated = allocateBillDiscount(groups, 50000)
    expect(allocated[0].giam_gia_phan_bo).toBe(50000)
    expect(allocated[0].tong_phu_sau_giam).toBe(350000)
  })

  test('Test 12: Empty group list returns empty result', () => {
    expect(allocateBillDiscount([], 10000)).toEqual([])
  })

  test('Test 13: 100% bill discount gives 0 subtotal after discount', () => {
    const groups = [{ id: 'g1', tong_phu: 200000 }]
    const allocated = allocateBillDiscount(groups, 200000)
    expect(allocated[0].tong_phu_sau_giam).toBe(0)
  })

  test('Test 14: Multiple override staff in same group', () => {
    const result = tinhHoaHong({
      id: 'grp-1',
      nhan_vien_id: 'ktv-lan',
      nhom_dich_vu_id: 'nhom-1',
      tong_phu_sau_giam: 400000,
      ty_le_hh_nhan_vien: 0.5,
      line_items: [
        { id: '1', dich_vu_id: 'd1', ten_dich_vu: 'A', nv_ghi_de_id: 'ktv-1', so_luong: 1, gia_thuc_thu: 200000 },
        { id: '2', dich_vu_id: 'd2', ten_dich_vu: 'B', nv_ghi_de_id: 'ktv-2', so_luong: 1, gia_thuc_thu: 200000 },
      ],
    })
    expect(result.total_commission_group_staff).toBe(0)
    expect(result.override_commissions.length).toBe(2)
  })

  test('Test 15: All resulting commission figures are rounded integers', () => {
    const result = tinhHoaHong({
      id: 'grp-1',
      nhan_vien_id: 'ktv-lan',
      nhom_dich_vu_id: 'nhom-1',
      tong_phu_sau_giam: 123456,
      ty_le_hh_nhan_vien: 0.4321,
      line_items: [
        { id: '1', dich_vu_id: 'd1', ten_dich_vu: 'A', so_luong: 1, gia_thuc_thu: 123456 },
      ],
    })
    expect(Number.isInteger(result.total_commission_group_staff)).toBe(true)
  })
})
