'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import {
  CalendarDays,
  Clock,
  UserCheck,
  Plus,
  Sparkles,
  User,
  CheckCircle2,
  Calendar,
  Receipt,
  Search,
  Check,
  Tag,
  Layers,
  CheckSquare,
  Square,
  X,
} from 'lucide-react'
import {
  getStoredBills,
  getStoredServices,
  getStoredServiceGroups,
  loadServices,
  loadBills,
  loadStaff,
  generateBillId,
  BillData,
  getCurrentUser,
  TaiKhoan,
  saveStoredBills,
  addNotification,
  getStoredStaff,
  NhanVien,
  DichVu,
  NhomDichVu,
} from '@/lib/bill-store'

import { useToast } from '@/components/ui/Toast'

interface ActiveService {
  name: string
  duration: number
  price: number
}

interface StaffBookingState {
  id: string
  staff_name: string
  staff_role: string
  avatar_color: string
  station_name: string
  status: 'SERVING' | 'BOOKED_UPCOMING' | 'AVAILABLE'
  current_customer?: {
    name: string
    phone: string
    start_time: string
    estimated_end: string
    bill_id: string
    services: ActiveService[]
    total_bill: number
    comm_earned: number
  }
  upcoming_booking?: {
    appointment_id?: string
    name: string
    phone: string
    booking_time: string
    service_summary: string
  }
}

interface AppointmentRow {
  id: string
  nhan_vien_id: string
  gio_bat_dau: string
  gio_ket_thuc: string
  dich_vu: string | null
  trang_thai: string
  khach_hang: { ho_ten: string; sdt: string } | null
}

