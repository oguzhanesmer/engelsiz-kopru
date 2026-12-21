'use strict'
// Template for the VPS update script. deploy/paket.mjs fills in the quoted placeholders.
//   node EK-Guncelle.cjs --kontrol   checks only, changes nothing
//   node EK-Guncelle.cjs             installs, with backup and rollback
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto')
const { DatabaseSync, backup } = require('node:sqlite')
const { execFileSync } = require('node:child_process')
const { setTimeout: wait } = require('node:timers/promises')
const files = JSON.parse(require('node:zlib').gunzipSync(Buffer.from('__FILES__', 'base64')))
const label = '__LABEL__', root = '__ROOT__', port = '__PORT__', taskName = '__TASK__'
const dryRun = process.argv.includes('--kontrol')
const data = path.join(root, 'private'), dbPath = path.join(data, 'kopru.sqlite')
const save = path.join(data, 'update-' + Date.now())
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex')
const binary = /\.(png|webp|jpe?g|gif|ico|woff2?|mp4|webm)$/i
const norm = (name, b) =>
  sha(binary.test(name) ? b : Buffer.from(b.toString('latin1').replace(/\r\n/g, '\n'), 'latin1'))
const check = (ok, msg) => { if (!ok) throw Error(msg) }

function task(verb) {
  execFileSync(path.join(process.env.SystemRoot, 'System32', 'schtasks.exe'), ['/' + verb, '/TN', taskName],
    { timeout: 15000, stdio: 'pipe' })
}
function get(route) {
  return new Promise((resolve, reject) => {
    const req = require('node:http').get('http://127.0.0.1:' + port + '/' + route,
      { agent: false, signal: AbortSignal.timeout(4000) }, (res) => {
        const chunks = []
        res.on('data', (b) => chunks.push(b))
        res.on('error', reject)
        res.on('end', () => res.statusCode === 200 ? resolve(Buffer.concat(chunks)) : reject(Error('HTTP ' + res.statusCode)))
      })
    req.on('error', reject)
  })
}
async function ready() {
  const state = JSON.parse(await get('api/state'))
  return state.providers || []
}
async function online(providers) {
  let last
  for (let i = 0; i < 30; i++) {
    await wait(750)
    try {
      const now = await ready()
      // Sign-in with Google or Apple must not disappear with an update.
      for (const p of providers) check(now.includes(p), 'Giriş seçeneği kayboldu: ' + p)
      return
    } catch (e) { last = e }
  }
  throw Error('Uygulama yanıt vermiyor: ' + (last?.message || ''))
}
async function offline() {
  task('End')
  for (let i = 0; i < 20; i++) {
    await wait(400)
    try { await get('api/state') } catch (e) { if (e.code === 'ECONNREFUSED') return }
  }
  throw Error('Uygulama durmadı.')
}
function examine(file) {
  const db = new DatabaseSync(file, { readOnly: true })
  try {
    check(db.prepare('PRAGMA quick_check').get().quick_check === 'ok', 'SQLite denetimi başarısız.')
    check(!db.prepare('PRAGMA foreign_key_check').get(), 'SQLite ilişki denetimi başarısız.')
    return db.prepare('SELECT count(*) n FROM users').get().n
  } finally { db.close() }
}
async function main() {
  console.log('Engelsiz Köprü güncellemesi · ' + label + (dryRun ? ' · yalnızca kontrol' : ''))
  const settings = fs.readFileSync(path.join(data, 'server.env'), 'utf8').split(/\r?\n/)
  check(settings.includes('DATA_DIR=' + data) && settings.includes('PORT=' + port), 'VPS ayarları beklenenden farklı.')
  const providers = await ready()
  const items = []
  for (const [name, f] of Object.entries(files)) {
    check(/^((public|server)\/)?[\w.-]+$/.test(name), 'Dosya adı hatalı: ' + name)
    const file = path.join(root, name), bytes = Buffer.from(f.body, 'base64')
    check(sha(bytes) === f.sha, 'Paket bozuk: ' + name)
    const exists = fs.existsSync(file)
    if (exists) {
      const current = fs.readFileSync(file)
      if (sha(current) === f.sha || norm(name, current) === norm(name, bytes)) continue
      check(f.accept.includes('*') || f.accept.includes(norm(name, current)),
        'VPS’teki sürüm beklenenden farklı: ' + name + '. Dosya elle değiştirilmiş olabilir. Paketi --zorla ile yeniden üretin.')
    }
    items.push({ name, file, bytes, exists, prev: path.join(save, name) })
  }
  if (!items.length) {
    examine(dbPath)
    console.log('VPS zaten güncel.')
    return
  }
  for (const i of items) console.log((i.exists ? '  değişecek: ' : '  eklenecek: ') + i.name)
  if (dryRun) {
    console.log('Kontrol tamam. Kurmak için --kontrol olmadan çalıştırın.')
    return
  }
  fs.mkdirSync(save)
  for (const i of items) {
    fs.mkdirSync(path.dirname(i.prev), { recursive: true })
    if (i.exists) fs.copyFileSync(i.file, i.prev)
  }
  const changed = []
  let started = false
  try {
    await offline()
    const snap = path.join(save, 'kopru.sqlite')
    const db = new DatabaseSync(dbPath, { readOnly: true })
    try { await backup(db, snap) } finally { db.close() }
    const before = examine(snap)
    for (const name of ['private.key', 'vapid.json', 'server.env'])
      if (fs.existsSync(path.join(data, name))) fs.copyFileSync(path.join(data, name), path.join(save, name))
    console.log('Yedek alındı: ' + save + ' · hesap: ' + before)
    for (const i of items) {
      changed.push(i)
      fs.mkdirSync(path.dirname(i.file), { recursive: true })
      fs.writeFileSync(i.file, i.bytes)
      check(sha(fs.readFileSync(i.file)) === sha(i.bytes), 'Yazma hatası: ' + i.name)
    }
    task('Run')
    started = true
    await online(providers)
    for (const name of ['app.js', 'app.css']) {
      const f = files['public/' + name]
      if (f) check(sha(await get(name)) === f.sha, 'Sunulan dosya pakettekinden farklı: ' + name)
    }
    const after = examine(dbPath)
    check(after >= before, 'Hesap sayısı azaldı.')
    console.log('TAMAM · ' + items.length + ' dosya kuruldu · hesap: ' + after)
    console.log('Yerelde şunu çalıştırın: npm run paket -- --kuruldu')
  } catch (err) {
    console.error('Güncelleme hatası: ' + err.message)
    if (started) await offline().catch(() => {})
    for (const i of changed.reverse()) {
      if (i.exists) fs.copyFileSync(i.prev, i.file)
      else if (fs.existsSync(i.file)) fs.renameSync(i.file, i.prev + '.kullanilmadi')
    }
    task('Run')
    await online([])
    throw Error('Önceki kod yeniden çalışıyor. Veritabanı geri yüklenmedi; yedek: ' + save)
  }
}
main().catch((e) => { console.error('DURDU: ' + e.message); process.exitCode = 1 })
