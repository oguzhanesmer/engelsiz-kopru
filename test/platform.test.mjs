import { test } from 'node:test'
import assert from 'node:assert/strict'
import { store } from '../server/store.mjs'
import { categories, areas } from '../common.js'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { randomBytes } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
const area = Object.keys(areas)[0],
  point = areas[area]
const request = {
  mode: 'physical',
  area,
  point,
  place: 'Özel buluşma noktası',
  category: categories[5],
  duration: 30,
  note: 'Özel açıklama',
  consent: true,
}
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
function fixture() {
  const s = store()
  for (const role of ['user', 'vol', 'vol', 'admin', 'org'])
    s.create('Test kullanıcı', role + Math.random() + '@example.invalid', '', role)
  const act = (id, key, body = {}) => s.act(s.user(id), key, body)
  const state = (id) => s.state(s.user(id))
  act(2, 'profile', volunteer)
  return { s, act, state }
}
const jpeg = 'data:image/jpeg;base64,' + Buffer.from('ffd8ffe000104a464946', 'hex').toString('base64')
test('Profil fotoğrafı · kimler görür, engelleme, kaldırma ve hesap silme', () => {
  const { s, act, state } = fixture()
  const sees = (viewer, id) => {
    try {
      return s.photo(s.user(viewer), id).length > 0
    } catch {
      return false
    }
  }
  for (const data of ['data:image/svg+xml;base64,PHN2Zz4=', 'data:image/jpeg;base64,PHN2Zz4=', jpeg + 'A'.repeat(200000), undefined])
    assert.throws(() => act(1, 'photo', { data }))
  act(1, 'photo', { data: jpeg })
  act(2, 'photo', { data: jpeg })
  assert.ok(state(1).me.photo)
  assert.ok(!Buffer.from(s.one('SELECT data FROM photos WHERE uid=1').data).includes('JFIF'))
  assert.deepEqual([sees(1, 1), sees(2, 1), sees(3, 1), sees(4, 1)], [true, false, false, true])
  const { id } = act(1, 'create', request)
  assert.equal(sees(2, 1), false)
  act(2, 'accept', { id })
  // The owner decides with the volunteer's photo in view; the volunteer waits for the approval.
  assert.deepEqual([sees(1, 2), sees(2, 1)], [true, false])
  assert.ok(state(1).requests[0].peer.photo)
  act(1, 'approve', { id })
  assert.deepEqual([sees(2, 1), sees(3, 1)], [true, false])
  assert.ok(state(2).requests[0].peer.photo)
  act(1, 'block', { id })
  assert.deepEqual([sees(1, 2), sees(2, 1)], [false, false])
  assert.equal(state(2).requests[0].peer.photo, 0)
  assert.throws(() => act(1, 'review', { id: 2, kind: 'photo' }))
  act(4, 'review', { id: 2, kind: 'photo' })
  assert.equal(state(2).me.photo, 0)
  act(1, 'photo', { data: null })
  assert.equal(state(1).me.photo, 0)
  act(1, 'photo', { data: jpeg })
  act(1, 'delete')
  assert.equal(s.one('SELECT COUNT(*) n FROM photos').n, 0)
  s.db.close()
})
test('Talep doğrulama, mesafe, müsaitlik, kategori ve uzaktan destek', () => {
  const { s, act, state } = fixture()
  assert.throws(() => act(2, 'create', request))
  assert.throws(() => act(1, 'create', { ...request, consent: false }))
  assert.throws(() => act(1, 'create', { ...request, planned: true, start: Date.now() - 1 }))
  const { id } = act(1, 'create', { ...request, planned: true, start: Date.now() + 86400000 })
  assert.equal(state(2).nearby.length, 1)
  assert.equal(state(2).alerts.length, 1)
  act(2, 'profile', { ...volunteer, available: false })
  assert.equal(state(2).nearby.length, 0)
  act(2, 'profile', { ...volunteer, categories: [categories[9]] })
  assert.equal(state(2).nearby.length, 0)
  act(2, 'profile', { ...volunteer, point: [39, 32] })
  assert.equal(state(2).nearby.length, 0)
  act(1, 'adjust', { id, kind: 'video' })
  assert.equal(state(2).nearby.length, 1)
  assert.equal(state(1).requests[0].point, null)
  s.db.close()
})
test('Hassas talepler için kimlik ve yeterlilik denetimi', () => {
  const { act, state, s } = fixture()
  act(1, 'create', { ...request, category: categories[1] })
  assert.equal(state(2).nearby.length, 0)
  assert.throws(() => act(2, 'review', { id: 2, kind: 'verified' }))
  act(2, 'proof', { data: 'data:application/pdf;base64,JVBERi0xLjQK' })
  assert.throws(() => act(4, 'review', { id: 2, kind: 'verified' }))
  act(4, 'review', { id: 2, kind: 'verified', identity: true, qualification: true })
  assert.equal(state(2).nearby.length, 1)
  assert.equal(s.user(2).proof, null)
  act(2, 'profile', { ...volunteer, level: 1 })
  assert.equal(state(2).nearby.length, 0)
  assert.equal(state(2).me.verified, false)
  s.db.close()
})
test('Özel alanlar, reddetme, yeniden arama, engel ve şikâyet', () => {
  const { act, state, s } = fixture()
  act(3, 'profile', volunteer)
  const { id } = act(1, 'create', request)
  const view = state(2).nearby[0]
  for (const key of ['area', 'point', 'note', 'place', 'peer', 'owner'])
    assert.equal(view[key], undefined)
  act(2, 'accept', { id })
  assert.throws(() => act(3, 'accept', { id }))
  assert.throws(() => act(2, 'send', { id, text: 'Merhaba' }))
  assert.equal(state(2).requests[0].peer, undefined)
  act(1, 'reject', { id })
  assert.throws(() => act(2, 'accept', { id }))
  act(3, 'accept', { id })
  act(1, 'approve', { id })
  act(1, 'report', { id, text: 'Test şikâyeti' })
  assert.equal(state(4).reports[0].reason, 'Test şikâyeti')
  act(1, 'block', { id })
  assert.throws(() => act(3, 'send', { id, text: 'Mesaj' }))
  act(1, 'create', request)
  assert.equal(state(3).nearby.length, 0)
  act(1, 'unblock', { id: 3 })
  assert.equal(state(3).nearby.length, 1)
  s.db.close()
})

