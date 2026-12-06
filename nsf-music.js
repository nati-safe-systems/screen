/* =====================================================================
   נתי SAFE — נגן ספריות מוזיקה · NatiMusic v1.10 · 07.12.26
   1.10: בזמן הכרזה קולית (__nsfDuck) — המוזיקה נשארת מונמכת ולא חוזרת לעוצמה באמצע
   ---------------------------------------------------------------------
   כל ספריה היא תיקיה בגוגל דרייב (בתוך "נתי SAFE מוזיקה").
   באדמין בוחרים לכל מסך מאילו ספריות לנגן — נשמר ב-display_config:
     audio_enabled   מוזיקה פועלת
     audio_libs      ["קלאסי","חסידי"]  — שמות התיקיות
     audio_gas       כתובת סקריפט המוזיקה (מוגדרת באדמין)
     audio_volume    0–100
     audio_shuffle   ערבוב (ברירת מחדל: כן)

   - הרשימה נבדקת מחדש כל 10 דקות: שיר שנוסף לתיקיה נכנס לבד,
     שיר שנמחק יוצא לבד.
   - ערבוב בלי חזרות: כל שיר מתנגן פעם אחת עד שכל הספריה התנגנה.
     המיקום בסבב נשמר במכשיר — רענון לא מתחיל מחדש.
   - כל שיר נטען במלואו לזיכרון לפני שמתנגן, והבא בתור נטען מראש
     ברקע — בלי עצירות באמצע ובלי שקט בין שירים.
   - שבת, חג וימי אבלות — מושתק (כמו במסך הבניין).
   - 1.1: קובץ ארוך (פלייליסט של שעה ומעלה, mp3) — מתנגן בהזרמה:
     חלק של 3MB בכל פעם, החלקים שכבר נשמעו נמחקים מהזיכרון.
     ההודעה בחיווי המוזיקה אומרת מה בדיוק קורה כשלא מתנגן.
   - 1.2: אם המכשיר עוצר את הנגינה מעצמו (מודעת וידאו, מערכת ההפעלה) —
     הנגן מזהה את זה וממשיך מיד מאותו מקום. החיווי מראה רק מה שבאמת קורה.
   - 1.4: נגן אחד בלבד בכל מכשיר. אם תוכנת השילוט מחזיקה את הדף פעמיים
     (למשל חלון שנטען מראש), שני העותקים "נלחמו" על הרמקול ועצרו זה את זה
     כל כמה שניות. עכשיו רק עותק אחד מנגן, והשני ממתין בשקט.
     ואם המכשיר בכל זאת עוצר שוב ושוב — ההמשך האוטומטי מאט ולא נלחם.
   - 1.5: החלון שמוצג על המסך מקבל עדיפות. חלון מוסתר, או חלון שלא
     מצליח לנגן 15 שניות, מוותר — והחלון הגלוי מנגן. החיווי בחלון הגלוי
     מראה מה מתנגן בפועל בחלון השני.

   - 1.8: בלי ערבוב — סבב חדש מתחיל משיר אקראי ולא תמיד מהראשון
     (אם המכשיר מתאפס כל לילה, קודם תמיד נשמע אותו שיר ראשון).
     היסטוריית 30 השירים האחרונים נשמרת במכשיר: NatiMusic.history().
   - 1.9: קובץ ארוך (למשל "10 שעות קלאסי") כבר לא משתלט על המסך:
     מתנגן עד 20 דקות ברצף ואז עובר לשיר הבא. בפעם הבאה שהוא מגיע
     בתור — ממשיך מהמקום שבו נעצר, ולא מההתחלה. גם אחרי רענון של המסך
     (עדכון גרסה) הוא ממשיך מאותו מקום, ולא מתחיל שוב מהפתיחה.
     אפשר לשנות את ה-20 דקות: display_config.audio_long_min.

   שימוש:
     מסך הבניין:  NatiMusic.apply(DC, {muted: isMusicMuted})  — בכל עדכון הגדרות
     מסכי בית הכנסת: NatiMusic.auto({sb, sk, id})  — טוען את הגדרות המסך לבד
   ===================================================================== */
