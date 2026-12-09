'use client'

import { useState, useMemo, useEffect } from 'react'
import Link from 'next/link'
import {
  Receipt,
  Plus,
  Search,
  X,
  Edit2,
  Trash2,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  ToggleLeft,
  ToggleRight,
  Layers,
  Sparkles,
  Building2,
  TrendingDown,
  Users,
  Settings,
  HelpCircle,
} from 'lucide-react'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { useToast } from '@/components/ui/Toast'
import {
  useDanhMucChiPhiQuery,
  useCreateDanhMucChiPhiMutation,
  useUpdateDanhMucChiPhiMutation,
  useDeleteDanhMucChiPhiMutation,
  DanhMucChiPhiItem,
} from '@/hooks/use-queries'

const NHOM_CHI_PHI_MAP: Record<string, { label: string; badge: string; icon: any }> = {
  co_dinh: {
    label: 'Chi phí cố định',
    badge: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800',
    icon: Building2,
  },
  bien_doi: {
    label: 'Chi phí biến đổi (Marketing)',
    badge: 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 border-rose-200 dark:border-rose-800',
    icon: TrendingDown,
  },
  van_hanh: {
    label: 'Vận hành salon',
    badge: 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300 border-amber-200 dark:border-amber-800',
    icon: Settings,
  },
  nhan_su: {
    label: 'Nhân sự & Phúc lợi',
    badge: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
    icon: Users,
  },
  khac: {
    label: 'Chi phí khác',
    badge: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700',
    icon: HelpCircle,
  },
}

