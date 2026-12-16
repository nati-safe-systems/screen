// בס"ד
// נתי SAFE · nsf-tts · v1.4 · 16.12.26
// 1.4: הכרזות גבאי — "תפילת מנחה תתחיל בעוד שלוש דקות, בשטיבל אלף" / "...מתחילה עכשיו, בשטיבל אלף"
//      ?gp=mincha&gw=pre|now&gr=<שם החדר>&v=Algenib   (שם החדר: עברית בלבד, עד 30 תווים; א׳ → אלף וכו׳)
// 1.3: הגברת ווליום המסך (FocSign דרך HA) בזמן הכרזה ← חוזר לעוצמה הקודמת אוטומטית.
//      ?boost=<screen_id>&to=85   ·   ?restore=<screen_id>
//      דורש את אותם סודות של הבוט: HA_URL, HA_TOKEN · שיוך מסך↔FocSign מ-nsf_config focsign_map
// 1.2: אפשר לבחור כל אחד מ-16 קולות הגבר HD בשם (v=Charon) · שמיעה: ?try=Charon
// 1.1: קולות HD חדשים (Chirp3) — שונים זה מזה באמת; ?list=1 מציג את כל קולות העברית שיש ב-Google
// קול גבר ממוחשב להכרזות המסכים (Google Text-to-Speech, עברית).
// כל משפט נוצר פעם אחת ונשמר ב-Storage (תיקייה tts) — אחר כך מוגש מהשמירה, בלי עלות.
// רק משפטים קבועים מראש (אי אפשר לשלוח טקסט חופשי).
// סוד נדרש ב-Supabase → Edge Functions → Secrets:  GOOGLE_TTS_KEY
//
//   ?b=10&z=szG&v=1     →  "בעוד עשר דקות, סוף זמן קריאת שמע"  בקול 1
//   ?test=3&v=3         →  "קול מספר שלוש. בעוד עשר דקות, סוף זמן קריאת שמע."
//   ?ping=1             →  בדיקת מצב (JSON)

const VER = "1.4";
const MALE = ["Achird","Algenib","Algieba","Alnilam","Charon","Enceladus","Fenrir","Iapetus","Orus","Puck","Rasalgethi","Sadachbia","Sadaltager","Schedar","Umbriel","Zubenelgenubi"];
const SB = Deno.env.get("SUPABASE_URL") || "";
const SR = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const KEY = Deno.env.get("GOOGLE_TTS_KEY") || "";
const BUCKET = "tts";
const HA_URL = (Deno.env.get("HA_URL") || "").replace(/\/+$/, "");
const HA_TOKEN = Deno.env.get("HA_TOKEN") || "";

const VOICES: Record<string, string> = {
  "1": "he-IL-Chirp3-HD-Charon",
  "2": "he-IL-Chirp3-HD-Orus",
  "3": "he-IL-Chirp3-HD-Fenrir",
  "4": "he-IL-Wavenet-B",
};
const MIN: Record<string, string> = { "5": "חמש דקות", "10": "עשר דקות", "15": "רבע שעה", "20": "עשרים דקות", "30": "חצי שעה" };
const NAMES: Record<string, string> = {
  szM: "סוף זמן קריאת שמע, לשיטת המגן אברהם",
  szG: "סוף זמן קריאת שמע",
  tfM: "סוף זמן תפילה, לשיטת המגן אברהם",
  tfG: "סוף זמן תפילה",
  chatzot: "חצות היום",
  shkia: "השקיעה",
  candle: "הדלקת נרות",
  tz: "צאת הכוכבים",
};
const NUM: Record<string, string> = { "1": "אחת", "2": "שתיים", "3": "שלוש", "4": "ארבע" };

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};
const json = (o: unknown, s = 200) =>
  new Response(JSON.stringify(o), { status: s, headers: { ...CORS, "Content-Type": "application/json; charset=utf-8" } });
const mp3 = (b: Uint8Array<ArrayBuffer>, from: string) =>
  new Response(b, {
    headers: { ...CORS, "Content-Type": "audio/mpeg", "Cache-Control": "public, max-age=2592000", "X-NSF-TTS": from },
  });

