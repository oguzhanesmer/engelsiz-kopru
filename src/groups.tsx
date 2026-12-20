import { useState } from 'react'
import { roles, levels } from '../common'
import { Avatar, useApp, hub, Title, Empty, Submit, Note, Options, Verified, day, time } from './core'
import { HomeTop } from './Actions'
import { ask } from './ui'
import { FeedbackList } from './feedback'
import { TidList } from './tid'
const descriptions = {
  verified: 'Doğrulandı',
  review: 'İncelemede',
  none: 'Belge bekleniyor',
  rejected: 'Onaylanmadı',
}
export function Proof() {
  const { d, act, toast } = useApp(),
    u = d.me
  return (
    <>
      <Title back={hub.last}>Doğrulama</Title>
      <form
        className="card stack"
        onSubmit={(e) => {
          e.preventDefault()
          const file = new FormData(e.currentTarget).get('pdf') as File
          if (file.size > 2000000 || file.type !== 'application/pdf')
            return toast('En çok 2 MB boyutunda PDF seç.')
          const reader = new FileReader()
          reader.onload = () => act('proof', { data: reader.result }, 'home', 'Başvurun alındı.')
          reader.onerror = () => toast('Belge okunamadı.')
          reader.readAsDataURL(file)
        }}
      >
        <h2>
          {descriptions[u.status]} {u.verified && <Verified size={22} />}
        </h2>
        {u.verified ? (
          <p>Başvurun onaylandı.</p>
        ) : (
          <>
            <p>
              {u.role === 'vol' ? 'TİD yeterlilik sertifikanı' : 'Kurum yetki belgeni'} PDF olarak
              yükle. Yönetici kimlik ve yeterlilik kontrolünü ayrıca yapar. Kimlik fotokopisi
              yükleme. Gereksiz kişisel bilgileri kapat.
            </p>
            <Note>
              Belgeyi yalnızca yetkili yönetici indirebilir. İnceleme sonrasında sunucudaki kopya
              silinir. Bu yerel sürümde örnek belge kullan.
            </Note>
            <label>
              PDF belgesi (en çok 2 MB)
              <input type="file" required name="pdf" accept="application/pdf" />
            </label>
            <Submit>{u.hasProof ? 'Belgeyi değiştir' : 'İncelemeye gönder'}</Submit>
          </>
        )}
      </form>
    </>
  )
}
export function Programs() {
  const { d, act } = useApp(),
    org = d.me.role === 'org'
  return (
    <div className="stack">
      {org ? (
        <>
          <HomeTop />
          <div className="sectionHead">
            <h2>Kurum paneli</h2>
            <p>Gönüllülük programlarını yönet</p>
          </div>
        </>
      ) : (
        <Title>Programlar</Title>
      )}
      {org &&
        (d.me.verified ? (
          <form
            className="card stack"
            onSubmit={async (e) => {
              e.preventDefault()
              const f = e.currentTarget
              if (await act('program', Object.fromEntries(new FormData(f)))) f.reset()
            }}
          >
            <h3>Yeni program</h3>
            <label>
              Program adı
              <input required minLength={3} maxLength={90} name="title" />
            </label>
            <label>
              Açıklama
              <textarea name="info" required minLength={4} maxLength={500} />
            </label>
            <Submit>Program oluştur</Submit>
          </form>
        ) : (
          <Note>
            Program oluşturmak için kurum doğrulaması gerekir. <a href="#proof">Başvuruya git</a>
          </Note>
        ))}
      {!d.programs?.length && <Empty>Henüz program yok.</Empty>}
      {d.programs?.map((p) => (
        <section key={p.id} className="card stack">
          <div>
            <h3>{p.title}</h3>
            <small>{p.name}</small>
          </div>
          <p>{p.info}</p>
          {org && <p className="overline">Topluluk ({p.members.length})</p>}
          {p.members.map((m) => (
            <div className="line" key={m.id}>
              <span className="grow">
                <strong>{m.name}</strong>
                <small>{m.accepted ? 'Katılımcı' : 'Onay bekliyor'}</small>
              </span>
              {org && !m.accepted && (
                <button
                  className="primary small"
                  onClick={() => act('member', { id: p.id, target: m.id, kind: 'approve' })}
                >
                  Onayla
                </button>
              )}
              <button
                className="danger small"
                onClick={() => act('member', { id: p.id, target: m.id, kind: 'remove' })}
              >
                {org ? 'Çıkar' : 'Ayrıl'}
              </button>
            </div>
          ))}
          {org ? (
            <button
              className="danger"
              onClick={async () =>
                (await ask('Program ve katılımcı listesi silinsin mi?', 'Programı kapat', true)) &&
                act('closeProgram', { id: p.id })
              }
            >
              Programı kapat
            </button>
          ) : (
            !p.members.length && (
              <button
                className="primary"
                onClick={async () =>
                  (await ask('Adın kuruma iletilecek. Başvurulsun mu?', 'Başvur')) &&
                  act('join', { id: p.id })
                }
              >
                Katılmak istiyorum
              </button>
            )
          )}
        </section>
      ))}
    </div>
  )
}
export function Admin() {
  const { d, act } = useApp(),
    [tab, set] = useState('users')
  return (
    <div className="stack">
      <HomeTop />
      <div className="sectionHead">
        <h2>Yönetici paneli</h2>
        <p>Hesapları, başvuruları ve bildirimleri yönet</p>
      </div>
      <Options
        className="chips"
        items={[
          ['users', 'Hesaplar'],
          ['reports', 'Şikâyetler'],
          ['feedback', 'Geri bildirim'],
          ['tid', 'TİD videoları'],
          ['audit', 'Güvenlik'],
        ]}
        value={tab}
        set={set}
      />
      {tab === 'users' &&
        d.users
          .filter((x) => x.role !== 'admin')
          .map((x) => (
            <div className="card stack" key={x.id}>
              <div className="between">
                <div>
                  <h3>{x.name}</h3>
                  <small>
                    #{x.id} · {roles[x.role]}
                    {x.role === 'vol' && ' · ' + levels[x.level]}
                  </small>
                  <small>{x.email}</small>
                </div>
                {x.role !== 'user' && (
                  <span
                    className={
                      'pill ' +
                      { verified: 'done', review: 'pending', none: 'cancel', rejected: 'urgent' }[
                        x.status
                      ]
                    }
                  >
                    {descriptions[x.status]}
                  </span>
                )}
              </div>
              {!!x.photo && (
                <div className="line">
                  <Avatar p={x} />
                  <button
                    className="danger small"
                    onClick={async () =>
                      (await ask(
                        x.name + ' adlı kişinin profil fotoğrafı silinsin mi?',
                        'Fotoğrafı kaldır',
                        true,
                      )) && act('review', { id: x.id, kind: 'photo' })
                    }
                  >
                    Fotoğrafı kaldır
                  </button>
                </div>
              )}
              {x.bio && <p>{x.bio}</p>}
              {!!x.reports && <strong>Hakkında {x.reports} şikâyet var</strong>}
              {!!x.previous.length && (
                <Note>
                  Bu e-posta daha önce şikâyet edilip silinen{' '}
                  {x.previous.map((id) => '#' + id).join(', ')} numaralı hesapta kullanılmış.
                </Note>
              )}
              {x.status === 'review' && !!x.hasProof && (
                <form
                  className="stack"
                  onSubmit={(e) => {
                    e.preventDefault()
                    act('review', {
                      id: x.id,
                      kind: 'verified',
                      ...Object.fromEntries(new FormData(e.currentTarget)),
                    })
                  }}
                >
                  <a href={'/api/proof?id=' + x.id} download>
                    Başvuru belgesini indir
                  </a>
                  <small>
                    Belgeyi güvenli ortamda incele. Kontrolden sonra indirilen kopyayı sil.
                  </small>
                  <label className="check">
                    <input type="checkbox" name="identity" required />
                    Kimliği kurum dışında veya yüz yüze kontrol ettim.
                  </label>
                  <label className="check">
                    <input type="checkbox" name="qualification" required />
                    Belgeyi ve yeterlilik ya da yetki bilgisini doğruladım.
                  </label>
                  <Submit>Başvuruyu onayla</Submit>
                  <button
                    type="button"
                    className="danger"
                    onClick={() => act('review', { id: x.id, kind: 'rejected' })}
                  >
                    Reddet
                  </button>
                </form>
              )}
              <button
                className="outline"
                onClick={async () =>
                  (await ask(
                    !x.enabled
                      ? 'Hesap yeniden etkinleştirilsin mi?'
                      : x.role === 'vol'
                        ? 'Hesap askıya alınsın mı? Gönüllünün açık destekleri için başka gönüllü aranır.'
                        : x.role === 'user'
                          ? 'Hesap askıya alınsın mı? Açık talepleri iptal edilir.'
                          : 'Hesap askıya alınsın mı? Programları gönüllülere gösterilmez.',
                    x.enabled ? 'Askıya al' : 'Etkinleştir',
                    !!x.enabled,
                  )) && act('review', { id: x.id, kind: 'toggle' })
                }
              >
                {x.enabled ? 'Askıya al' : 'Yeniden etkinleştir'}
              </button>
            </div>
          ))}
      {tab === 'reports' &&
        (!d.reports.length ? (
          <Empty>Şikâyet yok.</Empty>
        ) : (
          d.reports.map((r) => (
            <div className="card stack" key={r.id}>
              <strong>
                Bildiren #{r.uid}
                {r.uidDeleted && ' (silinmiş hesap)'} · Bildirilen #{r.target}
                {r.targetDeleted && ' (silinmiş hesap)'}
              </strong>
              <p>{r.reason}</p>
              {r.resolved ? (
                <span className="pill done">İncelendi</span>
              ) : (
                <button className="outline" onClick={() => act('resolve', { id: r.id })}>
                  İncelendi olarak işaretle
                </button>
              )}
            </div>
          ))
        ))}
      {tab === 'feedback' && <FeedbackList />}
      {tab === 'tid' && <TidList />}
      {tab === 'audit' &&
        (!d.audit.length ? (
          <Empty>Güvenlik kaydı yok.</Empty>
        ) : (
          <div className="group">
            {d.audit.map((r) => (
              <div className="tile" key={r.id}>
                <span className="grow">
                  <strong>{r.action}</strong>
                  <small>
                    {day(r.created)} {time(r.created)}
                  </small>
                </span>
              </div>
            ))}
          </div>
        ))}
    </div>
  )
}
