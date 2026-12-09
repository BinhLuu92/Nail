'use client'

import React, { useState, useEffect, useRef } from 'react'
import { Plus, Trash2, X, Check, CreditCard, Banknote, Landmark, Wallet, AlertCircle, Loader2 } from 'lucide-react'

export interface PaymentItem {
  id?: string
  phuong_thuc: 'tien_mat' | 'chuyen_khoan' | 'the' | 'tru_so_du_the' | 'ghi_no'
  so_tien: number
  tham_chieu?: string
}

interface PaymentModalProps {
  isOpen: boolean
  onClose: () => void
  totalAmount: number
  customerName?: string
  customerDepositBalance?: number
  initialPayments?: PaymentItem[]
  isPaidBill?: boolean
  onConfirm: (payments: PaymentItem[]) => Promise<void> | void
}

const PAYMENT_METHODS: { key: PaymentItem['phuong_thuc']; label: string; icon: any; requireRef: boolean }[] = [
  { key: 'chuyen_khoan', label: 'Ngân hàng (Chuyển khoản)', icon: Landmark, requireRef: true },
  { key: 'tien_mat', label: 'Tiền mặt', icon: Banknote, requireRef: false },
  { key: 'the', label: 'Thẻ (POS / Quẹt thẻ)', icon: CreditCard, requireRef: true },
  { key: 'tru_so_du_the', label: 'Trừ số dư thẻ', icon: Wallet, requireRef: false },
  { key: 'ghi_no', label: 'Ghi nợ', icon: AlertCircle, requireRef: false },
]

