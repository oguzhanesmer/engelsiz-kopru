import { Me, api } from './core'

export const pushSupported =
  'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
export const installed =
  matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true
export const isApplePhone =
  /iPhone|iPad/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

// Chrome offers installation through this event; keep it until the person asks for it.
export const install: { prompt: any } = { prompt: null }
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  install.prompt = e
  window.dispatchEvent(new Event('installable'))
})
window.addEventListener('appinstalled', () => {
  install.prompt = null
  window.dispatchEvent(new Event('installable'))
})
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {})

const current = async () =>
  (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription()
export const pushOn = (me: Me) => pushSupported && localStorage.push === String(me.id)

export async function enablePush(me: Me, key: string) {
  if ((await Notification.requestPermission()) !== 'granted')
    throw new Error('Tarayıcı bildirimlerine izin verilmedi.')
  const registration = await navigator.serviceWorker.ready
  await (await registration.pushManager.getSubscription())?.unsubscribe()
  let sub: PushSubscription
  try {
    sub = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: key,
    })
  } catch {
    throw new Error('Tarayıcının bildirim hizmetine bağlanılamadı.')
  }
  await api('push', { ...sub.toJSON(), actor: me.id })
  localStorage.push = String(me.id)
}
export async function disablePush(me: Me) {
  const sub = await current()
  if (sub) {
    await api('unpush', { endpoint: sub.endpoint, actor: me.id })
    await sub.unsubscribe()
  }
  localStorage.removeItem('push')
}
// Ties this device's subscription to the new session, or drops it if somebody else signed in.
export async function syncPush(me: Me) {
  if (!pushSupported) return
  const sub = await current()
  if (!sub) return localStorage.removeItem('push')
  if (pushOn(me)) await api('push', { ...sub.toJSON(), actor: me.id })
  else {
    await sub.unsubscribe()
    localStorage.removeItem('push')
  }
}
