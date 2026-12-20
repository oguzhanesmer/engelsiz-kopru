import { ChevronRight, MessageSquareMore } from 'lucide-react'
import { AccessButton, useApp } from './core'

/** Shown after signing out. The demo has no real accounts, so a role is chosen instead. */
export function Welcome() {
  const { act, go } = useApp()
  const enter = (id: number) => act('switch', { id }, 'home')
  return (
    <div className="welcome">
      <div className="welcomeTop">
        <span className="logo">
          <img src="logo.svg" alt="" />
          <span>
            Engelsiz <b>Köprü</b>
          </span>
        </span>
        <div className="quickAccess">
          <button className="round" aria-label="İletişim kartları" onClick={() => go('cards')}>
            <MessageSquareMore size={23} />
          </button>
          <AccessButton />
        </div>
      </div>
      <div className="collage" aria-hidden="true" />
      <h1>İletişimde yan yanayız.</h1>
      <p>Bu bir deneme sürümüdür. Girmek için bir örnek hesap seç, şifre gerekmez.</p>
      <div className="stack">
        <button className="primary pillBtn" onClick={() => enter(1)}>
          Destek alan olarak gir <ChevronRight size={20} />
        </button>
        <button className="outline pillBtn" onClick={() => enter(2)}>
          Gönüllü olarak gir
        </button>
      </div>
      <div className="authEnd">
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
