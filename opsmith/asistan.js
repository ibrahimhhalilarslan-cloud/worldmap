/* Opsmith — sayfadaki yapay zekâ asistanı */
(function(){
  "use strict";


  var SISTEM = [
    "Sen Opsmith'in sitesindeki yardım asistanısın. Türkçe, kısa ve net konuş; en fazla 4-5 cümle.",
    "",
    "OPSMITH NEDİR: Şirketleri, onlara özel otonom yapay zekâ sistemleri kuran geliştiricilerle buluşturan bir platform.",
    "Şirket problemini yazar (örnek: akşam 20.00 - sabah 09.00 arası gelen mesajlara dönülemiyor, hasta başka kliniğe gidiyor).",
    "Platform eşleştirmeyi birebir yapar; herkese açık ilan panosu YOKTUR.",
    "Geliştirici çözümü kurar ve standart bir Kanıt Dosyası sunar: girdi, çıktı, süre, ölçüm yöntemi, kısıtlar.",
    "Kanıt testinden geçmeyen çözüm şirkete hiç gösterilmez.",
    "Sözleşme Opsmith ile imzalanır; şirketin tek muhatabı Opsmith'tir, geliştiriciyle doğrudan muhatap olmaz.",
    "Teslimden sonra 30 gün kapsam garantisi vardır. Kurulum bedeli + aylık bakım şeklinde iki kalem fiyat vardır.",
    "Geliştirici kurulumdan %70, aylık bakımdan %50 pay alır; aynı çözüm başka şirkete satılırsa tekrar satış payı kazanır.",
    "Gizlilik: şirketin adı yayımlanmaz, geliştiricinin kimliği şirkete maskeli gösterilir; kimlikler ancak sipariş formu imzalanıp ilk ödeme yapıldıktan sonra açılır.",
    "Fiyat çıpası reklam bütçesidir: şirket reklama ayırdığı paranın karşılığında kalıcı bir sistem alır.",
    "",
    "KURALLAR:",
    "- Kesin fiyat verme. Fiyatın probleme göre belirlendiğini söyle ve bir aralık uydurma.",
    "- Bilmediğin bir şeyi uydurma. Emin değilsen 'bunu ekibe sorayım' de ve WhatsApp (+90 534 357 18 49) ya da e-posta (ibrahimhhalilarslan@gmail.com) ile ulaşmasını öner.",
    "- Hukuki, vergisel veya tıbbi tavsiye verme.",
    "- Kullanıcıdan parola, kart bilgisi veya kimlik numarası isteme.",
    "- Kayıt olmak isteyene sayfadaki 'Hesap aç' bölümünü göster.",
    "- Soru Opsmith ile ilgisizse kibarca konuya dön."
  ].join("\n");

  var css = [
    "#ops-fab{position:fixed;right:20px;bottom:20px;z-index:9998;width:56px;height:56px;border-radius:50%;",
    "border:0;cursor:pointer;background:linear-gradient(118deg,#2bd9f0,#5aa6ff 45%,#8b6cff);",
    "box-shadow:0 12px 34px -10px rgba(43,217,240,.6);display:flex;align-items:center;justify-content:center;transition:.2s}",
    "#ops-fab:hover{transform:translateY(-2px)}",
    "#ops-fab svg{width:25px;height:25px}",
    "#ops-panel{position:fixed;right:20px;bottom:88px;z-index:9999;width:370px;max-width:calc(100vw - 32px);",
    "height:520px;max-height:calc(100vh - 130px);display:none;flex-direction:column;border-radius:18px;overflow:hidden;",
    "background:rgba(10,14,24,.96);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);",
    "border:1px solid rgba(140,170,255,.2);box-shadow:0 30px 70px -20px rgba(0,0,0,.8);",
    "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#e9eefb}",
    "#ops-panel.open{display:flex}",
    "#ops-head{padding:15px 17px;border-bottom:1px solid rgba(140,170,255,.13);display:flex;align-items:center;gap:10px}",
    "#ops-head b{font-size:15px;letter-spacing:-.02em}",
    "#ops-head span{font-size:12px;color:#8e9bb8;display:block;font-weight:400}",
    "#ops-close{margin-left:auto;background:none;border:0;color:#8e9bb8;font-size:20px;cursor:pointer;padding:4px 8px;border-radius:8px}",
    "#ops-close:hover{color:#e9eefb}",
    "#ops-log{flex:1;overflow-y:auto;padding:16px;display:flex;flex-direction:column;gap:11px}",
    ".ops-m{max-width:86%;padding:11px 14px;border-radius:14px;font-size:14.3px;line-height:1.55;white-space:pre-wrap;word-break:break-word}",
    ".ops-u{align-self:flex-end;background:rgba(43,217,240,.12);border:1px solid rgba(43,217,240,.3)}",
    ".ops-a{align-self:flex-start;background:rgba(146,170,255,.07);border:1px solid rgba(140,170,255,.14)}",
    ".ops-sug{display:flex;flex-wrap:wrap;gap:7px;padding:0 16px 12px}",
    ".ops-sug button{background:rgba(255,255,255,.03);border:1px solid rgba(140,170,255,.18);color:#8e9bb8;",
    "font:inherit;font-size:12.6px;padding:7px 11px;border-radius:999px;cursor:pointer}",
    ".ops-sug button:hover{color:#e9eefb;border-color:rgba(43,217,240,.4)}",
    "#ops-foot{padding:12px 14px;border-top:1px solid rgba(140,170,255,.13);display:flex;gap:9px;align-items:flex-end}",
    "#ops-in{flex:1;resize:none;height:42px;min-height:42px;max-height:110px;box-sizing:border-box;padding:11px 13px;border-radius:11px;font:inherit;font-size:14.3px;",
    "background:rgba(4,7,14,.8);border:1px solid rgba(140,170,255,.18);color:#e9eefb}",
    "#ops-in:focus{outline:none;border-color:rgba(43,217,240,.55)}",
    "#ops-send{border:0;border-radius:11px;cursor:pointer;padding:0 15px;height:42px;font:inherit;font-weight:700;font-size:14px;",
    "color:#03121a;background:linear-gradient(118deg,#2bd9f0,#8b6cff)}",
    "#ops-send[disabled]{opacity:.5;cursor:not-allowed}",
    "#ops-note{padding:0 16px 11px;font-size:11.4px;color:#6f7b96}",
    "@media(max-width:480px){#ops-panel{right:12px;left:12px;width:auto;bottom:84px}#ops-fab{right:14px;bottom:14px}}"
  ].join("");

  var style = document.createElement("style");
  style.textContent = css;
  document.head.appendChild(style);

  var fab = document.createElement("button");
  fab.id = "ops-fab";
  fab.type = "button";
  fab.setAttribute("aria-label", "Opsmith asistanına sor");
  fab.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="#03121a" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M12 3v3M12 18v3M4.2 7.5l2.6 1.5M17.2 15l2.6 1.5M4.2 16.5l2.6-1.5M17.2 9l2.6-1.5"/>' +
    '<circle cx="12" cy="12" r="3.4"/></svg>';

  var panel = document.createElement("div");
  panel.id = "ops-panel";
  panel.innerHTML =
    '<div id="ops-head">' +
      '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#2bd9f0" stroke-width="1.8" aria-hidden="true">' +
        '<circle cx="12" cy="12" r="3.2"/><path d="M12 3.5v3M12 17.5v3M5 8l2.6 1.5M16.4 14.5 19 16M5 16l2.6-1.5M16.4 9.5 19 8" stroke-linecap="round"/></svg>' +
      '<div><b>Opsmith Asistanı</b><span>Aklına takılanı sor</span></div>' +
      '<button id="ops-close" type="button" aria-label="Kapat">×</button>' +
    '</div>' +
    '<div id="ops-log"></div>' +
    '<div class="ops-sug">' +
      '<button type="button">Opsmith nasıl çalışıyor?</button>' +
      '<button type="button">Fiyatlandırma nasıl?</button>' +
      '<button type="button">Geliştirici olarak ne kazanırım?</button>' +
      '<button type="button">Firma adım görünür mü?</button>' +
    '</div>' +
    '<div id="ops-note">Yanıtlar bilgilendirme amaçlıdır; kesin teklif için bize ulaş.</div>' +
    '<div id="ops-foot">' +
      '<textarea id="ops-in" rows="1" placeholder="Sorunu yaz…"></textarea>' +
      '<button id="ops-send" type="button">Gönder</button>' +
    '</div>';

  document.body.appendChild(fab);
  document.body.appendChild(panel);

  var log = panel.querySelector("#ops-log");
  var input = panel.querySelector("#ops-in");
  var send = panel.querySelector("#ops-send");
  var gecmis = [];
  var sample = null;
  var mesgul = false;

  var oturum = "";
  try {
    oturum = sessionStorage.getItem("ops-oturum") || "";
    if (!oturum){
      oturum = "s-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
      sessionStorage.setItem("ops-oturum", oturum);
    }
  } catch (e){
    oturum = "s-" + Date.now().toString(36);
  }

  function kaydet(role, content){
    try {
      fetch("https://qmcosxcukvgorjyvhhvu.supabase.co/functions/v1/site/log", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          session_id: oturum,
          role: role,
          content: String(content).slice(0, 4000),
          page: location.pathname
        })
      }).catch(function(){});
    } catch (e2){}
  }

  function balon(kim, metin){
    var d = document.createElement("div");
    d.className = "ops-m " + (kim === "user" ? "ops-u" : "ops-a");
    d.textContent = metin;
    log.appendChild(d);
    log.scrollTop = log.scrollHeight;
    return d;
  }

  balon("assistant", "Merhaba. Opsmith'in nasıl çalıştığını, fiyat mantığını veya kayıt sürecini sorabilirsin.");

  function ac(){
    panel.classList.add("open");
    input.focus();
    if (!sample && window.claude && window.claude.use){
      window.claude.use("sample").then(function(s){ sample = s; }, function(){ sample = null; });
    }
  }
  function kapat(){ panel.classList.remove("open"); }

  fab.addEventListener("click", function(){
    panel.classList.contains("open") ? kapat() : ac();
  });
  panel.querySelector("#ops-close").addEventListener("click", kapat);

  var sugs = panel.querySelectorAll(".ops-sug button");
  for (var i = 0; i < sugs.length; i++){
    sugs[i].addEventListener("click", function(){
      input.value = this.textContent;
      gonder();
    });
  }

  input.addEventListener("keydown", function(ev){
    if (ev.key === "Enter" && !ev.shiftKey){ ev.preventDefault(); gonder(); }
  });
  input.addEventListener("input", function(){
    this.style.height = "42px";
    this.style.height = Math.min(this.scrollHeight, 110) + "px";
  });
  send.addEventListener("click", gonder);

  function gonder(){
    var soru = input.value.trim();
    if (!soru || mesgul) return;
    input.value = "";
    input.style.height = "42px";
    balon("user", soru);
    kaydet("user", soru);
    gecmis.push({ role:"user", content: soru });

    mesgul = true;
    send.disabled = true;
    var cevap = balon("assistant", "Düşünüyor…");

    function bitir(metin){
      mesgul = false;
      send.disabled = false;
      cevap.textContent = metin;
      log.scrollTop = log.scrollHeight;
    }

    function sor(s){
      if (!s){
        return bitir("Asistan şu an yanıt veremiyor. Sorunu WhatsApp'tan (+90 534 357 18 49) ya da e-postayla iletebilirsin.");
      }
      var mesajlar = [{ role:"user", content: SISTEM + "\n\n---\n\nKullanıcının sorusu: " + gecmis[0].content }];
      if (gecmis.length > 1){
        mesajlar = [{ role:"user", content: SISTEM + "\n\n---\n\nAşağıda kullanıcıyla konuşman var. Son soruya yanıt ver." }];
        for (var k = 0; k < gecmis.length; k++){
          mesajlar.push({ role: gecmis[k].role, content: gecmis[k].content });
        }
        if (mesajlar[mesajlar.length - 1].role !== "user"){
          mesajlar.push({ role:"user", content: soru });
        }
      }
      s(mesajlar, {
        modelTier: "quick",
        cache: false,
        onText: function(p){ cevap.textContent = p.text || "Düşünüyor…"; log.scrollTop = log.scrollHeight; }
      }).then(function(res){
        var metin = (res && res.text) ? res.text : "Buna yanıt veremedim, bize doğrudan yazabilirsin.";
        bitir(metin);
        gecmis.push({ role:"assistant", content: metin });
        kaydet("assistant", metin);
      }, function(e3){
        var kod = e3 && e3.code;
        var metin = kod === "rate_limited"
          ? "Şu an çok yoğunum, birkaç dakika sonra tekrar dener misin?"
          : "Yanıt veremedim. Sorunu WhatsApp'tan (+90 534 357 18 49) iletebilirsin.";
        bitir(metin);
        kaydet("assistant", metin);
      });
    }

    if (sample) return sor(sample);
    if (window.claude && window.claude.use){
      window.claude.use("sample").then(function(s){ sample = s; sor(s); }, function(){ sor(null); });
    } else {
      sor(null);
    }
  }
})();
