// Call sounds are generated here, so there is no audio file to download before the first ring.
let audio: AudioContext | undefined
/** Browsers allow sound only after the person has touched the page once. */
function unlock() {
  if (!window.AudioContext) return
  audio ||= new AudioContext()
  if (audio.state !== 'running') audio.resume().catch(() => {})
}
for (const event of ['pointerup', 'touchend', 'keydown', 'click'])
  window.addEventListener(event, unlock, { capture: true, passive: true })

type Note = [frequency: number, start: number, length: number]
const incoming: Note[] = [
  [659, 0, 0.18],
  [784, 0.2, 0.18],
  [988, 0.4, 0.34],
  [659, 0.95, 0.18],
  [784, 1.15, 0.18],
  [988, 1.35, 0.34],
]
const outgoing: Note[] = [[450, 0, 1.2]]

/** Plays the notes every few seconds until the returned function is called. */
function repeat(notes: Note[], every: number, volume: number) {
  let out: GainNode | undefined
  function play() {
    if (localStorage.ringtone === '0' || audio?.state !== 'running') return
    out?.disconnect()
    out = audio.createGain()
    out.gain.value = volume
    out.connect(audio.destination)
    for (const [frequency, start, length] of notes) {
      const from = audio.currentTime + 0.02 + start,
        tone = audio.createOscillator(),
        shape = audio.createGain()
      tone.type = 'triangle'
      tone.frequency.value = frequency
      // Soft edges keep the tone from clicking.
      shape.gain.setValueAtTime(0, from)
      shape.gain.linearRampToValueAtTime(1, from + 0.02)
      shape.gain.setValueAtTime(1, from + length - 0.05)
      shape.gain.linearRampToValueAtTime(0, from + length)
      tone.connect(shape).connect(out)
      tone.start(from)
      tone.stop(from + length)
    }
  }
  play()
  const timer = setInterval(play, every)
  return () => {
    clearInterval(timer)
    out?.disconnect()
  }
}
function nativeHaptics() {
  return (window as any).webkit?.messageHandlers?.callHaptic
}
export const canVibrate = () => typeof navigator.vibrate === 'function' || !!nativeHaptics()
export function vibrate(pattern: number | number[]) {
  if (localStorage.vibrate === '0' || document.hidden) return
  try {
    if (nativeHaptics()) nativeHaptics().postMessage('pulse')
    else navigator.vibrate?.(pattern)
  } catch {
    // Some embedded browsers expose the API but deny access.
  }
}
function alertLoop(notes: Note[], every: number, volume: number, pattern: number[]) {
  const buzz = () => vibrate(pattern)
  buzz()
  const timer = setInterval(buzz, every)
  document.addEventListener('visibilitychange', buzz)
  const silence = repeat(notes, every, volume)
  return () => {
    clearInterval(timer)
    document.removeEventListener('visibilitychange', buzz)
    silence()
    navigator.vibrate?.(0)
  }
}
/** Somebody is calling: sound and vibration together. */
export function ring() {
  return alertLoop(incoming, 2900, 0.5, [600, 180, 600, 180, 600])
}
/** Waiting for the other side to answer. */
export const ringback = () => alertLoop(outgoing, 4000, 0.12, [120, 90, 120])
/** Lets the person hear the sound when turning it on. */
export function sample() {
  unlock()
  setTimeout(repeat(incoming.slice(0, 3), 60000, 0.5), 1000)
}
