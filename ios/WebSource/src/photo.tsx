import { useEffect, useRef, useState } from 'react'
import { roles } from '../common'
import { Avatar, Verified, useApp } from './core'
import { ask } from './ui'

// Photos are cropped here and saved as a small new image, so the original file and the
// location data inside it never leave the device.
const SIZE = 320,
  LARGEST = 1280
const read = (file: File) =>
  new Promise<HTMLCanvasElement>((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = reject
    reader.onload = () => {
      const image = new Image()
      image.onerror = reject
      image.onload = () => {
        const scale = Math.min(1, LARGEST / Math.max(image.width, image.height)),
          canvas = document.createElement('canvas')
        canvas.width = Math.max(1, Math.round(image.width * scale))
        canvas.height = Math.max(1, Math.round(image.height * scale))
        const context = canvas.getContext('2d')
        if (!context) return reject()
        context.fillStyle = '#fff'
        context.fillRect(0, 0, canvas.width, canvas.height)
        context.drawImage(image, 0, 0, canvas.width, canvas.height)
        resolve(canvas)
      }
      image.src = String(reader.result)
    }
    reader.readAsDataURL(file)
  })
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))

function Crop({ picture, close }: { picture: HTMLCanvasElement; close: () => void }) {
  const { act, busy } = useApp()
  const { width, height } = picture
  const dialog = useRef<HTMLDialogElement>(null),
    canvas = useRef<HTMLCanvasElement>(null),
    from = useRef<[number, number] | null>(null)
  // The centre of the visible square, in pixels of the picture. Faces are usually above the middle.
  const [view, set] = useState({ zoom: 1, x: width / 2, y: height * 0.4 })
  const side = Math.min(width, height) / view.zoom,
    x = clamp(view.x, side / 2, width - side / 2),
    y = clamp(view.y, side / 2, height - side / 2)
  const move = (dx: number, dy: number) => set({ ...view, x: x + dx * side, y: y + dy * side })
  useEffect(() => {
    dialog.current?.showModal()
  }, [])
  useEffect(() => {
    canvas.current
      ?.getContext('2d')
      ?.drawImage(picture, x - side / 2, y - side / 2, side, side, 0, 0, SIZE, SIZE)
  }, [picture, x, y, side])
  async function save() {
    await act(
      'photo',
      { data: canvas.current!.toDataURL('image/jpeg', 0.85) },
      undefined,
      'Profil fotoğrafın kaydedildi.',
    )
    close()
  }
  return (
    <dialog ref={dialog} className="sheet" aria-labelledby="cropTitle" onClose={close}>
      <div className="stack">
        <h2 id="cropTitle">Fotoğrafı ayarla</h2>
        <p>Yüzün dairenin içinde kalacak şekilde fotoğrafı sürükle.</p>
        <canvas
          ref={canvas}
          className="cropper"
          width={SIZE}
          height={SIZE}
          tabIndex={0}
          role="application"
          aria-label="Fotoğraf önizlemesi. Taşımak için ok tuşlarını kullan."
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId)
            from.current = [e.clientX, e.clientY]
          }}
          onPointerMove={(e) => {
            if (!from.current) return
            const size = e.currentTarget.clientWidth
            move((from.current[0] - e.clientX) / size, (from.current[1] - e.clientY) / size)
            from.current = [e.clientX, e.clientY]
          }}
          onPointerUp={() => (from.current = null)}
          onPointerCancel={() => (from.current = null)}
          onKeyDown={(e) => {
            const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[
              e.key
            ]
            if (!step) return
            e.preventDefault()
            move(step[0] * 0.05, step[1] * 0.05)
          }}
        />
        <label className="zoom">
          Yakınlaştır
          <input
            type="range"
            min={1}
            max={4}
            step={0.05}
            value={view.zoom}
            onChange={(e) => set({ x, y, zoom: Number(e.target.value) })}
          />
        </label>
        <button className="primary" disabled={busy} onClick={save}>
          {busy ? 'Kaydediliyor…' : 'Fotoğrafı kaydet'}
        </button>
        <button className="outline" onClick={close}>
          Vazgeç
        </button>
      </div>
    </dialog>
  )
}

/** The card at the top of the profile, where the photo is added, changed and removed. */
export function MeCard() {
  const { d, act, toast, busy } = useApp(),
    u = d.me
  const file = useRef<HTMLInputElement>(null),
    [picture, set] = useState<HTMLCanvasElement | null>(null)
  const choose = () => file.current?.click()
  const label = u.photo ? 'Fotoğrafı değiştir' : 'Fotoğraf ekle'
  return (
    <div className="card me">
      <button className="meAvatar" aria-label={label} onClick={choose}>
        <Avatar p={u} />
        {u.verified && <Verified size={24} />}
      </button>
      <div>
        <h2>{u.name}</h2>
        <p>
          {roles[u.role]} · {u.email}
        </p>
        <div className="photoLinks">
          <button className="link" onClick={choose}>
            {label}
          </button>
          {!!u.photo && (
            <button
              className="link"
              disabled={busy}
              onClick={async () =>
                (await ask('Profil fotoğrafın silinsin mi?', 'Fotoğrafı kaldır', true)) &&
                act('photo', { data: null }, undefined, 'Profil fotoğrafın kaldırıldı.')
              }
            >
              Kaldır
            </button>
          )}
        </div>
      </div>
      <input
        ref={file}
        type="file"
        accept="image/*"
        hidden
        onChange={async (e) => {
          const chosen = e.target.files?.[0]
          // Lets the same file be chosen again.
          e.target.value = ''
          if (!chosen) return
          try {
            set(await read(chosen))
          } catch {
            toast('Bu dosya açılamadı. JPEG veya PNG biçiminde bir fotoğraf seç.')
          }
        }}
      />
      {picture && <Crop picture={picture} close={() => set(null)} />}
    </div>
  )
}
