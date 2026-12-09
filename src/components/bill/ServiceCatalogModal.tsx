'use client'

import React, { useState, useMemo, useEffect } from 'react'
import {
  Search,
  ArrowLeft,
  Check,
  Sparkles,
  ChevronRight,
  Plus,
  X,
  Tag,
} from 'lucide-react'
import { DichVu, NhomDichVu } from '@/lib/bill-store'
import { formatVND, parseVND } from '@/lib/format-utils'
import { useServiceTagsQuery } from '@/hooks/use-queries'

export interface SelectedCatalogItem {
  service: DichVu
  quantity: number
}

export interface ServiceCatalogModalProps {
  isOpen: boolean
  onClose: () => void
  targetStaffName?: string
  serviceCatalog: DichVu[]
  serviceGroups?: NhomDichVu[]
  onConfirm: (items: SelectedCatalogItem[]) => void
}

export function ServiceCatalogModal({
  isOpen,
  onClose,
  targetStaffName = 'Thợ',
  serviceCatalog,
  serviceGroups = [],
  onConfirm,
}: ServiceCatalogModalProps) {
  const [catalogSearchQuery, setCatalogSearchQuery] = useState('')
  const [selectedCatalogItems, setSelectedCatalogItems] = useState<Record<string, number>>({})
  const [selectedFilter, setSelectedFilter] = useState<string>('ALL')

  // Danh sách dịch vụ tạo mới tạm thời (chỉ tồn tại trong modal cho đơn này, không lưu vào DB danh mục)
  const [tempServices, setTempServices] = useState<DichVu[]>([])

  // Modal con: Form Tạo mới tạm thời
  const [showTempModal, setShowTempModal] = useState(false)
  const [tempName, setTempName] = useState('')
  const [tempPrice, setTempPrice] = useState<number>(0)
  const [tempCommission, setTempCommission] = useState<number>(0)
  const [tempIsProduct, setTempIsProduct] = useState(false)

  // Reset state khi mở modal
  useEffect(() => {
    if (isOpen) {
      setCatalogSearchQuery('')
      setSelectedCatalogItems({})
      setSelectedFilter('ALL')
      setTempServices([])
      setShowTempModal(false)
      setTempIsProduct(false)
    }
  }, [isOpen])

  const { data: serverTags = [] } = useServiceTagsQuery()

  // Toàn bộ dịch vụ hiển thị (bao gồm cả dịch vụ tạm thời tạo mới)
  const allServices = useMemo(() => {
    return [...tempServices, ...serviceCatalog]
  }, [tempServices, serviceCatalog])

  // Danh sách toàn bộ Tags (từ database và các tag hiện có trên dịch vụ)
  const displayTags = useMemo(() => {
    const set = new Set<string>()
    serverTags.forEach((t) => {
      if (t.name && t.name.trim()) set.add(t.name.trim())
    })
    allServices.forEach((s) => {
      if (!s.da_xoa && s.tags) {
        s.tags.forEach((t) => {
          if (t && t.trim()) set.add(t.trim())
        })
      }
    })
    return Array.from(set)
  }, [serverTags, allServices])

  // Lọc danh sách dịch vụ CHỈ THEO TAGS và từ khóa tìm kiếm (KHÔNG HIỆN DANH MỤC)
  const filteredServices = useMemo(() => {
    const q = catalogSearchQuery.trim().toLowerCase()
    return allServices.filter((s) => {
      if (s.da_xoa) return false

      // Lọc theo tag được bấm chọn (bỏ hoàn toàn lọc theo nhóm danh mục)
      if (selectedFilter !== 'ALL') {
        const itemTags = s.tags || []
        const matchTag = itemTags.some((t) => t.toLowerCase() === selectedFilter.toLowerCase())
        if (!matchTag) return false
      }

      if (!q) return true
      const matchName = s.ten_dich_vu.toLowerCase().includes(q)
      const matchTag = (s.tags || []).some((t) => t.toLowerCase().includes(q))
      return matchName || matchTag
    })
  }, [allServices, catalogSearchQuery, selectedFilter])

  // Kiểm tra xem từ khóa tìm kiếm có khớp chính xác với món nào không
  const hasExactMatch = useMemo(() => {
    const q = catalogSearchQuery.trim().toLowerCase()
    if (!q) return true
    return allServices.some((s) => !s.da_xoa && s.ten_dich_vu.trim().toLowerCase() === q)
  }, [allServices, catalogSearchQuery])

  // Tăng / giảm số lượng dịch vụ
  const handleUpdateQty = (serviceId: string, delta: number) => {
    setSelectedCatalogItems((prev) => {
      const current = prev[serviceId] || 0
      const next = Math.max(0, current + delta)
      if (next === 0) {
        const copy = { ...prev }
        delete copy[serviceId]
        return copy
      }
      return { ...prev, [serviceId]: next }
    })
  }

  // Tổng số lượng đã chọn
  const totalSelectedQty = useMemo(() => {
    return Object.values(selectedCatalogItems).reduce((sum, qty) => sum + qty, 0)
  }, [selectedCatalogItems])

  // Tổng tiền tạm tính
  const totalSelectedAmount = useMemo(() => {
    return Object.entries(selectedCatalogItems).reduce((sum, [serviceId, qty]) => {
      const service = allServices.find((s) => s.id === serviceId)
      return sum + (service ? service.gia_niem_yet * qty : 0)
    }, 0)
  }, [selectedCatalogItems, allServices])

  // Mở form tạo mới tạm thời
  const handleOpenTempModal = () => {
    setTempName(catalogSearchQuery.trim())
    setTempPrice(100000)
    setTempCommission(0)
    setTempIsProduct(selectedFilter === 'san_pham')
    setShowTempModal(true)
  }

  // Xác nhận tạo dịch vụ tạm thời
  const handleSaveTempService = () => {
    if (!tempName.trim()) return
    const newTemp: DichVu = {
      id: `temp-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      ten_dich_vu: tempName.trim(),
      gia_niem_yet: Math.max(0, Math.round(Number(tempPrice || 0))),
      ty_le_hh: Number(tempCommission || 0),
      thoi_luong_phut: 45,
      nhom_dich_vu_id: tempIsProduct ? 'nhom-san-pham' : 'nhom-khac',
      da_xoa: false,
      tags: tempIsProduct ? ['Sản phẩm'] : [],
    }
    // Đưa vào danh sách tạm thời
    setTempServices((prev) => [newTemp, ...prev])
    // Tự động tick chọn dịch vụ này với số lượng 1
    setSelectedCatalogItems((prev) => ({ ...prev, [newTemp.id]: 1 }))
    // Đóng form tạo tạm và xóa từ khóa để người dùng thấy ngay dịch vụ trong danh sách
    setShowTempModal(false)
    setCatalogSearchQuery('')
  }

  // Xác nhận giỏ dịch vụ
  const handleConfirmSelection = () => {
    const result: SelectedCatalogItem[] = []
    Object.entries(selectedCatalogItems).forEach(([serviceId, qty]) => {
      const service = allServices.find((s) => s.id === serviceId)
      if (service && qty > 0) {
        result.push({ service, quantity: qty })
      }
    })
    onConfirm(result)
    // Reset state
    setSelectedCatalogItems({})
    setCatalogSearchQuery('')
    setTempServices([])
    onClose()
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-[9999] bg-slate-900/60 backdrop-blur-xs flex flex-col md:items-center md:justify-center p-0 md:p-6 animate-in fade-in duration-200">
      {/* Click outside to close (Desktop only) */}
      <div className="absolute inset-0 hidden md:block" onClick={onClose} />

      <div className="bg-white dark:bg-slate-900 flex flex-col w-full h-full md:max-w-5xl md:h-[85vh] md:rounded-2xl md:border md:border-slate-200 dark:md:border-slate-800 md:shadow-2xl overflow-hidden relative animate-in zoom-in-95 duration-200 z-10 font-sans">
        {/* Header & Search */}
        <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2.5 sm:gap-3 bg-white dark:bg-slate-900 shrink-0 z-10">
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors cursor-pointer"
            title="Đóng"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <div className="flex-1 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              placeholder="Tìm theo tên dịch vụ..."
              value={catalogSearchQuery}
              onChange={(e) => setCatalogSearchQuery(e.target.value)}
              className="w-full pl-10 pr-8 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-500 focus:bg-white dark:focus:bg-slate-900 transition-colors"
            />
            {catalogSearchQuery && (
              <button
                type="button"
                onClick={() => setCatalogSearchQuery('')}
                className="absolute right-2.5 top-2.5 text-xs text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                ✕
              </button>
            )}
          </div>

          {/* Nút Tạo mới tạm thời trên Header */}
          <button
            type="button"
            onClick={handleOpenTempModal}
            className="flex items-center gap-1.5 px-3 py-2 bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/60 dark:hover:bg-blue-900/60 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800 rounded-xl text-xs font-semibold shrink-0 cursor-pointer transition-colors shadow-2xs"
            title="Tạo dịch vụ tạm thời cho đơn này"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span className="hidden sm:inline">Tạo mới tạm thời</span>
            <span className="sm:hidden">Tạo mới</span>
          </button>

          {/* Badge Thợ đang được gán */}
          <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-1.5 rounded-xl shrink-0">
            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium hidden sm:inline">Thợ:</span>
            <strong className="text-xs font-bold text-blue-600 dark:text-blue-400">
              {targetStaffName}
            </strong>
          </div>
        </div>

        {/* Tag Filter Bar (CHỈ LỌC THEO TAGS, KHÔNG HIỆN DANH MỤC NHÓM) */}
        <div className="px-3.5 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/80 flex items-center gap-1.5 overflow-x-auto scrollbar-none shrink-0 z-10">
          <button
            type="button"
            onClick={() => setSelectedFilter('ALL')}
            className={`px-3 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 border ${
              selectedFilter === 'ALL'
                ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
            }`}
          >
            Tất cả
          </button>

          {/* Danh sách toàn bộ các Tags (Bấm để lọc theo tag) */}
          {displayTags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => setSelectedFilter(selectedFilter === tag ? 'ALL' : tag)}
              className={`px-3 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 border flex items-center gap-1.5 ${
                selectedFilter === tag
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
                  : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-indigo-50 hover:border-indigo-300 dark:hover:bg-slate-700'
              }`}
            >
              <Tag className={`w-3 h-3 ${selectedFilter === tag ? 'text-white' : 'text-indigo-500'}`} />
              <span>#{tag}</span>
            </button>
          ))}
        </div>

        {/* Banner gợi ý Tạo mới tạm thời khi gõ từ khóa chưa có trong catalog */}
        {catalogSearchQuery.trim() && !hasExactMatch && (
          <div className="px-4 py-2.5 bg-blue-50/70 dark:bg-blue-950/40 border-b border-blue-100 dark:border-blue-900/60 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 truncate">
              <Tag className="w-3.5 h-3.5 text-blue-500 shrink-0" />
              <span>Chưa có dịch vụ <strong>“{catalogSearchQuery.trim()}”</strong>?</span>
            </div>
            <button
              type="button"
              onClick={handleOpenTempModal}
              className="text-xs font-bold text-blue-600 hover:text-blue-700 dark:text-blue-400 hover:underline flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tạo mới tạm thời ngay</span>
            </button>
          </div>
        )}

        {/* Grid Service List - Bố cục 3 x 4 trên Mobile theo yêu cầu của Sếp */}
        <div className="flex-1 min-h-0 overflow-y-auto p-2.5 sm:p-4 bg-slate-50/60 dark:bg-slate-950/40">
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2 sm:gap-2.5">
            {filteredServices.map((service) => {
              const quantity = selectedCatalogItems[service.id] || 0
              const isSelected = quantity > 0
              const isTemp = service.id.startsWith('temp-')
              return (
                <div
                  key={service.id}
                  className={`bg-white dark:bg-slate-900 rounded-xl overflow-hidden border p-1.5 sm:p-2 flex flex-col justify-between transition-all relative ${
                    isSelected
                      ? 'border-blue-500 ring-1 ring-blue-500/30 bg-blue-50/15 dark:bg-blue-950/20 shadow-xs'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-700'
                  }`}
                >
                  {/* Photo Area / Count Selector */}
                  <div className="aspect-square w-full rounded-md sm:rounded-lg bg-slate-100 dark:bg-slate-800/80 overflow-hidden relative mb-1.5 flex items-center justify-center">
                    <div className="absolute inset-0 bg-gradient-to-br from-blue-50/50 via-slate-50/20 to-indigo-50/30 dark:from-slate-800/40 dark:to-slate-800/20 flex items-center justify-center">
                      <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 opacity-30 text-blue-500" />
                    </div>

                    {isTemp && (
                      <div className="absolute top-0.5 left-0.5 bg-amber-500 text-white text-[8px] font-bold px-1 py-0.5 rounded shadow-2xs z-10 uppercase tracking-tight">
                        Tạm
                      </div>
                    )}

                    {isSelected && (
                      <div className="absolute top-0.5 right-0.5 bg-blue-600 text-white p-0.5 rounded shadow-xs z-10">
                        <Check className="w-3 h-3 text-white stroke-[3]" />
                      </div>
                    )}

                    {isSelected ? (
                      <div className="absolute inset-x-0.5 bottom-0.5 bg-white dark:bg-slate-900 rounded-md border border-blue-200 dark:border-blue-800 flex items-center justify-between overflow-hidden shadow-xs h-6 sm:h-7 z-20">
                        <button
                          type="button"
                          onClick={() => handleUpdateQty(service.id, -1)}
                          className="w-6 sm:w-7 h-full flex items-center justify-center text-blue-600 dark:text-blue-400 font-bold text-xs hover:bg-blue-50 dark:hover:bg-blue-950/40 active:bg-blue-100 cursor-pointer"
                        >
                          -
                        </button>
                        <span className="font-mono font-bold text-[10px] sm:text-xs text-blue-600 dark:text-blue-400">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleUpdateQty(service.id, 1)}
                          className="w-6 sm:w-7 h-full flex items-center justify-center text-blue-600 dark:text-blue-400 font-bold text-xs hover:bg-blue-50 dark:hover:bg-blue-950/40 active:bg-blue-100 cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleUpdateQty(service.id, 1)}
                        className="absolute inset-0 w-full h-full cursor-pointer z-10"
                        title="Bấm để chọn món"
                      />
                    )}
                  </div>

                  {/* Service Info */}
                  <div className="space-y-0.5 text-left flex-1 flex flex-col justify-between">
                    <div>
                      {/* Tag Badge */}
                      {service.tags && service.tags.length > 0 ? (
                        <span className="text-[9px] font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 px-1 py-0.2 rounded border border-amber-200 dark:border-amber-800 line-clamp-1 w-fit mb-0.5 block">
                          #{service.tags[0]}
                        </span>
                      ) : (service.nhom_dich_vu_id === 'nhom-san-pham' || service.nhom_dich_vu_id?.includes('san-pham')) ? (
                        <span className="text-[9px] font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 px-1 py-0.2 rounded border border-amber-200 dark:border-amber-800 line-clamp-1 w-fit mb-0.5 block">
                          #Sản phẩm
                        </span>
                      ) : null}
                      <h4 className="text-[10px] sm:text-xs font-semibold text-slate-800 dark:text-slate-100 leading-tight line-clamp-2 h-7 sm:h-8">
                        {service.ten_dich_vu}
                      </h4>
                    </div>
                    <p className="text-[10px] sm:text-xs font-bold text-blue-600 dark:text-blue-400 font-mono">
                      {service.gia_niem_yet.toLocaleString('vi-VN')} đ
                    </p>
                  </div>
                </div>
              )
            })}
          </div>

          {filteredServices.length === 0 && (
            <div className="py-16 text-center space-y-3">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Không tìm thấy dịch vụ nào phù hợp với từ khóa “{catalogSearchQuery}”.
              </p>
              <button
                type="button"
                onClick={handleOpenTempModal}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-md cursor-pointer transition-all active:scale-98"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>Tạo mới tạm thời: “{catalogSearchQuery.trim() || 'Dịch vụ mới'}”</span>
              </button>
            </div>
          )}
        </div>

        {/* Bottom Bar Confirm - Tone Luxury Slate */}
        <div className="bg-slate-900 border-t border-slate-800 text-white px-4 py-3 md:py-3.5 flex items-center justify-between shadow-2xl md:rounded-b-2xl shrink-0 sticky bottom-0 z-20 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))]">
          <div className="flex flex-col text-left">
            <span className="text-[10px] text-slate-400 uppercase tracking-wider font-bold">
              Giỏ dịch vụ
            </span>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="text-xs md:text-sm font-semibold text-slate-200">Đã chọn:</span>
              <span className="bg-blue-600 text-white rounded-full text-[10px] md:text-xs font-bold px-2 py-0.5 min-w-[20px] text-center shadow-xs font-mono">
                {totalSelectedQty}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleConfirmSelection}
            disabled={totalSelectedQty === 0}
            className={`flex items-center gap-1.5 text-xs sm:text-sm md:text-sm font-bold py-2.5 px-5 rounded-xl transition-all cursor-pointer ${
              totalSelectedQty > 0
                ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-md active:scale-98'
                : 'bg-slate-800 text-slate-500 opacity-60 cursor-not-allowed'
            }`}
          >
            <span>ĐỒNG Ý CHỌN ({totalSelectedAmount.toLocaleString('vi-VN')} đ)</span>
            <ChevronRight className="w-4 h-4 md:w-5 md:h-5" />
          </button>
        </div>
      </div>

      {/* Modal Con: Form Tạo Dịch Vụ Mới Tạm Thời (Chỉ dùng cho đơn này) */}
      {showTempModal && (
        <div className="fixed inset-0 z-[10000] bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl p-6 max-w-md w-full space-y-4 animate-in zoom-in-95 duration-150 font-sans">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Tạo Dịch Vụ Tạm Thời
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Chỉ dùng cho đơn hàng này, không lưu vào danh mục gốc.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowTempModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3.5 pt-1">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Tên Dịch Vụ <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="VD: Làm móng thiết kế riêng, Dịch vụ đặc biệt..."
                  value={tempName}
                  onChange={(e) => setTempName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500 focus:bg-white dark:focus:bg-slate-900"
                  autoFocus
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Giá Niêm Yết (VND)
                  </label>
                  <input
                    type="text"
                    placeholder="300.000"
                    value={formatVND(tempPrice)}
                    onChange={(e) => setTempPrice(parseVND(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500 focus:bg-white dark:focus:bg-slate-900 font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Tỷ Lệ Hoa Hồng (0–1)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="1"
                    value={tempCommission}
                    onChange={(e) => setTempCommission(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500 focus:bg-white dark:focus:bg-slate-900 font-mono"
                  />
                </div>
              </div>

              {/* Phân loại Sản phẩm */}
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={tempIsProduct}
                  onChange={(e) => setTempIsProduct(e.target.checked)}
                  className="rounded text-amber-600 focus:ring-amber-500 w-4 h-4 cursor-pointer"
                />
                <span>Là sản phẩm bán lẻ (Gắn tag #Sản phẩm)</span>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShowTempModal(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleSaveTempService}
                disabled={!tempName.trim()}
                className="px-4 py-2 text-xs font-bold bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl shadow-xs cursor-pointer transition-colors"
              >
                + Thêm Vào Sổ Bán Hàng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
