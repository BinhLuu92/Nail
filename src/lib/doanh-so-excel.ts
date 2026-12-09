import * as XLSX from 'xlsx'
import type { SalesReportSummary } from './doanh-so-report'

function formatDateVi(iso: string | undefined): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function buildSalesReportWorkbook(
  report: SalesReportSummary,
  options?: { staffName?: string }
): XLSX.WorkBook {
  const wb = XLSX.utils.book_new()
  const isSingleStaff = Boolean(report.nhan_vien_id)
  const staffTitle = options?.staffName || report.danh_sach_nhan_vien[0]?.nhan_vien_ten || 'Nhân viên'

  if (!isSingleStaff) {
    // Sheet 1: Tổng hợp theo nhân viên (dạng danh sách cho Admin)
    const totalTurns = report.danh_sach_nhan_vien.reduce((s, r) => s + r.so_luot_dich_vu, 0)
    const staffRows = report.danh_sach_nhan_vien.map((r, idx) => [
      idx + 1,
      r.nhan_vien_id,
      r.nhan_vien_ten,
      r.bac_tho,
      r.so_bill,
      r.so_luot_dich_vu,
      r.doanh_thu_truoc_giam,
      r.giam_gia,
      r.doanh_thu_sau_giam,
      r.doanh_thu_sau_giam > 0 ? Number(((r.hoa_hong / r.doanh_thu_sau_giam) * 100).toFixed(1)) : 0,
      r.hoa_hong,
      r.tip,
      r.tong_thuc_nhan,
    ])

    const staffSheetData = [
      ['BÁO CÁO DOANH SỐ & HOA HỒNG NHÂN VIÊN (DẠNG DANH SÁCH)'],
      [`Kỳ báo cáo: Tháng ${report.thang}`],
      [`Tổng số hóa đơn: ${report.so_bill} | Tổng doanh thu trước giảm: ${report.tong_doanh_thu_truoc_giam.toLocaleString('vi-VN')} đ | Tổng giảm giá: ${report.tong_giam_gia.toLocaleString('vi-VN')} đ | Tổng doanh thu sau giảm: ${report.tong_doanh_thu_sau_giam.toLocaleString('vi-VN')} đ`],
      [''],
      [
        'STT',
        'Mã NV',
        'Tên nhân viên',
        'Cấp bậc / Chức vụ',
        'Số hóa đơn',
        'Số lượt DV',
        'Doanh thu trước giảm giá (VND)',
        'Giảm giá (VND)',
        'Doanh thu sau giảm giá (VND)',
        'Tỷ lệ HH TB (%)',
        'Hoa hồng (VND)',
        'Tiền Tip (VND)',
        'Tổng thực nhận (VND)',
      ],
      ...staffRows,
      [
        '',
        '',
        'TỔNG CỘNG TOÀN SALON',
        '',
        report.so_bill,
        totalTurns,
        report.tong_doanh_thu_truoc_giam,
        report.tong_giam_gia,
        report.tong_doanh_thu_sau_giam,
        report.tong_doanh_thu_sau_giam > 0
          ? Number(((report.tong_hoa_hong / report.tong_doanh_thu_sau_giam) * 100).toFixed(1))
          : 0,
        report.tong_hoa_hong,
        report.tong_tip,
        report.tong_hoa_hong + report.tong_tip,
      ],
    ]

    const wsStaff = XLSX.utils.aoa_to_sheet(staffSheetData)
    wsStaff['!cols'] = [
      { wch: 6 },
      { wch: 20 },
      { wch: 24 },
      { wch: 18 },
      { wch: 12 },
      { wch: 12 },
      { wch: 26 },
      { wch: 18 },
      { wch: 26 },
      { wch: 15 },
      { wch: 18 },
      { wch: 16 },
      { wch: 22 },
    ]
    XLSX.utils.book_append_sheet(wb, wsStaff, 'Tong_Hop_Nhan_Vien')
  }

  // Sheet 2 (hoặc Sheet 2 của Single Staff): Theo dịch vụ
  const totalSvcQty = report.theo_dich_vu.reduce((s, r) => s + r.tong_so_luong, 0)
  const totalSvcTurns = report.theo_dich_vu.reduce((s, r) => s + r.so_luot, 0)
  const svcRows = report.theo_dich_vu.map((r, idx) => [
    idx + 1,
    r.nhom_dich_vu_ten,
    r.ten_dich_vu,
    r.so_bill,
    r.so_luot,
    r.tong_so_luong,
    r.doanh_thu_truoc_giam,
    r.giam_gia,
    r.doanh_thu_sau_giam,
    report.tong_doanh_thu_sau_giam > 0
      ? Number(((r.doanh_thu_sau_giam / report.tong_doanh_thu_sau_giam) * 100).toFixed(1))
      : 0,
    r.hoa_hong,
  ])

  const svcSheetData = [
    [isSingleStaff ? `BÁO CÁO THEO DỊCH VỤ - ${staffTitle.toUpperCase()}` : 'BÁO CÁO DOANH SỐ THEO DỊCH VỤ'],
    [`Kỳ báo cáo: Tháng ${report.thang}`],
    [''],
    [
      'STT',
      'Nhóm dịch vụ',
      'Tên dịch vụ',
      'Số hóa đơn',
      'Số lượt',
      'Tổng số lượng',
      'Doanh thu trước giảm giá (VND)',
      'Giảm giá (VND)',
      'Doanh thu sau giảm giá (VND)',
      'Tỷ trọng doanh thu (%)',
      'Hoa hồng (VND)',
    ],
    ...svcRows,
    [
      '',
      '',
      'TỔNG CỘNG',
      report.so_bill,
      totalSvcTurns,
      totalSvcQty,
      report.tong_doanh_thu_truoc_giam,
      report.tong_giam_gia,
      report.tong_doanh_thu_sau_giam,
      100,
      report.tong_hoa_hong,
    ],
  ]

  const wsSvc = XLSX.utils.aoa_to_sheet(svcSheetData)
  wsSvc['!cols'] = [
    { wch: 6 },
    { wch: 20 },
    { wch: 36 },
    { wch: 12 },
    { wch: 10 },
    { wch: 14 },
    { wch: 26 },
    { wch: 18 },
    { wch: 26 },
    { wch: 20 },
    { wch: 18 },
  ]

  // Sheet 3 (hoặc Sheet 1 cho Single Staff): Chi tiết từng lượt / hóa đơn
  const detailRows = report.chi_tiet.map((j, idx) => {
    const tyLePct =
      j.ty_le_hh_snapshot != null
        ? j.ty_le_hh_snapshot <= 1
          ? Math.round(j.ty_le_hh_snapshot * 100)
          : j.ty_le_hh_snapshot
        : 0
    return [
      idx + 1,
      j.nhan_vien_ten,
      j.bill_id,
      formatDateVi(j.thoi_gian_hoan_thanh || j.thoi_gian_dong),
      j.ten_nhom_snapshot,
      j.dich_vu_tom_tat,
      j.so_luong_dv,
      j.doanh_thu_truoc_giam,
      j.giam_gia_dich_vu,
      j.giam_gia_bill,
      j.giam_gia,
      j.doanh_thu_sau_giam,
      tyLePct,
      j.hoa_hong,
      j.tip,
    ]
  })

  const totalDetailQty = report.chi_tiet.reduce((s, j) => s + j.so_luong_dv, 0)
  const totalDetailLineDisc = report.chi_tiet.reduce((s, j) => s + j.giam_gia_dich_vu, 0)
  const totalDetailBillDisc = report.chi_tiet.reduce((s, j) => s + j.giam_gia_bill, 0)

  const detailSheetData = [
    [isSingleStaff ? `CHI TIẾT DOANH SỐ & HOA HỒNG - ${staffTitle.toUpperCase()}` : 'CHI TIẾT DOANH SỐ THEO TỪNG NHÂN VIÊN & HÓA ĐƠN'],
    [`Kỳ báo cáo: Tháng ${report.thang}`],
    [''],
    [
      'STT',
      'Nhân viên',
      'Mã hóa đơn',
      'Thời gian hoàn thành',
      'Nhóm dịch vụ',
      'Dịch vụ thực hiện',
      'SL DV',
      'Doanh thu trước giảm giá (VND)',
      'Giảm giá DV (VND)',
      'Giảm giá Bill/Voucher (VND)',
      'Tổng giảm giá (VND)',
      'Doanh thu sau giảm giá (VND)',
      'Tỷ lệ HH (%)',
      'Hoa hồng (VND)',
      'Tip (VND)',
    ],
    ...detailRows,
    [
      '',
      'TỔNG CỘNG',
      '',
      '',
      '',
      '',
      totalDetailQty,
      report.tong_doanh_thu_truoc_giam,
      totalDetailLineDisc,
      totalDetailBillDisc,
      report.tong_giam_gia,
      report.tong_doanh_thu_sau_giam,
      report.tong_doanh_thu_sau_giam > 0
        ? Number(((report.tong_hoa_hong / report.tong_doanh_thu_sau_giam) * 100).toFixed(1))
        : 0,
      report.tong_hoa_hong,
      report.tong_tip,
    ],
  ]

  const wsDetail = XLSX.utils.aoa_to_sheet(detailSheetData)
  wsDetail['!cols'] = [
    { wch: 6 },
    { wch: 22 },
    { wch: 16 },
    { wch: 18 },
    { wch: 22 },
    { wch: 38 },
    { wch: 8 },
    { wch: 24 },
    { wch: 16 },
    { wch: 22 },
    { wch: 18 },
    { wch: 24 },
    { wch: 13 },
    { wch: 18 },
    { wch: 14 },
  ]

  if (isSingleStaff) {
    XLSX.utils.book_append_sheet(wb, wsDetail, 'Chi_Tiet_Hoa_Don')
    XLSX.utils.book_append_sheet(wb, wsSvc, 'Theo_Dich_Vu')
  } else {
    XLSX.utils.book_append_sheet(wb, wsSvc, 'Bao_Cao_Theo_Dich_Vu')
    XLSX.utils.book_append_sheet(wb, wsDetail, 'Chi_Tiet_Theo_Nhan_Vien')
  }

  return wb
}
