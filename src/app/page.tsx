'use client'

import { useState, useEffect, useMemo, useCallback } from 'react'
import Link from 'next/link'
import {
  getStoredBills,
  BillData,
  CaLamViec,
  PhieuThuChi,
  loadShifts,
  loadCashVouchers,
  getCurrentUser,
  getStoredPermissions,
  defaultPermissions,
  TaiKhoan,
} from '@/lib/bill-store'
import { isRevenueBill, tinhDoanhThuBill, tinhQuyCa } from '@/lib/bill-revenue'
import { useBillsQuery, usePermissionsQuery, useStaffQuery } from '@/hooks/use-queries'
import { VaiTroEnum } from '@/types/database.types'
import {
  Receipt,
  Plus,
  Clock,
  Users,
  TrendingUp,
  RotateCw,
  ChevronRight,
  Sparkles,
  Store,
  Package,
  BarChart3,
  CalendarDays,
  Wallet,
  Boxes,
  FileText,
  CalendarClock,
  UserCheck,
  Coins,
  Camera,
} from 'lucide-react'

export default function HomePage() {
  const { data: serverBills } = useBillsQuery()
  const { data: serverPermissions } = usePermissionsQuery()
  const [bills, setBills] = useState<BillData[]>(() => getStoredBills())
  const [currentUser, setCurrentUser] = useState<TaiKhoan | null>(() => getCurrentUser())
  const [permissions, setPermissions] = useState<Record<string, any>>(() => getStoredPermissions())

  useEffect(() => {
    if (serverBills) {
      setBills(serverBills)
    }
  }, [serverBills])

  const [shifts, setShifts] = useState<CaLamViec[]>([])
  const [cashVouchers, setCashVouchers] = useState<PhieuThuChi[]>([])

  useEffect(() => {
    setBills(getStoredBills())
    setCurrentUser(getCurrentUser())
    setPermissions(getStoredPermissions())

    const handleBillsUpdate = () => setBills(getStoredBills())
    const handleUserUpdate = () => setCurrentUser(getCurrentUser())
    const handlePermsUpdate = () => setPermissions(getStoredPermissions())

    window.addEventListener('storage_bills_updated', handleBillsUpdate)
    window.addEventListener('current_user_updated', handleUserUpdate)
    window.addEventListener('storage_permissions_updated', handlePermsUpdate)
    window.addEventListener('current_role_updated', handlePermsUpdate)

    loadShifts().then(setShifts)
    loadCashVouchers().then(setCashVouchers)

    return () => {
      window.removeEventListener('storage_bills_updated', handleBillsUpdate)
      window.removeEventListener('current_user_updated', handleUserUpdate)
      window.removeEventListener('storage_permissions_updated', handlePermsUpdate)
      window.removeEventListener('current_role_updated', handlePermsUpdate)
    }
  }, [])

  // Phân quyền hiện tại
  const currentRole: VaiTroEnum = (currentUser?.vai_tro as VaiTroEnum) || 'ky_thuat_vien'
  const activePermsMap = serverPermissions || permissions
  const rawRolePerms = activePermsMap?.[currentRole]
  const p = rawRolePerms?.permissions || rawRolePerms || defaultPermissions[currentRole] || {}

  const isChuTiem = currentRole === 'chu_tiem'
  const isKtv = currentRole === 'ky_thuat_vien'
  const isLeTan = currentRole === 'le_tan'

  const canViewTotalRevenue = isChuTiem || Boolean(p.xem_bao_cao_tong)
  const canManageBills = isChuTiem || Boolean(p.tao_su_bill)
  const canManageShifts = isChuTiem || Boolean(p.quan_ly_ca)
  const canManageCustomers = isChuTiem || Boolean(p.quan_ly_khach_hang)
  const canManageInventory = isChuTiem || Boolean(p.quan_ly_kho)
  const canManageServices = isChuTiem || Boolean(p.quan_ly_dich_vu)
  const canManageStaff = isChuTiem || Boolean(p.quan_ly_nhan_vien)
  const canViewPersonal = Boolean(p.xem_doanh_so_ca_nhan) || isKtv

  // Calculate today's metrics
  const startOfTodayMs = useMemo(() => {
    const d = new Date()
    d.setHours(0, 0, 0, 0)
    return d.getTime()
  }, [])

  const todayBills = bills.filter((b) => !b.is_deleted && new Date(b.created_at).getTime() >= startOfTodayMs)
  const todayRevenue = todayBills.filter(isRevenueBill).reduce((sum, b) => sum + tinhDoanhThuBill(b), 0)
  const todayOrdersCount = todayBills.filter((b) => b.status === 'da_thanh_toan' && !b.bill_dieu_chinh_cho_id).length

  // Shift & cash metrics
  const activeShift = shifts.find((s) => s.trang_thai === 'dang_mo')
  const tonQuy = activeShift ? tinhQuyCa(activeShift, bills, cashVouchers).tonLyThuyet : 0
  const activeBillsCount = bills.filter(
    (b) => !b.is_deleted && (b.status === 'dang_thuc_hien' || b.status === 'cho_thanh_toan')
  ).length

  // Metrics dành riêng cho Kỹ thuật viên (KTV)
  const { data: serverStaff = [] } = useStaffQuery()
  const { myStaffIds, myStaffNames } = useMemo(() => {
    const ids = new Set<string>()
    const names = new Set<string>()
    if (!currentUser) return { myStaffIds: ids, myStaffNames: names }
    if (currentUser.nhan_vien_id) ids.add(currentUser.nhan_vien_id)

    const norm = (s: string) => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim()
    const cleanUserFullName = norm(currentUser.ho_ten || '')
    const cleanUsername = norm(currentUser.ten_dang_nhap || '')
    const userWords = cleanUserFullName.split(/\s+/).filter(Boolean)

    for (const s of serverStaff) {
      const cleanStaffFullName = norm(s.ho_ten || '')
      const staffWords = cleanStaffFullName.split(/\s+/).filter(Boolean)
      const staffLastName = staffWords[staffWords.length - 1] || ''

      const isExactId = Boolean(currentUser.nhan_vien_id && s.id === currentUser.nhan_vien_id)
      const isExactName = Boolean(cleanUserFullName && cleanStaffFullName === cleanUserFullName)
      const isWordMatch =
        userWords.length > 0 &&
        userWords.some((w) => w.length >= 3 && cleanStaffFullName.includes(w)) &&
        staffWords.some((w) => w.length >= 3 && cleanUserFullName.includes(w))
      const isUsernameMatch = Boolean(cleanUsername && staffLastName && cleanUsername.includes(staffLastName))

      if (isExactId || isExactName || isWordMatch || isUsernameMatch) {
        ids.add(s.id)
        names.add(s.ho_ten.trim())
        if (staffLastName) names.add(staffLastName)
      }
    }
    if (currentUser.ho_ten) names.add(currentUser.ho_ten.trim())
    return { myStaffIds: ids, myStaffNames: names }
  }, [currentUser, serverStaff])

  const myBills = useMemo(() => {
    if (myStaffIds.size === 0) return []
    const norm = (s: string) => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim()
    return bills.filter((b) => {
      if (b.is_deleted) return false
      // 1. Phân công trong assigned_staff_ids
      if (b.assigned_staff_ids && b.assigned_staff_ids.length > 0) {
        const hasAssigned = b.assigned_staff_ids.some((sid) => {
          if (myStaffIds.has(sid)) return true
          const st = serverStaff.find((s) => s.id === sid)
          if (st) {
            if (myStaffIds.has(st.id)) return true
            for (const name of myStaffNames) {
              if (name.length >= 2 && norm(st.ho_ten).includes(norm(name))) return true
            }
          }
          return false
        })
        if (hasAssigned) return true
      }
      // 2. Nhóm dịch vụ
      if (b.groups && b.groups.length > 0) {
        const hasGroup = b.groups.some((g) => {
          if (myStaffIds.has(g.nhan_vien_id)) return true
          if (g.ten_nhom) {
            const lowerGroup = norm(g.ten_nhom)
            for (const name of myStaffNames) {
              if (name.length >= 2 && lowerGroup.includes(norm(name))) return true
            }
          }
          return false
        })
        if (hasGroup) return true
      }
      // 3. Item chi tiết
      if (b.groups && b.groups.length > 0) {
        const hasItem = b.groups.some((g) =>
          (g.items || []).some((i) => i.nv_ghi_de_id && myStaffIds.has(i.nv_ghi_de_id))
        )
        if (hasItem) return true
      }
      return false
    })
  }, [bills, myStaffIds, myStaffNames, serverStaff])

  const myTodayBills = useMemo(() => {
    return myBills.filter((b) => new Date(b.created_at).getTime() >= startOfTodayMs)
  }, [myBills, startOfTodayMs])

  const myTodayRevenue = useMemo(() => {
    return myTodayBills.reduce((sum, b) => {
      const myGroups = (b.groups || []).filter((g) => myStaffIds.has(g.nhan_vien_id))
      return (
        sum +
        myGroups.reduce(
          (gSum, g) =>
            gSum + (g.items || []).reduce((iSum, i) => iSum + (i.gia_thuc_thu ?? i.gia_niem_yet ?? 0) * (i.so_luong || 1), 0),
          0
        )
      )
    }, 0)
  }, [myTodayBills, myStaffIds])

  const myTodayCommission = useMemo(() => {
    return myTodayBills.reduce((sum, b) => {
      const myGroups = (b.groups || []).filter((g) => myStaffIds.has(g.nhan_vien_id))
      return sum + myGroups.reduce((gSum, g) => gSum + (g.hoa_hong || 0), 0)
    }, 0)
  }, [myTodayBills, myStaffIds])

  const myTodayServicesCount = useMemo(() => {
    return myTodayBills.reduce((sum, b) => {
      const myGroups = (b.groups || []).filter((g) => myStaffIds.has(g.nhan_vien_id))
      return sum + myGroups.reduce((gSum, g) => gSum + (g.items || []).length, 0)
    }, 0)
  }, [myTodayBills, myStaffIds])

  const myActiveBillsCount = useMemo(() => {
    return myBills.filter(
      (b) => b.status === 'dang_thuc_hien' || b.status === 'cho_thanh_toan'
    ).length
  }, [myBills])

  const [timeFilter, setTimeFilter] = useState<'day' | 'week' | 'month' | 'year'>('day')

  // Filter bills by selected time period
    const getFilteredBillsByPeriod = useCallback((billsList: BillData[], filter: 'day' | 'week' | 'month' | 'year') => {
      const now = new Date()
      let startTime = new Date()

      if (filter === 'day') {
        startTime.setHours(0, 0, 0, 0)
      } else if (filter === 'week') {
        const dayOfWeek = now.getDay()
        const diffToMon = dayOfWeek === 0 ? 6 : dayOfWeek - 1
        startTime.setDate(now.getDate() - diffToMon)
        startTime.setHours(0, 0, 0, 0)
      } else if (filter === 'month') {
        startTime = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0)
      } else if (filter === 'year') {
        startTime = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0)
      }

      return billsList.filter((b) => !b.is_deleted && new Date(b.created_at).getTime() >= startTime.getTime())
  }, [])

  const periodBills = useMemo(() => getFilteredBillsByPeriod(bills, timeFilter), [bills, timeFilter, getFilteredBillsByPeriod])
  const periodRevenue = useMemo(() => periodBills.filter(isRevenueBill).reduce((sum, b) => sum + tinhDoanhThuBill(b), 0), [periodBills])
  const periodPaidOrders = useMemo(() => periodBills.filter((b) => b.status === 'da_thanh_toan' && !b.bill_dieu_chinh_cho_id).length, [periodBills])

  // Period metrics cho KTV
  const myPeriodBills = useMemo(() => getFilteredBillsByPeriod(myBills, timeFilter), [myBills, timeFilter, getFilteredBillsByPeriod])
    const myPeriodRevenue = useMemo(() => {
      return myPeriodBills.reduce((sum, b) => {
        const myGroups = (b.groups || []).filter((g) => myStaffIds.has(g.nhan_vien_id))
        return (
          sum +
          myGroups.reduce(
            (gSum, g) =>
              gSum + (g.items || []).reduce((iSum, i) => iSum + (i.gia_thuc_thu ?? i.gia_niem_yet ?? 0) * (i.so_luong || 1), 0),
            0
          )
        )
  }, 0)
}, [myPeriodBills, myStaffIds])

