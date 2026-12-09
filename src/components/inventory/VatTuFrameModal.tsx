'use client'

import React, { useState, useEffect, useMemo } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Star,
  X,
  Save,
  Check,
  Plus,
  Trash2,
  Tag,
  Boxes,
  Layers,
  Scale,
  Sparkles,
  Info,
} from 'lucide-react'
import { formatVND, parseVND } from '@/lib/format-utils'
import {
  useAddStockMutation,
  useAddStockWithVariantsMutation,
  useUpdateSingleStockMutation,
} from '@/hooks/use-queries'
import { useToast } from '@/components/ui/Toast'

export interface VatTuFrameItem {
  id?: string
  ten: string
  ma_vat_tu?: string
  nhom_vat_tu?: string
  don_vi_tinh: string
  ton_kho?: number
  ton_toi_thieu?: number
  gia_nhap?: number
  cac_dac_tinh?: Array<{
    ten: string
    goi_y: string[]
  }>
  bien_the?: any[]
}

interface VatTuFrameModalProps {
  isOpen: boolean
  mode: 'create' | 'edit'
  initialItem?: VatTuFrameItem | null
  currentUserId?: string
  zIndex?: string
  onClose: () => void
  onSaved?: (savedItem: any, action: 'save_and_close' | 'save') => void
}

interface AttributeConfig {
  name: string
  values: string[]
}

const COMMON_SALON_UNITS = [
  'Cái',
  'Chai',
  'Lọ',
  'Hộp',
  'Cây',
  'Bộ',
  'Gói',
  'Tuýp',
  'Cuộn',
  'Hũ',
  'Miếng',
  'Cặp',
  'Bịch',
]

const COMMON_SALON_GROUPS = [
  'Mỹ phẩm',
  'Dụng cụ tiêu hao',
  'Thiết bị máy móc',
  'Phụ liệu làm móng',
  'Phụ liệu mi & phun xăm',
  'Khác',
]

