// בס"ד · נתי SAFE · nsf-pdf · תיקון מהיר של PDF (עוזר לנתבוט) · v1.0 · 14.12.26
// פונקציה נפרדת כדי שהספריות הכבדות לא ינפחו את הבוט עצמו.
//   POST {action:"items", pdf:<base64>}                    → {items:[{i,page,str,x,y,w,size,dir,bold}]}
//   POST {action:"apply", pdf:<base64>, items, edits}       → {pdf:<base64>}
// אבטחה: כותרת x-key = SUPABASE_SERVICE_ROLE_KEY (רק הבוט יודע אותו).
// @ts-nocheck
import { getDocumentProxy } from "npm:unpdf@0.12.1";
import { PDFDocument, rgb, StandardFonts } from "npm:pdf-lib@1.17.1";
import fontkit from "npm:@pdf-lib/fontkit@1.1.1";

const KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const FONT = "https://nati-safe-systems.github.io/screen/fonts/LiberationSans-Regular.ttf";
const FONT_B = "https://nati-safe-systems.github.io/screen/fonts/LiberationSans-Bold.ttf";
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
function b64(u: Uint8Array) { let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); }
let FONTS: any = null;
async function fonts() {
  if (FONTS) return FONTS;
  const [a, b] = await Promise.all([fetch(FONT), fetch(FONT_B)]);
  FONTS = { reg: a.ok ? new Uint8Array(await a.arrayBuffer()) : null, bold: b.ok ? new Uint8Array(await b.arrayBuffer()) : null };
  return FONTS;
}
function bidiVisual(s: string) {
  if (!/[֐-׿]/.test(s)) return s;
  const M: Record<string, string> = { "(": ")", ")": "(", "[": "]", "]": "[", "{": "}", "}": "{", "<": ">", ">": "<" };
  const runs = s.match(/[A-Za-z0-9₪%][A-Za-z0-9:.\/\-+%,₪']*|[^A-Za-z0-9₪%]+/g) ?? [s];
  return runs.reverse().map((r) => /^[A-Za-z0-9₪%]/.test(r) ? r : [...r].reverse().map((c) => M[c] ?? c).join("")).join("");
}
async function items(bytes: Uint8Array) {
  const doc = await getDocumentProxy(bytes.slice());
  const out: any[] = [];
  for (let p = 1; p <= Math.min(doc.numPages, 10); p++) {
    const pg = await doc.getPage(p); const tc = await pg.getTextContent();
    for (const it of tc.items as any[]) {
      if (!String(it.str ?? "").trim()) continue;
      const [a, b, , d, e, f] = it.transform; const size = Math.hypot(a, b) || Math.abs(d) || it.height || 10;
      const fam = String(tc.styles?.[it.fontName]?.fontFamily ?? "") + " " + String(it.fontName ?? "");
      out.push({ i: out.length + 1, page: p - 1, str: it.str, x: e, y: f, w: it.width, size, dir: it.dir, bold: /bold|black|heavy/i.test(fam) });
    }
  }
  return out;
}
const hex = (h: string, d: number[]) => { const m = String(h ?? "").match(/^#?([0-9a-f]{6})$/i); if (!m) return rgb(d[0], d[1], d[2]); const n = parseInt(m[1], 16); return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255); };
async function apply(bytes: Uint8Array, its: any[], edits: any[]) {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  doc.registerFontkit(fontkit);
  const F = await fonts();
  const fReg = F.reg ? await doc.embedFont(F.reg, { subset: false }) : await doc.embedFont(StandardFonts.Helvetica);
  const fBold = F.bold ? await doc.embedFont(F.bold, { subset: false }) : fReg;
  for (const e of edits) {
    const it = its[e.item - 1]; if (!it) continue;
    const pg = doc.getPage(it.page); const font = it.bold ? fBold : fReg;
    const vis = bidiVisual(String(e.text)); let size = it.size; let tw = font.widthOfTextAtSize(vis, size);
    const room = Math.max(it.w * 1.25, it.w + size); if (tw > room) { size = size * room / tw; tw = font.widthOfTextAtSize(vis, size); }
    pg.drawRectangle({ x: it.x - 1.5, y: it.y - it.size * 0.28, width: Math.max(it.w, tw) + 3, height: it.size * 1.22, color: hex(e.bg, [1, 1, 1]) });
    const rtl = it.dir === "rtl" || /[֐-׿]/.test(String(e.text));
    pg.drawText(vis, { x: rtl ? it.x + it.w - tw : it.x, y: it.y, size, font, color: hex(e.color, [0, 0, 0]) });
  }
  return new Uint8Array(await doc.save());
}
Deno.serve(async (req) => {
  const j = (o: any, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json" } });
  if (req.method === "GET") return j({ ok: true, name: "nsf-pdf", ver: "1.0" });
  if (!KEY || req.headers.get("x-key") !== KEY) return j({ ok: false, err: "key" }, 403);
  try {
    const b = await req.json(); const bytes = unb64(String(b.pdf ?? ""));
    if (b.action === "items") return j({ ok: true, items: await items(bytes) });
    if (b.action === "apply") return j({ ok: true, pdf: b64(await apply(bytes, b.items ?? [], b.edits ?? [])) });
    return j({ ok: false, err: "action" }, 400);
  } catch (e) { return j({ ok: false, err: String((e as Error)?.message ?? e) }, 200); }
});
