import { createContext, useContext, ReactNode } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  BadgeCheck,
  MapPin,
  Hospital,
  Shield,
  Scale,
  Landmark,
  Bus,
  ShoppingBag,
  GraduationCap,
  Sun,
  Building2,
  Video,
  MessageCircle,
  MessageSquareMore,
  HeartHandshake,
  Info,
} from 'lucide-react'
import { levels } from '../common'
import { AccessIcon } from './ui'
export type Point = [number, number]
export type Person = {
  id: number
  name: string
  role: 'user' | 'vol' | 'org' | 'admin'
  verified: boolean
  level: number
  count: number
  bio: string
  /** The version of the photo, or 0 without one. */
  photo: number
}
export type Me = Person & {
  area: string
  point: Point | null
  status: string
  email: string
  phone: string
  passwordless: boolean
  available: boolean
  mode: string
  radius: number
  categories: string[]
  hasProof: boolean
}
export type Ticket = {
  id: number
  category: string
  state: string
  mode: string
  start: number
  duration: number
  priority: number
  created: number
  matched: number
  ended: number
  expired: boolean
  finish?: 'mine' | 'theirs'
  feedback?: 'open' | 'sent'
  range?: string
  minutes?: number
  radius: number
  candidates: number
  area: string
  place: string
  note: string
  shared: boolean
  point: Point
  peer: Person | null
  unread: number
  last: number
  /** Only for the person looking: pinned to the top of their messages. */
  chatPinned?: boolean
  /** Deleted by the person looking and nothing new since. */
  chatDeleted?: boolean
}
export type Data = {
  me: Me
  demo: boolean
  demoEnabled: boolean
  providers?: string[]
  joining?: { provider: string; name: string; email: string; exists: boolean }
  requests: Ticket[]
  nearby: Ticket[]
  alerts: any[]
  stats: any
  blocks: any[]
  cards: any[]
  programs: any[]
  users: any[]
  reports: any[]
  audit: any[]
  feedback: any[]
  ice: RTCIceServer[]
  call: { id: number; peer: Person; seq: number } | null
  pushKey: string | null
  tid: string[]
  ai: boolean
}
type Env = {
  d: Data
  go: (url: string) => void
  act: (action: string, body?: any, next?: string, msg?: string) => Promise<any>
  toast: (msg: string) => void
  busy: boolean
  reload: () => Promise<void>
}
export const Context = createContext<Env>(null!)
export const useApp = () => useContext(Context)
export async function api(action: string, body?: any) {
  const res = await fetch(
    '/api/' + action,
    body
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }
      : {},
  )
  const data = await res.json()
  if (!res.ok) throw new Error(data.error || 'İşlem tamamlanamadı.')
  return data
}
export const time = (n: number) =>
  new Date(n).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })
