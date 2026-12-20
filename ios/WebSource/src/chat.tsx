import { Fragment, useEffect, useRef, useState } from 'react'
import { ChevronLeft, SendHorizontal } from 'lucide-react'
import { Ticket, api, useApp, Title, Peer, day, time, Empty } from './core'
import { Share } from './requests'
type Message = { uid: number; id: number; sent: number; content: string; seen: boolean }
export function Chat({ r }: { r: Ticket }) {
  const { d, act, toast, busy } = useApp(),
    me = d.me,
    id = r.id,
    active = r.state === 'active'
  const [text, T] = useState(''),
    [messages, M] = useState<Message[]>([]),
    [loaded, setLoaded] = useState(false)
  const log = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!r.peer || (!active && !r.last)) return
    let closed = false
    api('chat?id=' + id)
      .then(({ messages }) => {
        if (closed) return
        M(messages)
        setLoaded(true)
        const last = messages.at(-1)?.id
        if (last && r.unread)
          api('read', { actor: me.id, id, last }).catch(() =>
            toast('Okundu bilgisi kaydedilemedi.'),
          )
      })
      .catch(() => toast('Mesajlar yüklenemedi.'))
    return () => {
      closed = true
    }
  }, [id, me.id, r.last, r.unread, active])
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight
  }, [messages.length])
  async function send() {
    if (text.trim() && (await act('send', { id, text }))) T('')
  }
  if (!r.peer || (!active && !r.last))
    return (
      <>
        <Title back="messages">Mesajlar</Title>
        <Empty>Mesajlaşmak için onaylanmış eşleşme gerekir.</Empty>
      </>
    )
  // Ready-made openers help with the first message only.
  const suggest = loaded && !messages.some((m) => m.uid === me.id)
  const dateOf = (n: number) => new Date(n).toDateString()
  return (
    <>
      <div className="chatHead">
        <a className="backLink" href="#messages" aria-label="Mesajlara dön">
          <ChevronLeft size={24} />
        </a>
        <h1 className="sr">{r.peer.name} ile mesajlar</h1>
        <a className="chatPeer" href={'#detail/' + id}>
          <Peer p={r.peer} />
        </a>
      </div>
      <div className="chatLog" ref={log} role="log" aria-label="Mesaj geçmişi" tabIndex={0}>
        {active && (
          <p className="callNote">
            Bu mesajları yalnızca bu cihazdaki örnek hesaplar görür. Diğer rolden yanıtlamak için
            Profil ekranından rol değiştir.{' '}
            <a href={'#detail/' + id}>Şikâyet et veya engelle</a>
          </p>
        )}
        {messages.map((m, i) => (
          <Fragment key={m.id}>
            {(!i || dateOf(messages[i - 1].sent) !== dateOf(m.sent)) && (
              <p className="dateMark">
                {day(m.sent)} {time(m.sent)}
              </p>
            )}
            <div className={'bubble ' + (m.uid === me.id ? 'mine' : '')}>
              {m.content}
              <small>
                {time(m.sent)}
                {m.uid === me.id && (m.seen ? ' · Okundu' : ' · Gönderildi')}
              </small>
            </div>
          </Fragment>
        ))}
        {!messages.length && <p className="dateMark">Henüz mesaj yok.</p>}
      </div>
      {active ? (
        <>
          {suggest && (
            <div className="quickReplies">
              {['Merhaba!', 'Yoldayım.', 'Girişteyim.', 'Teşekkürler.'].map((x) => (
                <button key={x} className="chip" onClick={() => T(x)}>
                  {x}
                </button>
              ))}
            </div>
          )}
          <div className="chatFoot">
            <form
              className="composer"
              onSubmit={(e) => {
                e.preventDefault()
                send()
              }}
            >
              <input
                aria-label="Mesaj"
                value={text}
                onChange={(e) => T(e.target.value)}
                maxLength={1500}
                placeholder="Mesaj yaz…"
                required
              />
              <button className="primary square" disabled={busy} aria-label="Gönder">
                <SendHorizontal size={22} />
              </button>
            </form>
            <Share r={r} />
          </div>
        </>
      ) : (
        <div className="chatFoot">
          <a className="outline" href={'#detail/' + id}>
            Bu destek kapandı. Ayrıntıları gör
          </a>
        </div>
      )}
    </>
  )
}
