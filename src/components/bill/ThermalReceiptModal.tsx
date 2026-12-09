'use client'

import React, { useState, useEffect, useRef } from 'react'
import { Printer, X, Settings2, Check, Copy } from 'lucide-react'
import { BillData, LineItem, NhanVien, NhomDichVu } from '@/lib/bill-store'
import { getStoreProfile, saveStoreProfile, StoreProfile } from '@/lib/store-config'
import { formatVND, cleanStaffName, getStaffShortName, getStaffDisplayName } from '@/lib/format-utils'

interface ThermalReceiptModalProps {
  isOpen: boolean
  onClose: () => void
  bill: BillData | null
  staffName?: string
  staffList?: NhanVien[]
  serviceGroups?: NhomDichVu[]
  autoPrint?: boolean
}

export const ThermalReceiptModal: React.FC<ThermalReceiptModalProps> = ({
  isOpen,
  onClose,
  bill,
  staffName = 'Thu ngân',
  staffList,
  serviceGroups,
  autoPrint = false,
}) => {
  const [storeProfile, setStoreProfile] = useState<StoreProfile>(getStoreProfile())
  const cleanStaff = cleanStaffName(staffName) || 'Thu ngân'
  const [paperSize, setPaperSize] = useState<'80mm' | '58mm'>('80mm')
  const [showConfig, setShowConfig] = useState(false)
  const [tempProfile, setTempProfile] = useState<StoreProfile>(getStoreProfile())
  const [copiedText, setCopiedText] = useState(false)
  const printRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (isOpen) {
      const current = getStoreProfile()
      setStoreProfile(current)
      setTempProfile(current)

      // Fetch fresh profile from Server DB
      fetch('/api/store-profile')
        .then((res) => res.ok ? res.json() : null)
        .then((data) => {
          if (data && typeof data === 'object') {
            setStoreProfile(data)
            setTempProfile(data)
          }
        })
        .catch(() => {})
    }
  }, [isOpen])

  // Tự động gọi in bill khi được kích hoạt từ nút Xác nhận thanh toán
  useEffect(() => {
    if (isOpen && autoPrint) {
      const timer = setTimeout(() => {
        handlePrint()
      }, 400)
      return () => clearTimeout(timer)
    }
  }, [isOpen, autoPrint])

  const handleSaveConfig = () => {
    const updated = saveStoreProfile(tempProfile)
    setStoreProfile(updated)
    setShowConfig(false)
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('storage_store_profile_updated'))
    }
  }

  const handlePrint = () => {
    if (typeof window === 'undefined') return

    const printEl = document.getElementById('thermal-receipt-print-area')
    if (!printEl) {
      window.print()
      return
    }

    const iframe = document.createElement('iframe')
    iframe.style.position = 'fixed'
    iframe.style.right = '0'
    iframe.style.bottom = '0'
    iframe.style.width = '0'
    iframe.style.height = '0'
    iframe.style.border = '0'
    iframe.style.visibility = 'hidden'
    document.body.appendChild(iframe)

    const doc = iframe.contentWindow?.document
    if (!doc) {
      window.print()
      return
    }

    const widthCss = paperSize === '80mm' ? '76mm' : '52mm'
    const fontCss = paperSize === '80mm' ? '12px' : '10px'

    doc.open()
    doc.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>In Hóa Đơn Tạm Tính</title>
          <style>
            @page {
              size: ${paperSize === '80mm' ? '80mm auto' : '58mm auto'};
              margin: 0;
            }
            body {
              margin: 0;
              padding: 2mm;
              width: ${widthCss};
              font-family: 'Courier New', Courier, monospace, sans-serif;
              font-size: ${fontCss};
              line-height: 1.3;
              color: #000;
              background: #fff;
              -webkit-print-color-adjust: exact;
              print-color-adjust: exact;
            }
            * {
              box-sizing: border-box;
            }
            img {
              max-width: 100%;
              height: auto;
            }
            table {
              width: 100%;
              border-collapse: collapse;
            }
            th, td {
              padding: 2px 1px;
            }
            .text-center { text-align: center; }
            .text-right { text-align: right; }
            .text-left { text-align: left; }
            .font-bold { font-weight: bold; }
            .font-medium { font-weight: 500; }
            .flex { display: flex; }
            .justify-between { justify-content: space-between; }
            .justify-center { justify-content: center; }
            .items-center { align-items: center; }
            .flex-1 { flex: 1; }
            .w-16 { width: 4rem; }
            .w-12 { width: 3rem; }
            .h-12 { height: 3rem; }
            .rounded-full { border-radius: 9999px; }
            .overflow-hidden { overflow: hidden; }
            .object-cover { object-fit: cover; }
            .border { border: 1px solid #000; }
            .border-t { border-top: 1px solid #000; }
            .border-b { border-bottom: 1px solid #000; }
            .border-r { border-right: 1px solid #000; }
            .border-dashed { border-style: dashed !important; }
            .border-dotted { border-style: dotted !important; }
            .border-black { border-color: #000 !important; }
            .my-1 { margin-top: 4px; margin-bottom: 4px; }
            .my-1.5 { margin-top: 6px; margin-bottom: 6px; }
            .my-2 { margin-top: 8px; margin-bottom: 8px; }
            .mb-1 { margin-bottom: 4px; }
            .mb-2 { margin-bottom: 8px; }
            .py-1 { padding-top: 4px; padding-bottom: 4px; }
            .px-1 { padding-left: 4px; padding-right: 4px; }
            .pr-1 { padding-right: 4px; }
            .pl-1 { padding-left: 4px; }
            .space-y-0.5 > * + * { margin-top: 2px; }
            .space-y-1 > * + * { margin-top: 4px; }
            .space-y-2 > * + * { margin-top: 8px; }
            .uppercase { text-transform: uppercase; }
            .whitespace-nowrap { white-space: nowrap; }
            .break-words { word-break: break-word; }
          </style>
        </head>
        <body>
          ${printEl.innerHTML}
        </body>
      </html>
    `)
    doc.close()

    iframe.contentWindow?.focus()
    setTimeout(() => {
      iframe.contentWindow?.print()
      setTimeout(() => {
        try {
          document.body.removeChild(iframe)
        } catch {}
      }, 1000)
    }, 250)
  }

  if (!isOpen || !bill) return null

  // Flatten all line items across groups
  const allItems: LineItem[] = []
  if (bill.groups && Array.isArray(bill.groups)) {
    bill.groups.forEach((group) => {
      if (group.items && Array.isArray(group.items)) {
        allItems.push(...group.items)
      }
    })
  }

  // Calculate totals
  const subtotal = allItems.reduce(
    (sum, item) => sum + (item.gia_thuc_thu || item.gia_niem_yet || 0) * (item.so_luong || 1),
    0
  )
  const totalItemsCount = allItems.reduce((sum, item) => sum + (item.so_luong || 1), 0)

  const discountAmount = bill.discount_amount || bill.discount_voucher || 0
  const finalTotal = Math.max(0, subtotal - discountAmount)

  // Safe bill ID formatting
  const rawBillId = typeof bill?.id === 'string' && bill.id.trim() ? bill.id : `HD${Date.now().toString().slice(-6)}`
  const formattedBillId = rawBillId.startsWith('HD')
    ? rawBillId
    : `HD${rawBillId.replace(/[^0-9A-Z]/gi, '').slice(-8).toUpperCase()}`

  // Subcode snippet
  const subCode = rawBillId.slice(0, 6).toUpperCase()

  // Format date & time: HH:mm dd/MM/yyyy
  const billDate = bill?.created_at ? new Date(bill.created_at) : new Date()
  const timeStr = `${String(billDate.getHours()).padStart(2, '0')}:${String(billDate.getMinutes()).padStart(2, '0')}`
  const dateStr = `${String(billDate.getDate()).padStart(2, '0')}/${String(billDate.getMonth() + 1).padStart(2, '0')}/${billDate.getFullYear()}`
  const formattedDateTime = `${timeStr} ${dateStr}`

  // Tổng hợp cặp [Nhóm dịch vụ - Thợ thực hiện] từ bill (tương tự bảng Tổng hợp)
  const staffBookingSummaryMap = new Map<string, { group: string; staff: string }>()
  if (bill?.groups && Array.isArray(bill.groups)) {
    for (const group of bill.groups) {
      const gStaffId = group.nhan_vien_id
      for (const item of group.items || []) {
        const rawItem = item as any
        const staffId = rawItem.nhan_vien_id || item.nv_ghi_de_id || gStaffId
        const staffObj = staffList?.find((s) => s.id === staffId)
        const staffName = (staffObj ? getStaffDisplayName(staffObj) : '') || (rawItem.nhan_vien_name ? getStaffDisplayName(rawItem.nhan_vien_name) : '') || cleanStaffName(group.ten_nhom?.replace(/^.*?:\s*/, '')) || ''
        const groupName = item.nhom_dich_vu_ten || rawItem.ten_nhom_dv || serviceGroups?.find((sg) => sg.id === (item.nhom_dich_vu_id || group.nhom_dich_vu_id))?.ten_nhom || group.ten_nhom?.replace(/^Phân vùng:\s*/, '') || 'Dịch vụ'
        
        if (groupName && staffName && staffName !== 'Chưa gán') {
          const key = `${groupName}__${staffName}`
          staffBookingSummaryMap.set(key, { group: groupName, staff: staffName })
        }
      }
    }
  }
  const staffBookingSummary = Array.from(staffBookingSummaryMap.values())

  const bookingSummaryText = staffBookingSummary.length > 0
    ? staffBookingSummary.map((s) => `${s.group} (${s.staff})`).join(', ')
    : ''

  const generatePlainTextReceipt = () => {
    let text = `================================\n`
    text += `   ${(storeProfile?.name || 'THESTORY').toUpperCase()}\n`
    text += `   SĐT: ${storeProfile?.phone || ''}\n`
    text += `   Đ/c: ${storeProfile?.address || ''}\n`
    text += `--------------------------------\n`
    text += `       HÓA ĐƠN TẠM TÍNH\n`
    text += `Mã: ${formattedBillId} - ${subCode}\n`
    text += `Ngày: ${formattedDateTime}\n`
    text += `Khách: ${bill?.customer_name || 'Khách vãng lai'}\n`
    text += `NVBH: ${cleanStaff}\n`
    text += `--------------------------------\n`
    allItems.forEach((i) => {
      const p = (i.gia_thuc_thu || i.gia_niem_yet || 0).toLocaleString('vi-VN')
      const tt = ((i.gia_thuc_thu || i.gia_niem_yet || 0) * (i.so_luong || 1)).toLocaleString('vi-VN')
      text += `${i.ten_dich_vu}\n`
      text += `  ${p} x ${i.so_luong || 1} = ${tt}đ\n`
    })
    text += `--------------------------------\n`
    text += `Tạm tính: ${subtotal.toLocaleString('vi-VN')}đ\n`
    if (discountAmount > 0) text += `Giảm giá: -${discountAmount.toLocaleString('vi-VN')}đ\n`
    text += `TỔNG CỘNG: ${finalTotal.toLocaleString('vi-VN')}đ\n`
    text += `================================\n`
    if (bookingSummaryText) {
      text += `   ${bookingSummaryText}\n`
    } else {
      text += `   ${storeProfile?.receiptNoteTitle || 'Mức độ hài lòng'}\n`
    }
    text += ` ${storeProfile?.receiptFooterText || 'Cảm ơn quý khách và hẹn gặp lại'}\n\n\n`
    return text
  }

  const handleCopyText = () => {
    try {
      const text = generatePlainTextReceipt()
      if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text)
      } else {
        const textarea = document.createElement('textarea')
        textarea.value = text
        document.body.appendChild(textarea)
        textarea.select()
        document.execCommand('copy')
        document.body.removeChild(textarea)
      }
      setCopiedText(true)
      setTimeout(() => setCopiedText(false), 2000)
    } catch (e) {
      console.error('Copy text failed', e)
    }
  }



  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 overflow-y-auto print:p-0 print:bg-white print:static print:block">
      {/* Container - Normal screen view */}
      <div className="bg-white dark:bg-zinc-900 border border-line dark:border-zinc-800 rounded-2xl w-full max-w-lg overflow-hidden my-auto print:border-none print:w-full print:max-w-none print:m-0">
        
        {/* Modal Header (Hidden when printing) */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-line dark:border-zinc-800 bg-amber-50/50 dark:bg-zinc-800/50 print:hidden">
          <div className="flex items-center space-x-2">
            <Printer className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            <h2 className="text-base font-bold text-foreground dark:text-white font-beauty">
              Hóa Đơn Tạm Tính (In Nhiệt)
            </h2>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={() => setShowConfig(!showConfig)}
              className="p-2 rounded-lg text-muted hover:text-amber-600 hover:bg-amber-100/50 dark:hover:bg-zinc-800 transition-colors"
              title="Cấu hình thông tin cửa hàng"
            >
              <Settings2 className="w-4 h-4" />
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-lg text-muted hover:text-muted dark:hover:text-zinc-200 hover:bg-page dark:hover:bg-zinc-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Paper Size & Sunmi POS Toolbar (Hidden when printing) */}
        <div className="px-6 py-2.5 bg-zinc-100/80 dark:bg-zinc-800/80 border-b border-line dark:border-zinc-700/50 space-y-1.5 print:hidden">
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center space-x-2">
              <span className="font-semibold text-muted dark:text-zinc-400">Khổ giấy:</span>
              <button
                onClick={() => setPaperSize('80mm')}
                className={`px-2.5 py-1 rounded-md font-bold transition-all ${
                  paperSize === '80mm'
                    ? 'bg-amber-500 text-white'
                    : 'bg-white dark:bg-zinc-700 text-foreground/80 dark:text-zinc-300 hover:bg-zinc-200'
                }`}
              >
                K80 (80mm)
              </button>
              <button
                onClick={() => setPaperSize('58mm')}
                className={`px-2.5 py-1 rounded-md font-bold transition-all ${
                  paperSize === '58mm'
                    ? 'bg-amber-500 text-white'
                    : 'bg-white dark:bg-zinc-700 text-foreground/80 dark:text-zinc-300 hover:bg-zinc-200'
                }`}
              >
                K58 (Sunmi 58mm)
              </button>
            </div>

            <button
              onClick={handleCopyText}
              className="px-2.5 py-1 bg-white dark:bg-zinc-700 hover:bg-zinc-200 dark:hover:bg-zinc-600 text-foreground dark:text-zinc-200 border border-line-strong dark:border-zinc-600 rounded-md font-semibold text-[11px] flex items-center space-x-1 transition-colors"
              title="Sao chép văn bản phiếu in cho ứng dụng POS"
            >
              <Copy className="w-3 h-3" />
              <span>{copiedText ? 'Đã Copy Text!' : 'Copy Text In'}</span>
            </button>
          </div>
        </div>

        {/* Cấu hình cửa hàng Form Inline Collapsible */}
        {showConfig && (
          <div className="p-4 bg-amber-50/70 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-900/50 space-y-3 print:hidden animate-fade-in">
            <h3 className="text-xs font-bold text-amber-900 dark:text-amber-300 uppercase tracking-wider">Tùy chỉnh thông tin phiếu in</h3>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <label className="block font-semibold text-foreground/80 dark:text-zinc-300 mb-1">Tên Cửa Hàng</label>
                <input
                  type="text"
                  value={tempProfile.name}
                  onChange={(e) => setTempProfile({ ...tempProfile, name: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-line-strong dark:border-zinc-700 bg-white dark:bg-zinc-800 text-foreground dark:text-white"
                />
              </div>
              <div>
                <label className="block font-semibold text-foreground/80 dark:text-zinc-300 mb-1">Hotline / SĐT Cửa Hàng</label>
                <input
                  type="text"
                  value={tempProfile.phone}
                  onChange={(e) => setTempProfile({ ...tempProfile, phone: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-line-strong dark:border-zinc-700 bg-white dark:bg-zinc-800 text-foreground dark:text-white"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-foreground/80 dark:text-zinc-300 mb-1">Địa chỉ Cửa Hàng</label>
              <input
                type="text"
                value={tempProfile.address}
                onChange={(e) => setTempProfile({ ...tempProfile, address: e.target.value })}
                className="w-full px-2.5 py-1.5 rounded-lg border border-line-strong dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs text-foreground dark:text-white"
              />
            </div>

            {/* Logo Configuration (Web & Thermal Receipt) */}
            <div className="space-y-1.5 pt-1 border-t border-amber-200/50 dark:border-amber-900/40">
              <label className="block text-xs font-semibold text-foreground/80 dark:text-zinc-300">
                Logo Thương Hiệu (Hiển thị Web CRM & Phiếu In)
              </label>
              <div className="flex items-center space-x-3">
                <div className="w-12 h-12 rounded-xl border border-line-strong dark:border-zinc-700 bg-white dark:bg-zinc-800 flex items-center justify-center overflow-hidden shrink-0">
                  {tempProfile.logoUrl ? (
                    <img src={tempProfile.logoUrl} alt="Logo Spa" className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-[10px] text-muted font-bold text-center">No Logo</span>
                  )}
                </div>

                <div className="flex-1 space-y-1">
                  <div className="flex items-center space-x-2">
                    <label className="px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold cursor-pointer transition-colors">
                      <span>Tải ảnh logo...</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={async (e) => {
                          const file = e.target.files?.[0]
                          if (file) {
                            try {
                              const compressed = await (await import('@/lib/image-utils')).compressImage(file, 400, 0.8)
                              setTempProfile({ ...tempProfile, logoUrl: compressed })
                            } catch {
                              const reader = new FileReader()
                              reader.onload = (event) => {
                                setTempProfile({ ...tempProfile, logoUrl: event.target?.result as string })
                              }
                              reader.readAsDataURL(file)
                            }
                          }
                        }}
                        className="hidden"
                      />
                    </label>

                    {tempProfile.logoUrl && (
                      <button
                        type="button"
                        onClick={() => setTempProfile({ ...tempProfile, logoUrl: '' })}
                        className="px-2 py-1 text-xs text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg font-medium transition-colors"
                      >
                        Xóa Logo
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    placeholder="Hoặc dán URL hình ảnh logo (https://...)"
                    value={tempProfile.logoUrl || ''}
                    onChange={(e) => setTempProfile({ ...tempProfile, logoUrl: e.target.value })}
                    className="w-full px-2 py-1 text-[11px] rounded-lg border border-line-strong dark:border-zinc-700 bg-white dark:bg-zinc-800 text-foreground dark:text-white"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end space-x-2 pt-1">
              <button
                onClick={() => setShowConfig(false)}
                className="px-3 py-1 rounded-md border border-line-strong text-xs font-medium hover:bg-page"
              >
                Hủy
              </button>
              <button
                onClick={handleSaveConfig}
                className="px-3 py-1 rounded-md bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 flex items-center space-x-1"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Lưu thông tin</span>
              </button>
            </div>
          </div>
        )}

        {/* Thermal Receipt Preview Area */}
        <div className="p-6 bg-zinc-200/50 dark:bg-zinc-950 flex justify-center max-h-[60vh] overflow-y-auto print:p-0 print:bg-white print:max-h-none print:overflow-visible">
          <div
            id="thermal-receipt-print-area"
            ref={printRef}
            className={`bg-white text-black font-mono text-[12px] leading-snug p-4 border border-line-strong transition-all duration-300 print:border-none print:p-0 print:m-0 ${
              paperSize === '80mm' ? 'w-[320px]' : 'w-[240px]'
            }`}
            style={{
              fontFamily: "'Courier New', Courier, monospace, sans-serif",
            }}
          >
            {/* Header Section */}
            <div className="text-center space-y-1 mb-2">
              {/* Circular Avatar / Logo Placeholder */}
              <div className="flex justify-center mb-1">
                <div className="w-12 h-12 rounded-full border border-black flex items-center justify-center text-[10px] font-bold tracking-tighter overflow-hidden">
                  {storeProfile.logoUrl ? (
                    <img src={storeProfile.logoUrl} alt="Logo" className="w-full h-full object-cover" />
                  ) : (
                    <span>shop_avatar</span>
                  )}
                </div>
              </div>

              {/* Store Name */}
              <div className="font-bold text-[14px] uppercase tracking-wide">{storeProfile.name}</div>

              {/* Phone & Address */}
              <div className="text-[11px] font-medium leading-tight">
                {storeProfile.phone} - {storeProfile.address}
              </div>
            </div>

            {/* Solid Horizontal Line */}
            <div className="border-t border-black my-2"></div>

            {/* Receipt Title & Meta Info */}
            <div className="text-center space-y-0.5 mb-2">
              <div className="font-bold text-[14px] uppercase">HÓA ĐƠN TẠM TÍNH</div>
              <div className="text-[11px] font-medium">
                {formattedBillId} - {subCode} - {formattedDateTime}
              </div>
            </div>

            {/* Customer & Staff Info */}
            <div className="space-y-0.5 text-[11px] mb-2">
              <div className="flex">
                <span className="w-16 font-medium">Khách:</span>
                <span className="font-bold flex-1">{bill.customer_name || 'Khách vãng lai'}</span>
              </div>
              <div className="flex">
                <span className="w-16 font-medium">ĐT:</span>
                <span className="font-bold flex-1">{bill.customer_phone || '---'}</span>
              </div>
              <div className="flex">
                <span className="w-16 font-medium">NVBH:</span>
                <span className="font-bold flex-1">{cleanStaff}</span>
              </div>
            </div>

            {/* Items Table: Viền ngoài nét liền, viền trong nét đứt, nội dung in đậm */}
            <table
              className="w-full text-[11px] border-collapse mt-2 mb-0"
              style={{
                border: '1.5px solid #000000',
              }}
            >
              <thead>
                <tr style={{ borderBottom: '1px dashed #000000' }}>
                  <th style={{ textAlign: 'left', fontWeight: 800, padding: '5px 3px', borderRight: '1px dashed #000000', width: '44%' }}>
                    Sản phẩm
                  </th>
                  <th style={{ textAlign: 'right', fontWeight: 800, padding: '5px 3px', borderRight: '1px dashed #000000', width: '22%' }}>
                    Đơn giá
                  </th>
                  <th style={{ textAlign: 'center', fontWeight: 800, padding: '5px 3px', borderRight: '1px dashed #000000', width: '10%' }}>
                    SL
                  </th>
                  <th style={{ textAlign: 'right', fontWeight: 800, padding: '5px 3px', width: '24%' }}>
                    T.tiền
                  </th>
                </tr>
              </thead>
              <tbody>
                {allItems.length > 0 ? (
                  allItems.map((item, index) => {
                    const price = item.gia_thuc_thu || item.gia_niem_yet || 0
                    const qty = item.so_luong || 1
                    const total = price * qty
                    const isLast = index === allItems.length - 1

                    return (
                      <tr
                        key={index}
                        style={{
                          borderBottom: isLast ? 'none' : '1px dashed #000000',
                        }}
                      >
                        <td
                          style={{
                            padding: '5px 3px',
                            fontWeight: 700,
                            borderRight: '1px dashed #000000',
                            textAlign: 'left',
                            verticalAlign: 'top',
                            wordBreak: 'break-word',
                          }}
                        >
                          {item.ten_dich_vu}
                        </td>
                        <td
                          style={{
                            padding: '5px 3px',
                            fontWeight: 700,
                            borderRight: '1px dashed #000000',
                            textAlign: 'right',
                            verticalAlign: 'top',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {price.toLocaleString('vi-VN')}
                        </td>
                        <td
                          style={{
                            padding: '5px 3px',
                            fontWeight: 700,
                            borderRight: '1px dashed #000000',
                            textAlign: 'center',
                            verticalAlign: 'top',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {qty}
                        </td>
                        <td
                          style={{
                            padding: '5px 3px',
                            fontWeight: 800,
                            textAlign: 'right',
                            verticalAlign: 'top',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {total.toLocaleString('vi-VN')}
                        </td>
                      </tr>
                    )
                  })
                ) : (
                  <tr>
                    <td colSpan={4} className="text-center py-2 italic text-muted">
                      Chưa có dịch vụ/sản phẩm
                    </td>
                  </tr>
                )}
              </tbody>
            </table>

            {/* Dòng Tổng cộng đóng khung nối liền phía dưới bảng */}
            <div
              style={{
                border: '1.5px solid #000000',
                borderTop: 'none',
                padding: '5px 4px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'baseline',
                fontSize: '11px',
                fontWeight: 800,
                marginBottom: '4px',
              }}
            >
              <span>Tổng cộng {totalItemsCount}SP</span>
              <span style={{ fontSize: '12px' }}>{finalTotal.toLocaleString('vi-VN')} đ</span>
            </div>

            {/* Tóm tắt chi tiết (nếu có giảm giá/voucher) */}
            {(discountAmount > 0 || subtotal !== finalTotal) && (
              <div className="space-y-0.5 text-[10px] my-1 px-1">
                <div className="flex justify-between items-center text-slate-600">
                  <span>Tạm tính</span>
                  <span>{subtotal.toLocaleString('vi-VN')} đ</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between items-center text-rose-800 font-semibold">
                    <span>Giảm giá / Voucher</span>
                    <span>-{discountAmount.toLocaleString('vi-VN')} đ</span>
                  </div>
                )}
              </div>
            )}

            {/* Dotted Line Before Footer */}
            <div className="border-t border-dashed border-black my-2"></div>

            {/* Footer Section: Thay thế Mức độ hài lòng bằng Dịch vụ (Thợ thực hiện) */}
            <div className="text-center space-y-1.5 py-1">
              <div className="text-[12px] font-bold tracking-tight text-center">
                {bookingSummaryText || storeProfile.receiptNoteTitle || 'Mức độ hài lòng'}
              </div>

              <div className="border-t border-dashed border-black my-1.5"></div>

              <div className="text-[11px] font-bold">
                {storeProfile.receiptFooterText || 'Cảm ơn quý khách và hẹn gặp lại'}
              </div>
            </div>
          </div>
        </div>

        {/* Modal Footer Controls (Hidden when printing) */}
        <div className="px-6 py-4 bg-white dark:bg-zinc-900 border-t border-line dark:border-zinc-800 flex items-center justify-between gap-2 print:hidden">
          <button
            onClick={onClose}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold text-muted dark:text-zinc-400 hover:bg-page dark:hover:bg-zinc-800 transition-colors"
          >
            Đóng
          </button>

          <div className="flex items-center space-x-2">
            {/* Standard Browser Window Print */}
            <button
              onClick={handlePrint}
              className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold flex items-center space-x-1.5 transition-all cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>In Phiếu</span>
            </button>
          </div>
        </div>
      </div>

      {/* Global CSS for Media Print */}
      <style dangerouslySetInnerHTML={{
        __html: `
        @media print {
          html, body {
            width: ${paperSize === '80mm' ? '78mm' : '54mm'} !important;
            margin: 0 !important;
            padding: 0 !important;
            background: white !important;
            color: black !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          body * {
            visibility: hidden !important;
          }
          #thermal-receipt-print-area,
          #thermal-receipt-print-area * {
            visibility: visible !important;
          }
          #thermal-receipt-print-area {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: ${paperSize === '80mm' ? '78mm' : '54mm'} !important;
            margin: 0 !important;
            padding: 1mm !important;
            border: none !important;
            box-shadow: none !important;
            background: white !important;
            color: black !important;
            font-size: ${paperSize === '80mm' ? '12px' : '10px'} !important;
          }
          @page {
            size: ${paperSize === '80mm' ? '80mm auto' : '58mm auto'};
            margin: 0mm;
          }
        }
      `
      }} />
    </div>
  )
}
