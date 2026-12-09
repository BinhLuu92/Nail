'use client'

import { useState, useEffect, useMemo } from 'react'
import Link from 'next/link'
import {
  Landmark,
  Plus,
  Boxes,
  Wallet,
  Clock,
  ArrowRight,
  FileSpreadsheet,
  X,
  Calendar,
  CheckCircle2,
  AlertCircle,
  Search,
  Trash2,
  ChevronRight,
  DollarSign,
  ShieldCheck,
  Package,
  Layers,
  ArrowDownRight,
  ArrowUpRight,
  Info,
  CreditCard,
  Building2,
  Receipt,
  FileText,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
} from 'lucide-react'
import * as XLSX from 'xlsx'
import { formatVND, parseVND } from '@/lib/format-utils'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { useToast } from '@/components/ui/Toast'
import {
  useChuTiemChiTieuQuery,
  useChuTiemMuaVatTuMutation,
  useChuTiemCapQuyMutation,
  useChuTiemChiPhiMutation,
  useChuTiemXoaPhieuMutation,
  useDanhMucChiPhiQuery,
  useCurrentShiftQuery,
  useInventoryQuery,
} from '@/hooks/use-queries'
import { VatTuDacTinhSelector } from '@/components/inventory/VatTuDacTinhSelector'

interface NhapKhoRow {
  id: string
  vat_tu_id: string
  ten_vat_tu: string
  so_luong: number
  don_gia: number
  thanh_tien: number
  vat_tu_bien_the_id?: string
  don_vi_tinh?: string
  sku?: string
}

const createDefaultNhapKhoRows = (): NhapKhoRow[] => [
  { id: 'row-1', vat_tu_id: '', ten_vat_tu: '', so_luong: 1, don_gia: 0, thanh_tien: 0 },
  { id: 'row-2', vat_tu_id: '', ten_vat_tu: '', so_luong: 1, don_gia: 0, thanh_tien: 0 },
  { id: 'row-3', vat_tu_id: '', ten_vat_tu: '', so_luong: 1, don_gia: 0, thanh_tien: 0 },
]

const DANH_MUC_CHI_PHI_GOI_Y = [
  'Thuê mặt bằng salon',
  'Điện, nước, internet',
  'Marketing & Quảng cáo (FB, TikTok)',
  'Sửa chữa & Bảo trì thiết bị',
  'Tiếp khách & Ngoại giao',
  'Văn phòng phẩm & Dụng cụ phụ trợ',
  'Phúc lợi & Sinh hoạt nhân sự',
  'Đào tạo & Nâng cao tay nghề',
  'Phần mềm & Hạ tầng công nghệ',
  'Chi phí vận hành khác',
]

