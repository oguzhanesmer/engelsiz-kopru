import { useRef, useState } from 'react'
import { ArrowRight, ChevronLeft, ChevronRight, X } from 'lucide-react'
import { Note, Options, QuickAccess, Submit, useApp } from './core'
import { AccessIcon, Field, PasswordField } from './ui'

function Top({ back }: { back: string }) {
  const { go } = useApp()
  return (
    <div className="bar">
      <button className="round" aria-label="Geri" onClick={() => go(back)}>
        <ChevronLeft size={24} />
      </button>
      <QuickAccess />
    </div>
  )
}
function Heading({ over, title, text }: { over: string; title: string; text: string }) {
  return (
    <div className="heading">
      <p>{over}</p>
      <h1>{title}</h1>
      <p>{text}</p>
    </div>
  )
}
function GoogleMark() {
  return (
    <svg width="21" height="21" viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M45.1 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h11.8a10.1 10.1 0 0 1-4.4 6.6v5.5h7.1c4.2-3.8 6.6-9.5 6.6-16.1Z"
      />
      <path
        fill="#34A853"
        d="M24 46c5.9 0 10.9-2 14.5-5.4l-7.1-5.5c-2 1.3-4.5 2.1-7.4 2.1-5.7 0-10.5-3.8-12.3-9H4.4v5.7A22 22 0 0 0 24 46Z"
      />
      <path fill="#FBBC05" d="M11.7 28.2a13.2 13.2 0 0 1 0-8.4v-5.7H4.4a22 22 0 0 0 0 19.8l7.3-5.7Z" />
      <path
        fill="#EA4335"
        d="M24 10.8c3.2 0 6.1 1.1 8.4 3.3l6.3-6.3A22 22 0 0 0 4.4 14.1l7.3 5.7c1.8-5.2 6.6-9 12.3-9Z"
      />
    </svg>
  )
}
function AppleMark() {
  return (
    <svg width="20" height="22" viewBox="0 0 20 24" fill="currentColor" aria-hidden="true">
      <path d="M16.5 12.7c0-2.7 2.2-4 2.3-4.1-1.3-1.8-3.2-2.1-3.9-2.1-1.7-.2-3.2 1-4.1 1-.8 0-2.1-1-3.5-.9-1.8 0-3.5 1-4.4 2.6-1.9 3.3-.5 8.1 1.3 10.7.9 1.3 2 2.7 3.4 2.7 1.4-.1 1.9-.9 3.5-.9 1.7 0 2.1.9 3.6.8 1.5 0 2.4-1.3 3.3-2.6 1-1.5 1.5-3 1.5-3-.1-.1-2.9-1.2-3-4.2ZM13.8 4.7c.7-.9 1.2-2.1 1.1-3.4-1.1.1-2.4.7-3.2 1.6-.7.8-1.3 2.1-1.1 3.3 1.2.1 2.5-.6 3.2-1.5Z" />
    </svg>
  )
}
const roleOptions = [
  ['user', 'Destek Alan'],
  ['vol', 'Gönüllü (TİD)'],
]
const roleHints = {
  user: 'Türk İşaret Dili desteği almak istiyorum.',
  vol: 'TİD biliyorum, gönüllü olarak destek vereceğim.',
}
/** Who the account is for, asked inside the form so it is hard to miss. */
function RoleField({ role, choose }) {
  return (
    <fieldset className="roleField">
      <legend>Hesap türü</legend>
      <div className="categories roleChoices">
        {roleOptions.map(([value, label]) => (
          <label key={value}>
            <input
              type="radio"
              name="role"
              value={value}
              required
              checked={role === value}
              onChange={() => choose(value)}
            />
            <span>
              <strong>{label}</strong>
              <small>{roleHints[value]}</small>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
const roleText = {
  user: 'Gönüllü veya destek alan olarak kaydol.',
  vol: 'Türk İşaret Dili biliyorsan destek ver.',
  org: 'Gönüllülük programı düzenleyen kurumlar için.',
}
const problems = {
  iptal: 'Giriş iptal edildi. Tekrar deneyebilir veya e-postayla devam edebilirsin.',
  hata: 'Giriş tamamlanamadı. Tekrar dene veya e-postayla devam et.',
  kapali: 'Bu hesap kapalı.',
}
const brands = { google: ['Google', GoogleMark], apple: ['Apple', AppleMark] } as const
/** The providers whose keys the server has. Apple is announced before it is available. */
function Providers() {
  const { d, toast } = useApp()
  return (
    <>
      <div className="or">veya</div>
      {d.providers?.map((name) => {
        const [label, Mark] = brands[name]
        return (
          <a key={name} className="outline pillBtn" href={'/api/oauth-' + name}>
            <Mark />
            {label} ile devam et
          </a>
        )
      })}
      {!d.providers?.includes('apple') && (
        <button
          type="button"
          className="outline pillBtn"
          onClick={() =>
            toast('Apple ile giriş henüz açık değil. Diğer seçeneklerle devam edebilirsin.')
          }
        >
          <AppleMark />
          Apple ile devam et
        </button>
      )}
    </>
  )
}
function LegalLink({ label, sheet }) {
  return (
    <button type="button" onClick={() => sheet.current?.showModal()}>
      {label}
    </button>
  )
}
export function Auth({ register }) {
  const { d, act, go } = useApp(),
    [role, choose] = useState(location.hash === '#register/vol' ? 'vol' : 'user')
  const legal = useRef<HTMLDialogElement>(null)
  const problem = problems[location.hash.split('/')[1]]
  const adapted = localStorage.contrast === '1' || Number(localStorage.size || 100) > 100
  const demo = d.demoEnabled && (!d.me || d.demo)
  const readLegal = (label: string) => <LegalLink label={label} sheet={legal} />
  return (
    <>
      <Top back={register ? 'login' : d.me ? 'home' : 'welcome'} />
      <Heading
        over={register ? 'Aramıza katıl' : 'Tekrar hoş geldin'}
        title={register ? 'Hesap Oluştur' : 'Giriş Yap'}
        text={register ? roleText[role] : 'Türk İşaret Dili destek ağına bağlan.'}
      />
      {problem && (
        <div className="authNote" role="alert">
          <Note>{problem}</Note>
        </div>
      )}
      <form
        className="auth"
        onSubmit={(e) => {
          e.preventDefault()
          const f = Object.fromEntries(new FormData(e.currentTarget))
          act(
            register ? 'register' : 'login',
            { ...f, role, consent: !!f.consent },
            register && role === 'vol' ? 'edit' : 'home',
          )
        }}
      >
        {register ? (
          <>
            <Field
              label={role === 'org' ? 'Kurum adı' : 'Ad Soyad'}
              name="name"
              autoComplete={role === 'org' ? 'organization' : 'name'}
              required
              minLength={2}
              maxLength={64}
            />
            <Field
              label="E-posta adresi"
              type="email"
              name="email"
              autoComplete="email"
              required
              maxLength={180}
            />
            <Field
              label="Telefon numarası (isteğe bağlı)"
              type="tel"
              name="phone"
              autoComplete="tel"
              maxLength={30}
            />
            <PasswordField
              autoComplete="new-password"
              minLength={10}
              maxLength={128}
              hint="En az 10 karakter"
            />
            {role !== 'org' && <RoleField role={role} choose={choose} />}
            <div className="check">
              <input type="checkbox" name="consent" id="consent" required />
              <span>
                {readLegal('Kullanım koşullarını')} ve {readLegal('gizlilik politikasını')}{' '}
                <label htmlFor="consent">kabul ediyorum.</label>
              </span>
            </div>
          </>
        ) : (
          <>
            <Field
              label="E-posta veya telefon numarası"
              name="email"
              autoComplete="username"
              required
              minLength={5}
              maxLength={180}
            />
            <PasswordField autoComplete="current-password" maxLength={128} />
            <a className="forgot" href="#forgot">
              Şifremi unuttum
            </a>
          </>
        )}
        <Submit
          className="pillBtn"
          wait={register ? 'Hesap oluşturuluyor…' : 'Giriş yapılıyor…'}
        >
          {register ? (
            <>
              Hesap oluştur <ChevronRight size={20} />
            </>
          ) : (
            <>
              Giriş yap <ArrowRight size={20} />
            </>
          )}
        </Submit>
        {d.demo && <small className="center">Devam edince örnek veriler silinir.</small>}
        <Providers />
      </form>
      <p className="switchAuth">
        {register ? 'Zaten hesabın var mı? ' : 'Hesabın yok mu? '}
        <a href={register ? '#login' : '#register'}>{register ? 'Giriş yap' : 'Kayıt ol'}</a>
      </p>
      <div className="authEnd">
        {register ? (
          <button className="quiet" onClick={() => choose(role === 'org' ? 'user' : 'org')}>
            {role === 'org' ? 'Bireysel hesap oluştur' : 'Kurum adına kaydol'}
          </button>
        ) : (
          <>
            {demo && (
              <button
                className="quiet"
                onClick={() => (d.demo ? go('home') : act('demo', {}, 'home'))}
              >
                Demo hesabıyla dene
              </button>
            )}
            <a className="quiet" href="#access">
              <AccessIcon size={17} />
              {adapted ? 'Erişilebilir mod açık' : 'Erişilebilirlik ayarları'}
            </a>
          </>
        )}
      </div>
      <LegalSheet sheet={legal} />
    </>
  )
}
function LegalSheet({ sheet }) {
  return (
    <dialog ref={sheet} className="sheet tall" aria-labelledby="legalTitle">
      <div className="sheetHead">
        <h2 id="legalTitle">Koşullar ve gizlilik</h2>
        <button
          type="button"
          className="round"
          aria-label="Kapat"
          onClick={() => sheet.current?.close()}
        >
          <X size={22} />
        </button>
      </div>
      <LegalText />
    </dialog>
  )
}
/** The last step after Google or Apple: choose a role, or connect the account that exists. */
export function Join() {
  const { d, act } = useApp(),
    [role, choose] = useState('user')
  const legal = useRef<HTMLDialogElement>(null)
  const { provider, name, email, exists } = d.joining!
  const label = brands[provider][0]
  return (
    <>
      <Top back="login" />
      <Heading
        over={label + ' ile devam et'}
        title={exists ? 'Hesabını Bağla' : 'Son Bir Adım'}
        text={
          exists
            ? 'Bu e-postayla bir hesabın var. Bağlamak için şifreni bir kez gir.'
            : 'Uygulamayı nasıl kullanacağını seç.'
        }
      />
      <form
        className="auth"
        onSubmit={(e) => {
          e.preventDefault()
          const f = Object.fromEntries(new FormData(e.currentTarget))
          act(
            'join',
            { ...f, role, consent: !!f.consent },
            !exists && role === 'vol' ? 'edit' : 'home',
          )
        }}
      >
        {!exists && (
          <>
            <Options className="dark" items={roleOptions} value={role} set={choose} />
            <Field
              label="Ad Soyad"
              name="name"
              autoComplete="name"
              defaultValue={name}
              required
              minLength={2}
              maxLength={64}
            />
          </>
        )}
        <Field label="E-posta adresi" type="email" value={email} readOnly autoComplete="username" />
        {exists ? (
          <PasswordField autoComplete="current-password" maxLength={128} />
        ) : (
          <div className="check">
            <input type="checkbox" name="consent" id="consent" required />
            <span>
              <LegalLink label="Kullanım koşullarını" sheet={legal} /> ve{' '}
              <LegalLink label="gizlilik politikasını" sheet={legal} />{' '}
              <label htmlFor="consent">kabul ediyorum.</label>
            </span>
          </div>
        )}
        <Submit className="pillBtn" wait={exists ? 'Bağlanıyor…' : 'Hesap oluşturuluyor…'}>
          {exists ? 'Bağla ve giriş yap' : 'Hesap oluştur'} <ChevronRight size={20} />
        </Submit>
      </form>
      <LegalSheet sheet={legal} />
    </>
  )
}
export function LegalText() {
  return (
    <div className="prose">
      <h3>Kullanım koşulları</h3>
      <p>
        Engelsiz Köprü ücretsizdir. Gönüllü desteği resmî veya profesyonel tercümanın yerini tutmaz
        ve acil yardım hizmeti değildir. Acil durumda 112’ye ulaş.
      </p>
      <h3>Saklanan bilgiler</h3>
      <p>
        Adın, e-postan, yazdıysan telefon numaran, şifre özetin, rolün ve seçtiğin
        tercihler uygulamanın sunucusundaki veritabanında saklanır. Talepler eşleştirme, mesajlar iletişim,
        belgeler yönetici kontrolü için kullanılır. Google veya Apple ile girersen o hesaptan yalnızca
        adın, e-postan ve hesap kimliğin alınır. Belge inceleme sonunda silinir. Hesabını silene
        kadar talep ve mesaj geçmişi saklanır. Şikâyet kayıtları hesap silindikten sonra da
        saklanır. Hakkında şikâyet varsa, aynı adresle açılan yeni hesabı tanımak için e-postanın
        şifreli özeti de tutulur.
      </p>
      <h3>Mesajlar ve bildirimler</h3>
      <p>
        Görüntülü mesajların sohbet geçmişinde şifreli saklanır ve yalnızca eşleştiğin kişiye
        gösterilir. Destek sonrası yanıtlarını yalnızca yönetici görür. Uygulama kapalıyken bildirim
        seçersen kısa bildirim metni tarayıcının bildirim hizmeti üzerinden şifreli iletilir. Mesaj
        içeriği bildirime yazılmaz.
      </p>
      <h3>Kim neyi görür?</h3>
      <p>
        Gönüllüler önce kategori, zaman ve yaklaşık mesafeyi görür. Eşleşme onaylanınca isim, profil
        fotoğrafı, kurum ve açıklama görünür. Gönüllünün adını ve fotoğrafını, talebini kabul ettiği
        kişi onaydan önce görür. Yönetici profil fotoğraflarını görebilir ve kaldırabilir. Tam konumun ayrıca onayına bağlıdır. Telefon numaran diğer
        kullanıcılara gösterilmez. Harita ve konuşma hizmetleri dış sağlayıcılara veri iletebilir.
        Kimlik numarası, sağlık verisi veya hukuki belge paylaşma.
      </p>
      <p>
        Profilinden konumunu temizleyebilir ve hesabını silebilirsin. Bu deneme sürümünde gerçek
        hassas veri kullanma.
      </p>
    </div>
  )
}
/** The public address of the same text: /gizlilik */
export function Legal() {
  return (
    <>
      <Top back="welcome" />
      <Heading over="Engelsiz Köprü" title="Koşullar ve gizlilik" text="" />
      <LegalText />
    </>
  )
}
export function Forgot() {
  return (
    <>
      <Top back="login" />
      <Heading
        over="Hesabına erişemiyor musun?"
        title="Şifremi Unuttum"
        text="Şifre sıfırlama bu sürümde henüz yok."
      />
      <div className="stack">
        <Note>
          Şifreler okunamayacak biçimde saklanır, bu yüzden sana iletilemez. Tarayıcının veya
          telefonunun kayıtlı şifrelerine bakabilirsin.
        </Note>
        <a className="primary pillBtn" href="#login">
          Girişe dön
        </a>
        <a className="outline pillBtn" href="#register">
          Yeni hesap oluştur
        </a>
      </div>
    </>
  )
}
export function Welcome() {
  const { d, act, go } = useApp()
  return (
    <div className="welcome">
      <div className="welcomeTop">
        <span className="logo">
          <img src="/logo.svg" alt="" />
          <span>
            Engelsiz <b>Köprü</b>
          </span>
        </span>
        <QuickAccess />
      </div>
      <div className="collage" aria-hidden="true" />
      <h1>İletişimde yan yanayız.</h1>
      <p>Türk İşaret Dili bilen gönüllülerle ücretsiz destek al veya sen de gönüllü ol.</p>
      <div className="stack">
        <a className="primary pillBtn" href="#register">
          Hesap oluştur <ChevronRight size={20} />
        </a>
        <a className="outline pillBtn" href="#login">
          Giriş yap
        </a>
      </div>
      <div className="authEnd">
        {d.demoEnabled && (!d.me || d.demo) && (
          <button className="quiet" onClick={() => (d.demo ? go('home') : act('demo', {}, 'home'))}>
            Demo hesabıyla dene
          </button>
        )}
        <a className="quiet" href="#help">
          Nasıl çalışır?
        </a>
        <a className="quiet" href="#emergency">
          Acil durum
        </a>
      </div>
    </div>
  )
}
