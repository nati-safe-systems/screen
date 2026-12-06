// בס"ד
// נתי SAFE · nsf-tts · v1.1 · 07.12.26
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

const VER = "1.2";
const MALE = ["Achird","Algenib","Algieba","Alnilam","Charon","Enceladus","Fenrir","Iapetus","Orus","Puck","Rasalgethi","Sadachbia","Sadaltager","Schedar","Umbriel","Zubenelgenubi"];
const SB = Deno.env.get("SUPABASE_URL") || "";
const SR = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const KEY = Deno.env.get("GOOGLE_TTS_KEY") || "";
const BUCKET = "tts";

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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const u = new URL(req.url);
  const q = (k: string) => (u.searchParams.get(k) || "").trim();

  if (q("list")) {
    if (!KEY) return json({ ok: false, error: "חסר GOOGLE_TTS_KEY" }, 503);
    const r = await fetch(`https://texttospeech.googleapis.com/v1/voices?languageCode=he-IL&key=${encodeURIComponent(KEY)}`);
    const j = await r.json().catch(() => ({}));
    const vs = (j.voices || []).map((v: { name: string; ssmlGender: string }) => `${v.name} · ${v.ssmlGender === "MALE" ? "גבר" : v.ssmlGender === "FEMALE" ? "אישה" : v.ssmlGender}`);
    return json({ ok: r.ok, count: vs.length, voices: vs, error: j?.error?.message });
  }
  if (q("ping")) return json({ ok: true, ver: VER, key: !!KEY, store: !!SR, voices: VOICES });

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