const myPeriodCommission = useMemo(() => {
  return myPeriodBills.reduce((sum, b) => {
    const myGroups = (b.groups || []).filter((g) => myStaffIds.has(g.nhan_vien_id))
    return sum + myGroups.reduce((gSum, g) => gSum + (g.hoa_hong || 0), 0)
  }, 0)
}, [myPeriodBills, myStaffIds])

const myPeriodPaidCount = useMemo(() => myPeriodBills.filter((b) => b.status === 'da_thanh_toan').length, [myPeriodBills])

const periodLabels = {
  day: 'HÔM NAY',
  week: 'TUẦN NÀY',
  month: 'THÁNG NÀY',
  year: 'NĂM NAY',
}

const todayFormatted = new Date().toLocaleDateString('vi-VN', {
  weekday: 'short',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})

// Định nghĩa danh sách Lối tắt (Shortcuts) theo đúng phân quyền
const shortcuts = isKtv
  ? [
    { href: '/bill/cua-toi', label: 'Bill của tôi', icon: Store, color: 'bg-rose-500/10 text-rose-600' },
    { href: '/doanh-so-ca-nhan', label: 'Lương & HH', icon: TrendingUp, color: 'bg-amber-500/10 text-amber-600' },
    { href: '/cham-cong', label: 'Chấm công', icon: CalendarClock, color: 'bg-emerald-500/10 text-emerald-600' },
    { href: '/hinh-anh', label: 'Thư viện ảnh', icon: Camera, color: 'bg-indigo-500/10 text-indigo-600' },
    { href: '/bao-cao/don-hang', label: 'Báo cáo đơn', icon: FileText, color: 'bg-teal-500/10 text-teal-600' },
    // Chỉ hiện nếu được Chủ tiệm cấp thêm quyền
    canManageBills ? { href: '/bill', label: 'Quản lý đơn', icon: Receipt, color: 'bg-indigo-500/10 text-indigo-600' } : null,
    canManageCustomers ? { href: '/khach-hang', label: 'Khách hàng', icon: Users, color: 'bg-blue-500/10 text-blue-600' } : null,
    canManageInventory ? { href: '/kho', label: 'Kho vật tư', icon: Boxes, color: 'bg-amber-500/10 text-amber-600' } : null,
    canManageServices ? { href: '/danh-muc', label: 'Dịch vụ', icon: Package, color: 'bg-purple-500/10 text-purple-600' } : null,
    canManageShifts ? { href: '/ca-lam-viec', label: 'Thu chi', icon: Wallet, color: 'bg-rose-500/10 text-rose-600' } : null,
  ].filter(Boolean) as { href: string; label: string; icon: any; color: string }[]
  : [
    canManageBills ? { href: '/bill', label: 'Đơn hàng', icon: Store, color: 'bg-rose-500/10 text-rose-600' } : null,
    canManageServices ? { href: '/danh-muc/dich-vu', label: 'Dịch vụ', icon: Package, color: 'bg-amber-500/10 text-amber-600' } : null,
    canManageCustomers ? { href: '/khach-hang', label: 'Khách hàng', icon: Users, color: 'bg-emerald-500/10 text-emerald-600' } : null,
    canManageShifts ? { href: '/ca-lam-viec', label: 'Thu chi', icon: Wallet, color: 'bg-indigo-500/10 text-indigo-600' } : null,
    canManageInventory ? { href: '/kho', label: 'Kho vật tư', icon: Boxes, color: 'bg-amber-500/10 text-amber-600' } : null,
    canViewTotalRevenue
      ? { href: '/bao-cao', label: 'Báo cáo', icon: BarChart3, color: 'bg-teal-500/10 text-teal-600' }
      : { href: '/bao-cao/don-hang', label: 'Báo cáo đơn', icon: FileText, color: 'bg-teal-500/10 text-teal-600' },
    { href: '/booking', label: 'Booking & Ghế', icon: CalendarDays, color: 'bg-blue-500/10 text-blue-600' },
    { href: '/hinh-anh', label: 'Thư viện ảnh', icon: Camera, color: 'bg-pink-500/10 text-pink-600' },
    { href: '/cham-cong', label: 'Chấm công', icon: CalendarClock, color: 'bg-violet-500/10 text-violet-600' },
  ].filter(Boolean) as { href: string; label: string; icon: any; color: string }[]

