'use client'

import Link from 'next/link'
import { useConfirm } from '@/components/ui/ConfirmDialog'
import { usePathname, useRouter } from 'next/navigation'
import { useState, useEffect } from 'react'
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
  Bell,
  Camera,
  FileText,
  Boxes,
  CalendarClock,
  Award,
  Layers,
  Coins,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Wallet,
  Landmark,
  Settings,
} from 'lucide-react'

import { clsx } from 'clsx'
import { getStoredPermissions, defaultPermissions, getCurrentUser, setCurrentUser, TaiKhoan, getStoredNotifications, saveStoredNotifications, markNotificationRead, Notification } from '@/lib/bill-store'
import { getStoreProfile, StoreProfile, DEFAULT_STORE_PROFILE } from '@/lib/store-config'
import { useStoreProfileQuery, usePermissionsQuery } from '@/hooks/use-queries'

import type { BeforeInstallPromptEvent } from '@/types/global'

interface SidebarProps {
  currentRole: string
}

type NavIconType = React.ComponentType<{ className?: string }>

export function Sidebar({ currentRole }: SidebarProps) {
  const pathname = usePathname()
  const router = useRouter()
  const confirmDialog = useConfirm()
  const [permissions, setPermissions] = useState<Record<string, any>>(defaultPermissions)
  const { data: serverPermissions } = usePermissionsQuery()
  const [currentUser, setCurrentUserLocal] = useState<TaiKhoan | null>(null)
  const [storeProfileState, setStoreProfileState] = useState<StoreProfile>(DEFAULT_STORE_PROFILE)
  const { data: serverStoreProfile } = useStoreProfileQuery()
  const storeProfile = serverStoreProfile || storeProfileState || DEFAULT_STORE_PROFILE
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [theme, setTheme] = useState<'light' | 'dark'>('light')
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [showNotiPopover, setShowNotiPopover] = useState(false)
  const [isCollapsed, setIsCollapsed] = useState(false)

  useEffect(() => {
    try {
      const saved = localStorage.getItem('ths_sidebar_collapsed')
      if (saved === 'true') {
        setIsCollapsed(true)
      }
    } catch {}
  }, [])

  const toggleCollapse = () => {
    setIsCollapsed((prev) => {
      const next = !prev
      try {
        localStorage.setItem('ths_sidebar_collapsed', String(next))
      } catch {}
      return next
    })
  }

  useEffect(() => {
    const updateLocalState = () => {
      setPermissions(getStoredPermissions())
      setCurrentUserLocal(getCurrentUser())
      setStoreProfileState(getStoreProfile())
    }

    const syncNotifications = () => {
      const user = getCurrentUser()
      if (user && user.nhan_vien_id) {
        const allNotis = getStoredNotifications()
        const myNotis = allNotis.filter(n => n.nhan_vien_id === user.nhan_vien_id || n.nhan_vien_id === 'all')
        setNotifications(myNotis)
      } else {
        setNotifications([])
      }
    }

    updateLocalState()
    syncNotifications()

    const syncTheme = () => {
      setTheme(document.documentElement.classList.contains('dark') ? 'dark' : 'light')
    }
    syncTheme()

    window.addEventListener('storage_permissions_updated', updateLocalState)
    window.addEventListener('current_role_updated', updateLocalState)
    window.addEventListener('current_user_updated', updateLocalState)
    window.addEventListener('storage_store_profile_updated', updateLocalState)
    window.addEventListener('theme_changed', syncTheme)
    window.addEventListener('storage_notifications_updated', syncNotifications)
    window.addEventListener('current_user_updated', syncNotifications)

    if (typeof window !== 'undefined' && window.deferredPrompt) {
      setInstallPrompt(window.deferredPrompt)
    }

    const handleInstallable = () => {
      if (typeof window !== 'undefined' && window.deferredPrompt) {
        setInstallPrompt(window.deferredPrompt)
      }
    }

    window.addEventListener('pwa_installable', handleInstallable)

    return () => {
      window.removeEventListener('storage_permissions_updated', updateLocalState)
      window.removeEventListener('current_role_updated', updateLocalState)
      window.removeEventListener('current_user_updated', updateLocalState)
      window.removeEventListener('storage_store_profile_updated', updateLocalState)
      window.removeEventListener('theme_changed', syncTheme)
      window.removeEventListener('pwa_installable', handleInstallable)
      window.removeEventListener('storage_notifications_updated', syncNotifications)
      window.removeEventListener('current_user_updated', syncNotifications)
    }
  }, [])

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

  const handleInstallClick = async () => {
    if (!installPrompt) return
    installPrompt.prompt()
    const { outcome } = await installPrompt.userChoice
    console.log(`PWA install outcome: ${outcome}`)
    setInstallPrompt(null)
    if (typeof window !== 'undefined') {
      window.deferredPrompt = null
    }
  }

  const handleLogout = async (e: React.MouseEvent) => {
    e.preventDefault()
    if (await confirmDialog({ title: 'Đăng xuất?', description: 'Bạn sẽ cần đăng nhập lại để tiếp tục làm việc.', confirmLabel: 'Đăng xuất' })) {
      setCurrentUser(null)
      window.location.href = '/login'
    }
  }

  type NavItem = { href: string; label: string; icon: NavIconType }
  type NavGroup = { label?: string; items: NavItem[] }

  // Menu theo vai trò, chia nhóm có nhãn (layouts/app.md › Khung app có sidebar).
  // Mọi trang đều có lối vào; quyền thật vẫn do middleware + API chặn.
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
      { label: 'Vận hành', items: only([
        p.tao_su_bill ? { href: '/bill', label: 'Quản lý Bill', icon: Receipt } : (currentRole === 'ky_thuat_vien' ? { href: '/bill/cua-toi', label: 'Bill của tôi', icon: Receipt } : null),
        { href: '/hinh-anh', label: 'Thư viện Hình ảnh', icon: Camera },
        p.quan_ly_ca ? { href: '/ca-lam-viec', label: 'Thu Chi', icon: Wallet } : null,
        (p.quan_ly_chi_tieu_chu || currentRole === 'chu_tiem') ? { href: '/chi-tieu-chu', label: 'Chi tiêu Chủ tiệm', icon: Landmark } : null,
        p.quan_ly_khach_hang ? { href: '/khach-hang', label: 'Khách hàng', icon: Users } : null,
        p.quan_ly_kho ? { href: '/kho', label: 'Kho vật tư', icon: Boxes } : null,
        { href: '/cham-cong', label: 'Chấm công', icon: CalendarClock },
      ]) },
      { label: 'Danh mục', items: only([
        p.quan_ly_dich_vu || p.quan_ly_nhan_vien ? { href: '/danh-muc', label: 'Quản lý Danh mục', icon: FolderKanban } : null,
      ]) },
      { label: 'Báo cáo', items: only([
        { href: '/bao-cao/don-hang', label: 'Báo cáo đơn hàng', icon: FileText },
        p.xem_bao_cao_tong ? { href: '/bao-cao', label: 'Báo cáo & Lợi nhuận', icon: TrendingUp } : null,
        p.xem_doanh_so_ca_nhan ? { href: '/doanh-so-ca-nhan', label: 'Doanh số cá nhân', icon: Coins } : null,
        (p.quan_ly_nhan_vien || currentRole === 'chu_tiem') ? { href: '/bao-cao/bang-luong', label: 'Bảng tính lương', icon: Wallet } : null,
      ]) },
      { label: 'Quản trị', items: only([
        (p.quan_ly_tai_khoan || currentRole === 'chu_tiem') ? { href: '/cai-dat', label: 'Cài đặt chung', icon: Settings } : null,
        p.quan_ly_tai_khoan ? { href: '/admin/tai-khoan', label: 'Quản lý Tài khoản', icon: UserCog } : null,
        p.quan_ly_tai_khoan ? { href: '/admin/phan-quyen', label: 'Ma trận phân quyền', icon: Key } : null,
        p.xem_log_he_thong ? { href: '/admin/log', label: 'Log hệ thống', icon: ShieldAlert } : null,
      ]) },
    ]
  }

  const groups = getNavGroups().filter((g) => g.items.length > 0)
  // Mục đang chọn = mục có đường dẫn khớp dài nhất (/bao-cao/don-hang không làm sáng cả /bao-cao)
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
    <aside
      className={clsx(
        "hidden md:flex flex-col shrink-0 bg-white dark:bg-slate-900 border-r border-slate-200/90 dark:border-slate-800 sticky top-0 h-screen overflow-y-auto overflow-x-hidden justify-between select-none shadow-2xs transition-all duration-200",
        isCollapsed ? "w-16 p-2 items-center" : "w-64 p-4"
      )}
    >
      <div className="w-full">
        {/* ChatbotX Style Brand Header */}
        {isCollapsed ? (
          <div className="flex flex-col items-center gap-2 mb-3 border-b border-slate-100 dark:border-slate-800 pb-3 w-full">
            <div
              className="w-8 h-8 rounded-full bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 flex items-center justify-center font-bold text-xs shrink-0 shadow-xs cursor-pointer"
              title={storeProfile.name || 'Lumière Salon'}
              onClick={toggleCollapse}
            >
              {storeProfile.name ? storeProfile.name.charAt(0).toUpperCase() : 'C'}
            </div>
            <button
              type="button"
              onClick={toggleCollapse}
              title="Mở rộng menu bên trái"
              className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between px-2 py-2 mb-4 border-b border-slate-100 dark:border-slate-800 pb-3">
            <div className="flex items-center space-x-3 min-w-0">
              <div className="w-8 h-8 rounded-full bg-slate-900 text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-xs">
                {storeProfile.name ? storeProfile.name.charAt(0).toUpperCase() : 'C'}
              </div>
              <div className="min-w-0">
                <h1 className="font-bold text-sm text-slate-900 truncate" title={storeProfile.name}>
                  {storeProfile.name || 'Lumière Salon'}
                </h1>
                <p className="text-[11px] text-slate-500 truncate">Beauty & Spa CRM</p>
              </div>
            </div>
            <button
              type="button"
              onClick={toggleCollapse}
              title="Thu gọn menu bên trái"
              className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0 ml-1"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Navigation Items */}
        <nav className="flex flex-col space-y-1 w-full">
          {groups.map((group, gi) => (
            <div
              key={group.label || gi}
              className={clsx(
                'flex flex-col gap-0.5',
                gi > 0 && (isCollapsed ? 'mt-2 pt-2 border-t border-slate-100 dark:border-slate-800' : 'mt-3')
              )}
            >
              {!isCollapsed && group.label && (
                <p className="px-3 pb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">{group.label}</p>
              )}
              {group.items.map((item) => {
                const Icon = item.icon
                const isActive = item.href === activeHref
                if (isCollapsed) {
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={isActive ? 'page' : undefined}
                      title={item.label}
                      className={clsx(
                        'flex h-9 w-9 items-center justify-center rounded-lg transition-colors mx-auto my-0.5',
                        isActive
                          ? 'bg-slate-900 text-white shadow-2xs'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800'
                      )}
                    >
                      <Icon className="size-4 shrink-0" />
                    </Link>
                  )
                }
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={isActive ? 'page' : undefined}
                    className={clsx(
                      'flex h-9 items-center gap-3 rounded-lg px-3 text-xs transition-colors font-medium',
                      isActive
                        ? 'bg-slate-100 text-slate-900 font-semibold shadow-2xs'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    )}
                  >
                    <Icon className={clsx("size-4 shrink-0", isActive ? "text-slate-900" : "text-slate-500")} />
                    <span className="truncate" title={item.label}>{item.label}</span>
                  </Link>
                )
              })}
            </div>
          ))}
        </nav>
      </div>

      {/* Footer / User Profile Section */}
      {isCollapsed ? (
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col items-center space-y-2 w-full">
          {currentUser && (
            <div
              onClick={() => {
                if (permissions?.[currentRole]?.quan_ly_tai_khoan) {
                  router.push('/admin/tai-khoan')
                }
              }}
              className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-2xs hover:scale-105 transition-transform cursor-pointer"
              title={`${currentUser.ho_ten || 'Tài khoản'} (${(permissions as Record<string, any>)?.[currentRole]?.ten_vai_tro || currentRole})`}
            >
              {currentUser.ho_ten ? currentUser.ho_ten.charAt(0).toUpperCase() : 'U'}
            </div>
          )}

          <button
            onClick={toggleTheme}
            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            title="Đổi giao diện"
          >
            {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>

          <button
            onClick={handleLogout}
            className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            title="Đăng xuất"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <div className="pt-3 border-t border-slate-100 flex flex-col space-y-2">
          {installPrompt && (
            <button
              onClick={handleInstallClick}
              className="flex items-center space-x-2 px-3 py-2 rounded-lg text-xs font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 transition-all w-full text-left cursor-pointer justify-center"
            >
              <Download className="w-3.5 h-3.5 text-slate-700" />
              <span>Cài đặt ứng dụng</span>
            </button>
          )}

          {/* User Account Info Bar */}
          {currentUser && (
            <div
              onClick={() => {
                if (permissions?.[currentRole]?.quan_ly_tai_khoan) {
                  router.push('/admin/tai-khoan')
                }
              }}
              className="flex items-center space-x-3 px-2 py-2 rounded-xl bg-slate-50 hover:bg-slate-100/80 border border-slate-200/60 transition-all cursor-pointer group"
              title="Quản lý tài khoản & phân quyền"
            >
              <div className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-2xs group-hover:scale-105 transition-transform">
                {currentUser.ho_ten ? currentUser.ho_ten.charAt(0).toUpperCase() : 'U'}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-slate-900 truncate" title={currentUser.ho_ten}>
                  {currentUser.ho_ten}
                </p>
                <p className="text-[10px] text-slate-500 font-medium truncate">
                  {(permissions as Record<string, any>)?.[currentRole]?.ten_vai_tro || (roleLabelMap as Record<string, string>)[currentRole] || currentRole}
                </p>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between px-1 pt-1">
            <button
              onClick={toggleTheme}
              className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              title="Đổi giao diện"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>

            {currentUser && currentUser.nhan_vien_id && (
              <div className="relative">
                <button
                  onClick={() => setShowNotiPopover(!showNotiPopover)}
                  className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer relative"
                  title="Thông báo"
                >
                  <Bell className="w-4 h-4" />
                  {notifications.some(n => !n.is_read) && (
                    <span className="absolute top-1 right-1 w-2 h-2 bg-blue-600 rounded-full"></span>
                  )}
                </button>
                {showNotiPopover && (
                  <div className="absolute bottom-full left-0 mb-2 w-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl z-50 p-3 space-y-2 animate-in fade-in duration-200">
                    <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-1.5">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">Thông báo</span>
                      {notifications.some(n => !n.is_read) && (
                        <button
                          onClick={() => {
                            const allNotis = getStoredNotifications().map(n => n.nhan_vien_id === currentUser.nhan_vien_id ? { ...n, is_read: true } : n)
                            saveStoredNotifications(allNotis)
                          }}
                          className="text-[10px] text-blue-600 dark:text-blue-400 hover:underline font-bold cursor-pointer"
                        >
                          Đọc tất cả
                        </button>
                      )}
                    </div>
                    <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                      {notifications.length === 0 ? (
                        <div className="text-center py-4 text-[10px] text-slate-400 italic">
                          Không có thông báo mới
                        </div>
                      ) : (
                        notifications.slice().reverse().map(n => (
                          <div
                            key={n.id}
                            onClick={() => markNotificationRead(n.id)}
                            className={`p-2 rounded-lg border text-left text-[11px] transition-all cursor-pointer ${
                              n.is_read
                                ? 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400'
                                : 'bg-blue-50/60 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800 text-slate-900 dark:text-slate-100 font-medium'
                            }`}
                          >
                            <div>{n.message}</div>
                            <div className="text-[9px] text-slate-400 font-mono mt-1 text-right">
                              {new Date(n.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            <button
              onClick={handleLogout}
              className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
              title="Đăng xuất"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
          <div className="text-[10px] text-slate-400 font-mono tracking-wider font-medium text-center pt-1">
            {APP_VERSION}
          </div>
        </div>
      )}
    </aside>
  )
}
