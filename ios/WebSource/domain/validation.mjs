export function check(ok, msg = 'Bu işlem için yetkiniz yok.', code = 403) {
  if (!ok) throw Object.assign(new Error(msg), { codeHTTP: code })
}
export function str(value, min = 1, max = 100) {
  check(
    typeof value === 'string' && value.trim().length >= min && value.length <= max,
    'Metin uzunluğu ' + min + '–' + max + ' karakter olmalı.',
    400,
  )
  return value.trim()
}
export function pick(value, list) {
  check(list.includes(value), 'Geçerli bir seçenek seçin.', 400)
  return value
}
export function num(n, min, max) {
  check(Number.isFinite(n) && n >= min && n <= max, 'Sayısal değer aralık dışında.', 400)
  return n
}
export function coordinates(p) {
  check(Array.isArray(p), 'Konum seçin.', 400)
  return [num(p[0], -85, 85), num(p[1], -180, 180)]
}
