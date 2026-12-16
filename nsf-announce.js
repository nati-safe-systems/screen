/* בס"ד
   נתי SAFE · nsf-announce.js · v1.6 · 16.12.26
   - 1.6: תזמון מדויק — ההכרזה יוצאת בשנייה של היעד (לא באיחור של עד 20 שניות), וההקלטה נטענת מראש כדקה וחצי לפני.
          הכרזת גבאי (ann_gabbai): "תפילת מנחה תתחיל בעוד שלוש דקות, בשטיבל אלף" / "…מתחילה עכשיו" — מופעל מלחיצת השלט (room-call.js)
   - 1.5: מכשיר כריזה מציג מסך שחור עם סטטוס בלבד (לא משמש כמסך נוסף)
   - 1.4: מסכי בית כנסת (auto) · שעות שקטות (ann_quiet "06:30-07:45, 13:00-13:30")
          כריזה חיצונית (ann_out): "screen" המסך מכריז · "pa" רק מכשיר הכריזה · "both" שניהם.
          מכשיר הכריזה = כל מכשיר שמחובר למגבר (טלפון ישן / מחשב קטן) ופותח את קישור המסך עם &pa=1
   - 1.3: ann_boost — מגביה את ווליום המסך עצמו (FocSign דרך HA) לפני ההכרזה, ומחזיר אחריה.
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
  /* 1.6: טעינה מראש — ההקלטה כבר בזיכרון כשמגיע הרגע */
  var PRE={};
  function preload(qs){
    if(PRE[qs]) return; PRE[qs]="loading";
    try{
      fetch(FN+"?"+qs).then(function(r){ return r.ok ? r.blob() : null; })
        .then(function(b){ if(b && b.size>500) PRE[qs]=URL.createObjectURL(b); else delete PRE[qs]; })
        .catch(function(){ delete PRE[qs]; });
    }catch(e){ delete PRE[qs]; }
  }
  function playCloud(qs, done){
    var fin=false, end=function(ok,why){ if(fin) return; fin=true; done && done(ok,why); };
    try{
      var a=new Audio((PRE[qs] && PRE[qs]!=="loading") ? PRE[qs] : FN+"?"+qs);
      a.volume=Math.max(0,Math.min(1,(CFG.ann_vol!=null?+CFG.ann_vol:90)/100));
      a.onended=function(){ end(true); };
      a.onerror=function(){ end(false,"err"); };
      var p=a.play(); if(p && p.catch) p.catch(function(e){ if(e && e.name==="NotAllowedError"){ NEEDTAP=true; end(false,"tap"); } else end(false,"err"); });
      setTimeout(function(){ end(true); }, 25000);
    }catch(e){ end(false,"err"); }
  }
  /* 1.3: הגברת המסך עצמו בזמן ההכרזה */
  function SID(){ try{ return new URLSearchParams(location.search).get("id")||""; }catch(e){ return ""; } }
  var BOOST_MSG="";
  function boostOn(){ var b=+CFG.ann_boost||0; return (b>=10 && SID() && !PAMODE) ? Math.min(100,b) : 0; }
  function boost(cb){
    var to=boostOn(); if(!to){ cb(false); return; }
    var fin=false, go=function(ok){ if(fin) return; fin=true; cb(ok); };
    setTimeout(function(){ go(false); }, 7000);
    fetch(FN+"?boost="+encodeURIComponent(SID())+"&to="+to+"&sec=25").then(function(r){ return r.json(); }).then(function(j){
      BOOST_MSG = j && j.ok ? (j.boosted ? "🔊 המסך הוגבר מ-"+j.from+" ל-"+j.to : "🔊 המסך כבר בווליום "+(j.vol||"")) : "⚠️ הגברה: "+((j&&j.error)||"שגיאה");
      if(j && j.boosted) setTimeout(function(){ go(true); }, 2500); else go(false);   /* זמן למסך לקבל את הפקודה */
    }).catch(function(){ BOOST_MSG="⚠️ הגברה: אין חיבור"; go(false); });
  }
  function unboost(did){ if(did) fetch(FN+"?restore="+encodeURIComponent(SID())).catch(function(){}); }
  function announce(text, qs){
    if(BUSY) return; BUSY=true; duck(true);
    boost(function(did){
      var fin=function(){ setTimeout(function(){ duck(false); unboost(did); BUSY=false; }, 500); };
      chime(function(){
        if(!qs){ speak(text, pick(), fin); return; }
        playCloud(qs, function(ok){ if(ok) fin(); else speak(text, pick(), fin); });
      });
    });
  }

  var MIN={5:"חמש דקות",10:"עשר דקות",15:"רבע שעה",20:"עשרים דקות",30:"חצי שעה"};
  var NAMES={szM:"סוף זמן קריאת שמע, לשיטת המגן אברהם",szG:"סוף זמן קריאת שמע",tfM:"סוף זמן תפילה, לשיטת המגן אברהם",tfG:"סוף זמן תפילה",
    chatzot:"חצות היום",shkia:"השקיעה",candle:"הדלקת נרות",tz:"צאת הכוכבים"};

  /* 1.4: כריזה חיצונית ושעות שקטות */
  var PAMODE=/[?&]pa=1/.test(location.search);
  function outOk(){ var o=CFG.ann_out||"screen"; return PAMODE ? o!=="screen" : o!=="pa"; }
  function hm(x){ var m=String(x||"").match(/(\d{1,2})[:.](\d{2})/); return m ? (+m[1])*60+(+m[2]) : null; }
  function quietNow(d){
    var q=String(CFG.ann_quiet||"").split(/[,;\n]+/), n=d.getHours()*60+d.getMinutes();
    for(var i=0;i<q.length;i++){ var p=q[i].split(/\s*[-–]\s*/); if(p.length<2) continue;
      var a=hm(p[0]), b=hm(p[1]); if(a==null||b==null) continue;
      if(a<=b ? (n>=a && n<b) : (n>=a || n<b)) return true; }
    return false;
  }

  /* list: [{key, at: Date}] · opt.muted: שבת/חג */
  function tick(list, opt){
    if(TEST) return;
    if(!CFG.ann_on || (opt && opt.muted) || !outOk()) return;
    var keys=CFG.ann_keys && CFG.ann_keys.length ? CFG.ann_keys : ["szM","szG","tfG","shkia","candle"];
    var before=+CFG.ann_before||10, now=Date.now();
    var b=MIN[before]?before:10;
    (list||[]).forEach(function(it){
      if(!it || !it.at || keys.indexOf(it.key)<0) return;
      var t=it.at.getTime()-b*60000, id=it.key+"|"+it.at.toDateString();
      var qs="b="+b+"&z="+encodeURIComponent(it.key)+"&v="+encodeURIComponent(vnum());
      var txt="בעוד "+MIN[b]+", "+(NAMES[it.key]||it.key);
      var fire=function(){
        if(SAID[id]) return; SAID[id]=1;
        if(!CFG.ann_on || !outOk() || quietNow(new Date())) return;
        announce(txt, qs);
      };
      var dt=t-now;
      if(dt>0 && dt<=95000) preload(qs);                                   /* מכינים את ההקלטה מראש */
      if(dt>0 && dt<=30000 && !SCHED[id]) SCHED[id]=setTimeout(fire, dt);   /* בדיוק בשנייה */
      else if(dt<=0 && dt>-120000) fire();                                  /* איחור (מסך שנדלק באמצע) */
    });
  }
  var SCHED={};

  /* ---------- 1.6: הכרזת גבאי — מופעלת מלחיצת השלט (room-call.js, במסך הראשי) ----------
     phase: "pre" = "תתחיל בעוד שלוש דקות" · "now" = "מתחילה עכשיו". room = שם השטיבל (ריק = בלי) */
  function gabbai(prayer, phase, room, _try){
    if(!CFG.ann_gabbai || !outOk() || quietNow(new Date())) return;
    var qs="gp="+encodeURIComponent(prayer||"")+"&gw="+(phase==="now"?"now":"pre")+"&gr="+encodeURIComponent(room||"")+"&v="+encodeURIComponent(vnum());
    if(phase!=="now") preload(qs.replace("&gw=pre","&gw=now"));            /* "מתחילה עכשיו" יהיה מוכן בעוד 3 דקות */
    if(BUSY){ if((_try||0)<6) setTimeout(function(){ gabbai(prayer,phase,room,(_try||0)+1); }, 4000); return; }
    announce("תפילת "+prayer+(phase==="now"?" מתחילה עכשיו":" תתחיל בעוד שלוש דקות")+(room?", ב"+room:""), qs);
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
      var h='<div style="font-size:2.6vw;color:#E8C77A;font-weight:800">🔊 בדיקת קולות להכרזות · 1.3</div>';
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
      if(typeof nv==="string"){ duck(true); boost(function(did){ TEST.st='✅ קול נבחר: <b>'+nv+'</b>'+(BOOST_MSG?'<br>'+BOOST_MSG:''); draw(null); chime(function(){ playCloud("try="+encodeURIComponent(nv), function(ok){ duck(false); unboost(did); setTimeout(next, ok?6000:9000); }); }); }); return; }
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

  /* ---------- 1.4: מסכי בית כנסת — טוען הגדרות בעצמו ומחשב את הזמנים ----------
     o = {sb, sk, id, zm:function(date){ return זמנים בדקות מחצות (NatiZmanim) }} */
  function hebOf(d){
    try{ var f=new Intl.DateTimeFormat("he-u-ca-hebrew",{day:"numeric",month:"long"}), o={};
      f.formatToParts(d).forEach(function(p){ o[p.type]=p.value; });
      return {d:parseInt(String(o.day).replace(/\D/g,""),10), m:String(o.month||"").trim()}; }catch(e){ return {d:0,m:""}; }
  }
  function ytDay(d){ var h=hebOf(d), M=function(n){ return h.m.indexOf(n)===0; };
    return (M("תשרי") && [1,2,10,15,22].indexOf(h.d)>-1) || (M("ניסן") && [15,21].indexOf(h.d)>-1) || ((M("סיון")||M("סיוון")) && h.d===6); }
  function auto(o){
    if(!o || !o.id || !o.sb || !o.sk || typeof o.zm!=="function") return;
    function load(){
      fetch(o.sb+"/rest/v1/screens?screen_id=eq."+encodeURIComponent(o.id)+"&select=display_config",{headers:{apikey:o.sk,Authorization:"Bearer "+o.sk},cache:"no-store"})
        .then(function(r){ return r.json(); }).then(function(r){ var dc=r&&r[0]&&r[0].display_config; if(typeof dc==="string") dc=JSON.parse(dc); setConfig(dc||{}); }).catch(function(){});
    }
    function run(){
      try{
        if(!(CFG.ann_on||CFG.ann_test)) return;
        var now=new Date(), Z=o.zm(now); if(!Z) return;
        var base=new Date(now); base.setHours(0,0,0,0);
        var at=function(m){ return (typeof m==="number" && isFinite(m)) ? new Date(base.getTime()+m*60000) : null; };
        var tom=new Date(now.getFullYear(),now.getMonth(),now.getDate()+1,12), dow=now.getDay();
        var todayRest=(dow===6)||ytDay(now), erev=(dow===5)||ytDay(tom);
        var muted=(todayRest && erev) || (todayRest && Z.tzeitHakochavim!=null && now<at(Z.tzeitHakochavim)) || (erev && Z.candleLighting!=null && now>=at(Z.candleLighting));
        tick([{key:"szM",at:at(Z.sofZmanShmaMGA)},{key:"szG",at:at(Z.sofZmanShmaGRA)},{key:"tfM",at:at(Z.sofZmanTfilaMGA)},{key:"tfG",at:at(Z.sofZmanTfilaGRA)},
              {key:"chatzot",at:at(Z.chatzot)},{key:"shkia",at:at(Z.shkia)},{key:"tz",at:at(Z.tzeitHakochavim)},{key:"candle",at:(erev && !todayRest)?at(Z.candleLighting):null}],{muted:muted});
      }catch(e){}
    }
    load(); setInterval(load, 60000);
    setTimeout(run, 5000); setInterval(run, 20000);
  }

  /* מכשיר כריזה: סימון קטן + הקשה אחת לאישור צליל */
  if(PAMODE){
    var paBadge=function(){
      if(!document.body){ setTimeout(paBadge,500); return; }
      var b=document.createElement("div"); b.id="nsf-pa";
      b.style.cssText="position:fixed;inset:0;z-index:99997;background:#07090f;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2vh;font:700 4vw/1.4 Heebo,Arial,sans-serif;direction:rtl;text-align:center;cursor:pointer";
      b.innerHTML='<div style="font-size:12vw">📢</div><div>מכשיר כריזה</div><div id="nsf-pa-st" style="font-size:3.2vw;color:#E8C77A;background:#7a1020;border-radius:14px;padding:1.5vh 4vw">הקש כאן פעם אחת להפעלת צליל</div><div style="font-size:2.2vw;opacity:.55">נתי SAFE · '+(new URLSearchParams(location.search).get("id")||"")+'</div>';
      b.onclick=function(){ try{ AC = AC || new (root.AudioContext||root.webkitAudioContext)(); AC.resume(); }catch(e){} NEEDTAP=false; var st=document.getElementById("nsf-pa-st"); if(st){ st.textContent="✅ פעיל — ממתין להכרזה הבאה"; st.style.background="#0f5132"; } };
      document.body.appendChild(b);
    };
    paBadge();
  }

  function setConfig(dc){
    CFG=dc||{};
    var want = !!CFG.ann_test || /[?&]anntest=1/.test(location.search);
    if(want && !TEST) test(); else if(!want && TEST) stopTest();
  }
  if(HAS){ try{ root.speechSynthesis.getVoices(); }catch(e){} }

  root.NatiAnnounce={ setConfig:setConfig, tick:tick, auto:auto, isPA:function(){ return PAMODE; }, announce:announce, gabbai:gabbai, test:test, voices:heVoices, VERSION:"1.6" };
})(window);
