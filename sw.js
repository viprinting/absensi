// UBAH NAMA CACHE INI SETIAP KALI ANDA MELAKUKAN PEMBARUAN PADA HTML/CSS/JS
// Contoh: v1, v2, v3, dst.
const CACHE_NAME = 'absensi-cache-v8'; 

const urlsToCache = [
  './',
  './index.html',
  './manifest.json',
  './icon-192x192.png',
  './icon-512x512.png',
  './css/styles.css?v=20261229-multisupabase1',
  './js/config-ui.js?v=20261229-multisupabase1',
  './js/tasks.js?v=20261229-multisupabase1',
  './js/camera-location.js?v=20261229-multisupabase1',
  './js/utils-api.js?v=20261229-multisupabase1',
  './js/attendance.js?v=20261229-multisupabase1',
  './js/auth-profile.js?v=20261229-multisupabase1',
  './js/dashboard-calendar.js?v=20261229-multisupabase1',
  './js/pwa-otp-init.js?v=20261229-multisupabase1'
];

// Install Service Worker & Simpan Cache Baru
self.addEventListener('install', event => {
  // skipWaiting() memaksa service worker baru untuk langsung aktif 
  // tanpa menunggu aplikasi ditutup
  self.skipWaiting(); 
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        return cache.addAll(urlsToCache);
      })
  );
});

// Activate Service Worker & Hapus Cache Lama
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.map(cache => {
          if (cache !== CACHE_NAME) {
            console.log('Menghapus cache lama:', cache);
            return caches.delete(cache);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Fetch/Load Web: Network-first untuk HTML/JS/CSS agar perbaikan selalu langsung masuk
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const reqUrl = new URL(event.request.url);
  if (reqUrl.origin !== self.location.origin) return;

  const isCodeAsset = event.request.mode === 'navigate' ||
    reqUrl.pathname.endsWith('.html') ||
    reqUrl.pathname.endsWith('.js') ||
    reqUrl.pathname.endsWith('.css');

  if (isCodeAsset) {
    event.respondWith(
      fetch(event.request)
        .then(networkResp => {
          if (networkResp && networkResp.ok) {
            const respClone = networkResp.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(event.request, respClone));
          }
          return networkResp;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then(response => response || fetch(event.request))
  );
});
