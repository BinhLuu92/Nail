'use client'

import { useState, useEffect } from 'react'
import {
  Users,
  Trash2,
  Search,
  Plus,
  Phone,
  Award,
  ChevronRight,
  Edit3,
  Wallet,
  TrendingUp,
  UserPlus,
  RefreshCw,
  Camera,
  X,
  Maximize2,
  ChevronLeft,
  Filter,
  Building2,
  Banknote,
  CreditCard,
  Sparkles,
  FileText,
  Calendar,
} from 'lucide-react'
import {
  getStoredCustomers,
  saveStoredCustomers,
  Customer,
  getCurrentUser,
  getStoredBills,
  BillData,
  addSystemLog,
  NhanVien,
} from '@/lib/bill-store'
import { formatVND, parseVND } from '@/lib/format-utils'
import { normalizePhone } from '@/lib/phone-utils'
import {
  useCustomersQuery,
  useSaveCustomersMutation,
  useDeleteCustomerMutation,
  useBillsQuery,
  useBatchBillImagesQuery,
  useStaffQuery,
} from '@/hooks/use-queries'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { useToast } from '@/components/ui/Toast'
import { useConfirm } from '@/components/ui/ConfirmDialog'

// Helper for generating avatar color based on customer name
function getAvatarColor(name: string) {
  const colors = [
    'bg-rose-500/15 text-rose-600 border-rose-500/30',
    'bg-amber-500/15 text-amber-600 border-amber-500/30',
    'bg-emerald-500/15 text-emerald-600 border-emerald-500/30',
    'bg-indigo-500/15 text-indigo-600 border-indigo-500/30',
    'bg-purple-500/15 text-purple-600 border-purple-500/30',
    'bg-teal-500/15 text-teal-600 border-teal-500/30',
  ]
  let charCode = 0
  for (let i = 0; i < (name || '').length; i++) {
    charCode += name.charCodeAt(i)
  }
  return colors[charCode % colors.length]
}

