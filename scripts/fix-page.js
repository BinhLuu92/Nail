const fs = require('fs');
const path = require('path');

const fileContent = `'use client'

import { useState } from 'react'
import { useConfirm } from '@/components/ui/ConfirmDialog'
import { UserCheck, Plus, ShieldCheck, UserX, Edit3, Trash2, RefreshCw } from 'lucide-react'
import { formatVND, parseVND } from '@/lib/format-utils'
import { NhanVien } from '@/lib/bill-store'
import { useStaffQuery, useSaveStaffMutation, useAccountsQuery } from '@/hooks/use-queries'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { useToast } from '@/components/ui/Toast'

export default function StaffPage() {
  const { data: staffList = [], isLoading } = useStaffQuery()
  const { data: accounts = [] } = useAccountsQuery()
  const saveStaffMutation = useSaveStaffMutation()

  const [showAddModal, setShowAddModal] = useState(false)
  const [hoTen, setHoTen] = useState('')
  const [sdt, setSdt] = useState('')
  const [bacTho, setBacTho] = useState('Thợ Lành nghề')
  const [tyLeHh, setTyLeHh] = useState(0.10)
  const [luongCung, setLuongCung] = useState(4000000)

  const [editingStaff, setEditingStaff] = useState(null)

  const { showToast: pushToast } = useToast()
  const confirmDialog = useConfirm()
  const showToast = (message, type = 'success') => pushToast(message, type)

  if (isLoading) {
    return <LoadingSpinner label="Đang tải danh sách nhân viên..." minHeight="min-h-[400px]" />
  }

  const handleAddStaff = async () => {
    if (!hoTen.trim()) {
      showToast('Sếp vui lòng nhập Họ và Tên nhân viên!', 'error')
      return
    }

    const newStaff = {
      id: "nv-" + Date.now(),
      ho_ten: hoTen.trim(),
      sdt: sdt.trim(),
      bac_tho: bacTho,
      ty_le_hh_mac_dinh: tyLeHh,
      luong_cung: Math.round(luongCung),
      ngay_vao_lam: new Date().toISOString().split('T')[0],
      dang_lam_viec: true,
    }

    const updated = [...staffList, newStaff]
    try {
      await saveStaffMutation.mutateAsync(updated)
      showToast("Đã thêm thành công nhân viên " + hoTen.trim() + "!")
      setHoTen('')
      setSdt('')
      setShowAddModal(false)
    } catch (err) {
      showToast(err.message || 'Không thể lưu nhân viên mới', 'error')
    }
  }

  const handleUpdateStaff = async () => {
    if (!editingStaff || !editingStaff.ho_ten.trim()) {
      showToast('Sếp vui lòng nhập Họ và Tên nhân viên!', 'error')
      return
    }

    const updated = staffList.map((nv) => (nv.id === editingStaff.id ? editingStaff : nv))
    try {
      await saveStaffMutation.mutateAsync(updated)
      showToast("Đã cập nhật hồ sơ " + editingStaff.ho_ten.trim() + "!")
      setEditingStaff(null)
    } catch (err) {
      showToast(err.message || 'Không thể cập nhật hồ sơ nhân viên', 'error')
    }
  }

  const handleToggleWorkingState = async (id) => {
    const target = staffList.find((s) => s.id === id)
    if (!target) return

    const newStatus = !target.dang_lam_viec
    const updated = staffList.map((nv) => (nv.id === id ? { ...nv, dang_lam_viec: newStatus } : nv))

    try {
      await saveStaffMutation.mutateAsync(updated)
      showToast("Đã " + (newStatus ? 'kích hoạt làm việc' : 'đánh dấu nghỉ') + " cho " + target.ho_ten + "!")
    } catch (err) {
      showToast(err.message || 'Không thể thay đổi trạng thái làm việc', 'error')
    }
  }

  const handleDeleteStaff = async (id, name) => {
    if (await confirmDialog({ title: 'Xoá nhân viên?', subject: name, description: 'sẽ ẩn khỏi danh sách. Bill và báo cáo cũ vẫn giữ tên.', confirmLabel: 'Xoá nhân viên' })) {
      const updated = staffList.filter((nv) => nv.id !== id)
      try {
        await saveStaffMutation.mutateAsync(updated)
        showToast("Đã xóa nhân viên " + name + " thành công!")
      } catch (err) {
        showToast(err.message || 'Không thể xóa nhân viên', 'error')
      }
    }
  }

  const handleSyncWithAccounts = async () => {
    if (!accounts || accounts.length === 0) {
      showToast('Không tìm thấy tài khoản hệ thống để đồng bộ.', 'error')
      return
    }

    if (!(await confirmDialog({ title: 'Đồng bộ nhân viên theo tài khoản?', description: 'Hệ thống lọc trùng và cập nhật danh sách nhân viên theo danh sách tài khoản.', confirmLabel: 'Đồng bộ', danger: false }))) {
      return
    }

    const syncedMap = new Map()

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
    } catch (err) {
      showToast(err.message || 'Không thể đồng bộ danh sách nhân viên', 'error')
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="ts-card p-0 overflow-hidden">
        <div className="ts-page-header">
          <div>
            <div className="ts-page-header__eyebrow">
              <UserCheck />
              <span>THS-005 • DANH MỤC NHÂN VIÊN</span>
            </div>
            <h1 className="ts-page-header__title">Quản Lý Nhân Viên</h1>
            <p className="ts-page-header__meta">
              Thêm mới, sửa hồ sơ, xóa nhân viên và đồng bộ theo danh sách tài khoản hệ thống.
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

      {/* Add Staff Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="ts-card max-w-md w-full space-y-4">
            <h3 className="ts-table-card__title">Thêm Nhân Viên Mới</h3>
            <div className="space-y-3">
              <div className="ts-field">
                <label className="ts-field__label">
                  Họ và Tên <span className="req">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Ví dụ: Hoàng Kim Hoa"
                  value={hoTen}
                  onChange={(e) => setHoTen(e.target.value)}
                  className="ts-input font-semibold"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="ts-field">
                  <label className="ts-field__label">Số Điện Thoại</label>
                  <input
                    type="text"
                    placeholder="0912***"
                    value={sdt}
                    onChange={(e) => setSdt(e.target.value)}
                    className="ts-input ts-num"
                  />
                </div>
                <div className="ts-field">
                  <label className="ts-field__label">Bậc Thợ</label>
                  <select
                    aria-label="Chọn Bậc Thợ Nhân Viên"
                    value={bacTho}
                    onChange={(e) => setBacTho(e.target.value)}
                    className="ts-input font-semibold"
                  >
                    <option value="Thợ Chính (Master)">Thợ Chính (Master)</option>
                    <option value="Thợ Lành nghề">Thợ Lành nghề</option>
                    <option value="Thợ Phụ">Thợ Phụ</option>
                    <option value="Học Việc">Học Việc</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="ts-field">
                  <label className="ts-field__label">Tỷ Lệ HH Mặc Định</label>
                  <input
                    type="number"
                    step="0.01"
                    value={tyLeHh}
                    onChange={(e) => setTyLeHh(Number(e.target.value))}
                    className="ts-input ts-num font-semibold"
                  />
                </div>
                <div className="ts-field">
                  <label className="ts-field__label">Lương Cứng (VND)</label>
                  <input
                    type="text"
                    placeholder="5.000.000"
                    value={formatVND(luongCung)}
                    onChange={(e) => setLuongCung(parseVND(e.target.value))}
                    className="ts-input ts-num font-semibold"
                  />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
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
                {saveStaffMutation.isPending ? 'Đang lưu...' : 'Lưu Hồ Sơ'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Staff Modal */}
      {editingStaff && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="ts-card max-w-md w-full space-y-4">
            <h3 className="ts-table-card__title">Sửa Hồ Sơ Nhân Viên: {editingStaff.ho_ten}</h3>
            <div className="space-y-3">
              <div className="ts-field">
                <label className="ts-field__label">
                  Họ và Tên <span className="req">*</span>
                </label>
                <input
                  type="text"
                  value={editingStaff.ho_ten}
                  onChange={(e) => setEditingStaff({ ...editingStaff, ho_ten: e.target.value })}
                  className="ts-input font-semibold"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="ts-field">
                  <label className="ts-field__label">Số Điện Thoại</label>
                  <input
                    type="text"
                    value={editingStaff.sdt}
                    onChange={(e) => setEditingStaff({ ...editingStaff, sdt: e.target.value })}
                    className="ts-input ts-num"
                  />
                </div>
                <div className="ts-field">
                  <label className="ts-field__label">Bậc Thợ</label>
                  <select
                    aria-label="Chọn Bậc Thợ Cập Nhật"
                    value={editingStaff.bac_tho}
                    onChange={(e) => setEditingStaff({ ...editingStaff, bac_tho: e.target.value })}
                    className="ts-input font-semibold"
                  >
                    <option value="Thợ Chính (Master)">Thợ Chính (Master)</option>
                    <option value="Thợ Lành nghề">Thợ Lành nghề</option>
                    <option value="Thợ Phụ">Thợ Phụ</option>
                    <option value="Học Việc">Học Việc</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="ts-field">
                  <label className="ts-field__label">Tỷ Lệ HH Mặc Định</label>
                  <input
                    type="number"
                    step="0.01"
                    value={editingStaff.ty_le_hh_mac_dinh}
                    onChange={(e) => setEditingStaff({ ...editingStaff, ty_le_hh_mac_dinh: Number(e.target.value) })}
                    className="ts-input ts-num font-semibold"
                  />
                </div>
                <div className="ts-field">
                  <label className="ts-field__label">Lương Cứng (VND)</label>
                  <input
                    type="text"
                    placeholder="5.000.000"
                    value={formatVND(editingStaff.luong_cung)}
                    onChange={(e) => setEditingStaff({ ...editingStaff, luong_cung: parseVND(e.target.value) })}
                    className="ts-input ts-num font-semibold"
                  />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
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
                {saveStaffMutation.isPending ? 'Đang cập nhật...' : 'Cập Nhật Hồ Sơ'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Staff Table */}
      <div className="ts-table-card">
        <div className="overflow-x-auto">
          <table className="ts-table">
            <thead>
              <tr>
                <th>Họ và Tên</th>
                <th>Bậc Thợ</th>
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
                    <div className="font-bold text-slate-900">{nv.ho_ten}</div>
                    <div className="text-[12px] is-muted ts-num">{nv.sdt || 'Chưa cập nhật SĐT'}</div>
                  </td>
                  <td>
                    <span className="ts-badge ts-badge--info">
                      {nv.bac_tho}
                    </span>
                  </td>
                  <td className="is-num font-bold">
                    {(nv.luong_cung || 0).toLocaleString('vi-VN')} đ
                  </td>
                  <td className="is-num font-bold text-emerald-600">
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
                    <div className="flex items-center justify-center gap-2">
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
                    Chưa có nhân viên nào trên hệ thống. Bấm nút "Thêm Nhân Viên" hoặc "Đồng Bộ Theo Tài Khoản" để tạo mới.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
`;

const targetPath = path.join(__dirname, '../src/app/danh-muc/nhan-vien/page.tsx');
fs.writeFileSync(targetPath, fileContent, 'utf-8');
console.log('Successfully written file:', targetPath);
