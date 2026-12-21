import { resolveSavedArea } from './location.js'
import { HomeTop, Hero, Services } from './Actions'
import { createRoot } from 'react-dom/client'
import { appReady } from './splash'
import { useState, useEffect, useRef } from 'react'
import {
  ClipboardList,
  MessageCircle,
  UserRound,
  CircleHelp,
  ChevronRight,
  HeartHandshake,
  TriangleAlert,
  Plus,
  MessageSquareMore,
  Building2,
  Ellipsis,
  Pin,
  PinOff,
  Trash2,
} from 'lucide-react'
import {
  Context,
  useApp,
  api,
  Data,
  Avatar,
  List,
  Empty,
  Note,
  Options,
  openTicket,
  Title,
  TabTitle,
  Tile,
  Verified,
  StatusPill,
  Ticket,
  day,
  time,
  roleName,
  categoryName,
  hub,
} from './core'
import { AskHost, StatusBar, ask } from './ui'
import { RequestForm, Detail, ProfileForm } from './requests'
import {
  Profile,
  Access,
  Help,
  Cards,
  Tools,
  Alerts,
  Privacy,
  Emergency,
  Impact,
} from './account'
import { Admin, Programs, Proof } from './groups'
import { Chat } from './chat'
import { Welcome } from './welcome'
import { preferences } from './preferences'
import 'leaflet/dist/leaflet.css'
import './style.css'
import './motion.css'

