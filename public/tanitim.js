// Keep older bookmarks, OAuth callbacks and installed shortcuts working.
function routeToApp() {
  const hash = location.hash
  if ((hash && !document.getElementById(hash.slice(1))) ||
      (!hash && (matchMedia('(display-mode: standalone)').matches || navigator.standalone))) {
    location.replace('/uygulama' + location.search + hash)
  }
}
if (location.protocol === 'file:') {
  // Double-clicking index.html has no HTTP API. Use the bundled offline demo.
  const demo = '../ios/Web/index.html'
  for (const link of document.querySelectorAll('a[href^="/uygulama"]')) {
    if (link.hash === '#register/vol') {
      link.firstChild.textContent = 'Gönüllü rolünü dene '
      link.href = demo + '#profile'
    } else {
      if (link.classList.contains('pill')) link.firstChild.textContent = 'Demoyu aç '
      link.href = demo + (link.hash === '#help' ? '#help' : '#home')
    }
  }
  const privacy = document.querySelector('a[href="/gizlilik"]')
  privacy.href = demo + '#privacy'
  privacy.textContent = 'Gizlilik ve güvenlik'
} else {
  routeToApp()
  window.addEventListener('hashchange', routeToApp)
}

const menu = document.querySelector('#menu')
const burger = document.querySelector('.burger')
function setMenu(open) {
  menu.classList.toggle('open', open)
  burger.setAttribute('aria-expanded', String(open))
}
burger.onclick = () => {
  const opening = !menu.classList.contains('open')
  setMenu(opening)
  if (opening) menu.querySelector('a').focus({ preventScroll: true })
}
document.addEventListener('click', (e) => {
  if (!burger.contains(e.target)) setMenu(false)
})
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && menu.classList.contains('open')) {
    setMenu(false)
    burger.focus()
  }
})
document.querySelector('header').addEventListener('focusout', (e) => {
  if (!e.currentTarget.contains(e.relatedTarget)) setMenu(false)
})

document.querySelectorAll('dialog').forEach((dialog) => {
  dialog.querySelector('.close').onclick = () => dialog.close()
  dialog.onclick = (e) => {
    if (e.target !== dialog) return
    const box = dialog.getBoundingClientRect()
    if (e.clientX < box.left || e.clientX > box.right ||
        e.clientY < box.top || e.clientY > box.bottom) dialog.close()
  }
})
const preferences = document.querySelector('#accessibility')
document.querySelector('.settings').onclick = () => preferences.showModal()
const root = document.documentElement
const motion = matchMedia('(prefers-reduced-motion: reduce)')
preferences.querySelectorAll('input').forEach((input) => {
  const key = 'tanitim.' + input.name
  try { input.checked = localStorage.getItem(key) === '1' } catch {}
  root.classList.toggle(input.name, input.checked)
  input.onchange = () => {
    root.classList.toggle(input.name, input.checked)
    try { localStorage.setItem(key, input.checked ? '1' : '0') } catch {}
  }
})

// The tour uses the same captions and examples as the static walkthrough.
const steps = document.querySelectorAll('.steps li')
const tour = document.querySelector('#tour')
const slide = tour.querySelector('.slide')
const toggle = tour.querySelector('.toggle')
let index = 0
let timer
function play(playing) {
  clearTimeout(timer)
  toggle.classList.toggle('paused', !playing)
  toggle.setAttribute('aria-label', playing ? 'Duraklat' : 'Oynat')
  if (!playing) return
  timer = setTimeout(() => {
    if (index === steps.length - 1) play(false)
    else showStep(index + 1, true)
  }, 6500)
}
function showStep(n, autoplay = false) {
  index = (n + steps.length) % steps.length
  slide.replaceChildren(...steps[index].cloneNode(true).children)
  slide.scrollTop = 0
  tour.querySelector('.count').textContent = (index + 1) + ' / ' + steps.length
  play(autoplay)
}
document.querySelector('.watch').onclick = () => {
  showStep(0, !motion.matches && !root.classList.contains('reduced'))
  tour.showModal()
}
tour.onclose = () => play(false)
tour.querySelector('.next').onclick = () => showStep(index + 1)
tour.querySelector('.prev').onclick = () => showStep(index - 1)
tour.onkeydown = (e) => {
  if (e.key === 'ArrowRight') showStep(index + 1)
  if (e.key === 'ArrowLeft') showStep(index - 1)
}
toggle.onclick = () => {
  const start = toggle.classList.contains('paused')
  if (start && index === steps.length - 1) showStep(0, true)
  else play(start)
}
motion.onchange = () => { if (motion.matches) play(false) }

if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver((entries) => {
    for (const item of entries) {
      if (!item.isIntersecting) continue
      item.target.classList.add('reveal')
      observer.unobserve(item.target)
    }
  })
  document.querySelectorAll('.steps li, .features article, .volunteer .wrap, .faq h2')
    .forEach((item) => observer.observe(item))
}
