'use client'

import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import {
  TrendingUp,
  Award,
  Clock,
  Coins,
  DollarSign,
  FileSpreadsheet,
  Search,
  Filter,
  Eye,
  Camera,
  CheckCircle2,
  Calendar,
  Sparkles,
  ArrowRight,
  User,
  ShieldCheck,
  ChevronRight,
  X,
  Target
} from 'lucide-react'
import { formatVND } from '@/lib/format-utils'
import { StaffPayrollItem } from '@/lib/payroll-engine'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { useToast } from '@/components/ui/Toast'
import * as XLSX from 'xlsx'

interface PayrollApiResponse {
  thang: string
  so_nhan_vien: number
  tong_chi_luong: number
  tong_gio_cong: number
  tong_hoa_hong: number
  tong_kpi: number
  payroll: StaffPayrollItem[]
}

export default function BangLuongPage() {
  const [selectedMonth, setSelectedMonth] = useState<string>('')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedRank, setSelectedRank] = useState('all')
  const [payrollData, setPayrollData] = useState<PayrollApiResponse | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [detailItem, setDetailItem] = useState<StaffPayrollItem | null>(null)
  const [previewImage, setPreviewImage] = useState<string | null>(null)

  const { showToast: pushToast } = useToast()
  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => pushToast(message, type)

  // Default to current month
  useEffect(() => {
    const now = new Date()
    const curMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
    setSelectedMonth(curMonth)
  }, [])

  // Fetch payroll from API when month changes
  useEffect(() => {
    if (!selectedMonth) return

    const fetchPayroll = async () => {
      setIsLoading(true)
      try {
        const res = await fetch(`/api/payroll?thang=${selectedMonth}`)
        if (res.ok) {
          const json = await res.json()
          setPayrollData(json)
        } else {
          showToast('Không thể tải bảng lương tháng này', 'error')
        }
      } catch (err: any) {
        showToast('Lỗi kết nối khi tải bảng lương', 'error')
      } finally {
        setIsLoading(false)
      }
    }

    fetchPayroll()
  }, [selectedMonth])

  const staffList = payrollData?.payroll || []

  // Filter list
  const filteredList = staffList.filter((item) => {
    const matchSearch =
      !searchQuery.trim() ||
      item.ho_ten.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.ten_hien_thi && item.ten_hien_thi.toLowerCase().includes(searchQuery.toLowerCase()))

    const matchRank = selectedRank === 'all' || item.bac_tho === selectedRank || item.cap_bac_id === selectedRank
    return matchSearch && matchRank
  })

  // Extract unique ranks for filter
  const uniqueRanks = Array.from(new Set(staffList.map((s) => s.bac_tho).filter(Boolean)))

  // Export to Excel
  const handleExportExcel = () => {
    if (!payrollData || filteredList.length === 0) {
      showToast('Không có dữ liệu bảng lương để xuất', 'error')
      return
    }

    const rows = filteredList.map((item, index) => ({
      'STT': index + 1,
      'Mã NV': item.nhan_vien_id,
      'Họ và Tên': item.ho_ten,
      'Tên Gọi Tiệm': item.ten_hien_thi || '',
      'Cấp Bậc': item.bac_tho,
      'Lương 1 Giờ (VND/h)': item.luong_theo_gio,
      'Tổng Giờ Công (h)': item.tong_gio_cong,
      'Lương Giờ Thành Tiền (VND)': item.luong_gio_thanh_tien,
      'Doanh Số Dịch Vụ (VND)': item.tong_doanh_thu,
      'Hoa Hồng Dịch Vụ (VND)': item.tong_hoa_hong,
      'Thưởng KPI (VND)': item.kpi_thuong,
      'Tiền Tip (VND)': item.tong_tip,
      'TỔNG LƯƠNG THỰC NHẬN (VND)': item.tong_luong,
      'Số Lượt Khách': item.so_luot_dich_vu,
      'Các Mốc KPI Đạt': item.kpi_dat_duoc.map((k) => k.ten_quy_tac).join('; '),
    }))

    const worksheet = XLSX.utils.json_to_sheet(rows)
    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, worksheet, `Bang_Luong_${selectedMonth}`)

    // Auto-fit column widths
    const maxCols = Object.keys(rows[0] || {}).length
    worksheet['!cols'] = Array(maxCols).fill({ wch: 18 })

    XLSX.writeFile(workbook, `Bang_Luong_Salon_${selectedMonth}.xlsx`)
    showToast(`Đã xuất file Excel bảng lương tháng ${selectedMonth}!`, 'success')
  }

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-4 space-y-5">
      {/* Top Breadcrumb & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div className="flex items-center space-x-2 text-xs font-semibold text-slate-500 mb-1">
            <Link href="/bao-cao" className="hover:text-brand-gold transition-colors">
              Báo cáo & Lợi nhuận
            </Link>
            <span>/</span>
            <span className="text-brand-gold font-bold">Bảng Tính Lương</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
            <Coins className="w-6 h-6 text-brand-gold" />
            <span>Bảng Tính Lương Nhân Viên Salon</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Tổng hợp minh bạch giờ công check-in/out, hoa hồng doanh số và tiền thưởng chỉ tiêu KPI.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
          <Link
            href="/cham-cong"
            className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-xs hover:bg-slate-50 flex items-center gap-1.5 transition-colors"
          >
            <Clock className="w-4 h-4 text-brand-gold" />
            <span>Chấm Công Hôm Nay</span>
          </Link>
          <button
            onClick={handleExportExcel}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold text-xs shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Xuất Excel Bảng Lương</span>
          </button>
        </div>
      </div>

      {/* Formula Callout Banner */}
      <div className="p-3.5 rounded-xl bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent border border-amber-200/80 dark:border-amber-800/60 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-amber-500 text-white flex items-center justify-center font-bold shrink-0 shadow-xs">
            ∑
          </div>
          <div>
            <div className="text-xs font-bold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
              <span>Công thức tính lương chuẩn hệ thống:</span>
              <span className="font-mono bg-white dark:bg-slate-800 px-2 py-0.5 rounded border border-amber-300 dark:border-amber-700">
                Lương = (Lương 1 giờ × Giờ làm) + Hoa hồng + KPI (+ Tip)
              </span>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
              Số giờ làm tính từ ảnh check-in & check-out • Mức lương giờ theo Cấp bậc • KPI tự động theo quy tắc.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs shrink-0">
          <Link
            href="/danh-muc/cap-bac"
            className="text-[11px] font-bold text-amber-700 dark:text-amber-300 underline underline-offset-2 hover:opacity-80"
          >
            Khai báo Cấp bậc →
          </Link>
          <span className="text-slate-300 dark:text-slate-700">•</span>
          <Link
            href="/danh-muc/kpi"
            className="text-[11px] font-bold text-amber-700 dark:text-amber-300 underline underline-offset-2 hover:opacity-80"
          >
            Quy tắc KPI →
          </Link>
        </div>
      </div>

      {/* Month & Filter Controls Bar */}
      <div className="p-3.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-wrap">
          {/* Month Selector */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-brand-gold" />
              <span>Kỳ tính lương:</span>
            </span>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold font-mono text-slate-900 dark:text-white cursor-pointer shadow-2xs"
            />
          </div>

          {/* Filter by Rank */}
          <div className="flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={selectedRank}
              onChange={(e) => setSelectedRank(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              <option value="all">Tất cả cấp bậc ({uniqueRanks.length})</option>
              {uniqueRanks.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Search Staff */}
        <div className="relative w-full md:w-64">
          <input
            type="text"
            placeholder="Tìm tên nhân viên..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white placeholder:text-slate-400"
          />
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>
      </div>

      {/* 4 Summary Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[11px] font-semibold">TỔNG CHI LƯƠNG THÁNG</span>
            <DollarSign className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white font-mono">
            {formatVND(payrollData?.tong_chi_luong || 0)} đ
          </div>
          <p className="text-[10px] text-slate-400 mt-0.5">
            Cho {payrollData?.so_nhan_vien || 0} nhân sự trong tháng
          </p>
        </div>

        <div className="p-4 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[11px] font-semibold">TỔNG GIỜ CÔNG SALON</span>
            <Clock className="w-4 h-4 text-blue-500" />
          </div>
          <div className="text-xl sm:text-2xl font-bold text-blue-600 dark:text-blue-400 font-mono">
            {payrollData?.tong_gio_cong || 0} <span className="text-sm font-normal">giờ</span>
          </div>
          <p className="text-[10px] text-slate-400 mt-0.5">
            Tính từ check-in & check-out
          </p>
        </div>

        <div className="p-4 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[11px] font-semibold">HOA HỒNG DỊCH VỤ</span>
            <Sparkles className="w-4 h-4 text-purple-500" />
          </div>
          <div className="text-xl sm:text-2xl font-bold text-purple-600 dark:text-purple-400 font-mono">
            {formatVND(payrollData?.tong_hoa_hong || 0)} đ
          </div>
          <p className="text-[10px] text-slate-400 mt-0.5">
            Từ các bill đã thanh toán
          </p>
        </div>

        <div className="p-4 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[11px] font-semibold">TỔNG THƯỞNG KPI</span>
            <Target className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-xl sm:text-2xl font-bold text-emerald-600 dark:text-emerald-400 font-mono">
            {formatVND(payrollData?.tong_kpi || 0)} đ
          </div>
          <p className="text-[10px] text-slate-400 mt-0.5">
            Đạt chỉ tiêu doanh số / giờ công
          </p>
        </div>
      </div>

      {/* Main Payroll Table Card */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden">
        <div className="px-4 py-3 bg-slate-50/70 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-2">
            <Coins className="w-4 h-4 text-brand-gold" />
            <span>Bảng Lương Tháng {selectedMonth}</span>
          </span>
          <span className="text-[11px] text-slate-400">
            Hiển thị {filteredList.length} / {staffList.length} nhân viên
          </span>
        </div>

        {isLoading ? (
          <LoadingSpinner label="Đang tính toán bảng lương..." minHeight="min-h-[300px]" />
        ) : filteredList.length === 0 ? (
          <div className="p-12 text-center text-slate-400 text-xs">
            Chưa có dữ liệu chấm công hoặc hóa đơn nào trong tháng {selectedMonth}.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs divide-y divide-slate-100 dark:divide-slate-800">
              <thead>
                <tr className="bg-slate-50/50 dark:bg-slate-800/30 text-slate-500 font-semibold">
                  <th className="py-3 px-3.5 w-10 text-center">STT</th>
                  <th className="py-3 px-3.5">Nhân Viên & Cấp Bậc</th>
                  <th className="py-3 px-3.5 text-right font-mono">Lương 1h</th>
                  <th className="py-3 px-3.5 text-center font-mono">Giờ Công</th>
                  <th className="py-3 px-3.5 text-right font-mono">Lương Giờ (1)</th>
                  <th className="py-3 px-3.5 text-right font-mono">Hoa Hồng (2)</th>
                  <th className="py-3 px-3.5 text-right font-mono">Thưởng KPI (3)</th>
                  <th className="py-3 px-3.5 text-right font-mono">Tip</th>
                  <th className="py-3 px-3.5 text-right font-mono bg-amber-50/30 dark:bg-amber-950/20">
                    TỔNG LƯƠNG
                  </th>
                  <th className="py-3 px-3.5 text-center w-28">Phiếu Lương</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredList.map((item, idx) => (
                  <tr key={item.nhan_vien_id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors">
                    <td className="py-3 px-3.5 text-center font-mono text-slate-400">
                      {idx + 1}
                    </td>

                    <td className="py-3 px-3.5">
                      <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <span>{item.ten_hien_thi || item.ho_ten}</span>
                        {item.ten_hien_thi && (
                          <span className="text-[11px] text-slate-400 font-normal">({item.ho_ten})</span>
                        )}
                      </div>
                      <div className="mt-0.5">
                        <span className="inline-block px-1.5 py-0.2 rounded text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                          {item.bac_tho}
                        </span>
                      </div>
                    </td>

                    <td className="py-3 px-3.5 text-right font-mono text-slate-600 dark:text-slate-400">
                      {formatVND(item.luong_theo_gio)} đ
                    </td>

                    <td className="py-3 px-3.5 text-center font-mono font-bold text-blue-600 dark:text-blue-400">
                      <span className="px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-[11px]">
                        {item.tong_gio_cong}h
                      </span>
                    </td>

                    <td className="py-3 px-3.5 text-right font-mono font-bold text-slate-900 dark:text-slate-200">
                      {formatVND(item.luong_gio_thanh_tien)} đ
                    </td>

                    <td className="py-3 px-3.5 text-right font-mono font-bold text-purple-600 dark:text-purple-400">
                      {formatVND(item.tong_hoa_hong)} đ
                    </td>

                    <td className="py-3 px-3.5 text-right font-mono">
                      {item.kpi_thuong > 0 ? (
                        <div className="flex flex-col items-end">
                          <span className="font-bold text-emerald-600 dark:text-emerald-400">
                            +{formatVND(item.kpi_thuong)} đ
                          </span>
                          <span className="text-[9px] text-slate-400 font-normal">
                            ({item.kpi_dat_duoc.length} mốc đạt)
                          </span>
                        </div>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>

                    <td className="py-3 px-3.5 text-right font-mono text-slate-500">
                      {item.tong_tip > 0 ? `${formatVND(item.tong_tip)} đ` : '—'}
                    </td>

                    <td className="py-3 px-3.5 text-right font-mono font-bold text-amber-600 dark:text-amber-400 text-sm bg-amber-50/30 dark:bg-amber-950/20">
                      {formatVND(item.tong_luong)} đ
                    </td>

                    <td className="py-3 px-3.5 text-center">
                      <button
                        onClick={() => setDetailItem(item)}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:text-amber-600 hover:border-amber-300 text-xs font-semibold flex items-center gap-1 mx-auto cursor-pointer transition-colors shadow-2xs"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Chi tiết</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Xem Chi Tiết Phiếu Lương */}
      {detailItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-3xl overflow-hidden flex flex-col max-h-[92vh]">
            {/* Modal Header */}
            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/60 dark:bg-slate-800/40">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center font-bold text-xs shadow-xs">
                  {detailItem.ho_ten.substring(0, 2).toUpperCase()}
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <span>Phiếu Lương: {detailItem.ten_hien_thi || detailItem.ho_ten}</span>
                    <span className="text-[11px] font-normal text-slate-400">({detailItem.bac_tho})</span>
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Kỳ lương tháng {selectedMonth} • Mức lương 1h: <strong className="text-amber-600">{formatVND(detailItem.luong_theo_gio)} đ/h</strong>
                  </p>
                </div>
              </div>
              <button
                onClick={() => setDetailItem(null)}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 space-y-4 overflow-y-auto flex-1 text-xs">
              {/* 4 Summary Blocks */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
                  <span className="text-[10px] text-slate-400 block font-semibold uppercase">Lương Giờ ({detailItem.tong_gio_cong}h)</span>
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200 font-mono mt-0.5 block">
                    {formatVND(detailItem.luong_gio_thanh_tien)} đ
                  </span>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
                  <span className="text-[10px] text-slate-400 block font-semibold uppercase">Hoa Hồng Dịch Vụ</span>
                  <span className="text-xs font-bold text-purple-600 dark:text-purple-400 font-mono mt-0.5 block">
                    {formatVND(detailItem.tong_hoa_hong)} đ
                  </span>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
                  <span className="text-[10px] text-slate-400 block font-semibold uppercase">Thưởng KPI</span>
                  <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 font-mono mt-0.5 block">
                    +{formatVND(detailItem.kpi_thuong)} đ
                  </span>
                </div>

                <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800">
                  <span className="text-[10px] text-amber-700 dark:text-amber-300 block font-semibold uppercase">TỔNG THỰC NHẬN</span>
                  <span className="text-sm font-bold text-amber-600 dark:text-amber-400 font-mono mt-0.5 block">
                    {formatVND(detailItem.tong_luong)} đ
                  </span>
                </div>
              </div>

              {/* Khối KPI Đạt Được */}
              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2">
                <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wide flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Target className="w-3.5 h-3.5 text-brand-gold" />
                    <span>Giải trình thưởng KPI trong tháng ({detailItem.kpi_dat_duoc.length} chỉ tiêu đạt)</span>
                  </span>
                  <span className="font-mono text-emerald-600 font-bold">
                    Tổng thưởng: +{formatVND(detailItem.kpi_thuong)} đ
                  </span>
                </h4>

                {detailItem.kpi_dat_duoc.length === 0 ? (
                  <p className="text-slate-400 italic text-[11px]">
                    Chưa đạt mốc thưởng KPI nào trong kỳ này.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {detailItem.kpi_dat_duoc.map((k) => (
                      <div
                        key={k.rule_id}
                        className="p-2.5 rounded-lg bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 flex items-center justify-between"
                      >
                        <div>
                          <span className="font-bold text-slate-800 dark:text-slate-200 block">
                            {k.ten_quy_tac}
                          </span>
                          <span className="text-[10px] text-slate-500 dark:text-slate-400">
                            Mức đạt: {k.loai_tieu_chi === 'doanh_so' ? `${formatVND(k.gia_tri_dat)} đ` : `${k.gia_tri_dat} giờ`}
                          </span>
                        </div>
                        <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 text-xs shrink-0">
                          +{formatVND(k.tien_thuong)} đ
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Khối Chi Tiết Ngày Chấm Công & Giờ Làm */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden space-y-0">
                <div className="px-3.5 py-2.5 bg-slate-50/80 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-brand-gold" />
                    <span>Chi Tiết Từng Ngày Chấm Công ({detailItem.ngay_cong_chi_tiet.length} ngày vào ca)</span>
                  </span>
                  <span className="font-mono font-bold text-blue-600 text-xs">
                    Tổng cộng: {detailItem.tong_gio_cong} giờ
                  </span>
                </div>

                <div className="max-h-60 overflow-y-auto">
                  <table className="w-full text-left text-xs divide-y divide-slate-100 dark:divide-slate-800">
                    <thead>
                      <tr className="bg-slate-50/30 dark:bg-slate-800/20 text-slate-400 text-[10px] uppercase">
                        <th className="py-2 px-3">Ngày</th>
                        <th className="py-2 px-3 text-center">Giờ Vào (Ảnh)</th>
                        <th className="py-2 px-3 text-center">Giờ Ra (Ảnh)</th>
                        <th className="py-2 px-3 text-center">Số Giờ Làm</th>
                        <th className="py-2 px-3 text-center">Trạng Thái</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {detailItem.ngay_cong_chi_tiet.map((day) => (
                        <tr key={day.ngay} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                          <td className="py-2 px-3 font-medium text-slate-700 dark:text-slate-300">
                            {day.ngay}
                          </td>

                          <td className="py-2 px-3 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              {day.anh_check_in && (
                                <button
                                  type="button"
                                  onClick={() => setPreviewImage(day.anh_check_in || null)}
                                  className="w-5 h-5 rounded overflow-hidden border border-amber-400 hover:scale-110 cursor-pointer"
                                  title="Xem ảnh check-in"
                                >
                                  <img src={day.anh_check_in} alt="in" className="w-full h-full object-cover" />
                                </button>
                              )}
                              <span className="font-mono text-amber-600 font-bold text-[11px]">
                                {day.check_in ? new Date(day.check_in).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '—'}
                              </span>
                            </div>
                          </td>

                          <td className="py-2 px-3 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              {day.anh_check_out && (
                                <button
                                  type="button"
                                  onClick={() => setPreviewImage(day.anh_check_out || null)}
                                  className="w-5 h-5 rounded overflow-hidden border border-slate-400 hover:scale-110 cursor-pointer"
                                  title="Xem ảnh check-out"
                                >
                                  <img src={day.anh_check_out} alt="out" className="w-full h-full object-cover" />
                                </button>
                              )}
                              <span className="font-mono text-slate-700 dark:text-slate-300 font-bold text-[11px]">
                                {day.check_out ? new Date(day.check_out).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '—'}
                              </span>
                            </div>
                          </td>

                          <td className="py-2 px-3 text-center font-mono font-bold text-blue-600">
                            {day.so_gio_cong}h
                          </td>

                          <td className="py-2 px-3 text-center">
                            {day.di_muon ? (
                              <span className="text-[10px] text-amber-600 font-semibold bg-amber-50 px-1.5 py-0.5 rounded">
                                Vào trễ
                              </span>
                            ) : (
                              <span className="text-[10px] text-emerald-600 font-semibold bg-emerald-50 px-1.5 py-0.5 rounded">
                                Đúng giờ
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 flex items-center justify-between">
              <span className="text-[11px] text-slate-400">
                Phiếu tính lương tự động Lumière Salon & Spa
              </span>
              <button
                type="button"
                onClick={() => setDetailItem(null)}
                className="px-4 py-2 rounded-xl bg-slate-900 text-white font-semibold text-xs hover:bg-slate-800 cursor-pointer"
              >
                Đóng Phiếu Lương
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox Xem Ảnh Phóng To */}
      {previewImage && (
        <div
          onClick={() => setPreviewImage(null)}
          className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm cursor-pointer"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-md w-full bg-white dark:bg-slate-900 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-2xl p-2"
          >
            <div className="flex items-center justify-between pb-2 px-3 pt-1 border-b border-slate-100 dark:border-slate-800">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Camera className="w-4 h-4 text-brand-gold" />
                <span>Ảnh Chấm Công</span>
              </span>
              <button
                type="button"
                onClick={() => setPreviewImage(null)}
                className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-2 aspect-4/3 flex items-center justify-center bg-slate-950 rounded-xl overflow-hidden mt-2">
              <img src={previewImage} alt="Ảnh chấm công full" className="w-full h-full object-contain" />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

