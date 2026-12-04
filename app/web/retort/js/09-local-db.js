/* ---------- จำข้อมูลไว้ในเครื่อง (IndexedDB): เข้าหน้าแล้วแสดงทันที แล้วค่อยซิงก์เฉพาะส่วนที่เปลี่ยนจากเซิร์ฟเวอร์ ---------- */
const IDB = (() => {
  let dbp = null;
  const open = () => dbp || (dbp = new Promise((res, rej) => {
    const r = indexedDB.open("retort", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("kv"); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  }));
  const tx = (mode, fn) => open().then(db => new Promise((res, rej) => {
    const t = db.transaction("kv", mode), q = fn(t.objectStore("kv"));
    t.oncomplete = () => res(q && q.result); t.onerror = t.onabort = () => rej(t.error);
  }));
  return { get: k => tx("readonly", st => st.get(k)).catch(() => null), set: (k, v) => tx("readwrite", st => st.put(v, k)).catch(() => {}) };
})();
const CACHE_V = 1;
let cacheSig = "", cacheT = 0;
const dataSig = () => { let n = 0, m = 0; for (const k in S.items) { n++; m = Math.max(m, S.items[k].updatedAt || 0); } return `${n}:${m}:${S.config.updatedAt || 0}`; };
async function loadCache() {  // คืนค่า true ถ้ามีข้อมูลที่จำไว้
  if (Object.keys(S.items).length) return true;
  const c = await IDB.get("data");
  if (!c || c.v !== CACHE_V || !c.items || Object.keys(S.items).length) return false;
  S.items = c.items; if (c.config) S.config = migrate(c.config)[0];
  lastSync = c.lastSync || 0; S.loaded = true; cacheSig = dataSig(); return true;
}
function persistSoon() {  // บันทึกลงเครื่องหลังข้อมูลเปลี่ยน (รวบหลายครั้งเป็นครั้งเดียว)
  if (!S.loaded || !S.role) return;
  clearTimeout(cacheT);
  cacheT = setTimeout(() => { if (!S.role) return; const sig = dataSig(); if (sig === cacheSig) return; cacheSig = sig; IDB.set("data", { v: CACHE_V, items: S.items, config: S.config, lastSync }); }, 800);
}
let authEpoch = 0;  // เปลี่ยนทุกครั้งที่เข้า/ออกจากระบบ → ผลซิงก์ที่ค้างอยู่จากก่อนหน้าจะถูกทิ้ง
async function syncAll(full) {
  const ep = authEpoch;
  try {
    const r = await api("/api/retort?since=" + (full ? 0 : lastSync));
    if (ep !== authEpoch) return;
    let ch = false;
    if (r.config) { const [c] = migrate(r.config); if ((c.updatedAt || 0) !== (S.config.updatedAt || 0)) { S.config = c; ch = true; } }
    if (full) { S.items = {}; ch = true; }
    r.items.forEach(x => { normItem(x); const loc = S.items[x.id]; if (!loc || (x.updatedAt || 0) > (loc.updatedAt || 0)) { S.items[x.id] = x; ch = true; } });
    const alive = new Set(r.ids); Object.keys(S.items).forEach(id => { if (!alive.has(id)) { delete S.items[id]; ch = true; } });
    if (!full && r.ids.some(id => !S.items[id])) return syncAll(true);  // ข้อมูลในเครื่องไม่ครบ → โหลดใหม่ทั้งหมด
    let rc = false;  // เพิ่งเข้าระบบ / บทบาทเปลี่ยน (เช่น บัญชี EN เข้าได้เลย) → วาดแท็บใหม่ทันที
    if (r.role && r.role !== S.role) { setRole(r.role); ch = rc = true; }
    if (r.role && !$("#lock").classList.contains("hide")) { showLock(false); ch = rc = true; }
    lastSync = r.now; S.loaded = true; setSync(true);
    if (rc && !$("#modalRoot").innerHTML) { if (document.activeElement) document.activeElement.blur(); render(); }
    if (ch) { softRender(); persistSoon(); if (typeof pdNotify === "function") pdNotify(); }
  } catch (e) { if (ep !== authEpoch) return; if (e.status === 401) { setRole(""); showLock(true); return; } setSync(false); if (!S.loaded) { S.loaded = true; softRender(); } }
}
