import { useRef } from 'react'
import { Hand, X } from 'lucide-react'
import { categories } from '../common'
import { categoryName, useApp } from './core'

// Each topic plays public/tid-<key>.mp4 with public/tid-<key>.vtt. The general guide is tid.mp4.
// Scripts are plain Turkish for the signer to interpret, not word-for-word glosses.
const topics: { key: string; title: string; script: string }[] = [
  {
    key: 'genel',
    title: 'Uygulama nasıl çalışır?',
    script:
      'Burası Engelsiz Köprü. Türk İşaret Dili bilen gönüllülerden ücretsiz destek alırsın. Önce talep oluştur. Bir gönüllü kabul edince profiline bak ve onayla. Sonra mesajlaşın veya görüntülü görüşün. Destek bitince ikiniz de tamamlandığını onaylayın. Acil durumda bu uygulamayı değil, 112’yi kullan.',
  },
  {
    key: 'hastane',
    title: categoryName(categories[0]),
    script:
      'Hastane, doktor veya eczane için bunu seç. Gönüllü, resmî tercüman yerine geçmez. Sağlık bilgilerini uygulamaya yazma.',
  },
  {
    key: 'karakol',
    title: categoryName(categories[1]),
    script:
      'Polis, karakol veya jandarma işlemleri için bunu seç. Acil tehlike varsa önce 112’ye ulaş. Gönüllü, resmî tercüman yerine geçmez.',
  },
  {
    key: 'adliye',
    title: categoryName(categories[2]),
    script:
      'Mahkeme veya avukat işleri için bunu seç. Gönüllü hukuki tavsiye veremez ve resmî tercüman yerine geçmez.',
  },
  {
    key: 'banka',
    title: categoryName(categories[3]),
    script:
      'Banka, kredi veya hesap işlemleri için bunu seç. Şifreni ve kart bilgilerini gönüllüye gösterme.',
  },
  {
    key: 'belediye',
    title: categoryName(categories[4]),
    script: 'Belediye işleri için bunu seç. Örneğin başvuru veya şikâyet.',
  },
  {
    key: 'egitim',
    title: categoryName(categories[5]),
    script: 'Okul, kurs, üniversite veya veli toplantısı için bunu seç.',
  },
  {
    key: 'kamu',
    title: categoryName(categories[6]),
    script: 'Nüfus veya vergi dairesi gibi devlet kurumları için bunu seç.',
  },
  {
    key: 'alisveris',
    title: categoryName(categories[7]),
    script: 'Market, mağaza veya ürün iadesi için bunu seç.',
  },
  {
    key: 'ulasim',
    title: categoryName(categories[8]),
    script: 'Otobüs, tren, bilet veya yol tarifi için bunu seç.',
  },
  {
    key: 'gunluk',
    title: categoryName(categories[9]),
    script: 'Ev sahibi, tamirci veya komşuyla görüşme gibi günlük işler için bunu seç.',
  },
  {
    key: 'diger',
    title: categoryName(categories[10]),
    script: 'İşin listede yoksa bunu seç ve kısaca açıkla.',
  },
  {
    key: 'tur',
    title: 'Form: Destek türü',
    script:
      'Yüz yüze seçersen gönüllü yanına gelir. Görüntülü seçersen telefondan veya bilgisayardan görüşürsünüz.',
  },
  {
    key: 'konum',
    title: 'Form: Buluşma yeri ve konum',
    script:
      'Nerede buluşacağınızı yaz ve ilçeni seç. Gönüllüler önce yalnızca yaklaşık uzaklığı görür. Tam konumunu sen izin verince görürler.',
  },
  {
    key: 'zaman',
    title: 'Form: Ne zaman?',
    script:
      'Hemen gerekiyorsa Şimdi’yi seç. Randevun varsa İleri tarih’i seç, günü ve saati gir. Sonra desteğin yaklaşık ne kadar süreceğini seç.',
  },
  {
    key: 'onay',
    title: 'Eşleşmeyi onaylama',
    script:
      'Bir gönüllü talebini kabul etti. Profiline bak. Uygunsa eşleşmeyi onayla. Uygun değilse başka gönüllü ara. Onaylamazsan bir süre sonra arama yeniden başlar.',
  },
  {
    key: 'tamamla',
    title: 'Desteği tamamlama',
    script:
      'Destek bitti mi? Bittiyse tamamlandığını onayla. Bitmediyse henüz tamamlanmadı seç. İkiniz de onaylayınca talep kapanır. Bir gün yanıt vermezsen tamamlanmış sayılır.',
  },
]
const fileName = (key: string) => (key === 'genel' ? 'tid' : 'tid-' + key)
// Category topics follow the general guide in the order of the shared category list.
export const categoryTopic = (category: string) =>
  category ? topics[categories.indexOf(category) + 1].key : ''

export function Tid({ topic }: { topic: string }) {
  const { d } = useApp(),
    dialog = useRef<HTMLDialogElement>(null),
    video = useRef<HTMLVideoElement>(null)
  if (!d.tid?.includes(topic)) return null
  const { title } = topics.find((t) => t.key === topic)!
  return (
    <>
      <button
        type="button"
        className="tidButton"
        aria-label={'TİD ile izle: ' + title}
        onClick={() => {
          dialog.current?.showModal()
          video.current?.play().catch(() => {})
        }}
      >
        <Hand size={18} aria-hidden="true" />
        TİD ile izle
      </button>
      <dialog
        ref={dialog}
        className="sheet tidDialog"
        aria-label={title}
        onClose={() => video.current?.pause()}
      >
        <div className="sheetHead">
          <h2>{title}</h2>
          <button
            type="button"
            className="round"
            aria-label="Kapat"
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
        </div>
        <video
          key={topic}
          ref={video}
          src={'/' + fileName(topic) + '.mp4'}
          controls
          playsInline
          preload="none"
        >
          <track
            kind="captions"
            src={'/' + fileName(topic) + '.vtt'}
            label="Türkçe"
            srcLang="tr"
            default
          />
        </video>
      </dialog>
    </>
  )
}
export function TidList() {
  const { d } = useApp()
  return (
    <>
      <p>
        {topics.filter((t) => d.tid.includes(t.key)).length} / {topics.length} video hazır. Videoyu
        ve Türkçe altyazısını aşağıdaki adlarla <code>public</code> klasörüne koyunca ilgili ekranda
        “TİD ile izle” düğmesi çıkar.
      </p>
      {topics.map((t) => {
        const ready = d.tid.includes(t.key)
        return (
          <div className="card stack" key={t.key}>
            <div className="between">
              <strong>{t.title}</strong>
              <span className={'pill ' + (ready ? 'done' : 'pending')}>
                {ready ? 'Hazır' : 'Eksik'}
              </span>
            </div>
            <p>{t.script}</p>
            <small>
              {fileName(t.key)}.mp4 ve {fileName(t.key)}.vtt
            </small>
          </div>
        )
      })}
    </>
  )
}
