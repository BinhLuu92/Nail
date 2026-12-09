'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import {
  Award,
  Plus,
  Edit3,
  Trash2,
  CheckCircle2,
  Sparkles,
  ArrowLeft,
  Users,
  Clock,
  ShieldCheck,
  TrendingUp,
  Percent,
  Check,
  X,
  AlertCircle
} from 'lucide-react'
import { formatVND, parseVND } from '@/lib/format-utils'
import { CapBacNhanVien } from '@/lib/bill-store'
import { useCapBacQuery, useSaveCapBacMutation, useStaffQuery } from '@/hooks/use-queries'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { useToast } from '@/components/ui/Toast'
import { useConfirm } from '@/components/ui/ConfirmDialog'

export default function CapBacPage() {
  const { data: capBacList = [], isLoading } = useCapBacQuery()
  const { data: staffList = [] } = useStaffQuery()
  const saveCapBacMutation = useSaveCapBacMutation()

  const [showModal, setShowModal] = useState(false)
  const [editingItem, setEditingItem] = useState<CapBacNhanVien | null>(null)

  // Form states
  const [tenCapBac, setTenCapBac] = useState('')
  const [maCapBac, setMaCapBac] = useState('')
  const [luongTheoGio, setLuongTheoGio] = useState<number>(35000)
  const [tyLeHh, setTyLeHh] = useState<number>(0.4)
  const [moTa, setMoTa] = useState('')
  const [thuTu, setThuTu] = useState<number>(1)

  const { showToast: pushToast } = useToast()
  const confirmDialog = useConfirm()
  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => pushToast(message, type)

  if (isLoading) {
    return <LoadingSpinner label="Đang tải danh mục cấp bậc nhân sự..." minHeight="min-h-[400px]" />
  }

  const handleOpenAdd = () => {
    setEditingItem(null)
    setTenCapBac('')
    setMaCapBac('')
    setLuongTheoGio(35000)
    setTyLeHh(0.4)
    setMoTa('')
    setThuTu(capBacList.length + 1)
    setShowModal(true)
  }

  const handleOpenEdit = (item: CapBacNhanVien) => {
    setEditingItem(item)
    setTenCapBac(item.ten_cap_bac)
    setMaCapBac(item.ma_cap_bac)
    setLuongTheoGio(item.luong_theo_gio || 0)
    setTyLeHh(item.ty_le_hoa_hong ?? 0.4)
    setMoTa(item.mo_ta || '')
    setThuTu(item.thu_tu ?? 1)
    setShowModal(true)
  }

  const handleSave = async () => {
    if (!tenCapBac.trim()) {
      showToast('Sếp vui lòng nhập Tên cấp bậc!', 'error')
      return
    }

    const maClean = (maCapBac.trim() || tenCapBac.trim().toUpperCase().replace(/\s+/g, '_')).replace(/[^a-zA-Z0-9_-]/g, '')

    if (editingItem) {
      const updatedItem: CapBacNhanVien = {
        ...editingItem,
        ten_cap_bac: tenCapBac.trim(),
        ma_cap_bac: maClean,
        luong_theo_gio: Math.round(luongTheoGio),
        ty_le_hoa_hong: Number(tyLeHh),
        mo_ta: moTa.trim() || undefined,
        thu_tu: Number(thuTu),
      }
      const updatedList = capBacList.map(cb => cb.id === updatedItem.id ? updatedItem : cb)
      try {
        await saveCapBacMutation.mutateAsync(updatedList)
        showToast(`Đã cập nhật cấp bậc "${updatedItem.ten_cap_bac}"!`, 'success')
        setShowModal(false)
      } catch (err: any) {
        showToast(err.message || 'Lỗi cập nhật cấp bậc', 'error')
      }
    } else {
      const newItem: CapBacNhanVien = {
        id: `cb-${Date.now()}`,
        ten_cap_bac: tenCapBac.trim(),
        ma_cap_bac: maClean,
        luong_theo_gio: Math.round(luongTheoGio),
        ty_le_hoa_hong: Number(tyLeHh),
        mo_ta: moTa.trim() || undefined,
        thu_tu: Number(thuTu),
        is_active: 1,
      }
      const updatedList = [...capBacList, newItem]
      try {
        await saveCapBacMutation.mutateAsync(updatedList)
        showToast(`Đã thêm mới cấp bậc "${newItem.ten_cap_bac}"!`, 'success')
        setShowModal(false)
      } catch (err: any) {
        showToast(err.message || 'Lỗi tạo cấp bậc mới', 'error')
      }
    }
  }

  const handleToggleActive = async (item: CapBacNhanVien) => {
    const updated = capBacList.map(cb => cb.id === item.id ? { ...cb, is_active: cb.is_active ? 0 : 1 } : cb)
    try {
      await saveCapBacMutation.mutateAsync(updated)
      showToast(`Đã ${item.is_active ? 'tạm dừng' : 'kích hoạt'} cấp bậc ${item.ten_cap_bac}`)
    } catch (err: any) {
      showToast('Lỗi cập nhật trạng thái', 'error')
    }
  }

  const handleDelete = async (item: CapBacNhanVien) => {
    const staffCount = staffList.filter(s => s.cap_bac_id === item.id || s.bac_tho === item.ten_cap_bac).length
    if (staffCount > 0) {
      showToast(`Không thể xóa cấp bậc này vì đang có ${staffCount} nhân viên áp dụng!`, 'error')
      return
    }

    if (await confirmDialog({
      title: `Xóa cấp bậc "${item.ten_cap_bac}"?`,
      description: 'Cấp bậc này sẽ bị xóa khỏi danh mục khai báo lương.',
      confirmLabel: 'Xóa cấp bậc',
      variant: 'danger',
    })) {
      const updated = capBacList.filter(cb => cb.id !== item.id)
      try {
        await saveCapBacMutation.mutateAsync(updated)
        showToast(`Đã xóa cấp bậc "${item.ten_cap_bac}"`)
      } catch (err: any) {
        showToast('Lỗi khi xóa cấp bậc', 'error')
      }
    }
  }

  const sortedList = [...capBacList].sort((a, b) => (a.thu_tu ?? 0) - (b.thu_tu ?? 0))

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-4 space-y-5">
      {/* Top Breadcrumb & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div className="flex items-center space-x-2 text-xs font-semibold text-slate-500 mb-1">
            <Link href="/danh-muc" className="hover:text-brand-gold transition-colors">
              Quản lý Danh mục
            </Link>
            <span>/</span>
            <span className="text-brand-gold font-bold">Cấp Bậc & Lương Theo Giờ</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
            <Award className="w-6 h-6 text-brand-gold" />
            <span>Khai Báo Cấp Bậc & Mức Lương Giờ</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Quy định mức lương 1 giờ (VNĐ/h) và tỷ lệ hoa hồng chuẩn theo từng cấp bậc thợ salon.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <Link
            href="/danh-muc/nhan-vien"
            className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-xs hover:bg-slate-50 flex items-center gap-1.5 transition-colors"
          >
            <Users className="w-4 h-4 text-slate-400" />
            <span>Hồ Sơ Nhân Viên</span>
          </Link>
          <button
            onClick={handleOpenAdd}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white font-bold text-xs shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm Cấp Bậc Mới</span>
          </button>
        </div>
      </div>

      {/* 4 Summary Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">Tổng Cấp Bậc</span>
          <div className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white mt-1">
            {capBacList.length} <span className="text-xs font-normal text-slate-400">cấp bậc</span>
          </div>
        </div>

        <div className="p-3.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">Lương Giờ Cao Nhất</span>
          <div className="text-lg sm:text-xl font-bold text-amber-600 dark:text-amber-400 font-mono mt-1">
            {formatVND(Math.max(0, ...capBacList.map(c => c.luong_theo_gio || 0)))} đ/h
          </div>
        </div>

        <div className="p-3.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">Lương Giờ Cơ Sở</span>
          <div className="text-lg sm:text-xl font-bold text-slate-700 dark:text-slate-300 font-mono mt-1">
            {formatVND(Math.min(...(capBacList.length > 0 ? capBacList.map(c => c.luong_theo_gio || 0) : [0])))} đ/h
          </div>
        </div>

        <div className="p-3.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">Tổng Nhân Sự Đang Làm</span>
          <div className="text-lg sm:text-xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
            {staffList.filter(s => s.dang_lam_viec).length} <span className="text-xs font-normal text-slate-400">nhân sự</span>
          </div>
        </div>
      </div>

      {/* Main Table Card */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden">
        <div className="px-4 py-3 bg-slate-50/70 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-2">
            <Award className="w-4 h-4 text-brand-gold" />
            <span>Bảng Mức Lương 1 Giờ Theo Cấp Bậc</span>
          </span>
          <span className="text-[11px] text-slate-400">
            Dữ liệu đồng bộ trực tiếp SQLite
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs divide-y divide-slate-100 dark:divide-slate-800">
            <thead>
              <tr className="bg-slate-50/50 dark:bg-slate-800/30 text-slate-500 font-semibold">
                <th className="py-3 px-4 w-12 text-center">STT</th>
                <th className="py-3 px-4">Tên Cấp Bậc</th>
                <th className="py-3 px-4 text-center">Mã Cấp Bậc</th>
                <th className="py-3 px-4 text-right">Lương 1 Giờ (đ/h)</th>
                <th className="py-3 px-4 text-center">Hoa Hồng Mặc Định</th>
                <th className="py-3 px-4 text-center">Số Nhân Sự</th>
                <th className="py-3 px-4">Tiêu Chuẩn / Mô Tả</th>
                <th className="py-3 px-4 text-center">Trạng Thái</th>
                <th className="py-3 px-4 text-center w-28">Thao Tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {sortedList.map((item, idx) => {
                const assignedStaffCount = staffList.filter(
                  s => s.dang_lam_viec && (s.cap_bac_id === item.id || s.bac_tho === item.ten_cap_bac)
                ).length
                const isActive = item.is_active !== 0 && item.is_active !== false

                return (
                  <tr key={item.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 px-4 text-center font-mono text-slate-400">
                      {item.thu_tu ?? idx + 1}
                    </td>

                    <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-brand-gold" />
                        <span>{item.ten_cap_bac}</span>
                      </div>
                    </td>

                    <td className="py-3 px-4 text-center">
                      <span className="px-2 py-0.5 rounded font-mono font-bold text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                        {item.ma_cap_bac}
                      </span>
                    </td>

                    <td className="py-3 px-4 text-right font-mono font-bold text-amber-600 dark:text-amber-400 text-sm">
                      {formatVND(item.luong_theo_gio || 0)} đ/h
                    </td>

                    <td className="py-3 px-4 text-center font-mono font-bold text-slate-700 dark:text-slate-300">
                      {Math.round((item.ty_le_hoa_hong ?? 0.4) * 100)}%
                    </td>

                    <td className="py-3 px-4 text-center">
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/80">
                        {assignedStaffCount} thợ
                      </span>
                    </td>

                    <td className="py-3 px-4 text-slate-500 dark:text-slate-400 max-w-xs truncate text-[11px]">
                      {item.mo_ta || '—'}
                    </td>

                    <td className="py-3 px-4 text-center">
                      <button
                        onClick={() => handleToggleActive(item)}
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer transition-all ${
                          isActive
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                            : 'bg-slate-100 text-slate-400 dark:bg-slate-800 border border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {isActive ? 'Đang áp dụng' : 'Tạm dừng'}
                      </button>
                    </td>

                    <td className="py-3 px-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => handleOpenEdit(item)}
                          title="Chỉnh sửa cấp bậc"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(item)}
                          title="Xóa cấp bậc"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Thêm / Chỉnh Sửa Cấp Bậc */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl w-full max-w-md overflow-hidden flex flex-col">
            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/60 dark:bg-slate-800/40">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-brand-gold flex items-center justify-center font-bold">
                  <Award className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {editingItem ? 'Chỉnh Sửa Cấp Bậc' : 'Thêm Cấp Bậc Mới'}
                </h3>
              </div>
              <button
                onClick={() => setShowModal(false)}
                className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3.5 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Tên Cấp Bậc <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={tenCapBac}
                  onChange={(e) => setTenCapBac(e.target.value)}
                  placeholder="Ví dụ: Thợ Chính (Master), Thợ Phụ..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Mã Cấp Bậc
                  </label>
                  <input
                    type="text"
                    value={maCapBac}
                    onChange={(e) => setMaCapBac(e.target.value.toUpperCase())}
                    placeholder="MASTER, PRO..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono uppercase"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Thứ Tự Sắp Xếp
                  </label>
                  <input
                    type="number"
                    value={thuTu}
                    onChange={(e) => setThuTu(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Mức Lương 1 Giờ (VNĐ/h) <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={formatVND(luongTheoGio)}
                    onChange={(e) => setLuongTheoGio(parseVND(e.target.value))}
                    className="w-full pl-3 pr-12 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono font-bold text-sm text-right"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-bold text-slate-400">
                    đ/h
                  </span>
                </div>
                <p className="text-[10px] text-slate-400 mt-1">
                  Dùng để nhân với số giờ công thực tế từ Check-in/out.
                </p>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Tỷ Lệ Hoa Hồng Mặc Định (%)
                </label>
                <div className="relative">
                  <input
                    type="number"
                    step="1"
                    min="0"
                    max="100"
                    value={Math.round(tyLeHh * 100)}
                    onChange={(e) => setTyLeHh(Number(e.target.value) / 100)}
                    className="w-full pl-3 pr-8 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono font-bold"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                    %
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Mô Tả / Tiêu Chuẩn Tay Nghề
                </label>
                <textarea
                  rows={2}
                  value={moTa}
                  onChange={(e) => setMoTa(e.target.value)}
                  placeholder="Tiêu chuẩn kỹ năng, dịch vụ phụ trách..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs"
                />
              </div>
            </div>

            <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Hủy Bỏ
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={saveCapBacMutation.isPending}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white font-bold text-xs shadow-xs cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
              >
                <Check className="w-4 h-4" />
                <span>{saveCapBacMutation.isPending ? 'Đang lưu...' : 'Lưu Cấp Bậc'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