export default function ChiTieuChuTiemPage() {
  const { data: chiTieuData, isLoading } = useChuTiemChiTieuQuery()
  const { data: currentShiftData } = useCurrentShiftQuery()
  const { data: danhMucChiPhiRes } = useDanhMucChiPhiQuery()
  const muaVatTuMutation = useChuTiemMuaVatTuMutation()
  const capQuyMutation = useChuTiemCapQuyMutation()
  const chiPhiMutation = useChuTiemChiPhiMutation()
  const xoaPhieuMutation = useChuTiemXoaPhieuMutation()
  const { showToast } = useToast()

  // Phân quyền Chủ tiệm
  const [userRole, setUserRole] = useState<'chu_tiem' | 'le_tan' | 'ky_thuat_vien'>('chu_tiem')
  const [userName, setUserName] = useState<string>('Chủ tiệm')
  const [isMounted, setIsMounted] = useState(false)

  useEffect(() => {
    setIsMounted(true)
    const cookieHeader = typeof document !== 'undefined' ? document.cookie : ''
    const match = cookieHeader.match(/(?:^|;\s*)ths_current_user=([^;]+)/)
    if (match) {
      try {
        const parsed = JSON.parse(decodeURIComponent(match[1]))
        if (parsed.vai_tro) setUserRole(parsed.vai_tro)
        if (parsed.ho_ten) setUserName(parsed.ho_ten)
      } catch {}
    }
  }, [])

  // Bộ lọc theo phân loại (Pills tương tự page Thu Chi)
  const [filterType, setFilterType] = useState<'all' | 'chi_phi' | 'mua_vat_tu' | 'cap_quy'>('all')

  // Bộ lọc theo khoảng thời gian (Mặc định: Hôm nay - Today)
  const [timeRange, setTimeRange] = useState<'all' | 'today' | 'week' | 'month' | 'year'>('today')

  // Trạng thái Sắp xếp (Sorting) các cột trong bảng
  const [sortField, setSortField] = useState<string>('created_at')
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc')

  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortDirection(prev => (prev === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortField(field)
      setSortDirection(field === 'created_at' || field === 'so_tien' ? 'desc' : 'asc')
    }
  }

  // Từ khóa tìm kiếm
  const [searchKeyword, setSearchKeyword] = useState('')

  // Danh sách danh mục chi phí (lấy từ CSDL do Chủ tiệm tự khai báo)
  const danhMucList = useMemo(() => {
    if (danhMucChiPhiRes?.data && danhMucChiPhiRes.data.length > 0) {
      return danhMucChiPhiRes.data.map((d: any) => d.ten)
    }
    return DANH_MUC_CHI_PHI_GOI_Y
  }, [danhMucChiPhiRes])

  // ==========================================
  // MODAL 1: LẬP PHIẾU CHI PHÍ (KHÔNG NHẬP KHO)
  // ==========================================
  const [showChiPhiModal, setShowChiPhiModal] = useState(false)
  const [chiPhiSoTien, setChiPhiSoTien] = useState<number>(0)
  const [chiPhiDanhMuc, setChiPhiDanhMuc] = useState<string>('')
  const [chiPhiDanhMucCustom, setChiPhiDanhMucCustom] = useState<string>('')
  const [chiPhiGhiChu, setChiPhiGhiChu] = useState<string>('')
  const [chiPhiHinhThuc, setChiPhiHinhThuc] = useState<string>('chuyen_khoan')
  const [chiPhiNguoiNhan, setChiPhiNguoiNhan] = useState<string>('')

  // ==========================================
  // MODAL 2: MUA VẬT TƯ NHẬP KHO BẰNG TIỀN CHỦ
  // ==========================================
  const [showMuaVatTuModal, setShowMuaVatTuModal] = useState(false)
  const [nhapKhoRows, setNhapKhoRows] = useState<NhapKhoRow[]>(createDefaultNhapKhoRows())
  const [tongTienMua, setTongTienMua] = useState(0)
  const [ghiChuMua, setGhiChuMua] = useState('')
  const [showSelectStockModal, setShowSelectStockModal] = useState(false)
  const [pickingRowIndex, setPickingRowIndex] = useState<number | null>(null)

  // ==========================================
  // MODAL 3: CẤP QUỸ TIỀN MẶT CHO TIỆM
  // ==========================================
  const [showCapQuyModal, setShowCapQuyModal] = useState(false)
  const [tienCapQuy, setTienCapQuy] = useState(2000000)
  const [ghiChuCapQuy, setGhiChuCapQuy] = useState('Chủ tiệm bổ sung tiền thối & quỹ hoạt động')

  // ==========================================
  // MODAL 4: XEM CHI TIẾT BÚT TOÁN
  // ==========================================
  const [detailItem, setDetailItem] = useState<any>(null)

  // ==========================================
  // MODAL 5: XÁC NHẬN XÓA PHIẾU
  // ==========================================
  const [deletingId, setDeletingId] = useState<string | null>(null)

  // Tính tổng tiền các dòng nhập kho
  const totalTienNhapKho = nhapKhoRows
    .filter(r => r.vat_tu_id && r.so_luong > 0)
    .reduce((sum, r) => sum + (r.thanh_tien || 0), 0)

  // Cập nhật dòng nhập kho
  const handleUpdateNhapKhoRow = (index: number, field: keyof NhapKhoRow, val: any) => {
    setNhapKhoRows(prev => {
      const next = [...prev]
      const updated = { ...next[index], [field]: val }
      if (field === 'so_luong' || field === 'don_gia') {
        updated.thanh_tien = Number(updated.so_luong || 0) * Number(updated.don_gia || 0)
      }
      next[index] = updated
      return next
    })
  }

  const handleAddNhapKhoRow = () => {
    setNhapKhoRows(prev => [
      ...prev,
      {
        id: `row-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        vat_tu_id: '',
        ten_vat_tu: '',
        so_luong: 1,
        don_gia: 0,
        thanh_tien: 0,
      },
    ])
  }

  const handleRemoveNhapKhoRow = (index: number) => {
    setNhapKhoRows(prev => {
      if (prev.length <= 1) {
        return [{ id: 'row-1', vat_tu_id: '', ten_vat_tu: '', so_luong: 1, don_gia: 0, thanh_tien: 0 }]
      }
      return prev.filter((_, i) => i !== index)
    })
  }

  // Submit Chi Phí (Option mới: Không nhập kho)
  const handleSubmitChiPhi = () => {
    if (chiPhiSoTien <= 0) {
      showToast('Vui lòng nhập số tiền chi phí hợp lệ (> 0)!', 'error')
      return
    }
    const finalDanhMuc = chiPhiDanhMuc === 'custom' ? chiPhiDanhMucCustom.trim() : chiPhiDanhMuc
    if (!finalDanhMuc) {
      showToast('Vui lòng nhập tên danh mục chi phí!', 'error')
      return
    }
    if (!chiPhiGhiChu.trim()) {
      showToast('Vui lòng nhập lý do / diễn giải chi phí!', 'error')
      return
    }

    chiPhiMutation.mutate(
      {
        so_tien: chiPhiSoTien,
        danh_muc_ten: finalDanhMuc,
        ghi_chu: chiPhiGhiChu.trim(),
        hinh_thuc_thanh_toan: chiPhiHinhThuc,
        nguoi_nhan: chiPhiNguoiNhan.trim() || undefined,
      },
      {
        onSuccess: (res: any) => {
          showToast(res.message || 'Đã ghi nhận chi phí thành công!', 'success')
          setShowChiPhiModal(false)
          setChiPhiSoTien(0)
          setChiPhiGhiChu('')
          setChiPhiNguoiNhan('')
          setChiPhiDanhMuc(DANH_MUC_CHI_PHI_GOI_Y[0])
          setChiPhiDanhMucCustom('')
        },
        onError: (err: any) => showToast(err.message, 'error'),
      }
    )
  }

  // Submit Mua Vật Tư Nhập Kho
  const handleSubmitMuaVatTu = () => {
    const validItems = nhapKhoRows.filter(r => r.vat_tu_id && r.so_luong > 0)
    if (validItems.length === 0) {
      showToast('Vui lòng chọn ít nhất 1 vật tư để nhập kho!', 'error')
      return
    }

    const soTien = tongTienMua > 0 ? tongTienMua : totalTienNhapKho
    if (soTien <= 0) {
      showToast('Tổng tiền mua hàng phải lớn hơn 0!', 'error')
      return
    }

    muaVatTuMutation.mutate(
      {
        so_tien: soTien,
        ghi_chu: ghiChuMua || 'Chủ tiệm mua sắm vật tư cho tiệm',
        items: validItems.map(r => ({
          vat_tu_id: r.vat_tu_id,
          ten_vat_tu: r.ten_vat_tu,
          so_luong: Number(r.so_luong),
          don_gia: Number(r.don_gia),
          thanh_tien: Number(r.thanh_tien),
          vat_tu_bien_the_id: r.vat_tu_bien_the_id,
          don_vi_tinh: r.don_vi_tinh,
          sku: r.sku,
        })),
      },
      {
        onSuccess: (res: any) => {
          showToast(res.message || 'Đã nhập kho vật tư thành công bằng tiền riêng của Chủ!', 'success')
          setShowMuaVatTuModal(false)
          setNhapKhoRows(createDefaultNhapKhoRows())
          setTongTienMua(0)
          setGhiChuMua('')
        },
        onError: (err: any) => showToast(err.message, 'error'),
      }
    )
  }

  // Submit Cấp Quỹ Két
  const handleSubmitCapQuy = () => {
    if (tienCapQuy <= 0) {
      showToast('Số tiền cấp quỹ phải lớn hơn 0!', 'error')
      return
    }

    capQuyMutation.mutate(
      {
        so_tien: tienCapQuy,
        ghi_chu: ghiChuCapQuy,
        ca_id: currentShiftData?.ca?.id,
        nhan_vien_nhan: currentShiftData?.ca?.nhan_vien_mo_ca || 'Thu ngân trực ca',
        nhan_vien_nhan_id: currentShiftData?.ca?.nhan_vien_mo_ca_id,
      },
      {
        onSuccess: (res: any) => {
          showToast(res.message || 'Đã cấp quỹ vào két của tiệm thành công!', 'success')
          setShowCapQuyModal(false)
          setTienCapQuy(2000000)
        },
        onError: (err: any) => showToast(err.message, 'error'),
      }
    )
  }

  // Xác nhận xóa phiếu
  const handleConfirmDelete = () => {
    if (!deletingId) return
    xoaPhieuMutation.mutate(
      { id: deletingId },
      {
        onSuccess: () => {
          showToast('Đã xóa phiếu chi tiêu thành công!', 'success')
          setDeletingId(null)
          if (detailItem?.id === deletingId) setDetailItem(null)
        },
        onError: (err: any) => showToast(err.message, 'error'),
      }
    )
  }

  const allItems: any[] = chiTieuData?.data || []
  const stats = chiTieuData?.stats || {
    tong_tien_chi_phi: 0,
    tong_tien_mua_vat_tu: 0,
    tong_tien_cap_quy: 0,
    tong_tien_da_chi: 0,
  }

  // Lọc dữ liệu đa chiều (Thời gian + Loại nghiệp vụ + Tìm kiếm)
  const filteredItems = useMemo(() => {
    const now = new Date()
    const todayStr = now.toISOString().split('T')[0]

    return allItems.filter(item => {
      // 1. Lọc theo Loại nghiệp vụ
      if (filterType === 'chi_phi' && item.loai !== 'chi_phi') return false
      if (filterType === 'mua_vat_tu' && item.loai !== 'mua_vat_tu') return false
      if (filterType === 'cap_quy' && item.loai !== 'cap_quy_tiem') return false

      // 2. Lọc theo Khoảng thời gian
      if (timeRange !== 'all' && item.created_at) {
        const itemDate = new Date(item.created_at)
        const itemDateStr = itemDate.toISOString().split('T')[0]

        if (timeRange === 'today') {
          if (itemDateStr !== todayStr) return false
        } else if (timeRange === 'week') {
          const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
          if (itemDate < oneWeekAgo) return false
        } else if (timeRange === 'month') {
          if (itemDate.getMonth() !== now.getMonth() || itemDate.getFullYear() !== now.getFullYear()) return false
        } else if (timeRange === 'year') {
          if (itemDate.getFullYear() !== now.getFullYear()) return false
        }
      }

      // 3. Lọc theo Từ khóa tìm kiếm
      if (searchKeyword.trim()) {
        const q = searchKeyword.toLowerCase()
        const matchGhiChu = (item.ghi_chu || '').toLowerCase().includes(q)
        const matchDanhMuc = (item.danh_muc_ten || '').toLowerCase().includes(q)
        const matchNguoiChi = (item.nguoi_chi || '').toLowerCase().includes(q)
        const matchNguoiNhan = (item.nhan_vien_nhan || item.nguoi_nhan || '').toLowerCase().includes(q)
        const matchItems = (item.items || []).some((it: any) => (it.ten_vat_tu || '').toLowerCase().includes(q))
        return matchGhiChu || matchDanhMuc || matchNguoiChi || matchNguoiNhan || matchItems
      }

      return true
    }).sort((a, b) => {
      let valA: any = ''
      let valB: any = ''

      if (sortField === 'created_at') {
        valA = new Date(a.created_at || 0).getTime()
        valB = new Date(b.created_at || 0).getTime()
      } else if (sortField === 'loai') {
        valA = a.loai || ''
        valB = b.loai || ''
      } else if (sortField === 'danh_muc') {
        valA = (a.danh_muc_ten || a.ghi_chu || '').toLowerCase()
        valB = (b.danh_muc_ten || b.ghi_chu || '').toLowerCase()
      } else if (sortField === 'so_tien') {
        valA = Number(a.so_tien || 0)
        valB = Number(b.so_tien || 0)
      } else if (sortField === 'nguoi_chi') {
        valA = (a.nguoi_chi || '').toLowerCase()
        valB = (b.nguoi_chi || '').toLowerCase()
      } else if (sortField === 'tac_dong') {
        valA = a.loai || ''
        valB = b.loai || ''
      }

      if (valA < valB) return sortDirection === 'asc' ? -1 : 1
      if (valA > valB) return sortDirection === 'asc' ? 1 : -1
      return 0
    })
  }, [allItems, filterType, timeRange, searchKeyword, sortField, sortDirection])

  // Xuất file Excel
  const handleExportExcel = () => {
    if (filteredItems.length === 0) {
      showToast('Không có dữ liệu để xuất file!', 'info')
      return
    }

    const dataExport = filteredItems.map((item, idx) => ({
      STT: idx + 1,
      'Thời gian': new Date(item.created_at).toLocaleString('vi-VN'),
      'Loại nghiệp vụ':
        item.loai === 'chi_phi'
          ? 'Chi phí ngoài (Không kho)'
          : item.loai === 'mua_vat_tu'
          ? 'Mua vật tư nhập kho'
          : 'Cấp tiền quỹ cho tiệm',
      'Danh mục chi': item.danh_muc_ten || (item.loai === 'mua_vat_tu' ? 'Mua vật tư' : 'Cấp quỹ'),
      'Nội dung / Diễn giải': item.ghi_chu || '',
      'Số tiền (VNĐ)': item.so_tien || 0,
      'Hình thức': item.hinh_thuc_thanh_toan === 'tien_mat' ? 'Tiền mặt' : 'Chuyển khoản',
      'Người chi': item.nguoi_chi || 'Chủ tiệm',
      'Người nhận / Thu ngân': item.nguoi_nhan || item.nhan_vien_nhan || '',
      'Số mặt hàng kho': item.items?.length || 0,
    }))

    const ws = XLSX.utils.json_to_sheet(dataExport)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'ThuChiChuTiem')
    XLSX.writeFile(wb, `ThuChi_ChuTiem_${new Date().toISOString().split('T')[0]}.xlsx`)
    showToast('Đã xuất file Excel thu chi Chủ tiệm thành công!', 'success')
  }

  if (!isMounted || isLoading) {
    return <LoadingSpinner label="Đang tải dữ liệu thu chi & nguồn vốn của Chủ tiệm..." minHeight="min-h-[400px]" />
  }

  return (
    <div className="space-y-4 sm:space-y-6 pb-16">
      {/* ========================================================================= */}
      {/* 1. HEADER BAR HÀNH ĐỘNG NHANH (TƯƠNG TỰ PAGE THU CHI) */}
      {/* ========================================================================= */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 sm:p-5 shadow-2xs">
        <div>
          <div className="flex items-center space-x-1.5 text-indigo-600 dark:text-indigo-400 mb-0.5">
            <Landmark className="w-3.5 h-3.5" />
            <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wider font-mono">PHÂN HỆ CHỦ TIỆM</span>
            <span className="text-slate-300 dark:text-slate-700">•</span>
            <span className="px-2 py-0.2 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 rounded text-[10px] font-bold border border-indigo-200 dark:border-indigo-800">
              Dòng Vốn Riêng Của Chủ
            </span>
          </div>
          <h1 className="text-base sm:text-xl font-bold text-slate-900 dark:text-white tracking-tight">
            Sổ Thu Chi & Chi Tiêu Chủ Tiệm
          </h1>
          <p className="hidden sm:block text-xs text-slate-500 font-medium mt-0.5">
            Quản lý vốn riêng của Chủ: Ghi nhận chi phí hoạt động (không nhập kho), mua vật tư salon và cấp tiền quỹ két
          </p>
        </div>

        {/* 3 NÚT HÀNH ĐỘNG NHANH NỔI BẬT */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {/* Nút 1: Lập Phiếu Chi Phí (Option mới: Không nhập kho) */}
          <button
            onClick={() => {
              setChiPhiSoTien(0)
              setChiPhiGhiChu('')
              setChiPhiNguoiNhan('')
              setChiPhiDanhMuc(danhMucList[0] || 'Thuê mặt bằng salon')
              setShowChiPhiModal(true)
            }}
            className="px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl shadow-2xs transition-all cursor-pointer flex items-center space-x-1.5 active:scale-95"
            title="Ghi nhận các chi phí vận hành (mặt bằng, điện nước, marketing...) không ảnh hưởng đến tồn kho"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>+ Chi Phí Ngoài</span>
          </button>

          {/* Nút 2: Mua Vật Tư Nhập Kho */}
          <button
            onClick={() => {
              setNhapKhoRows(createDefaultNhapKhoRows())
              setTongTienMua(0)
              setGhiChuMua('')
              setShowMuaVatTuModal(true)
            }}
            className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-2xs transition-all cursor-pointer flex items-center space-x-1.5 active:scale-95"
            title="Chủ bỏ tiền túi mua sắm vật tư, tự động cộng số lượng tồn kho salon"
          >
            <Boxes className="w-3.5 h-3.5" />
            <span>+ Mua Vật Tư Kho</span>
          </button>

          {/* Nút 3: Cấp Quỹ Két */}
          <button
            onClick={() => {
              setTienCapQuy(2000000)
              setGhiChuCapQuy('Chủ tiệm bổ sung tiền thối & quỹ hoạt động')
              setShowCapQuyModal(true)
            }}
            className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-2xs transition-all cursor-pointer flex items-center space-x-1.5 active:scale-95"
            title="Bổ sung tiền mặt vào két thu ngân cho ca làm việc"
          >
            <Wallet className="w-3.5 h-3.5" />
            <span>+ Cấp Quỹ Két</span>
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2. LƯỚI 4 THẺ KPI DÒNG TIỀN NỔI BẬT (SLIM BORDER TƯƠNG TỰ PAGE THU CHI) */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        {/* Card 1: Chi Phí Hoạt Động (Option mới) */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 sm:px-4 sm:py-3.5 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 mb-1.5">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-400">
              Chi Phí Ngoài (Không Kho)
            </span>
            <div className="p-1.5 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300 rounded-xl">
              <ArrowDownRight className="w-3.5 h-3.5" />
            </div>
          </div>
          <div>
            <span className="text-sm sm:text-xl font-black font-mono text-rose-600 dark:text-rose-400 block truncate">
              {(stats.tong_tien_chi_phi || 0).toLocaleString()} đ
            </span>
            <span className="text-[10px] sm:text-[11px] text-slate-400 font-medium block mt-0.5 truncate">
              Mặt bằng, marketing, điện nước...
            </span>
          </div>
        </div>

        {/* Card 2: Mua Vật Tư Nhập Kho */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 sm:px-4 sm:py-3.5 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 mb-1.5">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-400">
              Mua Vật Tư Nhập Kho
            </span>
            <div className="p-1.5 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-300 rounded-xl">
              <Boxes className="w-3.5 h-3.5" />
            </div>
          </div>
          <div>
            <span className="text-sm sm:text-xl font-black font-mono text-indigo-600 dark:text-indigo-400 block truncate">
              {(stats.tong_tien_mua_vat_tu || 0).toLocaleString()} đ
            </span>
            <span className="text-[10px] sm:text-[11px] text-slate-400 font-medium block mt-0.5 truncate">
              Đã cộng số lượng tồn kho salon
            </span>
          </div>
        </div>

        {/* Card 3: Cấp Quỹ Két Cho Tiệm */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 sm:px-4 sm:py-3.5 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 mb-1.5">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              Cấp Quỹ Két Tiệm
            </span>
            <div className="p-1.5 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-300 rounded-xl">
              <Wallet className="w-3.5 h-3.5" />
            </div>
          </div>
          <div>
            <span className="text-sm sm:text-xl font-black font-mono text-emerald-600 dark:text-emerald-400 block truncate">
              {(stats.tong_tien_cap_quy || 0).toLocaleString()} đ
            </span>
            <span className="text-[10px] sm:text-[11px] text-slate-400 font-medium block mt-0.5 truncate">
              Tiền mặt đã rót vào két thu ngân
            </span>
          </div>
        </div>

        {/* Card 4: Tổng Dòng Vốn Chủ Chi */}
        <div className="bg-slate-900 text-white rounded-2xl p-3 sm:px-4 sm:py-3.5 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between opacity-80 mb-1.5">
            <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider">
              Tổng Vốn Chủ Đã Chi
            </span>
            <div className="p-1.5 bg-white/10 text-white rounded-xl">
              <Landmark className="w-3.5 h-3.5" />
            </div>
          </div>
          <div>
            <span className="text-sm sm:text-xl font-black font-mono text-white block truncate">
              {(stats.tong_tien_da_chi || 0).toLocaleString()} đ
            </span>
            <span className="text-[10px] sm:text-[11px] opacity-70 font-medium block mt-0.5 truncate">
              Toàn bộ dòng vốn Chủ đã xuất
            </span>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 3. BẢNG NHẬT KÝ THU CHI CHỦ TIỆM (BỘ LỌC & TOOLBAR CHUẨN PAGE THU CHI) */}
      {/* ========================================================================= */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-5 shadow-2xs space-y-3.5">
        {/* Hàng 1: Tiêu đề + Bộ lọc thời gian + Search + Export */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div>
            <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white flex items-center space-x-2">
              <span>Nhật Ký Dòng Tiền & Nghiệp Vụ Chủ Tiệm</span>
              <span className="px-2 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-full text-[10px] font-mono">
                {filteredItems.length} giao dịch
              </span>
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Theo dõi chi tiết các khoản chi phí không nhập kho, phiếu mua vật tư và lịch sử cấp quỹ két
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Bộ lọc thời gian: Tất cả / Hôm nay / Tuần / Tháng / Năm */}
            <div className="flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
              {[
                { id: 'all', label: 'Tất cả' },
                { id: 'today', label: 'Hôm nay' },
                { id: 'week', label: 'Tuần' },
                { id: 'month', label: 'Tháng' },
                { id: 'year', label: 'Năm' },
              ].map(t => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTimeRange(t.id as any)}
                  className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                    timeRange === t.id
                      ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs border border-slate-200 dark:border-slate-700'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Ô tìm kiếm Search */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Tìm nội dung, người nhận..."
                value={searchKeyword}
                onChange={e => setSearchKeyword(e.target.value)}
                className="pl-8 pr-7 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-indigo-500 w-40 sm:w-56"
              />
              {searchKeyword && (
                <button
                  onClick={() => setSearchKeyword('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            {/* Nút Xuất Excel */}
            <button
              onClick={handleExportExcel}
              className="px-3 py-1.5 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center space-x-1 shadow-2xs"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
              <span>Xuất Excel</span>
            </button>
          </div>
        </div>

        {/* Hàng 2: Bộ lọc phân loại Pills tương tự Page Thu Chi */}
        <div className="flex items-center flex-wrap gap-1.5 text-xs">
          {[
            { id: 'all', label: 'Tất cả nghiệp vụ' },
            { id: 'chi_phi', label: 'Chi phí ngoài (Không kho)' },
            { id: 'mua_vat_tu', label: 'Mua vật tư (Nhập kho)' },
            { id: 'cap_quy', label: 'Cấp tiền quỹ két' },
          ].map(pill => (
            <button
              key={pill.id}
              onClick={() => setFilterType(pill.id as any)}
              className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-all cursor-pointer whitespace-nowrap ${
                filterType === pill.id
                  ? 'bg-slate-900 text-white shadow-2xs'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50'
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>

        {/* Bảng dữ liệu giao dịch */}
        <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 font-bold uppercase text-[10px] tracking-wider select-none">
                  {/* Thời gian */}
                  <th
                    onClick={() => handleSort('created_at')}
                    className="py-2.5 px-3 w-[120px] cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700/50 transition-colors group"
                    title="Bấm để sắp xếp theo thời gian"
                  >
                    <div className="flex items-center space-x-1">
                      <span>Thời Gian</span>
                      {sortField === 'created_at' ? (
                        sortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-rose-600 dark:text-rose-400" /> : <ArrowDown className="w-3 h-3 text-rose-600 dark:text-rose-400" />
                      ) : (
                        <ArrowUpDown className="w-3 h-3 text-slate-300 dark:text-slate-600 group-hover:text-slate-400" />
                      )}
                    </div>
                  </th>

                  {/* Nghiệp vụ */}
                  <th
                    onClick={() => handleSort('loai')}
                    className="py-2.5 px-3 w-[130px] cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700/50 transition-colors group"
                    title="Bấm để sắp xếp theo loại nghiệp vụ"
                  >
                    <div className="flex items-center space-x-1">
                      <span>Nghiệp Vụ</span>
                      {sortField === 'loai' ? (
                        sortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-rose-600 dark:text-rose-400" /> : <ArrowDown className="w-3 h-3 text-rose-600 dark:text-rose-400" />
                      ) : (
                        <ArrowUpDown className="w-3 h-3 text-slate-300 dark:text-slate-600 group-hover:text-slate-400" />
                      )}
                    </div>
                  </th>

                  {/* Danh mục & Diễn giải */}
                  <th
                    onClick={() => handleSort('danh_muc')}
                    className="py-2.5 px-3 min-w-[220px] cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700/50 transition-colors group"
                    title="Bấm để sắp xếp theo danh mục & diễn giải"
                  >
                    <div className="flex items-center space-x-1">
                      <span>Danh Mục & Diễn Giải</span>
                      {sortField === 'danh_muc' ? (
                        sortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-rose-600 dark:text-rose-400" /> : <ArrowDown className="w-3 h-3 text-rose-600 dark:text-rose-400" />
                      ) : (
                        <ArrowUpDown className="w-3 h-3 text-slate-300 dark:text-slate-600 group-hover:text-slate-400" />
                      )}
                    </div>
                  </th>

                  {/* Số tiền */}
                  <th
                    onClick={() => handleSort('so_tien')}
                    className="py-2.5 px-3 w-[140px] text-right cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700/50 transition-colors group"
                    title="Bấm để sắp xếp theo số tiền"
                  >
                    <div className="flex items-center justify-end space-x-1">
                      <span>Số Tiền (VNĐ)</span>
                      {sortField === 'so_tien' ? (
                        sortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-rose-600 dark:text-rose-400" /> : <ArrowDown className="w-3 h-3 text-rose-600 dark:text-rose-400" />
                      ) : (
                        <ArrowUpDown className="w-3 h-3 text-slate-300 dark:text-slate-600 group-hover:text-slate-400" />
                      )}
                    </div>
                  </th>

                  {/* Người chi */}
                  <th
                    onClick={() => handleSort('nguoi_chi')}
                    className="py-2.5 px-3 w-[120px] cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700/50 transition-colors group"
                    title="Bấm để sắp xếp theo người chi"
                  >
                    <div className="flex items-center space-x-1">
                      <span>Người Chi</span>
                      {sortField === 'nguoi_chi' ? (
                        sortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-rose-600 dark:text-rose-400" /> : <ArrowDown className="w-3 h-3 text-rose-600 dark:text-rose-400" />
                      ) : (
                        <ArrowUpDown className="w-3 h-3 text-slate-300 dark:text-slate-600 group-hover:text-slate-400" />
                      )}
                    </div>
                  </th>

                  {/* Tác động két / kho */}
                  <th
                    onClick={() => handleSort('tac_dong')}
                    className="py-2.5 px-3 w-[140px] cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700/50 transition-colors group"
                    title="Bấm để sắp xếp theo tác động két / kho"
                  >
                    <div className="flex items-center space-x-1">
                      <span>Tác Động Két / Kho</span>
                      {sortField === 'tac_dong' ? (
                        sortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-rose-600 dark:text-rose-400" /> : <ArrowDown className="w-3 h-3 text-rose-600 dark:text-rose-400" />
                      ) : (
                        <ArrowUpDown className="w-3 h-3 text-slate-300 dark:text-slate-600 group-hover:text-slate-400" />
                      )}
                    </div>
                  </th>

                  <th className="py-2.5 px-3 w-[80px] text-center">Thao Tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredItems.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400 italic">
                      Không có bản ghi chi tiêu nào phù hợp với bộ lọc hiện tại.
                    </td>
                  </tr>
                ) : (
                  filteredItems.map(item => {
                    const isChiPhi = item.loai === 'chi_phi'
                    const isMuaVatTu = item.loai === 'mua_vat_tu'
                    const isCapQuy = item.loai === 'cap_quy_tiem'

                    return (
                      <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                        {/* Thời gian */}
                        <td className="py-2.5 px-3 font-mono text-slate-500 whitespace-nowrap">
                          <span
                            className="cursor-help border-b border-dotted border-slate-400"
                            title={new Date(item.created_at).toLocaleString('vi-VN')}
                          >
                            {new Date(item.created_at).toLocaleDateString('vi-VN', {
                              day: '2-digit',
                              month: '2-digit',
                              year: 'numeric',
                            })}
                          </span>
                          <span className="block text-[10px] text-slate-400">
                            {new Date(item.created_at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </td>

                        {/* Loại nghiệp vụ */}
                        <td className="py-2.5 px-3">
                          {isChiPhi && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 border border-rose-200 dark:border-rose-800 whitespace-nowrap">
                              Chi phí ngoài
                            </span>
                          )}
                          {isMuaVatTu && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 whitespace-nowrap">
                              Mua vật tư kho
                            </span>
                          )}
                          {isCapQuy && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 whitespace-nowrap">
                              Cấp quỹ két tiệm
                            </span>
                          )}
                        </td>

                        {/* Danh mục & Diễn giải */}
                        <td className="py-2.5 px-3">
                          <div>
                            <span className="font-bold text-slate-900 dark:text-white block text-xs">
                              {item.danh_muc_ten || (isMuaVatTu ? 'Mua sắm vật tư kho' : isCapQuy ? 'Cấp tiền két hoạt động' : 'Chi phí')}
                            </span>
                            <span className="text-[11px] text-slate-600 dark:text-slate-400 block mt-0.5">
                              {item.ghi_chu || '—'}
                            </span>

                            {/* Tags vật tư nếu có */}
                            {isMuaVatTu && item.items && item.items.length > 0 && (
                              <div className="flex flex-wrap items-center gap-1 mt-1">
                                {item.items.slice(0, 3).map((it: any, i: number) => (
                                  <span
                                    key={i}
                                    className="px-1.5 py-0.2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded text-[10px] border border-slate-200 dark:border-slate-700"
                                  >
                                    {it.ten_vat_tu} (x{it.so_luong})
                                  </span>
                                ))}
                                {item.items.length > 3 && (
                                  <span className="text-[10px] text-indigo-600 font-semibold">
                                    +{item.items.length - 3} món
                                  </span>
                                )}
                              </div>
                            )}

                            {/* Người nhận nếu có */}
                            {(item.nguoi_nhan || item.nhan_vien_nhan) && (
                              <span className="text-[10px] text-slate-400 block mt-0.5">
                                Người nhận: <strong className="text-slate-600 dark:text-slate-300">{item.nguoi_nhan || item.nhan_vien_nhan}</strong>
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Số tiền */}
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-xs whitespace-nowrap">
                          <span
                            className={
                              isCapQuy
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : isChiPhi
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-indigo-600 dark:text-indigo-400'
                            }
                          >
                            {(item.so_tien || 0).toLocaleString()} đ
                          </span>
                        </td>

                        {/* Người chi */}
                        <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          <span className="font-semibold text-xs block">{item.nguoi_chi || 'Chủ tiệm'}</span>
                          <span className="text-[10px] text-slate-400">
                            {item.hinh_thuc_thanh_toan === 'tien_mat' ? 'Tiền mặt' : 'Chuyển khoản'}
                          </span>
                        </td>

                        {/* Tác động két / kho */}
                        <td className="py-2.5 px-3">
                          {isChiPhi && (
                            <span className="inline-block text-[10px] font-medium text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 whitespace-nowrap">
                              Không trừ két ca • Không kho
                            </span>
                          )}
                          {isMuaVatTu && (
                            <span className="inline-block text-[10px] font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/40 px-2 py-0.5 rounded border border-indigo-200 dark:border-indigo-800 whitespace-nowrap">
                              + Tăng tồn kho ({item.items?.length || 0} món)
                            </span>
                          )}
                          {isCapQuy && (
                            <span className="inline-block text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded border border-emerald-200 dark:border-emerald-800 whitespace-nowrap">
                              + Cộng tiền vào két ca
                            </span>
                          )}
                        </td>

                        {/* Thao tác */}
                        <td className="py-2.5 px-3 text-center whitespace-nowrap">
                          <div className="flex items-center justify-center space-x-1">
                            <button
                              onClick={() => setDetailItem(item)}
                              className="p-1 text-indigo-600 hover:text-indigo-800 dark:text-indigo-400 rounded hover:bg-indigo-50 dark:hover:bg-indigo-950/50 cursor-pointer"
                              title="Xem chi tiết phiếu"
                            >
                              <Info className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => setDeletingId(item.id)}
                              className="p-1 text-slate-400 hover:text-rose-600 rounded hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                              title="Xóa phiếu này"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* MODAL 1: LẬP PHIẾU CHI PHÍ HOẠT ĐỘNG (OPTION MỚI: KHÔNG NHẬP KHO) */}
      {/* ========================================================================= */}
      {showChiPhiModal && (
        <div className="fixed inset-0 z-60 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl rounded-2xl max-w-lg w-full p-5 sm:p-6 space-y-4 my-8 max-h-[90vh] overflow-y-auto">
            {/* Header Modal */}
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 rounded-xl">
                  <ArrowDownRight className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">Lập Phiếu Chi Phí Hoạt Động</h3>
                  <p className="text-xs text-slate-500">Chi phí vận hành bằng tiền riêng của Chủ (Không nhập kho & Không trừ két)</p>
                </div>
              </div>
              <button
                onClick={() => setShowChiPhiModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form Chi Phí */}
            <div className="space-y-3.5 text-xs">
              {/* Danh mục chi phí */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-slate-700 dark:text-slate-300 font-bold">
                    Danh Mục Chi Phí <span className="text-rose-500">*</span>
                  </label>
                  <Link
                    href="/danh-muc/chi-phi"
                    target="_blank"
                    className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:underline flex items-center space-x-1"
                    title="Mở trang tự khai báo thêm / sửa danh mục chi phí"
                  >
                    <span>⚙️ Tự khai báo danh mục</span>
                  </Link>
                </div>
                <select
                  value={chiPhiDanhMuc}
                  onChange={e => setChiPhiDanhMuc(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-slate-900 dark:text-white font-bold focus:outline-none focus:ring-2 focus:ring-rose-500"
                >
                  {danhMucList.map((dm: string, idx: number) => (
                    <option key={idx} value={dm}>
                      {dm}
                    </option>
                  ))}
                  <option value="custom">-- Nhập danh mục khác tùy chỉnh --</option>
                </select>

                {chiPhiDanhMuc === 'custom' && (
                  <input
                    type="text"
                    placeholder="Nhập tên danh mục chi phí mới..."
                    value={chiPhiDanhMucCustom}
                    onChange={e => setChiPhiDanhMucCustom(e.target.value)}
                    className="w-full mt-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                    autoFocus
                  />
                )}
              </div>

              {/* Số tiền chi */}
              <div>
                <label className="text-slate-700 dark:text-slate-300 font-bold block mb-1">
                  Số Tiền Chi (VNĐ) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="0"
                  value={formatVND(chiPhiSoTien)}
                  onChange={e => setChiPhiSoTien(parseVND(e.target.value))}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 font-mono font-bold text-base text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
                <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                  {[500000, 1000000, 2000000, 5000000, 10000000].map(val => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setChiPhiSoTien(val)}
                      className="px-2 py-0.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded text-[10px] font-mono border border-slate-200 dark:border-slate-700 cursor-pointer"
                    >
                      {formatVND(val)}đ
                    </button>
                  ))}
                </div>
              </div>

              {/* Lý do / Diễn giải chi tiết */}
              <div>
                <label className="text-slate-700 dark:text-slate-300 font-bold block mb-1">
                  Lý Do / Diễn Giải Chi Tiết <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={2}
                  placeholder="Ví dụ: Tiền thuê mặt bằng tháng 11/2026, Quảng cáo chiến dịch mùa cưới..."
                  value={chiPhiGhiChu}
                  onChange={e => setChiPhiGhiChu(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              {/* Hình thức thanh toán & Người nhận */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-700 dark:text-slate-300 font-bold block mb-1">Hình Thức Thanh Toán</label>
                  <select
                    value={chiPhiHinhThuc}
                    onChange={e => setChiPhiHinhThuc(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white font-semibold focus:outline-none"
                  >
                    <option value="chuyen_khoan">Chuyển khoản ngân hàng</option>
                    <option value="tien_mat">Tiền mặt riêng của Chủ</option>
                    <option value="the">Thẻ tín dụng / Ví điện tử</option>
                  </select>
                </div>

                <div>
                  <label className="text-slate-700 dark:text-slate-300 font-bold block mb-1">Người Nhận / Đối Tác</label>
                  <input
                    type="text"
                    placeholder="Tên người nhận (nếu có)..."
                    value={chiPhiNguoiNhan}
                    onChange={e => setChiPhiNguoiNhan(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none"
                  />
                </div>
              </div>

              {/* Banner minh bạch */}
              <div className="p-3 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/60 rounded-xl text-amber-800 dark:text-amber-300 text-[11px] leading-relaxed flex items-start space-x-2">
                <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Lưu ý:</strong> Khoản chi phí này được trích từ nguồn tiền riêng của Chủ tiệm. Két tiền mặt thu ngân của ca làm việc <strong>không bị trừ tiền</strong> và kho vật tư <strong>không bị tăng tồn</strong>.
                </span>
              </div>
            </div>

            {/* Footer Buttons */}
            <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                onClick={() => setShowChiPhiModal(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                onClick={handleSubmitChiPhi}
                disabled={chiPhiMutation.isPending}
                className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl shadow-2xs transition-colors cursor-pointer flex items-center space-x-1.5"
              >
                <span>{chiPhiMutation.isPending ? 'Đang lưu...' : 'Ghi Nhận Chi Phí'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: MUA VẬT TƯ NHẬP KHO (TỰ ĐỘNG CỘNG TỒN KHO) */}
      {/* ========================================================================= */}
      {showMuaVatTuModal && (
        <div className="fixed inset-0 z-60 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl rounded-2xl max-w-3xl w-full p-5 sm:p-6 space-y-4 my-8 max-h-[90vh] overflow-y-auto">
            {/* Header Modal */}
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 rounded-xl">
                  <Boxes className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">Mua Vật Tư Nhập Kho Bằng Tiền Chủ</h3>
                  <p className="text-xs text-slate-500">Tự động tăng tồn kho salon • Két tiền thu ngân không bị trừ</p>
                </div>
              </div>
              <button
                onClick={() => setShowMuaVatTuModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Bảng nhập kho */}
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-800 dark:text-slate-200">Danh Sách Vật Tư Nhập Kho:</span>
                <span className="text-slate-500 font-mono">
                  Tổng tiền tính theo dòng: <strong className="text-indigo-600">{formatVND(totalTienNhapKho)} VNĐ</strong>
                </span>
              </div>

              <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden bg-slate-50/50 dark:bg-slate-800/40">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold uppercase text-[10px] tracking-wider">
                        <th className="py-2 px-3 min-w-[220px]">Tên Vật Tư & Đặc Tính</th>
                        <th className="py-2 px-3 w-[85px] text-center">Số Lượng</th>
                        <th className="py-2 px-3 w-[120px] text-right">Đơn Giá</th>
                        <th className="py-2 px-3 w-[120px] text-right">Thành Tiền</th>
                        <th className="py-2 px-2 w-[35px] text-center"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {nhapKhoRows.map((row, index) => (
                        <tr key={row.id} className="hover:bg-white dark:hover:bg-slate-800/60 transition-colors">
                          <td className="py-2 px-3">
                            {row.vat_tu_id ? (
                              <div className="flex items-center justify-between p-1.5 bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 rounded-lg">
                                <div className="min-w-0 pr-2">
                                  <p className="font-bold text-slate-900 dark:text-white text-xs truncate">{row.ten_vat_tu}</p>
                                  <div className="flex items-center space-x-1.5 text-[10px] text-slate-500">
                                    {row.sku && <span className="font-mono bg-white dark:bg-slate-900 px-1 rounded border">{row.sku}</span>}
                                    {row.don_vi_tinh && <span>({row.don_vi_tinh})</span>}
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPickingRowIndex(index)
                                    setShowSelectStockModal(true)
                                  }}
                                  className="text-[11px] font-bold text-indigo-700 dark:text-indigo-400 hover:underline shrink-0 cursor-pointer"
                                >
                                  Đổi
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setPickingRowIndex(index)
                                  setShowSelectStockModal(true)
                                }}
                                className="w-full text-left px-3 py-1.5 bg-white dark:bg-slate-900 hover:bg-indigo-50/60 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-400 hover:text-indigo-700 font-medium text-xs flex items-center justify-between cursor-pointer"
                              >
                                <span className="truncate">Bấm để chọn tên & đặc tính...</span>
                                <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              </button>
                            )}
                          </td>

                          <td className="py-2 px-3 text-center">
                            <input
                              type="number"
                              min="1"
                              value={row.so_luong || ''}
                              onChange={e => handleUpdateNhapKhoRow(index, 'so_luong', Math.max(1, parseInt(e.target.value) || 1))}
                              disabled={!row.vat_tu_id}
                              className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 text-center font-mono font-bold text-slate-900 dark:text-white focus:outline-none"
                            />
                          </td>

                          <td className="py-2 px-3 text-right">
                            <input
                              type="text"
                              placeholder="0"
                              value={formatVND(row.don_gia)}
                              onChange={e => handleUpdateNhapKhoRow(index, 'don_gia', parseVND(e.target.value))}
                              disabled={!row.vat_tu_id}
                              className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 text-right font-mono font-bold text-slate-900 dark:text-white focus:outline-none"
                            />
                          </td>

                          <td className="py-2 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                            {formatVND(row.thanh_tien)} đ
                          </td>

                          <td className="py-2 px-2 text-center">
                            <button
                              type="button"
                              onClick={() => handleRemoveNhapKhoRow(index)}
                              className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="p-2 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-700 flex justify-between items-center">
                  <button
                    type="button"
                    onClick={handleAddNhapKhoRow}
                    className="text-xs font-bold text-indigo-600 hover:text-indigo-800 flex items-center space-x-1 cursor-pointer px-2 py-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ Thêm dòng vật tư</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTongTienMua(totalTienNhapKho)}
                    className="text-[11px] font-bold text-indigo-600 hover:underline cursor-pointer"
                  >
                    ⚡ Lấy tổng tiền bảng nhập kho ({formatVND(totalTienNhapKho)}đ)
                  </button>
                </div>
              </div>

              {/* Tổng tiền & Ghi chú */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div>
                  <label className="text-slate-700 dark:text-slate-300 font-bold block mb-1">
                    Tổng Tiền Mua Hàng Thực Tế (VNĐ) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formatVND(tongTienMua || totalTienNhapKho)}
                    onChange={e => setTongTienMua(parseVND(e.target.value))}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 font-mono font-bold text-base text-slate-900 dark:text-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-slate-700 dark:text-slate-300 font-bold block mb-1">Ghi Chú Đơn Mua</label>
                  <input
                    type="text"
                    placeholder="Ví dụ: Mua sỉ đợt 1 tại đại lý, ship cod..."
                    value={ghiChuMua}
                    onChange={e => setGhiChuMua(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Footer Buttons */}
            <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                onClick={() => setShowMuaVatTuModal(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                onClick={handleSubmitMuaVatTu}
                disabled={muaVatTuMutation.isPending}
                className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-2xs transition-colors cursor-pointer flex items-center space-x-1.5"
              >
                <span>{muaVatTuMutation.isPending ? 'Đang lưu...' : 'Xác Nhận Nhập Kho'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 3: CẤP QUỸ TIỀN MẶT CHO TIỆM */}
      {/* ========================================================================= */}
      {showCapQuyModal && (
        <div className="fixed inset-0 z-60 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl rounded-2xl max-w-md w-full p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 rounded-xl">
                  <Wallet className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">Cấp Quỹ Tiền Mặt Cho Tiệm</h3>
                  <p className="text-xs text-slate-500">Rót tiền vào két thu ngân • Tự động sinh phiếu thu trong ca</p>
                </div>
              </div>
              <button onClick={() => setShowCapQuyModal(false)} className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3.5 text-xs">
              <div>
                <label className="text-slate-700 dark:text-slate-300 font-bold block mb-1">
                  Số Tiền Cấp Quỹ (VNĐ) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={formatVND(tienCapQuy)}
                  onChange={e => setTienCapQuy(parseVND(e.target.value))}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 font-mono font-bold text-base text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                  {[1000000, 2000000, 3000000, 5000000].map(val => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setTienCapQuy(val)}
                      className="px-2 py-0.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 rounded text-[10px] font-mono border border-slate-200 dark:border-slate-700 cursor-pointer"
                    >
                      {formatVND(val)}đ
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-slate-700 dark:text-slate-300 font-bold block mb-1">Lý Do / Ghi Chú Cấp Quỹ</label>
                <input
                  type="text"
                  value={ghiChuCapQuy}
                  onChange={e => setGhiChuCapQuy(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2 text-slate-900 dark:text-white focus:outline-none"
                />
              </div>

              {currentShiftData?.ca ? (
                <div className="p-3 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/60 rounded-xl text-emerald-800 dark:text-emerald-300 text-[11px] leading-relaxed">
                  ✓ Tiền sẽ được ghi nhận vào két của <strong>{currentShiftData.ca.ten_ca}</strong> (Thu ngân trực: {currentShiftData.ca.nhan_vien_mo_ca}).
                </div>
              ) : (
                <div className="p-3 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/60 rounded-xl text-amber-800 dark:text-amber-300 text-[11px] leading-relaxed">
                  ⚠️ Hiện tại chưa có ca nào đang mở. Khoản cấp quỹ sẽ được lưu vào hệ thống và sẵn sàng bàn giao cho ca tiếp theo.
                </div>
              )}
            </div>

            <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                onClick={() => setShowCapQuyModal(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                onClick={handleSubmitCapQuy}
                disabled={capQuyMutation.isPending}
                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-2xs transition-colors cursor-pointer flex items-center space-x-1.5"
              >
                <span>{capQuyMutation.isPending ? 'Đang lưu...' : 'Xác Nhận Cấp Quỹ'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 4: XEM CHI TIẾT BÚT TOÁN CHỦ TIỆM */}
      {/* ========================================================================= */}
      {detailItem && (
        <div className="fixed inset-0 z-60 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl rounded-2xl max-w-lg w-full p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center space-x-2">
                <Receipt className="w-5 h-5 text-indigo-600" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white">Chi Tiết Phiếu Thu Chi Chủ Tiệm</h3>
              </div>
              <button onClick={() => setDetailItem(null)} className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200/80 dark:border-slate-700">
                <div>
                  <span className="text-slate-400 block text-[10px]">Mã Giao Dịch</span>
                  <span className="font-mono font-bold text-slate-800 dark:text-slate-200 text-xs">{detailItem.id}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Thời Gian</span>
                  <span className="font-mono font-bold text-slate-800 dark:text-slate-200 text-xs">
                    {new Date(detailItem.created_at).toLocaleString('vi-VN')}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Loại Nghiệp Vụ</span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {detailItem.loai === 'chi_phi'
                      ? 'Chi phí ngoài (Không kho)'
                      : detailItem.loai === 'mua_vat_tu'
                      ? 'Mua vật tư nhập kho'
                      : 'Cấp tiền quỹ cho tiệm'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">Tổng Số Tiền</span>
                  <span className="font-mono font-black text-sm text-indigo-600 dark:text-indigo-400">
                    {(detailItem.so_tien || 0).toLocaleString()} VNĐ
                  </span>
                </div>
              </div>

              <div>
                <span className="text-slate-500 font-semibold block mb-0.5">Danh Mục & Diễn Giải:</span>
                <p className="p-2.5 bg-slate-50 dark:bg-slate-800 rounded-xl text-slate-800 dark:text-slate-200 font-medium">
                  {detailItem.danh_muc_ten ? `[${detailItem.danh_muc_ten}] ` : ''}
                  {detailItem.ghi_chu || '—'}
                </p>
              </div>

              {/* Danh sách vật tư nếu là mua vật tư */}
              {detailItem.loai === 'mua_vat_tu' && detailItem.items && detailItem.items.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <span className="text-slate-500 font-semibold block">Danh Sách Mặt Hàng Đã Nhập Kho ({detailItem.items.length}):</span>
                  <div className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-bold text-[10px] uppercase">
                        <tr>
                          <th className="p-2">Tên Mặt Hàng</th>
                          <th className="p-2 text-center">SL</th>
                          <th className="p-2 text-right">Đơn Giá</th>
                          <th className="p-2 text-right">Thành Tiền</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {detailItem.items.map((it: any, i: number) => (
                          <tr key={i}>
                            <td className="p-2 font-medium">{it.ten_vat_tu}</td>
                            <td className="p-2 text-center font-mono">{it.so_luong}</td>
                            <td className="p-2 text-right font-mono">{(it.don_gia || 0).toLocaleString()}đ</td>
                            <td className="p-2 text-right font-mono font-bold">{(it.thanh_tien || 0).toLocaleString()}đ</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-between items-center pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                onClick={() => {
                  setDeletingId(detailItem.id)
                }}
                className="text-xs text-rose-600 font-bold hover:underline cursor-pointer flex items-center space-x-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Xóa phiếu này</span>
              </button>
              <button
                onClick={() => setDetailItem(null)}
                className="px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-bold cursor-pointer hover:bg-slate-800"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 5: XÁC NHẬN XÓA PHIẾU */}
      {/* ========================================================================= */}
      {deletingId && (
        <div className="fixed inset-0 z-70 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl rounded-2xl max-w-sm w-full p-5 space-y-4">
            <div className="flex items-center space-x-2.5 text-rose-600">
              <AlertCircle className="w-6 h-6" />
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Xác Nhận Xóa Phiếu</h3>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Bạn có chắc chắn muốn xóa phiếu chi tiêu này không? Nếu là phiếu mua vật tư, số lượng tồn kho tương ứng sẽ được hoàn lại tự động.
            </p>
            <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                onClick={() => setDeletingId(null)}
                className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Hủy
              </button>
              <button
                onClick={handleConfirmDelete}
                disabled={xoaPhieuMutation.isPending}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl cursor-pointer"
              >
                {xoaPhieuMutation.isPending ? 'Đang xóa...' : 'Xác Nhận Xóa'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL CHỌN VẬT TƯ & ĐẶC TÍNH */}
      {/* ========================================================================= */}
      {showSelectStockModal && (
        <VatTuDacTinhSelector
          isOpen={showSelectStockModal}
          onClose={() => {
            setShowSelectStockModal(false)
            setPickingRowIndex(null)
          }}
          onSelect={(selectedStock: any) => {
            if (pickingRowIndex !== null) {
              handleUpdateNhapKhoRow(pickingRowIndex, 'vat_tu_id', selectedStock.vatTuId || selectedStock.vat_tu_id)
              handleUpdateNhapKhoRow(pickingRowIndex, 'ten_vat_tu', selectedStock.tenVatTu || selectedStock.ten_hien_thi)
              handleUpdateNhapKhoRow(pickingRowIndex, 'don_gia', selectedStock.donGia ?? selectedStock.gia_nhap ?? 0)
              handleUpdateNhapKhoRow(pickingRowIndex, 'vat_tu_bien_the_id', selectedStock.bienTheId || selectedStock.bien_the_id)
              handleUpdateNhapKhoRow(pickingRowIndex, 'don_vi_tinh', selectedStock.donViTinh || selectedStock.don_vi_tinh)
              handleUpdateNhapKhoRow(pickingRowIndex, 'sku', selectedStock.sku)
            }
            setShowSelectStockModal(false)
            setPickingRowIndex(null)
          }}
        />
      )}
    </div>
  )
}
