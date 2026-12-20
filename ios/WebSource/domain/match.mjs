import { categories } from '../common.js'
function distance(a, b) {
  const r = Math.PI / 180
  const h =
    Math.sin(((b[0] - a[0]) * r) / 2) ** 2 +
    Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(((b[1] - a[1]) * r) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(Math.min(1, h)))
}
export function rank(r, v, open) {
  const sensitive = categories.indexOf(r.category) < 4
  if (
    !v.enabled ||
    !v.available ||
    v.role !== 'vol' ||
    v.level < (sensitive ? 2 : 1)
  )
    return null
  if (sensitive && v.status !== 'verified') return null
  if (v.mode !== 'both' && v.mode !== r.mode) return null
  const skills = JSON.parse(v.categories)
  if (skills.length && !skills.includes(r.category)) return null
  const remote = r.mode === 'video'
  if (!remote && !v.point) return null
  const km = remote ? 0 : distance(open(r.point), open(v.point))
  if (km > Math.min(r.radius, v.radius)) return null
  const minutes = remote ? 0 : Math.max(5, Math.ceil((km * 3) / 5) * 5)
  const score =
    v.level * 12 + (v.status === 'verified' ? 40 : 0) + (skills.length ? 8 : 0) - minutes - km
  return {
    score,
    range: remote
      ? 'Uzaktan'
      : km <= 2
        ? '2 km içinde'
        : km <= 5
          ? '2–5 km'
          : km <= 10
            ? '5–10 km'
            : '10 km üzeri',
    minutes,
  }
}
