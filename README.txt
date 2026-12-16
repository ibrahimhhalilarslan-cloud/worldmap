WORLDMAP - PİKSEL SATIŞ SİTESİ

DOSYALAR
- index.html : site
- config.js  : fiyat, ödeme linki ve satılan alanlar (sadece bunu düzenlersin)
- _headers   : güvenlik başlıkları (Netlify / Cloudflare Pages)
- robots.txt : arama motoru ayarı

YAYINA ALMA
Klasörü app.netlify.com/drop adresine sürükle.
Logoları kullanacaksan klasöre "logos" adında bir klasör aç ve dosyaları oraya koy.

SATIŞ AKIŞI
1. Alıcı haritada alan seçer. Ekranda "x,y,genişlikxyükseklik" kodu çıkar (ör. 120,340,30x20).
2. Alıcı bu kodu ödeme notuna yazar ve ödemeyi yapar.
3. Alıcı logosunu ve linkini sana gönderir.
4. Sen config.js içindeki sold listesine bir satır eklersin:
   { x: 120, y: 340, w: 30, h: 20, name: 'Firma Adı', url: 'https://firma.com', logo: 'logos/firma.png' },
5. Klasörü yeniden yüklersin. Alan haritada satıldı olarak görünür.

ÖDEME LİNKİ İPUCU
Stripe'ta birim fiyatı 1 piksel olan ve alıcının adedi değiştirebildiği bir ödeme linki oluşturup
config.js içindeki paymentLink alanına yapıştırabilirsin. Ödeme linkini mutlaka sen test et.

NOT
Satış ve alan işleme tamamen manuel. Aynı alanı iki kişiye satmamak için ödeme geldiğinde
alanın config.js içinde boş olduğunu kontrol et.