export default function DanhMucChiPhiPage() {
  const [isMounted, setIsMounted] = useState(false)
  const { showToast } = useToast()

  const { data: response, isLoading } = useDanhMucChiPhiQuery({ includeInactive: true })
  const createMutation = useCreateDanhMucChiPhiMutation()
  const updateMutation = useUpdateDanhMucChiPhiMutation()
  const deleteMutation = useDeleteDanhMucChiPhiMutation()

  // State bộ lọc
  const [searchKeyword, setSearchKeyword] = useState('')
  const [filterNhom, setFilterNhom] = useState<string>('all')

  // State Modal Thêm / Sửa
  const [showModal, setShowModal] = useState(false)
  const [editingItem, setEditingItem] = useState<DanhMucChiPhiItem | null>(null)
  const [formTen, setFormTen] = useState('')
  const [formMa, setFormMa] = useState('')
  const [formNhom, setFormNhom] = useState<'co_dinh' | 'bien_doi' | 'van_hanh' | 'nhan_su' | 'khac'>('van_hanh')
  const [formMoTa, setFormMoTa] = useState('')
  const [formThuTu, setFormThuTu] = useState<number>(0)
  const [formKichHoat, setFormKichHoat] = useState(true)

  // State Modal Xóa
  const [deletingItem, setDeletingItem] = useState<DanhMucChiPhiItem | null>(null)

  useEffect(() => {
    setIsMounted(true)
  }, [])

  const items = response?.data || []
  const stats = response?.stats || { tong: 0, kich_hoat: 0, tam_ngung: 0 }

  // Danh sách sau khi lọc
  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (filterNhom !== 'all' && item.nhom !== filterNhom) return false
      if (searchKeyword.trim()) {
        const q = searchKeyword.toLowerCase()
        const matchTen = (item.ten || '').toLowerCase().includes(q)
        const matchMa = (item.ma || '').toLowerCase().includes(q)
        const matchMoTa = (item.mo_ta || '').toLowerCase().includes(q)
        return matchTen || matchMa || matchMoTa
      }
      return true
    })
  }, [items, filterNhom, searchKeyword])

  const handleOpenCreate = () => {
    setEditingItem(null)
    setFormTen('')
    setFormMa('')
    setFormNhom('van_hanh')
    setFormMoTa('')
    setFormThuTu(items.length + 1)
    setFormKichHoat(true)
    setShowModal(true)
  }

  const handleOpenEdit = (item: DanhMucChiPhiItem) => {
    setEditingItem(item)
    setFormTen(item.ten)
    setFormMa(item.ma)
    setFormNhom(item.nhom)
    setFormMoTa(item.mo_ta || '')
    setFormThuTu(item.thu_tu || 0)
    setFormKichHoat(item.kich_hoat)
    setShowModal(true)
  }

  const handleSave = () => {
    if (!formTen.trim()) {
      showToast('Vui lòng nhập tên danh mục chi phí!', 'error')
      return
    }

    if (editingItem) {
      updateMutation.mutate(
        {
          id: editingItem.id,
          ten: formTen.trim(),
          ma: formMa.trim() || undefined,
          nhom: formNhom,
          mo_ta: formMoTa.trim(),
          thu_tu: formThuTu,
          kich_hoat: formKichHoat,
        },
        {
          onSuccess: (res: any) => {
            showToast(res.message || 'Đã cập nhật danh mục thành công!', 'success')
            setShowModal(false)
          },
          onError: (err: any) => showToast(err.message, 'error'),
        }
      )
    } else {
      createMutation.mutate(
        {
          ten: formTen.trim(),
          ma: formMa.trim() || undefined,
          nhom: formNhom,
          mo_ta: formMoTa.trim(),
          thu_tu: formThuTu,
          kich_hoat: formKichHoat,
        },
        {
          onSuccess: (res: any) => {
            showToast(res.message || 'Đã tạo danh mục chi phí mới thành công!', 'success')
            setShowModal(false)
          },
          onError: (err: any) => showToast(err.message, 'error'),
        }
      )
    }
  }

  const handleToggleKichHoat = (item: DanhMucChiPhiItem) => {
    updateMutation.mutate(
      {
        id: item.id,
        kich_hoat: !item.kich_hoat,
      },
      {
        onSuccess: () => {
          showToast(`Đã ${!item.kich_hoat ? 'bật kích hoạt' : 'tạm ngưng'} danh mục "${item.ten}"`, 'success')
        },
        onError: (err: any) => showToast(err.message, 'error'),
      }
    )
  }

  const handleConfirmDelete = () => {
    if (!deletingItem) return
    deleteMutation.mutate(deletingItem.id, {
      onSuccess: (res: any) => {
        showToast(res.message || 'Đã xóa danh mục thành công!', 'success')
        setDeletingItem(null)
      },
      onError: (err: any) => showToast(err.message, 'error'),
    })
  }

  if (!isMounted || isLoading) {
    return <LoadingSpinner label="Đang tải danh mục chi phí salon..." minHeight="min-h-[400px]" />
  }

  return (
    <div className="space-y-4 sm:space-y-6 pb-16 max-w-7xl mx-auto">
      {/* 1. BREADCRUMBS & HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-2xs">
        <div>
          <div className="flex items-center space-x-2 text-xs text-slate-500 mb-1">
            <Link href="/danh-muc" className="hover:text-indigo-600 flex items-center space-x-1">
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Danh Mục Hệ Thống</span>
            </Link>
            <span>/</span>
            <span className="text-slate-800 dark:text-slate-200 font-bold">Danh Mục Chi Phí</span>
          </div>
          <div className="flex items-center space-x-2">
            <div className="p-2 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 rounded-xl">
              <Receipt className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                Khai Báo Danh Mục Chi Phí Salon
              </h1>
              <p className="text-xs text-slate-500 font-medium">
                Tự khai báo, quản lý các khoản mục chi tiêu vận hành (mặt bằng, điện nước, marketing, tiếp khách...)
              </p>
            </div>
          </div>
        </div>

        {/* Nút Thêm Mới */}
        <button
          onClick={handleOpenCreate}
          className="px-4 py-2.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl shadow-2xs transition-all cursor-pointer flex items-center justify-center space-x-1.5 active:scale-95 shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>+ Thêm Danh Mục Mới</span>
        </button>
      </div>

      {/* 2. THỐNG KÊ NHANH */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 sm:p-4 shadow-2xs">
          <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-slate-400 block mb-0.5">
            Tổng Danh Mục
          </span>
          <span className="text-base sm:text-2xl font-black font-mono text-slate-900 dark:text-white">
            {stats.tong}
          </span>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 sm:p-4 shadow-2xs">
          <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 block mb-0.5">
            Đang Áp Dụng
          </span>
          <span className="text-base sm:text-2xl font-black font-mono text-emerald-600 dark:text-emerald-400">
            {stats.kich_hoat}
          </span>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 sm:p-4 shadow-2xs">
          <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-slate-400 block mb-0.5">
            Tạm Ngưng
          </span>
          <span className="text-base sm:text-2xl font-black font-mono text-slate-400">
            {stats.tam_ngung}
          </span>
        </div>
      </div>

      {/* 3. BẢNG DANH MỤC & TOOLBAR */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-2xs space-y-4">
        {/* Toolbar: Tìm kiếm + Lọc Nhóm */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
          {/* Pills nhóm chi phí */}
          <div className="flex items-center flex-wrap gap-1.5 text-xs">
            {[
              { id: 'all', label: 'Tất cả nhóm' },
              { id: 'co_dinh', label: 'Cố định' },
              { id: 'bien_doi', label: 'Biến đổi (Ads)' },
              { id: 'van_hanh', label: 'Vận hành salon' },
              { id: 'nhan_su', label: 'Nhân sự' },
              { id: 'khac', label: 'Khác' },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setFilterNhom(p.id)}
                className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-all cursor-pointer whitespace-nowrap ${
                  filterNhom === p.id
                    ? 'bg-rose-600 text-white shadow-2xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Ô tìm kiếm */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Tìm tên hoặc mã danh mục..."
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
              className="pl-8 pr-7 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-rose-500 w-full sm:w-64"
            />
            {searchKeyword && (
              <button
                onClick={() => setSearchKeyword('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        {/* Bảng dữ liệu */}
        <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 font-bold uppercase text-[10px] tracking-wider">
                  <th className="py-3 px-3 w-[50px] text-center">STT</th>
                  <th className="py-3 px-3 w-[140px]">Mã Danh Mục</th>
                  <th className="py-3 px-3 min-w-[200px]">Tên Danh Mục Chi Phí</th>
                  <th className="py-3 px-3 w-[170px]">Nhóm Phân Loại</th>
                  <th className="py-3 px-3 min-w-[220px]">Mô Tả / Hướng Dẫn</th>
                  <th className="py-3 px-3 w-[110px] text-center">Trạng Thái</th>
                  <th className="py-3 px-3 w-[90px] text-center">Thao Tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredItems.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400 italic">
                      Không tìm thấy danh mục chi phí nào phù hợp.
                    </td>
                  </tr>
                ) : (
                  filteredItems.map((item, index) => {
                    const nhomCfg = NHOM_CHI_PHI_MAP[item.nhom] || NHOM_CHI_PHI_MAP.khac
                    const NhomIcon = nhomCfg.icon

                    return (
                      <tr
                        key={item.id}
                        className={`hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors ${
                          !item.kich_hoat ? 'opacity-60 bg-slate-50/30' : ''
                        }`}
                      >
                        {/* STT */}
                        <td className="py-3 px-3 text-center font-mono text-slate-400">
                          {item.thu_tu || index + 1}
                        </td>

                        {/* Mã danh mục */}
                        <td className="py-3 px-3 font-mono font-bold text-slate-700 dark:text-slate-300">
                          <span className="px-2 py-0.5 bg-slate-100 dark:bg-slate-800 rounded border border-slate-200 dark:border-slate-700 text-[11px]">
                            {item.ma || '—'}
                          </span>
                        </td>

                        {/* Tên danh mục */}
                        <td className="py-3 px-3">
                          <span className="font-bold text-slate-900 dark:text-white text-xs block">
                            {item.ten}
                          </span>
                        </td>

                        {/* Nhóm phân loại */}
                        <td className="py-3 px-3">
                          <span
                            className={`inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-lg text-[10px] font-bold border ${nhomCfg.badge}`}
                          >
                            <NhomIcon className="w-3 h-3" />
                            <span>{nhomCfg.label}</span>
                          </span>
                        </td>

                        {/* Mô tả */}
                        <td className="py-3 px-3 text-slate-500 dark:text-slate-400">
                          {item.mo_ta || <span className="italic text-slate-300 dark:text-slate-600">Chưa có mô tả</span>}
                        </td>

                        {/* Trạng thái */}
                        <td className="py-3 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => handleToggleKichHoat(item)}
                            className="inline-flex items-center space-x-1 cursor-pointer"
                            title="Bấm để bật / tắt danh mục này"
                          >
                            {item.kich_hoat ? (
                              <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                <span>Áp dụng</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-500 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                                <span>Tạm ngưng</span>
                              </span>
                            )}
                          </button>
                        </td>

                        {/* Thao tác */}
                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          <div className="flex items-center justify-center space-x-1">
                            <button
                              onClick={() => handleOpenEdit(item)}
                              className="p-1.5 text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 rounded-lg cursor-pointer transition-colors"
                              title="Chỉnh sửa danh mục"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => setDeletingItem(item)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg cursor-pointer transition-colors"
                              title="Xóa danh mục"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* 4. MODAL THÊM / SỬA DANH MỤC CHI PHÍ */}
      {showModal && (
        <div className="fixed inset-0 z-60 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl rounded-2xl max-w-md w-full p-5 sm:p-6 space-y-4 my-8">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 rounded-xl">
                  <Receipt className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {editingItem ? 'Chỉnh Sửa Danh Mục Chi Phí' : 'Thêm Danh Mục Chi Phí Mới'}
                  </h3>
                  <p className="text-xs text-slate-500">Chủ tiệm tự khai báo khoản mục chi tiêu</p>
                </div>
              </div>
              <button
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3.5 text-xs">
              {/* Tên danh mục */}
              <div>
                <label className="text-slate-700 dark:text-slate-300 font-bold block mb-1">
                  Tên Danh Mục Chi Phí <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Ví dụ: Tiền thuê mặt bằng, Quảng cáo Facebook, Tiếp khách..."
                  value={formTen}
                  onChange={(e) => setFormTen(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-slate-900 dark:text-white font-bold focus:outline-none focus:ring-2 focus:ring-rose-500"
                  autoFocus
                />
              </div>

              {/* Mã & Thứ tự */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-700 dark:text-slate-300 font-bold block mb-1">
                    Mã Định Danh
                  </label>
                  <input
                    type="text"
                    placeholder="Tự động (CP_...)"
                    value={formMa}
                    onChange={(e) => setFormMa(e.target.value.toUpperCase())}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500 uppercase"
                  />
                </div>
                <div>
                  <label className="text-slate-700 dark:text-slate-300 font-bold block mb-1">
                    Thứ Tự Sắp Xếp
                  </label>
                  <input
                    type="number"
                    value={formThuTu}
                    onChange={(e) => setFormThuTu(parseInt(e.target.value) || 0)}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 font-mono text-center text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                </div>
              </div>

              {/* Nhóm phân loại */}
              <div>
                <label className="text-slate-700 dark:text-slate-300 font-bold block mb-1">
                  Nhóm Phân Loại
                </label>
                <select
                  value={formNhom}
                  onChange={(e) => setFormNhom(e.target.value as any)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-slate-900 dark:text-white font-semibold focus:outline-none focus:ring-2 focus:ring-rose-500"
                >
                  <option value="co_dinh">🏢 Chi phí cố định (Mặt bằng, Internet, Phần mềm...)</option>
                  <option value="bien_doi">📈 Chi phí biến đổi (Marketing Ads, Khuyến mãi...)</option>
                  <option value="van_hanh">⚙️ Vận hành salon (Điện nước, Bảo trì, VPP...)</option>
                  <option value="nhan_su">👥 Nhân sự & Phúc lợi (Đào tạo, Sinh nhật, Thưởng tiệm...)</option>
                  <option value="khac">📦 Chi phí phát sinh khác</option>
                </select>
              </div>

              {/* Mô tả */}
              <div>
                <label className="text-slate-700 dark:text-slate-300 font-bold block mb-1">
                  Mô Tả / Hướng Dẫn Sử Dụng
                </label>
                <textarea
                  rows={2}
                  placeholder="Ghi chú chi tiết khi nào áp dụng danh mục này..."
                  value={formMoTa}
                  onChange={(e) => setFormMoTa(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              {/* Kích hoạt */}
              <div className="flex items-center space-x-2 pt-1">
                <input
                  type="checkbox"
                  id="chk-kich-hoat"
                  checked={formKichHoat}
                  onChange={(e) => setFormKichHoat(e.target.checked)}
                  className="rounded border-slate-200 dark:border-slate-700 text-rose-600 focus:ring-rose-500 w-4 h-4 cursor-pointer"
                />
                <label htmlFor="chk-kich-hoat" className="text-slate-700 dark:text-slate-300 font-semibold cursor-pointer">
                  Áp dụng danh mục này ngay (Hiển thị trong form lập phiếu chi)
                </label>
              </div>
            </div>

            {/* Footer Buttons */}
            <div className="flex justify-end space-x-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={createMutation.isPending || updateMutation.isPending}
                className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl shadow-2xs transition-colors cursor-pointer flex items-center space-x-1.5"
              >
                <span>
                  {createMutation.isPending || updateMutation.isPending ? 'Đang lưu...' : 'Lưu Danh Mục'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. MODAL XÁC NHẬN XÓA */}
      {deletingItem && (
        <div className="fixed inset-0 z-70 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl rounded-2xl max-w-sm w-full p-5 space-y-4">
            <div className="flex items-center space-x-2.5 text-rose-600">
              <AlertCircle className="w-6 h-6" />
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Xác Nhận Xóa Danh Mục</h3>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Bạn có chắc chắn muốn xóa danh mục chi phí{' '}
              <strong className="text-rose-600">"{deletingItem.ten}"</strong>? Danh mục này sẽ không còn hiển thị khi lập phiếu chi mới.
            </p>
            <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                onClick={() => setDeletingItem(null)}
                className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Hủy
              </button>
              <button
                onClick={handleConfirmDelete}
                disabled={deleteMutation.isPending}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl cursor-pointer"
              >
                {deleteMutation.isPending ? 'Đang xóa...' : 'Xác Nhận Xóa'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

