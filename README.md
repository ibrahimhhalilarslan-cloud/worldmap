# WorldMap

Haritada piksel piksel alan satan, tek sayfalık bir site. Harita Leaflet ve OpenStreetMap ile çalışır, ülke ve bölge sınırları Natural Earth ile geoBoundaries verisinden gelir. Satış kayıtları Supabase'te tutulur.

Yayın adresi: https://ibrahimhhalilarslan-cloud.github.io/worldmap/

## Dosyalar

| Dosya | Görevi |
| --- | --- |
| `index.html` | Site (harita, 3D dünya, alan seçimi, rezervasyon) |
| `config.js` | Fiyat, ödeme linki, e-posta, Supabase adresi |
| `supabase/migrations/` | Veritabanı kurulumu. Dosya adındaki sıraya göre çalıştırılır |
| `supabase/functions/worldmap-reserve/` | Rezervasyon fonksiyonu (bot koruması ve hız sınırı) |

## Kurulum

1. Supabase projesinde `supabase/migrations/` içindeki dosyaları sırayla çalıştır. Hepsi uygulanmışsa yalnızca en yenisini (`202612170200_...`) çalıştırman yeter.
2. `worldmap-reserve` fonksiyonunu Supabase'e yükle (deploy).
3. `config.js` içine şunları yaz:
   - `paymentLink`: Stripe veya iyzico ödeme linki (https ile başlamalı)
   - `contactEmail`: alıcıların logo ve link göndereceği e-posta
   - `pixelPriceUsd`: fiyat

## Satış akışı

1. Alıcı haritada alan seçer ve "15 dk alanı ayır" düğmesine basar. Site bir **rezervasyon kodu** verir.
2. Alıcı ödemeyi yapar ve kodu ödeme notuna yazar. Ödemeden sonra logosunu ve web sitesini e-postayla gönderir.
3. Sen ödemeyi kontrol edip Supabase **SQL Editor**'de rezervasyonu satışa çevirirsin:

```sql
select public.mark_pixel_block_sold(
  'REZERVASYON-KODU',
  'Firma Adı',
  'https://firma.com',
  'https://firma.com/logo.png',
  'ODEME-REFERANSI'
);
```

Rezervasyon süresi dolduktan sonra ödeme gelirse (alan başkasına geçmemişse) aynı komut yine çalışır. Süresi dolan rezervasyonlar 24 saat sonra silinir. Rezervasyon silinmişse alanı doğrudan satabilirsin:

```sql
select public.sell_pixel_block_directly(
  'WORLD', 'Dünya', 500, 500, 520, 510,
  'Firma Adı', 'https://firma.com', 'https://firma.com/logo.png', 'ODEME-REFERANSI'
);
```

Logo ve web sitesi adresleri `https://` ile başlamalıdır. Satılan alan siteye hemen yansır.

## Notlar

- Ödeme otomatik değildir. Ödeme sağlayıcısından webhook ile satışı otomatik işaretlemek ayrı bir geliştirme gerektirir.
- Alıcıların `payment_reference` bilgisi herkese açık değildir, ziyaretçiler yalnızca haritada görünen alanları okuyabilir.
- `_headers` dosyası Netlify ve Cloudflare Pages içindir. GitHub Pages bu başlıkları uygulamaz.
- Özel alan adı (örneğin `worldmap.com`) bağlarsan `worldmap-reserve/index.ts` içindeki `allowedOrigins` listesine ekleyip fonksiyonu yeniden yüklemen gerekir. Yoksa rezervasyon reddedilir.
- Para almadan önce kullanım şartları, iade, gizlilik ve reklam içeriği kuralları için bir hukuk uzmanına danış.
