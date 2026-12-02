/* בס"ד
   =====================================================================
   נתי SAFE — בחירת פריטי הלוח האוטומטי במסך בית הכנסת · NatiLuachSel v1.0 · 02.12.26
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
    {k:"shabcd",  l:"ספירה לאחור לכניסת שבת"}
  ];
  function def(){ return ALL.filter(function(x){ return !x.off; }).map(function(x){ return x.k; }); }
  function keys(){ var s=root.NSF_LUACH_SHOW; return (Array.isArray(s) && s.length) ? s.slice() : def(); }
  function on(k){ return keys().indexOf(k)>-1; }
  function setFrom(dc){ try{ root.NSF_LUACH_SHOW=(dc && Array.isArray(dc.luach_show) && dc.luach_show.length) ? dc.luach_show.slice() : null; }catch(e){} }
  root.NatiLuachSel={ALL:ALL, def:def, keys:keys, on:on, setFrom:setFrom, VERSION:"1.0"};
})(typeof window!=="undefined"?window:globalThis);
