'use client'

import React, { useState, useEffect, useMemo } from 'react'
import {
  CalendarDays,
  Clock,
  User,
  Users,
  Search,
  Check,
  Plus,
  CheckSquare,
  Square,
  Calendar,
  X,
  Sparkles,
  Layers,
  Armchair,
} from 'lucide-react'
import {
  NhanVien,
  DichVu,
  NhomDichVu,
  BillData,
  getStoredBills,
  getStoredServices,
  getStoredServiceGroups,
} from '@/lib/bill-store'

export interface BookingFloorModalProps {
  isOpen: boolean
  onClose: () => void
  currentBillId?: string
  currentCustomerName?: string
  staffList: NhanVien[]
  selectedStaffIds: string[]
  serviceGroups: NhomDichVu[]
  serviceCatalog: DichVu[]
  onAssignStaff: (staffId: string, nhomDichVuId: string, selectedServices: DichVu[]) => void
}

interface StaffStationInfo {
  id: string
  staff_name: string
  staff_role: string
  station_name: string
  status: 'SERVING' | 'BOOKED_UPCOMING' | 'AVAILABLE'
  current_customer?: {
    name: string
    start_time: string
    estimated_end: string
    bill_id: string
    service_summary?: string
  }
  upcoming_booking?: {
    name: string
    booking_time: string
    service_summary: string
  }
}

/** Format thời gian hiển thị gọn gàng (HH:mm) chống tràn viền */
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