/** Ngày hôm nay theo giờ máy (VN), dạng YYYY-MM-DD */
function todayLocalStr(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** "15:30" + 45 phút → "16:15" (không vượt quá 23:59) */
function addMinutesToTime(hhmm: string, minutes: number): string {
  const [h, m] = hhmm.split(':').map(Number)
  const total = Math.min(h * 60 + m + minutes, 23 * 60 + 59)
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

/** Format thời gian hiển thị gọn gàng (HH:mm) chống tràn viền / đè chữ trên mobile */
function formatShortTime(val?: string): string {
  if (!val) return ''
  const trimmed = val.trim()
  if (/^\d{1,2}:\d{2}$/.test(trimmed)) return trimmed
  try {
    const d = new Date(trimmed)
    if (isNaN(d.getTime())) return trimmed
    return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', hour12: false })
  } catch {
    return trimmed
  }
}

export default function SalonBookingFloorPlanPage() {
  const router = useRouter()
  const [bills, setBills] = useState<BillData[]>([])
  const [currentUser, setCurrentUserLocal] = useState<TaiKhoan | null>(null)
  
  // Lịch hẹn sắp tới của từng KTV trong hôm nay
  const [localBookings, setLocalBookings] = useState<Record<string, {
    appointment_id: string
    name: string
    phone: string
    booking_time: string
    service_summary: string
  }>>({})
  
  const [filterStatus, setFilterStatus] = useState<'ALL' | 'SERVING' | 'BOOKED' | 'AVAILABLE'>('ALL')
  const [hoveredStaffId, setHoveredStaffId] = useState<string | null>(null)
  const [showAddBookingModal, setShowAddBookingModal] = useState(false)
  const [showAssignModal, setShowAssignModal] = useState(false)
  const [selectedStaff, setSelectedStaff] = useState<StaffBookingState | null>(null)
  const [selectedBillId, setSelectedBillId] = useState<string>('')
  const [activeBillDetails, setActiveBillDetails] = useState<StaffBookingState | null>(null)
  const [staffList, setStaffList] = useState<NhanVien[]>([])

  // Danh mục dịch vụ & nhóm dịch vụ phục vụ modal gán thợ
  const [services, setServices] = useState<DichVu[]>([])
  const [serviceGroups, setServiceGroups] = useState<NhomDichVu[]>([])
  const [selectedGroupId, setSelectedGroupId] = useState<string>('')
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([])
  const [serviceSearchQuery, setServiceSearchQuery] = useState<string>('')

  // Booking Form State
  const [custName, setCustName] = useState('')
  const [custPhone, setCustPhone] = useState('')
  const [selectedStaffId, setSelectedStaffId] = useState('')
  const [bookingTime, setBookingTime] = useState('15:30')
  const [serviceName, setServiceName] = useState('Sơn Gel Mắt Mèo')

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setBills(getStoredBills())
      setCurrentUserLocal(getCurrentUser())
      const activeStaff = getStoredStaff().filter(s => s.dang_lam_viec)
      setStaffList(activeStaff)
      if (activeStaff.length > 0) {
        setSelectedStaffId(activeStaff[0].id)
      }

      setServices(getStoredServices().filter(s => !s.da_xoa))
      setServiceGroups(getStoredServiceGroups().filter(g => !g.da_xoa))

      const handleUpdate = () => {
        setBills(getStoredBills())
      }
      const handleUserUpdate = () => {
        setCurrentUserLocal(getCurrentUser())
      }
      const handleStaffUpdate = () => {
        const staff = getStoredStaff().filter(s => s.dang_lam_viec)
        setStaffList(staff)
        if (staff.length > 0 && !selectedStaffId) {
          setSelectedStaffId(staff[0].id)
        }
      }
      const handleServicesUpdate = () => {
        setServices(getStoredServices().filter(s => !s.da_xoa))
        setServiceGroups(getStoredServiceGroups().filter(g => !g.da_xoa))
      }
      window.addEventListener('storage_bills_updated', handleUpdate)
      window.addEventListener('current_user_updated', handleUserUpdate)
      window.addEventListener('storage_staff_updated', handleStaffUpdate)
      window.addEventListener('storage_services_updated', handleServicesUpdate)

      void loadBills()
      void loadStaff()
      void loadServices()
      void fetchAppointments()

      return () => {
        window.removeEventListener('storage_bills_updated', handleUpdate)
        window.removeEventListener('current_user_updated', handleUserUpdate)
        window.removeEventListener('storage_staff_updated', handleStaffUpdate)
        window.removeEventListener('storage_services_updated', handleServicesUpdate)
      }
    }
  }, [])

  const isManager = currentUser && (currentUser.vai_tro === 'chu_tiem' || currentUser.vai_tro === 'le_tan')

  const { showToast: pushToast } = useToast()
  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => pushToast(message, type)

  async function fetchAppointments() {
    try {
      const res = await fetch(`/api/appointments?date=${todayLocalStr()}`)
      if (!res.ok) return
      const rows: unknown = await res.json()
      if (!Array.isArray(rows)) return
      const next: typeof localBookings = {}
      for (const r of rows as AppointmentRow[]) {
        if (!['cho_xac_nhan', 'da_xac_nhan'].includes(r.trang_thai)) continue
        if (next[r.nhan_vien_id]) continue
        next[r.nhan_vien_id] = {
          appointment_id: r.id,
          name: r.khach_hang?.ho_ten || 'Khách đặt hẹn',
          phone: r.khach_hang?.sdt || '',
          booking_time: `${r.gio_bat_dau}–${r.gio_ket_thuc} (Hôm nay)`,
          service_summary: r.dich_vu || '',
        }
      }
      setLocalBookings(next)
    } catch (err) {
      console.error('Không tải được lịch hẹn:', err)
    }
  }

  const handleCreateBooking = async () => {
    if (!custName.trim() || !custPhone.trim()) {
      showToast('Vui lòng nhập tên và số điện thoại khách hàng!', 'error')
      return
    }

    const matchedService = getStoredServices().find(
      s => !s.da_xoa && s.ten_dich_vu.trim().toLowerCase() === serviceName.trim().toLowerCase()
    )
    const gioKetThuc = addMinutesToTime(bookingTime, matchedService?.thoi_luong_phut || 60)

    try {
      const res = await fetch('/api/appointments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nhan_vien_id: selectedStaffId,
          ngay: todayLocalStr(),
          gio_bat_dau: bookingTime,
          gio_ket_thuc: gioKetThuc,
          dich_vu: serviceName,
          ten_khach: custName.trim(),
          sdt_khach: custPhone.trim(),
        })
      })
      const data = await res.json()
      if (!res.ok) {
        showToast(data.error || 'Không lưu được lịch hẹn!', 'error')
        return
      }
      showToast(`Đã lưu lịch hẹn ${bookingTime}–${gioKetThuc}!`)
    } catch {
      showToast('Mất kết nối máy chủ, lịch hẹn CHƯA được lưu!', 'error')
      return
    }

    await fetchAppointments()
    setCustName('')
    setCustPhone('')
    setShowAddBookingModal(false)
  }

  const handleCreateBillFromAppointment = async (staffId: string, booking: StaffBookingState['upcoming_booking']) => {
    if (!booking) return
    const newBillId = generateBillId()
    const defaultStaff = staffList.find(s => s.id === staffId) || staffList[0]
    const staffName = defaultStaff ? (defaultStaff.ho_ten.split(' ')[2] || defaultStaff.ho_ten) : 'NV'
    
    const matchedService = getStoredServices().find(
      s => !s.da_xoa && s.ten_dich_vu.trim().toLowerCase() === (booking.service_summary || '').trim().toLowerCase()
    )

    const newGroup = {
      id: `grp-${Date.now()}`,
      nhan_vien_id: staffId,
      nhom_dich_vu_id: 'nhom-booking',
      ten_nhom: `KTV: ${staffName}`,
      isExpanded: true,
      items: [
        {
          id: `item-${Date.now()}`,
          dich_vu_id: matchedService?.id || 'dv-booking',
          ten_dich_vu: matchedService?.ten_dich_vu || booking.service_summary || 'Dịch vụ hẹn trước',
          gia_niem_yet: matchedService?.gia_niem_yet || 0,
          gia_thuc_thu: matchedService?.gia_niem_yet || 0,
          duration_minutes: matchedService?.thoi_luong_phut,
          so_luong: 1,
          added_at: new Date().toISOString(),
          is_done: false
        }
      ]
    }

    const newBill: BillData = {
      id: newBillId,
      customer_name: booking.name || 'Khách Đặt Hẹn',
      customer_phone: booking.phone || '',
      customer_deposit: 0,
      customer_vip_balance: 0,
      groups: [newGroup],
      discount_amount: 0,
      discount_type: 'VND',
      use_deposit: false,
      status: 'dang_thuc_hien',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      created_by: currentUser?.ho_ten || 'Lễ tân',
      note: `Khởi tạo từ lịch hẹn ${booking.booking_time}`
    }

    try {
      await saveStoredBills([newBill])
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Lưu hóa đơn thất bại', 'error')
      return
    }
    setBills([newBill, ...bills])

    if (booking.appointment_id) {
      await fetch('/api/appointments', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: booking.appointment_id, trang_thai: 'dang_phuc_vu' }),
      }).catch(() => undefined)
      void fetchAppointments()
    }

    showToast(`Đã khởi tạo bill ${newBillId} từ lịch hẹn thành công!`)
    router.push(`/bill?id=${newBillId}`)
  }

  const handleCardClick = (staff: StaffBookingState) => {
    if (staff.status === 'SERVING') {
      setActiveBillDetails(staff)
    } else if (isManager) {
      setSelectedStaff(staff)
      setSelectedBillId('')
      setSelectedGroupId('')
      setSelectedServiceIds([])
      setServiceSearchQuery('')

      // Nếu thợ có lịch hẹn sắp tới -> Tự động gợi ý nạp dịch vụ hẹn
      if (staff.upcoming_booking?.service_summary) {
        const found = services.find(
          s => !s.da_xoa && s.ten_dich_vu.toLowerCase() === (staff.upcoming_booking?.service_summary || '').toLowerCase()
        )
        if (found) {
          setSelectedServiceIds([found.id])
          if (found.nhom_dich_vu_id) setSelectedGroupId(found.nhom_dich_vu_id)
        }
      } else if (serviceGroups.length > 0) {
        setSelectedGroupId(serviceGroups[0].id)
      }

      setShowAssignModal(true)
    }
  }

  const handleAssignStaff = async () => {
    if (!selectedStaff || !selectedBillId) return
    const targetBill = bills.find(b => b.id === selectedBillId)
    if (!targetBill) return

    const shortName = selectedStaff.staff_name.split(' ').slice(-1)[0]
    const matchedGroup = serviceGroups.find(g => g.id === selectedGroupId)
    const groupName = matchedGroup ? matchedGroup.ten_nhom : `KTV: ${shortName}`

    // Lấy các dịch vụ đã chọn
    const selectedServicesList = services.filter(s => selectedServiceIds.includes(s.id))
    const nowTimeStr = new Date().toISOString()
    const newItems = selectedServicesList.map((svc, idx) => ({
      id: `item-${Date.now()}-${idx}`,
      dich_vu_id: svc.id,
      ten_dich_vu: svc.ten_dich_vu,
      gia_niem_yet: svc.gia_niem_yet,
      gia_thuc_thu: svc.gia_niem_yet,
      duration_minutes: svc.thoi_luong_phut || 30,
      so_luong: 1,
      added_at: nowTimeStr,
      is_done: false,
    }))

    const updatedGroups = [...targetBill.groups]
    const existingGroupIdx = updatedGroups.findIndex(g => g.nhan_vien_id === selectedStaff.id)

    if (updatedGroups.length === 1 && (!updatedGroups[0].items || updatedGroups[0].items.length === 0)) {
      // Nhóm duy nhất đang rỗng -> Cập nhật thợ mới trực tiếp cho nhóm này
      updatedGroups[0] = {
        ...updatedGroups[0],
        nhan_vien_id: selectedStaff.id,
        nhom_dich_vu_id: selectedGroupId || updatedGroups[0].nhom_dich_vu_id || 'nhom-booking',
        ten_nhom: groupName,
        items: newItems,
      }
    } else if (existingGroupIdx >= 0) {
      // Đã có nhóm của thợ này trong bill -> Thêm các dịch vụ mới vào nhóm đó
      const existingGroup = updatedGroups[existingGroupIdx]
      updatedGroups[existingGroupIdx] = {
        ...existingGroup,
        items: [...existingGroup.items, ...newItems],
      }
    } else {
      // Chưa có nhóm -> Khởi tạo nhóm mới cho thợ
      const newGroup = {
        id: `grp-${Date.now()}`,
        nhan_vien_id: selectedStaff.id,
        nhom_dich_vu_id: selectedGroupId || 'nhom-booking',
        ten_nhom: groupName,
        isExpanded: true,
        items: newItems,
      }
      updatedGroups.push(newGroup)
    }

    const updatedBills = bills.map(b => {
      if (b.id === selectedBillId) {
        return {
          ...b,
          groups: updatedGroups,
          updated_at: new Date().toISOString(),
        }
      }
      return b
    })

    try {
      await saveStoredBills(updatedBills)
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Lưu hóa đơn thất bại', 'error')
      return
    }
    setBills(updatedBills)

    // Bắn thông báo realtime cho thợ
    const serviceNames = selectedServicesList.map(s => s.ten_dich_vu).join(', ')
    addNotification({
      nhan_vien_id: selectedStaff.id,
      type: 'ASSIGNED_TO_BILL',
      bill_id: targetBill.id,
      customer_name: targetBill.customer_name || 'Khách Vãng Lai',
      message: `Bạn vừa được gắn vào bill ${targetBill.id} — khách ${targetBill.customer_name || 'Khách Vãng Lai'}${serviceNames ? ` (${serviceNames})` : ''}`,
    })

    if (selectedStaff.upcoming_booking?.appointment_id) {
      fetch('/api/appointments', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: selectedStaff.upcoming_booking.appointment_id, trang_thai: 'dang_phuc_vu' }),
      }).then(() => void fetchAppointments()).catch(() => undefined)
    }

    showToast(`Đã gắn ${selectedStaff.staff_name} vào bill ${targetBill.id} thành công!`)
    setShowAssignModal(false)
    setSelectedStaff(null)
    setSelectedBillId('')
    setSelectedServiceIds([])
  }

  const handleQuickCreateBillForAssign = async () => {
    if (!selectedStaff) return
    const newBillId = generateBillId()
    const shortName = selectedStaff.staff_name.split(' ').slice(-1)[0]
    const matchedGroup = serviceGroups.find(g => g.id === selectedGroupId)
    const groupName = matchedGroup ? matchedGroup.ten_nhom : `KTV: ${shortName}`

    const selectedServicesList = services.filter(s => selectedServiceIds.includes(s.id))
    const nowTimeStr = new Date().toISOString()
    const newItems = selectedServicesList.map((svc, idx) => ({
      id: `item-${Date.now()}-${idx}`,
      dich_vu_id: svc.id,
      ten_dich_vu: svc.ten_dich_vu,
      gia_niem_yet: svc.gia_niem_yet,
      gia_thuc_thu: svc.gia_niem_yet,
      duration_minutes: svc.thoi_luong_phut || 30,
      so_luong: 1,
      added_at: nowTimeStr,
      is_done: false,
    }))

    const newGroup = {
      id: `grp-${Date.now()}`,
      nhan_vien_id: selectedStaff.id,
      nhom_dich_vu_id: selectedGroupId || 'nhom-booking',
      ten_nhom: groupName,
      isExpanded: true,
      items: newItems,
    }

    const newBill: BillData = {
      id: newBillId,
      customer_name: selectedStaff.upcoming_booking?.name || 'Khách Ghé Salon',
      customer_phone: selectedStaff.upcoming_booking?.phone || '',
      customer_deposit: 0,
      customer_vip_balance: 0,
      groups: [newGroup],
      discount_amount: 0,
      discount_type: 'VND',
      use_deposit: false,
      status: 'dang_thuc_hien',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      created_by: currentUser?.ho_ten || 'Lễ tân',
      note: `Khởi tạo nhanh từ sơ đồ ghế cho ${selectedStaff.staff_name}`,
    }

    try {
      await saveStoredBills([newBill])
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Tạo hóa đơn thất bại', 'error')
      return
    }
    setBills([newBill, ...bills])

    if (selectedStaff.upcoming_booking?.appointment_id) {
      fetch('/api/appointments', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: selectedStaff.upcoming_booking.appointment_id, trang_thai: 'dang_phuc_vu' }),
      }).then(() => void fetchAppointments()).catch(() => undefined)
    }

    addNotification({
      nhan_vien_id: selectedStaff.id,
      type: 'ASSIGNED_TO_BILL',
      bill_id: newBillId,
      customer_name: newBill.customer_name,
      message: `Bạn vừa được khởi tạo bill mới ${newBillId} — khách ${newBill.customer_name}`,
    })

    showToast(`Đã tạo nhanh bill ${newBillId} cho ${selectedStaff.staff_name}!`)
    setShowAssignModal(false)
    setSelectedStaff(null)
    setSelectedBillId('')
    setSelectedServiceIds([])
  }

  const activeBills = bills.filter(b => !b.is_deleted && (b.status === 'dang_thuc_hien' || b.status === 'cho_thanh_toan'))

  const staffStates: StaffBookingState[] = staffList.map((st, idx) => {
    const servingBill = activeBills.find(b =>
      b.groups.some(g => g.nhan_vien_id === st.id && (g.items.length === 0 || g.items.some(item => !item.is_done)))
    )

    const stations = ['Bàn Nail 01', 'Bàn Nail 02', 'Ghế Mi 01', 'Phòng Spa 01', 'Phòng Spa 02', 'Bàn Nail 03']
    const station = stations[idx % stations.length]
    const avatar = 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300'

    if (servingBill) {
      const group = servingBill.groups.find(g => g.nhan_vien_id === st.id)!
      const services = group.items.map(item => ({
        name: item.ten_dich_vu,
        duration: item.duration_minutes || 30,
        price: item.gia_thuc_thu
      }))
      const totalGroupBill = group.items.reduce((sum, item) => sum + item.gia_thuc_thu * item.so_luong, 0)

      return {
        id: st.id,
        staff_name: st.ho_ten,
        staff_role: st.bac_tho,
        avatar_color: avatar,
        station_name: station,
        status: 'SERVING' as const,
        current_customer: {
          name: servingBill.customer_name || 'Khách Vãng Lai',
          phone: servingBill.customer_phone || 'N/A',
          start_time: servingBill.created_at || '12:00',
          estimated_end: servingBill.estimated_end_time || 'Đang thực hiện',
          bill_id: servingBill.id,
          services: services,
          total_bill: totalGroupBill,
          comm_earned: Math.round(totalGroupBill * 0.1),
        },
        upcoming_booking: localBookings[st.id] || undefined
      }
    }

    const upcoming = localBookings[st.id]
    return {
      id: st.id,
      staff_name: st.ho_ten,
      staff_role: st.bac_tho,
      avatar_color: avatar,
      station_name: station,
      status: upcoming ? ('BOOKED_UPCOMING' as const) : ('AVAILABLE' as const),
      upcoming_booking: upcoming
    }
  })

  const activeServingCount = staffStates.filter((s) => s.status === 'SERVING').length
  const upcomingBookingsCount = staffStates.filter((s) => s.upcoming_booking).length
  const availableCount = staffStates.filter((s) => s.status === 'AVAILABLE').length
  const totalStations = staffStates.length

  const filteredStaffStates = staffStates.filter(st => {
    if (filterStatus === 'SERVING') return st.status === 'SERVING'
    if (filterStatus === 'BOOKED') return st.status === 'BOOKED_UPCOMING'
    if (filterStatus === 'AVAILABLE') return st.status === 'AVAILABLE'
    return true
  })

  return (
    <div className="space-y-3.5">
      {/* Header Standard Banner */}
      <div className="ts-card p-0 overflow-hidden">
        <div className="ts-page-header">
          <div>
            <div className="ts-page-header__eyebrow">
              <CalendarDays />
              <span>THS-015 • SƠ ĐỒ LỊCH HẸN & ĐẶT GHẾ</span>
            </div>
            <h1 className="ts-page-header__title">Sơ Đồ Ghế & Lịch Booking Salon</h1>
            <p className="ts-page-header__meta">
              Quản lý trạng thái ghế thực tế (Real-time), phân công thợ phục vụ và sắp lịch hẹn
            </p>
          </div>

          <div className="ts-page-header__actions">
            <button
              onClick={() => setShowAddBookingModal(true)}
              className="ts-btn ts-btn--primary ts-btn--lg"
            >
              <Plus />
              <span>Đặt Lịch Booking Mới</span>
            </button>
          </div>
        </div>
      </div>

      {/* Summary KPI Strip (4 Cards - Minimal Clean Palette) */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 sm:gap-3.5">
        {/* Card 1: Booking */}
        <div className="ts-card ts-stat">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-muted">Lịch Booking</span>
            <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400">
              <Calendar className="w-4 h-4" />
            </div>
          </div>
          <div>
            <p className="text-xl sm:text-2xl font-black text-slate-900 dark:text-slate-100 font-mono tracking-tight">
              {upcomingBookingsCount} lịch
            </p>
            <span className="text-[11px] text-muted font-medium">Hôm nay</span>
          </div>
        </div>

        {/* Card 2: Đang phục vụ */}
        <div className="ts-card ts-stat">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-muted">Đang Phục Vụ</span>
            <div className="p-2 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
              <UserCheck className="w-4 h-4" />
            </div>
          </div>
          <div>
            <p className="text-xl sm:text-2xl font-black text-blue-600 dark:text-blue-400 font-mono tracking-tight">
              {activeServingCount} thợ
            </p>
            <span className="text-[11px] text-muted font-medium">Đang làm dịch vụ</span>
          </div>
        </div>

        {/* Card 3: Ghế Trống */}
        <div className="ts-card ts-stat">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-muted">Ghế Trống</span>
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <Sparkles className="w-4 h-4" />
            </div>
          </div>
          <div>
            <p className="text-xl sm:text-2xl font-black text-emerald-600 dark:text-emerald-400 font-mono tracking-tight">
              {availableCount} ghế
            </p>
            <span className="text-[11px] text-muted font-medium">Sẵn sàng nhận khách</span>
          </div>
        </div>

        {/* Card 4: Tổng Trạm Làm */}
        <div className="ts-card ts-stat">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-muted">Tổng Trạm Làm</span>
            <div className="p-2 rounded-xl bg-slate-500/10 text-slate-700 dark:text-slate-300">
              <User className="w-4 h-4" />
            </div>
          </div>
          <div>
            <p className="text-xl sm:text-2xl font-black text-slate-900 dark:text-slate-100 font-mono tracking-tight">
              {totalStations} trạm
            </p>
            <span className="text-[11px] text-muted font-medium">Quy mô tiệm</span>
          </div>
        </div>
      </div>

      {/* Filter Tabs & Station Grid Header */}
      <div className="ts-card p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-line">
          <div className="flex items-center space-x-2">
            <Clock className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <h3 className="text-sm font-extrabold text-foreground">
              Bản Đồ Ghế & Kỹ Thuật Viên Phục Vụ
            </h3>
          </div>

          {/* Filter Status Tabs */}
          <div className="flex items-center space-x-1.5 bg-page p-1 rounded-xl border border-line overflow-x-auto">
            <button
              onClick={() => setFilterStatus('ALL')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                filterStatus === 'ALL'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-muted hover:text-foreground'
              }`}
            >
              Tất Cả ({totalStations})
            </button>
            <button
              onClick={() => setFilterStatus('SERVING')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                filterStatus === 'SERVING'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-muted hover:text-foreground'
              }`}
            >
              Đang Phục Vụ ({activeServingCount})
            </button>
            <button
              onClick={() => setFilterStatus('BOOKED')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                filterStatus === 'BOOKED'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-muted hover:text-foreground'
              }`}
            >
              Sắp Có Hẹn ({upcomingBookingsCount})
            </button>
            <button
              onClick={() => setFilterStatus('AVAILABLE')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                filterStatus === 'AVAILABLE'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-muted hover:text-foreground'
              }`}
            >
              Ghế Trống ({availableCount})
            </button>
          </div>
        </div>

        {/* Stations Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
          {filteredStaffStates.length === 0 ? (
            <div className="col-span-full py-12 text-center text-xs text-muted italic">
              Không tìm thấy ghế nào theo bộ lọc này.
            </div>
          ) : (
            filteredStaffStates.map((staff) => {
              const isHovered = hoveredStaffId === staff.id
              const isServing = staff.status === 'SERVING'
              const isBooked = staff.status === 'BOOKED_UPCOMING'

              return (
                <div
                  key={staff.id}
                  onMouseEnter={() => setHoveredStaffId(staff.id)}
                  onMouseLeave={() => setHoveredStaffId(null)}
                  onClick={() => handleCardClick(staff)}
                  className="bg-page hover:bg-surface border border-line rounded-2xl p-4 space-y-3.5 transition-all shadow-xs hover:shadow-md cursor-pointer relative"
                >
                  {/* Station Badge Header */}
                  <div className="flex items-center justify-between pb-3 border-b border-line">
                    <span className="text-xs font-mono font-bold text-foreground bg-surface px-2.5 py-1 rounded-lg border border-line">
                      {staff.station_name}
                    </span>
                    {isServing && (
                      <span className="inline-flex items-center space-x-1 text-[11px] font-extrabold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40 px-2.5 py-0.5 rounded-full border border-blue-200 dark:border-blue-800">
                        <span className="w-1.5 h-1.5 rounded-full bg-blue-600 dark:bg-blue-400 animate-ping"></span>
                        <span>ĐANG LÀM KHÁCH</span>
                      </span>
                    )}
                    {isBooked && (
                      <span className="text-[11px] font-extrabold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 rounded-full border border-slate-200 dark:border-slate-700">
                        SẮP CÓ HẸN
                      </span>
                    )}
                    {staff.status === 'AVAILABLE' && (
                      <span className="text-[11px] font-extrabold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
                        GHẾ TRỐNG
                      </span>
                    )}
                  </div>

                  {/* Staff Info */}
                  <div className="flex items-center space-x-3">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center font-extrabold text-sm ${staff.avatar_color} border border-line`}
                    >
                      {staff.staff_name.charAt(0)}
                    </div>
                    <div>
                      <h4 className="text-sm font-extrabold text-foreground">{staff.staff_name}</h4>
                      <span className="text-xs text-muted font-medium">{staff.staff_role}</span>
                    </div>
                  </div>

                  {/* Current Active Serving Customer */}
                  {isServing && staff.current_customer && (
                    <div className="bg-surface p-3 rounded-xl border border-line space-y-2 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-foreground flex items-center space-x-1 min-w-0">
                          <User className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                          <span className="truncate">{staff.current_customer.name}</span>
                        </span>
                        <span className="font-mono text-blue-600 dark:text-blue-400 font-extrabold text-xs shrink-0">
                          {formatShortTime(staff.current_customer.start_time)}
                        </span>
                      </div>

                      <p className="text-xs text-muted line-clamp-1 font-medium">
                        {staff.current_customer.services.length > 0 ? (
                          <>💅 {staff.current_customer.services.map((s) => s.name).join(' + ')}</>
                        ) : (
                          <span className="italic text-muted">Chưa chọn dịch vụ</span>
                        )}
                      </p>

                      <div className="flex items-center justify-between text-[11px] pt-1.5 border-t border-line text-muted font-medium">
                        <span>Dự kiến xong:</span>
                        <strong className="text-blue-600 dark:text-blue-400 font-bold">{staff.current_customer.estimated_end}</strong>
                      </div>
                    </div>
                  )}

                  {/* Upcoming Booking Info */}
                  {staff.upcoming_booking && (
                    <div className="bg-slate-50 dark:bg-slate-900/60 p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
                      <div className="flex items-center justify-between text-foreground font-bold">
                        <span>📅 Booking {staff.upcoming_booking.booking_time}</span>
                      </div>
                      <p className="text-xs text-muted">
                        Khách: <strong className="text-foreground">{staff.upcoming_booking.name}</strong> ({staff.upcoming_booking.service_summary})
                      </p>
                      {isManager && (
                        <div className="flex space-x-2 pt-1">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedStaff(staff);
                              setSelectedBillId('');
                              setShowAssignModal(true);
                            }}
                            className="flex-1 py-1.5 bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-foreground rounded-lg text-xs font-bold transition-all cursor-pointer"
                          >
                            Gắn Bill
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleCreateBillFromAppointment(staff.id, staff.upcoming_booking);
                            }}
                            className="flex-1 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition-all cursor-pointer shadow-xs"
                          >
                            Tạo Bill
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Available Status */}
                  {staff.status === 'AVAILABLE' && (
                    <div className="p-3 bg-emerald-50/20 dark:bg-emerald-950/20 rounded-xl border border-emerald-100 dark:border-emerald-900/40 text-center space-y-2">
                      <CheckCircle2 className="w-5 h-5 text-emerald-500 mx-auto" />
                      <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 block">Sẵn sàng phục vụ</span>
                      {isManager && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedStaff(staff);
                            setSelectedBillId('');
                            setShowAssignModal(true);
                          }}
                          className="w-full py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition-all cursor-pointer shadow-xs"
                        >
                          Gắn vào Bill
                        </button>
                      )}
                    </div>
                  )}

                  {/* HOVER TOOLTIP CARD */}
                  {isHovered && staff.current_customer && (
                    <div className="absolute z-50 bottom-full left-0 mb-2 w-72 bg-slate-900 text-white p-4 rounded-2xl shadow-2xl border border-slate-700 space-y-3 pointer-events-none animate-in fade-in zoom-in-95 duration-150">
                      <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                        <span className="text-xs font-bold text-blue-400 font-mono">
                          {staff.current_customer.bill_id} • Đơn Đang Làm
                        </span>
                        <span className="text-[11px] bg-slate-800 text-slate-300 px-2 py-0.5 rounded font-bold">
                          KTV: {staff.staff_name}
                        </span>
                      </div>

                      <div className="space-y-1 text-xs">
                        <div className="flex justify-between text-slate-300">
                          <span>Khách hàng:</span>
                          <strong className="text-white">{staff.current_customer.name}</strong>
                        </div>
                        <div className="flex justify-between text-slate-400 text-xs">
                          <span>SĐT liên hệ:</span>
                          <span className="font-mono">{staff.current_customer.phone}</span>
                        </div>
                      </div>

                      <div className="space-y-1.5 pt-2 border-t border-slate-800">
                        <span className="text-[10px] text-slate-400 font-bold block uppercase tracking-wider">
                          Dịch vụ đang thực hiện:
                        </span>
                        {staff.current_customer.services.length === 0 ? (
                          <div className="italic text-slate-400 py-1">Chưa chọn dịch vụ</div>
                        ) : (
                          staff.current_customer.services.map((svc, sIdx) => (
                            <div key={sIdx} className="flex justify-between text-xs text-slate-200">
                              <span>• {svc.name} ({svc.duration} p)</span>
                              <span className="font-mono text-emerald-400 font-bold">
                                {svc.price.toLocaleString()} đ
                              </span>
                            </div>
                          ))
                        )}
                      </div>

                      {staff.current_customer.services.length > 0 && (
                        <div className="pt-2 border-t border-slate-800 flex justify-between items-center text-xs">
                          <span className="text-slate-400">Tổng bill tạm tính:</span>
                          <span className="font-mono text-blue-400 font-black text-sm">
                            {staff.current_customer.total_bill.toLocaleString()} đ
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )
            })
          )}
        </div>
      </div>

      {/* Modal Add Booking */}
      {showAddBookingModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-surface border border-line rounded-2xl shadow-2xl p-6 max-w-md w-full space-y-4 text-foreground">
            <div className="flex items-center justify-between border-b border-line pb-4">
              <h3 className="text-base font-extrabold text-foreground flex items-center space-x-2">
                <Calendar className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                <span>Đặt Lịch Booking Mới</span>
              </h3>
              <button onClick={() => setShowAddBookingModal(false)} className="text-xs text-muted hover:text-foreground cursor-pointer font-bold">
                [Đóng]
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="text-foreground font-bold block mb-1">Tên Khách Hàng</label>
                <input
                  type="text"
                  placeholder="Ví dụ: Chị Hoàng Anh"
                  value={custName}
                  onChange={(e) => setCustName(e.target.value)}
                  className="w-full bg-page border border-line rounded-xl px-3.5 py-2 text-foreground focus:outline-none focus:border-blue-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-foreground font-bold block mb-1">Số Điện Thoại SĐT</label>
                  <input
                    type="text"
                    placeholder="0912***"
                    value={custPhone}
                    onChange={(e) => setCustPhone(e.target.value)}
                    className="w-full bg-page border border-line rounded-xl px-3.5 py-2 text-foreground focus:outline-none focus:border-blue-600 font-mono"
                  />
                </div>
                <div>
                  <label className="text-foreground font-bold block mb-1">Giờ Hẹn Booking</label>
                  <input
                    type="time"
                    value={bookingTime}
                    onChange={(e) => setBookingTime(e.target.value)}
                    className="w-full bg-page border border-line rounded-xl px-3.5 py-2 text-foreground focus:outline-none focus:border-blue-600 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="text-foreground font-bold block mb-1">Chọn Nhân viên Phục Vụ (Xếp Ghế)</label>
                <select
                  aria-label="Chọn Nhân viên phục vụ lịch booking"
                  value={selectedStaffId}
                  onChange={(e) => setSelectedStaffId(e.target.value)}
                  className="w-full bg-page border border-line rounded-xl px-3.5 py-2 text-foreground focus:outline-none focus:border-blue-600"
                >
                  {staffStates.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.staff_name} ({st.station_name}) - {st.status === 'AVAILABLE' ? 'Ghế trống' : 'Đang làm'}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-foreground font-bold block mb-1">Dịch Vụ Booking Dự Kiến</label>
                <input
                  type="text"
                  value={serviceName}
                  onChange={(e) => setServiceName(e.target.value)}
                  placeholder="Nail Gel / Nối mi..."
                  className="w-full bg-page border border-line rounded-xl px-3.5 py-2 text-foreground focus:outline-none focus:border-blue-600"
                />
              </div>
            </div>

            <div className="flex justify-end space-x-2 pt-3 border-t border-line">
              <button onClick={() => setShowAddBookingModal(false)} className="px-4 py-2 text-xs font-bold text-muted hover:text-foreground cursor-pointer">
                Hủy
              </button>
              <button onClick={handleCreateBooking} className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl cursor-pointer shadow-sm transition-all">
                Xác Nhận Đặt Lịch
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Gắn Nhân Viên Vào Bill (Quy Trình 3 Bước Chuẩn Luxury Spa) */}
      {showAssignModal && selectedStaff && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-surface border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-4 sm:p-6 max-w-xl w-full max-h-[90vh] flex flex-col space-y-4 text-foreground">
            
            {/* Header Modal */}
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div className="flex items-center space-x-2.5">
                <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold">
                  <Receipt className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold text-foreground flex items-center gap-1.5">
                    <span>Phân Bổ Thợ Vào Hóa Đơn</span>
                  </h3>
                  <p className="text-[11px] text-muted">
                    Kỹ thuật viên: <strong className="text-foreground">{selectedStaff.staff_name}</strong> ({selectedStaff.staff_role})
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setShowAssignModal(false)
                  setSelectedStaff(null)
                  setSelectedBillId('')
                  setSelectedServiceIds([])
                }}
                className="p-1.5 text-muted hover:text-foreground rounded-lg cursor-pointer transition-colors"
                title="Đóng modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Banner Lịch Hẹn Sắp Tới (Nếu có) */}
            {selectedStaff.upcoming_booking && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-bold text-amber-900 dark:text-amber-200 flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                    <span>Lịch hẹn: {selectedStaff.upcoming_booking.name} ({selectedStaff.upcoming_booking.booking_time})</span>
                  </p>
                  <p className="text-[11px] text-amber-700 dark:text-amber-400 truncate">
                    Dịch vụ hẹn: <span className="font-semibold">{selectedStaff.upcoming_booking.service_summary || 'Chưa chọn'}</span>
                  </p>
                </div>
                {selectedStaff.upcoming_booking.service_summary && (
                  <button
                    type="button"
                    onClick={() => {
                      const matched = services.find(
                        s => s.ten_dich_vu.toLowerCase() === (selectedStaff.upcoming_booking?.service_summary || '').toLowerCase()
                      )
                      if (matched) {
                        if (!selectedServiceIds.includes(matched.id)) {
                          setSelectedServiceIds(prev => [...prev, matched.id])
                        }
                        if (matched.nhom_dich_vu_id) setSelectedGroupId(matched.nhom_dich_vu_id)
                        showToast(`Đã chọn nhanh: ${matched.ten_dich_vu}`)
                      } else {
                        showToast('Không tìm thấy dịch vụ tương ứng chính xác trong danh mục', 'info')
                      }
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px] shrink-0 cursor-pointer shadow-2xs transition-colors"
                  >
                    ⚡ Nạp DV hẹn
                  </button>
                )}
              </div>
            )}

            {/* Nội dung cuộn chính */}
            <div className="flex-1 overflow-y-auto space-y-4 pr-1 text-xs">
              
              {/* BƯỚC 1: CHỌN HÓA ĐƠN HOẶC TẠO NHANH */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-foreground text-xs uppercase tracking-wider flex items-center gap-1.5">
                    <span className="w-4 h-4 rounded-full bg-blue-600 text-white inline-flex items-center justify-center text-[10px]">1</span>
                    <span>Chọn Hóa Đơn Đang Thực Hiện</span>
                  </span>
                  <button
                    type="button"
                    onClick={handleQuickCreateBillForAssign}
                    className="px-2 py-1 text-[11px] font-bold rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/40 border border-blue-200 dark:border-blue-800 cursor-pointer flex items-center gap-1 transition-colors"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Tạo bill mới nhanh</span>
                  </button>
                </div>

                <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
                  {bills.filter(b => !b.is_deleted && b.status === 'dang_thuc_hien').length === 0 ? (
                    <div className="text-center py-4 bg-page rounded-xl border border-line text-muted italic">
                      Chưa có hóa đơn nào đang thực hiện. Hãy bấm &quot;Tạo bill mới nhanh&quot; ở trên!
                    </div>
                  ) : (
                    bills
                      .filter(b => !b.is_deleted && b.status === 'dang_thuc_hien')
                      .map((bill) => {
                        const isAlreadyInBill = bill.groups.some(g => g.nhan_vien_id === selectedStaff.id)
                        const staffCount = bill.groups.length

                        return (
                          <div
                            key={bill.id}
                            onClick={() => setSelectedBillId(bill.id)}
                            className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all flex flex-col space-y-1 ${
                              selectedBillId === bill.id
                                ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-600 ring-1 ring-blue-600'
                                : 'bg-page border-line hover:border-slate-400 dark:hover:border-slate-700'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-mono font-bold text-xs text-blue-600 dark:text-blue-400">
                                {bill.id}
                              </span>
                              <div className="flex items-center space-x-1.5">
                                {isAlreadyInBill && (
                                  <span className="text-[10px] font-bold text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 px-1.5 py-0.5 rounded border border-amber-200 dark:border-amber-800">
                                    Đã có trong bill
                                  </span>
                                )}
                                <span className="text-[10px] font-medium text-muted bg-surface px-1.5 py-0.5 rounded border border-line">
                                  {staffCount} thợ
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-foreground truncate">
                                Khách: {bill.customer_name || 'Khách Vãng Lai'}
                              </span>
                              <span className="text-[10px] font-mono text-muted">
                                {formatShortTime(bill.created_at)}
                              </span>
                            </div>
                          </div>
                        )
                      })
                  )}
                </div>
              </div>

              {/* BƯỚC 2: CHỌN NHÓM DỊCH VỤ */}
              <div className="space-y-1.5 pt-2 border-t border-line">
                <span className="font-bold text-foreground text-xs uppercase tracking-wider flex items-center gap-1.5">
                  <span className="w-4 h-4 rounded-full bg-blue-600 text-white inline-flex items-center justify-center text-[10px]">2</span>
                  <span>Chọn Nhóm Dịch Vụ Phụ Trách</span>
                </span>

                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedGroupId('')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer border transition-colors ${
                      selectedGroupId === ''
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-page text-muted border-line hover:text-foreground'
                    }`}
                  >
                    Tất cả nhóm
                  </button>
                  {serviceGroups.map(grp => (
                    <button
                      key={grp.id}
                      type="button"
                      onClick={() => setSelectedGroupId(grp.id)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer border transition-colors ${
                        selectedGroupId === grp.id
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-page text-muted border-line hover:text-foreground'
                      }`}
                    >
                      {grp.ten_nhom}
                    </button>
                  ))}
                </div>
              </div>

              {/* BƯỚC 3: CHỌN DỊCH VỤ CỤ THỂ */}
              <div className="space-y-2 pt-2 border-t border-line">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-foreground text-xs uppercase tracking-wider flex items-center gap-1.5">
                    <span className="w-4 h-4 rounded-full bg-blue-600 text-white inline-flex items-center justify-center text-[10px]">3</span>
                    <span>Chọn Dịch Vụ Cụ Thể ({selectedServiceIds.length} đã chọn)</span>
                  </span>
                  {selectedServiceIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedServiceIds([])}
                      className="text-[11px] text-rose-500 hover:text-rose-600 font-semibold cursor-pointer"
                    >
                      Bỏ chọn tất cả
                    </button>
                  )}
                </div>

                {/* Search Dịch Vụ */}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={serviceSearchQuery}
                    onChange={(e) => setServiceSearchQuery(e.target.value)}
                    placeholder="Tìm nhanh dịch vụ theo tên..."
                    className="w-full pl-8 pr-3 py-1.5 bg-page border border-line rounded-lg text-xs text-foreground focus:outline-none focus:border-blue-500"
                  />
                </div>

                {/* Danh sách Dịch Vụ - Hiển thị toàn bộ, không lọc theo nhóm dịch vụ */}
                <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
                  {services
                    .filter(s => {
                      if (s.da_xoa) return false
                      if (serviceSearchQuery.trim()) {
                        return s.ten_dich_vu.toLowerCase().includes(serviceSearchQuery.toLowerCase())
                      }
                      return true
                    })
                    .map((svc) => {
                      const isSelected = selectedServiceIds.includes(svc.id)
                      return (
                        <div
                          key={svc.id}
                          onClick={() => {
                            if (isSelected) {
                              setSelectedServiceIds(prev => prev.filter(id => id !== svc.id))
                            } else {
                              setSelectedServiceIds(prev => [...prev, svc.id])
                            }
                          }}
                          className={`p-2 rounded-lg border text-xs flex items-center justify-between cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-500 font-semibold text-blue-900 dark:text-blue-200'
                              : 'bg-page border-line hover:border-slate-400 dark:hover:border-slate-700 text-foreground'
                          }`}
                        >
                          <div className="flex items-center space-x-2 min-w-0">
                            {isSelected ? (
                              <CheckSquare className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                            ) : (
                              <Square className="w-4 h-4 text-muted shrink-0" />
                            )}
                            <span className="truncate">{svc.ten_dich_vu}</span>
                            {svc.thoi_luong_phut && (
                              <span className="text-[10px] text-muted shrink-0 font-normal">
                                ({svc.thoi_luong_phut}p)
                              </span>
                            )}
                          </div>
                          <span className="font-mono font-bold text-blue-600 dark:text-blue-400 shrink-0 ml-2">
                            {svc.gia_niem_yet.toLocaleString()} đ
                          </span>
                        </div>
                      )
                    })}
                </div>
              </div>

            </div>

            {/* Cụm Nút Hành Động Footer */}
            <div className="flex items-center justify-between pt-3 border-t border-line">
              <span className="text-[11px] text-muted">
                {selectedBillId ? (
                  <span>Gán vào: <strong className="text-blue-600 dark:text-blue-400">{selectedBillId}</strong></span>
                ) : (
                  <span className="italic text-amber-600 dark:text-amber-400">Chưa chọn hóa đơn</span>
                )}
              </span>

              <div className="flex space-x-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowAssignModal(false)
                    setSelectedStaff(null)
                    setSelectedBillId('')
                    setSelectedServiceIds([])
                  }}
                  className="px-4 py-2 text-xs font-bold text-muted hover:text-foreground cursor-pointer rounded-xl transition-colors"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  disabled={!selectedBillId}
                  onClick={handleAssignStaff}
                  className={`px-5 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer shadow-sm ${
                    selectedBillId
                      ? 'bg-blue-600 hover:bg-blue-700 text-white'
                      : 'bg-slate-200 dark:bg-slate-800 text-muted cursor-not-allowed'
                  }`}
                >
                  Xác Nhận Gắn {selectedServiceIds.length > 0 ? `(${selectedServiceIds.length} DV)` : ''}
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* Modal Chi Tiết Đơn Đang Làm */}
      {activeBillDetails && activeBillDetails.current_customer && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="p-6 bg-surface border border-line rounded-2xl max-w-md w-full space-y-4 text-foreground">
            <div className="flex items-center justify-between border-b border-line pb-4">
              <h3 className="text-base font-extrabold text-foreground flex items-center space-x-2">
                <Receipt className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                <span>Chi Tiết Phân Công: {activeBillDetails.staff_name}</span>
              </h3>
              <button
                onClick={() => setActiveBillDetails(null)}
                className="text-xs text-muted hover:text-foreground cursor-pointer font-bold"
              >
                [Đóng]
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="bg-page p-4 rounded-xl border border-line space-y-2">
                <div className="flex justify-between">
                  <span className="text-muted">Mã hóa đơn:</span>
                  <strong className="font-mono text-blue-600 dark:text-blue-400">{activeBillDetails.current_customer.bill_id}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted">Khách hàng:</span>
                  <strong className="text-foreground">{activeBillDetails.current_customer.name}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted">Số điện thoại:</span>
                  <span className="font-mono text-foreground">{activeBillDetails.current_customer.phone}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted">Bắt đầu lúc:</span>
                  <span className="font-mono text-foreground">{formatShortTime(activeBillDetails.current_customer.start_time)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted">Dự kiến hoàn thành:</span>
                  <strong className="text-blue-600 dark:text-blue-400">{activeBillDetails.current_customer.estimated_end}</strong>
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="font-bold text-foreground block uppercase tracking-wider text-[10px]">
                  Dịch vụ đang thực hiện:
                </span>
                {activeBillDetails.current_customer.services.length === 0 ? (
                  <div className="italic text-muted py-2 text-center bg-page border border-line rounded-lg">
                    Chưa phân bổ dịch vụ cụ thể
                  </div>
                ) : (
                  <div className="space-y-1 max-h-40 overflow-y-auto pr-1">
                    {activeBillDetails.current_customer.services.map((svc, idx) => (
                      <div key={idx} className="flex justify-between items-center bg-page p-2 rounded-lg border border-line">
                        <span>• {svc.name} ({svc.duration} p)</span>
                        <span className="font-mono font-bold text-blue-600 dark:text-blue-400">{svc.price.toLocaleString()} đ</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {activeBillDetails.current_customer.services.length > 0 && (
                <div className="pt-2 border-t border-line flex justify-between items-center">
                  <span className="text-muted font-medium">Tổng tiền nhóm:</span>
                  <span className="font-mono text-blue-600 dark:text-blue-400 font-black text-sm">
                    {activeBillDetails.current_customer.total_bill.toLocaleString()} đ
                  </span>
                </div>
              )}
            </div>

            <div className="flex justify-end space-x-2 pt-4 border-t border-line">
              <button
                onClick={() => setActiveBillDetails(null)}
                className="px-4 py-2 text-xs font-bold text-muted hover:text-foreground cursor-pointer"
              >
                Hủy
              </button>
              {isManager && (
                <button
                  onClick={() => {
                    router.push(`/bill?id=${activeBillDetails.current_customer?.bill_id}`)
                  }}
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl cursor-pointer shadow-sm transition-all"
                >
                  Chỉnh sửa hóa đơn
                </button>
              )}
            </div>
          </div>
        </div>
      )}

    </div>
  )
}
