import { Bell, CalendarClock, ChevronRight, Hand, Settings, ShieldCheck, Video } from 'lucide-react'
import { levels } from '../common'
import { AccessButton, Avatar, useApp } from './core'

export function HomeTop() {
  const { d, go } = useApp(),
    u = d.me
  const unseen = d.alerts.some((a) => !a.seen)
  return (
    <div className="homeTop">
      <a href="#profile" aria-label="Profilim">
        <Avatar p={u} />
      </a>
      <h1>
        <small>Merhaba, </small>
        {u.role === 'org' ? u.name : u.name.split(' ')[0]}
      </h1>
      <button
        className="round"
        aria-label={unseen ? 'Bildirimler, okunmamış bildirim var' : 'Bildirimler'}
        onClick={() => go('alerts')}
      >
        <Bell size={22} />
        {unseen && <i />}
      </button>
      <AccessButton />
    </div>
  )
}
export function Hero() {
  const { d, go, act, busy } = useApp(),
    u = d.me
  if (u.role === 'vol')
    return (
      <button
        className="hero"
        role="switch"
        aria-checked={u.available}
        disabled={busy}
        onClick={() =>
          !u.point && u.mode !== 'video'
            ? go('edit')
            : act('profile', { ...u, available: !u.available })
        }
      >
        <span className="heroIcon">
          <Hand size={24} />
        </span>
        <span className="grow">
          <strong>{u.available ? 'Müsaitim' : 'Müsait değilim'}</strong>
          <small>
            {u.available ? 'Sana uygun talepler gösteriliyor' : 'Talepleri görmek için aç'}
          </small>
        </span>
        <span className="knob" />
      </button>
    )
  return (
    <button className="hero" onClick={() => go('new')}>
      <svg className="bridgeArt" viewBox="0 0 170 96" preserveAspectRatio="none" fill="none" aria-hidden="true">
        <path d="M0 101 Q103 -33 204 65 M0 116 Q103 -8 204 84" />
        <path d="M44 51v15 M65 35v16 M86 24v16 M107 18v16 M128 17v16 M149 21v15" />
        <path className="bridgeLight" pathLength="1" d="M0 101 Q103 -33 204 65" />
      </svg>
      <span className="heroIcon">
        <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
          <circle cx="14" cy="14" r="6" fill="currentColor" />
          <path
            d="M14 2.5v2.6M14 22.9v2.6M2.5 14h2.6M22.9 14h2.6M5.9 5.9l1.8 1.8M20.3 20.3l1.8 1.8M5.9 22.1l1.8-1.8M20.3 7.7l1.8-1.8"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      </span>
      <span className="grow">
        <strong>Şimdi destek iste</strong>
        <small>TİD gönüllüsü ile hemen eşleş</small>
      </span>
      <span className="heroGo">
        <ChevronRight size={22} />
      </span>
    </button>
  )
}
function PlanArt() {
  const cells = Array.from({ length: 28 }, (_, i) => i)
  return (
    <svg className="art planArt" viewBox="0 0 150 58" aria-hidden="true">
      <path
        pathLength="1"
        d="M1 48c10-7 16 5 26-3s14-15 26-6 22-14 34-22"
        fill="none"
        stroke="#c9ccda"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <rect x="90" y="2" width="58" height="54" rx="6" fill="#fff" stroke="#e6e8f0" />
      <path
        d="m100 9-2.5 2.5L100 14M138 9l2.5 2.5L138 14"
        fill="none"
        stroke="#4b5066"
        strokeWidth="1.2"
      />
      <rect x="94" y="30.2" width="36" height="6.6" rx="3.3" fill="#dfe6ff" />
      {cells.map((i) => (
        <circle
          key={i}
          cx={98 + (i % 7) * 7}
          cy={25 + Math.floor(i / 7) * 8.5}
          r={i === 11 ? 3.6 : 1.1}
          className={i === 11 ? 'planDate' : undefined}
          fill={i === 11 ? '#1d3fbb' : '#b9bdcd'}
        />
      ))}
    </svg>
  )
}
function VideoArt() {
  return (
    <svg className="art videoArt" viewBox="0 0 150 58" aria-hidden="true" strokeLinecap="round">
      <path d="M1 29h40M109 29h40" stroke="#cfd2de" strokeWidth="1.5" />
      {[6, 12, 8, 18, 28, 22, 10, 16, 8, 12, 5].map((h, i) => (
        <path
          key={i}
          style={{ animationDelay: 280 + i * 38 + 'ms' }}
          d={`M${47 + i * 5.6} ${29 - h / 2}v${h}`}
          stroke={h > 16 ? '#22242c' : '#a3a7ba'}
          strokeWidth="2"
        />
      ))}
    </svg>
  )
}
const proofText = {
  verified: 'Onaylandı',
  review: 'İncelemede',
  none: 'Belge bekleniyor',
  rejected: 'Onaylanmadı',
}
export function Services() {
  const { d, go } = useApp(),
    u = d.me
  const items =
    u.role === 'vol'
      ? [
          {
            to: 'edit',
            label: 'Tercihler',
            hint: u.radius + ' km · ' + levels[u.level],
            icon: Settings,
          },
          { to: 'proof', label: 'Doğrulama', hint: proofText[u.status], icon: ShieldCheck },
        ]
      : [
          {
            to: 'plan',
            label: 'Destek planla',
            hint: 'İleri bir tarih seç',
            icon: CalendarClock,
            art: <PlanArt />,
          },
          {
            to: 'video',
            label: 'Görüntülü destek',
            hint: 'Uzaktan canlı destek al',
            icon: Video,
            art: <VideoArt />,
          },
        ]
  return (
    <section>
      <div className="sectionHead">
        <h2>Hizmetler</h2>
      </div>
      <div className="services">
        {items.map((x, i) => (
          <button key={x.to} className={'card ' + (i ? '' : 'accent')} onClick={() => go(x.to)}>
            <x.icon size={26} />
            <strong>{x.label}</strong>
            <small>{x.hint}</small>
            {'art' in x && x.art}
          </button>
        ))}
      </div>
    </section>
  )
}