async function fromStore(name: string): Promise<Uint8Array<ArrayBuffer> | null> {
  try {
    const r = await fetch(`${SB}/storage/v1/object/public/${BUCKET}/${name}`);
    if (!r.ok) { await r.body?.cancel(); return null; }
    return new Uint8Array(await r.arrayBuffer()) as Uint8Array<ArrayBuffer>;
  } catch { return null; }
}

async function toStore(name: string, b: Uint8Array<ArrayBuffer>) {
  if (!SB || !SR) return;
  const up = () =>
    fetch(`${SB}/storage/v1/object/${BUCKET}/${name}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${SR}`, apikey: SR, "Content-Type": "audio/mpeg", "x-upsert": "true" },
      body: b,
    });
  try {
    let r = await up();
    if (!r.ok) {
      await r.body?.cancel();
      // אין עדיין תיקייה — יוצרים (ציבורית לקריאה) ומנסים שוב
      const c = await fetch(`${SB}/storage/v1/bucket`, {
        method: "POST",
        headers: { Authorization: `Bearer ${SR}`, apikey: SR, "Content-Type": "application/json" },
        body: JSON.stringify({ id: BUCKET, name: BUCKET, public: true }),
      });
      await c.body?.cancel();
      r = await up();
      await r.body?.cancel();
    } else await r.body?.cancel();
  } catch { /* לא קריטי */ }
}

