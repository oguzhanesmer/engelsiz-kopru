import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createECDH, createPublicKey, randomBytes, verify } from 'node:crypto'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { store } from '../server/store.mjs'
import { encrypt, pusher, subscription } from '../server/push.mjs'
import { areas, categories } from '../common.js'

const area = Object.keys(areas)[0],
  point = areas[area]
const request = { mode: 'video', category: categories[5], duration: 30, note: '' }
const volunteer = {
  name: 'Deneme Gönüllü',
  area,
  point,
  level: 2,
  radius: 20,
  mode: 'both',
  available: true,
  categories: [],
}
function fixture(onAlert) {
  const s = store(undefined, onAlert)
  for (const role of ['user', 'vol', 'vol', 'admin'])
    s.create('Test kullanıcı', role + Math.random() + '@example.invalid', '', role)
  const act = (id, key, body = {}) => s.act(s.user(id), key, body)
  const state = (id) => s.state(s.user(id))
  act(2, 'profile', volunteer)
  const match = (extra) => {
    const { id } = act(1, 'create', { ...request, ...extra })
    act(2, 'accept', { id })
    act(1, 'approve', { id })
    return id
  }
  return { s, act, state, match }
}

test('Sabitlenen mesaj ortaktır, mesajlar silinemez', () => {
  const { s, act, match } = fixture()
  const id = match()
  const chat = (who) => s.chat(s.user(who), id)
  act(1, 'send', { id, text: 'Merhaba' })
  act(2, 'send', { id, text: 'Kapıdayım' })
  const [a, b] = chat(1).map((m) => ({ id, message: m.id }))
  assert.throws(() => act(3, 'pinMessage', a))
  assert.throws(() => act(1, 'deleteMessage', a))
  act(2, 'pinMessage', a)
  assert.equal(chat(1)[0].pinned, true)
  act(1, 'pinMessage', b)
  act(2, 'unpinMessage', a)
  assert.deepEqual(chat(2).map((m) => m.pinned), [false, true])
  act(2, 'unpinMessage', b)
  assert.ok(chat(1).every((m) => !m.pinned))
  assert.equal(chat(2).length, 2)
  s.db.close()
})

test('Sohbet kişiye özel sabitlenir ve silinir, yeni mesajla geri gelir', () => {
  const { s, act, state, match } = fixture()
  const id = match()
  const view = (who) => state(who).requests.find((r) => r.id === id)
  // A conversation without any message also leaves the list.
  act(2, 'deleteChat', { id })
  assert.equal(view(2).chatDeleted, true)
  assert.equal(view(1).chatDeleted, false)
  act(1, 'send', { id, text: 'Merhaba' })
  assert.equal(view(2).chatDeleted, false)
  act(2, 'send', { id, text: 'Geliyorum' })
  assert.throws(() => act(3, 'pinChat', { id }))
  act(1, 'pinChat', { id })
  assert.equal(view(1).chatPinned, true)
  assert.equal(view(2).chatPinned, false)
  act(1, 'unpinChat', { id })
  assert.equal(view(1).chatPinned, false)
  act(1, 'pinChat', { id })
  assert.equal(view(1).unread, 1)
  act(1, 'deleteChat', { id })
  // Only the person who deleted loses the conversation; deleting also unpins and clears unread.
  assert.deepEqual(s.chat(s.user(1), id), [])
  assert.equal(view(1).chatDeleted, true)
  assert.equal(view(1).chatPinned, false)
  assert.equal(view(1).unread, 0)
  assert.equal(s.chat(s.user(2), id).length, 2)
  assert.equal(view(2).chatDeleted, false)
  const [old] = s.chat(s.user(2), id)
  assert.throws(() => act(1, 'pinMessage', { id, message: old.id }))
  act(2, 'send', { id, text: 'Neredesin?' })
  assert.deepEqual(s.chat(s.user(1), id).map((m) => m.content), ['Neredesin?'])
  assert.equal(view(1).chatDeleted, false)
  assert.equal(view(1).unread, 1)
  assert.equal(s.one('SELECT count(*) n FROM messages').n, 3)
  s.db.close()
})

