'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useConfirm } from '@/components/ui/ConfirmDialog'
import { VaiTroEnum } from '@/types/database.types'
import { APP_VERSION } from '@/lib/version'
import {
  LayoutDashboard,
  Receipt,
  Users,
  FolderKanban,
  UserCheck,
  TrendingUp,
  ShieldAlert,
  Sparkles,
  Clock,
  LogOut,
  CalendarDays,
  Tag,
  Key,
  UserCog,
  Download,
  Sun,
  Moon,
  Camera,
  FileText,
  Boxes,
  CalendarClock,
  Award,
  Layers,
  Coins,
  Wallet,
  Landmark,
  X,
  ChevronRight,
  Settings,
} from 'lucide-react'
import { clsx } from 'clsx'
import { getStoredPermissions, defaultPermissions, getCurrentUser, setCurrentUser, TaiKhoan } from '@/lib/bill-store'
import { getStoreProfile, StoreProfile, DEFAULT_STORE_PROFILE } from '@/lib/store-config'
import { useStoreProfileQuery, usePermissionsQuery } from '@/hooks/use-queries'

interface MobileDrawerProps {
  isOpen: boolean
  onClose: () => void
  currentRole: VaiTroEnum
}

type NavIconType = React.ComponentType<{ className?: string }>

export function MobileDrawer({ isOpen, onClose, currentRole }: MobileDrawerProps) {
  const pathname = usePathname()
  const router = useRouter()
  const confirmDialog = useConfirm()
  const [permissions, setPermissions] = useState<Record<string, any>>(defaultPermissions)
  const { data: serverPermissions } = usePermissionsQuery()
  const [currentUser, setCurrentUserLocal] = useState<TaiKhoan | null>(null)
  const [storeProfileState, setStoreProfileState] = useState<StoreProfile>(DEFAULT_STORE_PROFILE)
  const { data: serverStoreProfile } = useStoreProfileQuery()
  const storeProfile = serverStoreProfile || storeProfileState || DEFAULT_STORE_PROFILE
  const [theme, setTheme] = useState<'light' | 'dark'>('light')

  useEffect(() => {
    const updateLocalState = () => {
      setPermissions(getStoredPermissions())
      setCurrentUserLocal(getCurrentUser())
      setStoreProfileState(getStoreProfile())
    }

    updateLocalState()

    const syncTheme = () => {
      setTheme(document.documentElement.classList.contains('dark') ? 'dark' : 'light')
    }
    syncTheme()

    window.addEventListener('storage_permissions_updated', updateLocalState)
    window.addEventListener('current_role_updated', updateLocalState)
    window.addEventListener('current_user_updated', updateLocalState)
    window.addEventListener('storage_store_profile_updated', updateLocalState)
    window.addEventListener('theme_changed', syncTheme)

    return () => {
      window.removeEventListener('storage_permissions_updated', updateLocalState)
      window.removeEventListener('current_role_updated', updateLocalState)
      window.removeEventListener('current_user_updated', updateLocalState)
      window.removeEventListener('storage_store_profile_updated', updateLocalState)
      window.removeEventListener('theme_changed', syncTheme)
    }
  }, [])

  // Close drawer on escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  // Prevent background scroll when drawer is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => {
      document.body.style.overflow = ''
    }
  }, [isOpen])

  const toggleTheme = () => {
    const newTheme = theme === 'light' ? 'dark' : 'light'
    setTheme(newTheme)
    if (newTheme === 'dark') {
      document.documentElement.classList.add('dark')
    } else {
      document.documentElement.classList.remove('dark')
    }
    window.dispatchEvent(new Event('theme_changed'))
  }

  const handleLogout = async () => {
    onClose()
    if (await confirmDialog({ title: 'Đăng xuất?', description: 'Bạn sẽ cần đăng nhập lại để tiếp tục làm việc.', confirmLabel: 'Đăng xuất' })) {
      setCurrentUser(null)
      window.location.href = '/login'
    }
  }

  type NavItem = { href: string; label: string; icon: NavIconType }
  type NavGroup = { label?: string; items: NavItem[] }

  const getNavGroups = (): NavGroup[] => {
    const activePermsMap = serverPermissions || permissions
    const rawRolePerms = activePermsMap?.[currentRole]
    const p = rawRolePerms?.permissions || rawRolePerms || defaultPermissions[currentRole] || {}
    const only = (items: (NavItem | null)[]) => items.filter(Boolean) as NavItem[]

    return [
      { items: only([
        { href: '/', label: 'Tổng quan', icon: LayoutDashboard },
        { href: '/booking', label: 'Booking & Ghế', icon: CalendarDays },
      ]) },
      { label: 'Vận hành tiệm', items: only([
        p.tao_su_bill ? { href: '/bill', label: 'Quản lý Bill & Thanh toán', icon: Receipt } : (currentRole === 'ky_thuat_vien' ? { href: '/bill/cua-toi', label: 'Bill của tôi', icon: Receipt } : null),
        { href: '/hinh-anh', label: 'Thư viện Hình ảnh', icon: Camera },
        p.quan_ly_ca ? { href: '/ca-lam-viec', label: 'Thu Chi', icon: Wallet } : null,
        (p.quan_ly_chi_tieu_chu || currentRole === 'chu_tiem') ? { href: '/chi-tieu-chu', label: 'Chi tiêu Chủ tiệm', icon: Landmark } : null,
        p.quan_ly_khach_hang ? { href: '/khach-hang', label: 'Khách hàng & Thẻ VIP', icon: Users } : null,
        p.quan_ly_kho ? { href: '/kho', label: 'Kho vật tư & Nhập xuất', icon: Boxes } : null,
        { href: '/cham-cong', label: 'Chấm công & Lịch ca', icon: CalendarClock },
      ]) },
      { label: 'Danh mục', items: only([
        p.quan_ly_dich_vu || p.quan_ly_nhan_vien ? { href: '/danh-muc', label: 'Quản lý Danh mục', icon: FolderKanban } : null,
      ]) },
      { label: 'Báo cáo & Lợi nhuận', items: only([
        { href: '/bao-cao/don-hang', label: 'Báo cáo đơn hàng', icon: FileText },
        p.xem_bao_cao_tong ? { href: '/bao-cao', label: 'Báo cáo & Lợi nhuận', icon: TrendingUp } : null,
        p.xem_doanh_so_ca_nhan ? { href: '/doanh-so-ca-nhan', label: 'Doanh số cá nhân', icon: Coins } : null,
      ]) },
      { label: 'Quản trị hệ thống', items: only([
        (p.quan_ly_tai_khoan || currentRole === 'chu_tiem') ? { href: '/cai-dat', label: 'Cài đặt chung', icon: Settings } : null,
        p.quan_ly_tai_khoan ? { href: '/admin/tai-khoan', label: 'Quản lý Tài khoản', icon: UserCog } : null,
        p.quan_ly_tai_khoan ? { href: '/admin/phan-quyen', label: 'Ma trận phân quyền', icon: Key } : null,
        p.xem_log_he_thong ? { href: '/admin/log', label: 'Log hệ thống', icon: ShieldAlert } : null,
      ]) },
    ]
  }

  if (!isOpen) return null

  const groups = getNavGroups().filter((g) => g.items.length > 0)
  const activeHref = groups
    .flatMap((g) => g.items.map((i) => i.href))
    .filter((href) => pathname === href || (href !== '/' && pathname.startsWith(href + '/')))
    .sort((a, b) => b.length - a.length)[0]

  const roleLabelMap: Record<VaiTroEnum, string> = {
    chu_tiem: 'Chủ tiệm',
    le_tan: 'Lễ tân',
    ky_thuat_vien: 'Nhân viên',
  }

  return (
    <div className="fixed inset-0 z-[100] md:hidden flex flex-col justify-end animate-in fade-in duration-200">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-zinc-950/60 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      {/* Drawer Body */}
      <div className="relative w-full max-h-[85vh] bg-surface rounded-t-2xl shadow-2xl border-t border-line flex flex-col overflow-hidden animate-in slide-in-from-bottom duration-300 pb-[env(safe-area-inset-bottom,16px)]">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-line bg-page/80 backdrop-blur-xs sticky top-0 z-10">
          <div className="flex items-center space-x-2.5 min-w-0">
            {storeProfile.logoUrl ? (
              <div className="w-8 h-8 rounded-lg overflow-hidden border border-line flex items-center justify-center bg-surface shrink-0">
                <img src={storeProfile.logoUrl} alt="Logo" className="w-full h-full object-cover" />
              </div>
            ) : (
              <div className="w-8 h-8 bg-brand-gold flex items-center justify-center rounded-lg text-white font-bold text-xs shrink-0">
                {storeProfile.name ? storeProfile.name.charAt(0).toUpperCase() : 'C'}
              </div>
            )}
            <div className="min-w-0">
              <h2 className="font-bold text-sm text-foreground truncate">
                {storeProfile.name || 'THESTORY CRM'}
              </h2>
              <p className="text-[11px] text-muted truncate">Tất cả chức năng hệ thống</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-muted hover:text-foreground hover:bg-surface-subtle transition-colors cursor-pointer"
            aria-label="Đóng menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Navigation List */}
        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4">
          {/* User badge */}
          {currentUser && (
            <div className="flex items-center justify-between p-3 rounded-xl bg-surface-subtle border border-line">
              <div className="flex items-center space-x-3 min-w-0">
                <div className="w-9 h-9 rounded-full bg-brand-gold text-white flex items-center justify-center font-bold text-sm shrink-0 shadow-2xs">
                  {currentUser.ho_ten ? currentUser.ho_ten.charAt(0).toUpperCase() : 'U'}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-foreground truncate">{currentUser.ho_ten}</p>
                  <p className="text-[10px] text-muted">{roleLabelMap[currentRole]}</p>
                </div>
              </div>
              <button
                onClick={toggleTheme}
                className="p-2 rounded-lg text-muted hover:text-foreground hover:bg-surface transition-colors cursor-pointer"
                title="Đổi giao diện"
              >
                {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
              </button>
            </div>
          )}

          {/* Nav Groups */}
          <nav className="space-y-4">
            {groups.map((group, gi) => (
              <div key={group.label || gi} className="space-y-1">
                {group.label && (
                  <p className="px-2 text-[10px] font-bold uppercase tracking-wider text-muted">
                    {group.label}
                  </p>
                )}
                <div className="grid grid-cols-1 gap-1">
                  {group.items.map((item) => {
                    const Icon = item.icon
                    const isActive = item.href === activeHref
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={onClose}
                        className={clsx(
                          'flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium transition-all cursor-pointer min-h-[44px]',
                          isActive
                            ? 'bg-brand-gold/10 text-brand-gold font-bold border border-brand-gold/30'
                            : 'text-foreground hover:bg-surface-subtle border border-transparent'
                        )}
                      >
                        <div className="flex items-center space-x-3 min-w-0">
                          <Icon className={clsx('w-4 h-4 shrink-0', isActive ? 'text-brand-gold' : 'text-muted')} />
                          <span className="truncate">{item.label}</span>
                        </div>
                        <ChevronRight className={clsx('w-3.5 h-3.5 shrink-0', isActive ? 'text-brand-gold' : 'text-muted/50')} />
                      </Link>
                    )
                  })}
                </div>
              </div>
            ))}
          </nav>

          {/* Logout Button */}
          <div className="pt-2 border-t border-line space-y-2">
            <button
              onClick={handleLogout}
              className="flex items-center justify-center space-x-2 w-full py-2.5 rounded-xl text-xs font-semibold text-rose-600 bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/30 hover:bg-rose-100 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Đăng xuất tài khoản</span>
            </button>
            <div className="text-center text-[10px] text-muted font-mono pt-1">
              Phiên bản {APP_VERSION}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