export function VatTuFrameModal({
  isOpen,
  mode,
  initialItem,
  currentUserId = 'nv-1',
  zIndex = 'z-[100]',
  onClose,
  onSaved,
}: VatTuFrameModalProps) {
  const { showToast } = useToast()

  const addStockMutation = useAddStockMutation()
  const addStockWithVariantsMutation = useAddStockWithVariantsMutation()
  const updateStockMutation = useUpdateSingleStockMutation()

  // Active Tab: 1. Phần chính | 2. Đặc tính | 3. Đơn vị tính
  const [activeTab, setActiveTab] = useState<'main' | 'attributes' | 'uom'>('main')

  // Form State
  const [itemId, setItemId] = useState<string | undefined>(undefined)
  const [ten, setTen] = useState('')
  const [maVatTu, setMaVatTu] = useState('')
  const [nhomVatTu, setNhomVatTu] = useState('Mỹ phẩm')
  const [donViTinh, setDonViTinh] = useState('Cái')
  const [giaNhap, setGiaNhap] = useState<number>(50000)
  const [tonKho, setTonKho] = useState<number>(0)
  const [tonToiThieu, setTonToiThieu] = useState<number>(5)

  // Attribute State
  const [attributes, setAttributes] = useState<AttributeConfig[]>([])
  const [newAttrValueInput, setNewAttrValueInput] = useState<Record<number, string>>({})

  // Star / Favorite toggle (Visual frame polish)
  const [isStarred, setIsStarred] = useState(true)

  // Sync state when opening modal or item changes
  useEffect(() => {
    if (!isOpen) return

    if (mode === 'edit' && initialItem) {
      setItemId(initialItem.id)
      setTen(initialItem.ten || '')
      setMaVatTu(initialItem.ma_vat_tu || '')
      setNhomVatTu(initialItem.nhom_vat_tu || 'Mỹ phẩm')
      setDonViTinh(initialItem.don_vi_tinh || 'Cái')
      setGiaNhap(Number(initialItem.gia_nhap || 0))
      setTonKho(Number(initialItem.ton_kho || 0))
      setTonToiThieu(Number(initialItem.ton_toi_thieu ?? 5))

      // Attributes
      const rawAttrs = initialItem.cac_dac_tinh || []
      if (Array.isArray(rawAttrs) && rawAttrs.length > 0) {
        setAttributes(
          rawAttrs.map((a: any) => ({
            name: a.ten || a.name || 'Đặc tính',
            values: Array.isArray(a.goi_y) ? a.goi_y : Array.isArray(a.values) ? a.values : [],
          }))
        )
      } else {
        setAttributes([])
      }
    } else {
      // Default Create
      setItemId(undefined)
      setTen(initialItem?.ten || '')
      setMaVatTu(initialItem?.ma_vat_tu || '')
      setNhomVatTu(initialItem?.nhom_vat_tu || 'Mỹ phẩm')
      setDonViTinh(initialItem?.don_vi_tinh || 'Cái')
      setGiaNhap(Number(initialItem?.gia_nhap ?? 50000))
      setTonKho(Number(initialItem?.ton_kho ?? 0))
      setTonToiThieu(Number(initialItem?.ton_toi_thieu ?? 5))
      setAttributes(
        initialItem?.cac_dac_tinh && initialItem.cac_dac_tinh.length > 0
          ? initialItem.cac_dac_tinh.map((a: any) => ({
              name: a.ten || a.name || 'Đặc tính',
              values: Array.isArray(a.goi_y) ? a.goi_y : [],
            }))
          : [{ name: 'Hiệu', values: ['Hoàng Kim', 'Hồng Kim'] }]
      )
    }
    setNewAttrValueInput({})
    setActiveTab('main')
  }, [isOpen, mode, initialItem])

  // Cartesian Combinations for Variant Preview
  const previewVariants = useMemo(() => {
    const validAttrs = attributes.filter((a) => a.name.trim() && a.values.length > 0)
    if (validAttrs.length === 0) return []

    const cartesian = (arrays: string[][]): string[][] => {
      return arrays.reduce((acc, curr) => acc.flatMap((c) => curr.map((n) => [...c, n])), [[]] as string[][])
    }

    const valueCombos = cartesian(validAttrs.map((a) => a.values))
    const baseCode = (maVatTu.trim() || (ten.trim().substring(0, 4) || 'VT')).toUpperCase().replace(/\s+/g, '-')

    return valueCombos.map((combo, idx) => {
      const summary = combo.join(' - ')
      const skuSuffix = combo.map((v) => v.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6)).join('-')
      const sku = `${baseCode}-${skuSuffix || idx + 1}`

      return {
        sku,
        ten_bien_the: ten.trim() ? `${ten.trim()} - ${summary}` : summary,
        dac_tinh_tom_tat: summary,
        gia_nhap: giaNhap,
        gia_ban: Math.round(giaNhap * 1.5),
        ton_kho: 0,
      }
    })
  }, [attributes, ten, maVatTu, giaNhap])

  if (!isOpen) return null

  // Save logic (handles both "Ghi lại và đóng" & "Ghi lại")
  const handleSave = (action: 'save_and_close' | 'save') => {
    if (!ten.trim()) {
      showToast('Sếp vui lòng nhập Tên gọi của mặt hàng!', 'error')
      setActiveTab('main')
      return
    }

    const validAttrs = attributes
      .map((a) => ({
        ten: a.name.trim(),
        goi_y: a.values.map((v) => v.trim()).filter(Boolean),
      }))
      .filter((a) => a.ten && a.goi_y.length > 0)

    // CASE 1: EDIT MODE
    if (itemId) {
      updateStockMutation.mutate(
        {
          id: itemId,
          ten: ten.trim(),
          ma_vat_tu: maVatTu.trim(),
          nhom_vat_tu: nhomVatTu.trim() || 'Chung',
          don_vi_tinh: donViTinh.trim() || 'Cái',
          ton_toi_thieu: Number(tonToiThieu || 5),
          gia_nhap: Number(giaNhap || 0),
          cac_dac_tinh: validAttrs,
        },
        {
          onSuccess: (data) => {
            showToast(`Đã ghi nhận thông tin mặt hàng "${ten.trim()}" thành công!`, 'success')
            onSaved?.(data, action)
            if (action === 'save_and_close') {
              onClose()
            }
          },
          onError: (err: any) => {
            showToast(err.message || 'Lỗi khi lưu mặt hàng', 'error')
          },
        }
      )
      return
    }

    // CASE 2: CREATE MODE
    if (validAttrs.length > 0) {
      // Create with attributes & variant matrix
      const cartesian = (arrays: string[][]): string[][] => {
        return arrays.reduce((acc, curr) => acc.flatMap((c) => curr.map((n) => [...c, n])), [[]] as string[][])
      }

      const valueCombos = cartesian(validAttrs.map((a) => a.goi_y))
      const baseCode = (maVatTu.trim() || (ten.trim().substring(0, 4) || 'VT')).toUpperCase().replace(/\s+/g, '-')

      const generatedVariants = valueCombos.map((combo, idx) => {
        const dacTinhObj: Record<string, string> = {}
        validAttrs.forEach((attr, aIdx) => {
          dacTinhObj[attr.ten] = combo[aIdx]
        })
        const summary = combo.join(' - ')
        const skuSuffix = combo.map((v) => v.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6)).join('-')
        const sku = `${baseCode}-${skuSuffix || idx + 1}`

        return {
          sku,
          ten_bien_the: `${ten.trim()} - ${summary}`,
          dac_tinh_json: dacTinhObj,
          dac_tinh_tom_tat: summary,
          gia_nhap: Number(giaNhap || 0),
          gia_ban: Math.round(Number(giaNhap || 0) * 1.5),
          ton_kho_ban_dau: Number(tonKho || 0),
          ton_toi_thieu: Number(tonToiThieu || 5),
        }
      })

      addStockWithVariantsMutation.mutate(
        {
          action: 'create_with_variants',
          ten: ten.trim(),
          ma_vat_tu: maVatTu.trim(),
          nhom_vat_tu: nhomVatTu.trim() || 'Mỹ phẩm',
          don_vi_tinh: donViTinh.trim() || 'Cái',
          nhan_vien_id: currentUserId,
          variants: generatedVariants,
        },
        {
          onSuccess: (data: any) => {
            showToast(
              `Đã tạo mặt hàng "${ten.trim()}" với ${generatedVariants.length} biến thể đặc tính!`,
              'success'
            )
            const fullCreatedItem = {
              id: data?.id || itemId,
              ten: ten.trim(),
              ma_vat_tu: maVatTu.trim(),
              nhom_vat_tu: nhomVatTu.trim() || 'Mỹ phẩm',
              don_vi_tinh: donViTinh.trim() || 'Cái',
              gia_nhap: Number(giaNhap || 0),
              ton_kho: Number(tonKho || 0),
              ton_toi_thieu: Number(tonToiThieu || 5),
              cac_dac_tinh: validAttrs,
              bien_the: generatedVariants,
            }
            onSaved?.(fullCreatedItem, action)
            if (action === 'save_and_close') {
              onClose()
            } else if (data?.id) {
              // Convert to edit mode on the created item
              setItemId(data.id)
            }
          },
          onError: (err: any) => {
            showToast(err.message || 'Lỗi khi tạo mặt hàng có đặc tính', 'error')
          },
        }
      )
    } else {
      // Create simple stock
      addStockMutation.mutate(
        {
          action: 'create',
          ten: ten.trim(),
          ma_vat_tu: maVatTu.trim(),
          nhom_vat_tu: nhomVatTu.trim() || 'Mỹ phẩm',
          don_vi_tinh: donViTinh.trim() || 'Cái',
          ton_kho_ban_dau: Number(tonKho || 0),
          ton_toi_thieu: Number(tonToiThieu || 5),
          gia_nhap: Number(giaNhap || 0),
          nhan_vien_id: currentUserId,
        },
        {
          onSuccess: (data: any) => {
            showToast(`Đã tạo mặt hàng "${ten.trim()}" thành công!`, 'success')
            const fullCreatedItem = {
              id: data?.id || itemId,
              ten: ten.trim(),
              ma_vat_tu: maVatTu.trim(),
              nhom_vat_tu: nhomVatTu.trim() || 'Mỹ phẩm',
              don_vi_tinh: donViTinh.trim() || 'Cái',
              gia_nhap: Number(giaNhap || 0),
              ton_kho: Number(tonKho || 0),
              ton_toi_thieu: Number(tonToiThieu || 5),
              cac_dac_tinh: [],
              bien_the: [],
            }
            onSaved?.(fullCreatedItem, action)
            if (action === 'save_and_close') {
              onClose()
            } else if (data?.id) {
              setItemId(data.id)
            }
          },
          onError: (err: any) => {
            showToast(err.message || 'Lỗi khi tạo mặt hàng', 'error')
          },
        }
      )
    }
  }

  const isSaving =
    addStockMutation.isPending ||
    addStockWithVariantsMutation.isPending ||
    updateStockMutation.isPending

  // Add attribute handler
  const handleAddAttribute = () => {
    setAttributes([
      ...attributes,
      { name: `Đặc tính ${attributes.length + 1}`, values: [] },
    ])
  }

  const handleAddAttributeValue = (attrIdx: number) => {
    const raw = (newAttrValueInput[attrIdx] || '').trim()
    if (!raw) return
    const updated = [...attributes]
    if (!updated[attrIdx].values.includes(raw)) {
      updated[attrIdx].values.push(raw)
      setAttributes(updated)
    }
    setNewAttrValueInput({ ...newAttrValueInput, [attrIdx]: '' })
  }

  const handleRemoveAttributeValue = (attrIdx: number, valIdx: number) => {
    const updated = [...attributes]
    updated[attrIdx].values.splice(valIdx, 1)
    setAttributes(updated)
  }

  const handleRemoveAttribute = (attrIdx: number) => {
    const updated = attributes.filter((_, i) => i !== attrIdx)
    setAttributes(updated)
  }

  return (
    <div className={`fixed inset-0 ${zIndex || 'z-[100]'} flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150`}>
      <div className="bg-[var(--surface)] text-[var(--ink)] w-full max-w-4xl rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col max-h-[92vh] overflow-hidden">
        
        {/* ============================================================== */}
        {/* 1. FRAME HEADER (Chuẩn phong cách 1C ERP thanh lịch & hiện đại)  */}
        {/* ============================================================== */}
        <div className="px-5 py-3.5 bg-slate-50/80 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {/* Navigation buttons */}
            <div className="flex items-center gap-1 text-slate-400">
              <button
                type="button"
                className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors"
                title="Quay lại"
                onClick={onClose}
              >
                <ChevronLeft className="w-4 h-4 text-slate-600 dark:text-slate-300" />
              </button>
              <button
                type="button"
                className="p-1 rounded opacity-40 cursor-not-allowed"
                disabled
              >
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </button>
            </div>

            {/* Favorite Star */}
            <button
              type="button"
              onClick={() => setIsStarred(!isStarred)}
              className="text-amber-400 hover:scale-110 transition-transform p-0.5"
              title="Mặt hàng trọng tâm"
            >
              <Star
                className="w-4 h-4"
                fill={isStarred ? 'currentColor' : 'none'}
              />
            </button>

            {/* Item Title in ERP Frame format */}
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold truncate text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <span>{ten.trim() || (itemId ? 'Mặt hàng' : 'Tạo mới')}</span>
                <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                  (Mặt hàng)
                </span>
              </h2>
            </div>
          </div>

          {/* Close button */}
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors"
            title="Đóng cửa sổ"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* ============================================================== */}
        {/* 2. FRAME TABS (Chỉ 3 tabs theo đúng chỉ đạo: Phần chính - Đặc tính - Đơn vị tính) */}
        {/* ============================================================== */}
        <div className="px-5 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center gap-1 sm:gap-2 overflow-x-auto text-xs font-semibold">
          <button
            type="button"
            onClick={() => setActiveTab('main')}
            className={`px-3.5 py-2.5 border-b-2 transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              activeTab === 'main'
                ? 'border-amber-500 text-amber-600 dark:text-amber-400 font-bold bg-white dark:bg-slate-800/80 rounded-t-md shadow-2xs'
                : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Boxes className="w-3.5 h-3.5" />
            <span>Phần chính</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('attributes')}
            className={`px-3.5 py-2.5 border-b-2 transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              activeTab === 'attributes'
                ? 'border-amber-500 text-amber-600 dark:text-amber-400 font-bold bg-white dark:bg-slate-800/80 rounded-t-md shadow-2xs'
                : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Đặc tính</span>
            {attributes.length > 0 && (
              <span className="ml-1 px-1.5 py-0.2 rounded-full text-[10px] bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300">
                {attributes.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('uom')}
            className={`px-3.5 py-2.5 border-b-2 transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              activeTab === 'uom'
                ? 'border-amber-500 text-amber-600 dark:text-amber-400 font-bold bg-white dark:bg-slate-800/80 rounded-t-md shadow-2xs'
                : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Scale className="w-3.5 h-3.5" />
            <span>Đơn vị tính</span>
            {donViTinh && (
              <span className="ml-1 text-[11px] font-normal text-slate-500">
                ({donViTinh})
              </span>
            )}
          </button>
        </div>

        {/* ============================================================== */}
        {/* 3. FRAME ACTION TOOLBAR (Nút vàng 'Ghi lại và đóng' & 'Ghi lại') */}
        {/* ============================================================== */}
        <div className="px-5 py-2.5 bg-slate-100/50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
          {/* Main Action: Ghi lại và đóng */}
          <button
            type="button"
            onClick={() => handleSave('save_and_close')}
            disabled={isSaving}
            className="bg-amber-400 hover:bg-amber-500 active:bg-amber-600 text-slate-950 font-bold text-xs px-3.5 py-1.5 rounded-lg shadow-2xs flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
            title="Lưu tất cả thay đổi và đóng cửa sổ"
          >
            <Check className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Ghi lại và đóng</span>
          </button>

          {/* Secondary Action: Ghi lại (giữ cửa sổ để cấu hình tiếp) */}
          <button
            type="button"
            onClick={() => handleSave('save')}
            disabled={isSaving}
            className="bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-800 font-semibold text-xs px-3 py-1.5 rounded-lg shadow-2xs flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
            title="Lưu thay đổi và tiếp tục xem/sửa"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Ghi lại</span>
          </button>

          <div className="h-4 w-px bg-slate-300 dark:bg-slate-700 mx-1" />

          {/* Close/Cancel button */}
          <button
            type="button"
            onClick={onClose}
            className="text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 text-xs px-2.5 py-1.5 rounded hover:bg-slate-200/50 dark:hover:bg-slate-800 transition-colors"
          >
            Đóng
          </button>
        </div>

        {/* ============================================================== */}
        {/* 4. MODAL BODY (Chuyển đổi theo 3 Tabs)                        */}
        {/* ============================================================== */}
        <div className="p-6 overflow-y-auto flex-1 space-y-5">
          {/* ------------------------------------------------------------ */}
          {/* TAB 1: PHẦN CHÍNH (Chỉ dùng đúng fields salon hiện có)        */}
          {/* ------------------------------------------------------------ */}
          {activeTab === 'main' && (
            <div className="space-y-4 max-w-3xl">
              {/* Tên gọi */}
              <div className="ts-field">
                <label className="ts-field__label font-bold text-xs text-slate-800 dark:text-slate-200">
                  Tên gọi <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Ví dụ: Cửa sổ lùa 2 cánh, Dũa móng tay, Sơn móng tay OPI, Serum B5..."
                  value={ten}
                  onChange={(e) => setTen(e.target.value)}
                  className="ts-input text-sm font-semibold"
                  autoFocus
                />
              </div>

              {/* Hàng 2: Mã vật tư & Thể loại (Nhóm phân loại) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="ts-field">
                  <label className="ts-field__label font-semibold text-xs text-slate-700 dark:text-slate-300">
                    Mã hiệu / SKU gốc
                  </label>
                  <input
                    type="text"
                    placeholder="Tự động hoặc gõ SKU (VD: DUA-01, SON-OPI)"
                    value={maVatTu}
                    onChange={(e) => setMaVatTu(e.target.value.toUpperCase())}
                    className="ts-input uppercase font-mono text-xs"
                  />
                </div>

                <div className="ts-field">
                  <label className="ts-field__label font-semibold text-xs text-slate-700 dark:text-slate-300">
                    Thể loại / Trong nhóm
                  </label>
                  <select
                    value={nhomVatTu}
                    onChange={(e) => setNhomVatTu(e.target.value)}
                    className="ts-input font-medium text-xs"
                  >
                    {COMMON_SALON_GROUPS.map((grp) => (
                      <option key={grp} value={grp}>
                        {grp}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Hàng 3: Đơn giá nhập & Tồn tối thiểu an toàn */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="ts-field">
                  <label className="ts-field__label font-semibold text-xs text-slate-700 dark:text-slate-300">
                    Đơn giá nhập cơ sở (VND)
                  </label>
                  <input
                    type="text"
                    value={formatVND(giaNhap)}
                    onChange={(e) => setGiaNhap(parseVND(e.target.value))}
                    className="ts-input ts-num font-bold text-sm"
                    placeholder="0"
                  />
                </div>

                <div className="ts-field">
                  <label className="ts-field__label font-semibold text-xs text-slate-700 dark:text-slate-300">
                    Định mức tồn tối thiểu (Cảnh báo hết)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={tonToiThieu}
                    onChange={(e) => setTonToiThieu(parseInt(e.target.value) || 0)}
                    className="ts-input ts-num text-xs"
                    placeholder="5"
                  />
                </div>
              </div>

              {/* Hàng 4: Tồn kho cơ sở hiện tại */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <span className="font-semibold text-xs text-slate-800 dark:text-slate-200 block">
                    Tồn kho cơ sở hiện tại
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {itemId
                      ? 'Tồn kho được tính tự động từ sổ phiếu kho đồng bộ.'
                      : 'Số lượng tồn kho ban đầu khi khai báo mặt hàng mới.'}
                  </span>
                </div>
                {itemId ? (
                  <div className="text-right">
                    <span className="text-base font-extrabold text-amber-600 dark:text-amber-400">
                      {tonKho}
                    </span>{' '}
                    <span className="text-xs text-slate-500">{donViTinh}</span>
                  </div>
                ) : (
                  <div className="w-28">
                    <input
                      type="number"
                      min="0"
                      value={tonKho}
                      onChange={(e) => setTonKho(parseInt(e.target.value) || 0)}
                      className="ts-input ts-num text-xs font-bold text-right"
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ------------------------------------------------------------ */}
          {/* TAB 2: ĐẶC TÍNH (Quản lý đặc tính theo ví dụ Sếp: Hiệu, Màu, Size...) */}
          {/* ------------------------------------------------------------ */}
          {activeTab === 'attributes' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-amber-500" />
                    <span>Cấu Hình Đặc Tính Của Mặt Hàng</span>
                  </h3>
                  <p className="text-xs text-slate-500">
                    Ví dụ: Dũa &gt;&gt; Hiệu (Hoàng Kim, Hồng Kim); Sơn móng &gt;&gt; Size (S, M, L), Màu (Đỏ, Cam, Vàng), Hãng (OPI, Cuccio)...
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddAttribute}
                  className="ts-btn ts-btn--secondary ts-btn--sm self-start sm:self-auto cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Thêm đặc tính</span>
                </button>
              </div>

              {/* Danh sách đặc tính cấu hình */}
              {attributes.length === 0 ? (
                <div className="p-8 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50">
                  <p className="text-xs text-slate-500 mb-2">
                    Mặt hàng này hiện là vật tư đơn, chưa cấu hình danh mục đặc tính động.
                  </p>
                  <button
                    type="button"
                    onClick={handleAddAttribute}
                    className="ts-btn ts-btn--primary ts-btn--sm"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Bấm để thêm đặc tính đầu tiên</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {attributes.map((attr, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/60 space-y-2.5"
                    >
                      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2">
                        {/* Tên đặc tính */}
                        <div className="w-full sm:w-48">
                          <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-0.5">
                            Tên đặc tính
                          </label>
                          <input
                            type="text"
                            value={attr.name}
                            onChange={(e) => {
                              const updated = [...attributes]
                              updated[idx].name = e.target.value
                              setAttributes(updated)
                            }}
                            placeholder="Hiệu, Màu sắc, Size, Hãng..."
                            className="ts-input text-xs font-bold"
                          />
                        </div>

                        {/* Ô nhập giá trị gợi ý */}
                        <div className="flex-1 w-full">
                          <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-0.5">
                            Giá trị gợi ý (Gõ rồi nhấn Enter)
                          </label>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={newAttrValueInput[idx] || ''}
                              onChange={(e) =>
                                setNewAttrValueInput({
                                  ...newAttrValueInput,
                                  [idx]: e.target.value,
                                })
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault()
                                  handleAddAttributeValue(idx)
                                }
                              }}
                              placeholder="Nhập giá trị (Hoàng Kim, S, Đỏ...) rồi bấm Enter"
                              className="ts-input text-xs flex-1"
                            />
                            <button
                              type="button"
                              onClick={() => handleAddAttributeValue(idx)}
                              className="ts-btn ts-btn--secondary ts-btn--sm"
                            >
                              Thêm
                            </button>
                          </div>
                        </div>

                        {/* Nút xóa đặc tính */}
                        <div className="sm:pt-4">
                          <button
                            type="button"
                            onClick={() => handleRemoveAttribute(idx)}
                            className="ts-btn ts-btn--danger ts-btn--sm ts-btn--icon"
                            title="Xóa đặc tính này"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Tag chips của đặc tính */}
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <span className="text-[11px] text-slate-500 mr-1">Các lựa chọn:</span>
                        {attr.values.length === 0 ? (
                          <span className="text-[11px] text-slate-400 italic">
                            Chưa có giá trị nào (Sếp hãy gõ thêm ở ô trên)
                          </span>
                        ) : (
                          attr.values.map((v, vIdx) => (
                            <span
                              key={vIdx}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-900/60"
                            >
                              <span>{v}</span>
                              <button
                                type="button"
                                onClick={() => handleRemoveAttributeValue(idx, vIdx)}
                                className="text-amber-700 dark:text-amber-300 hover:text-red-500 font-bold ml-0.5 cursor-pointer"
                                title="Xóa giá trị"
                              >
                                ×
                              </button>
                            </span>
                          ))
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* BẢNG BIẾN THỂ XEM TRƯỚC / PHÁT SINH */}
              {previewVariants.length > 0 && (
                <div className="space-y-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                      <span>Ma Trận Tổ Hợp Biến Thể ({previewVariants.length} mặt hàng quy cách)</span>
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Tự động gán mã SKU và tên biến thể
                    </span>
                  </div>

                  <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden max-h-56 overflow-y-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 sticky top-0">
                        <tr>
                          <th className="p-2 font-bold">Mã SKU</th>
                          <th className="p-2 font-bold">Tên Biến Thể</th>
                          <th className="p-2 font-bold">Đặc Tính</th>
                          <th className="p-2 font-bold text-right">Đơn Giá Nhập</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                        {previewVariants.map((v, i) => (
                          <tr key={i} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                            <td className="p-2 font-mono font-semibold text-amber-600 dark:text-amber-400">
                              {v.sku}
                            </td>
                            <td className="p-2 font-medium">{v.ten_bien_the}</td>
                            <td className="p-2 text-slate-500">{v.dac_tinh_tom_tat}</td>
                            <td className="p-2 text-right font-bold">
                              {formatVND(v.gia_nhap)} đ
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

          {/* ------------------------------------------------------------ */}
          {/* TAB 3: ĐƠN VỊ TÍNH (Cấu hình đơn vị đo lường salon chuẩn)      */}
          {/* ------------------------------------------------------------ */}
          {activeTab === 'uom' && (
            <div className="space-y-5 max-w-2xl">
              <div>
                <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                  <Scale className="w-4 h-4 text-amber-500" />
                  <span>Đơn Vị Tính Cơ Sở (Lưu Trữ & Báo Cáo)</span>
                </h3>
                <p className="text-xs text-slate-500">
                  Đơn vị tính dùng để kiểm kê, nhập kho, xuất tiêu hao và hiển thị trên thẻ kho.
                </p>
              </div>

              {/* Ô nhập trực tiếp đơn vị tính */}
              <div className="ts-field">
                <label className="ts-field__label font-bold text-xs text-slate-800 dark:text-slate-200">
                  Đơn vị tính hiện tại <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Ví dụ: Chai, Lọ, Cái, Hộp, Cây, Bộ, Gói..."
                  value={donViTinh}
                  onChange={(e) => setDonViTinh(e.target.value)}
                  className="ts-input text-sm font-bold"
                />
              </div>

              {/* Gợi ý 1-chạm các ĐVT salon phổ biến */}
              <div className="space-y-2">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                  Chọn nhanh đơn vị tính phổ biến salon:
                </span>
                <div className="flex flex-wrap gap-2">
                  {COMMON_SALON_UNITS.map((u) => {
                    const isSelected = donViTinh.trim().toLowerCase() === u.toLowerCase()
                    return (
                      <button
                        key={u}
                        type="button"
                        onClick={() => setDonViTinh(u)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-amber-400 text-slate-950 border-amber-500 shadow-xs'
                            : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-amber-400'
                        }`}
                      >
                        {u}
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Ghi chú hướng dẫn */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-start gap-3">
                <Info className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                <div className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  <p className="font-semibold text-slate-800 dark:text-slate-200 mb-1">
                    Chuẩn hóa đơn vị đo lường:
                  </p>
                  <p>
                    Vật tư nên sử dụng đơn vị xuất nhỏ nhất mà nhân viên thường dùng trong ca làm việc
                    (ví dụ: &quot;Chai&quot; đối với sơn, &quot;Cây&quot; đối với dũa, &quot;Hộp&quot; đối với khẩu trang/găng tay).
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ============================================================== */}
        {/* 5. FRAME FOOTER STATUS BAR (Hiển thị trạng thái & phím tắt)     */}
        {/* ============================================================== */}
        <div className="px-5 py-2.5 bg-slate-50 dark:bg-slate-900/80 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span>Mặt hàng: {ten.trim() || 'Chưa đặt tên'}</span>
            {maVatTu && <span className="font-mono text-slate-400">[{maVatTu}]</span>}
          </div>
          <div className="flex items-center gap-2">
            <span>Tab: {activeTab === 'main' ? 'Phần chính' : activeTab === 'attributes' ? 'Đặc tính' : 'Đơn vị tính'}</span>
          </div>
        </div>

      </div>
    </div>
  )
}
