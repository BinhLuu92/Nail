'use client'

import { useState, useEffect, useMemo } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  UserCheck,
  Clock,
  Sparkles,
  User,
  AlertCircle,
  FileText,
  CheckCircle2,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Copy,
  Plus,
  Send,
  Camera,
  X,
  ShieldCheck,
  CalendarDays,
  CheckCircle,
} from 'lucide-react'
import { CheckInModal } from '@/components/cham-cong/CheckInModal'
import {
  getStoredCleaningReports,
  saveStoredCleaningReports,
  getCurrentUser,
  ChamCong,
  BaoCaoVeSinh,
  LichCa,
  DonNghiPhep,
  addNotification,
  getStoredBills,
  BillData,
  loadCleaningReports,
  loadBills,
} from '@/lib/bill-store'
import {
  useAttendanceQuery,
  useLeaveRequestsQuery,
  useSaveAttendanceMutation,
  useSaveScheduleMutation,
  useScheduleQuery,
  useStaffQuery,
} from '@/hooks/use-queries'
import {
  WORK_SHIFT_CONFIG,
  getLocalDateString,
  type ScheduleShiftKey,
  type WorkShiftKey,
} from '@/lib/attendance-shifts'
import { useToast } from '@/components/ui/Toast'

const CLEANING_TASKS = [
  'Quét & lau sàn salon',
  'Lau bàn làm việc & gương',
  'Vệ sinh dụng cụ (kéo, nhíp, dũa)',
  'Đổ rác & thay khăn',
]

// THS-103 Helpers
function getLastBillTime(staffId: string, date: string, bills: BillData[]): string | null {
  const staffBills = bills.filter(b => {
    if (b.status !== 'da_thanh_toan' || b.is_deleted) return false
    const bDate = b.updated_at || b.created_at
    if (!bDate.startsWith(date)) return false
    return b.groups.some(g => g.nhan_vien_id === staffId)
  })

  if (staffBills.length === 0) return null
  staffBills.sort((a, b) => new Date(b.updated_at || b.created_at).getTime() - new Date(a.updated_at || a.created_at).getTime())
  return staffBills[0].updated_at || staffBills[0].created_at
}

function getCheckoutWarning(checkOutTime: string | undefined, lastBillTime: string | null) {
  if (!checkOutTime || !lastBillTime) return null

  const coTime = new Date(checkOutTime).getTime()
  const billTime = new Date(lastBillTime).getTime()
  const diffMinutes = (coTime - billTime) / (1000 * 60)

  if (diffMinutes < -30) {
    return {
      type: 'early' as const,
      message: `Check-out sớm hơn bill cuối ${Math.abs(Math.round(diffMinutes))} phút`
    }
  }

  if (diffMinutes > 120) {
    return {
      type: 'late' as const,
      message: `Check-out muộn hơn bill cuối ${Math.round(diffMinutes / 60)}h ${Math.round(diffMinutes % 60)}p`
    }
  }

  return { type: 'normal' as const, message: '' }
}

// Helper to get array of 7 dates (Mon -> Sun) for a given week offset
function getWeekDates(offsetWeeks: number = 0): { dayName: string; dateStr: string; label: string }[] {
  const curr = new Date()
  const first = curr.getDate() - curr.getDay() + 1 + offsetWeeks * 7 // Monday
  const days = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']

  return days.map((dayName, idx) => {
    const d = new Date(curr.getFullYear(), curr.getMonth(), first + idx)
    const dateStr = getLocalDateString(d)
    const label = `${dayName} ${d.getDate()}/${d.getMonth() + 1}`
    return { dayName, dateStr, label }
  })
}

