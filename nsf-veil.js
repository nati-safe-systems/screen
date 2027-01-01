/* בס"ד
   נתי SAFE — nsf-veil.js v1.0 · 01.01.27
   מעבר עדין בין מסך אמצע השבוע למסך שבת/חג (ובחזרה), אחיד בכל המסכים.
   במקום קפיצה: המסך מתעמעם לרקע זהב-חום עם "שבת שלום" / "חג שמח" / "שבוע טוב",
   ההחלפה קורית מאחורי המסך, ואז הוא נפתח בעדינות.

   שימוש (בכל בדיקה שנייתית, לפני שמחליפים תצוגה):
     if (window.NatiVeil && !NatiVeil.gate(want, showing, text)) return;   // עדיין לא להחליף
   want    — האם מסך השבת צריך להיות מוצג
   showing — האם הוא מוצג כרגע
   text    — מה לכתוב במעבר ("" = רק קישוט)
   בשניות הראשונות אחרי טעינה אין מעבר (כדי שרענון לא יציג אותו). */
(function(){
  if (window.NatiVeil) return;
  var T0 = Date.now(), ARM_MS = 8000, st = "idle", el = null, tA = 0;

  function css(){
    if (document.getElementById("nsf-veil-css")) return;
    var s = document.createElement("style"); s.id = "nsf-veil-css";
    s.textContent = [
      '#nsf-veil{position:fixed;inset:0;z-index:2147483600;opacity:0;transition:opacity .9s ease;pointer-events:none;display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden;',
      'background:radial-gradient(ellipse at 50% 45%,#3b2a12 0%,#160e05 55%,#050302 100%)}',
      '#nsf-veil.on{opacity:1}',
      '#nsf-veil.out{transition:opacity 1.5s ease}',
      '#nsf-veil .gl{position:absolute;inset:-20%;background:radial-gradient(closest-side,rgba(255,214,130,.20),transparent 70%);animation:nsfVg 3s ease-in-out infinite alternate}',
      '@keyframes nsfVg{from{transform:scale(.9);opacity:.55}to{transform:scale(1.05);opacity:1}}',
      '#nsf-veil .dm{position:relative;color:#e8c46a;font-size:2.2vw;letter-spacing:1.4vw;opacity:.85;margin-bottom:2vh}',
      '#nsf-veil .vt{position:relative;font-family:"Frank Ruhl Libre",serif;font-weight:900;font-size:11vw;line-height:1.05;',
      'background:linear-gradient(180deg,#fff3c4,#e6bd5c 45%,#a8771f 62%,#f3d27c);-webkit-background-clip:text;background-clip:text;color:transparent;',
      'filter:drop-shadow(0 6px 24px rgba(0,0,0,.6));transform:scale(.94);transition:transform 2.8s ease}',
      '#nsf-veil.on .vt{transform:scale(1)}',
      '#nsf-veil .vl{position:relative;width:0;height:2px;margin-top:3vh;background:linear-gradient(90deg,transparent,#e8c46a,transparent);transition:width 1.8s ease .2s}',
      '#nsf-veil.on .vl{width:46vw}'
    ].join("");
    (document.head || document.documentElement).appendChild(s);
  }

  function startIn(txt){
    css();
    el = document.createElement("div"); el.id = "nsf-veil";
    el.innerHTML = '<div class="gl"></div><div class="dm">◆ ◆ ◆</div>' +
      (txt ? '<div class="vt">' + String(txt).replace(/[<>&]/g, "") + '</div>' : '') + '<div class="vl"></div>';
    document.body.appendChild(el);
    void el.offsetWidth;                       /* כדי שהמעבר ירוץ */
    el.classList.add("on");
    st = "in"; tA = Date.now();
    setTimeout(function(){ if (st === "in") st = "opaque"; }, 950);
    /* הגנה: אם המסך לא הוחלף תוך 8 שניות — לפתוח בכל זאת */
    setTimeout(function(){ if (st === "opaque" || st === "in") startOut(); }, 8000);
  }

  function startOut(){
    if (st === "out" || !el) return;
    st = "out";
    var e = el;
    setTimeout(function(){
      e.classList.add("out"); e.classList.remove("on");
      setTimeout(function(){ if (e.parentNode) e.parentNode.removeChild(e); if (el === e){ el = null; st = "idle"; } }, 1600);
    }, 900);                                    /* רגע קצר שהתוכן החדש יתייצב מאחורי המסך */
  }

  function gate(want, showing, txt){
    want = !!want; showing = !!showing;
    if (want === showing){ if (st === "opaque") startOut(); return true; }
    if (Date.now() - T0 < ARM_MS || !document.body) return true;   /* מיד אחרי טעינה — בלי מעבר */
    if (st === "idle"){ startIn(txt); return false; }
    if (st === "in") return false;
    if (st === "opaque"){ startOut(); return true; }
    return true;                                /* out — מחליפים */
  }

  window.NatiVeil = { gate: gate, VERSION: "1.0" };
})();
