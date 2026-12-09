'use client'

import React, { useState, useEffect, useMemo, Fragment } from 'react'
import {
  Folder,
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Plus,
  Edit3,
  ClipboardCheck,
  CheckCircle2,
  ChevronRight,
  ChevronDown,
  Layers,
  FileSpreadsheet,
  Tag,
  Search,
  SlidersHorizontal,
  X,
  Sparkles,
  Boxes,
  Trash2,
} from 'lucide-react'
import * as XLSX from 'xlsx'
import { formatVND, parseVND } from '@/lib/format-utils'
import {
  VatTu,
  getStoredStaff,
  loadStaff,
  NhanVien,
  addNotification,
  PhieuKiemKe,
  KiemKeDong,
  getCurrentUser,
} from '@/lib/bill-store'

import {
  useInventoryQuery,
  useInventoryLogsQuery,
  useInventoryAuditQuery,
  useInventoryReportQuery,
  useIssueStockMutation,
  useAddStockMutation,
  useAddStockWithVariantsMutation,
  useEditStockMutation,
  useConfirmAuditMutation,
} from '@/hooks/use-queries'

import { useToast } from '@/components/ui/Toast'
import { VatTuDacTinhSelector } from '@/components/inventory/VatTuDacTinhSelector'

interface AttributeConfig {
  name: string
  values: string[]
}

interface VariantRow {
  sku: string
  ten_bien_the: string
  dac_tinh_json: Record<string, string>
  dac_tinh_tom_tat: string
  gia_nhap: number
  gia_ban: number
  ton_kho_ban_dau: number
  ton_toi_thieu: number
}

