'use client'

import { useState, useEffect, useMemo, useRef } from 'react'
import Link from 'next/link'
import {
  Camera,
  Search,
  Calendar,
  User,
  Users,
  Sparkles,
  Download,
  Trash2,
  ChevronLeft,
  ChevronRight,
  X,
  ExternalLink,
  Plus,
  RefreshCw,
  Eye,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Layers,
  ArrowRight,
  Upload,
} from 'lucide-react'
import { useToast } from '@/components/ui/Toast'
import { useConfirm } from '@/components/ui/ConfirmDialog'
import { getCurrentUser, TaiKhoan } from '@/lib/bill-store'

interface GalleryItem {
  id: string
  bill_id: string
  url: string
  customer_name: string
  customer_phone: string
  staff_names: string
  staff_ids: string[]
  services: string[]
  bill_total: number
  created_at: string
  ghi_chu?: string | null
}

interface MissingPhotoBill {
  bill_id: string
  customer_name: string
  customer_phone: string
  staff_names: string
  services: string[]
  bill_total: number
  created_at: string
}

interface GalleryResponse {
  kpi: {
    tong_anh: number
    tong_bill: number
    bill_co_anh: number
    bill_thieu_anh: number
    ty_le_dat_chuan: number
    tong_doanh_thu: number
  }
  images: GalleryItem[]
  missing_bills: MissingPhotoBill[]
  staff_list: { id: string; ho_ten: string }[]
}

type TimeRangeType = 'today' | 'week' | 'month' | 'year' | 'all' | 'custom'
type ViewModeType = 'all' | 'customer' | 'staff' | 'missing'