test('Bekleyen başvuru iptal edilirse kullanıcı adı gönüllüye açılmaz', () => {
  const { act, state, s } = fixture()
  const { id } = act(1, 'create', request)
  act(2, 'accept', { id })
  act(1, 'cancel', { id })
  assert.equal(state(2).requests[0].peer, undefined)
  assert.throws(() => s.chat(s.user(2), id))
  s.db.close()
})
test('Yaklaşan planlı destek iki tarafa yalnızca birer kez hatırlatılır', () => {
  const { act, state, s } = fixture()
  const { id } = act(1, 'create', { ...request, planned: true, start: Date.now() + 15 * 60000 })
  act(2, 'accept', { id })
  act(1, 'approve', { id })
  s.remind()
  s.remind()
  for (const uid of [1, 2])
    assert.equal(state(uid).alerts.filter((a) => a.title.includes('30 dakika')).length, 1)
  s.db.close()
})
test('Kurum yetkisi ve topluluk üyeleri', () => {
  const { act, state, s } = fixture()
  const program = { title: 'Gönüllü programı', info: 'Test etkinliği' }
  assert.throws(() => act(5, 'program', program))
  act(5, 'proof', { data: 'data:application/pdf;base64,JVBERi0xLjQK' })
  act(4, 'review', { id: 5, kind: 'verified', identity: true, qualification: true })
  act(5, 'program', program)
  act(2, 'join', { id: 1 })
  assert.throws(() => act(2, 'member', { id: 1, target: 2, kind: 'approve' }))
  act(5, 'member', { id: 1, target: 2, kind: 'approve' })
  assert.equal(state(2).programs[0].members[0].accepted, 1)
  assert.equal(state(3).programs[0].members.length, 0)
  s.db.close()
})
test('Gönüllü vazgeçince talep önceki mesajlar gizli kalarak aramaya döner', () => {
  const { act, state, s } = fixture()
  act(3, 'profile', volunteer)
  const { id } = act(1, 'create', { ...request, planned: true, start: Date.now() + 86400000 })
  act(2, 'accept', { id })
  act(1, 'approve', { id })
  act(1, 'send', { id, text: 'Özel mesaj' })
  act(2, 'cancel', { id })
  const [next, old] = state(1).requests
  assert.equal(old.state, 'cancel')
  assert.equal(next.state, 'search')
  assert.equal(next.start, old.start)
  assert.equal(next.place, request.place)
  assert.deepEqual(next.point, point)
  assert.equal(state(2).nearby.length, 0)
  assert.equal(state(3).nearby[0].id, next.id)
  act(3, 'accept', { id: next.id })
  act(1, 'approve', { id: next.id })
  assert.equal(s.chat(s.user(3), next.id).length, 0)
  assert.throws(() => s.chat(s.user(3), id))
  act(1, 'report', { id, text: 'Gelmedi ve iptal etti' })
  assert.equal(state(4).reports[0].target, 2)
  act(1, 'cancel', { id: next.id })
  assert.equal(state(1).requests.filter((r) => r.state === 'search').length, 0)
  s.db.close()
})
test('Süresi dolan talepler kapanır, onaylanmayan kabul aramaya döner', () => {
  const { act, state, s } = fixture()
  const { id } = act(1, 'create', request)
  act(2, 'accept', { id })
  s.sweep()
  assert.equal(state(1).requests[0].state, 'pending')
  s.run('UPDATE requests SET accepted=accepted-31*60000')
  s.sweep()
  assert.equal(state(1).requests[0].state, 'search')
  assert.equal(state(2).nearby.length, 1)
  s.run('UPDATE requests SET start=start-7200001,created=created-7200001')
  assert.equal(state(2).nearby.length, 0)
  assert.throws(() => act(2, 'accept', { id }))
  s.sweep()
  assert.equal(state(1).requests[0].state, 'cancel')
  assert.equal(state(1).requests[0].expired, true)
  const planned = act(1, 'create', { ...request, planned: true, start: Date.now() + 86400000 })
  act(2, 'accept', planned)
  s.run('UPDATE requests SET start=start-2*86400000,created=created-3*86400000 WHERE id=?', planned.id)
  s.sweep()
  assert.equal(state(1).requests[0].expired, true)
  s.db.close()
})
test('Destek randevudan önce veya tek tarafın bildirimiyle tamamlanamaz', () => {
  const { act, state, s } = fixture()
  const { id } = act(1, 'create', { ...request, planned: true, start: Date.now() + 3600000 })
  act(2, 'accept', { id })
  act(1, 'approve', { id })
  assert.throws(() => act(2, 'done', { id }), /randevu saatinden önce/)
  s.run('UPDATE requests SET start=?', Date.now() - 1000)
  act(2, 'done', { id })
  act(2, 'done', { id })
  assert.equal(state(2).me.count, 0)
  assert.equal(state(1).requests[0].finish, 'theirs')
  assert.equal(state(2).requests[0].finish, 'mine')
  act(1, 'undone', { id })
  assert.equal(state(1).requests[0].finish, undefined)
  act(1, 'done', { id })
  assert.equal(state(1).requests[0].state, 'active')
  act(2, 'done', { id })
  assert.equal(state(1).requests[0].state, 'done')
  assert.equal(state(2).me.count, 1)
  s.db.close()
})
test('Yanıtlanmayan tamamlama bildirimi en az 24 saat sonra kesinleşir', (t) => {
  const { act, state, s } = fixture()
  const { id } = act(1, 'create', request)
  act(2, 'accept', { id })
  act(1, 'approve', { id })
  const real = Date.now
  let shift = 0
  t.mock.method(Date, 'now', () => real() + shift)
  const hours = (n) => {
    shift = n * 3600000
    s.sweep()
    return state(1).requests[0].state
  }
  // Nobody reported completion, so nothing is assumed.
  assert.equal(hours(72), 'active')
  act(2, 'done', { id })
  assert.equal(hours(95), 'active')
  act(1, 'undone', { id })
  assert.equal(hours(120), 'active')
  act(2, 'done', { id })
  assert.equal(hours(143), 'active')
  assert.equal(hours(145), 'done')
  assert.equal(state(2).me.count, 1)
  for (const uid of [1, 2]) assert.match(state(uid).alerts[0].title, /tamamlandı sayıldı/)
  s.db.close()
})
test('Belgesi reddedilen gönüllü yalnızca hassas talepleri göremez', () => {
  const { act, state, s } = fixture()
  s.run("UPDATE users SET status='rejected' WHERE id=2")
  act(1, 'create', { ...request, category: categories[0] })
  assert.equal(state(2).nearby.length, 0)
  act(1, 'create', request)
  assert.equal(state(2).nearby.length, 1)
  s.db.close()
})
test('Arama ölçütü değişince aynı gönüllüye yeniden bildirim gitmez', () => {
  const { act, state, s } = fixture()
  const { id } = act(1, 'create', request)
  const invited = () => state(2).alerts.filter((a) => a.rid === id).length
  assert.equal(invited(), 1)
  act(1, 'adjust', { id, kind: 'wide' })
  act(1, 'adjust', { id, kind: 'plan', start: Date.now() + 86400000 })
  act(1, 'adjust', { id, kind: 'video' })
  assert.equal(invited(), 1)
  s.db.close()
})
test('Silinen gönüllünün şikâyetleri ve destek verdiği kişinin kayıtları korunur', () => {
  const { act, state, s } = fixture()
  const first = act(1, 'create', request)
  act(2, 'accept', first)
  act(1, 'approve', first)
  act(2, 'send', { ...first, text: 'Merhaba' })
  act(1, 'report', { ...first, text: 'Test şikâyeti' })
  act(1, 'done', first)
  act(2, 'done', first)
  const second = act(1, 'create', request)
  act(2, 'accept', second)
  act(1, 'approve', second)
  const { email } = s.user(2)
  act(2, 'delete')
  const rows = state(1).requests
  assert.deepEqual(
    rows.map((r) => r.state),
    ['search', 'cancel', 'done'],
  )
  assert.equal(rows[2].peer, null)
  assert.equal(s.all('SELECT * FROM messages').length, 0)
  const id = s.create('Yeni Ad', email, '', 'vol')
  const admin = state(4)
  assert.equal(admin.reports[0].reason, 'Test şikâyeti')
  assert.equal(admin.reports[0].targetDeleted, true)
  const account = admin.users.find((x) => x.id === id)
  assert.deepEqual(account.previous, [2])
  assert.equal(account.reports, 1)
  assert.ok(!JSON.stringify(s.all('SELECT * FROM departed')).includes(email))
  act(1, 'delete')
  assert.equal(state(4).reports.length, 1)
  s.db.close()
})
test('Önceki sürümün veritabanı kayıt kaybetmeden güncellenir', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ek-migrate-'))
  const old = new DatabaseSync(join(dir, 'kopru.sqlite'))
  old.exec(`CREATE TABLE users (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL,
 password TEXT NOT NULL, role TEXT, joined INTEGER NOT NULL, enabled INTEGER DEFAULT 1, status TEXT DEFAULT 'none',
 available INTEGER DEFAULT 0, level INTEGER DEFAULT 1, radius INTEGER DEFAULT 10, mode TEXT DEFAULT 'both',
 categories TEXT DEFAULT '[]', area TEXT DEFAULT '', point TEXT, proof TEXT, bio TEXT DEFAULT '');
CREATE TABLE requests (id INTEGER PRIMARY KEY AUTOINCREMENT, owner INTEGER REFERENCES users ON DELETE CASCADE,
 vol INTEGER REFERENCES users ON DELETE SET NULL, category TEXT NOT NULL, mode TEXT NOT NULL, place TEXT, area TEXT,
 point TEXT, note TEXT, priority INTEGER, start INTEGER, duration INTEGER, created INTEGER, radius INTEGER DEFAULT 10,
 shared INTEGER DEFAULT 0, state TEXT DEFAULT 'search', matched INTEGER, ended INTEGER);
CREATE TABLE reports (id INTEGER PRIMARY KEY, uid INTEGER REFERENCES users ON DELETE CASCADE,
 target INTEGER REFERENCES users ON DELETE CASCADE, reason TEXT, created INTEGER, resolved INTEGER DEFAULT 0);
INSERT INTO users(name,email,password,role,joined) VALUES('Bir','1@example.invalid','','user',1),('İki','2@example.invalid','','vol',1);
INSERT INTO requests(owner,vol,category,mode,start,duration,created,state) VALUES(1,2,'Eğitim','video',1,30,1,'pending');
INSERT INTO reports(uid,target,created) VALUES(1,2,5);`)
  old.close()
  for (let i = 0; i < 2; i++) {
    const s = store(dir)
    assert.ok(s.one('SELECT accepted FROM requests').accepted)
    assert.equal(s.one('SELECT created FROM reports').created, 5)
    if (i) {
      s.run('DELETE FROM users')
      assert.equal(s.all('SELECT * FROM reports').length, 1)
    }
    s.db.close()
  }
})
test(
  'HTTP · bağımsız oturumlar, yarış, mesajlar, silme ve kalıcılık',
  { timeout: 24000 },
  async (t) => {
    const port = 22000 + Math.floor(Math.random() * 25000),
      base = 'http://127.0.0.1:' + port
    const dir = mkdtempSync(join(tmpdir(), 'ek-check-'))
    const child = spawn(process.execPath, ['server/index.mjs'], {
      env: {
        ...process.env,
        PORT: String(port),
        DATA_DIR: dir,
        PUBLIC_ORIGIN: '',
        ADMIN_EMAIL: '',
        ADMIN_PASSWORD: '',
        DEMO: 'on',
      },
      stdio: ['ignore', 'pipe', 'inherit'],
    })
    t.after(() => {
      if (!child.killed) child.kill()
    })
    await once(child.stdout, 'data')
    function client() {
      let cookie = '',
        uid
      return async (action, data, expected = 200) => {
        const res = await fetch(base + '/api/' + action, {
          headers: { Origin: base, 'Content-Type': 'application/json', Cookie: cookie },
          ...(data && { method: 'POST', body: JSON.stringify({ ...data, actor: uid }) }),
        })
        if (res.headers.has('set-cookie')) cookie = res.headers.get('set-cookie').split(';')[0]
        const json = await res.json()
        assert.equal(res.status, expected, action + ' ' + (json.error || ''))
        if (json.me) uid = json.me.id
        return json
      }
    }
    const pass = randomBytes(18).toString('hex')
    const demo = client(),
      owner = client(),
      v = client(),
      w = client(),
      visitor = client()
    await demo('demo', {})
    assert.equal((await demo('state')).requests.length, 1)
    await visitor(
      'register',
      {
        email: 'admin@example.invalid',
        role: 'admin',
        name: 'Admin',
        password: pass,
        consent: true,
      },
      400,
    )
    for (const [i, c] of [owner, v, w].entries()) {
      await c('register', {
        phone: '0532 000 00 0' + i,
        email: i + '@example.invalid',
        password: pass,
        consent: true,
        role: i ? 'vol' : 'user',
        name: 'Deneme Kullanıcı',
      })
      const data = await c('state')
      assert.equal(data.requests.length, 0)
      if (i) await c('profile', volunteer)
    }
    const phoneUser = client()
    await phoneUser('login', { email: '+90 (532) 000-00-01', password: pass })
    assert.equal((await phoneUser('state')).me.phone, '+905320000001')
    await phoneUser('login', { email: '532 999 99 99', password: pass }, 401)
    await phoneUser('login', { email: '12345', password: pass }, 400)
    await visitor(
      'register',
      {
        phone: '+905320000001',
        email: 'ayni@example.invalid',
        role: 'user',
        name: 'Aynı Numara',
        password: pass,
        consent: true,
      },
      409,
    )
    await owner('photo', { data: jpeg })
    const me = (await owner('state')).me
    assert.ok(me.photo)
    await v('photo?id=' + me.id, undefined, 403)
    await visitor('photo?id=' + me.id, undefined, 401)
    await owner('photo', { data: 'data:image/jpeg;base64,/9j/' + 'A'.repeat(230000) }, 413)
    const { id } = await owner('create', request)
    await visitor('chat?id=' + id, undefined, 401)
    const accepted = await Promise.allSettled([v('accept', { id }), w('accept', { id })])
    assert.equal(accepted.filter((x) => x.status === 'fulfilled').length, 1)
    assert.match(accepted.find((x) => x.status === 'rejected').reason.message, /artık uygun değil/)
    const [chosen, other] = accepted[0].status === 'fulfilled' ? [v, w] : [w, v]
    await owner('approve', { id })
    assert.equal((await chosen('state')).requests[0].point, undefined)
    await owner('share', { id, consent: true })
    assert.deepEqual((await chosen('state')).requests[0].point, point)
    await owner('share', { id, consent: false })
    assert.equal((await chosen('state')).requests[0].point, undefined)
    await other('chat?id=' + id, undefined, 403)
    await other('signal', { id, kind: 'offer', signal: 'özel' }, 403)
    await owner('send', { id, text: 'Yoldayım.' })
    const m = (await chosen('chat?id=' + id)).messages[0]
    assert.equal(m.content, 'Yoldayım.')
    await chosen('read', { id, last: m.id })
    assert.equal((await owner('chat?id=' + id)).messages[0].seen, 1)
    await owner('signal', { id, kind: 'offer', signal: 'teklif' })
    assert.equal((await chosen('chat?id=' + id)).signals[0].signal, 'teklif')
    await chosen('done', { id })
    assert.equal((await owner('state')).requests[0].state, 'active')
    await owner('done', { id })
    await chosen('send', { id, text: 'Bitti' }, 403)
    await owner('logout', {})
    await owner('login', { email: '0@example.invalid', password: pass })
    assert.equal((await owner('state')).requests[0].state, 'done')
    const persisted = store(dir)
    assert.ok(!persisted.one('SELECT content FROM messages').content.includes('Yoldayım.'))
    assert.equal(persisted.chat(persisted.user(1), id)[0].content, 'Yoldayım.')
    persisted.db.close()
    await owner('delete', { password: pass })
    assert.equal((await chosen('state')).requests.length, 0)
    assert.equal((await owner('state')).me, null)
    child.kill()
  },
)
test('Hosting · alan adı, kalıcı disk, bağlantı sunucusu ve ziyaretçi sınırı', { timeout: 24000 }, async (t) => {
  const port = 22000 + Math.floor(Math.random() * 25000),
    origin = 'https://kopru.example.invalid',
    dir = mkdtempSync(join(tmpdir(), 'ek-host-')),
    pass = randomBytes(18).toString('hex')
  const child = spawn(process.execPath, ['server/index.mjs'], {
    env: {
      ...process.env,
      PORT: String(port),
      DATA_DIR: '',
      PUBLIC_ORIGIN: '',
      RAILWAY_PUBLIC_DOMAIN: 'kopru.example.invalid',
      RAILWAY_VOLUME_MOUNT_PATH: dir,
      ADMIN_EMAIL: 'yonetici@example.invalid',
      ADMIN_PASSWORD: pass,
      ICE_SERVERS: '',
      TURN_KEY_ID: '',
    },
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  t.after(() => child.kill())
  await once(child.stdout, 'data')
  const call = (action, data, from, cookie = '', site = origin) =>
    fetch('http://127.0.0.1:' + port + '/api/' + action, {
      headers: {
        Origin: site,
        'Content-Type': 'application/json',
        Cookie: cookie,
        'X-Forwarded-For': 'sahte, ' + from,
      },
      ...(data && { method: 'POST', body: JSON.stringify(data) }),
    })
  const login = { email: 'yonetici@example.invalid', password: pass }
  assert.equal((await call('login', login, '1.1.1.1', '', 'https://baska.example')).status, 403)
  const res = await call('login', login, '1.1.1.1')
  assert.equal(res.status, 200)
  assert.match(res.headers.get('set-cookie'), /Secure/)
  const state = await (await call('state', null, '1.1.1.1', res.headers.get('set-cookie').split(';')[0])).json()
  assert.equal(state.me.role, 'admin')
  assert.equal(state.demoEnabled, false)
  assert.match(state.ice[0].urls, /^stun:/)
  assert.ok(new DatabaseSync(join(dir, 'kopru.sqlite'), { readOnly: true }).prepare('SELECT 1 FROM users').get())
  // One visitor reaching the limit must not lock out the others.
  const bad = (n, from) => call('login', { email: 'x' + n + '@example.invalid', password: 'kisa' }, from)
  const codes = []
  for (let n = 0; n < 41; n++) codes.push((await bad(n, '2.2.2.2')).status)
  assert.equal(codes.at(-1), 429)
  assert.equal((await bad(99, '3.3.3.3')).status, 400)
})
