import { useState, useRef, useEffect } from 'react'
import {
  Accessibility,
  UserRound,
  MessageSquareMore,
  LogOut,
  CircleHelp,
  ShieldCheck,
  Volume2,
  VolumeX,
  X,
  Trash2,
  Mic,
  MessageSquare,
  Phone,
  Bell,
  MessageCircle,
  CalendarCheck,
  ChevronRight,
  HeartHandshake,
  Languages,
  MapPin,
  Plus,
  TriangleAlert,
  ExternalLink,
} from 'lucide-react'
import { roles } from '../common'
import { MeCard } from './photo'
import { useSpeech } from './speech'
import {
  disablePush,
  enablePush,
  install,
  installed,
  isApplePhone,
  pushOn,
  pushSupported,
} from './push'
import { Tid } from './tid'
import { LegalText } from './auth'
import { ask, Field, PasswordField } from './ui'
import { canVibrate, sample, vibrate as pulse } from './ring'
import {
  useApp,
  Title,
  Tile,
  Note,
  Options,
  Warning,
  day,
  time,
  Empty,
  api,
  hub,
} from './core'
function ShieldLock({ size = 24 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 2.5 20 5.5V12c0 5-3.5 8-8 9.5C7.5 20 4 17 4 12V5.5Z" />
      <path d="M10 11V9.5a2 2 0 0 1 4 0V11" />
      <rect x="8.5" y="11" width="7" height="5" rx="1" fill="currentColor" />
    </svg>
  )
}
export function Profile() {
  const { d, act } = useApp(),
    u = d.me
  return (
    <div className="stack">
      <Title>Profil</Title>
      <MeCard />
      {d.demo && (
        <section aria-labelledby="rolesTitle">
          <p className="overline">Deneme alanı / Hesap değiştir</p>
          <h2 id="rolesTitle">Rol Seçimi</h2>
          <div className="roles">
            {Object.values(roles).map((x, i) => (
              <button
                key={x}
                className={u.id === i + 1 ? 'primary' : 'outline'}
                aria-pressed={u.id === i + 1}
                onClick={() => act('switch', { id: i + 1 }, 'home')}
              >
                {x}
              </button>
            ))}
          </div>
        </section>
      )}
      <div className="group">
        <Tile icon={UserRound} badge label="Profil ve tercihler" to="edit" />
        {['org', 'vol'].includes(u.role) && (
          <Tile icon={ShieldCheck} label="Doğrulama" to="proof" />
        )}
        <Tile icon={Accessibility} label="Erişilebilirlik" to="access" />
        <Tile icon={MessageSquareMore} label="İletişim kartları" to="cards" />
        <Tile icon={ShieldLock} label="Gizlilik ve güvenlik" to="privacy" />
        <Tile icon={CircleHelp} label="Yardım merkezi" to="help" />
      </div>
      <button className="primary" onClick={() => act('logout', {}, 'login')}>
        <LogOut size={20} />
        Çıkış yap
      </button>
    </div>
  )
}
export function Privacy() {
  const { d, act } = useApp()
  return (
    <div className="stack">
      <Title back="profile">Gizlilik ve güvenlik</Title>
      <details className="card">
        <summary>Koşullar ve aydınlatma metni</summary>
        <LegalText />
      </details>
      {(['user', 'vol'].includes(d.me.role) || d.me.point) && (
        <div className="group">
          <Tile
            icon={MapPin}
            label="Kayıtlı konum"
            sub={d.me.area || 'Konum kaydedilmedi'}
            to="location"
          />
        </div>
      )}
      <section>
        <h2>Engellenen kişiler</h2>
        {d.blocks.length ? (
          <div className="group">
            {d.blocks.map((x) => (
              <div className="tile" key={x.id}>
                <strong className="grow">{x.name}</strong>
                <button className="outline small" onClick={() => act('unblock', { id: x.id })}>
                  Engeli kaldır
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="card">Engellenmiş kişi yok.</p>
        )}
      </section>
      {!d.demo && d.me.role !== 'admin' && (
        <details className="card">
          <summary>Hesabımı ve verilerimi sil</summary>
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault()
              const proof = Object.fromEntries(new FormData(e.currentTarget))
              if (
                await ask(
                  'Hesap ve ilişkili kayıtlar kalıcı olarak silinsin mi? Bu işlem geri alınamaz.',
                  'Kalıcı olarak sil',
                  true,
                )
              )
                act('delete', proof, 'login', 'Hesap silindi.')
            }}
          >
            <p>
              Bu işlem geri alınamaz. Taleplerin, belgelerin, başvuruların ve karşılıklı mesaj
              geçmişin de silinir. Gönüllü olarak verdiğin destekler, adın olmadan karşı tarafın
              geçmişinde kalır. Şikâyet kayıtları saklanır.
            </p>
            {d.me.passwordless ? (
              <Field
                label="Onaylamak için e-posta adresini yaz"
                type="email"
                name="email"
                autoComplete="off"
                required
              />
            ) : (
              <PasswordField autoComplete="current-password" />
            )}
            <button className="danger">Kalıcı olarak sil</button>
          </form>
        </details>
      )}
      {d.demo && <Note>Deneme alanı çıkış yaptığında silinir.</Note>}
    </div>
  )
}
function PhoneSettings() {
  const { d, toast } = useApp()
  const [on, setOn] = useState(!!d.me && pushOn(d.me)),
    [busy, setBusy] = useState(false),
    [, refresh] = useState(0)
  useEffect(() => {
    const update = () => refresh((x) => x + 1)
    window.addEventListener('installable', update)
    return () => window.removeEventListener('installable', update)
  }, [])
  async function toggle() {
    setBusy(true)
    try {
      if (on) await disablePush(d.me)
      else await enablePush(d.me, d.pushKey!)
      setOn(!on)
    } catch (e: any) {
      toast(e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <section>
      <h2>Telefonda kullanım</h2>
      <div className="card stack">
      {installed ? (
        <p>Uygulama bu cihaza kurulu.</p>
      ) : install.prompt ? (
        <button className="outline" onClick={() => install.prompt.prompt()}>
          Uygulamayı cihaza kur
        </button>
      ) : (
        <p>
          {isApplePhone
            ? 'Safari’de Paylaş düğmesine, sonra Ana Ekrana Ekle’ye dokun. Bildirimler, uygulama ana ekrandan açılınca kullanılabilir.'
            : 'Tarayıcı menüsündeki Uygulamayı yükle veya Ana ekrana ekle seçeneğiyle cihazına kurabilirsin.'}
        </p>
      )}
      {d.pushKey && pushSupported ? (
        <label className="check toggle">
          <input type="checkbox" checked={on} disabled={busy} onChange={toggle} />
          Uygulama kapalıyken de mesaj, arama ve talep bildirimi gönder
        </label>
      ) : d.demo ? (
        <p>Uygulama kapalıyken bildirim almak için gerçek hesapla giriş yap.</p>
      ) : (
        d.pushKey && <p>Bu tarayıcı uygulama kapalıyken bildirim desteklemiyor.</p>
      )}
      </div>
    </section>
  )
}
export function Access() {
  const [notify, N] = useState(
    localStorage.notify === '1' &&
      'Notification' in window &&
      Notification.permission === 'granted',
  )
  const { toast } = useApp()
  const [size, S] = useState(localStorage.size || '100'),
    [contrast, C] = useState(localStorage.contrast === '1'),
    [vibrate, V] = useState(localStorage.vibrate !== '0'),
    [ringtone, R] = useState(localStorage.ringtone !== '0')
  return (
    <div className="stack">
      <Title back={hub.last}>Erişilebilirlik</Title>
      <section>
        <h2>Yazı boyutu</h2>
        <Options
          items={['100', '115', '130', '150'].map((x) => [x, '%' + x])}
          value={size}
          set={(x) => {
            S(x)
            localStorage.size = x
            document.documentElement.style.fontSize = x + '%'
            document.documentElement.classList.toggle('large', Number(x) > 110)
          }}
        />
        <p className="card sample">Yazılar bu boyutta görünecek.</p>
      </section>
      <section>
        <h2>Görünüm ve bildirimler</h2>
        <div className="card toggles">
        <label className="check toggle">
          <input
            type="checkbox"
            checked={contrast}
            onChange={() => {
              C(!contrast)
              localStorage.contrast = +!contrast
              document.documentElement.classList.toggle('contrast', !contrast)
            }}
          />
          Yüksek kontrast
        </label>
        <label className="check toggle">
          <input
            type="checkbox"
            checked={ringtone}
            onChange={() => {
              R(!ringtone)
              localStorage.ringtone = +!ringtone
              if (!ringtone) sample()
            }}
          />
          Görüntülü aramalarda zil sesi
        </label>
        {canVibrate() ? (
          <label className="check toggle">
            <input
              type="checkbox"
              checked={vibrate}
              onChange={() => {
                V(!vibrate)
                localStorage.vibrate = +!vibrate
                if (!vibrate) pulse(100)
              }}
            />
            Yeni bildirimlerde ve aramalarda titreşim
          </label>
        ) : (
          <p>Bu tarayıcı titreşim desteklemiyor.</p>
        )}
        {'Notification' in window && (
          <label className="check toggle">
            <input
              type="checkbox"
              checked={notify}
              onChange={async () => {
                if (!notify && (await Notification.requestPermission()) !== 'granted')
                  return toast('Tarayıcı bildirimlerine izin verilmedi.')
                N(!notify)
                localStorage.notify = +!notify
              }}
            />
            Uygulama açıkken tarayıcı bildirimi göster
          </label>
        )}
        </div>
      </section>
      <PhoneSettings />
      <small>
        Tercihler bu tarayıcıya kaydedilir. Hareket azaltma için cihaz ayarların kullanılır.
      </small>
    </div>
  )
}
// This card also opens a writing area for the other person.
const writeHere = 'Lütfen bu ekrana yazın.'
const phrases = [
  'İşitme engelliyim.',
  'Türk İşaret Dili kullanıyorum.',
  'Lütfen benimle yazarak iletişim kurun.',
  'Sizi duyamıyorum.',
  'Bir tercümana ihtiyacım var.',
  writeHere,
  'Yardımınıza ihtiyacım var.',
]
function ReadAloud({ text, speech, className, label = 'Sesli oku' }) {
  return (
    <div className="readAloud">
      <button
        className={className}
        disabled={!text.trim()}
        onClick={() => (speech.reading ? speech.stop() : speech.read(text))}
      >
        {speech.reading ? <VolumeX /> : <Volume2 />}
        {speech.reading ? 'Okumayı durdur' : label}
      </button>
      <p className="speechNote" role="status">
        {speech.note}
      </p>
    </div>
  )
}
export function Cards() {
  const { d, act, busy } = useApp(),
    [text, set] = useState(''),
    [reply, write] = useState(''),
    area = useRef<HTMLTextAreaElement>(null),
    dialog = useRef<HTMLDialogElement>(null),
    speech = useSpeech()
  function show(t) {
    set(t)
    dialog.current?.showModal()
    speech.read(t)
  }
  return (
    <div className="stack">
      <Title back={hub.last}>İletişim kartları</Title>
      <p>Bir ifadeye dokun: ekranda büyük görünür ve sesli okunur.</p>
      {d.me && (
        <form
          className="composer"
          onSubmit={async (e) => {
            e.preventDefault()
            const f = e.currentTarget
            if (await act('card', { text: new FormData(f).get('text') })) f.reset()
          }}
        >
          <input
            aria-label="Yeni kart metni"
            name="text"
            maxLength={180}
            required
            placeholder="Kendi ifaden…"
          />
          <button className="primary square" aria-label="Kart ekle" disabled={busy}>
            <Plus size={24} />
          </button>
        </form>
      )}
      <div className="group">
        {[...(d.cards || []), ...phrases.map((content) => ({ content }))].map((x) => (
          <div className="tile phrase" key={x.id || x.content}>
            <button className="grow" onClick={() => show(x.content)}>
              <strong>{x.content}</strong>
              {!x.id && <ChevronRight className="chev" size={20} />}
            </button>
            {x.id && (
              <button
                className="iconBtn"
                aria-label={'Kartı sil: ' + x.content}
                onClick={() => act('removeCard', { id: x.id })}
              >
                <Trash2 size={20} />
              </button>
            )}
          </div>
        ))}
      </div>
      <dialog
        className={'bigCard' + (text === writeHere ? ' writing' : '')}
        ref={dialog}
        onClose={speech.stop}
      >
        <div>
          <button className="round" aria-label="Kapat" onClick={() => dialog.current?.close()}>
            <X size={24} />
          </button>
          <strong>{text}</strong>
          {text === writeHere && (
            <>
              <textarea
                ref={area}
                aria-label="Buraya yaz"
                placeholder="Buraya yazın…"
                maxLength={2000}
                value={reply}
                onChange={(e) => write(e.target.value)}
              />
              <button
                className="outline pillBtn"
                disabled={!reply}
                onClick={() => {
                  write('')
                  area.current?.focus()
                }}
              >
                Yazıyı temizle
              </button>
            </>
          )}
          {text === writeHere && reply.trim() ? (
            <ReadAloud
              text={reply}
              speech={speech}
              className="primary pillBtn"
              label="Yazılanı sesli oku"
            />
          ) : (
            <ReadAloud text={text} speech={speech} className="primary pillBtn" />
          )}
        </div>
      </dialog>
    </div>
  )
}
export const Recognition =
  (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
export function Tools() {
  const { d, toast } = useApp()
  const [text, T] = useState(''),
    [result, R] = useState(''),
    [listening, L] = useState(false),
    [busy, B] = useState(false)
  const rec = useRef<any>(null),
    speech = useSpeech()
  useEffect(
    () => () => {
      rec.current?.abort()
    },
    [],
  )
  async function record() {
    if (listening) return rec.current?.stop()
    if (
      !(await ask(
        'Ses, tarayıcının konuşma hizmetine iletilebilir. Konuşan kişinin izni var mı?',
        'İzni var, başlat',
      ))
    )
      return
    const r = (rec.current = new Recognition())
    r.lang = 'tr-TR'
    r.continuous = true
    r.interimResults = false
    r.onresult = (e) => T((old) => old + ' ' + e.results[e.resultIndex][0].transcript)
    r.onerror = () => toast('Konuşma tanınamadı. İzinleri veya desteği kontrol et.')
    r.onend = () => L(false)
    r.start()
    L(true)
  }
  async function assist(purpose) {
    if (!text.trim()) return toast('Önce metin gir.')
    if (
      !(await ask('Metin sunucudaki yerel dil modeline iletilecek. Devam edilsin mi?', 'Devam et'))
    )
      return
    B(true)
    try {
      R((await api('assist', { text, purpose, consent: true, actor: d.me.id })).text)
    } catch (e: any) {
      toast(e.message)
    } finally {
      B(false)
    }
  }
  return (
    <div className="stack">
      <Title back="help">İletişim araçları</Title>
      <div className="card stack">
        <label>
          Metin veya soru
          <textarea rows={5} value={text} onChange={(e) => T(e.target.value)} maxLength={2000} />
        </label>
        <div className="stack tight">
          {Recognition ? (
            <button className="outline" onClick={record}>
              <Mic />
              {listening ? 'Dinlemeyi durdur' : 'Konuşmayı yazıya çevir'}
            </button>
          ) : (
            <p>Tarayıcı konuşma tanımayı desteklemiyor.</p>
          )}
          <ReadAloud text={text} speech={speech} className="outline" />
        </div>
        <Note>
          Otomatik sonuçlar yanlış olabilir. Yapay zekâ profesyonel tercümanın yerini tutmaz. Hassas
          bilgi girme.
        </Note>
        {d.ai ? (
          <>
            <button disabled={busy} className="primary" onClick={() => assist('simplify')}>
              Metni sadeleştir
            </button>
            <button disabled={busy} className="outline" onClick={() => assist('guide')}>
              Uygulama asistanına sor
            </button>
            <p role="status">{busy ? 'Yanıt hazırlanıyor…' : result}</p>
          </>
        ) : (
          <p>
            Yerel yapay zekâ modeli bağlı değil. Sadeleştirme ve yazılı asistan şu anda kapalı.{' '}
            <a href="#help">Kullanım rehberini aç</a>
          </p>
        )}
      </div>
    </div>
  )
}
const steps = [
  [
    'Talep oluştur',
    'Ana sayfadan “Şimdi destek iste” veya “Destek planla” seçeneğine dokun. Kategori, zaman ve destek türünü belirt. Yüz yüze destek için konum seç.',
  ],
  [
    'Gönüllüyü tanı',
    'Gönüllü kabul ettiğinde Taleplerim’den profilini incele. Eşleşmeyi onayla veya başka gönüllü ara.',
  ],
  [
    'İletişime geç',
    'Mesajlar’dan yazış, işaret diliyle video mesaj gönder veya görüntülü görüşme başlat. Destek bitince talebin ayrıntılarından tamamla ve nasıl geçtiğini bildir.',
  ],
]
export function Help() {
  const { d } = useApp()
  return (
    <div className="stack">
      <Title back={hub.last}>Yardım merkezi</Title>
      <Tid topic="genel" />
      <section>
        <h2>Nasıl çalışır?</h2>
        <ol className="card steps">
          {steps.map(([a, b]) => (
            <li key={a}>
              <h3>{a}</h3>
              <p>{b}</p>
            </li>
          ))}
        </ol>
      </section>
      <div className="card">
        <h3>Gönüllü nasıl olurum?</h3>
        <p>
          Gönüllü rolüyle kayıt ol. Profilinden seviyeni, mesafeni ve konumunu ayarla. Müsaitliğini
          aç. Hassas kategoriler için doğrulama gerekir.
        </p>
      </div>
      <Warning />
      <div className="group">
        {d.me && (
          <>
            <Tile icon={MessageSquareMore} label="İletişim kartları" to="cards" />
            <Tile icon={Languages} label="İletişim araçları ve asistan" to="tools" />
          </>
        )}
        <Tile icon={Accessibility} label="Erişilebilirlik" to="access" />
        {d.me && <Tile icon={HeartHandshake} label="Sosyal etki" to="impact" />}
        <Tile icon={TriangleAlert} label="Acil durum" to="emergency" tone="alarm" />
      </div>
    </div>
  )
}
export function Emergency() {
  const { d } = useApp()
  return (
    <div className="stack">
      <Title back={d.me ? 'home' : 'welcome'}>Acil durum</Title>
      <div className="card stack alarmCard">
        <span className="symbol">
          <TriangleAlert size={26} />
        </span>
        <h2>Engelsiz Köprü acil yardım hizmeti değildir.</h2>
        <p>
          Türkiye’de acil bir durum varsa mümkünse 112’yi ara. Konuşamıyorsan 112’ye SMS
          gönderebilirsin. İlk mesaja açık adresini, konumunu ve ne olduğunu yaz.
        </p>
        <a className="danger solid" href="sms:112">
          <MessageSquare size={20} />
          112’ye SMS yaz
        </a>
        <a className="outline" href="tel:112">
          <Phone size={20} />
          112’yi ara
        </a>
      </div>
      <div className="group">
        {[
          ['https://112.gov.tr/engelsiz-112-projesi', 'Engelsiz 112', 'Görüntülü yardım bilgisi'],
          ['https://112.gov.tr/112-sms-ihbarlari', '112 SMS', 'SMS ile ihbar bilgisi'],
        ].map(([url, label, hint]) => (
          <a className="tile" key={url} href={url}>
            <span className="grow">
              <strong>{label}</strong>
              <small>{hint}</small>
            </span>
            <ExternalLink className="chev" size={18} />
          </a>
        ))}
      </div>
    </div>
  )
}
export function Alerts() {
  const { d, act, go } = useApp()
  const isChat = (a) => a.title.includes('mesaj') || a.title.includes('görüşme')
  return (
    <div className="stack">
      <Title>Bildirimler</Title>
      {d.alerts.some((x) => !x.seen) && (
        <button className="link end" onClick={() => act('seen')}>
          Tümünü okundu işaretle
        </button>
      )}
      {!d.alerts.length ? (
        <Empty>Yeni bildirimin yok.</Empty>
      ) : (
        <div className="group">
          {d.alerts.map((a) => {
            const Icon = !a.rid ? Bell : isChat(a) ? MessageCircle : CalendarCheck
            return (
              <button
                className={'tile notice ' + (a.seen ? '' : 'new')}
                key={a.id}
                onClick={() => go(a.rid ? (isChat(a) ? 'chat/' : 'detail/') + a.rid : 'profile')}
              >
                <span className="symbol">
                  <Icon size={20} />
                </span>
                <span className="grow">
                  {!a.seen && <span className="sr">Yeni: </span>}
                  <strong>{a.title}</strong>
                  <small>
                    {day(a.sent)} {time(a.sent)}
                  </small>
                </span>
                {!a.seen && <i className="dot" />}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
export function Impact() {
  const { d } = useApp(),
    s = d.stats
  return (
    <div className="stack">
      <Title back={['user', 'vol'].includes(d.me.role) ? 'help' : 'home'}>Sosyal etki</Title>
      <div className="hero still">
        <span className="heroIcon">
          <HeartHandshake size={24} />
        </span>
        <span className="grow">
          <strong>{s.done} tamamlanan destek</strong>
          <small>
            {d.demo ? 'Yalnızca bu deneme alanındaki kayıtlar' : 'Birlikte sağladığımız destek'}
          </small>
        </span>
      </div>
      <dl className="stats">
        {[
          ['Gönüllü', s.vol],
          ['Destek süresi', Math.round(s.time / 60000) + ' dk'],
          ['Destek sağlanan şehir', s.cities],
          ['Ortalama eşleşme', s.wait == null ? '—' : Math.round(s.wait / 60000) + ' dk'],
          ['Tamamlanma oranı', s.total ? '%' + Math.round((100 * s.done) / s.total) : '—'],
        ].map(([k, v]) => (
          <div key={k} className="card">
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <small>
        Süre, tamamlanan taleplerde planlanan süreyi aşmayacak şekilde hesaplanır. Şehir sayısı,
        şehir adı belirtilen yüz yüze desteklere dayanır.
      </small>
    </div>
  )
}
