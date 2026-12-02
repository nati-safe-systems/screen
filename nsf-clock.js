/* בס"ד
   =====================================================================
   NatiAnalog v1.0 · 02.12.26 — שעון מחוגים יוקרתי למסכי נתי SAFE
   4 עיצובים, בלי מספרים — קווים ומחוגים בלבד:
     royal    · זהב מלכותי   — חוגה שמפניה עם קרני שמש, מחוגי דופין מוזהבים
     skeleton · שלד מכני     — גלגלי שיניים מסתובבים וגלגל איזון שמתנדנד
     breguet  · קלאסי אמייל — חוגה לבנה עם חריטה, מחוגים כחולים בסגנון ברגה
     night    · לילה ירוק    — חוגה ירוקה עמוקה, אינדקסים מוזהבים זוהרים
   מחוג השניות "נוסע" כמו שעון מכני אוטומטי: 8 פעימות בשנייה (28,800 לשעה).
   שימוש: NatiAnalog.mount(element, "royal")
   ===================================================================== */
(function(){
  var NS="http://www.w3.org/2000/svg", uid=0;
  var FACES={royal:"זהב מלכותי",skeleton:"שלד מכני",breguet:"קלאסי אמייל",night:"לילה ירוק"};
  function P(a,r,cx,cy){ a=(a-90)*Math.PI/180; return [(cx||100)+r*Math.cos(a),(cy||100)+r*Math.sin(a)]; }
  function f(n){ return Math.round(n*100)/100; }
  function ticks(r1,r2,n,skip,attr){ var s=""; for(var i=0;i<n;i++){ if(skip && i%skip===0) continue; var a=P(i*360/n,r1),b=P(i*360/n,r2);
    s+='<line x1="'+f(a[0])+'" y1="'+f(a[1])+'" x2="'+f(b[0])+'" y2="'+f(b[1])+'" '+attr+'/>'; } return s; }
  function sun(n,r,attr){ var s=""; for(var i=0;i<n;i++){ var b=P(i*360/n,r); s+='<line x1="100" y1="100" x2="'+f(b[0])+'" y2="'+f(b[1])+'" '+attr+'/>'; } return s; }
  function batons(r1,r2,w,fill,stroke,dbl){ var s="";
    for(var i=0;i<12;i++){ var a=i*30;
      if(i===0 && dbl){ [-2.4,2.4].forEach(function(d){ s+='<rect x="'+f(100-w/2)+'" y="'+f(100-r1)+'" width="'+w+'" height="'+f(r1-r2)+'" rx="'+f(w/3)+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width=".5" transform="rotate('+(a+d)+' 100 100)"/>'; }); continue; }
      s+='<rect x="'+f(100-w/2)+'" y="'+f(100-r1)+'" width="'+w+'" height="'+f(r1-r2)+'" rx="'+f(w/3)+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width=".5" transform="rotate('+a+' 100 100)"/>'; }
    return s; }
  function gear(cx,cy,r,teeth,depth){ var s="", n=teeth*2;
    for(var i=0;i<=n;i++){ var a=i*360/n, rr=(i%2?r:r-depth), a1=a-90/teeth*0.55, a2=a+90/teeth*0.55;
      var p1=P(a1,rr,cx,cy), p2=P(a2,rr,cx,cy); s+=(i?"L":"M")+f(p1[0])+" "+f(p1[1])+"L"+f(p2[0])+" "+f(p2[1]); }
    return s+"Z"; }
  function spokes(cx,cy,r,n){ var s=""; for(var i=0;i<n;i++){ var a=i*360/n; var o=P(a,r,cx,cy); s+="M"+cx+" "+cy+"L"+f(o[0])+" "+f(o[1]); } return s; }

  function build(face){
    var id="na"+(++uid), d="", g="", h="", m="", sc="", extra="";
    if(face==="skeleton"){
      d='<radialGradient id="'+id+'bg" cx="50%" cy="45%" r="60%"><stop offset="0" stop-color="#2a2a2e"/><stop offset="1" stop-color="#0b0b0d"/></radialGradient>'+
        '<linearGradient id="'+id+'br" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6dc8e"/><stop offset=".5" stop-color="#b8892f"/><stop offset="1" stop-color="#7a5513"/></linearGradient>'+
        '<linearGradient id="'+id+'st" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f6f8"/><stop offset=".5" stop-color="#9aa3ad"/><stop offset="1" stop-color="#e6e9ec"/></linearGradient>';
      var G=[[100,100,30,20,'g1',1],[136,74,20,14,'g2',-1.43],[70,136,22,15,'g3',-1.33],[128,132,15,11,'g4',1.9],[66,72,17,12,'g5',-1.66]];
      G.forEach(function(q){ g+='<g data-g="'+q[5]+'" data-cx="'+q[0]+'" data-cy="'+q[1]+'"><path d="'+gear(q[0],q[1],q[2],q[3],3.2)+'" fill="url(#'+id+'br)" stroke="#5a3d0c" stroke-width=".5"/>'+
        '<circle cx="'+q[0]+'" cy="'+q[1]+'" r="'+f(q[2]*.68)+'" fill="#121214"/><path d="'+spokes(q[0],q[1],q[2]*.7,5)+'" stroke="url(#'+id+'br)" stroke-width="2.6"/>'+
        '<circle cx="'+q[0]+'" cy="'+q[1]+'" r="3" fill="#8c1c2c" stroke="#e8c76a" stroke-width=".8"/></g>'; });
      /* גלגל איזון + קפיץ שיער */
      var hs="M140 140"; for(var k=0;k<=60;k++){ var rr=2+k*.16, a=k*24; var p=P(a,rr,140,140); hs+="L"+f(p[0])+" "+f(p[1]); }
      g+='<g data-bal="1"><circle cx="140" cy="140" r="15" fill="none" stroke="url(#'+id+'br)" stroke-width="2.6"/><path d="'+spokes(140,140,15,3)+'" stroke="url(#'+id+'br)" stroke-width="1.6"/>'+
        [0,90,180,270].map(function(a){ var p=P(a,15,140,140); return '<circle cx="'+f(p[0])+'" cy="'+f(p[1])+'" r="1.6" fill="#e8c76a"/>'; }).join("")+'</g>'+
        '<path d="'+hs+'" fill="none" stroke="#c9ced4" stroke-width=".45"/><circle cx="140" cy="140" r="2.2" fill="#8c1c2c"/>';
      extra='<circle cx="100" cy="100" r="94" fill="url(#'+id+'bg)"/>'+g+
        '<circle cx="100" cy="100" r="86" fill="none" stroke="url(#'+id+'st)" stroke-width="9" opacity=".92"/>'+
        '<circle cx="100" cy="100" r="81" fill="none" stroke="#0b0b0d" stroke-width=".8"/>'+
        ticks(90,84,60,5,'stroke="#20242a" stroke-width=".7"')+ticks(90,79,12,0,'stroke="#0b0b0d" stroke-width="2.4" stroke-linecap="round"')+
        ticks(89.4,80,12,0,'stroke="#e8c76a" stroke-width="1.2" stroke-linecap="round"');
      h='<path d="M100 110 L95.4 100 L100 50 L104.6 100 Z" fill="url(#'+id+'st)" stroke="#0b0b0d" stroke-width=".8" stroke-linejoin="round"/><path d="M100 98 L100 60" stroke="#f1d27a" stroke-width="2.2" stroke-linecap="round"/>';
      m='<path d="M100 112 L96.6 100 L100 22 L103.4 100 Z" fill="url(#'+id+'st)" stroke="#0b0b0d" stroke-width=".8" stroke-linejoin="round"/><path d="M100 98 L100 32" stroke="#f1d27a" stroke-width="1.7" stroke-linecap="round"/>';
      sc='<path d="M100 122 L100 16" stroke="#c8102e" stroke-width="1.1" stroke-linecap="round"/><circle cx="100" cy="117" r="3.4" fill="none" stroke="#c8102e" stroke-width="1.2"/><circle cx="100" cy="100" r="3.4" fill="#c8102e" stroke="#f4f6f8" stroke-width=".8"/>';
    }
    else if(face==="breguet"){
      d='<radialGradient id="'+id+'bg" cx="45%" cy="38%" r="70%"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#ece6d8"/></radialGradient>'+
        '<pattern id="'+id+'gl" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0H5M0 0V5" stroke="#c8bfae" stroke-width=".35"/></pattern>'+
        '<linearGradient id="'+id+'bz" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3c4"/><stop offset=".45" stop-color="#c9a24c"/><stop offset=".55" stop-color="#a07a28"/><stop offset="1" stop-color="#f0d68a"/></linearGradient>';
      extra='<circle cx="100" cy="100" r="96" fill="url(#'+id+'bz)"/><circle cx="100" cy="100" r="89" fill="url(#'+id+'bg)"/>'+
        '<circle cx="100" cy="100" r="66" fill="url(#'+id+'gl)" opacity=".85"/><circle cx="100" cy="100" r="66" fill="none" stroke="#b9ae98" stroke-width=".6"/>'+
        '<circle cx="100" cy="100" r="84" fill="none" stroke="#2a2a35" stroke-width=".6"/><circle cx="100" cy="100" r="78" fill="none" stroke="#2a2a35" stroke-width=".6"/>'+
        ticks(84,78,60,5,'stroke="#2a2a35" stroke-width=".55"')+
        [0,1,2,3,4,5,6,7,8,9,10,11].map(function(i){ var c=P(i*30,72); var s=i%3===0?4.2:2.6;
          return '<rect x="'+f(c[0]-s/2)+'" y="'+f(c[1]-s/2)+'" width="'+s+'" height="'+s+'" fill="#1d2f6f" transform="rotate(45 '+f(c[0])+' '+f(c[1])+')"/>'; }).join("")+
        ticks(84,78,12,0,'stroke="#1d2f6f" stroke-width="1.6"');
      var blue='fill="#1c3a8c" stroke="#0e1f55" stroke-width=".4"';
      h='<path d="M99.2 112 L99 66 L100 60 L101 66 L100.8 112 Z" '+blue+'/><circle cx="100" cy="58" r="5.2" fill="none" stroke="#1c3a8c" stroke-width="2"/><path d="M100 53 L98.6 49 L100 42 L101.4 49 Z" '+blue+'/>';
      m='<path d="M99.3 114 L99.1 32 L100 28 L100.9 32 L100.7 114 Z" '+blue+'/><circle cx="100" cy="26" r="4" fill="none" stroke="#1c3a8c" stroke-width="1.6"/><path d="M100 22 L98.9 18 L100 13 L101.1 18 Z" '+blue+'/>';
      sc='<path d="M100 124 L100 14" stroke="#1c3a8c" stroke-width=".8" stroke-linecap="round"/><circle cx="100" cy="100" r="3" fill="#1c3a8c"/><circle cx="100" cy="100" r="1.1" fill="#d9c37a"/>';
    }
    else if(face==="night"){
      d='<radialGradient id="'+id+'bg" cx="50%" cy="40%" r="65%"><stop offset="0" stop-color="#1f5a48"/><stop offset=".7" stop-color="#0d2f26"/><stop offset="1" stop-color="#061812"/></radialGradient>'+
        '<linearGradient id="'+id+'au" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff1b8"/><stop offset=".5" stop-color="#d4a640"/><stop offset="1" stop-color="#8f6a1c"/></linearGradient>';
      extra='<circle cx="100" cy="100" r="96" fill="url(#'+id+'au)"/><circle cx="100" cy="100" r="91" fill="#0a0a0a"/><circle cx="100" cy="100" r="89" fill="url(#'+id+'bg)"/>'+
        sun(180,89,'stroke="#9fe0c4" stroke-width=".22" opacity=".16"')+
        ticks(86,82,60,5,'stroke="#d8e9df" stroke-width=".6" opacity=".8"')+
        batons(84,68,4.6,'url(#'+id+'au)','#5c4210',true)+
        [0,1,2,3,4,5,6,7,8,9,10,11].map(function(i){ return '<rect x="99.1" y="'+(i===0?18:18)+'" width="1.8" height="11" rx=".9" fill="#f4ecc8" transform="rotate('+(i*30)+' 100 100)"'+(i===0?' opacity="0"':'')+'/>'; }).join("");
      h='<path d="M96 104 L96.6 58 L100 50 L103.4 58 L104 104 Z" fill="url(#'+id+'au)" stroke="#5c4210" stroke-width=".5"/><path d="M98.3 96 L98.6 60 L100 56 L101.4 60 L101.7 96 Z" fill="#f4ecc8"/>';
      m='<path d="M97.2 106 L97.7 26 L100 18 L102.3 26 L102.8 106 Z" fill="url(#'+id+'au)" stroke="#5c4210" stroke-width=".5"/><path d="M98.9 96 L99.1 28 L100 24 L100.9 28 L101.1 96 Z" fill="#f4ecc8"/>';
      sc='<path d="M100 126 L100 14" stroke="#f4ecc8" stroke-width=".9"/><path d="M100 30 L100 14" stroke="#ff6a2b" stroke-width="1.4"/><rect x="98.3" y="112" width="3.4" height="12" rx="1.2" fill="#f4ecc8"/><circle cx="100" cy="100" r="3.4" fill="url(#'+id+'au)" stroke="#5c4210" stroke-width=".5"/>';
    }
    else { /* royal */
      d='<radialGradient id="'+id+'bg" cx="50%" cy="42%" r="62%"><stop offset="0" stop-color="#fbf0d2"/><stop offset=".65" stop-color="#e8cf96"/><stop offset="1" stop-color="#c9a35c"/></radialGradient>'+
        '<linearGradient id="'+id+'au" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff4c9"/><stop offset=".35" stop-color="#e3b54f"/><stop offset=".6" stop-color="#9c7020"/><stop offset="1" stop-color="#f3d27c"/></linearGradient>'+
        '<linearGradient id="'+id+'bz" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#7a5513"/><stop offset=".3" stop-color="#e9c46a"/><stop offset=".5" stop-color="#fff2c2"/><stop offset=".7" stop-color="#c79a3a"/><stop offset="1" stop-color="#6e4a10"/></linearGradient>'+
        '<filter id="'+id+'sh" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx=".6" dy="1.2" stdDeviation=".9" flood-color="#3b2405" flood-opacity=".55"/></filter>';
      extra='<circle cx="100" cy="100" r="97" fill="url(#'+id+'bz)"/>'+
        ticks(97,92,120,0,'stroke="#6e4a10" stroke-width=".55" opacity=".7"')+
        '<circle cx="100" cy="100" r="91" fill="#5a3d0c"/><circle cx="100" cy="100" r="90" fill="url(#'+id+'bg)"/>'+
        sun(240,90,'stroke="#ffffff" stroke-width=".25" opacity=".22"')+
        '<circle cx="100" cy="100" r="86" fill="none" stroke="#7a5513" stroke-width=".5" opacity=".6"/>'+
        ticks(86,82,60,5,'stroke="#5a3d0c" stroke-width=".55"')+
        '<g filter="url(#'+id+'sh)">'+batons(82,66,5,'url(#'+id+'au)','#6e4a10',true)+'</g>'+
        '<circle cx="100" cy="100" r="38" fill="none" stroke="#7a5513" stroke-width=".35" opacity=".5"/>';
      var dau=function(len,w,tail){ return '<path d="M100 '+(100+tail)+' L'+(100-w)+' 100 L100 '+(100-len)+' Z" fill="#fff0bf"/><path d="M100 '+(100+tail)+' L'+(100+w)+' 100 L100 '+(100-len)+' Z" fill="#b98a2e"/><path d="M100 '+(100+tail)+' L'+(100-w)+' 100 L100 '+(100-len)+' L'+(100+w)+' 100 Z" fill="none" stroke="#5a3d0c" stroke-width=".5"/>'; };
      h='<g filter="url(#'+id+'sh)">'+dau(50,5.2,10)+'</g>';
      m='<g filter="url(#'+id+'sh)">'+dau(76,4.2,12)+'</g>';
      sc='<g filter="url(#'+id+'sh)"><path d="M100 128 L100 14" stroke="#8c1c1c" stroke-width="1" stroke-linecap="round"/><circle cx="100" cy="121" r="4.2" fill="#8c1c1c"/><circle cx="100" cy="100" r="4" fill="url(#'+id+'au)" stroke="#5a3d0c" stroke-width=".6"/><circle cx="100" cy="100" r="1.3" fill="#8c1c1c"/></g>';
    }
    var glass='<radialGradient id="'+id+'gs" cx="30%" cy="20%" r="80%"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/></radialGradient>';
    return '<svg viewBox="0 0 200 200" xmlns="'+NS+'" class="na-svg" style="width:100%;height:100%;display:block;overflow:visible">'+
      '<defs>'+d+glass+'</defs>'+
      '<circle cx="100" cy="103" r="97" fill="#000" opacity=".28" filter="blur(3px)"/>'+extra+
      '<g class="na-h">'+h+'</g><g class="na-m">'+m+'</g><g class="na-s">'+sc+'</g>'+
      '<circle cx="100" cy="100" r="90" fill="url(#'+id+'gs)" pointer-events="none"/></svg>';
  }

  var LIVE=[];
  function mount(el,face){
    if(!el) return;
    face=FACES[face]?face:"royal";
    if(el.__naFace===face) return;
    el.__naFace=face; el.innerHTML=build(face);
    var o={el:el,h:el.querySelector(".na-h"),m:el.querySelector(".na-m"),s:el.querySelector(".na-s"),
      gears:[].slice.call(el.querySelectorAll("[data-g]")),bal:el.querySelector("[data-bal]")};
    LIVE=LIVE.filter(function(x){ return x.el!==el && document.body.contains(x.el); }); LIVE.push(o);
    loop();
  }
  var run=false, lastBeat=-1;
  function loop(){
    if(run) return; run=true;
    (function fr(){
      LIVE=LIVE.filter(function(x){ return document.body.contains(x.el); });
      if(!LIVE.length){ run=false; return; }
      var now=new Date(), ms=now.getMilliseconds(), s=now.getSeconds(), mi=now.getMinutes(), hr=now.getHours()%12;
      var beat=Math.floor(ms/125);                     /* 8 פעימות בשנייה — כמו שעון אוטומטי */
      var sA=(s+beat/8)*6, mA=(mi+s/60)*6, hA=(hr+mi/60+s/3600)*30, t=now.getTime()/1000;
      var hasSk=false;
      LIVE.forEach(function(o){
        if(o.gears.length){ hasSk=true;
          o.gears.forEach(function(g){ var r=parseFloat(g.getAttribute("data-g")); g.setAttribute("transform","rotate("+f((t*12*r)%360)+" "+g.getAttribute("data-cx")+" "+g.getAttribute("data-cy")+")"); });
          if(o.bal) o.bal.setAttribute("transform","rotate("+f(150*Math.sin(t*Math.PI*2*2))+" 140 140)");
        }
        if(beat!==lastBeat || hasSk){
          o.s.setAttribute("transform","rotate("+f(sA)+" 100 100)");
          o.m.setAttribute("transform","rotate("+f(mA)+" 100 100)");
          o.h.setAttribute("transform","rotate("+f(hA)+" 100 100)");
        }
      });
      lastBeat=beat;
      if(hasSk) requestAnimationFrame(fr); else setTimeout(fr,125-(Date.now()%125)+2);
    })();
  }
  window.NatiAnalog={mount:mount,FACES:FACES,build:build,VERSION:"1.0"};
})();
