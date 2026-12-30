// The build fills in the version and file list. See vite.config.ts.
const CACHE = 'workout-tracker-__VERSION__'
const FILES = __FILES__

self.addEventListener('install', (event) => {
  // Bypass the browser's HTTP cache so an update never saves an old file.
  const requests = FILES.map((file) => new Request(file, { cache: 'reload' }))
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(requests)))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('workout-tracker-') && key !== CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const key = request.mode === 'navigate' ? './' : request
      return (await cache.match(key)) ?? fetch(request)
    }),
  )
})
