'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useConfirm } from '@/components/ui/ConfirmDialog'
import { Award, Plus, Edit2, Trash2, ChevronRight, X } from 'lucide-react'
import { useCurrentUser } from '@/hooks/useCurrentUser'
import { useToast } from '@/components/ui/Toast'
import { formatVND } from '@/lib/format-utils'

export interface HangKhachHang {
  id: string
  ten: string
  nguong_doanh_so: number
  loai_uu_dai: 'giam_phantram' | 'giam_tien'
  gia_tri_uu_dai: number
  ai_chiu_uu_dai: 'tiem' | 'tho' | 'chia_doi'
  created_at?: string
}

const defaultTiers: HangKhachHang[] = [
  { id: 'tier-1', ten: 'Đồng', nguong_doanh_so: 0, loai_uu_dai: 'giam_phantram', gia_tri_uu_dai: 0, ai_chiu_uu_dai: 'tiem' },
  { id: 'tier-2', ten: 'Bạc', nguong_doanh_so: 5000000, loai_uu_dai: 'giam_phantram', gia_tri_uu_dai: 5, ai_chiu_uu_dai: 'tiem' },
  { id: 'tier-3', ten: 'Vàng', nguong_doanh_so: 15000000, loai_uu_dai: 'giam_phantram', gia_tri_uu_dai: 10, ai_chiu_uu_dai: 'tiem' },
  { id: 'tier-4', ten: 'Vàng VIP', nguong_doanh_so: 30000000, loai_uu_dai: 'giam_phantram', gia_tri_uu_dai: 15, ai_chiu_uu_dai: 'tiem' },
]

