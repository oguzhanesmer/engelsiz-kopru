import init from 'sql.js/dist/sql-wasm-inline.js'
import { createDemo } from './demo.mjs'
// The role is 0 after signing out. The records stay until a reset.
let store,
  role = 1
const initialized = init().then((SQL) => {
  globalThis.KopruSQLite = SQL.Database
  store = createDemo()
})
export async function api(path, body = {}) {
  await initialized
  const [action, params] = path.split('?')
  if (!role && action === 'state')
    return { me: null, demo: true, demoEnabled: true, requests: [], nearby: [], alerts: [], blocks: [] }
  if (!role && action !== 'switch') throw new Error('Önce bir örnek hesap seç.')
  if (action === 'state') {
    store.sweep()
    store.remind()
    return {
      ...store.state(store.user(role)),
      demo: true,
      demoEnabled: true,
      ice: [],
      ai: false,
      tid: false,
    }
  }
  if (action === 'chat') {
    const id = Number(new URLSearchParams(params).get('id'))
    return { messages: store.chat(store.user(role), id), signals: [] }
  }
  if (role && body.actor !== role) throw new Error('Rol değişti. Yeniden dene.')
  if (action === 'logout') {
    role = 0
    return {}
  }
  if (action === 'reset') {
    store.db.close()
    role = 1
    store = createDemo()
    return {}
  }
  if (action === 'switch') {
    if (![1, 2, 3, 4].includes(body.id) || !store.user(body.id)?.enabled)
      throw new Error('Bu örnek hesap askıda.')
    role = body.id
    return {}
  }
  if (['login', 'register', 'delete', 'signal', 'proof', 'assist'].includes(action))
    throw new Error('Bu özellik çevrimdışı denemede kullanılamıyor.')
  return store.act(store.user(role), action, body)
}