(function(root){
  if(root.NatiMusic) return;
  var LS = (function(){ try{ var s=root.localStorage; s.setItem("_t","1"); s.removeItem("_t"); return s; }catch(e){ return null; } })();
  function lsGet(k){ try{ return LS ? JSON.parse(LS.getItem(k)||"null") : null; }catch(e){ return null; } }
  function lsSet(k,v){ try{ if(LS) LS.setItem(k, JSON.stringify(v)); }catch(e){} }

  var CFG=null, OPT={}, GAS="", LIBS=[], TRACKS=[], LIST_AT=0, LIST_BUSY=false, LIST_KEY="";
  var Q=null;          /* {key, order:[ids], i} */
  var au=null, curId="", state="", nextTry=0, fading=false, lastErr="";
  var BIG=30*1048576, CH=3*1048576, STREAM=null, heads={};
  var ours=false, pauses=0, lastPause=0, resumeT=null, cause="", recent=[];
  /* ---- 1.4: נעילה — רק עותק אחד של הדף מנגן במכשיר ---- */
  var ME=Math.random().toString(36).slice(2,10), LK="nsf_mus_lock";
  function lockRead(){ try{ return LS ? JSON.parse(LS.getItem(LK)||"null") : null; }catch(e){ return null; } }
  var notPlayingSince=0;
  function hid(){ try{ return !!document.hidden; }catch(e){ return false; } }
  function lockWrite(){
    var t=trackOf(curId), pl=!!(au && curId && !au.paused);
    if(pl) notPlayingSince=0; else if(!notPlayingSince) notPlayingSince=Date.now();
    try{ LS.setItem(LK, JSON.stringify({id:ME, at:Date.now(), hid:hid(), p:pl, ps:notPlayingSince,
      lib:t?t.lib:"", n:t?nice(t.n):""})); }catch(e){}
  }
  function haveLock(){
    if(!LS) return true;
    var l=lockRead(), now=Date.now();
    var take = !l || l.id===ME || now-l.at>7000 ||
               (l.hid && !hid()) ||                                     /* העדיפות לחלון הגלוי */
               (!hid() && !l.p && l.ps && now-l.ps>15000);             /* החלון השני לא מצליח לנגן */
    if(!take) return false;
    lockWrite();
    var c=lockRead(); return !c || c.id===ME;
  }
  function others(){ var l=lockRead(); return !!(l && l.id!==ME && Date.now()-l.at<7000); }
  function otherInfo(){ var l=lockRead(); return (l && l.id!==ME && Date.now()-l.at<7000) ? l : null; }
  setInterval(function(){
    if(!LS) return;
    var l=lockRead();
    if(l && l.id===ME) lockWrite();                                     /* מחדשים כל 2 שניות */
    else if(au && curId && l && Date.now()-l.at<7000){ stop("מתנגן בחלון אחר של המכשיר"); }
  }, 2000);
  function releaseLock(){ var l=lockRead(); if(l && l.id===ME){ try{ LS.removeItem(LK); }catch(e){} } }   /* 1.2: עצירות שלא אנחנו גרמנו */
  function ourPause(fn){ ours=true; try{ fn(); }catch(e){} setTimeout(function(){ ours=false; }, 300); }
  var blobs={}, busy={}, fail={};

  function setState(s){ if(s!==state){ try{ console.info("[NatiMusic] "+s); }catch(e){} } state=s; }
  var _lastHist="";
  function hist(){
    try{ if(!curId || curId===_lastHist) return; _lastHist=curId; var t=trackOf(curId);
      var h=lsGet("nsf_mus_hist")||[]; h.unshift({at:new Date().toISOString(), lib:t?t.lib:"", n:t?nice(t.n):curId}); lsSet("nsf_mus_hist",h.slice(0,30)); }catch(e){}
  }
  function vol(){ var v=CFG && +CFG.audio_volume; v=Math.max(0, Math.min(100, isFinite(v)&&v>=0 ? v : 40))/100; return root.__nsfDuck ? Math.min(v,0.12) : v; }
  function libsOf(c){ return (c && Array.isArray(c.audio_libs)) ? c.audio_libs.filter(function(x){ return x && String(x).trim(); }) : []; }

  /* ---------------- השתקה: שבת, חג ואבלות (למסכי בית הכנסת) ---------------- */
  function heb(d){
    var f=new Intl.DateTimeFormat("he-u-ca-hebrew",{day:"numeric",month:"long"}), o={};
    f.formatToParts(d).forEach(function(p){ o[p.type]=p.value; });
    return {d:parseInt(String(o.day).replace(/\D/g,""),10), m:String(o.month||"").trim()};
  }
  function isM(h,name){ return h.m.indexOf(name)===0; }
  function ytDay(h){
    return (isM(h,"תשרי") && [1,2,10,15,22].indexOf(h.d)>-1) ||
           (isM(h,"ניסן") && [15,21].indexOf(h.d)>-1) ||
           ((isM(h,"סיון")||isM(h,"סיוון")) && h.d===6);
  }
  function mourning(h, d){
    var c=CFG||{};
    var mz=c.metzarim_custom||"tammuz17";
    if(mz!=="none"){
      if(mz==="rosh-av"){ if(isM(h,"אב") && h.d<=9) return true; }
      else if((isM(h,"תמוז") && h.d>=17) || (isM(h,"אב") && h.d<=9)) return true;
      if(isM(h,"אב") && h.d===10 && new Date(d.getFullYear(),d.getMonth(),d.getDate()-1).getDay()===6) return true;
    }
    var oc=c.omer_custom||"full";
    if(oc!=="none"){
      if(oc==="full"){   /* 1.6: כל הספירה — מכ״ג בניסן ועד ב׳ בסיוון */
        if(isM(h,"ניסן") && h.d>=23) return true;
        if(isM(h,"אייר")) return true;
        if((isM(h,"סיון")||isM(h,"סיוון")) && h.d<=2) return true;
      }else if(oc==="rc-iyar"){ if(isM(h,"אייר")) return true; if((isM(h,"סיון")||isM(h,"סיוון")) && h.d<=5) return true; }
      else { if(isM(h,"ניסן") && h.d>=16) return true; if(isM(h,"אייר") && h.d<=17) return true; }
    }
    return false;
  }
  function defaultMuted(now){
    try{
      now=now||new Date();
      var hT=heb(now), hN=heb(new Date(now.getFullYear(),now.getMonth(),now.getDate()+1,12));
      if(mourning(hT, now)) return true;
      var dow=now.getDay();
      var todayRest=(dow===6)||ytDay(hT), tomRest=(dow===5)||ytDay(hN);
      if(!todayRest && !tomRest) return false;
      var S=root.SITE, Z=null;
      if(S && root.NatiZmanim && S.lat!=null){
        try{ Z=root.NatiZmanim.getZmanim(now,{lat:+S.lat,lng:+S.lng,elevation:+S.elevation||0,
              candleMinutes:+S.candle_offset||40,timeZone:S.timezone||"Asia/Jerusalem"}); }catch(e){}
      }
      var nm=now.getHours()*60+now.getMinutes();
      var candle=Z&&isFinite(Z.candleLighting)?Z.candleLighting:(Z&&isFinite(Z.shkia)?Z.shkia-40:null);
      var rt=Z&&isFinite(Z.tzeitRT)?Z.tzeitRT:null;
      if(candle==null||rt==null){                    /* בלי זמנים — עדיף שקט */
        if(todayRest) return true;
        return tomRest && now.getHours()>=14;
      }
      if(tomRest && nm>=candle-10) return true;      /* עשר דקות ביטחון לפני הדלקת נרות */
      if(todayRest && nm<rt) return true;
      return false;
    }catch(e){ return false; }
  }

  /* ---------------- רשימת השירים מהדרייב ---------------- */
  function loadList(force){
    if(!GAS || LIST_BUSY) return;
    if(!force && TRACKS.length && Date.now()-LIST_AT < 10*60000) return;
    LIST_BUSY=true;
    fetch(GAS+(GAS.indexOf("?")>-1?"&":"?")+"action=libs",{cache:"no-store"})
      .then(function(r){ return r.json(); })
      .then(function(d){
        LIST_BUSY=false; LIST_AT=Date.now();
        if(!d || !d.ok){ setState("שגיאה בספריות: "+((d&&d.error)||"")); return; }
        LIBS=d.libs||[]; lsSet("nsf_mus_libs",{gas:GAS,libs:LIBS,at:LIST_AT});
        build(); tick();
      })
      .catch(function(){
        LIST_BUSY=false; LIST_AT=Date.now()-8*60000;   /* ננסה שוב בעוד 2 דקות */
        if(!LIBS.length){ var c=lsGet("nsf_mus_libs"); if(c && c.gas===GAS){ LIBS=c.libs||[]; build(); tick(); } }
        if(!TRACKS.length) setState("אין חיבור לספריות המוזיקה");
      });
  }
  function build(){
    var want=libsOf(CFG), seen={}, t=[];
    LIBS.forEach(function(l){
      if(want.indexOf(l.name)<0) return;
      (l.files||[]).forEach(function(f){ if(!seen[f.id]){ seen[f.id]=1; t.push({id:f.id,n:f.n,s:f.s,lib:l.name}); } });
    });
    TRACKS=t;
    var ids=t.map(function(x){ return x.id; });
    var key=want.join("|")+"#"+(CFG&&CFG.audio_shuffle===false?"o":"s");
    var sv=lsGet("nsf_mus_q");
    if(!Q){ Q=(sv && sv.key===key && Array.isArray(sv.order)) ? sv : null; }
    if(!Q || Q.key!==key){
      var ord=makeOrder(ids);
      /* 1.8: גם בלי ערבוב — לא תמיד מהשיר הראשון */
      if(CFG&&CFG.audio_shuffle===false&&ord.length>1){ var r=Math.floor(Math.random()*ord.length); ord=ord.slice(r).concat(ord.slice(0,r)); }
      Q={key:key, order:ord, i:0};
    }
    else{
      /* שירים שנמחקו יוצאים; שירים חדשים נכנסים למקום אקראי בהמשך הסבב */
      var have={}; ids.forEach(function(id){ have[id]=1; });
      var played=Q.order.slice(0,Q.i).filter(function(id){ return have[id]; });
      var rest=Q.order.slice(Q.i).filter(function(id){ return have[id]; });
      var inQ={}; Q.order.forEach(function(id){ inQ[id]=1; });
      ids.forEach(function(id){ if(!inQ[id]){
        if(CFG&&CFG.audio_shuffle===false) rest.push(id);
        else rest.splice(Math.floor(Math.random()*(rest.length+1)),0,id); } });
      Q.order=played.concat(rest); Q.i=played.length;
      if(Q.i>=Q.order.length){ Q.order=makeOrder(ids); Q.i=0; }
    }
    LIST_KEY=key; saveQ();
  }
  function makeOrder(ids){
    var a=ids.slice();
    if(!(CFG&&CFG.audio_shuffle===false)){
      for(var i=a.length-1;i>0;i--){ var j=Math.floor(Math.random()*(i+1)), x=a[i]; a[i]=a[j]; a[j]=x; }
      /* שהשיר האחרון בסבב הקודם לא יפתח את הסבב החדש */
      if(a.length>1 && a[0]===curId){ var y=a[0]; a[0]=a[1]; a[1]=y; }
    }
    return a;
  }
  function saveQ(){ if(Q) lsSet("nsf_mus_q",Q); }
  function trackOf(id){ for(var i=0;i<TRACKS.length;i++) if(TRACKS[i].id===id) return TRACKS[i]; return null; }
  function curQid(){ return Q && Q.order.length ? Q.order[Q.i % Q.order.length] : ""; }
  function advance(){
    if(!Q || !Q.order.length) return;
    Q.i++;
    if(Q.i>=Q.order.length){ Q.order=makeOrder(Q.order); Q.i=0; }
    saveQ();
  }
  function peekNext(){ if(!Q||Q.order.length<2) return ""; var j=Q.i+1; return j<Q.order.length ? Q.order[j] : ""; }

  /* ---------------- טעינת שיר לזיכרון ---------------- */
  function fetchTrack(id){
    if(blobs[id]) return Promise.resolve(blobs[id]);
    if(busy[id]) return busy[id];
    var ctl=root.AbortController?new AbortController():null, to=setTimeout(function(){ try{ ctl&&ctl.abort(); }catch(e){} },120000);
    var p=fetch(GAS+(GAS.indexOf("?")>-1?"&":"?")+"action=file&id="+encodeURIComponent(id),{cache:"no-store",signal:ctl?ctl.signal:undefined})
      .then(function(r){ return r.json(); })
      .then(function(d){
        if(!d || !d.ok || !d.b64){ lastErr=(d&&d.error)||""; throw new Error(d&&d.big?"big":"bad"); }
        return fetch("data:"+(d.mime||"audio/mpeg")+";base64,"+d.b64).then(function(r){ return r.blob(); });
      })
      .then(function(b){
        clearTimeout(to); delete busy[id];
        var u=URL.createObjectURL(b); blobs[id]=u; trim(id); return u;
      })
      .catch(function(e){
        clearTimeout(to); delete busy[id];
        var m=(e&&e.message)||"";
        if(m!=="bad" && m!=="big") lastErr=(m.indexOf("abort")>-1||(e&&e.name)==="AbortError")?"הורדת השיר לקחה יותר מדי זמן":"אין חיבור לסקריפט המוזיקה";
        fail[id]={at:Date.now(), big:m==="big"}; return null;
      });
    busy[id]=p; return p;
  }
  /* בזיכרון: רק השיר שמתנגן והבא בתור */
  function trim(keep){
    var nx=peekNext();
    Object.keys(blobs).forEach(function(k){
      if(k===keep || k===curId || k===nx) return;
      try{ URL.revokeObjectURL(blobs[k]); }catch(e){} delete blobs[k];
    });
  }
  function failed(id){ var f=fail[id]; return !!(f && Date.now()-f.at < (f.big?6*3600000:30*60000)); }

  /* ---------------- 1.1: הזרמה של קובץ ארוך ---------------- */
  function isBig(t){ return !!(t && +t.s > BIG); }
  function canStream(t){
    try{ return !!(t && /\.mp3$/i.test(t.n) && root.MediaSource && MediaSource.isTypeSupported && MediaSource.isTypeSupported("audio/mpeg")); }catch(e){ return false; }
  }
  function b64Bytes(b){ var s=atob(b||""), a=new Uint8Array(s.length); for(var i=0;i<s.length;i++) a[i]=s.charCodeAt(i); return a; }
  function chunk(id, from, tries){
    return fetch(GAS+(GAS.indexOf("?")>-1?"&":"?")+"action=chunk&id="+encodeURIComponent(id)+"&from="+from+"&len="+CH,{cache:"no-store"})
      .then(function(r){ return r.json(); })
      .then(function(d){
        if(!d || !d.ok){ lastErr=(d&&d.error)||"שגיאה בהזרמה"; if(/Unknown action|chunk/i.test(lastErr)) lastErr="יש להדביק את הסקריפט המעודכן (1.1) בגוגל"; throw new Error("chunk"); }
        return b64Bytes(d.b64);
      })
      .catch(function(e){
        if((tries||0) < 2) return new Promise(function(ok){ setTimeout(ok, 4000); }).then(function(){ return chunk(id, from, (tries||0)+1); });
        throw e;
      });
  }
  /* 1.9: מיקום בקבצים ארוכים — נשמר במכשיר */
  function offGet(id){ var o=lsGet("nsf_mus_off")||{}; return +o[id]||0; }
  function offSet(id,v){ var o=lsGet("nsf_mus_off")||{}; if(v>0) o[id]=Math.floor(v); else delete o[id]; lsSet("nsf_mus_off",o); }
  function longMin(){ var m=CFG && +CFG.audio_long_min; return (isFinite(m)&&m>=3)?m:20; }
  function streamBytesAt(S){
    try{ var b=S.sb.buffered; if(!b.length) return S.start; var end=b.end(b.length-1); if(end<=0) return S.start;
      var bps=(S.pos-S.start)/end; return S.start+au.currentTime*bps; }catch(e){ return S.start; }
  }
  var _offAt=0;
  function killStream(){ if(STREAM){ STREAM.dead=true; clearTimeout(STREAM.tm); STREAM=null; } }
  function streamFail(S){
    if(S.dead) return; S.dead=true; clearTimeout(S.tm);
    fail[S.id]={at:Date.now()};
    if(STREAM===S) STREAM=null;
    if(curId===S.id){ ourPause(function(){ au.pause(); }); advance(); curId=""; setTimeout(tick, 1500); }
  }
  function pump(S){
    if(S.dead || S.busy || !S.sb || S.sb.updating) return;
    var a=au, b=null, ahead=0;
    try{ b=S.sb.buffered; if(b.length) ahead=b.end(b.length-1)-a.currentTime; }catch(e){}
    if(S.pos>=S.size){ try{ if(S.ms.readyState==="open") S.ms.endOfStream(); }catch(e){} return; }
    /* מה שכבר נשמע — יוצא מהזיכרון */
    try{ if(b && b.length && a.currentTime-b.start(0) > 60){ S.busy=true; S.sb.remove(b.start(0), a.currentTime-15); return; } }catch(e){ S.busy=false; }
    if(S.pos>0 && ahead>120){ clearTimeout(S.tm); S.tm=setTimeout(function(){ pump(S); }, 10000); return; }
    S.busy=true;
    var src=(S.pos===0 && heads[S.id]) ? Promise.resolve(heads[S.id]) : chunk(S.id, S.pos, 0);
    delete heads[S.id];
    src.then(function(bytes){
      if(S.dead) return;
      if(!bytes.length){ S.pos=S.size; S.busy=false; pump(S); return; }
      try{ S.sb.appendBuffer(bytes); S.pos+=bytes.length; }
      catch(e){
        S.busy=false;
        if(e && e.name==="QuotaExceededError"){           /* הזיכרון מלא — מפנים ומנסים שוב */
          try{ var bb=S.sb.buffered; if(bb.length && a.currentTime-bb.start(0)>5){ S.busy=true; S.sb.remove(bb.start(0), a.currentTime-3); } }catch(x){}
          heads[S.id]=null; S.retry=bytes; clearTimeout(S.tm); S.tm=setTimeout(function(){ pump2(S); }, 5000); return;
        }
        streamFail(S);
      }
    }).catch(function(){ streamFail(S); });
  }
  /* אחרי שהזיכרון התפנה — מוסיפים את החלק שלא נכנס */
  function pump2(S){
    if(S.dead) return;
    if(!S.retry){ pump(S); return; }
    if(S.busy || S.sb.updating){ S.tm=setTimeout(function(){ pump2(S); }, 3000); return; }
    var bytes=S.retry; S.retry=null;
    try{ S.busy=true; S.sb.appendBuffer(bytes); S.pos+=bytes.length; }
    catch(e){ S.busy=false; S.retry=bytes; S.tm=setTimeout(function(){ pump2(S); }, 8000); }
  }
  function playStream(id, t){
    var a=ensureAu(), v=vol();
    killStream(); curId=id;
    try{ sessionStorage.removeItem("nsf_mus_pos"); }catch(e){}
    var S={id:id, pos:0, start:0, size:+t.s||0, dead:false, busy:false};
    /* 1.9: ממשיכים מהמקום שבו הקובץ נעצר בפעם הקודמת */
    var off=offGet(id);
    if(off>0 && S.size && off < S.size-2*1048576){ S.pos=off; S.start=off; } else if(off) offSet(id,0);
    S.ms=new MediaSource(); STREAM=S;
    S.ms.addEventListener("sourceopen",function(){
      if(S.dead) return;
      try{ S.sb=S.ms.addSourceBuffer("audio/mpeg"); }catch(e){ lastErr="המכשיר לא תומך בהזרמה"; streamFail(S); return; }
      S.sb.addEventListener("updateend",function(){ S.busy=false; if(S.retry) pump2(S); else pump(S); });
      S.sb.addEventListener("error",function(){ streamFail(S); });
      pump(S);
    },{once:true});
    a.src=URL.createObjectURL(S.ms);
    fadeIn(v);
    setState("טוען (קובץ ארוך): "+nice(t.n)+"...");
    a.play().then(function(){ setState("מנגן · "+t.lib+" · "+nice(t.n)); hist(); })
      .catch(function(){
        if(S.dead) return;
        setState("הניגון נחסם — ממתין למגע במסך");
        var go=function(){ if(au) au.play().catch(function(){}); };
        document.addEventListener("click",go,{once:true}); document.addEventListener("touchstart",go,{once:true});
      });
    prefetchNext();
  }
  /* השיר הבא: קובץ רגיל — נטען כולו; קובץ ארוך — רק החלק הראשון */
  function prefetchNext(){
    var nx=peekNext(); if(!nx || failed(nx)) return;
    var t=trackOf(nx);
    setTimeout(function(){
      if(peekNext()!==nx) return;
      if(isBig(t)){ if(canStream(t) && !heads[nx]) chunk(nx,0,0).then(function(b){ Object.keys(heads).forEach(function(k){ delete heads[k]; }); heads[nx]=b; }).catch(function(){}); }
      else fetchTrack(nx);
    }, 20000);
  }

  /* ---------------- הנגן ---------------- */
  function ensureAu(){
    if(au) return au;
    au=document.createElement("audio"); au.preload="auto"; au.style.display="none";
    au.setAttribute("data-nsf","music");
    au.onended=function(){ if(STREAM&&curId) offSet(curId,0); killStream(); advance(); curId=""; tick(); };
    /* 1.2: המכשיר עצר את הנגינה בלי שביקשנו — ממשיכים מיד */
    au.addEventListener("pause",function(){
      if(ours || !curId || au.ended) return;
      pauses++; lastPause=Date.now();
      /* 1.3: מה קרה ברגע העצירה — לאבחון (מוצג בחיווי ליד ⟳) */
      var c=[];
      try{ var vs=document.querySelectorAll("video"); for(var i=0;i<vs.length;i++) if(!vs[i].paused){ c.push("וידאו"); break; } }catch(e){}
      try{ if(document.hidden) c.push("מוסתר"); }catch(e){}
      try{ if(au.readyState<3) c.push("טעינה"); }catch(e){}
      cause=c.join("+")||"לא ידוע";
      if(others()){ cause="חלון נוסף"; stop("מתנגן בחלון אחר של המכשיר"); return; }
      /* עצירות רצופות — מאטים את ההמשך במקום להילחם במכשיר */
      var now=Date.now(); recent=recent.filter(function(t){ return now-t<60000; }); recent.push(now);
      var wait = recent.length>6 ? 20000 : (recent.length>3 ? 4000 : 800);
      clearTimeout(resumeT);
      resumeT=setTimeout(function(){
        if(!au || !curId || !au.paused || ours) return;
        au.play().catch(function(){ setState("המכשיר עצר את הנגינה וחוסם המשך"); });
      }, wait);
    });
    au.addEventListener("playing",function(){ var t=trackOf(curId); if(t) setState("מנגן · "+t.lib+" · "+nice(t.n)); hist(); });
    au.addEventListener("waiting",function(){ if(curId) setState("ממתין לנתונים..."); });
    au.onerror=function(){
      if(!curId) return;                                   /* ניקוי מכוון של הנגן — לא שגיאה */
      lastErr="הקובץ לא מתנגן במכשיר (פגום או בפורמט לא נתמך)";
      fail[curId]={at:Date.now()}; try{ URL.revokeObjectURL(blobs[curId]); }catch(e){} delete blobs[curId];
      killStream(); advance(); curId=""; setTimeout(tick, 1500); };
    au.ontimeupdate=function(){
      if(au && curId && !STREAM && Math.floor(au.currentTime)%5===0) savePos();
      /* 1.9: קובץ ארוך — שומרים מיקום כל 15 שניות, ואחרי 20 דקות עוברים לשיר הבא */
      if(au && curId && STREAM && STREAM.id===curId){
        var S=STREAM, now=Date.now();
        if(now-_offAt>15000){ _offAt=now; offSet(curId, streamBytesAt(S)); }
        if(au.currentTime > longMin()*60){
          var id=curId; offSet(id, streamBytesAt(S));
          ourPause(function(){ au.pause(); });
          killStream(); advance(); curId=""; setState("עובר לשיר הבא (קובץ ארוך — ימשיך בפעם הבאה)");
          setTimeout(tick, 600);
        }
      }
    };
    document.body.appendChild(au);
    return au;
  }
  function stop(why){
    killStream(); curId=""; if(why!=="מתנגן בחלון אחר של המכשיר") releaseLock();
    if(au){ ourPause(function(){ au.pause(); }); try{ au.removeAttribute("src"); au.load(); }catch(e){} }
    curId=""; setState(why||"כבוי");
  }
  function savePos(){ try{ if(au && curId && !STREAM && !au.paused) sessionStorage.setItem("nsf_mus_pos", JSON.stringify({id:curId, t:au.currentTime})); }catch(e){} }
  function fadeIn(v){
    if(!au) return; var a=au, s=0; a.volume=0; fading=true;
    var iv=setInterval(function(){ s++; try{ a.volume=Math.min(v, v*s/15); }catch(e){} if(s>=15){ clearInterval(iv); fading=false; } },100);
  }
  function play(id, url){
    var a=ensureAu(), v=vol(), pos=null;
    killStream(); curId=id;
    try{ pos=JSON.parse(sessionStorage.getItem("nsf_mus_pos")||"null"); sessionStorage.removeItem("nsf_mus_pos"); }catch(e){}
    a.src=url;
    if(pos && pos.id===id && pos.t>2){
      a.addEventListener("loadedmetadata",function(){ try{ if(pos.t < a.duration-2) a.currentTime=pos.t; }catch(e){} },{once:true});
    }
    fadeIn(v);
    var t=trackOf(id);
    a.play().then(function(){ setState("מנגן · "+(t?t.lib+" · "+nice(t.n):"")); hist(); })
      .catch(function(){
        setState("הניגון נחסם — ממתין למגע במסך");
        var go=function(){ if(au) au.play().catch(function(){}); };
        document.addEventListener("click",go,{once:true}); document.addEventListener("touchstart",go,{once:true});
      });
    prefetchNext();
  }
  function nice(n){ return String(n||"").replace(/\.[a-z0-9]+$/i,"").replace(/[_]+/g," "); }

  var loading=false;
  function tick(){
    if(!CFG) return;
    var on=!!CFG.audio_enabled && libsOf(CFG).length && GAS;
    if(!on){ stop(!CFG.audio_enabled?"כבוי בהגדרות":(!GAS?"לא הוגדר סקריפט מוזיקה":"לא נבחרה ספריה")); return; }
    var m=OPT.muted ? !!OPT.muted(new Date()) : defaultMuted(new Date());
    if(m){ stop("מושתק — שבת, חג או ימי אבלות"); return; }
    loadList(false);
    if(!TRACKS.length){ if(!LIST_BUSY && LIBS.length) setState("הספריות שנבחרו ריקות"); else if(!state) setState("טוען ספריות..."); return; }
    if(!haveLock()){
      var o=otherInfo();
      var msg = !o ? "מתנגן בחלון אחר של המכשיר" : (o.p ? "מנגן · "+o.lib+" · "+o.n+" (חלון 2)" : "החלון השני מנסה לנגן...");
      if(au && curId) stop("מתנגן בחלון אחר של המכשיר");
      setState(msg); setTimeout(tick, 5000); return;
    }
    if(LIST_KEY!==libsOf(CFG).join("|")+"#"+(CFG.audio_shuffle===false?"o":"s")) build();
    if(au && curId && !au.paused){                    /* מתנגן — רק עוצמה */
      var v=vol(); if(!fading && Math.abs(au.volume-v)>0.01) au.volume=v;
      return;
    }
    if(au && curId && au.paused && au.getAttribute("src")){
      au.play().catch(function(){ setState("הניגון נחסם — ממתין למגע במסך"); }); return; }
    if(loading || Date.now()<nextTry) return;
    /* מחפשים את השיר הבא שאפשר לנגן */
    var tries=0;
    while(tries<Q.order.length && failed(curQid())){ advance(); tries++; }
    if(tries>=Q.order.length && Q.order.length){ setState("לא ניתן לטעון אף שיר"+(lastErr?" — "+lastErr:"")+" · בודק שוב בעוד דקה"); nextTry=Date.now()+60000; return; }
    var id=curQid(); if(!id) return;
    var t=trackOf(id);
    if(isBig(t)){
      if(canStream(t)){ playStream(id,t); return; }
      lastErr=/\.mp3$/i.test(t.n)?"המכשיר לא תומך בהזרמה של קובץ ארוך":"קובץ ארוך שאינו mp3 — יש להמיר ל-mp3 או לחלק";
      fail[id]={at:Date.now(), big:true}; advance(); setTimeout(tick, 300); return;
    }
    loading=true;
    setState("טוען: "+(t?nice(t.n):"")+"...");
    fetchTrack(id).then(function(u){
      loading=false;
      if(!CFG || !CFG.audio_enabled) return;
      if(!u){ advance(); setTimeout(tick, 500); return; }
      if(curQid()!==id){ tick(); return; }
      play(id,u);
    });
  }

  /* מסך הבניין: נקרא בכל פעם שההגדרות נטענות */
  function apply(cfg, opt){
    CFG=cfg||{}; OPT=opt||OPT||{};
    var g=String(CFG.audio_gas||"").trim();
    if(g!==GAS){ GAS=g; LIBS=[]; TRACKS=[]; LIST_AT=0; var c=lsGet("nsf_mus_libs"); if(c&&c.gas===GAS){ LIBS=c.libs||[]; build(); } }
    tick();
  }
  function active(cfg){ cfg=cfg||CFG; return !!(cfg && cfg.audio_enabled && libsOf(cfg).length); }

  /* מסכי בית הכנסת: טוענים את הגדרות המסך כל דקה */
  function auto(o){
    if(!o || !o.id || !o.sb || !o.sk) return;
    function load(){
      fetch(o.sb+"/rest/v1/screens?screen_id=eq."+encodeURIComponent(o.id)+"&select=display_config",
            {headers:{apikey:o.sk, Authorization:"Bearer "+o.sk}, cache:"no-store"})
        .then(function(r){ return r.json(); })
        .then(function(r){
          var dc=r&&r[0]&&r[0].display_config; if(typeof dc==="string"){ try{ dc=JSON.parse(dc); }catch(e){ dc=null; } }
          apply(dc||{}, {});
        }).catch(function(){});
    }
    load(); setInterval(load, 60000);
    /* זמני השבת מחושבים לפי נתוני בית הכנסת, שנטענים אחרי ההגדרות */
    [4000,9000].forEach(function(ms){ setTimeout(function(){ try{ tick(); }catch(e){} }, ms); });
  }

  setInterval(function(){ try{ tick(); }catch(e){} }, 20000);
  root.addEventListener("pagehide", function(){ savePos(); try{ if(STREAM&&curId&&STREAM.id===curId) offSet(curId, streamBytesAt(STREAM)); }catch(e){} releaseLock(); });
  root.addEventListener("beforeunload", savePos);

  root.NatiMusic={apply:apply, auto:auto, active:active, stop:stop,
    playing:function(){ if(au && curId && !au.paused) return true; var o=otherInfo(); return !!(o && o.p && CFG && CFG.audio_enabled); },
    /* 1.7: ⟳ מוצג רק כשיש עצירות חוזרות עכשיו (3+ בעשר הדקות האחרונות) — לא היסטוריה */
    diag:function(){ var n10=recent.filter(function(t){ return Date.now()-t<600000; }).length;
      return {pauses:(n10>=3?n10+" · "+cause:0), n:pauses, cause:cause, lastPause:lastPause, track:curId, paused:au?au.paused:null, t:au?Math.round(au.currentTime):0}; },
    state:function(){ return state; },
    /* 1.7: החיווי פשוט — "מוזיקה · קלאסי", גם כשהמוזיקה יוצאת מהחלון השני של הנגן */
    now:function(){ var t=trackOf(curId); if(t) return {lib:t.lib,name:nice(t.n)}; var o=otherInfo(); return (o&&o.p)?{lib:o.lib,name:o.n}:null; },
    count:function(){ return TRACKS.length; },
    error:function(){ return lastErr; },
    _muted:defaultMuted, history:function(){ return lsGet("nsf_mus_hist")||[]; }, VERSION:"1.10"};
})(window);
