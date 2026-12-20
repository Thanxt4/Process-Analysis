/* ---------- เก็บข้อความที่พิมพ์ค้างไว้ (ใช้ร่วมหน้าหลักและหน้า Retort) ----------
   ปัญหาเดิม: ข้อมูลที่กรอกไว้อยู่ในหน้าจอ/ตัวแปรในหน้าเว็บเท่านั้น → ถ้าไปทำอย่างอื่นแล้วหน้าถูกวาดใหม่ / เปิดฟอร์มเดิมซ้ำ /
   กดแท็บเดิมซ้ำ / เบราว์เซอร์มือถือปิดหน้าที่พับอยู่ทิ้ง (iPhone/Android) / ออกจากระบบหมดเวลา → ข้อความที่พิมพ์หายหมด
   วิธีแก้: จดลงในเครื่องนี้ (localStorage) ระหว่างพิมพ์ แล้วคืนให้เองเมื่อกลับมาเปิดฟอร์มเดิม · ล้างทิ้งเมื่อบันทึกสำเร็จ · เก็บไม่เกิน 36 ชม.
   DK.save / load / clear / later(key, getter) = ใช้เก็บทั้งฟอร์ม · DK.fields.start({skip}) = เก็บช่องพิมพ์ทั่วไปให้อัตโนมัติ (คอมเมนต์ ตอบกลับ แชท ติดตามเรื่อง ฯลฯ) */
const DK = (() => {
  const NS = "pc_dk:" + location.pathname + ":", MAX_AGE = 36 * 3600e3;
  const K = k => NS + (DK.who() || "") + ":" + k;
  const ls = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } }, del: k => { try { localStorage.removeItem(k); } catch {} } };
  const pend = new Map();  // key -> {t, get}
  const save = (key, v) => { if (v === undefined) return; if (v === null) return clear(key); ls.set(K(key), JSON.stringify({ t: Date.now(), v })); };
  const load = key => { const raw = ls.get(K(key)); if (!raw) return null; try { const o = JSON.parse(raw); if (o && Date.now() - o.t < MAX_AGE) return o.v; } catch {} ls.del(K(key)); return null; };
  const clear = key => { const p = pend.get(key); if (p) clearTimeout(p.t); pend.delete(key); ls.del(K(key)); };
  const run = key => { const p = pend.get(key); if (!p) return; clearTimeout(p.t); pend.delete(key); let v = null; try { v = p.get(); } catch {} save(key, v); };
  /* later: จดแบบหน่วงเวลา (ไม่จดทุกตัวอักษร) · getter คืน null = ไม่มีอะไรต้องเก็บ (ล้างของเดิม) · คืน undefined = ไม่ต้องทำอะไร */
  const later = (key, get, ms = 500) => { const p = pend.get(key); if (p) clearTimeout(p.t); pend.set(key, { get, t: setTimeout(() => run(key), ms) }); };
  const flush = () => [...pend.keys()].forEach(run);  // หน้ากำลังถูกซ่อน/ปิด: จดทันที ไม่รอเวลาหน่วง
  addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", () => { if (document.hidden) flush(); });
  /* ลบของเก่าที่เกินอายุ (ไม่ให้ค้างในเครื่อง) */
  try { for (let i = localStorage.length - 1; i >= 0; i--) { const k = localStorage.key(i); if (k && k.startsWith("pc_dk:")) { const o = JSON.parse(localStorage.getItem(k) || "null"); if (!o || Date.now() - o.t > MAX_AGE) localStorage.removeItem(k); } } } catch {}
  return { who: () => "", save, load, clear, later, flush };
})();

/* ช่องพิมพ์ทั่วไป: จดอัตโนมัติ + คืนค่าเมื่อช่องเดิมถูกวาดขึ้นมาใหม่
   - จำเฉพาะช่องที่ค่าต่างจากค่าเริ่มต้นของช่อง (defaultValue) → ช่องที่หน้าเติมค่าจากฐานข้อมูลให้ ก็ใช้ได้
   - ส่ง/บันทึกสำเร็จแล้วหน้าจะล้างช่อง (ตั้งค่าเป็น "" หรือวาดใหม่) → ล้างที่จดไว้ด้วย ไม่ให้ข้อความที่ส่งไปแล้วกลับมาอีก */
