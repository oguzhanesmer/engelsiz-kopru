import assert from 'node:assert/strict'
import { test } from 'node:test'
import { spawn } from 'node:child_process'
import { generateKeyPairSync } from 'node:crypto'
import { once } from 'node:events'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

async function serve(t, keys) {
  const port = 22000 + Math.floor(Math.random() * 25000),
    base = 'http://127.0.0.1:' + port
  const child = spawn(process.execPath, ['--import', './test/provider.mjs', 'server/index.mjs'], {
    env: {
      ...process.env,
      PORT: String(port),
      DATA_DIR: mkdtempSync(join(tmpdir(), 'ek-oauth-')),
      PUBLIC_ORIGIN: '',
      ADMIN_EMAIL: '',
      ADMIN_PASSWORD: '',
      ...keys,
    },
    stdio: ['ignore', 'pipe', 'ignore'],
  })
  t.after(() => child.kill())
  await once(child.stdout, 'data')
  return () => {
    const jar = {}
    const raw = async (path, options = {}) => {
      const res = await fetch(base + path, {
        redirect: 'manual',
        ...options,
        headers: {
          Cookie: Object.entries(jar).map((x) => x.join('=')).join('; '),
          ...options.headers,
        },
      })
      for (const c of res.headers.getSetCookie()) {
        const [, k, v] = /^(\w+)=([^;]*)/.exec(c)
        jar[k] = v
      }
      return res
    }
    const post = async (action, data) => {
      const res = await raw('/api/' + action, {
        method: 'POST',
        headers: { Origin: base, 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })
      return { status: res.status, ...(await res.json()) }
    }
    const state = async () => (await raw('/api/state')).json()
    /** Goes to the provider and returns with the given answer. */
    const sign = async (name, code = 'ok', change = (q) => q, extra = '') => {
      const res = await raw('/api/oauth-' + name + extra)
      assert.equal(res.status, 303)
      const url = new URL(res.headers.get('location'))
      url.searchParams.set('code', code)
      const q = change(url.searchParams)
      const back =
        name === 'apple'
          ? await raw(url.pathname, {
              method: 'POST',
              body: q,
              headers: { Origin: 'https://appleid.apple.com', 'Sec-Fetch-Site': 'cross-site' },
            })
          : await raw(url.pathname + '?' + q, { headers: { 'Sec-Fetch-Site': 'cross-site' } })
      assert.equal(back.status, 303)
      return back.headers.get('location')
    }
    return { jar, raw, post, state, sign }
  }
}
const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' })
const keys = {
  GOOGLE_CLIENT_ID: 'g',
  GOOGLE_CLIENT_SECRET: 's',
  APPLE_CLIENT_ID: 'a',
  APPLE_TEAM_ID: 't',
  APPLE_KEY_ID: 'k',
  APPLE_PRIVATE_KEY: privateKey.export({ type: 'pkcs8', format: 'pem' }).replace(/\n/g, '\\n'),
}
test('Google ve Apple ile giriş', { timeout: 30000 }, async (t) => {
  const client = await serve(t, keys)
  const a = client()
  assert.deepEqual((await a.state()).providers, ['google', 'apple'])
  assert.match(await (await a.raw('/gizlilik')).text(), /Engelsiz/)
  assert.equal(await a.sign('google'), '/uygulama#join')
  assert.deepEqual((await a.state()).joining, {
    provider: 'google',
    name: 'Ayşe Deneme',
    email: 'ayse@example.invalid',
    exists: false,
  })
  const person = { name: 'Ayşe Deneme', role: 'vol' }
  assert.equal((await a.post('join', person)).status, 400)
  assert.equal((await a.post('join', { ...person, role: 'admin', consent: true })).status, 400)
  assert.equal((await a.post('join', { ...person, consent: true })).status, 200)
  const { me } = await a.state()
  assert.equal(me.role, 'vol')
  assert.equal(me.passwordless, true)
  // A second visit goes straight in, and the password form stays shut for this account.
  const again = client()
  assert.equal(await again.sign('google'), '/uygulama#home')
  assert.equal((await again.state()).me.id, me.id)
  for (const password of ['', 'uzun-bir-parola'])
    assert.notEqual((await client().post('login', { email: me.email, password })).status, 200)
  // Deleting needs the address typed out, since there is no password.
  assert.equal((await a.post('delete', { actor: me.id, email: 'x@example.invalid' })).status, 400)
  assert.equal((await a.post('delete', { actor: me.id, email: me.email })).status, 200)
  assert.equal(await client().sign('google'), '/uygulama#join')

  // An account with a password is joined only by somebody who knows it.
  const password = 'uzun-bir-parola'
  const b = client()
  await b.post('register', { name: 'Berk', email: 'berk@example.invalid', role: 'user', consent: true, password })
  const c = client()
  assert.equal(
    await c.sign('apple', 'a-1|berk@example.invalid', (q) => {
      q.set('user', JSON.stringify({ name: { firstName: 'Berk', lastName: 'Deneme' } }))
      return q
    }),
    '/uygulama#join',
  )
  const { joining } = await c.state()
  assert.equal(joining.exists, true)
  assert.equal(joining.name, 'Berk Deneme')
  assert.equal((await c.post('join', { password: 'yanlis-parola', consent: true, role: 'user', name: 'Berk' })).status, 401)
  assert.equal((await c.post('join', { password })).status, 200)
  assert.equal((await c.state()).me.id, (await b.state()).me.id)
  assert.equal(await client().sign('apple', 'a-1|berk@example.invalid'), '/uygulama#home')
})
test('Sahte veya yarım kalan girişler reddedilir', { timeout: 30000 }, async (t) => {
  const client = await serve(t, { ...keys, APPLE_CLIENT_ID: '' })
  const a = client()
  assert.deepEqual((await a.state()).providers, ['google'])
  assert.equal((await a.raw('/api/oauth-apple')).status, 404)
  const set = (k, v) => (q) => (q.set(k, v), q)
  assert.equal(await a.sign('google', 'ok', set('state', 'başka')), '/uygulama#login/hata')
  assert.equal(await a.sign('google', 'g-2|x@example.invalid|false'), '/uygulama#login/hata')
  assert.equal(await a.sign('google', 'g-2|x@example.invalid|nonce'), '/uygulama#login/hata')
  assert.equal(
    await a.sign('google', '', set('error', 'access_denied')),
    '/uygulama#login/iptal',
  )
  // The answer works only in the browser that asked, and only once.
  let query
  await a.sign('google', 'ok', (q) => (query = String(q), q))
  const back = async (c) => (await c.raw('/api/oauth-google-back?' + query)).headers.get('location')
  assert.equal(await back(client()), '/uygulama#login/hata')
  assert.equal(await back(a), '/uygulama#login/hata')
  assert.equal((await client().post('join', { name: 'Kimse', role: 'user', consent: true })).status, 410)
  assert.equal((await a.state()).me, null)
})

test('iPhone uygulaması Google girişini tek kullanımlık kodla alır', { timeout: 30000 }, async (t) => {
  const client = await serve(t, keys)
  const secret = 'a'.repeat(32)
  /** Signs in inside the sign-in sheet and returns the code handed to the app. */
  const sheet = async (code = 'ok') => {
    const where = await client().sign('google', code, undefined, '?app=' + secret)
    const url = new URL(where)
    assert.equal(url.protocol + url.host, 'engelsizkopru:giris')
    return url.searchParams.get('kod')
  }
  const enter = async (app, kod, secretUsed = secret) =>
    (await app.raw('/api/oauth-app?kod=' + kod + '&app=' + secretUsed)).headers.get('location')

  // A new person picks a role in the app after the sheet closes.
  const app = client()
  const first = await sheet()
  assert.equal(await enter(app, first), '/uygulama#join')
  assert.equal((await app.state()).joining.email, 'ayse@example.invalid')
  assert.equal((await app.post('join', { name: 'Ayşe Deneme', role: 'user', consent: true })).status, 200)
  const { me } = await app.state()
  // The code works once, and only with the secret of the app that started the sign-in.
  assert.equal(await enter(client(), first), '/uygulama#login/hata')
  const stolen = await sheet()
  const other = client()
  assert.equal(await enter(other, stolen, 'b'.repeat(32)), '/uygulama#login/hata')
  assert.equal((await other.state()).me, null)
  assert.equal(await enter(other, stolen), '/uygulama#login/hata')
  const next = client()
  assert.equal(await enter(next, await sheet()), '/uygulama#home')
  assert.equal((await next.state()).me.id, me.id)
  // A cancelled sign-in comes back to the app as well, and the web flow is unchanged.
  assert.equal(await enter(client(), await sheet('')), '/uygulama#login/hata')
  assert.equal(await client().sign('google'), '/uygulama#home')
})
