'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useConfirm } from '@/components/ui/ConfirmDialog'
import { useToast } from '@/components/ui/Toast'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import {
  useNhomDichVuQuery,
  useSaveNhomDichVuMutation,
  useDeleteNhomDichVuMutation,
  useServicesQuery,
} from '@/hooks/use-queries'
import {
  Boxes,
  Plus,
  Edit3,
  Trash2,
  Sparkles,
  ChevronRight,
  FolderKanban,
} from 'lucide-react'

interface NhomDichVuItem {
  id: string
  ten_nhom: string
  thu_tu: number
  da_xoa: boolean
  so_luong_dich_vu?: number
}

export default function NhomDichVuPage() {
  const { data: groups, isLoading } = useNhomDichVuQuery()
  const { data: servicesData } = useServicesQuery()
  const saveMutation = useSaveNhomDichVuMutation()
  const deleteMutation = useDeleteNhomDichVuMutation()

  const { showToast } = useToast()
  const confirmDialog = useConfirm()

  // Modal Add state
  const [showAddModal, setShowAddModal] = useState(false)
  const [newGroupName, setNewGroupName] = useState('')
  const [newGroupOrder, setNewGroupOrder] = useState<number>(1)

  // Modal Edit state
  const [editingGroup, setEditingGroup] = useState<NhomDichVuItem | null>(null)

  if (isLoading) {
    return <LoadingSpinner label="Đang tải danh mục loại dịch vụ..." minHeight="min-h-[400px]" />
  }

  const activeGroups = (groups || []).filter((g) => !g.da_xoa)
  const services = servicesData?.services || []

  // Add Group Handler
  const handleAddGroup = async () => {
    if (!newGroupName.trim()) {
      showToast('Sếp vui lòng nhập tên loại dịch vụ!', 'error')
      return
    }

    try {
      await saveMutation.mutateAsync({
        ten_nhom: newGroupName.trim(),
        thu_tu: Number(newGroupOrder || activeGroups.length + 1),
      })
      showToast(`Đã thêm loại dịch vụ "${newGroupName.trim()}" thành công!`)
      setNewGroupName('')
      setShowAddModal(false)
    } catch (err: any) {
      showToast(err.message || 'Không thể lưu loại dịch vụ lên CSDL', 'error')
    }
  }

  // Update Group Handler
  const handleUpdateGroup = async () => {
    if (!editingGroup || !editingGroup.ten_nhom.trim()) {
      showToast('Sếp vui lòng nhập tên loại dịch vụ!', 'error')
      return
    }

    try {
      await saveMutation.mutateAsync({
        id: editingGroup.id,
        ten_nhom: editingGroup.ten_nhom.trim(),
        thu_tu: Number(editingGroup.thu_tu || 0),
      })
      showToast(`Đã cập nhật loại dịch vụ "${editingGroup.ten_nhom.trim()}" thành công!`)
      setEditingGroup(null)
    } catch (err: any) {
      showToast(err.message || 'Không thể cập nhật loại dịch vụ', 'error')
    }
  }

  // Delete Group Handler
  const handleDeleteGroup = async (group: NhomDichVuItem) => {
    const countInGroup = services.filter((s) => !s.da_xoa && s.nhom_dich_vu_id === group.id).length
    if (countInGroup > 0) {
      showToast(
        `Không thể xóa loại "${group.ten_nhom}" vì đang chứa ${countInGroup} dịch vụ! Vui lòng chuyển dịch vụ sang nhóm khác trước.`,
        'error'
      )
      return
    }

    if (
      await confirmDialog({
        title: 'Xóa loại dịch vụ?',
        subject: group.ten_nhom,
        description: 'sẽ được ẩn khỏi danh mục. Các bill cũ vẫn bảo lưu dữ liệu an toàn.',
        confirmLabel: 'Xóa loại',
      })
    ) {
      try {
        await deleteMutation.mutateAsync(group.id)
        showToast(`Đã xóa loại dịch vụ "${group.ten_nhom}" thành công!`)
      } catch (err: any) {
        showToast(err.message || 'Không thể xóa loại dịch vụ', 'error')
      }
    }
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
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
                <li aria-current="page">Loại Dịch Vụ</li>
              </ol>
            </nav>
            <h1 className="ts-page-header__title">
              Danh Mục Loại Dịch Vụ
            </h1>
            <p className="ts-page-header__meta">
              Quản lý các phân loại dịch vụ, thứ tự sắp xếp và lưu trữ độc lập trong CSDL SQLite.
            </p>
          </div>

          <div className="ts-page-header__actions">
            <button
              onClick={() => {
                setNewGroupName('')
                setNewGroupOrder(activeGroups.length + 1)
                setShowAddModal(true)
              }}
              disabled={saveMutation.isPending}
              className="ts-btn ts-btn--primary ts-btn--lg"
            >
              <Plus />
              <span>Thêm Loại Dịch Vụ</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. Group Table Card */}
      <div className="ts-table-card border border-slate-200 dark:border-slate-800 shadow-2xs">
        <div className="ts-table-card__head">
          <div>
            <h2 className="ts-table-card__title">Danh Sách Phân Loại Dịch Vụ</h2>
            <p className="ts-table-card__desc">
              Sắp xếp thứ tự hiển thị và quản lý các phân loại nghiệp vụ trong salon (không gắn cứng với danh mục dịch vụ)
            </p>
          </div>
          <div>
            <Link href="/danh-muc/dich-vu" className="ts-link">
              <span>Xem danh mục dịch vụ</span>
              <ChevronRight />
            </Link>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="ts-table">
            <thead>
              <tr>
                <th className="w-20 text-center">Thứ Tự</th>
                <th>Tên Loại Dịch Vụ</th>
                <th>Mã Phân Loại</th>
                <th className="text-center">Thao Tác</th>
              </tr>
            </thead>
            <tbody>
              {activeGroups.map((g, idx) => {
                return (
                  <tr key={g.id}>
                    <td className="text-center font-bold text-[var(--ink-muted)] is-num">
                      #{g.thu_tu || idx + 1}
                    </td>
                    <td>
                      <div className="font-bold text-[var(--ink)]">
                        {g.ten_nhom}
                      </div>
                    </td>
                    <td className="text-xs text-[var(--ink-muted)]">
                      {g.id}
                    </td>
                    <td className="text-center">
                      <div className="inline-flex items-center gap-2">
                        <button
                          onClick={() => setEditingGroup({ ...g })}
                          className="ts-btn ts-btn--ghost ts-btn--sm"
                          title="Sửa tên và thứ tự"
                        >
                          <Edit3 />
                          <span>Sửa</span>
                        </button>
                        <button
                          onClick={() => handleDeleteGroup(g)}
                          disabled={deleteMutation.isPending}
                          className="ts-btn ts-btn--danger ts-btn--sm"
                          title="Xóa loại dịch vụ"
                        >
                          <Trash2 />
                          <span>Xóa</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}

              {activeGroups.length === 0 && (
                <tr>
                  <td colSpan={5} className="ts-table__empty">
                    Chưa có loại dịch vụ nào trong CSDL. Bấm nút &quot;Thêm Loại Dịch Vụ&quot; ở trên để khởi tạo.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. Modal Add Group */}
      {showAddModal && (
        <div className="ts-modal-backdrop">
          <div className="ts-modal-dialog p-6 max-w-md w-full space-y-4">
            <h3 className="text-base font-bold text-[var(--ink)]">Thêm Loại Dịch Vụ Mới</h3>

            <div className="space-y-4">
              <div className="ts-field">
                <label className="ts-field__label">
                  Tên Loại Dịch Vụ <span className="text-[var(--danger)]">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Ví dụ: Nail chân, Nail tay, Lash, Spa"
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                  className="ts-input"
                  autoFocus
                />
              </div>

              <div className="ts-field">
                <label className="ts-field__label">Thứ Tự Hiển Thị</label>
                <input
                  type="number"
                  min={1}
                  value={newGroupOrder}
                  onChange={(e) => setNewGroupOrder(Number(e.target.value))}
                  className="ts-input ts-num"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border)]">
              <button
                onClick={() => setShowAddModal(false)}
                disabled={saveMutation.isPending}
                className="ts-btn ts-btn--ghost"
              >
                Hủy
              </button>
              <button
                onClick={handleAddGroup}
                disabled={saveMutation.isPending}
                className="ts-btn ts-btn--primary"
              >
                {saveMutation.isPending ? 'Đang lưu…' : 'Lưu Loại Dịch Vụ'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. Modal Edit Group */}
      {editingGroup && (
        <div className="ts-modal-backdrop">
          <div className="ts-modal-dialog p-6 max-w-md w-full space-y-4">
            <h3 className="text-base font-bold text-[var(--ink)]">Sửa Loại Dịch Vụ</h3>

            <div className="space-y-4">
              <div className="ts-field">
                <label className="ts-field__label">
                  Tên Loại Dịch Vụ <span className="text-[var(--danger)]">*</span>
                </label>
                <input
                  type="text"
                  value={editingGroup.ten_nhom}
                  onChange={(e) => setEditingGroup({ ...editingGroup, ten_nhom: e.target.value })}
                  className="ts-input"
                  autoFocus
                />
              </div>

              <div className="ts-field">
                <label className="ts-field__label">Thứ Tự Hiển Thị</label>
                <input
                  type="number"
                  min={1}
                  value={editingGroup.thu_tu}
                  onChange={(e) => setEditingGroup({ ...editingGroup, thu_tu: Number(e.target.value) })}
                  className="ts-input ts-num"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border)]">
              <button
                onClick={() => setEditingGroup(null)}
                disabled={saveMutation.isPending}
                className="ts-btn ts-btn--ghost"
              >
                Hủy
              </button>
              <button
                onClick={handleUpdateGroup}
                disabled={saveMutation.isPending}
                className="ts-btn ts-btn--primary"
              >
                {saveMutation.isPending ? 'Đang cập nhật…' : 'Cập Nhật Loại Dịch Vụ'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
