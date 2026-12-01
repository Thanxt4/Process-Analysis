/* ---------- ใครออนไลน์ + แท็กชื่อ (@ชื่อ) ---------- */
const PPL = {users: []};
/* ชื่อ + แผนกต่อท้าย เช่น "Thanat QC" · แผนกมาจากบัญชีผู้ใช้ (จำไว้ในเครื่อง ให้แสดงได้ทันทีตอนเปิดแอป) */
let NDEPT = (() => { try{ return JSON.parse(localStorage.getItem("pc_ndept") || "{}"); }catch{ return {}; } })();
const nk = n => String(n || "").trim().replace(/\s+/g, " ").toLowerCase();
function nmd(n){ const d = NDEPT[nk(n)] || ""; return `${esc(n)}<span class="dpt d-${esc(d)}" data-nm="${esc(nk(n))}">${esc(d)}</span>`; }
function nmdSync(){
  const m = {}; PPL.users.forEach(u => { if(u.name && u.dept) m[nk(u.name)] = u.dept; });
  if(ME && ME.name && ME.dept) m[nk(ME.name)] = ME.dept;
  if(JSON.stringify(m) === JSON.stringify(NDEPT)) return; NDEPT = m;
  try{ localStorage.setItem("pc_ndept", JSON.stringify(m)); }catch{}
  document.querySelectorAll(".dpt[data-nm]").forEach(e => { const d = NDEPT[e.dataset.nm] || ""; e.textContent = d; e.className = "dpt d-" + d; });
}
const canReport = () => !ME || ME.dept === "QC";  // ส่ง/แก้ผลตรวจได้เฉพาะ QC
const PCOL = ["#2563eb", "#7c3aed", "#db2777", "#ea580c", "#16a34a", "#0891b2", "#4f46e5", "#b45309"];
const pcol = n => PCOL[[...String(n)].reduce((a, c) => a + c.charCodeAt(0), 0) % PCOL.length];
const pini = n => (String(n).trim().split(/\s+/)[0] || "?").slice(0, 2).toUpperCase();
const pago = u => u.online ? "ออนไลน์" : !u.seen ? "ยังไม่เคยเข้า" : (m => m < 60 ? `${Math.max(1, m)} นาทีที่แล้ว` : m < 1440 ? `${Math.round(m / 60)} ชม.ที่แล้ว` : `${Math.round(m / 1440)} วันที่แล้ว`)(Math.round((Date.now() - u.seen) / 6e4));
async function loadPpl(){
  if(!ME || document.hidden) return;
  try{ PPL.users = (await api("/api/presence")).users; nmdSync(); drawNames(); drawOnl(); if($("#pplBg").classList.contains("on")) drawPpl(); }catch{}
}
setInterval(loadPpl, 60000);
document.addEventListener("visibilitychange", () => { if(!document.hidden) loadPpl(); });
function drawOnl(){
  const on = PPL.users.filter(u => u.online), oth = on.filter(u => !u.me);
  $("#onBtn").hidden = !PPL.users.length;
  $("#onStk").innerHTML = (oth.length ? oth : on).slice(0, 3).map(u => `<i style="background:${pcol(u.name)}">${esc(pini(u.name))}</i>`).join("");
  $("#onTxt").innerHTML = `<span class="olw">ออนไลน์ </span>${on.length}`;
}
function drawPpl(){
  const q = $("#pplQ").value.trim().toLowerCase(), L = PPL.users.filter(u => !q || `${u.name} ${u.dept}`.toLowerCase().includes(q));
  const row = u => `<div class="ppl-r"><div class="pav" style="background:${pcol(u.name)}">${esc(pini(u.name))}<b class="${u.online ? "on" : ""}"></b></div>
    <div class="t"><b>${esc(u.name)}${u.me ? ` <span class="note" style="font-weight:400">(คุณ)</span>` : ""}<span class="ppl-d">${esc(u.dept)}</span></b><small class="${u.online ? "on" : ""}">${pago(u)}</small></div>
    ${u.me ? "" : `<button type="button" class="ppl-tag" data-tag="${esc(u.name)}">แท็ก @</button>`}</div>`;
  const on = L.filter(u => u.online), off = L.filter(u => !u.online);
  $("#pplList").innerHTML = (on.length ? `<div class="ppl-h">ออนไลน์ (${on.length})</div>` + on.map(row).join("") : "") + (off.length ? `<div class="ppl-h">ออฟไลน์ (${off.length})</div>` + off.map(row).join("") : "") || `<div class="empty">ไม่พบชื่อที่ค้นหา</div>`;
}
const pplClose = () => { $("#pplBg").classList.remove("on"); if(!document.querySelector(".sheet-bg.on")) document.body.style.overflow = ""; };
document.addEventListener("click", e => { const b = e.target.closest("[data-tagbtn]"); if(!b) return; e.stopPropagation();
  lastTag = b.dataset.for ? document.getElementById(b.dataset.for) : b.parentElement.querySelector("input,textarea"); $("#onBtn").click(); }, true);
