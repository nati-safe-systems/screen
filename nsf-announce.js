/* בס"ד
   נתי SAFE · nsf-announce.js · v1.0 · 07.12.26
   הכרזות קוליות מהמסך — "בעוד עשר דקות, סוף זמן קריאת שמע".
   - קול ממוחשב של המכשיר (Web Speech), עדיפות לקול גברי בעברית.
   - צליל פתיחה עדין, והמוזיקה מונמכת בזמן ההכרזה.
   - בשבת ובחג — שקט (המסך שולח muted).
   - מצב בדיקה (display_config.ann_test או ?anntest=1): המסך מציג אילו קולות יש במכשיר
     ומשמיע כל קול בתורו עם מספר — בוחרים את המספר באדמין ("קול").

   הגדרות ב-display_config:
     ann_on      הכרזות פעילות
     ann_keys    ["szM","szG","tfG","chatzot","shkia","candle","tz"]
     ann_before  כמה דקות לפני (ברירת מחדל 10)
     ann_vol     עוצמת ההכרזה 0–100 (ברירת מחדל 90)
     ann_voice   מספר הקול מהבדיקה, או חלק משמו (ריק = גבר אוטומטי)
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

  function announce(text){
    if(BUSY) return; BUSY=true; duck(true);
    chime(function(){ speak(text, pick(), function(){ setTimeout(function(){ duck(false); BUSY=false; }, 500); }); });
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
        announce("בעוד "+(MIN[before]||before+" דקות")+", "+(NAMES[it.key]||it.key));
      }
    });
  }

  /* ---------- מצב בדיקה: אילו קולות יש, וכל קול משמיע את עצמו ---------- */
  function test(){
    if(TEST) return;
    var box=document.createElement("div");
    box.id="nsf-anntest";
    box.style.cssText="position:fixed;inset:6vh 8vw;z-index:99999;background:rgba(10,8,8,.92);color:#fff;border:3px solid #E8C77A;border-radius:24px;padding:3vh 3vw;font:600 2vw/1.45 Heebo,Arial,sans-serif;direction:rtl;overflow:hidden";
    document.body.appendChild(box);
    TEST={i:0};
    function draw(cur){
      var all=voices(), hv=heVoices();
      var h='<div style="font-size:2.6vw;color:#E8C77A;font-weight:800">🔊 בדיקת קולות להכרזות</div>';
      h+='<div>דיבור ממוחשב במכשיר: '+(HAS?'✅ נתמך':'❌ לא נתמך')+' · קולות בעברית: <b>'+hv.length+'</b> (מתוך '+all.length+')</div>';
      if(!HAS || !hv.length) h+='<div style="margin-top:2vh;color:#ffb3b3">'+(HAS?'אין במכשיר קול בעברית. מנסה להשמיע בקול ברירת המחדל.':'המכשיר לא תומך בדיבור ממוחשב — נצטרך הקלטות מוכנות.')+'</div>';
      h+='<div style="margin-top:2vh;font-size:1.7vw">'+hv.map(function(v,i){ return '<div style="'+(cur===i?'color:#7CFFB2;font-weight:800':'opacity:.75')+'">'+(i+1)+'. '+(v.name||"")+' · '+(v.lang||"")+(isMale(v)?' · 👨':'')+'</div>'; }).join("")+'</div>';
      if(cur!=null && cur>=0) h+='<div style="position:absolute;left:3vw;bottom:3vh;font-size:9vw;font-weight:900;color:#E8C77A">'+(cur+1)+'</div>';
      h+='<div style="position:absolute;right:3vw;bottom:3vh;font-size:1.4vw;opacity:.7">רשום את מספר הקול שאהבת · באדמין: הכרזות ← קול</div>';
      box.innerHTML=h;
    }
    function next(){
      var hv=heVoices();
      if(!hv.length){ draw(-1); speak("בדיקה. בעוד עשר דקות, סוף זמן קריאת שמע.", null, function(){ setTimeout(next, 8000); }); return; }
      var i=TEST.i % hv.length; TEST.i++; draw(i);
      duck(true);
      chime(function(){ speak("קול מספר "+(i+1)+". בעוד עשר דקות, סוף זמן קריאת שמע.", hv[i], function(){ duck(false); setTimeout(next, 4000); }); });
    }
    draw(null);
    if(HAS && root.speechSynthesis.onvoiceschanged!==undefined) root.speechSynthesis.onvoiceschanged=function(){ draw(null); };
    setTimeout(next, 2500);
  }
  function stopTest(){ TEST=null; var b=document.getElementById("nsf-anntest"); if(b) b.remove(); try{ root.speechSynthesis.cancel(); }catch(e){} duck(false); }

  function setConfig(dc){
    CFG=dc||{};
    var want = !!CFG.ann_test || /[?&]anntest=1/.test(location.search);
    if(want && !TEST) test(); else if(!want && TEST) stopTest();
  }
  if(HAS){ try{ root.speechSynthesis.getVoices(); }catch(e){} }

  root.NatiAnnounce={ setConfig:setConfig, tick:tick, announce:announce, test:test, voices:heVoices, VERSION:"1.0" };
})(window);
