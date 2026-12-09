// Parse the version from the script URL query parameters
const params = new URLSearchParams(self.location.search);
const version = params.get('v') || 'v1';
const CACHE_NAME = `thestory-crm-${version}`;

const ASSETS_TO_CACHE = [
  '/',
  '/manifest.json',
  '/icon-192.png',
  '/icon-512.png',
  '/favicon.ico',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS_TO_CACHE).catch(() => {});
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  // Chỉ can thiệp GET request từ cùng domain
  if (event.request.method !== 'GET') return;
  if (!event.request.url.startsWith(self.location.origin)) return;
  
  // BYPASS HOÀN TOÀN: API, Next.js internal chunks, RSC, và các file static assets
  // để browser fetch trực tiếp từ server, không bị chặn và không bao giờ trả về lỗi 503
  if (
    event.request.url.includes('/api/') ||
    event.request.url.includes('/_next/') ||
    event.request.url.includes('_rsc=') ||
    /\.(png|jpe?g|svg|ico|webp|gif|woff2?|ttf|eot|css|js)$/i.test(event.request.url)
  ) {
    return;
  }

  // Chỉ fallback cache cho các trang navigation HTML khi mất mạng thật sự
  event.respondWith(
    fetch(event.request).catch(async () => {
      const cached = await caches.match(event.request);
      if (cached) return cached;
      const rootCached = await caches.match('/');
      if (rootCached) return rootCached;
      return new Response('<!DOCTYPE html><html><body style="font-family:sans-serif;text-align:center;padding:50px"><h3>Bạn đang ngoại tuyến</h3><p>Vui lòng kiểm tra lại kết nối mạng.</p></body></html>', {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      });
    })
  );
});
