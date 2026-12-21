self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
self.addEventListener('push', (e) => {
  let m = {}
  try {
    m = e.data.json()
  } catch {
    /* An empty push still has to show something. */
  }
  e.waitUntil(
    self.registration.showNotification(m.call ? 'Görüntülü arama' : 'Engelsiz Köprü', {
      body: m.title || 'Yeni bir bildirimin var.',
      tag: m.tag || 'kopru',
      renotify: true,
      requireInteraction: !!m.call,
      vibrate: m.call ? [700, 200, 700, 200, 700, 800, 700, 200, 700, 200, 700] : [200, 100, 200],
      icon: '/icon-192.png',
      badge: '/badge.png',
      lang: 'tr',
      data: m.url || '/uygulama',
    }),
  )
})
self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const url = new URL(e.notification.data, self.location.origin).href
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (open) => {
      const page = open.find((client) =>
        ['/uygulama', '/uygulama/', '/uygulama.html', '/gizlilik'].includes(new URL(client.url).pathname),
      )
      if (!page) return self.clients.openWindow(url)
      await page.focus()
      page.postMessage({ open: url })
    }),
  )
})
