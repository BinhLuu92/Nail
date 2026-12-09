'use client'

import { useState, ReactNode, useEffect } from 'react'
import { useConfirm } from '@/components/ui/ConfirmDialog'
import { useToast } from '@/components/ui/Toast'
import { usePathname, useRouter } from 'next/navigation'
import { Sidebar } from './sidebar'
import { BottomNav } from './bottom-nav'
import { VaiTroEnum } from '@/types/database.types'
import { Sparkles, Download, LogOut, Sun, Moon, Bell } from 'lucide-react'
import { getCurrentUser, setCurrentUser, TaiKhoan, getStoredNotifications, saveStoredNotifications, markNotificationRead, Notification } from '@/lib/bill-store'
import { getStoreProfile, StoreProfile, DEFAULT_STORE_PROFILE } from '@/lib/store-config'
import { useStoreProfileQuery } from '@/hooks/use-queries'

import type { BeforeInstallPromptEvent } from '@/types/global'

interface AppShellProps {
  children: ReactNode
}

export function AppShell({ children }: AppShellProps) {
  const router = useRouter()
  const confirmDialog = useConfirm()
  const pathname = usePathname()
  const [currentUser, setCurrentUserLocal] = useState<TaiKhoan | null>(null)
  const [storeProfileState, setStoreProfileState] = useState<StoreProfile>(DEFAULT_STORE_PROFILE)
  const { data: serverStoreProfile } = useStoreProfileQuery()
  const storeProfile = serverStoreProfile || storeProfileState || DEFAULT_STORE_PROFILE
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [theme, setTheme] = useState<'light' | 'dark'>('light')
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [showNotiPopover, setShowNotiPopover] = useState(false)
  // Thông báo realtime dùng toast chung (src/components/ui/Toast.tsx)
  const { showToast } = useToast()

  const handleLogout = async (e: React.MouseEvent) => {
    e.preventDefault()
    if (await confirmDialog({ title: 'Đăng xuất?', description: 'Bạn sẽ cần đăng nhập lại để tiếp tục làm việc.', confirmLabel: 'Đăng xuất' })) {
      setCurrentUser(null)
      window.location.href = '/login'
    }
  }

  useEffect(() => {
    const syncUser = () => {
      const user = getCurrentUser()
      setCurrentUserLocal(user)
      if (!user && pathname !== '/login') {
        router.push('/login')
      }
    }

    const syncNotifications = () => {
      const user = getCurrentUser()
      if (user && user.nhan_vien_id) {
        const allNotis = getStoredNotifications()
        const isManager = user.vai_tro === 'chu_tiem' || user.vai_tro === 'le_tan'
        const myNotis = allNotis.filter(n => n.nhan_vien_id === user.nhan_vien_id || (isManager && n.nhan_vien_id === 'all'))
        setNotifications(myNotis)

        const unread = myNotis.filter(n => !n.is_read)
        if (unread.length > 0) {
          const lastNoti = unread[unread.length - 1]
          const shownNotis = JSON.parse(sessionStorage.getItem('ths_shown_notis') || '[]')
          if (!shownNotis.includes(lastNoti.id)) {
            showToast(lastNoti.message, 'info')
            shownNotis.push(lastNoti.id)
            sessionStorage.setItem('ths_shown_notis', JSON.stringify(shownNotis))
          }
        }
      } else {
        setNotifications([])
      }
    }

    const syncStoreProfile = () => {
      setStoreProfileState(getStoreProfile())
    }

    const handleInstallable = () => {
      if (typeof window !== 'undefined' && window.deferredPrompt) {
        setInstallPrompt(window.deferredPrompt)
      }
    }

    syncUser()
    syncNotifications()
    syncStoreProfile()

    // Kiểm tra thông báo bị từ chối truy cập từ middleware
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search)
      if (urlParams.get('unauthorized')) {
        showToast('Bạn không có quyền truy cập phân hệ này!', 'error')
        urlParams.delete('unauthorized')
        const newSearch = urlParams.toString()
        const newUrl = window.location.pathname + (newSearch ? `?${newSearch}` : '')
        window.history.replaceState({}, '', newUrl)
      }
    }

    const storedTheme = typeof window !== 'undefined' && document.documentElement.classList.contains('dark') ? 'dark' : 'light'
    setTheme(storedTheme)
    if (storedTheme === 'dark') {
      document.documentElement.classList.add('dark')
    } else {
      document.documentElement.classList.remove('dark')
    }

    if (typeof window !== 'undefined' && window.deferredPrompt) {
      setInstallPrompt(window.deferredPrompt)
    }

    window.addEventListener('current_user_updated', syncUser)
    window.addEventListener('pwa_installable', handleInstallable)
    window.addEventListener('storage_notifications_updated', syncNotifications)
    window.addEventListener('current_user_updated', syncNotifications)
    window.addEventListener('storage_store_profile_updated', syncStoreProfile)

    // Kiểm tra thông báo mới trên server (getStoredNotifications tự tải lại khi dữ liệu cũ)
    const notiPoll = window.setInterval(() => getStoredNotifications(), 30_000)

    return () => {
      window.clearInterval(notiPoll)
      window.removeEventListener('current_user_updated', syncUser)
      window.removeEventListener('pwa_installable', handleInstallable)
      window.removeEventListener('storage_notifications_updated', syncNotifications)
      window.removeEventListener('current_user_updated', syncNotifications)
      window.removeEventListener('storage_store_profile_updated', syncStoreProfile)
    }
  }, [pathname, router])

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


  if (pathname === '/login') {
    return <>{children}</>
  }

  const currentRole: VaiTroEnum = (currentUser?.vai_tro as VaiTroEnum) || 'ky_thuat_vien'

  const roleLabelMap: Record<VaiTroEnum, string> = {
    chu_tiem: 'Chủ tiệm',
    le_tan: 'Lễ tân',
    ky_thuat_vien: 'Nhân viên',
  }

  return (
    <div className="min-h-screen bg-page text-foreground flex flex-col md:flex-row antialiased transition-colors duration-300">
      {/* Sidebar for Desktop */}
      <Sidebar currentRole={currentRole} />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 md:pb-6">
        {/* Mobile Header Bar */}
        <header className="md:hidden bg-surface sticky top-0 z-40 px-4 py-3 border-b border-line flex items-center justify-between shadow-2xs transition-colors duration-300">
          <div className="flex items-center space-x-2.5">
            {storeProfile.logoUrl ? (
              <div className="w-8 h-8 rounded-xl overflow-hidden border border-brand-gold/30 flex items-center justify-center bg-surface shrink-0">
                <img src={storeProfile.logoUrl} alt="Logo" className="w-full h-full object-cover" />
              </div>
            ) : (
              <div className="w-8 h-8 bg-gradient-to-tr from-brand-gold-hover to-brand-gold flex items-center justify-center rounded-xl shrink-0">
                <Sparkles className="w-4 h-4 text-white" />
              </div>
            )}
            <div>
              <span className="font-bold text-sm text-foreground font-beauty truncate max-w-[150px] inline-block align-middle">
                {storeProfile.name || 'THESTORY CRM'}
              </span>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            {installPrompt && (
              <button
                onClick={handleInstallClick}
                className="flex items-center space-x-1 px-2.5 py-1 bg-brand-gold hover:bg-brand-gold-hover text-zinc-950 rounded-lg text-xs font-bold transition-all cursor-pointer mr-1"
              >
                <Download className="w-2.5 h-2.5 text-zinc-950" />
                <span>Cài đặt</span>
              </button>
            )}
            
            <button
              onClick={toggleTheme}
              className="p-1.5 text-muted hover:text-brand-gold rounded-md transition-all cursor-pointer"
              title={theme === 'light' ? "Chuyển chế độ tối" : "Chuyển chế độ sáng"}
            >
              {theme === 'light' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
            </button>

            {/* Bell Notification Icon */}
            {currentUser && currentUser.nhan_vien_id && (
              <div className="relative">
                <button
                  onClick={() => setShowNotiPopover(!showNotiPopover)}
                  className="p-1.5 text-muted hover:text-brand-gold rounded-md transition-all cursor-pointer relative"
                  title="Thông báo"
                >
                  <Bell className="w-3.5 h-3.5" />
                  {notifications.some(n => !n.is_read) && (
                    <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-rose-600 rounded-full"></span>
                  )}
                </button>
                {showNotiPopover && (
                  <div className="absolute right-0 mt-2 w-64 bg-surface border border-line rounded-xl shadow-xl z-50 p-3 space-y-2 animate-in fade-in duration-200">
                    <div className="flex items-center justify-between border-b border-line pb-1.5">
                      <span className="text-xs font-bold text-foreground">Thông báo của bạn</span>
                      {notifications.some(n => !n.is_read) && (
                        <button
                          onClick={() => {
                            const allNotis = getStoredNotifications().map(n => n.nhan_vien_id === currentUser.nhan_vien_id ? { ...n, is_read: true } : n)
                            saveStoredNotifications(allNotis)
                          }}
                          className="text-[10px] text-brand-gold hover:underline font-bold cursor-pointer"
                        >
                          Đọc tất cả
                        </button>
                      )}
                    </div>
                    <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                      {notifications.length === 0 ? (
                        <div className="text-center py-4 text-[10px] text-muted italic">
                          Không có thông báo mới
                        </div>
                      ) : (
                        notifications.slice().reverse().map(n => (
                          <div
                            key={n.id}
                            onClick={() => {
                              markNotificationRead(n.id)
                            }}
                            className={`p-2 rounded-lg border text-left text-[11px] transition-all cursor-pointer ${
                              n.is_read
                                ? 'bg-page border-line text-muted'
                                : 'bg-brand-gold/5 border-brand-gold/20 text-foreground font-medium'
                            }`}
                          >
                            <div>{n.message}</div>
                            <div className="text-[9px] text-muted dark:text-zinc-500 font-mono mt-1 text-right">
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

            <div className="flex items-center space-x-1.5 bg-page border border-line pl-2 pr-1 py-0.5 rounded-lg">
              <span className="text-xs font-bold text-muted">
                {currentUser?.ho_ten.split(' ')[2] || currentUser?.ten_dang_nhap}
              </span>
              <button
                onClick={handleLogout}
                className="p-1 text-muted hover:text-brand-gold rounded-md transition-all cursor-pointer"
                title="Đăng xuất"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </header>

        {/* Dynamic Page Content - Expand to full width to maximize usable screen space */}
        <main className="flex-1 p-2 sm:p-3 md:px-5 md:py-3.5 pb-24 md:pb-5 w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Bottom Nav for Mobile */}
      <BottomNav currentRole={currentRole} />
    </div>
  )
}
