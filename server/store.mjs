import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { categories } from '../common.js'
import { rank } from './match.mjs'
import { check, str, num, pick, coordinates, phoneNumber, vault } from './security.mjs'

const MINUTE = 60000,
  HOUR = 60 * MINUTE
// A "now" request starts when it is created; planned ones start at least a second later.
const immediate = (r) => r.start - r.created < 1000
const searchEnds = (r) => (immediate(r) ? r.created + 2 * HOUR : r.start + r.duration * MINUTE)
// A completion reported by one side stands if the other does not answer within a day.
const confirmEnds = (r) => Math.max(r.start + r.duration * MINUTE, r.finished) + 24 * HOUR
const approvalEnds = (r) => r.accepted + (immediate(r) ? 30 * MINUTE : 24 * HOUR)

// Brings databases created by earlier versions up to the current schema.
function migrate(db) {
  const columns = db.prepare('PRAGMA table_info(requests)').all()
  for (const [name, type] of [
    ['accepted', 'INTEGER'],
    ['finish', 'INTEGER'],
    ['finished', 'INTEGER'],
    ['expired', 'INTEGER DEFAULT 0'],
  ])
    if (!columns.some((c) => c.name === name))
      db.exec('ALTER TABLE requests ADD COLUMN ' + name + ' ' + type)
  if (!db.prepare('PRAGMA table_info(messages)').all().some((c) => c.name === 'clip'))
    db.exec('ALTER TABLE messages ADD COLUMN clip INTEGER DEFAULT 0')
  if (!db.prepare('PRAGMA table_info(chat_marks)').all().some((c) => c.name === 'deleted'))
    db.exec('ALTER TABLE chat_marks ADD COLUMN deleted INTEGER')
  if (!db.prepare('PRAGMA table_info(users)').all().some((c) => c.name === 'phone'))
    db.exec('ALTER TABLE users ADD COLUMN phone TEXT')
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS user_phone ON users(phone)')
  db.prepare("UPDATE requests SET accepted=? WHERE state='pending' AND accepted IS NULL").run(
    Date.now(),
  )
  db.prepare('UPDATE requests SET finished=? WHERE finish IS NOT NULL AND finished IS NULL').run(
    Date.now(),
  )
  if (db.prepare('PRAGMA foreign_key_list(reports)').all().length)
    db.exec(`CREATE TABLE reports_new (
 id INTEGER PRIMARY KEY, uid INTEGER, target INTEGER,
 reason TEXT, created INTEGER, resolved INTEGER DEFAULT 0
);
INSERT INTO reports_new SELECT id,uid,target,reason,created,resolved FROM reports;
DROP TABLE reports;
ALTER TABLE reports_new RENAME TO reports;`)
}