export default function CustomerTiersAdminPage() {
  const { user: currentUser, loading: userLoading } = useCurrentUser()
  const [tiers, setTiers] = useState<HangKhachHang[]>(defaultTiers)
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [editingTier, setEditingTier] = useState<HangKhachHang | null>(null)

  const [ten, setTen] = useState('')
  const [nguongDoanhSo, setNguongDoanhSo] = useState<number>(0)
  const [loaiUuDai, setLoaiUuDai] = useState<'giam_phantram' | 'giam_tien'>('giam_phantram')
  const [giaTriUuDai, setGiaTriUuDai] = useState<number>(0)

  const { showToast: pushToast } = useToast()
  const confirmDialog = useConfirm()
  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => pushToast(message, type)

  useEffect(() => {
    async function loadTiers() {
      try {
        const res = await fetch('/api/hang-khach-hang')
        if (res.ok) {
          const data = await res.json()
          if (Array.isArray(data) && data.length > 0) {
            setTiers(data as HangKhachHang[])
          }
        }
      } catch (err) {
        console.error('Failed to load tiers:', err)
      } finally {
        setLoading(false)
      }
    }
    loadTiers()
  }, [])

  const saveTiersState = (newTiers: HangKhachHang[]) => {
    setTiers(newTiers)
  }

  const handleOpenAddModal = () => {
    setEditingTier(null)
    setTen('')
    setNguongDoanhSo(0)
    setLoaiUuDai('giam_phantram')
    setGiaTriUuDai(0)
    setShowModal(true)
  }

  const handleOpenEditModal = (tier: HangKhachHang) => {
    setEditingTier(tier)
    setTen(tier.ten)
    setNguongDoanhSo(tier.nguong_doanh_so)
    setLoaiUuDai(tier.loai_uu_dai)
    setGiaTriUuDai(tier.gia_tri_uu_dai)
    setShowModal(true)
  }

  const handleSave = async () => {
    if (!ten.trim()) {
      showToast('Vui lòng nhập tên hạng!', 'error')
      return
    }

    const updatedItem: HangKhachHang = {
      id: editingTier ? editingTier.id : `tier-${Date.now()}`,
      ten: ten.trim(),
      nguong_doanh_so: nguongDoanhSo,
      loai_uu_dai: loaiUuDai,
      gia_tri_uu_dai: giaTriUuDai,
      ai_chiu_uu_dai: 'tiem',
    }

    let newList = [...tiers]
    if (editingTier) {
      newList = newList.map((t) => (t.id === editingTier.id ? updatedItem : t))
    } else {
      newList.push(updatedItem)
    }

    newList.sort((a, b) => a.nguong_doanh_so - b.nguong_doanh_so)
    saveTiersState(newList)

    try {
      await fetch('/api/hang-khach-hang', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedItem),
      })
    } catch (err) {
      console.error('Failed to save tier:', err)
    }

    setShowModal(false)
    showToast(`Đã lưu hạng khách hàng "${ten.trim()}" thành công!`)
  }

  const handleDelete = async (id: string) => {
    if (
      !(await confirmDialog({
        title: 'Xóa hạng khách hàng?',
        description: 'Khách đang ở hạng này sẽ được xếp lại theo các hạng còn lại.',
        confirmLabel: 'Xóa hạng',
      }))
    )
      return
    const newList = tiers.filter((t) => t.id !== id)
    saveTiersState(newList)
    try {
      await fetch(`/api/hang-khach-hang?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      })
    } catch (err) {
      console.error('Failed to delete tier:', err)
    }
    showToast('Đã xóa hạng thành công!')
  }

  if (userLoading || loading) {
    return (
      <div className="p-12 text-center text-xs font-semibold text-[var(--ink-muted)]">
        Đang tải cấu hình hạng khách hàng...
      </div>
    )
  }

  if (!currentUser || currentUser.vai_tro !== 'chu_tiem') {
    return (
      <div className="p-8 text-center max-w-md mx-auto my-12 ts-card space-y-2">
        <h2 className="text-base font-bold text-[var(--danger)]">Không Có Quyền Truy Cập</h2>
        <p className="text-xs text-[var(--ink-muted)]">
          Chỉ Chủ tiệm mới có quyền cấu hình tiêu chuẩn phân hạng khách hàng.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* 1. Header with Breadcrumb */}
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
                <li aria-current="page">Hạng Khách Hàng VIP</li>
              </ol>
            </nav>
            <h1 className="ts-page-header__title">
              Quản Lý Hạng Khách Hàng
            </h1>
            <p className="ts-page-header__meta">
              Cấu hình ngưỡng chi tiêu tích lũy và tỷ lệ ưu đãi tương ứng cho từng phân cấp khách hàng.
            </p>
          </div>

          <div className="ts-page-header__actions">
            <button
              onClick={handleOpenAddModal}
              className="ts-btn ts-btn--primary ts-btn--lg"
            >
              <Plus />
              <span>Thêm Hạng Mới</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. Grid of Tiers */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {tiers.map((t) => (
          <div key={t.id} className="ts-card border border-slate-200 dark:border-slate-800 shadow-2xs space-y-3 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between border-b border-[var(--border)] pb-2.5">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[var(--primary)]"></span>
                  <span className="font-bold text-base text-[var(--ink)]">{t.ten}</span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => handleOpenEditModal(t)}
                    className="ts-btn ts-btn--ghost ts-btn--sm ts-btn--icon"
                    title="Chỉnh sửa hạng"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleDelete(t.id)}
                    className="ts-btn ts-btn--danger ts-btn--sm ts-btn--icon"
                    title="Xóa hạng"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="space-y-2 pt-2 text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-[var(--ink-secondary)]">Ngưỡng chi tiêu:</span>
                  <span className="font-bold text-[var(--ink)] is-num">
                    {formatVND(t.nguong_doanh_so)} đ
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-[var(--ink-secondary)]">Ưu đãi giảm giá:</span>
                  <span className="ts-badge ts-badge--success font-bold text-xs">
                    {t.loai_uu_dai === 'giam_phantram'
                      ? `${t.gia_tri_uu_dai}%`
                      : `${formatVND(t.gia_tri_uu_dai)} đ`}
                  </span>
                </div>
              </div>
            </div>

            <div className="text-[11px] text-[var(--ink-muted)] pt-2 border-t border-[var(--border)]">
              Áp dụng tự động khi khách đạt ngưỡng tích lũy
            </div>
          </div>
        ))}
      </div>

      {/* 3. Add / Edit Modal */}
      {showModal && (
        <div className="ts-modal-backdrop">
          <div className="ts-modal-dialog p-6 max-w-md w-full space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <h3 className="text-base font-bold text-[var(--ink)]">
                {editingTier ? 'Chỉnh Sửa Hạng Khách Hàng' : 'Thêm Hạng Khách Hàng Mới'}
              </h3>
              <button
                onClick={() => setShowModal(false)}
                className="ts-btn ts-btn--ghost ts-btn--sm ts-btn--icon"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4">
              <div className="ts-field">
                <label className="ts-field__label">
                  Tên Hạng <span className="text-[var(--danger)]">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Ví dụ: Vàng VIP"
                  value={ten}
                  onChange={(e) => setTen(e.target.value)}
                  className="ts-input"
                  autoFocus
                />
              </div>

              <div className="ts-field">
                <label className="ts-field__label">Ngưỡng Doanh Số Tích Lũy (VND)</label>
                <input
                  type="number"
                  placeholder="Ví dụ: 15000000"
                  value={nguongDoanhSo || ''}
                  onChange={(e) => setNguongDoanhSo(Number(e.target.value))}
                  className="ts-input ts-num font-bold"
                />
              </div>

              <div className="ts-field">
                <label className="ts-field__label">Loại Ưu Đãi Giảm Giá</label>
                <select
                  value={loaiUuDai}
                  onChange={(e) =>
                    setLoaiUuDai((e.target as HTMLSelectElement).value as 'giam_phantram' | 'giam_tien')
                  }
                  className="ts-input"
                >
                  <option value="giam_phantram">Giảm theo % tổng hóa đơn</option>
                  <option value="giam_tien">Giảm số tiền cố định (VND)</option>
                </select>
              </div>

              <div className="ts-field">
                <label className="ts-field__label">Giá Trị Ưu Đãi (% hoặc VND)</label>
                <input
                  type="number"
                  placeholder="Ví dụ: 10"
                  value={giaTriUuDai || ''}
                  onChange={(e) => setGiaTriUuDai(Number(e.target.value))}
                  className="ts-input ts-num font-bold"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border)]">
              <button
                onClick={() => setShowModal(false)}
                className="ts-btn ts-btn--ghost"
              >
                Hủy
              </button>
              <button
                onClick={handleSave}
                className="ts-btn ts-btn--primary"
              >
                Lưu Hạng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
