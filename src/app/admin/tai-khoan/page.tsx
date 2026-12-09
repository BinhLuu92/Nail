'use client'

import { useState } from 'react'
import { useConfirm } from '@/components/ui/ConfirmDialog'
import { UserCog, Plus, ShieldCheck, Trash2, Edit3, Sparkles, UserPlus, Loader2, X, CheckCircle2, Lock } from 'lucide-react'
import { 
  TaiKhoan, 
  NhanVien,
  addSystemLog
} from '@/lib/bill-store'
import { 
  useAccountsQuery, 
  useSaveAccountsMutation, 
  useStaffQuery, 
  useSaveStaffMutation,
  usePermissionsQuery 
} from '@/hooks/use-queries'

import { useToast } from '@/components/ui/Toast'
import { cleanStaffName } from '@/lib/format-utils'

export default function UserAccountsPage() {
  const { data: accounts = [], isLoading: isLoadingAccounts } = useAccountsQuery()
  const { data: staffListAll = [] } = useStaffQuery()
  const { data: serverRolesData = {} } = usePermissionsQuery()
  const saveAccountsMutation = useSaveAccountsMutation()
  const saveStaffMutation = useSaveStaffMutation()

  // Parse available roles list from server
  const roleKeys = Object.keys(serverRolesData)
  const roleList = roleKeys.length > 0 ? roleKeys.map(k => ({
    key: k,
    name: serverRolesData[k]?.ten_vai_tro || (k === 'chu_tiem' ? 'Chủ Tiệm' : k === 'le_tan' ? 'Lễ Tân' : k === 'ky_thuat_vien' ? 'Kỹ Thuật Viên' : k),
    mo_ta: serverRolesData[k]?.mo_ta || ''
  })) : [
    { key: 'chu_tiem', name: 'Chủ Tiệm', mo_ta: '' },
    { key: 'le_tan', name: 'Lễ Tân', mo_ta: '' },
    { key: 'ky_thuat_vien', name: 'Kỹ Thuật Viên', mo_ta: '' }
  ]

  const staffList = staffListAll.filter(nv => nv.dang_lam_viec)

  // Form state - Create Account
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('123456')
  const [fullName, setFullName] = useState('')
  const [role, setRole] = useState<string>('ky_thuat_vien')
  const [staffId, setStaffId] = useState('auto_create')
  
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Edit Modal State
  const [editingAccount, setEditingAccount] = useState<TaiKhoan | null>(null)
  const [editFullName, setEditFullName] = useState('')
  const [editPassword, setEditPassword] = useState('')
  const [editRole, setEditRole] = useState<string>('ky_thuat_vien')
  const [editStaffId, setEditStaffId] = useState<string>('')
  const [editIsActive, setEditIsActive] = useState<boolean>(true)
  const [isSavingEdit, setIsSavingEdit] = useState(false)

  const { showToast: pushToast } = useToast()
  const confirmDialog = useConfirm()
  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => pushToast(message, type)

  const handleOpenEditModal = (acc: TaiKhoan) => {
    setEditingAccount(acc)
    setEditFullName(acc.ho_ten || '')
    setEditPassword('')
    setEditRole(acc.vai_tro || 'ky_thuat_vien')
    setEditStaffId(acc.nhan_vien_id || '')
    setEditIsActive(acc.is_active !== undefined ? acc.is_active : true)
  }

  const handleCloseEditModal = () => {
    setEditingAccount(null)
    setEditFullName('')
    setEditPassword('')
    setEditRole('ky_thuat_vien')
    setEditStaffId('')
    setEditIsActive(true)
  }

  const handleSaveEditAccount = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingAccount || isSavingEdit) return

    const trimmedName = cleanStaffName(editFullName)
    if (!trimmedName) {
      showToast('Họ tên người dùng không được trống!', 'error')
      return
    }

    setIsSavingEdit(true)
    try {
      const updatedAccounts = accounts.map(a => {
        if (a.id === editingAccount.id) {
          return {
            ...a,
            ho_ten: trimmedName,
            vai_tro: editRole,
            nhan_vien_id: editStaffId || null,
            is_active: editIsActive,
            mat_khau: editPassword.trim() ? editPassword.trim() : a.mat_khau
          }
        }
        return a
      })

      await saveAccountsMutation.mutateAsync(updatedAccounts)

      addSystemLog({
        action: 'SUA_QUYEN',
        mo_ta: `Cập nhật tài khoản "${editingAccount.ten_dang_nhap}": Tên=${trimmedName}, Vai trò=${editRole}, Trạng thái=${editIsActive ? 'Hoạt động' : 'Khóa'}`,
        nguoi_thuc_hien: 'Chủ tiệm',
        vai_tro: 'chu_tiem',
        doi_tuong_id: editingAccount.ten_dang_nhap
      })

      showToast(`Đã cập nhật thông tin tài khoản ${editingAccount.ten_dang_nhap}!`)
      handleCloseEditModal()
    } catch (err: any) {
      console.error('Lỗi cập nhật tài khoản:', err)
      showToast(err.message || 'Lỗi cập nhật tài khoản. Vui lòng thử lại!', 'error')
    } finally {
      setIsSavingEdit(false)
    }
  }

  const handleAddAccount = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isSubmitting) return

    const trimmedUser = username.trim().toLowerCase()
    const trimmedName = cleanStaffName(fullName)

    if (!trimmedUser) {
      showToast('Tên đăng nhập không được trống!')
      return
    }

    if (!trimmedName) {
      showToast('Họ tên người dùng không được trống!')
      return
    }

    if (accounts.some(a => a.ten_dang_nhap.toLowerCase() === trimmedUser)) {
      showToast('Tên đăng nhập đã tồn tại trên hệ thống!')
      return
    }

    setIsSubmitting(true)
    try {
      let finalStaffId: string | null = staffId || null

      // Auto-create staff profile if selected
      if (staffId === 'auto_create') {
        const existingStaff = staffListAll.find(s => s.ho_ten.trim().toLowerCase() === trimmedName.toLowerCase())
        if (existingStaff) {
          finalStaffId = existingStaff.id
        } else {
          const newStaffObj: NhanVien = {
            id: `nv-${Date.now()}`,
            ho_ten: trimmedName,
            sdt: '',
            bac_tho: role === 'ky_thuat_vien' ? 'Thợ Lành nghề' : 'Thợ Phụ',
            ty_le_hh_mac_dinh: 0.40,
            luong_cung: 4000000,
            ngay_vao_lam: new Date().toISOString().split('T')[0],
            dang_lam_viec: true,
          }
          await saveStaffMutation.mutateAsync([...staffListAll, newStaffObj])
          finalStaffId = newStaffObj.id
        }
      }

      const newAcc: TaiKhoan = {
        id: `acc-${Date.now()}`,
        ten_dang_nhap: trimmedUser,
        mat_khau: password || '123456',
        ho_ten: trimmedName,
        vai_tro: role,
        nhan_vien_id: finalStaffId,
        is_active: true,
      }

      const updated = [...accounts, newAcc]
      await saveAccountsMutation.mutateAsync(updated)
      
      // Log to System Logs
      addSystemLog({
        action: 'TAO_TAI_KHOAN',
        mo_ta: `Tạo tài khoản mới "${trimmedUser}" (${role}) - ${staffId === 'auto_create' ? 'Tự động tạo kèm Hồ Sơ Thợ' : 'Họ tên: ' + trimmedName}`,
        nguoi_thuc_hien: 'Chủ tiệm',
        vai_tro: 'chu_tiem',
        doi_tuong_id: trimmedUser
      })

      setUsername('')
      setFullName('')
      setPassword('123456')
      setStaffId('auto_create')
      showToast(`Đã tạo thành công tài khoản ${trimmedUser}!`)
    } catch (err: any) {
      console.error('Lỗi tạo tài khoản:', err)
      showToast(err.message || 'Lỗi tạo tài khoản. Vui lòng thử lại!')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleToggleActive = async (id: string) => {
    const target = accounts.find(a => a.id === id)
    if (!target) return

    if (target.ten_dang_nhap === 'admin') {
      showToast('Không được khóa tài khoản quản trị hệ thống!')
      return
    }
    
    const newStatus = !target.is_active
    const updated = accounts.map(a => a.id === id ? { ...a, is_active: newStatus } : a)

    try {
      await saveAccountsMutation.mutateAsync(updated)
      
      addSystemLog({
        action: 'SUA_QUYEN',
        mo_ta: `${newStatus ? 'Mở khóa' : 'Khóa'} tài khoản đăng nhập "${target.ten_dang_nhap}"`,
        nguoi_thuc_hien: 'Chủ tiệm',
        vai_tro: 'chu_tiem',
        doi_tuong_id: target.ten_dang_nhap
      })

      showToast('Đã cập nhật trạng thái tài khoản.')
    } catch (err: any) {
      showToast(err.message || 'Lỗi cập nhật trạng thái!')
    }
  }

  const handleDeleteAccount = async (id: string, name: string) => {
    if (name === 'admin') {
      showToast('Không được xóa tài khoản quản trị hệ thống!')
      return
    }
    if (await confirmDialog({ title: 'Xoá tài khoản?', subject: name, description: 'sẽ không đăng nhập được nữa.', confirmLabel: 'Xoá tài khoản' })) {
      const updated = accounts.filter(a => a.id !== id)
      try {
        await saveAccountsMutation.mutateAsync(updated)
        
        addSystemLog({
          action: 'XOA_TAI_KHOAN',
          mo_ta: `Xóa tài khoản đăng nhập "${name}" khỏi hệ thống`,
          nguoi_thuc_hien: 'Chủ tiệm',
          vai_tro: 'chu_tiem',
          doi_tuong_id: name
        })

        showToast(`Đã xóa tài khoản ${name}.`)
      } catch (err: any) {
        showToast(err.message || 'Lỗi xóa tài khoản!')
      }
    }
  }

  // Filter accounts
  const [searchQuery, setSearchQuery] = useState('')
  const [roleFilter, setRoleFilter] = useState<string>('ALL')

  const filteredAccounts = accounts.filter(acc => {
    const matchesSearch = acc.ten_dang_nhap.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          acc.ho_ten.toLowerCase().includes(searchQuery.toLowerCase())
    const matchesRole = roleFilter === 'ALL' || acc.vai_tro === roleFilter
    return matchesSearch && matchesRole
  })

  // Summary stats
  const totalAccs = accounts.length
  const activeAccs = accounts.filter(a => a.is_active).length
  const chuTiemCount = accounts.filter(a => a.vai_tro === 'chu_tiem').length
  const leTanCount = accounts.filter(a => a.vai_tro === 'le_tan').length
  const ktvCount = accounts.filter(a => a.vai_tro === 'ky_thuat_vien').length

  const getRoleBadge = (roleCode: string) => {
    const matchedRole = roleList.find(r => r.key === roleCode)
    const label = matchedRole?.name || (roleCode === 'chu_tiem' ? 'Chủ Tiệm' : roleCode === 'le_tan' ? 'Lễ Tân' : roleCode === 'ky_thuat_vien' ? 'Kỹ Thuật Viên' : roleCode)

    if (roleCode === 'chu_tiem') {
      return <span className="text-[11px] bg-rose-50 text-rose-700 px-2 py-0.5 rounded border border-rose-200 font-bold inline-flex items-center gap-1 cursor-pointer hover:bg-rose-100 transition-colors">{label}</span>
    }
    if (roleCode === 'le_tan') {
      return <span className="text-[11px] bg-amber-50 text-amber-700 px-2 py-0.5 rounded border border-amber-200 font-bold inline-flex items-center gap-1 cursor-pointer hover:bg-amber-100 transition-colors">{label}</span>
    }
    if (roleCode === 'ky_thuat_vien') {
      return <span className="text-[11px] bg-sky-50 text-sky-700 px-2 py-0.5 rounded border border-sky-200 font-bold inline-flex items-center gap-1 cursor-pointer hover:bg-sky-100 transition-colors">{label}</span>
    }
    return <span className="text-[11px] bg-purple-50 text-purple-700 px-2 py-0.5 rounded border border-purple-200 font-bold inline-flex items-center gap-1 cursor-pointer hover:bg-purple-100 transition-colors">{label}</span>
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2 text-brand-gold mb-1">
            <UserCog className="w-4 h-4 text-brand-gold" />
            <span className="text-xs uppercase font-bold tracking-wider font-mono">THS-016 • QUẢN LÝ TÀI KHOẢN</span>
          </div>
          <h2 className="text-xl font-semibold text-foreground font-beauty">
            Tài Khoản Hệ Thống
          </h2>
          <p className="text-xs sm:text-sm text-muted font-medium mt-1">
            Quản lý tài khoản đăng nhập, chỉnh sửa vai trò linh hoạt và liên kết hồ sơ nhân viên.
          </p>
        </div>

        <button
          onClick={() => {
            const el = document.getElementById('username_create')
            if (el) el.focus()
          }}
          className="flex items-center space-x-2 fresh-btn-primary px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>+ Tạo Tài Khoản</span>
        </button>
      </div>

      {/* Top Summary Metrics Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="bg-surface p-3.5 rounded-xl border border-line space-y-1">
          <span className="text-[10px] text-muted uppercase font-mono font-bold block">Tổng Tài Khoản</span>
          <span className="text-lg font-black text-foreground font-mono">{totalAccs}</span>
        </div>
        <div className="bg-emerald-50/60 dark:bg-emerald-950/20 p-3.5 rounded-xl border border-emerald-200 dark:border-emerald-900/30 space-y-1">
          <span className="text-[10px] text-emerald-800 dark:text-emerald-300 uppercase font-mono font-bold block">Đang Hoạt Động</span>
          <span className="text-lg font-black text-emerald-700 dark:text-emerald-400 font-mono">{activeAccs}</span>
        </div>
        <div className="bg-rose-50/60 dark:bg-rose-950/20 p-3.5 rounded-xl border border-rose-200 dark:border-rose-900/30 space-y-1">
          <span className="text-[10px] text-rose-800 dark:text-rose-300 uppercase font-mono font-bold block">Chủ Tiệm</span>
          <span className="text-lg font-black text-rose-700 dark:text-rose-400 font-mono">{chuTiemCount}</span>
        </div>
        <div className="bg-amber-50/60 dark:bg-amber-950/20 p-3.5 rounded-xl border border-amber-200 dark:border-amber-900/30 space-y-1">
          <span className="text-[10px] text-amber-800 dark:text-amber-300 uppercase font-mono font-bold block">Lễ Tân</span>
          <span className="text-lg font-black text-amber-700 dark:text-amber-400 font-mono">{leTanCount}</span>
        </div>
        <div className="bg-sky-50/60 dark:bg-sky-950/20 p-3.5 rounded-xl border border-sky-200 dark:border-sky-900/30 space-y-1">
          <span className="text-[10px] text-sky-800 dark:text-sky-300 uppercase font-mono font-bold block">Kỹ Thuật Viên</span>
          <span className="text-lg font-black text-sky-700 dark:text-sky-400 font-mono">{ktvCount}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Form Create Account */}
        <div className="lg:col-span-1 bg-surface p-5 rounded-xl border border-line space-y-4 h-fit">
          <h3 className="text-sm font-bold text-foreground flex items-center space-x-2">
            <UserPlus className="w-4.5 h-4.5 text-brand-gold" />
            <span>Thêm Tài Khoản Mới</span>
          </h3>

          <form onSubmit={handleAddAccount} className="space-y-3.5 text-xs">
            <div className="space-y-1">
              <label htmlFor="username_create" className="font-semibold text-muted block">Tên Đăng Nhập *</label>
              <input
                id="username_create"
                type="text"
                required
                placeholder="Ví dụ: letan_an, thungan_linh"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full bg-page border border-line rounded-xl px-3 py-2.5 text-foreground font-bold focus:outline-none focus:border-brand-gold"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="password_create" className="font-semibold text-muted block">Mật Khẩu *</label>
              <input
                id="password_create"
                type="password"
                required
                placeholder="Mật khẩu"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-page border border-line rounded-xl px-3 py-2.5 text-foreground focus:outline-none focus:border-brand-gold font-mono"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="fullname_create" className="font-semibold text-muted block">Họ và Tên *</label>
              <input
                id="fullname_create"
                type="text"
                required
                placeholder="Ví dụ: Nguyễn Thị Linh"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full bg-page border border-line rounded-xl px-3 py-2.5 text-foreground focus:outline-none focus:border-brand-gold"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label htmlFor="role_create" className="font-semibold text-muted block">Vai Trò *</label>
                <select
                  id="role_create"
                  value={role}
                  onChange={(e) => setRole((e.target as HTMLSelectElement).value)}
                  className="w-full bg-page border border-line rounded-xl px-2 py-2.5 text-foreground font-semibold focus:outline-none"
                >
                  {roleList.map(r => (
                    <option key={r.key} value={r.key}>{r.name}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label htmlFor="staff_create" className="font-semibold text-muted block">Liên Kết Hồ Sơ</label>
                <select
                  id="staff_create"
                  value={staffId}
                  onChange={(e) => setStaffId(e.target.value)}
                  className="w-full bg-page border border-line rounded-xl px-2 py-2.5 text-foreground font-semibold focus:outline-none"
                >
                  <option value="auto_create">⚡ Tự tạo hồ sơ thợ</option>
                  <option value="">Không liên kết</option>
                  {staffList.map(st => (
                    <option key={st.id} value={st.id}>{st.ho_ten}</option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full flex items-center justify-center space-x-2 bg-brand-gold hover:bg-brand-gold-hover disabled:opacity-50 text-white py-2.5 font-bold rounded-xl transition-all text-xs cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Đang Tạo...</span>
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  <span>Tạo Tài Khoản</span>
                </>
              )}
            </button>
          </form>
        </div>

        {/* Accounts List Table */}
        <div className="lg:col-span-2 space-y-3">
          {/* Search & Filter Bar */}
          <div className="bg-surface p-3.5 rounded-xl border border-line flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center space-x-2 flex-1 min-w-[200px]">
              <input
                type="text"
                placeholder="Tìm theo tên đăng nhập hoặc họ tên..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-page border border-line rounded-lg px-3 py-1.5 text-xs text-foreground focus:outline-none"
              />
            </div>
            <div className="flex items-center space-x-1 overflow-x-auto">
              <button
                onClick={() => setRoleFilter('ALL')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                  roleFilter === 'ALL' ? 'bg-rose-600 text-white' : 'bg-page text-muted hover:text-foreground'
                }`}
              >
                Tất Cả ({accounts.length})
              </button>
              {roleList.map(r => {
                const count = accounts.filter(a => a.vai_tro === r.key).length
                return (
                  <button
                    key={r.key}
                    onClick={() => setRoleFilter(r.key)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                      roleFilter === r.key ? 'bg-rose-600 text-white' : 'bg-page text-muted hover:text-foreground'
                    }`}
                  >
                    {r.name} ({count})
                  </button>
                )
              })}
            </div>
          </div>

          {/* Table Container */}
          <div className="bg-surface rounded-xl border border-line overflow-hidden">
            <div className="overflow-x-auto">
              {isLoadingAccounts ? (
                <div className="p-8 text-center text-muted text-xs flex items-center justify-center space-x-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Đang tải danh sách tài khoản...</span>
                </div>
              ) : (
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-rose-50/70 text-rose-900 border-b border-line uppercase font-mono text-[11px]">
                    <tr>
                      <th className="p-3.5">Tài Khoản</th>
                      <th className="p-3.5">Họ và Tên</th>
                      <th className="p-3.5">Vai Trò</th>
                      <th className="p-3.5">Hồ Sơ Nhân Viên</th>
                      <th className="p-3.5 text-center">Trạng Thái</th>
                      <th className="p-3.5 text-center">Thao Tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-rose-100/60 bg-surface">
                    {filteredAccounts.map((acc) => {
                      const staffName = staffListAll.find(s => s.id === acc.nhan_vien_id)?.ho_ten || 'Chưa liên kết'
                      const initial = acc.ho_ten ? acc.ho_ten.trim().charAt(0).toUpperCase() : 'U'
                      
                      return (
                        <tr key={acc.id} className="hover:bg-rose-50/40 transition-colors">
                          <td className="p-3.5">
                            <div className="flex items-center space-x-2.5">
                              <div className="w-8 h-8 rounded-full bg-rose-100 text-rose-700 font-bold flex items-center justify-center text-xs shrink-0">
                                {initial}
                              </div>
                              <div>
                                <span className="font-extrabold text-foreground font-mono block">
                                  {acc.ten_dang_nhap}
                                </span>
                              </div>
                            </div>
                          </td>
                          <td className="p-3.5 font-bold text-foreground">{acc.ho_ten}</td>
                          <td className="p-3.5 font-semibold" title="Bấm để chỉnh sửa vai trò" onClick={() => handleOpenEditModal(acc)}>
                            {getRoleBadge(acc.vai_tro)}
                          </td>
                          <td className="p-3.5 text-muted font-medium">{staffName}</td>
                          <td className="p-3.5 text-center">
                            <button
                              onClick={() => handleToggleActive(acc.id)}
                              className={`inline-flex items-center space-x-1 font-bold px-2 py-0.5 rounded text-[11px] cursor-pointer ${
                                acc.is_active
                                  ? 'text-emerald-700 bg-emerald-50 border border-emerald-200'
                                  : 'text-muted bg-page border border-line-strong'
                              }`}
                            >
                              {acc.is_active ? 'Đang dùng' : 'Bị khóa'}
                            </button>
                          </td>
                          <td className="p-3.5 text-center">
                            <div className="flex items-center justify-center space-x-1">
                              <button
                                onClick={() => handleOpenEditModal(acc)}
                                className="text-amber-600 hover:text-amber-700 hover:bg-amber-50 p-1.5 rounded transition-colors cursor-pointer"
                                title="Chỉnh sửa tài khoản & vai trò"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleDeleteAccount(acc.id, acc.ten_dang_nhap)}
                                className="text-rose-600 hover:text-rose-700 hover:bg-rose-50 p-1.5 rounded transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                                disabled={acc.ten_dang_nhap === 'admin'}
                                title="Xóa tài khoản"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                    {filteredAccounts.length === 0 && (
                      <tr>
                        <td colSpan={6} className="p-8 text-center text-muted italic">
                          Không tìm thấy tài khoản nào phù hợp.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* EDIT ACCOUNT MODAL */}
      {editingAccount && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-surface rounded-2xl border border-line max-w-md w-full p-6 space-y-5 shadow-2xl relative">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div className="flex items-center space-x-2">
                <Edit3 className="w-5 h-5 text-brand-gold" />
                <h3 className="font-bold text-base text-foreground font-beauty">Chỉnh Sửa Tài Khoản</h3>
              </div>
              <button
                onClick={handleCloseEditModal}
                className="text-muted hover:text-foreground p-1 rounded-lg hover:bg-page transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEditAccount} className="space-y-4 text-xs">
              <div className="space-y-1">
                <label className="font-semibold text-muted block">Tên Đăng Nhập</label>
                <div className="w-full bg-page/80 border border-line rounded-xl px-3 py-2.5 text-muted font-bold font-mono flex items-center justify-between">
                  <span>{editingAccount.ten_dang_nhap}</span>
                  <Lock className="w-3.5 h-3.5 text-muted/60" />
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor="edit_fullname" className="font-semibold text-muted block">Họ và Tên *</label>
                <input
                  id="edit_fullname"
                  type="text"
                  required
                  value={editFullName}
                  onChange={(e) => setEditFullName(e.target.value)}
                  className="w-full bg-page border border-line rounded-xl px-3 py-2.5 text-foreground font-bold focus:outline-none focus:border-brand-gold"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="edit_password" className="font-semibold text-muted block">Mật Khẩu Mới (Để trống nếu giữ nguyên)</label>
                <input
                  id="edit_password"
                  type="password"
                  placeholder="Nhập mật khẩu mới..."
                  value={editPassword}
                  onChange={(e) => setEditPassword(e.target.value)}
                  className="w-full bg-page border border-line rounded-xl px-3 py-2.5 text-foreground focus:outline-none focus:border-brand-gold font-mono"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="edit_role" className="font-semibold text-muted block">Vai Trò Phân Quyền *</label>
                <select
                  id="edit_role"
                  value={editRole}
                  onChange={(e) => setEditRole(e.target.value)}
                  className="w-full bg-page border border-line rounded-xl px-3 py-2.5 text-foreground font-bold focus:outline-none focus:border-brand-gold"
                >
                  {roleList.map(r => (
                    <option key={r.key} value={r.key}>{r.name} {r.mo_ta ? `(${r.mo_ta})` : ''}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label htmlFor="edit_staff" className="font-semibold text-muted block">Liên Kết Hồ Sơ Nhân Viên</label>
                <select
                  id="edit_staff"
                  value={editStaffId}
                  onChange={(e) => setEditStaffId(e.target.value)}
                  className="w-full bg-page border border-line rounded-xl px-3 py-2.5 text-foreground font-semibold focus:outline-none"
                >
                  <option value="">Không liên kết</option>
                  {staffListAll.map(st => (
                    <option key={st.id} value={st.id}>{st.ho_ten} ({st.bac_tho || 'Nhân viên'})</option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-between p-3 bg-page rounded-xl border border-line">
                <span className="font-semibold text-foreground">Trạng thái hoạt động</span>
                <button
                  type="button"
                  onClick={() => setEditIsActive(!editIsActive)}
                  className={`px-3 py-1 rounded-lg font-bold text-xs cursor-pointer transition-all ${
                    editIsActive ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' : 'bg-rose-100 text-rose-800 border border-rose-300'
                  }`}
                >
                  {editIsActive ? 'Đang dùng' : 'Bị khóa'}
                </button>
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2 border-t border-line">
                <button
                  type="button"
                  onClick={handleCloseEditModal}
                  className="px-4 py-2.5 rounded-xl border border-line text-muted font-bold hover:bg-page transition-colors cursor-pointer"
                >
                  Hủy Bỏ
                </button>
                <button
                  type="submit"
                  disabled={isSavingEdit}
                  className="flex items-center space-x-2 bg-brand-gold hover:bg-brand-gold-hover text-white px-5 py-2.5 rounded-xl font-bold transition-all cursor-pointer disabled:opacity-50"
                >
                  {isSavingEdit ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Đang Lưu...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Lưu Thay Đổi</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
