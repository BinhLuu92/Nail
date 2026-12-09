'use client'

import React, { useState, useMemo, useEffect, useRef } from 'react'
import {
  Users,
  Layers,
  Search,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  PanelRightClose,
  PanelRightOpen,
  Check,
  X,
  Plus,
  Minus,
  Trash2,
  Camera,
  CreditCard,
  User,
  RotateCcw,
  Unlock,
  Lock,
  Printer,
  Clock,
  CheckCircle2,
  Sparkles,
  Armchair,
  CalendarDays,
} from 'lucide-react'
import { formatVND, parseVND, cleanStaffName, getStaffShortName, getStaffDisplayName, removeVietnameseDiacritics, formatServiceDoneTime } from '@/lib/format-utils'
import { LineItem, NhanVien, DichVu, Customer, NhomDichVu, addNotification } from '@/lib/bill-store'
import { FlatServiceItem, StaffColor, StaffBreakdownItem, getStaffColor } from '@/types/bill-ui.types'
import { ServiceCatalogModal, SelectedCatalogItem } from '@/components/bill/ServiceCatalogModal'
import { BookingFloorModal } from '@/components/bill/BookingFloorModal'
import { PaymentItem } from '@/components/bill/PaymentModal'
import { useToast } from '@/components/ui/Toast'

export type { FlatServiceItem, StaffColor, StaffBreakdownItem }

// ============================================================================
// 1. DEBUG LOGGING (MỤC 9 SPEC)
// ============================================================================
function debugLog(event: string, payload: any) {
  const entry = {
    ts: new Date().toISOString(),
    screen: 'invoice-create',
    event,
    payload,
  }
  console.log(JSON.stringify(entry))
  if (typeof window !== 'undefined') {
    const w = window as any
    if (!w.__invoiceLog) w.__invoiceLog = []
    w.__invoiceLog.push(entry)
  }
}

// Chuẩn hóa tiếng Việt bỏ dấu & chữ đ/Đ để tìm kiếm mượt mà
function norm(s: string): string {
  return String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim()
}

// Lấy màu hex của nhân viên
function getStaffHexColor(staffId?: string, staffName?: string): string {
  if (!staffId) return '#94a3b8'
  const map: Record<string, string> = {
    'bg-rose-500': '#db2777',
    'bg-purple-500': '#7c3aed',
    'bg-blue-500': '#2563eb',
    'bg-amber-500': '#d97706',
    'bg-emerald-500': '#059669',
    'bg-cyan-500': '#0891b2',
    'bg-pink-500': '#e11d48',
    'bg-indigo-500': '#4f46e5',
  }
  const color = getStaffColor(staffId, staffName)
  return map[color.bg] || '#2563eb'
}

// ============================================================================
// Ô NHẬP GIÁ TIỀN DỊCH VỤ (SỬA ĐƯỢC TRƯỚC THANH TOÁN, KHÓA CỨNG KHI ĐÃ THANH TOÁN)
// ============================================================================
function InlinePriceInput({
  price,
  isLocked,
  compact = false,
  onSavePrice,
  ariaLabel,
}: {
  price: number
  isLocked: boolean
  compact?: boolean
  onSavePrice: (newPrice: number) => void
  ariaLabel?: string
}) {
  const [val, setVal] = useState<string>(price ? price.toLocaleString('vi-VN') : '0')

  useEffect(() => {
    setVal(price ? price.toLocaleString('vi-VN') : '0')
  }, [price])

  if (isLocked) {
    return (
      <span style={{ fontWeight: 600, color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>
        {price.toLocaleString('vi-VN')} đ
      </span>
    )
  }

  const handleCommit = () => {
    const num = parseInt(val.replace(/\D/g, ''), 10) || 0
    if (num !== price) {
      onSavePrice(num)
    }
  }

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        height: compact ? '26px' : '32px',
        border: '1px solid #7d8ba1',
        borderRadius: compact ? '6px' : '10px',
        background: '#ffffff',
        padding: compact ? '0 4px' : '0 8px',
        gap: '2px',
        maxWidth: compact ? '84px' : '110px',
      }}
    >
      <input
        type="text"
        inputMode="numeric"
        aria-label={ariaLabel}
        value={val}
        onChange={(e) => {
          const raw = e.target.value.replace(/\D/g, '')
          const num = parseInt(raw, 10) || 0
          setVal(num > 0 ? num.toLocaleString('vi-VN') : '0')
        }}
        onBlur={handleCommit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            handleCommit()
            ;(e.target as HTMLInputElement).blur()
          }
        }}
        style={{
          width: '100%',
          border: 'none',
          padding: 0,
          textAlign: 'right',
          fontSize: compact ? '11px' : '13px',
          fontWeight: 600,
          color: '#0f172a',
          background: 'transparent',
          fontVariantNumeric: 'tabular-nums',
          outline: 'none',
        }}
      />
      <span style={{ color: '#64748b', fontSize: compact ? '10px' : '12px', fontWeight: 500, flexShrink: 0 }}>đ</span>
    </span>
  )
}

export interface WebBillFormProps {
  editingBillId: string | null
  billStatus: 'dang_thuc_hien' | 'cho_thanh_toan' | 'da_thanh_toan' | 'da_hoan_tien' | 'da_huy'
  activeRole: 'chu_tiem' | 'le_tan' | 'ky_thuat_vien'
  isOwnerOrAdmin: boolean
  currentUser: any
  currentPerms: any

  // Customer
  custName: string
  setCustName: (name: string) => void
  custPhone: string
  setCustPhone: (phone: string) => void
  custDeposit: number
  custVipBalance: number
  note: string
  setNote: (note: string) => void
  matchedCustomers: Customer[]
  activeCustFieldFocus: 'name' | 'phone' | null
  setActiveCustFieldFocus: (field: 'name' | 'phone' | null) => void
  onSelectCustomer: (cust: Customer) => void

  // Flat Services
  flatServices: FlatServiceItem[]
  totalServicesCount: number
  uniqueStaffCount: number
  staffBreakdown: StaffBreakdownItem[]

  // Service operations
  onChangeItemStaff: (groupId: string, itemId: string, newStaffId: string) => void
  onUpdateItemPrice: (groupId: string, itemId: string, newPrice: number) => void
  onUpdateItemQty: (groupId: string, itemId: string, delta: number) => void
  onUpdateItemDiscountPercent: (groupId: string, itemId: string, discountPercent: number) => void
  onRemoveFlatItem: (groupId: string, itemId: string) => void

  // Staff & Catalog
  staffList: NhanVien[]
  serviceGroups: NhomDichVu[]
  serviceCatalog: DichVu[]
  selectedStaffIdForNewItem: string
  setSelectedStaffIdForNewItem: (staffId: string) => void
  onAssignStaffToBill?: (staffId: string) => void
  assignedStaffIds?: string[]
  onUpdateAssignedStaffIds?: (staffIds: string[]) => void

  // Search & Categories
  webSearchQuery: string
  setWebSearchQuery: (q: string) => void
  webSelectedCategory: string
  setWebSelectedCategory: (cat: string) => void
  customServiceParsed: { name: string; price: number } | null
  popularServices: DichVu[]
  webCategories: string[]
  filteredWebServices: DichVu[]
  onAddService: (
    service: { id: string; ten_dich_vu: string; gia_niem_yet: number; thoi_luong_phut?: number; nhom_dich_vu_id?: string },
    targetStaffId?: string,
    targetGroupId?: string,
    quantityToAdd?: number
  ) => void
  onOpenCatalogModal?: () => void

  // Bill Photos
  billImages: string[]
  billImageNote: string
  setBillImageNote: (note: string) => void
  onAddBillImages: (e: React.ChangeEvent<HTMLInputElement>) => void
  onRemoveBillImage: (idx: number) => void
  onLightboxImage: (url: string) => void

  // Voucher & Discount
  appliedVoucher: { ma: string; gia_tri: number } | null
  voucherCodeInput: string
  setVoucherCodeInput: (code: string) => void
  onApplyVoucher: () => void
  onRemoveVoucher: () => void
  discountType: 'VND' | 'PERCENT'
  setDiscountType: (t: 'VND' | 'PERCENT') => void
  billDiscountInput: number
  setBillDiscountInput: (val: number) => void

  // Refund
  refundAmount?: number
  setRefundAmount?: (amount: number) => void
  refundReason?: string
  setRefundReason?: (reason: string) => void
  refundMethod?: 'tien_mat' | 'chuyen_khoan' | 'the'
  setRefundMethod?: (m: 'tien_mat' | 'chuyen_khoan' | 'the') => void
  onRefund?: () => void

  // Calculations
  grandSubtotal: number
  calculatedDiscount: number
  voucherDiscount: number
  finalBillTotal: number
  currentPaidAmount: number
  remainingBalance: number
  currentPayments?: PaymentItem[]

  // Actions
  onClose: () => void
  onSaveDraft: () => void
  onOpenPayment: () => void
  onPrintPreReceipt?: () => void
  onOpenDeleteConfirm?: () => void
  onShowAuditLog?: () => void
  deletedItemBackup?: { item: LineItem; staffId: string; groupId: string } | null
  onUndoDelete?: () => void
}

