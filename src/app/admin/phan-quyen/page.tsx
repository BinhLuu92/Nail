'use client'

import { useState, useEffect } from 'react'
import { useConfirm } from '@/components/ui/ConfirmDialog'
import { Key, Save, RotateCcw, ShieldCheck, HelpCircle, Plus, Edit3, Trash2, CheckCircle2, X, Shield, Lock, Layers } from 'lucide-react'
import { 
  defaultPermissions,
  PermissionMatrix,
  addSystemLog,
  RoleItem
} from '@/lib/bill-store'
import { usePermissionsQuery, useSavePermissionsMutation, useAccountsQuery } from '@/hooks/use-queries'

import { useToast } from '@/components/ui/Toast'

const permissionLabels: Record<keyof PermissionMatrix, { title: string; desc: string; category: string }> = {
  xem_bao_cao_tong: {
    title: 'Xem báo cáo doanh thu tổng',
    desc: 'Xem báo cáo tài chính, lợi nhuận ròng toàn cửa hàng',
    category: 'Báo Cáo & Tài Chính'
  },
  xem_doanh_so_ca_nhan: {
    title: 'Xem doanh số cá nhân',
    desc: 'Cho phép nhân viên tự xem doanh số và hoa hồng tích lũy của mình',
    category: 'Báo Cáo & Tài Chính'
  },
  tao_su_bill: {
    title: 'Tạo & Sửa Bill',
    desc: 'Tạo hóa đơn mới, thêm dịch vụ, sửa giá hoặc chỉnh thông tin thanh toán',
    category: 'Nghiệp Vụ Hóa Đơn'
  },
  dien_thong_tin_hoan_tien: {
    title: 'Điền thông tin hoàn tiền',
    desc: 'Được phép nhập số tiền hoàn trả khách và lý do hoàn tiền trên bill',
    category: 'Nghiệp Vụ Hóa Đơn'
  },
  xoa_bill: {
    title: 'Xóa / Ẩn Bill (Soft Delete)',
    desc: 'Được quyền soft delete hóa đơn, ẩn khỏi danh sách chính và điều chỉnh doanh số',
    category: 'Nghiệp Vụ Hóa Đơn'
  },
  quan_ly_ca: {
    title: 'Quản lý Ca & Quỹ tiền mặt',
    desc: 'Mở/kết ca, đếm két, lập phiếu thu chi & bàn giao tiền',
    category: 'Vận Hành & Sổ Quỹ'
  },
  quan_ly_khach_hang: {
    title: 'Quản lý Khách hàng & Thẻ VIP',
    desc: 'Xem thông tin khách hàng, lịch sử dịch vụ & nạp thẻ VIP',
    category: 'Vận Hành & Sổ Quỹ'
  },
  quan_ly_kho: {
    title: 'Quản lý Kho vật tư',
    desc: 'Xem danh mục vật tư, nhập/xuất kho và kiểm kê tồn kho',
    category: 'Vận Hành & Sổ Quỹ'
  },
  quan_ly_dich_vu: {
    title: 'Quản lý Danh mục Dịch vụ & Voucher',
    desc: 'Thêm/sửa/xóa dịch vụ, nhóm dịch vụ và mã giảm giá voucher',
    category: 'Quản Trị Hệ Thống'
  },
  quan_ly_nhan_vien: {
    title: 'Quản lý Nhân viên & Chấm công',
    desc: 'Quản lý danh sách thợ, phân ca làm việc, chấm công và bảng lương',
    category: 'Quản Trị Hệ Thống'
  },
  quan_ly_tai_khoan: {
    title: 'Quản lý Tài khoản & Phân quyền',
    desc: 'Thêm/sửa tài khoản đăng nhập và cấu hình ma trận phân quyền hệ thống',
    category: 'Quản Trị Hệ Thống'
  },
  xem_log_he_thong: {
    title: 'Xem log hệ thống',
    desc: 'Xem nhật ký thay đổi dữ liệu và lịch sử log kỹ thuật API/RLS',
    category: 'Quản Trị Hệ Thống'
  },
  quan_ly_chi_tieu_chu: {
    title: 'Chi tiêu & Mua sắm Chủ tiệm',
    desc: 'Mua vật tư bằng tiền riêng của Chủ (không trừ két) và cấp quỹ tiền mặt cho tiệm',
    category: 'Vận Hành & Sổ Quỹ'
  },
}

