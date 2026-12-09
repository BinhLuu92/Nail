'use client'

import React, { useState, useMemo, useEffect } from 'react'
import {
  Search,
  CheckCircle2,
  Sparkles,
  ChevronRight,
  Plus,
  RotateCcw,
  Boxes,
  X,
  Layers,
  Tag,
} from 'lucide-react'
import { formatVND } from '@/lib/format-utils'
import { useInventoryQuery, useResolveOrCreateVariantMutation } from '@/hooks/use-queries'
import { useToast } from '@/components/ui/Toast'
import { VatTuFrameModal } from './VatTuFrameModal'

export interface SelectedStockResult {
  vatTuId: string
  bienTheId?: string
  tenVatTu: string
  tenBienThe?: string
  dacTinhTomTat?: string
  dacTinhJson?: Record<string, string>
  donViTinh: string
  donGia: number
  tonKho: number
  isNewVariant?: boolean
}

interface VatTuDacTinhSelectorProps {
  isOpen?: boolean
  onSelect: (result: SelectedStockResult) => void
  onClose: () => void
  title?: string
  defaultKeyword?: string
  initialVatTuId?: string
}

export function VatTuDacTinhSelector({
  isOpen = true,
  onSelect,
  onClose,
  title = 'Chọn Vật Tư & Đặc Tính Nhập Mua',
  defaultKeyword = '',
  initialVatTuId,
}: VatTuDacTinhSelectorProps) {
  if (isOpen === false) return null
  const { data: inventoryData = [] } = useInventoryQuery()
  const resolveMutation = useResolveOrCreateVariantMutation()
  const { showToast } = useToast()

  const [searchKeyword, setSearchKeyword] = useState(defaultKeyword)
  const [selectedVatTu, setSelectedVatTu] = useState<any | null>(null)
  const [selectedAttrs, setSelectedAttrs] = useState<Record<string, string>>({})
  const [customAttrInput, setCustomAttrInput] = useState<Record<string, string>>({})
  const [customGiaNhap, setCustomGiaNhap] = useState<number | null>(null)

  // State mở Frame Tạo Mới Mặt Hàng (Chuẩn 3 Tabs Phần chính - Đặc tính - ĐVT)
  const [showCreateFrame, setShowCreateFrame] = useState(false)
  const [createInitialName, setCreateInitialName] = useState('')

  // Initialize if initialVatTuId passed
  useEffect(() => {
    if (initialVatTuId && inventoryData.length > 0 && !selectedVatTu) {
      const found = inventoryData.find((i: any) => i.id === initialVatTuId)
      if (found) {
        setSelectedVatTu(found)
      }
    }
  }, [initialVatTuId, inventoryData, selectedVatTu])

  // Filtered master items
  const filteredItems = useMemo(() => {
    const q = searchKeyword.toLowerCase().trim()
    if (!q) return inventoryData.slice(0, 15)
    return inventoryData.filter((i: any) => {
      const matchName = i.ten.toLowerCase().includes(q)
      const matchCode = (i.ma_vat_tu || '').toLowerCase().includes(q)
      const matchGroup = (i.nhom_vat_tu || '').toLowerCase().includes(q)
      const matchVariants = (i.bien_the || []).some(
        (v: any) =>
          v.ten_bien_the.toLowerCase().includes(q) ||
          v.dac_tinh_tom_tat.toLowerCase().includes(q)
      )
      return matchName || matchCode || matchGroup || matchVariants
    })
  }, [inventoryData, searchKeyword])

  // Current item's attribute definitions
  const itemAttrs = useMemo(() => {
    if (!selectedVatTu) return []
    const raw = selectedVatTu.cac_dac_tinh
    if (Array.isArray(raw) && raw.length > 0) {
      return raw.map((a: any) => {
        if (typeof a === 'string') return { ten: a, goi_y: [] }
        return {
          ten: a.ten || a.name || 'Đặc tính',
          goi_y: Array.isArray(a.goi_y) ? a.goi_y : Array.isArray(a.values) ? a.values : [],
        }
      })
    }
    // Fallback: extract distinct attributes from existing variants if any
    if (selectedVatTu.bien_the && selectedVatTu.bien_the.length > 0) {
      const map: Record<string, Set<string>> = {}
      selectedVatTu.bien_the.forEach((v: any) => {
        if (v.dac_tinh_json) {
          Object.entries(v.dac_tinh_json).forEach(([k, val]) => {
            if (!map[k]) map[k] = new Set()
            if (val) map[k].add(String(val))
          })
        }
      })
      const list = Object.entries(map).map(([k, set]) => ({
        ten: k,
        goi_y: Array.from(set),
      }))
      if (list.length > 0) return list
    }
    return []
  }, [selectedVatTu])

  // Check if all attributes have been answered
  const allAttrsSelected = useMemo(() => {
    if (!selectedVatTu) return false
    if (itemAttrs.length === 0) return true
    return itemAttrs.every((a: any) => {
      const val = selectedAttrs[a.ten]
      return val && val.trim().length > 0
    })
  }, [selectedVatTu, itemAttrs, selectedAttrs])

  // Matched variant from existing stock
  const matchedVariant = useMemo(() => {
    if (!selectedVatTu || itemAttrs.length === 0 || !allAttrsSelected) return null
    return (selectedVatTu.bien_the || []).find((v: any) => {
      if (!v.dac_tinh_json) return false
      return itemAttrs.every((a: any) => v.dac_tinh_json[a.ten] === selectedAttrs[a.ten])
    })
  }, [selectedVatTu, itemAttrs, allAttrsSelected, selectedAttrs])

  // Handle select master item
  const handleSelectMasterItem = (item: any) => {
    setSelectedVatTu(item)
    setSelectedAttrs({})
    setCustomAttrInput({})
    setCustomGiaNhap(item.gia_nhap || 0)

    // If item has NO attributes, complete immediately
    const hasAttributes =
      (Array.isArray(item.cac_dac_tinh) && item.cac_dac_tinh.length > 0) ||
      (item.bien_the && item.bien_the.length > 0)
    if (!hasAttributes) {
      onSelect({
        vatTuId: item.id,
        tenVatTu: item.ten,
        donViTinh: item.don_vi_tinh,
        donGia: item.gia_nhap || 0,
        tonKho: item.ton_kho || 0,
      })
    }
  }

  // Handle pick attribute value
  const handlePickAttributeValue = (attrName: string, value: string) => {
    setSelectedAttrs((prev) => ({
      ...prev,
      [attrName]: value,
    }))
  }

  // Handle add custom attribute value
  const handleAddCustomValue = (attrName: string) => {
    const val = (customAttrInput[attrName] || '').trim()
    if (!val) return
    setSelectedAttrs((prev) => ({
      ...prev,
      [attrName]: val,
    }))
    setCustomAttrInput((prev) => ({
      ...prev,
      [attrName]: '',
    }))
  }

  // Final Confirmation
  const handleConfirmSelection = async () => {
    if (!selectedVatTu) return

    if (itemAttrs.length === 0) {
      onSelect({
        vatTuId: selectedVatTu.id,
        tenVatTu: selectedVatTu.ten,
        donViTinh: selectedVatTu.don_vi_tinh,
        donGia: customGiaNhap ?? (selectedVatTu.gia_nhap || 0),
        tonKho: selectedVatTu.ton_kho || 0,
      })
      return
    }

    if (!allAttrsSelected) {
      showToast('Sếp vui lòng chọn đầy đủ các đặc tính!', 'error')
      return
    }

    try {
      // Resolve or auto-create variant in DB
      const res = await resolveMutation.mutateAsync({
        vat_tu_id: selectedVatTu.id,
        dac_tinh: selectedAttrs,
        gia_nhap: customGiaNhap ?? undefined,
      })

      const resolved = res.variant
      const summary = Object.entries(selectedAttrs)
        .map(([k, v]) => `${k}: ${v}`)
        .join(' • ')

      onSelect({
        vatTuId: selectedVatTu.id,
        bienTheId: resolved.id,
        tenVatTu: `${selectedVatTu.ten} (${summary})`,
        tenBienThe: resolved.ten_bien_the,
        dacTinhTomTat: summary,
        dacTinhJson: selectedAttrs,
        donViTinh: selectedVatTu.don_vi_tinh,
        donGia: customGiaNhap ?? resolved.gia_nhap ?? selectedVatTu.gia_nhap ?? 0,
        tonKho: resolved.ton_kho ?? 0,
        isNewVariant: !matchedVariant,
      })
    } catch (err: any) {
      showToast(err.message || 'Lỗi xử lý đặc tính', 'error')
    }
  }

  return (
    <>
      {/* 1. Màn hình Chọn Vật Tư & Đặc Tính (Tạm ẩn khi đang mở Frame Tạo Mới) */}
      {!showCreateFrame && (
        <div className="fixed inset-0 z-90 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 ths-overlay overflow-y-auto">
          <div className="ts-modal-dialog w-full max-w-2xl bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl p-0 overflow-hidden my-6">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-800/40">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
              <Boxes className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 leading-tight">
                {title}
              </h3>
              <p className="text-xs text-slate-500">
                {selectedVatTu
                  ? `Đang chọn đặc tính cho: ${selectedVatTu.ten}`
                  : 'Gõ tên vật tư gốc >> Chọn các đặc tính định hình'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 space-y-5 max-h-[75vh] overflow-y-auto">
          {/* STEP 1: CHỌN VẬT TƯ GỐC */}
          {!selectedVatTu ? (
            <div className="space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                  1. Gõ tên vật tư cần nhập mua
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Ví dụ: Dũa, Sơn móng tay, Serum, Khăn, Bông..."
                    value={searchKeyword}
                    onChange={(e) => setSearchKeyword(e.target.value)}
                    autoFocus
                    className="w-full pl-9 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl text-sm font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600 focus:bg-white dark:focus:bg-slate-900 transition-all"
                  />
                </div>
              </div>

              {/* Suggestions / List of Items */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                    Danh sách vật tư salon ({filteredItems.length}):
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setCreateInitialName(searchKeyword.trim())
                      setShowCreateFrame(true)
                    }}
                    className="text-xs font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Tạo mới vật tư</span>
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-80 overflow-y-auto pr-1">
                  {filteredItems.map((item: any) => {
                    const rawAttrs = item.cac_dac_tinh || []
                    const attrNames = rawAttrs.map((a: any) => (typeof a === 'string' ? a : a.ten || a.name))
                    const hasVariants = attrNames.length > 0 || (item.bien_the && item.bien_the.length > 0)

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectMasterItem(item)}
                        className="p-3 bg-white dark:bg-slate-900 hover:bg-blue-50/60 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 hover:border-blue-500 rounded-xl text-left transition-all duration-150 flex flex-col justify-between group cursor-pointer"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-bold text-sm text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                            {item.ten}
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium shrink-0 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md">
                            {item.don_vi_tinh}
                          </span>
                        </div>

                        <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                          {hasVariants ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-purple-700 bg-purple-50 px-2 py-0.5 rounded-md">
                              <Layers className="w-3 h-3" />
                              <span>{attrNames.length ? attrNames.join(', ') : 'Có đặc tính'}</span>
                            </span>
                          ) : (
                            <span className="text-[11px] text-slate-400 font-medium">
                              Vật tư thông thường
                            </span>
                          )}
                          <span className="text-slate-500 font-mono text-[11px]">
                            Tồn: <strong>{item.ton_kho}</strong>
                          </span>
                        </div>
                      </button>
                    )
                  })}

                  {filteredItems.length === 0 && (
                    <div className="col-span-full p-8 text-center bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
                      <p className="text-xs text-slate-500 mb-2">
                        Không tìm thấy vật tư nào có tên &quot;{searchKeyword}&quot;
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setCreateInitialName(searchKeyword.trim())
                          setShowCreateFrame(true)
                        }}
                        className="ts-btn ts-btn--primary ts-btn--sm"
                      >
                        <Plus />
                        <span>Tạo Mới &quot;{searchKeyword}&quot;</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            /* STEP 2: CHỌN ĐẶC TÍNH CHI TIẾT */
            <div className="space-y-5">
              {/* Selected Item Breadcrumb Bar */}
              <div className="p-3 bg-blue-50/80 rounded-xl border border-blue-200 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-600"></span>
                  <span className="text-xs text-slate-600">Vật tư gốc đã chọn:</span>
                  <strong className="text-sm text-slate-900">{selectedVatTu.ten}</strong>
                  <span className="text-xs text-slate-500">({selectedVatTu.don_vi_tinh})</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedVatTu(null)
                    setSelectedAttrs({})
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Chọn mặt hàng khác</span>
                </button>
              </div>

              {/* Dynamic Attribute Selectors */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                    2. Chọn hoặc thêm các đặc tính của mặt hàng này:
                  </label>
                  <span className="text-[11px] text-slate-500">
                    Bấm vào chip để chọn nhanh
                  </span>
                </div>

                {itemAttrs.map((attr: any, idx: number) => {
                  const currentVal = selectedAttrs[attr.ten] || ''
                  const options: string[] = attr.goi_y || []

                  return (
                    <div
                      key={idx}
                      className="p-3.5 bg-slate-50/80 rounded-xl border border-slate-200 space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                          <Tag className="w-3.5 h-3.5 text-blue-600" />
                          <span>{attr.ten}:</span>
                          {currentVal && (
                            <span className="text-blue-700 font-extrabold ml-1">
                              &quot;{currentVal}&quot;
                            </span>
                          )}
                        </span>
                        {!currentVal && (
                          <span className="text-[11px] text-amber-600 font-medium">
                            Chưa chọn
                          </span>
                        )}
                      </div>

                      {/* Options chips */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        {options.map((optVal: string) => {
                          const isSelected = currentVal.toLowerCase() === optVal.toLowerCase()
                          return (
                            <button
                              key={optVal}
                              type="button"
                              onClick={() => handlePickAttributeValue(attr.ten, optVal)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                                isSelected
                                  ? 'bg-blue-600 text-white shadow-xs'
                                  : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-800 hover:border-blue-400 hover:bg-blue-50/50 dark:hover:bg-slate-700'
                              }`}
                            >
                              {optVal}
                            </button>
                          )
                        })}

                        {/* Custom input inline */}
                        <div className="flex items-center gap-1 ml-auto">
                          <input
                            type="text"
                            placeholder={`+ Nhập ${attr.ten} khác...`}
                            value={customAttrInput[attr.ten] || ''}
                            onChange={(e) =>
                              setCustomAttrInput({
                                ...customAttrInput,
                                [attr.ten]: e.target.value,
                              })
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault()
                                handleAddCustomValue(attr.ten)
                              }
                            }}
                            className="px-2.5 py-1 text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:border-blue-500 w-36"
                          />
                          <button
                            type="button"
                            onClick={() => handleAddCustomValue(attr.ten)}
                            className="px-2 py-1 text-xs font-bold bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-lg cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>

              {/* Status / Preview Card */}
              {allAttrsSelected && (
                <div className="p-4 bg-emerald-50/80 rounded-xl border border-emerald-200 space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider block">
                        Biến thể xác định:
                      </span>
                      <h4 className="text-sm font-extrabold text-emerald-950 mt-0.5">
                        {selectedVatTu.ten} (
                        {Object.entries(selectedAttrs)
                          .map(([k, v]) => `${k}: ${v}`)
                          .join(' • ')}
                        )
                      </h4>
                    </div>

                    {matchedVariant ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 bg-emerald-100 px-2.5 py-1 rounded-md shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Đã có trong kho</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-800 bg-blue-100 px-2.5 py-1 rounded-md shrink-0">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Tổ hợp mới</span>
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs pt-1 border-t border-emerald-200/60">
                    <div>
                      <span className="text-slate-600 block text-[11px]">Tồn kho hiện tại:</span>
                      <strong className="text-slate-900 text-sm font-mono">
                        {matchedVariant ? matchedVariant.ton_kho : 0} {selectedVatTu.don_vi_tinh}
                      </strong>
                    </div>

                    <div>
                      <span className="text-slate-600 block text-[11px]">Đơn giá nhập tham khảo:</span>
                      <strong className="text-emerald-700 text-sm font-mono">
                        {formatVND(
                          customGiaNhap ??
                            (matchedVariant ? matchedVariant.gia_nhap : selectedVatTu.gia_nhap || 0)
                        )}
                        đ
                      </strong>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-200 rounded-xl cursor-pointer"
          >
            Hủy bỏ
          </button>

          {selectedVatTu && (
            <button
              type="button"
              disabled={!allAttrsSelected || resolveMutation.isPending}
              onClick={handleConfirmSelection}
              className={`ts-btn ts-btn--primary ts-btn--md ${
                !allAttrsSelected ? 'opacity-50 cursor-not-allowed' : ''
              }`}
            >
              <CheckCircle2 />
              <span>
                {resolveMutation.isPending ? 'Đang xử lý...' : 'Xác Nhận Chọn Mặt Hàng Này'}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  )}

      {/* 2. Frame Modal Tạo Mới Vật Tư (Độc lập toàn màn hình, không bị đè bởi form chọn) */}
      {showCreateFrame && (
        <VatTuFrameModal
          isOpen={showCreateFrame}
          mode="create"
          zIndex="z-90"
          initialItem={{
            ten: createInitialName || searchKeyword.trim(),
            don_vi_tinh: 'Cái',
            gia_nhap: 0,
          }}
          onClose={() => setShowCreateFrame(false)}
          onSaved={(createdItem, action) => {
            if (action === 'save_and_close' && createdItem) {
              setShowCreateFrame(false)
              const hasAttributes =
                (Array.isArray(createdItem.cac_dac_tinh) && createdItem.cac_dac_tinh.length > 0) ||
                (createdItem.bien_the && createdItem.bien_the.length > 0)
              if (hasAttributes) {
                handleSelectMasterItem(createdItem)
              } else {
                onSelect({
                  vatTuId: createdItem.id,
                  tenVatTu: createdItem.ten,
                  donViTinh: createdItem.don_vi_tinh,
                  donGia: createdItem.gia_nhap || 0,
                  tonKho: createdItem.ton_kho || 0,
                })
              }
            }
          }}
        />
      )}
    </>
  )
}
