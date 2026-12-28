// Cache-first: once installed, the network is never needed.
// Bump VERSION whenever any file changes; phones pick it up on a later launch.
const VERSION = 'v2'
const CACHE = 'marble-lines-' + VERSION
const FILES = ['./', 'style.css', 'app.js', 'engine.js', 'art.js', 'sound.js', 'i18n.js', 'manifest.webmanifest',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png']

self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))))

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('marble-lines-') && k !== CACHE) await caches.delete(k)
  await self.clients.claim()
})()))

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return
  e.respondWith((async () => {
    const cache = await caches.open(CACHE)
    const hit = await cache.match(e.request, { ignoreSearch: true })
    if (hit) return hit
    if (e.request.mode === 'navigate') return (await cache.match('./')) || fetch(e.request)
    return fetch(e.request)
  })())
})
