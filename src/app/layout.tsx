import type { Metadata, Viewport } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import { QueryProvider } from '@/components/providers/query-provider'
import { AppShell } from '@/components/layout/app-shell'
import { APP_VERSION } from '@/lib/version'

const inter = Inter({
  subsets: ['latin', 'vietnamese'],
  display: 'swap',
  variable: '--font-inter',
})

export const metadata: Metadata = {
  title: 'THESTORY CRM — Quản Lý Tiệm Nail & Eyelash',
  description: 'Hệ thống CRM quản lý tiệm nail tươi trẻ, tính hoa hồng thợ, theo dõi ca làm việc và lợi nhuận tiệm nail chuyên nghiệp.',
  manifest: '/manifest.json',
  icons: {
    icon: [
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'THESTORY CRM',
  },
}

export const viewport: Viewport = {
  themeColor: '#ffffff',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  document.documentElement.classList.remove('dark');
                } catch (e) {}
              })();
            `,
          }}
        />
      </head>
      <body className={`${inter.className}  ${inter.variable} antialiased`} suppressHydrationWarning>
        <QueryProvider>
          <AppShell>{children}</AppShell>
        </QueryProvider>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                if (!('serviceWorker' in navigator)) return;
                function checkAndCleanSw() {
                  var currentVersion = "${APP_VERSION}";
                  var targetScript = window.location.origin + '/sw.js?v=' + currentVersion;
                  
                  navigator.serviceWorker.getRegistrations().then(function(registrations) {
                    var hasOutdated = false;
                    var unregisterPromises = [];
                    
                    for (var i = 0; i < registrations.length; i++) {
                      var registration = registrations[i];
                      var swUrl = registration.active?.scriptURL || registration.installing?.scriptURL || registration.waiting?.scriptURL || '';
                      if (swUrl && swUrl !== targetScript) {
                        console.log('[SW] Gỡ bỏ Service Worker cũ:', swUrl);
                        hasOutdated = true;
                        unregisterPromises.push(registration.unregister());
                      }
                    }
                    
                    if (hasOutdated) {
                      Promise.all(unregisterPromises).then(function() {
                        console.log('[SW] Đã gỡ bỏ SW cũ, dọn sạch caches...');
                        if ('caches' in window) {
                          caches.keys().then(function(names) {
                            return Promise.all(names.map(function(name) {
                              return caches.delete(name);
                            }));
                          }).then(function() {
                            window.location.reload();
                          });
                        } else {
                          window.location.reload();
                        }
                      });
                    } else {
                      navigator.serviceWorker.register('/sw.js?v=' + currentVersion).catch(function(err) {
                        console.error('[SW] Lỗi đăng ký:', err);
                      });
                    }
                  });
                }

                if (document.readyState === 'complete' || document.readyState === 'interactive') {
                  checkAndCleanSw();
                } else {
                  window.addEventListener('load', checkAndCleanSw);
                }
              })();

              window.addEventListener('beforeinstallprompt', function(e) {
                e.preventDefault();
                window.deferredPrompt = e;
                window.dispatchEvent(new Event('pwa_installable'));
              });
            `,
          }}
        />
      </body>
    </html>
  )
}
