export interface StaffPayrollItem {
  nhan_vien_id: string
  ho_ten: string
  ten_hien_thi?: string
  cap_bac_id?: string
  bac_tho: string
  luong_theo_gio: number
  tong_gio_cong: number
  luong_gio_thanh_tien: number
  tong_doanh_thu: number
  tong_hoa_hong: number
  tong_tip: number
  so_luot_dich_vu: number
  kpi_thuong: number
  kpi_dat_duoc: {
    rule_id: string
    ten_quy_tac: string
    loai_tieu_chi: string
    tien_thuong: number
    gia_tri_dat: number
    gia_tri_dieu_kien: number
  }[]
  tong_luong: number
  ngay_cong_chi_tiet: {
    ngay: string
    check_in?: string
    check_out?: string
    anh_check_in?: string
    anh_check_out?: string
    so_gio_cong: number
    di_muon: boolean
  }[]
}

export interface KpiRuleSpec {
  id: string
  ten_quy_tac: string
  loai_tieu_chi: string
  gia_tri_dieu_kien: number
  tien_thuong: number
  ap_dung_cap_bac_id?: string | null
  is_active?: number | boolean
}

export interface StaffSpec {
  id: string
  ho_ten: string
  ten_hien_thi?: string
  cap_bac_id?: string
  bac_tho?: string
  luong_theo_gio?: number
  dang_lam_viec?: boolean | number
}

export interface CapBacSpec {
  id: string
  ten_cap_bac: string
  luong_theo_gio: number
  ty_le_hoa_hong: number
}

export interface AttendanceSpec {
  id: string
  nhan_vien_id: string
  ngay: string
  check_in?: string | null
  check_out?: string | null
  anh_check_in?: string | null
  anh_check_out?: string | null
  so_gio_cong?: number | null
  di_muon?: boolean | number | null
}

export interface StaffRevenueSummary {
  tong_doanh_thu: number
  tong_hoa_hong: number
  tong_tip: number
  so_luot_dich_vu: number
}

/**
 * Tính số giờ công giữa check-in và check-out (làm tròn 2 chữ số thập phân)
 */
export function tinhGioCong(checkInIso?: string | null, checkOutIso?: string | null): number {
  if (!checkInIso || !checkOutIso) return 0
  const inTime = new Date(checkInIso).getTime()
  const outTime = new Date(checkOutIso).getTime()
  if (isNaN(inTime) || isNaN(outTime) || outTime <= inTime) return 0
  const diffHours = (outTime - inTime) / (1000 * 60 * 60)
  return Math.round(diffHours * 100) / 100
}

/**
 * Tính bảng lương cho 1 nhân viên theo công thức:
 * Lương = Lương 1 giờ * Số giờ làm + Hoa hồng + KPI (+ Tip)
 */
export function tinhLuongNhanVien(
  staff: StaffSpec,
  attendanceRecords: AttendanceSpec[],
  revenueSummary: StaffRevenueSummary,
  kpiRules: KpiRuleSpec[],
  capBacMap: Record<string, CapBacSpec>
): StaffPayrollItem {
  // 1. Xác định mức lương 1 giờ
  const rank = staff.cap_bac_id ? capBacMap[staff.cap_bac_id] : undefined
  const luongTheoGio = staff.luong_theo_gio && staff.luong_theo_gio > 0
    ? staff.luong_theo_gio
    : (rank?.luong_theo_gio || 35000)

  // 2. Tổng hợp giờ công từ chấm công
  let tongGioCong = 0
  const ngayCongChiTiet = attendanceRecords.map((att) => {
    let gio = typeof att.so_gio_cong === 'number' && att.so_gio_cong > 0
      ? att.so_gio_cong
      : tinhGioCong(att.check_in, att.check_out)

    gio = Math.round(gio * 100) / 100
    tongGioCong += gio

    return {
      ngay: att.ngay,
      check_in: att.check_in || undefined,
      check_out: att.check_out || undefined,
      anh_check_in: att.anh_check_in || undefined,
      anh_check_out: att.anh_check_out || undefined,
      so_gio_cong: gio,
      di_muon: Boolean(att.di_muon),
    }
  })

  tongGioCong = Math.round(tongGioCong * 100) / 100
  const luongGioThanhTien = Math.round(luongTheoGio * tongGioCong)

  // 3. Đối chiếu các quy tắc KPI
  let kpiThuong = 0
  const kpiDatDuoc: StaffPayrollItem['kpi_dat_duoc'] = []

  for (const rule of kpiRules) {
    if (rule.is_active === 0 || rule.is_active === false) continue

    // Kiểm tra cấp bậc áp dụng
    if (rule.ap_dung_cap_bac_id && rule.ap_dung_cap_bac_id !== 'all') {
      if (staff.cap_bac_id && rule.ap_dung_cap_bac_id !== staff.cap_bac_id) {
        continue
      }
    }

    let isMatched = false
    let giaTriDat = 0

    switch (rule.loai_tieu_chi) {
      case 'doanh_so':
        giaTriDat = revenueSummary.tong_doanh_thu
        isMatched = giaTriDat >= (rule.gia_tri_dieu_kien || 0)
        break
      case 'gio_cong':
        giaTriDat = tongGioCong
        isMatched = giaTriDat >= (rule.gia_tri_dieu_kien || 0)
        break
      case 'so_luot_khach':
        giaTriDat = revenueSummary.so_luot_dich_vu
        isMatched = giaTriDat >= (rule.gia_tri_dieu_kien || 0)
        break
      case 'co_dinh':
        giaTriDat = 1
        isMatched = true
        break
    }

    if (isMatched) {
      const reward = Math.round(rule.tien_thuong || 0)
      kpiThuong += reward
      kpiDatDuoc.push({
        rule_id: rule.id,
        ten_quy_tac: rule.ten_quy_tac,
        loai_tieu_chi: rule.loai_tieu_chi,
        tien_thuong: reward,
        gia_tri_dat: giaTriDat,
        gia_tri_dieu_kien: rule.gia_tri_dieu_kien || 0,
      })
    }
  }

  // 4. Tổng lương = Lương 1 giờ * Số giờ làm + Hoa hồng + KPI (+ Tip)
  const tongHoaHong = Math.round(revenueSummary.tong_hoa_hong || 0)
  const tongTip = Math.round(revenueSummary.tong_tip || 0)
  const tongLuong = luongGioThanhTien + tongHoaHong + kpiThuong + tongTip

  return {
    nhan_vien_id: staff.id,
    ho_ten: staff.ho_ten,
    ten_hien_thi: staff.ten_hien_thi,
    cap_bac_id: staff.cap_bac_id,
    bac_tho: staff.bac_tho || rank?.ten_cap_bac || 'Thợ Lành nghề',
    luong_theo_gio: luongTheoGio,
    tong_gio_cong: tongGioCong,
    luong_gio_thanh_tien: luongGioThanhTien,
    tong_doanh_thu: Math.round(revenueSummary.tong_doanh_thu || 0),
    tong_hoa_hong: tongHoaHong,
    tong_tip: tongTip,
    so_luot_dich_vu: revenueSummary.so_luot_dich_vu || 0,
    kpi_thuong: kpiThuong,
    kpi_dat_duoc: kpiDatDuoc,
    tong_luong: tongLuong,
    ngay_cong_chi_tiet: ngayCongChiTiet,
  }
}

