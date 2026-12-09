import { describe, test, expect } from 'vitest'
import { tinhGioCong, tinhLuongNhanVien } from './payroll-engine'

describe('Payroll Engine Tests - Chấm Công Giờ & Công Thức Lương Nhân Viên', () => {
  test('tinhGioCong: calculates correct hours between check-in and check-out', () => {
    // 08:30 to 17:30 = 9 hours
    const inTime = '2026-11-10T08:30:00.000Z'
    const outTime = '2026-11-10T17:30:00.000Z'
    expect(tinhGioCong(inTime, outTime)).toBe(9)

    // 08:00 to 16:30 = 8.5 hours
    const inTime2 = '2026-11-10T08:00:00.000Z'
    const outTime2 = '2026-11-10T16:30:00.000Z'
    expect(tinhGioCong(inTime2, outTime2)).toBe(8.5)

    // Invalid dates or out <= in
    expect(tinhGioCong(undefined, outTime)).toBe(0)
    expect(tinhGioCong(outTime, inTime)).toBe(0)
  })

  test('tinhLuongNhanVien: formula = Luong 1 gio * Gio lam + Hoa hong + KPI + Tip', () => {
    const staff = {
      id: 'nv-1',
      ho_ten: 'Nguyễn Thị Hoa',
      cap_bac_id: 'cb-master',
      luong_theo_gio: 45000,
    }

    const attendanceRecords = [
      {
        id: 'att-1',
        nhan_vien_id: 'nv-1',
        ngay: '2026-11-01',
        check_in: '2026-11-01T08:30:00.000Z',
        check_out: '2026-11-01T17:30:00.000Z',
        so_gio_cong: 9,
      },
      {
        id: 'att-2',
        nhan_vien_id: 'nv-1',
        ngay: '2026-11-02',
        check_in: '2026-11-02T08:30:00.000Z',
        check_out: '2026-11-02T16:30:00.000Z',
        so_gio_cong: 8,
      },
    ]

    const revenueSummary = {
      tong_doanh_thu: 26000000,
      tong_hoa_hong: 10400000,
      tong_tip: 300000,
      so_luot_dich_vu: 85,
    }

    const kpiRules = [
      {
        id: 'kpi-1',
        ten_quy_tac: 'KPI Doanh số 25tr',
        loai_tieu_chi: 'doanh_so',
        gia_tri_dieu_kien: 25000000,
        tien_thuong: 1000000,
        ap_dung_cap_bac_id: 'all',
        is_active: 1,
      },
      {
        id: 'kpi-2',
        ten_quy_tac: 'KPI Doanh số 35tr',
        loai_tieu_chi: 'doanh_so',
        gia_tri_dieu_kien: 35000000,
        tien_thuong: 2000000,
        ap_dung_cap_bac_id: 'all',
        is_active: 1,
      },
      {
        id: 'kpi-3',
        ten_quy_tac: 'KPI Lượt khách 80 lượt',
        loai_tieu_chi: 'so_luot_khach',
        gia_tri_dieu_kien: 80,
        tien_thuong: 500000,
        ap_dung_cap_bac_id: 'all',
        is_active: 1,
      },
    ]

    const capBacMap = {
      'cb-master': {
        id: 'cb-master',
        ten_cap_bac: 'Thợ Chính (Master)',
        luong_theo_gio: 45000,
        ty_le_hoa_hong: 0.45,
      },
    }

    const result = tinhLuongNhanVien(staff, attendanceRecords, revenueSummary, kpiRules, capBacMap)

    // Tổng giờ làm = 9 + 8 = 17 giờ
    expect(result.tong_gio_cong).toBe(17)
    // Lương giờ thành tiền = 17 * 45.000 = 765.000
    expect(result.luong_gio_thanh_tien).toBe(765000)
    // Hoa hồng = 10.400.000
    expect(result.tong_hoa_hong).toBe(10400000)
    // KPI: đạt kpi-1 (26tr >= 25tr -> 1.000.000), không đạt kpi-2 (26tr < 35tr), đạt kpi-3 (85 >= 80 -> 500.000)
    // Tổng KPI = 1.000.000 + 500.000 = 1.500.000
    expect(result.kpi_thuong).toBe(1500000)
    expect(result.kpi_dat_duoc.length).toBe(2)
    // Tổng lương = 765.000 + 10.400.000 + 1.500.000 + 300.000 (tip) = 12.965.000
    expect(result.tong_luong).toBe(765000 + 10400000 + 1500000 + 300000)
  })

  test('tinhLuongNhanVien: fallback to rank hourly wage if staff has no custom hourly wage', () => {
    const staff = {
      id: 'nv-2',
      ho_ten: 'Lê Thợ Phụ',
      cap_bac_id: 'cb-junior',
    }

    const attendanceRecords = [
      {
        id: 'att-1',
        nhan_vien_id: 'nv-2',
        ngay: '2026-11-01',
        check_in: '2026-11-01T08:00:00.000Z',
        check_out: '2026-11-01T18:00:00.000Z',
        so_gio_cong: 10,
      },
    ]

    const capBacMap = {
      'cb-junior': {
        id: 'cb-junior',
        ten_cap_bac: 'Thợ Phụ',
        luong_theo_gio: 25000,
        ty_le_hoa_hong: 0.35,
      },
    }

    const result = tinhLuongNhanVien(staff, attendanceRecords, { tong_doanh_thu: 0, tong_hoa_hong: 0, tong_tip: 0, so_luot_dich_vu: 0 }, [], capBacMap)

    expect(result.luong_theo_gio).toBe(25000)
    expect(result.tong_gio_cong).toBe(10)
    expect(result.luong_gio_thanh_tien).toBe(250000)
    expect(result.tong_luong).toBe(250000)
  })
})

