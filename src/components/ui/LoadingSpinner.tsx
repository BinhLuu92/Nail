'use client'

import React from 'react'
import { Loader2, Sparkles } from 'lucide-react'

interface LoadingSpinnerProps {
  label?: string
  subLabel?: string
  minHeight?: string
  className?: string
  size?: 'sm' | 'md' | 'lg' | string
}

export const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({
  label = 'Đang tải dữ liệu...',
  subLabel = 'Vui lòng chờ trong giây lát',
  minHeight = 'min-h-[300px]',
  className = '',
}) => {
  return (
    <div
      className={`flex flex-col items-center justify-center p-8 bg-white/60 dark:bg-zinc-900/60 backdrop-blur-xs rounded-2xl border border-line dark:border-zinc-800 ${minHeight}  ${className}`}
    >
      <div className="relative flex items-center justify-center mb-4">
        {/* Glow effect */}
        <div className="absolute w-14 h-14 bg-amber-400/20 rounded-full blur-md animate-pulse"></div>

        {/* Outer spinning ring */}
        <Loader2 className="w-10 h-10 text-brand-gold animate-spin stroke-[2.5]" />

        {/* Inner sparkle icon */}
        <Sparkles className="w-4 h-4 text-rose-500 absolute animate-ping" />
      </div>

      <h3 className="text-sm font-bold text-foreground dark:text-zinc-100 font-beauty tracking-wide">
        {label}
      </h3>
      {subLabel && (
        <p className="text-[11px] text-muted dark:text-zinc-400 mt-1 font-medium">
          {subLabel}
        </p>
      )}
    </div>
  )
}
