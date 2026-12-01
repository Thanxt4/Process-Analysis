/* ---------- state ---------- */
// ชื่อผู้บันทึก ใช้ชื่อเดียวกับฟอร์มตรวจพื้นที่ (เก็บในเครื่องนี้)
function getName() { try { const v = localStorage.getItem("pc_inspector"); if (v) return v; } catch {} const m = document.cookie.match(/(?:^|; )pc_name=([^;]*)/); return m ? decodeURIComponent(m[1]) : ""; }
function setName(n) { n = (n || "").trim().slice(0, 60); try { localStorage.setItem("pc_inspector", n); } catch {} document.cookie = `pc_name=${encodeURIComponent(n)}; max-age=${60*60*24*400}; path=/; samesite=lax`; }
const S = {
  user: getName(),
  view: MY.p.home || "log", viewAuto: false,  // เปิดหน้านี้ใหม่ทุกครั้ง เริ่มที่แท็บ บันทึก เสมอ (ถ้าแท็บบันทึกถูกซ่อน ใช้แท็บหน้าแรกจากการตั้งค่า)
  items: {}, config: migrate(null)[0],
  pin: "", canAdmin: lsGet("rt_role", "") === "sup", loaded: false, role: lsGet("rt_role", ""),
  draft: null, editingId: null,
  f: lsGet("rt_filter", { range: "30", from: "", to: "", cat: "all", retort: "all", metric: "count" }),
  charts: {}
};
function setSync(ok) { const s = $("#sync"); s.classList.toggle("on", !!ok); $("#syncTxt").textContent = ok ? "ซิงก์แล้ว" : "ออฟไลน์"; }
let _catArr = null, _catMap = null;  // หาหัวข้อจาก id แบบ Map (เดิมไล่หาทั้งรายการทุกครั้ง)
const catById = id => { const a = (S.config && S.config.categories) || []; if (a !== _catArr || _catMap.size !== a.length) { _catArr = a; _catMap = new Map(a.map(c => [c.id, c])); } return _catMap.get(id); };
// อันดับหัวข้อ (ใช้ทำสี) คำนวณครั้งเดียวต่อการวาดหน้า — ล้างค่าใน render() · เดิมคำนวณใหม่ทุกแถวของรายการ ทำให้หน้ารายการช้า
let RANK = null, RANK_COLOR = null;
function catRank() {
  if (RANK) return RANK;
  const m = {}; Object.values(S.items).forEach(x => m[x.category] = (m[x.category] || 0) + 1);
  const order = new Map(S.config.categories.map((c, i) => [c.id, i]));
  return RANK = S.config.categories.map(c => c.id).sort((a, b) => (m[b] || 0) - (m[a] || 0) || order.get(a) - order.get(b));
}
const catColor = id => { if (!RANK_COLOR) { RANK_COLOR = new Map(); catRank().slice(0, 5).forEach((k, i) => RANK_COLOR.set(k, SERIES[i])); } return RANK_COLOR.get(id) || OTHER; };

async function api(url, opt) {
  const r = await fetch(url, opt);
  if (!r.ok) { let m = r.statusText; try { m = (await r.json()).detail || m; } catch {} const e = new Error(m); e.status = r.status; throw e; }
  return r.json();
}
const jpost = (url, body) => api(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
async function saveItem(x) {
  x.updatedBy = S.user;
  // Process Deviation: จำเวลา/ผู้ที่ออกครั้งแรก (ใช้แจ้งเตือนหัวหน้า)
  if (isPD(x) && !x.values.ir_pdat) { x.values = Object.assign({}, x.values, { ir_pdat: String(Date.now()), ir_pdby: S.user || "" }); }
  try { const r = await jpost("/api/retort/problems", x); S.items[x.id] = normItem(r.item); setSync(true); return true; }
  catch (e) { if (e.status === 401) { showLock(true); return false; } setSync(false); toast("บันทึกไม่สำเร็จ: " + e.message); return false; }
}
async function deleteItem(id, st = {}) {
  let pin = st.pin || "";
  for (let k = 0; k < 2; k++) {
    try { await api(`/api/retort/problems/${encodeURIComponent(id)}?pin=${encodeURIComponent(pin)}`, { method: "DELETE" }); delete S.items[id]; st.pin = pin; return true; }
    catch (e) { if (e.status === 403 && k === 0 && !st.pin) { pin = prompt("ใส่ PIN ผู้ดูแลเพื่อลบ") || ""; if (!pin) return false; continue; } toast(e.message); return false; }
  }
}
async function saveConfig() {
  if (!S.canAdmin && !S.pin) return false;
  try { const r = await jpost("/api/retort/config", { pin: S.pin, config: S.config }); S.config = migrate(r.config)[0]; setSync(true); return true; }
  catch (e) { toast("บันทึกการตั้งค่าไม่สำเร็จ: " + e.message); if (e.status === 403) { S.canAdmin = false; S.pin = ""; } return false; }
}
let lastSync = 0;