$("#onBtn").onclick = () => { $("#pplQ").value = ""; drawPpl(); $("#pplBg").classList.add("on"); document.body.style.overflow = "hidden"; loadPpl(); };
$("#pplX").onclick = pplClose;
$("#pplBg").addEventListener("click", e => { if(e.target.id === "pplBg") pplClose(); });
$("#pplQ").addEventListener("input", drawPpl);
// ช่องที่พิมพ์ล่าสุด (ความคิดเห็น / ความคืบหน้า / สาเหตุ-การแก้ไข) → ปุ่มแท็กใส่ชื่อให้ตรงนั้น
const TAGGABLE = "#fuChatIn, [data-igtext], #cmText, #fuNote, #fuCause, #fuAct, [data-pdc], [data-pda], #pagesWrap textarea, #cause, #action, #remark";
let lastTag = null;
document.addEventListener("focusin", e => { if(e.target.matches && e.target.matches(TAGGABLE)) lastTag = e.target; });
function insTag(el, name, from){  // from = ตำแหน่ง @ ที่พิมพ์ค้างไว้ (ถ้ามี)
  const v = el.value, at = el.selectionStart ?? v.length, st = from ?? at, pre = v.slice(0, st), add = (pre && !/\s$/.test(pre) ? " " : "") + "@" + name + " ";
  el.value = pre + add + v.slice(at); const p = (pre + add).length; el.focus(); el.setSelectionRange(p, p); el.dispatchEvent(new Event("input", {bubbles: true}));
}
$("#pplList").addEventListener("click", async e => {
  const b = e.target.closest("[data-tag]"); if(!b) return; const n = b.dataset.tag;
  if(lastTag && lastTag.isConnected && lastTag.offsetParent && !lastTag.readOnly){ pplClose(); insTag(lastTag, n); toast(`แท็ก @${n} แล้ว · ส่งข้อความเพื่อแจ้งเตือน`); return; }
  try{ await navigator.clipboard.writeText("@" + n + " "); toast(`คัดลอก @${n} แล้ว · วางในช่องความคิดเห็นได้เลย`); }catch{ toast(`พิมพ์ @${n} ในช่องความคิดเห็นเพื่อแท็ก`); }
});
// พิมพ์ @ แล้วเลือกชื่อ
const MN = {el: null, from: 0, list: [], i: 0};
const mnBox = document.createElement("div"); mnBox.className = "mnt"; mnBox.hidden = true; document.body.appendChild(mnBox);
function mnHide(){ mnBox.hidden = true; MN.el = null; }
function mnDraw(){ mnBox.innerHTML = MN.list.map((u, k) => `<button type="button" data-mn="${k}" class="${k === MN.i ? "on" : ""}"><span class="d ${u.online ? "on" : ""}"></span>${esc(u.name)}<small>${esc(u.dept)}</small></button>`).join(""); }
document.addEventListener("input", e => {
  const el = e.target; if(!el.matches || !el.matches(TAGGABLE)) return;
  const m = el.value.slice(0, el.selectionStart ?? el.value.length).match(/(?:^|\s)@([^\s@]{0,30})$/);
  if(!m || !PPL.users.length){ if(MN.el === el) mnHide(); return; }
  const q = m[1].toLowerCase();
  MN.list = PPL.users.filter(u => !u.me && (!q || u.name.toLowerCase().split(/\s+/).some(w => w.startsWith(q)) || u.name.toLowerCase().startsWith(q))).slice(0, 8);
  if(!MN.list.length){ mnHide(); return; }
  MN.el = el; MN.from = (el.selectionStart ?? el.value.length) - m[1].length - 1; MN.i = 0; mnDraw();
  const r = el.getBoundingClientRect(); mnBox.hidden = false;
  const h = Math.min(240, MN.list.length * 38 + 8), below = r.bottom + h + 8 < innerHeight;
  mnBox.style.left = Math.max(8, Math.min(r.left, innerWidth - 240)) + "px"; mnBox.style.top = (below ? r.bottom + 4 : Math.max(8, r.top - h - 4)) + "px";
});
function mnPick(k){ const u = MN.list[k], el = MN.el; if(!u || !el) return; mnHide(); insTag(el, u.name, MN.from); }
mnBox.addEventListener("mousedown", e => { e.preventDefault(); const b = e.target.closest("[data-mn]"); if(b) mnPick(+b.dataset.mn); });
window.addEventListener("keydown", e => {
  if(mnBox.hidden || e.target !== MN.el) return;
  if(e.key === "ArrowDown" || e.key === "ArrowUp"){ MN.i = (MN.i + (e.key === "ArrowDown" ? 1 : MN.list.length - 1)) % MN.list.length; mnDraw(); }
  else if(e.key === "Enter" || e.key === "Tab") mnPick(MN.i);
  else if(e.key === "Escape") mnHide();
  else return;
  e.preventDefault(); e.stopImmediatePropagation();
}, true);
document.addEventListener("focusout", e => { if(e.target === MN.el) setTimeout(() => { if(document.activeElement !== MN.el) mnHide(); }, 120); });
addEventListener("scroll", () => { if(!mnBox.hidden) mnHide(); }, true);
// แสดง @ชื่อ เป็นสีน้ำเงิน
function mtext(t){
  let h = esc(t); const names = PPL.users.map(u => esc(u.name)).sort((a, b) => b.length - a.length);
  if(!names.length || h.indexOf("@") < 0) return h;
  const re = new RegExp("@(" + names.map(n => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")", "g");
  return h.replace(re, '<span class="mtag">@$1</span>');
}
/* เปิดแอปให้เร็ว: (1) แสดงข้อมูลชุดล่าสุดที่จำไว้ในเครื่องทันที (2) ดึงข้อมูลใหม่พร้อมกับตรวจการเข้าสู่ระบบ ไม่ต้องรอทีละขั้น */
const BOOT_KEY = "pc_boot1";
const bootPre = Promise.all(["/api/config", "/api/status"].map(u => fetch(u).then(r => r.ok ? r.json() : null).catch(() => null)));
(() => { try{
  const b = JSON.parse(localStorage.getItem(BOOT_KEY) || "null");
  if(!b || !b.cfg || !b.st || b.st.round !== b.cfg.current_round || new Date(b.cfg.round_end) <= Date.now()) return;
  loadConfig(Object.assign({}, b.cfg, {server_time: new Date().toISOString()})).then(() => loadStatus(b.st)).catch(() => {});
}catch{} })();
ensureLogin().then(async () => { const [c, s] = await bootPre; refreshAll(c && s && s.round === c.current_round ? {cfg: c, st: s} : null); loadPpl(); loadPdrFields(); setTimeout(() => { if(typeof pcLive === "function") pcLive(); }, 0); });  // เข้าสู่ระบบก่อน แล้วค่อยโหลดข้อมูล  // เข้าสู่ระบบก่อน แล้วค่อยโหลดข้อมูล

/* PWA: ติดตั้งเป็นแอปบนมือถือ */
if("serviceWorker" in navigator){
  navigator.serviceWorker.register("/sw.js").catch(()=>{});
  // หน้าเปิดจากที่จำไว้ในเครื่อง · มีเวอร์ชันใหม่บนเซิร์ฟเวอร์ → ขึ้นแถบให้แตะโหลดใหม่
  navigator.serviceWorker.addEventListener("message", e => {
    if(!e.data || e.data.type !== "page-updated" || $("#updBar")) return;
    const b = document.createElement("button"); b.id = "updBar"; b.className = "updbar"; b.type = "button";
    b.innerHTML = "มีเวอร์ชันใหม่ · <b>แตะเพื่อโหลดใหม่</b>"; b.onclick = () => location.reload(); document.body.appendChild(b);
  });
}
let deferredPrompt = null;
const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferredPrompt = e; $("#installBtn").classList.add("on"); });
$("#installBtn").onclick = async () => {
  if(deferredPrompt){ deferredPrompt.prompt(); await deferredPrompt.userChoice; deferredPrompt = null; $("#installBtn").classList.remove("on"); }
  else $("#iosTip").classList.add("on");
};
window.addEventListener("appinstalled", () => { $("#installBtn").classList.remove("on"); toast("ติดตั้งแอปแล้ว ✓"); });
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
if(isIOS && !standalone && store.get("pc_iostip","") !== "x"){ $("#iosTip").classList.add("on"); $("#installBtn").classList.add("on"); }
$("#iosTipX").onclick = () => { $("#iosTip").classList.remove("on"); store.set("pc_iostip","x"); };
document.addEventListener("visibilitychange", () => { if(document.visibilityState==="visible" && CFG) refreshAll(); });

setInterval(tick, 1000);
// ดึงข้อมูลใหม่อัตโนมัติทุก 60 วินาที เฉพาะตอนเปิดดูอยู่ (จอดับ/สลับแอป = หยุด ประหยัดเน็ตและเครื่อง server)
setInterval(() => { if(document.visibilityState === "visible" && !$("#sheetBg").classList.contains("on")) refreshAll(); }, 300000);  // สำรอง (ปกติอัปเดตสดผ่าน /api/live)

