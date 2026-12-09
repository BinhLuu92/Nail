'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Trash2, CircleHelp } from 'lucide-react'
import { clsx } from 'clsx'

export interface ConfirmOptions {
  /** Câu hỏi, VD "Xoá nhân viên?" */
  title: string
  /** Hậu quả cụ thể */
  description?: string
  /** Tên đối tượng, hiện đậm trong câu hậu quả */
  subject?: string
  /** Chữ nút xác nhận: động từ + đối tượng, VD "Xoá nhân viên" */
  confirmLabel?: string
  cancelLabel?: string
  /** Việc nguy hiểm (mất dữ liệu, kết thúc việc đang chạy, cắt quyền) → hộp đỏ. Mặc định true */
  danger?: boolean
}

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>

const ConfirmContext = createContext<ConfirmFn | null>(null)

/**
 * Hộp xác nhận dùng chung (overlay.md › Hộp xác nhận), thay cho window.confirm().
 * const confirm = useConfirm(); if (!(await confirm({ title: 'Xoá…?' }))) return
 */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [options, setOptions] = useState<ConfirmOptions | null>(null)
  const resolver = useRef<((value: boolean) => void) | null>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)

  const confirm = useCallback<ConfirmFn>((opts) => {
    resolver.current?.(false)
    setOptions(opts)
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve
    })
  }, [])

  const close = useCallback((result: boolean) => {
    resolver.current?.(result)
    resolver.current = null
    setOptions(null)
  }, [])

  useEffect(() => {
    if (!options) return
    // Tiêu điểm vào nút Huỷ để Enter không xác nhận nhầm
    cancelRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [options, close])

  const value = useMemo(() => confirm, [confirm])
  const danger = options?.danger !== false

  return (
    <ConfirmContext.Provider value={value}>
      {children}
      {options && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
          <div className="ths-overlay absolute inset-0 bg-black/40" onClick={() => close(false)} aria-hidden />
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="ths-confirm-title"
            aria-describedby="ths-confirm-desc"
            className="ths-dialog relative w-full max-w-md rounded-2xl border border-line bg-surface p-6 text-foreground shadow-2xl"
          >
            <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4">
              <div
                className={clsx(
                  'flex size-10 shrink-0 items-center justify-center rounded-full',
                  danger ? 'bg-rose-500/10' : 'bg-page'
                )}
              >
                {danger ? (
                  <Trash2 className="size-5 text-rose-700 dark:text-rose-400" aria-hidden />
                ) : (
                  <CircleHelp className="size-5 text-foreground" aria-hidden />
                )}
              </div>
              <h2 id="ths-confirm-title" className="text-lg font-semibold">
                {options.title}
              </h2>
              {(options.description || options.subject) && (
                <div className="col-span-2 mt-2 min-w-0 sm:col-span-1 sm:col-start-2 sm:mt-0.5">
                  <p id="ths-confirm-desc" className="text-sm/6 text-muted">
                    {options.subject && <span className="font-medium text-foreground">{options.subject} </span>}
                    {options.description}
                  </p>
                </div>
              )}
            </div>
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                ref={cancelRef}
                type="button"
                onClick={() => close(false)}
                className="btn-outline min-h-11 px-4 text-sm md:min-h-10"
              >
                {options.cancelLabel || 'Huỷ'}
              </button>
              <button
                type="button"
                onClick={() => close(true)}
                className={clsx(danger ? 'btn-danger' : 'btn-primary', 'min-h-11 px-4 text-sm md:min-h-10')}
              >
                {options.confirmLabel || 'Xác nhận'}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  )
}

export function useConfirm(): ConfirmFn {
  const ctx = useContext(ConfirmContext)
  if (!ctx) throw new Error('useConfirm phải nằm trong <ConfirmProvider>')
  return ctx
}
