// Service worker: ทำให้ติดตั้งเป็นแอปบนมือถือได้ และเปิดหน้าแอปได้เร็วขึ้น
// เลขเวอร์ชันด้านล่างเซิร์ฟเวอร์ใส่ให้อัตโนมัติตอนส่งไฟล์ (ดู app/server/m90_web_pages.py) · ไม่ต้องแก้เอง
const CACHE = "pc-shell-auto";
const SHELL = ["/manifest.webmanifest", "/icon-192.png", "/icon-512.png"];
/* เก็บหน้าเว็บพร้อม CSS/JS ของหน้านั้นให้ครบก่อน แล้วค่อยเก็บตัวหน้า
   (เดิมเก็บแต่ตัวหน้า → เปิดแอปครั้งแรกหลังอัปเดต ได้หน้าใหม่ที่ยังไม่มีโปรแกรม ค้างเป็นหน้าว่างจนกว่าจะโหลดเสร็จ) */
async function putPage(c, key, r) {
  const html = await r.clone().text(), urls = [...new Set(html.match(/\/app\/\w+\.(?:js|css)\?v=\w+/g) || [])];
  await Promise.all(urls.map(async u => { if (await c.match(u, { ignoreVary: true })) return;
    const x = await fetch(u); if (!x.ok) throw new Error(u); await c.put(u, x); }));
  await c.put(key, r);
}
async function addPage(c, key) { const r = await fetch(key, { cache: "no-cache" }); if (!r.ok) throw new Error(key); await putPage(c, key, r); }
self.addEventListener("install", e => { e.waitUntil((async () => {
  const usedRetort = await caches.match("/app/retort.js", { ignoreSearch: true, ignoreVary: true });  // เครื่องที่เคยเปิดหน้า Retort เท่านั้น (ไม่เปลืองเน็ตคนที่ไม่ใช้)
  const c = await caches.open(CACHE);
  await Promise.all([c.addAll(SHELL), addPage(c, "/"), usedRetort && addPage(c, "/retort.html")]);
  await self.skipWaiting();  // โหลดครบแล้วค่อยสลับ · ระหว่างนี้ใช้เวอร์ชันเดิมที่มีครบในเครื่องไปก่อน
})()); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  // /api = ข้อมูลสด, /uploads และ /t (รูปย่อ) ให้เบราว์เซอร์จำเองตาม Cache-Control (ไม่โหลดซ้ำ)
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/uploads/") || url.pathname.startsWith("/t/") || url.pathname.startsWith("/fonts/")) return;
  // CSS/JS ของหน้าเว็บ (/app/index.js?v=…): ชื่อมีเลขเวอร์ชันตามเนื้อหา → ใช้ของที่จำไว้ได้เลย ไม่ต้องถามเซิร์ฟเวอร์
  // (หน้าเว็บที่จำไว้จะได้ CSS/JS เวอร์ชันที่คู่กันเสมอ · เวอร์ชันใหม่มากับหน้าเว็บใหม่)
  if (url.pathname.startsWith("/app/") && url.searchParams.get("v")) {
    e.respondWith(caches.open(CACHE).then(c => c.match(e.request, { ignoreVary: true }).then(hit => hit || fetch(e.request).then(r => { if (r.ok) e.waitUntil(c.put(e.request, r.clone()).catch(() => {})); return r; }))));
    return;
  }
  // หน้า Retort: เปิดจากที่จำไว้ในเครื่องทันที (ไม่ต้องรอเน็ต) แล้วโหลดเวอร์ชันล่าสุดเก็บไว้เบื้องหลัง
  // ถ้าเวอร์ชันบนเซิร์ฟเวอร์เปลี่ยน → บอกหน้าเว็บให้ขึ้นแถบ "มีเวอร์ชันใหม่ · แตะเพื่อโหลดใหม่"
  // หน้าหลัก (/) ใช้วิธีเดียวกัน: เปิดทันทีจากเครื่อง ไม่ต้องรอดาวน์โหลดหน้าเว็บทุกครั้ง
  if (url.pathname === "/retort.html" || url.pathname === "/" || url.pathname === "/index.html") {
    const key = url.pathname === "/retort.html" ? "/retort.html" : "/", cacheP = caches.open(CACHE), oldP = cacheP.then(c => c.match(key));
    const tag = r => r.headers.get("etag") || r.headers.get("last-modified") || "";
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const tell = () => self.clients.matchAll({ type: "window" }).then(cs => cs
      .filter(c => { const p = new URL(c.url).pathname; return p === key || (key === "/" && p === "/index.html"); }).forEach(c => c.postMessage({ type: "page-updated" })));
    const netP = fetch(e.request, { cache: "no-cache" });
    const keep = netP.then(async r0 => {
      if (!r0.ok) return;
      const r = r0.clone(), c = await cacheP, old = await oldP; await putPage(c, key, r);
      if (old && tag(old) !== tag(r)) { await wait(1500); await tell(); await wait(3500); await tell(); }
    });
    e.waitUntil(keep.catch(() => {}));
    e.respondWith(oldP.then(old => old || netP).catch(() => netP).catch(() => Response.error()));
    return;
  }
  // network-first: ได้เวอร์ชันใหม่เสมอเมื่อออนไลน์ ถ้าเน็ตหลุดใช้ของใน cache
  // ถ้าเน็ตช้าเกิน 3 วินาที เปิดจากที่จำไว้ก่อน (เวอร์ชันใหม่จะได้ในครั้งถัดไป)
  const net = fetch(e.request, {cache: "no-cache"}).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return r;
  });
  const fallback = () => caches.match(e.request).then(r => r || caches.match("/"));
  e.respondWith(new Promise(resolve => {
    let done = false;
    const t = setTimeout(() => fallback().then(r => { if (r && !done) { done = true; resolve(r); } }), 3000);
    net.then(r => { if (!done) { done = true; clearTimeout(t); resolve(r); } })
       .catch(() => fallback().then(r => { if (!done) { done = true; clearTimeout(t); resolve(r || Response.error()); } }));
  }));
});