DK.fields = (() => {
  let opt = {}, on = false;
  const tracked = new Map(), sent = new Map();  // key -> element · key -> เวลาที่กดปุ่มทั้งที่ช่องมีข้อความ
  const proto = { INPUT: HTMLInputElement.prototype, TEXTAREA: HTMLTextAreaElement.prototype };
  const desc = { INPUT: Object.getOwnPropertyDescriptor(proto.INPUT, "value"), TEXTAREA: Object.getOwnPropertyDescriptor(proto.TEXTAREA, "value") };
  const nativeSet = (el, v) => desc[el.tagName].set.call(el, v);
  const nth = el => { const a = el.closest("[id]"); if (!a) return ""; return a.id + "#" + [...a.querySelectorAll(el.tagName)].indexOf(el); };
  const keyOf = el => {
    if (!el || !el.tagName || !desc[el.tagName]) return "";
    if (el.tagName === "INPUT" && !/^(text|tel|number)$/i.test(el.getAttribute("type") || "text")) return "";
    if (el.readOnly || el.disabled || el.closest("[data-nodraft]")) return "";
    if (/ค้นหา|search/i.test(el.placeholder || "") || /search|(^|-)q$/i.test(el.id || "")) return "";
    if (opt.skip && opt.skip(el)) return "";
    const data = [...el.attributes].filter(a => a.name.startsWith("data-") && a.value).map(a => a.name + "=" + a.value).join("&");
    const own = el.id || data;
    return own ? el.tagName[0] + ":" + own + (el.id ? "" : ":" + nth(el)) : el.tagName[0] + ":" + nth(el);  // ไม่มีทั้ง id/data → ใช้ตำแหน่งในกล่องที่มี id
  };
  const stash = el => { const k = keyOf(el); if (!k || k.endsWith(":")) return; tracked.set(k, el);
    if (el.value === el.defaultValue) DK.clear("f:" + k); else DK.later("f:" + k, () => (el.value === el.defaultValue ? null : { v: el.value, b: el.defaultValue })); };
  const restore = els => { let n = 0;
    els.forEach(el => { if (el._dkDone) return; const k = keyOf(el); if (!k || k.endsWith(":")) return; el._dkDone = true;
      const d = DK.load("f:" + k); if (!d || d.b !== el.defaultValue || el.value !== el.defaultValue || d.v === el.value) return;
      const at = sent.get(k); if (at && Date.now() - at < 8000) { DK.clear("f:" + k); sent.delete(k); return; }  // เพิ่งกดส่ง แล้วหน้าวาดช่องใหม่ = ส่งสำเร็จ ไม่ต้องคืนค่า
      nativeSet(el, d.v); tracked.set(k, el); n++;
      el.dispatchEvent(new Event("input", { bubbles: true })); });  // ให้โค้ดของหน้ารับรู้ค่าที่คืนมา (เช่น ตัวแปรที่เก็บข้อความของช่อง)
    if (n && typeof toast === "function") toast("คืนข้อความที่พิมพ์ค้างไว้ให้แล้ว"); };
  const scan = root => { if (root.nodeType !== 1) return []; const out = root.matches && root.matches("textarea, input") ? [root] : []; return out.concat([...root.querySelectorAll("textarea, input")]); };
  let q = [], qt = 0;
  const later = nodes => { q.push(...nodes); if (qt) return; qt = setTimeout(() => { qt = 0; const els = [...new Set(q)]; q = []; restore(els.filter(e => e.isConnected)); }, 60); };
  const sweep = () => { tracked.forEach((el, k) => { if (!el.isConnected) { tracked.delete(k); return; } if (el.value === el.defaultValue) { DK.clear("f:" + k); tracked.delete(k); } }); };
  const start = (o = {}) => { if (on) return; on = true; opt = o;
    document.addEventListener("input", e => stash(e.target), true);
    /* ตั้งค่าช่องด้วยโค้ดเป็น "" (หลังส่งข้อความ) → ล้างที่จดไว้ */
    ["INPUT", "TEXTAREA"].forEach(t => Object.defineProperty(proto[t], "value", { configurable: true, enumerable: desc[t].enumerable, get: desc[t].get,
      set(v) { desc[t].set.call(this, v); if (v === "" || v === this.defaultValue) { const k = keyOf(this); if (k) { DK.clear("f:" + k); tracked.delete(k); } } } }));
    /* กดปุ่ม/ส่งฟอร์ม: จำไว้ว่าช่องไหนมีข้อความตอนกด · อีก 1.5 วินาทีช่องที่ว่างแล้ว = ส่งสำเร็จ → ล้างที่จดไว้ */
    const act = () => { tracked.forEach((el, k) => { if (el.isConnected && el.value !== el.defaultValue) sent.set(k, Date.now()); }); setTimeout(sweep, 1500); };
    document.addEventListener("click", e => { if (e.target.closest && e.target.closest("button, [role=button], input[type=submit]")) act(); }, true);
    document.addEventListener("submit", act, true);
    new MutationObserver(ms => { const nodes = []; ms.forEach(m => m.addedNodes.forEach(n => nodes.push(...scan(n)))); if (nodes.length) later(nodes); }).observe(document.body || document.documentElement, { childList: true, subtree: true });
    later(scan(document.body)); };
  return { start };
})();
