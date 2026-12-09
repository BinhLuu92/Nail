'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useConfirm } from '@/components/ui/ConfirmDialog'
import {
  UserCheck,
  Plus,
  ShieldCheck,
  UserX,
  Edit3,
  Trash2,
  RefreshCw,
  ChevronRight,
  Users,
} from 'lucide-react'
import { formatVND, parseVND, cleanStaffName } from '@/lib/format-utils'
import { NhanVien } from '@/lib/bill-store'
import { useStaffQuery, useSaveStaffMutation, useAccountsQuery, useCapBacQuery } from '@/hooks/use-queries'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { useToast } from '@/components/ui/Toast'

export default function StaffPage() {
  const { data: staffList = [], isLoading } = useStaffQuery()
  const { data: accounts = [] } = useAccountsQuery()
  const { data: capBacList = [] } = useCapBacQuery()
  const saveStaffMutation = useSaveStaffMutation()

  const [showAddModal, setShowAddModal] = useState(false)
  const [hoTen, setHoTen] = useState('')
  const [tenHienThi, setTenHienThi] = useState('')
  const [sdt, setSdt] = useState('')
  const [capBacId, setCapBacId] = useState('')
  const [bacTho, setBacTho] = useState('Thợ Lành nghề')
  const [luongTheoGio, setLuongTheoGio] = useState<number>(35000)
  const [tyLeHh, setTyLeHh] = useState(0.40)
  const [luongCung, setLuongCung] = useState(4000000)

  const [editingStaff, setEditingStaff] = useState<NhanVien | null>(null)

  const { showToast: pushToast } = useToast()
  const confirmDialog = useConfirm()
  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => pushToast(message, type)

  if (isLoading) {
    return <LoadingSpinner label="Đang tải danh sách nhân viên..." minHeight="min-h-[400px]" />
  }

  const handleSelectCapBac = (cbId: string) => {
    setCapBacId(cbId)
    const found = capBacList.find(cb => cb.id === cbId)
    if (found) {
      setBacTho(found.ten_cap_bac)
      setLuongTheoGio(found.luong_theo_gio || 35000)
      setTyLeHh(found.ty_le_hoa_hong ?? 0.4)
    }
  }

  const handleSelectCapBacForEditing = (cbId: string) => {
    if (!editingStaff) return
    const found = capBacList.find(cb => cb.id === cbId)
    if (found) {
      setEditingStaff({
        ...editingStaff,
        cap_bac_id: cbId,
        bac_tho: found.ten_cap_bac,
        luong_theo_gio: found.luong_theo_gio || 35000,
        ty_le_hh_mac_dinh: found.ty_le_hoa_hong ?? editingStaff.ty_le_hh_mac_dinh,
      })
    } else {
      setEditingStaff({ ...editingStaff, cap_bac_id: cbId })
    }
  }

  const handleAddStaff = async () => {
    if (!hoTen.trim()) {
      showToast('Sếp vui lòng nhập Họ và Tên nhân viên!', 'error')
      return
    }

    const newStaff: NhanVien = {
      id: "nv-" + Date.now(),
      ho_ten: cleanStaffName(hoTen),
      ten_hien_thi: tenHienThi.trim() || undefined,
      sdt: sdt.trim(),
      bac_tho: bacTho,
      cap_bac_id: capBacId || undefined,
      luong_theo_gio: Math.round(luongTheoGio),
      ty_le_hh_mac_dinh: tyLeHh,
      luong_cung: Math.round(luongCung),
      ngay_vao_lam: new Date().toISOString().split('T')[0],
      dang_lam_viec: true,
    }

    const updated = [...staffList, newStaff]
    try {
      await saveStaffMutation.mutateAsync(updated)
      showToast("Đã thêm thành công nhân viên " + (tenHienThi.trim() || hoTen.trim()) + "!")
      setHoTen('')
      setTenHienThi('')
      setSdt('')
      setShowAddModal(false)
    } catch (err: any) {
      showToast(err.message || 'Không thể lưu nhân viên mới', 'error')
    }
  }

  const handleUpdateStaff = async () => {
    if (!editingStaff || !editingStaff.ho_ten.trim()) {
      showToast('Sếp vui lòng nhập Họ và Tên nhân viên!', 'error')
      return
    }

    const cleanStaff: NhanVien = {
      ...editingStaff,
      ho_ten: cleanStaffName(editingStaff.ho_ten),
      ten_hien_thi: editingStaff.ten_hien_thi?.trim() || undefined,
    }
    const updated = staffList.map((nv: NhanVien) => (nv.id === cleanStaff.id ? cleanStaff : nv))
    try {
      await saveStaffMutation.mutateAsync(updated)
      showToast("Đã cập nhật hồ sơ " + (cleanStaff.ten_hien_thi || cleanStaff.ho_ten) + "!")
      setEditingStaff(null)
    } catch (err: any) {
      showToast(err.message || 'Không thể cập nhật hồ sơ nhân viên', 'error')
    }
  }

  const handleToggleWorkingState = async (id: string) => {
    const target = staffList.find((s: NhanVien) => s.id === id)
    if (!target) return

    const newStatus = !target.dang_lam_viec
    const updated = staffList.map((nv: NhanVien) => (nv.id === id ? { ...nv, dang_lam_viec: newStatus } : nv))

    try {
      await saveStaffMutation.mutateAsync(updated)
      showToast("Đã " + (newStatus ? 'kích hoạt làm việc' : 'đánh dấu nghỉ') + " cho " + target.ho_ten + "!")
    } catch (err: any) {
      showToast(err.message || 'Không thể thay đổi trạng thái làm việc', 'error')
    }
  }

  const handleDeleteStaff = async (id: string, name: string) => {
    if (
      await confirmDialog({
        title: 'Xóa nhân viên?',
        subject: name,
        description: 'sẽ ẩn khỏi danh sách. Bill và báo cáo cũ vẫn bảo lưu đúng tên nhân sự.',
        confirmLabel: 'Xóa nhân viên',
      })
    ) {
      const updated = staffList.filter((nv: NhanVien) => nv.id !== id)
      try {
        await saveStaffMutation.mutateAsync(updated)
        showToast("Đã xóa nhân viên " + name + " thành công!")
      } catch (err: any) {
        showToast(err.message || 'Không thể xóa nhân viên', 'error')
      }
    }
  }

  const handleSyncWithAccounts = async () => {
    if (!accounts || accounts.length === 0) {
      showToast('Không tìm thấy tài khoản hệ thống để đồng bộ.', 'error')
      return
    }

    if (
      !(await confirmDialog({
        title: 'Đồng bộ nhân viên theo tài khoản?',
        description: 'Hệ thống lọc trùng và cập nhật danh sách nhân viên theo danh sách tài khoản.',
        confirmLabel: 'Đồng bộ',
        danger: false,
      }))
    ) {
      return
    }

    const syncedMap = new Map<string, NhanVien>()

    for (const nv of staffList) {
      const cleanName = nv.ho_ten.trim()
      if (cleanName && !syncedMap.has(cleanName.toLowerCase())) {
        syncedMap.set(cleanName.toLowerCase(), nv)
      }
    }

    for (const acc of accounts) {
      if (acc.ho_ten && acc.ho_ten.trim()) {
        const cleanName = acc.ho_ten.trim()
        const lower = cleanName.toLowerCase()
        if (!syncedMap.has(lower)) {
          syncedMap.set(lower, {
            id: acc.nhan_vien_id || ("nv-" + Date.now() + "-" + Math.random().toString(36).substring(2, 6)),
            ho_ten: cleanName,
            sdt: '',
            bac_tho: acc.vai_tro === 'chu_tiem' ? 'Thợ Chính (Master)' : 'Thợ Lành nghề',
            ty_le_hh_mac_dinh: 0.10,
            luong_cung: 4000000,
            ngay_vao_lam: new Date().toISOString().split('T')[0],
            dang_lam_viec: acc.is_active,
          })
        }
      }
    }

    const syncedList = Array.from(syncedMap.values())
    try {
      await saveStaffMutation.mutateAsync(syncedList)
      showToast("Đã đồng bộ thành công " + syncedList.length + " nhân viên chuẩn theo tài khoản!")
    } catch (err: any) {
      showToast(err.message || 'Không thể đồng bộ danh sách nhân viên', 'error')
    }
  }

  const activeStaff = staffList.filter((s) => s.dang_lam_viec)
  const inactiveStaff = staffList.filter((s) => !s.dang_lam_viec)

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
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
                <li aria-current="page">Nhân Viên</li>
              </ol>
            </nav>
            <h1 className="ts-page-header__title">Quản Lý Nhân Viên</h1>
            <p className="ts-page-header__meta">
              Thêm mới, sửa hồ sơ, phân cấp bậc thợ, mức lương cứng và đồng bộ danh sách nhân viên salon.
            </p>
          </div>

          <div className="ts-page-header__actions">
            <button
              onClick={handleSyncWithAccounts}
              disabled={saveStaffMutation.isPending}
              className="ts-btn ts-btn--secondary"
              title="Tự động lọc trùng và đồng bộ nhân viên theo Tài Khoản"
            >
              <RefreshCw className={saveStaffMutation.isPending ? 'animate-spin' : ''} />
              <span>Đồng Bộ Theo Tài Khoản</span>
            </button>
            <button
              onClick={() => setShowAddModal(true)}
              className="ts-btn ts-btn--primary ts-btn--lg"
            >
              <Plus />
              <span>Thêm Nhân Viên</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. Staff Table */}
      <div className="ts-table-card border border-slate-200 dark:border-slate-800 shadow-2xs">
        <div className="ts-table-card__head">
          <div>
            <h2 className="ts-table-card__title">Danh Sách Nhân Viên & Kỹ Thuật Viên</h2>
            <p className="ts-table-card__desc">
              Bậc thợ, lương cứng thỏa thuận và tỷ lệ hoa hồng mặc định khi thực hiện dịch vụ
            </p>
          </div>
          <div className="text-xs text-[var(--ink-muted)]">
            Tổng cộng <strong>{staffList.length}</strong> nhân sự
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="ts-table">
            <thead>
              <tr>
                <th>Họ và Tên</th>
                <th>Cấp Bậc & Lương 1h</th>
                <th className="is-num">Lương Cứng (VND)</th>
                <th className="is-num">Tỷ Lệ HH Mặc Định</th>
                <th>Trạng Thái Làm Việc</th>
                <th className="text-center">Thao Tác</th>
              </tr>
            </thead>
            <tbody>
              {staffList.map((nv) => (
                <tr key={nv.id}>
                  <td>
                    <div className="font-bold text-[var(--ink)] flex items-center gap-1.5 flex-wrap">
                      <span>{nv.ten_hien_thi ? nv.ten_hien_thi : nv.ho_ten}</span>
                      {nv.ten_hien_thi && (
                        <span className="text-[11px] font-normal is-muted">({nv.ho_ten})</span>
                      )}
                    </div>
                    <div className="text-[12px] is-muted">{nv.sdt || 'Chưa cập nhật SĐT'}</div>
                  </td>
                  <td>
                    <span className="ts-badge ts-badge--info">
                      {nv.bac_tho}
                    </span>
                    <div className="text-[11px] font-mono font-bold text-amber-600 dark:text-amber-400 mt-1">
                      {formatVND(nv.luong_theo_gio || 35000)} đ/h
                    </div>
                  </td>
                  <td className="is-num font-bold">
                    {formatVND(nv.luong_cung || 0)} đ
                  </td>
                  <td className="is-num font-bold text-[var(--success-text)]">
                    {((nv.ty_le_hh_mac_dinh || 0) * 100).toFixed(0)}%
                  </td>
                  <td>
                    {nv.dang_lam_viec ? (
                      <span className="ts-badge ts-badge--success">
                        <ShieldCheck className="w-3.5 h-3.5 inline mr-1" />
                        Đang Làm Việc
                      </span>
                    ) : (
                      <span className="ts-badge ts-badge--neutral">
                        <UserX className="w-3.5 h-3.5 inline mr-1" />
                        Đã Nghỉ Việc
                      </span>
                    )}
                  </td>
                  <td className="text-center">
                    <div className="inline-flex items-center gap-2">
                      <button
                        onClick={() => setEditingStaff({ ...nv })}
                        className="ts-btn ts-btn--ghost ts-btn--sm"
                        title="Sửa thông tin"
                      >
                        <Edit3 />
                        <span>Sửa</span>
                      </button>
                      <button
                        onClick={() => handleToggleWorkingState(nv.id)}
                        className="ts-btn ts-btn--secondary ts-btn--sm"
                        title="Thay đổi trạng thái"
                      >
                        {nv.dang_lam_viec ? 'Đánh dấu nghỉ' : 'Kích hoạt'}
                      </button>
                      <button
                        onClick={() => handleDeleteStaff(nv.id, nv.ho_ten)}
                        className="ts-btn ts-btn--danger ts-btn--sm"
                        title="Xóa nhân viên khỏi hệ thống"
                      >
                        <Trash2 />
                        <span>Xóa</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {staffList.length === 0 && (
                <tr>
                  <td colSpan={6} className="ts-table__empty">
                    Chưa có nhân viên nào trên hệ thống. Bấm nút &quot;Thêm Nhân Viên&quot; hoặc &quot;Đồng Bộ Theo Tài Khoản&quot; để tạo mới.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. Add Staff Modal */}
      {showAddModal && (
        <div className="ts-modal-backdrop">
          <div className="ts-modal-dialog p-6 max-w-md w-full space-y-4">
            <h3 className="text-base font-bold text-[var(--ink)]">Thêm Nhân Viên Mới</h3>
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="ts-field">
                  <label className="ts-field__label">
                    Họ và Tên <span className="text-[var(--danger)]">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="Ví dụ: Phạm Nhật Linh"
                    value={hoTen}
                    onChange={(e) => setHoTen(e.target.value)}
                    className="ts-input"
                    autoFocus
                  />
                </div>
                <div className="ts-field">
                  <label className="ts-field__label">
                    Tên Hiển Thị (Gọi tại tiệm)
                  </label>
                  <input
                    type="text"
                    placeholder="Ví dụ: Thố, Lan, Vy..."
                    value={tenHienThi}
                    onChange={(e) => setTenHienThi(e.target.value)}
                    className="ts-input font-bold text-amber-700 dark:text-amber-400"
                  />
                </div>
              </div>
              <p className="text-[11px] text-slate-500 -mt-2">
                * Tên hiển thị ngắn gọn sẽ được ưu tiên xuất hiện trên Bill, Popover chọn thợ, Hóa đơn in...
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div className="ts-field">
                  <label className="ts-field__label">Số Điện Thoại</label>
                  <input
                    type="text"
                    placeholder="0912***"
                    value={sdt}
                    onChange={(e) => setSdt(e.target.value)}
                    className="ts-input"
                  />
                </div>
                <div className="ts-field">
                  <label className="ts-field__label">Cấp Bậc Nhân Sự</label>
                  <select
                    aria-label="Chọn Bậc Thợ Nhân Viên"
                    value={capBacId}
                    onChange={(e) => handleSelectCapBac(e.target.value)}
                    className="ts-input font-semibold"
                  >
                    <option value="">-- Chọn Cấp Bậc --</option>
                    {capBacList.map((cb) => (
                      <option key={cb.id} value={cb.id}>
                        {cb.ten_cap_bac} ({formatVND(cb.luong_theo_gio || 0)} đ/h)
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="ts-field">
                  <label className="ts-field__label">Lương 1 Giờ (đ/h)</label>
                  <input
                    type="text"
                    placeholder="35.000"
                    value={formatVND(luongTheoGio)}
                    onChange={(e) => setLuongTheoGio(parseVND(e.target.value))}
                    className="ts-input ts-num font-bold text-amber-600"
                  />
                </div>
                <div className="ts-field">
                  <label className="ts-field__label">Tỷ Lệ HH Mặc Định</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="1"
                    value={tyLeHh}
                    onChange={(e) => setTyLeHh(Number(e.target.value))}
                    className="ts-input ts-num font-bold"
                  />
                </div>
              </div>
              <div className="ts-field">
                <label className="ts-field__label">Lương Cứng Tháng (Tham khảo VND)</label>
                <input
                  type="text"
                  placeholder="5.000.000"
                  value={formatVND(luongCung)}
                  onChange={(e) => setLuongCung(parseVND(e.target.value))}
                  className="ts-input ts-num font-bold"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border)]">
              <button
                onClick={() => setShowAddModal(false)}
                className="ts-btn ts-btn--ghost"
                disabled={saveStaffMutation.isPending}
              >
                Hủy
              </button>
              <button
                onClick={handleAddStaff}
                disabled={saveStaffMutation.isPending}
                className="ts-btn ts-btn--primary"
              >
                {saveStaffMutation.isPending ? 'Đang lưu…' : 'Lưu Hồ Sơ'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. Edit Staff Modal */}
      {editingStaff && (
        <div className="ts-modal-backdrop">
          <div className="ts-modal-dialog p-6 max-w-md w-full space-y-4">
            <h3 className="text-base font-bold text-[var(--ink)]">
              Sửa Hồ Sơ Nhân Viên: {editingStaff.ten_hien_thi ? `${editingStaff.ten_hien_thi} (${editingStaff.ho_ten})` : editingStaff.ho_ten}
            </h3>
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="ts-field">
                  <label className="ts-field__label">
                    Họ và Tên <span className="text-[var(--danger)]">*</span>
                  </label>
                  <input
                    type="text"
                    value={editingStaff.ho_ten}
                    onChange={(e) => setEditingStaff({ ...editingStaff, ho_ten: e.target.value })}
                    className="ts-input"
                    autoFocus
                  />
                </div>
                <div className="ts-field">
                  <label className="ts-field__label">
                    Tên Hiển Thị (Gọi tại tiệm)
                  </label>
                  <input
                    type="text"
                    placeholder="Ví dụ: Thố, Lan, Vy..."
                    value={editingStaff.ten_hien_thi || ''}
                    onChange={(e) => setEditingStaff({ ...editingStaff, ten_hien_thi: e.target.value })}
                    className="ts-input font-bold text-amber-700 dark:text-amber-400"
                  />
                </div>
              </div>
              <p className="text-[11px] text-slate-500 -mt-2">
                * Tên hiển thị ngắn gọn sẽ được ưu tiên xuất hiện trên Bill, Popover chọn thợ, Hóa đơn in...
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div className="ts-field">
                  <label className="ts-field__label">Số Điện Thoại</label>
                  <input
                    type="text"
                    value={editingStaff.sdt}
                    onChange={(e) => setEditingStaff({ ...editingStaff, sdt: e.target.value })}
                    className="ts-input"
                  />
                </div>
                <div className="ts-field">
                  <label className="ts-field__label">Cấp Bậc Nhân Sự</label>
                  <select
                    aria-label="Chọn Bậc Thợ Cập Nhật"
                    value={editingStaff.cap_bac_id || ''}
                    onChange={(e) => handleSelectCapBacForEditing(e.target.value)}
                    className="ts-input font-semibold"
                  >
                    <option value="">-- Chọn Cấp Bậc --</option>
                    {capBacList.map((cb) => (
                      <option key={cb.id} value={cb.id}>
                        {cb.ten_cap_bac} ({formatVND(cb.luong_theo_gio || 0)} đ/h)
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="ts-field">
                  <label className="ts-field__label">Lương 1 Giờ (đ/h)</label>
                  <input
                    type="text"
                    placeholder="35.000"
                    value={formatVND(editingStaff.luong_theo_gio || 35000)}
                    onChange={(e) =>
                      setEditingStaff({ ...editingStaff, luong_theo_gio: parseVND(e.target.value) })
                    }
                    className="ts-input ts-num font-bold text-amber-600"
                  />
                </div>
                <div className="ts-field">
                  <label className="ts-field__label">Tỷ Lệ HH Mặc Định</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="1"
                    value={editingStaff.ty_le_hh_mac_dinh}
                    onChange={(e) =>
                      setEditingStaff({ ...editingStaff, ty_le_hh_mac_dinh: Number(e.target.value) })
                    }
                    className="ts-input ts-num font-bold"
                  />
                </div>
              </div>
              <div className="ts-field">
                <label className="ts-field__label">Lương Cứng Tháng (Tham khảo VND)</label>
                <input
                  type="text"
                  placeholder="5.000.000"
                  value={formatVND(editingStaff.luong_cung)}
                  onChange={(e) =>
                    setEditingStaff({ ...editingStaff, luong_cung: parseVND(e.target.value) })
                  }
                  className="ts-input ts-num font-bold"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border)]">
              <button
                onClick={() => setEditingStaff(null)}
                className="ts-btn ts-btn--ghost"
                disabled={saveStaffMutation.isPending}
              >
                Hủy
              </button>
              <button
                onClick={handleUpdateStaff}
                disabled={saveStaffMutation.isPending}
                className="ts-btn ts-btn--primary"
              >
                {saveStaffMutation.isPending ? 'Đang cập nhật…' : 'Cập Nhật Hồ Sơ'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
