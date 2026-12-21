// The opening screen lives in uygulama.html, next to the app, so it is drawn and starts moving
// before any script has loaded. This file only decides when it goes away.
const HOLD = 2400
const LIFT = 700
const cover = document.getElementById('splash')
const theme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
const page = document.documentElement
let ready = false,
  gone = !cover

const seen = () => {
  try {
    return sessionStorage.opened === '1'
  } catch {
    return false
  }
}
/** Once per visit, and never in the way of a message, a call or another direct link. */
const wanted =
  !seen() &&
  location.pathname !== '/gizlilik' &&
  /^#?(home|welcome|login|register)?$/.test(location.hash)

if (wanted && cover) {
  const plain = theme?.content
  if (theme) theme.content = getComputedStyle(cover).backgroundColor
  const drawn = performance.getEntriesByName('first-contentful-paint')[0]?.startTime
  const left = HOLD - (performance.now() - (drawn ?? performance.now()))
  const lift = () => {
    if (gone || !ready) return
    gone = true
    if (theme && plain) theme.content = plain
    page.classList.add('arriving')
    cover.classList.add('lifting')
    setTimeout(() => cover.remove(), LIFT)
    // Later pages must not repeat the entrance.
    setTimeout(() => page.classList.remove('arriving'), LIFT + 600)
    try {
      sessionStorage.opened = '1'
    } catch {
      /* Without storage the opening is simply shown again. */
    }
  }
  let held = false
  const release = () => {
    held = true
    lift()
  }
  setTimeout(release, Math.max(0, left))
  // A tap goes straight in.
  cover.addEventListener('click', release)
  window.addEventListener('app-ready', () => {
    ready = true
    if (held) lift()
  })
}
/** The first page, or the message that it could not be loaded, is in place behind the cover. */
export function appReady() {
  if (gone) return
  // Reloads and deep links skip the hold and lift, but still wait for the first screen.
  if (!wanted) {
    gone = true
    cover?.remove()
    return
  }
  window.dispatchEvent(new Event('app-ready'))
}