// onAlert receives every alert meant for somebody other than the person acting.
export function store(dir, onAlert = () => {}) {
  const db = new DatabaseSync(dir ? join(dir, 'kopru.sqlite') : ':memory:')
  db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'))
  const { seal, open, sealBytes, openBytes, mark } = vault(dir && join(dir, 'private.key'))
  const one = (sql, ...args) => db.prepare(sql).get(...args)
  const all = (sql, ...args) => db.prepare(sql).all(...args)
  const run = (sql, ...args) => db.prepare(sql).run(...args)
  const user = (id) => one('SELECT * FROM users WHERE id=?', id)
  const now = () => Date.now()
  let outbox = null
  // Alerts leave the process only after the transaction that created them is committed.
  function tx(fn, actor) {
    db.exec('BEGIN IMMEDIATE')
    outbox = []
    try {
      const result = fn()
      db.exec('COMMIT')
      const sent = outbox
      outbox = null
      for (const a of sent) if (a.uid !== actor) onAlert(a)
      return result
    } catch (e) {
      outbox = null
      if (db.isTransaction) db.exec('ROLLBACK')
      throw e
    }
  }
  tx(() => migrate(db))
  function create(name, email, password, role, phone = null) {
    return run(
      'INSERT INTO users(name,email,password,role,joined,status,phone) VALUES(?,?,?,?,?,?,?)',
      str(name, 2, 64),
      email,
      password,
      role,
      now(),
      role === 'org' ? 'review' : 'none',
      phone,
    ).lastInsertRowid
  }
  function notify(uid, rid, title) {
    if (!uid) return
    run('INSERT INTO alerts(uid,rid,title,sent) VALUES(?,?,?,?)', uid, rid, title, now())
    const alert = { uid, rid, title }
    if (outbox) outbox.push(alert)
    else onAlert(alert)
  }
  const blocked = (a, b) =>
    !!one('SELECT 1 FROM blocks WHERE (uid=? AND target=?) OR (uid=? AND target=?)', a, b, b, a)
  function fit(r, v) {
    if (searchEnds(r) <= now()) return null
    const info = rank(r, v, open)
    if (
      !info ||
      blocked(r.owner, v.id) ||
      one('SELECT 1 FROM invites WHERE rid=? AND uid=? AND declined=1', r.id, v.id)
    )
      return null
    if (
      one(
        "SELECT 1 FROM requests WHERE vol=? AND state IN ('pending','active') AND start<? AND start+duration*60000>?",
        v.id,
        r.start + r.duration * 60000,
        r.start,
      )
    )
      return null
    return info
  }
  function candidates(r) {
    return all("SELECT * FROM users WHERE role='vol' AND available=1 AND enabled=1")
      .map((v) => ({ uid: v.id, ...fit(r, v) }))
      .filter((x) => x.score != null)
      .sort((a, b) => b.score - a.score)
  }
  function invite() {
    for (const r of all("SELECT * FROM requests WHERE state='search'")) {
      for (const c of candidates(r).slice(0, 20)) {
        if (run('INSERT OR IGNORE INTO invites(rid,uid) VALUES(?,?)', r.id, c.uid).changes)
          notify(c.uid, r.id, 'Sana uygun bir destek talebi var.')
      }
    }
  }
  const photoVersion = (id) => one('SELECT version FROM photos WHERE uid=?', id)?.version || 0
  // Shown to its owner, to administrators and to whoever sees the person's name in a request.
  function photo(u, id) {
    check(
      u.id === id ||
        u.role === 'admin' ||
        (!blocked(u.id, id) &&
          one(
            'SELECT 1 FROM requests WHERE (owner=? AND vol=?) OR (vol=? AND owner=? AND matched IS NOT NULL)',
            u.id,
            id,
            u.id,
            id,
          )),
    )
    const data = one('SELECT data FROM photos WHERE uid=?', id)?.data
    check(data, 'Fotoğraf bulunamadı.', 404)
    return openBytes(data)
  }
  // viewer is the person the details are shown to. A block hides the photo from both sides.
  function person(id, viewer) {
    const p = id && user(id)
    if (!p) return null
    return {
      id,
      name: p.name,
      level: p.level,
      verified: p.status === 'verified',
      bio: p.bio,
      role: p.role,
      count: one("SELECT COUNT(*) n FROM requests WHERE vol=? AND state='done'", id).n,
      photo: blocked(viewer, id) ? 0 : photoVersion(id),
    }
  }
  // Asked after a match ends, unless it ended before the appointment.
  const reviewable = (r) =>
    ['done', 'cancel'].includes(r.state) && r.matched != null && !r.expired && r.ended >= r.start
  function chatView(rid, uid) {
    const m = chatMark(uid, rid)
    const last = one('SELECT id, sent FROM messages WHERE rid=? AND id>? ORDER BY id DESC LIMIT 1', rid, m.cleared)
    return {
      unread: one('SELECT COUNT(*) n FROM messages WHERE rid=? AND uid<>? AND seen=0 AND id>?', rid, uid, m.cleared).n,
      last: last?.sent,
      chatPinned: m.pinned != null,
      // Deleted and nothing new since, even when it never had a message: the conversation leaves the list.
      chatDeleted: m.deleted != null && !last,
    }
  }
  function requestView(r, u) {
    const own = r.owner === u.id,
      active = r.state === 'active',
      paired = active || r.state === 'done'
    const peer = own ? r.vol : r.owner
    const details = own || paired
    const match = r.state === 'search' && u.role === 'vol' ? fit(r, u) : null
    return {
      id: r.id,
      category: r.category,
      state: r.state,
      mode: r.mode,
      start: r.start,
      duration: r.duration,
      priority: r.priority,
      created: r.created,
      matched: r.matched,
      ended: r.ended,
      expired: !!r.expired,
      ...(reviewable(r) &&
        r.vol && {
          feedback: one('SELECT 1 FROM feedback WHERE rid=? AND uid=?', r.id, u.id)
            ? 'sent'
            : 'open',
        }),
      ...(active && r.finish && { finish: r.finish === u.id ? 'mine' : 'theirs' }),
      ...(match && { range: match.range, minutes: match.minutes }),
      ...(own && r.state === 'search' && { radius: r.radius, candidates: candidates(r).length }),
      ...(details && {
        area: r.area,
        place: open(r.place),
        note: open(r.note),
        shared: !!r.shared,
      }),
      ...((own || (active && r.shared)) && { point: open(r.point) }),
      ...((paired || own || r.matched != null) && { peer: person(peer, u.id) }),
      ...((paired || r.state === 'cancel') && chatView(r.id, u.id)),
    }
  }
  function stats() {
    const s = one(
      "SELECT COUNT(*) total, COUNT(CASE WHEN state='done' THEN 1 END) done, AVG(matched-created) wait, SUM(CASE WHEN state='done' THEN MIN(duration*60000,MAX(0,ended-MAX(matched,start))) ELSE 0 END) time FROM requests",
    )
    const cities = new Set(
      all("SELECT area FROM requests WHERE state='done' AND area LIKE '%,%'")
        .map((r) => r.area.split(',').pop().trim().toLocaleLowerCase('tr'))
        .filter(Boolean),
    )
    return {
      ...s,
      cities: cities.size,
      vol: one("SELECT COUNT(*) n FROM users WHERE role='vol' AND enabled=1").n,
    }
  }
  // A reminder is stored at most once per participant and appointment.
  function remind() {
    const title = 'Planlanan destek 30 dakika içinde başlıyor.'
    const start = now()
    for (const r of all(
      "SELECT id,owner,vol FROM requests WHERE state='active' AND start>? AND start<=?",
      start,
      start + 1800000,
    )) {
      for (const uid of [r.owner, r.vol]) {
        if (!one('SELECT 1 FROM alerts WHERE uid=? AND rid=? AND title=?', uid, r.id, title))
          notify(uid, r.id, title)
      }
    }
  }
  // Puts a request back in the search when its volunteer leaves. An approved match is closed
  // and copied, so the next volunteer never sees the earlier conversation.
  function release(r) {
    const time = now()
    if (r.state === 'pending') {
      run('INSERT OR REPLACE INTO invites VALUES(?,?,1)', r.id, r.vol)
      run("UPDATE requests SET state='search',vol=NULL,accepted=NULL WHERE id=?", r.id)
      notify(r.owner, r.id, 'Gönüllü vazgeçti. Yeni gönüllü aranıyor.')
      return
    }
    const ends = immediate(r) ? r.matched + 2 * HOUR : searchEnds(r)
    if (r.finish || ends <= time) return cancel(r)
    run("UPDATE requests SET state='cancel',shared=0,ended=? WHERE id=?", time, r.id)
    const key = run(
      `INSERT INTO requests(owner,category,mode,place,area,point,note,priority,start,duration,created,radius)
       SELECT owner,category,mode,place,area,point,note,priority,MAX(start,?),duration,?,radius FROM requests WHERE id=?`,
      time,
      time,
      r.id,
    ).lastInsertRowid
    run(
      'INSERT INTO invites(rid,uid,declined) SELECT ?,uid,1 FROM invites WHERE rid=? AND declined=1',
      key,
      r.id,
    )
    run('INSERT OR REPLACE INTO invites VALUES(?,?,1)', key, r.vol)
    notify(r.owner, key, 'Gönüllü vazgeçti. Talebin için yeni gönüllü aranıyor.')
  }
  // Returns unanswered matches to the search and closes requests whose time has passed.
  function sweep() {
    tx(() => {
      const time = now()
      let changed = false
      for (const r of all("SELECT * FROM requests WHERE state='pending'")) {
        if (approvalEnds(r) > time) continue
        run("UPDATE requests SET state='search',vol=NULL,accepted=NULL WHERE id=?", r.id)
        notify(r.owner, r.id, 'Gönüllüyü zamanında onaylamadın. Yeni gönüllü aranıyor.')
        notify(r.vol, null, 'Kabul ettiğin talep zamanında onaylanmadı.')
        changed = true
      }
      for (const r of all("SELECT * FROM requests WHERE state IN ('search','pending')")) {
        if (searchEnds(r) > time || (r.state === 'pending' && immediate(r))) continue
        run("UPDATE requests SET state='cancel',expired=1,ended=? WHERE id=?", time, r.id)
        notify(r.owner, r.id, 'Talebinin süresi doldu. İstersen yeni bir talep oluşturabilirsin.')
        notify(r.vol, r.id, 'Kabul ettiğin talebin süresi doldu.')
        changed = true
      }
      for (const r of all("SELECT * FROM requests WHERE state='active' AND finish IS NOT NULL")) {
        if (confirmEnds(r) > time) continue
        run("UPDATE requests SET state='done',shared=0,ended=? WHERE id=?", r.finished, r.id)
        const title = 'Destek, 24 saat içinde yanıt gelmediği için tamamlandı sayıldı.'
        notify(r.owner, r.id, title)
        notify(r.vol, r.id, title)
        changed = true
      }
      if (changed) invite()
    })
  }
  function state(u) {
    const id = u.id
    const data = {
      me: {
        ...person(id, id),
        status: u.status,
        email: u.email,
        phone: u.phone || '',
        passwordless: !u.password,
        available: !!u.available,
        radius: u.radius,
        mode: u.mode,
        area: u.area,
        point: open(u.point),
        categories: JSON.parse(u.categories),
        hasProof: !!u.proof,
      },
      requests: all('SELECT * FROM requests WHERE owner=? OR vol=? ORDER BY id DESC', id, id).map(
        (r) => requestView(r, u),
      ),
      nearby: [],
      alerts: all('SELECT * FROM alerts WHERE uid=? ORDER BY id DESC LIMIT 60', id),
      cards: all('SELECT * FROM cards WHERE uid=? ORDER BY id DESC', id).map((c) => ({
        ...c,
        content: open(c.content),
      })),
      blocks: all(
        'SELECT id,name FROM users JOIN blocks ON users.id=blocks.target WHERE blocks.uid=?',
        id,
      ),
      stats: stats(),
    }
    if (u.role === 'vol') {
      data.nearby = all("SELECT * FROM requests WHERE state='search' ORDER BY priority DESC,start")
        .filter((r) => fit(r, u))
        .map((r) => requestView(r, u))
    }
    if (['org', 'vol'].includes(u.role)) {
      data.programs = all(
        "SELECT p.*,u.name FROM programs p JOIN users u ON u.id=p.uid WHERE u.enabled=1 AND u.status='verified' AND (?='vol' OR p.uid=?)",
        u.role,
        id,
      ).map((p) => ({
        ...p,
        members: all(
          "SELECT u.name,u.id,m.accepted FROM members m JOIN users u ON u.id=m.uid WHERE m.pid=? AND (?='org' OR m.uid=?)",
          p.id,
          u.role,
          id,
        ),
      }))
    }
    if (u.role === 'admin') {
      data.users = all(
        'SELECT id,name,email,role,enabled,status,level,proof IS NOT NULL hasProof,bio FROM users ORDER BY id DESC',
      ).map((x) => {
        const previous = all('SELECT id FROM departed WHERE mark=?', mark(x.email)).map((p) => p.id)
        const reports = [x.id, ...previous].reduce(
          (n, id) => n + one('SELECT COUNT(*) n FROM reports WHERE target=?', id).n,
          0,
        )
        return { ...x, photo: photoVersion(x.id), previous, reports }
      })
      data.reports = all('SELECT * FROM reports ORDER BY id DESC').map((r) => ({
        ...r,
        reason: open(r.reason),
        uidDeleted: !user(r.uid),
        targetDeleted: !user(r.target),
      }))
      data.feedback = all(
        `SELECT f.*, r.category, r.mode, r.owner=f.uid own, o.name owner, v.name vol, r.vol volId, r.owner ownerId
         FROM feedback f JOIN requests r ON r.id=f.rid JOIN users o ON o.id=r.owner LEFT JOIN users v ON v.id=r.vol
         ORDER BY f.created DESC LIMIT 200`,
      ).map((f) => ({ ...f, note: open(f.note) }))
      data.audit = all('SELECT * FROM audit ORDER BY id DESC LIMIT 80')
    }
    return data
  }
  function cancel(r) {
    run("UPDATE requests SET state='cancel', shared=0, ended=? WHERE id=?", now(), r.id)
    notify(r.owner, r.id, 'Talep iptal edildi.')
    notify(r.vol, r.id, 'Talep iptal edildi.')
  }
  function checkChat(u, id) {
    const r = one('SELECT * FROM requests WHERE id=? AND (owner=? OR vol=?)', id, u.id, u.id)
    check(r && r.matched != null && ['active', 'done', 'cancel'].includes(r.state))
  }
  // How far the person deleted the conversation, and when they pinned it.
  const chatMark = (uid, rid) => one('SELECT pinned, cleared, deleted FROM chat_marks WHERE uid=? AND rid=?', uid, rid) || { pinned: null, cleared: 0, deleted: null }
  function chat(u, id, after = 0) {
    checkChat(u, id)
    after = Math.max(after, chatMark(u.id, id).cleared)
    const pinned = one('SELECT message FROM chat_pins WHERE rid=?', id)?.message
    return all('SELECT * FROM messages WHERE rid=? AND id>? ORDER BY id', id, after).map((m) => ({
      ...m,
      pinned: pinned === m.id,
      content: open(m.content),
    }))
  }
  function canSend(u, rid) {
    const r = one('SELECT * FROM requests WHERE id=?', rid)
    const peer = r?.owner === u.id ? r.vol : r?.owner
    check(
      r && (r.owner === u.id || r.vol === u.id) && r.state === 'active' && !blocked(u.id, peer),
    )
    return peer
  }
  function addClip(u, rid, type, data, max) {
    return tx(() => {
      const peer = canSend(u, rid)
      check(
        one('SELECT COUNT(*) n FROM messages WHERE rid=? AND clip=1', rid).n < max,
        'Bu sohbet için görüntülü mesaj sınırına ulaşıldı.',
        409,
      )
      const id = run(
        'INSERT INTO messages(rid,uid,content,sent,clip) VALUES(?,?,?,?,1)',
        rid,
        u.id,
        seal('Görüntülü mesaj'),
        now(),
      ).lastInsertRowid
      run('INSERT INTO clips(id,type,data) VALUES(?,?,?)', id, type, sealBytes(data))
      notify(peer, rid, 'Yeni görüntülü mesajın var.')
      return { id }
    }, u.id)
  }
  function clip(u, id) {
    const m = one('SELECT rid FROM messages WHERE id=? AND clip=1', id)
    check(
      m && one('SELECT 1 FROM requests WHERE id=? AND (owner=? OR vol=?)', m.rid, u.id, u.id),
    )
    const c = one('SELECT * FROM clips WHERE id=?', id)
    return { type: c.type, data: openBytes(c.data) }
  }
  function act(u, action, b) {
    return tx(() => {
      const id = u.id,
        admin = u.role === 'admin',
        vol = u.role === 'vol'
      const rid = Number(b.id) || 0
      const r = one('SELECT * FROM requests WHERE id=?', rid)
      const owner = r?.owner === id,
        participant = owner || r?.vol === id
      const peer = owner ? r?.vol : r?.owner
      const live = participant && r.state === 'active' && !blocked(id, peer)
      switch (action) {
        case 'profile': {
          const name = str(b.name, 2, 64),
            area = str(b.area || '', 0, 80)
          const point = b.point ? seal(coordinates(b.point)) : null
          const bio = str(b.bio || '', 0, 350)
          if (b.phone !== undefined) {
            const phone = b.phone ? phoneNumber(b.phone) : null
            check(
              !phone || !one('SELECT 1 FROM users WHERE phone=? AND id<>?', phone, id),
              'Bu telefon numarası başka bir hesapta kayıtlı.',
              409,
            )
            run('UPDATE users SET phone=? WHERE id=?', phone, id)
          }
          if (vol) {
            const level = pick(b.level, [0, 1, 2, 3]),
              mode = pick(b.mode, ['video', 'physical', 'both'])
            check(
              Array.isArray(b.categories) && b.categories.every((x) => categories.includes(x)),
              'Kategori seçimi hatalı.',
              400,
            )
            check(
              point || mode === 'video' || !b.available,
              'Yüz yüze destek için konum seçin.',
              400,
            )
            if (level !== u.level || name !== u.name)
              run("UPDATE users SET status='none',proof=NULL WHERE id=?", id)
            run(
              'UPDATE users SET level=?,radius=?,available=?,categories=?,mode=? WHERE id=?',
              level,
              num(b.radius, 1, 100),
              +!!b.available,
              JSON.stringify(b.categories),
              mode,
              id,
            )
          }
          if (u.role === 'org' && name !== u.name)
            run("UPDATE users SET status='review',proof=NULL WHERE id=?", id)
          run('UPDATE users SET name=?,area=?,point=?,bio=? WHERE id=?', name, area, point, bio, id)
          if (vol) invite()
          break
        }
        case 'photo':
          if (b.data === null) {
            run('DELETE FROM photos WHERE uid=?', id)
            break
          }
          check(
            typeof b.data === 'string' &&
              b.data.length <= 200000 &&
              /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(b.data),
            'Fotoğraf kaydedilemedi. Başka bir fotoğraf dene.',
            400,
          )
          run('INSERT OR REPLACE INTO photos(uid,version,data) VALUES(?,?,?)', id, now(), sealBytes(Buffer.from(b.data.split(',')[1], 'base64')))
          break
        case 'proof': {
          check(vol || u.role === 'org')
          const file = str(b.data, 10, 2800000)
          check(
            /^data:application\/pdf;base64,JVBERi0[A-Za-z0-9+/=]+$/.test(file),
            'Geçerli bir PDF seçin (en çok 2 MB).',
            400,
          )
          run("UPDATE users SET proof=?,status='review' WHERE id=?", seal(file), id)
          break
        }
        case 'create': {
          check(u.role === 'user')
          const time = now()
          const start = b.planned ? num(b.start, time + 1000, time + 366 * 86400000) : time
          const mode = pick(b.mode, ['physical', 'video']),
            physical = mode === 'physical'
          check(!physical || b.consent === true, 'Konum kullanımı için onay gerekli.', 400)
          const key = run(
            'INSERT INTO requests(owner,category,mode,place,area,point,note,priority,start,duration,created) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
            id,
            pick(b.category, categories),
            mode,
            seal(physical ? str(b.place, 2, 110) : 'Görüntülü destek'),
            physical ? str(b.area, 1, 80) : '',
            physical ? seal(coordinates(b.point)) : null,
            seal(str(b.note || '', 0, 500)),
            +!!b.priority,
            start,
            pick(b.duration, [15, 30, 45, 60, 90, 120, 180]),
            time,
          ).lastInsertRowid
          notify(id, key, 'Talebin oluşturuldu. Gönüllü aranıyor.')
          invite()
          return { id: key }
        }
        case 'adjust': {
          check(owner && r.state === 'search')
          pick(b.kind, ['wide', 'video', 'plan'])
          if (b.kind === 'wide') run('UPDATE requests SET radius=MIN(radius*2,100) WHERE id=?', rid)
          else if (b.kind === 'video')
            run(
              "UPDATE requests SET mode='video',point=NULL,area='',place=? WHERE id=?",
              seal('Görüntülü destek'),
              rid,
            )
          else
            run(
              'UPDATE requests SET start=? WHERE id=?',
              num(b.start, now() + 1000, now() + 366 * 86400000),
              rid,
            )
          invite()
          break
        }
        case 'accept':
          check(
            vol && r?.state === 'search' && fit(r, u),
            'Talep artık uygun değil veya başka bir gönüllü kabul etti.',
            409,
          )
          check(
            run(
              "UPDATE requests SET vol=?,state='pending',accepted=? WHERE id=? AND state='search' AND vol IS NULL",
              id,
              now(),
              rid,
            ).changes === 1,
            'Talep zaten kabul edildi.',
            409,
          )
          notify(
            r.owner,
            rid,
            'Bir gönüllü talebini kabul etti. Profili inceleyip onaylayabilirsin.',
          )
          break
        case 'approve':
          check(owner && r.state === 'pending' && !blocked(id, r.vol))
          check(
            user(r.vol).enabled && rank(r, { ...user(r.vol), available: 1 }, open),
            'Gönüllü artık uygun değil. Yeni gönüllü arayabilirsin.',
            409,
          )
          run("UPDATE requests SET state='active',matched=? WHERE id=?", now(), rid)
          notify(r.vol, rid, 'Eşleşme onaylandı. Mesajlaşabilirsiniz.')
          notify(id, rid, 'Eşleşme onaylandı.')
          break
        case 'reject':
          check(participant && r.state === 'pending')
          run('INSERT OR REPLACE INTO invites VALUES(?,?,1)', rid, r.vol)
          run("UPDATE requests SET state='search',vol=NULL,accepted=NULL WHERE id=?", rid)
          notify(peer, rid, 'Eşleşme gerçekleşmedi.')
          invite()
          break
        case 'cancel':
          check(participant && ['search', 'pending', 'active'].includes(r.state))
          if (owner) cancel(r)
          else release(r)
          invite()
          break
        case 'done':
          check(live)
          check(r.start <= now(), 'Destek, randevu saatinden önce tamamlanamaz.', 409)
          if (r.finish === id) break
          if (!r.finish) {
            run('UPDATE requests SET finish=?,finished=? WHERE id=?', id, now(), rid)
            notify(peer, rid, 'Desteğin tamamlandığı bildirildi. Onayın bekleniyor.')
            break
          }
          run("UPDATE requests SET state='done',shared=0,ended=? WHERE id=?", now(), rid)
          notify(peer, rid, 'Destek tamamlandı. Teşekkürler!')
          invite()
          break
        case 'undone':
          check(live && r.finish)
          run('UPDATE requests SET finish=NULL,finished=NULL WHERE id=?', rid)
          notify(
            peer,
            rid,
            r.finish === id ? 'Tamamlama bildirimi geri alındı.' : 'Destek henüz tamamlanmadı.',
          )
          break
        case 'feedback': {
          check(participant && peer && reviewable(r))
          const met = pick(b.met, ['yes', 'no'])
          run(
            'INSERT OR REPLACE INTO feedback(rid,uid,met,understood,note,created) VALUES(?,?,?,?,?,?)',
            rid,
            id,
            met,
            met === 'yes' ? pick(b.understood, ['yes', 'partly', 'no']) : null,
            seal(str(b.note || '', 0, 500)),
            now(),
          )
          break
        }
        case 'share':
          check(owner && live && r.point && typeof b.consent === 'boolean')
          run('UPDATE requests SET shared=? WHERE id=?', +b.consent, rid)
          notify(
            peer,
            rid,
            b.consent ? 'Buluşma konumu paylaşıldı.' : 'Konum paylaşımı durduruldu.',
          )
          break
        case 'send':
          check(live)
          run(
            'INSERT INTO messages(rid,uid,content,sent) VALUES(?,?,?,?)',
            rid,
            id,
            seal(str(b.text, 1, 1500)),
            now(),
          )
          notify(peer, rid, 'Yeni mesajın var.')
          break
        case 'pinChat':
        case 'unpinChat':
        case 'deleteChat': {
          checkChat(u, rid)
          const now = chatMark(id, rid)
          const cleared = action === 'deleteChat'
            ? one('SELECT COALESCE(MAX(id),0) n FROM messages WHERE rid=?', rid).n
            : now.cleared
          const pinned = action === 'pinChat' ? Date.now() : action === 'unpinChat' ? null : now.pinned
          run(
            'INSERT INTO chat_marks(uid,rid,pinned,cleared,deleted) VALUES(?,?,?,?,?) ON CONFLICT(uid,rid) DO UPDATE SET pinned=excluded.pinned, cleared=excluded.cleared, deleted=excluded.deleted',
            id, rid, action === 'deleteChat' ? null : pinned, Math.max(cleared, now.cleared),
            action === 'deleteChat' ? Date.now() : now.deleted,
          )
          if (action === 'deleteChat') {
            // Nothing in a deleted conversation is left waiting to be read.
            run('UPDATE messages SET seen=1 WHERE rid=? AND uid<>? AND id<=?', rid, id, cleared)
            run('UPDATE alerts SET seen=1 WHERE uid=? AND rid=?', id, rid)
          }
          break
        }
        case 'pinMessage':
        case 'unpinMessage': {
          checkChat(u, rid)
          const mid = b.message
          check(Number.isSafeInteger(mid) && mid > 0)
          const m = one('SELECT uid FROM messages WHERE rid=? AND id=?', rid, mid)
          check(m && mid > chatMark(id, rid).cleared, 'Mesaj artık mevcut değil.', 404)
          if (action === 'unpinMessage') {
            run('DELETE FROM chat_pins WHERE rid=? AND message=?', rid, mid)
          } else {
            check(live)
            run(
              'INSERT INTO chat_pins(rid,message) VALUES(?,?) ON CONFLICT(rid) DO UPDATE SET message=excluded.message',
              rid, mid,
            )
          }
          break
        }
        case 'read':
          check(participant)
          run(
            'UPDATE messages SET seen=1 WHERE rid=? AND uid<>? AND id<=?',
            rid,
            id,
            Number(b.last) || 0,
          )
          run('UPDATE alerts SET seen=1 WHERE uid=? AND rid=?', id, rid)
          break
        case 'seen':
          run('UPDATE alerts SET seen=1 WHERE uid=?', id)
          break
        case 'card':
          run('INSERT INTO cards(uid,content) VALUES(?,?)', id, seal(str(b.text, 1, 180)))
          break
        case 'removeCard':
          run('DELETE FROM cards WHERE id=? AND uid=?', rid, id)
          break
        case 'report':
          check(participant && peer && (owner || r.matched))
          run(
            'INSERT INTO reports(uid,target,reason,created) VALUES(?,?,?,?)',
            id,
            peer,
            seal(str(b.text, 5, 800)),
            now(),
          )
          break
        case 'block':
          check(participant && peer && (owner || r.matched))
          run('INSERT OR IGNORE INTO blocks VALUES(?,?)', id, peer)
          for (const pair of all(
            "SELECT * FROM requests WHERE ((owner=? AND vol=?) OR (vol=? AND owner=?)) AND state IN ('pending','active')",
            id,
            peer,
            id,
            peer,
          ))
            if (owner) cancel(pair)
            else release(pair)
          invite()
          break
        case 'unblock':
          run('DELETE FROM blocks WHERE uid=? AND target=?', id, rid)
          invite()
          break
        case 'program':
          check(u.role === 'org' && u.status === 'verified')
          run(
            'INSERT INTO programs(uid,title,info) VALUES(?,?,?)',
            id,
            str(b.title, 3, 90),
            str(b.info, 4, 500),
          )
          break
        case 'join':
          check(
            vol &&
              one(
                "SELECT p.id FROM programs p JOIN users u ON p.uid=u.id WHERE p.id=? AND u.enabled=1 AND u.status='verified'",
                rid,
              ),
          )
          run('INSERT OR IGNORE INTO members(pid,uid) VALUES(?,?)', rid, id)
          break
        case 'member': {
          const mine = one('SELECT id FROM programs WHERE id=? AND uid=?', rid, id)
          check(
            (mine && u.status === 'verified') || (vol && b.target === id && b.kind === 'remove'),
          )
          if (b.kind === 'approve')
            run('UPDATE members SET accepted=1 WHERE pid=? AND uid=?', rid, b.target)
          else run('DELETE FROM members WHERE pid=? AND uid=?', rid, b.target)
          break
        }
        case 'closeProgram':
          run('DELETE FROM programs WHERE id=? AND uid=?', rid, id)
          break
        case 'resolve':
          check(admin)
          run('UPDATE reports SET resolved=1 WHERE id=?', rid)
          break
        case 'review': {
          const target = user(rid)
          check(admin && target && target.role !== 'admin')
          if (b.kind === 'photo') {
            run('DELETE FROM photos WHERE uid=?', rid)
            notify(rid, null, 'Profil fotoğrafın yönetici tarafından kaldırıldı.')
          } else if (b.kind === 'toggle') {
            run('UPDATE users SET enabled=1-enabled WHERE id=?', rid)
            if (target.enabled) {
              run('DELETE FROM sessions WHERE uid=?', rid)
              run('DELETE FROM pushes WHERE uid=?', rid)
              for (const row of all(
                "SELECT * FROM requests WHERE (owner=? OR vol=?) AND state IN ('search','pending','active')",
                rid,
                rid,
              ))
                if (row.vol === rid) release(row)
                else cancel(row)
            }
          } else {
            check(['org', 'vol'].includes(target.role) && target.status === 'review')
            const status = pick(b.kind, ['verified', 'rejected'])
            check(
              status !== 'verified' || (b.identity && b.qualification && target.proof),
              'Belge ve kimlik kontrolünü tamamlayın.',
              400,
            )
            run('UPDATE users SET status=?,proof=NULL WHERE id=?', status, rid)
            notify(
              rid,
              null,
              status === 'verified'
                ? 'Başvurun onaylandı.'
                : 'Başvurun onaylanmadı. Yeni belge gönderebilirsin.',
            )
          }
          run(
            'INSERT INTO audit(uid,action,created) VALUES(?,?,?)',
            id,
            'Hesap #' + rid + ' · ' + b.kind,
            now(),
          )
          invite()
          break
        }
        case 'delete':
          check(!admin)
          for (const row of all(
            "SELECT * FROM requests WHERE (owner=? OR vol=?) AND state IN ('pending','active')",
            id,
            id,
          )) {
            if (row.vol === id) release(row)
            else notify(row.vol, null, 'Diğer hesap silindi. Destek kapatıldı.')
          }
          if (one('SELECT 1 FROM reports WHERE target=?', id))
            run('INSERT INTO departed(id,mark) VALUES(?,?)', id, mark(u.email))
          run('DELETE FROM messages WHERE rid IN (SELECT id FROM requests WHERE vol=?)', id)
          run('DELETE FROM users WHERE id=?', id)
          invite()
          break
        default:
          check(false, 'İşlem bulunamadı.', 404)
      }
      return {}
    }, u.id)
  }
  return { addClip, clip, photo, canSend, checkChat, db, all, one, run, user, create, notify, state, act, chat, open, seal, tx, remind, sweep }
}
