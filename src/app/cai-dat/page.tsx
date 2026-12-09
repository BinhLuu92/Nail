'use client'

import React, { useState, useEffect } from 'react'
import {
  ShoppingBag,
  Store,
  Users,
  Bell,
  Printer,
  MessageSquare,
  ShieldCheck,
  Check,
  RotateCcw,
  Sparkles,
  Info,
  Calendar,
  Hash,
  Clock,
  ArrowRight,
  Sliders,
  Settings,
  ChevronRight,
  Save,
  CheckCircle2,
  FileText,
  AlertCircle
} from 'lucide-react'
import { clsx } from 'clsx'
import { useToast } from '@/components/ui/Toast'
import {
  useOrderSettingsQuery,
  useUpdateOrderSettingsMutation,
  useNextOrderCodeQuery,
  useStoreProfileQuery
} from '@/hooks/use-queries'
import {
  OrderSettings,
  DEFAULT_ORDER_SETTINGS,
  formatOrderCode,
  generateSampleCodes
} from '@/lib/order-settings'
import { saveStoreProfile } from '@/lib/store-config'

type SettingSection =
  | 'don_hang'
  | 'cua_hang'
  | 'nhan_vien'
  | 'thong_bao'
  | 'in_an'
  | 'tin_nhan'
  | 'he_thong'

interface PresetOption {
  label: string
  pattern: string
  prefix: string
  dateFormat: OrderSettings['dinh_dang_ngay']
  digits: number
  separator: string
  note: string
}

const PRESET_OPTIONS: PresetOption[] = [
  {
    label: 'Chuẩn Salon (HD-ddmmyy-001)',
    pattern: 'HD-ddmmyy-001',
    prefix: 'HD',
    dateFormat: 'ddmmyy',
    digits: 3,
    separator: '-',
    note: 'Mẫu phổ biến nhất, mã ngắn gọn dễ nhớ'
  },
  {
    label: 'Năm 4 số (HD-ddmmyyyy-001)',
    pattern: 'HD-ddmmyyyy-001',
    prefix: 'HD',
    dateFormat: 'ddmmyyyy',
    digits: 3,
    separator: '-',
    note: 'Đầy đủ 4 chữ số năm tránh nhầm lẫn thế kỷ'
  },
  {
    label: 'Đơn hàng (DH-ddmmyy-001)',
    pattern: 'DH-ddmmyy-001',
    prefix: 'DH',
    dateFormat: 'ddmmyy',
    digits: 3,
    separator: '-',
    note: 'Ký hiệu ĐH thân thuộc với bán lẻ & dịch vụ'
  },
  {
    label: 'Hóa đơn 4 số đuôi (BILL-ddmmyy-0001)',
    pattern: 'BILL-ddmmyy-0001',
    prefix: 'BILL',
    dateFormat: 'ddmmyy',
    digits: 4,
    separator: '-',
    note: 'Phù hợp salon có lưu lượng khách đông'
  },
  {
    label: 'Spa & Clinic (SPA-ddmmyy-001)',
    pattern: 'SPA-ddmmyy-001',
    prefix: 'SPA',
    dateFormat: 'ddmmyy',
    digits: 3,
    separator: '-',
    note: 'Chuẩn thẩm mỹ viện cao cấp'
  },
  {
    label: 'Tăng liên tục (HD-000001)',
    pattern: 'HD-000001',
    prefix: 'HD',
    dateFormat: 'none',
    digits: 6,
    separator: '-',
    note: 'Số tăng dần liên tục, không reset theo ngày'
  }
]

