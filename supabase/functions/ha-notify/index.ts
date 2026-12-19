// נתי SAFE · ha-notify · Home Assistant → וואטסאפ לנתי דרך נתבוט · v1.0 · 19.12.26
// POST /functions/v1/ha-notify · כותרת x-ha-key · גוף {"to":"972527171280","text":"..."}
// כל הלוגיקה (בדיקת המפתח, שליחה, תבנית מחוץ ל-24 שעות) יושבת בנתבוט — כאן רק מעבירים אליו.
const SB_URL = Deno.env.get("SUPABASE_URL") ?? "https://cxtrrejclkhqhkqbicmz.supabase.co";
Deno.serve(async (req) => {
  if (req.method === "GET") return new Response(JSON.stringify({ ok: true, name: "ha-notify", ver: "1.0" }), { headers: { "Content-Type": "application/json" } });
  const r = await fetch(`${SB_URL}/functions/v1/nsf-wa?ha=1`, {
    method: req.method,
    headers: { "Content-Type": "application/json", "x-ha-key": req.headers.get("x-ha-key") ?? "" },
    body: await req.text(),
  }).catch((e) => new Response(JSON.stringify({ ok: false, err: "הבוט לא זמין: " + String(e) }), { status: 502 }));
  return new Response(await r.text(), { status: r.status, headers: { "Content-Type": "application/json" } });
});
