'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import {
  Clock,
  AlertCircle,
  CheckCircle2,
  Lock,
  Unlock,
  Plus,
  ArrowRight,
  DollarSign,
  FileSpreadsheet,
  Upload,
  RefreshCw,
  X,
  Calendar,
  User,
  Filter,
  Check,
  Ban,
  FileText,
  Printer,
  ChevronRight,
  AlertTriangle,
  Wallet,
  Coins,
  Boxes,
  Search,
  Trash2,
  Sparkles,
  PlusCircle,
  Package,
  Users,
  ArrowDownRight,
  ArrowUpRight,
  CreditCard,
  ShieldCheck,
  Info,
  Edit3,
  Landmark,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
} from 'lucide-react'
import * as XLSX from 'xlsx'
import { formatVND, parseVND } from '@/lib/format-utils'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { useToast } from '@/components/ui/Toast'
import {
  useCurrentShiftQuery,
  useOpenShiftMutation,
  useCloseShiftMutation,
  useUpdateTonDauMutation,
  useApproveShiftMutation,
  useShiftHistoryQuery,
  useCashbookCategoriesQuery,
  useCreatePhieuThuChiMutation,
  useCancelPhieuThuChiMutation,
  useInventoryQuery,
  useAddStockMutation,
  useAddStockWithVariantsMutation,
  useStaffQuery,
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
  { id: 'row-4', vat_tu_id: '', ten_vat_tu: '', so_luong: 1, don_gia: 0, thanh_tien: 0 },
  { id: 'row-5', vat_tu_id: '', ten_vat_tu: '', so_luong: 1, don_gia: 0, thanh_tien: 0 },
]