export function WebBillForm({
  editingBillId,
  billStatus,
  activeRole,
  isOwnerOrAdmin,
  currentUser,
  currentPerms,

  custName,
  setCustName,
  custPhone,
  setCustPhone,
  custDeposit,
  custVipBalance,
  note,
  setNote,
  matchedCustomers,
  activeCustFieldFocus,
  setActiveCustFieldFocus,
  onSelectCustomer,

  flatServices,
  totalServicesCount,
  uniqueStaffCount,
  staffBreakdown,

  onChangeItemStaff,
  onUpdateItemPrice,
  onUpdateItemQty,
  onUpdateItemDiscountPercent,
  onRemoveFlatItem,

  staffList,
  serviceGroups,
  serviceCatalog,
  selectedStaffIdForNewItem,
  setSelectedStaffIdForNewItem,
  onAssignStaffToBill,
  assignedStaffIds = [],
  onUpdateAssignedStaffIds,

  webSearchQuery,
  setWebSearchQuery,
  webSelectedCategory,
  setWebSelectedCategory,
  onAddService,

  billImages,
  billImageNote,
  setBillImageNote,
  onAddBillImages,
  onRemoveBillImage,
  onLightboxImage,

  appliedVoucher,
  voucherCodeInput,
  setVoucherCodeInput,
  onApplyVoucher,
  onRemoveVoucher,
  billDiscountInput,
  setBillDiscountInput,

  refundAmount = 0,
  setRefundAmount,
  refundReason = '',
  setRefundReason,
  refundMethod = 'tien_mat',
  setRefundMethod,
  onRefund,

  currentPayments = [],

  onClose,
  onSaveDraft,
  onOpenPayment,
  onPrintPreReceipt,
  onOpenDeleteConfirm,
  onShowAuditLog,
  deletedItemBackup,
  onUndoDelete,
}: WebBillFormProps) {
  // Popover state: 'staff' | 'group' | 'service' | null
  const [open, setOpen] = useState<'staff' | 'group' | 'service' | null>(null)
  const [isCatalogModalOpen, setIsCatalogModalOpen] = useState(false)
  const [showBookingFloorModal, setShowBookingFloorModal] = useState(false)
  const [isRightPanelOpen, setIsRightPanelOpen] = useState(true)
  const [isSummaryOpen, setIsSummaryOpen] = useState(true)
  const { showToast: pushToast } = useToast()
  const showToast = (msg: string, type: 'success' | 'error' | 'info' = 'success') => pushToast(msg, type)
  const pickerRef = useRef<HTMLDivElement>(null)

  // Quyền Nhân viên (Kỹ thuật viên)
  const isStaffRole = activeRole === 'ky_thuat_vien'

  // Danh sách nhân viên đang làm việc (loại bỏ nhân viên đã nghỉ việc)
  const activeStaffList = useMemo(() => {
    return staffList.filter((s) => s.dang_lam_viec !== false)
  }, [staffList])

  // Tìm thợ tương ứng với tài khoản nhân viên đang đăng nhập
  const currentStaff = useMemo(() => {
    if (!currentUser) return null
    if (currentUser.nhan_vien_id) {
      const found = staffList.find((s) => s.id === currentUser.nhan_vien_id)
      if (found) return found
    }
    if (currentUser.ho_ten) {
      const nameNorm = currentUser.ho_ten.trim().toLowerCase()
      const nameNoDiacritics = removeVietnameseDiacritics(currentUser.ho_ten)
      const found = staffList.find((s) => {
        const sNorm = s.ho_ten.trim().toLowerCase()
        const sNoDiacritics = removeVietnameseDiacritics(s.ho_ten)
        return (
          sNorm === nameNorm ||
          sNoDiacritics === nameNoDiacritics ||
          sNorm.includes(nameNorm) ||
          nameNorm.includes(sNorm) ||
          sNoDiacritics.includes(nameNoDiacritics) ||
          nameNoDiacritics.includes(sNoDiacritics)
        )
      })
      if (found) return found
    }
    if (currentUser.username) {
      const uNorm = currentUser.username.trim().toLowerCase()
      const found = staffList.find((s) => ((s as any).ma_nv && (s as any).ma_nv.toLowerCase() === uNorm) || s.id.toLowerCase() === uNorm)
      if (found) return found
    }
    return null
  }, [currentUser, staffList])

  const myStaffId = useMemo(() => {
    if (currentStaff?.id) return currentStaff.id
    if (currentUser?.nhan_vien_id && activeStaffList.some(s => s.id === currentUser.nhan_vien_id)) {
      return currentUser.nhan_vien_id
    }
    if (isStaffRole) {
      return selectedStaffIdForNewItem || activeStaffList[0]?.id || staffList[0]?.id || ''
    }
    return ''
  }, [currentStaff, currentUser, isStaffRole, selectedStaffIdForNewItem, activeStaffList, staffList])

  const myStaffName = useMemo(() => {
    if (currentStaff) {
      return getStaffDisplayName(currentStaff)
    }
    if (currentUser?.ho_ten) {
      return getStaffDisplayName(currentUser.ho_ten)
    }
    return 'Bạn'
  }, [currentStaff, currentUser])

  // Danh sách nhân viên đang chọn (theo đúng thứ tự click)
  const [selectedStaffIds, setSelectedStaffIds] = useState<string[]>(() => {
    if (isStaffRole && myStaffId) return [myStaffId]
    if (assignedStaffIds && assignedStaffIds.length > 0) return assignedStaffIds
    const fromLines = Array.from(new Set(flatServices.map((i) => i.nhan_vien_id).filter(Boolean)))
    if (fromLines.length > 0) return fromLines
    if (selectedStaffIdForNewItem) return [selectedStaffIdForNewItem]
    const activeStaff = staffList.filter(s => s.dang_lam_viec !== false)
    if (activeStaff.length > 0) return [activeStaff[0].id]
    if (staffList.length > 0) return [staffList[0].id]
    return []
  })

  // Đảm bảo KTV luôn cố định chọn chính mình
  useEffect(() => {
    if (isStaffRole && myStaffId) {
      setSelectedStaffIds([myStaffId])
      if (selectedStaffIdForNewItem !== myStaffId) {
        setSelectedStaffIdForNewItem(myStaffId)
      }
    }
  }, [isStaffRole, myStaffId, selectedStaffIdForNewItem, setSelectedStaffIdForNewItem])

  // Đồng bộ khi assignedStaffIds từ cha (UnifiedBillClient) thay đổi
  useEffect(() => {
    if (isStaffRole) return
    if (assignedStaffIds && assignedStaffIds.length > 0) {
      setSelectedStaffIds((prev) => {
        const combined = Array.from(new Set(assignedStaffIds))
        if (prev.length === combined.length && prev.every((id) => combined.includes(id))) {
          return prev
        }
        return combined
      })
    }
  }, [assignedStaffIds, isStaffRole])

  // Tự động cập nhật tên nhân viên ở ô Nhân viên khi có nhân viên làm trong bảng Dịch vụ (remove duplicate)
  useEffect(() => {
    if (isStaffRole) return
    const staffFromLines = Array.from(new Set(flatServices.map((i) => i.nhan_vien_id).filter(Boolean)))
    if (staffFromLines.length === 0) return

    setSelectedStaffIds((prev) => {
      const missing = staffFromLines.filter((id) => !prev.includes(id))
      if (missing.length > 0) {
        const merged = Array.from(new Set([...prev, ...missing]))
        onUpdateAssignedStaffIds?.(merged)
        return merged
      }
      return prev
    })
  }, [flatServices, isStaffRole, onUpdateAssignedStaffIds])

  // Điều phối thợ và nạp nhanh dịch vụ từ Modal Sơ Đồ Ghế & Lịch Booking
  const handleAssignStaffFromFloorModal = (staffId: string, nhomDichVuId: string, selectedServices: DichVu[]) => {
    // 1. Thêm thợ vào danh sách thợ được chọn (nếu chưa có)
    if (!selectedStaffIds.includes(staffId)) {
      setSelectedStaffIds((prev) => [...prev, staffId])
    }
    setSelectedStaffIdForNewItem(staffId)
    // Cập nhật thợ cho hóa đơn ngay lập tức
    onAssignStaffToBill?.(staffId)

    const targetStaff = staffList.find((s) => s.id === staffId)
    const staffName = targetStaff ? getStaffDisplayName(targetStaff) : 'NV'

    // 2. Thêm từng dịch vụ đã chọn vào hóa đơn qua onAddService
    if (selectedServices.length > 0) {
      selectedServices.forEach((svc) => {
        onAddService(svc, staffId, nhomDichVuId || svc.nhom_dich_vu_id, 1)
      })

      // Gửi thông báo realtime cho thợ
      addNotification({
        nhan_vien_id: staffId,
        type: 'ASSIGNED_TO_BILL',
        bill_id: editingBillId || 'Đang lập',
        customer_name: custName || 'Khách vãng lai',
        message: `Bạn vừa được điều phối vào hóa đơn với ${selectedServices.length} dịch vụ: ${selectedServices.map((s) => s.ten_dich_vu).join(', ')}`,
      })

      showToast(`Đã điều phối ${staffName} làm ${selectedServices.length} dịch vụ vào hóa đơn!`)
    } else {
      showToast(`Đã chọn thợ ${staffName} cho hóa đơn!`)
    }

    setShowBookingFloorModal(false)
  }

  // Nhóm dịch vụ đang chọn
  const [selectedGroupId, setSelectedGroupId] = useState<string>(() => {
    return serviceGroups?.[0]?.id || ''
  })

  useEffect(() => {
    if ((!selectedGroupId || !serviceGroups.some((g) => g.id === selectedGroupId)) && serviceGroups && serviceGroups.length > 0) {
      setSelectedGroupId(serviceGroups[0].id)
    }
  }, [serviceGroups, selectedGroupId])

  // Tên nhóm DV hiện tại
  const activeGroupObj = serviceGroups.find((g) => g.id === selectedGroupId) || serviceGroups[0]
  const activeGroupName = activeGroupObj?.ten_nhom || 'Nail'

  // Ô tìm kiếm dịch vụ
  const [searchQuery, setSearchQuery] = useState('')

  // Đóng popover khi nhấn phím Esc hoặc click bên ngoài
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(null)
      }
    }
    const handleClickOutside = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setOpen(null)
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [])

  // Phân tích "tên + giá" cho dịch vụ tự do (regex: ^(.*\D)\s+(\d+(?:[.,]\d+)?)\s*k?$)
  const customMatch = String(searchQuery || '').trim().match(/^(.*\D)\s+(\d+(?:[.,]\d+)?)\s*k?$/i)
  let customName = ''
  let customPrice = 0
  if (customMatch) {
    customName = customMatch[1].trim()
    customPrice = parseFloat(customMatch[2].replace(/\./g, '').replace(',', '.'))
    if (customPrice < 10000) {
      customPrice = customPrice * 1000
    }
  }

  // Tên NV đầu tiên được gán mặc định cho dịch vụ mới thêm
  const defaultStaffId = isStaffRole && myStaffId ? myStaffId : (selectedStaffIds[0] || activeStaffList[0]?.id || staffList[0]?.id || '')
  const defaultStaffObj = staffList.find((s) => s.id === defaultStaffId)
  const defaultStaffName = isStaffRole
    ? myStaffName
    : (defaultStaffObj
        ? getStaffDisplayName(defaultStaffObj)
        : 'nhân viên chưa chọn')

  // Nhãn chuỗi hiển thị trên Card Nhân viên (cách nhau dấu ,)
  const staffLabel = useMemo(() => {
    if (isStaffRole) return myStaffName
    if (selectedStaffIds.length === 0) return 'Chưa chọn'
    return selectedStaffIds
      .map((id) => {
        const s = staffList.find((st) => st.id === id)
        return s ? getStaffDisplayName(s) : getStaffDisplayName(id)
      })
      .join(', ')
  }, [isStaffRole, myStaffName, selectedStaffIds, staffList])

  // Toggle nhân viên trong popover Nhân viên (KTV bị khóa không cho đổi thợ khác)
  const handleToggleStaff = (staffId: string) => {
    if (isStaffRole) return
    let next: string[]
    const staffFromLines = Array.from(new Set(flatServices.map((i) => i.nhan_vien_id).filter(Boolean)))

    if (selectedStaffIds.includes(staffId)) {
      // Nếu thợ này đang có dịch vụ trong bảng Dịch vụ: Cảnh báo không cho bỏ chọn khi chưa xóa/chuyển dịch vụ
      if (staffFromLines.includes(staffId)) {
        const targetStaff = staffList.find((s) => s.id === staffId)
        const staffName = targetStaff ? getStaffDisplayName(targetStaff) : 'Thợ'
        showToast(`Thợ ${staffName} đang phụ trách dịch vụ trong hóa đơn. Hãy đổi thợ hoặc xóa dịch vụ trước khi bỏ chọn!`, 'info')
        return
      }
      next = selectedStaffIds.filter((id) => id !== staffId)
    } else {
      next = [...selectedStaffIds, staffId]
    }
    // Đảm bảo không bị rỗng thợ hoàn toàn
    if (next.length === 0) {
      next = [staffId]
    }
    setSelectedStaffIds(next)
    onUpdateAssignedStaffIds?.(next)
    if (next.length > 0) {
      const activeStaff = next[next.length - 1] || next[0]
      setSelectedStaffIdForNewItem(activeStaff)
      onAssignStaffToBill?.(activeStaff)
    }
    debugLog('staff_toggle', {
      staffId,
      staffName: staffList.find((s) => s.id === staffId) ? getStaffDisplayName(staffList.find((s) => s.id === staffId)!) : staffId,
      selectedStaffIds: next,
    })
  }

  // Chọn nhóm dịch vụ (dùng làm phân loại khi thêm dịch vụ, đóng popover êm ái)
  const handleSelectGroup = (grp: NhomDichVu) => {
    setSelectedGroupId(grp.id)
    setWebSelectedCategory(grp.ten_nhom)
    setSearchQuery('')
    setOpen(null)
    debugLog('group_select', {
      groupId: grp.id,
      groupName: grp.ten_nhom,
    })
  }

  // Thêm dịch vụ từ catalog
  const handleAddCatalogService = (service: DichVu) => {
    onAddService(service, defaultStaffId, selectedGroupId || service.nhom_dich_vu_id || 'nhom-khac', 1)
    debugLog('service_add', {
      serviceId: service.id,
      name: service.ten_dich_vu,
      price: service.gia_niem_yet,
      staffId: defaultStaffId,
      group: activeGroupName,
    })
  }

  // Thêm dịch vụ tự do
  const handleAddCustomService = () => {
    if (!customName || customPrice <= 0) return
    onAddService(
      {
        id: `custom-${Date.now()}`,
        ten_dich_vu: customName,
        gia_niem_yet: customPrice,
        nhom_dich_vu_id: selectedGroupId || 'nhom-khac',
      },
      defaultStaffId,
      selectedGroupId || 'nhom-khac',
      1
    )
    debugLog('custom_service_add', {
      name: customName,
      price: customPrice,
      staffId: defaultStaffId,
      group: activeGroupName,
    })
    setSearchQuery('')
  }

  // Xác nhận chọn từ form chọn dịch vụ kiểu Sổ Bán Hàng (ServiceCatalogModal)
  const handleConfirmCatalogSelection = (selectedList: SelectedCatalogItem[]) => {
    selectedList.forEach(({ service, quantity }) => {
      onAddService(
        service,
        defaultStaffId,
        selectedGroupId || service.nhom_dich_vu_id || 'nhom-khac',
        quantity
      )
    })
    setIsCatalogModalOpen(false)
    debugLog('catalog_modal_confirm', {
      totalItems: selectedList.length,
      staffId: defaultStaffId,
      group: activeGroupName,
    })
  }

  // Danh sách dịch vụ trong popover (lọc không phân biệt hoa thường và dấu, KHÔNG BỊ lọc cứng theo nhóm để chống mất dịch vụ)
  const serviceItems = useMemo(() => {
    const q = norm(searchQuery)
    const qName = customMatch ? norm(customName) : q
    return serviceCatalog
      .filter((s) => {
        if (s.da_xoa) return false
        if (qName) {
          return norm(s.ten_dich_vu).includes(qName)
        }
        return true
      })
      .map((s) => {
        const count = flatServices
          .filter((f) => f.dich_vu_id === s.id || f.ten_dich_vu === s.ten_dich_vu)
          .reduce((sum, item) => sum + item.so_luong, 0)
        return {
          service: s,
          count,
        }
      })
  }, [serviceCatalog, searchQuery, customMatch, customName, flatServices])

  // Tính toán bảng dịch vụ đã chọn (flatServices)
  let subTotal = 0
  let totalAfterLineDisc = 0
  let totalQty = 0

  const lines = flatServices.map((item) => {
    const unitPrice = item.gia_niem_yet || item.gia_thuc_thu || 0
    const qty = item.so_luong || 1
    const discPct = item.giam_gia_phan_tram || 0
    const amount = unitPrice * qty
    const lineTotal = Math.round(amount * (1 - discPct / 100))
    const lineDiscVal = amount - lineTotal

    subTotal += amount
    totalAfterLineDisc += lineTotal
    totalQty += qty

    // Các lựa chọn nhân viên cho dòng:
    // Admin / Thu ngân: Thấy thợ đang làm việc để thuận tiện phân công và đổi thợ
    // KTV: Chỉ thấy các thợ được phân công trong đơn
    const staffIdsForSelect = !isStaffRole
      ? activeStaffList.map((s) => s.id)
      : [...selectedStaffIds]
    if (item.nhan_vien_id && !staffIdsForSelect.includes(item.nhan_vien_id)) {
      staffIdsForSelect.push(item.nhan_vien_id)
    }
    const staffOptions = (staffIdsForSelect.length > 0 ? staffIdsForSelect : activeStaffList.map((s) => s.id)).map((id) => {
      const st = staffList.find((s) => s.id === id)
      return {
        id,
        name: st ? getStaffDisplayName(st) : getStaffDisplayName(id),
      }
    })
    if (!item.nhan_vien_id) {
      staffOptions.unshift({ id: '', name: 'Chưa gán' })
    }

    return {
      item,
      unitPrice,
      qty,
      discPct,
      amount,
      lineTotal,
      lineDiscVal,
      staffOptions,
    }
  })

  const lineDiscount = subTotal - totalAfterLineDisc
  const safeBillDiscount = Math.min(billDiscountInput || 0, totalAfterLineDisc)
  const voucherDisc = appliedVoucher?.gia_tri || 0
  const payable = Math.max(0, totalAfterLineDisc - safeBillDiscount - voucherDisc)

  // Hàm kiểm tra dòng dịch vụ có thuộc về KTV hiện tại hay không
  const isLineOfCurrentStaff = (lnStaffId?: string, lnStaffName?: string) => {
    if (!isStaffRole) return true // Admin / Thu ngân thấy toàn bộ
    if (myStaffId && lnStaffId) {
      return lnStaffId === myStaffId
    }
    if (!lnStaffId) {
      return true // Dòng vừa tạo chưa gán thợ
    }
    if (myStaffName && lnStaffName) {
      return lnStaffName.trim().toLowerCase() === myStaffName.trim().toLowerCase()
    }
    return false
  }

  // Danh sách dòng dịch vụ hiển thị (Phân quyền: KTV chỉ thấy phần của mình; Admin/Thu ngân thấy Full)
  const displayedLines = useMemo(() => {
    if (!isStaffRole) return lines
    return lines.filter((l) => isLineOfCurrentStaff(l.item.nhan_vien_id, l.item.nhan_vien_name))
  }, [lines, isStaffRole, myStaffId, myStaffName])

  // Tổng các chỉ số của phần dịch vụ đang hiển thị
  const displayedTotalQty = useMemo(() => {
    return displayedLines.reduce((sum, l) => sum + l.qty, 0)
  }, [displayedLines])

  const displayedSubTotal = useMemo(() => {
    return displayedLines.reduce((sum, l) => sum + l.amount, 0)
  }, [displayedLines])

  const displayedTotalAfterLineDisc = useMemo(() => {
    return displayedLines.reduce((sum, l) => sum + l.lineTotal, 0)
  }, [displayedLines])

  const displayedLineDiscount = displayedSubTotal - displayedTotalAfterLineDisc

  // Danh sách thợ tham gia thực tế
  const activeStaffIds = useMemo(() => {
    return Array.from(new Set(flatServices.map((i) => i.nhan_vien_id).filter(Boolean)))
  }, [flatServices])

  // Bảng tổng hợp theo cặp [Nhóm DV - NV] (ghi nhận thời gian bấm nút Lưu)
  const summaryRows = useMemo(() => {
    const map = new Map<string, { group: string; staff: string; staffId: string; color: string; amount: number; completed_at?: string }>()
    for (const line of lines) {
      const gName = line.item.ten_nhom_dv || serviceGroups.find((sg) => sg.id === line.item.nhom_dich_vu_id)?.ten_nhom || 'Dịch vụ'
      const sId = line.item.nhan_vien_id || ''
      const sObj = staffList.find((s) => s.id === sId)
      const sName = sObj ? getStaffDisplayName(sObj) : 'Chưa gán'
      const hexColor = getStaffHexColor(sId, sObj?.ho_ten)
      const key = `${gName}__${sId}`

      const exist = map.get(key)
      if (exist) {
        exist.amount += line.lineTotal
        if (!exist.completed_at && line.item.completed_at) {
          exist.completed_at = line.item.completed_at
        }
      } else {
        map.set(key, {
          group: gName,
          staff: sName,
          staffId: sId,
          color: hexColor,
          amount: line.lineTotal,
          completed_at: line.item.completed_at,
        })
      }
    }
    return Array.from(map.values())
  }, [lines, serviceGroups, staffList])

  // Phần Tổng Hợp: Hiển thị đầy đủ tổng hợp các nhân viên trên bill (kể cả với vai trò nhân viên theo yêu cầu của Sếp)
  const displayedSummaryRows = summaryRows

  // Quyền chỉnh sửa thông tin khách hàng
  const canEditCustomer =
    (isOwnerOrAdmin || Boolean(currentPerms?.tao_su_bill) || Boolean(currentPerms?.quan_ly_khach_hang)) &&
    (billStatus !== 'da_thanh_toan' || isOwnerOrAdmin)

  // Handlers
  const handleVoucherApplyClick = () => {
    if (!voucherCodeInput.trim()) return
    onApplyVoucher()
    debugLog('voucher_apply', { code: voucherCodeInput.trim().toUpperCase() })
  }

  const handleBillDiscountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const num = parseInt(String(e.target.value).replace(/\D/g, ''), 10) || 0
    const clamped = Math.min(num, totalAfterLineDisc)
    setBillDiscountInput(clamped)
    debugLog('bill_discount_change', { discount: clamped })
  }

  const handlePaymentClick = () => {
    debugLog('pay_submit', {
      subTotal,
      lineDiscount,
      billDiscount: safeBillDiscount,
      voucherDisc,
      payable,
      linesCount: lines.length,
      customer: { name: custName, phone: custPhone, note },
    })
    onOpenPayment()
  }

  const handleSaveDraftClick = () => {
    debugLog('save_draft', {
      subTotal,
      lineDiscount,
      billDiscount: safeBillDiscount,
      voucherDisc,
      payable,
      linesCount: lines.length,
      customer: { name: custName, phone: custPhone, note },
    })
    onSaveDraft()
  }

  return (
    <div
      className="min-h-screen box-border p-1 sm:p-2 lg:p-3 pb-40 md:pb-8 bg-[#f8fafc] text-[#0f172a] text-sm"
      style={{
        fontFamily: "'Be Vietnam Pro', system-ui, -apple-system, 'Segoe UI', sans-serif",
        lineHeight: '20px',
      }}
    >
      <div style={{ width: '100%', maxWidth: '100%', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        
        {/* ========================================================================= */}
        {/* PAGE HEADER: Hóa đơn / Tạo hóa đơn — "Tạo Hóa Đơn" [Chưa thanh toán] */}
        {/* ========================================================================= */}
        <div
          style={{
            background: '#ffffff',
            border: '1px solid #e2e8f0',
            borderRadius: '16px',
            boxShadow: '0 1px 2px rgba(15,23,42,0.04)',
            padding: '10px 14px',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1px' }}>
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[11px] sm:text-xs text-slate-500">
              <button
                type="button"
                onClick={onClose}
                className="bg-transparent border-0 p-0 text-blue-600 font-semibold cursor-pointer text-[11px] sm:text-xs hover:underline"
              >
                Hóa đơn
              </button>
              <span aria-hidden="true">/</span>
              <span>{editingBillId ? 'Chỉnh sửa' : 'Tạo mới'}</span>
            </nav>
            <h1 className="text-base sm:text-2xl font-bold tracking-tight text-[#0f172a] m-0">
              {editingBillId ? `Hóa Đơn ${editingBillId}` : 'Tạo Hóa Đơn'}
            </h1>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {billStatus === 'da_thanh_toan' ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-md bg-emerald-50 text-emerald-700 text-[10px] sm:text-xs font-semibold">
                Đã thanh toán
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-md bg-amber-50 text-amber-700 text-[10px] sm:text-xs font-semibold">
                Chưa thanh toán
              </span>
            )}

            {/* In tạm tính nếu có */}
            {onPrintPreReceipt && (
              <button
                type="button"
                onClick={onPrintPreReceipt}
                title="In tạm tính"
                className="h-7 sm:h-8 px-2 sm:px-2.5 border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-2xs hover:bg-slate-50 dark:hover:bg-slate-700"
              >
                <Printer className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                <span className="hidden sm:inline">In tạm tính</span>
              </button>
            )}

            {/* Lịch sử chỉnh sửa nếu có */}
            {editingBillId && onShowAuditLog && (
              <button
                type="button"
                onClick={onShowAuditLog}
                title="Xem lịch sử thao tác"
                className="h-7 sm:h-8 px-2 sm:px-2.5 border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-2xs hover:bg-slate-50 dark:hover:bg-slate-700"
              >
                <Clock className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                <span className="hidden sm:inline">Lịch sử</span>
              </button>
            )}

            {/* Nút bật/tắt Panel Phải (Khách hàng & Thanh toán) */}
            <button
              type="button"
              onClick={() => setIsRightPanelOpen((prev) => !prev)}
              title={isRightPanelOpen ? 'Thu gọn panel thanh toán (mở rộng vùng dịch vụ)' : 'Mở panel thanh toán & khách hàng'}
              className={`h-7 sm:h-8 px-2 sm:px-2.5 border rounded-lg text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-2xs transition-all ${
                isRightPanelOpen
                  ? 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 hover:text-slate-900'
                  : 'border-blue-300 dark:border-blue-700 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 hover:bg-blue-100 shadow-sm'
              }`}
            >
              {isRightPanelOpen ? (
                <>
                  <PanelRightClose className="w-3.5 h-3.5 text-slate-500" />
                  <span className="hidden md:inline">Thu gọn panel</span>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                </>
              ) : (
                <>
                  <ChevronLeft className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  <PanelRightOpen className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  <span className="font-bold">Mở thanh toán</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* MAIN 2-COLUMN LAYOUT */}
        {/* ========================================================================= */}
        <div className="flex flex-col lg:flex-row gap-3.5 lg:gap-4 items-start w-full relative">
          
          {/* ========================================================================= */}
          {/* CỘT TRÁI (flex-1) */}
          {/* ========================================================================= */}
          <div className="flex-1 min-w-0 w-full flex flex-col gap-3.5 sm:gap-4">
            
            {/* 3.1 Hàng card chọn (picker cards) & Popover */}
            <div ref={pickerRef} style={{ position: 'relative' }}>
              <div className={`grid ${isStaffRole ? 'grid-cols-3' : 'grid-cols-5'} gap-2 sm:gap-3 lg:gap-4`}>
                
                {/* Card 1: Nhân viên (2/5 diện tích) - Bỏ icon Users để tiết kiệm diện tích tối đa trên mobile theo yêu cầu của Sếp */}
                {!isStaffRole && (
                  <div
                    style={{
                      minWidth: 0,
                      display: 'flex',
                      alignItems: 'center',
                      background: '#ffffff',
                      border: `1px solid ${open === 'staff' ? '#2563eb' : '#e2e8f0'}`,
                      borderRadius: '12px',
                      boxShadow: '0 1px 2px rgba(15,23,42,0.04)',
                      transition: 'border-color .15s, box-shadow .15s',
                    }}
                    className="col-span-2 min-h-[48px] sm:min-h-[58px] hover:shadow-md transition-all relative overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setOpen(open === 'staff' ? null : 'staff')}
                      aria-expanded={open === 'staff'}
                      style={{
                        flex: 1,
                        minWidth: 0,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '6px 4px 6px 8px',
                        background: 'transparent',
                        border: 'none',
                        cursor: 'pointer',
                        textAlign: 'left',
                        color: '#0f172a',
                        outline: 'none',
                      }}
                    >
                      <span className="flex-1 min-w-0 flex flex-col gap-0.5">
                        <span className="text-[9px] sm:text-[11px] font-semibold tracking-wider uppercase text-slate-500 leading-tight truncate">
                          NHÂN VIÊN
                        </span>
                        <span className="text-xs sm:text-[13px] font-bold text-slate-900 truncate leading-tight">
                          {staffLabel}
                        </span>
                      </span>
                      <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        setOpen(null)
                        setShowBookingFloorModal(true)
                      }}
                      title="Mở Sơ Đồ Ghế & Lịch Booking Salon"
                      className="h-7 w-7 mr-1 rounded-lg text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/60 flex items-center justify-center shrink-0 cursor-pointer transition-colors border border-transparent hover:border-blue-200 dark:hover:border-blue-800"
                    >
                      <Armchair className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {/* Card 2: Nhóm DV (1/5 diện tích) - Bỏ icon Layers để tiết kiệm diện tích */}
                <button
                  type="button"
                  onClick={() => setOpen(open === 'group' ? null : 'group')}
                  aria-expanded={open === 'group'}
                  style={{
                    minWidth: 0,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '6px 6px 6px 8px',
                    background: '#ffffff',
                    border: `1px solid ${open === 'group' ? '#2563eb' : '#e2e8f0'}`,
                    borderRadius: '12px',
                    boxShadow: '0 1px 2px rgba(15,23,42,0.04)',
                    cursor: 'pointer',
                    textAlign: 'left',
                    color: '#0f172a',
                    outline: 'none',
                    transition: 'border-color .15s, box-shadow .15s',
                  }}
                  className="col-span-1 min-h-[48px] sm:min-h-[58px] hover:shadow-md transition-all"
                >
                  <span className="flex-1 min-w-0 flex flex-col gap-0.5">
                    <span className="text-[9px] sm:text-[11px] font-semibold tracking-wider uppercase text-slate-500 leading-tight truncate">
                      NHÓM DV
                    </span>
                    <span className="text-xs sm:text-[13px] font-bold text-slate-900 truncate leading-tight">
                      {activeGroupName}
                    </span>
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </button>

                {/* Card 3: Dịch vụ (2/5 diện tích) - Bỏ nút icon Search to cồng kềnh để tối ưu ô tìm kiếm */}
                <div
                  style={{
                    minWidth: 0,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    boxSizing: 'border-box',
                    padding: '6px 8px',
                    background: '#ffffff',
                    border: `1px solid ${open === 'service' ? '#2563eb' : '#e2e8f0'}`,
                    borderRadius: '12px',
                    boxShadow: '0 1px 2px rgba(15,23,42,0.04)',
                    transition: 'border-color .15s, box-shadow .15s',
                  }}
                  className="col-span-2 min-h-[48px] sm:min-h-[58px] hover:shadow-md transition-all"
                >
                  <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '2px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                      <label htmlFor="svc-q" className="text-[9px] sm:text-[11px] font-semibold tracking-wider uppercase text-slate-500 leading-tight">
                        DỊCH VỤ
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setOpen(null)
                          setIsCatalogModalOpen(true)
                        }}
                        className="px-2 py-0.5 bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800 rounded-md font-bold text-[10px] sm:text-xs cursor-pointer transition-colors shadow-2xs"
                        title="Chọn dịch vụ từ danh mục"
                      >
                        Chọn
                      </button>
                    </div>
                    <input
                      id="svc-q"
                      type="text"
                      autoComplete="off"
                      placeholder="Gõ tên để lọc, “tên + giá”, hoặc bấm “Chọn”"
                      value={searchQuery}
                      onChange={(e) => {
                        setSearchQuery(e.target.value)
                        setWebSearchQuery(e.target.value)
                        if (open !== 'service') setOpen('service')
                      }}
                      onFocus={() => {
                        if (open !== 'service') setOpen('service')
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          if (customMatch && customPrice > 0) {
                            handleAddCustomService()
                          } else if (serviceItems.length > 0) {
                            handleAddCatalogService(serviceItems[0].service)
                          }
                        }
                      }}
                      style={{
                        width: '100%',
                        boxSizing: 'border-box',
                        border: 'none',
                        padding: 0,
                        margin: 0,
                        background: 'transparent',
                        fontSize: '13px',
                        lineHeight: '18px',
                        fontWeight: 600,
                        color: '#0f172a',
                        outline: 'none',
                      }}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(null)
                      setIsCatalogModalOpen(true)
                    }}
                    aria-label="Mở form chọn dịch vụ Sổ bán hàng"
                    title="Mở form chọn dịch vụ (Sổ bán hàng)"
                    style={{
                      flex: 'none',
                      width: '32px',
                      height: '32px',
                      border: 'none',
                      borderRadius: '10px',
                      background: '#eff6ff',
                      color: '#1d4ed8',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                    }}
                  >
                    <ChevronDown className="w-[18px] h-[18px]" />
                  </button>
                </div>

              </div>

              {/* 3.2 a) Popover: Nhân viên */}
              {!isStaffRole && open === 'staff' && (
                <div
                  style={{
                    position: 'absolute',
                    zIndex: 20,
                    top: 'calc(100% + 8px)',
                    left: 0,
                    right: 0,
                    background: '#ffffff',
                    border: '1px solid #e2e8f0',
                    borderRadius: '16px',
                    boxShadow: '0 20px 40px rgba(15,23,42,0.18)',
                    padding: '20px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '16px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', flex: 1 }}>
                      <span style={{ fontSize: '16px', lineHeight: '24px', fontWeight: 600, color: '#0f172a' }}>
                        {isStaffRole ? `Nhân viên thực hiện: ${myStaffName}` : 'Chọn nhân viên thực hiện'}
                      </span>
                      {isStaffRole && (
                        <span style={{ fontSize: '12px', lineHeight: '16px', color: '#2563eb' }}>
                          Tài khoản Kỹ Thuật Viên: Dịch vụ bạn thêm sẽ tự động ghi nhận cho bạn ({myStaffName}).
                        </span>
                      )}
                    </div>

                    <div className="flex items-center space-x-2 shrink-0">
                      {!isStaffRole && (
                        <button
                          type="button"
                          onClick={() => {
                            setOpen(null)
                            setShowBookingFloorModal(true)
                          }}
                          title="Mở Sơ Đồ Ghế & Lịch Booking Salon"
                          className="px-2.5 py-1.5 text-xs font-bold rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 dark:hover:bg-blue-900/60 flex items-center gap-1.5 transition-colors cursor-pointer border border-blue-200 dark:border-blue-800 shadow-2xs"
                        >
                          <Armchair className="w-3.5 h-3.5" />
                          <span>Sơ đồ</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setOpen(null)}
                        aria-label="Đóng"
                        style={{
                          flex: 'none',
                          width: '32px',
                          height: '32px',
                          border: 'none',
                          borderRadius: '10px',
                          background: 'transparent',
                          color: '#475569',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                        }}
                      >
                        <X className="w-[18px] h-[18px]" />
                      </button>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                    {isStaffRole ? (
                      <div
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '8px',
                          height: '40px',
                          padding: '0 14px',
                          borderRadius: '10px',
                          border: '1px solid #2563eb',
                          background: '#eff6ff',
                          color: '#1d4ed8',
                          fontSize: '14px',
                          fontWeight: 700,
                        }}
                      >
                        <span style={{ width: '10px', height: '10px', borderRadius: '9999px', background: getStaffHexColor(myStaffId, myStaffName), flex: 'none' }} />
                        <span>{myStaffName} (Tài khoản của bạn)</span>
                        <Check className="w-4 h-4 text-[#1d4ed8]" />
                      </div>
                    ) : (
                      activeStaffList.map((st) => {
                        const isSelected = selectedStaffIds.includes(st.id)
                        const hexColor = getStaffHexColor(st.id, st.ho_ten)
                        return (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => handleToggleStaff(st.id)}
                            aria-pressed={isSelected}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '8px',
                              height: '40px',
                              padding: '0 14px',
                              borderRadius: '10px',
                              border: `1px solid ${isSelected ? '#2563eb' : '#7d8ba1'}`,
                              background: isSelected ? '#eff6ff' : '#ffffff',
                              color: isSelected ? '#1d4ed8' : '#0f172a',
                              fontSize: '14px',
                              fontWeight: 600,
                              cursor: 'pointer',
                              outline: 'none',
                              transition: 'all .15s',
                            }}
                          >
                            <span style={{ width: '10px', height: '10px', borderRadius: '9999px', background: hexColor, flex: 'none' }} />
                            <span>{st.ten_hien_thi ? st.ten_hien_thi : cleanStaffName(st.ho_ten)}</span>
                            {isSelected && <Check className="w-4 h-4 text-[#1d4ed8]" />}
                          </button>
                        )
                      })
                    )}
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                    <button
                      type="button"
                      onClick={() => setOpen('group')}
                      style={{
                        height: '40px',
                        padding: '0 16px',
                        border: 'none',
                        borderRadius: '10px',
                        background: '#2563eb',
                        color: '#ffffff',
                        fontSize: '14px',
                        fontWeight: 600,
                        boxShadow: '0 1px 2px rgba(37,99,235,0.30)',
                        cursor: 'pointer',
                      }}
                    >
                      Xong, chọn nhóm DV
                    </button>
                  </div>
                </div>
              )}

              {/* 3.2 b) Popover: Nhóm DV */}
              {open === 'group' && (
                <div
                  style={{
                    position: 'absolute',
                    zIndex: 20,
                    top: 'calc(100% + 8px)',
                    left: 0,
                    right: 0,
                    background: '#ffffff',
                    border: '1px solid #e2e8f0',
                    borderRadius: '16px',
                    boxShadow: '0 20px 40px rgba(15,23,42,0.18)',
                    padding: '20px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '16px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                    <span style={{ fontSize: '16px', lineHeight: '24px', fontWeight: 600, color: '#0f172a' }}>
                      Chọn nhóm dịch vụ
                    </span>
                    <button
                      type="button"
                      onClick={() => setOpen(null)}
                      aria-label="Đóng"
                      style={{
                        flex: 'none',
                        width: '32px',
                        height: '32px',
                        border: 'none',
                        borderRadius: '10px',
                        background: 'transparent',
                        color: '#475569',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                      }}
                    >
                      <X className="w-[18px] h-[18px]" />
                    </button>
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                    {serviceGroups.map((grp) => {
                      const isSelected = grp.id === selectedGroupId
                      return (
                        <button
                          key={grp.id}
                          type="button"
                          onClick={() => handleSelectGroup(grp)}
                          aria-pressed={isSelected}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '8px',
                            height: '40px',
                            padding: '0 16px',
                            borderRadius: '10px',
                            border: `1px solid ${isSelected ? '#2563eb' : '#7d8ba1'}`,
                            background: isSelected ? '#eff6ff' : '#ffffff',
                            color: isSelected ? '#1d4ed8' : '#0f172a',
                            fontSize: '14px',
                            fontWeight: 600,
                            cursor: 'pointer',
                            outline: 'none',
                            transition: 'all .15s',
                          }}
                        >
                          <span>{grp.ten_nhom}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* 3.2 c) Popover: Dịch vụ */}
              {open === 'service' && (
                <div
                  style={{
                    position: 'absolute',
                    zIndex: 20,
                    top: 'calc(100% + 8px)',
                    left: 0,
                    right: 0,
                    background: '#ffffff',
                    border: '1px solid #e2e8f0',
                    borderRadius: '16px',
                    boxShadow: '0 20px 40px rgba(15,23,42,0.18)',
                    padding: '20px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '12px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                      <span style={{ fontSize: '16px', lineHeight: '24px', fontWeight: 600, color: '#0f172a' }}>
                        Menu Dịch Vụ Salon
                      </span>
                      <span style={{ fontSize: '12px', lineHeight: '16px', color: '#64748b' }}>
                        Bấm để thêm vào bill, gán cho {defaultStaffName} (Phân loại: {activeGroupName}).
                      </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <button
                        type="button"
                        onClick={() => {
                          setOpen(null)
                          setIsCatalogModalOpen(true)
                        }}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          padding: '6px 12px',
                          borderRadius: '8px',
                          background: '#eff6ff',
                          color: '#1d4ed8',
                          fontSize: '12px',
                          fontWeight: 700,
                          border: '1px solid #bfdbfe',
                          cursor: 'pointer',
                        }}
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Chọn</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setOpen(null)}
                        aria-label="Đóng"
                        style={{
                          flex: 'none',
                          width: '32px',
                          height: '32px',
                          border: 'none',
                          borderRadius: '10px',
                          background: 'transparent',
                          color: '#475569',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                        }}
                      >
                        <X className="w-[18px] h-[18px]" />
                      </button>
                    </div>
                  </div>

                  {/* Nút thêm dịch vụ tự do (nét đứt) nếu khớp "tên + giá" */}
                  {customMatch && customPrice > 0 && (
                    <button
                      type="button"
                      onClick={handleAddCustomService}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '12px',
                        minHeight: '48px',
                        padding: '8px 12px',
                        border: '1px dashed #7d8ba1',
                        borderRadius: '12px',
                        background: '#eff6ff',
                        color: '#1d4ed8',
                        textAlign: 'left',
                        cursor: 'pointer',
                        fontSize: '14px',
                        fontWeight: 600,
                      }}
                    >
                      <Plus className="w-[18px] h-[18px] flex-none" />
                      <span style={{ flex: 1 }}>Thêm dịch vụ tự do: “{customName}”</span>
                      <span style={{ fontVariantNumeric: 'tabular-nums' }}>{customPrice.toLocaleString('vi-VN')} đ</span>
                    </button>
                  )}

                  {/* Lưới dịch vụ */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
                      gap: '8px',
                      maxHeight: '360px',
                      overflowY: 'auto',
                    }}
                  >
                    {serviceItems.map(({ service: sv, count }) => (
                      <button
                        key={sv.id}
                        type="button"
                        onClick={() => handleAddCatalogService(sv)}
                        aria-label={`Thêm ${sv.ten_dich_vu}`}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '12px',
                          minHeight: '56px',
                          padding: '8px 12px',
                          border: '1px solid #e2e8f0',
                          borderRadius: '12px',
                          background: '#ffffff',
                          textAlign: 'left',
                          cursor: 'pointer',
                          color: '#0f172a',
                          transition: 'background .15s',
                        }}
                        className="hover:bg-slate-50"
                      >
                        <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '2px' }}>
                          <span style={{ fontSize: '14px', lineHeight: '20px', fontWeight: 600 }}>{sv.ten_dich_vu}</span>
                          <span style={{ fontSize: '12px', lineHeight: '16px', color: '#64748b', fontVariantNumeric: 'tabular-nums' }}>
                            {sv.gia_niem_yet.toLocaleString('vi-VN')} đ · {sv.thoi_luong_phut || 45}p
                          </span>
                        </span>

                        {count > 0 && (
                          <span
                            style={{
                              flex: 'none',
                              padding: '2px 8px',
                              borderRadius: '6px',
                              background: '#eff6ff',
                              color: '#1d4ed8',
                              fontSize: '12px',
                              lineHeight: '16px',
                              fontWeight: 600,
                            }}
                          >
                            ×{count}
                          </span>
                        )}

                        <span
                          style={{
                            flex: 'none',
                            width: '32px',
                            height: '32px',
                            borderRadius: '10px',
                            background: '#2563eb',
                            color: '#ffffff',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <Plus className="w-4 h-4 stroke-[2.5]" />
                        </span>
                      </button>
                    ))}
                  </div>

                  {serviceItems.length === 0 && (
                    <div style={{ margin: 0, padding: '24px 0', textAlign: 'center', color: '#64748b' }}>
                      <p style={{ margin: '0 0 8px 0' }}>Không tìm thấy dịch vụ phù hợp từ khóa.</p>
                      <button
                        type="button"
                        onClick={() => {
                          setOpen(null)
                          setIsCatalogModalOpen(true)
                        }}
                        className="text-xs font-bold text-blue-600 hover:underline cursor-pointer"
                      >
                        Bấm vào đây để Chọn dịch vụ ↗
                      </button>
                    </div>
                  )}
                </div>
              )}

            </div>

            {/* ========================================================================= */}
            {/* 3.3 BẢNG "DỊCH VỤ TRONG HÓA ĐƠN" (CỘT TRÁI) */}
            {/* ========================================================================= */}
            <div
              style={{
                background: '#ffffff',
                border: '1px solid #e2e8f0',
                borderRadius: '16px',
                boxShadow: '0 1px 2px rgba(15,23,42,0.04)',
                overflow: 'hidden',
              }}
            >
              <div className="flex items-center justify-between gap-3 p-3 sm:px-5 sm:py-3.5 border-b border-slate-100 dark:border-slate-800 flex-wrap">
                <div className="flex items-center gap-2">
                  <h2 className="m-0 text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                    Dịch vụ
                  </h2>
                  {isStaffRole ? (
                    <span className="text-[11px] sm:text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200/80 px-2 py-0.5 rounded-md">
                      Bạn ({myStaffName}) - {displayedLines.length} dv
                    </span>
                  ) : (
                    <span className="text-[11px] sm:text-xs text-slate-500 font-medium">
                      {lines.length} dv · {totalQty} lượt
                    </span>
                  )}
                </div>
              </div>

              {/* BẢNG DÀNH CHO DESKTOP / TABLET (>= 768px) */}
              <div className="hidden md:block overflow-x-auto">
                <table style={{ width: '100%', minWidth: '680px', borderCollapse: 'collapse', fontVariantNumeric: 'tabular-nums' }}>
                  <thead>
                    <tr style={{ background: '#f1f5f9' }}>
                      <th scope="col" style={{ textAlign: 'left', padding: '10px 20px', fontSize: '12px', lineHeight: '16px', fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase', color: '#475569' }}>
                        TÊN DV
                      </th>
                      <th scope="col" style={{ textAlign: 'center', padding: '10px 12px', fontSize: '12px', lineHeight: '16px', fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase', color: '#475569', width: '110px' }}>
                        SL
                      </th>
                      <th scope="col" style={{ textAlign: 'right', padding: '10px 12px', fontSize: '12px', lineHeight: '16px', fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase', color: '#475569', width: '130px' }}>
                        GIÁ TIỀN
                      </th>
                      <th scope="col" style={{ textAlign: 'center', padding: '10px 12px', fontSize: '12px', lineHeight: '16px', fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase', color: '#475569', width: '120px' }}>
                        GIẢM GIÁ
                      </th>
                      <th scope="col" style={{ textAlign: 'right', padding: '10px 12px', fontSize: '12px', lineHeight: '16px', fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase', color: '#475569', width: '130px' }}>
                        TỔNG TIỀN
                      </th>
                      <th scope="col" style={{ width: '52px', padding: '10px 12px' }}>
                        <span style={{ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>Xóa</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {displayedLines.map(({ item: ln, unitPrice, qty, discPct, amount, lineTotal, lineDiscVal, staffOptions }) => {
                      const hexColor = getStaffHexColor(ln.nhan_vien_id, ln.nhan_vien_name)
                      return (
                        <tr key={`${ln.groupId}-${ln.itemId}`} style={{ borderTop: '1px solid #e2e8f0' }} className="hover:bg-slate-50 transition-colors">
                          {/* Cột 1: Tên DV + Nhóm + Select NV */}
                          <td style={{ padding: '12px 20px', verticalAlign: 'middle' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                              <span style={{ fontSize: '14px', lineHeight: '20px', fontWeight: 600, color: '#0f172a' }}>
                                {ln.ten_dich_vu}
                              </span>
                              <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <span style={{ fontSize: '12px', lineHeight: '16px', color: '#64748b' }}>
                                  {ln.ten_nhom_dv || 'Dịch vụ'}
                                </span>
                                <span style={{ width: '10px', height: '10px', borderRadius: '9999px', background: hexColor, flex: 'none' }} />
                                {isStaffRole ? (
                                  <span
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '4px',
                                      height: '24px',
                                      padding: '0 8px',
                                      background: '#eff6ff',
                                      color: '#1d4ed8',
                                      borderRadius: '6px',
                                      fontSize: '12px',
                                      fontWeight: 600,
                                      border: '1px solid #bfdbfe',
                                    }}
                                  >
                                    {ln.nhan_vien_name || myStaffName}
                                  </span>
                                ) : (
                                  <select
                                    aria-label={`Nhân viên thực hiện ${ln.ten_dich_vu}`}
                                    value={ln.nhan_vien_id || ''}
                                    onChange={(e) => {
                                      onChangeItemStaff(ln.groupId, ln.itemId, e.target.value)
                                      debugLog('line_staff_change', { lineId: ln.itemId, staffId: e.target.value })
                                    }}
                                    style={{
                                      height: '28px',
                                      padding: '0 8px',
                                      border: '1px solid #7d8ba1',
                                      borderRadius: '6px',
                                      background: '#ffffff',
                                      color: '#0f172a',
                                      fontSize: '13px',
                                      fontWeight: 600,
                                      cursor: 'pointer',
                                      outline: 'none',
                                    }}
                                  >
                                    {staffOptions.map((op) => (
                                      <option key={op.id} value={op.id}>
                                        {op.name}
                                      </option>
                                    ))}
                                  </select>
                                )}
                              </span>
                            </div>
                          </td>

                          {/* Cột 2: Stepper SL */}
                          <td style={{ padding: '12px', verticalAlign: 'middle' }}>
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                border: '1px solid #7d8ba1',
                                borderRadius: '10px',
                                width: 'max-content',
                                margin: '0 auto',
                                overflow: 'hidden',
                                background: '#ffffff',
                              }}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  if (qty > 1 && billStatus !== 'da_thanh_toan') {
                                    onUpdateItemQty(ln.groupId, ln.itemId, -1)
                                    debugLog('line_qty_change', { lineId: ln.itemId, qty: qty - 1 })
                                  }
                                }}
                                disabled={qty <= 1 || billStatus === 'da_thanh_toan'}
                                aria-label="Giảm số lượng"
                                style={{
                                  width: '32px',
                                  height: '32px',
                                  border: 'none',
                                  background: '#ffffff',
                                  color: qty <= 1 || billStatus === 'da_thanh_toan' ? '#cbd5e1' : '#475569',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  cursor: qty <= 1 || billStatus === 'da_thanh_toan' ? 'not-allowed' : 'pointer',
                                }}
                              >
                                <Minus className="w-4 h-4" />
                              </button>
                              <span style={{ minWidth: '28px', textAlign: 'center', fontWeight: 600, color: '#0f172a' }}>
                                {qty}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  if (billStatus !== 'da_thanh_toan') {
                                    onUpdateItemQty(ln.groupId, ln.itemId, 1)
                                    debugLog('line_qty_change', { lineId: ln.itemId, qty: qty + 1 })
                                  }
                                }}
                                disabled={billStatus === 'da_thanh_toan'}
                                aria-label="Tăng số lượng"
                                style={{
                                  width: '32px',
                                  height: '32px',
                                  border: 'none',
                                  background: '#ffffff',
                                  color: billStatus === 'da_thanh_toan' ? '#cbd5e1' : '#475569',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  cursor: billStatus === 'da_thanh_toan' ? 'not-allowed' : 'pointer',
                                }}
                              >
                                <Plus className="w-4 h-4" />
                              </button>
                            </div>
                          </td>

                          {/* Cột 3: Giá tiền (sửa trực tiếp trước khi thanh toán, khoá cứng sau khi bấm thanh toán) */}
                          <td style={{ padding: '12px', textAlign: 'right', verticalAlign: 'middle' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '2px' }}>
                              <InlinePriceInput
                                price={unitPrice}
                                isLocked={billStatus === 'da_thanh_toan'}
                                onSavePrice={(newPrice) => {
                                  onUpdateItemPrice(ln.groupId, ln.itemId, newPrice)
                                  debugLog('line_price_change', { lineId: ln.itemId, price: newPrice })
                                }}
                                ariaLabel={`Giá tiền ${ln.ten_dich_vu}`}
                              />
                            </div>
                          </td>

                          {/* Cột 4: Giảm giá (%) */}
                          <td style={{ padding: '12px', verticalAlign: 'middle' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px' }}>
                              <span
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  height: '32px',
                                  border: '1px solid #7d8ba1',
                                  borderRadius: '10px',
                                  background: billStatus === 'da_thanh_toan' ? '#f8fafc' : '#ffffff',
                                  padding: '0 8px',
                                  gap: '4px',
                                }}
                              >
                                <input
                                  type="number"
                                  min="0"
                                  max="100"
                                  step="1"
                                  disabled={billStatus === 'da_thanh_toan'}
                                  value={discPct}
                                  onChange={(e) => {
                                    let v = parseFloat(e.target.value)
                                    if (isNaN(v)) v = 0
                                    const clamped = Math.min(100, Math.max(0, v))
                                    onUpdateItemDiscountPercent(ln.groupId, ln.itemId, clamped)
                                    debugLog('line_discount_change', { lineId: ln.itemId, discPct: clamped })
                                  }}
                                  aria-label={`Giảm giá phần trăm ${ln.ten_dich_vu}`}
                                  style={{
                                    width: '40px',
                                    border: 'none',
                                    padding: 0,
                                    textAlign: 'right',
                                    fontSize: '14px',
                                    fontWeight: 600,
                                    color: '#0f172a',
                                    background: 'transparent',
                                    fontVariantNumeric: 'tabular-nums',
                                    outline: 'none',
                                  }}
                                />
                                <span style={{ color: '#475569', fontSize: '13px' }}>%</span>
                              </span>
                              {discPct > 0 && (
                                <span style={{ fontSize: '12px', lineHeight: '16px', color: '#b91c1c' }}>
                                  -{lineDiscVal.toLocaleString('vi-VN')} đ
                                </span>
                              )}
                            </div>
                          </td>

                          {/* Cột 5: Tổng tiền */}
                          <td style={{ padding: '12px', textAlign: 'right', verticalAlign: 'middle', fontWeight: 700, color: '#0f172a' }}>
                            {lineTotal.toLocaleString('vi-VN')} đ
                          </td>

                          {/* Cột 6: Xóa dòng */}
                          <td style={{ padding: '12px', verticalAlign: 'middle' }}>
                            <button
                              type="button"
                              onClick={() => {
                                if (billStatus !== 'da_thanh_toan') {
                                  onRemoveFlatItem(ln.groupId, ln.itemId)
                                  debugLog('line_remove', { lineId: ln.itemId, name: ln.ten_dich_vu })
                                }
                              }}
                              disabled={billStatus === 'da_thanh_toan'}
                              aria-label={`Xóa ${ln.ten_dich_vu}`}
                              style={{
                                width: '32px',
                                height: '32px',
                                border: 'none',
                                borderRadius: '10px',
                                background: 'transparent',
                                color: '#64748b',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                cursor: 'pointer',
                              }}
                              className="hover:text-red-600 hover:bg-red-50 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      )
                    })}

                    {displayedLines.length === 0 && (
                      <tr>
                        <td colSpan={6} style={{ padding: '36px 20px', textAlign: 'center', color: '#64748b' }}>
                          <p style={{ margin: '0 0 6px 0', fontSize: '14px', fontWeight: 600, color: '#334155' }}>
                            {isStaffRole
                              ? `Bạn (${myStaffName}) chưa có dịch vụ nào trong hóa đơn này`
                              : 'Chưa có dịch vụ nào trong hóa đơn'}
                          </p>
                          <p style={{ margin: 0, fontSize: '12px', color: '#94a3b8' }}>
                            {isStaffRole && lines.length > 0
                              ? `(Hóa đơn hiện có ${lines.length} dịch vụ của nhân viên khác. Bạn đang ở quyền Nhân viên nên chỉ hiển thị các dịch vụ do bạn đảm nhận).`
                              : 'Chọn nhóm và dịch vụ ở các thẻ phía trên để bắt đầu thêm phần việc của bạn.'}
                          </p>
                        </td>
                      </tr>
                    )}
                  </tbody>
                  <tfoot>
                    {isStaffRole ? (
                      <tr style={{ borderTop: '1px solid #e2e8f0', background: '#eff6ff' }}>
                        <td style={{ padding: '12px 20px', fontWeight: 700, color: '#1d4ed8' }}>
                          Cộng phần của bạn ({myStaffName})
                        </td>
                        <td style={{ padding: '12px', textAlign: 'center', fontWeight: 700, color: '#1d4ed8' }}>
                          {displayedTotalQty}
                        </td>
                        <td style={{ padding: '12px', textAlign: 'right', fontWeight: 700, color: '#1d4ed8' }}>
                          {displayedSubTotal.toLocaleString('vi-VN')} đ
                        </td>
                        <td style={{ padding: '12px', textAlign: 'center', fontWeight: 700, color: '#b91c1c' }}>
                          {displayedLineDiscount > 0 ? `-${displayedLineDiscount.toLocaleString('vi-VN')} đ` : '0 đ'}
                        </td>
                        <td style={{ padding: '12px', textAlign: 'right', fontWeight: 800, color: '#1d4ed8' }}>
                          {displayedTotalAfterLineDisc.toLocaleString('vi-VN')} đ
                        </td>
                        <td></td>
                      </tr>
                    ) : (
                      <tr style={{ borderTop: '1px solid #e2e8f0', background: '#f8fafc' }}>
                        <td style={{ padding: '12px 20px', fontWeight: 600, color: '#475569' }}>Cộng</td>
                        <td style={{ padding: '12px', textAlign: 'center', fontWeight: 600, color: '#0f172a' }}>{totalQty}</td>
                        <td style={{ padding: '12px', textAlign: 'right', fontWeight: 600, color: '#0f172a' }}>
                          {subTotal.toLocaleString('vi-VN')} đ
                        </td>
                        <td style={{ padding: '12px', textAlign: 'center', fontWeight: 600, color: '#b91c1c' }}>
                          {lineDiscount > 0 ? `-${lineDiscount.toLocaleString('vi-VN')} đ` : '0 đ'}
                        </td>
                        <td style={{ padding: '12px', textAlign: 'right', fontWeight: 700, color: '#0f172a' }}>
                          {totalAfterLineDisc.toLocaleString('vi-VN')} đ
                        </td>
                        <td></td>
                      </tr>
                    )}
                  </tfoot>
                </table>
              </div>

              {/* DANH SÁCH THẺ DỊCH VỤ DÀNH CHO MOBILE (< 768px) */}
              <div className="block md:hidden">
                {displayedLines.length === 0 ? (
                  <div className="p-4 sm:p-6 text-center text-slate-500">
                    <p className="text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      {isStaffRole
                        ? `Bạn (${myStaffName}) chưa có dịch vụ nào trong đơn`
                        : 'Chưa có dịch vụ nào trong hóa đơn'}
                    </p>
                    <button
                      type="button"
                      onClick={() => setIsCatalogModalOpen(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 text-blue-600 rounded-xl text-[11px] sm:text-xs font-bold border border-blue-200 cursor-pointer shadow-2xs active:scale-95 transition-all"
                    >
                      <Sparkles className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                      <span>Chọn dịch vụ ngay</span>
                    </button>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {displayedLines.map(({ item: ln, unitPrice, qty, discPct, amount, lineTotal, lineDiscVal, staffOptions }) => {
                      const hexColor = getStaffHexColor(ln.nhan_vien_id, ln.nhan_vien_name)
                      return (
                        <div
                          key={`${ln.groupId}-${ln.itemId}`}
                          className="p-2.5 sm:p-3.5 bg-white dark:bg-slate-900 flex flex-col gap-2"
                          style={{ contentVisibility: 'auto', containIntrinsicSize: '80px' }}
                        >
                          {/* Row 1: Tên dịch vụ & Nút Xóa */}
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex-1 min-w-0">
                              <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 leading-snug">
                                {ln.ten_dich_vu}
                              </h4>
                              <div className="flex items-center gap-1.5 mt-0.5">
                                <span className="text-[11px] sm:text-xs text-slate-500">{ln.ten_nhom_dv || 'Dịch vụ'}</span>
                                <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: hexColor }} />
                                {isStaffRole ? (
                                  <span className="text-[10px] sm:text-[11px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded">
                                    {ln.nhan_vien_name || myStaffName}
                                  </span>
                                ) : (
                                  <select
                                    aria-label={`Nhân viên thực hiện ${ln.ten_dich_vu}`}
                                    value={ln.nhan_vien_id || ''}
                                    onChange={(e) => {
                                      onChangeItemStaff(ln.groupId, ln.itemId, e.target.value)
                                      debugLog('line_staff_change', { lineId: ln.itemId, staffId: e.target.value })
                                    }}
                                    className="text-[11px] font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-800 rounded px-1.5 py-0.5 text-slate-800 dark:text-slate-200 outline-none cursor-pointer"
                                  >
                                    {staffOptions.map((op) => (
                                      <option key={op.id} value={op.id}>
                                        {op.name}
                                      </option>
                                    ))}
                                  </select>
                                )}
                              </div>
                            </div>

                            {/* Nút xóa trên Mobile */}
                            <button
                              type="button"
                              onClick={() => {
                                if (billStatus !== 'da_thanh_toan') {
                                  onRemoveFlatItem(ln.groupId, ln.itemId)
                                  debugLog('line_remove', { lineId: ln.itemId, name: ln.ten_dich_vu })
                                }
                              }}
                              disabled={billStatus === 'da_thanh_toan'}
                              className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors shrink-0 disabled:opacity-30 disabled:cursor-not-allowed"
                              title={`Xóa ${ln.ten_dich_vu}`}
                            >
                              <Trash2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                            </button>
                          </div>

                          {/* Row 2: Stepper SL, Giá tiền, Giảm giá & Tổng tiền dòng */}
                          <div className="flex items-center justify-between gap-1 pt-1.5 border-t border-slate-100 dark:border-slate-800/60 flex-wrap sm:flex-nowrap">
                            {/* Stepper SL */}
                            <div className="flex items-center border border-slate-200 dark:border-slate-800 rounded-lg bg-slate-50/50 dark:bg-slate-800 overflow-hidden shadow-2xs shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  if (qty > 1 && billStatus !== 'da_thanh_toan') {
                                    onUpdateItemQty(ln.groupId, ln.itemId, -1)
                                    debugLog('line_qty_change', { lineId: ln.itemId, qty: qty - 1 })
                                  }
                                }}
                                disabled={qty <= 1 || billStatus === 'da_thanh_toan'}
                                className="w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center text-slate-600 dark:text-slate-300 disabled:opacity-30 disabled:cursor-not-allowed hover:bg-white dark:hover:bg-slate-700 active:bg-slate-100 dark:active:bg-slate-600"
                              >
                                <Minus className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                              </button>
                              <span className="min-w-[24px] sm:min-w-[28px] text-center text-[11px] sm:text-xs font-bold text-slate-900 dark:text-slate-100">
                                {qty}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  if (billStatus !== 'da_thanh_toan') {
                                    onUpdateItemQty(ln.groupId, ln.itemId, 1)
                                    debugLog('line_qty_change', { lineId: ln.itemId, qty: qty + 1 })
                                  }
                                }}
                                disabled={billStatus === 'da_thanh_toan'}
                                className="w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center text-slate-600 dark:text-slate-300 disabled:opacity-30 disabled:cursor-not-allowed hover:bg-white dark:hover:bg-slate-700 active:bg-slate-100 dark:active:bg-slate-600"
                              >
                                <Plus className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                              </button>
                            </div>

                            {/* Giá tiền */}
                            <div className="flex items-center gap-1 shrink-0">
                              <span className="text-[10px] text-slate-400">Giá:</span>
                              <InlinePriceInput
                                price={unitPrice}
                                isLocked={billStatus === 'da_thanh_toan'}
                                compact
                                onSavePrice={(newPrice) => {
                                  onUpdateItemPrice(ln.groupId, ln.itemId, newPrice)
                                  debugLog('line_price_change', { lineId: ln.itemId, price: newPrice })
                                }}
                                ariaLabel={`Giá tiền ${ln.ten_dich_vu}`}
                              />
                            </div>

                            {/* Giảm giá (%) */}
                            <div className="flex items-center gap-1 text-[11px] sm:text-xs shrink-0">
                              <span className="text-slate-400 text-[10px]">Giảm:</span>
                              <div className="flex items-center border border-slate-200 dark:border-slate-800 rounded px-1 py-0.5 bg-white dark:bg-slate-800">
                                <input
                                  type="number"
                                  min="0"
                                  max="100"
                                  step="1"
                                  disabled={billStatus === 'da_thanh_toan'}
                                  value={discPct}
                                  onChange={(e) => {
                                    let v = parseFloat(e.target.value)
                                    if (isNaN(v)) v = 0
                                    const clamped = Math.min(100, Math.max(0, v))
                                    onUpdateItemDiscountPercent(ln.groupId, ln.itemId, clamped)
                                    debugLog('line_discount_change', { lineId: ln.itemId, discPct: clamped })
                                  }}
                                  className="w-5 text-right font-semibold text-[11px] sm:text-xs bg-transparent outline-none disabled:opacity-40"
                                />
                                <span className="text-[10px] text-slate-400">%</span>
                              </div>
                            </div>

                            {/* Tổng tiền dòng */}
                            <div className="text-right shrink-0">
                              <div className="text-xs sm:text-sm font-bold font-mono text-blue-600 dark:text-blue-400">
                                {lineTotal.toLocaleString('vi-VN')} đ
                              </div>
                              {qty > 1 && (
                                <div className="text-[9px] text-slate-400">
                                  {unitPrice.toLocaleString('vi-VN')} đ × {qty}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      )
                    })}

                    {/* Mobile Footer Summary */}
                    <div className="p-3 bg-slate-50 dark:bg-slate-800/60 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-600 dark:text-slate-300">
                        {isStaffRole
                          ? `Cộng phần của bạn (${displayedTotalQty} lượt):`
                          : `Tổng cộng (${totalQty} lượt):`}
                      </span>
                      <span className="text-sm font-bold font-mono text-blue-700 dark:text-blue-300">
                        {isStaffRole
                          ? displayedTotalAfterLineDisc.toLocaleString('vi-VN')
                          : totalAfterLineDisc.toLocaleString('vi-VN')} đ
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* ========================================================================= */}
            {/* 3.4 ẢNH MẪU (CỘT TRÁI) */}
            {/* ========================================================================= */}
            <div
              style={{
                background: '#ffffff',
                border: '1px solid #e2e8f0',
                borderRadius: '16px',
                boxShadow: '0 1px 2px rgba(15,23,42,0.04)',
                padding: '12px 14px',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                <h2 className="m-0 flex items-center gap-1.5 text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                  <Camera className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-500" />
                  <span>Ảnh Mẫu ({billImages.length}/5)</span>
                </h2>

                {billImages.length < 5 && (
                  <label
                    className="inline-flex items-center gap-1.5 h-7 sm:h-8 px-2.5 sm:px-3 border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] sm:text-xs font-semibold cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                  >
                    <Plus className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                    <span>Thêm ảnh</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      multiple
                      onChange={onAddBillImages}
                      style={{ display: 'none' }}
                    />
                  </label>
                )}
              </div>

              {/* Danh sách ảnh đã upload */}
              {billImages.length > 0 ? (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(64px, 1fr))', gap: '8px' }}>
                  {billImages.map((imgSrc, idx) => (
                    <div
                      key={idx}
                      style={{
                        position: 'relative',
                        borderRadius: '10px',
                        overflow: 'hidden',
                        border: '1px solid #e2e8f0',
                        aspectRatio: '1 / 1',
                        background: '#f8fafc',
                      }}
                    >
                      <img
                        src={imgSrc}
                        alt={`Ảnh mẫu ${idx + 1}`}
                        style={{ width: '100%', height: '100%', objectFit: 'cover', cursor: 'pointer' }}
                        onClick={() => onLightboxImage(imgSrc)}
                      />
                      <button
                        type="button"
                        onClick={() => onRemoveBillImage(idx)}
                        style={{
                          position: 'absolute',
                          top: '4px',
                          right: '4px',
                          background: 'rgba(0,0,0,0.6)',
                          color: '#ffffff',
                          border: 'none',
                          borderRadius: '9999px',
                          padding: '3px',
                          cursor: 'pointer',
                        }}
                        title="Xóa ảnh"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <label htmlFor="photo-note" className="text-[11px] sm:text-xs text-slate-500 leading-normal">
                  Chưa có ảnh nào được đính kèm. Ghi lý do nếu không chụp ảnh.
                </label>
              )}

              <input
                id="photo-note"
                type="text"
                placeholder="Lý do chưa chụp ảnh…"
                value={billImageNote}
                onChange={(e) => setBillImageNote(e.target.value)}
                className="h-8 sm:h-9 px-2.5 sm:px-3 border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-800 text-xs sm:text-sm text-slate-900 dark:text-slate-100 outline-none placeholder:text-slate-400"
              />
            </div>

          </div>

          {/* ========================================================================= */}
          {/* CỘT PHẢI (Thông tin khách, Tổng hợp, Thanh toán) */}
          {/* ========================================================================= */}
          {isRightPanelOpen ? (
            <div className="w-full lg:w-[350px] xl:w-[365px] shrink-0 flex flex-col gap-2.5 sm:gap-3 transition-all duration-200">
              
              {/* 4.1 Thông Tin Khách Hàng */}
              <div
                style={{
                  background: '#ffffff',
                  border: '1px solid #e2e8f0',
                  borderRadius: '14px',
                  boxShadow: '0 1px 2px rgba(15,23,42,0.04)',
                  padding: '10px 12px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                  <h2 className="m-0 flex items-center gap-1.5 text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                    <User className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-500" />
                    <span>Thông Tin Khách Hàng</span>
                  </h2>
                  <div className="flex items-center gap-1.5">
                    {(custDeposit > 0 || custVipBalance > 0) && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        {custDeposit > 0 && (
                          <span className="text-[10px] sm:text-[11px] font-semibold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200/60">
                            Cọc: {custDeposit.toLocaleString('vi-VN')} đ
                          </span>
                        )}
                        {custVipBalance > 0 && (
                          <span className="text-[10px] sm:text-[11px] font-semibold px-1.5 py-0.5 rounded bg-purple-50 text-purple-700 border border-purple-200/60">
                            VIP: {custVipBalance.toLocaleString('vi-VN')} đ
                          </span>
                        )}
                      </div>
                    )}
                    {/* Icon arrow thu gọn panel sang phải */}
                    <button
                      type="button"
                      onClick={() => setIsRightPanelOpen(false)}
                      title="Thu gọn panel sang phải"
                      className="w-6 h-6 rounded-md inline-flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '8px' }}>
                {/* Tên khách */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', position: 'relative' }}>
                  <label htmlFor="c-name" className="text-[10px] sm:text-xs font-semibold text-slate-500">
                    Tên khách
                  </label>
                  <input
                    id="c-name"
                    type="text"
                    value={custName}
                    disabled={!canEditCustomer}
                    onChange={(e) => {
                      setCustName(e.target.value)
                      setActiveCustFieldFocus('name')
                    }}
                    onFocus={() => setActiveCustFieldFocus('name')}
                    onBlur={() => setTimeout(() => setActiveCustFieldFocus(null), 250)}
                    placeholder="Phương"
                    className="h-8 sm:h-9 px-2.5 sm:px-3 border border-slate-200 dark:border-slate-800 rounded-lg text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-800 outline-none placeholder:text-slate-400"
                  />
                  {activeCustFieldFocus === 'name' && matchedCustomers.length > 0 && (
                    <div
                      style={{
                        position: 'absolute',
                        top: '100%',
                        left: 0,
                        right: 0,
                        zIndex: 30,
                        marginTop: '4px',
                        maxHeight: '180px',
                        overflowY: 'auto',
                        background: '#ffffff',
                        border: '1px solid #e2e8f0',
                        borderRadius: '10px',
                        boxShadow: '0 10px 25px rgba(15,23,42,0.15)',
                      }}
                    >
                      {matchedCustomers.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onMouseDown={() => onSelectCustomer(c)}
                          style={{
                            width: '100%',
                            textAlign: 'left',
                            padding: '6px 10px',
                            border: 'none',
                            background: 'transparent',
                            cursor: 'pointer',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            fontSize: '12px',
                          }}
                          className="hover:bg-blue-50"
                        >
                          <span style={{ fontWeight: 600, color: '#0f172a' }}>{c.ho_ten}</span>
                          <span style={{ color: '#2563eb', fontSize: '11px', fontVariantNumeric: 'tabular-nums' }}>{c.sdt}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* SĐT */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', position: 'relative' }}>
                  <label htmlFor="c-phone" className="text-[10px] sm:text-xs font-semibold text-slate-500">
                    Số điện thoại
                  </label>
                  <input
                    id="c-phone"
                    type="tel"
                    value={custPhone}
                    disabled={!canEditCustomer}
                    onChange={(e) => {
                      setCustPhone(e.target.value)
                      setActiveCustFieldFocus('phone')
                    }}
                    onFocus={() => setActiveCustFieldFocus('phone')}
                    onBlur={() => setTimeout(() => setActiveCustFieldFocus(null), 250)}
                    placeholder="091233456"
                    className="h-8 sm:h-9 px-2.5 sm:px-3 border border-slate-200 dark:border-slate-800 rounded-lg text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-800 outline-none font-mono placeholder:text-slate-400"
                  />
                  {activeCustFieldFocus === 'phone' && matchedCustomers.length > 0 && (
                    <div
                      style={{
                        position: 'absolute',
                        top: '100%',
                        left: 0,
                        right: 0,
                        zIndex: 30,
                        marginTop: '4px',
                        maxHeight: '180px',
                        overflowY: 'auto',
                        background: '#ffffff',
                        border: '1px solid #e2e8f0',
                        borderRadius: '10px',
                        boxShadow: '0 10px 25px rgba(15,23,42,0.15)',
                      }}
                    >
                      {matchedCustomers.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onMouseDown={() => onSelectCustomer(c)}
                          style={{
                            width: '100%',
                            textAlign: 'left',
                            padding: '6px 10px',
                            border: 'none',
                            background: 'transparent',
                            cursor: 'pointer',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            fontSize: '12px',
                          }}
                          className="hover:bg-blue-50"
                        >
                          <span style={{ fontWeight: 600, color: '#0f172a' }}>{c.ho_ten}</span>
                          <span style={{ color: '#2563eb', fontSize: '11px', fontVariantNumeric: 'tabular-nums' }}>{c.sdt}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Ghi chú */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                <label htmlFor="c-note" className="text-[10px] sm:text-xs font-semibold text-slate-500">
                  Ghi chú yêu cầu
                </label>
                <input
                  id="c-note"
                  type="text"
                  placeholder="Tùy chọn…"
                  value={note}
                  disabled={!canEditCustomer}
                  onChange={(e) => setNote(e.target.value)}
                  className="h-8 sm:h-9 px-2.5 sm:px-3 border border-slate-200 dark:border-slate-800 rounded-lg text-xs sm:text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-800 outline-none placeholder:text-slate-400"
                />
              </div>
            </div>

            {/* 4.2 Tổng Hợp */}
            <div
              style={{
                background: '#ffffff',
                border: '1px solid #e2e8f0',
                borderRadius: '14px',
                boxShadow: '0 1px 2px rgba(15,23,42,0.04)',
                padding: '10px 12px',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
              }}
            >
              <div
                onClick={() => setIsSummaryOpen((prev) => !prev)}
                className="flex items-center justify-between gap-2 cursor-pointer select-none group"
                title="Bấm để thu gọn/mở rộng tổng hợp phân nhóm"
              >
                <h2 className="m-0 text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                  <span>Tổng Hợp</span>
                  <ChevronDown className={`w-3.5 h-3.5 text-slate-400 group-hover:text-slate-700 transition-transform duration-200 ${isSummaryOpen ? 'rotate-180' : '-rotate-90'}`} />
                </h2>
                <span className="text-[10px] sm:text-xs text-slate-500 font-medium group-hover:text-slate-700">
                  {displayedSummaryRows.length} phân nhóm
                </span>
              </div>

              {isSummaryOpen && (
                <div style={{ display: 'flex', flexDirection: 'column', fontVariantNumeric: 'tabular-nums' }}>
                  {displayedSummaryRows.map((sm, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-1.5 sm:gap-2 py-1.5 sm:py-2 border-t border-slate-100 dark:border-slate-800 text-xs"
                    >
                      {/* Cột 1 & 2: Nhóm dịch vụ & Nhân viên thực hiện */}
                      <div className="flex items-center gap-1.5 min-w-0 flex-1">
                        <span className="font-semibold text-slate-900 dark:text-slate-100 truncate max-w-[85px] sm:max-w-[110px]" title={sm.group}>
                          {sm.group}
                        </span>
                        <span className="flex items-center gap-1 text-slate-600 dark:text-slate-400 text-[11px] truncate">
                          <span style={{ width: '7px', height: '7px', borderRadius: '9999px', background: sm.color, flex: 'none' }} />
                          <span className="truncate max-w-[70px] sm:max-w-[90px]" title={sm.staff}>{sm.staff}</span>
                        </span>
                      </div>

                      {/* Cột 3: Thời gian bấm nút Lưu (green circle) */}
                      <div className="shrink-0 flex items-center justify-center px-1">
                        {sm.completed_at ? (
                          <span
                            className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-1.5 py-0.5 rounded border border-emerald-200/60 dark:border-emerald-800/60"
                            title={`Thời gian bấm Lưu: ${sm.completed_at}`}
                          >
                            <Clock className="w-2.5 h-2.5 text-emerald-600 dark:text-emerald-400" />
                            <span>{formatServiceDoneTime(sm.completed_at)}</span>
                          </span>
                        ) : (
                          <span className="text-[11px] font-mono text-slate-300 dark:text-slate-600">--:--</span>
                        )}
                      </div>

                      {/* Cột 4: Số tiền */}
                      <span className="font-bold font-mono text-right text-slate-900 dark:text-slate-100 shrink-0 min-w-[75px]">
                        {sm.amount.toLocaleString('vi-VN')} đ
                      </span>
                    </div>
                  ))}

                  {displayedSummaryRows.length === 0 && (
                    <p className="m-0 py-2.5 text-center text-slate-400 text-[11px] border-t border-slate-100 dark:border-slate-800">
                      Chưa có dịch vụ nào trong đơn.
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* 4.3 Thanh Toán Hóa Đơn */}
            <div
              style={{
                background: '#ffffff',
                border: '1px solid #e2e8f0',
                borderRadius: '14px',
                boxShadow: '0 1px 2px rgba(15,23,42,0.04)',
                padding: '10px 12px',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                <h2 className="m-0 flex items-center gap-1.5 text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                  <CreditCard className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-500" />
                  <span>Thanh Toán Hóa Đơn</span>
                </h2>
                <span className="text-[10px] sm:text-xs text-slate-500 font-medium">
                  {totalQty} dv · {activeStaffIds.length} thợ
                </span>
              </div>

              {/* Hàng voucher */}
              {activeRole !== 'ky_thuat_vien' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  {appliedVoucher ? (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        background: '#ecfdf5',
                        border: '1px solid #a7f3d0',
                        padding: '6px 10px',
                        borderRadius: '8px',
                        color: '#047857',
                        fontSize: '11px',
                      }}
                    >
                      <div>
                        <span style={{ fontWeight: 700 }}>{appliedVoucher.ma}</span>
                        <span style={{ display: 'block', fontSize: '10px' }}>
                          Giảm: -{appliedVoucher.gia_tri.toLocaleString('vi-VN')} đ
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={onRemoveVoucher}
                        style={{
                          background: '#d1fae5',
                          border: 'none',
                          padding: '3px 8px',
                          borderRadius: '6px',
                          color: '#065f46',
                          fontWeight: 600,
                          fontSize: '11px',
                          cursor: 'pointer',
                        }}
                      >
                        Hủy
                      </button>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <label htmlFor="voucher" className="sr-only">
                        Mã voucher
                      </label>
                      <input
                        id="voucher"
                        type="text"
                        placeholder="Mã voucher"
                        value={voucherCodeInput}
                        onChange={(e) => setVoucherCodeInput(e.target.value)}
                        className="h-8 sm:h-9 px-2.5 sm:px-3 flex-1 min-w-0 border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-800 text-xs sm:text-sm text-slate-900 dark:text-slate-100 outline-none uppercase placeholder:text-slate-400"
                      />
                      <button
                        type="button"
                        onClick={handleVoucherApplyClick}
                        className="h-8 sm:h-9 px-3 border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs sm:text-sm font-semibold shrink-0 cursor-pointer shadow-2xs"
                      >
                        Áp dụng
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Giảm thêm trên bill */}
              {activeRole !== 'ky_thuat_vien' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                  <label htmlFor="bill-disc" className="text-[10px] sm:text-xs font-semibold text-slate-500">
                    Giảm thêm trên bill
                  </label>
                  <span className="flex items-center h-8 sm:h-9 border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-800 px-2.5 sm:px-3 gap-2">
                    <input
                      id="bill-disc"
                      type="text"
                      inputMode="numeric"
                      value={billDiscountInput ? billDiscountInput.toLocaleString('vi-VN') : '0'}
                      onChange={handleBillDiscountChange}
                      className="flex-1 min-w-0 border-none p-0 text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 bg-transparent tabular-nums outline-none"
                    />
                    <span className="text-slate-500 font-semibold text-xs sm:text-sm">đ</span>
                  </span>
                </div>
              )}

              {/* Hoàn tiền section (cho bill đã thanh toán) */}
              {editingBillId && billStatus === 'da_thanh_toan' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', paddingTop: '6px', borderTop: '1px solid #e2e8f0' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '11px', fontWeight: 600, color: '#0f172a' }}>
                      <RotateCcw className="w-3 h-3 text-[#2563eb]" />
                      <span>Thông tin Hoàn tiền</span>
                    </span>
                    {currentPerms?.dien_thong_tin_hoan_tien ? (
                      <span style={{ fontSize: '10px', background: '#ecfdf5', color: '#047857', padding: '1px 6px', borderRadius: '4px', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                        <Unlock className="w-2.5 h-2.5" />
                        <span>Mở khóa</span>
                      </span>
                    ) : (
                      <span style={{ fontSize: '10px', background: '#fef2f2', color: '#dc2626', padding: '1px 6px', borderRadius: '4px', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                        <Lock className="w-2.5 h-2.5" />
                        <span>Bị khóa</span>
                      </span>
                    )}
                  </div>
                  
                  {currentPerms?.dien_thong_tin_hoan_tien && setRefundAmount && setRefundReason && onRefund && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <input
                        type="text"
                        placeholder="Số tiền hoàn lại..."
                        value={formatVND(refundAmount)}
                        onChange={(e) => setRefundAmount(parseVND(e.target.value))}
                        className="h-8 px-2.5 border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-xs outline-none"
                      />
                      <input
                        type="text"
                        placeholder="Lý do hoàn trả tiền..."
                        value={refundReason}
                        onChange={(e) => setRefundReason(e.target.value)}
                        className="h-8 px-2.5 border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-xs outline-none"
                      />
                      <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                        <select
                          value={refundMethod}
                          onChange={(e) => setRefundMethod && setRefundMethod(e.target.value as 'tien_mat' | 'chuyen_khoan' | 'the')}
                          className="flex-1 h-8 px-2 border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-xs"
                        >
                          <option value="tien_mat">Tiền mặt</option>
                          <option value="chuyen_khoan">Chuyển khoản</option>
                          <option value="the">Thẻ (POS)</option>
                        </select>
                        <button
                          type="button"
                          onClick={onRefund}
                          disabled={refundAmount <= 0}
                          className="h-8 px-3 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          Hoàn tiền
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Ô tóm tắt thanh toán */}
              <div
                style={{
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '12px',
                  padding: '10px 12px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', fontSize: '11px', color: '#475569' }}>
                  <span>Thành tiền</span>
                  <span style={{ fontWeight: 600, color: '#0f172a' }}>{subTotal.toLocaleString('vi-VN')} đ</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', fontSize: '11px', color: '#475569' }}>
                  <span>Giảm giá dịch vụ</span>
                  <span style={{ fontWeight: 600, color: '#b91c1c' }}>
                    {lineDiscount > 0 ? `-${lineDiscount.toLocaleString('vi-VN')} đ` : '0 đ'}
                  </span>
                </div>
                {voucherDisc > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', fontSize: '11px', color: '#475569' }}>
                    <span>Giảm giá voucher</span>
                    <span style={{ fontWeight: 600, color: '#b91c1c' }}>-{voucherDisc.toLocaleString('vi-VN')} đ</span>
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', fontSize: '11px', color: '#475569' }}>
                  <span>Giảm thêm trên bill</span>
                  <span style={{ fontWeight: 600, color: '#b91c1c' }}>
                    {safeBillDiscount > 0 ? `-${safeBillDiscount.toLocaleString('vi-VN')} đ` : '0 đ'}
                  </span>
                </div>

                {isStaffRole && (
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      background: '#eff6ff',
                      border: '1px solid #bfdbfe',
                      padding: '6px 10px',
                      borderRadius: '8px',
                      margin: '2px 0',
                    }}
                  >
                    <span style={{ fontWeight: 600, color: '#1d4ed8', fontSize: '11px' }}>
                      Doanh số phần của bạn ({myStaffName})
                    </span>
                    <span style={{ fontWeight: 700, color: '#1d4ed8', fontSize: '13px' }}>
                      {displayedTotalAfterLineDisc.toLocaleString('vi-VN')} đ
                    </span>
                  </div>
                )}

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'baseline',
                    gap: '8px',
                    paddingTop: '8px',
                    marginTop: '2px',
                    borderTop: '1px solid #e2e8f0',
                  }}
                >
                  <span style={{ fontWeight: 700, fontSize: '12px', color: '#0f172a' }}>Phải thu</span>
                  <span className="text-base sm:text-xl font-bold font-mono text-slate-900 dark:text-slate-100">
                    {payable.toLocaleString('vi-VN')} đ
                  </span>
                </div>

                {billStatus === 'da_thanh_toan' && (
                  <div className="p-2 sm:p-2.5 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 space-y-1.5 mt-1">
                    <div className="text-[10px] sm:text-[11px] font-bold text-emerald-800 dark:text-emerald-300 flex items-center justify-between">
                      <span>Hình thức đã thanh toán:</span>
                      <span className="font-mono">{payable.toLocaleString('vi-VN')} đ</span>
                    </div>
                    {currentPayments && currentPayments.length > 0 ? (
                      <div className="space-y-0.5">
                        {currentPayments.map((p, idx) => (
                          <div key={idx} className="flex items-center justify-between text-[10px] sm:text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
                            <span className="flex items-center gap-1">
                              {p.phuong_thuc === 'chuyen_khoan' ? '🏦 Chuyển khoản' : p.phuong_thuc === 'the' ? '💳 Quẹt thẻ' : p.phuong_thuc === 'tru_so_du_the' ? '👛 Trừ số dư' : p.phuong_thuc === 'ghi_no' ? '⚠️ Ghi nợ' : '💵 Tiền mặt'}
                              {p.tham_chieu ? ` (${p.tham_chieu})` : ''}
                            </span>
                            <span className="font-mono font-bold">{(p.so_tien || 0).toLocaleString('vi-VN')} đ</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-[10px] sm:text-[11px] text-emerald-700 dark:text-emerald-400 font-medium flex items-center justify-between">
                        <span>💵 Tiền mặt</span>
                        <span className="font-mono font-bold">{payable.toLocaleString('vi-VN')} đ</span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Nút hành động: Lưu lên trên, Thanh toán ở dưới */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '8px' }}>
                <button
                  type="button"
                  onClick={handleSaveDraftClick}
                  disabled={billStatus === 'da_thanh_toan' && activeRole !== 'chu_tiem'}
                  className="h-8 sm:h-9 border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs sm:text-sm font-semibold cursor-pointer outline-none transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-2xs"
                >
                  {billStatus === 'da_thanh_toan' ? (activeRole === 'chu_tiem' ? 'Lưu (Chủ tiệm)' : 'Hóa Đơn Đã Khóa') : 'Lưu'}
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  className="h-8 sm:h-9 border border-slate-200 dark:border-slate-700 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-600 text-xs sm:text-sm font-semibold cursor-pointer outline-none transition-colors"
                >
                  Thoát
                </button>
              </div>

              {activeRole !== 'ky_thuat_vien' && currentPerms?.tao_su_bill && (
                <button
                  type="button"
                  onClick={handlePaymentClick}
                  className="flex items-center justify-center gap-1.5 h-9 sm:h-10 border-0 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold shadow-sm cursor-pointer w-full outline-none transition-colors active:scale-[0.99]"
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  <span>{billStatus === 'da_thanh_toan' ? 'Thu Thêm / Đổi Hình Thức' : 'Thanh toán ngay'}</span>
                </button>
              )}

            </div>

          </div>
          ) : (
            <div className="hidden lg:flex flex-col items-center py-3 px-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xs shrink-0 self-stretch min-h-[380px]">
              <button
                type="button"
                onClick={() => setIsRightPanelOpen(true)}
                title="Mở thanh toán & khách hàng"
                className="flex flex-col items-center gap-2.5 p-1.5 rounded-lg text-slate-600 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-700 transition-all cursor-pointer"
              >
                <div className="w-7 h-7 rounded-full bg-blue-50 dark:bg-blue-900/40 text-blue-600 dark:text-blue-300 flex items-center justify-center shadow-2xs">
                  <ChevronLeft className="w-4 h-4" />
                </div>
                <CreditCard className="w-4 h-4 text-slate-500 mt-1" />
                <span
                  className="text-[11px] font-bold text-slate-700 dark:text-slate-200 tracking-wider select-none"
                  style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
                >
                  MỞ THANH TOÁN
                </span>
                {payable > 0 && (
                  <span className="text-[10px] font-semibold text-blue-600 font-mono mt-1" style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}>
                    {payable.toLocaleString('vi-VN')} đ
                  </span>
                )}
              </button>
            </div>
          )}

        </div>

      </div>

      {/* TOAST HOÀN TÁC (UNDO DELETE TOAST) */}
      {deletedItemBackup && onUndoDelete && (
        <div
          style={{
            position: 'fixed',
            bottom: '24px',
            left: '16px',
            right: '16px',
            zIndex: 50,
            maxWidth: '380px',
            margin: '0 auto',
            background: '#0f172a',
            color: '#ffffff',
            padding: '12px 16px',
            borderRadius: '14px',
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <span style={{ fontSize: '13px', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            Đã xóa “{deletedItemBackup.item.ten_dich_vu}”
          </span>
          <button
            type="button"
            onClick={onUndoDelete}
            style={{
              padding: '4px 12px',
              background: '#2563eb',
              color: '#ffffff',
              fontSize: '13px',
              fontWeight: 600,
              borderRadius: '8px',
              border: 'none',
              cursor: 'pointer',
              flex: 'none',
            }}
          >
            Hoàn tác
          </button>
        </div>
      )}

      {/* STICKY BOTTOM ACTION BAR (DÀNH CHO GIAO DIỆN MOBILE SCREEN < 768px) */}
      <div className="md:hidden fixed bottom-[56px] left-0 right-0 z-30 bg-white/95 backdrop-blur-md dark:bg-slate-900/95 border-t border-slate-200 dark:border-slate-800 px-3 py-1.5 shadow-[0_-4px_20px_rgba(0,0,0,0.06)] transform-gpu">
        <div className="flex items-center justify-between gap-2 max-w-lg mx-auto">
          {/* Cột hiển thị số tiền tóm tắt */}
          <div className="flex flex-col min-w-0">
            <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 truncate">
              {isStaffRole 
                ? `Doanh số (${displayedLines.length} món)` 
                : `Phải thu (${lines.length} món)`}
            </span>
            <span className="text-xs sm:text-sm font-bold font-mono text-blue-600 dark:text-blue-400 leading-tight truncate">
              {isStaffRole 
                ? `${displayedTotalAfterLineDisc.toLocaleString('vi-VN')} đ` 
                : `${payable.toLocaleString('vi-VN')} đ`}
            </span>
          </div>

          {/* Các nút hành động chính */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleSaveDraftClick}
              disabled={billStatus === 'da_thanh_toan' && activeRole !== 'chu_tiem'}
              className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold text-[10px] active:scale-95 transition-all shadow-2xs"
            >
              {billStatus === 'da_thanh_toan' ? (activeRole === 'chu_tiem' ? 'Lưu' : 'Đã Khóa') : 'Lưu'}
            </button>

            {activeRole !== 'ky_thuat_vien' && currentPerms?.tao_su_bill && (
              <button
                type="button"
                onClick={handlePaymentClick}
                className="px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white font-bold text-[10px] flex items-center gap-1 active:scale-95 transition-all shadow-sm"
              >
                <CreditCard className="w-3 h-3" />
                <span>{billStatus === 'da_thanh_toan' ? 'Thu thêm / Đổi' : 'Thanh toán'}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Service Catalog Modal (Sổ Bán Hàng) */}
      <ServiceCatalogModal
        isOpen={isCatalogModalOpen}
        onClose={() => setIsCatalogModalOpen(false)}
        targetStaffName={defaultStaffName || 'Thợ'}
        serviceCatalog={serviceCatalog}
        serviceGroups={serviceGroups}
        onConfirm={handleConfirmCatalogSelection}
      />

      {/* Sơ Đồ Ghế & Lịch Booking Salon Modal (Điều Phối Thợ) */}
      <BookingFloorModal
        isOpen={showBookingFloorModal}
        onClose={() => setShowBookingFloorModal(false)}
        currentBillId={editingBillId || undefined}
        currentCustomerName={custName}
        staffList={staffList}
        selectedStaffIds={selectedStaffIds}
        serviceGroups={serviceGroups}
        serviceCatalog={serviceCatalog}
        onAssignStaff={handleAssignStaffFromFloorModal}
      />
    </div>
  )
}
