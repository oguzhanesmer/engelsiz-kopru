import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { build } from 'esbuild'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const bundled = await build({
  entryPoints: ['domain/mobile.js'],
  platform: 'node',
  format: 'cjs',
  loader: { '.sql': 'text' },
  bundle: true,
  write: false,
})
const mod = { exports: {} }
new Function('module', 'exports', 'require', bundled.outputFiles[0].text)(mod, mod.exports, require)
const { api } = mod.exports
test('Telefondaki demo · oluşturma, rol geçişi, eşleşme, mesaj, tamamlama ve sıfırlama', async () => {
  const start = await api('state')
  assert.equal(start.me.id, 1)
  assert.equal(start.requests.length, 1)
  const { id } = await api('create', {
    actor: 1,
    mode: 'physical',
    area: start.me.area,
    point: start.me.point,
    category: 'Karakol ve Güvenlik',
    place: 'Örnek karakol',
    consent: true,
    duration: 30,
  })
  await api('switch', { actor: 1, id: 2 })
  const volunteer = await api('state')
  assert.equal(volunteer.nearby[0].id, id)
  assert.equal(volunteer.nearby[0].point, undefined)
  await api('accept', { actor: 2, id })
  await api('switch', { actor: 2, id: 1 })
  await api('approve', { actor: 1, id })
  await api('send', { actor: 1, id, text: 'Merhaba!' })
  await api('switch', { actor: 1, id: 2 })
  assert.equal((await api('chat?id=' + id)).messages[0].content, 'Merhaba!')
  await api('done', { actor: 2, id })
  assert.equal((await api('state')).requests[0].finish, 'mine')
  await api('switch', { actor: 2, id: 1 })
  assert.equal((await api('state')).requests[0].finish, 'theirs')
  await api('done', { actor: 1, id })
  assert.equal((await api('state')).requests[0].state, 'done')
  await assert.rejects(api('done', { actor: 1, id: 1 }), /randevu saatinden önce/)
  await api('switch', { actor: 1, id: 2 })
  await api('cancel', { actor: 2, id: 1 })
  assert.equal((await api('state')).nearby.length, 0)
  await api('switch', { actor: 2, id: 1 })
  const reopened = (await api('state')).requests
  assert.deepEqual(
    reopened.map((r) => r.state),
    ['search', 'done', 'cancel'],
  )
  assert.equal(reopened[0].place, 'Kadıköy Devlet Hastanesi')
  const now = Date.now
  Date.now = () => now() + 3 * 86400000
  try {
    const late = (await api('state')).requests[0]
    assert.equal(late.state, 'cancel')
    assert.equal(late.expired, true)
  } finally {
    Date.now = now
  }
  await api('photo', { actor: 1, data: 'data:image/jpeg;base64,/9j/4AAQ' })
  assert.match((await api('state')).me.photo, /^data:image\/jpeg/)
  await assert.rejects(api('photo', { actor: 1, data: 'data:image/svg+xml;base64,PHN2Zz4=' }))
  await api('switch', { actor: 1, id: 2 })
  assert.match((await api('state')).requests.find((r) => r.state === 'done').peer.photo, /^data:/)
  await api('logout', { actor: 2 })
  assert.equal((await api('state')).me, null)
  await assert.rejects(api('send', { id, text: 'Merhaba!' }))
  await assert.rejects(api('chat?id=' + id))
  await api('switch', { id: 2 })
  assert.ok((await api('state')).requests.length)
  await api('reset', { actor: 2 })
  assert.equal((await api('state')).me.photo, '')
  assert.equal((await api('state')).requests.length, 1)
})