export function day(n: number) {
  const today = new Date(),
    tomorrow = new Date()
  tomorrow.setDate(today.getDate() + 1)
  const date = new Date(n)
  return date.toDateString() === today.toDateString()
    ? 'Bugün'
    : date.toDateString() === tomorrow.toDateString()
      ? 'Yarın'
      : date.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })
}
export function localDate(n: number) {
  const d = new Date(n)
  return new Date(n - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}
export const statuses = {
  search: 'Gönüllü aranıyor',
  pending: 'Onay bekliyor',
  active: 'Eşleşti',
  done: 'Tamamlandı',
  cancel: 'İptal edildi',
}
export const statusText = (t: Ticket) => (t.expired ? 'Süresi doldu' : statuses[t.state])
export const openTicket = (t: Ticket) => ['search', 'pending', 'active'].includes(t.state)
export const categoryName = (c: string) => c.slice(0, 1) + c.slice(1).toLocaleLowerCase('tr')
// The menu page last visited, so shared screens return to where they were opened from.
export const hub = { last: 'home' }
export const categoryIcons = [
  Hospital,
  Shield,
  Scale,
  Landmark,
  Building2,
  GraduationCap,
  Landmark,
  ShoppingBag,
  Bus,
  Sun,
  HeartHandshake,
]
export function AccessButton() {
  const { go } = useApp()
  return (
    <button className="round" aria-label="Erişilebilirlik ayarları" onClick={() => go('access')}>
      <AccessIcon />
    </button>
  )
}
/** The shortcuts shown before signing in: cards are useful without an account. */
export function QuickAccess() {
  const { go } = useApp()
  return (
    <div className="quickAccess">
      <button className="round" aria-label="İletişim kartları" onClick={() => go('cards')}>
        <MessageSquareMore size={23} />
      </button>
      <AccessButton />
    </div>
  )
}
export function Title({ children, back = 'home' }: { children: ReactNode; back?: string }) {
  const { go } = useApp()
  return (
    <div className="bar">
      <button className="round" aria-label="Geri" onClick={() => go(back)}>
        <ChevronLeft size={24} />
      </button>
      <h1>{children}</h1>
      <AccessButton />
    </div>
  )
}
/** The heading of a main tab, with an optional action beside it. */
export function TabTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  const { go } = useApp()
  return (
    <>
      <button className="backLink" aria-label="Ana sayfaya dön" onClick={() => go('home')}>
        <ChevronLeft size={24} />
      </button>
      <div className="tabTitle">
        <h1>{children}</h1>
        {action}
      </div>
    </>
  )
}
export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="card empty">
      <span className="symbol">
        <HeartHandshake size={26} />
      </span>
      <p>{children}</p>
    </div>
  )
}
export function Note({ children }: { children: ReactNode }) {
  return (
    <div className="note">
      <Info size={18} />
      <div>{children}</div>
    </div>
  )
}
export function Warning() {
  return (
    <Note>
      Gönüllü desteği resmî veya profesyonel tercümanın yerini tutmaz. Acil durumlarda{' '}
      <a href="#emergency">112’ye ulaş</a>.
    </Note>
  )
}
export function Avatar({ p }: { p: Person }) {
  const { d } = useApp(),
    sample = d.demo && p.id <= 2
  if (p.photo) return <img className="avatar" src={'/api/photo?id=' + p.id + '&v=' + p.photo} alt="" />
  return (
    <span aria-hidden="true" className={'avatar ' + (sample ? 'pic' + p.id : '')}>
      {!sample &&
        p.name
          .split(' ')
          .slice(0, 2)
          .map((w) => w.charAt(0))
          .join('')
          .toLocaleUpperCase('tr')}
    </span>
  )
}
export const roleName = (p: Person) => (p.role === 'vol' ? 'TİD Gönüllüsü' : 'Destek alan')
export function Verified({ size = 18 }: { size?: number }) {
  return <BadgeCheck className="verified" role="img" aria-label="Doğrulanmış" size={size} />
}
export function Peer({ p, full = false }: { p: Person; full?: boolean }) {
  return (
    <div className="peer">
      <Avatar p={p} />
      <div>
        <strong>
          {p.name} {p.verified && <Verified />}
        </strong>
        <small>
          {roleName(p)}
          {p.role === 'vol' && full ? ' · ' + levels[p.level] + ' · ' + p.count + ' destek' : ''}
        </small>
      </div>
    </div>
  )
}
/** One row of a grouped list. Rows sit inside an element with the "group" class. */
export function Tile({ icon: Icon, label, sub, to, badge, tone = '', onClick }: any) {
  const { go } = useApp()
  return (
    <button className={'tile ' + tone} onClick={onClick || (() => go(to))}>
      <span className={'tileIcon ' + (badge ? 'badged' : '')}>
        <Icon size={23} />
      </span>
      <span className="grow">
        <strong>{label}</strong>
        {sub && <small>{sub}</small>}
      </span>
      <ChevronRight className="chev" size={20} />
    </button>
  )
}
export function StatusPill({ r }: { r: Ticket }) {
  return <span className={'pill ' + r.state}>{statusText(r)}</span>
}
export function Row({ r }: { r: Ticket }) {
  const { go } = useApp()
  const visit = () => go('detail/' + r.id)
  const info = r.place || r.range || (r.mode === 'video' ? 'Görüntülü destek' : 'Yüz yüze destek')
  if (!openTicket(r))
    return (
      <button className="card past" onClick={visit}>
        <small>
          Geçmiş Talep ·{' '}
          {new Date(r.start).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })}
        </small>
        <strong>{categoryName(r.category)}</strong>
        <small>{info}</small>
        <small>
          {r.peer && <b>{r.peer.name} · </b>}
          {statusText(r)}
        </small>
      </button>
    )
  return (
    <article className="card request">
      <button className="requestBody" onClick={visit}>
        <span className="line">
          <span className="when">
            {day(r.start)} {time(r.start)}
          </span>
          <StatusPill r={r} />
          {!!r.priority && <span className="pill urgent">Öncelikli</span>}
        </span>
        <strong>{categoryName(r.category)}</strong>
        <small>
          {r.mode === 'video' ? <Video size={17} /> : <MapPin size={17} />}
          <span>
            {info} · {r.duration} dk
          </span>
        </small>
      </button>
      {r.peer && (
        <>
          <hr />
          <Peer p={r.peer} />
        </>
      )}
      {r.state === 'active' ? (
        <button className="primary" onClick={() => go('chat/' + r.id)}>
          <MessageCircle size={20} />
          Mesaj gönder
        </button>
      ) : (
        <button className={r.state === 'pending' ? 'primary' : 'outline'} onClick={visit}>
          {r.state === 'pending' ? 'Eşleşmeyi incele' : 'Ayrıntıları gör'}
        </button>
      )}
    </article>
  )
}
export function List({ rows, empty }: { rows: Ticket[]; empty?: string }) {
  return rows.length ? (
    <div className="stack">
      {rows.map((r) => (
        <Row key={r.id} r={r} />
      ))}
    </div>
  ) : (
    <Empty>{empty || 'Burada henüz bir talep yok.'}</Empty>
  )
}
export function Options({ items, value, set, className = '' }: any) {
  return (
    <div className={'options ' + className}>
      {items.map(([v, label]) => (
        <button type="button" key={v} onClick={() => set(v)} aria-pressed={v === value}>
          {label}
        </button>
      ))}
    </div>
  )
}
export function Submit({
  children,
  className = '',
  wait = 'Kaydediliyor…',
}: {
  children: ReactNode
  className?: string
  wait?: string
}) {
  const { busy } = useApp()
  return (
    <button className={'primary ' + className} type="submit" disabled={busy}>
      {busy ? wait : children}
    </button>
  )
}
