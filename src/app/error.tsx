'use client'

import { useEffect } from 'react'
import { AlertTriangle, RefreshCw, Home } from 'lucide-react'
import Link from 'next/link'

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error('Unhandled route error caught by ErrorBoundary:', error)
  }, [error])

  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center p-6 text-center">
      <div className="w-16 h-16 bg-rose-50 border border-rose-200 rounded-2xl flex items-center justify-center mb-4 text-rose-600">
        <AlertTriangle className="w-8 h-8" />
      </div>
      <h2 className="text-xl font-extrabold text-foreground font-beauty mb-2">
        Đã xảy ra lỗi khi tải trang
      </h2>
      <p className="text-xs text-muted max-w-md mb-6 leading-relaxed">
        Hệ thống phát hiện lỗi hoặc phiên bản giao diện cũ. Sếp vui lòng thử tải lại trang hoặc quay về trang chủ.
      </p>
      <div className="flex items-center space-x-3">
        <button
          onClick={() => {
            if (typeof window !== 'undefined') {
              window.location.reload()
            } else {
              reset()
            }
          }}
          className="btn-primary flex items-center space-x-2 px-4 py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" />
          <span>Tải lại trang</span>
        </button>
        <Link
          href="/"
          className="flex items-center space-x-2 bg-surface border border-line-strong hover:bg-page text-foreground px-4 py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer"
        >
          <Home className="w-4 h-4" />
          <span>Trang chủ</span>
        </Link>
      </div>
    </div>
  )
}
