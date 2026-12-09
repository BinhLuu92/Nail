'use client'

import { useEffect } from 'react'
import { AlertTriangle, RefreshCw } from 'lucide-react'

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error('Unhandled global error caught by GlobalError:', error)
  }, [error])

  return (
    <html lang="vi">
      <body className="bg-page min-h-screen flex items-center justify-center p-4">
        <div className="bg-surface p-8 rounded-2xl border border-line max-w-md w-full text-center space-y-4">
          <div className="w-16 h-16 bg-rose-50 border border-rose-200 rounded-2xl flex items-center justify-center mx-auto text-rose-600">
            <AlertTriangle className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-extrabold text-foreground font-beauty">
            Đã xảy ra lỗi ứng dụng
          </h2>
          <p className="text-xs text-muted">
            Hệ thống cần tải lại để cập nhật tài nguyên mới nhất.
          </p>
          <button
            onClick={() => {
              if (typeof window !== 'undefined') {
                window.location.reload()
              } else {
                reset()
              }
            }}
            className="btn-primary w-full flex items-center justify-center space-x-2 py-3 rounded-xl font-bold text-xs transition-all cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Tải lại ứng dụng</span>
          </button>
        </div>
      </body>
    </html>
  )
}