export default function CaiDatChungPage() {
  const { showToast } = useToast()
  const [activeSection, setActiveSection] = useState<SettingSection>('don_hang')

  // React Query cho Cấu hình đơn hàng
  const { data: orderSettingsData, isLoading: isLoadingSettings } = useOrderSettingsQuery()
  const updateSettingsMutation = useUpdateOrderSettingsMutation()
  const { data: nextCodeData } = useNextOrderCodeQuery()

  // State cục bộ cho Form cấu hình đơn hàng
  const [formSettings, setFormSettings] = useState<OrderSettings>(DEFAULT_ORDER_SETTINGS)
  const [isAdvancedOpen, setIsAdvancedOpen] = useState(false)

  // Khởi tạo form khi tải xong dữ liệu từ SQLite
  useEffect(() => {
    if (orderSettingsData?.settings) {
      setFormSettings(orderSettingsData.settings)
    }
  }, [orderSettingsData])

  // Tính toán Live Preview mã đơn hàng tiếp theo dựa theo formSettings hiện tại
  const previewNow = new Date()
  const livePreviewCode = formatOrderCode(formSettings, previewNow, formSettings.bat_dau_tu || 1)
  const liveSamples = generateSampleCodes(formSettings, 3)

  // Xử lý khi Sếp chọn một mẫu Preset
  const handleSelectPreset = (preset: PresetOption) => {
    setFormSettings((prev) => ({
      ...prev,
      mau_dinh_dang: preset.pattern,
      tien_to: preset.prefix,
      dinh_dang_ngay: preset.dateFormat,
      do_dai_stt: preset.digits,
      ky_tu_noi: preset.separator,
      reset_theo_ngay: preset.dateFormat !== 'none',
    }))
    showToast(`Đã chọn mẫu: ${preset.pattern}`, 'info')
  }

  // Xử lý khi Sếp gõ trực tiếp vào ô input mẫu
  const handleCustomPatternChange = (val: string) => {
    setFormSettings((prev) => {
      // Tự động phân tích tiền tố nếu có dấu gạch ngang
      const parts = val.split(/[-_/]/)
      const prefix = parts[0]?.trim() || prev.tien_to

      let dateFormat: OrderSettings['dinh_dang_ngay'] = prev.dinh_dang_ngay
      if (/ddmmyyyy/i.test(val)) dateFormat = 'ddmmyyyy'
      else if (/ddmmyy/i.test(val)) dateFormat = 'ddmmyy'
      else if (/yyyymmdd/i.test(val)) dateFormat = 'yyyymmdd'
      else if (/yymmdd/i.test(val)) dateFormat = 'yymmdd'
      else if (!/dd|mm|yy/i.test(val)) dateFormat = 'none'

      // Kiểm tra độ dài số thứ tự
      let digits = prev.do_dai_stt
      const seqMatch = val.match(/(0{2,}\d+)/)
      if (seqMatch) {
        digits = seqMatch[1].length
      }

      return {
        ...prev,
        mau_dinh_dang: val,
        tien_to: prefix,
        dinh_dang_ngay: dateFormat,
        do_dai_stt: digits
      }
    })
  }

  // Xử lý khi Sếp nhấn "ĐỒNG Ý & ÁP DỤNG THIẾT LẬP"
  const handleSaveSettings = async () => {
    try {
      await updateSettingsMutation.mutateAsync(formSettings)
      showToast('Đã lưu và áp dụng thiết lập mã đơn hàng mới thành công!', 'success')
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Có lỗi xảy ra khi lưu thiết lập'
      showToast(msg, 'error')
    }
  }

  // Khôi phục mặc định
  const handleResetDefault = () => {
    setFormSettings({
      ...DEFAULT_ORDER_SETTINGS,
      ap_dung_tu: new Date().toISOString()
    })
    showToast('Đã khôi phục về mẫu mặc định HD-ddmmyy-001', 'info')
  }

  interface SettingSectionItem {
    id: SettingSection
    label: string
    icon: React.ComponentType<{ className?: string }>
    desc: string
    badge?: string
    link?: string
  }

  // Danh sách các Sections bên cột trái (tạm thời chỉ giữ mục Đơn đặt hàng theo yêu cầu của Sếp)
  const sectionsList: SettingSectionItem[] = [
    {
      id: 'don_hang',
      label: 'Đơn đặt hàng',
      icon: ShoppingBag,
      desc: 'Đánh số đơn hàng, mẫu mã tự động',
      badge: 'Mục chính'
    },
    {
      id: 'nhan_vien',
      label: 'Cấp bậc & Lương 1h',
      icon: Users,
      desc: 'Khai báo cấp bậc & mức lương giờ nhân sự',
      badge: 'Mới',
      link: '/danh-muc/cap-bac'
    },
    {
      id: 'he_thong',
      label: 'Quy tắc tính KPI',
      icon: Sparkles,
      desc: 'Thiết lập thưởng KPI theo doanh số, giờ công',
      badge: 'Mới',
      link: '/danh-muc/kpi'
    }
  ]


  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-4 space-y-4">
      {/* Top Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div className="flex items-center space-x-2 text-xs font-semibold text-slate-500 mb-1">
            <span>Trang chủ</span>
            <span>/</span>
            <span className="text-brand-gold font-bold">Cài đặt chung</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
            <Settings className="w-6 h-6 text-brand-gold animate-spin-slow" />
            <span>Cài Đặt Hệ Thống</span>
          </h1>
          <p className="hidden sm:block text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Tùy chỉnh các thiết lập cấu hình vận hành salon. Dữ liệu được đồng bộ SQLite trực tiếp.
          </p>
        </div>

        {/* Trạng thái đồng bộ DB */}
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span>SQLite Server Đồng Bộ</span>
          </div>
        </div>
      </div>

      {/* Main 2-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* ================= CỘT TRÁI: MENU CẤU HÌNH (SECTIONS) ================= */}
        <div className="lg:col-span-4 xl:col-span-3 space-y-2">
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xs">
            {/* Header Menu Cấu Hình */}
            <div className="px-4 py-3 bg-slate-50/70 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                CẤU HÌNH
              </span>
              <span className="text-[10px] bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-300 px-1.5 py-0.5 rounded font-mono font-bold">
                {sectionsList.length} Mục
              </span>
            </div>

            {/* Danh sách Sections */}
            <nav className="p-1.5 space-y-1">
              {sectionsList.map((sec) => {
                const Icon = sec.icon
                const isActive = activeSection === sec.id
                return (
                  <button
                    key={sec.id}
                    onClick={() => {
                      if (sec.link) {
                        window.location.href = sec.link
                        return
                      }
                      setActiveSection(sec.id)
                    }}
                    className={clsx(
                      'w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-left transition-all cursor-pointer group',
                      isActive
                        ? 'bg-amber-50/80 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 border border-amber-200/80 dark:border-amber-800/60 font-semibold shadow-2xs'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60 border border-transparent font-medium'
                    )}
                  >
                    <div className="flex items-center space-x-3 min-w-0">
                      <div
                        className={clsx(
                          'w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors',
                          isActive
                            ? 'bg-amber-500 text-white shadow-xs'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 group-hover:bg-slate-200 dark:group-hover:bg-slate-700'
                        )}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold truncate">{sec.label}</span>
                          {sec.badge && (
                            <span className="text-[9px] bg-brand-gold/15 text-brand-gold border border-brand-gold/30 px-1.5 py-0.2 rounded-full font-bold">
                              {sec.badge}
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                          {sec.desc}
                        </p>
                      </div>
                    </div>
                    <ChevronRight
                      className={clsx(
                        'w-4 h-4 shrink-0 transition-transform',
                        isActive
                          ? 'text-amber-600 dark:text-amber-400 translate-x-0.5'
                          : 'text-slate-300 dark:text-slate-600 group-hover:text-slate-500'
                      )}
                    />
                  </button>
                )
              })}
            </nav>
          </div>

          {/* Quick Help Card */}
          <div className="p-3.5 bg-gradient-to-br from-amber-500/5 via-amber-500/10 to-transparent rounded-xl border border-amber-200/60 dark:border-amber-800/40 text-xs text-slate-600 dark:text-slate-300 space-y-1.5">
            <div className="flex items-center gap-1.5 font-bold text-amber-800 dark:text-amber-300">
              <Sparkles className="w-3.5 h-3.5 text-brand-gold" />
              <span>Gợi ý cho Sếp</span>
            </div>
            <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
              Các thiết lập tại trang này có hiệu lực tức thì ngay khi Sếp bấm <strong>Đồng ý</strong>. Các hóa đơn cũ đã tạo trước đó được bảo toàn 100%.
            </p>
          </div>
        </div>

        {/* ================= CỘT PHẢI: NỘI DUNG SECTION CHI TIẾT ================= */}
        <div className="lg:col-span-8 xl:col-span-9 space-y-4">
          {/* SECTION 1: ĐƠN ĐẶT HÀNG (MỤC CHÍNH THEO YÊU CẦU CỦA SẾP) */}
          {activeSection === 'don_hang' && (
            <div className="space-y-4">
              {/* Card Tiêu Đề Section */}
              <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs">
                <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 flex items-center justify-center">
                      <ShoppingBag className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                        Thiết Lập Đơn Đặt Hàng & Hóa Đơn
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Cấu hình quy tắc sinh mã hóa đơn tự động và quản lý số thứ tự đơn
                      </p>
                    </div>
                  </div>

                  {/* Nút lưu nhanh trên header */}
                  <button
                    onClick={handleSaveSettings}
                    disabled={updateSettingsMutation.isPending}
                    className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs shadow-xs transition-all cursor-pointer disabled:opacity-50"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{updateSettingsMutation.isPending ? 'Đang lưu...' : 'Đồng Ý & Áp Dụng'}</span>
                  </button>
                </div>

                {/* Hướng dẫn & Quy tắc áp dụng rõ ràng */}
                <div className="p-3 bg-blue-50/70 dark:bg-blue-950/30 rounded-lg border border-blue-200/80 dark:border-blue-900/60 flex items-start gap-2.5 text-xs text-blue-900 dark:text-blue-200">
                  <Info className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-bold">Quy tắc áp dụng mã đơn hàng theo yêu cầu của Sếp:</p>
                    <p className="text-[11px] leading-relaxed text-blue-800 dark:text-blue-300">
                      • Sếp có toàn quyền chủ động điền hoặc sửa mẫu mã đơn theo ý muốn (ví dụ: <code className="bg-blue-100 dark:bg-blue-900 px-1 py-0.5 rounded font-mono font-bold">HD-ddmmyy-001</code>).<br />
                      • Khi Sếp bấm <strong>Đồng ý</strong>, thiết lập sẽ được <strong>áp dụng từ thời điểm đó trở đi</strong> cho các đơn tạo mới.<br />
                      • Toàn bộ các đơn hàng đã tạo trước thời điểm này <strong>vẫn được giữ nguyên vẹn 100%</strong> trong cơ sở dữ liệu.
                    </p>
                  </div>
                </div>
              </div>

              {/* KHỐI 1: ĐÁNH SỐ ĐƠN HÀNG */}
              <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Hash className="w-4 h-4 text-brand-gold" />
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                      1. Đánh số đơn hàng & Hóa đơn
                    </h3>
                  </div>
                  <button
                    onClick={() => setIsAdvancedOpen(!isAdvancedOpen)}
                    className="text-xs text-brand-gold hover:underline flex items-center gap-1 cursor-pointer font-semibold"
                  >
                    <Sliders className="w-3.5 h-3.5" />
                    <span>{isAdvancedOpen ? 'Thu gọn cấu hình' : 'Tùy chỉnh chi tiết'}</span>
                  </button>
                </div>

                {/* Ô NHẬP MẪU MÃ CHỦ ĐỘNG */}
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                    Mẫu mã đơn hàng tùy chỉnh: <span className="text-red-500">*</span>
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="relative flex-1">
                      <input
                        type="text"
                        value={formSettings.mau_dinh_dang}
                        onChange={(e) => handleCustomPatternChange(e.target.value)}
                        placeholder="VD: HD-ddmmyy-001 hoặc BILL-ddmmyyyy-0001"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono text-sm font-bold focus:ring-2 focus:ring-amber-500 focus:border-amber-500 transition-all shadow-2xs"
                      />
                    </div>
                    <button
                      onClick={handleResetDefault}
                      className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5 justify-center transition-colors cursor-pointer shrink-0"
                      title="Khôi phục về mẫu HD-ddmmyy-001"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Mặc định</span>
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Các biến hợp lệ: <code className="bg-slate-100 dark:bg-slate-800 px-1 py-0.5 rounded font-mono text-amber-700 dark:text-amber-300 font-bold">ddmmyy</code>, <code className="bg-slate-100 dark:bg-slate-800 px-1 py-0.5 rounded font-mono text-amber-700 dark:text-amber-300 font-bold">ddmmyyyy</code>, <code className="bg-slate-100 dark:bg-slate-800 px-1 py-0.5 rounded font-mono text-amber-700 dark:text-amber-300 font-bold">001</code> (hoặc 0001)
                  </p>
                </div>

                {/* CÁC MẪU GỢI Ý 1-CHẠM (PRESETS) */}
                <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    Chọn nhanh mẫu gợi ý chuẩn Salon:
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
                    {PRESET_OPTIONS.map((opt) => {
                      const isSelected = formSettings.mau_dinh_dang === opt.pattern
                      return (
                        <div
                          key={opt.pattern}
                          onClick={() => handleSelectPreset(opt)}
                          className={clsx(
                            'p-2.5 rounded-lg border text-left cursor-pointer transition-all',
                            isSelected
                              ? 'bg-amber-50/90 dark:bg-amber-950/40 border-amber-400 dark:border-amber-600 shadow-2xs'
                              : 'bg-slate-50/60 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600'
                          )}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                              {opt.pattern}
                            </span>
                            {isSelected && (
                              <CheckCircle2 className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                            )}
                          </div>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-1">
                            {opt.note}
                          </p>
                        </div>
                      )
                    })}
                  </div>
                </div>

                {/* KHỐI TÙY CHỈNH CHI TIẾT (ADVANCED ACCORDION) */}
                {isAdvancedOpen && (
                  <div className="p-3.5 bg-slate-50/80 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3 animate-in fade-in duration-200">
                    <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wide flex items-center gap-1.5">
                      <Sliders className="w-3.5 h-3.5 text-brand-gold" />
                      <span>Cấu hình từng thành phần mã</span>
                    </h4>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {/* Tiền tố */}
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                          Tiền tố (Prefix):
                        </label>
                        <input
                          type="text"
                          value={formSettings.tien_to}
                          onChange={(e) =>
                            setFormSettings((prev) => ({ ...prev, tien_to: e.target.value.toUpperCase() }))
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-xs font-bold font-mono"
                          placeholder="HD, DH, BILL..."
                        />
                      </div>

                      {/* Định dạng ngày */}
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                          Định dạng ngày tháng:
                        </label>
                        <select
                          value={formSettings.dinh_dang_ngay}
                          onChange={(e) =>
                            setFormSettings((prev) => ({
                              ...prev,
                              dinh_dang_ngay: e.target.value as OrderSettings['dinh_dang_ngay']
                            }))
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-xs font-semibold"
                        >
                          <option value="ddmmyy">ddmmyy (Ví dụ: 161026)</option>
                          <option value="ddmmyyyy">ddmmyyyy (Ví dụ: 16102026)</option>
                          <option value="yymmdd">yymmdd (Ví dụ: 261016)</option>
                          <option value="yyyymmdd">yyyymmdd (Ví dụ: 20261016)</option>
                          <option value="none">Không kèm ngày tháng</option>
                        </select>
                      </div>

                      {/* Độ dài số thứ tự */}
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                          Độ dài số đuôi:
                        </label>
                        <select
                          value={formSettings.do_dai_stt}
                          onChange={(e) =>
                            setFormSettings((prev) => ({
                              ...prev,
                              do_dai_stt: parseInt(e.target.value, 10) || 3
                            }))
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-xs font-semibold"
                        >
                          <option value={3}>3 chữ số (001, 002...)</option>
                          <option value={4}>4 chữ số (0001, 0002...)</option>
                          <option value={5}>5 chữ số (00001...)</option>
                          <option value={6}>6 chữ số (000001...)</option>
                        </select>
                      </div>
                    </div>

                    {/* Tùy chọn Reset theo ngày */}
                    <div className="pt-2 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <input
                          type="checkbox"
                          id="reset_day"
                          checked={formSettings.reset_theo_ngay}
                          onChange={(e) =>
                            setFormSettings((prev) => ({ ...prev, reset_theo_ngay: e.target.checked }))
                          }
                          className="w-4 h-4 text-amber-500 rounded border-slate-200 dark:border-slate-700 focus:ring-amber-500 cursor-pointer"
                        />
                        <label htmlFor="reset_day" className="text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                          Reset số thứ tự về 001 khi sang ngày mới (Khuyên dùng cho salon)
                        </label>
                      </div>

                      <div className="flex items-center gap-1.5 text-xs">
                        <span className="text-slate-500">Bắt đầu từ:</span>
                        <input
                          type="number"
                          min={1}
                          value={formSettings.bat_dau_tu}
                          onChange={(e) =>
                            setFormSettings((prev) => ({
                              ...prev,
                              bat_dau_tu: Math.max(1, parseInt(e.target.value, 10) || 1)
                            }))
                          }
                          className="w-16 px-2 py-1 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 text-center font-bold text-xs"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* KHỐI XEM TRƯỚC THỜI GIAN THỰC (LIVE PREVIEW CARD LUXURY GOLD) */}
                <div className="p-4 rounded-xl bg-gradient-to-br from-amber-500/10 via-amber-500/5 to-transparent border border-amber-300/80 dark:border-amber-700/60 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-brand-gold" />
                      <span className="text-xs font-bold uppercase tracking-wider text-amber-900 dark:text-amber-300">
                        Xem Trước Mã Đơn Sẽ Sinh Ra
                      </span>
                    </div>

                    <span className="text-[11px] font-mono font-medium text-slate-500 dark:text-slate-400">
                      Thời điểm hiện tại: {new Date().toLocaleDateString('vi-VN')}
                    </span>
                  </div>

                  {/* Hiển thị mã đơn tiếp theo cực nổi bật */}
                  <div className="flex flex-col sm:flex-row items-center justify-between p-3.5 bg-white dark:bg-slate-900 rounded-lg border border-amber-200 dark:border-amber-800/80 shadow-xs gap-3">
                    <div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                        Mã đơn hàng đầu tiên áp dụng mẫu mới:
                      </p>
                      <div className="font-mono text-xl sm:text-2xl font-black text-amber-700 dark:text-amber-300 tracking-wider">
                        {livePreviewCode}
                      </div>
                    </div>

                    {/* Danh sách 3 mã liên tiếp */}
                    <div className="text-right">
                      <p className="text-[10px] text-slate-400 uppercase tracking-wider font-bold mb-1">
                        Chuỗi 3 đơn tiếp theo:
                      </p>
                      <div className="flex items-center gap-1.5 font-mono text-xs font-bold text-slate-600 dark:text-slate-300">
                        <span className="bg-amber-100 dark:bg-amber-950/60 px-2 py-0.5 rounded text-amber-900 dark:text-amber-200">
                          {liveSamples[0]}
                        </span>
                        <span>➔</span>
                        <span className="bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">
                          {liveSamples[1]}
                        </span>
                        <span>➔</span>
                        <span className="bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">
                          {liveSamples[2]}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Thông tin mốc áp dụng */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 gap-1 pt-1">
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span>
                        Mốc áp dụng hiện tại:{' '}
                        <strong className="text-slate-700 dark:text-slate-300">
                          {orderSettingsData?.settings?.ap_dung_tu
                            ? new Date(orderSettingsData.settings.ap_dung_tu).toLocaleString('vi-VN')
                            : 'Mặc định ban đầu'}
                        </strong>
                      </span>
                    </div>

                    {nextCodeData?.nextCode && (
                      <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                        Hệ thống đã sẵn sàng cho đơn: {nextCodeData.nextCode}
                      </span>
                    )}
                  </div>
                </div>

                {/* NÚT HÀNH ĐỘNG CHÍNH */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
                  <p className="text-xs text-slate-500 dark:text-slate-400 text-center sm:text-left">
                    Nhấn <strong>Đồng Ý & Áp Dụng</strong> để bắt đầu kích hoạt mẫu số mới từ ngay lúc này.
                  </p>

                  <div className="flex items-center gap-2 w-full sm:w-auto">
                    <button
                      onClick={handleResetDefault}
                      className="flex-1 sm:flex-none px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold text-xs hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer text-center"
                    >
                      Hủy Bỏ
                    </button>
                    <button
                      onClick={handleSaveSettings}
                      disabled={updateSettingsMutation.isPending}
                      className="flex-1 sm:flex-none px-5 py-2.5 rounded-lg bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white font-bold text-xs shadow-sm transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                      <Check className="w-4 h-4" />
                      <span>{updateSettingsMutation.isPending ? 'Đang lưu vào SQLite...' : 'Đồng Ý & Áp Dụng Thiết Lập'}</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* BẢNG TÓM TẮT TRẠNG THÁI HIỆN TẠI */}
              <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs space-y-3">
                <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center gap-2">
                  <FileText className="w-4 h-4 text-slate-400" />
                  <span>Trạng thái cấu hình lưu trữ trên SQLite</span>
                </h3>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden divide-y divide-slate-200 dark:divide-slate-800">
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      <tr>
                        <td className="px-3.5 py-2.5 font-bold text-slate-500 bg-slate-50/50 dark:bg-slate-800/30 w-44">
                          Mẫu mã đang áp dụng:
                        </td>
                        <td className="px-3.5 py-2.5 font-mono font-bold text-amber-600 dark:text-amber-400">
                          {orderSettingsData?.settings?.mau_dinh_dang || 'HD-ddmmyy-001'}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-3.5 py-2.5 font-bold text-slate-500 bg-slate-50/50 dark:bg-slate-800/30">
                          Thời gian bắt đầu áp dụng:
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-700 dark:text-slate-300">
                          {orderSettingsData?.settings?.ap_dung_tu
                            ? new Date(orderSettingsData.settings.ap_dung_tu).toLocaleString('vi-VN')
                            : 'Mặc định ban đầu'}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-3.5 py-2.5 font-bold text-slate-500 bg-slate-50/50 dark:bg-slate-800/30">
                          Quy tắc đánh số:
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-700 dark:text-slate-300">
                          {orderSettingsData?.settings?.reset_theo_ngay
                            ? 'Tự động reset về 001 khi sang ngày mới'
                            : 'Tăng liên tục không phân biệt ngày'}
                        </td>
                      </tr>
                      <tr>
                        <td className="px-3.5 py-2.5 font-bold text-slate-500 bg-slate-50/50 dark:bg-slate-800/30">
                          Đơn hàng cũ trước mốc:
                        </td>
                        <td className="px-3.5 py-2.5 text-emerald-600 dark:text-emerald-400 font-bold">
                          Giữ nguyên 100% mã cũ, không bị thay đổi
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  )
}

