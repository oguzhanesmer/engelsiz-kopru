// Builds a single-file update script for the Windows VPS.
//
//   npm run paket              changed files since the last confirmed install
//   npm run paket -- --hepsi   every server file, whatever is recorded
//   npm run paket -- --zorla   also overwrite files edited by hand on the VPS
//   npm run paket -- --kuruldu record that the last package was installed
//
// The script is written to output/EK-Guncelle.cjs. Copy it to the VPS and run
// `node EK-Guncelle.cjs --kontrol` (only checks) or `node EK-Guncelle.cjs`.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'

const top = join(dirname(fileURLToPath(import.meta.url)), '..')
const recordFile = join(top, 'deploy', 'vps.json')
const out = join(top, 'output', 'EK-Guncelle.cjs')
const args = new Set(process.argv.slice(2))
const known = ['--hepsi', '--zorla', '--kuruldu']
for (const a of args) if (!known.includes(a)) fail('Bilinmeyen seçenek: ' + a + '. Seçenekler: ' + known.join(' '))

function fail(message) {
  console.error(message)
  process.exit(1)
}
const sha = (b) => createHash('sha256').update(b).digest('hex')
const binary = /\.(png|webp|jpe?g|gif|ico|woff2?|mp4|webm)$/i
/** Same content, whatever line endings Windows or git gave the file. */
const norm = (name, b) =>
  sha(binary.test(name) ? b : Buffer.from(b.toString('latin1').replace(/\r\n/g, '\n'), 'latin1'))

const record = JSON.parse(readFileSync(recordFile, 'utf8'))
const git = (...a) => execFileSync('git', a, { cwd: top, encoding: 'utf8' })

if (args.has('--kuruldu')) {
  check(record.son, 'Kurulmayı bekleyen paket yok.')
  Object.assign(record.kurulu, record.son.dosyalar)
  console.log('Kayıt güncellendi: ' + record.son.tarih + ' paketindeki ' +
    Object.keys(record.son.dosyalar).length + ' dosya VPS’te kurulu.')
  record.son = null
  save()
  process.exit(0)
}
function check(ok, message) {
  if (!ok) fail(message)
}
function save() {
  writeFileSync(recordFile, JSON.stringify(record, null, 1) + '\n')
}

// The server needs public/, server/ and the shared choices in common.js.
const names = git('ls-files', '-co', '--exclude-standard', 'public', 'server', 'common.js')
  .split('\n')
  .filter((n) => n && existsSync(join(top, n)))
for (const n of names) check(/^((public|server)\/)?[\w.-]+$/.test(n), 'Alt klasördeki dosya pakete giremez: ' + n)
check(names.includes('server/index.mjs') && names.includes('public/app.js'), 'Sunucu dosyaları bulunamadı.')

const files = {}
for (const name of names) {
  const body = readFileSync(join(top, name))
  const hash = norm(name, body)
  if (!args.has('--hepsi') && record.kurulu[name] === hash) continue
  // Any version this tool ever sent may be on the VPS: a package can be skipped or installed late.
  const accept = [...new Set([record.kurulu[name], ...(record.gecmis[name] || [])].filter(Boolean))]
  files[name] = { body: body.toString('base64'), sha: sha(body), accept: args.has('--zorla') ? ['*'] : accept }
}
const list = Object.keys(files)
if (!list.length) fail('VPS’teki sürümle aynı. Paket gerekmiyor. Yine de istersen --hepsi kullan.')

const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ')
let commit = ''
try {
  commit = git('rev-parse', '--short', 'HEAD').trim() + (git('status', '--porcelain').trim() ? '+' : '')
} catch {}
const payload = gzipSync(JSON.stringify(files), { level: 9 }).toString('base64')
const template = readFileSync(join(top, 'deploy', 'guncelle.cjs'), 'utf8')
const script = template
  .replace("'__FILES__'", () => JSON.stringify(payload))
  .replace("'__LABEL__'", () => JSON.stringify(stamp + (commit ? ' · ' + commit : '')))
  .replace("'__ROOT__'", () => JSON.stringify(record.kok))
  .replace("'__PORT__'", () => String(record.port))
  .replace("'__TASK__'", () => JSON.stringify(record.gorev))
check(!script.includes("'__"), 'Şablon eksik doldu.')
mkdirSync(dirname(out), { recursive: true })
writeFileSync(out, script)

for (const name of list) {
  const h = norm(name, readFileSync(join(top, name)))
  record.gecmis[name] = [...new Set([...(record.gecmis[name] || []), h])].slice(-20)
}
record.son = {
  tarih: stamp,
  dosyalar: Object.fromEntries(list.map((n) => [n, norm(n, readFileSync(join(top, n)))])),
}
save()
console.log(list.length + ' dosya pakete girdi (' + Math.round(script.length / 1024) + ' KB):')
for (const n of list) console.log('  ' + n)
console.log('\nPaket: output/EK-Guncelle.cjs')
console.log('VPS’te önce `node EK-Guncelle.cjs --kontrol`, sonra `node EK-Guncelle.cjs` çalıştırın.')
console.log('Kurulum başarılı olunca burada `npm run paket -- --kuruldu` çalıştırın.')
