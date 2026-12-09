'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { VaiTroEnum } from '@/types/database.types'
import {
  LayoutDashboard,
  Receipt,
  Users,
  UserCheck,
  TrendingUp,
  Clock,
  CalendarDays,
  Menu,
  Wallet,
} from 'lucide-react'
import { clsx } from 'clsx'
import { getStoredPermissions, defaultPermissions } from '@/lib/bill-store'
import { MobileDrawer } from './mobile-drawer'

interface BottomNavProps {
  currentRole: VaiTroEnum
}

export function BottomNav({ currentRole }: BottomNavProps) {
  const pathname = usePathname()
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)
  const [permissions, setPermissions] = useState<Record<string, any>>(defaultPermissions)

  useEffect(() => {
    const sync = () => setPermissions(getStoredPermissions())
    sync()
    window.addEventListener('storage_permissions_updated', sync)
    window.addEventListener('current_role_updated', sync)
    return () => {
      window.removeEventListener('storage_permissions_updated', sync)
      window.removeEventListener('current_role_updated', sync)
    }
  }, [])

  const getNavItems = (): { href: string; label: string; icon: React.ComponentType<{ className?: string }> }[] => {
    const p = permissions[currentRole] || defaultPermissions[currentRole] || {}

    if (currentRole === 'ky_thuat_vien') {
      return [
        { href: '/', label: 'Tổng quan', icon: LayoutDashboard },
        { href: '/bill/cua-toi', label: 'Bill của tôi', icon: Receipt },
        p.xem_doanh_so_ca_nhan !== false ? { href: '/doanh-so-ca-nhan', label: 'Lương & HH', icon: TrendingUp } : null,
        { href: '/cham-cong', label: 'Chấm công', icon: UserCheck },
      ].filter(Boolean) as { href: string; label: string; icon: React.ComponentType<{ className?: string }> }[]
    }

    // Cho Lễ tân & Chủ tiệm
    return [
      { href: '/', label: 'Tổng quan', icon: LayoutDashboard },
      p.tao_su_bill ? { href: '/bill', label: 'Bill', icon: Receipt } : null,
      p.quan_ly_ca ? { href: '/ca-lam-viec', label: 'Thu chi', icon: Wallet } : null,
      p.quan_ly_khach_hang ? { href: '/khach-hang', label: 'Khách hàng', icon: Users } : null,
      p.xem_bao_cao_tong ? { href: '/bao-cao', label: 'Báo cáo', icon: TrendingUp } : null,
    ].filter(Boolean) as { href: string; label: string; icon: React.ComponentType<{ className?: string }> }[]
  }

  const items = getNavItems()

  return (
    <>
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-surface/95 backdrop-blur-md border-t border-line px-2 py-1.5 shadow-lg transition-colors duration-300 pb-[max(0.375rem,env(safe-area-inset-bottom))]">
        <div className="flex items-center justify-around max-w-md mx-auto">
          {items.map((item) => {
            const Icon = item.icon
            const isActive = pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href))

            return (
              <Link
                key={item.href}
                href={item.href}
                className={clsx(
                  'flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition-all cursor-pointer min-w-[56px]',
                  isActive ? 'bg-brand-gold/10 text-brand-gold font-bold' : 'text-muted hover:text-foreground'
                )}
              >
                <Icon className={clsx('w-5 h-5 mb-0.5', isActive ? 'text-brand-gold' : 'text-muted')} />
                <span className="text-[11px] tracking-tight truncate">{item.label}</span>
              </Link>
            )
          })}

          {/* Mobile Drawer Trigger Tab */}
          <button
            onClick={() => setIsDrawerOpen(true)}
            className="flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition-all text-muted hover:text-foreground cursor-pointer min-w-[56px]"
            aria-label="Mở menu tất cả chức năng"
          >
            <Menu className="w-5 h-5 mb-0.5 text-muted" />
            <span className="text-[11px] tracking-tight">Thêm</span>
          </button>
        </div>
      </nav>

      {/* Mobile Menu Drawer */}
      <MobileDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        currentRole={currentRole}
      />
    </>
  )
}

