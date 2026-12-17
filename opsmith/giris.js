/* Opsmith — e-posta bağlantısıyla giriş ve profil kaydı */
(function(){
  "use strict";

  var ADRES = "https://qmcosxcukvgorjyvhhvu.supabase.co";
  var ANAHTAR = "sb_publishable_xRK4ZvmPwhm2c1jeaGmaxA_3KikKSuF";

  var sb = null;
  try {
    if (window.supabase && window.supabase.createClient){
      sb = window.supabase.createClient(ADRES, ANAHTAR);
    }
  } catch (e) { sb = null; }

  function $(id){ return document.getElementById(id); }
  function v(id){ var e = $(id); return e ? e.value.trim() : ""; }

  var durum = { eposta:"", rol:"" };
  var ekranlar = ["giris","posta","rol","profil","bitti"];

  function goster(ad){
    for (var i = 0; i < ekranlar.length; i++){
      var el = $("scr-" + ekranlar[i]);
      if (el) el.classList.toggle("hidden", ekranlar[i] !== ad);
    }
    window.scrollTo({ top:0, behavior:"smooth" });
  }

  function not(id, metin, iyi){
    var e = $(id);
    if (!e) return;
    e.textContent = metin || "";
    e.className = "msg" + (metin ? (iyi ? " good" : " bad") : "");
  }

  function gecerli(x){ return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x); }

  function bekle(btn, on, yazi){
    if (!btn) return;
    btn.disabled = on;
    if (on){ btn.dataset.eski = btn.textContent; btn.textContent = yazi || "Bekle…"; }
    else if (btn.dataset.eski){ btn.textContent = btn.dataset.eski; }
  }

  /* --- bağlantı gönder --- */
  function baglantiGonder(adres, btn, notId){
    if (!sb){ not(notId, "Sunucuya ulaşılamıyor, birazdan tekrar dene."); return; }
    bekle(btn, true, "Gönderiliyor…");
    sb.auth.signInWithOtp({
      email: adres,
      options: { emailRedirectTo: window.location.href, shouldCreateUser: true }
    }).then(function(res){
      bekle(btn, false);
      if (res.error){
        not(notId, res.error.message.indexOf("rate") > -1
          ? "Çok sık denendi. Birkaç dakika bekleyip tekrar dene."
          : res.error.message);
        return;
      }
      durum.eposta = adres;
      $("posta-adres").textContent = adres;
      not(notId, "");
      not("m-posta", "Bağlantı gönderildi.", true);
      goster("posta");
    }, function(){
      bekle(btn, false);
      not(notId, "Sunucuya ulaşılamadı.");
    });
  }

  $("gonder").addEventListener("click", function(){
    var adres = v("mail");
    if (!gecerli(adres)) return not("m-giris", "Geçerli bir e-posta adresi yaz.");
    baglantiGonder(adres, this, "m-giris");
  });

  $("mail").addEventListener("keydown", function(ev){
    if (ev.key === "Enter") $("gonder").click();
  });

  $("tekrar").addEventListener("click", function(){
    if (durum.eposta) baglantiGonder(durum.eposta, this, "m-posta");
  });

  $("adres-degis").addEventListener("click", function(){
    not("m-giris", "");
    goster("giris");
    $("mail").focus();
  });

  /* --- rol seçimi --- */
  var roller = document.querySelectorAll(".role");
  for (var r = 0; r < roller.length; r++){
    roller[r].addEventListener("click", function(){
      for (var k = 0; k < roller.length; k++) roller[k].setAttribute("aria-pressed", "false");
      this.setAttribute("aria-pressed", "true");
      durum.rol = this.getAttribute("data-role");
      $("rol-ileri").disabled = false;
    });
  }

  function profilEkrani(){
    var dev = durum.rol === "dev";
    $("f-dev").classList.toggle("hidden", !dev);
    $("f-sirket").classList.toggle("hidden", dev);
    $("p-title").textContent = dev ? "Geliştirici profilin" : "Şirket profilin";
    $("p-sub").textContent = dev
      ? "Bu bilgiler sana hangi taleplerin iletileceğini belirler."
      : "Bu bilgiler problemine uygun geliştiricinin seçilmesinde kullanılır.";
    $("p-gizlilik").innerHTML = dev
      ? "<b>Kimliğin gizli kalır.</b> Şirkete profilin maskeli gösterilir; adın ve iletişimin anlaşma imzalanana kadar açılmaz."
      : "<b>Firma adın yayımlanmaz.</b> Geliştiriciler yalnızca sektörünü, problemini ve ölçüyü görür.";
    goster("profil");
  }

  $("rol-ileri").addEventListener("click", function(){
    if (!durum.rol) return not("m-rol", "Birini seç.");
    profilEkrani();
  });

  /* --- araç etiketleri --- */
  var araclar = document.querySelectorAll("#tools .chip");
  for (var t = 0; t < araclar.length; t++){
    araclar[t].addEventListener("click", function(){
      this.setAttribute("aria-pressed", this.getAttribute("aria-pressed") === "true" ? "false" : "true");
    });
  }
  function secilenAraclar(){
    var out = [];
    for (var i = 0; i < araclar.length; i++){
      if (araclar[i].getAttribute("aria-pressed") === "true") out.push(araclar[i].textContent.trim());
    }
    return out;
  }

  /* --- profil kaydı --- */
  $("p-kaydet").addEventListener("click", function(){
    var btn = this;
    var dev = durum.rol === "dev";
    var zorunlu = dev ? ["d-ad", "d-is"] : ["c-firma", "c-sektor", "c-problem"];
    for (var i = 0; i < zorunlu.length; i++){
      var el = $(zorunlu[i]);
      if (!el.value.trim()){
        el.style.borderColor = "#ff6b6b";
        el.focus();
        return not("m-profil", "İşaretli alanları doldur.");
      }
      el.style.borderColor = "";
    }
    not("m-profil", "");
    if (!sb) return not("m-profil", "Sunucuya ulaşılamıyor.");

    bekle(btn, true, "Kaydediliyor…");
    sb.auth.getUser().then(function(u){
      var kisi = u && u.data && u.data.user;
      if (!kisi){
        bekle(btn, false);
        not("m-profil", "Oturumun düşmüş. Baştan giriş bağlantısı iste.");
        goster("giris");
        return;
      }
      return sb.from("profiles").upsert({
        id: kisi.id,
        role: durum.rol,
        full_name: dev ? v("d-ad") : v("c-yetkili"),
        contact: durum.eposta || kisi.email,
        city: dev ? v("d-sehir") : v("c-sehir")
      }).then(function(p){
        if (p.error) throw p.error;
        return dev
          ? sb.from("developer_profiles").upsert({
              profile_id: kisi.id,
              title: v("d-unvan"),
              tools: secilenAraclar(),
              experience_band: v("d-yil"),
              sectors: v("d-sektor"),
              portfolio_url: v("d-link"),
              past_work: v("d-is")
            })
          : sb.from("company_profiles").upsert({
              profile_id: kisi.id,
              company_name: v("c-firma"),
              sector: v("c-sektor"),
              staff_band: v("c-boyut"),
              website: v("c-site"),
              ad_budget_band: v("c-butce")
            });
      }).then(function(res){
        if (res && res.error) throw res.error;
        if (!dev && v("c-problem")){
          return sb.from("problems").insert({
            company_id: kisi.id,
            sector: v("c-sektor"),
            title: "Gece gelen taleplerde müşteri kaybı",
            description: v("c-problem"),
            budget_band: v("c-butce")
          });
        }
      }).then(function(){
        bekle(btn, false);
        $("b-sub").textContent = dev
          ? "Profilini inceleyip sana uygun talepleri birebir ileteceğiz. Haber e-postandan gelecek."
          : "Talebini inceleyip sana uygun geliştiriciyi birebir biz bulacağız. Gelişmeleri e-postandan haber vereceğiz.";
        goster("bitti");
      });
    }).catch(function(e2){
      bekle(btn, false);
      not("m-profil", "Kaydedilemedi: " + (e2 && e2.message ? e2.message : "bilinmeyen hata"));
    });
  });

  $("cikis").addEventListener("click", function(){
    if (!sb) return;
    sb.auth.signOut().then(function(){ window.location.reload(); });
  });

  /* --- oturum var mı --- */
  function oturumIsle(kisi){
    if (!kisi) return;
    durum.eposta = kisi.email || "";
    $("rol-adres").textContent = durum.eposta;
    sb.from("profiles").select("role").eq("id", kisi.id).maybeSingle().then(function(res){
      if (res.data && res.data.role){
        durum.rol = res.data.role;
        $("b-sub").textContent = "Hesabın hazır. Yeni gelişmeleri e-postandan haber vereceğiz.";
        goster("bitti");
      } else {
        var meta = kisi.user_metadata || {};
        if (meta.role){
          durum.rol = meta.role;
          for (var i = 0; i < roller.length; i++){
            roller[i].setAttribute("aria-pressed", String(roller[i].getAttribute("data-role") === meta.role));
          }
          $("rol-ileri").disabled = false;
        }
        goster("rol");
      }
    }, function(){ goster("rol"); });
  }

  if (sb){
    sb.auth.getSession().then(function(res){
      var oturum = res && res.data ? res.data.session : null;
      if (oturum && oturum.user) oturumIsle(oturum.user);
    });
    sb.auth.onAuthStateChange(function(olay, oturum){
      if (olay === "SIGNED_IN" && oturum && oturum.user) oturumIsle(oturum.user);
    });
  } else {
    not("m-giris", "Sunucuya ulaşılamıyor.");
  }
})();