test('Anlık bildirim şifrelemesi RFC 8291 örneğiyle aynı sonucu verir', () => {
  const body = encrypt(
    'When I grow up, I want to be a watermelon',
    {
      p256dh:
        'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
      auth: 'BTBZMqHH6r4Tts7J_aSIgg',
    },
    Buffer.from('DGv6ra1nlYgDCS1FRnbzlw', 'base64url'),
    Buffer.from('yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw', 'base64url'),
  )
  assert.equal(
    body.toString('base64url'),
    'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN',
  )
})
test('Bildirim imzası geçerli, yalnızca bilinen hizmetlere gider, geçersiz abonelik silinir', async () => {
  const client = createECDH('prime256v1')
  const keys = {
    p256dh: client.generateKeys().toString('base64url'),
    auth: randomBytes(16).toString('base64url'),
  }
  for (const endpoint of [
    'http://127.0.0.1:11434/api',
    'https://localhost/x',
    'https://fcm.googleapis.com.example.com/x',
    'https://fcm.googleapis.com:8443/x',
  ])
    assert.throws(() => subscription({ endpoint, keys }))
  const sub = subscription({ endpoint: 'https://fcm.googleapis.com/fcm/send/deneme', keys })
  let sent,
    status = 201
  const file = join(mkdtempSync(join(tmpdir(), 'ek-push-')), 'vapid.json')
  const request = async (url, options) => ((sent = { url, ...options }), { status })
  const push = pusher(file, 'mailto:test@example.invalid', request)
  assert.equal(await push.send(sub, { title: 'Arama', call: true }), true)
  assert.equal(sent.headers.TTL, '60')
  const [, head, claims, signature, key] = sent.headers.Authorization.match(
    /^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=(.+)$/,
  )
  const raw = Buffer.from(key, 'base64url')
  const publicKey = createPublicKey({
    format: 'jwk',
    key: {
      kty: 'EC',
      crv: 'P-256',
      x: raw.subarray(1, 33).toString('base64url'),
      y: raw.subarray(33).toString('base64url'),
    },
  })
  assert.ok(
    verify(
      'sha256',
      Buffer.from(head + '.' + claims),
      { key: publicKey, dsaEncoding: 'ieee-p1363' },
      Buffer.from(signature, 'base64url'),
    ),
  )
  assert.equal(
    JSON.parse(Buffer.from(claims, 'base64url').toString()).aud,
    'https://fcm.googleapis.com',
  )
  status = 410
  assert.equal(await push.send(sub, { title: 'x' }), false)
  assert.equal(pusher(file, '', request).publicKey, push.publicKey)
})
test('Bildirimler işlem tamamlanınca ve yalnızca karşı tarafa gönderilir', () => {
  const sent = []
  const { act, s, match } = fixture((a) => sent.push(a))
  const id = match()
  assert.deepEqual(
    sent.map((a) => a.uid),
    [2, 1, 2],
  )
  sent.length = 0
  assert.throws(() => act(3, 'send', { id, text: 'Merhaba' }))
  assert.equal(sent.length, 0)
  act(1, 'send', { id, text: 'Gizli içerik' })
  assert.equal(sent.length, 1)
  assert.equal(sent[0].uid, 2)
  assert.ok(!JSON.stringify(sent).includes('Gizli'))
  s.db.close()
})
test('Destek sonrası geri bildirim yalnızca yöneticiye görünür', () => {
  const { act, state, s, match } = fixture()
  const id = match()
  assert.throws(() => act(1, 'feedback', { id, met: 'yes', understood: 'yes' }))
  act(1, 'done', { id })
  act(2, 'done', { id })
  assert.equal(state(1).requests[0].feedback, 'open')
  assert.throws(() => act(1, 'feedback', { id, met: 'yes' }))
  assert.throws(() => act(3, 'feedback', { id, met: 'no' }))
  act(1, 'feedback', { id, met: 'yes', understood: 'partly', note: 'Özel not' })
  assert.equal(state(1).requests[0].feedback, 'sent')
  assert.equal(state(2).requests[0].feedback, 'open')
  assert.ok(!JSON.stringify(state(2)).includes('Özel not'))
  assert.equal(state(2).feedback, undefined)
  assert.equal(state(4).feedback[0].note, 'Özel not')
  assert.equal(state(4).feedback[0].understood, 'partly')
  // Randevudan önce iptal edilen destek için soru sorulmaz.
  const later = match({ planned: true, start: Date.now() + 86400000 })
  act(1, 'cancel', { id: later })
  assert.equal(state(1).requests[0].feedback, undefined)
  // Gönüllü gelmediği için iptal edilen destek bildirilebilir.
  const missed = match()
  act(1, 'cancel', { id: missed })
  act(1, 'feedback', { id: missed, met: 'no' })
  assert.equal(state(4).feedback.find((f) => f.rid === missed).met, 'no')
  s.db.close()
})
test('HTTP · görüntülü mesaj, parçalı video yanıtı ve gelen arama', { timeout: 24000 }, async (t) => {
  const port = 22000 + Math.floor(Math.random() * 25000),
    base = 'http://127.0.0.1:' + port
  const dir = mkdtempSync(join(tmpdir(), 'ek-clip-'))
  const child = spawn(process.execPath, ['server/index.mjs'], {
    env: {
      ...process.env,
      PORT: String(port),
      DATA_DIR: dir,
      PUBLIC_ORIGIN: '',
      ADMIN_EMAIL: '',
      ADMIN_PASSWORD: '',
    },
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  t.after(() => child.kill())
  await once(child.stdout, 'data')
  function client() {
    const c = { cookie: '', uid: 0 }
    c.raw = (path, options = {}) =>
      fetch(base + path, {
        ...options,
        headers: { Origin: base, Cookie: c.cookie, ...options.headers },
      })
    c.api = async (action, data, expected = 200) => {
      const res = await c.raw('/api/' + action, {
        ...(data && { method: 'POST', body: JSON.stringify({ ...data, actor: c.uid }) }),
        headers: { 'Content-Type': 'application/json' },
      })
      if (res.headers.has('set-cookie')) c.cookie = res.headers.get('set-cookie').split(';')[0]
      const json = await res.json()
      assert.equal(res.status, expected, action + ' ' + (json.error || ''))
      if (json.me) c.uid = json.me.id
      return json
    }
    c.clip = (id, body, type = 'video/webm') =>
      c.raw('/api/clip?id=' + id + '&actor=' + c.uid, {
        method: 'POST',
        body,
        headers: { 'Content-Type': type },
      })
    return c
  }
  const owner = client(),
    v = client(),
    other = client()
  for (const [i, c] of [owner, v, other].entries()) {
    await c.api('register', {
      email: i + '@example.invalid',
      password: randomBytes(12).toString('hex'),
      consent: true,
      role: i ? 'vol' : 'user',
      name: 'Deneme Kullanıcı',
    })
    await c.api('state')
  }
  await v.api('profile', volunteer)
  const { id } = await owner.api('create', request)
  const video = Buffer.concat([Buffer.from('1a45dfa3', 'hex'), randomBytes(5000)])
  assert.equal((await owner.clip(id, video)).status, 403)
  await v.api('accept', { id })
  await owner.api('approve', { id })
  assert.equal((await other.clip(id, video)).status, 403)
  assert.equal((await owner.clip(id, randomBytes(500))).status, 400)
  assert.equal((await owner.clip(id, video, 'text/html')).status, 403)
  assert.equal((await owner.clip(id, Buffer.alloc(12 * 1024 * 1024 + 1))).status, 413)
  const sent = await owner.clip(id, video)
  assert.equal(sent.status, 200)
  const key = (await sent.json()).id
  const message = (await v.api('chat?id=' + id)).messages[0]
  assert.equal(message.id, key)
  assert.equal(message.clip, 1)
  const full = await v.raw('/api/clip?id=' + key)
  assert.equal(full.headers.get('content-type'), 'video/webm')
  assert.ok(Buffer.from(await full.arrayBuffer()).equals(video))
  const part = await v.raw('/api/clip?id=' + key, { headers: { Range: 'bytes=10-19' } })
  assert.equal(part.status, 206)
  assert.equal(part.headers.get('content-range'), 'bytes 10-19/5004')
  assert.ok(Buffer.from(await part.arrayBuffer()).equals(video.subarray(10, 20)))
  const tail = await v.raw('/api/clip?id=' + key, { headers: { Range: 'bytes=-4' } })
  assert.ok(Buffer.from(await tail.arrayBuffer()).equals(video.subarray(-4)))
  const beyond = await v.raw('/api/clip?id=' + key, { headers: { Range: 'bytes=9999-' } })
  assert.equal(beyond.status, 416)
  assert.equal((await other.raw('/api/clip?id=' + key)).status, 403)
  const disk = store(dir)
  assert.ok(!Buffer.from(disk.one('SELECT data FROM clips').data).includes(video.subarray(4, 40)))
  disk.db.close()

  await v.api('pinMessage', { id, message: key })
  assert.equal((await owner.api('chat?id=' + id)).messages[0].pinned, true)
  await owner.api('deleteMessage', { id, message: key }, 404)
  await owner.api('deleteChat', { id })
  assert.deepEqual((await owner.api('chat?id=' + id)).messages, [])
  assert.equal((await v.api('chat?id=' + id)).messages.length, 1)
  assert.equal((await v.raw('/api/clip?id=' + key)).status, 200)
  await owner.api('signal', { id, kind: 'offer', signal: 'teklif' })
  for (const signal of ['Şimdi', 'Şimdi yoldayım'])
    await owner.api('signal', { id, kind: 'caption', signal })
  await other.api('chat?id=' + id + '&signals=1', null, 403)
  const updates = await v.api('chat?id=' + id + '&signals=1')
  assert.equal(updates.messages, undefined)
  assert.deepEqual(updates.signals.map((x) => x.signal), ['teklif', 'Şimdi yoldayım'])
  assert.equal((await owner.api('state')).call, null)
  assert.equal((await other.api('state')).call, null)
  const { call } = await v.api('state')
  assert.equal(call.id, id)
  assert.equal(call.peer.name, 'Deneme Kullanıcı')
  await v.api('signal', { id, kind: 'hang', signal: 'end' })
  assert.equal((await v.api('state')).call, null)

  await v.api('push', { endpoint: 'http://127.0.0.1:1/x', keys: {} }, 400)
  assert.equal((await v.api('state')).pushKey.length, 87)
  const manifest = await owner.raw('/app.webmanifest')
  assert.equal(manifest.headers.get('content-type'), 'application/manifest+json')
  for (const icon of (await manifest.json()).icons)
    assert.equal((await owner.raw(icon.src)).status, 200)
})
test('HTTP · dosyalar sıkıştırılır ve değişmeyince yeniden gönderilmez', { timeout: 24000 }, async (t) => {
  const port = 22000 + Math.floor(Math.random() * 25000),
    base = 'http://127.0.0.1:' + port
  const child = spawn(process.execPath, ['server/index.mjs'], {
    env: {
      ...process.env,
      PORT: String(port),
      DATA_DIR: mkdtempSync(join(tmpdir(), 'ek-asset-')),
      PUBLIC_ORIGIN: '',
      ADMIN_EMAIL: '',
      ADMIN_PASSWORD: '',
    },
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  t.after(() => child.kill())
  await once(child.stdout, 'data')
  const get = (path, encoding, headers = {}) =>
    fetch(base + path, { headers: { 'Accept-Encoding': encoding, ...headers } })
  const landing = await (await get('/', 'identity')).text()
  assert.match(landing, /href="\/uygulama"/)
  assert.doesNotMatch(landing, /src="\/app\.js"/)
  for (const path of ['/tanitim.css', '/tanitim.js'])
    assert.equal((await get(path, 'identity')).status, 200)
  for (const path of ['/uygulama', '/gizlilik'])
    assert.match(await (await get(path, 'identity')).text(), /src="\/app\.js"/)
  const manifest = await (await get('/app.webmanifest', 'identity')).json()
  assert.equal(manifest.start_url, '/uygulama')
  const plain = await get('/app.js', 'identity')
  assert.equal(plain.headers.get('content-encoding'), null)
  const source = await plain.text()
  for (const encoding of ['br', 'gzip']) {
    const res = await get('/app.js', encoding)
    assert.equal(res.headers.get('content-encoding'), encoding)
    assert.ok(Number(res.headers.get('content-length')) < source.length / 2)
    assert.equal(await res.text(), source)
    const tag = res.headers.get('etag')
    assert.equal((await get('/app.js', encoding, { 'If-None-Match': tag })).status, 304)
  }
  assert.equal((await get('/app.js', 'br;q=0, gzip')).headers.get('content-encoding'), 'gzip')
  // İlk açılışta inen paket ilçe sınırlarını içermez.
  assert.ok(!source.includes('Tepebaşı, Eskişehir'))
  const chunk = source.match(/chunk-districts-[\w-]+\.js/)[0]
  const districts = await get('/' + chunk, 'br')
  assert.match(districts.headers.get('cache-control'), /immutable/)
  assert.ok((await districts.text()).includes('Tepebaşı, Eskişehir'))
  assert.equal((await get('/istanbul-tid.webp', 'br')).headers.get('content-type'), 'image/webp')
})