function House({ size = 24 }) {
  return (
    <svg
      className="house"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M3.5 10.2 10.7 3.9a2 2 0 0 1 2.6 0l7.2 6.3v8.8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2Z" />
      <path d="M9.5 21v-5.5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1V21" />
    </svg>
  )
}
// Screens that belong to a tab other than their own name.
const tabOf = {
  chat: 'messages',
  detail: 'requests',
  edit: 'profile',
  privacy: 'profile',
  proof: 'profile',
  access: 'profile',
  tools: 'profile',
}
function TabBar({ page }: { page: string }) {
  const { d } = useApp()
  const community = ['admin', 'org'].includes(d.me.role)
  const unread = d.requests?.reduce((a, b) => a + (b.unread || 0), 0)
  const tabs: any[] = [
    ['home', 'Ana sayfa', House],
    ...(community
      ? [['impact', 'Sosyal etki', HeartHandshake]]
      : [
          ['requests', 'Taleplerim', ClipboardList],
          ['messages', 'Mesajlar', MessageCircle],
        ]),
    ['profile', 'Profil', UserRound],
  ]
  const current = tabs.some(([to]) => to === page) ? page : tabOf[page] || 'home'
  return (
    <nav className="tabBar" aria-label="Ana menü">
      {tabs.map(([to, label, Icon]) => (
        <a href={'#' + to} key={to} aria-current={current === to ? 'page' : undefined}>
          <span className="tabIcon">
            <Icon size={24} />
            {to === 'messages' && !!unread && (
              <span className="count" aria-label={unread + ' okunmamış mesaj'}>
                {unread}
              </span>
            )}
          </span>
          {label}
        </a>
      ))}
    </nav>
  )
}
function ActiveCard({ r }: { r: Ticket }) {
  const { d, go } = useApp()
  const visit = () => go('detail/' + r.id)
  const chat = r.state === 'active'
  return (
    <article className="card activeCard">
      <button className="activeBody" onClick={visit}>
        <small>{r.peer ? 'Türk İşaret Dili Eşleşmesi' : 'Türk İşaret Dili Desteği'}</small>
        <strong>
          {d.me.role === 'vol' ? 'Aktif Desteğim' : 'Aktif Talebim'}: {categoryName(r.category)}
        </strong>
        <small>
          {day(r.start)} {time(r.start)} · {r.place || r.range || 'Görüntülü destek'} · {r.duration}{' '}
          dk
        </small>
        <StatusPill r={r} />
      </button>
      {r.peer && (
        <div className="activePeer">
          <span>
            <Avatar p={r.peer} />
            {r.peer.verified && <Verified size={22} />}
          </span>
          <strong>{r.peer.name}</strong>
          <small>({roleName(r.peer)})</small>
        </div>
      )}
      <button className="primary small" onClick={() => (chat ? go('chat/' + r.id) : visit())}>
        {chat ? 'Mesaj gönder' : r.state === 'pending' ? 'Eşleşmeyi incele' : 'Ayrıntıları gör'}
      </button>
    </article>
  )
}
function Home() {
  const { d } = useApp(),
    u = d.me
  const active = d.requests.filter(openTicket)
  if (u.role === 'admin') return <Admin />
  if (u.role === 'org') return <Programs />
  return (
    <>
      <HomeTop />
      <Hero />
      <Services />
      {active.length > 0 && (
        <section className="stack">
          {active.slice(0, 3).map((r) => (
            <ActiveCard key={r.id} r={r} />
          ))}
        </section>
      )}
      {u.role === 'vol' && (
        <section>
          <div className="sectionHead">
            <h2>Uygun talepler</h2>
          </div>
          <List
            rows={d.nearby}
            empty={
              u.available
                ? 'Sana uygun bir talep geldiğinde burada görünecek.'
                : 'Uygun talepleri görmek için müsaitliğini aç.'
            }
          />
          {u.available && (!u.verified || u.level < 2) && (
            <Note>
              {u.level < 1
                ? 'Başlangıç seviyesinde talep gösterilmez. Seviyeni Tercihler’den değiştirebilirsin.'
                : 'Hastane, karakol, adliye ve banka taleplerini görmek için ileri seviye ve yönetici onayı gerekir.'}
            </Note>
          )}
        </section>
      )}
      <section>
        <div className="sectionHead">
          <h2>Son Etkinlikler</h2>
          <p>
            {active.length} Aktif ·{' '}
            <a href="#location">
              <span className="sr">Konumu değiştir: </span>
              {u.area || 'Konum seç'}
            </a>
          </p>
        </div>
        <div className="group boxed">
          <Tile
            icon={MessageSquareMore}
            label="İletişim Kartları"
            sub="Hazır ifadeleri göster"
            to="cards"
          />
          {u.role === 'vol' && (
            <Tile icon={Building2} label="Programlar" sub="Topluluklara katıl" to="programs" />
          )}
          <Tile icon={CircleHelp} label="Yardım merkezi" sub="Nasıl çalıştığını öğren" to="help" />
          <Tile
            icon={TriangleAlert}
            label="Acil durum"
            sub="112’ye SMS veya arama"
            to="emergency"
            tone="alarm"
          />
        </div>
      </section>
    </>
  )
}
function Requests() {
  const { d, go } = useApp()
  const [filter, set] = useState('active')
  const open = d.requests.filter(openTicket),
    past = d.requests.filter((r) => !openTicket(r))
  return (
    <>
      <TabTitle
        action={
          d.me.role === 'user' && (
            <button className="primary small" onClick={() => go('new')}>
              <Plus size={20} />
              Yeni talep
            </button>
          )
        }
      >
        Taleplerim
      </TabTitle>
      <Options
        items={[
          ['active', 'Aktif'],
          ['past', 'Geçmiş'],
          ['all', 'Tümü'],
        ]}
        value={filter}
        set={set}
      />
      {filter === 'active' ? (
        <>
          <List
            rows={open}
            empty={
              d.me.role === 'user'
                ? 'Aktif talebin yok. Yeni bir talep oluşturabilirsin.'
                : 'Kabul ettiğin aktif bir talep yok.'
            }
          />
          {past[0] && <List rows={past.slice(0, 1)} />}
        </>
      ) : (
        <List
          rows={filter === 'past' ? past : d.requests}
          empty={filter === 'past' ? 'Geçmiş talebin yok.' : undefined}
        />
      )}
    </>
  )
}
function Messages() {
  const { d, act, busy } = useApp()
  const [chosenId, choose] = useState<number | null>(null)
  const menu = useRef<HTMLDialogElement>(null)
  const rows = d.requests
    .filter((r) => r.peer && !r.chatDeleted && (r.state === 'active' || r.last))
    .sort((a, b) => +!!b.chatPinned - +!!a.chatPinned || (b.last || b.created) - (a.last || a.created))
  const chosen = rows.find((r) => r.id === chosenId)
  useEffect(() => {
    if (chosen && !menu.current?.open) menu.current?.showModal()
    if (!chosen) menu.current?.close()
  }, [chosen?.id])
  async function change(r: Ticket, action: 'pinChat' | 'unpinChat' | 'deleteChat') {
    menu.current?.close()
    choose(null)
    if (action === 'deleteChat' && !(await ask(
      'Sohbet yalnızca senin listenden ve geçmişinden silinir. ' + r.peer!.name + ' mesajları görmeye devam eder. Yeni mesaj gelirse sohbet yeniden görünür.',
      'Sohbeti sil',
      true,
    ))) return
    await act(action, { id: r.id }, undefined,
      action === 'deleteChat' ? 'Sohbet silindi.' : action === 'pinChat' ? 'Sohbet sabitlendi.' : 'Sabitleme kaldırıldı.')
  }
  const when = (n: number) => (day(n) === 'Bugün' ? time(n) : day(n))
  return (
    <>
      <TabTitle>Mesajlar</TabTitle>
      {rows.length ? (
        <div className="group">
          {rows.map((r) => (
            <div key={r.id} className="threadRow">
            <a className={'tile thread ' + (r.unread ? 'new' : '')} href={'#chat/' + r.id}>
              <Avatar p={r.peer!} />
              <span className="grow">
                <strong>
                  {r.peer!.name} {r.peer!.verified && <Verified size={16} />}
                </strong>
                <small>
                  {categoryName(r.category)} · {day(r.start)} {time(r.start)}
                </small>
              </span>
              <span className="meta">
                {r.chatPinned && <Pin className="threadPin" size={15} aria-label="Sabitlendi" />}
                {!!r.last && <small>{when(r.last)}</small>}
                {r.unread ? (
                  <span className="count" aria-label={r.unread + ' okunmamış mesaj'}>
                    {r.unread}
                  </span>
                ) : (
                  <ChevronRight className="chev" size={18} />
                )}
              </span>
            </a>
            <button className="threadMore" aria-label={r.peer!.name + ' sohbeti seçenekleri'} aria-haspopup="dialog"
              onClick={() => choose(r.id)}><Ellipsis size={20} /></button>
            </div>
          ))}
        </div>
      ) : (
        <Empty>Eşleşme onaylandığında buradan mesajlaşabilirsin.</Empty>
      )}
      <dialog ref={menu} className="sheet" aria-label="Sohbet seçenekleri" onClose={() => choose(null)}>
        {chosen && <div className="stack">
          <p><strong>{chosen.peer!.name}</strong></p>
          <button className="outline" disabled={busy}
            onClick={() => change(chosen, chosen.chatPinned ? 'unpinChat' : 'pinChat')}>
            {chosen.chatPinned ? <PinOff size={19} /> : <Pin size={19} />}
            {chosen.chatPinned ? 'Sabitlemeyi kaldır' : 'Sohbeti sabitle'}
          </button>
          <button className="danger" disabled={busy} onClick={() => change(chosen, 'deleteChat')}>
            <Trash2 size={19} />Sohbeti sil
          </button>
          <button className="outline" onClick={() => menu.current?.close()}>Vazgeç</button>
        </div>}
      </dialog>
    </>
  )
}
function Content({ page, id }) {
  const { d } = useApp()
  const ticket = [...(d.requests || []), ...(d.nearby || [])].find((r) => r.id === id)
  if (page === 'access') return <Access />
  if (page === 'emergency') return <Emergency />
  if (page === 'help') return <Help />
  if (page === 'cards') return <Cards />
  if (!d.me) return <Welcome />
  if (page === 'detail' || page === 'chat')
    return !ticket ? (
      <>
        <Title>Talep</Title>
        <Empty>Bu talep artık mevcut değil veya sana uygun değil.</Empty>
      </>
    ) : page === 'detail' ? (
      <Detail r={ticket} />
    ) : (
      <Chat r={ticket} />
    )
  if (['new', 'plan', 'video'].includes(page) && d.me.role === 'user')
    return <RequestForm page={page} />
  if (['edit', 'location'].includes(page)) return <ProfileForm locationOnly={page === 'location'} />
  const screens = {
    home: Home,
    requests: Requests,
    messages: Messages,
    profile: Profile,
    tools: Tools,
    privacy: Privacy,
    impact: Impact,
    alerts: Alerts,
    proof: Proof,
    programs: Programs,
  }
  const Screen = screens[page] || Home
  return <Screen />
}
function App() {
  const [route, routeTo] = useState(location.hash.slice(1) || 'home'),
    [page, n] = route.split('/')
  const [d, set] = useState<Data | null>(null),
    [busy, setBusy] = useState(false),
    [message, show] = useState(''),
    [error, fail] = useState(false)
  const [offline, mark] = useState(false)
  const sequence = useRef(0),
    last = useRef(''),
    timer = useRef<number>(0),
    lock = useRef(false)
  const go = (to: string) => {
    location.hash = to
  }
  function toast(text: string) {
    show(text)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => show(''), 4500)
  }
  async function reload() {
    const seq = ++sequence.current
    try {
      const next = await api('state')
      if (sequence.current !== seq) return
      const key = next.me ? next.me.id + ':' + next.demo + ':' + (next.alerts[0]?.id || 0) : ''
      if (
        last.current &&
        key &&
        last.current !== key &&
        last.current.split(':').slice(0, 2).join(':') === key.split(':').slice(0, 2).join(':') &&
        next.alerts[0]
      ) {
        if (
          preferences.notify === '1' &&
          'Notification' in window &&
          Notification.permission === 'granted'
        ) {
          try {
            new Notification('Engelsiz Köprü', { body: 'Yeni bir bildirimin var.', tag: 'kopru' })
          } catch {
            /* In-app notifications stay available. */
          }
        }
        if (preferences.vibrate !== '0') navigator.vibrate?.(120)
        if (!lock.current) toast(next.alerts[0].title)
      }
      last.current = key
      if (next.me)
        for (const x of [next.me, ...next.requests])
          if (x.area) x.area = resolveSavedArea(x.area, x.point) || x.area
      set(next)
      fail(false)
      mark(false)
    } catch {
      mark(true)
      fail(true)
    }
  }
  async function act(action, body = {}, next?, msg?) {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    try {
      const data = await api(action, { ...body, actor: d?.me?.id })
      await reload()
      if (next) go(next === 'created' ? 'detail/' + data.id : next)
      if (msg) toast(msg)
      return data
    } catch (e: any) {
      toast(e.message)
      await reload()
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  useEffect(() => {
    const hash = () => routeTo(location.hash.slice(1) || 'home')
    window.addEventListener('hashchange', hash)
    reload()
    const interval = setInterval(() => {
      if ((!document.hidden || preferences.notify === '1') && !lock.current) reload()
    }, 3000)
    const visible = () => {
      if (!document.hidden && !lock.current) reload()
    }
    document.addEventListener('visibilitychange', visible)
    return () => {
      clearInterval(interval)
      window.removeEventListener('hashchange', hash)
      document.removeEventListener('visibilitychange', visible)
    }
  }, [])
  useEffect(() => {
    if (['home', 'profile', 'welcome'].includes(page)) hub.last = page
    document.querySelector('main')?.focus({ preventScroll: true })
    document.title =
      (document.querySelector('h1')?.textContent || 'Ana sayfa') + ' · Engelsiz Köprü'
  }, [route, d?.me?.id, !d])
  useEffect(() => {
    if (d || error) appReady()
  }, [!d, error])
  if (!d && !error) return <p className="sr" role="status">Yükleniyor…</p>
  if (!d)
    return (
      <div className="loading" data-page="loading">
        <h1 className="logo">
          <img src="logo.svg" alt="" />
          <span>
            Engelsiz <b>Köprü</b>
          </span>
        </h1>
        <button className="primary" onClick={reload}>
          Denemeyi yeniden aç
        </button>
      </div>
    )
  return (
    <Context.Provider value={{ d, act, go, toast, busy, reload }}>
      <a
        className="skip"
        href="#main"
        onClick={(e) => {
          e.preventDefault()
          document.querySelector('main')?.focus()
        }}
      >
        İçeriğe atla
      </a>
      <StatusBar />
      {offline && (
        <div className="offline" role="alert">
          Veri okunamadı. Yeniden deneniyor…
        </div>
      )}
      <main
        tabIndex={-1}
        id="main"
        data-page={page}
        key={route + ':' + d.me?.id + ':' + d.demo}
      >
        <Content page={page} id={Number(n)} />
      </main>
      {d.me && <TabBar page={page} />}
      <div className={message ? 'toast' : ''} role="status" aria-live="polite">
        {message}
      </div>
      <AskHost />
    </Context.Provider>
  )
}
document.documentElement.classList.toggle('large', Number(preferences.size) > 110)
document.documentElement.style.fontSize = (preferences.size || '100') + '%'
document.documentElement.classList.toggle('contrast', preferences.contrast === '1')
createRoot(document.getElementById('root')!).render(<App />)
