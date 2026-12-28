# KeyLem — Akıllı Tahta & PC Kilit Yazılımı

Bilgisayar / akıllı tahta **açıldığı an kilit ekranı** gelir. Ekrandaki tuş
takımından **6 haneli bir kod** girilir (6 haneli her sayı kabul edilir),
tahta açılır ve **40 dakika** süre başlar. Sağ üstte, **sürüklenerek
taşınabilen** bir süre çubuğu durur: üzerinde kalan süre, **Ek Süre** (yeşil, +10 dk) ve **KAPAT** (kırmızı) tuşları vardır. Süre bitince tahta kendiliğinden yeniden
kilitlenir.

Tarayıcı önizlemesini açıp hemen deneyebilirsiniz: 6 hane girin → tahta
açılır, sağ üstteki çubuktan süreyi uzatın ya da kilitleyin.

## Özellikler

- **Açılışta otomatik kilit:** Paketli (kurulu) sürüm Windows'a "açılışta
  başlat" olarak kaydolur; PC her açıldığında KeyLem kilitli başlar.
- **Tam ekran kiosk:** Kilit ekranı tam ekran ve her zaman üsttedir,
  kapatılamaz (kurulu sürümde).
- **6 haneli kod:** Ekrandaki tuşlarla ya da fiziksel klavyeyle girilebilir.
  6. hane girilir girilmez tahta açılır; eksik kodda ekran sallanır ve uyarı
  çıkar.
- **40 dakika süre:** Kodla açılınca sayaç başlar; süre bitince otomatik kilit.
- **Sürüklenebilir süre çubuğu (sağ üst):** Kalan süre + ilerleme çubuğu,
  **Ek Süre** (yeşil, +10 dk) ve **KAPAT** (kırmızı) tuşları. Çubuk ekranda istenen yere
  taşınabilir. Son 10 dakikada turuncu, son 2 dakikada kırmızı yanıp söner.
- Canlı saat/tarih ve kilit durumu bilgisi arayüzde güncellenir.

## Tarayıcıda deneme

Electron kurmadan arayüzü denemek için (bu modda masaüstü, temsili bir
ekranla gösterilir — gerçek uygulamada arka planda gerçek masaüstü görünür):

```bash
npm run preview        # ya da: node scripts/serve.js
# tarayıcıda http://localhost:5173 adresini açın
```

Dilerseniz `renderer/index.html` dosyasını doğrudan da açabilirsiniz;
tahtada tarayıcıyı tam ekranda (F11) kullanmak da mümkündür.

## Windows'da çalıştırma (gerçek program)

Gereksinim: Node.js 18+

```bash
npm install            # Electron'u kurar
npm start              # uygulamayı başlatır (kilit ekranı tam ekran açılır)
```

### EXE kurulum dosyası oluşturma

```bash
npm run dist           # dist/ altına KeyLem Setup.exe üretir
```

Kurulum sonrası KeyLem, Windows açılışında otomatik başlar ve tahta
**kilidi ekranıyla** açılır.

### GitHub Actions ile EXE alma (bilgisayarına indirmeden derletme)

Repoya her push yapıldığında (veya Actions sayfasından **Run workflow**
denince) `.github/workflows/build-exe.yml` Windows üzerinde EXE'yi derler:

1. GitHub'da repo → **Actions** sekmesi → **Build Windows EXE** iş akışı
2. En son başarılı çalışmayı aç
3. **Artifacts** bölümündeki `KeyLem-Windows-Setup` dosyasını indir (30 gün saklanır)
4. İçindeki `KeyLem Setup` EXE'sini tahtaya kur

EXE imzasızdır; Windows kurulumda "bilinmeyen yayıncı" uyarısı verebilir —
bu normaldir, kurulumla devam edilir.

### Release'e otomatik gönderme

Derleme EXE'si bir **GitHub Release** sayfasına da otomatik eklenir —
iki yol var:

- **Etiketle:** `v1.0.0` gibi `v` ile başlayan bir etiket gönder →
  Actions EXE'yi derleyip aynı adla Release açar, EXE'yi ekler:
  ```bash
  git tag v1.0.0
  git push origin v1.0.0
  ```
- **Elle:** Actions → **Build Windows EXE** → **Run workflow** →
  `create_release` işaretle, etiket adını yaz (ör. `v1.1.0`) → çalıştır.

Yayınlanan sürümü [Releases sayfasından](https://github.com/thesyntax1/keylem/releases)
EXE dosyasıyla birlikte indirebilirsin.

## Ayarlar

Süreler `renderer/app.js` dosyasının üstündeki sabitlerden değiştirilir:

| Sabit | Anlamı | Varsayılan |
|---|---|---|
| `UNLOCK_MINUTES` | Kodla açılınca verilen süre | 40 dk |
| `EXTRA_MINUTES` | "Ek Süre" tuşunun eklediği süre | 10 dk |
| `ACCEPT_ANY_6_DIGITS` | `true`: 6 haneli her sayı açar | `true` |
| `STATIC_CODE` | `ACCEPT_ANY_6_DIGITS=false` ise geçerli tek kod | — |

## Önemli not (güvenlik)

İstenen davranış gereği **6 haneli tüm sayılar kabul edilir**; bu bir
kolaylık kilididir, gerçek bir güvenlik doğrulaması değildir. İleride
Edulem mobil uygulamasından üretilen kodun sunucuda/TOTP ile doğrulanması
istenirse `ACCEPT_ANY_6_DIGITS = false` yapılıp doğrulama noktası
`renderer/app.js` içindeki `tryUnlock()` fonksiyonuna bağlanabilir.

## Dosya yapısı

```
main.js            Electron ana süreç: kiosk kilit penceresi + süre çubuğu
                   penceresi + açılışta otomatik başlatma
preload.js         Arayüz ↔ ana süreç köprüsü
renderer/
  index.html       Arayüz
  styles.css       Fotoğraftaki tasarımla aynı koyu tema
  app.js           Kod girişi, 40 dk sayaç, sürüklenebilir çubuk
scripts/serve.js   Tarayıcı önizleme sunucusu
```

## Kısayollar (kilit ekranı)

- `0–9` — kod gir · `Backspace` — sil · `Enter` — Kilidi Aç · `Esc` — temizle
