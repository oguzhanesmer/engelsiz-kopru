// Signing in with Google and Apple. A provider is offered only when its keys are configured.
import { createHash, createPrivateKey, randomBytes, sign } from 'node:crypto'
import { check, digest, token } from './security.mjs'

const env = process.env
const random = () => randomBytes(32).toString('base64url')
const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url')

/** Apple takes a short-lived signed statement instead of a fixed secret. */
function appleSecret() {
  const now = Math.floor(Date.now() / 1000)
  const text =
    encode({ alg: 'ES256', kid: env.APPLE_KEY_ID }) +
    '.' +
    encode({
      iss: env.APPLE_TEAM_ID,
      iat: now,
      exp: now + 300,
      aud: 'https://appleid.apple.com',
      sub: env.APPLE_CLIENT_ID,
    })
  // Hosting panels often store the line breaks of the key as \n.
  const key = createPrivateKey(env.APPLE_PRIVATE_KEY.replace(/\\n/g, '\n'))
  const signature = sign('sha256', Buffer.from(text), { key, dsaEncoding: 'ieee-p1363' })
  return text + '.' + signature.toString('base64url')
}
const providers = {
  google: {
    ready: () => !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
    client: () => env.GOOGLE_CLIENT_ID,
    secret: () => env.GOOGLE_CLIENT_SECRET,
    authorize: 'https://accounts.google.com/o/oauth2/v2/auth',
    token: 'https://oauth2.googleapis.com/token',
    issuers: ['https://accounts.google.com', 'accounts.google.com'],
    extra: { scope: 'openid email profile', prompt: 'select_account' },
    pkce: true,
  },
  apple: {
    ready: () =>
      !!(env.APPLE_CLIENT_ID && env.APPLE_TEAM_ID && env.APPLE_KEY_ID && env.APPLE_PRIVATE_KEY),
    client: () => env.APPLE_CLIENT_ID,
    secret: appleSecret,
    authorize: 'https://appleid.apple.com/auth/authorize',
    token: 'https://appleid.apple.com/auth/token',
    issuers: ['https://appleid.apple.com'],
    // Apple returns the name and e-mail only through a form sent from its own page.
    extra: { scope: 'name email', response_mode: 'form_post' },
  },
}
export const offered = () => Object.keys(providers).filter((name) => providers[name].ready())

// Sign-ins under way, held for ten minutes under the digest of a cookie only that browser has.
const flows = new Map()
const MINUTES = 10 * 60000
function keep(flow) {
  for (const [k, f] of flows) if (f.expires < Date.now()) flows.delete(k)
  check(flows.size < 5000, 'Şu anda çok yoğunuz. Biraz sonra tekrar dene.', 429)
  const key = token()
  flows.set(digest(key), { ...flow, expires: Date.now() + MINUTES })
  return key
}
function find(key) {
  const flow = flows.get(digest(key))
  return flow && flow.expires > Date.now() ? flow : null
}
export const drop = (key) => flows.delete(digest(key))

/** Where to send the browser, and the cookie that ties the answer to it. */
export function begin(name, redirect) {
  check(offered().includes(name), 'Bu giriş yöntemi açık değil.', 404)
  const p = providers[name],
    flow = { name, redirect, state: random(), nonce: random(), verifier: random() }
  const url = new URL(p.authorize)
  url.search = new URLSearchParams({
    client_id: p.client(),
    redirect_uri: redirect,
    response_type: 'code',
    state: flow.state,
    nonce: flow.nonce,
    ...(p.pkce && {
      code_challenge: createHash('sha256').update(flow.verifier).digest('base64url'),
      code_challenge_method: 'S256',
    }),
    ...p.extra,
  })
  return { url: url.href, key: keep(flow) }
}

/** Checks the provider's answer and returns who signed in. */
export async function finish(name, key, answer) {
  const flow = find(key),
    p = providers[name]
  // Every attempt is single use.
  drop(key)
  check(flow?.name === name && flow.state && flow.state === answer.state, 'Giriş süresi doldu.', 400)
  check(answer.code, 'Giriş tamamlanmadı.', 400)
  const res = await fetch(p.token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code: answer.code,
      redirect_uri: flow.redirect,
      client_id: p.client(),
      client_secret: p.secret(),
      ...(p.pkce && { code_verifier: flow.verifier }),
    }).toString(),
    signal: AbortSignal.timeout(10000),
  })
  const data = await res.json()
  if (!res.ok) console.error('Giriş ·', name, String(data.error).slice(0, 60))
  check(res.ok && data.id_token, 'Giriş tamamlanmadı.', 502)
  // The token comes straight from the provider over HTTPS, so its claims are what need checking.
  const c = JSON.parse(Buffer.from(data.id_token.split('.')[1], 'base64url').toString())
  check(
    p.issuers.includes(c.iss) &&
      c.aud === p.client() &&
      c.exp * 1000 > Date.now() &&
      c.nonce === flow.nonce &&
      typeof c.sub === 'string' &&
      c.sub,
    'Giriş doğrulanamadı.',
    502,
  )
  check(c.email && String(c.email_verified) === 'true', 'E-posta adresi doğrulanmamış.', 403)
  return {
    name,
    subject: c.sub,
    email: c.email.toLowerCase(),
    person: String(c.name || appleName(answer.user)).slice(0, 64),
  }
}
function appleName(user) {
  try {
    const { firstName, lastName } = JSON.parse(user).name
    return [firstName, lastName].filter(Boolean).join(' ')
  } catch {
    return ''
  }
}
/** Somebody who proved who they are but has no account here yet. */
export const wait = (identity) => keep({ identity })
export const waiting = (key) => find(key)?.identity
