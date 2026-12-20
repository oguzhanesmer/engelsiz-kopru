import { useEffect, useRef, useState } from 'react'

const synth = window.speechSynthesis as SpeechSynthesis | undefined
// Browsers load their voices late, and some only after the first request.
synth?.getVoices()

function turkish() {
  const voices = synth!.getVoices().filter((v) => /^tr\b|^tr_/i.test(v.lang))
  return voices.find((v) => v.localService) || voices[0]
}
/** Without this, an iPhone with its silent switch on reads without a sound. */
function session(type: 'playback' | 'auto') {
  const audio = (navigator as any).audioSession
  try {
    if (audio) audio.type = type
  } catch {
    /* Older versions follow the silent switch. */
  }
}
const failed =
  'Ses çalınamadı. Telefonun ayarlarında Türkçe metin okuma sesinin yüklü olduğunu kontrol et.'

/** Reads aloud and reports it on screen, as the person holding the phone may not hear it. */
export function useSpeech() {
  const [reading, setReading] = useState(false),
    [note, setNote] = useState('')
  // Also keeps the utterance alive: browsers drop one that nothing refers to.
  const current = useRef<SpeechSynthesisUtterance | null>(null),
    timer = useRef(0)

  function finish(message = '') {
    clearTimeout(timer.current)
    current.current = null
    setReading(false)
    setNote(message)
    session('auto')
  }
  function stop() {
    finish()
    synth?.cancel()
  }
  function start(text: string, retry: boolean) {
    const utterance = new SpeechSynthesisUtterance(text)
    const voice = turkish()
    utterance.lang = 'tr-TR'
    // The second attempt leaves the choice of voice to the device.
    if (voice && !retry) utterance.voice = voice
    current.current = utterance
    const mine = () => current.current === utterance
    const fail = () => {
      if (!mine()) return
      clearTimeout(timer.current)
      if (retry) {
        finish(failed)
        synth!.cancel()
      } else begin(text, true)
    }
    utterance.onstart = () => {
      if (!mine()) return
      clearTimeout(timer.current)
      setNote(
        synth!.getVoices().length && !turkish()
          ? 'Cihazda Türkçe ses yok, okuma anlaşılmayabilir.'
          : 'Sesli okunuyor…',
      )
    }
    utterance.onend = () => mine() && finish()
    utterance.onerror = fail
    timer.current = window.setTimeout(fail, 3500)
    synth!.resume()
    synth!.speak(utterance)
  }
  function begin(text: string, retry: boolean) {
    current.current = null
    clearTimeout(timer.current)
    if (!synth!.speaking && !synth!.pending) return start(text, retry)
    // Cancelling right before speaking makes some phones drop the new text as well.
    synth!.cancel()
    timer.current = window.setTimeout(() => start(text, retry), 120)
  }
  function read(text: string) {
    if (!text.trim()) return
    if (!synth) return setNote('Bu tarayıcı sesli okumayı desteklemiyor.')
    session('playback')
    setReading(true)
    setNote('Ses hazırlanıyor…')
    begin(text, false)
  }
  useEffect(() => stop, [])
  return { reading, note, read, stop }
}
