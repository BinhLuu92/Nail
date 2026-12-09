'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

export default function ConfigErrorPage() {
  const router = useRouter()

  useEffect(() => {
    router.replace('/')
  }, [router])

  return (
    <div className="min-h-screen bg-page flex items-center justify-center p-4 font-sans">
      <div className="w-full max-w-md bg-surface p-8 rounded-xl border border-line text-center space-y-4">
        <div className="inline-flex w-16 h-16 rounded-full bg-rose-50 items-center justify-center mb-2">
          <span className="text-2xl">✨</span>
        </div>
        <h1 className="text-xl font-extrabold text-foreground">Đang Tải Hệ Thống...</h1>
        <p className="text-xs text-muted font-medium">Tự động chuyển hướng về trang chủ...</p>
        <button
          onClick={() => router.push('/')}
          className="px-4 py-2 bg-brand-gold text-white text-xs font-bold rounded-xl cursor-pointer hover:bg-brand-gold-hover"
        >
          Vào Hệ Thống Ngay
        </button>
      </div>
    </div>
  )
}