export default function GalleryPage() {
  const { showToast } = useToast()
  const confirm = useConfirm()

  const [currentUser, setCurrentUser] = useState<TaiKhoan | null>(null)
  const [data, setData] = useState<GalleryResponse | null>(null)
  const [loading, setLoading] = useState(true)

  // Filters
  const [timeRange, setTimeRange] = useState<TimeRangeType>('today')
  const [tuNgay, setTuNgay] = useState('')
  const [denNgay, setDenNgay] = useState('')
  const [selectedStaffId, setSelectedStaffId] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [viewMode, setViewMode] = useState<ViewModeType>('all')

  // Lightbox Modal State
  const [lightboxActiveIndex, setLightboxActiveIndex] = useState<number | null>(null)

  // Quick Upload Modal State
  const [uploadTargetBillId, setUploadTargetBillId] = useState<string | null>(null)
  const [isUploading, setIsUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setCurrentUser(getCurrentUser())
  }, [])

  const isManager = currentUser?.vai_tro === 'chu_tiem' || currentUser?.vai_tro === 'le_tan'

  // Fetch Gallery Data
  const fetchGallery = async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      params.set('time_range', timeRange)
      if (timeRange === 'custom' && tuNgay && denNgay) {
        params.set('tu_ngay', tuNgay)
        params.set('den_ngay', denNgay)
      }
      if (selectedStaffId !== 'all') {
        params.set('nhan_vien_id', selectedStaffId)
      }
      if (searchQuery.trim()) {
        params.set('q', searchQuery.trim())
      }

      const res = await fetch(`/api/gallery?${params.toString()}`)
      if (!res.ok) {
        throw new Error('Không thể tải dữ liệu hình ảnh')
      }
      const json: GalleryResponse = await res.json()
      setData(json)
    } catch (err: any) {
      showToast(err.message || 'Lỗi khi tải thư viện ảnh', 'error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchGallery()
  }, [timeRange, tuNgay, denNgay, selectedStaffId])

  // Lọc tìm kiếm client-side bổ trợ
  const filteredImages = useMemo(() => {
    if (!data?.images) return []
    if (!searchQuery.trim()) return data.images
    const q = searchQuery.toLowerCase()
    return data.images.filter(
      (img) =>
        img.customer_name.toLowerCase().includes(q) ||
        img.customer_phone.toLowerCase().includes(q) ||
        img.bill_id.toLowerCase().includes(q) ||
        img.staff_names.toLowerCase().includes(q) ||
        img.services.some((s) => s.toLowerCase().includes(q))
    )
  }, [data?.images, searchQuery])

  // Gom nhóm theo Khách Hàng
  const customerGroups = useMemo(() => {
    const map: Record<string, { customer_name: string; customer_phone: string; images: GalleryItem[] }> = {}
    for (const img of filteredImages) {
      const key = `${img.customer_name}_${img.customer_phone}`
      if (!map[key]) {
        map[key] = {
          customer_name: img.customer_name,
          customer_phone: img.customer_phone,
          images: [],
        }
      }
      map[key].images.push(img)
    }
    return Object.values(map)
  }, [filteredImages])

  // Gom nhóm theo Kỹ Thuật Viên (Thợ)
  const staffGroups = useMemo(() => {
    const map: Record<string, { staff_id: string; staff_name: string; images: GalleryItem[] }> = {}
    for (const img of filteredImages) {
      for (const sid of img.staff_ids) {
        const staffObj = data?.staff_list.find((s) => s.id === sid)
        const sName = staffObj?.ho_ten || sid
        if (!map[sid]) {
          map[sid] = {
            staff_id: sid,
            staff_name: sName,
            images: [],
          }
        }
        map[sid].images.push(img)
      }
    }
    return Object.values(map)
  }, [filteredImages, data?.staff_list])

  // Active Lightbox Item
  const activeImage = lightboxActiveIndex !== null ? filteredImages[lightboxActiveIndex] : null

  // Lightbox Navigation Keyboard
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (lightboxActiveIndex === null) return
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        setLightboxActiveIndex((prev) => (prev !== null && prev < filteredImages.length - 1 ? prev + 1 : 0))
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        setLightboxActiveIndex((prev) => (prev !== null && prev > 0 ? prev - 1 : filteredImages.length - 1))
      } else if (e.key === 'Escape') {
        setLightboxActiveIndex(null)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [lightboxActiveIndex, filteredImages.length])

  // Xóa ảnh
  const handleDeleteImage = async (img: GalleryItem) => {
    if (!isManager) {
      showToast('Chỉ Chủ tiệm hoặc Thu ngân mới có quyền xóa ảnh', 'error')
      return
    }

    const ok = await confirm({
      title: 'Xóa ảnh này?',
      description: `Bạn có chắc chắn muốn xóa ảnh của khách ${img.customer_name} (Hóa đơn ${img.bill_id})? Hành động này không thể hoàn tác.`,
      confirmLabel: 'Xác nhận xóa',
    })

    if (!ok) return

    try {
      const res = await fetch(`/api/bills/${img.bill_id}/images`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ target_url: img.url }),
      })
      if (!res.ok) throw new Error('Không thể xóa ảnh')

      showToast('Đã xóa ảnh thành công', 'success')
      if (lightboxActiveIndex !== null) {
        setLightboxActiveIndex(null)
      }
      fetchGallery()
    } catch (err: any) {
      showToast(err.message || 'Xóa ảnh thất bại', 'error')
    }
  }

  // Tải ảnh về máy
  const handleDownloadImage = async (img: GalleryItem) => {
    try {
      const response = await fetch(img.url)
      const blob = await response.blob()
      const blobUrl = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = blobUrl
      a.download = `Spa_${img.customer_name.replace(/\s+/g, '_')}_${img.bill_id}_${new Date(img.created_at).toISOString().slice(0, 10)}.jpg`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      window.URL.revokeObjectURL(blobUrl)
      showToast('Đang tải ảnh về máy...', 'success')
    } catch {
      window.open(img.url, '_blank')
    }
  }

  // Upload ảnh bổ sung vào bill
  const handleUploadFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!uploadTargetBillId || !e.target.files || e.target.files.length === 0) return

    const files = Array.from(e.target.files)
    setIsUploading(true)

    try {
      for (const file of files) {
        const formData = new FormData()
        formData.append('file', file)
        const res = await fetch(`/api/bills/${uploadTargetBillId}/images`, {
          method: 'POST',
          body: formData,
        })
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}))
          throw new Error(errData.error || 'Upload ảnh thất bại')
        }
      }

      showToast(`Đã bổ sung ${files.length} ảnh cho bill ${uploadTargetBillId}!`, 'success')
      setUploadTargetBillId(null)
      fetchGallery()
    } catch (err: any) {
      showToast(err.message || 'Lỗi khi tải ảnh lên', 'error')
    } finally {
      setIsUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  return (
    <div className="space-y-4">
      {/* 1. HEADER BAR CHÍNH CỦA TRANG */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-xl sm:rounded-2xl p-3 sm:px-5 sm:py-3.5 shadow-2xs">
        <div>
          <div className="flex items-center space-x-2 text-indigo-600 dark:text-indigo-400 mb-0.5">
            <Camera className="w-4 h-4" />
            <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wider">
              HỒ SƠ CHẤT LƯỢNG & LOOKBOOK SPA
            </span>
          </div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
            Thư Viện & Quản Lý Hình Ảnh Dịch Vụ
          </h1>
          <p className="hidden sm:block text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Lưu trữ tác phẩm thực tế, kiểm soát chất lượng tay nghề và tra cứu lịch sử làm đẹp của khách hàng
          </p>
        </div>

        {/* Nút hành động & Bộ lọc nhanh thời gian */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Bộ lọc thời gian */}
          <div className="flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 border border-slate-200/90 dark:border-slate-700 rounded-xl overflow-x-auto scrollbar-none">
            {[
              { id: 'today', label: 'Hôm nay' },
              { id: 'week', label: 'Tuần này' },
              { id: 'month', label: 'Tháng này' },
              { id: 'year', label: 'Năm nay' },
              { id: 'all', label: 'Tất cả' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTimeRange(t.id as TimeRangeType)}
                className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                  timeRange === t.id
                    ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs border border-slate-200/90 dark:border-slate-700'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Nút Tải lại */}
          <button
            onClick={fetchGallery}
            className="p-1.5 sm:px-3 sm:py-1.5 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200/90 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center space-x-1.5 shadow-2xs"
            title="Làm mới dữ liệu ảnh"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Làm mới</span>
          </button>
        </div>
      </div>

      {/* 2. 4 THẺ KPI CHẤT LƯỢNG HÌNH ẢNH */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        {/* Card 1: Tổng Ảnh Đã Lưu */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-3 sm:px-4 sm:py-3.5 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider">Tổng Ảnh Đã Lưu</span>
            <div className="p-1.5 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 rounded-xl">
              <Camera className="w-3.5 h-3.5" />
            </div>
          </div>
          <div>
            <span className="text-xl sm:text-2xl font-black font-mono text-indigo-600 dark:text-indigo-400 block">
              {data?.kpi.tong_anh || 0} <span className="text-xs font-semibold text-slate-400">tấm ảnh</span>
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium block mt-0.5">
              Từ {data?.kpi.bill_co_anh || 0} đơn hàng có ảnh
            </span>
          </div>
        </div>

        {/* Card 2: Đơn Đã Có Ảnh */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-3 sm:px-4 sm:py-3.5 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider">Đơn Đã Lưu Ảnh</span>
            <div className="p-1.5 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 rounded-xl">
              <CheckCircle2 className="w-3.5 h-3.5" />
            </div>
          </div>
          <div>
            <span className="text-xl sm:text-2xl font-black font-mono text-emerald-600 dark:text-emerald-400 block">
              {data?.kpi.bill_co_anh || 0} <span className="text-xs font-semibold text-slate-400">hóa đơn</span>
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium block mt-0.5">
              Đã kiểm soát chất lượng dịch vụ
            </span>
          </div>
        </div>

        {/* Card 3: Đơn Chưa Có Ảnh */}
        <div
          onClick={() => setViewMode('missing')}
          className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-3 sm:px-4 sm:py-3.5 shadow-2xs flex flex-col justify-between cursor-pointer hover:border-amber-400 transition-all"
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider">Đơn Chưa Chụp Ảnh</span>
            <div className="p-1.5 bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 rounded-xl">
              <AlertTriangle className="w-3.5 h-3.5" />
            </div>
          </div>
          <div>
            <span className="text-xl sm:text-2xl font-black font-mono text-amber-600 dark:text-amber-400 block">
              {data?.kpi.bill_thieu_anh || 0} <span className="text-xs font-semibold text-slate-400">đơn thiếu ảnh</span>
            </span>
            <span className="text-[11px] text-indigo-600 dark:text-indigo-400 font-bold block mt-0.5 hover:underline">
              Bấm để xem & bổ sung ngay →
            </span>
          </div>
        </div>

        {/* Card 4: Tỷ Lệ Đạt Chuẩn */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-3 sm:px-4 sm:py-3.5 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider">Tỷ Lệ Đạt Chuẩn Ảnh</span>
            <div className="p-1.5 bg-sky-50 dark:bg-sky-950/50 text-sky-600 dark:text-sky-400 rounded-xl">
              <Sparkles className="w-3.5 h-3.5" />
            </div>
          </div>
          <div>
            <span className="text-xl sm:text-2xl font-black font-mono text-sky-600 dark:text-sky-400 block">
              {data?.kpi.ty_le_dat_chuan ?? 100}%
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium block mt-0.5">
              Mục tiêu tiệm: 100% đơn có ảnh lưu
            </span>
          </div>
        </div>
      </div>

      {/* 3. THANH CÔNG CỤ TÌM KIẾM, LỌC THỢ & TABS CHẾ ĐỘ XEM */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-3 sm:p-4 shadow-2xs space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
          {/* Tabs chuyển chế độ xem */}
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-1 md:pb-0">
            {[
              { id: 'all', label: 'Tất cả tác phẩm', count: filteredImages.length },
              { id: 'customer', label: 'Theo khách hàng', count: customerGroups.length },
              { id: 'staff', label: 'Theo thợ (KTV)', count: staffGroups.length },
              { id: 'missing', label: 'Đơn thiếu ảnh ⚠️', count: data?.missing_bills.length || 0 },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setViewMode(tab.id as ViewModeType)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap flex items-center space-x-1.5 ${
                  viewMode === tab.id
                    ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 shadow-2xs'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/60 border border-slate-200/80 dark:border-slate-700'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                    viewMode === tab.id
                      ? 'bg-white/20 text-white dark:bg-slate-900/20 dark:text-slate-900'
                      : 'bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            ))}
          </div>

          {/* Ô tìm kiếm & Chọn KTV */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Dropdown Lọc Thợ */}
            <div className="flex items-center space-x-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200/90 dark:border-slate-700 rounded-xl px-2.5 py-1 text-xs">
              <User className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={selectedStaffId}
                onChange={(e) => setSelectedStaffId(e.target.value)}
                className="bg-transparent text-slate-800 dark:text-slate-200 font-semibold focus:outline-none cursor-pointer"
              >
                <option value="all">Tất cả Kỹ thuật viên</option>
                {data?.staff_list.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.ho_ten}
                  </option>
                ))}
              </select>
            </div>

            {/* Ô tìm kiếm */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Tìm khách, bill, dịch vụ..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 pr-7 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200/90 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-none focus:border-indigo-500 w-44 sm:w-56"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 4. VÙNG HIỂN THỊ NỘI DUNG THEO TỪNG CHẾ ĐỘ XEM */}
      {loading ? (
        <div className="py-20 text-center space-y-3 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl">
          <RefreshCw className="w-8 h-8 text-indigo-500 animate-spin mx-auto" />
          <p className="text-xs font-semibold text-slate-500">Đang tải thư viện hình ảnh dịch vụ...</p>
        </div>
      ) : (
        <>
          {/* ========================================================================= */}
          {/* CHẾ ĐỘ 1: TẤT CẢ TÁC PHẨM (GRID GALLERY LOOKBOOK) */}
          {/* ========================================================================= */}
          {viewMode === 'all' && (
            <div>
              {filteredImages.length === 0 ? (
                <div className="py-16 text-center space-y-2 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl">
                  <Camera className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
                  <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                    Chưa có hình ảnh nào trong khoảng thời gian này
                  </p>
                  <p className="text-xs text-slate-400">
                    Khi thợ hoàn thành dịch vụ và chụp ảnh lưu trên Bill, ảnh sẽ tự động xuất hiện tại đây.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2.5 sm:gap-3.5">
                  {filteredImages.map((img, idx) => (
                    <div
                      key={img.id + idx}
                      className="group bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-xl overflow-hidden shadow-2xs hover:shadow-md transition-all flex flex-col justify-between"
                    >
                      {/* Image Thumbnail with Overlay Buttons */}
                      <div
                        className="relative aspect-square overflow-hidden bg-slate-100 dark:bg-slate-800 cursor-pointer"
                        onClick={() => setLightboxActiveIndex(idx)}
                      >
                        <img
                          src={img.url}
                          alt={img.customer_name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          loading="lazy"
                        />
                        {/* Overlay Hover */}
                        <div className="absolute inset-0 bg-slate-950/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center space-x-2">
                          <button
                            onClick={(e) => {
                              e.stopPropagation()
                              setLightboxActiveIndex(idx)
                            }}
                            className="p-2 rounded-full bg-white text-slate-900 hover:scale-110 transition-transform shadow-lg cursor-pointer"
                            title="Xem chi tiết ảnh"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation()
                              handleDownloadImage(img)
                            }}
                            className="p-2 rounded-full bg-white text-slate-900 hover:scale-110 transition-transform shadow-lg cursor-pointer"
                            title="Tải ảnh về máy"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                        </div>

                        {/* Badge Bill ID */}
                        <div className="absolute top-2 left-2 px-1.5 py-0.5 rounded-md bg-slate-900/70 backdrop-blur-xs text-[10px] font-mono text-white font-bold">
                          {img.bill_id}
                        </div>
                      </div>

                      {/* Card Info */}
                      <div className="p-2.5 space-y-1 text-xs">
                        <div className="flex items-center justify-between">
                          <strong className="text-slate-900 dark:text-slate-100 truncate block max-w-[130px]">
                            {img.customer_name}
                          </strong>
                          <span className="text-[10px] text-slate-400 font-mono">
                            {new Date(img.created_at).toLocaleDateString('vi-VN', {
                              day: '2-digit',
                              month: '2-digit',
                            })}
                          </span>
                        </div>

                        {/* Services Badges */}
                        <div className="flex flex-wrap gap-1">
                          {img.services.slice(0, 2).map((s, i) => (
                            <span
                              key={i}
                              className="px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 text-[10px] font-medium truncate max-w-[140px]"
                            >
                              {s}
                            </span>
                          ))}
                          {img.services.length > 2 && (
                            <span className="text-[9px] text-slate-400 font-bold self-center">
                              +{img.services.length - 2}
                            </span>
                          )}
                        </div>

                        {/* Staff */}
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate pt-0.5 flex items-center gap-1">
                          <User className="w-3 h-3 shrink-0 text-slate-400" />
                          <span className="truncate">{img.staff_names}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ========================================================================= */}
          {/* CHẾ ĐỘ 2: THEO KHÁCH HÀNG (CUSTOMER PORTFOLIO) */}
          {/* ========================================================================= */}
          {viewMode === 'customer' && (
            <div className="space-y-4">
              {customerGroups.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-xs">Không có dữ liệu khách hàng</div>
              ) : (
                customerGroups.map((grp, gIdx) => (
                  <div
                    key={gIdx}
                    className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-2xs space-y-3"
                  >
                    <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
                      <div className="flex items-center space-x-2.5">
                        <div className="w-8 h-8 rounded-full bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-bold text-xs flex items-center justify-center">
                          {grp.customer_name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                            {grp.customer_name}
                          </h3>
                          <span className="text-xs text-slate-400 font-mono">{grp.customer_phone || 'Khách lẻ'}</span>
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300">
                        {grp.images.length} hình ảnh
                      </span>
                    </div>

                    {/* Image Strip */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
                      {grp.images.map((img, iIdx) => (
                        <div
                          key={img.id + iIdx}
                          onClick={() => {
                            const globalIndex = filteredImages.findIndex((item) => item.id === img.id)
                            setLightboxActiveIndex(globalIndex >= 0 ? globalIndex : 0)
                          }}
                          className="group relative aspect-square rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 cursor-pointer"
                        >
                          <img
                            src={img.url}
                            alt={img.customer_name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          />
                          <div className="absolute inset-0 bg-slate-950/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <Eye className="w-5 h-5 text-white" />
                          </div>
                          <div className="absolute bottom-1 right-1 px-1 rounded bg-black/60 text-[9px] text-white font-mono">
                            {new Date(img.created_at).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* ========================================================================= */}
          {/* CHẾ ĐỘ 3: THEO KỸ THUẬT VIÊN (STAFF QUALITY REVIEW) */}
          {/* ========================================================================= */}
          {viewMode === 'staff' && (
            <div className="space-y-4">
              {staffGroups.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-xs">Không có dữ liệu thợ</div>
              ) : (
                staffGroups.map((grp, gIdx) => (
                  <div
                    key={gIdx}
                    className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-2xs space-y-3"
                  >
                    <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
                      <div className="flex items-center space-x-2.5">
                        <div className="w-8 h-8 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-bold text-xs flex items-center justify-center">
                          {grp.staff_name.split(' ').slice(-1)[0]?.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                            KTV: {grp.staff_name}
                          </h3>
                          <span className="text-xs text-slate-400">Tác phẩm thực hiện</span>
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-bold border border-emerald-200 dark:border-emerald-800">
                        {grp.images.length} tác phẩm
                      </span>
                    </div>

                    {/* Image Strip */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
                      {grp.images.map((img, iIdx) => (
                        <div
                          key={img.id + iIdx}
                          onClick={() => {
                            const globalIndex = filteredImages.findIndex((item) => item.id === img.id)
                            setLightboxActiveIndex(globalIndex >= 0 ? globalIndex : 0)
                          }}
                          className="group relative aspect-square rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 cursor-pointer"
                        >
                          <img
                            src={img.url}
                            alt={img.customer_name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          />
                          <div className="absolute inset-0 bg-slate-950/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <Eye className="w-5 h-5 text-white" />
                          </div>
                          <div className="absolute bottom-1 left-1 right-1 px-1 rounded bg-black/60 text-[9px] text-white truncate text-center">
                            {img.customer_name}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* ========================================================================= */}
          {/* CHẾ ĐỘ 4: DANH SÁCH ĐƠN THIẾU ẢNH (AUDIT & QUICK UPLOAD) */}
          {/* ========================================================================= */}
          {viewMode === 'missing' && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 shadow-2xs space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                    <span>Đơn Hàng Chưa Chụp Ảnh Lưu Hồ Sơ</span>
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400 text-xs font-bold">
                      {data?.missing_bills.length || 0} đơn
                    </span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Thu ngân hoặc KTV bấm vào nút "+ Tải ảnh" để bổ sung hình ảnh tác phẩm vào bill
                  </p>
                </div>
              </div>

              {(!data?.missing_bills || data.missing_bills.length === 0) ? (
                <div className="py-12 text-center space-y-1.5">
                  <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
                  <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                    Tuyệt vời! 100% đơn hàng trong kỳ đều đã có hình ảnh lưu trữ
                  </p>
                </div>
              ) : (
                <div className="border border-slate-200/90 dark:border-slate-800 rounded-xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200/90 dark:border-slate-700 text-slate-600 dark:text-slate-400 font-bold uppercase text-[10px] tracking-wider">
                          <th className="py-2.5 px-3">Mã Bill</th>
                          <th className="py-2.5 px-3">Khách Hàng</th>
                          <th className="py-2.5 px-3">Dịch Vụ Đã Làm</th>
                          <th className="py-2.5 px-3">Thợ Phụ Trách</th>
                          <th className="py-2.5 px-3 text-right">Tổng Tiền</th>
                          <th className="py-2.5 px-3 text-center">Hành Động</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {data.missing_bills.map((b) => (
                          <tr key={b.bill_id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50">
                            <td className="py-2.5 px-3 font-mono font-bold text-slate-700 dark:text-slate-300">
                              <Link href={`/bill?id=${b.bill_id}`} className="hover:underline text-indigo-600 dark:text-indigo-400">
                                {b.bill_id}
                              </Link>
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="font-semibold text-slate-900 dark:text-slate-100">{b.customer_name}</div>
                              <span className="text-[10px] text-slate-400 font-mono">{b.customer_phone}</span>
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="flex flex-wrap gap-1 max-w-xs">
                                {b.services.map((s, i) => (
                                  <span key={i} className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] text-slate-600 dark:text-slate-300">
                                    {s}
                                  </span>
                                ))}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">{b.staff_names}</td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 dark:text-slate-100">
                              {b.bill_total.toLocaleString('vi-VN')} đ
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <button
                                onClick={() => {
                                  setUploadTargetBillId(b.bill_id)
                                  fileInputRef.current?.click()
                                }}
                                className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center space-x-1 mx-auto shadow-2xs"
                              >
                                <Upload className="w-3 h-3" />
                                <span>+ Tải ảnh</span>
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* 5. MODAL LIGHTBOX FULLSCREEN TRÌNH CHIẾU ẢNH */}
      {activeImage && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 select-none animate-in fade-in duration-200"
          onClick={() => setLightboxActiveIndex(null)}
        >
          {/* Nút Đóng Modal */}
          <button
            onClick={() => setLightboxActiveIndex(null)}
            className="absolute top-4 right-4 z-50 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-all cursor-pointer"
            title="Đóng (Esc)"
          >
            <X className="w-6 h-6" />
          </button>

          {/* Nút Lùi ảnh */}
          <button
            onClick={(e) => {
              e.stopPropagation()
              setLightboxActiveIndex((prev) => (prev !== null && prev > 0 ? prev - 1 : filteredImages.length - 1))
            }}
            className="absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 z-50 p-2.5 sm:p-3 rounded-full bg-white/10 hover:bg-white/25 text-white transition-all cursor-pointer"
            title="Ảnh trước (Mũi tên trái)"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>

          {/* Nút Tiến ảnh */}
          <button
            onClick={(e) => {
              e.stopPropagation()
              setLightboxActiveIndex((prev) => (prev !== null && prev < filteredImages.length - 1 ? prev + 1 : 0))
            }}
            className="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 z-50 p-2.5 sm:p-3 rounded-full bg-white/10 hover:bg-white/25 text-white transition-all cursor-pointer"
            title="Ảnh tiếp theo (Mũi tên phải)"
          >
            <ChevronRight className="w-6 h-6" />
          </button>

          {/* Khung nội dung Lightbox */}
          <div
            className="max-w-5xl w-full max-h-[90vh] bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden flex flex-col md:flex-row shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Ảnh lớn */}
            <div className="flex-1 bg-black flex items-center justify-center relative min-h-[300px] md:min-h-[500px]">
              <img
                src={activeImage.url}
                alt={activeImage.customer_name}
                className="max-w-full max-h-[75vh] object-contain"
              />
              <span className="absolute bottom-3 left-3 px-2 py-1 bg-black/60 rounded-md text-white text-xs font-mono">
                {lightboxActiveIndex! + 1} / {filteredImages.length}
              </span>
            </div>

            {/* Sidebar thông tin chi tiết */}
            <div className="w-full md:w-80 bg-slate-900 border-t md:border-t-0 md:border-l border-slate-800 p-4 sm:p-5 flex flex-col justify-between space-y-4 text-white">
              <div className="space-y-3.5">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-400 block mb-0.5">
                    HỒ SƠ TÁC PHẨM DỊCH VỤ
                  </span>
                  <h2 className="text-lg font-bold text-white">{activeImage.customer_name}</h2>
                  <span className="text-xs text-slate-400 font-mono">{activeImage.customer_phone || 'Khách lẻ'}</span>
                </div>

                <div className="space-y-2 border-t border-slate-800 pt-3 text-xs">
                  <div>
                    <span className="text-slate-400 block text-[11px]">Hóa đơn thực hiện:</span>
                    <Link
                      href={`/bill?id=${activeImage.bill_id}`}
                      className="font-mono font-bold text-indigo-400 hover:underline flex items-center gap-1 mt-0.5"
                    >
                      <span>{activeImage.bill_id}</span>
                      <ExternalLink className="w-3 h-3" />
                    </Link>
                  </div>

                  <div>
                    <span className="text-slate-400 block text-[11px]">Kỹ thuật viên thực hiện:</span>
                    <strong className="text-slate-200 block mt-0.5">{activeImage.staff_names}</strong>
                  </div>

                  <div>
                    <span className="text-slate-400 block text-[11px]">Dịch vụ:</span>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {activeImage.services.map((s, idx) => (
                        <span key={idx} className="px-2 py-0.5 rounded bg-indigo-950/60 text-indigo-300 text-[10px] font-medium border border-indigo-800">
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="text-slate-400 block text-[11px]">Thời gian hoàn tất:</span>
                    <span className="text-slate-300 font-mono block mt-0.5">
                      {new Date(activeImage.created_at).toLocaleString('vi-VN')}
                    </span>
                  </div>

                  <div>
                    <span className="text-slate-400 block text-[11px]">Tổng giá trị bill:</span>
                    <span className="text-emerald-400 font-mono font-bold text-sm block mt-0.5">
                      {activeImage.bill_total.toLocaleString('vi-VN')} đ
                    </span>
                  </div>
                </div>
              </div>

              {/* Nút hành động */}
              <div className="space-y-2 border-t border-slate-800 pt-3">
                <button
                  onClick={() => handleDownloadImage(activeImage)}
                  className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center space-x-2"
                >
                  <Download className="w-4 h-4" />
                  <span>Tải Ảnh Về Máy</span>
                </button>

                <Link
                  href={`/bill?id=${activeImage.bill_id}`}
                  className="w-full py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center space-x-2 border border-slate-700"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>Mở Hóa Đơn Gốc</span>
                </Link>

                {isManager && (
                  <button
                    onClick={() => handleDeleteImage(activeImage)}
                    className="w-full py-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center space-x-2 border border-rose-500/20"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Xóa Ảnh Này</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Ẩn input file để phục vụ Quick Upload */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        className="hidden"
        onChange={handleUploadFiles}
      />
    </div>
  )
}

