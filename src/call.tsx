import { useEffect, useRef } from 'react'
import { PhoneOff, Video } from 'lucide-react'
import { Avatar, Person } from './core'

// Set by the app-wide alert; the chat screen answers this request's offer as soon as it arrives.
export const answering = { id: 0, until: 0 }

export function CallAlert({
  peer,
  answer,
  reject,
}: {
  peer: Person
  answer: () => void
  reject: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    dialog.current?.showModal()
    const title = document.title
    document.title = 'Görüntülü arama · ' + peer.name
    const buzz = () => localStorage.vibrate !== '0' && navigator.vibrate?.([500, 250, 500])
    buzz()
    const timer = setInterval(buzz, 2000)
    return () => {
      clearInterval(timer)
      navigator.vibrate?.(0)
      document.title = title
    }
  }, [])
  return (
    <dialog
      ref={dialog}
      className="callAlert"
      aria-labelledby="callTitle"
      onCancel={(e) => {
        e.preventDefault()
        reject()
      }}
    >
      <div>
        <p>Görüntülü arama</p>
        <span className="ring">
          <Avatar p={peer} />
        </span>
        <h2 id="callTitle">{peer.name} arıyor</h2>
        <div className="callActions">
          <button className="danger" onClick={reject}>
            <PhoneOff />
            Reddet
          </button>
          <button className="primary" onClick={answer}>
            <Video />
            Yanıtla
          </button>
        </div>
      </div>
    </dialog>
  )
}
