'use client'

import { useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import {
  Receipt,
  Clock,
  CheckCircle2,
  Search,
  TrendingUp,
  RotateCw,
  Plus,
  UserCheck
} from 'lucide-react'
import { clsx } from 'clsx'
import { getCurrentUser, TaiKhoan, BillData } from '@/lib/bill-store'
import { useBillsQuery, useStaffQuery } from '@/hooks/use-queries'
import { cleanStaffName, getStaffShortName, getStaffDisplayName, formatServiceDoneTime } from '@/lib/format-utils'

function normalizeStr(str: string): string {
  return (str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
}

export default function MyBillsPage() {
  const router = useRouter()
  const { data: bills = [], isLoading: isBillsLoading, refetch: refetchBills } = useBillsQuery()
  const { data: staffList = [], isLoading: isStaffLoading, refetch: refetchStaff } = useStaffQuery()
  const [currentUser] = useState<TaiKhoan | null>(() => getCurrentUser())

  // State tìm kiếm & bộ lọc
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [selectedStaffOverride, setSelectedStaffOverride] = useState<string>('auto')

  const isOwnerOrAdmin = currentUser?.vai_tro === 'chu_tiem' || currentUser?.vai_tro === 'admin'

  // Refetch toàn diện dữ liệu mới nhất từ server
  const handleRefresh = async () => {
    await Promise.all([refetchBills(), refetchStaff()])
  }

  // Tập hợp các ID và tên của nhân viên hiện tại để nhận diện chính xác kể cả khi có nhiều ID hoặc chọn theo tên
  const { myStaffIds, myStaffNames, currentStaffLabel } = useMemo(() => {
    const ids = new Set<string>()
    const names = new Set<string>()

    if (!currentUser) {
      return { myStaffIds: ids, myStaffNames: names, currentStaffLabel: 'Chưa đăng nhập' }
    }

    // Nếu Chủ tiệm / Admin chọn xem theo 1 nhân viên cụ thể
    if (isOwnerOrAdmin && selectedStaffOverride !== 'auto' && selectedStaffOverride !== 'all') {
      const chosen = staffList.find((s) => s.id === selectedStaffOverride)
      if (chosen) {
        ids.add(chosen.id)
        names.add(chosen.ho_ten.trim())
        if (chosen.ten_hien_thi) names.add(chosen.ten_hien_thi.trim())
        const short = getStaffDisplayName(chosen)
        if (short) names.add(short)
        return { myStaffIds: ids, myStaffNames: names, currentStaffLabel: chosen.ten_hien_thi ? chosen.ten_hien_thi : cleanStaffName(chosen.ho_ten) }
      }
    }

    // Nếu là Admin chọn xem tất cả
    if (isOwnerOrAdmin && selectedStaffOverride === 'all') {
      staffList.forEach((s) => {
        ids.add(s.id)
        names.add(s.ho_ten.trim())
      })
      return { myStaffIds: ids, myStaffNames: names, currentStaffLabel: 'Tất cả nhân viên' }
    }

    // Với Kỹ thuật viên (hoặc Auto): Gom toàn bộ các ID nhân viên thuộc về user này
    if (currentUser.nhan_vien_id) {
      ids.add(currentUser.nhan_vien_id)
    }

    const cleanUserFullName = normalizeStr(currentUser.ho_ten || '')
    const cleanUsername = normalizeStr(currentUser.ten_dang_nhap || '')

    // Tách các từ trong tên user (vd: "lan", "nguyen")
    const userWords = cleanUserFullName.split(/\s+/).filter(Boolean)
    const userLastName = userWords[userWords.length - 1] || '' // vd "lan"

    let matchedStaffName = currentUser.ho_ten || ''

    for (const s of staffList) {
      const cleanStaffFullName = normalizeStr(s.ho_ten || '')
      const staffWords = cleanStaffFullName.split(/\s+/).filter(Boolean)
      const staffLastName = staffWords[staffWords.length - 1] || '' // Tên chính (vd "Lan")

      const isExactId = Boolean(currentUser.nhan_vien_id && s.id === currentUser.nhan_vien_id)
      const isExactName = Boolean(cleanUserFullName && cleanStaffFullName === cleanUserFullName)

      // So khớp tên tương đồng (vd "Lan Nguyễn" vs "Nguyễn Thị Lan", cùng có từ "lan" và "nguyen")
      const isWordMatch =
        userWords.length > 0 &&
        userWords.some((w) => w.length >= 3 && cleanStaffFullName.includes(w)) &&
        staffWords.some((w) => w.length >= 3 && cleanUserFullName.includes(w))

      // So khớp theo tên chính và username (vd tên chính "Lan" và username "lannguyen")
      const isUsernameMatch = Boolean(cleanUsername && staffLastName && cleanUsername.includes(staffLastName))

      if (isExactId || isExactName || isWordMatch || isUsernameMatch) {
        ids.add(s.id)
        names.add(s.ho_ten.trim())
        if (s.ten_hien_thi) names.add(s.ten_hien_thi.trim())
        if (staffLastName) names.add(staffLastName)
        if (!matchedStaffName) matchedStaffName = s.ten_hien_thi || s.ho_ten
      }
    }

    if (currentUser.ho_ten) {
      names.add(currentUser.ho_ten.trim())
      if (userLastName) names.add(userLastName)
    }

    return {
      myStaffIds: ids,
      myStaffNames: names,
      currentStaffLabel: cleanStaffName(matchedStaffName || currentUser.ho_ten || currentUser.ten_dang_nhap)
    }
  }, [currentUser, staffList, isOwnerOrAdmin, selectedStaffOverride])

  // Lọc các bill mà KTV này trực tiếp phục vụ (không bao gồm bill đã xóa mềm)
  const myServedBills = useMemo(() => {
    // Nếu chưa có ID nào và không phải là admin xem all
    if (myStaffIds.size === 0 && !isOwnerOrAdmin) return []

    return bills.filter((b) => {
      if (b.is_deleted) return false

      // Nếu Admin chọn xem tất cả
      if (isOwnerOrAdmin && selectedStaffOverride === 'all') {
        return true
      }

      // 1. Phân công phục vụ trực tiếp qua assigned_staff_ids (ô Nhân viên phục vụ trên Bill)
      if (b.assigned_staff_ids && b.assigned_staff_ids.length > 0) {
        const hasAssigned = b.assigned_staff_ids.some((sid) => {
          if (myStaffIds.has(sid)) return true
          const st = staffList.find((s) => s.id === sid)
          if (st) {
            if (myStaffIds.has(st.id)) return true
            for (const name of myStaffNames) {
              if (name.length >= 2 && normalizeStr(st.ho_ten).includes(normalizeStr(name))) return true
            }
          }
          return false
        })
        if (hasAssigned) return true
      }

      // 2. Nhân viên có phân vùng / nhóm dịch vụ (groups)
      if (b.groups && b.groups.length > 0) {
        const hasGroup = b.groups.some((g) => {
          if (myStaffIds.has(g.nhan_vien_id)) return true
          // Hoặc tên nhóm ghi rõ phân vùng (vd: "Phân vùng: Lan", "Lan - Nail Chân...")
          if (g.ten_nhom) {
            const lowerGroup = normalizeStr(g.ten_nhom)
            for (const name of myStaffNames) {
              if (name.length >= 2 && lowerGroup.includes(normalizeStr(name))) return true
            }
          }
          return false
        })
        if (hasGroup) return true
      }

      // 3. Nhân viên làm dịch vụ cụ thể trong items (nv_ghi_de_id)
      if (b.groups && b.groups.length > 0) {
        const hasItem = b.groups.some((g) =>
          (g.items || []).some((i) => i.nv_ghi_de_id && myStaffIds.has(i.nv_ghi_de_id))
        )
        if (hasItem) return true
      }

      // 4. Người tạo đơn là KTV này
      if (currentUser?.ho_ten && b.created_by && normalizeStr(b.created_by) === normalizeStr(currentUser.ho_ten)) {
        return true
      }

      return false
    })
  }, [bills, myStaffIds, myStaffNames, staffList, currentUser, isOwnerOrAdmin, selectedStaffOverride])

  // Định dạng dữ liệu cho bảng
  const formattedMyBills = useMemo(() => {
    return myServedBills.map((b) => {
      // Các groups mà KTV phụ trách
      const myGroups = (b.groups || []).filter((g) => {
        if (myStaffIds.has(g.nhan_vien_id)) return true
        if (g.ten_nhom) {
          const lowerGroup = normalizeStr(g.ten_nhom)
          for (const name of myStaffNames) {
            if (name.length >= 2 && lowerGroup.includes(normalizeStr(name))) return true
          }
        }
        return false
      })

      // Dịch vụ do KTV này trực tiếp làm
      const myDirectItems: { name: string; qty: number; price: number; is_done?: boolean; completed_at?: string }[] = []

      // Items trong nhóm của mình
      myGroups.forEach((g) => {
        ;(g.items || []).forEach((i) => {
          if (!i.nv_ghi_de_id || myStaffIds.has(i.nv_ghi_de_id)) {
            myDirectItems.push({
              name: i.ten_dich_vu,
              qty: i.so_luong,
              price: i.gia_thuc_thu || i.gia_niem_yet,
              is_done: i.is_done,
              completed_at: i.completed_at
            })
          }
        })
      })

      // Items trong nhóm của KTV khác nhưng ghi đè cho mình
      ;(b.groups || []).forEach((g) => {
        if (!myGroups.includes(g)) {
          ;(g.items || []).forEach((i) => {
            if (i.nv_ghi_de_id && myStaffIds.has(i.nv_ghi_de_id)) {
              myDirectItems.push({
                name: i.ten_dich_vu,
                qty: i.so_luong,
                price: i.gia_thuc_thu || i.gia_niem_yet,
                is_done: i.is_done,
                completed_at: i.completed_at
              })
            }
          })
        }
      })

      // Nếu KTV được gán vào bill nhưng chưa có item riêng (vd bill đang chuẩn bị hoặc làm chung)
      const allBillItems = (b.groups || []).flatMap((g) =>
        (g.items || []).map((i) => ({
          name: i.ten_dich_vu,
          qty: i.so_luong,
          price: i.gia_thuc_thu || i.gia_niem_yet,
          is_done: i.is_done,
          completed_at: i.completed_at
        }))
      )

      const displayServices = myDirectItems.length > 0 ? myDirectItems : allBillItems

      // Kiểm tra KTV này đã bấm Lưu hoàn thành phần việc của mình chưa
      const myGroupTimes = myGroups.map((g) => g.completed_at).filter((t): t is string => Boolean(t))
      const isMyPartDone = myGroups.length > 0 && myGroups.every((g) => Boolean(g.completed_at))
      const latestDoneTime = myGroupTimes.length > 0 ? myGroupTimes[myGroupTimes.length - 1] : undefined

      // Tính tổng tiền hóa đơn
      const grandSubtotal = (b.groups || []).reduce(
        (sum, g) =>
          sum + (g.items || []).reduce((s, i) => s + (i.gia_thuc_thu ?? i.gia_niem_yet ?? 0) * (i.so_luong || 1), 0),
        0
      )
      const discount = b.discount_amount || 0
      const voucherDiscount = b.discount_voucher || 0
      const totalAmount = Math.max(0, grandSubtotal - discount - voucherDiscount)

      // Hoa hồng tạm tính
      const totalComm = myGroups.reduce((sum, g) => sum + (g.hoa_hong || 0), 0)

      return {
        id: b.id,
        rawBill: b,
        customerName: b.customer_name || 'Khách vãng lai',
        customerPhone: b.customer_phone || '',
        services: displayServices,
        status: b.status,
        isMyPartDone,
        latestDoneTime,
        time: b.updated_at || b.created_at,
        comm: totalComm,
        totalAmount
      }
    })
  }, [myServedBills, myStaffIds, myStaffNames])

  // Sắp xếp đơn mới nhất lên đầu
  const sortedBills = useMemo(() => {
    return [...formattedMyBills].sort((a, b) => {
      const timeA = new Date(a.time).getTime() || 0
      const timeB = new Date(b.time).getTime() || 0
      return timeB - timeA
    })
  }, [formattedMyBills])

  // Lọc theo từ khóa tìm kiếm và trạng thái
  const filteredBills = useMemo(() => {
    return sortedBills.filter((item) => {
      // Lọc trạng thái
      if (statusFilter === 'dang_thuc_hien') {
        if (item.status !== 'dang_thuc_hien' && item.status !== 'cho_thanh_toan') {
          return false
        }
      } else if (statusFilter !== 'all' && item.status !== statusFilter) {
        return false
      }

      // Tìm kiếm theo mã bill, tên khách hoặc SĐT
      if (searchTerm.trim()) {
        const query = searchTerm.toLowerCase().trim()
        const matchId = item.id.toLowerCase().includes(query)
        const matchName = item.customerName.toLowerCase().includes(query)
        const matchPhone = item.customerPhone.includes(query)
        const matchService = item.services.some((s) => s.name.toLowerCase().includes(query))
        if (!matchId && !matchName && !matchPhone && !matchService) {
          return false
        }
      }
      return true
    })
  }, [sortedBills, statusFilter, searchTerm])

  // Thống kê nhanh KPI
  const stats = useMemo(() => {
    const totalCount = formattedMyBills.length
    const activeCount = formattedMyBills.filter(
      (b) => b.status === 'dang_thuc_hien' || b.status === 'cho_thanh_toan'
    ).length
    const totalCommission = formattedMyBills.reduce((sum, b) => sum + b.comm, 0)
    return { totalCount, activeCount, totalCommission }
  }, [formattedMyBills])

  // Điều hướng mở trực tiếp đơn hàng
  const handleOpenBill = (billId: string) => {
    router.push(`/bill?id=${encodeURIComponent(billId)}`)
  }

  const isLoading = isBillsLoading || isStaffLoading

  return (
    <div className="space-y-3 max-w-7xl mx-auto px-2 sm:px-4 py-2">
      {/* HEADER SECTION - TINH GỌN, CHỈ 1 NÚT TẠO ĐƠN & KHÔNG CÓ TIÊU ĐỀ THỪA */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <div className="inline-flex items-center space-x-1.5 bg-gradient-to-r from-amber-500/10 via-amber-500/20 to-transparent border border-brand-gold/30 px-2.5 py-1 rounded-full text-[10px] font-bold text-brand-gold tracking-widest uppercase shadow-2xs">
            <Receipt className="w-3.5 h-3.5" />
            <span>THS-002 • BILL CỦA TÔI</span>
          </div>

          {currentStaffLabel && (
            <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-700">
              <UserCheck className="w-3 h-3 text-amber-500" />
              <span>{currentStaffLabel}</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Dropdown xem KTV dành riêng cho Chủ tiệm / Admin */}
          {isOwnerOrAdmin && (
            <select
              value={selectedStaffOverride}
              onChange={(e) => setSelectedStaffOverride(e.target.value)}
              className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-medium text-slate-700 dark:text-slate-300 focus:ring-1 focus:ring-amber-500 shadow-2xs cursor-pointer"
              title="Chọn xem theo nhân viên"
            >
              <option value="auto">KTV: {cleanStaffName(currentUser?.ho_ten) || 'Tự động'}</option>
              <option value="all">Xem tất cả KTV</option>
              {staffList.map((s) => (
                <option key={s.id} value={s.id}>
                  {cleanStaffName(s.ho_ten)}
                </option>
              ))}
            </select>
          )}

          <button
            onClick={() => router.push('/bill?new=true')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white text-xs font-bold shadow-2xs active:scale-95 transition-all cursor-pointer"
            title="Tạo đơn hàng mới"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>+ Tạo đơn</span>
          </button>

          <button
            onClick={handleRefresh}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/60 transition-colors shadow-2xs cursor-pointer"
            title="Tải lại dữ liệu"
          >
            <RotateCw className={clsx('w-3.5 h-3.5', isLoading && 'animate-spin')} />
          </button>
        </div>
      </div>

      {/* 3 KPI THỐNG KÊ NHANH - HORIZONTAL STACK TIẾT KIỆM DIỆN TÍCH, FONT NHỎ GỌN */}
      <div className="grid grid-cols-3 gap-1.5 sm:gap-3">
        {/* Thẻ 1: Tổng đơn */}
        <div className="p-2 sm:p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs flex items-center justify-between">
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
              Tổng Đơn
            </p>
            <p className="text-xs sm:text-base font-bold text-slate-900 dark:text-white mt-0.5 font-mono truncate">
              {stats.totalCount} <span className="text-[10px] font-normal text-slate-400">đơn</span>
            </p>
          </div>
          <div className="hidden sm:flex w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-900 items-center justify-center shrink-0">
            <Receipt className="w-4 h-4" />
          </div>
        </div>

        {/* Thẻ 2: Đang thực hiện */}
        <div className="p-2 sm:p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs flex items-center justify-between">
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 truncate">
              Đang Làm
            </p>
            <p className="text-xs sm:text-base font-bold text-amber-600 dark:text-amber-400 mt-0.5 font-mono truncate">
              {stats.activeCount} <span className="text-[10px] font-normal text-slate-400">đơn</span>
            </p>
          </div>
          <div className="hidden sm:flex w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-900 items-center justify-center shrink-0">
            <Clock className="w-4 h-4" />
          </div>
        </div>

        {/* Thẻ 3: Hoa hồng tạm tính */}
        <div className="p-2 sm:p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs flex items-center justify-between">
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 truncate">
              Hoa Hồng
            </p>
            <p className="text-xs sm:text-base font-bold text-emerald-600 dark:text-emerald-400 mt-0.5 font-mono truncate">
              +{stats.totalCommission >= 1000000
                ? `${(stats.totalCommission / 1000000).toFixed(1).replace('.0', '')}M`
                : stats.totalCommission >= 1000
                  ? `${(stats.totalCommission / 1000).toFixed(0)}k`
                  : `${stats.totalCommission.toLocaleString('vi-VN')} đ`}
            </p>
          </div>
          <div className="hidden sm:flex w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900 items-center justify-center shrink-0">
            <TrendingUp className="w-4 h-4" />
          </div>
        </div>
      </div>

      {/* THANH CÔNG CỤ TÌM KIẾM & BỘ LỌC */}
      <div className="bg-white dark:bg-slate-900 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col sm:flex-row items-center justify-between gap-2">
        {/* Search input */}
        <div className="relative w-full sm:w-80">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Tìm mã đơn, tên khách, SĐT, dịch vụ..."
            className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-medium text-slate-900 dark:text-white focus:ring-1 focus:ring-amber-500 focus:border-amber-500 shadow-2xs"
          />
        </div>

        {/* Filter status tabs */}
        <div className="flex items-center gap-1 overflow-x-auto w-full sm:w-auto p-0.5 bg-slate-100 dark:bg-slate-800/80 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px]">
          <button
            onClick={() => setStatusFilter('all')}
            className={clsx(
              'px-2.5 py-1 rounded-md font-semibold transition-all cursor-pointer whitespace-nowrap text-[11px]',
              statusFilter === 'all'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs border border-slate-200 dark:border-slate-700'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            )}
          >
            Tất cả ({formattedMyBills.length})
          </button>
          <button
            onClick={() => setStatusFilter('dang_thuc_hien')}
            className={clsx(
              'px-2.5 py-1 rounded-md font-semibold transition-all cursor-pointer whitespace-nowrap text-[11px]',
              statusFilter === 'dang_thuc_hien'
                ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200 shadow-2xs border border-amber-300 dark:border-amber-700'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            )}
          >
            Đang làm ({formattedMyBills.filter((b) => b.status === 'dang_thuc_hien' || b.status === 'cho_thanh_toan').length})
          </button>
          <button
            onClick={() => setStatusFilter('da_thanh_toan')}
            className={clsx(
              'px-2.5 py-1 rounded-md font-semibold transition-all cursor-pointer whitespace-nowrap text-[11px]',
              statusFilter === 'da_thanh_toan'
                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 shadow-2xs border border-emerald-300 dark:border-emerald-700'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            )}
          >
            Đã thanh toán ({formattedMyBills.filter((b) => b.status === 'da_thanh_toan').length})
          </button>
        </div>
      </div>

      {/* BẢNG DANH SÁCH ĐƠN HÀNG - CHỈ 4 TIÊU ĐỀ: MÃ ĐƠN | TÊN KH | TỔNG TIỀN | TRẠNG THÁI */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="px-3 py-2.5">Mã đơn</th>
                <th className="px-3 py-2.5">Tên KH</th>
                <th className="px-3 py-2.5 text-right">Tổng tiền</th>
                <th className="px-3 py-2.5 text-right">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredBills.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-10 text-center text-slate-400 italic text-xs">
                    <div className="flex flex-col items-center justify-center space-y-1.5">
                      <Receipt className="w-7 h-7 text-slate-300 dark:text-slate-600" />
                      <p>Không có đơn hàng nào khớp với điều kiện lọc hiện tại.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredBills.map((b) => {
                  return (
                    <tr
                      key={b.id}
                      onClick={() => handleOpenBill(b.id)}
                      className="hover:bg-slate-50/90 dark:hover:bg-slate-800/50 transition-colors cursor-pointer group"
                    >
                      {/* Cột 1: Mã Đơn */}
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <span className="font-mono font-bold text-xs text-amber-700 dark:text-amber-400 group-hover:underline">
                          {b.id}
                        </span>
                      </td>

                      {/* Cột 2: Tên KH */}
                      <td className="px-3 py-2.5">
                        <div className="font-bold text-xs text-slate-900 dark:text-white truncate max-w-[140px] sm:max-w-none">
                          {b.customerName}
                        </div>
                        {b.customerPhone && (
                          <div className="text-[10px] font-mono text-slate-400 dark:text-slate-500">
                            {b.customerPhone}
                          </div>
                        )}
                        {b.services && b.services.length > 0 && (
                          <div className="text-[10px] text-slate-400 dark:text-slate-500 truncate max-w-[200px] sm:max-w-xs mt-0.5">
                            {b.services.map((s) => s.name).join(', ')}
                          </div>
                        )}
                      </td>

                      {/* Cột 3: Tổng tiền */}
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        <span className="font-mono font-bold text-xs text-slate-900 dark:text-white">
                          {b.totalAmount.toLocaleString('vi-VN')} đ
                        </span>
                      </td>

                      {/* Cột 4: Trạng thái */}
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        {b.status === 'da_thanh_toan' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                            <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                            <span>Đã TT</span>
                          </span>
                        ) : b.isMyPartDone ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800" title="Bạn đã hoàn thành phần việc của mình, đang chờ lễ tân/thợ cuối đóng bill">
                            <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                            <span>Xong {formatServiceDoneTime(b.latestDoneTime) || ''}</span>
                          </span>
                        ) : b.status === 'dang_thuc_hien' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-ping"></span>
                            <span>Đang làm</span>
                          </span>
                        ) : b.status === 'cho_thanh_toan' ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                            Chờ TT
                          </span>
                        ) : b.status === 'da_hoan_tien' ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                            Hoàn tiền
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                            {b.status}
                          </span>
                        )}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer bảng */}
        <div className="px-3 py-2 bg-slate-50/70 dark:bg-slate-800/40 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
          <span>
            Hiển thị <strong>{filteredBills.length}</strong> / <strong>{formattedMyBills.length}</strong> đơn hàng
          </span>
          <span className="text-[10px] text-slate-400">
            Chạm vào hàng để mở đơn
          </span>
        </div>
      </div>
    </div>
  )
}
