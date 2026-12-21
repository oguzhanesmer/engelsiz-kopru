import { Fragment, useEffect, useRef, useState } from 'react'
import {
  Video,
  VideoOff,
  RefreshCw,
  PhoneOff,
  Maximize,
  Minimize,
  SendHorizontal,
  Captions,
  Mic,
  MicOff,
  Hand,
  ChevronLeft,
  Ellipsis,
  Pin,
  PinOff,
} from 'lucide-react'
import { Ticket, api, useApp, Title, Peer, day, time, Empty } from './core'
import { Share } from './requests'
import { ask } from './ui'
import { Recognition } from './account'
import { CallAlert, answering } from './call'
import { Recorder, canRecord } from './recorder'
import { ringback, vibrate } from './ring'
import { camera as cameraSize, lowDelay, reachable, smooth } from './stream'
type Message = { clip: number; uid: number; id: number; sent: number; content: string; seen: boolean; pinned: boolean }
/** Marks a camera report on the captions channel; speech never starts with it. */
const cameraNote = '\u0001camera:'
export function Chat({ r }: { r: Ticket }) {
  const { d, act, toast, busy } = useApp(),
    me = d.me,
    id = r.id,
    active = r.state === 'active'
  const [text, T] = useState(''),
    [messages, M] = useState<Message[]>([]),
    [loaded, setLoaded] = useState(false),
    [offline, O] = useState(false)
  const [status, S] = useState(''),
    [incoming, I] = useState(''),
    [camera, C] = useState(true),
    [mic, A] = useState(true),
    [caption, F] = useState(''),
    [subtitles, U] = useState(false),
    [recording, setRecording] = useState(false),
    [full, setFull] = useState(false),
    [mirrored, setMirrored] = useState(true),
    // The other side starts on its front camera and reports when it switches.
    [remoteMirrored, setRemoteMirrored] = useState(true),
    [selected, select] = useState<number | null>(null)
  const menu = useRef<HTMLDialogElement>(null)
  const chosen = messages.find((m) => m.id === selected)
  const pinned = messages.find((m) => m.pinned)
  const revision = useRef(0)
  useEffect(() => {
    if (chosen && !menu.current?.open) menu.current?.showModal()
    if (!chosen) menu.current?.close()
  }, [chosen?.id])
  async function changeMessage(m: Message, action: 'pinMessage' | 'unpinMessage') {
    menu.current?.close()
    select(null)
    if (await act(action, { id, message: m.id })) {
      revision.current++
      M((list) => list.map((item) => ({ ...item, pinned: action === 'pinMessage' ? item.id === m.id : item.pinned && item.id !== m.id })))
    }
  }
  const log = useRef<HTMLDivElement>(null),
    local = useRef<HTMLVideoElement>(null),
    remote = useRef<HTMLVideoElement>(null),
    stage = useRef<HTMLDivElement>(null)
  const stream = useRef<MediaStream | null>(null),
    pc = useRef<RTCPeerConnection | null>(null),
    front = useRef(true),
    rec = useRef<any>(null),
    // Captions go straight to the other phone once the call is connected.
    channel = useRef<RTCDataChannel | null>(null),
    sentAt = useRef(0),
    directCaption = useRef(false),
    captionTimer = useRef<number | undefined>(undefined),
    generation = useRef(0)
  const hasRelay = d.ice.some((x) => [x.urls].flat().some((u) => /^turns?:/.test(u)))
  const signal = (kind, signal = 'end') => api('signal', { id, actor: me.id, kind, signal })
  function stop(tell = true) {
    generation.current++
    if (tell && (pc.current || incoming)) signal('hang').catch(() => {})
    rec.current?.abort()
    rec.current = null
    channel.current = null
    clearTimeout(captionTimer.current)
    directCaption.current = false
    sentAt.current = 0
    U(false)
    F('')
    leaveFull()
    stream.current?.getTracks().forEach((t) => t.stop())
    stream.current = null
    if (pc.current) {
      pc.current.onconnectionstatechange = null
      pc.current.close()
      pc.current = null
    }
    S('')
    I('')
    C(true)
    A(true)
  }
  useEffect(() => {
    if (!r.peer || (!active && !r.last)) return
    let alive = true,
      polling = false,
      after = 0,
      read = 0,
      nextChat = 0
    async function poll() {
      // Only fetch the transcript once a second, even during call signalling.
      const dialling = pc.current && pc.current.connectionState !== 'connected'
      const signalsOnly = Date.now() < nextChat
      if (signalsOnly && (!pc.current || (!dialling && channel.current?.readyState === 'open'))) return
      if (polling || (document.hidden && !pc.current)) return
      polling = true
      if (!signalsOnly) nextChat = Date.now() + 950
      try {
        const version = revision.current
        const data = await api('chat?id=' + id + '&after=' + after + (signalsOnly ? '&signals=1' : ''))
        if (!alive) return
        O(false)
        if (data.messages && version === revision.current) {
          M(data.messages)
          setLoaded(true)
        }
        for (const x of data.signals) {
          if (!alive || x.seq <= after || !active) continue
          after = x.seq
          // An offer left over from a call nobody answered must not ring again.
          if (x.kind === 'offer' && !pc.current && x.seq > Date.now() - 55000) {
            if (answering.id === id && answering.until > Date.now()) {
              answering.id = 0
              start(x.signal)
            } else I(x.signal)
          }
          if (x.kind === 'hang') {
            if (pc.current?.signalingState === 'have-local-offer') toast('Arama yanıtlanmadı.')
            stop(false)
          }
          if (x.kind === 'answer' && pc.current?.signalingState === 'have-local-offer')
            await pc.current.setRemoteDescription(JSON.parse(x.signal))
          if (x.kind === 'caption' && pc.current && !directCaption.current) F(x.signal)
        }
        const m = data.messages?.at(-1)
        if (m && m.id > read && !document.hidden) {
          await api('read', { id, last: m.id, actor: me.id })
          read = m.id
        }
      } catch {
        if (alive) O(true)
      } finally {
        polling = false
      }
    }
    poll()
    const interval = setInterval(poll, 250)
    return () => {
      alive = false
      clearInterval(interval)
      stop()
    }
  }, [id, active, me.id])
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight
  }, [messages.at(-1)?.id])
  useEffect(() => {
    // The camera can be ready before the call screen is drawn.
    if (local.current && stream.current && local.current.srcObject !== stream.current)
      local.current.srcObject = stream.current
  }, [status])
  const waiting = status === 'Yanıt bekleniyor…'
  useEffect(() => {
    if (waiting) return ringback()
  }, [waiting])
  useEffect(() => {
    if (caption) {
      const line = stage.current?.querySelector('.videos span')
      if (line) line.scrollTop = line.scrollHeight
      const t = setTimeout(() => F(''), 5000)
      return () => clearTimeout(t)
    }
  }, [caption])
  useEffect(() => {
    // Leaving with the Escape key or the phone's own gesture ends the mode here as well.
    const left = () => !document.fullscreenElement && setFull(false)
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.fullscreenElement) setFull(false)
    }
    document.addEventListener('fullscreenchange', left)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('fullscreenchange', left)
      document.removeEventListener('keydown', escape)
    }
  }, [])
  function leaveFull() {
    setFull(false)
    if (document.fullscreenElement && document.fullscreenElement === stage.current)
      document.exitFullscreen().catch(() => {})
  }
  function enterFull() {
    // iPhone has no full screen for pages: the call then covers the whole page instead.
    setFull(true)
    stage.current?.requestFullscreen?.().catch(() => {})
  }
  /** Sends what is being said while it is said; the server is only the fallback. */
  function sendCaption(words: string, final: boolean) {
    clearTimeout(captionTimer.current)
    const line = words.slice(-500)
    const dc = channel.current
    if (dc?.readyState === 'open') {
      try {
        dc.send(line)
        return
      } catch { /* The channel may be closing. */ }
    }
    const delay = 220 - (Date.now() - sentAt.current)
    if (!final && delay > 0) {
      captionTimer.current = window.setTimeout(() => sendCaption(line, false), delay)
      return
    }
    sentAt.current = Date.now()
    signal('caption', line).catch(() => {})
  }
  async function send(value: string) {
    if (value.trim() && (await act('send', { id, text: value }))) T('')
  }
  async function start(offer = '') {
    if (!navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection)
      return toast('Kamera ve güvenli tarayıcı bağlantısı gerekiyor.')
    const ticket = ++generation.current
    setRecording(false)
    S('Kamera izni bekleniyor…')
    I('')
    try {
      const video = { facingMode: 'user', ...cameraSize }
      const media = await navigator.mediaDevices
        .getUserMedia({ video, audio: true })
        .catch(() => navigator.mediaDevices.getUserMedia({ video, audio: false }))
      A(media.getAudioTracks().length > 0)
      if (generation.current !== ticket) {
        media.getTracks().forEach((t) => t.stop())
        return
      }
      stream.current = media
      smooth(media.getVideoTracks()[0])
      front.current = true
      setMirrored(true)
      setRemoteMirrored(true)
      if (local.current) local.current.srcObject = media
      const c = (pc.current = new RTCPeerConnection({ iceServers: d.ice }))
      media.getTracks().forEach((t) => c.addTrack(t, media))
      // Agreed on both sides in advance, so it needs no offer of its own.
      try {
        const words = c.createDataChannel('captions', { negotiated: true, id: 0, ordered: true })
        words.onopen = () => sendCamera()
        words.onmessage = (e) => {
          if (pc.current !== c) return
          const text = String(e.data)
          if (text.startsWith(cameraNote)) return setRemoteMirrored(text.slice(cameraNote.length) === 'front')
          directCaption.current = true
          F(text.slice(-500))
        }
        words.onclose = () => {
          if (pc.current === c) directCaption.current = false
        }
        channel.current = words
      } catch {
        // Video can work without a data channel. Use the signalling endpoint for captions.
        channel.current = null
      }
      c.ontrack = (e) => {
        if (remote.current) remote.current.srcObject = e.streams[0]
      }
      c.onconnectionstatechange = () => {
        if (c.connectionState === 'connected') {
          lowDelay(c)
          vibrate(200)
        }
        S(
          (
            {
              connected: 'Bağlandı',
              connecting: 'Bağlanıyor…',
              failed: 'Bağlantı kurulamadı. Görüşmeyi kapatıp tekrar dene.',
              disconnected: 'Bağlantı kesildi.',
            } as any
          )[c.connectionState] || 'Bekleniyor…',
        )
      }
      if (offer) await c.setRemoteDescription(JSON.parse(offer))
      await c.setLocalDescription(offer ? await c.createAnswer() : await c.createOffer())
      await reachable(c, hasRelay)
      if (generation.current !== ticket) return
      S(offer ? 'Bağlanıyor…' : 'Yanıt bekleniyor…')
      await signal(offer ? 'answer' : 'offer', JSON.stringify(c.localDescription))
      if (!offer)
        setTimeout(() => {
          if (pc.current === c && c.signalingState === 'have-local-offer') {
            stop()
            toast('Görüşme yanıtlanmadı.')
          }
        }, 55000)
    } catch {
      if (ticket === generation.current) {
        stop()
        toast('Görüşme başlatılamadı. Kamera, mikrofon ve bağlantıyı kontrol et.')
      }
    }
  }
  /** Tells the other phone which camera is on, so it shows the front camera as a mirror too. */
  function sendCamera() {
    const dc = channel.current
    if (dc?.readyState !== 'open') return
    try {
      dc.send(cameraNote + (front.current ? 'front' : 'back'))
    } catch { /* The channel may be closing. */ }
  }
  async function flip() {
    try {
      const media = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { exact: front.current ? 'environment' : 'user' }, ...cameraSize },
      })
      const next = media.getVideoTracks()[0]
      if (!stream.current || !pc.current) {
        next.stop()
        return
      }
      const prev = stream.current.getVideoTracks()[0]
      next.enabled = prev.enabled
      smooth(next)
      await pc.current
        .getSenders()
        .find((x) => x.track?.kind === 'video')!
        .replaceTrack(next)
      prev.stop()
      stream.current.removeTrack(prev)
      stream.current.addTrack(next)
      front.current = !front.current
      setMirrored(front.current)
      sendCamera()
      if (local.current) local.current.srcObject = stream.current
    } catch {
      toast('Diğer kamera kullanılamıyor.')
    }
  }
  async function subtitlesToggle() {
    if (subtitles) {
      clearTimeout(captionTimer.current)
      const a = rec.current
      rec.current = null
      a?.stop()
      return U(false)
    }
    if (
      !(await ask(
        'Konuşman tarayıcının tanıma hizmetine ve altyazı olarak karşı tarafa iletilecek. Kabul ediyor musun?',
        'Altyazı gönder',
      ))
    )
      return
    // The call may have ended while the question was open.
    if (!pc.current) return
    const a = (rec.current = new Recognition())
    a.lang = 'tr-TR'
    a.continuous = true
    // Words arrive while the sentence is still being spoken, not only at its end.
    a.interimResults = true
    a.onresult = (e) => {
      if (rec.current !== a || !e.results.length) return
      const last = e.results[e.results.length - 1]
      const parts: string[] = []
      let first = e.resultIndex ?? e.results.length - 1
      while (first > 0 && !e.results[first - 1].isFinal) first--
      for (let i = first; i < e.results.length; i++)
        parts.push(e.results[i][0].transcript.trim())
      const words = parts.join(' ').trim()
      if (words) sendCaption(words, last.isFinal)
    }
    a.onerror = (e) => {
      if (e.error === 'no-speech' || e.error === 'aborted') return
      rec.current = null
      toast('Otomatik altyazı kullanılamıyor.')
    }
    // Browsers end recognition after a pause; it goes on until the person stops it.
    a.onend = () => {
      if (rec.current === a && pc.current) {
        try {
          return a.start()
        } catch {
          /* Ended for good. */
        }
      }
      if (rec.current === a) rec.current = null
      U(false)
    }
    try {
      a.start()
      U(true)
    } catch {
      rec.current = null
      toast('Otomatik altyazı başlatılamadı.')
    }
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
  const canFilm = canRecord && !status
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
        {active && !status && !incoming && (
          <button className="outline small" onClick={() => start()}>
            <Video size={20} />
            Görüntülü ara
          </button>
        )}
      </div>
      {incoming && (
        <CallAlert peer={r.peer} answer={() => start(incoming)} reject={() => stop()} />
      )}
      {!!status && (
        <div ref={stage} className={'stage' + (full ? ' full' : '')}>
          {full && (
            <div className="fullBar">
              <button aria-label="Tam ekrandan çık" onClick={leaveFull}>
                <Minimize />
              </button>
              <button className="hang" aria-label="Görüşmeyi bitir" onClick={() => stop()}>
                <PhoneOff />
              </button>
            </div>
          )}
          <div className="videos">
            {/* A front camera is shown as a mirror on both phones. */}
            <video ref={remote} className={remoteMirrored ? 'mirror' : ''} autoPlay playsInline />
            <video ref={local} className={mirrored ? 'mirror' : ''} muted autoPlay playsInline />
            {caption && <span aria-live="polite">{caption}</span>}
          </div>
          <p role="status">{status}</p>
          <div className="callBar">
            <button
              onClick={() => {
                if (stream.current) {
                  stream.current.getVideoTracks()[0].enabled = !camera
                  C(!camera)
                }
              }}
            >
              <i>{camera ? <Video /> : <VideoOff />}</i>
              {camera ? 'Kamerayı kapat' : 'Kamerayı aç'}
            </button>
            <button
              onClick={() => {
                if (!stream.current?.getAudioTracks().length)
                  return toast('Mikrofon kullanılamıyor.')
                if (stream.current) {
                  stream.current.getAudioTracks()[0].enabled = !mic
                  A(!mic)
                  if (mic && rec.current) {
                    clearTimeout(captionTimer.current)
                    const a = rec.current
                    rec.current = null
                    a.stop()
                    U(false)
                  }
                }
              }}
            >
              <i>{mic ? <Mic /> : <MicOff />}</i>
              {mic ? 'Sesi kapat' : 'Sesi aç'}
            </button>
            <button onClick={flip}>
              <i>
                <RefreshCw />
              </i>
              Kamerayı çevir
            </button>
            {Recognition && (
              <button onClick={subtitlesToggle} disabled={!mic} aria-pressed={subtitles}>
                <i>
                  <Captions />
                </i>
                {subtitles ? 'Altyazıyı durdur' : 'Altyazı gönder'}
              </button>
            )}
            <button onClick={enterFull}>
              <i>
                <Maximize />
              </i>
              Tam ekran
            </button>
            <button className="hang" onClick={() => stop()}>
              <i>
                <PhoneOff />
              </i>
              Bitir
            </button>
          </div>
        </div>
      )}
      {offline && (
        <p className="chatOffline" role="status">
          Mesaj bağlantısı kesildi. Yeniden deneniyor…
        </p>
      )}
      {pinned && (
        <div className="chatPin">
          <button onClick={() => {
            const item = document.getElementById('message-' + pinned.id)
            item?.scrollIntoView({ block: 'center' })
            item?.focus({ preventScroll: true })
          }}>
            <Pin size={18} />
            <span><strong>Sabitlenen mesaj</strong>{pinned.content}</span>
          </button>
          <button aria-label="Sabitlemeyi kaldır" disabled={busy}
            onClick={() => changeMessage(pinned, 'unpinMessage')}><PinOff size={18} /></button>
        </div>
      )}
      <dialog ref={menu} className="sheet" aria-label="Mesaj seçenekleri" onClose={() => select(null)}>
        {chosen && <div className="stack">
          <p className="messagePreview">{chosen.content}</p>
          {(active || chosen.pinned) && (
            <button className="outline" disabled={busy}
              onClick={() => changeMessage(chosen, chosen.pinned ? 'unpinMessage' : 'pinMessage')}>
              {chosen.pinned ? <PinOff size={19} /> : <Pin size={19} />}
              {chosen.pinned ? 'Sabitlemeyi kaldır' : 'İkiniz için sabitle'}
            </button>
          )}
          <button className="outline" onClick={() => menu.current?.close()}>Vazgeç</button>
        </div>}
      </dialog>
      <div className="chatLog" ref={log} role="log" aria-label="Mesaj geçmişi" tabIndex={0}>
        {active && (
          <p className="callNote">
            Görüşme kaydedilmez. Doğrudan bağlantı ağ adresini karşı tarafa gösterebilir.{' '}
            {d.demo
              ? 'Demo hesaplar tek oturumludur. Görüşme için iki ayrı kayıtlı hesap kullan.'
              : !hasRelay
                ? 'Aktarım sunucusu tanımlı değil. Farklı ağlarda bağlantı kurulamayabilir.'
                : ''}{' '}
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
            <div id={'message-' + m.id} tabIndex={-1} className={'bubble ' + (m.uid === me.id ? 'mine' : '')}>
              {m.clip ? (
                <video
                  src={'/api/clip?id=' + m.id}
                  controls
                  playsInline
                  preload="metadata"
                  aria-label="Görüntülü mesaj"
                />
              ) : (
                m.content
              )}
              <small>
                {m.pinned && <Pin size={13} aria-label="Sabitlendi" />}
                {time(m.sent)}
                {m.uid === me.id && (m.seen ? ' · Okundu' : ' · Gönderildi')}
                {(active || m.pinned) && (
                  <button className="messageMore" aria-label="Mesaj seçenekleri" aria-haspopup="dialog"
                    onClick={() => select(m.id)}><Ellipsis size={19} /></button>
                )}
              </small>
            </div>
          </Fragment>
        ))}
        {!messages.length && <p className="dateMark">Henüz mesaj yok.</p>}
      </div>
      {active ? (
        <>
          {(canFilm || suggest) && (
            <div className="quickReplies">
              {canFilm && (
                <button className="chip" onClick={() => setRecording(true)}>
                  <Hand size={18} />
                  Video mesaj çek
                </button>
              )}
              {suggest &&
                ['Merhaba!', 'Yoldayım.', 'Girişteyim.', 'Teşekkürler.'].map((x) => (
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
                send(text)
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
              <button
                className="primary square"
                disabled={busy}
                aria-label="Gönder"
              >
                <SendHorizontal size={22} />
              </button>
            </form>
            <Share r={r} />
          </div>
          {recording && !status && <Recorder id={id} close={() => setRecording(false)} />}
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