async function synth(text: string, voice: string): Promise<Uint8Array<ArrayBuffer>> {
  const r = await fetch(`https://texttospeech.googleapis.com/v1/text:synthesize?key=${encodeURIComponent(KEY)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      input: { text },
      voice: { languageCode: "he-IL", name: voice },
      audioConfig: voice.includes("Chirp")
        ? { audioEncoding: "MP3", speakingRate: 0.95 }
        : { audioEncoding: "MP3", speakingRate: 0.95, pitch: -1.0, sampleRateHertz: 24000 },
    }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.audioContent) throw new Error(j?.error?.message || `google ${r.status}`);
  const s = atob(j.audioContent);
  const b = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  return b;
}


/* ---------------- 1.3: הגברת המסך בזמן הכרזה ---------------- */
// deno-lint-ignore no-explicit-any
type Any = any;
async function db(path: string, method = "GET", body?: unknown) {
  const r = await fetch(`${SB}/rest/v1/${path}`, {
    method,
    headers: { apikey: SR, Authorization: `Bearer ${SR}`, "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=minimal" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const t = await r.text();
  if (!r.ok) throw new Error(`db ${r.status} ${t.slice(0, 120)}`);
  return t ? JSON.parse(t) : null;
}
async function cfg(k: string, d: string) { try { const r = await db(`nsf_config?k=eq.${k}&select=v`); return String(r?.[0]?.v ?? "") || d; } catch { return d; } }
async function cfgSet(k: string, v: string) { await db("nsf_config", "POST", { k, v }).catch(() => {}); }
async function ha(path: string, body?: unknown) {
  const c = new AbortController(); const t = setTimeout(() => c.abort(), 9000);
  try {
    return await fetch(HA_URL + path, {
      method: body === undefined ? "GET" : "POST", signal: c.signal,
      headers: { Authorization: `Bearer ${HA_TOKEN}`, "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } finally { clearTimeout(t); }
}
async function termOf(sid: string) {
  let map: Record<string, number> = {};
  try { map = JSON.parse(await cfg("focsign_map", "{}")) || {}; } catch { /* */ }
  const tid = map[sid];
  if (tid == null) return null;
  const r = await ha("/api/states/sensor.focsign_screens");
  const j: Any = r.ok ? await r.json() : {};
  const t = (j.attributes?.terminals ?? []).find((x: Any) => Number(x.id) === Number(tid));
  const vol = t && t.volume !== "" && t.volume != null && isFinite(+t.volume) ? +t.volume : null;
  return { tid: Number(tid), vol, online: t ? !!t.online : null };
}
async function setVol(tid: number, v: number) {
  const r = await ha("/api/services/script/focsign_volume", { id: tid, volume: Math.round(v) });
  await r.body?.cancel(); return r.ok;
}
async function boostState(): Promise<Record<string, { tid: number; orig: number; until: number }>> {
  try { return JSON.parse(await cfg("tts_boost", "{}")) || {}; } catch { return {}; }
}
async function restore(sid: string) {
  const st = await boostState(); const b = st[sid];
  if (!b) return { ok: true, restored: false };
  const ok = await setVol(b.tid, b.orig);
  if (ok) { delete st[sid]; await cfgSet("tts_boost", JSON.stringify(st)); }
  return { ok, restored: ok, to: b.orig };
}
/* מסכים שנשארו מוגברים (למשל אם הפונקציה נעצרה) — מחזירים */
async function sweep() {
  const st = await boostState(); const now = Date.now();
  for (const [sid, b] of Object.entries(st)) if (b.until < now - 30000) await restore(sid).catch(() => {});
}
async function boost(sid: string, to: number, sec: number, base: number | null) {
  if (!HA_URL || !HA_TOKEN) return { ok: false, error: "HA לא מחובר (HA_URL / HA_TOKEN)" };
  await sweep().catch(() => {});
  const t = await termOf(sid);
  if (!t) return { ok: false, error: "המסך לא משויך ל-FocSign (בבוט: חבר <מספר> ל<שם המסך>)" };
  const st = await boostState();
  const already = st[sid];
  const orig = already ? already.orig : (t.vol ?? base);
  if (orig == null) return { ok: false, error: "לא ידוע הווליום הנוכחי של המסך" };
  if (orig >= to && !already) return { ok: true, boosted: false, vol: orig };
  st[sid] = { tid: t.tid, orig, until: Date.now() + sec * 1000 };
  await cfgSet("tts_boost", JSON.stringify(st));
  const ok = await setVol(t.tid, to);
  // גיבוי: מחזירים בעצמנו אחרי sec שניות, גם אם המסך לא ביקש
  const back = (async () => { await new Promise((r) => setTimeout(r, sec * 1000)); const s2 = await boostState(); if (s2[sid] && s2[sid].until <= Date.now() + 500) await restore(sid); })();
  try { (globalThis as Any).EdgeRuntime?.waitUntil?.(back); } catch { /* */ }
  return { ok, boosted: ok, from: orig, to };
}

/* 1.4: שם חדר להקראה — עברית בלבד; אות עם גרש נקראת בשמה (א׳ → אלף) */
const LETTER: Record<string, string> = { "א": "אלף", "ב": "בית", "ג": "גימל", "ד": "דלת", "ה": "הא", "ו": "וו", "ז": "זין", "ח": "חית", "ט": "טית", "י": "יוד", "כ": "כף", "ל": "למד", "מ": "מם", "נ": "נון", "ס": "סמך", "ע": "עין", "פ": "פא", "צ": "צדי", "ק": "קוף", "ר": "ריש", "ש": "שין", "ת": "תו" };
function spokenRoom(raw: string): string | null {
  let r = String(raw || "").replace(/\s+/g, " ").trim();
  if (!r) return "";
  if (r.length > 30 || !/^[\u05D0-\u05EA0-9 '"׳״\-]+$/.test(r)) return null;
  r = r.replace(/(^|\s)([\u05D0-\u05EA])['׳](?=\s|$)/g, (_m, a, l) => a + (LETTER[l] ?? l));
  r = r.replace(/["״]/g, "");
  return r;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const u = new URL(req.url);
  const q = (k: string) => (u.searchParams.get(k) || "").trim();

  if (q("boost")) {
    const to = Math.max(10, Math.min(100, +q("to") || 85));
    const sec = Math.max(6, Math.min(40, +q("sec") || 20));
    const base = q("base") && isFinite(+q("base")) ? +q("base") : null;
    try { return json(await boost(q("boost"), to, sec, base)); } catch (e) { return json({ ok: false, error: String((e as Error).message || e) }, 502); }
  }
  if (q("restore")) {
    try { return json(await restore(q("restore"))); } catch (e) { return json({ ok: false, error: String((e as Error).message || e) }, 502); }
  }
  if (q("list")) {
    if (!KEY) return json({ ok: false, error: "חסר GOOGLE_TTS_KEY" }, 503);
    const r = await fetch(`https://texttospeech.googleapis.com/v1/voices?languageCode=he-IL&key=${encodeURIComponent(KEY)}`);
    const j = await r.json().catch(() => ({}));
    const vs = (j.voices || []).map((v: { name: string; ssmlGender: string }) => `${v.name} · ${v.ssmlGender === "MALE" ? "גבר" : v.ssmlGender === "FEMALE" ? "אישה" : v.ssmlGender}`);
    return json({ ok: r.ok, count: vs.length, voices: vs, error: j?.error?.message });
  }
  if (q("ping")) return json({ ok: true, ver: VER, key: !!KEY, store: !!SR, ha: !!(HA_URL && HA_TOKEN), voices: VOICES });

  // 1.4: הכרזת גבאי
  if (q("gp")) {
    const PR: Record<string, string> = { shacharit: "שחרית", mincha: "מנחה", arvit: "ערבית", maariv: "מעריב", mussaf: "מוסף", selichot: "סליחות" };
    const PRH: Record<string, string> = { "שחרית": "shacharit", "מנחה": "mincha", "ערבית": "arvit", "מעריב": "maariv", "מוסף": "mussaf", "סליחות": "selichot" };
    const pk = PR[q("gp")] ? q("gp") : PRH[q("gp")];
    if (!pk) return json({ ok: false, error: "תפילה לא מוכרת" }, 400);
    const w = q("gw") === "now" ? "now" : "pre";
    const room = spokenRoom(q("gr"));
    if (room === null) return json({ ok: false, error: "שם חדר לא תקין" }, 400);
    const vn0 = MALE.find((m) => m.toLowerCase() === q("v").toLowerCase());
    const voice = vn0 ? `he-IL-Chirp3-HD-${vn0}` : (VOICES[q("v")] || VOICES["1"]);
    const where = room ? `, ב${room}` : "";
    const text = w === "now" ? `תפילת ${PR[pk]} מתחילה עכשיו${where}.` : `תפילת ${PR[pk]} תתחיל בעוד שלוש דקות${where}.`;
    const key = [...new TextEncoder().encode(room)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 80);
    return await serve(text, voice, `g_${voice}_${pk}_${w}_${key}.mp3`);
  }
  // שמיעת קול גבר לפי שם: ?try=Charon
  if (q("try")) {
    const t = MALE.find((m) => m.toLowerCase() === q("try").toLowerCase());
    if (!t) return json({ ok: false, error: "קול לא מוכר", male: MALE }, 400);
    return await serve("שלום, אני הקול של המסך. בעוד עשר דקות, סוף זמן קריאת שמע.", `he-IL-Chirp3-HD-${t}`, `try_${t}.mp3`);
  }
  // v = מספר 1–4 או שם קול גבר
  const vn = MALE.find((m) => m.toLowerCase() === q("v").toLowerCase());
  if (vn) VOICES[vn] = `he-IL-Chirp3-HD-${vn}`;
  const v = VOICES[q("v")] ? q("v") : vn || "1";
  let text = "", name = "";
  if (q("test")) {
    const n = VOICES[q("test")] ? q("test") : v;
    text = `קול מספר ${NUM[n]}. בעוד עשר דקות, סוף זמן קריאת שמע.`;
    name = `${VOICES[n]}_test.mp3`;
    return await serve(text, VOICES[n], name);
  }
  const b = MIN[q("b")] ? q("b") : "10";
  const z = q("z");
  if (!NAMES[z]) return json({ ok: false, error: "z לא מוכר" }, 400);
  text = `בעוד ${MIN[b]}, ${NAMES[z]}.`;
  name = `${VOICES[v]}_${b}_${z}.mp3`;
  return await serve(text, VOICES[v], name);
});

async function serve(text: string, voice: string, name: string) {
  const c = await fromStore(name);
  if (c && c.length > 500) return mp3(c, "cache");
  if (!KEY) return json({ ok: false, error: "חסר GOOGLE_TTS_KEY ב-Secrets" }, 503);
  try {
    const b = await synth(text, voice);
    await toStore(name, b);
    return mp3(b, "google");
  } catch (e) {
    return json({ ok: false, error: String((e as Error).message || e) }, 502);
  }
}
