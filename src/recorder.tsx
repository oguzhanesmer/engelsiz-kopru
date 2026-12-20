import { useEffect, useRef, useState } from 'react'
import { Circle, Square, RotateCcw, Send, X } from 'lucide-react'
import { useApp } from './core'

const MAX_SECONDS = 60
const MAX_BYTES = 12 * 1024 * 1024
// MP4 comes first because older iPhones cannot play WebM.
const format = [
  'video/mp4;codecs=avc1.42E01E',
  'video/mp4',
  'video/webm;codecs=vp8',
  'video/webm',
].find((type) => (window as any).MediaRecorder?.isTypeSupported(type))
export const canRecord = !!format && !!navigator.mediaDevices?.getUserMedia

export function Recorder({ id, close }: { id: number; close: () => void }) {
  const { d, toast } = useApp()
  const [phase, setPhase] = useState<'opening' | 'ready' | 'recording' | 'review' | 'sending'>(
      'opening',
    ),
    [seconds, count] = useState(0),
    [url, setUrl] = useState('')
  const live = useRef<HTMLVideoElement>(null),
    stream = useRef<MediaStream | null>(null),
    recorder = useRef<MediaRecorder | null>(null),
    clip = useRef<Blob | null>(null),
    mounted = useRef(true)
  const release = () => {
    stream.current?.getTracks().forEach((t) => t.stop())
    stream.current = null
  }
  async function open() {
    setPhase('opening')
    count(0)
    setUrl('')
    try {
      // Signing needs no sound, so the microphone is never requested.
      const media = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
      })
      if (!mounted.current) return media.getTracks().forEach((t) => t.stop())
      stream.current = media
      if (live.current) live.current.srcObject = media
      setPhase('ready')
      live.current?.parentElement?.scrollIntoView({ block: 'center' })
    } catch {
      if (!mounted.current) return
      toast('Kamera açılamadı. Tarayıcıdaki kamera iznini kontrol et.')
      close()
    }
  }
  useEffect(() => {
    mounted.current = true
    open()
    return () => {
      mounted.current = false
      if (recorder.current?.state === 'recording') recorder.current.stop()
      release()
    }
  }, [])
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url)
    },
    [url],
  )
  useEffect(() => {
    if (phase !== 'recording') return
    const started = Date.now()
    const timer = setInterval(() => {
      const passed = Math.floor((Date.now() - started) / 1000)
      count(passed)
      if (passed >= MAX_SECONDS) finish()
    }, 250)
    return () => clearInterval(timer)
  }, [phase])
  function begin() {
    const r = new MediaRecorder(stream.current!, {
      mimeType: format,
      videoBitsPerSecond: 1_000_000,
    })
    const parts: Blob[] = []
    r.ondataavailable = (e) => parts.push(e.data)
    r.onstop = () => {
      release()
      if (!mounted.current) return
      clip.current = new Blob(parts, { type: format!.split(';')[0] })
      setUrl(URL.createObjectURL(clip.current))
      setPhase('review')
    }
    recorder.current = r
    r.start()
    setPhase('recording')
  }
  function finish() {
    if (recorder.current?.state === 'recording') recorder.current.stop()
  }
  async function send() {
    const file = clip.current!
    if (file.size > MAX_BYTES) return toast('Video çok büyük. Daha kısa bir video çek.')
    setPhase('sending')
    try {
      const res = await fetch('/api/clip?id=' + id + '&actor=' + d.me.id, {
        method: 'POST',
        headers: { 'Content-Type': file.type },
        body: file,
      })
      if (!res.ok) throw new Error((await res.json()).error)
      toast('Görüntülü mesaj gönderildi.')
      if (mounted.current) close()
    } catch (e: any) {
      toast(e.message || 'Video gönderilemedi. Tekrar dene.')
      if (mounted.current) setPhase('review')
    }
  }
  const reviewing = phase === 'review' || phase === 'sending'
  return (
    <section className="recorder" aria-label="Görüntülü mesaj">
      {reviewing ? (
        <video
          key="review"
          src={url}
          controls
          autoPlay
          loop
          muted
          playsInline
          aria-label="Çektiğin video"
        />
      ) : (
        <video
          key="live"
          ref={live}
          className="mirror"
          autoPlay
          muted
          playsInline
          aria-label="Kamera"
        />
      )}
      <p role="status">
        {phase === 'opening'
          ? 'Kamera açılıyor…'
          : phase === 'ready'
            ? 'En çok ' + MAX_SECONDS + ' saniye. Ses kaydedilmez.'
            : phase === 'recording'
              ? 'Kaydediliyor'
              : phase === 'review'
                ? 'Videonu izle, hazırsan gönder.'
                : 'Gönderiliyor…'}
      </p>
      {phase === 'recording' && (
        <progress value={seconds} max={MAX_SECONDS} aria-label="Geçen süre" />
      )}
      <div className="line">
        {reviewing ? (
          <>
            <button className="primary" disabled={phase === 'sending'} onClick={send}>
              <Send size={18} />
              Gönder
            </button>
            <button className="outline" disabled={phase === 'sending'} onClick={open}>
              <RotateCcw size={18} />
              Yeniden çek
            </button>
          </>
        ) : phase === 'recording' ? (
          <button className="danger" onClick={finish}>
            <Square size={18} fill="currentColor" />
            Durdur ({MAX_SECONDS - seconds} sn)
          </button>
        ) : (
          <button className="primary" disabled={phase === 'opening'} onClick={begin}>
            <Circle size={18} fill="currentColor" />
            Kaydı başlat
          </button>
        )}
        <button className="outline" disabled={phase === 'sending'} onClick={close}>
          <X size={18} />
          Vazgeç
        </button>
      </div>
    </section>
  )
}
