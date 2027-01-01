/* מנוע הזמנים של המסכים — מועתק מ-main.html (NatiZmanFmt + NatiZmanim). לא לערוך כאן: להעתיק מחדש מ-main.html */
(function (root) {
  'use strict';

  /* trunc = מקצץ · round = מעגל */
  var DIR = {
    /* מקצצים — זמן שמותר עד אליו */
    szM:'trunc', szG:'trunc', szMGA:'trunc',
    sofZmanShma:'trunc', sofZmanShmaGRA:'trunc', sofZmanShmaMGA:'trunc',
    tfM:'trunc', tfG:'trunc',
    sofZmanTfila:'trunc', sofZmanTfilaGRA:'trunc', sofZmanTfilaMGA:'trunc',
    candle:'trunc', candleLighting:'trunc',
    sunset:'trunc', shkia:'trunc', shkiaMishor:'trunc',

    /* מעגלים — זמן שאסור לפניו */
    alot:'round', alotHaShachar:'round', alotHashachar:'round',
    sunrise:'round', netz:'round', netzMishor:'round',
    mincha:'round', minchaGedola:'round', minchaKetana:'round',
    plag:'round', plagHamincha:'round',
    tz:'round', tzeit:'round', tzeitHakochavim:'round',
    fastEnd:'round', fastEndYA:'round',   /* 4.76: עיגול לדקה הקרובה — הכי קרוב ללוח עתים לבינה (4 מתוך 5 בדיקות), ובסטייה — מאוחר יותר (לחומרה) */
    rt:'round', tzeitRT:'round',

    /* אסטרונומי */
    noon:'round', chatzot:'round'
  };

  function dirOf(key) {
    if (!key) return 'round';
    if (DIR[key]) return DIR[key];
    /* שם שאינו ברשימה — נגזר לפי התחלית, כדי ששדה חדש לא יישבר */
    var k = String(key).toLowerCase();
    if (k.indexOf('sofzman') === 0 || k.indexOf('candle') > -1 ||
        k.indexOf('shkia') > -1 || k.indexOf('sunset') > -1) return 'trunc';
    return 'round';
  }

  /* הלב: שעה ודקות נגזרות תמיד מאותו מספר דקות.
     חישוב נפרד של השעה ושל הדקות הוא מקור הבאג המקורי. */
  function fromTotalMinutes(total, dir) {
    if (total === null || total === undefined || isNaN(total)) return '--:--';
    var t = (dir === 'trunc') ? Math.floor(total) : Math.round(total);
    var h = Math.floor(t / 60) % 24; if (h < 0) h += 24;
    var m = ((t % 60) + 60) % 60;
    return (h < 10 ? '0' + h : h) + ':' + (m < 10 ? '0' + m : m);
  }

  /* מקבל שעות עשרוניות */
  function show(key, hours) {
    if (hours === null || hours === undefined || isNaN(hours)) return '--:--';
    return fromTotalMinutes(hours * 60, dirOf(key));
  }

  /* מקבל דקות מחצות הלילה */
  function fromMinutes(key, mins) {
    if (mins === null || mins === undefined || isNaN(mins)) return '--:--';
    return fromTotalMinutes(mins, dirOf(key));
  }

  /* בלי כיוון הלכתי — לשעון, לספירה לאחור וכדומה */
  function plain(hours) {
    return fromTotalMinutes(hours * 60, 'round');
  }

  root.NatiZmanFmt = {
    show: show,
    fromMinutes: fromMinutes,
    plain: plain,
    dirOf: dirOf,
    VERSION: '1.0'
  };
})(typeof window !== 'undefined' ? window : globalThis);
(function (root) {
  'use strict';

  var RAD = Math.PI / 180, DEG = 180 / Math.PI;
  var EARTH_R = 6356900;           // מ' — ערך KosherJava
  var Z_SUNSET = 90 + 50 / 60;     // 90.833333° — שקיעה/נץ עם רפרקציה

  /* ---------- אסטרונומיה ---------- */

  function julianDay(y, m, d) {
    if (m <= 2) { y -= 1; m += 12; }
    var A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
  }
  function jc(jd) { return (jd - 2451545.0) / 36525.0; }

  function meanLong(t) { var L = 280.46646 + t * (36000.76983 + t * 0.0003032); return ((L % 360) + 360) % 360; }
  function meanAnom(t) { return 357.52911 + t * (35999.05029 - 0.0001537 * t); }
  function eccent(t) { return 0.016708634 - t * (0.000042037 + 0.0000001267 * t); }
  function eqCenter(t) {
    var m = meanAnom(t) * RAD;
    return Math.sin(m) * (1.914602 - t * (0.004817 + 0.000014 * t))
         + Math.sin(2 * m) * (0.019993 - 0.000101 * t)
         + Math.sin(3 * m) * 0.000289;
  }
  function appLong(t) {
    var o = meanLong(t) + eqCenter(t), om = 125.04 - 1934.136 * t;
    return o - 0.00569 - 0.00478 * Math.sin(om * RAD);
  }
  function oblCorr(t) {
    var s = 21.448 - t * (46.8150 + t * (0.00059 - t * 0.001813));
    return (23.0 + (26.0 + s / 60.0) / 60.0) + 0.00256 * Math.cos((125.04 - 1934.136 * t) * RAD);
  }
  function declination(t) {
    var e = oblCorr(t) * RAD, l = appLong(t) * RAD;
    return Math.asin(Math.sin(e) * Math.sin(l)) * DEG;
  }
  function eqTime(t) {
    var eps = oblCorr(t) * RAD, l0 = meanLong(t) * RAD, e = eccent(t), m = meanAnom(t) * RAD;
    var y = Math.tan(eps / 2); y *= y;
    return (y * Math.sin(2 * l0) - 2 * e * Math.sin(m) + 4 * e * y * Math.sin(m) * Math.cos(2 * l0)
      - 0.5 * y * y * Math.sin(4 * l0) - 1.25 * e * e * Math.sin(2 * m)) * DEG * 4.0;
  }

  /** תוספת מעלות מתחת לאופק בגלל גובה התצפית */
  function elevAdj(metres) {
    if (!metres || metres <= 0) return 0;
    return Math.acos(EARTH_R / (EARTH_R + metres)) * DEG;
  }

  function hourAngle(lat, decl, zenith) {
    var la = lat * RAD, de = decl * RAD, z = zenith * RAD;
    var c = (Math.cos(z) / (Math.cos(la) * Math.cos(de))) - Math.tan(la) * Math.tan(de);
    if (c < -1 || c > 1) return null;
    return Math.acos(c) * DEG;
  }

  /** אירוע שמש → דקות מחצות הלילה בשעון המקומי */
  function solarEvent(y, m, d, lat, lng, tzMin, zenith, isRise) {
    var jd = julianDay(y, m, d), t = jc(jd);
    var ha = hourAngle(lat, declination(t), zenith);
    if (ha === null) return null;
    var utc = 720 + 4 * (-lng - (isRise ? ha : -ha)) - eqTime(t);
    t = jc(jd + utc / 1440);
    ha = hourAngle(lat, declination(t), zenith);
    if (ha === null) return null;
    utc = 720 + 4 * (-lng - (isRise ? ha : -ha)) - eqTime(t);
    return utc + tzMin;
  }

  /** חצות אסטרונומי (מעבר שמש) */
  function solarNoon(y, m, d, lng, tzMin) {
    var jd = julianDay(y, m, d);
    var t = jc(jd + 0.5 + lng / 360);
    var n = 720 - 4 * lng - eqTime(t);
    t = jc(jd + n / 1440);
    n = 720 - 4 * lng - eqTime(t);
    return n + tzMin;
  }

  /* ---------- אזור זמן ---------- */

  /** היסט אמיתי בדקות מ-UTC לתאריך נתון, כולל שעון קיץ */
  function tzOffsetMinutes(date, timeZone) {
    try {
      var dtf = new Intl.DateTimeFormat('en-US', {
        timeZone: timeZone, hour12: false,
        year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit'
      });
      var p = {}, parts = dtf.formatToParts(date);
      for (var i = 0; i < parts.length; i++) p[parts[i].type] = parts[i].value;
      var asUTC = Date.UTC(+p.year, p.month - 1, +p.day,
        p.hour === '24' ? 0 : +p.hour, +p.minute, +p.second);
      return Math.round((asUTC - Math.floor(date.getTime() / 1000) * 1000) / 60000);
    } catch (e) {
      return -date.getTimezoneOffset();
    }
  }

  /* ---------- פורמט ---------- */

  var QSEC = 15;
  /** עיגול ל-QSEC שניות ואז חיתוך לדקה — בדיוק כמו בלוח */
  function quant(m, q) {
    if (m === null || isNaN(m)) return m;
    q = (q === undefined) ? QSEC : q;
    if (!q) return m;
    return Math.round(m * 60 / q) * q / 60;
  }

  function fmt(mins, opt) {
    if (mins === null || isNaN(mins)) return '--:--';
    opt = opt || {};
    /* כיוון הלכתי: opt.key מעביר את שם הזמן, ו-NatiZmanFmt קובע
       אם לקצץ או לעגל. בלי key ההתנהגות נשארת כשהייתה, כדי
       שקריאות קיימות שאינן זמן הלכתי לא ישתנו. */
    if (opt.key && !opt.seconds && !opt.hour12 && root.NatiZmanFmt) {
      try { return root.NatiZmanFmt.fromMinutes(opt.key, mins); } catch (e) {}
    }
    var total = opt.seconds ? Math.round(mins * 60) : Math.floor(mins) * 60;
    var h = Math.floor(total / 3600) % 24, r = total - Math.floor(total / 3600) * 3600;
    var mi = Math.floor(r / 60), se = r - mi * 60;
    var hh = opt.hour12 ? (h % 12 === 0 ? 12 : h % 12) : h;
    var s = (opt.pad === false ? hh : String(hh).padStart(2, '0')) + ':' + String(mi).padStart(2, '0');
    if (opt.seconds) s += ':' + String(se).padStart(2, '0');
    return s;
  }

  /* ---------- ברירות מחדל למיקומים ---------- */

  var PLACES = {
    jerusalem:  { name: 'ירושלים',   lat: 31.7683, lng: 35.2137, elevation: 754 },
    betshemesh: { name: 'בית שמש',   lat: 31.7500, lng: 34.9750, elevation: 214 }, // נקודת הייחוס של הלוח
    bneibrak:   { name: 'בני ברק',   lat: 32.0840, lng: 34.8330, elevation: 30  },
    telaviv:    { name: 'תל אביב',   lat: 32.0853, lng: 34.7818, elevation: 20  },
    haifa:      { name: 'חיפה',      lat: 32.7940, lng: 34.9896, elevation: 200 },
    beitar:     { name: 'ביתר עילית', lat: 31.6960, lng: 35.1180, elevation: 700 },
    modiin:     { name: 'מודיעין עילית', lat: 31.9310, lng: 35.0420, elevation: 320 },
    ashdod:     { name: 'אשדוד',     lat: 31.8040, lng: 34.6550, elevation: 30  },
    elad:       { name: 'אלעד',      lat: 32.0520, lng: 34.9520, elevation: 120 },
    safed:      { name: 'צפת',       lat: 32.9646, lng: 35.4960, elevation: 850 }
  };

  /* ---------- הגדרות שיטה (ניתנות לשינוי מהאדמין) ---------- */

  var DEFAULTS = {
    lat: 31.7683, lng: 35.2137, elevation: 754,
    timeZone: 'Asia/Jerusalem',
    candleMinutes: 40,        // הדלקת נרות לפני השקיעה
    tzeitDegrees: 8.5,        // צאת הכוכבים
    rtMinutes: 72,            // רבנו תם — דקות שוות אחרי השקיעה בגובה
    mgaDegrees: 19.8,         // מ"א ראשי
    mga72Degrees: 16.1,       // מ"א 72
    misheyakirDegrees: 11.5,  // משיכיר (לא אומת מול הלוח — ראה README)
    useElevationForShaot: false, // הלוח מחשב שעות זמניות במישור
    graHalfDay: false,        // ק"ש/תפילה גר"א לפי יום מלא (כפי שבלוח)
    quantizeSeconds: 15       // הלוח מעגל ל-15 שניות לפני החיתוך לדקה
  };

  /* ---------- החישוב הראשי ---------- */

  function getZmanim(date, cfg) {
    date = date || new Date();
    var c = {};
    for (var k in DEFAULTS) c[k] = DEFAULTS[k];
    if (cfg) for (var k2 in cfg) if (cfg[k2] !== undefined && cfg[k2] !== null) c[k2] = cfg[k2];

    var tzMin = tzOffsetMinutes(date, c.timeZone);

    // התאריך האזרחי המקומי (לא UTC) — קריטי, אחרת קופצים יום
    var loc = new Date(date.getTime() + tzMin * 60000);
    var Y = loc.getUTCFullYear(), M = loc.getUTCMonth() + 1, Dd = loc.getUTCDate();

    var zEl = Z_SUNSET + elevAdj(c.elevation);   // עם גובה
    var zMi = Z_SUNSET;                          // מישור

    function ev(zen, rise) { return solarEvent(Y, M, Dd, c.lat, c.lng, tzMin, zen, rise); }
    function deg(x, rise) { return ev(90 + x, rise); }

    var netzMishor = ev(zMi, true);
    var shkiaMishor = ev(zMi, false);
    var netzElev = ev(zEl, true);
    var shkiaElev = ev(zEl, false);
    var chatzot = solarNoon(Y, M, Dd, c.lng, tzMin);

    // שעה זמנית — לפי המישור (כפי שהלוח מחשב)
    var rS = c.useElevationForShaot ? netzElev : netzMishor;
    var sS = c.useElevationForShaot ? shkiaElev : shkiaMishor;
    var shaa = (sS - rS) / 12;
    // שעה זמנית לחצי-היום הבוקר (מהנץ עד חצות אסטרונומי)
    var shaaAM = (chatzot - rS) / 6;
    var shaaKS = c.graHalfDay ? shaaAM : shaa;

    // מ"א
    var alotMGA = deg(c.mgaDegrees, true), tzeitMGA = deg(c.mgaDegrees, false);
    var shaaMGA = (tzeitMGA - alotMGA) / 12;
    var alot72 = deg(c.mga72Degrees, true), tzeit72 = deg(c.mga72Degrees, false);
    var shaa72 = (tzeit72 - alot72) / 12;

    var out = {
      _meta: { date: Y + '-' + pad(M) + '-' + pad(Dd), tzOffsetMinutes: tzMin, config: c },

      alotHashachar:      alotMGA,                      // עלות השחר 19.8°
      alot72:             alot72,                       // עלות 16.1° (="72")
      misheyakir:         deg(c.misheyakirDegrees, true),
      netzMishor:         netzMishor,                   // הנץ מישורי
      netz:               netzElev,                     // הנץ בגובה התצפית
      sofZmanShmaMGA:     alotMGA + 3 * shaaMGA,
      sofZmanShmaMGA72:   alot72 + 3 * shaa72,
      sofZmanShmaGRA:     rS + 3 * shaaKS,
      sofZmanTfilaMGA:    alotMGA + 4 * shaaMGA,
      sofZmanTfilaGRA:    rS + 4 * shaaKS,
      chatzot:            chatzot,                      // מעבר שמש אסטרונומי
      /* מנחה גדולה — המאוחר מבין חצות+30 דק' שוות לבין חצי שעה זמנית.
         בחורף השעה הזמנית קצרה מ-60 והשיטה הראשונה מאוחרת, בקיץ להפך.
         לקיחת המאוחר לעולם אינה מקדימה את הזמן.
         אומת מול לוח בית שמש תשרי-מרחשון תשפ"ז: 49/49.
         זהה לנוסחה ב-index.html כדי שמסכי הבניין ובית הכנסת יתאימו. */
      minchaGedola:       Math.max(chatzot + 30, rS + 6.5 * shaa),
      minchaKetana:       rS + 9.5 * shaa,
      plagHamincha:       rS + 10.75 * shaa,
      candleLighting:     shkiaElev - c.candleMinutes,
      shkia:              shkiaElev,                    // השקיעה המוצגת
      shkiaMishor:        shkiaMishor,
      tzeitHakochavim:    deg(c.tzeitDegrees, false),   // 8.5° במישור
      fastEnd:            deg(4.61, false),             // 4.74: סיום צום קל — הנהוג (4.61°, כמו בלוח בית שמש)
      fastEndYA:          deg(6.45, false),             // 4.74: סיום צום קל — וי"א (6.45°)
      tzeitRT:            shkiaElev + c.rtMinutes,      // ר"ת דקות שוות
      tzeitRTDegrees:     deg(c.mga72Degrees, false),   // ר"ת מעלות
      chatzotLayla:       chatzot + 720,
      shaaZmanitGRA:      shaa,
      shaaZmanitMGA:      shaaMGA
    };
    // הלוח מדפיס את השקיעה/הנץ בדיוק 15 שניות; שאר הזמנים נחתכים מהערך הגולמי
    if (c.quantizeSeconds) {
      var qk = ['shkia', 'shkiaMishor', 'netz', 'netzMishor', 'candleLighting', 'tzeitRT'];
      for (var qi = 0; qi < qk.length; qi++) out[qk[qi]] = quant(out[qk[qi]], c.quantizeSeconds);
    }
    return out;
  }

  function pad(n) { return String(n).padStart(2, '0'); }

  /** גרסה מפורמטת מוכנה לתצוגה */
  function getZmanimFormatted(date, cfg, opt) {
    var z = getZmanim(date, cfg), o = { _meta: z._meta };
    for (var k in z) {
      if (k.charAt(0) === '_' || k.indexOf('shaaZmanit') === 0) continue;
      o[k] = fmt(z[k], opt);
    }
    return o;
  }

  var API = {
    getZmanim: getZmanim,
    getZmanimFormatted: getZmanimFormatted,
    fmt: fmt,
    quant: quant,
    PLACES: PLACES,
    DEFAULTS: DEFAULTS,
    _internal: { solarEvent: solarEvent, solarNoon: solarNoon, elevAdj: elevAdj, tzOffsetMinutes: tzOffsetMinutes },
    VERSION: '1.0'
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  root.NatiZmanim = API;

})(typeof window !== 'undefined' ? window : globalThis);
