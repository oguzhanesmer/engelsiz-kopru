import { useState } from 'react'
import { CircleCheck } from 'lucide-react'
import { Empty, Options, Submit, Ticket, categoryName, day, useApp } from './core'

export function Feedback({ r }: { r: Ticket }) {
  const { d, act } = useApp(),
    own = d.me.role === 'user'
  const [met, setMet] = useState(''),
    [understood, setUnderstood] = useState('')
  if (r.feedback === 'sent')
    return (
      <p className="thanks">
        <CircleCheck size={20} aria-hidden="true" />
        Geri bildirimin alındı. Teşekkürler.
      </p>
    )
  if (r.feedback !== 'open') return null
  const question =
    r.mode === 'video'
      ? 'Görüntülü görüşme yapabildiniz mi?'
      : own
        ? 'Gönüllü geldi mi?'
        : 'Buluşma gerçekleşti mi?'
  return (
    <form
      className="card stack"
      onSubmit={(e) => {
        e.preventDefault()
        act(
          'feedback',
          { id: r.id, met, understood, note: new FormData(e.currentTarget).get('note') },
          undefined,
          'Geri bildirimin alındı.',
        )
      }}
    >
      <h3>Destek nasıl geçti?</h3>
      <fieldset>
        <legend>{question}</legend>
        <Options
          items={[
            ['yes', 'Evet'],
            ['no', 'Hayır'],
          ]}
          value={met}
          set={setMet}
        />
      </fieldset>
      {met === 'yes' && (
        <fieldset>
          <legend>İletişim kurabildiniz mi?</legend>
          <Options
            items={[
              ['yes', 'Evet'],
              ['partly', 'Kısmen'],
              ['no', 'Hayır'],
            ]}
            value={understood}
            set={setUnderstood}
          />
        </fieldset>
      )}
      {(met === 'no' || understood) && (
        <>
          <label>
            Eklemek istediğin (isteğe bağlı)
            <textarea name="note" maxLength={500} />
          </label>
          <small>
            Yanıtını yalnızca yönetici görür. {r.peer?.name} görmez, puan veya sıralama yapılmaz.
          </small>
          <Submit>Gönder</Submit>
        </>
      )}
    </form>
  )
}
const answers = { yes: 'Evet', partly: 'Kısmen', no: 'Hayır' }
export function FeedbackList() {
  const { d } = useApp()
  if (!d.feedback.length) return <Empty>Henüz geri bildirim yok.</Empty>
  return (
    <>
      {d.feedback.map((f) => (
        <div className="card stack" key={f.rid + ':' + f.uid}>
          <div className="between">
            <strong>
              Talep #{f.rid} · {categoryName(f.category)}
            </strong>
            {(f.met === 'no' || f.understood === 'no') && <span className="pill urgent">İncele</span>}
          </div>
          <p>
            {f.own ? 'Destek alan' : 'Gönüllü'} yanıtladı · {day(f.created)}
            <br />
            {f.owner} (#{f.ownerId}) ve {f.vol ? f.vol + ' (#' + f.volId + ')' : 'silinmiş hesap'}
          </p>
          <p>
            Buluşma veya görüşme: <strong>{answers[f.met]}</strong>
            {f.understood && (
              <>
                {' · '}İletişim: <strong>{answers[f.understood]}</strong>
              </>
            )}
          </p>
          {f.note && <p>{f.note}</p>}
        </div>
      ))}
    </>
  )
}
