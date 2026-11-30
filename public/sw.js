const CACHE = 'soundsalat-v16'
const BASE = '/soundsalat/'

function withBase(path) {
  return BASE + String(path).replace(/^\/+/, '')
}

const PRECACHE = [
  BASE,
  withBase('index.html'),
  withBase('manifest.webmanifest'),
  withBase('favicon.svg'),
  withBase('sounds/manifest.json'),
  withBase('icons/icon-192.png'),
  withBase('icons/icon-512.png'),
  withBase('icons/icon-maskable.png'),
  withBase('icons/apple-touch-icon.png'),
  withBase('icons/home.svg'),
  withBase('tabs/mic.svg'),
  withBase('tabs/halloween.svg'),
  withBase('tabs/castle.svg'),
  withBase('tabs/fire.svg'),
  withBase('tabs/princess.svg'),
  withBase('tabs/football.svg'),
  withBase('tabs/circus.svg'),
  withBase('tabs/pirates.svg'),
  withBase('tabs/space.svg'),
  withBase('tabs/skate.svg'),
  withBase('tabs/christmas.svg'),
  withBase('tabs/ambience.svg'),
  withBase('emoji/cover-stern.svg'),
  withBase('emoji/cover-herz.svg'),
  withBase('emoji/cover-rakete.svg'),
  withBase('emoji/cover-katze.svg'),
  withBase('emoji/cover-hund.svg'),
  withBase('emoji/cover-dino.svg'),
  withBase('emoji/cover-einhorn.svg'),
  withBase('emoji/cover-tannenbaum.svg'),
  withBase('emoji/cover-schneemann.svg'),
  withBase('emoji/cover-gespenst.svg'),
  withBase('emoji/cover-burg.svg'),
  withBase('emoji/cover-fussball.svg'),
  withBase('emoji/cover-regenbogen.svg'),
  withBase('emoji/cover-musik.svg'),
  withBase('emoji/cover-roboter.svg'),
  withBase('emoji/cover-sonne.svg'),
]

// Audiobook player pages and their long mp3s (reached via QR codes) stay out of the app cache.
const UNCACHED = BASE + 'hoeren/'

function inApp(url) {
  if (url.pathname.startsWith(UNCACHED)) return false
  return url.pathname === '/soundsalat' || url.pathname.startsWith(BASE)
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE)
      let urls = [...PRECACHE]
      try {
        const manifest = await fetch(withBase('sounds/manifest.json'))
        if (manifest.ok) {
          const data = await manifest.json()
          urls.push(withBase('emoji/mic.svg'))
          urls.push(withBase('emoji/unknown.svg'))
          for (const clip of data.clips || []) {
            if (clip && typeof clip.file === 'string') urls.push(withBase('sounds/' + clip.file.replace(/^\/+/, '')))
            if (clip && typeof clip.id === 'string') urls.push(withBase('emoji/' + clip.id + '.svg'))
          }
        }
      } catch {
        /* sounds are cached again on the next visit */
      }
      urls = [...new Set(urls)]
      await Promise.all(
        urls.map(async (url) => {
          try {
            const response = await fetch(url)
            if (response.ok) await cache.put(url, response)
          } catch {
            /* a missing optional file should not block install */
          }
        }),
      )
      await self.skipWaiting()
    })(),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys()
      await Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('message', (event) => {
  const data = event.data
  if (!data || data.type !== 'cache-urls' || !Array.isArray(data.urls)) return
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE)
      await Promise.all(
        data.urls.map(async (url) => {
          try {
            const response = await fetch(url)
            if (response.ok) await cache.put(url, response)
          } catch {
            /* ignore individual failures */
          }
        }),
      )
    })(),
  )
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin || !inApp(url)) return

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone()
          caches.open(CACHE).then((cache) => {
            cache.put(request, copy).catch(() => {})
            cache.put(BASE, response.clone()).catch(() => {})
          })
          return response
        })
        .catch(async () => (await caches.match(request)) || (await caches.match(BASE)) || (await caches.match(withBase('index.html'))) || Response.error()),
    )
    return
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      const network = fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone()
            caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => {})
          }
          return response
        })
        .catch(() => cached)
      return cached || network
    }),
  )
})
