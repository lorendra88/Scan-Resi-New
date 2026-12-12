// Service worker Scan Resi: aplikasi bisa dibuka tanpa internet setelah pertama kali dimuat.
// Kalau ganti isi sw.js, naikkan nomor versi di bawah (v1 -> v2) supaya cache lama dibuang.
const CACHE = 'scan-resi-v7';
const CORE = ['./', 'index.html', 'manifest.json', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];
const LIBS = [
  'https://cdn.jsdelivr.net/npm/barcode-detector@3.2.3/dist/iife/ponyfill.min.js',
  'https://cdn.jsdelivr.net/npm/html5-qrcode@2.3.8/html5-qrcode.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'
];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await Promise.all(CORE.map(u => c.add(new Request(u, { cache: 'reload' }))));   // ambil versi terbaru, bukan dari cache HTTP
    await Promise.all(LIBS.map(u => c.add(new Request(u, { mode: 'cors' })).catch(() => {})));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

// Cache dulu (cepat & offline), sambil diam-diam ambil versi terbaru untuk pembukaan berikutnya.
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Selain file sendiri & library, file .wasm pembaca barcode (diambil library dari CDN) juga disimpan untuk offline.
  const CDN = ['cdn.jsdelivr.net', 'fastly.jsdelivr.net', 'cdnjs.cloudflare.com'];
  if (!(url.origin === location.origin || LIBS.includes(req.url) || CDN.includes(url.hostname))) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const hit = await c.match(req, { ignoreSearch: true });
    const net = fetch(req).then(r => { if (r && r.status === 200) c.put(req, r.clone()).catch(() => {}); return r; }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    const r = await net;
    return r || (req.mode === 'navigate' ? c.match('index.html') : Response.error());
  })());
});
