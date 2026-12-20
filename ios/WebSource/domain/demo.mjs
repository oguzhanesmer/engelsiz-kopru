import { store } from './store.mjs'
import { areas, categories } from '../common.js'
export function createDemo() {
  const s = store()
  const area = Object.keys(areas)[0],
    point = areas[area]
  s.create('Zeynep Kaya', 'zeynep@example.invalid', '', 'user')
  s.create('Emre Yılmaz', 'emre@example.invalid', '', 'vol')
  s.create('Köprü Derneği', 'dernek@example.invalid', '', 'org')
  s.create('Demo Yönetici', 'yonetim@example.invalid', '', 'admin')
  s.act(s.user(1), 'profile', { name: 'Zeynep Kaya', area, point })
  s.act(s.user(2), 'profile', {
    name: 'Emre Yılmaz',
    area,
    point,
    available: true,
    level: 2,
    radius: 50,
    mode: 'both',
    categories: [],
    bio: 'Türk İşaret Dili ile günlük işlerinde yanında olabilirim.',
  })
  s.run("UPDATE users SET status='verified' WHERE id IN (2,3)")
  s.act(s.user(3), 'program', {
    title: 'Erişilebilir kütüphaneler',
    info: 'Kadıköy’deki kütüphane etkinliklerine işaret dili desteği verelim.',
  })
  const d = new Date()
  d.setDate(d.getDate() + 1)
  d.setHours(14, 30, 0, 0)
  s.act(s.user(1), 'create', {
    category: categories[0],
    area,
    point: [40.997, 29.021],
    mode: 'physical',
    place: 'Kadıköy Devlet Hastanesi',
    start: +d,
    planned: true,
    consent: true,
    duration: 60,
    note: 'Ana girişte buluşabiliriz.',
  })
  s.act(s.user(2), 'accept', { id: 1 })
  s.act(s.user(1), 'approve', { id: 1 })
  s.act(s.user(2), 'send', {
    id: 1,
    text: 'Merhaba Zeynep, yarın ana girişte buluşalım. Görüşmek üzere!',
  })
  return s
}
