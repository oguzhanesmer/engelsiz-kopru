import { createServer } from 'node:http'
import { readFileSync, readdirSync, mkdirSync, existsSync, statSync } from 'node:fs'
import { brotliCompress, constants, gzip } from 'node:zlib'
import { promisify } from 'node:util'
import { join, extname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { store } from './store.mjs'
import { check, str, pick, password, phoneNumber, verify, token, digest } from './security.mjs'
import { createDemo } from './demo.mjs'
import { pusher, subscription } from './push.mjs'
import { base, dataDir, ice, visitor } from './hosting.mjs'
import { begin, drop, finish, offered, wait, waiting } from './oauth.mjs'
const root = fileURLToPath(new URL('../', import.meta.url))
const dir = resolve(dataDir || join(root, 'private'))
mkdirSync(dir, { recursive: true, mode: 0o700 })
if (base && !dataDir)
  console.warn('DATA_DIR yok: kalıcı disk bağlanmazsa kayıtlar sunucu yenilenince silinir.')
const push = pusher(
  join(dir, 'vapid.json'),
  process.env.PUSH_CONTACT || (base?.startsWith('https:') ? base : 'mailto:push@example.invalid'),
)
const isCall = (title) => title.startsWith('Görüntülü görüşme')
const real = store(dir, ({ uid, rid, title }) => {
    const call = isCall(title)
    const url = '/uygulama#' + (rid ? (call || title.includes('mesaj') ? 'chat/' : 'detail/') + rid : 'alerts')
    for (const sub of real.all('SELECT * FROM pushes WHERE uid=?', uid))
      push.send(sub, { title, url, call, tag: (call ? 'call' : 'request') + (rid || '') }).then((ok) => {
        if (!ok) real.run('DELETE FROM pushes WHERE endpoint=?', sub.endpoint)
      })
  }),
  port = Number(process.env.PORT || 4188)
const demoEnabled = !base && process.env.DEMO !== 'off'
const demos = new Map(),
  limits = new Map(),
  calls = new Map(),
  // Single-use codes that carry a Google sign-in from the iPhone's sign-in sheet into the app.
  handoffs = new Map()
if (
  process.env.ADMIN_EMAIL &&
  process.env.ADMIN_PASSWORD &&
  !real.one("SELECT id FROM users WHERE role='admin'")
) {
  real.create(
    'Yönetici',
    process.env.ADMIN_EMAIL.toLowerCase(),
    await password(process.env.ADMIN_PASSWORD),
    'admin',
  )
}
delete process.env.ADMIN_PASSWORD
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4',
  '.vtt': 'text/vtt',
  '.webmanifest': 'application/manifest+json',
}
real.sweep()
const expiry = () => Date.now() + 12 * 3600000
setInterval(() => {
  real.run('DELETE FROM sessions WHERE expires<?', Date.now())
  for (const s of [real, ...[...demos.values()].map((d) => d.s)]) {
    s.sweep()
    s.remind()
  }
  for (const [k, d] of demos)
    if (d.expires < Date.now()) {
      d.s.db.close()
      demos.delete(k)
    }
  for (const [k, d] of limits) if (d.until < Date.now()) limits.delete(k)
  for (const [k, d] of calls) if (d.time < Date.now() - 60000) calls.delete(k)
}, 60000).unref()
function limit(key, max, window = 60000) {
  const record = limits.get(key)
  if (!record || record.until < Date.now()) limits.set(key, { n: 1, until: Date.now() + window })
  else check(++record.n <= max, 'Çok fazla deneme yaptın. Lütfen biraz bekle.', 429)
}
const CLIP = 12 * 1024 * 1024
const clipTypes = { 'video/mp4': [4, '66747970'], 'video/webm': [0, '1a45dfa3'] }
const ringing = 55000
// TİD guides: public/tid.mp4 is the general one, public/tid-<konu>.mp4 the others.
function guides() {
  const files = readdirSync(join(root, 'public'))
  return files
    .filter((f) => /^tid(-[a-z0-9-]+)?\.mp4$/.test(f) && files.includes(f.replace('.mp4', '.vtt')))
    .map((f) => f.slice(4, -4) || 'genel')
}
const encoders = {
  br: (data) =>
    promisify(brotliCompress)(data, {
      params: {
        [constants.BROTLI_PARAM_QUALITY]: 9,
        [constants.BROTLI_PARAM_SIZE_HINT]: data.length,
      },
    }),
  gzip: promisify(gzip),
}
const assets = new Map()
// Files are read and compressed once, then again only when they change on disk.
function load(name) {
  const path = join(root, 'public', name)
  const { mtimeMs, size } = statSync(path)
  let entry = assets.get(name)
  if (entry?.mtimeMs !== mtimeMs || entry.size !== size) {
    const data = readFileSync(path)
    entry = { mtimeMs, size, data, tag: digest(data).slice(0, 20), encoded: {} }
    assets.set(name, entry)
  }
  return entry
}
async function asset(req, res, name) {
  const type = extname(name)
  const cache = name.startsWith('chunk-')
    ? 'public, max-age=31536000, immutable'
    : /\.(html|js|css|webmanifest)$/.test(name)
      ? 'no-cache'
      : 'public, max-age=86400'
  const headers = { 'Content-Type': types[type], 'Cache-Control': cache }
  if (type === '.mp4')
    return media(req, res, readFileSync(join(root, 'public', name)), types[type], headers)
  const entry = load(name)
  const accepted = (req.headers['accept-encoding'] || '')
    .split(',')
    .filter((x) => !/;\s*q=0(\.0*)?\s*$/.test(x))
    .map((x) => x.split(';')[0].trim())
  const encoding =
    /^\.(html|js|css|svg|webmanifest|vtt)$/.test(type) && entry.size > 1000
      ? ['br', 'gzip'].find((x) => accepted.includes(x))
      : undefined
  headers.Vary = 'Accept-Encoding'
  headers.ETag = '"' + entry.tag + (encoding ? '-' + encoding : '') + '"'
  if (req.headers['if-none-match']?.includes(headers.ETag)) {
    res.writeHead(304, headers)
    return res.end()
  }
  let data = entry.data
  if (encoding) {
    data = await (entry.encoded[encoding] ||= encoders[encoding](data))
    headers['Content-Encoding'] = encoding
  }
  res.writeHead(200, { ...headers, 'Content-Length': data.length })
  res.end(data)
}
// Safari plays video only from servers that answer range requests.
function media(req, res, data, type, headers = {}) {
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '')
  let from = 0,
    to = data.length - 1
  if (range && (range[1] || range[2])) {
    if (range[1]) {
      from = Number(range[1])
      if (range[2]) to = Math.min(to, Number(range[2]))
    } else from = Math.max(0, data.length - Number(range[2]))
    if (from > to) {
      res.writeHead(416, { 'Content-Range': 'bytes */' + data.length })
      return res.end()
    }
    headers = { ...headers, 'Content-Range': 'bytes ' + from + '-' + to + '/' + data.length }
  }
  res.writeHead(headers['Content-Range'] ? 206 : 200, {
    'Content-Type': type,
    'Accept-Ranges': 'bytes',
    'Content-Length': to - from + 1,
    ...headers,
  })
  res.end(data.subarray(from, to + 1))
}
async function bytes(req, max) {
  let size = 0,
    chunks = []
  for await (const b of req) {
    size += b.length
    check(size <= max, 'Dosya veya istek çok büyük.', 413)
    chunks.push(b)
  }
  return Buffer.concat(chunks)
}
async function body(req, max) {
  const content = await bytes(req, max)
  try {
    const data = JSON.parse(content.toString())
    if (data && typeof data === 'object') return data
  } catch {}
  check(false, 'İstek okunamadı.', 400)
}
createServer(async (req, res) => {
  const send = (data, code = 200) => {
    res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' })
    res.end(JSON.stringify(data))
  }
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=(self)')
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; connect-src 'self'; img-src 'self' data: https://tile.openstreetmap.org; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'self'",
  )
  try {
    const host = req.headers.host
    const origin = base || 'http://' + host
    check(base || ['localhost:' + port, '127.0.0.1:' + port].includes(host))
    const url = new URL(req.url, origin),
      path = url.pathname
    if (!path.startsWith('/api/')) {
      // The privacy text has an address of its own, which Google and Apple ask for.
      const name = path === '/' ? 'index.html'
        : ['/uygulama', '/uygulama/', '/gizlilik'].includes(path) ? 'uygulama.html'
        : path.slice(1)
      check(
        /^[\w.-]+$/.test(name) && types[extname(name)] && existsSync(join(root, 'public', name)),
        'Dosya bulunamadı.',
        404,
      )
      return await asset(req, res, name)
    }
    const action = path.slice(5)
    const post = req.method === 'POST'
    const secure = base?.startsWith('https:') ? '; Secure' : ''
    const joinKey = (req.headers.cookie || '').match(/(?:^|; )ekj=([a-z0-9]+)/)?.[1] || ''
    const joinCookie = (value, site) =>
      'ekj=' + value + '; HttpOnly; SameSite=' + site + '; Path=/; Max-Age=600' + secure
    const open = (id) => {
      const key = token()
      real.run('INSERT INTO sessions VALUES(?,?,?)', digest(key), id, expiry())
      return 'ek=' + key + '; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200' + secure
    }
    // The provider sends the browser back here from its own site, so the checks below cannot
    // apply. The single-use state, tied to a cookie of the same browser, takes their place.
    const back = /^oauth-(google|apple)-back$/.exec(action)?.[1]
    if (back) {
      limit(visitor(req) + 'oauth', 40)
      const answer = Object.fromEntries(
        post ? new URLSearchParams((await bytes(req, 20000)).toString()) : url.searchParams,
      )
      // The iPhone app signs in through Apple's sign-in sheet, whose cookies are not the app's.
      // The result waits here under a short-lived code that only the app that asked can use.
      const app = (req.headers.cookie || '').match(/(?:^|; )eka=([a-z0-9]{16,64})/)?.[1]
      const leave = (place, ...cookies) => {
        if (app) {
          const code = token()
          for (const [k, h] of handoffs) if (h.expires < Date.now()) handoffs.delete(k)
          handoffs.set(code, { app, place, cookies: cookies.filter((c) => c !== gone), expires: Date.now() + 120000 })
          res.writeHead(303, {
            Location: 'engelsizkopru://giris?kod=' + code,
            'Set-Cookie': [gone, 'eka=; HttpOnly; Path=/; Max-Age=0' + secure],
          })
          return res.end()
        }
        res.writeHead(303, { Location: '/uygulama#' + place, 'Set-Cookie': cookies })
        res.end()
      }
      const gone = 'ekj=; HttpOnly; Path=/; Max-Age=0' + secure
      try {
        const who = await finish(back, joinKey, answer)
        const known = real.one(
          'SELECT u.id,u.enabled FROM identities i JOIN users u ON u.id=i.uid WHERE i.provider=? AND i.subject=?',
          who.name,
          who.subject,
        )
        if (!known) return leave('join', joinCookie(wait(who), 'Strict'))
        return known.enabled ? leave('home', open(known.id), gone) : leave('login/kapali', gone)
      } catch (e) {
        if (!e.codeHTTP) console.error('Giriş ·', back, e.code || e.name)
        return leave(/cancel|denied/.test(answer.error) ? 'login/iptal' : 'login/hata', gone)
      }
    }
    check(post || req.method === 'GET')
    const upload = post && action === 'clip'
    if (post)
      check(
        req.headers.origin === origin &&
          (upload
            ? Object.hasOwn(clipTypes, req.headers['content-type'])
            : req.headers['content-type'] === 'application/json'),
      )
    check(
      !req.headers['sec-fetch-site'] ||
        ['same-origin', 'none'].includes(req.headers['sec-fetch-site']),
    )
    // Clips are read further down, once the sender is known to be allowed to send one.
    const b = post && !upload ? await body(req, { proof: 2850000, photo: 210000 }[action] || 75000) : {}
    const cookie = (req.headers.cookie || '').match(/(?:^|; )ek=([a-z0-9]+)/)?.[1] || ''
    const hash = digest(cookie)
    const issue = (value) =>
      res.setHeader(
        'Set-Cookie',
        'ek=' +
          value +
          '; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200' +
          secure,
      )
    const demo = demos.get(hash)
    const s = demo?.s || real
    const uid =
      demo?.uid ||
      real.one('SELECT uid FROM sessions WHERE token=? AND expires>?', hash, Date.now())?.uid
    const u = uid ? s.user(uid) : null
    const clear = () => {
      if (demo) {
        demo.s.db.close()
        demos.delete(hash)
      } else {
        real.run('DELETE FROM sessions WHERE token=?', hash)
        if (cookie) real.run('DELETE FROM pushes WHERE session=?', hash)
      }
      issue('out')
    }
    const ip = visitor(req)
    const start = !post && /^oauth-(google|apple)$/.exec(action)?.[1]
    if (start) {
      limit(ip + 'oauth', 40)
      const { url: to, key } = begin(start, origin + '/api/oauth-' + start + '-back')
      const app = /^[a-z0-9]{16,64}$/.exec(url.searchParams.get('app') || '')?.[0]
      // Apple answers with a form from its own site, which only SameSite=None lets the cookie join.
      res.writeHead(303, {
        Location: to,
        'Set-Cookie': [
          joinCookie(key, start === 'apple' && secure ? 'None' : 'Lax'),
          app
            ? 'eka=' + app + '; HttpOnly; SameSite=Lax; Path=/; Max-Age=600' + secure
            : 'eka=; HttpOnly; Path=/; Max-Age=0' + secure,
        ],
      })
      return res.end()
    }
    if (!post && action === 'oauth-app') {
      limit(ip + 'oauth', 40)
      const code = url.searchParams.get('kod') || ''
      const h = handoffs.get(code)
      handoffs.delete(code)
      const ok = h && h.expires > Date.now() && h.app === url.searchParams.get('app')
      res.writeHead(303, {
        Location: '/uygulama#' + (ok ? h.place : 'login/hata'),
        ...(ok && { 'Set-Cookie': h.cookies }),
      })
      return res.end()
    }
    if (post && action === 'join') {
      limit(ip + 'login', 40)
      const who = waiting(joinKey)
      check(who, 'Giriş süresi doldu. Tekrar dene.', 410)
      const existing = real.one('SELECT * FROM users WHERE email=?', who.email)
      let id = existing?.id
      if (existing) {
        // E-mail addresses typed at registration are not verified, so a matching address alone
        // does not prove that both accounts belong to the same person.
        limit('account:' + who.email, 10)
        check(
          (await verify(b.password, existing.password)) && existing.enabled,
          'Şifre yanlış ya da hesap kapalı.',
          401,
        )
      } else {
        check(b.consent === true, 'Gizlilik metnini onaylayın.', 400)
        id = real.create(b.name, who.email, '', pick(b.role, ['user', 'vol', 'org']))
      }
      real.run('INSERT OR IGNORE INTO identities VALUES(?,?,?)', who.name, who.subject, id)
      drop(joinKey)
      clear()
      res.setHeader('Set-Cookie', [open(id), 'ekj=; HttpOnly; Path=/; Max-Age=0' + secure])
      return send({})
    }
    if (post && action === 'demo' && demoEnabled) {
      check(!u || demo, 'Önce hesabından çıkış yap.', 409)
      check(demos.size < 40, 'Deneme alanı dolu.', 429)
      limit(ip + 'demo', 20)
      clear()
      const key = token()
      demos.set(digest(key), { s: createDemo(), uid: 1, expires: expiry() })
      issue(key)
      return send({})
    }
    if (post && action === 'logout') {
      clear()
      return send({})
    }
    if (post && ['login', 'register'].includes(action)) {
      limit(ip + 'login', 40)
      const email = str(b.email, 5, 180).toLowerCase()
      // The sign-in field takes either an e-mail address or a phone number.
      limit('account:' + email, 10)
      const byPhone = action === 'login' && !email.includes('@')
      check(byPhone || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email), 'E-posta geçersiz.', 400)
      let id
      if (action === 'register') {
        check(b.consent === true, 'Gizlilik metnini onaylayın.', 400)
        const pass = await password(b.password)
        check(
          !real.one('SELECT id FROM users WHERE email=?', email),
          'Bu e-posta kayıtlı. Giriş yapabilirsin.',
          409,
        )
        const phone = b.phone ? phoneNumber(b.phone) : null
        check(
          !phone || !real.one('SELECT id FROM users WHERE phone=?', phone),
          'Bu telefon numarası kayıtlı. Giriş yapabilirsin.',
          409,
        )
        id = real.create(b.name, email, pass, pick(b.role, ['user', 'vol', 'org']), phone)
      } else {
        const existing = byPhone
          ? real.one('SELECT * FROM users WHERE phone=?', phoneNumber(email))
          : real.one('SELECT * FROM users WHERE email=?', email)
        const valid = await verify(b.password, existing?.password)
        if (!valid || !existing?.enabled) {
          real.run('INSERT INTO audit(action,created) VALUES(?,?)', 'Başarısız giriş', Date.now())
          check(false, 'Giriş bilgileri geçersiz ya da hesap kapalı.', 401)
        }
        id = existing.id
      }
      clear()
      const key = token()
      real.run('INSERT INTO sessions VALUES(?,?,?)', digest(key), id, expiry())
      issue(key)
      return send({})
    }
    if (!post && action === 'state') {
      const who = waiting(joinKey)
      const joining = who && {
        provider: who.name,
        name: who.person,
        email: who.email,
        exists: !!real.one('SELECT 1 FROM users WHERE email=?', who.email),
      }
      const providers = offered()
      if (!u?.enabled)
        return send({
          me: null,
          demoEnabled,
          preview: demoEnabled && !cookie && !joining,
          providers,
          joining,
        })
      const data = s.state(u)
      const incoming = data.requests
        .filter((r) => r.state === 'active')
        .map((r) => ({
          id: r.id,
          peer: r.peer,
          last: calls
            .get((demo ? hash : 'r') + ':' + r.id)
            ?.list.findLast((x) => x.kind !== 'caption'),
        }))
        .find(
          ({ last }) =>
            last?.kind === 'offer' && last.uid !== uid && last.seq > Date.now() - ringing,
        )
      return send({
        ...data,
        call: incoming ? { id: incoming.id, peer: incoming.peer, seq: incoming.last.seq } : null,
        pushKey: demo ? null : push.publicKey,
        demo: !!demo,
        demoEnabled,
        providers,
        joining,
        ice: demo ? [] : await ice(),
        ai: !!process.env.OLLAMA_MODEL,
        tid: guides(),
      })
    }
    check(u?.enabled, 'Oturum açman gerekiyor.', 401)
    if (!post && action === 'chat') {
      const id = Number(url.searchParams.get('id'))
      const signalsOnly = url.searchParams.get('signals') === '1'
      if (signalsOnly) s.checkChat(u, id)
      const messages = signalsOnly ? undefined : s.chat(u, id)
      const signals =
        calls
          .get((demo ? hash : 'r') + ':' + id)
          ?.list.filter((x) => x.uid !== uid && x.seq > Number(url.searchParams.get('after'))) || []
      return send({ messages, signals })
    }
    if (!post && action === 'clip') {
      const { type, data } = s.clip(u, Number(url.searchParams.get('id')))
      return media(req, res, data, type)
    }
    if (!post && action === 'photo') {
      const data = s.photo(u, Number(url.searchParams.get('id')))
      res.writeHead(200, {
        'Content-Type': 'image/jpeg',
        'Content-Length': data.length,
        // The address carries the photo's version, so a new photo is fetched at once.
        'Cache-Control': 'private, max-age=600',
      })
      return res.end(data)
    }
    if (!post && action === 'proof') {
      check(u.role === 'admin')
      const pdf = s.open(s.user(Number(url.searchParams.get('id')))?.proof)
      check(pdf, 'Belge bulunamadı.', 404)
      res.writeHead(200, {
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'attachment; filename="basvuru.pdf"',
      })
      return res.end(Buffer.from(pdf.split(',')[1], 'base64'))
    }
    check(post)
    if (action === 'signal' && b.kind === 'caption') limit(hash + ':captions', 360)
    else limit(hash, 180)
    if (upload) {
      check(Number(url.searchParams.get('actor')) === uid, 'Hesap değişti. Sayfayı yenileyin.', 409)
      limit(hash + 'clip', 10)
      const rid = Number(url.searchParams.get('id'))
      s.canSend(u, rid)
      const type = req.headers['content-type'],
        [at, magic] = clipTypes[type]
      const data = await bytes(req, CLIP)
      check(
        data.subarray(at, at + 4).toString('hex') === magic,
        'Video biçimi desteklenmiyor.',
        400,
      )
      return send(s.addClip(u, rid, type, data, demo ? 5 : 50))
    }
    check(b.actor === uid, 'Hesap değişti. Sayfayı yenileyin.', 409)
    if (action === 'push' || action === 'unpush') {
      check(!demo, 'Demo hesabında uygulama dışı bildirim kullanılamaz.', 400)
      if (action === 'unpush') {
        real.run('DELETE FROM pushes WHERE endpoint=? AND uid=?', str(b.endpoint, 1, 1000), uid)
        return send({})
      }
      const sub = subscription(b)
      real.run(
        'INSERT OR REPLACE INTO pushes(endpoint,uid,session,p256dh,auth) VALUES(?,?,?,?,?)',
        sub.endpoint,
        uid,
        hash,
        sub.p256dh,
        sub.auth,
      )
      // Keep the ten most recent devices.
      real.run(
        'DELETE FROM pushes WHERE uid=? AND rowid NOT IN (SELECT rowid FROM pushes WHERE uid=? ORDER BY rowid DESC LIMIT 10)',
        uid,
        uid,
      )
      return send({})
    }
    if (action === 'switch' && demo) {
      const next = pick(b.id, [1, 2, 3, 4])
      check(s.user(next)?.enabled, 'Bu demo hesabı askıda.', 403)
      demo.uid = next
      return send({})
    }
    if (action === 'signal') {
      const r = s.one(
        "SELECT * FROM requests WHERE id=? AND state='active' AND (owner=? OR vol=?)",
        b.id,
        uid,
        uid,
      )
      check(r)
      const k = (demo ? hash : 'r') + ':' + b.id
      const box = calls.get(k) || { list: [] }
      const kind = pick(b.kind, ['offer', 'answer', 'hang', 'caption'])
      if (kind === 'offer') {
        box.list = []
        s.notify(
          r.owner === uid ? r.vol : r.owner,
          b.id,
          'Görüntülü görüşme davetin var. Mesajları aç.',
        )
      }
      if (kind === 'hang') box.list = []
      if (kind === 'caption') {
        // Keep the offer/answer even when one participant sends frequent partial results.
        box.list = box.list.filter((x) => x.uid !== uid || x.kind !== 'caption')
      }
      box.time = Math.max(Date.now(), (box.time || 0) + 1)
      box.list.push({ uid, kind, signal: str(b.signal, 1, kind === 'caption' ? 500 : 65000), seq: box.time })
      box.list = box.list.slice(-25)
      calls.set(k, box)
      return send({})
    }
    if (action === 'assist') {
      check(process.env.OLLAMA_MODEL && b.consent)
      limit(hash + 'ai', 8)
      const text = str(b.text, 1, 2000)
      const purpose = pick(b.purpose, ['simplify', 'guide'])
      const instruction =
        purpose === 'simplify'
          ? 'Metni basit Türkçeyle yeniden yaz, anlamı değiştirme.'
          : 'Engelsiz Köprü uygulamasını Türkçe kısaca anlat. Menü: Ana Sayfa, Taleplerim, Mesajlar, Profil. Ana sayfadan Destek İste, Destek Planla, Görüntülü Destek ve İletişim Kartları açılır. Gönüllü kabulünden sonra kullanıcı onaylar, sonra mesajlaşılır. Tıbbi veya hukuki tavsiye verme.'
      const result = await fetch('http://127.0.0.1:11434/api/generate', {
        method: 'POST',
        body: JSON.stringify({
          model: process.env.OLLAMA_MODEL,
          system: instruction,
          prompt: text,
          stream: false,
        }),
        signal: AbortSignal.timeout(45000),
      }).catch(() => null)
      check(result?.ok, 'Yerel dil modeline ulaşılamadı.', 503)
      return send({ text: (await result.json()).response })
    }
    if (action === 'delete')
      check(
        !demo &&
          (u.password
            ? await verify(b.password, u.password)
            : String(b.email).trim().toLowerCase() === u.email),
        (u.password ? 'Parola' : 'E-posta adresi') + ' geçersiz veya deneme hesabı.',
        400,
      )
    const result = s.act(u, action, b)
    if (action === 'delete') clear()
    return send(result)
  } catch (e) {
    if (!e.codeHTTP) console.error(e.code || e.name)
    send(
      { error: e.codeHTTP ? e.message : 'İşlem tamamlanamadı. Tekrar deneyin.' },
      e.codeHTTP || 500,
    )
  }
}).listen(port, process.env.HOST || '127.0.0.1', () =>
  console.log('Engelsiz Köprü · ' + (base || 'http://127.0.0.1:' + port)),
)
// Hosting services stop the old copy this way before starting a new one.
process.on('SIGTERM', () => {
  real.db.close()
  process.exit(0)
})