// Helper for calculating New vs Returning Customer Stats
function get6MonthCustomerStats(bills: BillData[]): { month: string; moi: number; quayLai: number }[] {
  const paidBills = bills.filter((b) => b.status === 'da_thanh_toan' && !b.is_deleted)

  const billsByCustomer: Record<string, BillData[]> = {}
  for (const bill of paidBills) {
    const key = bill.customer_phone?.trim() || bill.customer_name?.trim() || 'unknown'
    if (!billsByCustomer[key]) billsByCustomer[key] = []
    billsByCustomer[key].push(bill)
  }

  // Sort each customer's bills chronologically
  for (const key of Object.keys(billsByCustomer)) {
    billsByCustomer[key].sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
  }

  // Get last 6 months list
  const result: { month: string; moi: number; quayLai: number }[] = []
  const now = new Date()

  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const mStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`

    let moi = 0
    let quayLai = 0

    for (const custBills of Object.values(billsByCustomer)) {
      const firstBillMonth = custBills[0].created_at.substring(0, 7)
      const hasBillInMonth = custBills.some((b) => b.created_at.startsWith(mStr))

      if (!hasBillInMonth) continue

      if (firstBillMonth === mStr) {
        moi++
      } else {
        quayLai++
      }
    }

    result.push({ month: mStr, moi, quayLai })
  }

  return result
}

function CustomerStatsChart({ data }: { data: { month: string; moi: number; quayLai: number }[] }) {
  const maxVal = Math.max(...data.flatMap((d) => [d.moi, d.quayLai]), 1)
  const barW = 18
  const gap = 6
  const chartH = 90
  const groupW = barW * 2 + gap * 2
  const totalW = data.length * groupW + 30

  return (
    <div className="overflow-x-auto py-2">
      <svg viewBox={`0 0 ${totalW} ${chartH + 30}`} className="w-full min-w-[320px] max-w-lg mx-auto">
        {data.map((d, i) => {
          const x = 20 + i * groupW
          const hMoi = (d.moi / maxVal) * chartH
          const hQL = (d.quayLai / maxVal) * chartH

          return (
            <g key={d.month}>
              {/* Bar Mới */}
              <rect x={x} y={chartH - hMoi} width={barW} height={hMoi} rx={3} fill="var(--primary)" />
              {d.moi > 0 && (
                <text x={x + barW / 2} y={chartH - hMoi - 3} textAnchor="middle" fontSize={9} fontWeight="bold" fill="var(--ink)">
                  {d.moi}
                </text>
              )}

              {/* Bar Quay Lại */}
              <rect x={x + barW + 3} y={chartH - hQL} width={barW} height={hQL} rx={3} fill="#10B981" />
              {d.quayLai > 0 && (
                <text x={x + barW + 3 + barW / 2} y={chartH - hQL - 3} textAnchor="middle" fontSize={9} fontWeight="bold" fill="#047857">
                  {d.quayLai}
                </text>
              )}

              {/* Month Label */}
              <text x={x + barW} y={chartH + 16} textAnchor="middle" fontSize={10} fontWeight="bold" fill="var(--ink-muted)">
                T{d.month.split('-')[1]}
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}

export default function CustomersPage() {
  const { data: serverCustomers, isLoading: isCustomersLoading } = useCustomersQuery()
  const saveCustomersMutation = useSaveCustomersMutation()
  const deleteCustomerMutation = useDeleteCustomerMutation()
  const confirmDialog = useConfirm()
  const { data: serverBills } = useBillsQuery()
  const { data: staffList } = useStaffQuery()

  const [customers, setCustomers] = useState<Customer[]>([])
  const [bills, setBills] = useState<BillData[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCust, setSelectedCust] = useState<Customer | null>(null)
  const [currentUser, setCurrentUser] = useState<any>(null)

  const [showDepositModal, setShowDepositModal] = useState(false)
  const [depositAmount, setDepositAmount] = useState<number>(0)
  const [depositNote, setDepositNote] = useState<string>('')
  const [depositMethod, setDepositMethod] = useState<'tien_mat' | 'chuyen_khoan' | 'the'>('tien_mat')

  const { showToast: pushToast } = useToast()
  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => pushToast(message, type)

  useEffect(() => {
    if (serverCustomers) setCustomers(serverCustomers)
  }, [serverCustomers])

  useEffect(() => {
    if (serverBills) setBills(serverBills)
  }, [serverBills])

  useEffect(() => {
    setCurrentUser(getCurrentUser())
  }, [])

  const getTierBadgeClass = (hang: string) => {
    switch (hang) {
      case 'Vàng VIP':
        return 'ts-badge ts-badge--warning font-bold'
      case 'Vàng':
        return 'ts-badge ts-badge--warning'
      case 'Bạc':
        return 'ts-badge ts-badge--info'
      case 'Đồng':
        return 'ts-badge ts-badge--neutral'
      default:
        return 'ts-badge ts-badge--neutral'
    }
  }

  const handleConfirmDeposit = async () => {
    if (!selectedCust || depositAmount <= 0) return
    try {
      const res = await fetch(`/api/customers/${selectedCust.id}/nap-the`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          so_tien: depositAmount,
          phuong_thuc: depositMethod,
          ghi_chu: depositNote,
        }),
      })

      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        showToast(err.error || 'Nạp thẻ VIP thất bại', 'error')
        return
      }

      const data = await res.json()
      const newBal = data.new_balance || (selectedCust.so_du_the || 0) + depositAmount

      const updatedC = {
        ...selectedCust,
        so_du_the: newBal,
        ghi_chu: depositNote.trim()
          ? `${selectedCust.ghi_chu || ''}\n[Nạp thẻ (${depositMethod === 'tien_mat' ? 'Tiền mặt' : depositMethod === 'the' ? 'Quẹt thẻ' : 'Chuyển khoản'}): ${depositAmount.toLocaleString()}đ - ${depositNote.trim()}]`
          : selectedCust.ghi_chu,
      }

      setSelectedCust(updatedC)
      setCustomers((prev) => prev.map((c) => (c.id === selectedCust.id ? updatedC : c)))

      showToast(`Đã nạp ${depositAmount.toLocaleString('vi-VN')} đ vào thẻ của ${selectedCust.ho_ten}`, 'success')
      setDepositAmount(0)
      setDepositNote('')
      setShowDepositModal(false)
    } catch (err) {
      console.error('Nạp thẻ error:', err)
      showToast('Lỗi kết nối khi nạp thẻ VIP', 'error')
    }
  }

  const saveCustomers = (newList: Customer[]) => {
    setCustomers(newList)
    saveCustomersMutation.mutate(newList)
  }

  // Add Modal State
  const [showAddModal, setShowAddModal] = useState(false)
  const [newHoTen, setNewHoTen] = useState('')
  const [newSdt, setNewSdt] = useState('')
  const [newGhiChu, setNewGhiChu] = useState('')


  const handleDeleteCustomer = async (id: string, name: string, phone?: string) => {
    if (!isOwnerOrReception) {
      showToast('Chỉ Chủ tiệm hoặc Lễ tân mới có quyền xóa khách hàng!', 'error')
      return
    }

    const isConfirmed = await confirmDialog({
      title: 'Xóa khách hàng?',
      subject: `${name} (${phone || 'Chưa có SĐT'})`,
      description: 'Hồ sơ và thông tin khách hàng này sẽ bị xóa khỏi hệ thống. Hành động này không thể hoàn tác.',
      confirmLabel: 'Xóa vĩnh viễn',
    })

    if (isConfirmed) {
      try {
        await deleteCustomerMutation.mutateAsync(id)
        setCustomers((prev) => prev.filter((c) => c.id !== id))
        if (selectedCust?.id === id) {
          setSelectedCust(null)
        }
        addSystemLog({
          action: 'XOA_KHACH_HANG',
          mo_ta: `Xóa khách hàng "${name}" (${phone || ''}) khỏi hệ thống`,
          nguoi_thuc_hien: currentUser?.ho_ten || 'Quản trị viên',
          vai_tro: currentUser?.vai_tro || 'chu_tiem',
          doi_tuong_id: id,
        })
        showToast(`Đã xóa khách hàng "${name}" thành công!`, 'success')
      } catch (err: any) {
        showToast(err.message || 'Lỗi khi xóa khách hàng!', 'error')
      }
    }
  }

  const handleAddCustomer = () => {
    if (!newHoTen.trim() || !newSdt.trim()) return

    let normalized = newSdt.trim()
    try {
      normalized = normalizePhone(newSdt.trim())
    } catch (err: any) {
      showToast(err?.message || 'Số điện thoại không hợp lệ!', 'error')
      return
    }

    const existing = customers.find((c) => c.sdt === normalized)
    if (existing) {
      showToast(`SĐT ${normalized} đã tồn tại (khách "${existing.ho_ten}"). Không thể thêm trùng!`, 'error')
      return
    }

    const today = new Date().toISOString().split('T')[0]
    const newC: Customer = {
      id: `kh-${Date.now()}`,
      ho_ten: newHoTen.trim(),
      sdt: normalized,
      sinh_nhat: '',
      ghi_chu: newGhiChu,
      tong_chi_tieu: 0,
      so_du_the: 0,
      hang: 'Thành Viên Mới',
      lan_den_cuoi: today,
      so_lan_ghe: 0,
      ngay_tao: today,
    }
    saveCustomers([newC, ...customers])
    setNewHoTen('')
    setNewSdt('')
    setNewGhiChu('')
    setShowAddModal(false)
    showToast(`Đã thêm khách hàng ${newHoTen.trim()} thành công!`, 'success')
  }

  const filtered = customers.filter(
    (c) =>
      c.sdt.endsWith(searchQuery) ||
      c.sdt.includes(searchQuery) ||
      c.ho_ten.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const monthStatsHistory = get6MonthCustomerStats(bills)
  const currentMonthStats = monthStatsHistory[monthStatsHistory.length - 1] || { moi: 0, quayLai: 0 }
  const totalMonthCust = currentMonthStats.moi + currentMonthStats.quayLai
  const retentionRate = totalMonthCust > 0 ? Math.round((currentMonthStats.quayLai / totalMonthCust) * 100) : 0
  const isOwnerOrReception = currentUser?.vai_tro === 'chu_tiem' || currentUser?.vai_tro === 'le_tan'

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* HEADER BAR */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl sm:rounded-2xl p-4 sm:p-5 shadow-2xs">
        <div>
          <div className="flex items-center space-x-2 text-blue-600 dark:text-blue-400 mb-1">
            <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wider">QUẢN LÝ KHÁCH HÀNG</span>
          </div>
          <h1 className="text-lg sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Danh Sách Khách Hàng & Thẻ VIP
          </h1>
          <p className="hidden sm:block text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium mt-0.5">
            Tra cứu thông tin, lịch sử dịch vụ, thứ hạng VIP và nạp thẻ tích điểm
          </p>
        </div>

        <button
          onClick={() => setShowAddModal(true)}
          className="w-full sm:w-auto flex items-center justify-center space-x-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-2xs transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>+ Thêm Khách Hàng Mới</span>
        </button>
      </div>

      {/* FILTER & SEARCH BAR */}
      <div className="ts-card flex flex-col sm:flex-row gap-4 items-center justify-between">
        <div className="flex items-center space-x-2 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
          {[
            { id: 'ALL', label: `Tất Cả (${customers.length})` },
            { id: 'Vàng VIP', label: 'Vàng VIP' },
            { id: 'Vàng', label: 'Vàng' },
            { id: 'Bạc', label: 'Bạc' },
            { id: 'Đồng', label: 'Đồng' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setSearchQuery('')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                searchQuery === '' && (tab.id === 'ALL')
                  ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 shadow-2xs'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Tìm theo mã, tên, SĐT..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl pl-9 pr-4 py-2 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* CUSTOMER LIST TABLE */}
      <div className="ts-table-card">
        <div className="overflow-x-auto">
          <table className="ts-table w-full">
            <thead>
              <tr className="bg-slate-50 text-slate-700 font-mono text-[11px] uppercase tracking-wider">
                <th className="py-3 px-4 text-left">Khách Hàng</th>
                <th className="py-3 px-4 text-center">Phân Hạng VIP</th>
                <th className="py-3 px-4 text-center">Số Lần Ghé</th>
                <th className="py-3 px-4 text-left">Lần Đến Cuối</th>
                <th className="py-3 px-4 text-right">Số Dư Thẻ VIP</th>
                <th className="py-3 px-4 text-right">Tổng Chi Tiêu</th>
                <th className="py-3 px-4 text-center">Thao Tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-sans text-xs">
              {isCustomersLoading && customers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center p-8">
                    <LoadingSpinner label="Đang tải danh sách khách hàng..." />
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-8 text-slate-400 italic">
                    Không tìm thấy khách hàng nào.
                  </td>
                </tr>
              ) : (
                filtered.map((c) => (
                  <tr
                    key={c.id}
                    onClick={() => setSelectedCust(c)}
                    className="hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center space-x-3">
                        <div
                          className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-sm border shrink-0 ${getAvatarColor(
                            c.ho_ten
                          )}`}
                        >
                          {c.ho_ten ? c.ho_ten.trim().charAt(0).toUpperCase() : 'K'}
                        </div>
                        <div className="flex flex-col">
                          <span className="font-bold text-slate-900 text-sm leading-tight">{c.ho_ten}</span>
                          <span className="text-xs text-slate-500 font-mono">{c.sdt}</span>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span className={getTierBadgeClass(c.hang)}>{c.hang}</span>
                    </td>
                    <td className="py-3 px-4 text-center font-semibold text-slate-700">{c.so_lan_ghe || 0} lần</td>
                    <td className="py-3 px-4 font-mono text-slate-500">{c.lan_den_cuoi || '—'}</td>
                    <td className="py-3 px-4 text-right font-bold text-emerald-600 font-mono">
                      {formatVND(c.so_du_the || 0)} đ
                    </td>
                    <td className="py-3 px-4 text-right font-bold text-slate-900 font-mono">
                      {formatVND(c.tong_chi_tieu)} đ
                    </td>
                    <td className="py-3 px-4 text-center">
                      <div className="flex items-center justify-center space-x-1.5">
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            setSelectedCust(c)
                          }}
                          className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-bold transition-all cursor-pointer inline-flex items-center space-x-1"
                          title="Xem chi tiết"
                        >
                          <span>Chi tiết</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                        {isOwnerOrReception && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              handleDeleteCustomer(c.id, c.ho_ten, c.sdt)
                            }}
                            className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 border border-transparent hover:border-rose-200 rounded-lg transition-colors cursor-pointer"
                            title={`Xóa khách hàng ${c.ho_ten}`}
                            aria-label={`Xóa khách hàng ${c.ho_ten}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Customer Detail & Album Modal */}
      {selectedCust && (
        <CustomerDetailModal
          customer={selectedCust}
          bills={bills}
          staffList={staffList || []}
          onClose={() => setSelectedCust(null)}
          onDeposit={() => setShowDepositModal(true)}
          getTierBadgeClass={getTierBadgeClass}
          isOwnerOrReception={isOwnerOrReception}
          onDelete={handleDeleteCustomer}
        />
      )}

      {/* Add Customer Modal */}
      {showAddModal && (
        <div className="ts-modal-backdrop">
          <div className="ts-modal-dialog max-w-md w-full space-y-5 p-6 shadow-2xl">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 bg-brand-gold/10 text-brand-gold rounded-xl">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-foreground">Thêm Khách Hàng Mới</h3>
                  <p className="text-xs text-muted">Tạo hồ sơ theo dõi tích điểm VIP</p>
                </div>
              </div>
              <button
                onClick={() => setShowAddModal(false)}
                className="ts-btn ts-btn--ghost ts-btn--sm"
                aria-label="Đóng"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form Fields */}
            <div className="space-y-4 text-xs">
              <div className="ts-field">
                <label className="ts-field__label">
                  Họ và Tên Khách Hàng <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Ví dụ: Chị Phương Thảo"
                  value={newHoTen}
                  onChange={(e) => setNewHoTen(e.target.value)}
                  className="ts-input w-full"
                />
              </div>

              <div className="ts-field">
                <label className="ts-field__label">
                  Số Điện Thoại <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="0905xxxxxx"
                  value={newSdt}
                  onChange={(e) => setNewSdt(e.target.value)}
                  className="ts-input w-full font-mono"
                />
              </div>

              <div className="ts-field">
                <label className="ts-field__label">Ghi Chú Sở Thích / Thói Quen</label>
                <textarea
                  rows={3}
                  placeholder="Ví dụ: Thường làm móng úp gel, thích màu nude..."
                  value={newGhiChu}
                  onChange={(e) => setNewGhiChu(e.target.value)}
                  className="ts-input w-full resize-none"
                />
              </div>
            </div>

            {/* Modal Actions */}
            <div className="border-t border-line pt-4 flex justify-end space-x-3">
              <button
                onClick={() => setShowAddModal(false)}
                className="ts-btn ts-btn--secondary"
              >
                Hủy
              </button>
              <button
                onClick={handleAddCustomer}
                className="ts-btn ts-btn--primary"
              >
                <Plus className="w-4 h-4" />
                <span>Thêm Khách Hàng</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Deposit VIP Card Modal */}
      {showDepositModal && selectedCust && (
        <div className="ts-modal-backdrop">
          <div className="ts-modal-dialog max-w-md w-full space-y-5 p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 bg-emerald-500/10 text-emerald-600 rounded-xl">
                  <Wallet className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-foreground">Nạp Thẻ VIP Khách Hàng</h3>
                  <p className="text-xs text-muted">{selectedCust.ho_ten} • {selectedCust.sdt}</p>
                </div>
              </div>
              <button
                onClick={() => setShowDepositModal(false)}
                className="ts-btn ts-btn--ghost ts-btn--sm"
                aria-label="Đóng"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl flex items-center justify-between">
                <span className="font-semibold text-emerald-800 dark:text-emerald-300">Số dư thẻ hiện tại:</span>
                <span className="font-mono font-bold text-sm text-emerald-600 dark:text-emerald-400">
                  {formatVND(selectedCust.so_du_the || 0)} đ
                </span>
              </div>

              <div className="ts-field">
                <label className="ts-field__label">Số Tiền Nạp (VNĐ)</label>
                <input
                  type="number"
                  placeholder="Nhập số tiền nạp..."
                  value={depositAmount || ''}
                  onChange={(e) => setDepositAmount(Number(e.target.value))}
                  className="ts-input w-full font-mono text-sm"
                />
              </div>

              <div className="ts-field">
                <label className="ts-field__label">Hình Thức Nhận Tiền</label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setDepositMethod('tien_mat')}
                    className={`ts-btn text-xs py-2 px-1 ${depositMethod === 'tien_mat' ? 'ts-btn--primary' : 'ts-btn--secondary'}`}
                  >
                    <Banknote className="w-3.5 h-3.5" />
                    <span>Tiền Mặt</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDepositMethod('chuyen_khoan')}
                    className={`ts-btn text-xs py-2 px-1 ${depositMethod === 'chuyen_khoan' ? 'ts-btn--primary' : 'ts-btn--secondary'}`}
                  >
                    <Building2 className="w-3.5 h-3.5" />
                    <span>Chuyển Khoản</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDepositMethod('the')}
                    className={`ts-btn text-xs py-2 px-1 ${depositMethod === 'the' ? 'ts-btn--primary' : 'ts-btn--secondary'}`}
                  >
                    <CreditCard className="w-3.5 h-3.5" />
                    <span>Quẹt Thẻ</span>
                  </button>
                </div>
              </div>

              <div className="ts-field">
                <label className="ts-field__label">Ghi Chú Giao Dịch</label>
                <input
                  type="text"
                  placeholder="Ví dụ: Nạp tiền ưu đãi tặng 10%"
                  value={depositNote}
                  onChange={(e) => setDepositNote(e.target.value)}
                  className="ts-input w-full"
                />
              </div>
            </div>

            <div className="border-t border-line pt-4 flex justify-end space-x-3">
              <button
                onClick={() => setShowDepositModal(false)}
                className="ts-btn ts-btn--secondary"
              >
                Hủy
              </button>
              <button
                onClick={handleConfirmDeposit}
                disabled={depositAmount <= 0}
                className="ts-btn ts-btn--primary"
              >
                <Wallet className="w-4 h-4" />
                <span>Xác Nhận Nạp Thẻ</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

interface CustomerDetailModalProps {
  customer: Customer
  bills: BillData[]
  staffList: NhanVien[]
  onClose: () => void
  onDeposit: () => void
  getTierBadgeClass: (hang: string) => string
  isOwnerOrReception?: boolean
  onDelete?: (id: string, name: string, phone?: string) => void
}

function CustomerDetailModal({
  customer,
  bills,
  staffList,
  onClose,
  onDeposit,
  getTierBadgeClass,
  isOwnerOrReception,
  onDelete,
}: CustomerDetailModalProps) {
  const [activeTab, setActiveTab] = useState<'info' | 'album'>('info')
  const [selectedServiceFilter, setSelectedServiceFilter] = useState<string>('all')
  const [lightboxImages, setLightboxImages] = useState<string[]>([])
  const [lightboxIndex, setLightboxIndex] = useState<number>(0)

  const staffMap: Record<string, string> = {}
  staffList.forEach((s) => (staffMap[s.id] = s.ho_ten))

  const custBills = bills
    .filter((b) => b.customer_phone === customer.sdt || b.customer_name === customer.ho_ten)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())

  const custBillIds = custBills.map((b) => b.id)
  const { data: batchImagesMap } = useBatchBillImagesQuery(custBillIds)

  const allServices = Array.from(
    new Set(
      custBills.flatMap((b) =>
        b.groups.flatMap((g) =>
          ((g.items || (g as any).line_items || []) as Array<{ ten_dich_vu: string }>).map((l) => l.ten_dich_vu)
        )
      )
    )
  )

  const filteredBills = custBills.filter((b) => {
    if (selectedServiceFilter === 'all') return true
    return b.groups.some((g) =>
      ((g.items || (g as any).line_items || []) as Array<{ ten_dich_vu: string }>).some(
        (l) => l.ten_dich_vu === selectedServiceFilter
      )
    )
  })

  return (
    <div className="ts-modal-backdrop">
      <div className="ts-modal-dialog max-w-xl w-full space-y-4 overflow-y-auto max-h-[90vh] p-6 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-line pb-3">
          <div>
            <div className="flex items-center space-x-2">
              <h3 className="text-lg font-bold text-foreground">{customer.ho_ten}</h3>
              <span className={getTierBadgeClass(customer.hang)}>{customer.hang}</span>
            </div>
            <p className="text-xs text-muted font-mono mt-0.5">
              {customer.sdt} • Sinh nhật: {customer.sinh_nhat || 'Chưa có'}
            </p>
          </div>
          <button
            onClick={onClose}
            className="ts-btn ts-btn--secondary ts-btn--sm"
          >
            Đóng
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-line">
          <button
            onClick={() => setActiveTab('info')}
            className={`px-4 py-2 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'info'
                ? 'border-brand-gold text-brand-gold'
                : 'border-transparent text-muted hover:text-foreground'
            }`}
          >
            Thông Tin Chung
          </button>
          <button
            onClick={() => setActiveTab('album')}
            className={`px-4 py-2 text-xs font-bold border-b-2 transition-colors cursor-pointer flex items-center space-x-1.5 ${
              activeTab === 'album'
                ? 'border-brand-gold text-brand-gold'
                : 'border-transparent text-muted hover:text-foreground'
            }`}
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Album Làm Nail ({custBills.length})</span>
          </button>
        </div>

        {/* Tab Content 1: Info */}
        {activeTab === 'info' && (
          <div className="space-y-4">
            {/* Metrics */}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 bg-surface rounded-xl border border-line">
                <span className="text-[11px] text-muted block font-medium">Tổng chi tiêu</span>
                <span className="text-base font-bold text-foreground font-mono">{formatVND(customer.tong_chi_tieu)} đ</span>
              </div>
              <div className="p-3 bg-surface rounded-xl border border-line">
                <span className="text-[11px] text-muted block font-medium">Số dư thẻ VIP</span>
                <span className="text-base font-bold text-emerald-600 font-mono">{formatVND(customer.so_du_the || 0)} đ</span>
              </div>
              <div className="p-3 bg-surface rounded-xl border border-line">
                <span className="text-[11px] text-muted block font-medium">Số lần ghé</span>
                <span className="text-base font-bold text-foreground font-mono">{customer.so_lan_ghe || 0} lần</span>
              </div>
              <div className="p-3 bg-surface rounded-xl border border-line">
                <span className="text-[11px] text-muted block font-medium">Lần đến cuối</span>
                <span className="text-sm font-semibold text-foreground font-mono">{customer.lan_den_cuoi || 'Chưa ghi nhận'}</span>
              </div>
            </div>

            {/* Note */}
            {customer.ghi_chu && (
              <div className="p-3 bg-surface rounded-xl border border-line text-xs">
                <span className="font-semibold text-foreground block mb-1">Ghi chú sở thích:</span>
                <p className="text-muted whitespace-pre-line leading-relaxed">{customer.ghi_chu}</p>
              </div>
            )}

            {/* Bill History */}
            <div className="space-y-2 pt-2 border-t border-line">
              <h4 className="text-xs font-bold text-foreground uppercase tracking-wider">Lịch sử hóa đơn</h4>
              {custBills.length === 0 ? (
                <p className="text-xs text-muted italic">Chưa có lịch sử bill</p>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {custBills.map((b) => (
                    <div
                      key={b.id}
                      className="p-2.5 bg-surface rounded-xl border border-line flex items-center justify-between text-xs"
                    >
                      <div>
                        <span className="font-mono font-bold text-foreground">#{b.id}</span>
                        <span className="text-[10px] text-muted block">
                          {b.created_at ? new Date(b.created_at).toLocaleDateString('vi-VN') : ''}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="font-mono font-bold text-foreground block">
                          {formatVND(b.groups.reduce((s, g) => s + (g.tong_phu || 0), 0))} đ
                        </span>
                        <span
                          className={`text-[10px] font-bold ${
                            b.status === 'da_thanh_toan' ? 'text-emerald-600' : 'text-muted'
                          }`}
                        >
                          {b.status === 'da_thanh_toan' ? 'Đã thanh toán' : b.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="flex items-center justify-between pt-2 border-t border-line">
              <div>
                {isOwnerOrReception && onDelete && (
                  <button
                    type="button"
                    onClick={() => onDelete(customer.id, customer.ho_ten, customer.sdt)}
                    className="px-3 py-2 text-rose-600 hover:bg-rose-50 border border-rose-200 rounded-xl text-xs font-bold transition-all inline-flex items-center space-x-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Xóa Khách Hàng</span>
                  </button>
                )}
              </div>
              <button
                onClick={onDeposit}
                className="ts-btn ts-btn--primary"
              >
                <Wallet className="w-4 h-4" />
                <span>Nạp Thẻ VIP</span>
              </button>
            </div>
          </div>
        )}

        {/* Tab Content 2: Album */}
        {activeTab === 'album' && (
          <div className="space-y-4">
            {/* Filter bar */}
            <div className="flex items-center justify-between bg-surface p-2.5 rounded-xl border border-line text-xs">
              <span className="font-semibold text-muted flex items-center space-x-1.5">
                <Camera className="w-4 h-4 text-brand-gold" />
                <span>Album làm nail • {custBills.length} lần ghé</span>
              </span>

              {allServices.length > 0 && (
                <div className="flex items-center space-x-1.5">
                  <Filter className="w-3.5 h-3.5 text-muted" />
                  <select
                    value={selectedServiceFilter}
                    onChange={(e) => setSelectedServiceFilter(e.target.value)}
                    className="ts-input py-1 text-xs"
                  >
                    <option value="all">Tất cả dịch vụ</option>
                    {allServices.map((sv) => (
                      <option key={sv} value={sv}>
                        {sv}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Timeline entries */}
            {filteredBills.length === 0 ? (
              <div className="p-8 text-center text-muted italic text-xs bg-surface rounded-xl border border-line">
                Chưa có hình ảnh làm nail nào ghi nhận cho dịch vụ này.
              </div>
            ) : (
              <div className="space-y-4 max-h-[55vh] overflow-y-auto pr-1">
                {filteredBills.map((b) => {
                  const imgs = (batchImagesMap && batchImagesMap[b.id]) || []
                  const services = Array.from(
                    new Set(
                      b.groups.flatMap((g) =>
                        ((g.items || (g as any).line_items || []) as Array<{ ten_dich_vu: string }>).map(
                          (l) => l.ten_dich_vu
                        )
                      )
                    )
                  )
                  const ktvNames = Array.from(
                    new Set(b.groups.map((g) => staffMap[g.nhan_vien_id] || 'KTV Chưa rõ'))
                  ).join(', ')
                  const billTotal = b.groups.reduce((s, g) => s + (g.tong_phu || 0), 0)

                  return (
                    <div
                      key={b.id}
                      className="bg-surface p-3.5 rounded-xl border border-line space-y-2.5"
                    >
                      {/* Entry Date Header */}
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-foreground font-mono">
                          {b.created_at
                            ? new Date(b.created_at).toLocaleDateString('vi-VN', {
                                day: '2-digit',
                                month: '2-digit',
                                year: 'numeric',
                              })
                            : 'Chưa rõ'}
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded-md bg-page font-mono font-semibold text-muted">
                          #{b.id}
                        </span>
                      </div>

                      {/* Image Thumbnails */}
                      {imgs.length > 0 ? (
                        <div className="grid grid-cols-3 gap-2">
                          {imgs.map((img: { id?: string; public_url: string }, idx: number) => (
                            <div
                              key={img.id || idx}
                              onClick={() => {
                                setLightboxImages(imgs.map((i: { public_url: string }) => i.public_url))
                                setLightboxIndex(idx)
                              }}
                              className="relative aspect-square rounded-lg overflow-hidden border border-line group cursor-pointer bg-page"
                            >
                              <img
                                src={img.public_url}
                                alt={`Ảnh làm nail ${idx + 1}`}
                                className="w-full h-full object-cover transition-transform duration-200"
                              />
                              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                <Maximize2 className="w-4 h-4 text-white" />
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="p-3 bg-page border border-dashed border-line rounded-lg text-center flex items-center justify-center space-x-1.5">
                          <Camera className="w-4 h-4 text-muted" />
                          <span className="text-xs text-muted">Chưa có ảnh đính kèm</span>
                        </div>
                      )}

                      {/* Services & Staff */}
                      <div className="space-y-1 text-xs">
                        <div className="flex flex-wrap gap-1">
                          {services.map((sv, sIdx) => (
                            <span
                              key={sIdx}
                              className="text-[10px] bg-brand-gold/10 text-brand-gold px-2 py-0.5 rounded-md font-semibold border border-brand-gold/20"
                            >
                              {sv}
                            </span>
                          ))}
                        </div>

                        <div className="flex items-center justify-between pt-1 text-[11px]">
                          <span className="text-muted">
                            KTV: <strong className="text-foreground">{ktvNames}</strong>
                          </span>
                          <span className="font-bold text-foreground font-mono">
                            {formatVND(billTotal)} đ
                          </span>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Lightbox Modal */}
      {lightboxImages.length > 0 && (
        <div className="fixed inset-0 z-60 bg-black/90 backdrop-blur-md flex items-center justify-center p-4">
          <button
            onClick={() => setLightboxImages([])}
            className="absolute top-4 right-4 text-white/80 hover:text-white p-2 rounded-full bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>

          {lightboxImages.length > 1 && (
            <>
              <button
                onClick={() => setLightboxIndex((prev) => (prev > 0 ? prev - 1 : lightboxImages.length - 1))}
                className="absolute left-4 text-white/80 hover:text-white p-3 rounded-full bg-white/10 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
              <button
                onClick={() => setLightboxIndex((prev) => (prev < lightboxImages.length - 1 ? prev + 1 : 0))}
                className="absolute right-4 text-white/80 hover:text-white p-3 rounded-full bg-white/10 transition-colors cursor-pointer"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            </>
          )}

          <div className="max-w-4xl max-h-[85vh] flex flex-col items-center">
            <img
              src={lightboxImages[lightboxIndex]}
              alt="Chi tiết ảnh"
              className="max-w-full max-h-[75vh] object-contain rounded-lg"
            />
            <div className="text-white/70 text-xs mt-3 font-mono">
              Ảnh {lightboxIndex + 1} / {lightboxImages.length}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
