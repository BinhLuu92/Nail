import { describe, expect, it } from 'vitest'
import { buildSalesReport, getVietnamMonthRange, allocateIntegerByWeights } from './doanh-so-report'

describe('doanh-so-report helpers', () => {
  it('computes exact gross, discount, net, staff list, and service breakdown', () => {
    const staffList = [
      { id: 'nv-1', ho_ten: 'Nguyễn Thị Lan', bac_tho: 'Thợ Lành nghề', dang_lam_viec: 1 },
      { id: 'nv-2', ho_ten: 'Phạm Hồng Anh', bac_tho: 'Thợ Lành nghề', dang_lam_viec: 1 },
      { id: 'nv-3', ho_ten: 'Thợ Chưa Có Bill', bac_tho: 'Học việc', dang_lam_viec: 1 },
    ]

    const bills = [
      {
        id: 'HD-1',
        created_at: '2026-12-07T08:11:30.909Z',
        updated_at: '2026-12-07T08:39:09.233Z',
        groups_json: [
          {
            nhan_vien_id: 'nv-1',
            ten_nhom: 'Lan - Nail chân',
            tong_phu: 290000,
            giam_gia_phan_bo: 58000,
            hoa_hong: 23200,
            ty_le_hh_snapshot: 0.1,
            tip: 20000,
            items: [
              {
                dich_vu_id: 'dv-1',
                ten_dich_vu: 'Tháo gel',
                nhom_dich_vu_ten: 'Nail chân',
                so_luong: 1,
                gia_niem_yet: 40000,
                gia_thuc_thu: 40000,
              },
              {
                dich_vu_id: 'dv-2',
                ten_dich_vu: 'Sơn Gel Cao Cấp',
                nhom_dich_vu_ten: 'Nail chân',
                so_luong: 1,
                gia_niem_yet: 250000,
                gia_thuc_thu: 250000,
              },
            ],
          },
        ],
      },
      {
        id: 'HD-2',
        created_at: '2026-12-08T10:00:00.000Z',
        groups_json: [
          {
            nhan_vien_id: 'nv-2',
            ten_nhom: 'Hồng Anh - Nail tay',
            tong_phu: 200000,
            giam_gia_phan_bo: 0,
            hoa_hong: 20000,
            ty_le_hh_snapshot: 0.1,
            tip: 0,
            items: [
              {
                dich_vu_id: 'dv-2',
                ten_dich_vu: 'Sơn Gel Cao Cấp',
                nhom_dich_vu_ten: 'Nail tay',
                so_luong: 1,
                gia_niem_yet: 250000,
                gia_thuc_thu: 200000,
                giam_gia_phan_tram: 20,
              },
            ],
          },
        ],
      },
    ]

    const report = buildSalesReport({ thang: '2026-12', bills, staffList })

    // Gross: (40k + 250k) + 250k = 540k
    // Discount: 58k (bill) + 50k (line) = 108k
    // Net: 232k + 200k = 432k
    expect(report.tong_doanh_thu_truoc_giam).toBe(540000)
    expect(report.tong_giam_gia).toBe(108000)
    expect(report.tong_doanh_thu_sau_giam).toBe(432000)
    expect(report.tong_hoa_hong).toBe(43200)
    expect(report.tong_tip).toBe(20000)
    expect(report.so_bill).toBe(2)

    // Staff list includes all active staff sorted by net revenue
    expect(report.danh_sach_nhan_vien).toHaveLength(3)
    expect(report.danh_sach_nhan_vien[0]).toMatchObject({
      nhan_vien_id: 'nv-1',
      doanh_thu_truoc_giam: 290000,
      giam_gia: 58000,
      doanh_thu_sau_giam: 232000,
      hoa_hong: 23200,
      tip: 20000,
      tong_thuc_nhan: 43200,
    })

    // Service breakdown totals match grand totals exactly
    const svcGrossSum = report.theo_dich_vu.reduce((s, r) => s + r.doanh_thu_truoc_giam, 0)
    const svcDiscSum = report.theo_dich_vu.reduce((s, r) => s + r.giam_gia, 0)
    const svcNetSum = report.theo_dich_vu.reduce((s, r) => s + r.doanh_thu_sau_giam, 0)
    const svcCommSum = report.theo_dich_vu.reduce((s, r) => s + r.hoa_hong, 0)
    expect(svcGrossSum).toBe(report.tong_doanh_thu_truoc_giam)
    expect(svcDiscSum).toBe(report.tong_giam_gia)
    expect(svcNetSum).toBe(report.tong_doanh_thu_sau_giam)
    expect(svcCommSum).toBe(report.tong_hoa_hong)
  })

  it('allocates integer remainders cleanly without losing 1 VND', () => {
    expect(allocateIntegerByWeights(100, [1, 1, 1])).toEqual([34, 33, 33])
    expect(allocateIntegerByWeights(-100, [1, 1, 1])).toEqual([-34, -33, -33])
  })

  it('computes Vietnam UTC+7 month boundaries accurately', () => {
    const { startIso, endIso } = getVietnamMonthRange('2026-12')
    expect(startIso).toBe('2026-11-30T17:00:00.000Z')
    expect(endIso).toBe('2026-12-31T17:00:00.000Z')
  })
})
