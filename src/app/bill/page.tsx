'use client'

import dynamic from 'next/dynamic'
import { Suspense } from 'react'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'

const UnifiedBillClient = dynamic(() => import('./UnifiedBillClient'), {
  ssr: false,
  loading: () => (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-900">
      <div className="flex items-center gap-3 text-slate-500 font-medium">
        <LoadingSpinner size="md" />
        <span>Đang tải hóa đơn...</span>
      </div>
    </div>
  ),
})

export default function UnifiedBillPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-900">
          <div className="flex items-center gap-3 text-slate-500 font-medium">
            <LoadingSpinner size="md" />
            <span>Đang tải hóa đơn...</span>
          </div>
        </div>
      }
    >
      <UnifiedBillClient />
    </Suspense>
  )
}