export default function ThuChiPage() {
  // Query Hooks
  const { data: currentShiftData, isLoading: isShiftLoading } = useCurrentShiftQuery()
  const openShiftMutation = useOpenShiftMutation()
  const closeShiftMutation = useCloseShiftMutation()
  const updateTonDauMutation = useUpdateTonDauMutation()
  const approveShiftMutation = useApproveShiftMutation()
  const createPhieuMutation = useCreatePhieuThuChiMutation()
  const cancelPhieuMutation = useCancelPhieuThuChiMutation()
  const { data: categoriesData } = useCashbookCategoriesQuery()
  const { data: staffList = [] } = useStaffQuery()

  // Main Tabs: 'current' | 'history' | 'summary'
  const [activeTab, setActiveTab] = useState<'current' | 'history' | 'summary'>('current')

  // History Filter
  const [historyTuDate, setHistoryTuDate] = useState('')
  const [historyDenDate, setHistoryDenDate] = useState('')
  const [historyOnlyLech, setHistoryOnlyLech] = useState(false)
  const { data: historyData, isLoading: isHistoryLoading } = useShiftHistoryQuery({
    tu: historyTuDate,
    den: historyDenDate,
    co_lech: historyOnlyLech,
  })

  // Toast
  const { showToast } = useToast()

  // User Role Check (Phân quyền Thu Ngân)
  const [userRole, setUserRole] = useState<'chu_tiem' | 'le_tan' | 'ky_thuat_vien'>('le_tan')
  const [currentUserName, setCurrentUserName] = useState<string>('Thu ngân')

  useEffect(() => {
    const cookieHeader = typeof document !== 'undefined' ? document.cookie : ''
    const match = cookieHeader.match(/(?:^|;\s*)ths_current_user=([^;]+)/)
    if (match) {
      try {
        const parsed = JSON.parse(decodeURIComponent(match[1]))
        if (parsed.vai_tro) setUserRole(parsed.vai_tro)
        if (parsed.ho_ten) setCurrentUserName(parsed.ho_ten)
      } catch { }
    }
  }, [])

  // Phân quyền Thu Ngân: Chủ tiệm hoặc Lễ tân/Thu ngân
  const isCashier = userRole === 'chu_tiem' || userRole === 'le_tan'
  const isOwner = userRole === 'chu_tiem'

  const activeShift = currentShiftData?.ca
  const soQuy = currentShiftData?.so_quy
  const categories = categoriesData?.categories || []

  // Open Shift State & Staff Attendance (Đơn giản hóa Mở Ca + Điểm danh)
  const [showOpenModal, setShowOpenModal] = useState(false)
  const [openTenCa, setOpenTenCa] = useState('Ca Sáng')
  const [openTonDau, setOpenTonDau] = useState(0)
  const [openLyDoLech, setOpenLyDoLech] = useState('')
  const [openStaffIds, setOpenStaffIds] = useState<string[]>([])

  // Sync opening cash suggestion
  useEffect(() => {
    if (currentShiftData?.ton_dau_goi_y !== undefined) {
      setOpenTonDau(currentShiftData.ton_dau_goi_y)
    }
  }, [currentShiftData])

  // Tự động chọn tất cả nhân viên đang làm việc khi danh sách nhân viên tải xong
  useEffect(() => {
    if (staffList.length > 0 && openStaffIds.length === 0) {
      setOpenStaffIds(staffList.map(s => s.id))
    }
  }, [staffList])

  // Filter Cashbook Items in Current Shift (Mặc định: Hôm nay - Today)
  const [cashbookFilter, setCashbookFilter] = useState<'all' | 'phieu_thu' | 'phieu_chi' | 'bill' | 'chuyen_khoan' | 'the' | 'nap_the' | 'cancelled'>('all')
  const [cashbookTimeRange, setCashbookTimeRange] = useState<'all' | 'today' | 'week' | 'month' | 'year'>('today')
  const [cashbookSearch, setCashbookSearch] = useState('')

  // Trạng thái Sắp xếp (Sorting) các cột trong bảng Sổ quỹ thu chi
  const [cashbookSortField, setCashbookSortField] = useState<string>('time')
  const [cashbookSortDirection, setCashbookSortDirection] = useState<'asc' | 'desc'>('desc')

  const handleCashbookSort = (field: string) => {
    if (cashbookSortField === field) {
      setCashbookSortDirection(prev => (prev === 'asc' ? 'desc' : 'asc'))
    } else {
      setCashbookSortField(field)
      setCashbookSortDirection(
        field === 'time' || field === 'thu_tien_mat' || field === 'chi_tien_mat' || field === 'chuyen_khoan' || field === 'quet_the' || field === 'ton_ket'
          ? 'desc'
          : 'asc'
      )
    }
  }

  // Edit Opening Balance Modal State
  const [showEditTonDauModal, setShowEditTonDauModal] = useState(false)
  const [editingTonDauValue, setEditingTonDauValue] = useState(617000)

  // Create Voucher Modal State
  const [showVoucherModal, setShowVoucherModal] = useState(false)
  const [voucherLoai, setVoucherLoai] = useState<'thu' | 'chi'>('chi')
  const [voucherDanhMucId, setVoucherDanhMucId] = useState('')
  const [voucherSoTien, setVoucherSoTien] = useState(0)
  const [voucherLyDo, setVoucherLyDo] = useState('')

  // Inventory & Nhập Kho State trong Phiếu Chi
  const { data: inventoryData = [] } = useInventoryQuery()
  const addStockMutation = useAddStockMutation()
  const [nhapKhoRows, setNhapKhoRows] = useState<NhapKhoRow[]>(createDefaultNhapKhoRows())

  // Sub-page: Modal Chọn Tên Vật Tư & Đặc Tính
  const [showSelectStockModal, setShowSelectStockModal] = useState(false)
  const [pickingRowIndex, setPickingRowIndex] = useState<number | null>(null)
  const [stockSearchKeyword, setStockSearchKeyword] = useState('')

  // Close Shift Simple 1-Step Modal State (BỎ 4 BƯỚC RƯỜM RÀ, CHỈ CÒN 1 BƯỚC)
  const [showCloseModal, setShowCloseModal] = useState(false)
  const [closeTonThucTe, setCloseTonThucTe] = useState(0)
  const [closeTienDeLai, setCloseTienDeLai] = useState(0)
  const [closeLyDoChenhLech, setCloseLyDoChenhLech] = useState('')

  // View Past Shift Detail Modal
  const [selectedShiftForDetail, setSelectedShiftForDetail] = useState<any>(null)
  const [pastShiftCashbook, setPastShiftCashbook] = useState<any>(null)

  // Cancel Voucher Modal
  const [cancelVoucherId, setCancelVoucherId] = useState<string | null>(null)
  const [cancelLyDoText, setCancelLyDoText] = useState('')

  // Auto pick first category when modal opens
  useEffect(() => {
    if (showVoucherModal && categories.length > 0) {
      const matchCat = categories.find((c: any) => c.loai === voucherLoai)
      if (matchCat) setVoucherDanhMucId(matchCat.id)
    }
  }, [showVoucherModal, voucherLoai, categories])

  // Handlers cho bảng Nhập Kho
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

  const handleOpenSelectStock = (index: number) => {
    setPickingRowIndex(index)
    setStockSearchKeyword('')
    setShowSelectStockModal(true)
  }

  // Tính tổng tiền các dòng nhập kho
  const totalTienNhapKho = nhapKhoRows
    .filter(r => r.vat_tu_id && r.so_luong > 0)
    .reduce((sum, r) => sum + (r.thanh_tien || 0), 0)

  // Toggle nhân viên trong checklist điểm danh
  const toggleStaffAttendance = (id: string) => {
    setOpenStaffIds(prev =>
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    )
  }

  // Handle Open Shift Submit (Đơn giản hóa: Tên ca + Tồn két + Điểm danh)
  const handleOpenShiftSubmit = () => {
    if (!isCashier) {
      showToast('Chỉ Thu Ngân hoặc Quản lý mới có quyền mở ca làm việc!', 'error')
      return
    }

    const tonGoiY = currentShiftData?.ton_dau_goi_y ?? 0
    if (openTonDau !== tonGoiY && !openLyDoLech.trim()) {
      showToast('Số tiền tồn đầu khác tiền để lại ca trước. Vui lòng nhập lý do giải trình lệch bàn giao!', 'error')
      return
    }

    const selectedStaffNames = staffList
      .filter(s => openStaffIds.includes(s.id))
      .map(s => s.ho_ten)

    openShiftMutation.mutate(
      {
        ten_ca: openTenCa,
        ton_dau: openTonDau,
        ly_do_lech_ban_giao: openLyDoLech,
        danh_sach_nhan_vien: selectedStaffNames,
      },
      {
        onSuccess: () => {
          showToast(`Đã mở ${openTenCa} và điểm danh ${selectedStaffNames.length} nhân viên thành công!`, 'success')
          setShowOpenModal(false)
        },
        onError: (err) => showToast(err.message, 'error'),
      }
    )
  }

  // Handle Update Ton Dau of Open Shift
  const handleUpdateTonDauSubmit = () => {
    if (!isCashier) {
      showToast('Chỉ Thu Ngân hoặc Quản lý mới có quyền chỉnh sửa tồn đầu!', 'error')
      return
    }
    if (editingTonDauValue < 0) {
      showToast('Số tiền tồn đầu không được âm!', 'error')
      return
    }
    updateTonDauMutation.mutate(
      { ton_dau: editingTonDauValue },
      {
        onSuccess: () => {
          showToast(`Đã điều chỉnh tồn đầu ca thành ${editingTonDauValue.toLocaleString()} đ thành công!`, 'success')
          setShowEditTonDauModal(false)
        },
        onError: (err) => showToast(err.message || 'Lỗi cập nhật tồn đầu', 'error'),
      }
    )
  }

  // Handle Start Close Shift (Đơn giản 1 bước duy nhất)
  const handleStartCloseShift = () => {
    if (!isCashier) {
      showToast('Chỉ Thu Ngân mới có quyền kết ca!', 'error')
      return
    }
    const tonLyThuyet = soQuy?.ton_ly_thuyet || 0
    setCloseTonThucTe(tonLyThuyet) // Mặc định khớp tồn sổ sách
    setCloseTienDeLai(activeShift?.ton_dau || 500000) // Mặc định để lại bằng tồn đầu
    setCloseLyDoChenhLech('')
    setShowCloseModal(true)
  }

  // Submit Close Shift 1-Step
  const handleCloseShiftSubmit = () => {
    if (!activeShift) return
    const tonLyThuyet = soQuy?.ton_ly_thuyet || 0
    const chenhLech = closeTonThucTe - tonLyThuyet

    if (chenhLech !== 0 && !closeLyDoChenhLech.trim()) {
      showToast(`Chênh lệch két ${chenhLech.toLocaleString()}đ. Bắt buộc nhập lý do giải trình!`, 'error')
      return
    }

    closeShiftMutation.mutate(
      {
        caId: activeShift.id,
        payload: {
          ton_thuc_te: closeTonThucTe,
          tien_de_lai: closeTienDeLai,
          ly_do_chenh_lech: closeLyDoChenhLech,
        },
      },
      {
        onSuccess: () => {
          showToast('Đã kết thúc ca làm việc và ghi nhận số tiền bàn giao thành công!', 'success')
          setShowCloseModal(false)
        },
        onError: (err) => showToast(err.message, 'error'),
      }
    )
  }

  // Handle Create Voucher
  const handleCreateVoucherSubmit = () => {
    if (!voucherDanhMucId) {
      showToast('Vui lòng chọn danh mục thu/chi', 'error')
      return
    }
    if (voucherSoTien <= 0) {
      showToast('Số tiền phải lớn hơn 0', 'error')
      return
    }
    if (!voucherLyDo.trim()) {
      showToast('Vui lòng nhập lý do / diễn giải', 'error')
      return
    }

    const validItems = voucherLoai === 'chi'
      ? nhapKhoRows
        .filter(r => r.vat_tu_id && r.so_luong > 0)
        .map(r => ({
          vat_tu_id: r.vat_tu_id,
          ten_vat_tu: r.ten_vat_tu,
          so_luong: Number(r.so_luong),
          don_gia: Number(r.don_gia),
          thanh_tien: Number(r.so_luong) * Number(r.don_gia),
          vat_tu_bien_the_id: r.vat_tu_bien_the_id,
        }))
      : []

    createPhieuMutation.mutate(
      {
        loai: voucherLoai,
        danh_muc_id: voucherDanhMucId,
        so_tien: voucherSoTien,
        ly_do: voucherLyDo,
        items_nhap_kho: validItems.length > 0 ? validItems : undefined,
      },
      {
        onSuccess: () => {
          showToast(
            `Đã tạo phiếu ${voucherLoai === 'thu' ? 'Thu' : 'Chi'} thành công!${validItems.length > 0 ? ` (Đã nhập kho ${validItems.length} vật tư)` : ''
            }`,
            'success'
          )
          setShowVoucherModal(false)
          setVoucherSoTien(0)
          setVoucherLyDo('')
          setNhapKhoRows(createDefaultNhapKhoRows())
        },
        onError: (err) => showToast(err.message, 'error'),
      }
    )
  }

  // Handle Cancel Voucher
  const handleCancelVoucherSubmit = () => {
    if (!cancelVoucherId || !cancelLyDoText.trim()) {
      showToast('Vui lòng nhập lý do hủy phiếu', 'error')
      return
    }

    cancelPhieuMutation.mutate(
      { phieuId: cancelVoucherId, ly_do_huy: cancelLyDoText },
      {
        onSuccess: () => {
          showToast('Đã hủy phiếu thu/chi thành công!', 'success')
          setCancelVoucherId(null)
          setCancelLyDoText('')
        },
        onError: (err) => showToast(err.message, 'error'),
      }
    )
  }

  // Filter Cashbook Items
  const filteredButToan = (soQuy?.but_toan || []).filter((item: any) => {
    // 1. Lọc theo tab
    let passTab = true
    if (cashbookFilter === 'phieu_thu') passTab = item.nguon === 'phieu_thu'
    else if (cashbookFilter === 'phieu_chi') passTab = item.nguon === 'phieu_chi' || item.nguon === 'tra_tip'
    else if (cashbookFilter === 'bill') passTab = item.nguon === 'bill' || item.nguon === 'bill_hoan'
    else if (cashbookFilter === 'chuyen_khoan') passTab = (item.chuyen_khoan > 0 || item.transfer_amount > 0)
    else if (cashbookFilter === 'the') passTab = (item.quet_the > 0 || item.card_amount > 0)
    else if (cashbookFilter === 'nap_the') passTab = item.nguon === 'nap_the'
    else if (cashbookFilter === 'cancelled') passTab = Boolean(item.is_cancelled)

    if (!passTab) return false

    // 1b. Lọc theo khoảng thời gian (Ngày / Tuần / Tháng / Năm / Tất cả)
    if (cashbookTimeRange !== 'all') {
      const dateStr = item.created_at || (activeShift?.ngay ? `${activeShift.ngay}T${item.gio || '00:00'}` : null)
      if (dateStr) {
        const itemDate = new Date(dateStr)
        if (!isNaN(itemDate.getTime())) {
          const now = new Date()
          if (cashbookTimeRange === 'today') {
            const isSameDay =
              itemDate.getFullYear() === now.getFullYear() &&
              itemDate.getMonth() === now.getMonth() &&
              itemDate.getDate() === now.getDate()
            if (!isSameDay) return false
          } else if (cashbookTimeRange === 'week') {
            const startOfWeek = new Date(now)
            const day = startOfWeek.getDay() || 7 // Thứ 2 = 1, CN = 7
            startOfWeek.setDate(now.getDate() - day + 1)
            startOfWeek.setHours(0, 0, 0, 0)
            if (itemDate < startOfWeek) return false
          } else if (cashbookTimeRange === 'month') {
            const isSameMonth =
              itemDate.getFullYear() === now.getFullYear() &&
              itemDate.getMonth() === now.getMonth()
            if (!isSameMonth) return false
          } else if (cashbookTimeRange === 'year') {
            if (itemDate.getFullYear() !== now.getFullYear()) return false
          }
        }
      }
    }

    // 2. Lọc theo search
    if (cashbookSearch.trim()) {
      const q = cashbookSearch.toLowerCase()
      const matchDienGiai = (item.dien_giai || '').toLowerCase().includes(q)
      const matchNguon = (item.nguon || '').toLowerCase().includes(q)
      const matchDanhMuc = (item.danh_muc || '').toLowerCase().includes(q)
      const matchId = (item.id || '').toLowerCase().includes(q)
      return matchDienGiai || matchNguon || matchDanhMuc || matchId
    }

    return true
  }).sort((a: any, b: any) => {
    let valA: any = ''
    let valB: any = ''

    if (cashbookSortField === 'time') {
      valA = a.created_at ? new Date(a.created_at).getTime() : (a.gio || '')
      valB = b.created_at ? new Date(b.created_at).getTime() : (b.gio || '')
    } else if (cashbookSortField === 'nguon') {
      valA = a.nguon || ''
      valB = b.nguon || ''
    } else if (cashbookSortField === 'dien_giai') {
      valA = (a.danh_muc || a.dien_giai || '').toLowerCase()
      valB = (b.danh_muc || b.dien_giai || '').toLowerCase()
    } else if (cashbookSortField === 'thu_tien_mat') {
      valA = Number(a.thu_tien_mat || (a.cash_amount > 0 ? a.cash_amount : 0))
      valB = Number(b.thu_tien_mat || (b.cash_amount > 0 ? b.cash_amount : 0))
    } else if (cashbookSortField === 'chi_tien_mat') {
      valA = Number(a.chi_tien_mat || (a.cash_amount < 0 && !a.is_cancelled ? Math.abs(a.cash_amount) : 0))
      valB = Number(b.chi_tien_mat || (b.cash_amount < 0 && !b.is_cancelled ? Math.abs(b.cash_amount) : 0))
    } else if (cashbookSortField === 'chuyen_khoan') {
      valA = Number(a.chuyen_khoan || a.transfer_amount || 0)
      valB = Number(b.chuyen_khoan || b.transfer_amount || 0)
    } else if (cashbookSortField === 'quet_the') {
      valA = Number(a.quet_the || a.card_amount || 0)
      valB = Number(b.quet_the || b.card_amount || 0)
    } else if (cashbookSortField === 'ton_ket') {
      valA = Number(a.ton_quy ?? a.running_cash_balance ?? 0)
      valB = Number(b.ton_quy ?? b.running_cash_balance ?? 0)
    }

    if (valA < valB) return cashbookSortDirection === 'asc' ? -1 : 1
    if (valA > valB) return cashbookSortDirection === 'asc' ? 1 : -1
    return 0
  })

  // Export Excel Sổ Quỹ
  const handleExportExcel = () => {
    if (!filteredButToan || filteredButToan.length === 0) {
      showToast('Không có dữ liệu thu chi để xuất file!', 'info')
      return
    }

    const dataToExport = filteredButToan.map((item: any, idx: number) => ({
      STT: idx + 1,
      'Thời gian': `${item.gio} ${activeShift?.ngay || ''}`,
      'Loại giao dịch': item.nguon === 'bill' ? 'Bill thanh toán' : item.nguon === 'phieu_thu' ? 'Phiếu thu' : item.nguon === 'phieu_chi' ? 'Phiếu chi' : item.nguon,
      'Danh mục': item.danh_muc || '-',
      'Diễn giải': item.dien_giai,
      'Thu tiền mặt': item.thu_tien_mat || (item.cash_amount > 0 ? item.cash_amount : 0),
      'Chi tiền mặt': item.chi_tien_mat || (item.cash_amount < 0 && !item.is_cancelled ? Math.abs(item.cash_amount) : 0),
      'Chuyển khoản (Bank)': item.chuyen_khoan || item.transfer_amount || 0,
      'Quẹt thẻ (POS)': item.quet_the || item.card_amount || 0,
      'Tồn két lũy kế': item.ton_quy ?? item.running_cash_balance ?? 0,
      'Trạng thái': item.is_cancelled ? 'Đã hủy' : 'Hợp lệ',
    }))

    const ws = XLSX.utils.json_to_sheet(dataToExport)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'SoQuyThuChi')
    XLSX.writeFile(wb, `SoQuy_ThuChi_${new Date().toISOString().split('T')[0]}.xlsx`)
    showToast('Đã xuất file Excel sổ quỹ thu chi!', 'success')
  }

  // Danh sách nhân viên trực ca hiện tại (từ chuỗi json hoặc split)
  let activeShiftStaffList: string[] = []
  if (activeShift?.danh_sach_nhan_vien) {
    try {
      activeShiftStaffList = JSON.parse(activeShift.danh_sach_nhan_vien)
    } catch {
      activeShiftStaffList = [activeShift.danh_sach_nhan_vien]
    }
  }

  if (isShiftLoading) {
    return <LoadingSpinner label="Đang tải dữ liệu thu chi & sổ quỹ salon..." minHeight="min-h-[400px]" />
  }

  if (!isCashier) {
    return (
      <div className="p-8 text-center max-w-md mx-auto my-12 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs space-y-3">
        <h2 className="text-base font-extrabold text-rose-600 font-beauty">Không Có Quyền Truy Cập</h2>
        <p className="text-xs text-slate-500">Phân hệ Quản lý ca & Thu Chi chỉ dành cho Chủ tiệm và Lễ tân/Thu ngân.</p>
        <Link href="/" className="inline-flex items-center justify-center px-4 py-2 rounded-xl text-xs font-bold bg-slate-900 text-white hover:bg-slate-800 transition-colors mt-2">
          Quay lại Trang Chủ
        </Link>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {/* 1. HEADER BAR CHÍNH CỦA TRANG: THU CHI SALON */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl sm:rounded-2xl p-3 sm:px-4 sm:py-3 shadow-2xs">
        <div>
          <div className="flex items-center space-x-2 text-indigo-600 dark:text-indigo-400 mb-0.5">
            <Wallet className="w-3.5 h-3.5" />
            <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wider">QUẢN LÝ TÀI CHÍNH & SỔ QUỸ</span>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${isCashier ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
              }`}>
              {isCashier ? 'Phân quyền: Thu Ngân' : 'Phân quyền: Xem thông tin'}
            </span>
          </div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white tracking-tight">
            Quản Lý Thu Chi
          </h1>
        </div>

        {/* Tab switcher */}
        <div className="flex items-center space-x-2 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
          <button
            onClick={() => setActiveTab('current')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${activeTab === 'current'
                ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 shadow-2xs'
                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
              }`}
          >
            Sổ Quỹ Thu Chi
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${activeTab === 'history'
                ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 shadow-2xs'
                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
              }`}
          >
            Lịch Sử Ca & Bàn Giao
          </button>
          {isOwner && (
            <button
              onClick={() => setActiveTab('summary')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${activeTab === 'summary'
                  ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 shadow-2xs'
                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
                }`}
            >
              Sổ Quỹ Tổng Hợp
            </button>
          )}
        </div>
      </div>

      {/* TAB 1: SỔ QUỸ THU CHI & CA LÀM VIỆC HIỆN TẠI */}
      {activeTab === 'current' && (
        <div className="space-y-3">
          {/* 2. KHỐI TRẠNG THÁI CA & ĐIỂM DANH (GỌN GÀNG, KHÔNG CHẮN MÀN HÌNH) */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 sm:px-4 sm:py-3 shadow-2xs">
            {activeShift ? (
              /* Ca đang mở */
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center space-x-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      {activeShift.ten_ca}
                    </h2>
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                      ĐANG MỞ VẬN HÀNH
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                    <span>Mở lúc: <strong className="font-mono text-slate-700 dark:text-slate-200">{new Date(activeShift.mo_ca_luc).toLocaleTimeString('vi-VN')}</strong></span>
                    <span>Thu ngân mở ca: <strong className="text-slate-700 dark:text-slate-200">{activeShift.nhan_vien_mo_ca}</strong></span>
                    <span className="inline-flex items-center gap-1.5">
                      <span>Tồn đầu két: <strong className="font-mono text-slate-900 dark:text-white">{(activeShift.ton_dau || 0).toLocaleString()} đ</strong></span>
                      {isCashier && (
                        <button
                          onClick={() => {
                            setEditingTonDauValue(activeShift.ton_dau || 617000)
                            setShowEditTonDauModal(true)
                          }}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-bold text-indigo-600 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100 rounded border border-indigo-200 transition-colors cursor-pointer"
                          title="Điều chỉnh số dư tồn đầu ca thực tế"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>Sửa</span>
                        </button>
                      )}
                    </span>
                  </div>

                  {/* Danh sách nhân viên điểm danh trực ca */}
                  {activeShiftStaffList.length > 0 && (
                    <div className="flex items-center gap-1.5 pt-1 flex-wrap">
                      <span className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
                        <Users className="w-3.5 h-3.5 text-indigo-500" />
                        Trực ca ({activeShiftStaffList.length}):
                      </span>
                      {activeShiftStaffList.map((name, i) => (
                        <span key={i} className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded-md text-[11px] font-medium border border-slate-200">
                          {name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Các nút hành động nhanh Thu Chi & Kết Ca */}
                <div className="flex flex-wrap items-center gap-2 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-100">
                  <button
                    onClick={() => {
                      setVoucherLoai('thu')
                      setShowVoucherModal(true)
                    }}
                    className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-2xs transition-colors cursor-pointer flex items-center space-x-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ Phiếu Thu</span>
                  </button>

                  <button
                    onClick={() => {
                      setVoucherLoai('chi')
                      setNhapKhoRows(createDefaultNhapKhoRows())
                      setShowVoucherModal(true)
                    }}
                    className="px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl shadow-2xs transition-colors cursor-pointer flex items-center space-x-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ Phiếu Chi</span>
                  </button>

                  {isCashier ? (
                    <button
                      onClick={handleStartCloseShift}
                      className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl shadow-2xs transition-colors cursor-pointer flex items-center space-x-1.5"
                      title="Kết ca và ghi nhận số tiền bàn giao cho ca sau"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>Kết Ca</span>
                    </button>
                  ) : (
                    <span className="text-[11px] text-slate-400 italic px-2 py-1 bg-slate-50 rounded-lg border border-slate-200">
                      (Chỉ Thu Ngân mới được kết ca)
                    </span>
                  )}
                </div>
              </div>
            ) : (
              /* Chưa mở ca */
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center space-x-3.5">
                  <div className="p-3 bg-amber-50 text-amber-600 rounded-2xl border border-amber-200/60">
                    <Clock className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      Chưa Có Ca Làm Việc Nào Đang Mở
                    </h2>
                    <p className="text-xs text-slate-500">
                      {isCashier
                        ? 'Thu Ngân bấm mở ca để điểm danh nhân viên và ghi nhận số tiền tồn két bắt đầu phiên làm việc.'
                        : 'Vui lòng liên hệ Thu Ngân hoặc Lễ tân để mở ca và ghi nhận điểm danh.'}
                    </p>
                  </div>
                </div>

                <div>
                  {isCashier ? (
                    <button
                      onClick={() => setShowOpenModal(true)}
                      className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-2xs transition-colors cursor-pointer flex items-center space-x-2"
                    >
                      <Unlock className="w-4 h-4" />
                      <span>Mở Ca Mới & Điểm Danh</span>
                    </button>
                  ) : (
                    <div className="flex items-center space-x-1.5 px-3 py-1.5 bg-slate-100 text-slate-600 rounded-xl text-xs font-medium">
                      <Lock className="w-3.5 h-3.5" />
                      <span>Chỉ Thu Ngân mới có quyền mở ca</span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* 3. 5 THẺ KPI DÒNG TIỀN NỔI BẬT (SLIM BORDER, TÁCH RIÊNG TIỀN MẶT - CHUYỂN KHOẢN - QUẸT THẺ POS) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-3">
            {/* Card 1: Tổng Thu */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 sm:px-4 sm:py-3.5 shadow-2xs flex flex-col justify-between">
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider">Tổng Thu Phiên</span>
                <div className="p-1.5 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 rounded-xl">
                  <ArrowDownRight className="w-3.5 h-3.5" />
                </div>
              </div>
              <div>
                <span className="text-base sm:text-xl font-black font-mono text-emerald-600 dark:text-emerald-400 block">
                  {((soQuy?.tong_thu_tien_mat || 0) + (soQuy?.tong_chuyen_khoan || 0) + (soQuy?.tong_quet_the || 0)).toLocaleString()} đ
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium block mt-0.5">
                  Tiền mặt: <strong className="font-mono font-semibold">{(soQuy?.tong_thu_tien_mat || 0).toLocaleString()}đ</strong>
                </span>
              </div>
            </div>

            {/* Card 2: Tổng Chi */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 sm:px-4 sm:py-3.5 shadow-2xs flex flex-col justify-between">
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider">Tổng Chi Tiền Mặt</span>
                <div className="p-1.5 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 rounded-xl">
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </div>
              </div>
              <div>
                <span className="text-base sm:text-xl font-black font-mono text-rose-600 dark:text-rose-400 block">
                  {(soQuy?.tong_chi_tien_mat || 0).toLocaleString()} đ
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium block mt-0.5">
                  Phiếu chi & Nhập kho
                </span>
              </div>
            </div>

            {/* Card 3: Tồn Quỹ Tiền Mặt (Két) */}
            <div className="bg-slate-900 text-white rounded-2xl p-3 sm:px-4 sm:py-3.5 shadow-2xs flex flex-col justify-between">
              <div className="flex items-center justify-between opacity-80 mb-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider">Tồn Két Tiền Mặt</span>
                <div className="p-1.5 bg-white/10 text-white rounded-xl">
                  <Wallet className="w-3.5 h-3.5" />
                </div>
              </div>
              <div>
                <span className="text-base sm:text-xl font-black font-mono text-white block">
                  {(soQuy?.ton_ly_thuyet || 0).toLocaleString()} đ
                </span>
                <div className="flex items-center justify-between text-[11px] opacity-80 font-medium mt-0.5">
                  <span>Tồn đầu: {(activeShift?.ton_dau || 0).toLocaleString()}đ</span>
                  {isCashier && (
                    <button
                      onClick={() => {
                        setEditingTonDauValue(activeShift?.ton_dau || 617000)
                        setShowEditTonDauModal(true)
                      }}
                      className="underline text-indigo-300 hover:text-white cursor-pointer ml-1"
                    >
                      Sửa
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Card 4: Thu Chuyển Khoản */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 sm:px-4 sm:py-3.5 shadow-2xs flex flex-col justify-between">
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider">Thu Chuyển Khoản</span>
                <div className="p-1.5 bg-sky-50 dark:bg-sky-950/40 text-sky-600 dark:text-sky-400 rounded-xl">
                  <Landmark className="w-3.5 h-3.5" />
                </div>
              </div>
              <div>
                <span className="text-base sm:text-xl font-black font-mono text-sky-600 dark:text-sky-400 block">
                  {(soQuy?.tong_chuyen_khoan || 0).toLocaleString()} đ
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium block mt-0.5">
                  Tài khoản ngân hàng / QR
                </span>
              </div>
            </div>

            {/* Card 5: Thu Quẹt Thẻ (POS) */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 sm:px-4 sm:py-3.5 shadow-2xs flex flex-col justify-between">
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider">Thu Quẹt Thẻ (POS)</span>
                <div className="p-1.5 bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 rounded-xl">
                  <CreditCard className="w-3.5 h-3.5" />
                </div>
              </div>
              <div>
                <span className="text-base sm:text-xl font-black font-mono text-purple-600 dark:text-purple-400 block">
                  {(soQuy?.tong_quet_the || 0).toLocaleString()} đ
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium block mt-0.5">
                  Thanh toán quẹt thẻ máy POS
                </span>
              </div>
            </div>
          </div>

          {/* 4. BẢNG SỔ QUỸ THU CHI (TÂM ĐIỂM CỦA TRANG) */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 sm:px-4 sm:py-3.5 shadow-2xs space-y-3">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center space-x-2">
                  <span>Sổ Bút Toán Thu Chi</span>
                  <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    {filteredButToan.length} giao dịch
                  </span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Ghi nhận đầy đủ biến động tiền mặt & chuyển khoản theo thời gian thực
                </p>
              </div>

              {/* Action: Time Filter, Search & Export */}
              <div className="flex flex-wrap items-center gap-2">
                {/* Bộ lọc thời gian: Tất cả / Hôm nay / Tuần / Tháng / Năm */}
                <div className="flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl">
                  {[
                    { id: 'all', label: 'Tất cả' },
                    { id: 'today', label: 'Hôm nay' },
                    { id: 'week', label: 'Tuần' },
                    { id: 'month', label: 'Tháng' },
                    { id: 'year', label: 'Năm' },
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setCashbookTimeRange(t.id as any)}
                      className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                        cashbookTimeRange === t.id
                          ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs border border-slate-200 dark:border-slate-700'
                          : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                {/* Search */}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Tìm theo lý do, mã..."
                    value={cashbookSearch}
                    onChange={(e) => setCashbookSearch(e.target.value)}
                    className="pl-8 pr-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-indigo-500 w-36 sm:w-48"
                  />
                  {cashbookSearch && (
                    <button
                      onClick={() => setCashbookSearch('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                {/* Export Excel */}
                <button
                  onClick={handleExportExcel}
                  className="px-3 py-1.5 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center space-x-1.5 shadow-2xs"
                  title="Xuất file Excel danh sách bút toán"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Xuất Excel</span>
                </button>
              </div>
            </div>

            {/* Filter Pills */}
            <div className="flex items-center flex-wrap gap-1.5 text-xs">
              {[
                { id: 'all', label: 'Tất cả' },
                { id: 'phieu_thu', label: 'Phiếu thu (+)' },
                { id: 'phieu_chi', label: 'Phiếu chi (-)' },
                { id: 'bill', label: 'Bill dịch vụ' },
                { id: 'chuyen_khoan', label: 'Chuyển khoản' },
                { id: 'the', label: 'Quẹt thẻ' },
                { id: 'nap_the', label: 'Nạp thẻ VIP' },
                { id: 'cancelled', label: 'Đã hủy' },
              ].map((pill) => (
                <button
                  key={pill.id}
                  onClick={() => setCashbookFilter(pill.id as any)}
                  className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-all cursor-pointer whitespace-nowrap ${cashbookFilter === pill.id
                      ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 shadow-2xs'
                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
                    }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>

            {/* Cashbook Table */}
            <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200/90 text-slate-600 font-bold uppercase text-[10px] tracking-wider select-none">
                      {/* Ngày */}
                      <th
                        onClick={() => handleCashbookSort('time')}
                        className="py-2.5 px-3 w-[95px] cursor-pointer hover:bg-slate-100 transition-colors group"
                        title="Bấm để sắp xếp theo thời gian"
                      >
                        <div className="flex items-center space-x-1">
                          <span>Ngày</span>
                          {cashbookSortField === 'time' ? (
                            cashbookSortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-indigo-600" /> : <ArrowDown className="w-3 h-3 text-indigo-600" />
                          ) : (
                            <ArrowUpDown className="w-3 h-3 text-slate-300 group-hover:text-slate-400" />
                          )}
                        </div>
                      </th>

                      {/* Loại */}
                      <th
                        onClick={() => handleCashbookSort('nguon')}
                        className="py-2.5 px-3 w-[110px] cursor-pointer hover:bg-slate-100 transition-colors group"
                        title="Bấm để sắp xếp theo loại giao dịch"
                      >
                        <div className="flex items-center space-x-1">
                          <span>Loại</span>
                          {cashbookSortField === 'nguon' ? (
                            cashbookSortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-indigo-600" /> : <ArrowDown className="w-3 h-3 text-indigo-600" />
                          ) : (
                            <ArrowUpDown className="w-3 h-3 text-slate-300 group-hover:text-slate-400" />
                          )}
                        </div>
                      </th>

                      {/* Danh Mục & Diễn Giải */}
                      <th
                        onClick={() => handleCashbookSort('dien_giai')}
                        className="py-2.5 px-3 min-w-[200px] cursor-pointer hover:bg-slate-100 transition-colors group"
                        title="Bấm để sắp xếp theo danh mục & diễn giải"
                      >
                        <div className="flex items-center space-x-1">
                          <span>Danh Mục & Diễn Giải</span>
                          {cashbookSortField === 'dien_giai' ? (
                            cashbookSortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-indigo-600" /> : <ArrowDown className="w-3 h-3 text-indigo-600" />
                          ) : (
                            <ArrowUpDown className="w-3 h-3 text-slate-300 group-hover:text-slate-400" />
                          )}
                        </div>
                      </th>

                      {/* Thu Tiền Mặt */}
                      <th
                        onClick={() => handleCashbookSort('thu_tien_mat')}
                        className="py-2.5 px-3 w-[120px] text-right cursor-pointer hover:bg-slate-100 transition-colors group"
                        title="Bấm để sắp xếp theo thu tiền mặt"
                      >
                        <div className="flex items-center justify-end space-x-1">
                          <span>Thu Tiền Mặt</span>
                          {cashbookSortField === 'thu_tien_mat' ? (
                            cashbookSortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-indigo-600" /> : <ArrowDown className="w-3 h-3 text-indigo-600" />
                          ) : (
                            <ArrowUpDown className="w-3 h-3 text-slate-300 group-hover:text-slate-400" />
                          )}
                        </div>
                      </th>

                      {/* Chi Tiền Mặt */}
                      <th
                        onClick={() => handleCashbookSort('chi_tien_mat')}
                        className="py-2.5 px-3 w-[120px] text-right cursor-pointer hover:bg-slate-100 transition-colors group"
                        title="Bấm để sắp xếp theo chi tiền mặt"
                      >
                        <div className="flex items-center justify-end space-x-1">
                          <span>Chi Tiền Mặt</span>
                          {cashbookSortField === 'chi_tien_mat' ? (
                            cashbookSortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-indigo-600" /> : <ArrowDown className="w-3 h-3 text-indigo-600" />
                          ) : (
                            <ArrowUpDown className="w-3 h-3 text-slate-300 group-hover:text-slate-400" />
                          )}
                        </div>
                      </th>

                      {/* Chuyển Khoản */}
                      <th
                        onClick={() => handleCashbookSort('chuyen_khoan')}
                        className="py-2.5 px-3 w-[120px] text-right cursor-pointer hover:bg-slate-100 transition-colors group"
                        title="Bấm để sắp xếp theo chuyển khoản"
                      >
                        <div className="flex items-center justify-end space-x-1">
                          <span>Chuyển Khoản</span>
                          {cashbookSortField === 'chuyen_khoan' ? (
                            cashbookSortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-indigo-600" /> : <ArrowDown className="w-3 h-3 text-indigo-600" />
                          ) : (
                            <ArrowUpDown className="w-3 h-3 text-slate-300 group-hover:text-slate-400" />
                          )}
                        </div>
                      </th>

                      {/* Quẹt Thẻ (POS) */}
                      <th
                        onClick={() => handleCashbookSort('quet_the')}
                        className="py-2.5 px-3 w-[120px] text-right cursor-pointer hover:bg-slate-100 transition-colors group"
                        title="Bấm để sắp xếp theo quẹt thẻ POS"
                      >
                        <div className="flex items-center justify-end space-x-1">
                          <span>Quẹt Thẻ (POS)</span>
                          {cashbookSortField === 'quet_the' ? (
                            cashbookSortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-indigo-600" /> : <ArrowDown className="w-3 h-3 text-indigo-600" />
                          ) : (
                            <ArrowUpDown className="w-3 h-3 text-slate-300 group-hover:text-slate-400" />
                          )}
                        </div>
                      </th>

                      {/* Tồn Két */}
                      <th
                        onClick={() => handleCashbookSort('ton_ket')}
                        className="py-2.5 px-3 w-[120px] text-right cursor-pointer hover:bg-slate-100 transition-colors group"
                        title="Bấm để sắp xếp theo tồn két"
                      >
                        <div className="flex items-center justify-end space-x-1">
                          <span>Tồn Két</span>
                          {cashbookSortField === 'ton_ket' ? (
                            cashbookSortDirection === 'asc' ? <ArrowUp className="w-3 h-3 text-indigo-600" /> : <ArrowDown className="w-3 h-3 text-indigo-600" />
                          ) : (
                            <ArrowUpDown className="w-3 h-3 text-slate-300 group-hover:text-slate-400" />
                          )}
                        </div>
                      </th>

                      {/* Thao tác */}
                      <th className="py-2.5 px-3 w-[70px] text-center">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredButToan.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="py-8 text-center text-slate-400">
                          Chưa có bút toán nào trong phiên làm việc này.
                        </td>
                      </tr>
                    ) : (
                      filteredButToan.map((item: any) => (
                        <tr
                          key={item.id}
                          className={`hover:bg-slate-50/80 transition-colors ${item.is_cancelled ? 'opacity-40 line-through bg-slate-50' : ''}`}
                        >
                          {/* Ngày (rê chuột từng giao dịch hiện thời gian) */}
                          <td className="py-2.5 px-3 font-mono font-bold text-slate-600 whitespace-nowrap">
                            <span
                              className="inline-block cursor-help border-b border-dotted border-slate-400 hover:text-indigo-600 hover:border-indigo-500 transition-colors"
                              title={
                                item.created_at
                                  ? `Thời gian: ${new Date(item.created_at).toLocaleTimeString('vi-VN')} · ${new Date(item.created_at).toLocaleDateString('vi-VN')}`
                                  : `Giờ: ${item.gio}`
                              }
                            >
                              {item.created_at
                                ? new Date(item.created_at).toLocaleDateString('vi-VN', {
                                    day: '2-digit',
                                    month: '2-digit',
                                    year: 'numeric',
                                  })
                                : (activeShift?.ngay || item.gio)}
                            </span>
                          </td>

                          {/* Loại */}
                          <td className="py-2.5 px-3">
                            <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${item.nguon === 'phieu_thu'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : item.nguon === 'phieu_chi'
                                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                                  : item.nguon === 'bill'
                                    ? 'bg-blue-50 text-blue-700 border-blue-200'
                                    : item.nguon === 'ton_dau'
                                      ? 'bg-amber-50 text-amber-700 border-amber-200'
                                      : 'bg-slate-100 text-slate-700 border-slate-200'
                              }`}>
                              {item.nguon === 'ton_dau'
                                ? 'Tồn đầu'
                                : item.nguon === 'bill'
                                  ? 'Bill khách'
                                  : item.nguon === 'bill_hoan'
                                    ? 'Hoàn bill'
                                    : item.nguon === 'phieu_thu'
                                      ? 'Phiếu thu'
                                      : item.nguon === 'phieu_chi'
                                        ? 'Phiếu chi'
                                        : item.nguon === 'nap_the'
                                          ? 'Nạp VIP'
                                          : item.nguon}
                            </span>
                          </td>

                          {/* Diễn giải */}
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-slate-900">{item.dien_giai}</div>
                            {item.danh_muc && (
                              <span className="text-[10px] text-slate-400 font-medium">
                                Danh mục: {item.danh_muc}
                              </span>
                            )}
                            {item.ly_do_huy && (
                              <div className="text-[10px] text-rose-500 font-medium italic mt-0.5">
                                Lý do hủy: {item.ly_do_huy}
                              </div>
                            )}
                          </td>

                          {/* Thu tiền mặt */}
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-600">
                            {(item.thu_tien_mat > 0 || item.cash_amount > 0)
                              ? `+${(item.thu_tien_mat || item.cash_amount).toLocaleString()} đ`
                              : '-'}
                          </td>

                          {/* Chi tiền mặt */}
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-rose-600">
                            {(item.chi_tien_mat > 0 || (item.cash_amount < 0 && !item.is_cancelled))
                              ? `-${(item.chi_tien_mat || Math.abs(item.cash_amount)).toLocaleString()} đ`
                              : '-'}
                          </td>

                          {/* Chuyển khoản */}
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-sky-600">
                            {(item.chuyen_khoan > 0 || item.transfer_amount > 0)
                              ? `${(item.chuyen_khoan || item.transfer_amount).toLocaleString()} đ`
                              : '-'}
                          </td>

                          {/* Quẹt thẻ (POS) */}
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-purple-600">
                            {(item.quet_the > 0 || item.card_amount > 0)
                              ? `${(item.quet_the || item.card_amount).toLocaleString()} đ`
                              : '-'}
                          </td>

                          {/* Tồn két */}
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                            {((item.ton_quy ?? item.running_cash_balance) || 0).toLocaleString()} đ
                          </td>

                          {/* Thao tác */}
                          <td className="py-2.5 px-3 text-center">
                            {(item.nguon === 'phieu_thu' || item.nguon === 'phieu_chi') && !item.is_cancelled && isCashier ? (
                              <button
                                onClick={() => {
                                  const realId = item.phieu_id || item.ref_id || (item.id ? item.id.replace(/^phieu_/, '') : item.id)
                                  setCancelVoucherId(realId)
                                  setCancelLyDoText('')
                                }}
                                className="p-1 text-slate-400 hover:text-rose-600 rounded hover:bg-rose-50 transition-colors cursor-pointer"
                                title="Hủy phiếu thu/chi này"
                              >
                                <Ban className="w-3.5 h-3.5" />
                              </button>
                            ) : (
                              <span className="text-slate-300">-</span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: LỊCH SỬ CA & BÀN GIAO */}
      {activeTab === 'history' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-2xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Lịch Sử Các Ca Làm Việc & Bàn Giao</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Tra cứu các phiên làm việc, đối soát tồn két và chênh lệch bàn giao</p>
            </div>

            {/* Bộ lọc ngày */}
            <div className="flex items-center gap-2 text-xs">
              <input
                type="date"
                value={historyTuDate}
                onChange={(e) => setHistoryTuDate(e.target.value)}
                className="px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-700 dark:text-slate-200"
              />
              <span className="text-slate-400">-</span>
              <input
                type="date"
                value={historyDenDate}
                onChange={(e) => setHistoryDenDate(e.target.value)}
                className="px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-700 dark:text-slate-200"
              />
            </div>
          </div>

          <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200/90 text-slate-600 font-bold uppercase text-[10px] tracking-wider">
                    <th className="py-2.5 px-3">Ngày & Ca</th>
                    <th className="py-2.5 px-3">Người Mở / Đóng</th>
                    <th className="py-2.5 px-3 text-right">Tồn Đầu</th>
                    <th className="py-2.5 px-3 text-right">Tồn Cuối (Thực)</th>
                    <th className="py-2.5 px-3 text-right">Chênh Lệch</th>
                    <th className="py-2.5 px-3 text-right">Nộp Chủ</th>
                    <th className="py-2.5 px-3 text-center">Trạng Thái</th>
                    <th className="py-2.5 px-3 text-center">Chi tiết</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {isHistoryLoading ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-400">
                        Đang tải lịch sử ca...
                      </td>
                    </tr>
                  ) : (historyData?.shifts || []).length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-400">
                        Chưa có dữ liệu lịch sử ca nào trong khoảng thời gian này.
                      </td>
                    </tr>
                  ) : (
                    (historyData?.shifts || []).map((shift: any) => (
                      <tr key={shift.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-2.5 px-3">
                          <span className="font-bold text-slate-900 block">{shift.ten_ca}</span>
                          <span className="font-mono text-[11px] text-slate-500">{shift.ngay}</span>
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="text-slate-800 block">Mở: {shift.nhan_vien_mo_ca}</span>
                          {shift.nhan_vien_dong_ca && (
                            <span className="text-slate-500 text-[10px]">Đóng: {shift.nhan_vien_dong_ca}</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-700">
                          {(shift.ton_dau || 0).toLocaleString()} đ
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                          {(shift.ton_cuoi || 0).toLocaleString()} đ
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold">
                          <span className={shift.chenh_lech !== 0 ? 'text-rose-600' : 'text-emerald-600'}>
                            {(shift.chenh_lech || 0).toLocaleString()} đ
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-600">
                          {(shift.tien_nop_chu || 0).toLocaleString()} đ
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${shift.trang_thai === 'dang_mo'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-slate-100 text-slate-700 border border-slate-200'
                            }`}>
                            {shift.trang_thai === 'dang_mo' ? 'Đang mở' : 'Đã kết ca'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <button
                            onClick={() => setSelectedShiftForDetail(shift)}
                            className="p-1 text-indigo-600 hover:text-indigo-800 rounded hover:bg-indigo-50 cursor-pointer"
                          >
                            <Info className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: SỔ QUỸ TỔNG HỢP (DÀNH CHO CHỦ TIỆM) */}
      {activeTab === 'summary' && isOwner && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-2xs space-y-4">
          <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Sổ Quỹ Tổng Hợp & Cân Đối Kế Toán</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">Báo cáo cân đối thu chi, dòng tiền lũy kế toàn hệ thống salon</p>
          </div>
          <div className="p-8 text-center text-slate-400 text-xs">
            Dữ liệu tổng hợp theo thời gian thực được đồng bộ trực tiếp từ các ca làm việc.
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 1: MỞ CA LÀM VIỆC ĐƠN GIẢN & ĐIỂM DANH NHÂN SỰ 1-CHẠM (CHỈ THU NGÂN) */}
      {/* ========================================================================= */}
      {showOpenModal && isCashier && (
        <div className="fixed inset-0 z-60 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 ths-overlay overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl rounded-2xl max-w-lg w-full p-5 sm:p-6 space-y-5 ths-dialog my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 rounded-xl">
                  <Unlock className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">Mở Ca & Điểm Danh Nhân Sự</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Khởi tạo phiên làm việc và ghi nhận tồn két đầu ca</p>
                </div>
              </div>
              <button onClick={() => setShowOpenModal(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              {/* Tên Ca */}
              <div>
                <label className="text-slate-700 dark:text-slate-300 font-bold block mb-1.5">Tên Phiên / Ca Làm Việc</label>
                <select
                  value={openTenCa}
                  onChange={(e) => setOpenTenCa(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-slate-900 dark:text-white font-bold focus:outline-none"
                >
                  <option value="Ca Sáng">Ca Sáng (08:30 - 12:30)</option>
                  <option value="Ca Chiều">Ca Chiều (13:00 - 17:30)</option>
                  <option value="Ca Cả Ngày">Ca Cả Ngày (08:30 - 17:30)</option>
                </select>
              </div>

              {/* Tồn Két Đầu Ca */}
              <div>
                <label className="text-slate-700 dark:text-slate-300 font-bold block mb-1.5">
                  Số Tiền Tồn Đầu Két (VNĐ)
                </label>
                <input
                  type="text"
                  value={formatVND(openTonDau)}
                  onChange={(e) => setOpenTonDau(parseVND(e.target.value))}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-slate-900 dark:text-white font-mono font-bold text-base focus:outline-none"
                />
                {currentShiftData?.ton_dau_goi_y !== undefined && (
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 italic mt-1 block">
                    💡 Tiền để lại của ca trước: <strong className="font-mono text-slate-800 dark:text-slate-200">{currentShiftData.ton_dau_goi_y.toLocaleString()}đ</strong>
                  </span>
                )}
              </div>

              {/* Giải trình nếu lệch tồn đầu */}
              {openTonDau !== currentShiftData?.ton_dau_goi_y && (
                <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl space-y-1.5">
                  <span className="font-bold text-amber-900 dark:text-amber-300 text-xs block">⚠️ Giải trình lệch bàn giao két ban đầu:</span>
                  <input
                    type="text"
                    placeholder="Nhập lý do tiền két không khớp với tiền ca trước để lại..."
                    value={openLyDoLech}
                    onChange={(e) => setOpenLyDoLech(e.target.value)}
                    className="w-full bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 rounded-lg px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none"
                  />
                </div>
              )}

              {/* Điểm Danh Nhân Sự Trực Ca (1 Chạm) */}
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-slate-800 dark:text-slate-200 font-bold flex items-center space-x-1.5">
                    <Users className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                    <span>Điểm Danh Nhân Sự Trực Ca ({openStaffIds.length}/{staffList.length})</span>
                  </label>
                  <div className="space-x-2">
                    <button
                      type="button"
                      onClick={() => setOpenStaffIds(staffList.map(s => s.id))}
                      className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                    >
                      Chọn tất cả
                    </button>
                    <span className="text-slate-300 dark:text-slate-600">|</span>
                    <button
                      type="button"
                      onClick={() => setOpenStaffIds([])}
                      className="text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:underline cursor-pointer"
                    >
                      Bỏ chọn
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto p-1 border border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50/50 dark:bg-slate-800/40">
                  {staffList.map((staff) => {
                    const isSelected = openStaffIds.includes(staff.id)
                    return (
                      <button
                        key={staff.id}
                        type="button"
                        onClick={() => toggleStaffAttendance(staff.id)}
                        className={`p-2 rounded-xl text-left flex items-center space-x-2 border transition-all cursor-pointer ${isSelected
                            ? 'bg-indigo-50/90 dark:bg-indigo-950/40 border-indigo-300 dark:border-indigo-700 text-indigo-950 dark:text-indigo-200 font-bold'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                      >
                        <div className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border ${isSelected ? 'bg-indigo-600 border-indigo-600 text-white' : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800'
                          }`}>
                          {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                        </div>
                        <span className="truncate text-xs">{staff.ho_ten}</span>
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>

            <div className="flex justify-end space-x-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                onClick={() => setShowOpenModal(false)}
                className="px-4 py-2.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                onClick={handleOpenShiftSubmit}
                disabled={openShiftMutation.isPending}
                className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-2xs transition-colors cursor-pointer flex items-center space-x-1.5"
              >
                <Unlock className="w-4 h-4" />
                <span>Xác Nhận Mở Ca Làm Việc</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: KẾT CA ĐƠN GIẢN 1 BƯỚC DUY NHẤT (BỎ HOÀN TOÀN WIZARD 4 BƯỚC) */}
      {/* ========================================================================= */}
      {showCloseModal && activeShift && (
        <div className="fixed inset-0 z-60 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 ths-overlay overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl rounded-2xl max-w-lg w-full p-5 sm:p-6 space-y-5 ths-dialog my-8 max-h-[90vh] overflow-y-auto">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 rounded-xl">
                  <Lock className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">Kết Ca & Bàn Giao Két Tiền</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{activeShift.ten_ca} • Ngày {activeShift.ngay}</p>
                </div>
              </div>
              <button onClick={() => setShowCloseModal(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              {/* Tóm tắt sổ sách */}
              <div className="p-3.5 bg-slate-50 rounded-xl space-y-2 border border-slate-200/80">
                <span className="font-bold text-slate-700 block">Số Liệu Sổ Quỹ Trong Ca:</span>
                <div className="grid grid-cols-2 gap-2 font-mono">
                  <div>• Thu tiền mặt: <strong className="text-emerald-600">{(soQuy?.tong_thu_tien_mat || 0).toLocaleString()}đ</strong></div>
                  <div>• Chi tiền mặt: <strong className="text-rose-600">{(soQuy?.tong_chi_tien_mat || 0).toLocaleString()}đ</strong></div>
                  <div>• Chuyển khoản (Bank): <strong className="text-sky-600">{(soQuy?.tong_chuyen_khoan || 0).toLocaleString()}đ</strong></div>
                  <div>• Quẹt thẻ (POS): <strong className="text-purple-600">{(soQuy?.tong_quet_the || 0).toLocaleString()}đ</strong></div>
                  <div className="col-span-2 pt-1 border-t border-slate-200/60">• Tồn đầu két: <strong className="text-slate-700">{(activeShift.ton_dau || 0).toLocaleString()}đ</strong></div>
                </div>
                <div className="pt-2 border-t border-slate-200/70 flex items-center justify-between">
                  <span className="font-extrabold text-slate-800">Tồn Quỹ Lý Thuyết (Sổ sách):</span>
                  <span className="font-mono font-black text-base text-indigo-700">
                    {(soQuy?.ton_ly_thuyet || 0).toLocaleString()} đ
                  </span>
                </div>
              </div>

              {/* Ô nhập số tiền thực tế trong két */}
              <div>
                <label className="text-slate-800 font-bold block mb-1">
                  1. Số Tiền Thực Tế Kiểm Đếm Trong Két (VNĐ) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={formatVND(closeTonThucTe)}
                  onChange={(e) => setCloseTonThucTe(parseVND(e.target.value))}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-mono font-bold text-base text-slate-900 focus:outline-none focus:border-indigo-500"
                />
              </div>

              {/* Đánh giá chênh lệch két tức thì */}
              {(() => {
                const tonLyThuyet = soQuy?.ton_ly_thuyet || 0
                const chenhLech = closeTonThucTe - tonLyThuyet
                if (chenhLech === 0) {
                  return (
                    <div className="p-2.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl flex items-center space-x-2 font-bold text-xs">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>Tiền trong két khớp 100% với sổ sách (0 đ)</span>
                    </div>
                  )
                }
                return (
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl space-y-2">
                    <div className="flex items-center justify-between font-bold text-amber-900">
                      <span>⚠️ Chênh lệch kiểm két:</span>
                      <span className="font-mono font-black text-sm text-rose-600">
                        {chenhLech > 0 ? `+${chenhLech.toLocaleString()}đ (Thừa)` : `${chenhLech.toLocaleString()}đ (Thiếu)`}
                      </span>
                    </div>
                    <div>
                      <label className="font-bold text-amber-800 block mb-1">
                        Lý do giải trình chênh lệch (Bắt buộc):
                      </label>
                      <input
                        type="text"
                        placeholder="Ví dụ: Thối nhầm tiền lẻ cho khách..."
                        value={closeLyDoChenhLech}
                        onChange={(e) => setCloseLyDoChenhLech(e.target.value)}
                        className="w-full bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 rounded-lg px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none"
                      />
                    </div>
                  </div>
                )
              })()}

              {/* Ô nhập tiền để lại két cho ca sau */}
              <div>
                <label className="text-slate-800 font-bold block mb-1">
                  2. Tiền Để Lại Két Cho Ca Sau (VNĐ) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={formatVND(closeTienDeLai)}
                  onChange={(e) => setCloseTienDeLai(parseVND(e.target.value))}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 font-mono font-bold text-sm text-slate-900 focus:outline-none"
                />
              </div>

              {/* Tiền nộp chủ tiệm tự tính */}
              <div className="p-3.5 bg-indigo-50 border border-indigo-200/80 rounded-xl flex items-center justify-between font-bold text-indigo-950">
                <span>3. Tiền Bàn Giao Nộp Chủ Tiệm:</span>
                <span className="font-mono font-black text-base text-indigo-700">
                  {Math.max(0, closeTonThucTe - closeTienDeLai).toLocaleString()} đ
                </span>
              </div>
            </div>

            {/* Footer Buttons */}
            <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setShowCloseModal(false)}
                className="px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                onClick={handleCloseShiftSubmit}
                disabled={closeShiftMutation.isPending}
                className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl shadow-2xs transition-colors cursor-pointer flex items-center space-x-1.5"
              >
                <Lock className="w-4 h-4" />
                <span>Xác Nhận Kết Ca</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL ĐIỀU CHỈNH TỒN ĐẦU KÉT CA ĐANG MỞ */}
      {/* ========================================================================= */}
      {showEditTonDauModal && activeShift && (
        <div className="fixed inset-0 z-60 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 ths-overlay">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl rounded-2xl max-w-md w-full p-5 sm:p-6 space-y-4 ths-dialog">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center space-x-2">
                <div className="p-2 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 rounded-xl">
                  <Edit3 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">Chỉnh Sửa Tồn Đầu Két</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{activeShift.ten_ca} • Ngày {activeShift.ngay}</p>
                </div>
              </div>
              <button onClick={() => setShowEditTonDauModal(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                Điều chỉnh lại số tiền tồn đầu két thực tế của ca hiện tại. Hệ thống sẽ tự động tính toán lại tồn két lý thuyết và cập nhật đồng bộ toàn bộ sổ quỹ.
              </p>

              <div>
                <label className="text-slate-700 dark:text-slate-300 font-bold block mb-1">
                  Số Tiền Tồn Đầu Két Thực Tế (VNĐ) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={formatVND(editingTonDauValue)}
                  onChange={(e) => setEditingTonDauValue(parseVND(e.target.value))}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 font-mono font-bold text-base text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
                  autoFocus
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setEditingTonDauValue(617000)}
                  className="px-2.5 py-1 text-[11px] font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/40 hover:bg-indigo-100 rounded-lg border border-indigo-200 dark:border-indigo-800 cursor-pointer transition-colors"
                >
                  Gợi ý: 617.000 đ
                </button>
                <button
                  type="button"
                  onClick={() => setEditingTonDauValue(0)}
                  className="px-2.5 py-1 text-[11px] font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer transition-colors"
                >
                  0 đ
                </button>
              </div>
            </div>

            <div className="flex justify-end space-x-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                onClick={() => setShowEditTonDauModal(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl cursor-pointer"
              >
                Hủy
              </button>
              <button
                onClick={handleUpdateTonDauSubmit}
                disabled={updateTonDauMutation.isPending}
                className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-2xs transition-colors cursor-pointer flex items-center space-x-1.5"
              >
                <span>{updateTonDauMutation.isPending ? 'Đang lưu...' : 'Lưu Thay Đổi'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 3: TẠO PHIẾU THU / CHI (KÈM BẢNG NHẬP KHO VẬT TƯ & ĐẶC TÍNH) */}
      {/* ========================================================================= */}
      {showVoucherModal && (
        <div className="fixed inset-0 z-60 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 ths-overlay overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl rounded-2xl max-w-2xl w-full p-5 sm:p-6 space-y-4 ths-dialog my-8 max-h-[90vh] overflow-y-auto">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center space-x-2">
                <Wallet className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                <span>Lập Phiếu Thu / Chi Tiền Mặt</span>
              </h3>
              <button onClick={() => setShowVoucherModal(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form body */}
            <div className="space-y-4 text-xs">
              {/* Loại phiếu */}
              <div>
                <label className="text-slate-700 dark:text-slate-300 font-bold block mb-1.5">Loại Phiếu</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setVoucherLoai('thu')}
                    className={`py-2 text-xs font-bold rounded-xl border transition-all cursor-pointer ${voucherLoai === 'thu'
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
                      }`}
                  >
                    + Phiếu Thu Tiền
                  </button>
                  <button
                    type="button"
                    onClick={() => setVoucherLoai('chi')}
                    className={`py-2 text-xs font-bold rounded-xl border transition-all cursor-pointer ${voucherLoai === 'chi'
                        ? 'bg-rose-600 text-white border-rose-600 shadow-2xs'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
                      }`}
                  >
                    - Phiếu Chi Tiền
                  </button>
                </div>
              </div>

              {/* Danh mục & Số tiền */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-700 dark:text-slate-300 font-bold block mb-1.5">Danh Mục Thu / Chi</label>
                  <select
                    value={voucherDanhMucId}
                    onChange={(e) => setVoucherDanhMucId(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-slate-900 dark:text-white font-bold focus:outline-none"
                  >
                    <option value="">-- Chọn danh mục --</option>
                    {categories
                      .filter((c: any) => c.loai === voucherLoai)
                      .map((c: any) => (
                        <option key={c.id} value={c.id}>
                          {c.ten}
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-slate-700 dark:text-slate-300 font-bold">Số Tiền (VNĐ)</label>
                    {voucherLoai === 'chi' && totalTienNhapKho > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setVoucherSoTien(totalTienNhapKho)
                          if (!voucherLyDo) {
                            const tenItems = nhapKhoRows
                              .filter(r => r.vat_tu_id)
                              .map(r => r.ten_vat_tu)
                              .slice(0, 3)
                              .join(', ')
                            setVoucherLyDo(`Nhập kho vật tư: ${tenItems}`)
                          }
                        }}
                        className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 underline cursor-pointer"
                      >
                        ⚡ Lấy tổng tiền nhập kho ({formatVND(totalTienNhapKho)}đ)
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    placeholder="0"
                    value={formatVND(voucherSoTien)}
                    onChange={(e) => setVoucherSoTien(parseVND(e.target.value))}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-slate-900 dark:text-white font-mono font-bold text-sm focus:outline-none"
                  />
                </div>
              </div>

              {/* Diễn giải */}
              <div>
                <label className="text-slate-700 dark:text-slate-300 font-bold block mb-1.5">Lý Do / Diễn Giải</label>
                <input
                  type="text"
                  placeholder="Nhập chi tiết nội dung giao dịch..."
                  value={voucherLyDo}
                  onChange={(e) => setVoucherLyDo(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-slate-900 dark:text-white focus:outline-none"
                />
              </div>

              {/* BẢNG NHẬP KHO VẬT TƯ (CHỈ HIỆN KHI CHI TIỀN) */}
              {voucherLoai === 'chi' && (
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center space-x-2">
                      <div className="p-1.5 bg-amber-500/10 text-amber-600 rounded-lg">
                        <Boxes className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="font-extrabold text-slate-900 dark:text-white text-xs flex items-center space-x-2">
                          <span>Bảng Nhập Kho Tự Động</span>
                          <span className="text-[10px] font-normal text-slate-500 dark:text-slate-400">
                            (Vật tư điền vào đây sẽ tự động cộng tồn kho khi lập phiếu chi)
                          </span>
                        </h4>
                      </div>
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-300">
                      Tổng tiền hàng: <strong className="font-mono text-slate-900 dark:text-white">{formatVND(totalTienNhapKho)} VNĐ</strong>
                    </div>
                  </div>

                  <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden bg-slate-50/50 dark:bg-slate-800/30">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold uppercase text-[10px] tracking-wider">
                            <th className="py-2 px-3 min-w-[220px]">Tên Vật Tư & Đặc Tính</th>
                            <th className="py-2 px-3 w-[90px] text-center">Số Lượng</th>
                            <th className="py-2 px-3 w-[130px] text-right">Đơn Giá</th>
                            <th className="py-2 px-3 w-[130px] text-right">Thành Tiền</th>
                            <th className="py-2 px-2 w-[35px] text-center"></th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                          {nhapKhoRows.map((row, index) => (
                            <tr key={row.id} className="hover:bg-white dark:hover:bg-slate-800/60 transition-colors">
                              {/* Cột chọn vật tư */}
                              <td className="py-2 px-3">
                                {row.vat_tu_id ? (
                                  <div className="flex items-center justify-between p-1.5 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg">
                                    <div className="min-w-0 pr-2">
                                      <p className="font-bold text-slate-900 dark:text-white text-xs truncate">
                                        {row.ten_vat_tu}
                                      </p>
                                      <div className="flex items-center space-x-1.5 text-[10px] text-slate-500 dark:text-slate-400">
                                        {row.sku && <span className="font-mono bg-white dark:bg-slate-900 px-1 rounded border border-slate-200 dark:border-slate-700">{row.sku}</span>}
                                        {row.don_vi_tinh && <span>({row.don_vi_tinh})</span>}
                                      </div>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => handleOpenSelectStock(index)}
                                      className="text-[11px] font-bold text-amber-700 dark:text-amber-300 hover:underline shrink-0 cursor-pointer px-1.5 py-0.5 rounded hover:bg-amber-100"
                                    >
                                      Đổi
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => handleOpenSelectStock(index)}
                                    className="w-full text-left px-3 py-2 bg-white dark:bg-slate-900 hover:bg-amber-50/60 dark:hover:bg-slate-800 hover:border-amber-400 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-400 hover:text-amber-700 font-medium text-xs flex items-center justify-between group transition-all cursor-pointer"
                                  >
                                    <span className="truncate">Bấm để chọn tên & đặc tính...</span>
                                    <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-amber-600 shrink-0" />
                                  </button>
                                )}
                              </td>

                              {/* Số lượng */}
                              <td className="py-2 px-3 text-center">
                                <input
                                  type="number"
                                  min="1"
                                  value={row.so_luong || ''}
                                  onChange={(e) => handleUpdateNhapKhoRow(index, 'so_luong', Math.max(1, parseInt(e.target.value) || 1))}
                                  disabled={!row.vat_tu_id}
                                  className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1.5 text-center font-mono font-bold text-slate-900 dark:text-white focus:outline-none disabled:bg-slate-100 dark:disabled:bg-slate-800 disabled:opacity-50"
                                />
                              </td>

                              {/* Đơn giá */}
                              <td className="py-2 px-3 text-right">
                                <input
                                  type="text"
                                  value={formatVND(row.don_gia)}
                                  onChange={(e) => handleUpdateNhapKhoRow(index, 'don_gia', parseVND(e.target.value))}
                                  disabled={!row.vat_tu_id}
                                  className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1.5 text-right font-mono text-slate-900 dark:text-white focus:outline-none disabled:bg-slate-100 dark:disabled:bg-slate-800 disabled:opacity-50"
                                />
                              </td>

                              {/* Thành tiền */}
                              <td className="py-2 px-3 text-right">
                                <span className="font-mono font-bold text-slate-900 dark:text-white">
                                  {formatVND(row.thanh_tien)} đ
                                </span>
                              </td>

                              {/* Nút xóa */}
                              <td className="py-2 px-2 text-center">
                                <button
                                  type="button"
                                  onClick={() => handleRemoveNhapKhoRow(index)}
                                  className="text-slate-400 hover:text-rose-600 p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                                  title="Xóa dòng"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="p-2.5 bg-slate-100/60 dark:bg-slate-800/60 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={handleAddNhapKhoRow}
                        className="px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-amber-400 hover:bg-amber-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-lg font-bold text-xs flex items-center space-x-1 transition-all cursor-pointer shadow-2xs"
                      >
                        <Plus className="w-3.5 h-3.5 text-amber-600" />
                        <span>Thêm dòng mới (+)</span>
                      </button>

                      <div className="text-[11px] text-slate-500 italic">
                        Bấm cột Tên vật tư để chọn hoặc tạo mới theo Đặc tính
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Footer Buttons */}
            <div className="border-t border-slate-100 pt-3 flex justify-end space-x-2">
              <button
                onClick={() => setShowVoucherModal(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Hủy
              </button>
              <button
                onClick={handleCreateVoucherSubmit}
                disabled={createPhieuMutation.isPending}
                className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-2xs transition-colors cursor-pointer flex items-center space-x-1.5"
              >
                <span>Xác Nhận Lập Phiếu</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 4: BỘ CHỌN VẬT TƯ & ĐẶC TÍNH (CASCADE: TÊN >> ĐẶC TÍNH) */}
      {/* ========================================================================= */}
      {showSelectStockModal && (
        <VatTuDacTinhSelector
          title="Chọn Vật Tư & Đặc Tính (Phiếu Chi Mua Hàng)"
          defaultKeyword={stockSearchKeyword}
          onClose={() => {
            setShowSelectStockModal(false)
            setPickingRowIndex(null)
          }}
          onSelect={(res) => {
            if (pickingRowIndex !== null) {
              setNhapKhoRows((prev) => {
                const next = [...prev]
                const currentRow = next[pickingRowIndex] || { so_luong: 1 }
                const sl = currentRow.so_luong > 0 ? currentRow.so_luong : 1
                const gia = res.donGia || 0
                next[pickingRowIndex] = {
                  ...currentRow,
                  vat_tu_id: res.vatTuId,
                  vat_tu_bien_the_id: res.bienTheId,
                  ten_vat_tu: res.tenVatTu,
                  don_vi_tinh: res.donViTinh,
                  don_gia: gia,
                  thanh_tien: sl * gia,
                }
                return next
              })
            }
            setShowSelectStockModal(false)
            setPickingRowIndex(null)
          }}
        />
      )}

      {/* ========================================================================= */}
      {/* MODAL 5: HỦY PHIẾU THU / CHI */}
      {/* ========================================================================= */}
      {cancelVoucherId && isCashier && (
        <div className="fixed inset-0 z-60 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 ths-overlay">
          <div className="p-5 sm:p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl rounded-2xl max-w-md w-full space-y-4 ths-dialog">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Hủy Phiếu Thu / Chi</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Phiếu bị hủy sẽ được gạch ngang trong sổ quỹ và hoàn trả số dư tồn két.
            </p>
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Lý Do Hủy Phiếu (Bắt buộc)
              </label>
              <input
                type="text"
                placeholder="Nhập lý do hủy phiếu..."
                value={cancelLyDoText}
                onChange={(e) => setCancelLyDoText(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2 text-xs text-slate-900 dark:text-white focus:outline-none"
              />
            </div>
            <div className="flex justify-end space-x-2 pt-2">
              <button
                onClick={() => setCancelVoucherId(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl cursor-pointer"
              >
                Đóng
              </button>
              <button
                onClick={handleCancelVoucherSubmit}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl cursor-pointer"
              >
                Xác Nhận Hủy Phiếu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 6: XEM CHI TIẾT CA ĐÃ KẾT THÚC (READ ONLY) */}
      {/* ========================================================================= */}
      {selectedShiftForDetail && (
        <div className="fixed inset-0 z-60 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 ths-overlay">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl rounded-2xl max-w-lg w-full p-5 sm:p-6 space-y-4 ths-dialog max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Chi Tiết Ca: {selectedShiftForDetail.ten_ca}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">{selectedShiftForDetail.ngay} • Người mở: {selectedShiftForDetail.nhan_vien_mo_ca}</p>
              </div>
              <button onClick={() => setSelectedShiftForDetail(null)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs font-mono">
              <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-[10px] text-slate-500 dark:text-slate-400 block">Tồn Đầu:</span>
                <span className="font-bold text-slate-800 dark:text-slate-100 text-sm">{(selectedShiftForDetail.ton_dau || 0).toLocaleString()}đ</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                <span className="text-[10px] text-slate-500 block">Tồn Cuối (Thực tế):</span>
                <span className="font-bold text-slate-900 text-sm">{(selectedShiftForDetail.ton_cuoi || 0).toLocaleString()}đ</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                <span className="text-[10px] text-slate-500 block">Chênh Lệch Két:</span>
                <span className={`font-bold text-sm ${selectedShiftForDetail.chenh_lech !== 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                  {(selectedShiftForDetail.chenh_lech || 0).toLocaleString()}đ
                </span>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                <span className="text-[10px] text-slate-500 block">Tiền Nộp Chủ:</span>
                <span className="font-bold text-emerald-600 text-sm">{(selectedShiftForDetail.tien_nop_chu || 0).toLocaleString()}đ</span>
              </div>
              <div className="p-3 bg-sky-50 rounded-xl border border-sky-100">
                <span className="text-[10px] text-sky-700 block">Chuyển Khoản (Bank):</span>
                <span className="font-bold text-sky-800 text-sm">{(selectedShiftForDetail.tong_chuyen_khoan || 0).toLocaleString()}đ</span>
              </div>
              <div className="p-3 bg-purple-50 rounded-xl border border-purple-100">
                <span className="text-[10px] text-purple-700 block">Quẹt Thẻ (POS):</span>
                <span className="font-bold text-purple-800 text-sm">{(selectedShiftForDetail.tong_quet_the || 0).toLocaleString()}đ</span>
              </div>
            </div>

            {selectedShiftForDetail.ly_do_chenh_lech && (
              <div className="p-3 bg-amber-50 text-amber-900 text-xs rounded-xl border border-amber-200">
                <strong>Giải trình chênh lệch:</strong> {selectedShiftForDetail.ly_do_chenh_lech}
              </div>
            )}

            <div className="flex justify-end pt-2">
              <button onClick={() => setSelectedShiftForDetail(null)} className="px-4 py-2 bg-slate-900 text-white font-bold rounded-xl text-xs cursor-pointer">
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