export const PaymentModal: React.FC<PaymentModalProps> = ({
  isOpen,
  onClose,
  totalAmount = 0,
  customerName,
  customerDepositBalance = 0,
  initialPayments,
  isPaidBill = false,
  onConfirm,
}) => {
  const safeTotalAmount = typeof totalAmount === 'number' && !isNaN(totalAmount) ? Math.max(0, totalAmount) : 0
  const safeDeposit = typeof customerDepositBalance === 'number' && !isNaN(customerDepositBalance) ? Math.max(0, customerDepositBalance) : 0

  const [payments, setPayments] = useState<PaymentItem[]>([
    { phuong_thuc: 'tien_mat', so_tien: safeTotalAmount, tham_chieu: '' }
  ])
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Chỉ nạp lại state khi Modal chuyển từ Đóng -> Mở, chống tuyệt đối reset khi cha re-render
  const prevIsOpenRef = useRef(false)
  useEffect(() => {
    if (isOpen && !prevIsOpenRef.current) {
      setIsSubmitting(false)
      if (initialPayments && initialPayments.length > 0) {
        setPayments(
          initialPayments.map((p) => ({
            phuong_thuc: p.phuong_thuc,
            so_tien: Number(p.so_tien || 0),
            tham_chieu: p.tham_chieu || '',
          }))
        )
      } else {
        setPayments([{ phuong_thuc: 'tien_mat', so_tien: safeTotalAmount, tham_chieu: '' }])
      }
    }
    prevIsOpenRef.current = isOpen
  }, [isOpen, safeTotalAmount, initialPayments])

  if (!isOpen) return null

  const handleAddPayment = () => {
    const currentTotal = payments.reduce((sum, p) => sum + (p.so_tien || 0), 0)
    const remaining = Math.max(0, safeTotalAmount - currentTotal)
    setPayments([
      ...payments,
      { phuong_thuc: 'chuyen_khoan', so_tien: remaining, tham_chieu: '' }
    ])
  }

  const handleRemovePayment = (index: number) => {
    if (payments.length <= 1) return
    setPayments(payments.filter((_, i) => i !== index))
  }

  const handleUpdatePayment = (index: number, field: keyof PaymentItem, value: any) => {
    const updated = [...payments]
    updated[index] = { ...updated[index], [field]: value }
    setPayments(updated)
  }

  const totalEntered = payments.reduce((sum, p) => sum + (Number(p.so_tien) || 0), 0)
  const isSufficient = totalEntered >= safeTotalAmount

  const handleConfirmAction = async () => {
    if (!isSufficient || isSubmitting) return
    const validPayments = payments.filter((p) => (Number(p.so_tien) || 0) > 0)
    if (validPayments.length === 0) return

    try {
      setIsSubmitting(true)
      await onConfirm(validPayments)
    } catch (err) {
      console.error('Lỗi khi lưu thanh toán:', err)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-3 sm:p-4 animate-fade-in">
      <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl w-full max-w-lg max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-zinc-800 bg-amber-50/50 dark:bg-zinc-800/50 shrink-0">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-foreground dark:text-white font-beauty">
              {isPaidBill ? 'Thu Thêm / Đổi Hình Thức Thanh Toán' : 'Xác Nhận Thanh Toán'}
            </h2>
            {customerName && (
              <p className="text-xs text-muted font-medium">Khách hàng: <span className="font-semibold text-foreground dark:text-zinc-200">{customerName}</span></p>
            )}
          </div>
          <button
            onClick={onClose}
            type="button"
            className="p-1.5 rounded-lg text-muted hover:text-foreground dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body: Scrollable */}
        <div className="flex flex-col flex-1 overflow-hidden">
          <div className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1">
            {/* Total Summary Header */}
            <div className="flex items-center justify-between p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-400">Tổng Cần Thanh Toán</span>
              <span className="text-xl sm:text-2xl font-black text-amber-600 dark:text-amber-400 font-mono tracking-tight">
                {safeTotalAmount.toLocaleString('vi-VN')} <span className="text-xs font-bold">VND</span>
              </span>
            </div>

            {/* Customer Deposit Balance Banner if present */}
            {safeDeposit > 0 && (
              <div className="flex items-center justify-between text-xs p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900/50 font-medium">
                <span>Số dư thẻ / cọc hiện có:</span>
                <span className="font-bold font-mono">{safeDeposit.toLocaleString('vi-VN')} đ</span>
              </div>
            )}

            {/* Dynamic Payment Rows */}
            <div className="space-y-2.5">
              <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Chi tiết phương thức thanh toán:
              </div>
              {payments.map((p, idx) => {
                const selectedMethod = PAYMENT_METHODS.find(m => m.key === p.phuong_thuc) || PAYMENT_METHODS[0]
                const MethodIcon = selectedMethod.icon

                return (
                  <div key={idx} className="p-3 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-800/40 space-y-2">
                    <div className="flex items-center space-x-2">
                      {/* Method Dropdown */}
                      <div className="relative flex-1">
                        <select
                          value={p.phuong_thuc}
                          onChange={(e) => handleUpdatePayment(idx, 'phuong_thuc', e.target.value as PaymentItem['phuong_thuc'])}
                          className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg pl-9 pr-3 py-2 text-xs font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-brand-gold cursor-pointer"
                        >
                          {PAYMENT_METHODS.map(m => (
                            <option key={m.key} value={m.key}>{m.label}</option>
                          ))}
                        </select>
                        <MethodIcon className="w-4 h-4 text-amber-600 dark:text-amber-400 absolute left-2.5 top-2.5 pointer-events-none" />
                      </div>

                      {/* Amount Input */}
                      <div className="w-36">
                        <input
                          type="number"
                          min="0"
                          value={p.so_tien || ''}
                          onChange={(e) => handleUpdatePayment(idx, 'so_tien', Math.max(0, parseInt(e.target.value, 10) || 0))}
                          placeholder="Số tiền"
                          className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-xs font-bold font-mono text-slate-900 dark:text-white focus:outline-none focus:border-brand-gold text-right"
                        />
                      </div>

                      {/* Remove button */}
                      <button
                        type="button"
                        onClick={() => handleRemovePayment(idx)}
                        disabled={payments.length <= 1}
                        className="p-2 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
                        title="Xóa dòng"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Optional Reference Input for transfer/card */}
                    {selectedMethod.requireRef && (
                      <input
                        type="text"
                        value={p.tham_chieu || ''}
                        onChange={(e) => handleUpdatePayment(idx, 'tham_chieu', e.target.value)}
                        placeholder={p.phuong_thuc === 'the' ? 'Mã chuẩn chi / 4 số cuối thẻ / ghi chú POS' : 'Mã giao dịch / số tài khoản / ghi chú tham chiếu'}
                        className="w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg px-3 py-1.5 text-xs text-foreground/80 dark:text-zinc-300 placeholder-zinc-400 focus:outline-none focus:border-amber-500"
                      />
                    )}
                  </div>
                )
              })}
            </div>

            {/* Add Method Button */}
            <button
              type="button"
              onClick={handleAddPayment}
              className="w-full py-2 border border-dashed border-amber-300 dark:border-amber-700/60 rounded-xl text-xs font-bold text-amber-700 dark:text-amber-400 hover:bg-amber-50/50 dark:hover:bg-amber-950/30 transition-colors flex items-center justify-center space-x-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>+ Thêm hình thức thanh toán kết hợp</span>
            </button>
          </div>

          {/* Modal Footer: Sticky Bottom */}
          <div className="p-4 border-t border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900/90 shrink-0 space-y-3">
            {/* Payment Total Status */}
            <div className="flex justify-between items-center text-xs">
              <span className="text-muted font-medium">Đã nhập thanh toán:</span>
              <span className={`font-bold font-mono text-sm ${isSufficient ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                {totalEntered.toLocaleString('vi-VN')} đ
              </span>
            </div>

            {!isSufficient && (
              <p className="text-[11px] text-rose-500 font-semibold flex items-center">
                <AlertCircle className="w-3.5 h-3.5 inline shrink-0 mr-1" />
                <span>Còn thiếu {(safeTotalAmount - totalEntered).toLocaleString('vi-VN')} đ nữa mới đủ tổng bill</span>
              </p>
            )}

            {/* Direct Action Button */}
            <button
              type="button"
              onClick={handleConfirmAction}
              disabled={!isSufficient || isSubmitting}
              className="w-full py-2.5 sm:py-3 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white font-bold text-sm rounded-xl transition-all flex items-center justify-center space-x-2 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shadow-sm active:scale-[0.99]"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Đang lưu...</span>
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  <span>Lưu</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
