'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import {
  TrendingUp,
  Plus,
  Edit3,
  Trash2,
  CheckCircle2,
  Sparkles,
  ArrowLeft,
  Users,
  Clock,
  Target,
  Award,
  DollarSign,
  UserCheck,
  Check,
  X,
  AlertCircle
} from 'lucide-react'
import { formatVND, parseVND } from '@/lib/format-utils'
import { QuyTacKpi } from '@/lib/bill-store'
import { useQuyTacKpiQuery, useSaveQuyTacKpiMutation, useCapBacQuery, useStaffQuery } from '@/hooks/use-queries'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { useToast } from '@/components/ui/Toast'
import { useConfirm } from '@/components/ui/ConfirmDialog'

export default function QuyTacKpiPage() {
  const { data: kpiList = [], isLoading } = useQuyTacKpiQuery()
  const { data: capBacList = [] } = useCapBacQuery()
  const { data: staffList = [] } = useStaffQuery()
  const saveKpiMutation = useSaveKpiMutation()

  function useSaveKpiMutation() {
    return useSaveQuyTacKpiMutation()
  }

  const [showModal, setShowModal] = useState(false)
  const [editingItem, setEditingItem] = useState<QuyTacKpi | null>(null)

  // Form state
  const [tenQuyTac, setTenQuyTac] = useState('')
  const [loaiTieuChi, setLoaiTieuChi] = useState<'doanh_so' | 'gio_cong' | 'so_luot_khach' | 'co_dinh'>('doanh_so')
  const [giaTriDieuKien, setGiaTriDieuKien] = useState<number>(20000000)
  const [tienThuong, setTienThuong] = useState<number>(1000000)
  const [apDungCapBacId, setApDungCapBacId] = useState<string>('all')
  const [moTa, setMoTa] = useState('')
  const [thuTu, setThuTu] = useState<number>(1)

  const { showToast: pushToast } = useToast()
  const confirmDialog = useConfirm()
  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => pushToast(message, type)

  if (isLoading) {
    return <LoadingSpinner label="Đang tải danh mục quy tắc KPI..." minHeight="min-h-[400px]" />
  }

  const handleOpenAdd = () => {
    setEditingItem(null)
    setTenQuyTac('')
    setLoaiTieuChi('doanh_so')
    setGiaTriDieuKien(20000000)
    setTienThuong(1000000)
    setApDungCapBacId('all')
    setMoTa('')
    setThuTu(kpiList.length + 1)
    setShowModal(true)
  }

  const handleOpenEdit = (item: QuyTacKpi) => {
    setEditingItem(item)
    setTenQuyTac(item.ten_quy_tac)
    setLoaiTieuChi((item.loai_tieu_chi as any) || 'doanh_so')
    setGiaTriDieuKien(item.gia_tri_dieu_kien || 0)
    setTienThuong(item.tien_thuong || 0)
    setApDungCapBacId(item.ap_dung_cap_bac_id || 'all')
    setMoTa(item.mo_ta || '')
    setThuTu(item.thu_tu ?? 1)
    setShowModal(true)
  }

  const handleSave = async () => {
    if (!tenQuyTac.trim()) {
      showToast('Sếp vui lòng nhập Tên chỉ tiêu KPI!', 'error')
      return
    }

    if (editingItem) {
      const updatedItem: QuyTacKpi = {
        ...editingItem,
        ten_quy_tac: tenQuyTac.trim(),
        loai_tieu_chi: loaiTieuChi,
        giaTriDieuKien: loaiTieuChi === 'co_dinh' ? 0 : giaTriDieuKien,
        gia_tri_dieu_kien: loaiTieuChi === 'co_dinh' ? 0 : giaTriDieuKien,
        tien_thuong: Math.round(tienThuong),
        ap_dung_cap_bac_id: apDungCapBacId,
        mo_ta: moTa.trim() || undefined,
        thu_tu: Number(thuTu),
      }
      const updatedList = kpiList.map(k => k.id === updatedItem.id ? updatedItem : k)
      try {
        await saveKpiMutation.mutateAsync(updatedList)
        showToast(`Đã cập nhật quy tắc KPI "${updatedItem.ten_quy_tac}"!`, 'success')
        setShowModal(false)
      } catch (err: any) {
        showToast(err.message || 'Lỗi cập nhật quy tắc KPI', 'error')
      }
    } else {
      const newItem: QuyTacKpi = {
        id: `kpi-${Date.now()}`,
        ten_quy_tac: tenQuyTac.trim(),
        loai_tieu_chi: loaiTieuChi,
        gia_tri_dieu_kien: loaiTieuChi === 'co_dinh' ? 0 : giaTriDieuKien,
        tien_thuong: Math.round(tienThuong),
        ap_dung_cap_bac_id: apDungCapBacId,
        mo_ta: moTa.trim() || undefined,
        thu_tu: Number(thuTu),
        is_active: 1,
      }
      const updatedList = [...kpiList, newItem]
      try {
        await saveKpiMutation.mutateAsync(updatedList)
        showToast(`Đã tạo mới quy tắc KPI "${newItem.ten_quy_tac}"!`, 'success')
        setShowModal(false)
      } catch (err: any) {
        showToast(err.message || 'Lỗi tạo quy tắc KPI', 'error')
      }
    }
  }

  const handleToggleActive = async (item: QuyTacKpi) => {
    const updated = kpiList.map(k => k.id === item.id ? { ...k, is_active: k.is_active ? 0 : 1 } : k)
    try {
      await saveKpiMutation.mutateAsync(updated)
      showToast(`Đã ${item.is_active ? 'tạm dừng' : 'kích hoạt'} quy tắc ${item.ten_quy_tac}`)
    } catch (err: any) {
      showToast('Lỗi cập nhật trạng thái', 'error')
    }
  }

  const handleDelete = async (item: QuyTacKpi) => {
    if (await confirmDialog({
      title: `Xóa quy tắc KPI "${item.ten_quy_tac}"?`,
      description: 'Quy tắc này sẽ không còn được dùng để tính thưởng KPI trong bảng lương.',
      confirmLabel: 'Xóa quy tắc',
      variant: 'danger',
    })) {
      const updated = kpiList.filter(k => k.id !== item.id)
      try {
        await saveKpiMutation.mutateAsync(updated)
        showToast(`Đã xóa quy tắc KPI "${item.ten_quy_tac}"`)
      } catch (err: any) {
        showToast('Lỗi khi xóa quy tắc KPI', 'error')
      }
    }
  }

  const getTieuChiLabel = (loai: string) => {
    switch (loai) {
      case 'doanh_so':
        return { label: 'Doanh Số Cá Nhân', color: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800' }
      case 'gio_cong':
        return { label: 'Giờ Công Chuyên Cần', color: 'bg-blue-50 text-blue-800 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800' }
      case 'so_luot_khach':
        return { label: 'Số Lượt Khách Phục Vụ', color: 'bg-purple-50 text-purple-800 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800' }
      default:
        return { label: 'Thưởng Cố Định', color: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800' }
    }
  }

  const formatDieuKien = (item: QuyTacKpi) => {
    switch (item.loai_tieu_chi) {
      case 'doanh_so':
        return `≥ ${formatVND(item.gia_tri_dieu_kien || 0)} đ`
      case 'gio_cong':
        return `≥ ${item.gia_tri_dieu_kien || 0} giờ`
      case 'so_luot_khach':
        return `≥ ${item.gia_tri_dieu_kien || 0} lượt`
      default:
        return 'Mức cố định'
    }
  }

  const getCapBacTen = (cbId?: string) => {
    if (!cbId || cbId === 'all') return 'Tất cả cấp bậc'
    const found = capBacList.find(c => c.id === cbId)
    return found ? found.ten_cap_bac : cbId
  }

  const sortedList = [...kpiList].sort((a, b) => (a.thu_tu ?? 0) - (b.thu_tu ?? 0))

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
            <span className="text-brand-gold font-bold">Quy Tắc Tính KPI</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
            <Target className="w-6 h-6 text-brand-gold" />
            <span>Khai Báo Quy Tắc Tính KPI Cho Nhân Viên</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Thiết lập các tiêu chí thưởng KPI (Doanh số, Giờ công, Lượt khách) tự động cộng vào Bảng Lương tháng.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <Link
            href="/bao-cao/bang-luong"
            className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-xs hover:bg-slate-50 flex items-center gap-1.5 transition-colors"
          >
            <TrendingUp className="w-4 h-4 text-emerald-500" />
            <span>Xem Bảng Lương Tháng</span>
          </Link>
          <button
            onClick={handleOpenAdd}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white font-bold text-xs shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm Quy Tắc KPI</span>
          </button>
        </div>
      </div>

      {/* 4 Overview Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">Tổng Quy Tắc KPI</span>
          <div className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white mt-1">
            {kpiList.length} <span className="text-xs font-normal text-slate-400">chỉ tiêu</span>
          </div>
        </div>

        <div className="p-3.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">Quy Tắc Đang Áp Dụng</span>
          <div className="text-lg sm:text-xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
            {kpiList.filter(k => k.is_active !== 0 && k.is_active !== false).length} <span className="text-xs font-normal text-slate-400">đang kích hoạt</span>
          </div>
        </div>

        <div className="p-3.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">Thưởng KPI Cao Nhất</span>
          <div className="text-lg sm:text-xl font-bold text-amber-600 dark:text-amber-400 font-mono mt-1">
            {formatVND(Math.max(0, ...kpiList.map(k => k.tien_thuong || 0)))} đ
          </div>
        </div>

        <div className="p-3.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">Công Thức Tính Lương</span>
          <div className="text-xs font-bold text-slate-700 dark:text-slate-300 mt-1 leading-snug">
            Lương = Lương 1h × Giờ + Hoa hồng + KPI
          </div>
        </div>
      </div>

      {/* Main Table Card */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden">
        <div className="px-4 py-3 bg-slate-50/70 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-2">
            <Target className="w-4 h-4 text-brand-gold" />
            <span>Danh Sách Quy Tắc Thưởng KPI</span>
          </span>
          <span className="text-[11px] text-slate-400">
            Tự động đối chiếu theo kỳ tính lương
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs divide-y divide-slate-100 dark:divide-slate-800">
            <thead>
              <tr className="bg-slate-50/50 dark:bg-slate-800/30 text-slate-500 font-semibold">
                <th className="py-3 px-4 w-12 text-center">STT</th>
                <th className="py-3 px-4">Tên Chỉ Tiêu KPI</th>
                <th className="py-3 px-4 text-center">Loại Tiêu Chí</th>
                <th className="py-3 px-4 text-right">Điều Kiện Đạt</th>
                <th className="py-3 px-4 text-right">Mức Thưởng KPI (VND)</th>
                <th className="py-3 px-4 text-center">Áp Dụng Cho</th>
                <th className="py-3 px-4">Mô Tả / Giải Thích</th>
                <th className="py-3 px-4 text-center">Trạng Thái</th>
                <th className="py-3 px-4 text-center w-28">Thao Tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {sortedList.map((item, idx) => {
                const badge = getTieuChiLabel(item.loai_tieu_chi)
                const isActive = item.is_active !== 0 && item.is_active !== false

                return (
                  <tr key={item.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 px-4 text-center font-mono text-slate-400">
                      {item.thu_tu ?? idx + 1}
                    </td>

                    <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-brand-gold" />
                        <span>{item.ten_quy_tac}</span>
                      </div>
                    </td>

                    <td className="py-3 px-4 text-center">
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${badge.color}`}>
                        {badge.label}
                      </span>
                    </td>

                    <td className="py-3 px-4 text-right font-mono font-bold text-slate-800 dark:text-slate-200">
                      {formatDieuKien(item)}
                    </td>

                    <td className="py-3 px-4 text-right font-mono font-bold text-amber-600 dark:text-amber-400 text-sm">
                      +{formatVND(item.tien_thuong || 0)} đ
                    </td>

                    <td className="py-3 px-4 text-center">
                      <span className="px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                        {getCapBacTen(item.ap_dung_cap_bac_id)}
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
                          title="Chỉnh sửa quy tắc"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(item)}
                          title="Xóa quy tắc"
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

      {/* Modal Thêm / Chỉnh Sửa Quy Tắc KPI */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl w-full max-w-md overflow-hidden flex flex-col">
            <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/60 dark:bg-slate-800/40">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-brand-gold flex items-center justify-center font-bold">
                  <Target className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {editingItem ? 'Chỉnh Sửa Quy Tắc KPI' : 'Thêm Quy Tắc KPI Mới'}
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
                  Tên Chỉ Tiêu KPI <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={tenQuyTac}
                  onChange={(e) => setTenQuyTac(e.target.value)}
                  placeholder="Ví dụ: KPI Doanh số 20 triệu, Chuyên cần 200h..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Loại Tiêu Chí
                  </label>
                  <select
                    value={loaiTieuChi}
                    onChange={(e) => setLoaiTieuChi(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold"
                  >
                    <option value="doanh_so">Doanh Số Cá Nhân (VND)</option>
                    <option value="gio_cong">Số Giờ Công (Giờ)</option>
                    <option value="so_luot_khach">Số Lượt Khách (Lượt)</option>
                    <option value="co_dinh">Thưởng Cố Định</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Áp Dụng Cho Cấp Bậc
                  </label>
                  <select
                    value={apDungCapBacId}
                    onChange={(e) => setApDungCapBacId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    <option value="all">Tất cả cấp bậc</option>
                    {capBacList.map((cb) => (
                      <option key={cb.id} value={cb.id}>
                        {cb.ten_cap_bac}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {loaiTieuChi !== 'co_dinh' && (
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Mức Điều Kiện Đạt ({loaiTieuChi === 'doanh_so' ? 'VNĐ' : loaiTieuChi === 'gio_cong' ? 'Giờ' : 'Lượt'})
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={loaiTieuChi === 'doanh_so' ? formatVND(giaTriDieuKien) : String(giaTriDieuKien)}
                      onChange={(e) => setGiaTriDieuKien(loaiTieuChi === 'doanh_so' ? parseVND(e.target.value) : Number(e.target.value))}
                      className="w-full pl-3 pr-12 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono font-bold text-right"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-bold text-slate-400">
                      {loaiTieuChi === 'doanh_so' ? 'đ' : loaiTieuChi === 'gio_cong' ? 'giờ' : 'lượt'}
                    </span>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Mức Tiền Thưởng KPI (VNĐ) <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={formatVND(tienThuong)}
                    onChange={(e) => setTienThuong(parseVND(e.target.value))}
                    className="w-full pl-3 pr-12 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono font-bold text-sm text-right text-amber-600"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-bold text-slate-400">
                    đ
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Mô Tả / Ghi Chú
                </label>
                <textarea
                  rows={2}
                  value={moTa}
                  onChange={(e) => setMoTa(e.target.value)}
                  placeholder="Điều kiện chi tiết, ghi chú thưởng..."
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
                disabled={saveKpiMutation.isPending}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white font-bold text-xs shadow-xs cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
              >
                <Check className="w-4 h-4" />
                <span>{saveKpiMutation.isPending ? 'Đang lưu...' : 'Lưu Quy Tắc'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

