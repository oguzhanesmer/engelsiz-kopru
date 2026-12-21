# Engelsiz Köprü

**[Demoyu tarayıcıda aç](https://oguzhanesmer.github.io/engelsiz-kopru/)**. Demo sunucusuz çalışır. Örnek kayıtlar yalnızca açık olan sayfada tutulur ve sayfa yenilenince silinir. Gerçek kayıt, giriş, görüntülü arama ve video mesaj için aşağıdaki sunucuyu çalıştırın.

Web projesi bu klasörün kökündedir. [Geliştirme rehberi](AI-REHBERI.md) kodun yapısını ve iki sürümün nasıl güncelleneceğini anlatır. [iPhone kurulumu](ios/KURULUM.txt) ve [tasarım referansları](tasarim/referans/) aynı klasörde yer alır.

Türk İşaret Dili desteği isteyen kişilerle gönüllüleri eşleştiren, mobil öncelikli yerel web uygulaması. Uygulamada ücret, reklam, komisyon veya sıralama yoktur.

## Başlatma

**Sunucusuz önizleme** için `public/index.html` dosyasına çift tıklayın. Tanıtım sayfası ve animasyonlar doğrudan açılır. **Demoyu aç** düğmesi `ios/Web` klasöründeki çevrimdışı örnek uygulamayı kullanır. Gerçek kayıt, giriş ve görüntülü görüşme için yerel sunucuyu başlatın.

Windows’ta **Baslat.cmd** dosyasını açın. Tarayıcıda [Engelsiz Köprü](http://localhost:4190/) açılır. Yerel sunucuyu durdurmak için başlatıcı penceresinde Ctrl+C kullanın. Bu kopyada Windows başlatıcısı 4190 portunu kullanır. Doğrudan çalıştırılan Node.js sunucusunun varsayılan portu 4188’dir.

Node.js 24 veya üzeri gerekir. Bu sürüm Node.js 26.13.1 ile sınandı. Derlenmiş dosyalar pakettedir. Başlatmak için npm kurulumu gerekmez. Diğer işletim sistemlerinde proje klasöründe `node server/index.mjs` çalıştırın. ZIP dosyasını kullanıyorsanız önce tamamını çıkarın.

## Beş dakikalık deneme

1. Tanıtım sayfasında **Uygulamayı aç** seçeneğiyle [uygulamaya](http://localhost:4190/uygulama) geçin. İlk yerel açılışta Zeynep’in ana sayfasını görürsünüz. Sol üstteki fotoğraf profili açar. Demo hesaplar arasında **Profil → Rol Seçimi** ile geçilir. Randevu, profil fotoğrafları, kurum ve kişiler kurgusaldır. Gerçek kayıt veya giriş için **Profil → Çıkış yap** seçin.
2. **Şimdi destek iste** ile **Karakol ve güvenlik** seçin. Örnek bir buluşma yeri yazın. Kadıköy merkezini kullanın. Konumun eşleştirmede kullanılması için onayı işaretleyin ve talebi gönderin.
3. **Profil** ekranından **Gönüllü** rolüne geçin. Uygun taleplerden oluşturduğunuz talebi seçip kabul edin. Aynı yerden **Destek alan** rolüne geri dönün.
4. **Taleplerim** içinde gönüllüyü inceleyin. **Eşleşmeyi Onayla** ile mesajlaşmayı açın. İsterseniz tam buluşma konumunu ayrıca paylaşın ve paylaşımı durdurun. Gönderilen mesajı diğer rolde açınca okundu bilgisini görebilirsiniz.
5. Talep ayrıntılarında **Desteği tamamla** işlemini yapın. Ardından diğer role geçip **Tamamlandığını onayla** seçin. Kayıt **Taleplerim → Geçmiş** bölümüne taşınır.
6. **Kurum** rolünden program oluşturun, **Gönüllü** rolünden katılın ve kurum panelinden başvuruyu onaylayın. **Yönetici** rolüyle hesapları, başvuruları, şikâyetleri ve olay kayıtlarını inceleyin.

Her deneme oturumu ayrı bir bellek içi veritabanı kullanır. Çıkışta, gerçek hesaba geçildiğinde, süre dolduğunda veya sunucu yeniden başladığında örnek oturum silinir. Giriş ekranından yeni demo açılabilir. Daha önce gerçek hesapla girilen tarayıcıda oturum bitince demo yerine giriş ekranı açılır. Gerçek kayıtlara demo hesapları erişemez.

## İki bağımsız hesapla kullanım

- Normal tarayıcıda ve ayrı bir gizli pencerede farklı e-posta adresleriyle iki hesap oluşturun. Sekmeler aynı oturum çerezini paylaşır. Bir hesap destek alan, diğeri gönüllü olmalıdır.
- Gönüllünün profilinden en az orta seviye TİD, uygun kategori ve destek türü seçin. Aynı ilçede konum kaydedip müsaitliği açın. Eğitim veya günlük yaşam talebiyle başlayın.
- Sağlık, güvenlik, adliye ve finans talepleri için ileri seviye ve yönetici doğrulaması gerekir. Başlangıç seviyesi talep kabul edemez. Seviye ve ad değişiklikleri yeni inceleme gerektirir.
- Görüntülü arama için iki hesabın da aynı onaylı talebin mesajlarını açması gerekir. Kullanıcılar kameraya izin verir. Mikrofon yoksa yalnızca video denenir. Karşı taraf hangi sayfada olursa olsun tam ekran arama uyarısı görür ve **Yanıtla** seçer. Alt yazı gönderimi tarayıcının konuşma tanıma desteğine bağlıdır.
- Konum seçimi ilçe merkezleri, elle koordinat, GPS ve OpenStreetMap üzerinden yapılabilir. GPS ve harita seçimlerinde ilçe ve şehir cihazdaki sınır verisiyle belirlenir. Açılır listedeki hazır ilçe merkezleri örneklerle sınırlıdır. Diğer yerlerde haritayı, GPS’i veya elle girişi kullanın. Harita için internet gerekir. Görüntülenen bölgenin harita istekleri OpenStreetMap’e gider.
- **Profil → Erişilebilirlik** altında boyut, kontrast, desteklenen tarayıcılarda titreşim ve bildirim tercihleri bulunur. **Yardım merkezi → İletişim araçları ve asistan** konuşma ve metin özelliklerini açar.
- Sohbette **Video mesaj çek** en çok 60 saniyelik sessiz video gönderir. Dosya sınırı 12 MB, sohbet başına sınır 50 videodur. Demo hesaplarda 5 videodur.
- **Profil → Fotoğraf ekle** profil fotoğrafı seçmeyi, kırpmayı, değiştirmeyi ve kaldırmayı sağlar. Fotoğraf cihazda küçültülür, özgün dosya ve içindeki konum bilgisi sunucuya gönderilmez. Destek alan, talebini kabul eden gönüllünün fotoğrafını görür. Gönüllü, destek alanın fotoğrafını eşleşme onaylanınca görür. Yönetici fotoğrafları görebilir ve kaldırabilir. Engellenen kişiye fotoğraf gösterilmez.
- **Profil → Erişilebilirlik → Telefonda kullanım** uygulamayı cihaza kurmayı ve uygulama kapalıyken bildirim almayı sağlar. Demo hesaplarda uygulama dışı bildirim yoktur. Telefonda kurulum ve bildirim için sunucu HTTPS üzerinden yayımlanmalıdır. iPhone’da uygulama önce ana ekrana eklenmelidir.
- Destek bitince iki tarafa da kısa sorular sorulur. Yanıtları yalnızca yönetici görür.
- E-posta sahipliği doğrulanmaz. Telefon numarası isteğe bağlıdır, SMS ile doğrulanmaz ve yalnızca girişte e-posta yerine kullanılabilir. Parola sıfırlama henüz yoktur. Google ile giriş düğmesi yalnızca sunucuda anahtarları tanımlıysa görünür. Apple düğmesi her zaman görünür, anahtarları yoksa girişin henüz açık olmadığını söyler. Aynı e-postayla şifreli hesap varsa bağlamak için şifre bir kez istenir. Bu yerel sürümü gerçek kimlik, sağlık veya hukuk belgeleriyle kullanmayın.

## Tam sürümü internette yayınlama

Gerçek kayıt, iki telefon arasında talep ve görüntülü arama için sürekli açık bir Node.js sunucusu ve kalıcı disk gerekir. GitHub Pages ve Netlify bunu sağlamaz.

### Canlı sunucu: Windows VPS

Uygulama bir Windows VPS’te çalışır. Güncellemeler yalnızca orada yapılır.

| Konu | Değer |
| --- | --- |
| Kurulum klasörü | `C:\EngelsizKopru` (yalnızca `public/` ve `server/` dosyaları güncellenir) |
| Veri klasörü | `C:\EngelsizKopru\private`: `kopru.sqlite`, `private.key`, `vapid.json`, `server.env` |
| Ayarlar | `private\server.env` (`DATA_DIR`, `PORT=4190` ve gizli anahtarlar). Bu dosya depoya girmez |
| Başlatma | `EngelsizKopru` adlı Windows zamanlanmış görevi. Sunucu `127.0.0.1:4190` adresinde dinler |

`main` dalına göndermek VPS’i güncellemez. Her güncelleme şu sırayla yapılır:

1. Yerelde `npm run check`, `npm test` ve `npm run build` çalıştırın.
2. `npm run paket` çalıştırın. Komut, VPS’te kurulu sürümden bu yana değişen `public/`, `server/` ve `common.js` dosyalarını bulur ve hepsini tek dosyada toplayan `output/EK-Guncelle.cjs` betiğini yazar. Betik her dosyanın SHA-256 özetini ve sunucuda beklenen önceki sürümlerin özetlerini taşır.
3. Betiği VPS’e kopyalayın. Önce `node EK-Guncelle.cjs --kontrol` ile neyin değişeceğini görün; bu adım hiçbir şeyi değiştirmez. Sonra `node EK-Guncelle.cjs` ile kurun. Betik sunucudaki sürümü doğrular, görevi durdurur, veritabanını ve anahtarları `private\update-<zaman>` klasörüne yedekler, dosyaları yazar ve görevi yeniden başlatır. Son olarak uygulamanın yanıt verdiğini, giriş seçeneklerinin kaybolmadığını, sunulan dosyaları ve hesap sayısını denetler.
4. Bir adım başarısız olursa eski kod geri konur. Veritabanı kendiliğinden geri yüklenmez. Gerekirse yedek klasöründen elle geri alın.
5. Kurulum `TAMAM` ile bitince yerelde `npm run paket -- --kuruldu` çalıştırın ve `deploy/vps.json` değişikliğini commit edin. Bu kayıt bir sonraki paketin yalnızca değişen dosyaları içermesini sağlar.

| Komut | İşlev |
| --- | --- |
| `npm run paket -- --hepsi` | Kayda bakmadan tüm sunucu dosyalarını pakete koyar. VPS’te zaten aynı olanlar atlanır |
| `npm run paket -- --zorla` | VPS’te elle değiştirilmiş dosyaların da üzerine yazar. Önce o değişikliğin depoya alındığından emin olun |

VPS’teki klasör, port ve görev adı `deploy/vps.json` başındadır. Sunucudaki betik şablonu `deploy/guncelle.cjs`, paketi üreten kod `deploy/paket.mjs` dosyasıdır. Eski `chunk-*.js` dosyaları silinmez; o sırada açık olan sayfalar onları yüklemeye devam edebilir.

Veritabanı değişiklikleri `server/schema.sql` içinde `CREATE ... IF NOT EXISTS` veya `server/store.mjs` başındaki sütun denetimleri gibi mevcut kayıtları koruyan biçimde yazılmalıdır. Sunucu her açılışta bunları uygular.

### Diğer barındırma seçenekleri

Kökteki `Dockerfile` sunucuyu hazır paketler. Railway’de:

1. GitHub hesabıyla giriş yapın, **New Project → Deploy from GitHub repo** ile bu depoyu seçin.
2. Servise bir **Volume** ekleyin, bağlama yolu olarak `/data` yazın. Veritabanı ve şifreleme anahtarı burada kalır. Volume olmadan kayıtlar her güncellemede silinir.
3. **Settings → Networking → Generate Domain** ile HTTPS adresi alın. Adres ve disk yolu kendiliğinden tanınır. Adresten sonra servisi yeniden yayınlayın.
4. **Variables** bölümüne `ADMIN_EMAIL` ve `ADMIN_PASSWORD` ekleyin. İlk açılıştan sonra `ADMIN_PASSWORD` değişkenini silin.
5. Mobil veri gibi farklı ağlarda görüntülü arama için Cloudflare **Realtime → TURN** anahtarı oluşturup `TURN_KEY_ID` ve `TURN_KEY_TOKEN` olarak ekleyin.
6. Google ile giriş için Google Cloud Console’da **Web application** türünde bir OAuth istemcisi oluşturun. Yönlendirme adresi `https://<adresiniz>/api/oauth-google-back` olmalıdır. Değerleri `GOOGLE_CLIENT_ID` ve `GOOGLE_CLIENT_SECRET` olarak ekleyin.
7. Apple ile giriş için ücretli Apple Developer üyeliği gerekir. **Services ID** ve **Sign in with Apple** anahtarı oluşturun. Dönüş adresi `https://<adresiniz>/api/oauth-apple-back` olmalıdır. Değerleri `APPLE_CLIENT_ID` (Services ID), `APPLE_TEAM_ID`, `APPLE_KEY_ID` ve `APPLE_PRIVATE_KEY` (.p8 dosyasının içeriği) olarak ekleyin.

Railway kullanılırsa `main` dalına gönderilen değişiklikler oraya kendiliğinden kurulur. Adresi bilen herkes kayıt olabilir.

## Yönetici ve isteğe bağlı servisler

Gerçek yönetici rolü genel kayıt ekranından alınamaz. Sunucu kapalıyken proje klasöründe PowerShell 7 ile aşağıdaki ilk kurulumu yapabilirsiniz. İlk yönetici oluşturulduktan sonra aynı değişkenler yeni yönetici eklemez. Kayıtlı olmayan bir adres ve en az 10 karakterlik benzersiz bir parola kullanın. Gizli bilgileri kaynak koda koymayın.

```powershell
$env:ADMIN_EMAIL = Read-Host "Yönetici e-postası"
$env:ADMIN_PASSWORD = Read-Host "Yönetici parolası" -MaskInput
try {
    node server/index.mjs
} finally {
    Remove-Item Env:ADMIN_PASSWORD, Env:ADMIN_EMAIL -ErrorAction SilentlyContinue
}
```

| Değişken | İşlev |
| --- | --- |
| PORT | Varsayılan 4188 |
| HOST | Dinlenen ağ adresi. Varsayılan 127.0.0.1, Docker paketinde 0.0.0.0 |
| DATA_DIR | SQLite dosyası ve yerel anahtarın dizini. Varsayılan proje altındaki private klasörü. Railway’de Volume yolu kendiliğinden kullanılır |
| DEMO | off değeri örnek hesapları kapatır |
| PUBLIC_ORIGIN | HTTPS ters vekil arkasında uygulamanın tam kökeni. Demo kapanır. Railway ve Render’da kendiliğinden belirlenir |
| PUSH_CONTACT | Bildirim hizmetlerine iletilen iletişim adresi. mailto: veya https: ile başlamalıdır. Tanımlanmazsa HTTPS kökeni kullanılır |
| ICE_SERVERS | WebRTC için JSON biçiminde RTCIceServer dizisi. Yalnızca tarayıcıya verilmesi güvenli, kısa ömürlü erişim bilgileri kullanın |
| GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET | Google ile girişi açar |
| APPLE_CLIENT_ID, APPLE_TEAM_ID, APPLE_KEY_ID, APPLE_PRIVATE_KEY | Apple ile girişi açar |
| TURN_KEY_ID, TURN_KEY_TOKEN | Cloudflare TURN anahtarı. Farklı ağlardaki telefonların görüntülü aramada bağlanmasını sağlar. Kısa ömürlü erişim bilgileri sunucuda üretilir |
| OLLAMA_MODEL | Sunucunun 127.0.0.1 adresinde 11434 portunda çalışan Ollama’daki yüklü model adı. Tanımlanmazsa asistan ve sadeleştirme kapalıdır |

Yapay zekâ istemleri yalnızca kullanıcının onayından sonra yerel modele gönderilir. Sonuçlar hatalı olabilir. TİD veya resmî tercüme için kullanılmamalıdır. Kategori önerisi Türkçe anahtar sözcüklerle çalışır. Konuşma tanıma bazı tarayıcılarda sesi dış sağlayıcıya gönderebilir. TİD anlatımları pakette yoktur. Yönetici panelindeki **TİD videoları** sekmesi 17 konunun çekim metnini ve dosya adını listeler. Video (`tid-konu.mp4`) ile Türkçe altyazı (`tid-konu.vtt`) birlikte `public/` klasörüne konunca ilgili ekranda **TİD ile izle** düğmesi çıkar. Genel anlatımın adı `tid.mp4` ve `tid.vtt` olur. Çekim metinlerini yayımlamadan önce TİD uzmanına onaylatın.

## Mimari ve erişim

- React, TypeScript, yerel DM Sans yazı tipi (Apple cihazlarda sistem yazı tipi), Lucide, Leaflet ve esbuild kullanılır. `src/` arayüzü, `common.js` ortak seçimleri, `public/` tarayıcı paketini içerir. İlçe sınırları ve harita ayrı parçalardır ve yalnızca gerektiğinde indirilir. Sunucu metin dosyalarını Brotli veya gzip ile sıkıştırır, değişmeyen dosyaları yeniden göndermez.
- Node.js HTTP sunucusu yerelde yalnızca 127.0.0.1 üzerinde dinler. `server/hosting.mjs` internet yayınının adres, disk ve TURN ayarlarını okur. `server/schema.sql` ilişkiler ve dizinleri, `server/store.mjs` yetkilendirme ve işlem kurallarını, `server/match.mjs` eşleştirmeyi, `server/security.mjs` oturum ve alan güvenliğini, `server/push.mjs` anlık bildirim şifrelemesini, `server/demo.mjs` örnek verileri tanımlar.
- `GET /api/state` oturuma göre filtrelenmiş talepleri ve bildirimleri, `GET /api/chat?id=…` yalnızca eşleşme katılımcılarına ait geçmişi döndürür. `GET /api/proof?id=…` belgeyi yalnızca yöneticiye indirir. `GET /api/clip?id=…` görüntülü mesajı yalnızca eşleşme katılımcılarına verir. Değişiklikler aynı kökenden JSON POST ile yapılır. Görüntülü mesaj doğrudan MP4 veya WebM olarak gönderilir. Kayıt ve girişten sonra gövdedeki actor oturum kullanıcısıyla eşleşmelidir.
- Talep akışı create → accept → approve → send / share / signal → done işlemlerini izler. done randevu saatinden önce yapılamaz ve iki tarafın da onayını gerektirir. Karşı taraf yanıt vermezse destek, randevu bitişinden ve bildirimden en az 24 saat sonra tamamlanmış sayılır. undone tamamlama bildirimini geri alır. adjust arama ölçütlerini değiştirir. reject yeni aday arar. cancel talep sahibinden gelirse talebi kapatır, gönüllüden gelirse yeni gönüllü arar. Onaylanmış eşleşmede eski kayıt kapanır ve yeni gönüllü önceki mesajları göremesin diye talep yeni kayıtla aramaya döner. “Şimdi” talepleri 2 saat, planlı talepler randevu bitişine kadar aranır. Onaylanmayan kabul, “Şimdi” taleplerinde 30 dakika, planlı taleplerde 24 saat sonra düşer. block mevcut ilişkiyi keser. report incelemeye iletir. profile, proof, review, program, join, member ve delete işlemleri ayrıca rol ve sahiplik kontrolünden geçer.
- Yaklaşık kuş uçuşu uzaklık, uygunluk, hizmet mesafesi, dil düzeyi, belge durumu, tür, kategori, çakışan talepler ve tahmini yol süresi dikkate alınır. Ulaşım süresi canlı trafik bilgisi içermez. İlk 20 uygun adaya uygulama içi bildirim üretilir. Kabul işlemi SQLite yazma işlemi ve koşullu güncellemeyle korunur. Sosyal etki ölçümleri kayıtlı verilerden hesaplanır. Gönüllü süresi tahminidir.
- Parolalar benzersiz tuz ve scrypt ile saklanır. Oturumlar 12 saatlik HttpOnly ve SameSite=Strict çereziyle yönetilir. HTTPS kökeninde Secure eklenir. Konum koordinatları, kurum adı, açıklama, belge, şikâyet, kişisel kart, geri bildirim notu, profil fotoğrafı, mesaj ve video içerikleri AES-256-GCM ile saklanır. Sunucunun çözebildiği şifrelemedir. Adlar, e-posta, telefon, bölge, kategori ve zaman alanları açık saklanır. Veritabanı ve anahtarı birlikte koruyun. Anahtarı kaybederseniz şifreli kayıtlara erişemezsiniz.
- Kesin konum, paylaşım izni açılınca ve eşleşme aktifken görünür. Paylaşımı durdurmak daha önce görüntülenmiş bilgileri karşı cihazdan silemez. Mesajlara kişisel bilgi yazmayın. Hesap silme ilişkili konuşmaları ve kişinin kendi taleplerini de siler. Gönüllü silinirse tamamlanan destekler karşı tarafın geçmişinde adsız kalır, açık olanlar aramaya döner. Şikâyetler silinmez. Şikâyet edilmiş hesabın e-postasından yalnızca anahtarlı özet saklanır ve aynı adresle yeni kayıt yöneticiye gösterilir.
- Durum güncellemeleri yaklaşık üç saniyede, açık sohbet yaklaşık bir saniyede bir sunucudan alınır. Planlanan destekten önceki son 30 dakikada iki tarafa hatırlatma eklenir. Arka planda tarayıcı güncellemeleri yavaşlatabilir. Uygulama dışı bildirimler Web Push ile gönderilir. Metin alıcının tarayıcısı için şifrelenir ve mesaj içeriği taşımaz. Yalnızca Google, Mozilla, Microsoft ve Apple bildirim hizmetlerine istek yapılır. İmza anahtarı veri dizinindeki `vapid.json` dosyasındadır. Dosya silinirse kullanıcıların bildirimi yeniden açması gerekir.

## Geliştirme ve doğrulama

Derlenmiş uygulama doğrudan çalışır. Kaynak kodu değiştirmek için proje klasöründe aşağıdaki komutları kullanın.

```powershell
npm ci
npm run check
npm test
npm run build
npm start
```

Yirmi iki test dosya sıkıştırma, görüntülü mesaj, geri bildirim, gelen arama, bildirim şifrelemesi, eşleşme, vazgeçme, süre dolması, karşılıklı tamamlama, veritabanı geçişi, konum, kimlik kontrolü, rol yetkileri, iptal sonrası gizlilik, randevu hatırlatması, bağımsız HTTP oturumları, eşzamanlı kabul, okundu bilgisi, şikâyet, engel, silme ve kalıcılığı sınar. HTTP testi geçici bir veritabanıyla yalnızca yerel bağlantı açar.

## Yayın öncesi sınırlar

Bu paket tek sunuculu yerel bir MVP’dir. Mağaza uygulaması veya halka açık kurulum yapılmadı. Üretim öncesinde aşağıdaki çalışmalar gerekir.

- HTTPS, süreli TURN erişimi ve farklı cihazlar ile ağlarda test. Görüşme kaydı yapılmaz. Doğrudan bağlantı eşlere ağ adresi gösterebilir.
- Kurumsal kimlik ve sertifika inceleme prosedürü, güvenli belge taraması, e-posta doğrulaması ve hesap kurtarma. Mevcut belge yükleme PDF biçimini ve boyutunu denetler. Belge gerçekliğine yönetici dışarıdan karar verir.
- Ayrı anahtar yönetimi, erişim kayıtları, yedekleme ve silme süreleri, veri sorumlusu bilgileri, KVKK ve bağımsız güvenlik incelemeleri. Örnek gizlilik açıklaması hukuki uygunluk belgesi değildir.
- WCAG 2.2 AA için uzman denetimi, ekran okuyucu ve TİD kullanıcılarıyla test. Üretim yükünde PostgreSQL/PostGIS, olay tabanlı güncelleme, video için ayrı dosya depolama ve ölçeklenebilir oturum altyapısı değerlendirilmelidir.

Engelsiz Köprü acil yardım hizmeti değildir. [112 SMS bilgilendirmesi](https://112.gov.tr/112-sms-ihbarlari) ve [Engelsiz 112 projesi](https://112.gov.tr/engelsiz-112-projesi) uygulamadaki acil durum bölümünde bağlantılıdır.
