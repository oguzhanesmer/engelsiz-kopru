// Web Push without dependencies: RFC 8291 payload encryption and RFC 8292 (VAPID) signatures.
import {
  createCipheriv,
  createECDH,
  createPrivateKey,
  generateKeyPairSync,
  hkdfSync,
  randomBytes,
  sign,
} from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { check, str } from './security.mjs'

const b64 = (x) => Buffer.from(x).toString('base64url')
const raw = (s) => Buffer.from(s, 'base64url')
// Subscriptions come from the browser, so only known push services may be contacted.
const services = [
  /^fcm\.googleapis\.com$/,
  /(^|\.)push\.services\.mozilla\.com$/,
  /\.notify\.windows\.com$/,
  /(^|\.)push\.apple\.com$/,
]
export function subscription(b) {
  const endpoint = str(b.endpoint, 12, 1000)
  const url = URL.canParse(endpoint) ? new URL(endpoint) : null
  check(
    url?.protocol === 'https:' && !url.port && services.some((s) => s.test(url.hostname)),
    'Bu tarayıcının bildirim hizmeti desteklenmiyor.',
    400,
  )
  const p256dh = str(b.keys?.p256dh, 80, 100),
    auth = str(b.keys?.auth, 20, 30)
  check(
    raw(p256dh).length === 65 && raw(p256dh)[0] === 4 && raw(auth).length === 16,
    'Bildirim aboneliği geçersiz.',
    400,
  )
  return { endpoint, p256dh, auth }
}
export function encrypt(text, { p256dh, auth }, salt = randomBytes(16), secretKey) {
  const ecdh = createECDH('prime256v1')
  if (secretKey) ecdh.setPrivateKey(secretKey)
  else ecdh.generateKeys()
  const theirs = raw(p256dh),
    ours = ecdh.getPublicKey()
  const derive = (key, salt, info, size) => Buffer.from(hkdfSync('sha256', key, salt, info, size))
  const ikm = derive(
    ecdh.computeSecret(theirs),
    raw(auth),
    Buffer.concat([Buffer.from('WebPush: info\0'), theirs, ours]),
    32,
  )
  const cipher = createCipheriv(
    'aes-128-gcm',
    derive(ikm, salt, 'Content-Encoding: aes128gcm\0', 16),
    derive(ikm, salt, 'Content-Encoding: nonce\0', 12),
  )
  const size = Buffer.alloc(4)
  size.writeUInt32BE(4096)
  return Buffer.concat([
    salt,
    size,
    Buffer.from([ours.length]),
    ours,
    cipher.update(Buffer.concat([Buffer.from(text), Buffer.from([2])])),
    cipher.final(),
    cipher.getAuthTag(),
  ])
}
export function pusher(file, subject, request = fetch) {
  if (!existsSync(file)) {
    const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' })
    writeFileSync(file, JSON.stringify(privateKey.export({ format: 'jwk' })), {
      mode: 0o600,
      flag: 'wx',
    })
  }
  const jwk = JSON.parse(readFileSync(file, 'utf8'))
  const key = createPrivateKey({ key: jwk, format: 'jwk' })
  const publicKey = b64(Buffer.concat([Buffer.from([4]), raw(jwk.x), raw(jwk.y)]))
  function authorization(endpoint) {
    const claims = {
      aud: new URL(endpoint).origin,
      exp: Math.floor(Date.now() / 1000) + 12 * 3600,
      sub: subject,
    }
    const body =
      b64(JSON.stringify({ typ: 'JWT', alg: 'ES256' })) + '.' + b64(JSON.stringify(claims))
    const signature = sign('sha256', Buffer.from(body), { key, dsaEncoding: 'ieee-p1363' })
    return 'vapid t=' + body + '.' + b64(signature) + ', k=' + publicKey
  }
  return {
    publicKey,
    // Resolves to false when the push service says the subscription no longer exists.
    async send(sub, message) {
      try {
        const res = await request(sub.endpoint, {
          method: 'POST',
          redirect: 'error',
          headers: {
            Authorization: authorization(sub.endpoint),
            'Content-Encoding': 'aes128gcm',
            'Content-Type': 'application/octet-stream',
            TTL: message.call ? '60' : '86400',
            Urgency: 'high',
          },
          body: encrypt(JSON.stringify(message), sub),
          signal: AbortSignal.timeout(10000),
        })
        return ![404, 410].includes(res.status)
      } catch {
        return true
      }
    },
  }
}
