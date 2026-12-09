'use client'

import React, { useState, useMemo, Fragment } from 'react'
import Link from 'next/link'
import {
  Boxes,
  Plus,
  Edit3,
  Trash2,
  Search,
  Sparkles,
  ChevronRight,
  ChevronDown,
  X,
  Layers,
  AlertTriangle,
  Tag,
  Eye,
} from 'lucide-react'
import {
  useInventoryQuery,
  useDeleteStockMutation,
} from '@/hooks/use-queries'
import { useConfirm } from '@/components/ui/ConfirmDialog'
import { useToast } from '@/components/ui/Toast'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { getCurrentUser } from '@/lib/bill-store'
import { formatVND } from '@/lib/format-utils'
import { VatTuDacTinhSelector } from '@/components/inventory/VatTuDacTinhSelector'
import { VatTuFrameModal } from '@/components/inventory/VatTuFrameModal'

export default function VatTuPage() {
  const { data: items = [], isLoading } = useInventoryQuery()
  const deleteStockMutation = useDeleteStockMutation()

  const { showToast } = useToast()
  const confirmDialog = useConfirm()

  const currentUser = getCurrentUser()
  const isKTV = currentUser?.vai_tro === 'ky_thuat_vien'

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState('')
  const [filterGroup, setFilterGroup] = useState('ALL')
  const [expandedItems, setExpandedItems] = useState<Record<string, boolean>>({})

  // Tester Selector Modal (Trải nghiệm người dùng gõ tên >> chọn đặc tính)
  const [showTesterModal, setShowTesterModal] = useState(false)

  // Frame Modal: Phần chính - Đặc tính - Đơn vị tính
  const [frameModal, setFrameModal] = useState<{
    isOpen: boolean
    mode: 'create' | 'edit'
    item?: any | null
  }>({
    isOpen: false,
    mode: 'create',
    item: null,
  })

  // Filtered List
  const filteredItems = useMemo(() => {
    let list = items
    if (filterGroup !== 'ALL') {
      list = list.filter((i: any) => (i.nhom_vat_tu || '').toLowerCase() === filterGroup.toLowerCase())
    }
    const q = searchQuery.toLowerCase().trim()
    if (!q) return list
    return list.filter((i: any) => {
      const matchParent =
        i.ten.toLowerCase().includes(q) ||
        (i.ma_vat_tu && i.ma_vat_tu.toLowerCase().includes(q)) ||
        (i.nhom_vat_tu && i.nhom_vat_tu.toLowerCase().includes(q))
      const matchVariant = i.bien_the?.some(
        (v: any) =>
          v.ten_bien_the.toLowerCase().includes(q) ||
          v.ma_sku.toLowerCase().includes(q) ||
          v.dac_tinh_tom_tat.toLowerCase().includes(q)
      )
      return matchParent || matchVariant
    })
  }, [items, filterGroup, searchQuery])

  // Count groups
  const groupsList = useMemo(() => {
    const set = new Set<string>()
    items.forEach((i: any) => {
      if (i.nhom_vat_tu) set.add(i.nhom_vat_tu)
    })
    return Array.from(set)
  }, [items])

  if (isLoading) {
    return <LoadingSpinner label="Đang tải danh mục vật tư & công cụ..." minHeight="min-h-[400px]" />
  }

  // Handle Delete Item
  const handleDeleteItem = async (item: any) => {
    const confirmed = await confirmDialog({
      title: 'Xóa vật tư?',
      subject: item.ten,
      description: 'sẽ được ẩn khỏi danh mục. Lịch sử nhập xuất kho trước đây vẫn được bảo lưu an toàn.',
      confirmLabel: 'Xóa vật tư',
    })

    if (!confirmed) return

    deleteStockMutation.mutate(item.id, {
      onSuccess: () => {
        showToast(`Đã xóa vật tư "${item.ten}" khỏi danh mục!`)
      },
      onError: (err: any) => showToast(err.message || 'Lỗi khi xóa vật tư', 'error'),
    })
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* 1. Page Header with Breadcrumb */}
      <div className="ts-card p-0 overflow-hidden border border-slate-200 dark:border-slate-800 shadow-2xs">
        <div className="ts-page-header">
          <div>
            <nav aria-label="Breadcrumb">
              <ol className="ts-breadcrumb">
                <li>
                  <Link href="/danh-muc">Danh mục</Link>
                </li>
                <li className="ts-breadcrumb__sep">
                  <ChevronRight />
                </li>
                <li aria-current="page">Vật Tư & Công Cụ</li>
              </ol>
            </nav>
            <h1 className="ts-page-header__title">
              Danh Mục Vật Tư & Công Cụ
            </h1>
            <p className="ts-page-header__meta">
              Quản lý danh mục vật tư mỹ phẩm, dụng cụ tiêu hao, cấu hình đặc tính động (Hiệu, Màu, Size, Hãng...) và đơn giá nhập kho salon.
            </p>
          </div>

          <div className="ts-page-header__actions flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowTesterModal(true)}
              className="ts-btn ts-btn--secondary"
              title="Thử gõ Dũa, Sơn móng tay... để trải nghiệm chọn đặc tính"
            >
              <Eye />
              <span>Thử Chọn Đặc Tính</span>
            </button>

            {!isKTV && (
              <button
                onClick={() => setFrameModal({ isOpen: true, mode: 'create', item: null })}
                className="ts-btn ts-btn--primary ts-btn--lg"
              >
                <Plus />
                <span>Tạo Vật Tư Mới</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 2. Search & Filter Bar */}
      <div className="ts-card border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]" />
            <input
              type="text"
              placeholder="Tìm theo tên vật tư, mã SKU, đặc tính (Hiệu, Màu, Hãng...)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="ts-input pl-9"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-[var(--ink-secondary)]">Nhóm:</span>
            <select
              value={filterGroup}
              onChange={(e) => setFilterGroup(e.target.value)}
              className="ts-input text-xs"
            >
              <option value="ALL">Tất cả nhóm ({items.length})</option>
              {groupsList.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="text-xs text-[var(--ink-muted)] font-medium self-end sm:self-auto">
          Hiển thị <strong>{filteredItems.length}</strong> vật tư
        </div>
      </div>

      {/* 4. Table Danh Mục Vật Tư */}
      <div className="ts-table-card border border-slate-200 dark:border-slate-800 shadow-2xs">
        <div className="ts-table-card__head">
          <div>
            <h2 className="ts-table-card__title">Bảng Danh Mục Vật Tư Tiêu Hao & Công Cụ</h2>
            <p className="ts-table-card__desc">
              Quản lý đặc tính gợi ý, định mức tồn an toàn và đơn giá vốn đầu vào
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="ts-table">
            <thead>
              <tr>
                <th className="w-10"></th>
                <th>Mã VT</th>
                <th>Tên Vật Tư & Đặc Tính</th>
                <th>Nhóm Phân Loại</th>
                <th>ĐVT</th>
                <th className="is-num">Tồn Hiện Tại</th>
                <th className="is-num">Tồn Tối Thiểu</th>
                <th className="is-num">Giá Nhập Cơ Sở</th>
                {!isKTV && <th className="text-center">Thao Tác</th>}
              </tr>
            </thead>
            <tbody>
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={9} className="ts-table__empty">
                    Không tìm thấy vật tư nào phù hợp.
                  </td>
                </tr>
              ) : (
                filteredItems.map((item: any) => {
                  const hasVariants = item.bien_the && item.bien_the.length > 0
                  const isExpanded = expandedItems[item.id]
                  const isLow = item.ton_kho < item.ton_toi_thieu
                  const dacTinhList = Array.isArray(item.cac_dac_tinh) ? item.cac_dac_tinh : []

                  return (
                    <Fragment key={item.id}>
                      <tr>
                        <td className="text-center">
                          {hasVariants ? (
                            <button
                              onClick={() =>
                                setExpandedItems({ ...expandedItems, [item.id]: !isExpanded })
                              }
                              className="ts-btn ts-btn--ghost ts-btn--sm ts-btn--icon"
                              title={isExpanded ? 'Thu gọn biến thể' : 'Mở rộng biến thể'}
                            >
                              {isExpanded ? (
                                <ChevronDown className="w-4 h-4 text-[var(--primary)]" />
                              ) : (
                                <ChevronRight className="w-4 h-4" />
                              )}
                            </button>
                          ) : null}
                        </td>
                        <td className="text-xs font-semibold text-[var(--ink-muted)]">
                          {item.ma_vat_tu || '—'}
                        </td>
                        <td>
                          <div className="space-y-1">
                            <div className="font-bold text-[var(--ink)] flex items-center gap-2">
                              <span>{item.ten}</span>
                              {hasVariants && (
                                <span className="ts-badge ts-badge--info text-[10px]">
                                  {item.bien_the.length} biến thể
                                </span>
                              )}
                            </div>

                            {/* CÁC ĐẶC TÍNH CỦA VẬT TƯ (VD: Hiệu: Hoàng Kim, Hồng Kim) */}
                            {dacTinhList.length > 0 && (
                              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                {dacTinhList.map((attr: any, aIdx: number) => {
                                  const name = attr.ten || attr.name || 'Đặc tính'
                                  const vals = attr.goi_y || attr.values || []
                                  return (
                                    <span
                                      key={aIdx}
                                      className="inline-flex items-center gap-1 text-[11px] font-medium bg-blue-50 text-blue-800 border border-blue-200 px-2 py-0.5 rounded-md"
                                    >
                                      <Tag className="w-3 h-3 text-blue-600" />
                                      <strong>{name}:</strong> {vals.join(', ') || 'Chưa có gợi ý'}
                                    </span>
                                  )
                                })}
                              </div>
                            )}
                          </div>
                        </td>
                        <td>
                          <span className="ts-badge ts-badge--neutral text-[11px]">
                            {item.nhom_vat_tu || 'Chung'}
                          </span>
                        </td>
                        <td className="text-[var(--ink-secondary)] font-medium">{item.don_vi_tinh}</td>
                        <td className="is-num font-bold">
                          <span>
                            {item.ton_kho} {item.don_vi_tinh}
                          </span>
                          {isLow && (
                            <div className="text-[11px] text-[var(--danger)] font-semibold">Tồn thấp</div>
                          )}
                        </td>
                        <td className="is-num is-muted">{item.ton_toi_thieu}</td>
                        <td className="is-num font-bold">
                          {formatVND(item.gia_nhap || 0)} đ
                        </td>
                        {!isKTV && (
                          <td className="text-center">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                onClick={() => setFrameModal({ isOpen: true, mode: 'edit', item })}
                                title="Chỉnh sửa vật tư, đặc tính & đơn vị tính"
                                className="ts-btn ts-btn--ghost ts-btn--sm"
                              >
                                <Edit3 />
                                <span>Sửa</span>
                              </button>
                              <button
                                onClick={() => handleDeleteItem(item)}
                                title="Xóa khỏi danh mục"
                                className="ts-btn ts-btn--danger ts-btn--sm"
                              >
                                <Trash2 />
                                <span>Xóa</span>
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>

                      {/* Sub-table: Variants if expanded */}
                      {hasVariants && isExpanded && (
                        <tr>
                          <td colSpan={9} className="p-3 pl-10 pr-4 bg-[var(--surface-subtle)]">
                            <div className="ts-card p-3 space-y-2 border border-slate-200 dark:border-slate-800">
                              <div className="text-xs font-bold text-[var(--ink)] border-b border-[var(--border)] pb-2 flex items-center justify-between">
                                <span>BIẾN THỂ ĐẶC TÍNH CỦA: {item.ten}</span>
                                <span className="ts-badge ts-badge--info">
                                  {item.bien_the.length} quy cách
                                </span>
                              </div>
                              <table className="ts-table w-full">
                                <thead>
                                  <tr>
                                    <th>Mã SKU</th>
                                    <th>Tên Biến Thể</th>
                                    <th>Đặc Tính Tóm Tắt</th>
                                    <th className="is-num">Giá Vốn</th>
                                    <th className="is-num">Giá Bán</th>
                                    <th className="is-num">Tồn Kho</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {item.bien_the.map((v: any) => (
                                    <tr key={v.id}>
                                      <td className="font-bold text-[var(--ink)]">{v.ma_sku}</td>
                                      <td>{v.ten_bien_the}</td>
                                      <td>
                                        <span className="ts-badge ts-badge--neutral text-[10px]">
                                          {v.dac_tinh_tom_tat}
                                        </span>
                                      </td>
                                      <td className="is-num">
                                        {formatVND(v.gia_nhap || 0)} đ
                                      </td>
                                      <td className="is-num font-bold text-[var(--success-text)]">
                                        {formatVND(v.gia_ban || 0)} đ
                                      </td>
                                      <td className="is-num font-bold">
                                        {v.ton_kho} {item.don_vi_tinh}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 5. Frame Modal: Phần chính - Đặc tính - Đơn vị tính (Chuẩn tham khảo Frame ERP) */}
      <VatTuFrameModal
        isOpen={frameModal.isOpen}
        mode={frameModal.mode}
        initialItem={frameModal.item}
        currentUserId={currentUser?.nhan_vien_id || 'nv-1'}
        onClose={() => setFrameModal({ isOpen: false, mode: 'create', item: null })}
        onSaved={(savedItem, action) => {
          if (action === 'save' && savedItem) {
            setFrameModal((prev) => ({
              ...prev,
              mode: 'edit',
              item: { ...(prev.item || {}), ...savedItem },
            }))
          }
        }}
      />

      {/* 7. Modal: Trải Nghiệm Thử Chọn Đặc Tính */}
      {showTesterModal && (
        <VatTuDacTinhSelector
          title="Trải Nghiệm Chọn Đặc Tính Vật Tư (Theo Yêu Cầu Sếp)"
          onClose={() => setShowTesterModal(false)}
          onSelect={(res) => {
            showToast(
              `Đã chọn: ${res.tenVatTu} | Giá: ${formatVND(res.donGia)}đ | Tồn: ${res.tonKho} ${res.donViTinh}${
                res.isNewVariant ? ' (Tổ hợp mới)' : ' (Đã có sẵn)'
              }`,
              'success'
            )
            setShowTesterModal(false)
          }}
        />
      )}
    </div>
  )
}
