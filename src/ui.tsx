import { InputHTMLAttributes, ReactNode, useEffect, useRef, useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'

// The clock and indicators belong to the phone frame on large screens. Phones show their own.
export function StatusBar() {
  const clock = () =>
    new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })
  const [now, tick] = useState(clock)
  useEffect(() => {
    const timer = setInterval(() => tick(clock()), 5000)
    return () => clearInterval(timer)
  }, [])
  return (
    <div className="statusBar" aria-hidden="true">
      <b>{now}</b>
      <svg width="76" height="14" viewBox="0 0 76 14" fill="currentColor">
        <rect x="0" y="8.5" width="3.4" height="4.5" rx="1" />
        <rect x="5.1" y="6.3" width="3.4" height="6.7" rx="1" />
        <rect x="10.2" y="3.7" width="3.4" height="9.3" rx="1" />
        <rect x="15.3" y="1" width="3.4" height="12" rx="1" />
        <g fill="none" stroke="currentColor" strokeWidth="2.1">
          <path d="M26.6 5.2a10.6 10.6 0 0 1 14.8 0M29.4 8.3a6.6 6.6 0 0 1 9.2 0" />
        </g>
        <path d="M34 13.2 31.4 10.6a3.7 3.7 0 0 1 5.2 0Z" />
        <rect x="49.6" y=".8" width="23" height="12.4" rx="3.9" fill="none" stroke="currentColor" opacity=".4" />
        <rect x="51.3" y="2.5" width="19.6" height="9" rx="2.4" />
        <path d="M74 5v4c.9-.3 1.4-1.1 1.4-2S74.9 5.3 74 5Z" opacity=".45" />
      </svg>
    </div>
  )
}

export function AccessIcon({ size = 24 }: { size?: number }) {
  return (
    <svg
      viewBox="0 0 26 26"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="13" cy="13" r="11.3" />
      <circle cx="13" cy="7.2" r="1.75" fill="currentColor" stroke="none" />
      <path d="M6.6 10.3Q13 12 19.4 10.3M13 11.4v3.4l-3 5.2m3-5.2 3 5.2" />
    </svg>
  )
}

/** A text field whose label rests inside it like a placeholder and moves up once it is in use. */
export function Field({
  label,
  hint,
  children,
  ...input
}: { label: string; hint?: string; children?: ReactNode } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="fieldWrap">
      <div className="field">
        <label>
          <input {...input} placeholder=" " />
          <span>{label}</span>
        </label>
        {children}
      </div>
      {hint && <small>{hint}</small>}
    </div>
  )
}
export function PasswordField(props: { hint?: string } & InputHTMLAttributes<HTMLInputElement>) {
  const [shown, show] = useState(false)
  return (
    <Field label="Şifre" name="password" required {...props} type={shown ? 'text' : 'password'}>
      <button
        type="button"
        className="eye"
        aria-label="Şifreyi göster"
        aria-pressed={shown}
        onClick={() => show(!shown)}
      >
        {shown ? <EyeOff size={22} /> : <Eye size={22} />}
      </button>
    </Field>
  )
}

type Question = { text: string; ok: string; danger: boolean; answer: (yes: boolean) => void }
let open: (q: Question) => void = () => {}
/** Asks for confirmation inside the app instead of in a browser dialog. */
export const ask = (text: string, ok = 'Onayla', danger = false) =>
  new Promise<boolean>((answer) => open({ text, ok, danger, answer }))
export function AskHost() {
  const [q, set] = useState<Question | null>(null),
    dialog = useRef<HTMLDialogElement>(null),
    cancel = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    open = (next) =>
      set((old) => {
        old?.answer(false)
        return next
      })
    return () => {
      open = (next) => next.answer(false)
    }
  }, [])
  useEffect(() => {
    if (q && !dialog.current?.open) dialog.current?.showModal()
    if (q?.danger) cancel.current?.focus()
  }, [q])
  function done(yes: boolean) {
    q?.answer(yes)
    set(null)
    dialog.current?.close()
  }
  return (
    <dialog
      ref={dialog}
      className="sheet"
      aria-labelledby="question"
      onCancel={(e) => {
        e.preventDefault()
        done(false)
      }}
    >
      {q && (
        <div className="stack">
          <p id="question">{q.text}</p>
          <button className={q.danger ? 'danger solid' : 'primary'} onClick={() => done(true)}>
            {q.ok}
          </button>
          <button ref={cancel} className="outline" onClick={() => done(false)}>
            Vazgeç
          </button>
        </div>
      )}
    </dialog>
  )
}
