// WorldMap ayarları. Bu dosyayı düzenleyip siteye yeniden yükle.
window.WORLDMAP_CONFIG = {
  pixelPriceUsd: 1,        // 1 pikselin fiyatı
  currency: '$',           // para birimi simgesi
  paymentLink: '',         // Stripe / iyzico ödeme linkin (https://...). Boşsa satın alma butonu kapalı kalır.
  contactEmail: '',        // Alıcıların sana yazacağı e-posta adresi (isteğe bağlı)
  snap: 10,                // seçim birimi (piksel). 1000'i tam bölmeli: 5, 10, 20, 25...
  supabaseUrl: 'https://cwehzqkedjfhgzgtqojw.supabase.co',
  supabasePublishableKey: 'sb_publishable_j47ImS0qCo5xe48Spx35Pg_iSJ0gajQ',

  // Satılan alanlar. Alıcının ödeme notundaki "x,y,genişlikxyükseklik" koduna göre ekle.
  // Örnek:
  // { x: 120, y: 340, w: 30, h: 20, name: 'Firma Adı', url: 'https://firma.com', logo: 'logos/firma.png' },
  sold: [
  ]
};
