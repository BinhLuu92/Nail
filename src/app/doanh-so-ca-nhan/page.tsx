'use client'

import { useMemo, useState, useSyncExternalStore } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  TrendingUp,
  Users,
  Award,
  CheckCircle2,
  FileSpreadsheet,
  ArrowLeft,
  ChevronRight,
  Layers,
  Receipt,
  Search,
  Tag,
} from 'lucide-react'
import * as XLSX from 'xlsx'
import { getCurrentUser } from '@/lib/bill-store'
import { formatServiceDoneTime } from '@/lib/format-utils'
import { ReadOnlyBillDetailModal } from '@/components/bill/ReadOnlyBillDetailModal'
import { useToast } from '@/components/ui/Toast'
import type { SalesReportSummary } from '@/lib/doanh-so-report'
import { buildSalesReportWorkbook } from '@/lib/doanh-so-excel'

function getDefaultVietnamMonth(): string {
  const nowVn = new Date(Date.now() + 7 * 60 * 60 * 1000)
  return nowVn.toISOString().slice(0, 7)
}

function getPrevMonth(monthStr: string): string {
  if (!monthStr) return ''
  const [year, month] = monthStr.split('-').map(Number)
  const prevDate = new Date(year, month - 2, 1)
  return `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`
}

function formatCompactMoney(val: number): string {
  const abs = Math.abs(val)
  const sign = val < 0 ? '-' : ''
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(1).replace('.0', '')}M`
  if (abs >= 1_000) return `${sign}${Math.round(abs / 1_000)}k`
  return `${val.toLocaleString('vi-VN')} đ`
}

async function fetchDoanhSo(month: string, staffId?: string): Promise<SalesReportSummary> {
  const params = new URLSearchParams({ thang: month })
  if (staffId) params.set('nhan_vien_id', staffId)
  const res = await fetch(`/api/doanh-so?${params.toString()}`)
  const data = await res.json()
  if (!res.ok) {
    throw new Error(data.error || 'Không tải được dữ liệu doanh số')
  }
  return data as SalesReportSummary
}

let cachedCookieStr = ''
let cachedSessionUser: ReturnType<typeof getCurrentUser> = null

function getClientSessionUser() {
  if (typeof document === 'undefined') return null
  if (document.cookie !== cachedCookieStr) {
    cachedCookieStr = document.cookie
    cachedSessionUser = getCurrentUser()
  }
  return cachedSessionUser
}

function getServerSessionUser() {
  return null
}

function subscribeSessionUser(callback: () => void) {
  window.addEventListener('current_user_updated', callback)
  return () => window.removeEventListener('current_user_updated', callback)
}

export default function PersonalCommissionPage() {
  const [selectedMonth, setSelectedMonth] = useState<string>(getDefaultVietnamMonth)
  const [adminView, setAdminView] = useState<'staff' | 'service'>('staff')
  const [detailViewMode, setDetailViewMode] = useState<'bills' | 'services'>('bills')
  const [detailStaffId, setDetailStaffId] = useState<string | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedBillId, setSelectedBillId] = useState<string | null>(null)

  const { showToast } = useToast()

  const sessionUser = useSyncExternalStore(
    subscribeSessionUser,
    getClientSessionUser,
    getServerSessionUser
  )
  const activeRole = (sessionUser?.vai_tro || 'ky_thuat_vien') as 'chu_tiem' | 'le_tan' | 'ky_thuat_vien'
  const isAdmin = activeRole === 'chu_tiem'
  const ownStaffId = sessionUser?.nhan_vien_id || ''

  // Khi là KTV thì API luôn khóa về chính nhân viên đó; khi là Admin thì tải toàn bộ danh sách nhân viên
  const mainQueryStaffId = isAdmin ? undefined : ownStaffId || '__none__'

  const {
    data: mainReport,
    isLoading: isMainLoading,
    error: mainError,
  } = useQuery<SalesReportSummary>({
    queryKey: ['doanh-so', selectedMonth, mainQueryStaffId || 'all'],
    queryFn: () => fetchDoanhSo(selectedMonth, mainQueryStaffId),
    enabled: Boolean(selectedMonth),
    staleTime: 5000,
    refetchInterval: 5000,
    refetchOnWindowFocus: true,
  })

  const prevMonth = getPrevMonth(selectedMonth)
  const { data: prevReport } = useQuery<SalesReportSummary>({
    queryKey: ['doanh-so', prevMonth, mainQueryStaffId || 'all'],
    queryFn: () => fetchDoanhSo(prevMonth, mainQueryStaffId),
    enabled: Boolean(prevMonth),
    staleTime: 10000,
  })

  // Khi Admin bấm vào tên 1 nhân viên để xem bảng chi tiết
  const { data: staffDetailReport, isLoading: isDetailLoading } = useQuery<SalesReportSummary>({
    queryKey: ['doanh-so', selectedMonth, detailStaffId],
    queryFn: () => fetchDoanhSo(selectedMonth, detailStaffId || undefined),
    enabled: Boolean(isAdmin && detailStaffId && selectedMonth),
    staleTime: 5000,
    refetchInterval: 5000,
    refetchOnWindowFocus: true,
  })

  const activeReport = isAdmin && detailStaffId ? staffDetailReport : mainReport
  const isDrillingDown = Boolean(isAdmin && detailStaffId)

  const staffSummaryList = useMemo(() => mainReport?.danh_sach_nhan_vien || [], [mainReport])
  const selectedStaffName =
    staffSummaryList.find((s) => s.nhan_vien_id === detailStaffId)?.nhan_vien_ten ||
    sessionUser?.ho_ten ||
    'Nhân viên'

  // Lọc theo từ khóa tìm kiếm
  const normalizedSearch = searchTerm.trim().toLowerCase()
  const filteredStaffList = useMemo(() => {
    if (!normalizedSearch) return staffSummaryList
    return staffSummaryList.filter(
      (s) =>
        s.nhan_vien_ten.toLowerCase().includes(normalizedSearch) ||
        s.bac_tho.toLowerCase().includes(normalizedSearch)
    )
  }, [staffSummaryList, normalizedSearch])

  const serviceRows = useMemo(() => {
    const base = activeReport?.theo_dich_vu || []
    if (!normalizedSearch || isDrillingDown) return base
    return base.filter(
      (s) =>
        s.ten_dich_vu.toLowerCase().includes(normalizedSearch) ||
        s.nhom_dich_vu_ten.toLowerCase().includes(normalizedSearch)
    )
  }, [activeReport, normalizedSearch, isDrillingDown])

  const detailBillRows = activeReport?.chi_tiet || []

  const grossRevenue = activeReport?.tong_doanh_thu_truoc_giam || 0
  const totalDiscount = activeReport?.tong_giam_gia || 0
  const netRevenue = activeReport?.tong_doanh_thu_sau_giam || 0
  const totalCommission = activeReport?.tong_hoa_hong || 0
  const totalTip = activeReport?.tong_tip || 0
  const totalBills = activeReport?.so_bill || 0

  const prevNetRevenue = !isDrillingDown ? prevReport?.tong_doanh_thu_sau_giam || 0 : 0
  const revenueDeltaPercent =
    prevNetRevenue > 0 ? Math.round(((netRevenue - prevNetRevenue) / prevNetRevenue) * 100) : null

  const handleExportExcel = () => {
    if (!activeReport) {
      showToast('Chưa có dữ liệu để xuất Excel', 'error')
      return
    }
    const wb = buildSalesReportWorkbook(activeReport, {
      staffName: isDrillingDown || !isAdmin ? selectedStaffName : undefined,
    })
    const fileTag =
      isDrillingDown || !isAdmin
        ? selectedStaffName.replace(/\s+/g, '_')
        : 'TatCaNhanVien'
    XLSX.writeFile(wb, `DoanhSo_${fileTag}_${selectedMonth}.xlsx`)
    showToast(
      isDrillingDown || !isAdmin
        ? `Đã xuất báo cáo Excel cho ${selectedStaffName}!`
        : `Đã xuất báo cáo Excel toàn salon tháng ${selectedMonth}!`
    )
  }

  return (
    <div className="space-y-5 pb-12">
      {/* Header & Controls */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2 text-brand-gold mb-1">
            <TrendingUp className="w-4 h-4 text-brand-gold" />
            <span className="text-[11px] sm:text-xs uppercase font-bold tracking-wider font-mono">
              THS-009 • HOA HỒNG &amp; DOANH SỐ
            </span>
          </div>
          <h2 className="text-base sm:text-xl font-bold text-slate-900 dark:text-white font-beauty">
            {isDrillingDown
              ? `Chi Tiết Doanh Số: ${selectedStaffName}`
              : isAdmin
              ? 'Báo Cáo Doanh Số & Hoa Hồng Nhân Viên'
              : 'Doanh Số & Hoa Hồng Cá Nhân'}
          </h2>
          <p className="hidden sm:block text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {isDrillingDown
              ? 'Bảng chi tiết từng hóa đơn và dịch vụ (doanh thu trước giảm, giảm giá, sau giảm và hoa hồng).'
              : isAdmin
              ? 'Theo dõi doanh thu trước - sau giảm giá dạng danh sách nhân viên hoặc tổng hợp theo dịch vụ.'
              : 'Xem báo cáo doanh thu trước - sau giảm giá, lượt dịch vụ và hoa hồng thực nhận.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isDrillingDown && (
            <button
              type="button"
              onClick={() => setDetailStaffId(null)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Quay lại danh sách</span>
            </button>
          )}

          <input
            type="month"
            aria-label="Chọn tháng báo cáo"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-brand-gold cursor-pointer font-bold"
          />

          <button
            type="button"
            onClick={handleExportExcel}
            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center gap-1.5 text-xs font-bold transition-all cursor-pointer shadow-2xs"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>Xuất Excel</span>
          </button>

          {!isAdmin && (
            <div className="bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 px-3 py-1.5 rounded-xl text-xs font-bold text-rose-700 dark:text-rose-300">
              Nhân viên: {selectedStaffName}
            </div>
          )}
        </div>
      </div>

      {mainError && (
        <div className="p-4 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 text-xs font-semibold text-rose-700 dark:text-rose-300">
          {mainError instanceof Error ? mainError.message : 'Không tải được dữ liệu báo cáo'}
        </div>
      )}

      {/* Summary KPI Cards: Trước giảm - Giảm giá - Sau giảm - Hoa hồng & Tip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        <div className="bg-white dark:bg-slate-900 p-3.5 sm:p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Doanh Thu Trước Giảm
            </span>
            <TrendingUp className="w-4 h-4 text-slate-400 shrink-0" />
          </div>
          <p className="text-base sm:text-xl font-black text-slate-900 dark:text-white font-mono truncate">
            {grossRevenue.toLocaleString('vi-VN')} đ
          </p>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 block truncate">
            Tổng giá gốc ({totalBills} hóa đơn)
          </span>
        </div>

        <div className="bg-white dark:bg-slate-900 p-3.5 sm:p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Tổng Giảm Giá
            </span>
            <Tag className="w-4 h-4 text-amber-500 shrink-0" />
          </div>
          <p className="text-base sm:text-xl font-black text-amber-600 dark:text-amber-400 font-mono truncate">
            -{totalDiscount.toLocaleString('vi-VN')} đ
          </p>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 block truncate">
            Chiết khấu DV &amp; Voucher phân bổ
          </span>
        </div>

        <div className="bg-white dark:bg-slate-900 p-3.5 sm:p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Doanh Thu Sau Giảm
            </span>
            <CheckCircle2 className="w-4 h-4 text-rose-500 shrink-0" />
          </div>
          <p className="text-base sm:text-xl font-black text-rose-600 dark:text-rose-400 font-mono truncate">
            {netRevenue.toLocaleString('vi-VN')} đ
          </p>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 block truncate">
            {revenueDeltaPercent !== null
              ? `${revenueDeltaPercent >= 0 ? '+' : ''}${revenueDeltaPercent}% so với tháng trước`
              : `Thực thu tính hoa hồng (${formatCompactMoney(netRevenue)})`}
          </span>
        </div>

        <div className="bg-white dark:bg-slate-900 p-3.5 sm:p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Hoa Hồng &amp; Tip
            </span>
            <Award className="w-4 h-4 text-emerald-500 shrink-0" />
          </div>
          <p className="text-base sm:text-xl font-black text-emerald-600 dark:text-emerald-400 font-mono truncate">
            +{totalCommission.toLocaleString('vi-VN')} đ
          </p>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 block truncate">
            Tỷ lệ {netRevenue > 0 ? ((totalCommission / netRevenue) * 100).toFixed(1) : 0}% • Tip: {totalTip.toLocaleString('vi-VN')} đ
          </span>
        </div>
      </div>

      {/* View Switcher & Search Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 sm:px-4 sm:py-3 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {isAdmin && !isDrillingDown ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAdminView('staff')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                adminView === 'staff'
                  ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 shadow-2xs'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Theo Nhân Viên ({staffSummaryList.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setAdminView('service')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                adminView === 'service'
                  ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 shadow-2xs'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Theo Dịch Vụ ({activeReport?.theo_dich_vu.length || 0})</span>
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDetailViewMode('bills')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                detailViewMode === 'bills'
                  ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 shadow-2xs'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>Chi Tiết Hóa Đơn ({detailBillRows.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setDetailViewMode('services')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                detailViewMode === 'services'
                  ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 shadow-2xs'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Theo Dịch Vụ ({serviceRows.length})</span>
            </button>
          </div>
        )}

        {isAdmin && !isDrillingDown && (
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={adminView === 'staff' ? 'Tìm tên nhân viên...' : 'Tìm tên hoặc nhóm dịch vụ...'}
              className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-brand-gold"
            />
          </div>
        )}
      </div>

      {/* MAIN CONTENT AREA */}
      {/* 1. ADMIN: DANH SÁCH NHÂN VIÊN */}
      {isAdmin && !isDrillingDown && adminView === 'staff' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xs">
          <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white font-beauty">
                Danh Sách Doanh Số Nhân Viên (Tháng {selectedMonth})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Bấm vào tên nhân viên để mở bảng chi tiết từng hóa đơn và dịch vụ của người đó
              </p>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
              Tổng: <strong className="text-slate-900 dark:text-white">{filteredStaffList.length}</strong> nhân sự
            </span>
          </div>

          {isMainLoading ? (
            <div className="py-12 text-center text-slate-400 text-xs font-bold animate-pulse">
              Đang tải danh sách doanh số nhân viên...
            </div>
          ) : filteredStaffList.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-xs">
              Không có nhân viên nào phù hợp trong tháng {selectedMonth}.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800 uppercase font-mono text-[11px]">
                  <tr>
                    <th className="p-3.5 w-10 text-center">#</th>
                    <th className="p-3.5">Nhân Viên</th>
                    <th className="p-3.5 text-center">Số Bill</th>
                    <th className="p-3.5 text-center">Lượt DV</th>
                    <th className="p-3.5 text-right">Trước Giảm Giá</th>
                    <th className="p-3.5 text-right">Giảm Giá</th>
                    <th className="p-3.5 text-right">Sau Giảm Giá</th>
                    <th className="p-3.5 text-right">Hoa Hồng</th>
                    <th className="p-3.5 text-right">Tip</th>
                    <th className="p-3.5 text-right">Tổng Thực Nhận</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {filteredStaffList.map((st, idx) => (
                    <tr
                      key={st.nhan_vien_id}
                      onClick={() => {
                        setDetailStaffId(st.nhan_vien_id)
                        setDetailViewMode('bills')
                      }}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer group"
                    >
                      <td className="p-3.5 text-center font-mono text-slate-400">{idx + 1}</td>
                      <td className="p-3.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            setDetailStaffId(st.nhan_vien_id)
                            setDetailViewMode('bills')
                          }}
                          className="text-left inline-flex items-center gap-1.5 font-bold text-slate-900 dark:text-white group-hover:text-rose-600 dark:group-hover:text-rose-400 cursor-pointer"
                        >
                          <span className="underline decoration-slate-300 dark:decoration-slate-700 group-hover:decoration-rose-500">
                            {st.nhan_vien_ten}
                          </span>
                          <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-rose-500" />
                        </button>
                        <div className="text-[10px] text-slate-400">{st.bac_tho}</div>
                      </td>
                      <td className="p-3.5 text-center font-mono font-bold text-slate-700 dark:text-slate-300">
                        {st.so_bill}
                      </td>
                      <td className="p-3.5 text-center font-mono text-slate-600 dark:text-slate-400">
                        {st.so_luot_dich_vu}
                      </td>
                      <td className="p-3.5 text-right font-mono text-slate-700 dark:text-slate-300">
                        {st.doanh_thu_truoc_giam.toLocaleString('vi-VN')} đ
                      </td>
                      <td className="p-3.5 text-right font-mono text-amber-600 dark:text-amber-400">
                        {st.giam_gia > 0 ? `-${st.giam_gia.toLocaleString('vi-VN')} đ` : '0 đ'}
                      </td>
                      <td className="p-3.5 text-right font-mono font-bold text-slate-900 dark:text-white">
                        {st.doanh_thu_sau_giam.toLocaleString('vi-VN')} đ
                      </td>
                      <td className="p-3.5 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        +{st.hoa_hong.toLocaleString('vi-VN')} đ
                      </td>
                      <td className="p-3.5 text-right font-mono text-amber-600 dark:text-amber-400">
                        {st.tip > 0 ? `+${st.tip.toLocaleString('vi-VN')} đ` : '—'}
                      </td>
                      <td className="p-3.5 text-right font-mono font-black text-emerald-700 dark:text-emerald-300">
                        {st.tong_thuc_nhan.toLocaleString('vi-VN')} đ
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-slate-50 dark:bg-slate-800/60 font-bold text-xs border-t border-slate-200 dark:border-slate-800">
                  <tr>
                    <td colSpan={2} className="p-3.5 text-slate-600 dark:text-slate-300">
                      TỔNG CỘNG DANH SÁCH:
                    </td>
                    <td className="p-3.5 text-center font-mono text-slate-900 dark:text-white">{totalBills}</td>
                    <td className="p-3.5 text-center font-mono text-slate-900 dark:text-white">
                      {filteredStaffList.reduce((s, r) => s + r.so_luot_dich_vu, 0)}
                    </td>
                    <td className="p-3.5 text-right font-mono text-slate-900 dark:text-white">
                      {filteredStaffList.reduce((s, r) => s + r.doanh_thu_truoc_giam, 0).toLocaleString('vi-VN')} đ
                    </td>
                    <td className="p-3.5 text-right font-mono text-amber-600 dark:text-amber-400">
                      -{filteredStaffList.reduce((s, r) => s + r.giam_gia, 0).toLocaleString('vi-VN')} đ
                    </td>
                    <td className="p-3.5 text-right font-mono font-black text-slate-900 dark:text-white">
                      {filteredStaffList.reduce((s, r) => s + r.doanh_thu_sau_giam, 0).toLocaleString('vi-VN')} đ
                    </td>
                    <td className="p-3.5 text-right font-mono font-black text-emerald-600 dark:text-emerald-400">
                      +{filteredStaffList.reduce((s, r) => s + r.hoa_hong, 0).toLocaleString('vi-VN')} đ
                    </td>
                    <td className="p-3.5 text-right font-mono font-bold text-amber-600 dark:text-amber-400">
                      +{filteredStaffList.reduce((s, r) => s + r.tip, 0).toLocaleString('vi-VN')} đ
                    </td>
                    <td className="p-3.5 text-right font-mono font-black text-emerald-700 dark:text-emerald-300">
                      {filteredStaffList.reduce((s, r) => s + r.tong_thuc_nhan, 0).toLocaleString('vi-VN')} đ
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>
      )}

      {/* 2. VIEW THEO DỊCH VỤ (DÙNG CHUNG CHO CẢ ADMIN TOÀN SALON & CHI TIẾT NHÂN VIÊN / KTV) */}
      {((isAdmin && !isDrillingDown && adminView === 'service') ||
        ((!isAdmin || isDrillingDown) && detailViewMode === 'services')) && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xs">
          <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white font-beauty">
                {isDrillingDown
                  ? `Doanh Số Theo Dịch Vụ — ${selectedStaffName} (Tháng ${selectedMonth})`
                  : `Báo Cáo Doanh Số Theo Dịch Vụ (Tháng ${selectedMonth})`}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Thống kê số lượt thực hiện, doanh thu trước giảm giá, giảm giá, doanh thu sau giảm giá và hoa hồng theo từng dịch vụ
              </p>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
              <strong className="text-slate-900 dark:text-white">{serviceRows.length}</strong> dịch vụ
            </span>
          </div>

          {isMainLoading || isDetailLoading ? (
            <div className="py-12 text-center text-slate-400 text-xs font-bold animate-pulse">
              Đang tải thống kê theo dịch vụ...
            </div>
          ) : serviceRows.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-xs">
              Chưa có dữ liệu dịch vụ nào trong tháng {selectedMonth}.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800 uppercase font-mono text-[11px]">
                  <tr>
                    <th className="p-3.5 w-10 text-center">#</th>
                    <th className="p-3.5">Tên Dịch Vụ</th>
                    <th className="p-3.5">Nhóm Dịch Vụ</th>
                    <th className="p-3.5 text-center">Số Bill</th>
                    <th className="p-3.5 text-center">Tổng SL</th>
                    <th className="p-3.5 text-right">Trước Giảm Giá</th>
                    <th className="p-3.5 text-right">Giảm Giá</th>
                    <th className="p-3.5 text-right">Sau Giảm Giá</th>
                    <th className="p-3.5 text-center">Tỷ Trọng</th>
                    <th className="p-3.5 text-right">Hoa Hồng</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {serviceRows.map((svc, idx) => {
                    const sharePct =
                      netRevenue > 0 ? ((svc.doanh_thu_sau_giam / netRevenue) * 100).toFixed(1) : '0.0'
                    return (
                      <tr key={svc.dich_vu_key} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                        <td className="p-3.5 text-center font-mono text-slate-400">{idx + 1}</td>
                        <td className="p-3.5 font-bold text-slate-900 dark:text-white">
                          {svc.ten_dich_vu}
                        </td>
                        <td className="p-3.5">
                          <span className="inline-block px-2.5 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                            {svc.nhom_dich_vu_ten}
                          </span>
                        </td>
                        <td className="p-3.5 text-center font-mono text-slate-700 dark:text-slate-300">
                          {svc.so_bill}
                        </td>
                        <td className="p-3.5 text-center font-mono font-bold text-slate-900 dark:text-white">
                          {svc.tong_so_luong}
                        </td>
                        <td className="p-3.5 text-right font-mono text-slate-700 dark:text-slate-300">
                          {svc.doanh_thu_truoc_giam.toLocaleString('vi-VN')} đ
                        </td>
                        <td className="p-3.5 text-right font-mono text-amber-600 dark:text-amber-400">
                          {svc.giam_gia > 0 ? `-${svc.giam_gia.toLocaleString('vi-VN')} đ` : '0 đ'}
                        </td>
                        <td className="p-3.5 text-right font-mono font-bold text-slate-900 dark:text-white">
                          {svc.doanh_thu_sau_giam.toLocaleString('vi-VN')} đ
                        </td>
                        <td className="p-3.5 text-center font-mono text-slate-600 dark:text-slate-400">
                          {sharePct}%
                        </td>
                        <td className="p-3.5 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                          +{svc.hoa_hong.toLocaleString('vi-VN')} đ
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
                <tfoot className="bg-slate-50 dark:bg-slate-800/60 font-bold text-xs border-t border-slate-200 dark:border-slate-800">
                  <tr>
                    <td colSpan={4} className="p-3.5 text-slate-600 dark:text-slate-300">
                      TỔNG CỘNG THEO DỊCH VỤ:
                    </td>
                    <td className="p-3.5 text-center font-mono text-slate-900 dark:text-white">
                      {serviceRows.reduce((s, r) => s + r.tong_so_luong, 0)}
                    </td>
                    <td className="p-3.5 text-right font-mono text-slate-900 dark:text-white">
                      {serviceRows.reduce((s, r) => s + r.doanh_thu_truoc_giam, 0).toLocaleString('vi-VN')} đ
                    </td>
                    <td className="p-3.5 text-right font-mono text-amber-600 dark:text-amber-400">
                      -{serviceRows.reduce((s, r) => s + r.giam_gia, 0).toLocaleString('vi-VN')} đ
                    </td>
                    <td className="p-3.5 text-right font-mono font-black text-slate-900 dark:text-white">
                      {serviceRows.reduce((s, r) => s + r.doanh_thu_sau_giam, 0).toLocaleString('vi-VN')} đ
                    </td>
                    <td className="p-3.5 text-center font-mono text-slate-600 dark:text-slate-400">100%</td>
                    <td className="p-3.5 text-right font-mono font-black text-emerald-600 dark:text-emerald-400">
                      +{serviceRows.reduce((s, r) => s + r.hoa_hong, 0).toLocaleString('vi-VN')} đ
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>
      )}

      {/* 3. BẢNG CHI TIẾT TỪNG HÓA ĐƠN (KHI ADMIN BẤM VÀO TÊN NHÂN VIÊN HOẶC KHI KTV XEM CỦA MÌNH) */}
      {(!isAdmin || isDrillingDown) && detailViewMode === 'bills' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xs">
          <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white font-beauty">
                Bảng Chi Tiết Hóa Đơn &amp; Hoa Hồng — {selectedStaffName} (Tháng {selectedMonth})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Nhấp vào từng dòng để xem đầy đủ hóa đơn và ảnh dịch vụ
              </p>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
              Tổng: <strong className="text-slate-900 dark:text-white">{detailBillRows.length}</strong> lượt phục vụ
            </span>
          </div>

          {isMainLoading || isDetailLoading ? (
            <div className="py-12 text-center text-slate-400 text-xs font-bold animate-pulse">
              Đang tải chi tiết doanh số...
            </div>
          ) : detailBillRows.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-xs">
              Chưa ghi nhận hóa đơn phục vụ nào cho nhân viên này trong tháng {selectedMonth}.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-rose-50/70 dark:bg-rose-950/20 text-rose-900 dark:text-rose-300 border-b border-slate-200 dark:border-slate-800 uppercase font-mono text-[11px]">
                  <tr>
                    <th className="p-3.5">Mã Hóa Đơn</th>
                    <th className="p-3.5">Ngày Hoàn Thành</th>
                    <th className="p-3.5">Dịch Vụ Thực Hiện</th>
                    <th className="p-3.5 text-right">Trước Giảm</th>
                    <th className="p-3.5 text-right">Giảm Giá</th>
                    <th className="p-3.5 text-right">Sau Giảm</th>
                    <th className="p-3.5 text-center">Tỷ Lệ HH</th>
                    <th className="p-3.5 text-right">Hoa Hồng</th>
                    <th className="p-3.5 text-right">Tip</th>
                    <th className="p-3.5 text-center">Chi Tiết</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {detailBillRows.map((j, idx) => {
                    const tyLePercent =
                      j.ty_le_hh_snapshot != null
                        ? j.ty_le_hh_snapshot <= 1
                          ? Math.round(j.ty_le_hh_snapshot * 100)
                          : j.ty_le_hh_snapshot
                        : 10
                    return (
                      <tr
                        key={`${j.bill_id}-${idx}`}
                        onClick={() => setSelectedBillId(j.bill_id)}
                        className="hover:bg-rose-50/40 dark:hover:bg-rose-950/20 transition-colors cursor-pointer group"
                      >
                        <td className="p-3.5 font-mono font-bold text-rose-600 dark:text-rose-400 group-hover:underline">
                          #{j.bill_id}
                        </td>
                        <td className="p-3.5 font-mono text-slate-500 dark:text-slate-400">
                          <div className="flex flex-col">
                            <span className="font-semibold text-slate-900 dark:text-white text-xs">
                              {formatServiceDoneTime(j.thoi_gian_hoan_thanh || j.thoi_gian_dong)}
                            </span>
                            <span className="text-[10px]">
                              {j.thoi_gian_hoan_thanh || j.thoi_gian_dong
                                ? new Date(j.thoi_gian_hoan_thanh || j.thoi_gian_dong).toLocaleDateString('vi-VN')
                                : '—'}
                            </span>
                          </div>
                        </td>
                        <td className="p-3.5 text-slate-800 dark:text-slate-200 max-w-xs">
                          <div className="font-medium truncate" title={j.dich_vu_tom_tat}>
                            {j.dich_vu_tom_tat}
                          </div>
                        </td>
                        <td className="p-3.5 text-right font-mono text-slate-700 dark:text-slate-300">
                          {j.doanh_thu_truoc_giam.toLocaleString('vi-VN')} đ
                        </td>
                        <td className="p-3.5 text-right font-mono text-amber-600 dark:text-amber-400">
                          {j.giam_gia > 0 ? `-${j.giam_gia.toLocaleString('vi-VN')} đ` : '0 đ'}
                        </td>
                        <td className="p-3.5 text-right font-mono font-bold text-slate-900 dark:text-white">
                          {j.doanh_thu_sau_giam.toLocaleString('vi-VN')} đ
                        </td>
                        <td className="p-3.5 text-center font-bold text-slate-700 dark:text-slate-300">
                          {tyLePercent}%
                        </td>
                        <td className="p-3.5 text-right font-mono font-black text-emerald-600 dark:text-emerald-400">
                          +{j.hoa_hong.toLocaleString('vi-VN')} đ
                        </td>
                        <td className="p-3.5 text-right font-mono text-amber-600 dark:text-amber-400 font-bold">
                          {j.tip > 0 ? `+${j.tip.toLocaleString('vi-VN')} đ` : '—'}
                        </td>
                        <td className="p-3.5 text-center">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              setSelectedBillId(j.bill_id)
                            }}
                            className="px-2.5 py-1 text-[11px] font-bold text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-300 border border-rose-200 dark:border-rose-800 rounded-lg transition-colors cursor-pointer"
                          >
                            Chi tiết &gt;
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
                <tfoot className="bg-slate-50 dark:bg-slate-800/60 font-bold text-xs border-t border-slate-200 dark:border-slate-800">
                  <tr>
                    <td colSpan={3} className="p-3.5 text-slate-600 dark:text-slate-300">
                      TỔNG CỘNG:
                    </td>
                    <td className="p-3.5 text-right font-mono text-slate-900 dark:text-white">
                      {grossRevenue.toLocaleString('vi-VN')} đ
                    </td>
                    <td className="p-3.5 text-right font-mono text-amber-600 dark:text-amber-400">
                      -{totalDiscount.toLocaleString('vi-VN')} đ
                    </td>
                    <td className="p-3.5 text-right font-mono font-black text-slate-900 dark:text-white">
                      {netRevenue.toLocaleString('vi-VN')} đ
                    </td>
                    <td className="p-3.5 text-center text-slate-500 dark:text-slate-400">
                      TB {netRevenue > 0 ? ((totalCommission / netRevenue) * 100).toFixed(1) : 0}%
                    </td>
                    <td className="p-3.5 text-right font-mono font-black text-emerald-600 dark:text-emerald-400">
                      +{totalCommission.toLocaleString('vi-VN')} đ
                    </td>
                    <td className="p-3.5 text-right font-mono text-amber-600 dark:text-amber-400 font-black">
                      +{totalTip.toLocaleString('vi-VN')} đ
                    </td>
                    <td></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Modal Chi Tiết Hóa Đơn Read-Only */}
      {selectedBillId && (
        <ReadOnlyBillDetailModal
          billId={selectedBillId}
          onClose={() => setSelectedBillId(null)}
        />
      )}
    </div>
  )
}
