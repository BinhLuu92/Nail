'use client'

import { useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'

function BillTaoRedirect() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const id = searchParams.get('id')

  useEffect(() => {
    if (id) {
      router.replace(`/bill?id=${encodeURIComponent(id)}`)
    } else {
      router.replace('/bill?new=true')
    }
  }, [id, router])

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#f8fafc',
        color: '#64748b',
        fontFamily: "'Be Vietnam Pro', system-ui, -apple-system, sans-serif",
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px', fontWeight: 600 }}>
        <div
          style={{
            width: '20px',
            height: '20px',
            border: '2px solid #2563eb',
            borderTopColor: 'transparent',
            borderRadius: '9999px',
            animation: 'spin 1s linear infinite',
          }}
        />
        <span>Đang chuyển đến giao diện Tạo hóa đơn...</span>
      </div>
      <style>{`@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }`}</style>
    </div>
  )
}

export default function BillTaoPage() {
  return (
    <Suspense fallback={null}>
      <BillTaoRedirect />
    </Suspense>
  )
}
