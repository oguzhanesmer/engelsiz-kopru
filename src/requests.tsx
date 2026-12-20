import { Suspense, lazy, useEffect, useState, useRef } from 'react'
import { districtAt, districtsReady, loadDistricts } from './location.js'
import { areas, categories, levels } from '../common'
import {
  MapPin,
  LocateFixed,
  Map,
  MessageCircle,
  CalendarDays,
  Clock3,
  FileText,
  Video,
} from 'lucide-react'
import {
  Ticket,
  Options,
  Title,
  Submit,
  Warning,
  Peer,
  Note,
  openTicket,
  StatusPill,
  statusText,
  day,
  time,
  localDate,
  categoryIcons,
  categoryName,
  useApp,
  hub,
} from './core'
import { Feedback } from './feedback'
import { ask } from './ui'
import { Tid, categoryTopic } from './tid'
const MapPicker = lazy(() =>
  import('./map').catch(() => ({
    default: () => <p role="alert">Harita yüklenemedi. İlçe veya koordinat seçebilirsin.</p>,
  })),
)
function Location({ area, point, update: onChange }) {
  const { toast } = useApp(),
    [visible, set] = useState(false),
    [finding, find] = useState(false)
  const isCenter = !!areas[area] && String(areas[area]) === String(point)
  const generation = useRef(0)
  const details = useRef<HTMLDetailsElement>(null)
  useEffect(
    () => () => {
      generation.current++
    },
    [],
  )
  function update(label, coordinates) {
    generation.current++
    find(false)
    onChange(label, coordinates)
  }
  // Runs the change at once if the boundary data is here, otherwise as soon as it arrives,
  // unless the person has picked something else in the meantime.
  async function withDistricts(apply: () => void) {
    if (!districtsReady()) {
      const requestId = ++generation.current
      find(true)
      await loadDistricts().catch(() => {})
      if (requestId !== generation.current) return
    }
    apply()
  }
  function choosePoint(coordinates) {
    withDistricts(() => {
      const label = districtAt(coordinates)
      update(label, coordinates)
      if (!label && details.current) details.current.open = true
    })
  }
  const preload = () => {
    loadDistricts().catch(() => {})
  }
  function locate() {
    if (!navigator.geolocation) return toast('Cihaz konum hizmetini desteklemiyor.')
    preload()
    const requestId = ++generation.current
    find(true)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (requestId === generation.current) choosePoint([coords.latitude, coords.longitude])
      },
      () => {
        if (requestId !== generation.current) return
        find(false)
        toast('Konum alınamadı. İzni kontrol et veya elle seç.')
      },
      { timeout: 15000, enableHighAccuracy: true },
    )
  }
  return (
    <div className="stack">
      <label>
        Konum
        <select
          required={finding}
          value={finding || !point ? '' : isCenter ? area : 'selected'}
          onChange={(e) => update(e.target.value, areas[e.target.value] || null)}
        >
          <option value="" disabled>
            {finding ? 'Konum alınıyor…' : 'İlçe merkezi seç'}
          </option>
          {point && !isCenter && (
            <option value="selected" disabled>
              {area || 'İlçe ve şehir gir'}
            </option>
          )}
          {Object.keys(areas).map((a) => (
            <option key={a} value={a}>
              {point && a === area && !isCenter ? a + ' (merkez)' : a}
            </option>
          ))}
        </select>
      </label>
      <div className="two">
        <button type="button" className="outline" disabled={finding} onClick={locate}>
          <LocateFixed size={18} />
          {finding ? 'Alınıyor…' : 'Konumum'}
        </button>
        <button
          type="button"
          className="outline"
          aria-expanded={visible}
          onClick={() => {
            preload()
            set(!visible)
          }}
        >
          <Map size={18} />
          {visible ? 'Haritayı kapat' : 'Harita'}
        </button>
      </div>
      {visible && (
        <>
          <small>
            Haritaya dokun veya merkezi seç. Görüntülenen bölge ve IP adresin OpenStreetMap’e
            iletilir.
          </small>
          <Suspense fallback={<p role="status">Harita yükleniyor…</p>}>
            <MapPicker point={point} change={choosePoint} />
          </Suspense>
        </>
      )}
      {point && (
        <div className="between">
          <small role="status">
            {finding
              ? 'Konum alınıyor…'
              : !area
                ? 'İlçe belirlenemedi. İlçe ve şehir adını gir.'
                : area + ' · ' + point.map((x) => x.toFixed(4)).join(', ')}
          </small>
          <button type="button" className="link" onClick={() => update('', null)}>
            Temizle
          </button>
        </div>
      )}
      <details ref={details} onToggle={(e) => e.currentTarget.open && preload()}>
        <summary>Başka bir yer veya koordinat gir</summary>
        <div className="stack">
          <label>
            İlçe ve şehir
            <input value={area} maxLength={80} onChange={(e) => update(e.target.value, point)} />
          </label>
          <div className="two">
            {['Enlem', 'Boylam'].map((l, i) => (
              <label key={i}>
                {l}
                <input
                  type="number"
                  step="any"
                  min={i ? -180 : -85}
                  max={i ? 180 : 85}
                  disabled={finding}
                  value={point?.[i] ?? ''}
                  onChange={(e) => {
                    const p = point ? [...point] : [0, 0]
                    p[i] = Number(e.target.value)
                    // Keep a name the person typed, replace one that came from the old point.
                    withDistricts(() =>
                      update(area && area !== districtAt(point) ? area : districtAt(p), p),
                    )
                  }}
                />
              </label>
            ))}
          </div>
        </div>
      </details>
    </div>
  )
}
const choices = [
  ['physical', 'Yüz yüze'],
  ['video', 'Görüntülü'],
]
const suggestions = [
  /hastane|sağlık|doktor|klinik|eczane/,
  /polis|karakol|jandarma/,
  /adliye|hukuk|mahkeme|avukat/,
  /banka|kredi|hesap/,
  /belediye/,
  /okul|eğitim|ders|üniversite/,
  /kamu|nüfus|vergi/,
  /alışveriş|market|mağaza/,
  /ulaşım|tren|otobüs|metro/,
]
export function RequestForm({ page }) {
  const { act, d, toast } = useApp(),
    u = d.me
  const [category, cat] = useState(''),
    [mode, modeSet] = useState(page === 'video' ? 'video' : 'physical'),
    [when, plan] = useState(page === 'plan' ? 'later' : 'now')
  const [area, A] = useState(u.area),
    [point, P] = useState(u.point),
    [place, set] = useState(''),
    [note, N] = useState('')
  const physical = mode === 'physical'
  const suggest =
    categories[suggestions.findIndex((r) => r.test((place + ' ' + note).toLocaleLowerCase('tr')))]
  return (
    <>
      <Title>
        {page === 'plan'
          ? 'Destek planla'
          : page === 'video'
            ? 'Görüntülü destek'
            : 'Şimdi destek iste'}
      </Title>
      <form
        className="stack form"
        onSubmit={(e) => {
          e.preventDefault()
          const f = Object.fromEntries(new FormData(e.currentTarget))
          if (physical && (!point || !area.trim())) return toast('Önce bir konum seç.')
          act(
            'create',
            {
              category,
              mode,
              place,
              note,
              area,
              point,
              priority: !!f.priority,
              consent: !!f.consent,
              planned: when === 'later',
              start: Date.parse(String(f.start)),
              duration: Number(f.duration),
            },
            'created',
          )
        }}
      >
        <fieldset>
          <legend>Hangi konuda?</legend>
          <div className="categories">
            {categories.map((c, i) => {
              const Icon = categoryIcons[i]
              return (
                <label key={c}>
                  <input
                    type="radio"
                    name="category"
                    value={c}
                    required
                    checked={category === c}
                    onChange={() => cat(c)}
                  />
                  <Icon size={20} />
                  <span>{categoryName(c)}</span>
                </label>
              )
            })}
          </div>
        </fieldset>
        <Tid topic={categoryTopic(category)} />
        {suggest && suggest !== category && (
          <button type="button" className="link" onClick={() => cat(suggest)}>
            Metne göre öneri · {categoryName(suggest)}
          </button>
        )}
        {category && categories.indexOf(category) < 4 && (
          <Note>Bu kategoriye yalnızca doğrulanmış, ileri düzey gönüllüler başvurabilir.</Note>
        )}
        <fieldset>
          <legend>Destek türü</legend>
          <Options items={choices} value={mode} set={modeSet} />
          <Tid topic="tur" />
        </fieldset>
        {physical ? (
          <>
            <label>
              Kurum veya buluşma noktası
              <input
                value={place}
                onChange={(e) => set(e.target.value)}
                placeholder="Örn. Kadıköy Belediyesi"
                required
                minLength={2}
                maxLength={110}
              />
            </label>
            <Tid topic="konum" />
            <Location
              area={area}
              point={point}
              update={(a, p) => {
                A(a)
                P(p)
              }}
            />
            <label className="check">
              <input type="checkbox" name="consent" required />
              Konumumun eşleştirme için kullanılmasına izin veriyorum. Tam koordinatlarım ayrıca
              onay vermedikçe paylaşılmaz.
            </label>
          </>
        ) : (
          <Note>
            Gönüllüyle eşleştikten sonra mesajlar ekranından görüntülü görüşme başlatabilirsin.
          </Note>
        )}
        <fieldset>
          <legend>Ne zaman?</legend>
          <Options
            items={[
              ['now', 'Şimdi'],
              ['later', 'İleri tarih'],
            ]}
            value={when}
            set={plan}
          />
          <Tid topic="zaman" />
        </fieldset>
        <div className="stack form">
          {when === 'later' && (
            <label>
              Tarih ve saat
              <input
                type="datetime-local"
                required
                name="start"
                min={localDate(Date.now() + 60000)}
                defaultValue={localDate(Date.now() + 86400000)}
              />
            </label>
          )}
          <label>
            Tahmini süre
            <select name="duration" defaultValue="30">
              {[15, 30, 45, 60, 90, 120, 180].map((x) => (
                <option key={x} value={x}>
                  {x} dakika
                </option>
              ))}
            </select>
          </label>
        </div>
        <label>
          Kısa açıklama (isteğe bağlı)
          <textarea
            value={note}
            onChange={(e) => N(e.target.value)}
            maxLength={500}
            placeholder="Hangi konuda desteğe ihtiyacın var?"
          />
        </label>
        <small>
          Kurum ve açıklama eşleşme onayından sonra görünür. Kimlik, sağlık veya dosya bilgilerini
          yazma.
        </small>
        <label className="check toggle card">
          <input name="priority" type="checkbox" />
          Öncelikli destek istiyorum
        </label>
        <Warning />
        <Submit className="pillBtn">Talep oluştur</Submit>
      </form>
    </>
  )
}
export function ProfileForm({ locationOnly }) {
  const { d, act, toast } = useApp(),
    u = d.me
  // A new volunteer starts as available, so saving this form is enough to see requests.
  const [p, set] = useState(
    u.role === 'vol' && !locationOnly && !u.point && !u.area ? { ...u, available: true } : u,
  )
  // Institutions and administrators are never matched by distance.
  const matched = ['user', 'vol'].includes(u.role)
  const put = (change) => set((prev) => ({ ...prev, ...change }))
  return (
    <>
      <Title back={locationOnly ? hub.last : 'profile'}>
        {locationOnly ? 'Konumum' : 'Profil ve tercihler'}
      </Title>
      <form
        className="stack form"
        onSubmit={(e) => {
          e.preventDefault()
          if (p.point && !p.area.trim()) return toast('Konuma bir ad ver.')
          act('profile', p, locationOnly ? hub.last : 'profile', 'Tercihlerin kaydedildi.')
        }}
      >
        {!locationOnly && (
          <>
            <label>
              {p.role === 'org' ? 'Kurum adı' : 'Ad soyad'}
              <input
                required
                minLength={2}
                maxLength={64}
                value={p.name}
                onChange={(e) => put({ name: e.target.value })}
              />
            </label>
            <label>
              Telefon numarası (isteğe bağlı)
              <input
                type="tel"
                autoComplete="tel"
                maxLength={30}
                value={p.phone}
                onChange={(e) => put({ phone: e.target.value })}
              />
            </label>
            {['vol', 'org'].includes(p.role) && (
              <label>
                Tanıtım
                <textarea
                  maxLength={350}
                  value={p.bio}
                  onChange={(e) => put({ bio: e.target.value })}
                />
              </label>
            )}
            {p.role === 'vol' && (
              <>
                <label>
                  Türk İşaret Dili seviyesi
                  <select value={p.level} onChange={(e) => put({ level: +e.target.value })}>
                    {levels.map((x, i) => (
                      <option value={i} key={x}>
                        {x}
                      </option>
                    ))}
                  </select>
                </label>
                <Note>
                  Başlangıç seviyesinde eşleşme yapılmaz. Ad veya seviye değişirse belgeyi yeniden
                  göndermen gerekir.
                </Note>
                <label>
                  Destek türü
                  <select value={p.mode} onChange={(e) => put({ mode: e.target.value })}>
                    {[...choices, ['both', 'Her ikisi']].map(([k, l]) => (
                      <option key={k} value={k}>
                        {l}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Hizmet mesafesi (km)
                  <input
                    type="number"
                    min={1}
                    max={100}
                    required
                    value={p.radius || ''}
                    onChange={(e) => put({ radius: +e.target.value })}
                  />
                </label>
                <details className="card">
                  <summary>Destek kategorileri ({p.categories.length || 'Tümü'})</summary>
                  {categories.map((c) => (
                    <label className="check" key={c}>
                      <input
                        type="checkbox"
                        checked={p.categories.includes(c)}
                        onChange={(e) =>
                          put({
                            categories: e.target.checked
                              ? [...p.categories, c]
                              : p.categories.filter((x) => x !== c),
                          })
                        }
                      />
                      {categoryName(c)}
                    </label>
                  ))}
                </details>
                <label className="check toggle card">
                  <input
                    type="checkbox"
                    checked={p.available}
                    onChange={(e) => put({ available: e.target.checked })}
                  />
                  Destek vermeye müsaitim
                </label>
              </>
            )}
          </>
        )}
        {(matched || locationOnly || u.point) && (
          <Location
            area={p.area}
            point={p.point}
            update={(area, point) => put({ area, point })}
          />
        )}
        {matched && (
          <Note>
            Kaydettiğin konum yeni taleplerde ve eşleştirmede kullanılır. İlçe seçersen yaklaşık
            merkez noktası kullanılır.
          </Note>
        )}
        <Submit className="pillBtn">Kaydet</Submit>
      </form>
    </>
  )
}
export function Safety({ r }: { r: Ticket }) {
  const { d, act } = useApp()
  return (
    <details className="card">
      <summary>Şikâyet et veya engelle</summary>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault()
          const f = e.currentTarget
          if (
            await act(
              'report',
              { id: r.id, text: new FormData(f).get('reason') },
              undefined,
              'Bildirimin yöneticiye ulaştı.',
            )
          )
            f.reset()
        }}
      >
        <label>
          Şikâyet gerekçesi
          <textarea name="reason" required minLength={5} maxLength={800} />
        </label>
        <Submit>Şikâyeti gönder</Submit>
        <button
          type="button"
          className="danger"
          onClick={async () =>
            (await ask(
              d.me.role === 'vol'
                ? 'Bu kişiyle açık desteklerinden ayrılacaksın ve tekrar eşleşmeyeceksin. Engellensin mi?'
                : 'Bu kişiyle açık taleplerin iptal edilecek ve tekrar eşleşmeyeceksin. Engellensin mi?',
              'Engelle',
              true,
            )) && act('block', { id: r.id }, 'home', 'Kullanıcı engellendi.')
          }
        >
          Kullanıcıyı engelle
        </button>
      </form>
    </details>
  )
}
export function Share({ r }: { r: Ticket }) {
  const { d, act } = useApp()
  if (!r.point || r.state !== 'active') return null
  if (d.me.role === 'vol')
    return (
      <a
        className="outline"
        target="_blank"
        rel="noreferrer"
        href={
          'https://www.openstreetmap.org/?mlat=' +
          r.point[0] +
          '&mlon=' +
          r.point[1] +
          '#map=17/' +
          r.point.join('/')
        }
      >
        <MapPin size={19} />
        Buluşma noktasını haritada aç
      </a>
    )
  return (
    <button
      className="outline"
      onClick={async () => {
        if (
          r.shared ||
          (await ask(
            'Talepte seçtiğin koordinatlar ' + r.peer?.name + ' ile paylaşılacak. Onaylıyor musun?',
            'Konumu paylaş',
          ))
        )
          act('share', { id: r.id, consent: !r.shared })
      }}
    >
      <MapPin size={19} />
      {r.shared ? 'Konum paylaşımını durdur' : 'Buluşma konumunu paylaş'}
    </button>
  )
}
export function Detail({ r }: { r: Ticket }) {
  const { d, act, go } = useApp(),
    own = d.me.role === 'user',
    id = r.id
  const [date, setDate] = useState(localDate(Date.now() + 86400000))
  const Icon = categoryIcons[categories.indexOf(r.category)]
  return (
    <div className="stack">
      <Title back={own ? 'requests' : 'home'}>Talep detayları</Title>
      <div className="card stack">
        <div className="line">
          <span className="symbol">
            <Icon size={24} />
          </span>
          <StatusPill r={r} />
          {!!r.priority && <span className="pill urgent">Öncelikli</span>}
        </div>
        <h2>{categoryName(r.category)}</h2>
        <ul className="facts">
          <li>
            <CalendarDays size={18} />
            {day(r.start)} {time(r.start)}
          </li>
          <li>
            <Clock3 size={18} />
            {r.duration} dk
          </li>
          <li>
            {r.mode === 'video' ? <Video size={18} /> : <MapPin size={18} />}
            <span>
              {r.mode === 'video' ? 'Görüntülü destek' : r.place || r.range || 'Yüz yüze destek'}
              {r.place && r.area && <small>{r.area}</small>}
            </span>
          </li>
          {r.note && (
            <li>
              <FileText size={18} />
              <span>{r.note}</span>
            </li>
          )}
        </ul>
        {r.ended && (
          <small>
            {statusText(r)} · {day(r.ended)} {time(r.ended)}
          </small>
        )}
      </div>
      {r.state === 'search' &&
        (own ? (
          <div className="card stack">
            <h3>
              {r.candidates
                ? r.candidates + ' uygun gönüllü bulundu'
                : 'Şu anda uygun gönüllü yok'}
            </h3>
            {!r.candidates && (
              <Note>
                {categories.indexOf(r.category) < 4
                  ? categoryName(r.category) +
                    ' taleplerini yalnızca ileri seviye ve yönetici onaylı gönüllüler görebilir. Konu bu değilse talebi iptal edip başka bir konuyla yeniden oluştur.'
                  : r.mode === 'physical'
                    ? 'Talebini, müsaitliği açık ve ' + r.radius + ' km içindeki gönüllüler görebilir.'
                    : 'Talebini, müsaitliği açık gönüllüler görebilir.'}
              </Note>
            )}
            <p>
              Bir gönüllü kabul ettiğinde sana bildireceğiz. Aramayı açık bırakabilir veya
              tercihlerini değiştirebilirsin.
            </p>
            {r.mode === 'physical' && (
              <>
                {r.radius < 100 && (
                  <button className="outline" onClick={() => act('adjust', { id, kind: 'wide' })}>
                    Aramayı {Math.min(100, r.radius * 2)} km’ye genişlet
                  </button>
                )}
                <button className="outline" onClick={() => act('adjust', { id, kind: 'video' })}>
                  Görüntülü desteğe geç
                </button>
              </>
            )}
            <details>
              <summary>İleri tarihe planla</summary>
              <div className="stack tight">
                <input
                  type="datetime-local"
                  aria-label="Yeni tarih"
                  value={date}
                  min={localDate(Date.now() + 60000)}
                  onChange={(e) => setDate(e.target.value)}
                />
                <button
                  className="primary"
                  onClick={() =>
                    act(
                      'adjust',
                      { id, kind: 'plan', start: Date.parse(date) },
                      undefined,
                      'Tarih güncellendi.',
                    )
                  }
                >
                  Tarihi değiştir
                </button>
              </div>
            </details>
          </div>
        ) : (
          <>
            {!!r.minutes && (
              <Note>
                {r.mode === 'physical' && r.range + ' · '}Yaklaşık {r.minutes} dk ulaşım. Kuş uçuşu
                mesafeye göre tahmindir.
              </Note>
            )}
            <button className="primary pillBtn" onClick={() => act('accept', { id })}>
              Talebi kabul et
            </button>
          </>
        ))}
      {r.peer && (
        <div className="card stack">
          <Peer p={r.peer} full />
          {r.peer.bio && <p>{r.peer.bio}</p>}
          {own && !r.peer.verified && (
            <Note>Bu gönüllünün kimliği ve yeterliliği henüz doğrulanmadı.</Note>
          )}
          {r.state === 'pending' && (
            <>
              {own && <Tid topic="onay" />}
              {own ? (
                <button className="primary" onClick={() => act('approve', { id })}>
                  Eşleşmeyi onayla
                </button>
              ) : (
                <Note>Kullanıcı onayı bekleniyor.</Note>
              )}
              <button
                className="outline"
                onClick={() => act('reject', { id }, own ? undefined : 'home')}
              >
                {own ? 'Başka gönüllü ara' : 'Kabulü geri çek'}
              </button>
            </>
          )}
          {r.state === 'active' && (
            <>
              <button className="primary" onClick={() => go('chat/' + id)}>
                <MessageCircle size={20} />
                Mesaj gönder
              </button>
              <Share r={r} />
            </>
          )}
        </div>
      )}
      {r.state === 'pending' && !r.peer && !own && (
        <>
          <Note>Kullanıcı onayı bekleniyor.</Note>
          <button className="outline" onClick={() => act('reject', { id }, 'home')}>
            Kabulü geri çek
          </button>
        </>
      )}
      {r.state === 'active' && (
        <>
          {r.finish === 'theirs' ? (
            <div className="card stack">
              <h3>Destek tamamlandı mı?</h3>
              <Tid topic="tamamla" />
              <p>
                {r.peer?.name} desteğin tamamlandığını bildirdi. Onaylarsan talep kapanır. 24 saat
                içinde yanıt vermezsen tamamlanmış sayılır.
              </p>
              <button
                className="primary"
                onClick={() => act('done', { id }, undefined, 'Destek tamamlandı.')}
              >
                Tamamlandığını onayla
              </button>
              <button
                className="outline"
                onClick={() => act('undone', { id }, undefined, 'Karşı tarafa bildirildi.')}
              >
                Henüz tamamlanmadı
              </button>
            </div>
          ) : r.finish === 'mine' ? (
            <div className="card stack">
              <h3>Onay bekleniyor</h3>
              <p>
                Desteğin tamamlandığını bildirdin. {r.peer?.name} onayı bekleniyor. 24 saat içinde
                yanıt gelmezse tamamlanmış sayılır.
              </p>
              <button className="outline" onClick={() => act('undone', { id })}>
                Bildirimi geri al
              </button>
            </div>
          ) : r.start > Date.now() ? (
            <Note>Randevu saati geldiğinde desteği buradan tamamlayabilirsin.</Note>
          ) : (
            <button
              className="outline"
              onClick={async () =>
                (await ask(
                  'Destek tamamlandı mı? Talep, karşı taraf da onaylayınca kapanır.',
                  'Evet, tamamlandı',
                )) && act('done', { id }, undefined, 'Karşı tarafın onayı bekleniyor.')
              }
            >
              Desteği tamamla
            </button>
          )}
        </>
      )}
      <Feedback r={r} />
      {r.expired && own && (
        <div className="card stack">
          <p>Bu talebin süresi doldu. Hâlâ desteğe ihtiyacın varsa yeni bir talep oluştur.</p>
          <a className="primary" href="#new">
            Yeni talep oluştur
          </a>
        </div>
      )}
      {r.peer && <Safety r={r} />}
      <Warning />
      {openTicket(r) && (own || r.state === 'active') && (
        <button
          className="danger"
          onClick={async () =>
            own
              ? (await ask('Talep iptal edilsin mi?', 'Talebi iptal et', true)) &&
                act('cancel', { id }, 'home', 'Talep iptal edildi.')
              : (await ask(
                  'Bu destekten vazgeçiyor musun? Talep için başka gönüllü aranacak.',
                  'Destekten vazgeç',
                  true,
                )) && act('cancel', { id }, 'home', 'Destekten ayrıldın.')
          }
        >
          {own ? 'Talebi iptal et' : 'Destekten vazgeç'}
        </button>
      )}
    </div>
  )
}
