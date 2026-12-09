'use client'

import { useEffect, useState } from 'react'
import type { VaiTroEnum } from '@/types/database.types'

export interface CurrentUser {
  id: string
  email: string
  ho_ten: string
  vai_tro: VaiTroEnum
  nhan_vien_id: string | null
}

function readUserCookie(): CurrentUser | null {
  if (typeof window === 'undefined') return null
  try {
    const match = document.cookie.match(new RegExp('(^| )ths_current_user=([^;]+)'))
    if (match) return JSON.parse(decodeURIComponent(match[2])) as CurrentUser
  } catch {}
  return null
}

export function useCurrentUser() {
  const [user, setUser] = useState<CurrentUser | null>(() => readUserCookie())
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const sync = () => setUser(readUserCookie())
    sync()
    setLoading(false)

    window.addEventListener('current_user_updated', sync)
    return () => window.removeEventListener('current_user_updated', sync)
  }, [])

  return { user, loading }
}
