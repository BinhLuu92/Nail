'use client'

import { useState, useEffect } from 'react'
import {
  Receipt,
  Calendar,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  Camera,
  AlertTriangle,
  Users,
  Search,
  Filter,
  X,
  Maximize2,
  CheckCircle2,
  Clock,
  RefreshCw,
  FileText,
  CreditCard,
  UserCheck,
  Tag,
} from 'lucide-react'
import { useBaoCaoDonHangQuery, useStaffQuery } from '@/hooks/use-queries'
import { formatVND, formatBillTime } from '@/lib/format-utils'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { ReadOnlyBillDetailModal } from '@/components/bill/ReadOnlyBillDetailModal'
import type { DonHangItem } from '@/app/api/bao-cao/don-hang/route'

function getStatusBadge(status: string) {
  switch (status) {
    case 'da_thanh_toan':
      return (
        <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-[11px] font-bold">
          <CheckCircle2 className="w-3 h-3" />
          <span>Đã thanh toán</span>
        </span>
      )
    case 'dang_phuc_vu':
      return (
        <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 text-[11px] font-bold">
          <Clock className="w-3 h-3" />
          <span>Đang phục vụ</span>
        </span>
      )
    case 'cho_thanh_toan':
      return (
        <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 text-[11px] font-bold">
          <Clock className="w-3 h-3" />
          <span>Chờ thanh toán</span>
        </span>
      )
    case 'da_hoan_tien':
      return (
        <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20 text-[11px] font-bold">
          <RefreshCw className="w-3 h-3" />
          <span>Đã hoàn tiền</span>
        </span>
      )
    case 'da_huy':
      return (
        <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 text-[11px] font-bold">
          <X className="w-3 h-3" />
          <span>Đã hủy</span>
        </span>
      )
    default:
      return (
        <span className="px-2.5 py-0.5 rounded-full bg-page dark:bg-zinc-800 text-muted dark:text-zinc-400 text-[11px] font-bold">
          {status}
        </span>
      )
  }
}

