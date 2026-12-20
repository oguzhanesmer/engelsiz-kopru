import {
  randomBytes,
  createHash,
  createHmac,
  scrypt,
  timingSafeEqual,
  createCipheriv,
  createDecipheriv,
} from 'node:crypto'
import { promisify } from 'node:util'
import { existsSync, writeFileSync, readFileSync } from 'node:fs'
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
// Returns the international form, so one number is stored and looked up in one way only.
export function phoneNumber(value) {
  const text = str(value, 7, 30),
    abroad = /^(\+|00)(?!90)/.test(text)
  const digits = text.replace(/\D/g, '').replace(/^00/, '')
  const local = !abroad && /^(?:90)?0?([2-5]\d{9})$/.exec(digits)
  const number = local ? '+90' + local[1] : abroad ? '+' + digits : ''
  check(/^[\d\s()+.-]+$/.test(text) && /^\+\d{8,15}$/.test(number), 'Telefon numarası geçersiz.', 400)
  return number
}
export const token = () => randomBytes(32).toString('hex')
export const digest = (s) => createHash('sha256').update(s).digest('hex')
export async function password(s, salt = token()) {
  check(
    typeof s === 'string' && s.length >= 10 && s.length <= 128,
    'Parola 10–128 karakter olmalı.',
    400,
  )
  return (
    salt +
    ':' +
    (await promisify(scrypt)(s, salt, 64, { N: 32768, maxmem: 64 * 1024 * 1024 })).toString('hex')
  )
}
export async function verify(s, h) {
  const test = await password(s, h?.split(':')[0] || token())
  return !!h && test.length === h.length && timingSafeEqual(Buffer.from(test), Buffer.from(h))
}
export function vault(path) {
  if (path && !existsSync(path)) writeFileSync(path, randomBytes(32), { mode: 0o600, flag: 'wx' })
  const key = path ? readFileSync(path) : randomBytes(32)
  return {
    sealBytes(data) {
      const iv = randomBytes(12),
        c = createCipheriv('aes-256-gcm', key, iv)
      const sealed = Buffer.concat([c.update(data), c.final()])
      return Buffer.concat([iv, c.getAuthTag(), sealed])
    },
    openBytes(data) {
      const b = Buffer.from(data),
        d = createDecipheriv('aes-256-gcm', key, b.subarray(0, 12))
      d.setAuthTag(b.subarray(12, 28))
      return Buffer.concat([d.update(b.subarray(28)), d.final()])
    },
    mark: (value) => createHmac('sha256', key).update(value).digest('hex'),
    seal(value) {
      const iv = randomBytes(12),
        c = createCipheriv('aes-256-gcm', key, iv)
      const data = Buffer.concat([c.update(JSON.stringify(value), 'utf8'), c.final()])
      return Buffer.concat([iv, c.getAuthTag(), data]).toString('base64')
    },
    open(s) {
      if (!s) return null
      const b = Buffer.from(s, 'base64'),
        d = createDecipheriv('aes-256-gcm', key, b.subarray(0, 12))
      d.setAuthTag(b.subarray(12, 28))
      return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString())
    },
  }
}
