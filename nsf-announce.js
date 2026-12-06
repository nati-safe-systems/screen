/* בס"ד
   נתי SAFE · nsf-announce.js · v1.2 · 07.12.26
   - 1.2: קול = מספר 1–4 או שם של קול גבר HD (Charon, Puck…) מהאדמין.
   הכרזות קוליות מהמסך — "בעוד עשר דקות, סוף זמן קריאת שמע".
   - 1.1: קול גבר מהשרת (פונקציה nsf-tts · Google) — לא תלוי בקולות של המכשיר.
          4 קולות גבר לבחירה (1–4). אם השרת לא זמין — נופל לקול של המכשיר.
   - קול ממוחשב של המכשיר (Web Speech) — גיבוי בלבד.
   - צליל פתיחה עדין, והמוזיקה מונמכת בזמן ההכרזה.
   - בשבת ובחג — שקט (המסך שולח muted).
   - מצב בדיקה (display_config.ann_test או ?anntest=1): המסך מציג אילו קולות יש במכשיר
     ומשמיע כל קול בתורו עם מספר — בוחרים את המספר באדמין ("קול").

   הגדרות ב-display_config:
     ann_on      הכרזות פעילות
     ann_keys    ["szM","szG","tfG","chatzot","shkia","candle","tz"]
     ann_before  כמה דקות לפני (ברירת מחדל 10)
     ann_vol     עוצמת ההכרזה 0–100 (ברירת מחדל 90)
     ann_voice   קול גבר 1–4 (ברירת מחדל 1)
     ann_rate    מהירות דיבור (ברירת מחדל 0.95)
*/
(function(root){
  if(root.NatiAnnounce) return;
  var CFG={}, SAID={}, BUSY=false, TEST=null;
  var HAS = ("speechSynthesis" in root) && ("SpeechSynthesisUtterance" in root);

  function voices(){ try{ return HAS ? (root.speechSynthesis.getVoices()||[]) : []; }catch(e){ return []; } }
  function heVoices(){ return voices().filter(function(v){ return /^(he|iw)/i.test(v.lang||"") || /hebrew|עברית/i.test(v.name||""); }); }
  function isMale(v){ var n=(v.name||"").toLowerCase(); return !/female|woman|אישה/.test(n) && /male|asaf|avri|גבר|\bman\b|hed|heb-?d|#male|-b-|-d-/.test(n); }
  function pick(){
    var hv=heVoices(); if(!hv.length) return null;
    var want=String(CFG.ann_voice||"").trim().toLowerCase();
    if(want){
      if(/^\d+$/.test(want) && hv[+want-1]) return hv[+want-1];
      for(var i=0;i<hv.length;i++) if((hv[i].name||"").toLowerCase().indexOf(want)>-1) return hv[i];
    }
    for(var j=0;j<hv.length;j++) if(isMale(hv[j])) return hv[j];
    return hv[0];
  }

  /* צליל פתיחה — שני צלילים רכים */
  var AC=null;
  function chime(cb){
    try{
      AC = AC || new (root.AudioContext||root.webkitAudioContext)();
      if(AC.state==="suspended") AC.resume();
      var t=AC.currentTime, g=AC.createGain(); g.connect(AC.destination);
      var vol=Math.max(0.05,Math.min(1,((CFG.ann_vol!=null?+CFG.ann_vol:90)/100)))*0.35;
      [[659.25,0],[880,0.32]].forEach(function(p){
        var o=AC.createOscillator(), e=AC.createGain(); o.type="sine"; o.frequency.value=p[0];
        o.connect(e); e.connect(g);
        e.gain.setValueAtTime(0,t+p[1]); e.gain.linearRampToValueAtTime(vol,t+p[1]+0.03); e.gain.exponentialRampToValueAtTime(0.001,t+p[1]+0.9);
        o.start(t+p[1]); o.stop(t+p[1]+1);
      });
    }catch(e){}
    setTimeout(cb, 1200);
  }

  /* הנמכת מוזיקה בזמן ההכרזה */
  function duck(on){
    try{
      var els=document.querySelectorAll("audio,video");
      for(var i=0;i<els.length;i++){ var a=els[i];
        if(on){ if(a.__nsfV==null) a.__nsfV=a.volume; a.volume=Math.min(a.volume,0.12); }
        else if(a.__nsfV!=null){ a.volume=a.__nsfV; a.__nsfV=null; }
      }
      root.__nsfDuck = !!on;
    }catch(e){}
  }

  function speak(text, voice, done){
    if(!HAS){ done && done(false); return; }
    try{
      var u=new SpeechSynthesisUtterance(text);
      u.lang="he-IL"; if(voice) u.voice=voice;
      u.rate=+CFG.ann_rate||0.95;
      u.pitch = (voice && isMale(voice)) ? 1 : 0.75;      /* בלי קול גברי מוכר — טון נמוך יותר */
      u.volume=Math.max(0,Math.min(1,(CFG.ann_vol!=null?+CFG.ann_vol:90)/100));
      var fin=false, end=function(ok){ if(fin) return; fin=true; done && done(ok); };
      u.onend=function(){ end(true); }; u.onerror=function(){ end(false); };
      root.speechSynthesis.cancel(); root.speechSynthesis.speak(u);
      setTimeout(function(){ end(true); }, 15000);
    }catch(e){ done && done(false); }
  }

  /* ---------- 1.1: קול גבר מהשרת ---------- */
  var FN="https://cxtrrejclkhqhkqbicmz.supabase.co/functions/v1/nsf-tts";
  function vnum(){ var v=String(CFG.ann_voice||"").trim(); if(/^[A-Za-z]{3,20}$/.test(v)) return v; var n=parseInt(v,10); return (n>=1&&n<=4)?n:1; }
  var NEEDTAP=false;
  function playCloud(qs, done){
    var fin=false, end=function(ok,why){ if(fin) return; fin=true; done && done(ok,why); };
    try{
      var a=new Audio(FN+"?"+qs);
      a.volume=Math.max(0,Math.min(1,(CFG.ann_vol!=null?+CFG.ann_vol:90)/100));
      a.onended=function(){ end(true); };
      a.onerror=function(){ end(false,"err"); };
      var p=a.play(); if(p && p.catch) p.catch(function(e){ if(e && e.name==="NotAllowedError"){ NEEDTAP=true; end(false,"tap"); } else end(false,"err"); });
      setTimeout(function(){ end(true); }, 25000);
    }catch(e){ end(false,"err"); }
  }
  function announce(text, qs){
    if(BUSY) return; BUSY=true; duck(true);
    var fin=function(){ setTimeout(function(){ duck(false); BUSY=false; }, 500); };
    chime(function(){
      if(!qs){ speak(text, pick(), fin); return; }
      playCloud(qs, function(ok){ if(ok) fin(); else speak(text, pick(), fin); });
    });
  }

  var MIN={5:"חמש דקות",10:"עשר דקות",15:"רבע שעה",20:"עשרים דקות",30:"חצי שעה"};
  var NAMES={szM:"סוף זמן קריאת שמע, לשיטת המגן אברהם",szG:"סוף זמן קריאת שמע",tfM:"סוף זמן תפילה, לשיטת המגן אברהם",tfG:"סוף זמן תפילה",
    chatzot:"חצות היום",shkia:"השקיעה",candle:"הדלקת נרות",tz:"צאת הכוכבים"};

  /* list: [{key, at: Date}] · opt.muted: שבת/חג */
  function tick(list, opt){
    if(TEST) return;
    if(!CFG.ann_on || (opt && opt.muted)) return;
    var keys=CFG.ann_keys && CFG.ann_keys.length ? CFG.ann_keys : ["szM","szG","tfG","shkia","candle"];
    var before=+CFG.ann_before||10, now=Date.now();
    (list||[]).forEach(function(it){
      if(!it || !it.at || keys.indexOf(it.key)<0) return;
      var t=it.at.getTime()-before*60000, id=it.key+"|"+it.at.toDateString();
      if(now>=t && now<t+120000 && !SAID[id]){
        SAID[id]=1;
        var b=MIN[before]?before:10;
        announce("בעוד "+MIN[b]+", "+(NAMES[it.key]||it.key), "b="+b+"&z="+encodeURIComponent(it.key)+"&v="+encodeURIComponent(vnum()));
      }
    });
  }

  /* ---------- מצב בדיקה: 4 קולות גבר מהשרת, כל אחד אומר את המספר שלו ---------- */
  var VN=["גבר 1 · Charon (HD)","גבר 2 · Orus (HD)","גבר 3 · Fenrir (HD)","גבר 4 · WaveNet B"];
  function test(){
    if(TEST) return;
    var box=document.createElement("div");
    box.id="nsf-anntest";
    box.style.cssText="position:fixed;inset:6vh 8vw;z-index:99999;background:rgba(10,8,8,.94);color:#fff;border:3px solid #E8C77A;border-radius:24px;padding:3vh 3vw;font:600 2vw/1.45 Heebo,Arial,sans-serif;direction:rtl;overflow:hidden";
    document.body.appendChild(box);
    TEST={i:0, st:"בודק חיבור לשרת הקול…", ok:null};
    function draw(cur){
      var h='<div style="font-size:2.6vw;color:#E8C77A;font-weight:800">🔊 בדיקת קולות להכרזות · 1.1</div>';
      h+='<div style="margin-top:.6vh">'+TEST.st+'</div>';
      h+='<div style="margin-top:2vh;font-size:1.9vw">'+VN.map(function(n,i){ return '<div style="'+(cur===i?'color:#7CFFB2;font-weight:800':'opacity:.75')+'">'+(cur===i?'▶ ':'')+n+'</div>'; }).join("")+'</div>';
      if(NEEDTAP) h+='<div style="margin-top:2vh;color:#ffd27a">הדפדפן חוסם צליל — הקש פעם אחת על המסך</div>';
      if(cur!=null && cur>=0) h+='<div style="position:absolute;left:3vw;bottom:3vh;font-size:9vw;font-weight:900;color:#E8C77A">'+(cur+1)+'</div>';
      h+='<div style="position:absolute;right:3vw;bottom:3vh;font-size:1.4vw;opacity:.7">בחר את הקול שאהבת · באדמין: הכרזות ← קול</div>';
      box.innerHTML=h;
    }
    function next(){
      if(!TEST) return;
      var nv=vnum();
      if(typeof nv==="string"){ TEST.st='✅ קול נבחר: <b>'+nv+'</b>'; draw(null); duck(true); chime(function(){ playCloud("try="+encodeURIComponent(nv), function(ok){ duck(false); setTimeout(next, ok?5000:8000); }); }); return; }
      var i=TEST.i % 4; TEST.i++; draw(i);
      duck(true);
      chime(function(){ playCloud("test="+(i+1)+"&v="+(i+1), function(ok){ duck(false); if(!ok && !NEEDTAP) TEST.st='<span style="color:#ffb3b3">❌ לא הצלחתי להשמיע מהשרת</span>'; draw(i); setTimeout(next, ok?4000:8000); }); });
    }
    document.addEventListener("click", function(){ if(NEEDTAP){ NEEDTAP=false; draw(null); } }, true);
    draw(null);
    fetch(FN+"?ping=1").then(function(r){ return r.json(); }).then(function(j){
      TEST.st = j && j.key ? '✅ שרת הקול מחובר (nsf-tts '+(j.ver||"")+')' : '<span style="color:#ffb3b3">❌ שרת הקול עלה, אבל חסר המפתח GOOGLE_TTS_KEY ב-Secrets</span>';
      draw(null); setTimeout(next, 1500);
    }).catch(function(){ TEST.st='<span style="color:#ffb3b3">❌ שרת הקול (nsf-tts) עדיין לא פרוס</span>'; draw(null); setTimeout(next, 3000); });
  }
  function stopTest(){ TEST=null; var b=document.getElementById("nsf-anntest"); if(b) b.remove(); try{ root.speechSynthesis.cancel(); }catch(e){} duck(false); }

  function setConfig(dc){
    CFG=dc||{};
    var want = !!CFG.ann_test || /[?&]anntest=1/.test(location.search);
    if(want && !TEST) test(); else if(!want && TEST) stopTest();
  }
  if(HAS){ try{ root.speechSynthesis.getVoices(); }catch(e){} }

  root.NatiAnnounce={ setConfig:setConfig, tick:tick, announce:announce, test:test, voices:heVoices, VERSION:"1.2" };
})(window);
