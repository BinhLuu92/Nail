'use client'

import { useState, useEffect } from 'react'
import {
  TrendingUp,
  FileSpreadsheet,
  Percent,
  ShieldCheck,
  DollarSign,
  PenTool,
  Sparkles,
  Lock,
  Unlock,
  CheckCircle2,
  AlertTriangle,
  Scale,
  Calendar,
  History,
  FileText,
  Clock,
  ArrowRightLeft
} from 'lucide-react'
import {
  getStoredBills,
  BillData,
  getStoredStaff,
  getStoredMonthlyCosts,
  saveStoredMonthlyCosts,
  NhanVien,
  ChiPhiThang
} from '@/lib/bill-store'
import * as XLSX from 'xlsx'

import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { useCurrentUser } from '@/hooks/useCurrentUser'
import {
  useBillsQuery,
  useChotSoQuery,
  usePerformChotSoMutation,
  useMoChotSoMutation,
  useCanDoiKeToanQuery
} from '@/hooks/use-queries'
import { isClientRecordLocked, getEndOfMonthTimestamp } from '@/lib/chot-so-utils'
import { tinhDoanhThuBill } from '@/lib/bill-revenue'

import { useToast } from '@/components/ui/Toast'
export default function FinancialReportPage() {
  const { user: currentUser, loading: userLoading } = useCurrentUser()
  const { data: serverBills, isLoading: isBillsLoading } = useBillsQuery()
  const { data: chotSoRecords = [] } = useChotSoQuery()
  const performChotSo = usePerformChotSoMutation()
  const moChotSo = useMoChotSoMutation()

  const [activeTab, setActiveTab] = useState<'loi-nhuan' | 'chot-so' | 'can-doi'>('loi-nhuan')
  const [selectedMonth, setSelectedMonth] = useState('')
  const [bills, setBills] = useState<BillData[]>(() => getStoredBills())

  // Balance sheet query hook
  const { data: canDoiData, isLoading: isCanDoiLoading } = useCanDoiKeToanQuery(selectedMonth)

  // Chốt sổ modal & notes states
  const [showConfirmChotSoModal, setShowConfirmChotSoModal] = useState(false)
  const [chotSoGhiChu, setChotSoGhiChu] = useState('')
  const [showMoChotSoModal, setShowMoChotSoModal] = useState(false)
  const [moChotSoLyDo, setMoChotSoLyDo] = useState('')

  useEffect(() => {
    if (serverBills) {
      setBills(serverBills)
    }
  }, [serverBills])
  
  const [staffList, setStaffList] = useState<NhanVien[]>([])
  const [monthlyCosts, setMonthlyCosts] = useState<ChiPhiThang[]>([])

  // Operating costs input states
  const [luongCung, setLuongCung] = useState<number>(0)
  const [vatTuTieuHao, setVatTuTieuHao] = useState<number>(0)
  const [chiPhiCoDinh, setChiPhiCoDinh] = useState<number>(0)
  const [ghiChu, setGhiChu] = useState<string>('')

  // Toast

  const { showToast: pushToast } = useToast()
  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => pushToast(message, type)

  // Setup current month on mount
  useEffect(() => {
    const now = new Date()
    const defaultMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
    setSelectedMonth(defaultMonth)
    
    setBills(getStoredBills())
    setStaffList(getStoredStaff().filter(nv => nv.dang_lam_viec))
    setMonthlyCosts(getStoredMonthlyCosts())

    const handleBillsUpdate = () => setBills(getStoredBills())
    const handleStaffUpdate = () => setStaffList(getStoredStaff().filter(nv => nv.dang_lam_viec))
    const handleCostsUpdate = () => setMonthlyCosts(getStoredMonthlyCosts())

    window.addEventListener('storage_bills_updated', handleBillsUpdate)
    window.addEventListener('storage_staff_updated', handleStaffUpdate)
    window.addEventListener('storage_monthly_costs_updated', handleCostsUpdate)

    return () => {
      window.removeEventListener('storage_bills_updated', handleBillsUpdate)
      window.removeEventListener('storage_staff_updated', handleStaffUpdate)
      window.removeEventListener('storage_monthly_costs_updated', handleCostsUpdate)
    }
  }, [])

  // Check lock status for selected month
  const monthLockInfo = isClientRecordLocked(selectedMonth, chotSoRecords)
  const currentMonthClosedRecord = chotSoRecords.find(r => r.thang === selectedMonth && r.trang_thai === 'da_chot')

  // Load monthly costs
  useEffect(() => {
    if (!selectedMonth) return
    const existing = monthlyCosts.find(c => c.thang === selectedMonth)
    if (existing) {
      setLuongCung(existing.luong_cung)
      setVatTuTieuHao(existing.vat_tu_tieu_hao)
      setChiPhiCoDinh(existing.chi_phi_co_dinh)
      setGhiChu(existing.ghi_chu || '')
    } else {
      setLuongCung(0)
      setVatTuTieuHao(0)
      setChiPhiCoDinh(0)
      setGhiChu('')
    }
  }, [selectedMonth, monthlyCosts])

  // Save changes to monthly costs
  const handleSaveCosts = (newLuong: number, newVatTu: number, newChiPhi: number, newGhiChu: string) => {
    if (!selectedMonth) return
    if (monthLockInfo.isLocked) {
      showToast(monthLockInfo.lockMessage || 'Tháng này đã chốt sổ, không được sửa chi phí!', 'error')
      return
    }

    const updatedCosts = [...monthlyCosts]
    const existingIndex = updatedCosts.findIndex(c => c.thang === selectedMonth)
    
    const newRecord: ChiPhiThang = {
      id: existingIndex > -1 ? updatedCosts[existingIndex].id : `cost-${Date.now()}`,
      thang: selectedMonth,
      luong_cung: newLuong,
      vat_tu_tieu_hao: newVatTu,
      chi_phi_co_dinh: newChiPhi,
      ghi_chu: newGhiChu.trim() || undefined,
      updated_at: new Date().toISOString(),
    }

    if (existingIndex > -1) {
      updatedCosts[existingIndex] = newRecord
    } else {
      updatedCosts.push(newRecord)
    }

    setMonthlyCosts(updatedCosts)
    saveStoredMonthlyCosts(updatedCosts).catch((err: unknown) =>
      showToast(err instanceof Error ? err.message : 'Lưu chi phí tháng thất bại', 'error')
    )
  }

  // Calculate standard payroll sum from staff list
  const catalogSalarySum = staffList.reduce((sum, nv) => sum + (nv.luong_cung || 0), 0)

  const handleApplyCatalogSalaries = () => {
    if (monthLockInfo.isLocked) {
      showToast(monthLockInfo.lockMessage || 'Tháng này đã chốt sổ, không được sửa chi phí!', 'error')
      return
    }
    setLuongCung(catalogSalarySum)
    handleSaveCosts(catalogSalarySum, vatTuTieuHao, chiPhiCoDinh, ghiChu)
    showToast('Đã áp dụng tổng lương cứng từ danh mục nhân viên!')
  }

  // Bills filter by month
  const validBills = bills.filter(b => {
    if (b.is_deleted) return false
    if (b.status !== 'da_thanh_toan' && b.status !== 'da_hoan_tien') return false
    if (!b.created_at) return false
    const d = new Date(b.created_at)
    if (isNaN(d.getTime())) return false
    
    const [year, month] = selectedMonth.split('-').map(Number)
    return d.getFullYear() === year && (d.getMonth() + 1) === month
  })

  // Dynamic calculations
  let totalRevenue = 0
  let totalCommission = 0

  validBills.forEach(b => {
    // Bill điều chỉnh hoàn tiền trả số âm (doanh thu & hoa hồng đều giảm)
    totalRevenue += tinhDoanhThuBill(b)
    totalCommission += b.groups.reduce((sum, g) => sum + (g.hoa_hong || 0), 0)
  })

  const loiNhuanThuan = totalRevenue - totalCommission - luongCung - vatTuTieuHao - chiPhiCoDinh

  // Payroll data
  const staffPayrollData = staffList.map(nv => {
    // Cộng mọi nhóm của KTV trong bill (1 KTV có thể làm nhiều nhóm trong cùng bill)
    const commission = validBills.reduce((sum, b) => {
      return sum + b.groups.filter(group => group.nhan_vien_id === nv.id).reduce((s, g) => s + (g.hoa_hong || 0), 0)
    }, 0)
    
    const baseSalary = nv.luong_cung || 0
    
    return {
      id: nv.id,
      ten: nv.ho_ten,
      luong: baseSalary,
      hoaHong: commission,
      tong: baseSalary + commission
    }
  })

  // Action Handlers for Chốt Sổ
  const handleExecuteChotSo = async () => {
    if (!selectedMonth) return
    try {
      await performChotSo.mutateAsync({
        thang: selectedMonth,
        nguoi_chot_id: currentUser?.id || 'acc-admin',
        nguoi_chot_ten: currentUser?.ho_ten || 'Chủ tiệm',
        ghi_chu: chotSoGhiChu.trim() || `Chốt sổ định kỳ tháng ${selectedMonth}`,
      })
      setShowConfirmChotSoModal(false)
      setChotSoGhiChu('')
      showToast(`Đã chốt sổ thành công tháng ${selectedMonth}! Các phát sinh trước 23:59:59 ngày cuối tháng đã bị KHÓA.`, 'success')
    } catch (err: any) {
      showToast(err.message || 'Lỗi khi thực hiện chốt sổ', 'error')
    }
  }

  const handleToggleMoChotSo = async () => {
    if (!selectedMonth) return
    try {
      await moChotSo.mutateAsync({
        thang: selectedMonth,
        trang_thai: currentMonthClosedRecord ? 'mo_chot' : 'da_chot',
        nguoi_thuc_hien: currentUser?.ho_ten || 'Chủ tiệm',
        ly_do: moChotSoLyDo.trim() || 'Thay đổi điều chỉnh kế toán',
      })
      setShowMoChotSoModal(false)
      setMoChotSoLyDo('')
      showToast(currentMonthClosedRecord ? `Đã MỞ CHỐT SỔ tháng ${selectedMonth}` : `Đã TÁI CHỐT SỔ tháng ${selectedMonth}`, 'info')
    } catch (err: any) {
      showToast(err.message || 'Lỗi cập nhật trạng thái chốt sổ', 'error')
    }
  }

  // Export Excel Handler for Payroll & Income Statement
  const handleExportExcelPayroll = () => {
    if (!selectedMonth) return

    const sheetDoanhThu = [
      ['BÁO CÁO DOANH THU & CHI PHÍ TỔNG HỢP'],
      [`Tháng hoạt động: ${selectedMonth}`],
      [`Trạng thái chốt sổ: ${monthLockInfo.isLocked ? 'ĐÃ CHỐT SỔ (Khóa)' : 'Đang mở'}`],
      [''],
      ['Khoản mục', 'Số tiền (VND)', 'Ghi chú'],
      ['1. Doanh thu thuần', totalRevenue, 'Đã khấu trừ voucher & hoàn tiền'],
      ['2. Chi phí hoa hồng thợ', totalCommission, 'Tổng hoa hồng trích từ hóa đơn'],
      ['3. Lương cứng nhân viên', luongCung, 'Quỹ lương cứng tháng chốt'],
      ['4. Vật tư tiêu hao', vatTuTieuHao, 'Chi phí sơn, nhíp, keo, gel...'],
      ['5. Chi phí cố định', chiPhiCoDinh, 'Mặt bằng, điện nước, mạng...'],
      ['LỢI NHUẬN RÒNG', loiNhuanThuan, 'Doanh thu − Toàn bộ chi phí'],
    ]

    const sheetBangLuong = [
      ['BẢNG TÍNH LƯƠNG NHÂN VIÊN'],
      [`Tháng: ${selectedMonth}`],
      [''],
      ['Tên nhân viên', 'Lương cứng (VND)', 'Hoa hồng nhận (VND)', 'Tổng thu nhập (VND)'],
      ...staffPayrollData.map(p => [p.ten, p.luong, p.hoaHong, p.tong]),
      ['Tổng cộng', staffPayrollData.reduce((s, p) => s + p.luong, 0), staffPayrollData.reduce((s, p) => s + p.hoaHong, 0), staffPayrollData.reduce((s, p) => s + p.tong, 0)]
    ]

    const sheetBills = [
      ['DANH SÁCH HÓA ĐƠN CHỐT DOANH THU'],
      [`Tháng: ${selectedMonth}`],
      [''],
      ['Mã Bill', 'Khách hàng', 'Số điện thoại', 'Thời gian chốt', 'Phải thu (VND)', 'Hoa hồng (VND)', 'Trạng thái'],
      ...validBills.map(b => {
        const sub = b.groups.reduce((sum, g) => sum + g.items.reduce((iSum, item) => iSum + item.so_luong * item.gia_thuc_thu, 0), 0)
        const disc = b.discount_type === 'PERCENT' ? Math.round((sub * b.discount_amount) / 100) : b.discount_amount
        const vch = b.discount_voucher || 0
        const deposit = b.use_deposit ? Math.min(b.customer_deposit, sub - disc - vch) : 0
        const paid = Math.max(0, sub - disc - vch - deposit)
        const comm = b.groups.reduce((sum, g) => sum + (g.hoa_hong || 0), 0)

        return [
          b.id,
          b.customer_name,
          b.customer_phone,
          b.updated_at ? new Date(b.updated_at).toLocaleString('vi-VN') : '',
          paid,
          comm,
          b.status === 'da_hoan_tien' ? 'Hoàn tiền' : 'Đã thanh toán'
        ]
      })
    ]

    const wb = XLSX.utils.book_new()
    const ws1 = XLSX.utils.aoa_to_sheet(sheetDoanhThu)
    const ws2 = XLSX.utils.aoa_to_sheet(sheetBangLuong)
    const ws3 = XLSX.utils.aoa_to_sheet(sheetBills)

    XLSX.utils.book_append_sheet(wb, ws1, 'Doanh Thu')
    XLSX.utils.book_append_sheet(wb, ws2, 'Bảng Lương')
    XLSX.utils.book_append_sheet(wb, ws3, 'Chi Tiết Bill')

    XLSX.writeFile(wb, `BaoCaoTaiChinh_${selectedMonth}.xlsx`)
    showToast(`Đã xuất báo cáo Excel thành công cho tháng ${selectedMonth}!`)
  }

  // Export Excel Handler for Balance Sheet (Bảng cân đối kế toán)
  const handleExportExcelCanDoi = () => {
    if (!canDoiData) return

    const sheetCanDoi = [
      ['BẢNG CÂN ĐỐI KẾ TOÁN (TRIAL BALANCE & BALANCE SHEET)'],
      [`Kỳ kế toán: Tháng ${canDoiData.thang}`],
      [`Từ ngày: ${new Date(canDoiData.tu_ngay).toLocaleDateString('vi-VN')} đến ngày: ${new Date(canDoiData.den_ngay).toLocaleDateString('vi-VN')}`],
      [`Trạng thái kiểm soát: ${canDoiData.is_balanced ? 'CÂN ĐỐI 100% (Khớp dữ liệu)' : 'Chưa cân đối'}`],
      [''],
      ['Mã TK', 'Tên Khoản Mục Kế Toán', 'Đầu Kỳ - Nợ (VND)', 'Đầu Kỳ - Có (VND)', 'Phát Sinh - Nợ (VND)', 'Phát Sinh - Có (VND)', 'Cuối Kỳ - Nợ (VND)', 'Cuối Kỳ - Có (VND)'],
      ...canDoiData.rows.map(r => [
        r.ma_tk,
        r.ten_tk,
        r.dau_ky_no,
        r.dau_ky_co,
        r.phat_sinh_no,
        r.phat_sinh_co,
        r.cuoi_ky_no,
        r.cuoi_ky_co
      ]),
      [
        'TỔNG CỘNG',
        '',
        canDoiData.tong_dau_ky_no,
        canDoiData.tong_dau_ky_co,
        canDoiData.tong_phat_sinh_no,
        canDoiData.tong_phat_sinh_co,
        canDoiData.tong_cuoi_ky_no,
        canDoiData.tong_cuoi_ky_co
      ]
    ]

    const wb = XLSX.utils.book_new()
    const ws = XLSX.utils.aoa_to_sheet(sheetCanDoi)
    XLSX.utils.book_append_sheet(wb, ws, 'Bang Can Doi Ke Toan')
    XLSX.writeFile(wb, `BangCanDoiKeToan_${selectedMonth}.xlsx`)
    showToast(`Đã xuất Bảng cân đối kế toán Excel cho tháng ${selectedMonth}!`)
  }

  if (userLoading || (isBillsLoading && bills.length === 0)) {
    return <LoadingSpinner label="Đang tải dữ liệu báo cáo tài chính & chốt sổ..." minHeight="min-h-[400px]" />
  }

  if (!currentUser || currentUser.vai_tro !== 'chu_tiem') {
    return (
      <div className="p-8 text-center max-w-md mx-auto my-12 bg-surface rounded-2xl border border-line space-y-3">
        <h2 className="text-base font-extrabold text-rose-600 font-beauty">Không Có Quyền Truy Cập</h2>
        <p className="text-xs text-muted">Chỉ Chủ tiệm mới có quyền xem Báo cáo tài chính, Chốt sổ định kỳ & Bảng cân đối kế toán.</p>
      </div>
    )
  }

  return (
    <div className="space-y-6 pb-12">

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2 text-brand-gold mb-1">
            <TrendingUp className="w-4 h-4 text-brand-gold" />
            <span className="text-xs uppercase font-bold tracking-wider font-mono">THS-007 • BÁO CÁO & LỢI NHUẬN</span>
          </div>
          <h2 className="text-xl font-semibold text-foreground font-beauty">
            Báo Cáo Tài Chính & Bảng Cân Đối
          </h2>
          <p className="text-xs sm:text-sm text-muted font-medium mt-1">
            Quản lý Lợi nhuận, Chốt sổ định kỳ hàng tháng và Bảng cân đối kế toán (Đầu kỳ − Phát sinh − Cuối kỳ).
          </p>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="bg-surface border border-rose-200 rounded-xl px-3 py-2 text-xs text-foreground focus:outline-none w-1/2 sm:w-auto cursor-pointer font-bold"
          />
          {activeTab === 'can-doi' ? (
            <button
              onClick={handleExportExcelCanDoi}
              className="btn-outline flex items-center justify-center space-x-2 px-4 py-2.5 text-xs font-bold rounded-xl transition-all w-1/2 sm:w-auto cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 shrink-0" />
              <span className="truncate">Xuất Cân Đối Excel</span>
            </button>
          ) : (
            <button
              onClick={handleExportExcelPayroll}
              className="btn-outline flex items-center justify-center space-x-2 px-4 py-2.5 text-xs font-bold rounded-xl transition-all w-1/2 sm:w-auto cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 shrink-0" />
              <span className="truncate">Xuất Báo Cáo Excel</span>
            </button>
          )}
        </div>
      </div>

      {/* Lock Banner if Month is Closed */}
      {monthLockInfo.isLocked && (
        <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-in fade-in duration-300">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-amber-900">
                  THÁNG {selectedMonth} ĐÃ CHỐT SỔ
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-200 text-amber-900">
                  Chế độ Chỉ Xem (Read-only)
                </span>
              </div>
              <p className="text-xs text-amber-800 font-medium mt-0.5">
                Các phát sinh từ 23:59:59 ngày {currentMonthClosedRecord ? new Date(currentMonthClosedRecord.ngay_cuoi_thang).toLocaleDateString('vi-VN') : ''} trở về trước đã được chốt số bởi{' '}
                <strong className="font-bold">{currentMonthClosedRecord?.nguoi_chot_ten || 'Chủ tiệm'}</strong> vào{' '}
                {currentMonthClosedRecord ? new Date(currentMonthClosedRecord.ngay_chot).toLocaleString('vi-VN') : ''}. Dữ liệu không thể sửa/xóa.
              </p>
            </div>
          </div>
          {currentUser.vai_tro === 'chu_tiem' && (
            <button
              onClick={() => setShowMoChotSoModal(true)}
              className="px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold shrink-0 transition-all flex items-center space-x-1.5 cursor-pointer"
            >
              <Unlock className="w-3.5 h-3.5" />
              <span>Mở Chốt Sổ</span>
            </button>
          )}
        </div>
      )}

      {/* Tabs Navigation */}
      <div className="flex border-b border-line space-x-2 overflow-x-auto pb-1">
        <button
          onClick={() => setActiveTab('loi-nhuan')}
          className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'loi-nhuan'
              ? 'bg-zinc-900 text-amber-400'
              : 'text-muted hover:bg-rose-50/50 hover:text-foreground'
          }`}
        >
          <TrendingUp className="w-4 h-4 text-brand-gold" />
          <span>Lợi Nhuận & Chi Phí Vận Hành</span>
        </button>

        <button
          onClick={() => setActiveTab('chot-so')}
          className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer whitespace-nowrap relative ${
            activeTab === 'chot-so'
              ? 'bg-zinc-900 text-amber-400'
              : 'text-muted hover:bg-rose-50/50 hover:text-foreground'
          }`}
        >
          <Lock className="w-4 h-4 text-brand-gold" />
          <span>Chốt Sổ Định Kỳ</span>
          {monthLockInfo.isLocked && (
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping absolute top-2 right-2"></span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('can-doi')}
          className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'can-doi'
              ? 'bg-zinc-900 text-amber-400'
              : 'text-muted hover:bg-rose-50/50 hover:text-foreground'
          }`}
        >
          <Scale className="w-4 h-4 text-brand-gold" />
          <span>Bảng Cân Đối Kế Toán</span>
        </button>
      </div>

      {/* TAB 1: LỢI NHUẬN & CHI PHÍ VẬN HÀNH */}
      {activeTab === 'loi-nhuan' && (
        <div className="space-y-6 animate-in fade-in duration-300">
          {/* Net Profit Summary Card */}
          <div className="glass-panel p-6 rounded-xl bg-gradient-to-r from-white via-silk-cream/10 to-rose-pearl/5 space-y-2 border border-line">
            <span className="text-xs uppercase font-bold text-rose-600 tracking-wider flex items-center space-x-1">
              <Percent className="w-4 h-4 text-brand-gold" />
              <span>LỢI NHUẬN THUẦN THÁNG {selectedMonth}</span>
            </span>
            <h3 className="text-2xl sm:text-4xl font-black text-emerald-600 font-mono tracking-tight break-all">
              {loiNhuanThuan.toLocaleString()} <span className="text-xs sm:text-base font-semibold">VND</span>
            </h3>
            <p className="text-xs text-muted font-medium">
              Tỷ suất lợi nhuận ròng: {totalRevenue > 0 ? ((loiNhuanThuan / totalRevenue) * 100).toFixed(1) : 0}% trên tổng doanh thu thuần ({totalRevenue.toLocaleString()} đ).
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            
            {/* Operating Costs Input Section */}
            <div className="lg:col-span-5 bg-surface p-6 rounded-xl border border-line space-y-4">
              <h3 className="text-sm font-bold text-foreground flex items-center space-x-2 border-b border-line pb-2">
                <PenTool className="w-4.5 h-4.5 text-rose-600" />
                <span>Khai Báo Chi Phí Vận Hành</span>
                {monthLockInfo.isLocked && (
                  <span className="text-[10px] text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full font-bold ml-auto">
                    Khóa chỉnh sửa
                  </span>
                )}
              </h3>

              <div className="space-y-3.5 text-xs">
                <div className="space-y-1">
                  <div className="flex justify-between items-center">
                    <label className="font-semibold text-muted block">1. Lương Cứng Nhân Viên</label>
                    {!monthLockInfo.isLocked && (
                      <button 
                        onClick={handleApplyCatalogSalaries}
                        className="text-[10px] text-rose-600 hover:underline font-bold cursor-pointer"
                      >
                        Áp dụng nhanh: {catalogSalarySum.toLocaleString()}đ
                      </button>
                    )}
                  </div>
                  <input
                    type="number"
                    disabled={monthLockInfo.isLocked}
                    value={luongCung || ''}
                    onChange={(e) => {
                      const val = Number(e.target.value)
                      setLuongCung(val)
                      handleSaveCosts(val, vatTuTieuHao, chiPhiCoDinh, ghiChu)
                    }}
                    placeholder="Nhập tổng lương cứng..."
                    className="w-full bg-page border border-line rounded-lg px-3 py-2 text-foreground focus:outline-none disabled:opacity-60 disabled:cursor-not-allowed"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-muted block">2. Chi Phí Vật Tư Tiêu Hao</label>
                  <input
                    type="number"
                    disabled={monthLockInfo.isLocked}
                    value={vatTuTieuHao || ''}
                    onChange={(e) => {
                      const val = Number(e.target.value)
                      setVatTuTieuHao(val)
                      handleSaveCosts(luongCung, val, chiPhiCoDinh, ghiChu)
                    }}
                    placeholder="Sơn, đá, keo dán, dung dịch..."
                    className="w-full bg-page border border-line rounded-lg px-3 py-2 text-foreground focus:outline-none disabled:opacity-60 disabled:cursor-not-allowed"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-muted block">3. Chi Phí Cố Định</label>
                  <input
                    type="number"
                    disabled={monthLockInfo.isLocked}
                    value={chiPhiCoDinh || ''}
                    onChange={(e) => {
                      const val = Number(e.target.value)
                      setChiPhiCoDinh(val)
                      handleSaveCosts(luongCung, vatTuTieuHao, val, ghiChu)
                    }}
                    placeholder="Thuê mặt bằng, điện nước, internet..."
                    className="w-full bg-page border border-line rounded-lg px-3 py-2 text-foreground focus:outline-none disabled:opacity-60 disabled:cursor-not-allowed"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-muted block">Ghi chú bổ sung</label>
                  <input
                    type="text"
                    disabled={monthLockInfo.isLocked}
                    value={ghiChu}
                    onChange={(e) => {
                      const val = e.target.value
                      setGhiChu(val)
                      handleSaveCosts(luongCung, vatTuTieuHao, chiPhiCoDinh, val)
                    }}
                    placeholder="Ví dụ: Đã trả mặt bằng tháng này..."
                    className="w-full bg-page border border-line rounded-lg px-3 py-2 text-foreground focus:outline-none disabled:opacity-60 disabled:cursor-not-allowed"
                  />
                </div>
              </div>
            </div>

            {/* Operating Costs Financial Breakdown Table */}
            <div className="lg:col-span-7 bg-surface p-6 rounded-xl border border-line space-y-4">
              <h3 className="text-sm font-bold text-foreground font-beauty border-b border-line pb-2">
                Chi Tiết Cấu Thành Báo Cáo Lợi Nhuận
              </h3>

              <div className="space-y-3 text-xs">
                {/* Doanh thu */}
                <div className="p-4 rounded-xl bg-page border border-line flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
                  <div className="space-y-1">
                    <span className="font-bold text-foreground text-xs sm:text-sm block">1. Doanh Thu Thuần</span>
                    <span className="text-muted text-[11px] block leading-relaxed">
                      Tổng doanh thu thực tế ghi nhận từ POS ({validBills.length} hóa đơn chốt)
                    </span>
                    <span className="text-[10px] text-brand-gold font-bold block">
                      * Đã khấu trừ Voucher và các khoản Hoàn tiền, không tính hóa đơn đã bị Xóa.
                    </span>
                  </div>
                  <span className="text-sm sm:text-base font-extrabold text-emerald-600 font-mono shrink-0 sm:text-right">
                    +{totalRevenue.toLocaleString()} đ
                  </span>
                </div>

                {/* Hoa hồng */}
                <div className="p-4 rounded-xl bg-page border border-line flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
                  <div className="space-y-1">
                    <span className="font-bold text-foreground text-xs sm:text-sm block">2. Tổng Hoa Hồng Nhân viên</span>
                    <span className="text-muted text-[11px] block leading-relaxed">
                      Tổng hoa hồng trích trả cho kỹ thuật viên từ các dịch vụ thực tế
                    </span>
                  </div>
                  <span className="text-sm sm:text-base font-extrabold text-rose-600 font-mono shrink-0 sm:text-right">
                    -{totalCommission.toLocaleString()} đ
                  </span>
                </div>

                {/* Lương cứng */}
                <div className="p-4 rounded-xl bg-page border border-line flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
                  <div className="space-y-1">
                    <span className="font-bold text-foreground text-xs sm:text-sm block">3. Lương Cứng Nhân Viên</span>
                    <span className="text-muted text-[11px] block leading-relaxed">Tổng lương cứng hợp đồng tháng chốt</span>
                  </div>
                  <span className="text-sm sm:text-base font-extrabold text-rose-600 font-mono shrink-0 sm:text-right">
                    -{luongCung.toLocaleString()} đ
                  </span>
                </div>

                {/* Vật tư */}
                <div className="p-4 rounded-xl bg-page border border-line flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
                  <div className="space-y-1">
                    <span className="font-bold text-foreground text-xs sm:text-sm block">4. Vật Tư Tiêu Hao</span>
                    <span className="text-muted text-[11px] block leading-relaxed">Chi phí nguyên vật liệu, hóa chất, phụ liệu salon</span>
                  </div>
                  <span className="text-sm sm:text-base font-extrabold text-rose-600 font-mono shrink-0 sm:text-right">
                    -{vatTuTieuHao.toLocaleString()} đ
                  </span>
                </div>

                {/* Chi phí cố định */}
                <div className="p-4 rounded-xl bg-page border border-line flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
                  <div className="space-y-1">
                    <span className="font-bold text-foreground text-xs sm:text-sm block">5. Chi Phí Cố Định</span>
                    <span className="text-muted text-[11px] block leading-relaxed">Tiền thuê mặt bằng, điện nước, internet và dịch vụ</span>
                  </div>
                  <span className="text-sm sm:text-base font-extrabold text-rose-600 font-mono shrink-0 sm:text-right">
                    -{chiPhiCoDinh.toLocaleString()} đ
                  </span>
                </div>
              </div>
            </div>

          </div>

          {/* Staff Commission Summary Breakdown Table */}
          <div className="bg-surface p-6 rounded-xl border border-line space-y-4">
            <h3 className="text-sm font-bold text-foreground font-beauty border-b border-line pb-2 flex items-center justify-between">
              <span>Bảng Tổng Hợp Thu Nhập & Hoa Hồng Tất Cả Nhân Viên (Tháng {selectedMonth})</span>
              <span className="text-xs text-muted font-normal">Tổng NV: {staffPayrollData.length}</span>
            </h3>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-line bg-rose-50/50 text-muted font-bold uppercase tracking-wider text-[10px]">
                    <th className="py-3 px-4">Tên Nhân Viên</th>
                    <th className="py-3 px-4 text-right">Lương Cứng</th>
                    <th className="py-3 px-4 text-right">Hoa Hồng Thuần</th>
                    <th className="py-3 px-4 text-right">Tổng Thu Nhập</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {staffPayrollData.map((staff) => (
                    <tr key={staff.id} className="hover:bg-rose-50/30 transition-colors">
                      <td className="py-3 px-4 font-bold text-foreground">{staff.ten}</td>
                      <td className="py-3 px-4 text-right font-mono text-muted">{staff.luong.toLocaleString('vi-VN')} đ</td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-emerald-600">+{staff.hoaHong.toLocaleString('vi-VN')} đ</td>
                      <td className="py-3 px-4 text-right font-mono font-extrabold text-foreground">{staff.tong.toLocaleString('vi-VN')} đ</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-rose-200 bg-amber-50/50 font-bold text-foreground">
                    <td className="py-3 px-4">TỔNG CỘNG</td>
                    <td className="py-3 px-4 text-right font-mono">{staffPayrollData.reduce((s, p) => s + p.luong, 0).toLocaleString('vi-VN')} đ</td>
                    <td className="py-3 px-4 text-right font-mono text-emerald-600">+{staffPayrollData.reduce((s, p) => s + p.hoaHong, 0).toLocaleString('vi-VN')} đ</td>
                    <td className="py-3 px-4 text-right font-mono text-amber-700">{staffPayrollData.reduce((s, p) => s + p.tong, 0).toLocaleString('vi-VN')} đ</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: CHỐT SỔ ĐỊNH KỲ */}
      {activeTab === 'chot-so' && (
        <div className="space-y-6 animate-in fade-in duration-300">
          {/* Main Book Closing Control Card */}
          <div className="bg-surface p-6 rounded-2xl border border-line space-y-6">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-line pb-4">
              <div className="space-y-1">
                <div className="flex items-center space-x-2">
                  <Lock className="w-5 h-5 text-amber-600" />
                  <h3 className="text-lg font-black text-foreground font-beauty">
                    Chốt Sổ Kỳ Kế Toán - Tháng {selectedMonth}
                  </h3>
                </div>
                <p className="text-xs text-muted">
                  Sau khi chốt sổ, toàn bộ giao dịch, hóa đơn và chi phí kể từ ngày <strong className="text-amber-700 font-bold">23:59:59 ngày cuối tháng {selectedMonth}</strong> trở về trước sẽ chuyển sang chế độ <strong className="text-rose-600 font-bold">CHỈ XEM</strong>, không thể chỉnh sửa hoặc xóa.
                </p>
              </div>

              {monthLockInfo.isLocked ? (
                <div className="flex items-center gap-2">
                  <div className="px-4 py-2 bg-emerald-50 border border-emerald-300 rounded-xl flex items-center space-x-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span className="text-xs font-bold text-emerald-900">Đã Chốt Sổ Tháng {selectedMonth}</span>
                  </div>
                  {currentUser.vai_tro === 'chu_tiem' && (
                    <button
                      onClick={() => setShowMoChotSoModal(true)}
                      className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center space-x-1.5"
                    >
                      <Unlock className="w-3.5 h-3.5" />
                      <span>Mở Chốt Sổ</span>
                    </button>
                  )}
                </div>
              ) : (
                <button
                  onClick={() => setShowConfirmChotSoModal(true)}
                  className="px-5 py-2.5 bg-zinc-900 hover:bg-slate-800 text-amber-400 font-extrabold text-xs rounded-xl transition-all cursor-pointer flex items-center space-x-2 shrink-0"
                >
                  <Lock className="w-4 h-4 text-amber-400" />
                  <span>THỰC HIỆN CHỐT SỔ THÁNG {selectedMonth}</span>
                </button>
              )}
            </div>

            {/* Financial Snapshot for Selected Month */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-page border border-line space-y-1">
                <span className="text-[11px] font-bold text-muted uppercase">Tổng Doanh Thu Thuần</span>
                <div className="text-lg font-black text-emerald-600 font-mono">
                  {totalRevenue.toLocaleString()} đ
                </div>
                <span className="text-[10px] text-muted font-medium">Ghi nhận từ {validBills.length} bill chốt</span>
              </div>

              <div className="p-4 rounded-xl bg-page border border-line space-y-1">
                <span className="text-[11px] font-bold text-muted uppercase">Tổng Chi Phí & Hoa Hồng</span>
                <div className="text-lg font-black text-rose-600 font-mono">
                  {(totalCommission + luongCung + vatTuTieuHao + chiPhiCoDinh).toLocaleString()} đ
                </div>
                <span className="text-[10px] text-muted font-medium">Hoa hồng + Lương + Vận hành</span>
              </div>

              <div className="p-4 rounded-xl bg-page border border-line space-y-1">
                <span className="text-[11px] font-bold text-muted uppercase">Lợi Nhuận Ròng Chốt</span>
                <div className={`text-lg font-black font-mono ${loiNhuanThuan >= 0 ? 'text-amber-600' : 'text-rose-600'}`}>
                  {loiNhuanThuan.toLocaleString()} đ
                </div>
                <span className="text-[10px] text-muted font-medium">Lợi nhuận ròng thực tế</span>
              </div>
            </div>
          </div>

          {/* History of Closed Periods Table */}
          <div className="bg-surface p-6 rounded-2xl border border-line space-y-4">
            <h3 className="text-sm font-bold text-foreground font-beauty flex items-center space-x-2 border-b border-line pb-2">
              <History className="w-4.5 h-4.5 text-rose-600" />
              <span>Lịch Sử Chốt Sổ Định Kỳ Từng Tháng</span>
            </h3>

            {chotSoRecords.length === 0 ? (
              <div className="text-center py-8 text-xs text-muted italic">
                Chưa có kỳ kế toán nào được chốt sổ.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="border-b border-line bg-rose-50/50 text-muted font-bold uppercase tracking-wider text-[10px]">
                      <th className="py-3 px-4">Kỳ Tháng</th>
                      <th className="py-3 px-4">Ngưỡng Khóa Số</th>
                      <th className="py-3 px-4">Thời Gian Chốt</th>
                      <th className="py-3 px-4">Người Thực Hiện</th>
                      <th className="py-3 px-4 text-right">Doanh Thu</th>
                      <th className="py-3 px-4 text-right">Lợi Nhuận</th>
                      <th className="py-3 px-4 text-center">Trạng Thái</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {chotSoRecords.map((rec) => (
                      <tr key={rec.id} className="hover:bg-rose-50/30 transition-colors">
                        <td className="py-3 px-4 font-bold text-foreground">Tháng {rec.thang}</td>
                        <td className="py-3 px-4 font-mono text-muted">
                          {new Date(rec.ngay_cuoi_thang).toLocaleDateString('vi-VN')} 23:59:59
                        </td>
                        <td className="py-3 px-4 text-muted font-mono">
                          {new Date(rec.ngay_chot).toLocaleString('vi-VN')}
                        </td>
                        <td className="py-3 px-4 font-semibold text-foreground">{rec.nguoi_chot_ten}</td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-emerald-600">
                          {rec.tong_doanh_thu.toLocaleString()} đ
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-amber-700">
                          {rec.loi_nhuan_thuan.toLocaleString()} đ
                        </td>
                        <td className="py-3 px-4 text-center">
                          {rec.trang_thai === 'da_chot' ? (
                            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300 inline-flex items-center gap-1">
                              <Lock className="w-3 h-3 text-amber-700" />
                              Đã chốt sổ
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-page text-foreground/80 border border-line-strong inline-flex items-center gap-1">
                              <Unlock className="w-3 h-3 text-muted" />
                              Mở chốt sổ
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: BẢNG CÂN ĐỐI KẾ TOÁN */}
      {activeTab === 'can-doi' && (
        <div className="space-y-6 animate-in fade-in duration-300">
          {isCanDoiLoading || !canDoiData ? (
            <LoadingSpinner label="Đang tính toán Bảng Cân Đối Kế Toán..." minHeight="min-h-[300px]" />
          ) : (
            <>
              {/* Top Overview Cards & Balance Status */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="p-4 bg-surface rounded-2xl border border-line space-y-1">
                  <span className="text-[10px] font-bold text-muted uppercase tracking-wider block">Tổng Dư Nợ Đầu Kỳ</span>
                  <div className="text-base sm:text-xl font-extrabold text-foreground font-mono">
                    {canDoiData.tong_dau_ky_no.toLocaleString()} đ
                  </div>
                </div>

                <div className="p-4 bg-surface rounded-2xl border border-line space-y-1">
                  <span className="text-[10px] font-bold text-muted uppercase tracking-wider block">Tổng Dư Có Đầu Kỳ</span>
                  <div className="text-base sm:text-xl font-extrabold text-foreground font-mono">
                    {canDoiData.tong_dau_ky_co.toLocaleString()} đ
                  </div>
                </div>

                <div className="p-4 bg-surface rounded-2xl border border-line space-y-1">
                  <span className="text-[10px] font-bold text-muted uppercase tracking-wider block">Tổng Phát Sinh Trong Kỳ</span>
                  <div className="text-base sm:text-xl font-extrabold text-emerald-600 font-mono">
                    {canDoiData.tong_phat_sinh_no.toLocaleString()} đ
                  </div>
                </div>

                <div className="p-4 bg-surface rounded-2xl border border-line space-y-1">
                  <span className="text-[10px] font-bold text-muted uppercase tracking-wider block">Kiểm Soát Cân Đối</span>
                  <div className="pt-0.5">
                    {canDoiData.is_balanced ? (
                      <span className="px-2.5 py-1 bg-emerald-100 text-emerald-900 border border-emerald-300 rounded-lg text-xs font-black inline-flex items-center gap-1">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        CÂN ĐỐI 100%
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 bg-rose-100 text-rose-900 border border-rose-300 rounded-lg text-xs font-black inline-flex items-center gap-1">
                        <AlertTriangle className="w-4 h-4 text-rose-600" />
                        Chênh lệch
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Main Balance Sheet Table (Trial Balance / Bảng Cân Đối Số Phát Sinh) */}
              <div className="bg-surface p-6 rounded-2xl border border-line space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-line pb-3 gap-2">
                  <div>
                    <h3 className="text-base font-extrabold text-foreground font-beauty">
                      BẢNG CÂN ĐỐI SỐ PHÁT SINH & KẾ TOÁN (THÁNG {selectedMonth})
                    </h3>
                    <p className="text-xs text-muted">
                      Theo dõi số dư Đầu kỳ − Số phát sinh (Nợ/Có) − Số dư Cuối kỳ toàn bộ các tài khoản kế toán Salon.
                    </p>
                  </div>
                  <span className="text-xs text-emerald-700 font-bold bg-emerald-50 px-3 py-1 rounded-xl border border-emerald-200 shrink-0">
                    Kỳ: {new Date(canDoiData.tu_ngay).toLocaleDateString('vi-VN')} − {new Date(canDoiData.den_ngay).toLocaleDateString('vi-VN')}
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="border-b-2 border-rose-200 bg-rose-50/70 text-foreground/80 font-extrabold uppercase tracking-wider text-[10px]">
                        <th className="py-3.5 px-3 border-r border-line" rowSpan={2}>Mã TK</th>
                        <th className="py-3.5 px-4 border-r border-line" rowSpan={2}>Khoản Mục Kế Toán</th>
                        <th className="py-2 px-3 text-center border-r border-line" colSpan={2}>Số Dư Đầu Kỳ</th>
                        <th className="py-2 px-3 text-center border-r border-line" colSpan={2}>Phát Sinh Trong Kỳ</th>
                        <th className="py-2 px-3 text-center" colSpan={2}>Số Dư Cuối Kỳ</th>
                      </tr>
                      <tr className="border-b border-rose-200 bg-rose-50/40 text-muted font-bold uppercase tracking-wider text-[9px]">
                        <th className="py-2 px-3 text-right border-r border-line">Nợ</th>
                        <th className="py-2 px-3 text-right border-r border-line">Có</th>
                        <th className="py-2 px-3 text-right border-r border-line text-emerald-700">Phát sinh Nợ</th>
                        <th className="py-2 px-3 text-right border-r border-line text-rose-700">Phát sinh Có</th>
                        <th className="py-2 px-3 text-right border-r border-line">Nợ</th>
                        <th className="py-2 px-3 text-right">Có</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {canDoiData.rows.map((r) => (
                        <tr key={r.ma_tk} className="hover:bg-rose-50/40 transition-colors">
                          <td className="py-3 px-3 font-mono font-bold text-amber-800 border-r border-line">
                            {r.ma_tk}
                          </td>
                          <td className="py-3 px-4 font-bold text-foreground border-r border-line">
                            {r.ten_tk}
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-muted border-r border-line">
                            {r.dau_ky_no > 0 ? r.dau_ky_no.toLocaleString('vi-VN') : '—'}
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-muted border-r border-line">
                            {r.dau_ky_co > 0 ? r.dau_ky_co.toLocaleString('vi-VN') : '—'}
                          </td>
                          <td className="py-3 px-3 text-right font-mono font-semibold text-emerald-600 border-r border-line">
                            {r.phat_sinh_no > 0 ? `+${r.phat_sinh_no.toLocaleString('vi-VN')}` : '—'}
                          </td>
                          <td className="py-3 px-3 text-right font-mono font-semibold text-rose-600 border-r border-line">
                            {r.phat_sinh_co > 0 ? `+${r.phat_sinh_co.toLocaleString('vi-VN')}` : '—'}
                          </td>
                          <td className="py-3 px-3 text-right font-mono font-bold text-foreground border-r border-line">
                            {r.cuoi_ky_no > 0 ? r.cuoi_ky_no.toLocaleString('vi-VN') : '—'}
                          </td>
                          <td className="py-3 px-3 text-right font-mono font-bold text-foreground">
                            {r.cuoi_ky_co > 0 ? r.cuoi_ky_co.toLocaleString('vi-VN') : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t-2 border-rose-300 bg-amber-50 font-extrabold text-foreground text-xs">
                        <td className="py-3.5 px-3 border-r border-amber-200">TỔNG CỘNG</td>
                        <td className="py-3.5 px-4 border-r border-amber-200 font-beauty">CÂN ĐỐI KẾ TOÁN</td>
                        <td className="py-3.5 px-3 text-right font-mono border-r border-amber-200">
                          {canDoiData.tong_dau_ky_no.toLocaleString('vi-VN')} đ
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono border-r border-amber-200">
                          {canDoiData.tong_dau_ky_co.toLocaleString('vi-VN')} đ
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono text-emerald-700 border-r border-amber-200">
                          {canDoiData.tong_phat_sinh_no.toLocaleString('vi-VN')} đ
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono text-rose-700 border-r border-amber-200">
                          {canDoiData.tong_phat_sinh_co.toLocaleString('vi-VN')} đ
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono text-amber-900 border-r border-amber-200">
                          {canDoiData.tong_cuoi_ky_no.toLocaleString('vi-VN')} đ
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono text-amber-900">
                          {canDoiData.tong_cuoi_ky_co.toLocaleString('vi-VN')} đ
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* MODAL: XÁC NHẬN CHỐT SỔ */}
      {showConfirmChotSoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-surface rounded-2xl max-w-md w-full p-6 space-y-4 border border-line">
            <div className="flex items-center space-x-3 text-amber-600">
              <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5 text-amber-600" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-foreground font-beauty">
                  Xác Nhận Chốt Sổ Tháng {selectedMonth}
                </h3>
                <p className="text-xs text-muted">Khóa toàn bộ giao dịch kỳ kế toán</p>
              </div>
            </div>

            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 space-y-1">
              <p className="font-bold flex items-center gap-1 text-amber-950">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                LƯU Ý QUAN TRỌNG:
              </p>
              <p className="text-[11px] leading-relaxed">
                Sau khi bấm <strong>"Xác nhận Chốt sổ"</strong>, tất cả các hóa đơn, chi phí và giao dịch từ ngày <strong>23:59:59 ngày cuối tháng {selectedMonth}</strong> trở về trước sẽ bị <strong className="text-rose-700">KHÓA SỬA VÀ XÓA</strong> (chuyển sang chế độ Chỉ xem).
              </p>
            </div>

            <div className="space-y-1 text-xs">
              <label className="font-semibold text-foreground/80 block">Ghi chú chốt sổ (nếu có):</label>
              <input
                type="text"
                value={chotSoGhiChu}
                onChange={(e) => setChotSoGhiChu(e.target.value)}
                placeholder="Ví dụ: Đã đối soát doanh thu & kho..."
                className="w-full bg-page border border-line rounded-xl px-3 py-2 text-foreground focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end space-x-2 pt-2">
              <button
                onClick={() => setShowConfirmChotSoModal(false)}
                className="px-4 py-2 text-xs font-bold text-muted hover:bg-page rounded-xl transition-all cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                onClick={handleExecuteChotSo}
                disabled={performChotSo.isPending}
                className="px-4 py-2 bg-zinc-900 hover:bg-slate-800 text-amber-400 font-extrabold text-xs rounded-xl transition-all cursor-pointer disabled:opacity-50 flex items-center space-x-1.5"
              >
                {performChotSo.isPending ? (
                  <span>Đang khóa dữ liệu...</span>
                ) : (
                  <>
                    <Lock className="w-3.5 h-3.5" />
                    <span>Xác Nhận Chốt Sổ</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: MỞ CHỐT SỔ */}
      {showMoChotSoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-surface rounded-2xl max-w-md w-full p-6 space-y-4 border border-line">
            <div className="flex items-center space-x-3 text-amber-600">
              <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center shrink-0">
                <Unlock className="w-5 h-5 text-amber-600" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-foreground font-beauty">
                  {currentMonthClosedRecord ? `Mở Chốt Sổ Tháng ${selectedMonth}` : `Tái Chốt Sổ Tháng ${selectedMonth}`}
                </h3>
                <p className="text-xs text-muted">Quyền hạn duy nhất dành cho Chủ tiệm</p>
              </div>
            </div>

            <div className="space-y-1 text-xs">
              <label className="font-semibold text-foreground/80 block">Lý do điều chỉnh (Bắt buộc):</label>
              <input
                type="text"
                value={moChotSoLyDo}
                onChange={(e) => setMoChotSoLyDo(e.target.value)}
                placeholder="Nhập lý do mở chốt sổ..."
                className="w-full bg-page border border-line rounded-xl px-3 py-2 text-foreground focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end space-x-2 pt-2">
              <button
                onClick={() => setShowMoChotSoModal(false)}
                className="px-4 py-2 text-xs font-bold text-muted hover:bg-page rounded-xl transition-all cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                onClick={handleToggleMoChotSo}
                disabled={moChotSo.isPending}
                className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-xs rounded-xl transition-all cursor-pointer disabled:opacity-50 flex items-center space-x-1.5"
              >
                {moChotSo.isPending ? (
                  <span>Đang xử lý...</span>
                ) : (
                  <>
                    <Unlock className="w-3.5 h-3.5" />
                    <span>Xác Nhận Thay Đổi</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Audit Log Hint */}
      <div className="bg-page rounded-xl border border-line p-4 flex items-center space-x-3 text-xs text-muted">
        <ShieldCheck className="w-5 h-5 text-brand-gold shrink-0" />
        <span>
          Mọi hành động Chốt sổ, Mở chốt sổ và Xuất báo cáo cân đối kế toán đều được ghi vết tự động vào hệ thống Audit Log để Chủ tiệm phục vụ kiểm toán định kỳ.
        </span>
      </div>
    </div>
  )
}