export default function StockPage() {
  const [currentUser, setCurrentUser] = useState<any>(null)
  const [activeTab, setActiveTab] = useState<'inventory' | 'history' | 'audit' | 'report'>('inventory')

  // React Query Hooks (Rule 8 - Single Source of Truth & Auto-refetch)
  const { data: items = [], isLoading: isLoadingInventory } = useInventoryQuery()
  const { data: logs = [] } = useInventoryLogsQuery()
  const { data: auditList = [] } = useInventoryAuditQuery()

  const issueStockMutation = useIssueStockMutation()
  const addStockMutation = useAddStockMutation()
  const addStockWithVariantsMutation = useAddStockWithVariantsMutation()
  const editStockMutation = useEditStockMutation()
  const confirmAuditMutation = useConfirmAuditMutation()

  // Toast
  const { showToast: pushToast } = useToast()
  const showToastMsg = (message: string, type: 'success' | 'error' | 'info' = 'success') => pushToast(message, type)

  // Staff state
  const [staffList, setStaffList] = useState<NhanVien[]>([])
  const [selectedStaff, setSelectedStaff] = useState('')

  // Expand / Collapse accordions for items with variants
  const [expandedItems, setExpandedItems] = useState<Record<string, boolean>>({ 'vt-b5': true })

  // Search filter for stock list
  const [searchStock, setSearchStock] = useState('')

  // Modal Xuất kho (Issue)
  const [showIssueModal, setShowIssueModal] = useState(false)
  const [selectedItem, setSelectedItem] = useState('')
  const [selectedVariantId, setSelectedVariantId] = useState('')
  const [quantity, setQuantity] = useState(1)
  const [issueReason, setIssueReason] = useState('Dùng cho khách')

  // Modal Nhập kho nhanh (Receive)
  const [showReceiveModal, setShowReceiveModal] = useState(false)
  const [receiveItemId, setReceiveItemId] = useState('')
  const [receiveVariantId, setReceiveVariantId] = useState('')
  const [receiveQuantity, setReceiveQuantity] = useState(10)
  const [receivePrice, setReceivePrice] = useState(0)
  const [receiveReason, setReceiveReason] = useState('Nhập hàng định kỳ')
  const [showQuickSelectorModal, setShowQuickSelectorModal] = useState(false)

  // Modal Thêm Vật tư mới (Đơn hoặc Đa biến thể)
  const [showAddModal, setShowAddModal] = useState(false)
  const [addMode, setAddMode] = useState<'simple' | 'variant'>('variant')
  const [newTen, setNewTen] = useState('')
  const [newMa, setNewMa] = useState('')
  const [newNhom, setNewNhom] = useState('Chăm sóc da')
  const [newDvt, setNewDvt] = useState('Chai')
  const [newTonKho, setNewTonKho] = useState(10)
  const [newTonToiThieu, setNewTonToiThieu] = useState(5)
  const [newGiaNhap, setNewGiaNhap] = useState(150000)

  // Matrix Generator State
  const [attributes, setAttributes] = useState<AttributeConfig[]>([
    { name: 'Dung tích', values: ['30ml', '100ml'] },
  ])
  const [newAttrInput, setNewAttrInput] = useState<Record<number, string>>({})
  const [matrixVariants, setMatrixVariants] = useState<VariantRow[]>([])

  // Bulk Apply for Matrix
  const [bulkGiaNhap, setBulkGiaNhap] = useState<number | ''>('')
  const [bulkGiaBan, setBulkGiaBan] = useState<number | ''>('')
  const [bulkTonKho, setBulkTonKho] = useState<number | ''>('')

  // Edit simple item
  const [editingItem, setEditingItem] = useState<VatTu | null>(null)

  // Audit state
  const [isAuditing, setIsAuditing] = useState(false)
  const [auditDraft, setAuditDraft] = useState<KiemKeDong[]>([])
  const [errorLines, setErrorLines] = useState<Record<string, boolean>>({})
  const [selectedReport, setSelectedReport] = useState<PhieuKiemKe | null>(null)

  // History filters
  const [filterDate, setFilterDate] = useState('')
  const [filterVatTuId, setFilterVatTuId] = useState('')

  // Report filters (Date Range & Characteristic Filtering)
  const todayStr = new Date().toISOString().split('T')[0]
  const defaultMonthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1)
    .toISOString()
    .split('T')[0]

  const [reportFromDate, setReportFromDate] = useState(defaultMonthStart)
  const [reportToDate, setReportToDate] = useState(todayStr)
  const [reportVatTuFilter, setReportVatTuFilter] = useState('')
  const [reportSearch, setReportSearch] = useState('')

  // Query Report
  const { data: reportResponse, isLoading: isLoadingReport } = useInventoryReportQuery({
    from: reportFromDate,
    to: reportToDate,
    vat_tu_id: reportVatTuFilter,
  })

  // Auto select initial items
  useEffect(() => {
    if (items.length > 0) {
      if (!selectedItem) setSelectedItem(items[0].id)
      if (!receiveItemId) setReceiveItemId(items[0].id)
    }
  }, [items, selectedItem, receiveItemId])

  // Sync current user & staff
  useEffect(() => {
    setCurrentUser(getCurrentUser())
    const syncStaff = () => {
      const st = getStoredStaff()
      setStaffList(st)
      setSelectedStaff((prev) => prev || (st[0]?.id ?? ''))
    }
    window.addEventListener('storage_staff_updated', syncStaff)
    syncStaff()
    void loadStaff()
    return () => window.removeEventListener('storage_staff_updated', syncStaff)
  }, [])

  // Update selected variant when item changes in Issue / Receive Modal
  useEffect(() => {
    const cur = items.find((i) => i.id === selectedItem)
    if (cur?.bien_the && cur.bien_the.length > 0) {
      setSelectedVariantId(cur.bien_the[0].id)
    } else {
      setSelectedVariantId('')
    }
  }, [selectedItem, items])

  useEffect(() => {
    const cur = items.find((i) => i.id === receiveItemId)
    if (cur?.bien_the && cur.bien_the.length > 0) {
      setReceiveVariantId(cur.bien_the[0].id)
      setReceivePrice(cur.bien_the[0].gia_nhap || 0)
    } else {
      setReceiveVariantId('')
      setReceivePrice(cur?.gia_nhap || 0)
    }
  }, [receiveItemId, items])

  // Generate Cartesian Product Matrix Variants whenever Attributes or Basic Info changes
  useEffect(() => {
    if (addMode !== 'variant') return

    const validAttrs = attributes.filter((a) => a.name.trim() && a.values.length > 0)
    if (validAttrs.length === 0) {
      setMatrixVariants([])
      return
    }

    const cartesian = (arrays: string[][]): string[][] => {
      return arrays.reduce((acc, curr) => acc.flatMap((c) => curr.map((n) => [...c, n])), [[]] as string[][])
    }

    const valueCombos = cartesian(validAttrs.map((a) => a.values))
    const baseCode = (newMa.trim() || newTen.trim().substring(0, 4) || 'VT').toUpperCase().replace(/\s+/g, '-')

    const newVariants: VariantRow[] = valueCombos.map((combo, idx) => {
      const dacTinhObj: Record<string, string> = {}
      validAttrs.forEach((attr, aIdx) => {
        dacTinhObj[attr.name] = combo[aIdx]
      })

      const summary = combo.join(' - ')
      const skuSuffix = combo.map((v) => v.replace(/[^a-zA-Z0-9]/g, '').toUpperCase()).join('-')
      const sku = `${baseCode}-${skuSuffix || idx + 1}`
      const tenBienThe = `${newTen.trim() || 'Vật tư'} - ${summary}`

      // Check if existing variant has values already entered to preserve user input
      const existing = matrixVariants[idx]

      return {
        sku: existing?.sku || sku,
        ten_bien_the: tenBienThe,
        dac_tinh_json: dacTinhObj,
        dac_tinh_tom_tat: summary,
        gia_nhap: existing?.gia_nhap ?? (typeof bulkGiaNhap === 'number' ? bulkGiaNhap : 150000),
        gia_ban: existing?.gia_ban ?? (typeof bulkGiaBan === 'number' ? bulkGiaBan : 250000),
        ton_kho_ban_dau: existing?.ton_kho_ban_dau ?? (typeof bulkTonKho === 'number' ? bulkTonKho : 10),
        ton_toi_thieu: existing?.ton_toi_thieu ?? 5,
      }
    })

    setMatrixVariants(newVariants)
  }, [attributes, newTen, newMa, addMode])

  // Helper attribute manipulation
  const handleAddAttrValue = (attrIdx: number) => {
    const val = (newAttrInput[attrIdx] || '').trim()
    if (!val) return
    const updated = [...attributes]
    if (!updated[attrIdx].values.includes(val)) {
      updated[attrIdx].values.push(val)
      setAttributes(updated)
    }
    setNewAttrInput({ ...newAttrInput, [attrIdx]: '' })
  }

  const handleRemoveAttrValue = (attrIdx: number, valIdx: number) => {
    const updated = [...attributes]
    updated[attrIdx].values.splice(valIdx, 1)
    setAttributes(updated)
  }

  const handleAddAttributeBlock = () => {
    setAttributes([...attributes, { name: '', values: [] }])
  }

  const handleRemoveAttributeBlock = (idx: number) => {
    const updated = attributes.filter((_, i) => i !== idx)
    setAttributes(updated)
  }

  const handleApplyBulk = () => {
    setMatrixVariants((prev) =>
      prev.map((v) => ({
        ...v,
        gia_nhap: typeof bulkGiaNhap === 'number' ? bulkGiaNhap : v.gia_nhap,
        gia_ban: typeof bulkGiaBan === 'number' ? bulkGiaBan : v.gia_ban,
        ton_kho_ban_dau: typeof bulkTonKho === 'number' ? bulkTonKho : v.ton_kho_ban_dau,
      }))
    )
    showToastMsg('Đã áp dụng thông số hàng loạt cho tất cả biến thể!', 'success')
  }

  // Submit Add Item
  const handleCreateStock = () => {
    if (!newTen.trim()) {
      showToastMsg('Vui lòng nhập tên vật tư!', 'error')
      return
    }

    if (addMode === 'simple') {
      addStockMutation.mutate(
        {
          action: 'create',
          ten: newTen.trim(),
          ma_vat_tu: '',
          nhom_vat_tu: newNhom.trim() || 'Mỹ phẩm',
          don_vi_tinh: newDvt.trim() || 'Cái',
          ton_kho_ban_dau: 0,
          ton_toi_thieu: 5,
          gia_nhap: newGiaNhap,
          nhan_vien_id: selectedStaff || 'nv-1',
        },
        {
          onSuccess: () => {
            setShowAddModal(false)
            resetAddForm()
            showToastMsg(`Đã tạo vật tư "${newTen}" thành công!`, 'success')
          },
          onError: (err: any) => showToastMsg(err.message || 'Lỗi tạo vật tư', 'error'),
        }
      )
    } else {
      const validAttrs = attributes.filter((a) => a.name.trim() && a.values.length > 0)
      if (validAttrs.length === 0) {
        showToastMsg('Cần cấu hình ít nhất 1 đặc tính và giá trị!', 'error')
        return
      }

      const cartesian = (arrays: string[][]): string[][] => {
        return arrays.reduce((acc, curr) => acc.flatMap((c) => curr.map((n) => [...c, n])), [[]] as string[][])
      }

      const valueCombos = cartesian(validAttrs.map((a) => a.values))
      const baseCode = (newTen.trim().substring(0, 4) || 'VT').toUpperCase().replace(/\s+/g, '-')

      const variants: VariantRow[] = valueCombos.map((combo, idx) => {
        const dacTinhObj: Record<string, string> = {}
        validAttrs.forEach((attr, aIdx) => {
          dacTinhObj[attr.name] = combo[aIdx]
        })

        const summary = combo.join(' - ')
        const skuSuffix = combo.map((v) => v.replace(/[^a-zA-Z0-9]/g, '').toUpperCase()).join('-')
        const sku = `${baseCode}-${skuSuffix || idx + 1}`
        const tenBienThe = `${newTen.trim() || 'Vật tư'} - ${summary}`

        return {
          sku,
          ten_bien_the: tenBienThe,
          dac_tinh_json: dacTinhObj,
          dac_tinh_tom_tat: summary,
          gia_nhap: newGiaNhap,
          gia_ban: Math.round(newGiaNhap * 1.5),
          ton_kho_ban_dau: 0,
          ton_toi_thieu: 5,
        }
      })

      addStockWithVariantsMutation.mutate(
        {
          action: 'create_with_variants',
          ten: newTen.trim(),
          ma_vat_tu: '',
          nhom_vat_tu: newNhom.trim() || 'Mỹ phẩm',
          don_vi_tinh: newDvt.trim() || 'Cái',
          nhan_vien_id: selectedStaff || 'nv-1',
          variants,
        },
        {
          onSuccess: () => {
            setShowAddModal(false)
            resetAddForm()
            showToastMsg(`Đã tạo vật tư "${newTen}" với ${variants.length} biến thể đặc tính!`, 'success')
          },
          onError: (err: any) => showToastMsg(err.message || 'Lỗi tạo vật tư có biến thể', 'error'),
        }
      )
    }
  }

  const resetAddForm = () => {
    setNewTen('')
    setNewMa('')
    setNewNhom('Mỹ phẩm')
    setNewDvt('Chai')
    setNewTonKho(0)
    setNewGiaNhap(150000)
    setAttributes([{ name: 'Dung tích', values: ['30ml', '100ml'] }])
  }

  // Handle Quick Issue (Xuất kho)
  const handleConfirmIssue = () => {
    if (!selectedItem || quantity <= 0) return
    const targetItem = items.find((i) => i.id === selectedItem)
    if (!targetItem) return

    const targetVariant = targetItem.bien_the?.find((v: any) => v.id === selectedVariantId)
    const availableStock = targetVariant ? targetVariant.ton_kho : targetItem.ton_kho

    if (quantity > availableStock) {
      showToastMsg(`Số lượng xuất (${quantity}) vượt quá tồn hiện tại (${availableStock})!`, 'error')
      return
    }

    issueStockMutation.mutate(
      {
        action: 'transaction',
        loai: 'xuat',
        vat_tu_id: selectedItem,
        bien_the_id: selectedVariantId || undefined,
        so_luong: quantity,
        nhan_vien_id: selectedStaff || 'nv-1',
        ghi_chu: issueReason,
      },
      {
        onSuccess: () => {
          showToastMsg(`Xuất kho thành công ${quantity} ${targetItem.don_vi_tinh}!`, 'success')
          setShowIssueModal(false)
          setQuantity(1)
        },
        onError: (err: any) => showToastMsg(err.message || 'Lỗi xuất kho', 'error'),
      }
    )
  }

  // Handle Quick Receive (Nhập kho)
  const handleConfirmReceive = () => {
    if (!receiveItemId || receiveQuantity <= 0) return
    const targetItem = items.find((i) => i.id === receiveItemId)
    if (!targetItem) return

    issueStockMutation.mutate(
      {
        action: 'transaction',
        loai: 'nhap',
        vat_tu_id: receiveItemId,
        bien_the_id: receiveVariantId || undefined,
        so_luong: receiveQuantity,
        don_gia: receivePrice || undefined,
        nhan_vien_id: selectedStaff || 'nv-1',
        ghi_chu: receiveReason,
      },
      {
        onSuccess: () => {
          showToastMsg(`Nhập kho thành công ${receiveQuantity} ${targetItem.don_vi_tinh}!`, 'success')
          setShowReceiveModal(false)
          setReceiveQuantity(10)
        },
        onError: (err: any) => showToastMsg(err.message || 'Lỗi nhập kho', 'error'),
      }
    )
  }

  // Handle Export Excel for Report
  const handleExportReportExcel = () => {
    if (!reportResponse?.data || reportResponse.data.length === 0) {
      showToastMsg('Không có dữ liệu để xuất Excel!', 'error')
      return
    }

    const sheetRows = [
      ['BÁO CÁO NHẬP - XUẤT - TỒN THEO VẬT TƯ & ĐẶC TÍNH'],
      [`Từ ngày: ${reportFromDate} - Đến ngày: ${reportToDate}`],
      [],
      [
        'STT',
        'Tên Vật Tư',
        'Đặc Tính / Biến Thể',
        'Mã SKU',
        'Đơn Vị Tính',
        'Tồn Đầu Kỳ',
        'Nhập Trong Kỳ',
        'Xuất Trong Kỳ',
        'Tồn Cuối Kỳ',
        'Đơn Giá Nhập',
        'Trị Giá Nhập (VND)',
        'Trị Giá Xuất (VND)',
        'Trị Giá Tồn Cuối (VND)',
      ],
      ...reportResponse.data.map((r: any, idx: number) => [
        idx + 1,
        r.ten_vat_tu,
        r.dac_tinh || 'Chuẩn',
        r.ma_sku || '',
        r.don_vi_tinh,
        r.ton_dau,
        r.nhap_trong_ky,
        r.xuat_trong_ky,
        r.ton_cuoi,
        r.don_gia_nhap,
        r.gia_tri_nhap,
        r.gia_tri_xuat,
        r.gia_tri_ton_cuoi,
      ]),
      [],
      [
        'TỔNG CỘNG',
        '',
        '',
        '',
        '',
        '',
        reportResponse.summary?.tong_nhap_sl || 0,
        reportResponse.summary?.tong_xuat_sl || 0,
        '',
        '',
        reportResponse.summary?.tong_gia_tri_nhap || 0,
        reportResponse.summary?.tong_gia_tri_xuat || 0,
        reportResponse.summary?.tong_gia_tri_ton_cuoi || 0,
      ],
    ]

    const wb = XLSX.utils.book_new()
    const ws = XLSX.utils.aoa_to_sheet(sheetRows)
    XLSX.utils.book_append_sheet(wb, ws, 'BaoCao_DacTinh')
    XLSX.writeFile(wb, `BaoCao_VatTu_DacTinh_${reportFromDate}_den_${reportToDate}.xlsx`)
    showToastMsg('Đã xuất file Excel báo cáo thành công!', 'success')
  }

  // Filtered Stock list
  const filteredItems = useMemo(() => {
    const q = searchStock.toLowerCase().trim()
    if (!q) return items
    return items.filter((i: any) => {
      const matchParent = i.ten.toLowerCase().includes(q) || (i.ma_vat_tu && i.ma_vat_tu.toLowerCase().includes(q))
      const matchVariant = i.bien_the?.some(
        (v: any) =>
          v.ten_bien_the.toLowerCase().includes(q) ||
          v.ma_sku.toLowerCase().includes(q) ||
          v.dac_tinh_tom_tat.toLowerCase().includes(q)
      )
      return matchParent || matchVariant
    })
  }, [items, searchStock])

  // Filtered Report rows
  const filteredReportRows = useMemo(() => {
    if (!reportResponse?.data) return []
    const q = reportSearch.toLowerCase().trim()
    if (!q) return reportResponse.data
    return reportResponse.data.filter(
      (r: any) =>
        r.ten_vat_tu.toLowerCase().includes(q) ||
        r.dac_tinh.toLowerCase().includes(q) ||
        r.ma_sku.toLowerCase().includes(q)
    )
  }, [reportResponse, reportSearch])

  return (
    <div className="space-y-6">
      {/* 1. HEADER BAR CHUẨN ĐỒNG BỘ */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl sm:rounded-2xl p-4 sm:p-5 shadow-2xs">
        <div>
          <div className="flex items-center space-x-2 text-blue-600 dark:text-blue-400 mb-1">
            <Boxes className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wider">KHO VẬT TƯ & CÔNG CỤ SALON</span>
          </div>
          <h1 className="text-lg sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Kho Vật Tư & Quản Lý Tồn Kho
          </h1>
          <p className="hidden sm:block text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium mt-0.5">
            Quản lý tồn kho vật tư, xuất/nhập tiêu hao, kiểm kê định kỳ và báo cáo bóc tách chi tiết
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setShowQuickSelectorModal(true)}
            className="flex items-center space-x-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer"
            title="Gõ tên vật tư >> chọn đặc tính động (Hiệu, Màu, Size...)"
          >
            <Sparkles className="w-4 h-4 text-blue-600" />
            <span>Nhập Theo Đặc Tính</span>
          </button>
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center space-x-1.5 bg-slate-900 hover:bg-slate-800 text-white px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all shadow-2xs cursor-pointer"
          >
            <Plus className="w-4 h-4 text-amber-400" />
            <span>Thêm Vật Tư Mới</span>
          </button>
          <button
            onClick={() => setShowReceiveModal(true)}
            className="flex items-center space-x-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer"
          >
            <ArrowUpRight className="w-4 h-4 text-emerald-600" />
            <span>Nhập Kho</span>
          </button>
          <button
            onClick={() => setShowIssueModal(true)}
            className="flex items-center space-x-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer"
          >
            <ArrowDownLeft className="w-4 h-4 text-rose-600" />
            <span>Xuất Kho</span>
          </button>
        </div>
      </div>

      {/* 2. TAB SELECTORS ĐỒNG BỘ PHẲNG */}
      <div className="flex items-center space-x-2 overflow-x-auto pb-1 sm:pb-0 scrollbar-none border-b border-slate-200 dark:border-slate-800 pb-3">
        <button
          onClick={() => setActiveTab('inventory')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'inventory'
              ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 shadow-2xs'
              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>Danh Mục & Tồn Kho ({items.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('report')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'report'
              ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 shadow-2xs'
              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
          }`}
        >
          <FileSpreadsheet className="w-3.5 h-3.5" />
          <span>Báo Cáo Nhập - Xuất Đặc Tính</span>
        </button>

        <button
          onClick={() => setActiveTab('history')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'history'
              ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 shadow-2xs'
              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
          }`}
        >
          <ClipboardCheck className="w-3.5 h-3.5" />
          <span>Lịch Sử Giao Dịch Kho</span>
        </button>

        {currentUser?.vai_tro !== 'ky_thuat_vien' && (
          <button
            onClick={() => setActiveTab('audit')}
            className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'audit'
                ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 shadow-2xs'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Kiểm Kê Định Kỳ</span>
          </button>
        )}
      </div>

      {/* 3. TAB CONTENT */}

      {/* TAB: INVENTORY */}
      {activeTab === 'inventory' && (
        <div className="space-y-4">
          {/* Search bar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                placeholder="Tìm vật tư, mã SKU, đặc tính (vd: 30ml, serum B5)..."
                value={searchStock}
                onChange={(e) => setSearchStock(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg pl-9 pr-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:bg-white dark:focus:bg-slate-900 focus:border-slate-400 transition-colors"
              />
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              Hiển thị <span className="font-bold text-slate-900 dark:text-white">{filteredItems.length}</span> vật tư
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800 uppercase font-mono text-[11px]">
                  <tr>
                    <th className="p-3 w-10"></th>
                    <th className="p-3.5">Tên Vật Tư / Mã</th>
                    <th className="p-3.5">Nhóm / ĐVT</th>
                    <th className="p-3.5 text-center">Mô Hình Quản Lý</th>
                    <th className="p-3.5 text-right">Tổng Tồn Kho</th>
                    <th className="p-3.5 text-right">Tồn Tối Thiểu</th>
                    <th className="p-3.5 text-right">Đơn giá (VNĐ)</th>
                    <th className="p-3.5 text-center">Hành Động</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-sans">
                  {filteredItems.map((item: any) => {
                    const hasVariants = item.bien_the && item.bien_the.length > 0
                    const isExpanded = expandedItems[item.id]
                    const isLow = item.ton_kho < item.ton_toi_thieu

                    return (
                      <React.Fragment key={item.id}>
                        <tr className="hover:bg-slate-50/70 transition-colors">
                          <td className="p-3 text-center">
                            {hasVariants ? (
                              <button
                                onClick={() =>
                                  setExpandedItems({ ...expandedItems, [item.id]: !isExpanded })
                                }
                                className="p-1 rounded hover:bg-slate-200 text-slate-500 transition-colors cursor-pointer"
                              >
                                {isExpanded ? (
                                  <ChevronDown className="w-4 h-4 text-amber-600" />
                                ) : (
                                  <ChevronRight className="w-4 h-4" />
                                )}
                              </button>
                            ) : null}
                          </td>
                          <td className="p-3.5">
                            <div className="font-bold text-slate-900 text-sm">{item.ten}</div>
                            {item.ma_vat_tu && (
                              <span className="text-[10px] font-mono font-bold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                                {item.ma_vat_tu}
                              </span>
                            )}
                          </td>
                          <td className="p-3.5 text-slate-600">
                            <div>{item.nhom_vat_tu || 'Chung'}</div>
                            <span className="text-[11px] text-slate-400">ĐVT: {item.don_vi_tinh}</span>
                          </td>
                          <td className="p-3.5 text-center">
                            {hasVariants ? (
                              <span className="inline-flex items-center space-x-1 bg-amber-50 text-amber-900 px-2.5 py-1 rounded-full border border-amber-200 font-bold text-[11px]">
                                <Tag className="w-3 h-3 text-amber-600" />
                                <span>{item.bien_the.length} Biến thể đặc tính</span>
                              </span>
                            ) : (
                              <span className="text-slate-500 text-[11px]">Vật tư đơn lẻ</span>
                            )}
                          </td>
                          <td className="p-3.5 text-right font-mono font-bold text-sm text-slate-900">
                            {item.ton_kho} {item.don_vi_tinh}
                            {isLow && (
                              <div className="text-[10px] text-rose-600 font-sans font-bold">Cảnh báo tồn thấp</div>
                            )}
                          </td>
                          <td className="p-3.5 text-right font-mono text-slate-500">{item.ton_toi_thieu}</td>
                          <td className="p-3.5 text-right font-mono text-slate-900 font-bold">
                            {Number(item.gia_nhap || 0).toLocaleString('vi-VN')} đ
                          </td>
                          <td className="p-3.5 text-center">
                            <div className="flex items-center justify-center space-x-1.5">
                              <button
                                onClick={() => {
                                  setReceiveItemId(item.id)
                                  setShowReceiveModal(true)
                                }}
                                className="px-2 py-1 rounded text-[11px] font-bold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 cursor-pointer"
                              >
                                + Nhập
                              </button>
                              <button
                                onClick={() => {
                                  setSelectedItem(item.id)
                                  setShowIssueModal(true)
                                }}
                                className="px-2 py-1 rounded text-[11px] font-bold bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 cursor-pointer"
                              >
                                - Xuất
                              </button>
                              {!hasVariants && (
                                <button
                                  onClick={() => setEditingItem({ ...item })}
                                  className="p-1 rounded text-slate-400 hover:text-slate-700 cursor-pointer"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>

                        {/* SUB-TABLE: VARIANTS LIST (If expanded) */}
                        {hasVariants && isExpanded && (
                          <tr className="bg-amber-50/20 dark:bg-amber-950/10">
                            <td colSpan={8} className="p-3 pl-12 pr-4 border-b border-slate-200 dark:border-slate-800">
                              <div className="bg-white dark:bg-slate-900 rounded-xl border border-amber-200/80 dark:border-amber-800 p-3 shadow-2xs space-y-2">
                                <div className="flex items-center justify-between text-xs font-bold text-amber-900 border-b border-amber-100 pb-2">
                                  <span>DANH SÁCH BIẾN THỂ ĐẶC TÍNH CHI TIẾT</span>
                                  <span className="text-[11px] font-normal text-slate-500">
                                    Quản lý tồn kho & giá vốn độc lập cho từng đặc tính
                                  </span>
                                </div>
                                <table className="w-full text-left text-xs font-sans">
                                  <thead className="text-[10px] uppercase font-mono text-slate-500 bg-slate-50">
                                    <tr>
                                      <th className="p-2">Mã SKU</th>
                                      <th className="p-2">Tên Biến Thể & Đặc Tính</th>
                                      <th className="p-2 text-right">Giá Vốn (Nhập)</th>
                                      <th className="p-2 text-right">Giá Bán</th>
                                      <th className="p-2 text-right">Tồn Kho</th>
                                      <th className="p-2 text-center">Thao Tác</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100">
                                    {item.bien_the.map((variant: any) => (
                                      <tr key={variant.id} className="hover:bg-amber-50/40">
                                        <td className="p-2 font-mono font-bold text-slate-800 text-[11px]">
                                          {variant.ma_sku}
                                        </td>
                                        <td className="p-2">
                                          <div className="font-bold text-slate-900">{variant.ten_bien_the}</div>
                                          <span className="text-[10px] text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                                            {variant.dac_tinh_tom_tat}
                                          </span>
                                        </td>
                                        <td className="p-2 text-right font-mono text-slate-700">
                                          {Number(variant.gia_nhap || 0).toLocaleString('vi-VN')} đ
                                        </td>
                                        <td className="p-2 text-right font-mono text-emerald-700 font-bold">
                                          {Number(variant.gia_ban || 0).toLocaleString('vi-VN')} đ
                                        </td>
                                        <td className="p-2 text-right font-mono font-bold text-sm text-slate-900">
                                          {variant.ton_kho} {item.don_vi_tinh}
                                        </td>
                                        <td className="p-2 text-center">
                                          <div className="flex items-center justify-center space-x-1">
                                            <button
                                              onClick={() => {
                                                setReceiveItemId(item.id)
                                                setReceiveVariantId(variant.id)
                                                setReceivePrice(variant.gia_nhap)
                                                setShowReceiveModal(true)
                                              }}
                                              className="px-2 py-0.5 text-[10px] font-bold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded border border-emerald-200"
                                            >
                                              Nhập
                                            </button>
                                            <button
                                              onClick={() => {
                                                setSelectedItem(item.id)
                                                setSelectedVariantId(variant.id)
                                                setShowIssueModal(true)
                                              }}
                                              className="px-2 py-0.5 text-[10px] font-bold bg-rose-50 text-rose-700 hover:bg-rose-100 rounded border border-rose-200"
                                            >
                                              Xuất
                                            </button>
                                          </div>
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB: REPORT (BÁO CÁO ĐẶC TÍNH THEO NGÀY) */}
      {activeTab === 'report' && (
        <div className="space-y-5">
          {/* Filters Bar */}
          <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs space-y-3">
            <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center space-x-2">
                  <span className="text-xs font-bold text-slate-600">Từ ngày:</span>
                  <input
                    type="date"
                    value={reportFromDate}
                    onChange={(e) => setReportFromDate(e.target.value)}
                    className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-mono focus:ring-2 focus:ring-amber-500"
                  />
                </div>
                <div className="flex items-center space-x-2">
                  <span className="text-xs font-bold text-slate-600">Đến ngày:</span>
                  <input
                    type="date"
                    value={reportToDate}
                    onChange={(e) => setReportToDate(e.target.value)}
                    className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-mono focus:ring-2 focus:ring-amber-500"
                  />
                </div>
                <div className="flex items-center space-x-2">
                  <span className="text-xs font-bold text-slate-600">Lọc vật tư:</span>
                  <select
                    value={reportVatTuFilter}
                    onChange={(e) => setReportVatTuFilter(e.target.value)}
                    className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-amber-500"
                  >
                    <option value="">Tất cả vật tư</option>
                    {items.map((i: any) => (
                      <option key={i.id} value={i.id}>
                        {i.ten}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleExportReportExcel}
                  className="flex items-center space-x-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-xs font-bold shadow-2xs transition-all cursor-pointer"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>Xuất File Excel</span>
                </button>
              </div>
            </div>

            {/* Sub search input */}
            <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
              <div className="relative w-full max-w-sm">
                <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Lọc nhanh dòng báo cáo (tên, đặc tính, SKU)..."
                  value={reportSearch}
                  onChange={(e) => setReportSearch(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg pl-8 pr-3 py-1 text-xs text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-900"
                />
              </div>
              <div className="text-[11px] text-slate-400">
                Chu kỳ: <span className="font-bold text-slate-700 dark:text-slate-200">{reportFromDate}</span> ➔{' '}
                <span className="font-bold text-slate-700 dark:text-slate-200">{reportToDate}</span>
              </div>
            </div>
          </div>

          {/* KPI Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs">
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase font-mono">Tổng SL Nhập Kho</div>
              <div className="text-xl font-black text-emerald-600 font-mono mt-1">
                +{reportResponse?.summary?.tong_nhap_sl || 0}
              </div>
              <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                Trị giá: {(reportResponse?.summary?.tong_gia_tri_nhap || 0).toLocaleString('vi-VN')} đ
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs">
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase font-mono">Tổng SL Xuất Kho</div>
              <div className="text-xl font-black text-rose-600 font-mono mt-1">
                -{reportResponse?.summary?.tong_xuat_sl || 0}
              </div>
              <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                Trị giá: {(reportResponse?.summary?.tong_gia_tri_xuat || 0).toLocaleString('vi-VN')} đ
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs">
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase font-mono">Số Dòng Biến Thể</div>
              <div className="text-xl font-black text-slate-800 dark:text-white font-mono mt-1">
                {reportResponse?.data?.length || 0}
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">Bóc tách theo đặc tính</div>
            </div>

            <div className="bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs">
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase font-mono">Tổng Giá Trị Tồn Cuối</div>
              <div className="text-xl font-black text-amber-600 font-mono mt-1">
                {(reportResponse?.summary?.tong_gia_tri_ton_cuoi || 0).toLocaleString('vi-VN')} đ
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">Tính theo giá vốn nhập</div>
            </div>
          </div>

          {/* Report Data Table */}
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-900 text-white uppercase font-mono text-[11px]">
                  <tr>
                    <th className="p-3.5 w-12 text-center">STT</th>
                    <th className="p-3.5">Tên Vật Tư</th>
                    <th className="p-3.5">Đặc Tính / Biến Thể</th>
                    <th className="p-3.5">Mã SKU</th>
                    <th className="p-3.5 text-right">Tồn Đầu</th>
                    <th className="p-3.5 text-right text-emerald-400">Nhập Trong Kỳ</th>
                    <th className="p-3.5 text-right text-rose-400">Xuất Trong Kỳ</th>
                    <th className="p-3.5 text-right font-black">Tồn Cuối</th>
                    <th className="p-3.5 text-right">Đơn Giá Vốn</th>
                    <th className="p-3.5 text-right">Trị Giá Tồn Cuối</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  {filteredReportRows.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="p-8 text-center text-slate-400 font-sans">
                        Không tìm thấy số liệu trong khoảng thời gian đã chọn.
                      </td>
                    </tr>
                  ) : (
                    filteredReportRows.map((row: any, idx: number) => (
                      <tr key={`${row.vat_tu_id}-${row.bien_the_id || 'base'}`} className="hover:bg-slate-50/70">
                        <td className="p-3.5 text-center text-slate-400 font-sans">{idx + 1}</td>
                        <td className="p-3.5 font-bold font-sans text-slate-900">
                          {row.ten_vat_tu}
                          <div className="text-[10px] text-slate-400 font-normal">ĐVT: {row.don_vi_tinh}</div>
                        </td>
                        <td className="p-3.5 font-sans">
                          {row.dac_tinh ? (
                            <span className="bg-amber-50 text-amber-900 font-bold px-2 py-0.5 rounded border border-amber-200 text-[11px]">
                              {row.dac_tinh}
                            </span>
                          ) : (
                            <span className="text-slate-400 text-[11px]">Vật tư chuẩn</span>
                          )}
                        </td>
                        <td className="p-3.5 font-bold text-slate-700">{row.ma_sku || '—'}</td>
                        <td className="p-3.5 text-right text-slate-600">{row.ton_dau}</td>
                        <td className="p-3.5 text-right font-bold text-emerald-600">
                          {row.nhap_trong_ky > 0 ? `+${row.nhap_trong_ky}` : '0'}
                        </td>
                        <td className="p-3.5 text-right font-bold text-rose-600">
                          {row.xuat_trong_ky > 0 ? `-${row.xuat_trong_ky}` : '0'}
                        </td>
                        <td className="p-3.5 text-right font-black text-sm text-slate-900 bg-amber-50/30">
                          {row.ton_cuoi}
                        </td>
                        <td className="p-3.5 text-right text-slate-700">
                          {Number(row.don_gia_nhap || 0).toLocaleString('vi-VN')} đ
                        </td>
                        <td className="p-3.5 text-right font-bold text-amber-700">
                          {Number(row.gia_tri_ton_cuoi || 0).toLocaleString('vi-VN')} đ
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

      {/* TAB: HISTORY LOGS */}
      {activeTab === 'history' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-3">
            <div className="flex items-center space-x-2">
              <span className="text-xs font-semibold text-slate-600">Lọc ngày:</span>
              <input
                type="date"
                value={filterDate}
                onChange={(e) => setFilterDate(e.target.value)}
                className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-mono focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <div className="flex items-center space-x-2">
              <span className="text-xs font-semibold text-slate-600">Vật tư:</span>
              <select
                value={filterVatTuId}
                onChange={(e) => setFilterVatTuId(e.target.value)}
                className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-amber-500"
              >
                <option value="">Tất cả vật tư</option>
                {items.map((i: any) => (
                  <option key={i.id} value={i.id}>
                    {i.ten}
                  </option>
                ))}
              </select>
            </div>
            {(filterDate || filterVatTuId) && (
              <button
                onClick={() => {
                  setFilterDate('')
                  setFilterVatTuId('')
                }}
                className="text-xs text-amber-700 hover:underline font-semibold"
              >
                Xóa bộ lọc
              </button>
            )}
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs font-sans">
                <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800 uppercase font-mono text-[11px]">
                  <tr>
                    <th className="p-3.5">Thời Gian</th>
                    <th className="p-3.5">Loại Thao Tác</th>
                    <th className="p-3.5">Vật Tư & Đặc Tính</th>
                    <th className="p-3.5 text-right">Số Lượng</th>
                    <th className="p-3.5 text-right">Đơn Giá</th>
                    <th className="p-3.5">Người Thực Hiện</th>
                    <th className="p-3.5">Ghi Chú</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  {logs.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-6 text-center text-slate-400 font-sans">
                        Chưa có lịch sử nhập/xuất kho nào.
                      </td>
                    </tr>
                  ) : (
                    logs.map((l: any) => (
                      <tr key={l.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="p-3.5 text-slate-500">
                          {new Date(l.created_at).toLocaleString('vi-VN')}
                        </td>
                        <td className="p-3.5">
                          {l.loai === 'nhap' ? (
                            <span className="bg-emerald-50 text-emerald-700 font-bold px-2 py-0.5 rounded border border-emerald-200 text-[11px]">
                              NHẬP KHO
                            </span>
                          ) : l.loai === 'dieu_chinh' ? (
                            <span className="bg-amber-50 text-amber-800 font-bold px-2 py-0.5 rounded border border-amber-200 text-[11px]">
                              ĐIỀU CHỈNH
                            </span>
                          ) : (
                            <span className="bg-rose-50 text-rose-700 font-bold px-2 py-0.5 rounded border border-rose-200 text-[11px]">
                              XUẤT KHO
                            </span>
                          )}
                        </td>
                        <td className="p-3.5 font-sans font-bold text-slate-900">
                          {l.ten_vat_tu}
                          {l.dac_tinh_tom_tat && (
                            <span className="ml-2 text-[10px] text-amber-800 bg-amber-50 px-1.5 py-0.2 rounded border border-amber-200">
                              {l.dac_tinh_tom_tat}
                            </span>
                          )}
                        </td>
                        <td className="p-3.5 text-right font-bold text-slate-900">{l.so_luong}</td>
                        <td className="p-3.5 text-right text-slate-600">
                          {Number(l.don_gia || 0).toLocaleString('vi-VN')} đ
                        </td>
                        <td className="p-3.5 text-slate-700 font-sans">{l.nhan_vien_ten || 'Hệ thống'}</td>
                        <td className="p-3.5 text-slate-500 font-sans">{l.ly_do || '—'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB: AUDIT */}
      {activeTab === 'audit' && (
        <div className="space-y-6">
          {!isAuditing ? (
            <div className="bg-amber-50/40 p-6 rounded-2xl border border-amber-200 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-lg font-extrabold text-amber-900 flex items-center space-x-2">
                    <ClipboardCheck className="w-5 h-5 text-amber-600" />
                    <span>Kiểm Kê Tồn Kho Thực Tế Định Kỳ</span>
                  </h3>
                  <p className="text-xs text-amber-700 mt-1">
                    Đếm số lượng tồn thực tế trên kệ. Hệ thống tự đối soát tồn lý thuyết và tạo phiếu kho điều chỉnh.
                  </p>
                </div>

                <button
                  onClick={() => {
                    const draft: KiemKeDong[] = items.map((i: any) => ({
                      vat_tu_id: i.id,
                      ten_vat_tu: i.ten,
                      ton_ly_thuyet: i.ton_kho,
                      ton_thuc_te: i.ton_kho,
                      chenh_lech: 0,
                      ly_do: '',
                    }))
                    setAuditDraft(draft)
                    setErrorLines({})
                    setIsAuditing(true)
                  }}
                  className="bg-amber-600 hover:bg-amber-700 text-white font-extrabold px-5 py-3 rounded-xl text-xs transition-all flex items-center space-x-2 cursor-pointer self-start sm:self-auto shadow-2xs"
                >
                  <ClipboardCheck className="w-4 h-4" />
                  <span>Bắt Đầu Kiểm Kê Ngay</span>
                </button>
              </div>

              {/* History list of audit reports */}
              <div className="mt-6 pt-6 border-t border-amber-200/60">
                <h4 className="text-xs font-bold text-amber-900 uppercase font-mono mb-3">
                  Lịch Sử Các Đợt Kiểm Kê Gần Đây ({auditList.length})
                </h4>

                {auditList.length === 0 ? (
                  <p className="text-xs text-amber-700/80 italic">Chưa có đợt kiểm kê nào được thực hiện.</p>
                ) : (
                  <div className="space-y-2">
                    {auditList.slice(0, 5).map((report: any) => (
                      <div
                        key={report.id}
                        onClick={() => setSelectedReport(report)}
                        className="bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-amber-100 dark:border-amber-900/40 hover:border-amber-400 transition-all cursor-pointer flex items-center justify-between"
                      >
                        <div className="flex items-center space-x-3">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          <div>
                            <div className="text-xs font-bold text-slate-900 dark:text-white">
                              Đợt kiểm kê ngày {new Date(report.ngay_kiem_ke || report.created_at).toLocaleString('vi-VN')}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              Người kiểm kê: {report.nhan_vien_ten} | {report.dong?.length || 0} mục kiểm kê
                            </div>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-slate-400" />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Active Audit Form */
            <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-amber-400 dark:border-amber-500 space-y-4">
              <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <h3 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center space-x-2">
                    <ClipboardCheck className="w-5 h-5 text-amber-600 animate-pulse" />
                    <span>Đang Thực Hiện Đếm Tồn Thực Tế</span>
                  </h3>
                  <p className="text-xs text-slate-500">
                    Nhập số lượng đếm tay vào cột "Tồn thực tế". Nhập lý do nếu có chênh lệch.
                  </p>
                </div>

                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => setIsAuditing(false)}
                    className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                  >
                    Hủy Bỏ
                  </button>
                  <button
                    onClick={() => {
                      const errors: Record<string, boolean> = {}
                      let hasError = false
                      auditDraft.forEach((d) => {
                        if (d.chenh_lech !== 0 && !d.ly_do?.trim()) {
                          errors[d.vat_tu_id] = true
                          hasError = true
                        }
                      })
                      if (hasError) {
                        setErrorLines(errors)
                        showToastMsg('Vui lòng nhập lý do giải trình cho các dòng có chênh lệch!', 'error')
                        return
                      }
                      confirmAuditMutation.mutate(
                        {
                          nhan_vien_id: selectedStaff || 'nv-1',
                          nhan_vien_ten: staffList.find((s) => s.id === selectedStaff)?.ho_ten || 'Chủ tiệm',
                          dong: auditDraft,
                          trang_thai: 'da_xac_nhan',
                        },
                        {
                          onSuccess: () => {
                            setIsAuditing(false)
                            showToastMsg('Kiểm kê hoàn tất & chốt tồn thành công!', 'success')
                          },
                          onError: (err: any) => showToastMsg(err.message || 'Lỗi kiểm kê', 'error'),
                        }
                      )
                    }}
                    className="bg-amber-600 hover:bg-amber-700 text-white font-extrabold px-5 py-2.5 rounded-xl text-xs transition-all cursor-pointer"
                  >
                    Xác Nhận Kiểm Kê & Chốt Tồn
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-700 border-b border-slate-200 uppercase font-mono text-[11px]">
                    <tr>
                      <th className="p-3">Tên Vật Tư</th>
                      <th className="p-3 text-right">Tồn Hệ Thống</th>
                      <th className="p-3 text-right w-36">Tồn Thực Tế (Đếm)</th>
                      <th className="p-3 text-center">Chênh Lệch</th>
                      <th className="p-3">Lý Do Giải Trình (Bắt buộc nếu ≠ 0)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {auditDraft.map((d) => {
                      const isErr = errorLines[d.vat_tu_id]
                      return (
                        <tr key={d.vat_tu_id} className={`hover:bg-slate-50/70 ${isErr ? 'bg-rose-50/70' : ''}`}>
                          <td className="p-3 font-bold text-slate-900">{d.ten_vat_tu}</td>
                          <td className="p-3 text-right font-mono font-bold text-slate-700">{d.ton_ly_thuyet}</td>
                          <td className="p-3 text-right">
                            <input
                              type="number"
                              min={0}
                              value={d.ton_thuc_te}
                              onChange={(e) => {
                                const val = parseInt(e.target.value) || 0
                                setAuditDraft((prev) =>
                                  prev.map((row) =>
                                    row.vat_tu_id === d.vat_tu_id
                                      ? { ...row, ton_thuc_te: val, chenh_lech: val - row.ton_ly_thuyet }
                                      : row
                                  )
                                )
                              }}
                              className="w-24 px-2 py-1 border border-slate-200 rounded-lg text-right font-mono font-bold text-sm focus:ring-2 focus:ring-amber-500"
                            />
                          </td>
                          <td className="p-3 text-center font-mono font-bold text-sm">
                            {d.chenh_lech === 0 ? (
                              <span className="text-slate-400">0</span>
                            ) : d.chenh_lech > 0 ? (
                              <span className="text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                                +{d.chenh_lech}
                              </span>
                            ) : (
                              <span className="text-rose-600 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                                {d.chenh_lech}
                              </span>
                            )}
                          </td>
                          <td className="p-3">
                            <input
                              type="text"
                              placeholder={d.chenh_lech !== 0 ? 'Nhập lý do chênh lệch...' : 'Khớp tồn'}
                              disabled={d.chenh_lech === 0}
                              value={d.ly_do || ''}
                              onChange={(e) => {
                                const val = e.target.value
                                setAuditDraft((prev) =>
                                  prev.map((row) =>
                                    row.vat_tu_id === d.vat_tu_id ? { ...row, ly_do: val } : row
                                  )
                                )
                              }}
                              className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-xs"
                            />
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 4. MODALS */}

      {/* MODAL: TẠO MỚI VẬT TƯ (TỐI GIẢN & ĐỒNG BỘ) */}
      {showAddModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 max-w-xl w-full border border-slate-200 dark:border-slate-800 space-y-4 my-8 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center space-x-2">
                <Sparkles className="w-5 h-5 text-amber-500" />
                <span>Tạo mới</span>
              </h3>
              <button
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1.5 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Chuyển đổi chế độ tạo */}
            <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl gap-1">
              <button
                type="button"
                onClick={() => setAddMode('variant')}
                className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                  addMode === 'variant'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                ✨ Có đặc tính / biến thể
              </button>
              <button
                type="button"
                onClick={() => setAddMode('simple')}
                className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                  addMode === 'simple'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Vật tư đơn giản
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="text-slate-700 font-bold block mb-1">
                  Tên Vật Tư / Công Cụ <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Ví dụ: Serum phục hồi B5, Sơn gel OPI, Mi volume..."
                  value={newTen}
                  onChange={(e) => setNewTen(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-900 font-bold focus:outline-none focus:border-amber-500"
                  autoFocus
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-slate-700 font-bold block mb-1">
                    Nhóm Vật Tư
                  </label>
                  <select
                    value={newNhom}
                    onChange={(e) => setNewNhom(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-bold focus:outline-none"
                  >
                    <option value="Mỹ phẩm">Mỹ phẩm</option>
                    <option value="Dụng cụ tiêu hao">Dụng cụ tiêu hao</option>
                    <option value="Thiết bị máy móc">Thiết bị máy móc</option>
                    <option value="Khác">Khác</option>
                  </select>
                </div>

                <div>
                  <label className="text-slate-700 font-bold block mb-1">
                    Đơn Vị Tính
                  </label>
                  <input
                    type="text"
                    placeholder="Chai, Lọ, Cái..."
                    value={newDvt}
                    onChange={(e) => setNewDvt(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-bold focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-slate-700 font-bold block mb-1">
                    Đơn giá (VNĐ)
                  </label>
                  <input
                    type="text"
                    placeholder="0"
                    value={formatVND(newGiaNhap)}
                    onChange={(e) => setNewGiaNhap(parseVND(e.target.value))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-mono font-bold focus:outline-none"
                  />
                </div>
              </div>

              {/* KHỐI CẤU HÌNH ĐẶC TÍNH (KHI CHỌN CHẾ ĐỘ BIẾN THỂ) */}
              {addMode === 'variant' && (
                <div className="p-3.5 bg-amber-50/60 rounded-xl border border-amber-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-amber-900 text-xs">
                      Đặc Tính / Thuộc Tính Biến Thể (Name - Characteristic)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setAttributes([
                          ...attributes,
                          { name: 'Màu sắc', values: ['Đỏ', 'Trắng'] },
                        ])
                      }
                      className="text-[11px] font-bold text-amber-700 hover:underline cursor-pointer"
                    >
                      + Thêm đặc tính khác
                    </button>
                  </div>

                  {attributes.map((attr, idx) => (
                    <div key={idx} className="space-y-1.5 p-2 bg-white dark:bg-slate-900 rounded-lg border border-amber-100 dark:border-amber-900/40">
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={attr.name}
                          onChange={(e) => {
                            const updated = [...attributes]
                            updated[idx].name = e.target.value
                            setAttributes(updated)
                          }}
                          placeholder="Tên đặc tính (Dung tích, Màu sắc...)"
                          className="px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold w-44 focus:outline-none"
                        />
                        <div className="flex items-center gap-1 flex-1">
                          <input
                            type="text"
                            placeholder="Gõ giá trị rồi bấm Enter..."
                            value={newAttrInput[idx] || ''}
                            onChange={(e) =>
                              setNewAttrInput({ ...newAttrInput, [idx]: e.target.value })
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault()
                                const val = (newAttrInput[idx] || '').trim()
                                if (val) {
                                  const updated = [...attributes]
                                  if (!updated[idx].values.includes(val)) {
                                    updated[idx].values.push(val)
                                    setAttributes(updated)
                                  }
                                  setNewAttrInput({ ...newAttrInput, [idx]: '' })
                                }
                              }
                            }}
                            className="px-2.5 py-1 bg-slate-50 dark:bg-slate-800 border border-dashed border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white flex-1 focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const val = (newAttrInput[idx] || '').trim()
                              if (val) {
                                const updated = [...attributes]
                                if (!updated[idx].values.includes(val)) {
                                  updated[idx].values.push(val)
                                  setAttributes(updated)
                                }
                                setNewAttrInput({ ...newAttrInput, [idx]: '' })
                              }
                            }}
                            className="px-2 py-1 bg-amber-500 text-slate-950 font-bold rounded-lg text-xs shrink-0 cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                        {attributes.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              const updated = attributes.filter((_, i) => i !== idx)
                              setAttributes(updated)
                            }}
                            className="text-rose-500 hover:text-rose-700 p-1 text-xs cursor-pointer"
                            title="Xóa đặc tính"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {/* Tag chips */}
                      <div className="flex flex-wrap gap-1 pt-1">
                        {attr.values.map((v, vIdx) => (
                          <span
                            key={vIdx}
                            className="bg-amber-100/70 text-amber-900 border border-amber-200 px-2 py-0.5 rounded-md text-[11px] font-bold flex items-center space-x-1"
                          >
                            <span>{v}</span>
                            <button
                              type="button"
                              onClick={() => {
                                const updated = [...attributes]
                                updated[idx].values.splice(vIdx, 1)
                                setAttributes(updated)
                              }}
                              className="text-rose-600 font-bold ml-1 hover:text-rose-800 cursor-pointer"
                            >
                              ×
                            </button>
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end space-x-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleCreateStock}
                disabled={addStockMutation.isPending || addStockWithVariantsMutation.isPending}
                className="bg-slate-900 hover:bg-slate-800 text-white font-bold px-5 py-2.5 rounded-xl text-xs cursor-pointer shadow-2xs"
              >
                Lưu Vật Tư
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: XUẤT KHO (ISSUE) */}
      {showIssueModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 max-w-md w-full border border-slate-200 dark:border-slate-800 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">Phiếu Xuất Kho Vật Tư</h3>
              <button
                onClick={() => setShowIssueModal(false)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Chọn Vật Tư Xuất</label>
                <select
                  value={selectedItem}
                  onChange={(e) => setSelectedItem(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-amber-500"
                >
                  {items.map((i: any) => (
                    <option key={i.id} value={i.id}>
                      {i.ten} (Tồn: {i.ton_kho} {i.don_vi_tinh})
                    </option>
                  ))}
                </select>
              </div>

              {/* Nếu có biến thể: Cho phép chọn đúng biến thể cần xuất */}
              {(() => {
                const cur = items.find((i: any) => i.id === selectedItem)
                if (cur?.bien_the && cur.bien_the.length > 0) {
                  return (
                    <div>
                      <label className="block text-xs font-bold text-amber-900 mb-1">
                        🎯 Đặc Tính / Biến Thể Xuất *
                      </label>
                      <select
                        value={selectedVariantId}
                        onChange={(e) => setSelectedVariantId(e.target.value)}
                        className="w-full px-3 py-2 border border-amber-300 dark:border-amber-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white bg-amber-50/30 dark:bg-amber-950/30"
                      >
                        {cur.bien_the.map((v: any) => (
                          <option key={v.id} value={v.id}>
                            {v.ten_bien_the} [SKU: {v.ma_sku}] - Tồn: {v.ton_kho} {cur.don_vi_tinh}
                          </option>
                        ))}
                      </select>
                    </div>
                  )
                }
                return null
              })()}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Số Lượng Xuất</label>
                <input
                  type="number"
                  min="1"
                  value={quantity}
                  onChange={(e) => setQuantity(parseInt(e.target.value) || 1)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-mono font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Nhân Viên Tiếp Nhận</label>
                <select
                  value={selectedStaff}
                  onChange={(e) => setSelectedStaff(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold"
                >
                  {staffList.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.ho_ten} ({s.bac_tho || 'Kỹ thuật viên'})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Lý Do Xuất / Diễn Giải</label>
                <input
                  type="text"
                  value={issueReason}
                  onChange={(e) => setIssueReason(e.target.value)}
                  placeholder="Dùng cho khách, Bán lẻ, Cấp liệu trình..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs"
                />
              </div>
            </div>

            <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setShowIssueModal(false)}
                className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Hủy
              </button>
              <button
                onClick={handleConfirmIssue}
                className="bg-rose-600 hover:bg-rose-700 text-white px-5 py-2.5 rounded-xl text-xs font-bold cursor-pointer shadow-2xs"
              >
                Xác Nhận Xuất Kho
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: NHẬP KHO (RECEIVE) */}
      {showReceiveModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 max-w-md w-full border border-slate-200 dark:border-slate-800 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">Phiếu Nhập Kho Hàng Về</h3>
              <button
                onClick={() => setShowReceiveModal(false)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-slate-700">Chọn Vật Tư Nhập</label>
                  <button
                    type="button"
                    onClick={() => {
                      setShowReceiveModal(false)
                      setShowQuickSelectorModal(true)
                    }}
                    className="text-xs text-blue-600 hover:underline font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Tìm & Chọn Theo Đặc Tính</span>
                  </button>
                </div>
                <select
                  value={receiveItemId}
                  onChange={(e) => setReceiveItemId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-emerald-500"
                >
                  {items.map((i: any) => (
                    <option key={i.id} value={i.id}>
                      {i.ten} (Tồn hiện tại: {i.ton_kho} {i.don_vi_tinh})
                    </option>
                  ))}
                </select>
              </div>

              {/* Nếu có biến thể: Cho phép chọn đúng biến thể cần nhập */}
              {(() => {
                const cur = items.find((i: any) => i.id === receiveItemId)
                if (cur?.bien_the && cur.bien_the.length > 0) {
                  return (
                    <div>
                      <label className="block text-xs font-bold text-emerald-900 mb-1">
                        🎯 Đặc Tính / Biến Thể Nhập *
                      </label>
                      <select
                        value={receiveVariantId}
                        onChange={(e) => setReceiveVariantId(e.target.value)}
                        className="w-full px-3 py-2 border border-emerald-300 dark:border-emerald-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white bg-emerald-50/30 dark:bg-emerald-950/30"
                      >
                        {cur.bien_the.map((v: any) => (
                          <option key={v.id} value={v.id}>
                            {v.ten_bien_the} [SKU: {v.ma_sku}]
                          </option>
                        ))}
                      </select>
                    </div>
                  )
                }
                return null
              })()}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Số Lượng Nhập</label>
                  <input
                    type="number"
                    min="1"
                    value={receiveQuantity}
                    onChange={(e) => setReceiveQuantity(parseInt(e.target.value) || 1)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Đơn Giá Nhập (VND)</label>
                  <input
                    type="number"
                    value={receivePrice}
                    onChange={(e) => setReceivePrice(parseInt(e.target.value) || 0)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Ghi Chú Nhập Hàng</label>
                <input
                  type="text"
                  value={receiveReason}
                  onChange={(e) => setReceiveReason(e.target.value)}
                  placeholder="Nhập đợt mới, Hàng bổ sung..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs"
                />
              </div>
            </div>

            <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setShowReceiveModal(false)}
                className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Hủy
              </button>
              <button
                onClick={handleConfirmReceive}
                className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2.5 rounded-xl text-xs font-bold cursor-pointer shadow-2xs"
              >
                Xác Nhận Nhập Kho
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: SỬA VẬT TƯ ĐƠN */}
      {editingItem && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 max-w-md w-full border border-slate-200 dark:border-slate-800 space-y-4 shadow-xl">
            <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
              Chỉnh Sửa Vật Tư: {editingItem.ten}
            </h3>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Tên Vật Tư</label>
                <input
                  type="text"
                  value={editingItem.ten}
                  onChange={(e) => setEditingItem({ ...editingItem, ten: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Đơn Vị Tính</label>
                  <input
                    type="text"
                    value={editingItem.don_vi_tinh}
                    onChange={(e) => setEditingItem({ ...editingItem, don_vi_tinh: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Tồn Tối Thiểu</label>
                  <input
                    type="number"
                    value={editingItem.ton_toi_thieu}
                    onChange={(e) =>
                      setEditingItem({ ...editingItem, ton_toi_thieu: parseInt(e.target.value) || 0 })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Giá Nhập Gần Nhất (VND)</label>
                <input
                  type="number"
                  value={editingItem.gia_nhap}
                  onChange={(e) =>
                    setEditingItem({ ...editingItem, gia_nhap: parseInt(e.target.value) || 0 })
                  }
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs font-mono"
                />
              </div>
            </div>

            <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setEditingItem(null)}
                className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Hủy
              </button>
              <button
                onClick={() => {
                  editStockMutation.mutate([editingItem], {
                    onSuccess: () => {
                      setEditingItem(null)
                      showToastMsg('Cập nhật thành công!', 'success')
                    },
                  })
                }}
                className="bg-slate-900 hover:bg-slate-800 text-white px-5 py-2.5 rounded-xl text-xs font-bold cursor-pointer"
              >
                Lưu Thay Đổi
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. MODAL CHỌN NHANH THEO ĐẶC TÍNH */}
      {showQuickSelectorModal && (
        <VatTuDacTinhSelector
          title="Nhập Hàng Theo Đặc Tính Vật Tư"
          onClose={() => setShowQuickSelectorModal(false)}
          onSelect={(res) => {
            setReceiveItemId(res.vatTuId)
            if (res.bienTheId) {
              setReceiveVariantId(res.bienTheId)
            }
            if (res.donGia) {
              setReceivePrice(res.donGia)
            }
            setShowQuickSelectorModal(false)
            setShowReceiveModal(true)
          }}
        />
      )}
    </div>
  )
}
