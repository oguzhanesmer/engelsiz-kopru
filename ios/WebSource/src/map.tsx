import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import { MapPin } from 'lucide-react'

export default function MapPicker({ point, change }) {
  const ref = useRef<HTMLDivElement>(null),
    map = useRef<L.Map | null>(null)
  const [error, fail] = useState(false)
  useEffect(() => {
    const m = L.map(ref.current!).setView(point || [39, 35], point ? 14 : 6)
    map.current = m
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    })
      .on('tileerror', () => fail(true))
      .addTo(m)
    m.on('click', (e) => {
      m.panTo(e.latlng)
      change([e.latlng.lat, e.latlng.lng])
    })
    return () => {
      m.remove()
    }
  }, [])
  useEffect(() => {
    if (point) map.current?.setView(point, Math.max(map.current.getZoom(), 14))
  }, [point])
  return (
    <div>
      <div className="mapWrap">
        <div ref={ref} className="map" aria-label="Harita, ok tuşlarıyla hareket ettir" />
        <MapPin className="mapCenter" size={34} fill="white" />
      </div>
      {error && <p role="alert">Harita yüklenemedi. İlçe veya koordinat seçebilirsin.</p>}
      <button
        type="button"
        className="outline"
        onClick={() => {
          const c = map.current!.getCenter()
          change([c.lat, c.lng])
        }}
      >
        Harita merkezini seç
      </button>
    </div>
  )
}