return (
  <div className="space-y-4 sm:space-y-6">
    {/* Mobile Floating Action Button (+) for Create Bill (Chỉ hiện khi có quyền tạo bill) */}
    {canManageBills && (
      <Link
        href="/bill?new=true"
        className="sm:hidden fixed right-4 bottom-20 z-50 w-14 h-14 rounded-full bg-brand-gold text-white shadow-xl flex items-center justify-center active:scale-90 transition-all border border-surface hover:brightness-110"
        aria-label="Tạo hóa đơn mới"
        title="Tạo hóa đơn mới"
      >
        <Plus className="w-7 h-7 stroke-[2.5]" />
      </Link>
    )}

    {/* ========================================================================= */}
    {/* MOBILE OVERVIEW (≤ 640px) */}
    {/* ========================================================================= */}
    <div className="sm:hidden space-y-4">
      {/* Compact Header with inline Refresh Button */}
      <div className="flex items-center justify-between pt-1">
        <div>
          <p className="ts-m-head__eyebrow">
            {isKtv ? 'Kỹ Thuật Viên' : isLeTan ? 'Vận Hành Lễ Tân' : 'Tổng Quan'} · {todayFormatted}
          </p>
          <h1 className="ts-m-head__title">
            {isKtv ? (currentUser?.ho_ten ? `Chào, ${currentUser.ho_ten.split(' ').slice(-1)[0]}` : 'Bàn Làm Việc KTV') : 'Quản Lý Salon & POS'}
          </h1>
        </div>
        <button
          onClick={() => window.location.reload()}
          className="p-2 rounded-xl border border-line bg-surface text-muted hover:text-foreground active:scale-90 transition-all shadow-xs"
          aria-label="Làm mới"
          title="Làm mới"
        >
          <RotateCw className="w-4.5 h-4.5" />
        </button>
      </div>

      {/* Integrated KPI Container (Role-Aware) */}
      {isKtv ? (
        /* KPI cho Kỹ thuật viên */
        <section className="ts-m-kpi" aria-label="Chỉ số cá nhân hôm nay">
          <Link
            href="/doanh-so-ca-nhan"
            className="ts-m-kpi__main"
            style={{ display: 'block', textDecoration: 'none', color: 'inherit' }}
          >
            <div className="ts-m-kpi__label">
              <span>Hoa Hồng Hôm Nay (Ước Tính)</span>
              <span className="ts-chip-icon ts-chip-icon--primary" style={{ width: '28px', height: '28px' }}>
                <TrendingUp className="w-4 h-4" />
              </span>
            </div>
            <div className="ts-m-kpi__value">{myTodayCommission.toLocaleString('vi-VN')} đ</div>
          </Link>
          <div className="ts-m-kpi__split">
            <Link href="/bill/cua-toi" className="ts-m-kpi__cell">
              <div className="ts-m-kpi__small">Doanh Số Của Tôi</div>
              <div className="ts-m-kpi__num">{myTodayRevenue.toLocaleString('vi-VN')} đ</div>
              <div className="ts-m-kpi__small">{myTodayServicesCount} lượt dịch vụ đã làm</div>
            </Link>
            <Link href="/cham-cong" className="ts-m-kpi__cell">
              <div className="ts-m-kpi__small">Đang Phục Vụ</div>
              <div className="ts-m-kpi__num">{myActiveBillsCount} <span className="ts-stat__unit">đơn</span></div>
              <div className="ts-m-kpi__small" style={{ color: 'var(--success-text)', fontWeight: 600 }}>
                ● Đang làm việc
              </div>
            </Link>
          </div>
        </section>
      ) : (
        /* KPI cho Chủ tiệm / Quản lý / Lễ tân */
        <section className="ts-m-kpi" aria-label="Chỉ số hôm nay">
          {canViewTotalRevenue ? (
            <Link
              href="/bao-cao/don-hang"
              className="ts-m-kpi__main"
              style={{ display: 'block', textDecoration: 'none', color: 'inherit' }}
            >
              <div className="ts-m-kpi__label">
                <span>Doanh Thu Hôm Nay</span>
                <span className="ts-chip-icon ts-chip-icon--success" style={{ width: '28px', height: '28px' }}>
                  <TrendingUp className="w-4 h-4" />
                </span>
              </div>
              <div className="ts-m-kpi__value">{todayRevenue.toLocaleString('vi-VN')} đ</div>
            </Link>
          ) : (
            <Link
              href="/bill"
              className="ts-m-kpi__main"
              style={{ display: 'block', textDecoration: 'none', color: 'inherit' }}
            >
              <div className="ts-m-kpi__label">
                <span>Đơn Hàng Hôm Nay</span>
                <span className="ts-chip-icon ts-chip-icon--primary" style={{ width: '28px', height: '28px' }}>
                  <Store className="w-4 h-4" />
                </span>
              </div>
              <div className="ts-m-kpi__value">{todayOrdersCount} <span className="text-sm font-semibold">đơn đã thanh toán</span></div>
            </Link>
          )}
          <div className="ts-m-kpi__split">
            <Link href="/bill" className="ts-m-kpi__cell">
              <div className="ts-m-kpi__small">Đã Thanh Toán</div>
              <div className="ts-m-kpi__num">{todayOrdersCount} <span className="ts-stat__unit">đơn</span></div>
              <div className="ts-m-kpi__small">{activeBillsCount} khách đang làm</div>
            </Link>
            {canManageShifts ? (
              <Link href="/ca-lam-viec" className="ts-m-kpi__cell">
                <div className="ts-m-kpi__small">Tồn Quỹ Ca</div>
                <div className="ts-m-kpi__num">{tonQuy.toLocaleString('vi-VN')} đ</div>
                <div
                  className="ts-m-kpi__small"
                  style={{ color: activeShift ? 'var(--success-text)' : 'var(--ink-muted)', fontWeight: 600 }}
                >
                  {activeShift ? '● Đang mở ca' : '○ Chưa mở ca'}
                </div>
              </Link>
            ) : (
              <Link href="/cham-cong" className="ts-m-kpi__cell">
                <div className="ts-m-kpi__small">Chấm Công Ca</div>
                <div className="ts-m-kpi__num">Hôm nay</div>
                <div className="ts-m-kpi__small" style={{ color: 'var(--success-text)', fontWeight: 600 }}>
                  ● Đang trong ca
                </div>
              </Link>
            )}
          </div>
        </section>
      )}

      {/* Dynamic Shortcut Icon Grid theo vai trò và quyền hạn */}
      <nav className="bg-surface rounded-2xl border border-line p-4 shadow-xs" aria-label="Lối tắt vận hành">
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-y-5 gap-x-2">
          {shortcuts.map((sc) => {
            const Icon = sc.icon
            return (
              <Link
                key={sc.href + sc.label}
                href={sc.href}
                className="flex flex-col items-center justify-center text-center group cursor-pointer active:scale-95 transition-transform"
              >
                <div
                  className={`w-12 h-12 rounded-2xl ${sc.color} flex items-center justify-center mb-1.5 transition-all group-hover:scale-110`}
                >
                  <Icon className="w-6 h-6" />
                </div>
                <span className="text-xs font-medium text-foreground tracking-tight truncate max-w-full">
                  {sc.label}
                </span>
              </Link>
            )
          })}
        </div>
      </nav>

      {/* Recent Bills Mobile List */}
      <section className="ts-m-list">
        <div className="ts-m-list__head">
          <h2 className="ts-m-list__title">{isKtv ? 'Hóa Đơn Của Tôi Hôm Nay' : 'Hóa Đơn Hôm Nay'}</h2>
          <Link className="ts-link" href={isKtv ? '/bill/cua-toi' : '/bill'}>
            <span>Xem Tất Cả</span>
            <ChevronRight className="w-4 h-4" />
          </Link>
        </div>

        {(isKtv ? myTodayBills : todayBills).length === 0 ? (
          <div className="ts-card ts-table__empty">
            {isKtv ? 'Bạn chưa có lượt phục vụ nào trong ngày hôm nay.' : 'Chưa có hóa đơn nào phát sinh trong ngày hôm nay.'}
          </div>
        ) : (
          (isKtv ? myTodayBills : todayBills).slice(0, 5).map((bill) => {
            const billTotal = tinhDoanhThuBill(bill)
            const firstLetter = bill.customer_name ? bill.customer_name.charAt(0).toUpperCase() : 'K'
            const timeStr = new Date(bill.created_at).toLocaleTimeString('vi-VN', {
              hour: '2-digit',
              minute: '2-digit',
            })

            return (
              <Link key={bill.id} className="ts-m-row" href={isKtv ? '/bill/cua-toi' : '/bill'}>
                <span className="ts-m-row__avatar">{firstLetter}</span>
                <span className="ts-m-row__main">
                  <span className="ts-m-row__name">{bill.customer_name || 'Khách vãng lai'}</span>
                  <span className="ts-m-row__sub">
                    {bill.id.startsWith('#') ? bill.id : `#${bill.id}`} · {timeStr}
                  </span>
                </span>
                <span className="ts-m-row__end">
                  <span className="ts-m-row__amount">{billTotal.toLocaleString('vi-VN')} đ</span>
                  {bill.status === 'da_thanh_toan' ? (
                    <span className="ts-badge ts-badge--success">Đã thanh toán</span>
                  ) : bill.status === 'dang_thuc_hien' ? (
                    <span className="ts-badge ts-badge--info">Đang làm DV</span>
                  ) : (
                    <span className="ts-badge ts-badge--warning">Chờ thanh toán</span>
                  )}
                </span>
              </Link>
            )
          })
        )}
      </section>
    </div>

    {/* ========================================================================= */}
    {/* DESKTOP OVERVIEW (> 640px) */}
    {/* ========================================================================= */}
    <div className="hidden sm:block space-y-3.5">
      {/* Header Bar with Time Filter */}
      <div className="ts-card p-0 overflow-hidden">
        <div className="ts-page-header flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <div className="ts-page-header__eyebrow">
              <Sparkles />
              <span>{isKtv ? 'BÀN LÀM VIỆC KỸ THUẬT VIÊN' : 'TỔNG QUAN POS & KINH DOANH'}</span>
            </div>
            <h1 className="ts-page-header__title">
              {isKtv ? `Doanh Số & Hoa Hồng · ${currentUser?.ho_ten || 'Kỹ Thuật Viên'}` : 'Quản Lý Salon & Dashboard'}
            </h1>
            <p className="ts-page-header__meta">
              {todayFormatted} • {isKtv ? `${myActiveBillsCount} đơn đang phục vụ` : `${activeBillsCount} đơn hàng đang thực hiện dịch vụ`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Filter Tabs: Ngày, Tuần, Tháng, Năm */}
            <div className="flex items-center p-1 bg-surface-subtle border border-line rounded-xl">
              <button
                onClick={() => setTimeFilter('day')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${timeFilter === 'day'
                    ? 'bg-surface text-brand-gold font-bold shadow-xs border border-line'
                    : 'text-muted hover:text-foreground'
                  }`}
              >
                Ngày
              </button>
              <button
                onClick={() => setTimeFilter('week')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${timeFilter === 'week'
                    ? 'bg-surface text-brand-gold font-bold shadow-xs border border-line'
                    : 'text-muted hover:text-foreground'
                  }`}
              >
                Tuần
              </button>
              <button
                onClick={() => setTimeFilter('month')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${timeFilter === 'month'
                    ? 'bg-surface text-brand-gold font-bold shadow-xs border border-line'
                    : 'text-muted hover:text-foreground'
                  }`}
              >
                Tháng
              </button>
              <button
                onClick={() => setTimeFilter('year')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${timeFilter === 'year'
                    ? 'bg-surface text-brand-gold font-bold shadow-xs border border-line'
                    : 'text-muted hover:text-foreground'
                  }`}
              >
                Năm
              </button>
            </div>

            <button
              onClick={() => window.location.reload()}
              className="ts-btn ts-btn--secondary ts-btn--icon"
              title="Tải lại dữ liệu"
            >
              <RotateCw />
            </button>

            {canManageBills ? (
              <Link href="/bill?new=true" className="ts-btn ts-btn--primary ts-btn--lg">
                <Plus />
                <span>Tạo Hóa Đơn Mới</span>
              </Link>
            ) : isKtv ? (
              <Link href="/doanh-so-ca-nhan" className="ts-btn ts-btn--primary ts-btn--lg">
                <Coins />
                <span>Xem Bảng Lương & HH</span>
              </Link>
            ) : null}
          </div>
        </div>
      </div>

      {/* 3 Core Metric Cards (Role-Aware) */}
      {isKtv ? (
        /* Cards Desktop cho KTV */
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-3.5">
          <div className="ts-card ts-stat">
            <div className="ts-stat__head">
              <span className="ts-stat__label">HOA HỒNG CỦA TÔI ({periodLabels[timeFilter]})</span>
              <div className="ts-chip-icon ts-chip-icon--primary">
                <TrendingUp />
              </div>
            </div>
            <div className="ts-stat__value ts-num">{myPeriodCommission.toLocaleString('vi-VN')} đ</div>
            <div className="ts-stat__foot">
              <span>Ước tính từ các dịch vụ đã thực hiện</span>
              <Link href="/doanh-so-ca-nhan" className="ts-link">
                <span>Chi tiết</span>
                <ChevronRight />
              </Link>
            </div>
          </div>

          <div className="ts-card ts-stat">
            <div className="ts-stat__head">
              <span className="ts-stat__label">DOANH SỐ ĐÓNG GÓP ({periodLabels[timeFilter]})</span>
              <div className="ts-chip-icon ts-chip-icon--violet">
                <Receipt />
              </div>
            </div>
            <div className="ts-stat__value ts-num">{myPeriodRevenue.toLocaleString('vi-VN')} đ</div>
            <div className="ts-stat__foot">
              <span>{myPeriodPaidCount} đơn đã hoàn tất thanh toán</span>
              <Link href="/bill/cua-toi" className="ts-link">
                <span>Bill của tôi</span>
                <ChevronRight />
              </Link>
            </div>
          </div>

          <div className="ts-card ts-stat">
            <div className="ts-stat__head">
              <span className="ts-stat__label">TRẠNG THÁI CA & CHẤM CÔNG</span>
              <div className="ts-chip-icon ts-chip-icon--success">
                <Clock />
              </div>
            </div>
            <div className="ts-stat__value ts-num">
              {myActiveBillsCount > 0 ? `${myActiveBillsCount} đơn đang làm` : 'Sẵn sàng nhận khách'}
            </div>
            <div className="ts-stat__foot">
              <span>Theo dõi bảng chấm công ca</span>
              <Link href="/cham-cong" className="ts-link">
                <span>Chấm công</span>
                <ChevronRight />
              </Link>
            </div>
          </div>
        </div>
      ) : (
        /* Cards Desktop cho Chủ tiệm / Lễ tân */
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-3.5">
          {/* Metric 1: Revenue (Nếu không có quyền thì hiện số đơn) */}
          <div className="ts-card ts-stat">
            <div className="ts-stat__head">
              <span className="ts-stat__label">
                {canViewTotalRevenue ? `DOANH THU ${periodLabels[timeFilter]}` : `ĐƠN HÀNG ${periodLabels[timeFilter]}`}
              </span>
              <div className="ts-chip-icon ts-chip-icon--primary">
                <TrendingUp />
              </div>
            </div>
            <div className="ts-stat__value ts-num">
              {canViewTotalRevenue ? `${periodRevenue.toLocaleString('vi-VN')} đ` : `${periodBills.length} đơn`}
            </div>
            <div className="ts-stat__foot">
              <span>Tổng thu từ POS ({periodBills.length} hóa đơn)</span>
              <Link href="/bao-cao/don-hang" className="ts-link">
                <span>Báo cáo</span>
                <ChevronRight />
              </Link>
            </div>
          </div>

          {/* Metric 2: Orders Count */}
          <div className="ts-card ts-stat">
            <div className="ts-stat__head">
              <span className="ts-stat__label">ĐƠN ĐÃ THANH TOÁN ({periodLabels[timeFilter]})</span>
              <div className="ts-chip-icon ts-chip-icon--violet">
                <Receipt />
              </div>
            </div>
            <div className="ts-stat__value ts-num">
              {periodPaidOrders} <span className="ts-stat__unit">đơn</span>
            </div>
            <div className="ts-stat__foot">
              <span>{activeBillsCount} khách đang dùng dịch vụ</span>
              <Link href="/bill" className="ts-link">
                <span>Xem tất cả</span>
                <ChevronRight />
              </Link>
            </div>
          </div>

          {/* Metric 3: Shift Cash */}
          <div className="ts-card ts-stat">
            <div className="ts-stat__head">
              <span className="ts-stat__label">TỒN QUỸ CA HIỆN TẠI</span>
              <div className="ts-chip-icon ts-chip-icon--success">
                <Clock />
              </div>
            </div>
            <div className="ts-stat__value ts-num">{tonQuy.toLocaleString('vi-VN')} đ</div>
            <div className="ts-stat__foot">
              <span>
                Trạng thái:{' '}
                {activeShift ? (
                  <span className="ts-badge ts-badge--success">Đang mở ca</span>
                ) : (
                  <span className="ts-badge ts-badge--neutral">Chưa mở</span>
                )}
              </span>
              <Link href="/ca-lam-viec" className="ts-link">
                <span>Quản lý ca</span>
                <ChevronRight />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Recent Orders Data Table (Desktop) */}
      <div className="ts-table-card">
        <div className="ts-table-card__head">
          <div>
            <h3 className="ts-table-card__title">
              {isKtv ? 'Hóa Đơn Của Tôi Mới Nhất Trong Ngày' : 'Hóa Đơn Mới Nhất Trong Ngày'}
            </h3>
            <p className="ts-table-card__desc">
              {isKtv
                ? 'Danh sách các hóa đơn có dịch vụ do bạn trực tiếp thực hiện'
                : 'Danh sách các bill vừa thực hiện thanh toán hoặc đang dịch vụ'}
            </p>
          </div>
          <Link href={isKtv ? '/bill/cua-toi' : '/bill'} className="ts-link">
            <span>{isKtv ? 'Xem tất cả bill của tôi' : 'Quản lý tất cả đơn hàng'}</span>
            <ChevronRight />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="ts-table">
            <thead>
              <tr>
                <th>MÃ HÓA ĐƠN</th>
                <th>KHÁCH HÀNG</th>
                <th>THỜI GIAN</th>
                <th>TRẠNG THÁI</th>
                <th className="is-num">TỔNG TIỀN</th>
                <th className="text-center">THAO TÁC</th>
              </tr>
            </thead>
            <tbody>
              {(isKtv ? myTodayBills : todayBills).length === 0 ? (
                <tr>
                  <td colSpan={6} className="ts-table__empty">
                    {isKtv
                      ? 'Bạn chưa có lượt phục vụ nào trong ngày hôm nay.'
                      : 'Chưa có hóa đơn nào phát sinh trong ngày hôm nay.'}
                  </td>
                </tr>
              ) : (
                (isKtv ? myTodayBills : todayBills).slice(0, 8).map((bill) => {
                  const billTotal = tinhDoanhThuBill(bill)
                  return (
                    <tr key={bill.id}>
                      <td className="font-mono font-bold text-xs">{bill.id.startsWith('#') ? bill.id : `#${bill.id}`}</td>
                      <td>
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-full bg-slate-100 text-slate-700 font-bold text-xs flex items-center justify-center shrink-0">
                            {bill.customer_name ? bill.customer_name.charAt(0).toUpperCase() : 'K'}
                          </div>
                          <div>
                            <span className="font-semibold block">{bill.customer_name || 'Khách vãng lai'}</span>
                            {bill.customer_phone && (
                              <span className="text-[11px] is-muted ts-num">{bill.customer_phone}</span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="is-muted text-[12px] ts-num">
                        {new Date(bill.created_at).toLocaleTimeString('vi-VN', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td>
                        {bill.status === 'da_thanh_toan' ? (
                          <span className="ts-badge ts-badge--success">Đã thanh toán</span>
                        ) : bill.status === 'dang_thuc_hien' ? (
                          <span className="ts-badge ts-badge--info">Đang làm dịch vụ</span>
                        ) : (
                          <span className="ts-badge ts-badge--warning">Chờ thanh toán</span>
                        )}
                      </td>
                      <td className="is-num font-bold">{billTotal.toLocaleString('vi-VN')} đ</td>
                      <td className="text-center">
                        <Link
                          href={isKtv ? '/bill/cua-toi' : '/bill'}
                          className="ts-btn ts-btn--secondary ts-btn--sm"
                        >
                          Chi tiết
                        </Link>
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
  </div>
)
}
