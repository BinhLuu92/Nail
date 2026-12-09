'use client'

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react'
import { CircleCheck, CircleAlert, Info, X } from 'lucide-react'
import { clsx } from 'clsx'

export type ToastType = 'success' | 'error' | 'info'

interface ToastItem {
  id: number
  message: string
  type: ToastType
  closing: boolean
}

interface ToastContextValue {
  showToast: (message: string, type?: ToastType) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

const AUTO_CLOSE_MS = 4000
const MAX_TOASTS = 3

const ICONS: Record<ToastType, { Icon: typeof CircleCheck; className: string }> = {
  success: { Icon: CircleCheck, className: 'text-emerald-600' },
  error: { Icon: CircleAlert, className: 'text-red-600' },
  info: { Icon: Info, className: 'text-muted' },
}

/**
 * Toast dùng chung (overlay.md › Toast): màn hẹp ở đỉnh giữa, từ sm ở góc dưới phải.
 * Xong việc thì tự tắt sau ~4 giây; lỗi thì không tự tắt, có nút đóng.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const nextId = useRef(1)

  const dismiss = useCallback((id: number) => {
    setToasts((list) => list.map((t) => (t.id === id ? { ...t, closing: true } : t)))
    // Giữ trong DOM qua pha "đang đóng" để chạy chuyển động ra, rồi mới gỡ
    window.setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), 200)
  }, [])

  const showToast = useCallback(
    (message: string, type: ToastType = 'success') => {
      const id = nextId.current++
      setToasts((list) => [...list, { id, message, type, closing: false }].slice(-MAX_TOASTS))
      if (type !== 'error') window.setTimeout(() => dismiss(id), AUTO_CLOSE_MS)
    },
    [dismiss]
  )

  const value = useMemo(() => ({ showToast }), [showToast])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <section
        aria-live="polite"
        aria-label="Thông báo"
        className="pointer-events-none fixed inset-x-0 top-3 z-[100] flex flex-col items-center gap-2 px-4 sm:inset-x-auto sm:top-auto sm:right-6 sm:bottom-6 sm:items-end sm:px-0"
      >
        {toasts.map((t) => {
          const { Icon, className } = ICONS[t.type]
          return (
            <div
              key={t.id}
              role={t.type === 'error' ? 'alert' : 'status'}
              data-state={t.closing ? 'closing' : 'open'}
              className="ths-toast pointer-events-auto flex w-auto min-w-72 max-w-md items-center gap-3 rounded-2xl border border-line bg-surface py-3 pr-3 pl-4 text-foreground shadow-lg"
            >
              <Icon className={clsx('size-5 shrink-0', className)} aria-hidden />
              <p className="min-w-0 flex-1 text-sm text-pretty">{t.message}</p>
              {t.type === 'error' && (
                <button
                  type="button"
                  onClick={() => dismiss(t.id)}
                  aria-label="Đóng thông báo"
                  className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted hover:bg-black/5 hover:text-foreground"
                >
                  <X className="size-4" aria-hidden />
                </button>
              )}
            </div>
          )
        })}
      </section>
    </ToastContext.Provider>
  )
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast phải nằm trong <ToastProvider>')
  return ctx
}
