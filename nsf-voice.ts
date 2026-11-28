// =====================================================================
// נתי SAFE · nsf-voice · v1.0 · 29.11.26
// ---------------------------------------------------------------------
// מקבל בקשה בעברית חופשית ("מחר מנחה בשטיבל ב׳ ב-16:10") ומחזיר
// הצעת שינויים מסודרת. לא שומר כלום! השמירה נעשית רק אחרי שהגבאי
// מאשר בממשק (הפונקציה nsf_voice_apply במסד הנתונים).
//
// סוד נדרש ב-Supabase → Edge Functions → Secrets:
//   ANTHROPIC_API_KEY = המפתח מ-platform.claude.com
// =====================================================================

const MODEL = "claude-sonnet-5-5";
const AK = Deno.env.get("ANTHROPIC_API_KEY") ?? "";
const SB_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SB_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const out = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { ...CORS, "Content-Type": "application/json" } });

async function sb(path: string, body?: unknown) {
  const r = await fetch(SB_URL + "/rest/v1/" + path, {
    method: body === undefined ? "GET" : "POST",
    headers: { apikey: SB_KEY, Authorization: "Bearer " + SB_KEY, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!r.ok) throw new Error("db " + r.status + " " + (await r.text()).slice(0, 200));
  return r.json();
}

const PRAYERS: Record<string, string> = { selichot: "סליחות", shacharit: "שחרית", mussaf: "מוסף", mincha: "מנחה", arvit: "ערבית", maariv: "מעריב", other: "אחר" };
const DAYT: Record<string, string> = { all: "כל הימים", weekday: "ימי חול א׳-ה׳", friday: "ערב שבת", shabbat: "שבת", erev_yomtov: "ערב יום טוב", yomtov: "יום טוב", chol_hamoed: "חול המועד" };
const ZM: Record<string, string> = { alot: "עלות השחר", netz: "הנץ החמה", szks: "סוף זמן ק״ש", chatzot: "חצות היום", mincha_gedola: "מנחה גדולה", mincha_ketana: "מנחה קטנה", plag: "פלג המנחה", candle: "הדלקת נרות", shkia: "שקיעה", tzeit: "צאת הכוכבים", rt: "רבינו תם", chatzot_layla: "חצות הלילה" };
const DOW = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"];

const TOOL = {
  name: "propose_changes",
  description: "הצעת שינויים ללוח המניינים / הודעות. הגבאי יאשר לפני שמירה.",
  input_schema: {
    type: "object",
    properties: {
      ops: {
        type: "array",
        items: {
          type: "object",
          properties: {
            op: { type: "string", enum: ["once", "skip_once", "set_time", "set_rel", "set_text", "deactivate", "activate", "add", "announce"] },
            id: { type: "string", description: "מזהה המניין הקיים (מהרשימה)" },
            date: { type: "string", description: "YYYY-MM-DD — לשינוי/ביטול חד-פעמי" },
            time: { type: "string", description: "HH:MM" },
            zman: { type: "string", enum: Object.keys(ZM) },
            offset: { type: "integer", description: "דקות ביחס לזמן (שלילי = לפני)" },
            text: { type: "string" },
            prayer: { type: "string", enum: Object.keys(PRAYERS) },
            room_id: { type: "string" },
            day_type: { type: "string", enum: Object.keys(DAYT) },
            label: { type: "string" },
            date_from: { type: "string" },
            date_to: { type: "string" },
            title: { type: "string" },
            body: { type: "string" },
            why: { type: "string", description: "תיאור קצר בעברית של השינוי, לגבאי" },
          },
          required: ["op", "why"],
        },
      },
      question: { type: "string", description: "אם הבקשה לא ברורה — שאלה אחת קצרה לגבאי, ואז ops ריק" },
    },
    required: ["ops"],
  },
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    if (!AK) return out({ ok: false, err: "חסר מפתח ANTHROPIC_API_KEY בסודות של Supabase" });
    const { token, site_id, text } = await req.json();
    if (!token || !site_id || !text || String(text).length > 1500) return out({ ok: false, err: "בקשה לא תקינה" });

    const can = await sb("rpc/nsf_site_can", { p_token: token, p_site: String(site_id) });
    if (can !== true) return out({ ok: false, err: "אין הרשאה" });

    const sid = encodeURIComponent(String(site_id));
    const [rooms, rows] = await Promise.all([
      sb(`rooms?site_id=eq.${sid}&select=id,name,sort_order&order=sort_order`),
      sb(`prayer_times?site_id=eq.${sid}&select=id,room_id,prayer,mode,fixed_time,rel_zman,rel_offset_min,day_type,label,time_text,date_from,date_to,active,interval_min&order=sort_order`),
    ]);
    const roomName = (id: string | null) => (rooms.find((r: { id: string }) => r.id === id)?.name) ?? "כל החדרים";

    // תאריכים — לפי שעון ישראל
    const il = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Jerusalem" }));
    const iso = (d: Date) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    const days: string[] = [];
    for (let i = 0; i < 9; i++) {
      const d = new Date(il.getFullYear(), il.getMonth(), il.getDate() + i);
      days.push(`${iso(d)} = יום ${DOW[d.getDay()]}${i === 0 ? " (היום)" : i === 1 ? " (מחר)" : ""}`);
    }
    const todayIso = iso(il);
    const live = rows.filter((r: { date_to: string | null }) => !r.date_to || r.date_to >= todayIso);
    const list = live.map((r: Record<string, unknown>) => {
      const when = r.time_text ? `טקסט "${r.time_text}"` :
        r.mode === "relative" ? `${r.rel_offset_min ?? 0} דק׳ ביחס ל${ZM[String(r.rel_zman)] ?? r.rel_zman}` :
        r.mode === "interval" ? `ברצף כל ${r.interval_min} דק׳` : String(r.fixed_time ?? "").slice(0, 5);
      return `${r.id} | ${PRAYERS[String(r.prayer)] ?? r.prayer} | ${roomName(r.room_id as string)} | ${when} | ${DAYT[String(r.day_type ?? "all")] ?? r.day_type}` +
        (r.label ? ` | תווית: ${r.label}` : "") + (r.date_from || r.date_to ? ` | בתאריכים ${r.date_from ?? "…"}–${r.date_to ?? "…"}` : "") +
        (r.active === false ? " | כבוי" : "");
    }).join("\n");

    const system = `אתה עוזר לגבאי בית כנסת לעדכן את לוח המניינים במערכת שלטים דיגיטליים.
הגבאי כותב או מקליט בקשה בעברית חופשית. אתה מחזיר הצעת שינויים דרך הכלי propose_changes. הגבאי יאשר לפני שמירה.

הימים הקרובים:
${days.join("\n")}

חדרים: ${rooms.map((r: { id: string; name: string }) => `${r.name} (${r.id})`).join(" · ") || "אין"}

המניינים הקיימים (מזהה | תפילה | חדר | זמן | ימים):
${list || "אין"}

כללים:
- "מחר", "ביום שלישי", "השבת", תאריך מסוים → שינוי חד-פעמי: op "once" עם id, date ו-time. לכמה ימים — op נפרד לכל יום.
- ביטול ליום מסוים ("אין מנחה מחר בשטיבל ב׳") → "skip_once".
- "מעכשיו", "מהיום והלאה", "קבוע", "תשנה את" בלי תאריך → שינוי קבוע: "set_time" (או "set_rel" לזמן יחסי כמו "20 דקות אחרי השקיעה": zman + offset).
- מניין חדש → "add" עם prayer, time או zman+offset, room_id, day_type (ואם רק לתאריכים — date_from/date_to).
- הודעה לציבור ("תכתוב שיש שיעור...") → "announce" עם title, body, date_from, date_to.
- התאם מניין לפי תפילה + חדר + שעה. אם יש כמה מניינים מתאימים ולא ברור לאיזה הכוונה — אל תנחש: החזר ops ריק ושאלה אחת קצרה ב-question.
- "במקום 16:30" עוזר לזהות את המניין המקורי.
- ערבית ומעריב — אותה תפילה; השתמש במה שקיים ברשימה.
- שעות בפורמט HH:MM (24 שעות). "ארבע ועשרה אחה״צ" = 16:10. "שבע וחצי בערב" = 19:30.
- בשדה why כתוב תיאור קצר וברור בעברית, כולל השעה הישנה והחדשה אם יש.
- אל תמציא מזהים. השתמש רק במזהים מהרשימה.`;

    const ar = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": AK, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({
        model: MODEL, max_tokens: 1500, system,
        tools: [TOOL], tool_choice: { type: "tool", name: "propose_changes" },
        messages: [{ role: "user", content: String(text) }],
      }),
    });
    const aj = await ar.json();
    if (!ar.ok) return out({ ok: false, err: "שגיאת Claude: " + (aj?.error?.message ?? ar.status) });
    const tu = (aj.content ?? []).find((c: { type: string }) => c.type === "tool_use");
    const res = tu?.input ?? { ops: [] };

    // בדיקת תקינות — רק מזהים וחדרים של האתר הזה
    const ids = new Set(rows.map((r: { id: string }) => String(r.id)));
    const rids = new Set(rooms.map((r: { id: string }) => String(r.id)));
    const HM = /^([01]\d|2[0-3]):[0-5]\d$/, DT = /^\d{4}-\d{2}-\d{2}$/;
    const ops = (res.ops ?? []).filter((o: Record<string, string>) => {
      if (o.id && !ids.has(String(o.id))) return false;
      if (o.room_id && !rids.has(String(o.room_id))) return false;
      if (o.time && !HM.test(o.time)) return false;
      if (o.date && (!DT.test(o.date) || o.date < todayIso)) return false;
      if (["once", "skip_once", "set_time", "set_rel", "set_text", "deactivate", "activate"].includes(o.op) && !o.id) return false;
      if (o.op === "once" && (!o.date || !o.time)) return false;
      return true;
    });
    return out({ ok: true, ops, question: res.question ?? "", dropped: (res.ops ?? []).length - ops.length });
  } catch (e) {
    return out({ ok: false, err: String((e as Error)?.message ?? e) });
  }
});
