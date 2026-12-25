/* בס"ד
   =====================================================================
   נתי SAFE — בחירת פריטי הלוח האוטומטי במסך בית הכנסת · NatiLuachSel v1.2 · 25.12.26
   ---------------------------------------------------------------------
   כמו בחירת זמני היום: באדמין (ובפאנל הגבאי, בהרשאה "בחירת זמני היום")
   מסמנים לכל מסך אילו הודעות לוח אוטומטיות יוצגו — נשמר ב-
   display_config.luach_show (רשימת מפתחות).
   בלי בחירה — כל הפריטים מוצגים, חוץ מאלה שמסומנים off (תלויי מנהג).
   ===================================================================== */
(function(root){
  var ALL=[
    {k:"daf",     l:"דף יומי בבלי"},
    {k:"yer",     l:"דף יומי ירושלמי"},
    {k:"mb",      l:"עמוד יומי במשנה ברורה"},
    {k:"mishna",  l:"משנה יומית", v2:1},
    {k:"rambam",  l:"רמב״ם יומי", v2:1},
    {k:"cc",      l:"חפץ חיים יומי", v2:1},
    {k:"kitzur",  l:"קיצור שו״ע יומי", off:1, v2:1},
    {k:"nach",    l:"נ״ך יומי", off:1, v2:1},
    {k:"psalms",  l:"תהלים יומי", off:1, v2:1},
    {k:"rc",      l:"ראש חודש"},
    {k:"mev",     l:"שבת מברכים ומולד"},
    {k:"kl",      l:"קידוש לבנה"},
    {k:"haft",    l:"הפטרה (שישי–מוצ״ש)"},
    {k:"tefila",  l:"תוספות בתפילה (יעלה ויבוא, הלל...)"},
    {k:"tal",     l:"משיב הרוח / טל ומטר"},
    {k:"tachanun",l:"אין אומרים תחנון", off:1},
    {k:"omer",    l:"ספירת העומר"},
    {k:"chan",    l:"חנוכה"},
    {k:"fast",    l:"תעניות"},
    {k:"yk",      l:"יום הכיפורים"},
    {k:"pesach",  l:"ערב פסח — זמני חמץ"},
    {k:"eruv",    l:"עירוב תבשילין"},
    {k:"yizkor",  l:"יזכור ונר נשמה"},
    {k:"avot",    l:"פרקי אבות"},
    {k:"ilanot",  l:"ברכת האילנות"},
    {k:"shov",    l:"ימי השובבי״ם"},
    {k:"slichot", l:"סליחות"},
    {k:"shabcd",  l:"ספירה לאחור לכניסת שבת"},
    {k:"chazak",  l:"חזק חזק ונתחזק (סיום חומש)", v3:1}
  ];
  function def(){ return ALL.filter(function(x){ return !x.off; }).map(function(x){ return x.k; }); }
  /* 1.1: בחירה שנשמרה לפני שנוספו פריטים חדשים (בלי "_v2") — הפריטים החדשים מקבלים את ברירת המחדל שלהם */
  function norm(s){
    if(!(Array.isArray(s) && s.length)) return def();
    var o=s.slice();
    if(o.indexOf("_v2")<0) ALL.forEach(function(x){ if(x.v2 && !x.off && o.indexOf(x.k)<0) o.push(x.k); });
    /* 1.2: פריטים שנוספו אחרי "_v2" (חזק חזק ונתחזק) — נכנסים כברירת מחדל גם לבחירות ישנות */
    if(o.indexOf("_v3")<0) ALL.forEach(function(x){ if(x.v3 && !x.off && o.indexOf(x.k)<0) o.push(x.k); });
    return o;
  }
  function keys(){ return norm(root.NSF_LUACH_SHOW); }
  function on(k){ return keys().indexOf(k)>-1; }
  function setFrom(dc){ try{ root.NSF_LUACH_SHOW=(dc && Array.isArray(dc.luach_show) && dc.luach_show.length) ? dc.luach_show.slice() : null; }catch(e){} }
  root.NatiLuachSel={ALL:ALL, def:def, keys:keys, norm:norm, on:on, setFrom:setFrom, VERSION:"1.2"};
})(typeof window!=="undefined"?window:globalThis);
