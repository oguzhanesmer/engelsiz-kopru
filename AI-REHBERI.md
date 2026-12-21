# Engelsiz Köprü geliştirme rehberi

Projeyi bir kod editöründe veya yapay zekâ aracında açarken `package.json`, `src`, `server` ve `ios` içeren en üst klasörü seçin. Bu kopya bağımsızdır. Başka bir klasörde çalışan uygulamayla otomatik eşitlenmez.

## İlk deneme

Node.js 24 veya üzeri kuruluysa Windows’ta `Baslat.cmd` ile hazır web sürümünü açın. Adres [localhost:4190](http://localhost:4190/) olur. Sunucu penceresinde Ctrl+C ile durdurabilirsiniz. Örnek hesaplar, kurulum seçenekleri ve sınırlar [README.md](README.md) içinde anlatılıyor.

## Kod haritası

| Konu | Başlangıç dosyaları |
| --- | --- |
| Tanıtım sitesi (`/`) ve uygulama (`/uygulama`) | `public/index.html`, `public/tanitim.css`, `public/tanitim.js` ve `public/uygulama.html`. Bunlar doğrudan sunulur. |
| Web gezinmesi, ana sayfa, ortak bileşenler | `src/main.tsx`, `src/Actions.tsx`, `src/core.tsx`, `src/ui.tsx` |
| Karşılama, giriş, kayıt | `src/auth.tsx` |
| Profil fotoğrafı seçme ve kırpma | `src/photo.tsx` (iki sürümde aynı dosya) |
| Talepler, profil formu ve konum | `src/requests.tsx`, `src/location.js`, `test/location.test.mjs` |
| Hesap, sohbet, kurumlar | `src/account.tsx`, `src/chat.tsx`, `src/groups.tsx` |
| Video mesaj, arama uyarısı, geri bildirim, TİD videoları | `src/recorder.tsx`, `src/call.tsx`, `src/feedback.tsx`, `src/tid.tsx` |
| Kurulum ve anlık bildirim | `src/push.ts`, `public/sw.js`, `public/app.webmanifest`, `server/push.mjs` |
| Görünüm ve görseller | `src/style.css`, `src/fonts/`, `public/istanbul-tid.webp`, `public/ornek.webp`. Özgün PNG dosyaları `tasarim/kaynak/` içinde |
| HTTP, veritabanı, eşleşme | `server/index.mjs`, `server/schema.sql`, `server/store.mjs`, `server/match.mjs` |
| Yetkilendirme ve testler | `server/security.mjs`, `server/store.mjs`, `test/platform.test.mjs`, `test/features.test.mjs` |
| iPhone uygulaması | `ios/EngelsizKopru.swift`, `ios/EngelsizKopru.xcodeproj` |
| iPhone çevrimdışı demosu | `ios/WebSource/src/`, `ios/WebSource/domain/`, `ios/WebSource/test.mjs` |

İlçe adı cihaz üzerinde hesaplanır. `src/districts.js` büyük bir sınır verisi dosyasıdır. Ana pakete girmez, yalnızca konum seçilirken indirilir. Harita da ayrı parçadır (`src/map.tsx`). Konum mantığını anlamak için önce `src/location.js` ve testini inceleyin. Veri kaynağı ve lisans `licenses/turkiye-adm2.txt` içindedir.

## Değişiklikleri çalıştırma

Web için kök klasörde, iPhone demosu için `ios/WebSource` içinde ayrı ayrı çalışın. İlk kurulumda veya kilit dosyası değiştiğinde `npm ci` çalıştırın. Sonraki değişikliklerde ilgili klasörde şu komutları kullanın.

```sh
npm run check
npm test
npm run build
```

Web derlemesi `public/app.js`, `public/app.css` ve `public/chunk-*.js` dosyalarını, iPhone derlemesi `ios/Web/app.js` ve `ios/Web/app.css` dosyalarını üretir. Kaynakları düzenleyin ve derlemeden sonra sayfayı yenileyin. Web sunucusu değiştiyse yeniden başlatın. Terminalden `npm start` varsayılan olarak 4188 portunu kullanır. PowerShell’de 4190 için önce `$env:PORT = '4190'` çalıştırın.

İki arayüz aynı tasarımı ayrı kaynak ağaçlarında kullanır. `ios/WebSource/src/style.css`, kökteki `src/style.css` ile yalnızca iki görsel yolunda ayrılır. Stil değişikliklerini ikisine de uygulayın. `main` dalına gönderilen her değişiklikte `.github/workflows/pages.yml` iPhone demosunu derler ve GitHub Pages’te yayınlar. Yayın sırasında `ios/WebSource/pages.mjs` sayfaya sürüm numarası ekler, böylece tarayıcılar eski kopyada kalmaz. iPhone demosunda çıkış yapılınca `ios/WebSource/src/welcome.tsx` açılır ve örnek hesap seçilir. Gerçek giriş ve kayıt, görüntülü arama, video mesaj, TİD videoları ve geri bildirim yoktur. İkisini de etkileyen değişikliklerde iPhone’a özgü göreli görsel yollarını, cihaz içi veritabanını ve izinleri koruyun. Xcode kurulumu için [ios/KURULUM.txt](ios/KURULUM.txt) dosyasına bakın.

## Canlı sunucuya kurma

Gerçek uygulama Windows VPS’te `C:\EngelsizKopru` klasöründe çalışır. `main` dalına göndermek onu güncellemez; GitHub Pages yalnızca iPhone demosunu yayınlar. Sunucuyu veya web arayüzünü etkileyen değişiklikten sonra kontrol ve derleme komutları geçince `npm run paket` ile `output/EK-Guncelle.cjs` hazırlanır ve VPS’te çalıştırılır. Kurulum başarılı olunca `npm run paket -- --kuruldu` ile `deploy/vps.json` güncellenir. Ayrıntılar README’deki **Canlı sunucu: Windows VPS** bölümündedir. Veritabanı değişikliklerini mevcut kayıtları koruyacak biçimde yazın. Hazırlanan betikler `output/` klasöründe kalır ve depoya eklenmez.

## Görsel kontrol ve paylaşım

- `tasarim/referans/` özgün tasarımları, `tasarim/onizleme/` mevcut uygulamanın örnek ekranlarını içerir. Bu görseller önceki arayüze aittir. Uygulama telefonda tam ekran, 481 pikselden geniş ekranlarda ortalanmış telefon çerçevesinde açılır. 320 ve 390 piksel genişlikte, masaüstünde ve %150 yazı boyutunda kontrol edin. Çerçeve ölçüleri `src/style.css` başındaki `--frame-*` değişkenlerindedir.
- Örnek konumla test için 39.7900, 30.5050 koordinatları Tepebaşı, Eskişehir sonucunu vermeli. Talep oluşturulduktan sonra ayrıntı ekranını da kontrol edin.
- Bu kopya örnek verilerle başlar. Web sunucusu ilk çalıştırmada `private/` klasörünü oluşturur. Başka bir araca dosya yüklerken bu klasörü, ortam dosyalarını, imzalama anahtarlarını ve `node_modules/` dizinlerini dışarıda tutun. Bazı araçlar `.gitignore` dosyasını dikkate almayabilir.