/** Ngày hôm nay dạng YYYY-MM-DD */
function todayLocalStr(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function BookingFloorModal({
  isOpen,
  onClose,
  currentBillId,
  currentCustomerName,
  staffList,
  selectedStaffIds,
  serviceGroups,
  serviceCatalog,
  onAssignStaff,
}: BookingFloorModalProps) {
  // Lịch hẹn hôm nay
  const [appointments, setAppointments] = useState<Record<string, {
    name: string
    booking_time: string
    service_summary: string
  }>>({})

  // Bills đang phục vụ từ DB
  const [activeBills, setActiveBills] = useState<BillData[]>([])

  // State chọn phân bổ
  const [selectedStaffId, setSelectedStaffId] = useState<string>('')
  const [selectedGroupId, setSelectedGroupId] = useState<string>('')
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([])
  const [serviceSearch, setServiceSearch] = useState<string>('')

  // Tải bills và lịch hẹn
  useEffect(() => {
    if (!isOpen) return
    const storedBills = getStoredBills()
    setActiveBills(storedBills.filter(b => !b.is_deleted && (b.status === 'dang_thuc_hien' || b.status === 'cho_thanh_toan')))

    // Tải appointments
    fetch(`/api/appointments?date=${todayLocalStr()}`)
      .then(res => (res.ok ? res.json() : []))
      .then((rows: unknown) => {
        if (!Array.isArray(rows)) return
        const next: Record<string, { name: string; booking_time: string; service_summary: string }> = {}
        for (const r of rows as Array<{
          nhan_vien_id: string
          gio_bat_dau: string
          gio_ket_thuc: string
          dich_vu: string | null
          trang_thai: string
          khach_hang: { ho_ten: string; sdt: string } | null
        }>) {
          if (!['cho_xac_nhan', 'da_xac_nhan'].includes(r.trang_thai)) continue
          if (next[r.nhan_vien_id]) continue
          next[r.nhan_vien_id] = {
            name: r.khach_hang?.ho_ten || 'Khách hẹn trước',
            booking_time: `${r.gio_bat_dau}–${r.gio_ket_thuc}`,
            service_summary: r.dich_vu || '',
          }
        }
        setAppointments(next)
      })
      .catch(() => undefined)
  }, [isOpen])

  // Chỉ lấy nhân viên đang làm việc (loại bỏ nhân viên đã nghỉ)
  const activeStaffList = useMemo(() => {
    return staffList.filter(s => s.dang_lam_viec !== false)
  }, [staffList])

  // Chọn thợ mặc định khi mở modal
  useEffect(() => {
    if (isOpen && activeStaffList.length > 0 && !selectedStaffId) {
      // Ưu tiên thợ đang rảnh
      const firstAvailable = activeStaffList.find(s => {
        const isServing = activeBills.some(b => b.groups.some(g => g.nhan_vien_id === s.id && g.items.some(i => !i.is_done)))
        return !isServing
      })
      setSelectedStaffId(firstAvailable?.id || activeStaffList[0].id)
    }
  }, [isOpen, activeStaffList, activeBills, selectedStaffId])

  // Tính trạng thái trạm/ghế cho từng KTV
  const stations: StaffStationInfo[] = useMemo(() => {
    const stationNames = ['Bàn Nail 01', 'Bàn Nail 02', 'Ghế Mi 01', 'Phòng Spa 01', 'Phòng Spa 02', 'Bàn Nail 03']
    return activeStaffList.map((st, idx) => {
      const station = stationNames[idx % stationNames.length]
      const servingBill = activeBills.find(b =>
        b.groups.some(g => g.nhan_vien_id === st.id && (g.items.length === 0 || g.items.some(item => !item.is_done)))
      )

      if (servingBill) {
        const group = servingBill.groups.find(g => g.nhan_vien_id === st.id)
        const summary = group?.items.map(i => i.ten_dich_vu).join(' + ')
        return {
          id: st.id,
          staff_name: st.ho_ten,
          staff_role: st.bac_tho || 'KTV',
          station_name: station,
          status: 'SERVING' as const,
          current_customer: {
            name: servingBill.customer_name || 'Khách vãng lai',
            start_time: servingBill.created_at || '',
            estimated_end: servingBill.estimated_end_time || 'Đang thực hiện',
            bill_id: servingBill.id,
            service_summary: summary,
          },
          upcoming_booking: appointments[st.id] || undefined,
        }
      }

      const upcoming = appointments[st.id]
      return {
        id: st.id,
        staff_name: st.ho_ten,
        staff_role: st.bac_tho || 'KTV',
        station_name: station,
        status: upcoming ? ('BOOKED_UPCOMING' as const) : ('AVAILABLE' as const),
        upcoming_booking: upcoming,
      }
    })
  }, [activeStaffList, activeBills, appointments])

  // Đếm số lượng theo trạng thái
  const availableCount = stations.filter(s => s.status === 'AVAILABLE').length
  const servingCount = stations.filter(s => s.status === 'SERVING').length
  const bookedCount = stations.filter(s => s.upcoming_booking).length

  // Thợ được chọn
  const selectedStation = stations.find(s => s.id === selectedStaffId)

  // Xử lý nạp nhanh dịch vụ lịch hẹn
  const handleLoadUpcomingService = () => {
    if (!selectedStation?.upcoming_booking?.service_summary) return
    const summary = selectedStation.upcoming_booking.service_summary.toLowerCase()
    const found = serviceCatalog.find(s => s.ten_dich_vu.toLowerCase() === summary)
    if (found) {
      if (!selectedServiceIds.includes(found.id)) {
        setSelectedServiceIds(prev => [...prev, found.id])
      }
      if (found.nhom_dich_vu_id) {
        setSelectedGroupId(found.nhom_dich_vu_id)
      }
    }
  }

  // Xử lý xác nhận gán vào bill
  const handleConfirm = () => {
    if (!selectedStaffId) return
    const selectedServices = serviceCatalog.filter(s => selectedServiceIds.includes(s.id))
    onAssignStaff(selectedStaffId, selectedGroupId, selectedServices)
    onClose()
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-4xl w-full max-h-[92vh] flex flex-col text-slate-900 dark:text-slate-100 overflow-hidden">
        
        {/* HEADER MODAL */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-800/40">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold border border-blue-200 dark:border-blue-800">
              <Armchair className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <span>Sơ Đồ Ghế & Điều Phối Thợ Vào Hóa Đơn</span>
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Hóa đơn: <strong className="font-mono text-blue-600 dark:text-blue-400">{currentBillId || 'Đang lập'}</strong>
                {currentCustomerName && <span> • Khách: <strong className="text-slate-800 dark:text-slate-200">{currentCustomerName}</strong></span>}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
            title="Đóng modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* SALON KPI STATUS BAR */}
        <div className="px-4 sm:px-6 py-2.5 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 overflow-x-auto text-xs">
          <div className="flex items-center gap-2 sm:gap-4 shrink-0">
            <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 font-bold text-[11px]">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span>{availableCount} Ghế Trống / Sẵn Sàng</span>
            </span>

            <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 font-bold text-[11px]">
              <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
              <span>{servingCount} Đang Phục Vụ</span>
            </span>

            <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 font-bold text-[11px]">
              <span className="w-2 h-2 rounded-full bg-amber-500" />
              <span>{bookedCount} Sắp Có Hẹn</span>
            </span>
          </div>

          <span className="text-[11px] text-slate-500 shrink-0 hidden sm:inline">
            Click vào thợ để phân công vào hóa đơn
          </span>
        </div>

        {/* NỘI DUNG CHÍNH (2 KHU VỰC: LƯỚI GHẾ THỢ & KHU VỰC PHÂN BỔ DỊCH VỤ) */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          
          {/* 1. LƯỚI THỢ VÀ TRẠM GHẾ SALON */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-end">
              <span className="text-[11px] text-slate-500">
                Đang chọn: <strong className="text-blue-600 dark:text-blue-400">{selectedStation?.staff_name || 'Chưa chọn'}</strong>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
              {stations.map((st) => {
                const isSelected = selectedStaffId === st.id
                const isAlreadyInBill = selectedStaffIds.includes(st.id)

                const handleSelectCurrentStation = () => {
                  setSelectedStaffId(st.id)
                  // Tự động kiểm tra nếu thợ có upcoming_booking
                  if (st.upcoming_booking?.service_summary) {
                    const matched = serviceCatalog.find(
                      s => s.ten_dich_vu.toLowerCase() === (st.upcoming_booking?.service_summary || '').toLowerCase()
                    )
                    if (matched) {
                      setSelectedServiceIds([matched.id])
                      if (matched.nhom_dich_vu_id) setSelectedGroupId(matched.nhom_dich_vu_id)
                    }
                  }
                }

                return (
                  <div
                    key={st.id}
                    onClick={handleSelectCurrentStation}
                    className={`p-3 rounded-xl border text-left cursor-pointer transition-all flex flex-col justify-between space-y-2 relative ${
                      isSelected
                        ? 'bg-blue-50/70 dark:bg-blue-950/40 border-blue-600 ring-2 ring-blue-600 shadow-sm'
                        : isAlreadyInBill
                        ? 'bg-slate-50/90 dark:bg-slate-800/50 border-slate-200 dark:border-slate-800 hover:border-blue-400'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-blue-400 shadow-2xs'
                    }`}
                  >
                    {/* Header trạm & huy hiệu trạng thái */}
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[11px] font-mono font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-700">
                        {st.station_name}
                      </span>

                      {st.status === 'AVAILABLE' && (
                        <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
                          SẴN SÀNG
                        </span>
                      )}

                      {st.status === 'SERVING' && (
                        <span className="text-[10px] font-bold text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40 px-2 py-0.5 rounded-full border border-blue-200 dark:border-blue-800 flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-ping" />
                          <span>ĐANG LÀM</span>
                        </span>
                      )}

                      {st.status === 'BOOKED_UPCOMING' && (
                        <span className="text-[10px] font-bold text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded-full border border-amber-200 dark:border-amber-800">
                          SẮP CÓ HẸN
                        </span>
                      )}
                    </div>

                    {/* Tên thợ & avatar */}
                    <div className="flex items-center space-x-2.5">
                      <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300 font-extrabold text-xs flex items-center justify-center border border-blue-200 dark:border-blue-800 shrink-0">
                        {st.staff_name.charAt(0)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between">
                          <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                            {st.staff_name}
                          </h4>
                          {isAlreadyInBill && (
                            <span className="text-[9px] font-bold text-blue-600 bg-blue-100/80 dark:bg-blue-900/40 px-1.5 py-0.5 rounded">
                              Đã trong bill
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-slate-500">{st.staff_role}</span>
                      </div>
                    </div>

                    {/* Thông tin đang làm (nếu SERVING) */}
                    {st.current_customer && (
                      <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-[11px] space-y-0.5">
                        <div className="flex items-center justify-between gap-1 text-slate-700 dark:text-slate-300 font-medium">
                          <span className="truncate">Khách: <strong>{st.current_customer.name}</strong></span>
                          <span className="font-mono text-[10px] text-blue-600 dark:text-blue-400 shrink-0">
                            {formatShortTime(st.current_customer.start_time)}
                          </span>
                        </div>
                        {st.current_customer.service_summary && (
                          <p className="text-[10px] text-slate-500 truncate">
                            💅 {st.current_customer.service_summary}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Thông tin lịch hẹn sắp tới (nếu có) */}
                    {st.upcoming_booking && (
                      <div className="p-2 rounded-lg bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-[11px] space-y-0.5 text-amber-900 dark:text-amber-200">
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-semibold truncate">📅 {st.upcoming_booking.name}</span>
                          <span className="text-[10px] font-mono shrink-0">{st.upcoming_booking.booking_time}</span>
                        </div>
                        <p className="text-[10px] text-amber-700 dark:text-amber-400 truncate">
                          DV: {st.upcoming_booking.service_summary || 'Chưa chọn'}
                        </p>
                      </div>
                    )}

                    {/* Nút hành động Chọn thợ theo hình 2 của Sếp */}
                    <div className="flex items-center justify-between pt-1 border-t border-slate-100 dark:border-slate-800/60 mt-0.5">
                      <span className="text-[10px] text-slate-400">
                        {isSelected ? 'Đang điều phối' : ''}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          handleSelectCurrentStation()
                        }}
                        className={`px-3 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${
                          isSelected
                            ? 'bg-blue-600 text-white shadow-xs'
                            : 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-700 hover:bg-blue-50 dark:hover:bg-blue-900/40'
                        }`}
                      >
                        {isSelected ? (
                          <>
                            <Check className="w-3 h-3 stroke-[2.5]" />
                            <span>Đã chọn</span>
                          </>
                        ) : (
                          <span>Chọn</span>
                        )}
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* 2. KHU VỰC PHÂN BỔ DỊCH VỤ CHO THỢ ĐÃ CHỌN */}
          {selectedStation && (
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-3.5">
              
              {/* Tiêu đề & Tên thợ */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-slate-200 dark:border-slate-700">
                <div>
                  <h4 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-amber-500" />
                    <span>Phân Công Cho: {selectedStation.staff_name} ({selectedStation.staff_role})</span>
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    Chọn nhóm và các dịch vụ thợ sẽ phụ trách trong hóa đơn này
                  </p>
                </div>

                {/* Nút nạp nhanh nếu có lịch hẹn */}
                {selectedStation.upcoming_booking?.service_summary && (
                  <button
                    type="button"
                    onClick={handleLoadUpcomingService}
                    className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shrink-0 cursor-pointer shadow-2xs transition-colors flex items-center gap-1"
                  >
                    <span>⚡ Nạp DV Hẹn Trước ({selectedStation.upcoming_booking.service_summary})</span>
                  </button>
                )}
              </div>

              {/* Bộ chọn Nhóm Dịch Vụ */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1">
                  <Layers className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  <span>Chọn Nhóm Dịch Vụ:</span>
                </span>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedGroupId('')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer border transition-colors ${
                      selectedGroupId === ''
                        ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
                        : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600'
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
                          ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
                          : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600'
                      }`}
                    >
                      {grp.ten_nhom}
                    </button>
                  ))}
                </div>
              </div>

              {/* Bộ chọn Dịch Vụ Cụ Thể */}
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    Chọn Dịch Vụ Cụ Thể ({selectedServiceIds.length} đã chọn):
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

                {/* Input Search Dịch Vụ */}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={serviceSearch}
                    onChange={(e) => setServiceSearch(e.target.value)}
                    placeholder="Tìm dịch vụ theo tên..."
                    className="w-full pl-8 pr-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                  />
                </div>

                {/* Danh sách Dịch Vụ - Hiển thị toàn bộ, KHÔNG lọc theo nhóm dịch vụ theo chỉ đạo của Sếp */}
                <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
                  {serviceCatalog
                    .filter(s => {
                      if (s.da_xoa) return false
                      if (serviceSearch.trim()) {
                        return s.ten_dich_vu.toLowerCase().includes(serviceSearch.toLowerCase())
                      }
                      return true
                    })
                    .map((svc) => {
                      const isChecked = selectedServiceIds.includes(svc.id)
                      return (
                        <div
                          key={svc.id}
                          onClick={() => {
                            if (isChecked) {
                              setSelectedServiceIds(prev => prev.filter(id => id !== svc.id))
                            } else {
                              setSelectedServiceIds(prev => [...prev, svc.id])
                            }
                          }}
                          className={`p-2 rounded-lg border text-xs flex items-center justify-between cursor-pointer transition-colors ${
                            isChecked
                              ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-500 font-semibold text-blue-900 dark:text-blue-200'
                              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600 text-slate-800 dark:text-slate-200'
                          }`}
                        >
                          <div className="flex items-center space-x-2 min-w-0">
                            {isChecked ? (
                              <CheckSquare className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                            ) : (
                              <Square className="w-4 h-4 text-slate-400 shrink-0" />
                            )}
                            <span className="truncate">{svc.ten_dich_vu}</span>
                            {svc.thoi_luong_phut && (
                              <span className="text-[10px] text-slate-400 shrink-0 font-normal">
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
          )}

        </div>

        {/* FOOTER NÚT HÀNH ĐỘNG */}
        <div className="px-4 sm:px-6 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between bg-white dark:bg-slate-900">
          <span className="text-[11px] text-slate-500">
            {selectedStation ? (
              <span>Gán thợ: <strong className="text-blue-600 dark:text-blue-400">{selectedStation.staff_name}</strong> {selectedServiceIds.length > 0 ? `(${selectedServiceIds.length} dịch vụ)` : '(Chưa chọn dịch vụ)'}</span>
            ) : (
              <span className="italic text-amber-600">Vui lòng chọn 1 thợ</span>
            )}
          </span>

          <div className="flex items-center space-x-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-xl cursor-pointer transition-colors"
            >
              Đóng
            </button>
            <button
              type="button"
              disabled={!selectedStaffId}
              onClick={handleConfirm}
              className={`px-5 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer shadow-sm ${
                selectedStaffId
                  ? 'bg-blue-600 hover:bg-blue-700 text-white'
                  : 'bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
              }`}
            >
              ⚡ Gán Vào Hóa Đơn {selectedServiceIds.length > 0 ? `(${selectedServiceIds.length} DV)` : ''}
            </button>
          </div>
        </div>

      </div>
    </div>
  )
}