export default function BaoCaoDonHangPage() {
  const getToday = () => new Date().toISOString().split('T')[0]

  const [tuNgay, setTuNgay] = useState<string>(() => getToday())
  const [denNgay, setDenNgay] = useState<string>(() => getToday())
  const [selectedStaffId, setSelectedStaffId] = useState<string>('all')
  const [selectedTrangThai, setSelectedTrangThai] = useState<string>('da_thanh_toan')
  const [searchKey, setSearchKey] = useState<string>('')
  const [currentPage, setCurrentPage] = useState<number>(1)

  const [selectedBillId, setSelectedBillId] = useState<string | null>(null)

  const { data: staffList } = useStaffQuery()
  const { data, isLoading, error, refetch } = useBaoCaoDonHangQuery({
    tu_ngay: tuNgay,
    den_ngay: denNgay,
    nhan_vien_id: selectedStaffId,
    trang_thai: selectedTrangThai,
    search: searchKey,
    page: currentPage,
    per_page: 20,
  })

  // Reset page on filter changes
  useEffect(() => {
    setCurrentPage(1)
  }, [tuNgay, denNgay, selectedStaffId, selectedTrangThai, searchKey])

  const handleToday = () => {
    setTuNgay(getToday())
    setDenNgay(getToday())
  }

  const handleYesterday = () => {
    const d = new Date()
    d.setDate(d.getDate() - 1)
    const yStr = d.toISOString().split('T')[0]
    setTuNgay(yStr)
    setDenNgay(yStr)
  }

  const handleLast7Days = () => {
    const d = new Date()
    d.setDate(d.getDate() - 6)
    setTuNgay(d.toISOString().split('T')[0])
    setDenNgay(getToday())
  }

  const handleThisMonth = () => {
    const d = new Date()
    const firstDay = new Date(d.getFullYear(), d.getMonth(), 1).toISOString().split('T')[0]
    setTuNgay(firstDay)
    setDenNgay(getToday())
  }

  const donHangList: DonHangItem[] = data?.don_hang || []
  const totalPages = data?.total_pages || 1

  return (
    <div className="min-h-screen bg-page text-foreground p-4 md:p-8 space-y-6">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-surface p-5 rounded-2xl border border-line">
        <div className="flex items-center space-x-3">
          <div className="w-12 h-12 bg-gradient-to-tr from-brand-gold/20 to-brand-gold/40 border border-brand-gold/40 rounded-2xl flex items-center justify-center shrink-0">
            <Receipt className="w-6 h-6 text-brand-gold" />
          </div>
          <div>
            <div className="flex items-center space-x-2 text-brand-gold mb-1">
              <Receipt className="w-4 h-4 text-brand-gold" />
              <span className="text-xs uppercase font-bold tracking-wider font-mono">THS-008 • BÁO CÁO ĐƠN HÀNG</span>
            </div>
            <h1 className="text-xl md:text-xl font-semibold tracking-tight text-foreground font-beauty">
              Báo Cáo Đơn Hàng
            </h1>
            <p className="text-xs text-muted">
              Danh sách chi tiết hóa đơn, trạng thái thanh toán, dịch vụ & ảnh sản phẩm theo thời gian
            </p>
          </div>
        </div>

        {/* Quick Date Filters */}
        <div className="flex items-center flex-wrap gap-2">
          <button
            onClick={handleToday}
            className={`px-3 py-1.5 text-xs font-bold rounded-xl border transition-all cursor-pointer ${
              tuNgay === getToday() && denNgay === getToday()
                ? 'bg-brand-gold text-zinc-950 border-brand-gold'
                : 'bg-page border-line text-muted hover:border-brand-gold'
            }`}
          >
            Hôm nay
          </button>
          <button
            onClick={handleYesterday}
            className="px-3 py-1.5 text-xs font-bold rounded-xl bg-page border border-line text-muted hover:border-brand-gold transition-all cursor-pointer"
          >
            Hôm qua
          </button>
          <button
            onClick={handleLast7Days}
            className="px-3 py-1.5 text-xs font-bold rounded-xl bg-page border border-line text-muted hover:border-brand-gold transition-all cursor-pointer"
          >
            7 ngày qua
          </button>
          <button
            onClick={handleThisMonth}
            className="px-3 py-1.5 text-xs font-bold rounded-xl bg-page border border-line text-muted hover:border-brand-gold transition-all cursor-pointer"
          >
            Tháng này
          </button>
        </div>
      </div>

      {/* 1. KPI Summary Cards (Chuyển lên trước Bộ Lọc) */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
        {/* Total Revenue */}
        <div className="bg-surface p-4 rounded-2xl border border-line space-y-1 shadow-2xs">
          <div className="flex items-center justify-between text-muted">
            <span className="text-xs font-medium">Tổng doanh thu</span>
            <TrendingUp className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-lg md:text-xl font-black text-brand-gold">
            {formatVND(data?.tong_doanh_thu || 0)}đ
          </div>
          <p className="text-[10px] text-muted">Theo điều kiện lọc hiện tại</p>
        </div>

        {/* Total Bills */}
        <div className="bg-surface p-4 rounded-2xl border border-line space-y-1 shadow-2xs">
          <div className="flex items-center justify-between text-muted">
            <span className="text-xs font-medium">Tổng đơn hàng</span>
            <Receipt className="w-4 h-4 text-blue-500" />
          </div>
          <div className="text-lg md:text-xl font-black text-foreground font-mono">
            {data?.tong_don || 0} <span className="text-xs font-normal text-muted">đơn</span>
          </div>
          <p className="text-[10px] text-muted">Khớp bộ lọc</p>
        </div>

        {/* Total Photos */}
        <div className="bg-surface p-4 rounded-2xl border border-line space-y-1 shadow-2xs">
          <div className="flex items-center justify-between text-muted">
            <span className="text-xs font-medium">Tổng ảnh sản phẩm</span>
            <Camera className="w-4 h-4 text-purple-500" />
          </div>
          <div className="text-lg md:text-xl font-black text-foreground font-mono">
            {data?.tong_anh || 0} <span className="text-xs font-normal text-muted">ảnh</span>
          </div>
          <p className="text-[10px] text-muted">Đã tải lên đính kèm</p>
        </div>

        {/* Missing Photos Count */}
        <div className="bg-surface p-4 rounded-2xl border border-line space-y-1 shadow-2xs">
          <div className="flex items-center justify-between text-muted">
            <span className="text-xs font-medium">Đơn thiếu ảnh</span>
            <AlertTriangle className="w-4 h-4 text-rose-500" />
          </div>
          <div className="text-lg md:text-xl font-black text-rose-500 font-mono">
            {data?.don_thieu_anh || 0} <span className="text-xs font-normal text-muted">đơn</span>
          </div>
          <p className="text-[10px] text-muted">Chưa có ảnh sản phẩm</p>
        </div>
      </div>

      {/* 2. Filter Bar (Bố cục 5 cột cân đối, rộng rãi, dễ chọn lịch) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 bg-surface p-4 rounded-2xl border border-line shadow-2xs">
        {/* Từ ngày */}
        <div className="space-y-1.5">
          <label className="text-[11px] font-bold text-muted flex items-center space-x-1">
            <Calendar className="w-3.5 h-3.5 text-brand-gold" />
            <span>Từ ngày:</span>
          </label>
          <input
            type="date"
            value={tuNgay}
            onChange={(e) => setTuNgay(e.target.value)}
            className="bg-page border border-line text-xs font-semibold rounded-xl px-3 py-2 text-foreground focus:outline-none focus:border-brand-gold w-full cursor-pointer transition-colors"
          />
        </div>

        {/* Đến ngày */}
        <div className="space-y-1.5">
          <label className="text-[11px] font-bold text-muted flex items-center space-x-1">
            <Calendar className="w-3.5 h-3.5 text-brand-gold" />
            <span>Đến ngày:</span>
          </label>
          <input
            type="date"
            value={denNgay}
            onChange={(e) => setDenNgay(e.target.value)}
            className="bg-page border border-line text-xs font-semibold rounded-xl px-3 py-2 text-foreground focus:outline-none focus:border-brand-gold w-full cursor-pointer transition-colors"
          />
        </div>

        {/* KTV Filter */}
        <div className="space-y-1.5">
          <label className="text-[11px] font-bold text-muted flex items-center space-x-1">
            <Users className="w-3.5 h-3.5 text-brand-gold" />
            <span>KTV phục vụ:</span>
          </label>
          <select
            value={selectedStaffId}
            onChange={(e) => setSelectedStaffId(e.target.value)}
            className="bg-page border border-line text-xs font-semibold rounded-xl px-3 py-2 text-foreground focus:outline-none focus:border-brand-gold w-full cursor-pointer transition-colors"
          >
            <option value="all">Tất cả KTV ({staffList?.length || 0})</option>
            {staffList?.map((s) => (
              <option key={s.id} value={s.id}>
                {s.ho_ten}
              </option>
            ))}
          </select>
        </div>

        {/* Status Filter */}
        <div className="space-y-1.5">
          <label className="text-[11px] font-bold text-muted flex items-center space-x-1">
            <Filter className="w-3.5 h-3.5 text-brand-gold" />
            <span>Trạng thái:</span>
          </label>
          <select
            value={selectedTrangThai}
            onChange={(e) => setSelectedTrangThai(e.target.value)}
            className="bg-page border border-line text-xs font-semibold rounded-xl px-3 py-2 text-foreground focus:outline-none focus:border-brand-gold w-full cursor-pointer transition-colors"
          >
            <option value="da_thanh_toan">✅ Đã thanh toán</option>
            <option value="dang_phuc_vu">⏳ Đang phục vụ</option>
            <option value="cho_thanh_toan">💳 Chờ thanh toán</option>
            <option value="da_hoan_tien">🔄 Đã hoàn tiền</option>
            <option value="da_huy">❌ Đã hủy</option>
            <option value="all">Tất cả trạng thái</option>
          </select>
        </div>

        {/* Search Filter */}
        <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
          <label className="text-[11px] font-bold text-muted flex items-center space-x-1">
            <Search className="w-3.5 h-3.5 text-brand-gold" />
            <span>Tìm kiếm:</span>
          </label>
          <div className="relative">
            <input
              type="text"
              placeholder="Tên khách, SĐT, Mã bill..."
              value={searchKey}
              onChange={(e) => setSearchKey(e.target.value)}
              className="bg-page border border-line text-xs font-semibold rounded-xl pl-8 pr-7 py-2 text-foreground focus:outline-none focus:border-brand-gold w-full placeholder:text-muted transition-colors"
            />
            <Search className="w-3.5 h-3.5 text-muted absolute left-2.5 top-2.5 pointer-events-none" />
            {searchKey && (
              <button
                onClick={() => setSearchKey('')}
                className="absolute right-2.5 top-2 text-xs text-muted hover:text-foreground cursor-pointer"
              >
                ✕
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Table / List View */}
      {isLoading ? (
        <div className="bg-surface p-12 rounded-2xl border border-line text-center space-y-3">
          <LoadingSpinner label="Đang tải báo cáo đơn hàng..." />
        </div>
      ) : error ? (
        <div className="bg-rose-500/10 border border-rose-500/30 p-6 rounded-2xl text-center text-rose-400 text-sm">
          Đã xảy ra lỗi khi tải dữ liệu báo cáo đơn hàng. Vui lòng thử lại sau!
        </div>
      ) : donHangList.length === 0 ? (
        <div className="bg-surface p-12 rounded-2xl border border-line text-center space-y-3">
          <Receipt className="w-12 h-12 text-muted mx-auto stroke-1" />
          <h3 className="text-base font-bold text-foreground">Không tìm thấy đơn hàng nào</h3>
          <p className="text-xs text-muted max-w-sm mx-auto">
            Không tìm thấy hóa đơn nào phù hợp với khoảng ngày hoặc bộ lọc đã chọn.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Order Report Data Table (Table Standard) */}
          <div className="bg-surface rounded-xl border border-line overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-rose-50/70 text-rose-900 border-b border-line uppercase font-mono text-[11px]">
                  <tr>
                    <th className="p-3.5">Mã Đơn / Thời Gian</th>
                    <th className="p-3.5">Khách Hàng</th>
                    <th className="p-3.5">Dịch Vụ Thực Hiện</th>
                    <th className="p-3.5">KTV Phục Vụ</th>
                    <th className="p-3.5 text-center">Ảnh SP</th>
                    <th className="p-3.5 text-center">Trạng Thái</th>
                    <th className="p-3.5 text-right font-mono">Tổng Bill (VND)</th>
                    <th className="p-3.5 text-center">Thao Tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-rose-100/60 bg-surface">
                  {donHangList.map((item) => (
                    <tr
                      key={item.bill_id}
                      onClick={() => setSelectedBillId(item.bill_id)}
                      className="hover:bg-rose-50/40 transition-colors cursor-pointer"
                    >
                      <td className="p-3.5">
                        <span className="font-mono font-extrabold text-foreground block">#{item.bill_id}</span>
                        <span className="text-[10px] text-muted font-mono block">
                          {formatBillTime(item.thoi_gian_mo)}
                        </span>
                      </td>
                      <td className="p-3.5">
                        <div className="font-bold text-foreground">{item.khach_hang_ten || 'Khách lẻ'}</div>
                        {item.khach_hang_sdt && (
                          <div className="text-[10px] text-muted font-mono">{item.khach_hang_sdt}</div>
                        )}
                      </td>
                      <td className="p-3.5">
                        <div className="flex flex-wrap gap-1">
                          {item.dich_vu.map((sv, idx) => (
                            <span
                              key={idx}
                              className="text-[10px] bg-rose-50 text-rose-700 px-1.5 py-0.5 rounded border border-rose-200 font-medium"
                            >
                              {sv}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="p-3.5 font-semibold text-foreground/80">
                        {item.nhan_vien.join(', ') || 'Chưa rõ'}
                      </td>
                      <td className="p-3.5 text-center">
                        {item.so_anh > 0 ? (
                          <span className="inline-flex items-center space-x-1 text-purple-700 bg-purple-50 border border-purple-200 px-2 py-0.5 rounded text-[10px] font-bold">
                            <Camera className="w-3 h-3" />
                            <span>{item.so_anh} ảnh</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center space-x-1 text-rose-600 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded text-[10px] font-medium">
                            <AlertTriangle className="w-3 h-3" />
                            <span>Thiếu ảnh</span>
                          </span>
                        )}
                      </td>
                      <td className="p-3.5 text-center">
                        {getStatusBadge(item.trang_thai)}
                      </td>
                      <td className="p-3.5 text-right font-mono font-black text-rose-600 text-sm">
                        {formatVND(item.tong_bill)} đ
                      </td>
                      <td className="p-3.5 text-center">
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            setSelectedBillId(item.bill_id)
                          }}
                          className="px-2.5 py-1 text-[11px] font-bold text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors cursor-pointer"
                        >
                          Chi tiết &gt;
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between bg-surface px-4 py-3 rounded-xl border border-line text-xs">
              <span className="text-muted">
                Trang <strong className="text-foreground">{currentPage}</strong> / {totalPages} (Tổng {data?.tong_don || 0} đơn)
              </span>

              <div className="flex items-center space-x-2">
                <button
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="flex items-center space-x-1 px-3 py-1.5 rounded-lg border border-line bg-page text-foreground disabled:opacity-40 disabled:cursor-not-allowed hover:border-brand-gold transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Trang trước</span>
                </button>

                <button
                  disabled={currentPage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="flex items-center space-x-1 px-3 py-1.5 rounded-lg border border-line bg-page text-foreground disabled:opacity-40 disabled:cursor-not-allowed hover:border-brand-gold transition-colors cursor-pointer"
                >
                  <span>Trang sau</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Read-Only Bill Detail Modal */}
      {selectedBillId && (
        <ReadOnlyBillDetailModal
          billId={selectedBillId}
          onClose={() => setSelectedBillId(null)}
        />
      )}
    </div>
  )
}