const emptyPermissions: PermissionMatrix = {
  xem_bao_cao_tong: false,
  xem_doanh_so_ca_nhan: true,
  tao_su_bill: false,
  dien_thong_tin_hoan_tien: false,
  xoa_bill: false,
  quan_ly_ca: false,
  quan_ly_khach_hang: false,
  quan_ly_kho: false,
  quan_ly_dich_vu: false,
  quan_ly_nhan_vien: false,
  quan_ly_tai_khoan: false,
  xem_log_he_thong: false,
  quan_ly_chi_tieu_chu: false,
}

export default function PermissionMatrixPage() {
  const { data: serverPermissions, isLoading } = usePermissionsQuery()
  const { data: accounts = [] } = useAccountsQuery()
  const savePermissionsMutation = useSavePermissionsMutation()

  const [rolesMap, setRolesMap] = useState<Record<string, RoleItem>>(() => {
    return {
      chu_tiem: {
        vai_tro: 'chu_tiem',
        ten_vai_tro: 'Chủ Tiệm',
        mo_ta: 'Toàn quyền quản trị hệ thống',
        is_system: true,
        permissions: defaultPermissions.chu_tiem
      },
      le_tan: {
        vai_tro: 'le_tan',
        ten_vai_tro: 'Lễ Tân',
        mo_ta: 'Đón tiếp khách hàng, tạo bill, quản lý ca',
        is_system: true,
        permissions: defaultPermissions.le_tan
      },
      ky_thuat_vien: {
        vai_tro: 'ky_thuat_vien',
        ten_vai_tro: 'Kỹ Thuật Viên',
        mo_ta: 'Thực hiện dịch vụ và xem doanh số cá nhân',
        is_system: true,
        permissions: defaultPermissions.ky_thuat_vien
      }
    }
  })

  // Role Edit/Create Modal state
  const [editingRole, setEditingRole] = useState<RoleItem | null>(null)
  const [isNewRoleModal, setIsNewRoleModal] = useState(false)
  const [formRoleCode, setFormRoleCode] = useState('')
  const [formRoleName, setFormRoleName] = useState('')
  const [formRoleDesc, setFormRoleDesc] = useState('')
  const [formPermissions, setFormPermissions] = useState<PermissionMatrix>({ ...emptyPermissions })
  const [isSubmittingRole, setIsSubmittingRole] = useState(false)

  const { showToast: pushToast } = useToast()
  const confirmDialog = useConfirm()
  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => pushToast(message, type)

  useEffect(() => {
    if (serverPermissions && typeof serverPermissions === 'object') {
      const parsedMap: Record<string, RoleItem> = {}
      for (const k of Object.keys(serverPermissions)) {
        const item = serverPermissions[k]
        const isOwnerRole = k === 'chu_tiem'
        parsedMap[k] = {
          vai_tro: k,
          ten_vai_tro: item.ten_vai_tro || (isOwnerRole ? 'Chủ Tiệm' : k === 'le_tan' ? 'Lễ Tân' : k === 'ky_thuat_vien' ? 'Kỹ Thuật Viên' : k),
          mo_ta: item.mo_ta || '',
          is_system: item.is_system !== undefined ? item.is_system : (isOwnerRole || k === 'le_tan' || k === 'ky_thuat_vien'),
          permissions: {
            xem_bao_cao_tong: Boolean(item.xem_bao_cao_tong),
            xem_doanh_so_ca_nhan: Boolean(item.xem_doanh_so_ca_nhan),
            tao_su_bill: Boolean(item.tao_su_bill),
            dien_thong_tin_hoan_tien: Boolean(item.dien_thong_tin_hoan_tien),
            xoa_bill: Boolean(item.xoa_bill),
            quan_ly_ca: Boolean(item.quan_ly_ca),
            quan_ly_khach_hang: Boolean(item.quan_ly_khach_hang),
            quan_ly_kho: Boolean(item.quan_ly_kho),
            quan_ly_dich_vu: Boolean(item.quan_ly_dich_vu),
            quan_ly_nhan_vien: Boolean(item.quan_ly_nhan_vien),
            quan_ly_tai_khoan: Boolean(item.quan_ly_tai_khoan),
            xem_log_he_thong: Boolean(item.xem_log_he_thong),
            quan_ly_chi_tieu_chu: isOwnerRole ? true : Boolean(item.quan_ly_chi_tieu_chu),
          }
        }
      }
      setRolesMap(parsedMap)
    }
  }, [serverPermissions])

  const roleList = Object.values(rolesMap)

  const handleOpenCreateModal = () => {
    setIsNewRoleModal(true)
    setEditingRole(null)
    setFormRoleCode('')
    setFormRoleName('')
    setFormRoleDesc('')
    setFormPermissions({ ...emptyPermissions, xem_doanh_so_ca_nhan: true, tao_su_bill: true })
  }

  const handleOpenEditModal = (role: RoleItem) => {
    setIsNewRoleModal(false)
    setEditingRole(role)
    setFormRoleCode(role.vai_tro)
    setFormRoleName(role.ten_vai_tro)
    setFormRoleDesc(role.mo_ta || '')
    setFormPermissions({ ...role.permissions })
  }

  const handleCloseModal = () => {
    setEditingRole(null)
    setIsNewRoleModal(false)
  }

  const handleToggleFormPermission = (key: keyof PermissionMatrix) => {
    if (!isNewRoleModal && editingRole?.vai_tro === 'chu_tiem' && (key === 'xem_bao_cao_tong' || key === 'xem_log_he_thong' || key === 'quan_ly_chi_tieu_chu')) {
      showToast('Không thể tắt quyền cốt lõi của Chủ Tiệm!', 'info')
      return
    }
    setFormPermissions(prev => ({
      ...prev,
      [key]: !prev[key]
    }))
  }

  const handleSelectAllFormPermissions = (val: boolean) => {
    const updated: PermissionMatrix = { ...formPermissions }
    for (const k of Object.keys(permissionLabels) as Array<keyof PermissionMatrix>) {
      if (!isNewRoleModal && editingRole?.vai_tro === 'chu_tiem' && (k === 'xem_bao_cao_tong' || k === 'xem_log_he_thong' || k === 'quan_ly_chi_tieu_chu')) {
        updated[k] = true
      } else {
        updated[k] = val
      }
    }
    setFormPermissions(updated)
  }

  const handleSaveRoleModal = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isSubmittingRole) return

    const trimmedName = formRoleName.trim()
    if (!trimmedName) {
      showToast('Tên vai trò không được trống!', 'error')
      return
    }

    let code = formRoleCode.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_')
    if (!code) {
      code = trimmedName.toLowerCase().replace(/[^a-z0-9_]/g, '_')
    }

    if (isNewRoleModal && rolesMap[code]) {
      showToast(`Mã vai trò "${code}" đã tồn tại! Vui lòng chọn tên/mã khác.`, 'error')
      return
    }

    setIsSubmittingRole(true)
    try {
      const updatedItem: RoleItem = {
        vai_tro: code,
        ten_vai_tro: trimmedName,
        mo_ta: formRoleDesc.trim(),
        is_system: isNewRoleModal ? false : (editingRole?.is_system || false),
        permissions: formPermissions
      }

      const newMap = {
        ...rolesMap,
        [code]: updatedItem
      }

      setRolesMap(newMap)
      await savePermissionsMutation.mutateAsync(newMap)

      addSystemLog({
        action: 'SUA_QUYEN',
        mo_ta: `${isNewRoleModal ? 'Tạo vai trò mới' : 'Cập nhật vai trò'} "${trimmedName}" (${code}) trong Danh mục vai trò`,
        nguoi_thuc_hien: 'Chủ tiệm',
        vai_tro: 'chu_tiem',
        doi_tuong_id: code
      })

      showToast(`Đã lưu thành công vai trò ${trimmedName}!`)
      handleCloseModal()
    } catch (err: any) {
      console.error('Lỗi lưu vai trò:', err)
      showToast(err.message || 'Lỗi lưu vai trò!', 'error')
    } finally {
      setIsSubmittingRole(false)
    }
  }

  const handleDeleteRole = async (roleCode: string, roleName: string) => {
    if (['chu_tiem', 'le_tan', 'ky_thuat_vien'].includes(roleCode)) {
      showToast('Không thể xóa các vai trò cốt lõi của hệ thống!', 'error')
      return
    }

    const assignedCount = accounts.filter(a => a.vai_tro === roleCode).length
    if (assignedCount > 0) {
      showToast(`Hiện có ${assignedCount} tài khoản đang dùng vai trò "${roleName}". Hãy đổi vai trò của các tài khoản này trước khi xóa!`, 'error')
      return
    }

    if (await confirmDialog({ title: 'Xóa vai trò?', subject: roleName, description: 'sẽ bị xóa khỏi hệ thống.', confirmLabel: 'Xóa vai trò' })) {
      try {
        const res = await fetch('/api/permissions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'DELETE_ROLE', vai_tro: roleCode })
        })

        if (!res.ok) {
          const err = await res.json()
          throw new Error(err.error || 'Lỗi xóa vai trò')
        }

        const newMap = { ...rolesMap }
        delete newMap[roleCode]
        setRolesMap(newMap)

        addSystemLog({
          action: 'SUA_QUYEN',
          mo_ta: `Xóa vai trò "${roleName}" (${roleCode}) khỏi Danh mục vai trò`,
          nguoi_thuc_hien: 'Chủ tiệm',
          vai_tro: 'chu_tiem',
          doi_tuong_id: roleCode
        })

        showToast(`Đã xóa vai trò ${roleName}.`)
      } catch (err: any) {
        showToast(err.message || 'Lỗi xóa vai trò!', 'error')
      }
    }
  }

  const handleCheckboxChangeMatrix = (roleCode: string, key: keyof PermissionMatrix) => {
    if (roleCode === 'chu_tiem' && (key === 'xem_bao_cao_tong' || key === 'xem_log_he_thong' || key === 'quan_ly_chi_tieu_chu')) {
      showToast('Không thể tắt quyền hệ thống của Chủ Tiệm!', 'info')
      return
    }
    
    const targetRole = rolesMap[roleCode]
    if (!targetRole) return

    const updatedPermissions = {
      ...targetRole.permissions,
      [key]: !targetRole.permissions[key]
    }

    const newMap = {
      ...rolesMap,
      [roleCode]: {
        ...targetRole,
        permissions: updatedPermissions
      }
    }

    setRolesMap(newMap)
  }

  const handleSaveAllMatrix = async () => {
    try {
      await savePermissionsMutation.mutateAsync(rolesMap)
      addSystemLog({
        action: 'SUA_QUYEN',
        mo_ta: `Cập nhật cấu hình ma trận phân quyền hệ thống`,
        nguoi_thuc_hien: 'Chủ tiệm',
        vai_tro: 'chu_tiem'
      })
      showToast('Đã lưu cấu hình ma trận phân quyền thành công!')
    } catch (err: any) {
      showToast(err.message || 'Lỗi lưu ma trận phân quyền!', 'error')
    }
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2 text-brand-gold mb-1">
            <Key className="w-4 h-4 text-brand-gold" />
            <span className="text-xs uppercase font-bold tracking-wider font-mono">THS-018 • DANH MỤC VAI TRÒ & PHÂN QUYỀN</span>
          </div>
          <h2 className="text-xl font-semibold text-foreground font-beauty">
            Danh Mục Vai Trò & Ma Trận Phân Quyền
          </h2>
          <p className="text-xs sm:text-sm text-muted font-medium mt-1">
            Tùy chỉnh danh mục vai trò (ví dụ: Thu Ngân, Quản Lý) và thiết lập trực tiếp quyền truy cập cho từng chức năng.
          </p>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={handleOpenCreateModal}
            className="flex items-center space-x-2 bg-brand-gold hover:bg-brand-gold-hover text-white px-4 py-2.5 text-xs font-bold rounded-xl transition-all cursor-pointer shadow-md"
          >
            <Plus className="w-4 h-4" />
            <span>+ Thêm Vai Trò Mới</span>
          </button>
          <button
            onClick={handleSaveAllMatrix}
            className="flex items-center space-x-2 fresh-btn-primary px-4 py-2.5 text-xs font-bold rounded-xl transition-all cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>Lưu Ma Trận Quyền</span>
          </button>
        </div>
      </div>

      {/* SECTION 1: DANH MỤC VAI TRÒ (ROLE CATALOG CARDS) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-foreground flex items-center space-x-2 font-beauty">
            <Layers className="w-4 h-4 text-brand-gold" />
            <span>Danh Mục Vai Trò Hệ Thống ({roleList.length})</span>
          </h3>
          <span className="text-xs text-muted">Sếp có thể nhấn nút "Sửa Quyền" để tích chọn quyền trực tiếp cho từng vai trò</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {roleList.map((r) => {
            const activePermCount = Object.values(r.permissions || {}).filter(Boolean).length
            const isSystem = r.is_system || ['chu_tiem', 'le_tan', 'ky_thuat_vien'].includes(r.vai_tro)
            const userCount = accounts.filter(a => a.vai_tro === r.vai_tro).length

            return (
              <div
                key={r.vai_tro}
                className="bg-surface rounded-xl border border-line p-4 space-y-3 hover:border-brand-gold/40 transition-all flex flex-col justify-between group shadow-xs"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between">
                    <div className="space-y-1">
                      <div className="flex items-center space-x-2">
                        <span className="font-extrabold text-foreground text-sm font-beauty">{r.ten_vai_tro}</span>
                        {isSystem ? (
                          <span className="text-[10px] bg-amber-50 text-amber-700 px-2 py-0.5 rounded border border-amber-200 font-bold inline-flex items-center gap-1">
                            <Lock className="w-2.5 h-2.5" /> Hệ Thống
                          </span>
                        ) : (
                          <span className="text-[10px] bg-purple-50 text-purple-700 px-2 py-0.5 rounded border border-purple-200 font-bold">
                            Tùy Chỉnh
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] font-mono text-muted block">Mã: {r.vai_tro}</span>
                    </div>

                    <span className="text-xs bg-rose-50 text-rose-700 font-bold px-2.5 py-1 rounded-lg border border-rose-200">
                      {activePermCount} / 13 Quyền
                    </span>
                  </div>

                  <p className="text-xs text-muted leading-relaxed line-clamp-2 min-h-[32px]">
                    {r.mo_ta || 'Chưa có mô tả vai trò.'}
                  </p>
                </div>

                <div className="pt-3 border-t border-line flex items-center justify-between text-xs">
                  <span className="text-muted font-medium">
                    👤 <strong className="text-foreground">{userCount}</strong> tài khoản
                  </span>

                  <div className="flex items-center space-x-1">
                    <button
                      onClick={() => handleOpenEditModal(r)}
                      className="flex items-center space-x-1 px-3 py-1.5 bg-brand-gold/10 hover:bg-brand-gold text-brand-gold hover:text-white font-bold rounded-lg transition-all cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Sửa Quyền</span>
                    </button>
                    {!isSystem && (
                      <button
                        onClick={() => handleDeleteRole(r.vai_tro, r.ten_vai_tro)}
                        className="p-1.5 text-rose-600 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                        title="Xóa vai trò"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* SECTION 2: MATRIX TABLE */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-foreground flex items-center space-x-2 font-beauty">
            <Key className="w-4 h-4 text-brand-gold" />
            <span>Ma Trận Phân Quyền Hàng Loạt</span>
          </h3>
        </div>

        <div className="bg-surface rounded-xl border border-line overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gradient-to-r from-zinc-50 to-rose-50/50 border-b border-line">
                  <th className="p-4 text-xs font-extrabold text-foreground uppercase tracking-wider min-w-[280px]">
                    Quyền Hạn / Tính Năng
                  </th>
                  {roleList.map(r => (
                    <th key={r.vai_tro} className="p-4 text-xs font-extrabold text-foreground text-center uppercase tracking-wider min-w-[120px]">
                      <div>{r.ten_vai_tro}</div>
                      <div className="text-[10px] font-mono text-muted font-normal lowercase">({r.vai_tro})</div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line text-xs">
                {(Object.keys(permissionLabels) as Array<keyof PermissionMatrix>).map((key) => {
                  const label = permissionLabels[key]
                  return (
                    <tr key={key} className="hover:bg-rose-50/20 transition-colors">
                      <td className="p-4">
                        <div className="space-y-0.5">
                          <span className="font-bold text-foreground block text-[13px]">{label.title}</span>
                          <span className="text-muted text-[11px] block">{label.desc}</span>
                        </div>
                      </td>

                      {roleList.map(r => {
                        const isChecked = Boolean(r.permissions?.[key])
                        const isDisabled = r.vai_tro === 'chu_tiem' && (key === 'xem_bao_cao_tong' || key === 'xem_log_he_thong' || key === 'quan_ly_chi_tieu_chu')

                        return (
                          <td key={r.vai_tro} className="p-4 text-center">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              disabled={isDisabled}
                              onChange={() => handleCheckboxChangeMatrix(r.vai_tro, key)}
                              className="w-4.5 h-4.5 rounded border-line-strong text-brand-gold focus:ring-brand-gold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                            />
                          </td>
                        )
                      })}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Info Card */}
      <div className="bg-rose-50/50 rounded-xl border border-line p-5 flex items-start space-x-3.5">
        <HelpCircle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
        <div className="space-y-1.5 text-xs text-muted">
          <h4 className="font-bold text-foreground">Hướng dẫn cấu hình Danh Mục Vai Trò & Phân Quyền:</h4>
          <ul className="list-disc pl-4 space-y-1">
            <li>
              Sếp có thể bấm <strong>"+ Thêm Vai Trò Mới"</strong> để khởi tạo bất kỳ vai trò nào (Ví dụ: Thu Ngân, Quản Lý, Lễ Tân Ca Tối...) và chọn tích quyền trực tiếp.
            </li>
            <li>
              Khi gán vai trò mới cho tài khoản tại trang <strong>Quản Lý Tài Khoản</strong>, hệ thống sẽ tự động áp dụng đúng tập quyền vừa cấu hình.
            </li>
            <li>
              <strong>Chủ Tiệm</strong> luôn được bảo vệ các quyền quản trị cốt lõi để đảm bảo hệ thống luôn vận hành an toàn.
            </li>
          </ul>
        </div>
      </div>

      {/* CREATE / EDIT ROLE MODAL */}
      {(isNewRoleModal || editingRole) && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-surface rounded-2xl border border-line max-w-2xl w-full p-6 space-y-5 shadow-2xl relative max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-line pb-3 shrink-0">
              <div className="flex items-center space-x-2">
                <ShieldCheck className="w-5 h-5 text-brand-gold" />
                <h3 className="font-bold text-base text-foreground font-beauty">
                  {isNewRoleModal ? 'Thêm Vai Trò Mới' : `Chỉnh Sửa Vai Trò: ${editingRole?.ten_vai_tro}`}
                </h3>
              </div>
              <button
                onClick={handleCloseModal}
                className="text-muted hover:text-foreground p-1 rounded-lg hover:bg-page transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveRoleModal} className="space-y-4 text-xs overflow-y-auto pr-1 flex-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="role_name" className="font-semibold text-muted block">Tên Vai Trò *</label>
                  <input
                    id="role_name"
                    type="text"
                    required
                    placeholder="Ví dụ: Thu Ngân, Quản Lý Cửa Hàng"
                    value={formRoleName}
                    onChange={(e) => {
                      setFormRoleName(e.target.value)
                      if (isNewRoleModal) {
                        setFormRoleCode(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_'))
                      }
                    }}
                    className="w-full bg-page border border-line rounded-xl px-3 py-2.5 text-foreground font-bold focus:outline-none focus:border-brand-gold"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="role_code" className="font-semibold text-muted block">Mã Vai Trò (System Code)</label>
                  <input
                    id="role_code"
                    type="text"
                    required
                    disabled={!isNewRoleModal}
                    placeholder="thu_ngan, quan_ly..."
                    value={formRoleCode}
                    onChange={(e) => setFormRoleCode(e.target.value)}
                    className="w-full bg-page border border-line rounded-xl px-3 py-2.5 text-foreground font-mono font-bold focus:outline-none focus:border-brand-gold disabled:opacity-50"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor="role_desc" className="font-semibold text-muted block">Mô Tả Nhiệm Vụ</label>
                <input
                  id="role_desc"
                  type="text"
                  placeholder="Mô tả công việc và phạm vi trách nhiệm của vai trò..."
                  value={formRoleDesc}
                  onChange={(e) => setFormRoleDesc(e.target.value)}
                  className="w-full bg-page border border-line rounded-xl px-3 py-2.5 text-foreground focus:outline-none focus:border-brand-gold"
                />
              </div>

              {/* PERMISSIONS CHECKBOX MATRIX INSIDE MODAL */}
              <div className="space-y-3 pt-2 border-t border-line">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-foreground text-sm flex items-center space-x-2">
                    <Key className="w-4 h-4 text-brand-gold" />
                    <span>Lựa Chọn Quyền Hạn Cho Vai Trò Này:</span>
                  </span>

                  <div className="flex items-center space-x-2">
                    <button
                      type="button"
                      onClick={() => handleSelectAllFormPermissions(true)}
                      className="text-[11px] text-brand-gold font-bold hover:underline cursor-pointer"
                    >
                      Chọn tất cả
                    </button>
                    <span className="text-muted">|</span>
                    <button
                      type="button"
                      onClick={() => handleSelectAllFormPermissions(false)}
                      className="text-[11px] text-muted font-bold hover:underline cursor-pointer"
                    >
                      Bỏ chọn tất cả
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(Object.keys(permissionLabels) as Array<keyof PermissionMatrix>).map((key) => {
                    const label = permissionLabels[key]
                    const isChecked = Boolean(formPermissions[key])
                    const isDisabled = !isNewRoleModal && editingRole?.vai_tro === 'chu_tiem' && (key === 'xem_bao_cao_tong' || key === 'xem_log_he_thong' || key === 'quan_ly_chi_tieu_chu')

                    return (
                      <label
                        key={key}
                        className={`p-3 rounded-xl border flex items-start space-x-3 transition-all cursor-pointer ${
                          isChecked ? 'bg-brand-gold/5 border-brand-gold/40' : 'bg-page border-line opacity-80'
                        } ${isDisabled ? 'cursor-not-allowed opacity-60' : ''}`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          disabled={isDisabled}
                          onChange={() => handleToggleFormPermission(key)}
                          className="mt-0.5 w-4 h-4 rounded border-line-strong text-brand-gold focus:ring-brand-gold cursor-pointer"
                        />
                        <div className="space-y-0.5 min-w-0 flex-1">
                          <span className="font-bold text-foreground block text-[12px]">{label.title}</span>
                          <span className="text-muted text-[10px] block leading-tight">{label.desc}</span>
                        </div>
                      </label>
                    )
                  })}
                </div>
              </div>

              <div className="flex items-center justify-end space-x-2 pt-4 border-t border-line shrink-0">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="px-4 py-2.5 rounded-xl border border-line text-muted font-bold hover:bg-page transition-colors cursor-pointer"
                >
                  Hủy Bỏ
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingRole}
                  className="flex items-center space-x-2 bg-brand-gold hover:bg-brand-gold-hover text-white px-5 py-2.5 rounded-xl font-bold transition-all cursor-pointer disabled:opacity-50"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isNewRoleModal ? 'Tạo Vai Trò & Lưu Quyền' : 'Cập Nhật Vai Trò & Quyền'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
