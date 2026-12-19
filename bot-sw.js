// בס"ד · נתי SAFE · ממשק ניהול נתבוט · Service Worker · v1.11 · 14.12.26
// הממשק עצמו נשמר לפתיחה מהירה; נתונים מהשרת (Supabase) לעולם לא נשמרים — תמיד טריים.
const C = "nsf-bot-v1.25";
const FILES = ["bot.html", "bot-manifest.json", "bot-icon-192.png", "bot-icon-512.png"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(C).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("nsf-bot-") && k !== C).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;   // קריאות לשרת — ישר לרשת
  // רשת קודם (תמיד הגרסה החדשה), ובלי רשת — מהמטמון
  e.respondWith(fetch(e.request).then((r) => { const cp = r.clone(); caches.open(C).then((c) => c.put(e.request, cp)); return r; }).catch(() => caches.match(e.request)));
});
