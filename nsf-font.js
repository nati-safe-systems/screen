/* בס"ד
   =====================================================================
   NatiFont v2.2 · 02.12.26 — גופני היוקרה של נתי SAFE לכל המסכים
   (בית כנסת, בניינים, כניסה, קפה, מקווה, פרנסים)
   display_config.font = {disp:"bona|notoserif|suez", body:"notoserif|bona", rashi:true,
                          num:"playfair|bodoni|cormorant|dmserif|fraunces|cinzel"}
   2.1: "num" — גופן נפרד למספרים בלבד (ספרות ונקודתיים), האותיות לא משתנות
   "כותרות" מחליף את Frank Ruhl Libre (כותרות, שעון, זמנים)
   "טקסט"   מחליף את Heebo / Assistant (טקסט רגיל)
   הגופנים מאוחסנים באתר עצמו בתיקייה fonts/
   ===================================================================== */
(function(){
  var FF='@font-face{font-family:"NSF Bona";src:url("fonts/nsf-bonanova-400.woff") format("woff");font-weight:100 550;font-display:swap}'+
    '@font-face{font-family:"NSF Bona";src:url("fonts/nsf-bonanova-700.woff") format("woff");font-weight:551 900;font-display:swap}'+
    '@font-face{font-family:"NSF Noto Serif";src:url("fonts/nsf-notoserif.woff") format("woff");font-weight:100 900;font-display:swap}'+
    '@font-face{font-family:"NSF Suez";src:url("fonts/nsf-suez.woff") format("woff");font-weight:100 900;font-display:swap}'+
    '@font-face{font-family:"NSF Rashi";src:url("fonts/nsf-rashi.woff") format("woff");font-weight:100 900;font-display:swap}'+
    'body.nf-nosynth, body.nf-nosynth *{font-synthesis:none}'+
    'body.nf-on *{font-variant-numeric:lining-nums}'+
    'body.nf-rashi #hc .ann .b, body.nf-rashi #rl .ann .b, body.nf-rashi .luach .lt{font-family:"NSF Rashi",serif !important;font-weight:500 !important}';
  function inject(){
    if(document.getElementById("nsf-font-faces")) return;
    var st=document.createElement("style"); st.id="nsf-font-faces"; st.__nfSkip=1; st.textContent=FF;
    (document.head||document.documentElement).appendChild(st);
  }
  inject();
  var FAM={bona:'"NSF Bona"',notoserif:'"NSF Noto Serif"',suez:'"NSF Suez"'};
  var NUMS={playfair:1,bodoni:1,cormorant:1,dmserif:1,fraunces:1,cinzel:1};
  var NF={key:"",disp:"",body:"",num:""};
  function numFace(k){
    var st=document.getElementById("nsf-num-face");
    if(!st){ st=document.createElement("style"); st.id="nsf-num-face"; st.__nfSkip=1; (document.head||document.documentElement).appendChild(st); }
    st.textContent=k?'@font-face{font-family:"NSF Num";src:url("fonts/nsf-num-'+k+'.woff?v=2") format("woff");unicode-range:U+0030-003A;font-weight:100 900;font-display:swap}':"";
  }
  function rw(st){
    if(!st || st.tagName!=="STYLE" || st.__nfSkip) return;
    var cur=st.textContent;
    if(st.__nfOut===cur && st.__nfKey===NF.key) return;
    if(st.__nfOut!==cur) st.__nfOrig=cur;           /* האפליקציה כתבה CSS חדש */
    var css=st.__nfOrig;
    var dsp=(NF.num?'"NSF Num",':'')+(NF.disp?NF.disp+',':'');
    if(dsp) css=css.replace(/(["'])Frank Ruhl Libre\1/g,dsp+'"Frank Ruhl Libre"');
    if(NF.num) css=css.replace(/--f-num:\s*/g,'--f-num:"NSF Num",');   /* ספרות בשעונים ובזמנים */
    if(NF.body) css=css
      .replace(/(font-family:\s*)(["']?)(Heebo|Assistant)\2/g,'$1'+NF.body+',$2$3$2')
      .replace(/(--f-body:\s*)(["']?)Heebo\2/g,'$1'+NF.body+',"Heebo"');
    st.__nfKey=NF.key;
    if(css!==cur){ st.textContent=css; }
    st.__nfOut=st.textContent;
  }
  function all(){ [].forEach.call(document.querySelectorAll("style"),rw); }
  var obs=null;
  function apply(cfg){
    cfg=cfg||{}; inject();
    if(!document.body){ document.addEventListener("DOMContentLoaded",function(){ apply(cfg); }); return; }
    var d=FAM[cfg.disp]||"", b=FAM[cfg.body]||"", n=NUMS[cfg.num]?cfg.num:"";
    var key=d+"|"+b+"|"+n;
    document.body.classList.toggle("nf-rashi",!!cfg.rashi);
    document.body.classList.toggle("nf-nosynth",cfg.disp==="suez");
    document.body.classList.toggle("nf-on",!!(d||b||n));
    if(key===NF.key) return;
    NF={key:key,disp:d,body:b,num:n}; numFace(n);
    all();
    if(!obs && window.MutationObserver){
      obs=new MutationObserver(function(){ all(); });
      obs.observe(document.head,{childList:true,subtree:true,characterData:true});
      obs.observe(document.body,{childList:true});
    }
  }
  window.NatiFont={apply:apply,VERSION:"2.1"};
})();