export default function AttendancePage() {
  const queryClient = useQueryClient()
  const [currentUser, setCurrentUser] = useState<any>(null)
  const [isMounted, setIsMounted] = useState<boolean>(false)
  const { data: staffList = [] } = useStaffQuery()
  const { data: attendance = [] } = useAttendanceQuery()
  const { data: scheduleList = [] } = useScheduleQuery()
  const { data: leaveList = [] } = useLeaveRequestsQuery()
  const saveAttendanceMutation = useSaveAttendanceMutation()
  const saveScheduleMutation = useSaveScheduleMutation()
  const [cleaningReports, setCleaningReports] = useState<BaoCaoVeSinh[]>([])
  const [bills, setBills] = useState<BillData[]>([])

  // Main Tab State
  const [activeMainTab, setActiveMainTab] = useState<'daily' | 'schedule' | 'leave'>('daily')

  // Selection states
  const [selectedDate, setSelectedDate] = useState<string>('')

  // Cleaning checklist state
  const [cleaningChecks, setCleaningChecks] = useState<boolean[]>([false, false, false, false])
  const [cleaningNote, setCleaningNote] = useState<string>('')

  // THS-100 Schedule State
  const [weekOffset, setWeekOffset] = useState<number>(0)

  // THS-102 Leave Request State
  const [showLeaveModal, setShowLeaveModal] = useState<boolean>(false)
  const [leaveType, setLeaveType] = useState<'nghi_phep' | 'doi_ca'>('nghi_phep')
  const [leaveDate, setLeaveDate] = useState<string>('')
  const [leaveReason, setLeaveReason] = useState<string>('')
  const [leaveTargetStaffId, setLeaveTargetStaffId] = useState<string>('')
  const [rejectReasonPrompt, setRejectReasonPrompt] = useState<string | null>(null)
  const [rejectingLeaveId, setRejectingLeaveId] = useState<string | null>(null)

  // THS Check-in / Check-out with required photo
  const [photoModal, setPhotoModal] = useState<{
    isOpen: boolean
    staffId: string
    staffName: string
    recordId?: string
    mode: 'check_in' | 'check_out'
    shiftInfo?: string
    initialCa?: 'sang' | 'chieu' | 'ca_dai'
  }>({
    isOpen: false,
    staffId: '',
    staffName: '',
    mode: 'check_in',
    initialCa: 'sang',
  })

  // Fullsize image preview lightbox
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null)

  const { showToast: pushToast } = useToast()
  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => pushToast(message, type)

  useEffect(() => {
    const today = getLocalDateString()
    setSelectedDate(today)
    setLeaveDate(today)

    const user = getCurrentUser()
    setCurrentUser(user)
    setIsMounted(true)

    const syncCleaning = () => setCleaningReports(getStoredCleaningReports())
    const syncBills = () => setBills(getStoredBills())
    const syncUser = () => setCurrentUser(getCurrentUser())

    window.addEventListener('storage_cleaning_updated', syncCleaning)
    window.addEventListener('storage_bills_updated', syncBills)
    window.addEventListener('current_user_updated', syncUser)

    // Tải dữ liệu phụ từ SQLite
    void loadCleaningReports()
    void loadBills()
    syncCleaning()
    syncBills()

    return () => {
      window.removeEventListener('storage_cleaning_updated', syncCleaning)
      window.removeEventListener('storage_bills_updated', syncBills)
      window.removeEventListener('current_user_updated', syncUser)
    }
  }, [])

  // Phân quyền chuẩn xác: Chỉ Admin/Chủ tiệm & Lễ tân mới là Quản lý toàn salon
  const isManager = Boolean(
    currentUser && (
      currentUser.vai_tro === 'chu_tiem' ||
      currentUser.vai_tro === 'admin' ||
      currentUser.vai_tro === 'le_tan' ||
      currentUser.ten_dang_nhap === 'admin'
    )
  )

  // Khớp chính xác hồ sơ nhân viên của tài khoản đang đăng nhập
  const currentStaff = useMemo(() => {
    if (!currentUser) return null
    // 1. Khớp theo nhan_vien_id trong tài khoản
    if (currentUser.nhan_vien_id) {
      const found = staffList.find(s => s.id === currentUser.nhan_vien_id)
      if (found) return found
    }
    // 2. Khớp theo id nhân viên
    const foundById = staffList.find(s => s.id === currentUser.id)
    if (foundById) return foundById
    // 3. Khớp theo họ tên
    if (currentUser.ho_ten) {
      const cleanName = currentUser.ho_ten.trim().toLowerCase()
      const foundByName = staffList.find(s => s.ho_ten?.trim().toLowerCase() === cleanName)
      if (foundByName) return foundByName
    }
    // 4. Khớp theo số điện thoại (tên đăng nhập)
    if (currentUser.ten_dang_nhap) {
      const phoneDigits = currentUser.ten_dang_nhap.replace(/\D/g, '')
      if (phoneDigits.length >= 9) {
        const foundByPhone = staffList.find(s => s.sdt && s.sdt.replace(/\D/g, '') === phoneDigits)
        if (foundByPhone) return foundByPhone
      }
    }
    return null
  }, [currentUser, staffList])

  const myStaffId = currentStaff?.id || currentUser?.nhan_vien_id || currentUser?.id || ''
  const myStaffName = currentStaff?.ho_ten || currentUser?.ho_ten || currentUser?.ten_dang_nhap || 'Nhân viên'

  // Mở modal check-in: Nhân viên thông thường chỉ được check-in cho chính mình
  const openCheckInModal = (targetStaffId?: string) => {
    const staffId = isManager ? (targetStaffId || myStaffId) : myStaffId
    if (!staffId) {
      showToast('Không xác định được mã nhân viên để chấm công!', 'error')
      return
    }
    const staff = staffList.find(s => s.id === staffId)
    const today = getLocalDateString()
    const lichCaToday = scheduleList.find(lc => lc.nhan_vien_id === staffId && lc.ngay === today)
    const initialCa = lichCaToday?.ca && lichCaToday.ca !== 'nghi' ? (lichCaToday.ca as WorkShiftKey) : undefined
    const shiftInfo = lichCaToday ? `${lichCaToday.gio_bat_dau} - ${lichCaToday.gio_ket_thuc}` : undefined
    setPhotoModal({
      isOpen: true,
      staffId,
      staffName: staff?.ho_ten || myStaffName,
      mode: 'check_in',
      shiftInfo,
      initialCa,
    })
  }

  // Mở modal check-out: Nhân viên thông thường chỉ được check-out cho chính mình
  const openCheckOutModal = (targetStaffId?: string, recordId?: string) => {
    const staffId = isManager ? (targetStaffId || myStaffId) : myStaffId
    if (!staffId) {
      showToast('Không xác định được mã nhân viên để kết ca!', 'error')
      return
    }
    const staff = staffList.find(s => s.id === staffId)
    const today = getLocalDateString()
    const lichCaToday = scheduleList.find(lc => lc.nhan_vien_id === staffId && lc.ngay === today)
    const initialCa = lichCaToday?.ca && lichCaToday.ca !== 'nghi' ? (lichCaToday.ca as WorkShiftKey) : undefined
    const shiftInfo = lichCaToday ? `${lichCaToday.gio_bat_dau} - ${lichCaToday.gio_ket_thuc}` : undefined
    setPhotoModal({
      isOpen: true,
      staffId,
      staffName: staff?.ho_ten || myStaffName,
      recordId,
      mode: 'check_out',
      shiftInfo,
      initialCa,
    })
  }

  const handleConfirmPhotoAttendance = async (imageUrl: string, note?: string, selectedCa?: WorkShiftKey) => {
    // Bảo vệ tuyệt đối: nếu không phải quản lý thì ép buộc lưu cho chính nhân viên đăng nhập
    const staffId = isManager ? photoModal.staffId : myStaffId
    const { mode, recordId } = photoModal
    const now = new Date()
    const nowIso = now.toISOString()
    const today = getLocalDateString(now)
    const staffObj = staffList.find(s => s.id === staffId)
    const staffName = staffObj ? staffObj.ho_ten : myStaffName

    if (mode === 'check_in') {
      const lichCaToday = scheduleList.find(lc => lc.nhan_vien_id === staffId && lc.ngay === today)
      // Sử dụng ca do người dùng chọn trong Dropdown (Ca Sáng / Ca Chiều / Cả Ngày)
      const fallbackCa: WorkShiftKey =
        lichCaToday?.ca && lichCaToday.ca !== 'nghi' ? (lichCaToday.ca as WorkShiftKey) : 'sang'
      const caToApply: WorkShiftKey = selectedCa || fallbackCa
      const shiftSpec = WORK_SHIFT_CONFIG[caToApply]
      const limitTime = shiftSpec.start
      const endTime = shiftSpec.end

      const [h, m] = limitTime.split(':').map(Number)
      const limitMinutes = h * 60 + m

      const hours = now.getHours()
      const minutes = now.getMinutes()
      const checkInMinutes = hours * 60 + minutes
      const di_muon = checkInMinutes > limitMinutes

      // Đồng bộ lịch ca ngày hôm nay lên SQLite trước khi chốt check-in
      await saveScheduleMutation.mutateAsync([{
        nhan_vien_id: staffId,
        ngay: today,
        ca: caToApply,
        gio_bat_dau: limitTime,
        gio_ket_thuc: endTime,
      }])

      const existingToday = attendance.find(a => a.nhan_vien_id === staffId && a.ngay === today)
      const newRecord: ChamCong = {
        id: existingToday?.id || `att-${today}-${staffId}`,
        nhan_vien_id: staffId,
        nhan_vien_ten: staffName,
        ngay: today,
        ca: caToApply,
        check_in: nowIso,
        anh_check_in: imageUrl,
        trang_thai: 'da_check_in',
        di_muon,
        ghi_chu: note || existingToday?.ghi_chu,
      }

      const updated = [newRecord, ...attendance.filter(a => !(a.nhan_vien_id === staffId && a.ngay === today))]
      await saveAttendanceMutation.mutateAsync(updated)

      showToast(`Đã Check-in ${shiftSpec.label} ${di_muon ? 'TRỄ' : 'ĐÚNG GIỜ'} kèm ảnh xác thực cho ${newRecord.nhan_vien_ten} (Giờ vào ca: ${limitTime})`)
    } else {
      // Check-out logic: tính số giờ công từ check_in đến now
      const updated = attendance.map(a => {
        const isTarget = recordId ? a.id === recordId : (a.nhan_vien_id === staffId && a.ngay === today)
        if (isTarget) {
          const inTime = a.check_in ? new Date(a.check_in).getTime() : now.getTime()
          const outTime = now.getTime()
          const diffHours = Math.max(0, (outTime - inTime) / (1000 * 60 * 60))
          const so_gio_cong = Math.round(diffHours * 100) / 100

          return {
            ...a,
            check_out: nowIso,
            anh_check_out: imageUrl,
            so_gio_cong,
            trang_thai: 'da_check_out' as const,
            ghi_chu: note ? (a.ghi_chu ? `${a.ghi_chu} | ${note}` : note) : a.ghi_chu,
          }
        }
        return a
      })
      await saveAttendanceMutation.mutateAsync(updated)
      showToast(`Đã Check-out kèm ảnh xác thực cho ${staffName}`)
    }
  }

  const handleConfirmCleaning = () => {
    if (!currentUser) return
    const today = getLocalDateString()
    const items = CLEANING_TASKS.map((task, idx) => ({
      ten: task,
      da_lam: cleaningChecks[idx],
    }))

    const newReport: BaoCaoVeSinh = {
      id: `cl-${Date.now()}`,
      ngay: today,
      nhan_vien_id: myStaffId || currentUser.id,
      nhan_vien_ten: myStaffName,
      items,
      ghi_chu: cleaningNote.trim() || undefined,
      created_at: new Date().toISOString(),
    }

    const updated = [newReport, ...cleaningReports]
    setCleaningReports(updated)
    saveStoredCleaningReports(updated)
    setCleaningChecks([false, false, false, false])
    setCleaningNote('')
    showToast('Đã gửi báo cáo vệ sinh trực nhật ca thành công!')
  }

  // Quản lý ca làm việc
  const handleShiftChange = (staffId: string, dateStr: string, caType: ScheduleShiftKey) => {
    const spec = WORK_SHIFT_CONFIG[caType]
    saveScheduleMutation.mutate([{
      nhan_vien_id: staffId,
      ngay: dateStr,
      ca: caType,
      gio_bat_dau: spec.start,
      gio_ket_thuc: spec.end,
    }], {
      onError: () => showToast('Không lưu được lịch ca lên máy chủ!', 'error'),
    })
  }

  const handleCopyPreviousWeek = () => {
    const currentWeekDays = getWeekDates(weekOffset)
    const prevWeekDays = getWeekDates(weekOffset - 1)
    const newEntries: LichCa[] = []

    staffList.forEach(staff => {
      prevWeekDays.forEach((prevDay, idx) => {
        const targetDay = currentWeekDays[idx]
        const prevShift = scheduleList.find(s => s.nhan_vien_id === staff.id && s.ngay === prevDay.dateStr)

        if (prevShift) {
          newEntries.push({
            id: `lc-${staff.id}-${targetDay.dateStr}`,
            nhan_vien_id: staff.id,
            ngay: targetDay.dateStr,
            ca: prevShift.ca,
            gio_bat_dau: prevShift.gio_bat_dau,
            gio_ket_thuc: prevShift.gio_ket_thuc,
          })
        }
      })
    })

    if (newEntries.length === 0) {
      showToast('Tuần trước chưa có lịch ca để sao chép!')
      return
    }

    saveScheduleMutation.mutate(newEntries, {
      onSuccess: () => showToast(`Đã sao chép ${newEntries.length} ca làm việc từ tuần trước!`),
      onError: () => showToast('Lỗi sao chép lịch ca tuần trước!', 'error'),
    })
  }

  // Đơn xin nghỉ phép / đổi ca
  const handleSubmitLeaveRequest = () => {
    if (!leaveReason.trim() || leaveReason.length < 10) {
      showToast('Vui lòng nhập lý do rõ ràng (tối thiểu 10 ký tự)!', 'error')
      return
    }

    const targetStaffObj = staffList.find(s => s.id === leaveTargetStaffId)

    const payload = {
      nhan_vien_id: myStaffId || 'nv-1',
      nhan_vien_ten: myStaffName,
      loai: leaveType,
      ngay_ap_dung: leaveDate,
      ly_do: leaveReason,
      doi_voi_nv_id: leaveType === 'doi_ca' ? leaveTargetStaffId : undefined,
      doi_voi_nv_ten: leaveType === 'doi_ca' ? targetStaffObj?.ho_ten : undefined,
    }

    fetch('/api/leave', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
      .then(res => res.json())
      .then(resData => {
        const newLeaveId = resData.id || `don-${Date.now()}`
        void queryClient.invalidateQueries({ queryKey: ['leave-requests'] })

        addNotification({
          nhan_vien_id: 'all',
          type: 'LEAVE_REQUEST',
          bill_id: newLeaveId,
          customer_name: '',
          message: `${myStaffName} vừa gửi đơn xin ${leaveType === 'nghi_phep' ? 'nghỉ phép' : 'đổi ca'} ngày ${leaveDate}.`,
        })

        setShowLeaveModal(false)
        setLeaveReason('')
        showToast('Đã gửi đơn xin nghỉ/đổi ca thành công! Vui lòng chờ duyệt.')
      })
      .catch(() => showToast('Không gửi được đơn xin nghỉ phép!', 'error'))
  }

  const handleApproveLeave = (leaveRecord: DonNghiPhep) => {
    const approverStaffId = myStaffId || 'nv-1'

    fetch('/api/leave', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: leaveRecord.id,
        trang_thai: 'da_duyet',
        nguoi_duyet_id: approverStaffId,
      }),
    }).then(() => {
      void queryClient.invalidateQueries({ queryKey: ['leave-requests'] })

      if (leaveRecord.loai === 'nghi_phep') {
        handleShiftChange(leaveRecord.nhan_vien_id, leaveRecord.ngay_ap_dung, 'nghi')
      } else if (leaveRecord.loai === 'doi_ca' && leaveRecord.doi_voi_nv_id) {
        const ca1 = scheduleList.find(s => s.nhan_vien_id === leaveRecord.nhan_vien_id && s.ngay === leaveRecord.ngay_ap_dung)?.ca || 'sang'
        const ca2 = scheduleList.find(s => s.nhan_vien_id === leaveRecord.doi_voi_nv_id && s.ngay === leaveRecord.ngay_ap_dung)?.ca || 'chieu'
        handleShiftChange(leaveRecord.nhan_vien_id, leaveRecord.ngay_ap_dung, ca2)
        handleShiftChange(leaveRecord.doi_voi_nv_id, leaveRecord.ngay_ap_dung, ca1)
      }

      addNotification({
        nhan_vien_id: leaveRecord.nhan_vien_id,
        type: 'LEAVE_APPROVED',
        bill_id: leaveRecord.id,
        customer_name: '',
        message: `✅ Đơn ${leaveRecord.loai === 'nghi_phep' ? 'nghỉ phép' : 'đổi ca'} ngày ${leaveRecord.ngay_ap_dung} của bạn đã ĐƯỢC DUYỆT!`,
      })

      showToast(`Đã duyệt đơn nghỉ phép ngày ${leaveRecord.ngay_ap_dung} cho ${leaveRecord.nhan_vien_ten}!`)
    })
  }

  const handleRejectLeave = () => {
    if (!rejectingLeaveId || !rejectReasonPrompt?.trim()) {
      showToast('Vui lòng nhập lý do từ chối đơn!', 'error')
      return
    }

    const approverStaffId = myStaffId || 'nv-1'
    const targetLeave = leaveList.find(l => l.id === rejectingLeaveId)

    fetch('/api/leave', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: rejectingLeaveId,
        trang_thai: 'tu_choi',
        nguoi_duyet_id: approverStaffId,
        ly_do_tu_choi: rejectReasonPrompt,
      }),
    }).then(() => {
      void queryClient.invalidateQueries({ queryKey: ['leave-requests'] })

      if (targetLeave) {
        addNotification({
          nhan_vien_id: targetLeave.nhan_vien_id,
          type: 'LEAVE_REJECTED',
          bill_id: targetLeave.id,
          customer_name: '',
          message: `❌ Đơn ${targetLeave.loai === 'nghi_phep' ? 'nghỉ phép' : 'đổi ca'} ngày ${targetLeave.ngay_ap_dung} bị từ chối. Lý do: ${rejectReasonPrompt}`,
        })
      }

      setRejectingLeaveId(null)
      setRejectReasonPrompt(null)
      showToast('Đã từ chối đơn nghỉ phép thành công.')
    })
  }

  const getAttendanceForStaff = (staffId: string) => {
    return attendance.find(a => a.nhan_vien_id === staffId && a.ngay === selectedDate)
  }

  const weekDays = getWeekDates(weekOffset)

  // Loading skeleton trong lúc mount/đọc cookie, tránh lộ dữ liệu hoặc nhấp nháy giao diện
  if (!isMounted) {
    return (
      <div className="p-4 sm:p-6 max-w-4xl mx-auto space-y-4 animate-pulse">
        <div className="h-16 bg-slate-100 dark:bg-slate-800 rounded-xl" />
        <div className="h-44 bg-slate-100 dark:bg-slate-800 rounded-xl" />
        <div className="h-64 bg-slate-100 dark:bg-slate-800 rounded-xl" />
      </div>
    )
  }

  // Trường hợp tài khoản nhân viên chưa liên kết hồ sơ
  if (!isManager && !myStaffId) {
    return (
      <div className="p-6 max-w-xl mx-auto mt-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 text-center space-y-4 shadow-sm">
        <div className="w-12 h-12 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-600 flex items-center justify-center mx-auto">
          <AlertCircle className="w-6 h-6" />
        </div>
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">Tài Khoản Chưa Liên Kết Nhân Viên</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
            Tài khoản <span className="font-bold text-slate-800 dark:text-slate-200">{currentUser?.ho_ten || currentUser?.ten_dang_nhap}</span> chưa được gắn hồ sơ nhân viên trong hệ thống salon.
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Vui lòng báo Quản lý / Lễ tân vào mục <span className="font-semibold text-brand-gold">Quản lý Tài khoản</span> để liên kết hồ sơ của bạn.
          </p>
        </div>
        <button
          onClick={() => window.location.reload()}
          className="px-4 py-2 bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold rounded-xl cursor-pointer hover:opacity-90"
        >
          Tải lại trang
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-4 sm:space-y-6 pb-16">
      {/* HEADER BAR */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 sm:p-5 shadow-2xs">
        <div>
          <div className="flex items-center space-x-1.5 text-brand-gold mb-0.5">
            <UserCheck className="w-3.5 h-3.5" />
            <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wider font-mono">
              {isManager ? 'QUẢN LÝ CHẤM CÔNG SALON' : 'CHẤM CÔNG CÁ NHÂN'}
            </span>
            <span className="text-slate-300 dark:text-slate-700">•</span>
            <span className="text-[10px] sm:text-xs font-semibold text-slate-600 dark:text-slate-400">
              {isManager ? 'Chế độ Quản lý Toàn salon' : `${myStaffName} (${currentStaff?.bac_tho || 'Kỹ thuật viên'})`}
            </span>
          </div>
          <h1 className="text-base sm:text-xl font-bold text-slate-900 dark:text-white tracking-tight">
            {isManager ? 'Chấm Công & Lịch Ca Vận Hành' : `Không Gian Chấm Công: ${myStaffName}`}
          </h1>
          <p className="hidden sm:block text-xs text-slate-500 font-medium mt-0.5">
            {isManager
              ? 'Theo dõi chấm công toàn salon, duyệt đơn nghỉ phép và xếp lịch làm việc'
              : 'Ghi nhận giờ làm việc, chụp ảnh xác thực vào ca/kết ca và theo dõi lịch cá nhân'}
          </p>
        </div>

        {/* Tab Switchers */}
        <div className="flex items-center space-x-1.5 overflow-x-auto pb-0.5 sm:pb-0 scrollbar-none text-[11px]">
          <button
            onClick={() => setActiveMainTab('daily')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              activeMainTab === 'daily'
                ? 'bg-slate-900 text-white shadow-2xs'
                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50'
            }`}
          >
            Chấm Công Hàng Ngày
          </button>
          <button
            onClick={() => setActiveMainTab('schedule')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center space-x-1.5 whitespace-nowrap shrink-0 ${
              activeMainTab === 'schedule'
                ? 'bg-slate-900 text-white shadow-2xs'
                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>{isManager ? 'Lịch Ca Tuần (Toàn Salon)' : 'Lịch Ca Tuần Của Tôi'}</span>
          </button>
          <button
            onClick={() => setActiveMainTab('leave')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center space-x-1.5 whitespace-nowrap shrink-0 ${
              activeMainTab === 'leave'
                ? 'bg-slate-900 text-white shadow-2xs'
                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>{isManager ? 'Duyệt Đơn Nghỉ / Đổi Ca' : 'Đơn Nghỉ Của Tôi'}</span>
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: CHẤM CÔNG HÀNG NGÀY (DAILY) */}
      {/* ========================================================================= */}
      {activeMainTab === 'daily' && (
        <div className="space-y-4">
          {!isManager ? (
            /* VIEW DÀNH CHO NHÂN VIÊN: CHỈ CHẤM CÔNG VÀ XEM DỮ LIỆU CỦA CHÍNH MÌNH */
            <div className="space-y-3 max-w-3xl mx-auto">
              {/* Thẻ Chấm Công Cá Nhân Hôm Nay */}
              {(() => {
                const today = getLocalDateString()
                const myAttToday = attendance.find(a => a.nhan_vien_id === myStaffId && a.ngay === today)
                const myShiftToday = scheduleList.find(s => s.nhan_vien_id === myStaffId && s.ngay === today)
                const lastBill = getLastBillTime(myStaffId, today, bills)
                const checkoutWarning = getCheckoutWarning(myAttToday?.check_out, lastBill)

                const shiftLabel = myShiftToday
                  ? (myShiftToday.ca === 'nghi' ? 'Nghỉ ca' : WORK_SHIFT_CONFIG[myShiftToday.ca].label)
                  : 'Ca chuẩn'
                const shiftHours = myShiftToday ? `${myShiftToday.gio_bat_dau} - ${myShiftToday.gio_ket_thuc}` : WORK_SHIFT_CONFIG.ca_dai.rangeText

                return (
                  <div className="p-3.5 sm:p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xs space-y-3">
                    {/* Hàng 1: Tiêu đề ca & Badge trạng thái */}
                    <div className="flex items-center justify-between pb-2.5 border-b border-slate-100 dark:border-slate-800">
                      <div className="flex items-center space-x-2">
                        <div className={`w-2.5 h-2.5 rounded-full ${myAttToday?.check_out ? 'bg-emerald-500' : myAttToday?.check_in ? 'bg-amber-500 animate-pulse' : 'bg-slate-400'} shrink-0`} />
                        <div>
                          <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white block">
                            Ca Làm Hôm Nay: {shiftLabel} ({shiftHours})
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono">
                            Ngày {today} • {myStaffName}
                          </span>
                        </div>
                      </div>

                      <div className="shrink-0">
                        {myAttToday?.check_out ? (
                          <span className="inline-flex items-center px-2.5 py-0.5 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 rounded-full text-[10px] font-bold border border-emerald-200 dark:border-emerald-800 whitespace-nowrap">
                            ✓ Đã Kết Ca
                          </span>
                        ) : myAttToday?.check_in ? (
                          <span className="inline-flex items-center px-2.5 py-0.5 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 rounded-full text-[10px] font-bold border border-amber-200 dark:border-amber-800 whitespace-nowrap animate-pulse">
                            ● Đang Trong Ca
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded-full text-[10px] font-semibold whitespace-nowrap">
                            Chưa Check-in
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Hàng 2: 4 ô thông số cá nhân kèm ảnh xác thực */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                      <div className="bg-slate-50/80 dark:bg-slate-800/40 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800">
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold block truncate">Ca Phân Công</span>
                        <span className="text-xs font-bold text-slate-900 dark:text-white font-mono mt-0.5 block truncate">
                          {shiftHours}
                        </span>
                      </div>

                      <div className="bg-slate-50/80 dark:bg-slate-800/40 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800 flex flex-col items-center justify-center">
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold block truncate">Check-in</span>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="text-xs font-bold text-amber-600 dark:text-amber-400 font-mono">
                            {myAttToday?.check_in ? new Date(myAttToday.check_in).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '—'}
                          </span>
                          {myAttToday?.anh_check_in && (
                            <button
                              type="button"
                              onClick={() => setPreviewImageUrl(myAttToday.anh_check_in || null)}
                              title="Xem ảnh check-in"
                              className="w-5 h-5 rounded-md overflow-hidden border border-amber-400 shrink-0 hover:scale-110 transition-transform cursor-pointer"
                            >
                              <img src={myAttToday.anh_check_in} alt="Ảnh in" className="w-full h-full object-cover" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="bg-slate-50/80 dark:bg-slate-800/40 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800 flex flex-col items-center justify-center">
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold block truncate">Check-out</span>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="text-xs font-bold text-slate-900 dark:text-white font-mono">
                            {myAttToday?.check_out ? new Date(myAttToday.check_out).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '—'}
                          </span>
                          {myAttToday?.anh_check_out && (
                            <button
                              type="button"
                              onClick={() => setPreviewImageUrl(myAttToday.anh_check_out || null)}
                              title="Xem ảnh check-out"
                              className="w-5 h-5 rounded-md overflow-hidden border border-slate-400 shrink-0 hover:scale-110 transition-transform cursor-pointer"
                            >
                              <img src={myAttToday.anh_check_out} alt="Ảnh out" className="w-full h-full object-cover" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="bg-slate-50/80 dark:bg-slate-800/40 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800">
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold block truncate">Số Giờ Công</span>
                        <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 font-mono mt-0.5 block truncate">
                          {myAttToday?.check_out ? (
                            `${myAttToday.so_gio_cong ?? (Math.round(Math.max(0, (new Date(myAttToday.check_out).getTime() - new Date(myAttToday.check_in || myAttToday.check_out).getTime()) / 3600000) * 100) / 100)} giờ`
                          ) : myAttToday?.check_in ? (
                            `${(Math.max(0, (Date.now() - new Date(myAttToday.check_in).getTime()) / 3600000)).toFixed(1)}h (Đang làm)`
                          ) : '—'}
                        </span>
                      </div>
                    </div>

                    {/* Cảnh báo đi trễ */}
                    {myAttToday?.di_muon && (
                      <div className="p-2.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl text-xs font-semibold text-amber-800 dark:text-amber-300 flex items-center space-x-2">
                        <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                        <span>Bạn đã vào ca muộn hơn giờ phân công ({shiftHours.split(' - ')[0]}). Hệ thống đã ghi nhận.</span>
                      </div>
                    )}

                    {/* Cảnh báo lệch bill cuối */}
                    {checkoutWarning && checkoutWarning.type !== 'normal' && (
                      <div className="p-2.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl text-xs font-semibold text-rose-800 dark:text-rose-300 flex items-center space-x-2">
                        <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                        <span>{checkoutWarning.message}</span>
                      </div>
                    )}

                    {/* Nút hành động Chấm công 1 chạm */}
                    <div className="pt-1">
                      {!myAttToday?.check_in ? (
                        <button
                          onClick={() => openCheckInModal()}
                          className="w-full py-3 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white font-bold text-xs sm:text-sm rounded-xl shadow-2xs active:scale-[0.98] transition-all flex items-center justify-center space-x-2 cursor-pointer"
                        >
                          <Camera className="w-4 h-4" />
                          <span>CHỤP ẢNH VÀO CA (CHECK-IN)</span>
                        </button>
                      ) : !myAttToday?.check_out ? (
                        <button
                          onClick={() => openCheckOutModal(undefined, myAttToday.id)}
                          className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs sm:text-sm rounded-xl shadow-2xs active:scale-[0.98] transition-all flex items-center justify-center space-x-2 cursor-pointer border border-slate-800"
                        >
                          <Clock className="w-4 h-4" />
                          <span>CHỤP ẢNH KẾT THÚC CA (CHECK-OUT)</span>
                        </button>
                      ) : (
                        <div className="w-full py-2.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 font-bold text-center text-xs sm:text-sm rounded-xl flex items-center justify-center gap-1.5">
                          <CheckCircle className="w-4 h-4 text-emerald-600" />
                          <span>Bạn đã hoàn thành ngày công hôm nay ({myAttToday.so_gio_cong || '0'} giờ)!</span>
                        </div>
                      )}
                    </div>
                  </div>
                )
              })()}

              {/* Lịch Sử Chấm Công Cá Nhân Của Tôi */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-5 shadow-2xs space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white flex items-center space-x-1.5">
                    <Clock className="w-4 h-4 text-brand-gold" />
                    <span>Lịch Sử Chấm Công Của Tôi ({myStaffName})</span>
                  </h3>
                  <span className="text-[10px] text-slate-400 font-medium">
                    10 ngày gần nhất
                  </span>
                </div>

                {/* Danh sách trên Mobile (Card View) */}
                <div className="block sm:hidden space-y-2">
                  {attendance
                    .filter(a => a.nhan_vien_id === myStaffId)
                    .slice(0, 10)
                    .map(att => (
                      <div key={att.id} className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200/80 dark:border-slate-800 space-y-2 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-900 dark:text-white font-mono">{att.ngay}</span>
                          <div>
                            {att.check_out ? (
                              <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 rounded text-[10px] font-bold">
                                {att.so_gio_cong || 0} giờ
                              </span>
                            ) : att.check_in ? (
                              <span className="px-2 py-0.5 bg-amber-50 text-amber-700 border border-amber-200 rounded text-[10px] font-bold">
                                Đang làm
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 bg-slate-200 text-slate-600 rounded text-[10px]">Chưa vào ca</span>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-[11px] pt-1 border-t border-slate-200/60 dark:border-slate-700/60">
                          <div className="flex items-center gap-1.5">
                            <span className="text-slate-400">Vào:</span>
                            <span className="font-mono font-bold text-amber-600">
                              {att.check_in ? new Date(att.check_in).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '—'}
                            </span>
                            {att.anh_check_in && (
                              <button
                                type="button"
                                onClick={() => setPreviewImageUrl(att.anh_check_in || null)}
                                className="w-5 h-5 rounded overflow-hidden border border-amber-400 shrink-0"
                              >
                                <img src={att.anh_check_in} alt="Ảnh in" className="w-full h-full object-cover" />
                              </button>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 justify-end">
                            <span className="text-slate-400">Ra:</span>
                            <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                              {att.check_out ? new Date(att.check_out).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '—'}
                            </span>
                            {att.anh_check_out && (
                              <button
                                type="button"
                                onClick={() => setPreviewImageUrl(att.anh_check_out || null)}
                                className="w-5 h-5 rounded overflow-hidden border border-slate-400 shrink-0"
                              >
                                <img src={att.anh_check_out} alt="Ảnh out" className="w-full h-full object-cover" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  {attendance.filter(a => a.nhan_vien_id === myStaffId).length === 0 && (
                    <div className="py-6 text-center text-xs text-slate-400 italic">
                      Bạn chưa có bản ghi chấm công nào.
                    </div>
                  )}
                </div>

                {/* Danh sách trên Desktop (Table) */}
                <div className="hidden sm:block rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        <th className="py-2.5 px-3.5 text-left">Ngày</th>
                        <th className="py-2.5 px-3.5 text-center">Check-in (Ảnh)</th>
                        <th className="py-2.5 px-3.5 text-center">Check-out (Ảnh)</th>
                        <th className="py-2.5 px-3.5 text-center">Số Giờ Công</th>
                        <th className="py-2.5 px-3.5 text-center">Trạng Thái</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs font-mono">
                      {attendance
                        .filter(a => a.nhan_vien_id === myStaffId)
                        .slice(0, 10)
                        .map(att => (
                          <tr key={att.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors">
                            <td className="py-2.5 px-3.5 font-bold text-slate-900 dark:text-white text-xs">{att.ngay}</td>
                            <td className="py-2.5 px-3.5 text-center">
                              <div className="flex items-center justify-center gap-1.5">
                                <span className="text-amber-600 font-bold">
                                  {att.check_in ? new Date(att.check_in).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '—'}
                                </span>
                                {att.anh_check_in && (
                                  <button
                                    type="button"
                                    onClick={() => setPreviewImageUrl(att.anh_check_in || null)}
                                    className="w-5 h-5 rounded overflow-hidden border border-amber-400 shrink-0 hover:scale-110 transition-transform cursor-pointer"
                                  >
                                    <img src={att.anh_check_in} alt="Ảnh in" className="w-full h-full object-cover" />
                                  </button>
                                )}
                              </div>
                            </td>
                            <td className="py-2.5 px-3.5 text-center">
                              <div className="flex items-center justify-center gap-1.5">
                                <span className="text-slate-900 dark:text-white font-bold">
                                  {att.check_out ? new Date(att.check_out).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '—'}
                                </span>
                                {att.anh_check_out && (
                                  <button
                                    type="button"
                                    onClick={() => setPreviewImageUrl(att.anh_check_out || null)}
                                    className="w-5 h-5 rounded overflow-hidden border border-slate-400 shrink-0 hover:scale-110 transition-transform cursor-pointer"
                                  >
                                    <img src={att.anh_check_out} alt="Ảnh out" className="w-full h-full object-cover" />
                                  </button>
                                )}
                              </div>
                            </td>
                            <td className="py-2.5 px-3.5 text-center font-bold text-emerald-600 dark:text-emerald-400">
                              {att.check_out ? `${att.so_gio_cong || 0} giờ` : att.check_in ? 'Đang làm' : '—'}
                            </td>
                            <td className="py-2.5 px-3.5 text-center font-sans">
                              {att.di_muon ? (
                                <span className="px-2 py-0.5 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 rounded text-[10px] font-bold">Đi trễ</span>
                              ) : (
                                <span className="px-2 py-0.5 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 rounded text-[10px] font-bold">Đúng giờ</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      {attendance.filter(a => a.nhan_vien_id === myStaffId).length === 0 && (
                        <tr>
                          <td colSpan={5} className="py-6 text-center text-xs text-slate-400 italic">
                            Bạn chưa có dữ liệu chấm công nào trong hệ thống.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Báo Cáo Vệ Sinh Trực Nhật */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-5 shadow-2xs space-y-3">
                <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white flex items-center space-x-1.5">
                  <Sparkles className="w-4 h-4 text-amber-500" />
                  <span>Báo Cáo Trực Nhật & Vệ Sinh Salon Hôm Nay</span>
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {CLEANING_TASKS.map((task, idx) => (
                    <label
                      key={idx}
                      className={`flex items-center space-x-2.5 p-2.5 rounded-xl border transition-all cursor-pointer ${
                        cleaningChecks[idx]
                          ? 'bg-amber-50/70 border-amber-300 font-bold text-slate-900 dark:bg-amber-950/30 dark:text-white'
                          : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={cleaningChecks[idx]}
                        onChange={(e) => {
                          const updated = [...cleaningChecks]
                          updated[idx] = e.target.checked
                          setCleaningChecks(updated)
                        }}
                        className="w-4 h-4 text-amber-600 rounded border-slate-200 dark:border-slate-700 focus:ring-amber-500"
                      />
                      <span className="text-xs">{task}</span>
                    </label>
                  ))}
                </div>

                <div>
                  <input
                    type="text"
                    placeholder="Ghi chú vệ sinh salon bổ sung (nếu có)..."
                    value={cleaningNote}
                    onChange={(e) => setCleaningNote(e.target.value)}
                    className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    onClick={handleConfirmCleaning}
                    className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center space-x-1.5"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Gửi Báo Cáo Trực Nhật</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* ========================================================================= */
            /* VIEW DÀNH CHO ADMIN & LỄ TÂN: TỔNG QUAN TOÀN BỘ SALON */
            /* ========================================================================= */
            <div className="space-y-4 sm:space-y-6">
              {/* Thống kê tổng quan KPI salon */}
              {(() => {
                const checkedInCount = attendance.filter(a => a.ngay === selectedDate && a.check_in).length
                const lateCount = attendance.filter(a => a.ngay === selectedDate && a.di_muon).length
                const totalStaff = staffList.length
                const notCheckedInCount = Math.max(0, totalStaff - checkedInCount)

                return (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 text-xs">
                    <div className="bg-white dark:bg-slate-900 p-3 sm:p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs">
                      <span className="text-[10px] sm:text-[11px] text-slate-500 font-semibold block">Tổng Nhân Sự</span>
                      <span className="font-bold text-slate-900 dark:text-white text-sm sm:text-base mt-0.5 block">{totalStaff} nhân viên</span>
                    </div>
                    <div className="bg-emerald-50/70 dark:bg-emerald-950/30 p-3 sm:p-4 rounded-xl border border-emerald-200/60 dark:border-emerald-800/60 shadow-2xs">
                      <span className="text-[10px] sm:text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold block">Đã Check-in</span>
                      <span className="font-bold text-emerald-800 dark:text-emerald-300 text-sm sm:text-base mt-0.5 block">{checkedInCount} người</span>
                    </div>
                    <div className="bg-amber-50/70 dark:bg-amber-950/30 p-3 sm:p-4 rounded-xl border border-amber-200/60 dark:border-amber-800/60 shadow-2xs">
                      <span className="text-[10px] sm:text-[11px] text-amber-700 dark:text-amber-400 font-semibold block">Đi Trễ</span>
                      <span className="font-bold text-amber-800 dark:text-amber-300 text-sm sm:text-base mt-0.5 block">{lateCount} người</span>
                    </div>
                    <div className="bg-slate-900 text-white p-3 sm:p-4 rounded-xl shadow-2xs">
                      <span className="text-[10px] sm:text-[11px] opacity-80 font-semibold block">Chưa Check-in</span>
                      <span className="font-bold text-sm sm:text-base mt-0.5 block">{notCheckedInCount} người</span>
                    </div>
                  </div>
                )
              })()}

              {/* Bộ chọn ngày quản lý */}
              <div className="p-3 sm:p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300">Chọn Ngày Quản Lý Chấm Công:</span>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Danh sách chấm công tất cả nhân viên salon */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-2xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 font-mono text-[10px] sm:text-[11px] uppercase tracking-wider">
                        <th className="py-3 px-3 sm:px-4 text-left">Nhân Viên</th>
                        <th className="py-3 px-3 sm:px-4 text-center">Ca Phân Công</th>
                        <th className="py-3 px-3 sm:px-4 text-center">Check-in (Ảnh)</th>
                        <th className="py-3 px-3 sm:px-4 text-center">Check-out (Ảnh)</th>
                        <th className="py-3 px-3 sm:px-4 text-center">Số Giờ Công</th>
                        <th className="py-3 px-3 sm:px-4 text-center">Trạng Thái</th>
                        <th className="py-3 px-3 sm:px-4 text-center">Thao Tác Admin</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs font-sans">
                      {staffList.map((staff) => {
                        const attRecord = getAttendanceForStaff(staff.id)
                        const lichCaToday = scheduleList.find(lc => lc.nhan_vien_id === staff.id && lc.ngay === selectedDate)

                        return (
                          <tr key={staff.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                            <td className="py-3 px-3 sm:px-4">
                              <div className="flex items-center space-x-2.5">
                                <div className="w-7 h-7 rounded-full bg-slate-900 text-white flex items-center justify-center font-bold text-[11px] shrink-0">
                                  {staff.ho_ten.substring(0, 2).toUpperCase()}
                                </div>
                                <div>
                                  <span className="font-bold text-slate-900 dark:text-white block">{staff.ho_ten}</span>
                                  <span className="text-[10px] text-slate-500">{staff.bac_tho || 'Nhân viên'}</span>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-3 sm:px-4 text-center font-mono font-bold text-slate-700 dark:text-slate-300">
                              {lichCaToday ? `${lichCaToday.gio_bat_dau} - ${lichCaToday.gio_ket_thuc}` : '08:30 - 17:30'}
                            </td>
                            <td className="py-3 px-3 sm:px-4 text-center">
                              <div className="flex items-center justify-center gap-1.5">
                                {attRecord?.anh_check_in && (
                                  <button
                                    type="button"
                                    onClick={() => setPreviewImageUrl(attRecord.anh_check_in || null)}
                                    className="w-6 h-6 rounded-md overflow-hidden border border-amber-400 shrink-0 hover:scale-110 transition-transform cursor-pointer"
                                    title="Xem ảnh check-in"
                                  >
                                    <img src={attRecord.anh_check_in} alt="Ảnh in" className="w-full h-full object-cover" />
                                  </button>
                                )}
                                <span className="font-mono font-bold text-amber-600">
                                  {attRecord?.check_in ? new Date(attRecord.check_in).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '—'}
                                </span>
                              </div>
                            </td>
                            <td className="py-3 px-3 sm:px-4 text-center">
                              <div className="flex items-center justify-center gap-1.5">
                                {attRecord?.anh_check_out && (
                                  <button
                                    type="button"
                                    onClick={() => setPreviewImageUrl(attRecord.anh_check_out || null)}
                                    className="w-6 h-6 rounded-md overflow-hidden border border-slate-400 shrink-0 hover:scale-110 transition-transform cursor-pointer"
                                    title="Xem ảnh check-out"
                                  >
                                    <img src={attRecord.anh_check_out} alt="Ảnh out" className="w-full h-full object-cover" />
                                  </button>
                                )}
                                <span className="font-mono font-bold text-slate-900 dark:text-white">
                                  {attRecord?.check_out ? new Date(attRecord.check_out).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '—'}
                                </span>
                              </div>
                            </td>
                            <td className="py-3 px-3 sm:px-4 text-center font-mono font-bold">
                              {attRecord?.check_out ? (
                                <span className="inline-block text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-800 text-[11px]">
                                  {attRecord.so_gio_cong ?? (Math.round(Math.max(0, (new Date(attRecord.check_out).getTime() - new Date(attRecord.check_in || attRecord.check_out).getTime()) / 3600000) * 100) / 100)} giờ
                                </span>
                              ) : attRecord?.check_in ? (
                                <span className="inline-block text-amber-700 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded-md border border-amber-200 dark:border-amber-800 text-[11px]">
                                  {(Math.max(0, (Date.now() - new Date(attRecord.check_in).getTime()) / 3600000)).toFixed(1)}h (Đang làm)
                                </span>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </td>
                            <td className="py-3 px-3 sm:px-4 text-center">
                              {attRecord?.check_out ? (
                                <span className="px-2 py-0.5 bg-emerald-100 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 rounded-full text-[10px] font-bold">
                                  Đã kết ca
                                </span>
                              ) : attRecord?.check_in ? (
                                <span className="px-2 py-0.5 bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 rounded-full text-[10px] font-bold">
                                  {attRecord.di_muon ? 'Đi trễ' : 'Đang làm'}
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-500 rounded-full text-[10px] font-bold">
                                  Chưa vào ca
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-3 sm:px-4 text-center">
                              {!attRecord?.check_in ? (
                                <button
                                  onClick={() => openCheckInModal(staff.id)}
                                  className="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-[11px] font-bold transition-all cursor-pointer flex items-center justify-center gap-1 mx-auto"
                                >
                                  <Camera className="w-3 h-3" />
                                  <span>Check-in hộ</span>
                                </button>
                              ) : !attRecord?.check_out ? (
                                <button
                                  onClick={() => openCheckOutModal(staff.id, attRecord.id)}
                                  className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-[11px] font-bold transition-all cursor-pointer flex items-center justify-center gap-1 mx-auto"
                                >
                                  <Clock className="w-3 h-3" />
                                  <span>Check-out hộ</span>
                                </button>
                              ) : (
                                <span className="text-slate-400 text-[11px] italic">Hoàn thành</span>
                              )}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: LỊCH CA TUẦN (SCHEDULE) */}
      {/* ========================================================================= */}
      {activeMainTab === 'schedule' && (
        <div className="space-y-4">
          {/* Thanh chuyển tuần */}
          <div className="bg-white dark:bg-slate-900 p-3 sm:p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
            <div className="flex items-center space-x-2">
              <button
                onClick={() => setWeekOffset(prev => prev - 1)}
                className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4 text-slate-600 dark:text-slate-400" />
              </button>

              <span className="text-xs font-bold text-slate-900 dark:text-white font-mono">
                Tuần: {weekDays[0].label} — {weekDays[6].label}
              </span>

              <button
                onClick={() => setWeekOffset(prev => prev + 1)}
                className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4 text-slate-600 dark:text-slate-400" />
              </button>

              {weekOffset !== 0 && (
                <button
                  onClick={() => setWeekOffset(0)}
                  className="text-xs text-brand-gold font-bold hover:underline ml-2 cursor-pointer"
                >
                  Tuần Hiện Tại
                </button>
              )}
            </div>

            {isManager && (
              <button
                onClick={handleCopyPreviousWeek}
                className="bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 text-amber-800 dark:text-amber-300 font-bold px-3 py-1.5 rounded-lg text-xs border border-amber-200 dark:border-amber-800 flex items-center space-x-1.5 cursor-pointer self-start sm:self-auto"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Sao Chép Lịch Tuần Trước</span>
              </button>
            )}
          </div>

          {!isManager ? (
            /* ========================================================================= */
            /* VIEW LỊCH CA CÁ NHÂN CHO NHÂN VIÊN: CHỈ HIỂN THỊ CA CỦA BẢN THÂN */
            /* ========================================================================= */
            <div className="space-y-3">
              <div className="bg-white dark:bg-slate-900 rounded-xl p-3 sm:p-4 border border-slate-200 dark:border-slate-800 shadow-2xs">
                <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5 mb-3">
                  <CalendarDays className="w-4 h-4 text-brand-gold" />
                  <span>Lịch Phân Công Ca Tuần Của Tôi ({myStaffName})</span>
                </h3>

                {/* 7 ngày trong tuần dạng Grid trực quan */}
                <div className="grid grid-cols-1 sm:grid-cols-7 gap-2">
                  {weekDays.map(day => {
                    const shiftRecord = scheduleList.find(s => s.nhan_vien_id === myStaffId && s.ngay === day.dateStr)
                    const currentCa = shiftRecord?.ca || 'ca_dai'
                    const todayStr = getLocalDateString()
                    const isToday = day.dateStr === todayStr

                    const caSpec = WORK_SHIFT_CONFIG[currentCa]
                    const caLabel = currentCa === 'nghi' ? 'Nghỉ Ca' : caSpec.label
                    const caTime = currentCa === 'nghi' ? 'Nghỉ ngơi' : caSpec.rangeText

                    return (
                      <div
                        key={day.dateStr}
                        className={`p-3 rounded-xl border flex flex-col justify-between transition-all ${
                          isToday
                            ? 'bg-amber-50/50 dark:bg-amber-950/20 border-amber-400 dark:border-amber-500 shadow-xs'
                            : 'bg-slate-50/60 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <div className="flex items-center justify-between sm:flex-col sm:items-start">
                          <div>
                            <span className="text-xs font-bold text-slate-900 dark:text-white">{day.dayName}</span>
                            <span className="text-[10px] text-slate-400 block font-mono">{day.label.split(' ')[1]}</span>
                          </div>
                          {isToday && (
                            <span className="px-1.5 py-0.2 bg-amber-500 text-white text-[9px] font-bold rounded-sm mt-0.5">
                              Hôm nay
                            </span>
                          )}
                        </div>

                        <div className="mt-2.5 pt-2 border-t border-slate-200/50 dark:border-slate-700/50">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold border ${
                              currentCa === 'sang'
                                ? 'bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/40 dark:text-amber-300'
                                : currentCa === 'chieu'
                                ? 'bg-sky-50 text-sky-800 border-sky-300 dark:bg-sky-950/40 dark:text-sky-300'
                                : currentCa === 'ca_dai'
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300'
                                : 'bg-slate-100 text-slate-500 border-slate-200 dark:border-slate-800 dark:bg-slate-800'
                            }`}
                          >
                            {caLabel}
                          </span>
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono block mt-1">
                            {caTime}
                          </span>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
          ) : (
            /* VIEW LỊCH CA TOÀN SALON (DÀNH CHO ADMIN / LỄ TÂN) */
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs min-w-[700px]">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 uppercase font-mono text-[10px] sm:text-[11px] text-slate-700 dark:text-slate-300">
                    <tr>
                      <th className="p-3 sticky left-0 bg-slate-50 dark:bg-slate-800 z-10 w-36 shadow-xs">Nhân Viên</th>
                      {weekDays.map(day => (
                        <th key={day.dateStr} className="p-3 text-center min-w-[105px]">
                          <div>{day.dayName}</div>
                          <div className="text-[10px] text-slate-400 font-normal">{day.label.split(' ')[1]}</div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-sans">
                    {staffList.map(staff => (
                      <tr key={staff.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                        <td className="p-3 font-bold text-slate-900 dark:text-white sticky left-0 bg-white dark:bg-slate-900">
                          <div>{staff.ho_ten}</div>
                          <div className="text-[10px] text-slate-400 font-normal">{staff.bac_tho || 'Nhân viên'}</div>
                        </td>

                        {weekDays.map(day => {
                          const shiftRecord = scheduleList.find(s => s.nhan_vien_id === staff.id && s.ngay === day.dateStr)
                          const currentCa = shiftRecord?.ca || 'ca_dai'

                          return (
                            <td key={day.dateStr} className="p-2 text-center">
                              <select
                                value={currentCa}
                                onChange={(e) => handleShiftChange(staff.id, day.dateStr, (e.target as HTMLSelectElement).value as 'sang' | 'chieu' | 'ca_dai' | 'nghi')}
                                className={`w-full px-2 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                                  currentCa === 'sang'
                                    ? 'bg-amber-50 text-amber-800 border-amber-300'
                                    : currentCa === 'chieu'
                                    ? 'bg-sky-50 text-sky-800 border-sky-300'
                                    : currentCa === 'ca_dai'
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                    : 'bg-slate-100 text-slate-500 border-slate-200'
                                }`}
                              >
                                <option value="ca_dai">Cả ngày (8h30-17h30)</option>
                                <option value="sang">Ca sáng (8h30-12h30)</option>
                                <option value="chieu">Ca chiều (13h00-17h30)</option>
                                <option value="nghi">Nghỉ ca</option>
                              </select>
                            </td>
                          )
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: ĐƠN NGHỈ / ĐỔI CA (LEAVE) */}
      {/* ========================================================================= */}
      {activeMainTab === 'leave' && (
        <div className="space-y-4 sm:space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-3 sm:p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs">
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                {isManager ? 'Quản Lý Đơn Xin Nghỉ & Đổi Ca Toàn Salon' : 'Đơn Xin Nghỉ & Đổi Ca Của Tôi'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {isManager
                  ? 'Xem xét và phê duyệt các đơn xin nghỉ hoặc xin đổi ca từ nhân viên salon.'
                  : 'Gửi đơn xin nghỉ phép hoặc xin đổi ca làm việc. Đơn sẽ được Quản lý / Lễ tân phê duyệt.'}
              </p>
            </div>

            <button
              onClick={() => setShowLeaveModal(true)}
              className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold flex items-center space-x-1.5 cursor-pointer self-start sm:self-auto shadow-2xs"
            >
              <Plus className="w-4 h-4" />
              <span>Tạo Đơn Mới</span>
            </button>
          </div>

          {/* Khối duyệt đơn dành riêng cho Quản lý / Lễ tân */}
          {isManager && (
            <div className="bg-amber-50/50 dark:bg-amber-950/20 p-4 sm:p-5 rounded-xl border border-amber-200 dark:border-amber-800/60 space-y-3">
              <h4 className="text-xs font-bold text-amber-900 dark:text-amber-300 uppercase font-mono flex items-center space-x-1.5">
                <AlertCircle className="w-4 h-4 text-amber-600" />
                <span>Đơn Đang Chờ Duyệt ({leaveList.filter(l => l.trang_thai === 'cho_duyet').length})</span>
              </h4>

              {leaveList.filter(l => l.trang_thai === 'cho_duyet').length === 0 ? (
                <p className="text-xs text-amber-700/80 dark:text-amber-400 italic">Không có đơn xin nghỉ phép nào đang chờ duyệt.</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {leaveList.filter(l => l.trang_thai === 'cho_duyet').map(req => (
                    <div key={req.id} className="bg-white dark:bg-slate-900 p-3.5 rounded-xl border border-amber-200 dark:border-amber-800/80 space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900 dark:text-white">{req.nhan_vien_ten}</span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                          req.loai === 'nghi_phep' ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/50 dark:text-rose-300' : 'bg-sky-100 text-sky-800 dark:bg-sky-950/50 dark:text-sky-300'
                        }`}>
                          {req.loai === 'nghi_phep' ? 'XIN NGHỈ PHÉP' : 'XIN ĐỔI CA'}
                        </span>
                      </div>

                      <div className="text-slate-600 dark:text-slate-300">
                        <span className="font-semibold">Ngày áp dụng:</span> <span className="font-mono font-bold text-slate-900 dark:text-white">{req.ngay_ap_dung}</span>
                        {req.doi_voi_nv_ten && (
                          <span> (Đổi ca với {req.doi_voi_nv_ten})</span>
                        )}
                      </div>

                      <div className="text-slate-500 italic bg-slate-50 dark:bg-slate-800/50 p-2 rounded-lg">
                        "{req.ly_do}"
                      </div>

                      <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <button
                          onClick={() => { setRejectingLeaveId(req.id); setRejectReasonPrompt(''); }}
                          className="px-3 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50 rounded-lg border border-rose-200 cursor-pointer"
                        >
                          Từ Chối
                        </button>
                        <button
                          onClick={() => handleApproveLeave(req)}
                          className="px-3 py-1.5 text-xs font-bold bg-slate-900 text-white rounded-lg cursor-pointer hover:bg-slate-800"
                        >
                          Chấp Nhận Duyệt
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Danh sách đơn: Nếu là nhân viên thì CHỈ hiển thị đơn của bản thân, nếu là Quản lý thì thấy tất cả */}
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xs">
            <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 font-bold text-xs text-slate-900 dark:text-white uppercase font-mono">
              {isManager ? 'Danh Sách Tất Cả Đơn Xin Nghỉ & Đổi Ca' : `Danh Sách Đơn Của Tôi (${myStaffName})`}
            </div>

            <div className="overflow-x-auto">
              {(() => {
                const displayLeaves = isManager ? leaveList : leaveList.filter(l => l.nhan_vien_id === myStaffId)

                return (
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 uppercase font-mono text-[10px] sm:text-[11px] text-slate-700 dark:text-slate-300">
                      <tr>
                        <th className="py-2.5 px-3.5">Ngày Gửi</th>
                        {isManager && <th className="py-2.5 px-3.5">Nhân Viên</th>}
                        <th className="py-2.5 px-3.5">Loại Đơn</th>
                        <th className="py-2.5 px-3.5">Ngày Xin Nghỉ/Đổi</th>
                        <th className="py-2.5 px-3.5">Lý Do</th>
                        <th className="py-2.5 px-3.5">Trạng Thái</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-sans">
                      {displayLeaves.length === 0 ? (
                        <tr>
                          <td colSpan={isManager ? 6 : 5} className="py-6 text-center text-slate-400 italic">
                            Chưa có đơn xin nghỉ phép nào.
                          </td>
                        </tr>
                      ) : (
                        displayLeaves.map(item => (
                          <tr key={item.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                            <td className="py-2.5 px-3.5 text-slate-400 font-mono text-[11px]">
                              {new Date(item.created_at).toLocaleDateString('vi-VN')}
                            </td>
                            {isManager && <td className="py-2.5 px-3.5 font-bold text-slate-900 dark:text-white">{item.nhan_vien_ten}</td>}
                            <td className="py-2.5 px-3.5 font-semibold text-slate-800 dark:text-slate-200">
                              {item.loai === 'nghi_phep' ? 'Nghỉ Phép' : `Đổi Ca (${item.doi_voi_nv_ten || 'Đồng nghiệp'})`}
                            </td>
                            <td className="py-2.5 px-3.5 font-mono font-bold text-slate-900 dark:text-white">{item.ngay_ap_dung}</td>
                            <td className="py-2.5 px-3.5 text-slate-600 dark:text-slate-400">{item.ly_do}</td>
                            <td className="py-2.5 px-3.5">
                              {item.trang_thai === 'cho_duyet' ? (
                                <span className="bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 text-[10px] font-bold px-2 py-0.5 rounded-full border border-amber-300">
                                  🟡 Chờ Duyệt
                                </span>
                              ) : item.trang_thai === 'da_duyet' ? (
                                <span className="bg-emerald-100 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold px-2 py-0.5 rounded-full border border-emerald-300">
                                  🟢 Đã Duyệt
                                </span>
                              ) : (
                                <span className="bg-rose-100 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 text-[10px] font-bold px-2 py-0.5 rounded-full border border-rose-300">
                                  🔴 Từ Chối {item.ly_do_tu_choi ? `(${item.ly_do_tu_choi})` : ''}
                                </span>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                )
              })()}
            </div>
          </div>
        </div>
      )}

      {/* MODAL TẠO ĐƠN NGHỈ / ĐỔI CA */}
      {showLeaveModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 max-w-md w-full border border-slate-200 dark:border-slate-800 space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Tạo Đơn Xin Nghỉ / Đổi Ca Mới
            </h3>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Loại Đơn</label>
                <select
                  value={leaveType}
                  onChange={(e) => setLeaveType((e.target as HTMLSelectElement).value as 'nghi_phep' | 'doi_ca')}
                  className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-blue-500 bg-white dark:bg-slate-800"
                >
                  <option value="nghi_phep">Xin Nghỉ Phép Hằng Ngày</option>
                  <option value="doi_ca">Xin Đổi Ca Với Đồng Nghiệp</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Ngày Áp Dụng</label>
                <input
                  type="date"
                  value={leaveDate}
                  onChange={(e) => setLeaveDate(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-bold focus:ring-2 focus:ring-blue-500 bg-white dark:bg-slate-800"
                />
              </div>

              {leaveType === 'doi_ca' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Chọn Đồng Nghiệp Muốn Đổi Ca</label>
                  <select
                    value={leaveTargetStaffId}
                    onChange={(e) => setLeaveTargetStaffId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-blue-500 bg-white dark:bg-slate-800"
                  >
                    <option value="">-- Chọn nhân viên --</option>
                    {staffList.filter(s => s.id !== myStaffId).map(s => (
                      <option key={s.id} value={s.id}>{s.ho_ten} ({s.bac_tho || 'Nhân viên'})</option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Lý Do Giải Trình (Tối thiểu 10 ký tự)</label>
                <textarea
                  rows={3}
                  placeholder="Nhập lý do chi tiết..."
                  value={leaveReason}
                  onChange={(e) => setLeaveReason(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-blue-500 bg-white dark:bg-slate-800"
                />
              </div>
            </div>

            <div className="flex justify-end space-x-2 pt-2">
              <button
                onClick={() => setShowLeaveModal(false)}
                className="px-4 py-2 text-xs font-bold text-slate-500 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Hủy
              </button>
              <button
                onClick={handleSubmitLeaveRequest}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold cursor-pointer flex items-center space-x-1"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Gửi Đơn Xin Duyệt</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL TỪ CHỐI ĐƠN */}
      {rejectingLeaveId && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 max-w-md w-full border border-slate-200 dark:border-slate-800 space-y-4 shadow-xl">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Từ Chối Đơn Xin Nghỉ / Đổi Ca
            </h3>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">Lý Do Từ Chối (Bắt buộc)</label>
              <textarea
                rows={3}
                placeholder="Nhập lý do từ chối đơn này..."
                value={rejectReasonPrompt || ''}
                onChange={(e) => setRejectReasonPrompt(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-blue-500 bg-white dark:bg-slate-800"
              />
            </div>

            <div className="flex justify-end space-x-2 pt-2">
              <button
                onClick={() => { setRejectingLeaveId(null); setRejectReasonPrompt(null); }}
                className="px-4 py-2 text-xs font-bold text-slate-500 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Hủy
              </button>
              <button
                onClick={handleRejectLeave}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl text-xs cursor-pointer"
              >
                Xác Nhận Từ Chối
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CHẤM CÔNG BẮT BUỘC ẢNH */}
      <CheckInModal
        isOpen={photoModal.isOpen}
        onClose={() => setPhotoModal(prev => ({ ...prev, isOpen: false }))}
        staffId={photoModal.staffId}
        staffName={photoModal.staffName}
        mode={photoModal.mode}
        shiftInfo={photoModal.shiftInfo}
        initialCa={photoModal.initialCa}
        onConfirm={handleConfirmPhotoAttendance}
      />

      {/* LIGHTBOX XEM ẢNH FULL */}
      {previewImageUrl && (
        <div
          onClick={() => setPreviewImageUrl(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-150 cursor-pointer"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-lg w-full bg-white dark:bg-slate-900 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-2xl p-2"
          >
            <div className="flex items-center justify-between pb-2 px-3 pt-1 border-b border-slate-100 dark:border-slate-800">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Camera className="w-4 h-4 text-brand-gold" />
                <span>Ảnh Xác Thực Chấm Công</span>
              </span>
              <button
                type="button"
                onClick={() => setPreviewImageUrl(null)}
                className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-2 aspect-4/3 max-h-[70vh] flex items-center justify-center bg-slate-950 rounded-xl overflow-hidden mt-2">
              <img
                src={previewImageUrl}
                alt="Ảnh chấm công full"
                className="w-full h-full object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
