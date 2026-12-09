'use client'

import { useState, useEffect } from 'react'
import {
  X,
  Maximize2,
  CheckCircle2,
  Clock,
  RefreshCw,
  Camera,
  CreditCard,
  UserCheck,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import { formatVND, formatBillTime, formatServiceDoneTime } from '@/lib/format-utils'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'

interface BillLineItem {
  ten_dich_vu?: string
  so_luong?: number
  gia_thuc_thu?: number
  gia_niem_yet?: number
  so_tien?: number
  is_done?: boolean
  completed_at?: string
}

interface BillGroup {
  nhan_vien_id?: string
  nhan_vien_ten?: string
  ten_nhom?: string
  tong_phu?: number
  completed_at?: string
  line_items?: BillLineItem[]
  items?: BillLineItem[]
  bill_dong?: BillLineItem[]
}

interface BillDetailData {
  id: string
  status?: string
  trang_thai?: string
  customer_name?: string
  customer_phone?: string
  khach_hang?: { ho_ten: string | null; sdt?: string | null } | null
  created_at?: string
  updated_at?: string
  discount_amount?: number
  groups?: BillGroup[]
}

export function getBillStatusBadge(status: string) {
  switch (status) {
    case 'da_thanh_toan':
      return (
        <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-[11px] font-bold">
          <CheckCircle2 className="w-3 h-3" />
          <span>Đã thanh toán</span>
        </span>
      )
    case 'dang_thuc_hien':
    case 'dang_phuc_vu':
      return (
        <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 text-[11px] font-bold">
          <Clock className="w-3 h-3" />
          <span>Đang thực hiện</span>
        </span>
      )
    case 'cho_thanh_toan':
      return (
        <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 text-[11px] font-bold">
          <Clock className="w-3 h-3" />
          <span>Chờ thanh toán</span>
        </span>
      )
    case 'da_hoan_tien':
      return (
        <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20 text-[11px] font-bold">
          <RefreshCw className="w-3 h-3" />
          <span>Đã hoàn tiền</span>
        </span>
      )
    case 'da_huy':
      return (
        <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 text-[11px] font-bold">
          <X className="w-3 h-3" />
          <span>Đã hủy</span>
        </span>
      )
    default:
      return (
        <span className="px-2.5 py-0.5 rounded-full bg-page dark:bg-zinc-800 text-muted dark:text-zinc-400 text-[11px] font-bold">
          {status}
        </span>
      )
  }
}

export interface ReadOnlyBillDetailModalProps {
  billId: string
  onClose: () => void
}

export function ReadOnlyBillDetailModal({ billId, onClose }: ReadOnlyBillDetailModalProps) {
  const [billData, setBillData] = useState<BillDetailData | null>(null)
  const [imagesList, setImagesList] = useState<{ id: string; public_url: string }[]>([])
  const [loading, setLoading] = useState<boolean>(true)
  const [lightboxImages, setLightboxImages] = useState<string[]>([])
  const [lightboxIndex, setLightboxIndex] = useState<number>(0)

  useEffect(() => {
    let isMounted = true
    async function fetchDetail() {
      setLoading(true)
      try {
        const cleanId = billId.replace(/^#/, '')
        const [resBill, resImgs] = await Promise.all([
          fetch(`/api/bills/${cleanId}`),
          fetch(`/api/bills/${cleanId}/images`),
        ])

        if (resBill.ok) {
          const b = await resBill.json()
          if (isMounted) setBillData(b)
        }

        if (resImgs.ok) {
          const imgObj = await resImgs.json()
          if (isMounted && imgObj.images) setImagesList(imgObj.images)
        }
      } catch (err) {
        console.warn('Lỗi fetch chi tiết bill:', err)
      } finally {
        if (isMounted) setLoading(false)
      }
    }

    fetchDetail()
    return () => {
      isMounted = false
    }
  }, [billId])

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="p-5 sm:p-6 bg-surface border border-line rounded-2xl max-w-2xl w-full space-y-4 overflow-y-auto max-h-[90vh] text-foreground shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-line pb-3">
          <div>
            <h3 className="text-base sm:text-lg font-extrabold text-foreground font-beauty flex items-center space-x-2">
              <span>Chi tiết đơn #{billId.replace(/^#/, '')}</span>
              {billData && getBillStatusBadge(billData.status || billData.trang_thai || '')}
            </h3>
            <p className="text-xs text-muted">Chế độ xem thông tin chi tiết (Read-only)</p>
          </div>
          <button
            onClick={onClose}
            className="text-xs text-muted hover:text-foreground font-bold px-3 py-1.5 bg-page border border-line rounded-xl cursor-pointer transition-colors"
          >
            Đóng
          </button>
        </div>

        {loading ? (
          <div className="py-12 text-center">
            <LoadingSpinner label="Đang tải chi tiết đơn hàng..." />
          </div>
        ) : !billData ? (
          <div className="py-8 text-center text-rose-400 text-xs">
            Không tìm thấy dữ liệu hóa đơn này!
          </div>
        ) : (
          <div className="space-y-4 text-xs">
            {/* Customer & Time Info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 bg-page rounded-xl border border-line">
              <div>
                <span className="text-[10px] text-muted block">Khách hàng:</span>
                <span className="font-extrabold text-sm text-foreground">
                  {billData.customer_name || billData.khach_hang?.ho_ten || 'Khách lẻ'}
                </span>
                {(billData.customer_phone || billData.khach_hang?.sdt) && (
                  <span className="text-xs text-muted block font-mono">
                    {billData.customer_phone || billData.khach_hang?.sdt}
                  </span>
                )}
              </div>

              <div className="text-left sm:text-right">
                <span className="text-[10px] text-muted block">Thời gian phục vụ:</span>
                <span className="font-mono text-xs text-foreground block">
                  Tạo đơn: {formatBillTime(billData.created_at)}
                </span>
                {billData.updated_at && (
                  <span className="font-mono text-[11px] text-muted block">
                    Đóng bill: {formatBillTime(billData.updated_at)}
                  </span>
                )}
              </div>
            </div>

            {/* Service Breakdown Grouped by KTV */}
            <div className="space-y-2">
              <h4 className="font-extrabold text-xs uppercase tracking-wider text-foreground font-beauty flex items-center space-x-1">
                <UserCheck className="w-4 h-4 text-brand-gold" />
                <span>Danh sách dịch vụ theo KTV</span>
              </h4>

              {(!billData.groups || billData.groups.length === 0) ? (
                <p className="text-xs text-muted italic">Không có dịch vụ nào</p>
              ) : (
                <div className="space-y-3">
                  {billData.groups.map((group: BillGroup, idx: number) => {
                    const lineItems = group.line_items || group.items || group.bill_dong || []
                    const groupTotal = lineItems.reduce(
                      (s: number, l: BillLineItem) => s + Number(l.gia_thuc_thu ?? l.gia_niem_yet ?? 0) * Number(l.so_luong || 1),
                      0
                    )
                    const cleanGroupName = (group.ten_nhom || '')
                      .replace(/^Phân vùng:\s*/i, '')
                      .trim()
                    const displayStaff = group.nhan_vien_ten || cleanGroupName || (group.nhan_vien_id ? 'KTV' : 'Không gán KTV')

                    return (
                      <div
                        key={idx}
                        className="bg-page p-3 rounded-xl border border-line space-y-2"
                      >
                        <div className="flex items-center justify-between border-b border-line pb-1.5">
                          <span className="font-bold text-foreground text-xs flex items-center space-x-1.5">
                            <span>KTV #{idx + 1}:</span>
                            <span className="text-brand-gold">{displayStaff}</span>
                            {group.completed_at && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-mono font-medium text-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 px-1.5 py-0.5 rounded border border-emerald-200 dark:border-emerald-800">
                                <Clock className="w-2.5 h-2.5 text-emerald-600" />
                                <span>{formatServiceDoneTime(group.completed_at)}</span>
                              </span>
                            )}
                          </span>
                          <span className="font-mono font-bold text-xs text-brand-gold">
                            {formatVND(groupTotal)}đ
                          </span>
                        </div>

                        <div className="space-y-1.5 text-xs">
                          {lineItems.map((item: BillLineItem, lIdx: number) => (
                            <div key={lIdx} className="flex justify-between items-center text-[11px] py-0.5">
                              <span className="font-medium text-foreground">
                                {item.ten_dich_vu} <span className="text-muted font-mono font-normal">x{item.so_luong || 1}</span>
                              </span>
                              <span className="font-mono text-foreground font-semibold shrink-0">
                                {formatVND(Number(item.gia_thuc_thu ?? item.gia_niem_yet ?? 0))}đ
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            {/* Payment Summary */}
            <div className="p-3.5 bg-page rounded-xl border border-line space-y-2">
              <h4 className="font-extrabold text-xs uppercase tracking-wider text-foreground font-beauty flex items-center space-x-1">
                <CreditCard className="w-4 h-4 text-emerald-500" />
                <span>Thanh toán & Chiết khấu</span>
              </h4>

              <div className="space-y-1 pt-1 border-t border-line text-xs">
                {(billData.discount_amount ?? 0) > 0 && (
                  <div className="flex justify-between text-muted">
                    <span>Giảm giá / Voucher:</span>
                    <span className="font-mono text-rose-500">-{formatVND(billData.discount_amount)}đ</span>
                  </div>
                )}

                <div className="flex justify-between font-bold text-sm text-foreground pt-1">
                  <span>Tổng tiền thanh toán:</span>
                  <span className="font-mono text-brand-gold text-base">
                    {formatVND(
                      billData.groups
                        ? billData.groups.reduce((sum: number, g: BillGroup) => {
                            const items = g.line_items || g.items || []
                            return sum + items.reduce((s: number, l: BillLineItem) => s + Number(l.gia_thuc_thu ?? l.gia_niem_yet ?? 0) * Number(l.so_luong || 1), 0)
                          }, 0) - Number(billData.discount_amount || 0)
                        : 0
                    )}
                    đ
                  </span>
                </div>
              </div>
            </div>

            {/* Product Photos Section */}
            <div className="space-y-2">
              <h4 className="font-extrabold text-xs uppercase tracking-wider text-foreground font-beauty flex items-center space-x-1">
                <Camera className="w-4 h-4 text-purple-500" />
                <span>Ảnh sản phẩm hoàn thành ({imagesList.length})</span>
              </h4>

              {imagesList.length === 0 ? (
                <div className="p-4 bg-rose-500/5 border border-dashed border-rose-500/20 rounded-xl text-center">
                  <span className="text-[11px] text-rose-400 font-semibold">
                    ⚠️ Chưa có ảnh sản phẩm đính kèm cho đơn hàng này
                  </span>
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2">
                  {imagesList.map((img, idx) => (
                    <div
                      key={img.id || idx}
                      onClick={() => {
                        setLightboxImages(imagesList.map((i) => i.public_url))
                        setLightboxIndex(idx)
                      }}
                      className="relative aspect-square rounded-lg overflow-hidden border border-line group cursor-pointer bg-page"
                    >
                      <img
                        src={img.public_url}
                        alt={`Ảnh sản phẩm ${idx + 1}`}
                        className="w-full h-full object-cover transition-transform duration-200"
                      />
                      <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <Maximize2 className="w-4 h-4 text-white" />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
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
                className="absolute left-4 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-white/10 text-white/80 hover:text-white hover:bg-white/20 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
              <button
                onClick={() => setLightboxIndex((prev) => (prev < lightboxImages.length - 1 ? prev + 1 : 0))}
                className="absolute right-4 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-white/10 text-white/80 hover:text-white hover:bg-white/20 transition-colors cursor-pointer"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            </>
          )}

          <div className="max-w-3xl max-h-[85vh] relative flex flex-col items-center">
            <img
              src={lightboxImages[lightboxIndex]}
              alt={`Xem ảnh ${lightboxIndex + 1}`}
              className="max-w-full max-h-[80vh] object-contain rounded-xl shadow-2xl"
            />
            {lightboxImages.length > 1 && (
              <span className="text-white/70 text-xs font-mono mt-3">
                {lightboxIndex + 1} / {lightboxImages.length}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

