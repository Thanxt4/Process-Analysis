/* ---------- การแจ้งเตือน + ใครออนไลน์ (เหมือนหน้าหลัก · ใช้ข้อมูลชุดเดียวกัน) ---------- */
// อ่านแล้วที่หน้าไหน ก็นับว่าอ่านแล้วทั้งสองหน้า (ใช้ค่า pc_ntseen ร่วมกับหน้าหลัก)
const lsRaw = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
const lsRawSet = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const NT = { items: [], tab: lsRaw("pc_nttab", "mine"), seen: +lsRaw("pc_ntseen", "0") || 0, lastSeen: 0, open: false };
const PPL = { users: [], open: false, q: "" };
const PCOL = ["#2563eb", "#7c3aed", "#db2777", "#ea580c", "#16a34a", "#0891b2", "#4f46e5", "#b45309"];
const pcol = n => PCOL[[...String(n)].reduce((a, c) => a + c.charCodeAt(0), 0) % PCOL.length];
const pini = n => (String(n).trim().split(/\s+/)[0] || "?").slice(0, 2).toUpperCase();
const agoTxt = ms => { const m = Math.round((Date.now() - ms) / 6e4); return m < 1 ? "เมื่อสักครู่" : m < 60 ? `${m} นาทีที่แล้ว` : m < 1440 ? `${Math.round(m / 60)} ชม.ที่แล้ว` : `${Math.round(m / 1440)} วันที่แล้ว`; };
const pago = u => u.online ? "ออนไลน์" : !u.seen ? "ยังไม่เคยเข้า" : agoTxt(u.seen);
const ntVerb = e => e.type === "followup" ? "" : e.type === "question" ? "ถามคำถาม: " : e.type === "reply" ? "ตอบกลับ: " : "แสดงความคิดเห็น: ";
const NT_IC = { followup: '<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>', other: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>' };
const ntMine = () => !!S.user;
async function loadNotif() {
  if (document.hidden && NT.items.length) return;
  try { NT.items = (await api(`/api/notifications?name=${encodeURIComponent(S.user || "")}`)).items || []; } catch { return; }
  NT.seen = Math.max(NT.seen, +lsRaw("pc_ntseen", "0") || 0); ntBadge(); if (NT.open) ntRender();
}
/* แจ้งเตือน Process Deviation (เฉพาะรหัสหัวหน้า): ออก PD ใหม่ / บันทึก Data Sheet · ไม่แจ้งของที่ตัวเองทำ */
function pdEvents() {
  if (S.role !== "sup") return [];
  const out = [];
  reportGroups(Object.values(S.items).filter(isPD)).forEach(g => { const x = g[0], v = x.values || {}, sh = x.pdSheet || {};
    const nm = g.map(y => catById(y.category)?.name || "").filter(Boolean).join(" · "), wh = `${x.plant || ""} ${x.retort || ""}`.trim();
    if (+v.ir_pdat) out.push({ id: "pd1:" + x.id, x, at: +v.ir_pdat, by: v.ir_pdby || x.by || "", kind: "new", title: `ออก Process Deviation ${v.ir_pdno || ""}`.trim(), text: [v.ir_irno, nm, wh].filter(Boolean).join(" · ") });
    if (+sh._at && !(+v.ir_pdat && Math.abs(+sh._at - +v.ir_pdat) < 120000 && (sh._by || "") === (v.ir_pdby || ""))) out.push({ id: "pd2:" + x.id + ":" + sh._at, x, at: +sh._at, by: sh._by || "", kind: "sheet", title: `บันทึก Data Sheet ${sh.no || v.ir_pdno || ""}`.trim(), text: [`ลงนาม ${pdSigned(sh)}/3`, nm, wh].filter(Boolean).join(" · ") }); });
  return out.filter(e => e.by !== S.user).sort((a, b) => b.at - a.at);
}
const PDN = { last: Date.now() };  // แจ้งเตือนแบบเด้ง เฉพาะรายการที่เข้ามาหลังเปิดหน้า
function pdNotify() {
  const E = pdEvents(), fresh = E.filter(e => e.at > PDN.last);
  if (E.length) PDN.last = Math.max(PDN.last, E[0].at);
  if (fresh.length) { const e = fresh[0]; toast(`${e.kind === "new" ? "มี Process Deviation ใหม่" : "อัปเดต Data Sheet"}: ${e.title.replace(/^(ออก Process Deviation|บันทึก Data Sheet)\s*/, "") || e.text} · โดย ${e.by || "-"}`); }
  ntBadge();
}
function ntBadge() {
  const pool = ntMine() ? NT.items.filter(e => e.mine) : NT.items, n = pool.filter(e => e.at > NT.seen).length + pdEvents().filter(e => e.at > NT.seen).length, b = $("#bellN"), bt = $("#bellBtn");
  const was = +(b.textContent || 0); b.hidden = !n; b.textContent = n > 99 ? "99+" : n;
  bt.title = n ? `มีการแจ้งเตือนใหม่ ${n} รายการ` : "การแจ้งเตือน";
  if (n > was) { bt.classList.remove("ring"); void bt.offsetWidth; bt.classList.add("ring"); }
}
function ntRender() {
  const box = $("#ntBox"); if (!box) return;
  const tab = ntMine() ? NT.tab : "all", L = tab === "mine" ? NT.items.filter(e => e.mine) : NT.items;
  const PE = pdEvents().slice(0, 15);
  const pdHtml = PE.length ? `<div class="nt-pd"><div class="nt-pdh">${I("alert")}Process Deviation <small>เฉพาะหัวหน้า</small></div>${PE.map(e => `<button class="nti ${e.at > NT.lastSeen ? "new" : ""}" data-pdn="${esc(e.x.id)}">
        <span class="ic2 pd"><svg class="i" viewBox="0 0 24 24">${e.kind === "new" ? IP.alert : IP.doc}</svg></span>
        <span class="b"><b>${esc(e.title)}</b><span class="x2"><em>${esc(e.by || "-")}</em> ${esc(e.text)}</span><small>${agoTxt(e.at)}</small></span></button>`).join("")}</div>` : "";
  box.innerHTML = pdHtml + `<div class="seg nt-tabs"><button data-nt="mine" class="${tab === "mine" ? "on" : ""}" ${ntMine() ? "" : "disabled"}>ของฉัน</button><button data-nt="all" class="${tab === "all" ? "on" : ""}">ทั้งหมด</button></div>
    <div class="nt-list">${L.length ? L.slice(0, 80).map(e => `<button class="nti ${e.at > NT.lastSeen ? "new" : ""}" data-nti="${esc(e.id)}">
        <span class="ic2 ${e.type === "followup" ? "fu" : ""}"><svg class="i" viewBox="0 0 24 24">${NT_IC[e.type] || NT_IC.other}</svg></span>
        <span class="b">${e.reason ? `<span class="r ${e.ng ? "ng" : ""}">${esc(e.reason)}</span>` : ""}<b>${esc(e.title || "")}</b>
          <span class="x2"><em>${esc(e.by || "")}</em> ${ntVerb(e)}${esc(e.text || "")}</span><small>${esc(e.zone || "")}${e.zone ? " · " : ""}${agoTxt(e.at)}</small></span></button>`).join("")
      : `<div class="nt-empty">${tab === "mine" ? "ยังไม่มีการแจ้งเตือนที่เกี่ยวกับคุณ<br><small>เช่น มีคนตอบคำถาม แท็กชื่อ หรืออัปเดตเรื่องที่คุณรับผิดชอบ</small>" : "ยังไม่มีความเคลื่อนไหว"}</div>`}</div>
    <p class="sub nt-foot">${ntMine() ? `แจ้งเตือนของ <b>${esc(S.user)}</b> · ` : ""}แตะรายการเพื่อเปิดในหน้าหลัก</p>`;
}
function ntOpen() {
  NT.lastSeen = NT.seen; NT.open = true;
  modal(`<div class="row sp" style="margin-bottom:10px"><h2>การแจ้งเตือน</h2><button class="ghost sm" data-close>${I("x")}ปิด</button></div><div id="ntBox"></div>`, box => {
    box.onclick = e => { const t = e.target.closest("[data-nt]"); if (t && !t.disabled) { NT.tab = t.dataset.nt; lsRawSet("pc_nttab", NT.tab); ntRender(); return; }
      const p = e.target.closest("[data-pdn]"); if (p) { const x = S.items[p.dataset.pdn]; closeModal(); NT.open = false; S.view = "pd"; render(); if (x) openPDSheet(groupOf(x)); return; }
      const b = e.target.closest("[data-nti]"); if (b) location.href = "/#nt=" + encodeURIComponent(b.dataset.nti); };
    ntRender();
  }, "ntsheet");
  NT.seen = Date.now(); lsRawSet("pc_ntseen", String(NT.seen)); ntBadge(); loadNotif();
}
async function loadPpl() {
  if (document.hidden && PPL.users.length) return;
  try { PPL.users = (await api("/api/presence")).users || []; } catch (e) { if (e.status === 401) { PPL.users = []; drawOnl(); } return; }
  drawOnl(); if (PPL.open) drawPpl();
}
function drawOnl() {
  const on = PPL.users.filter(u => u.online), oth = on.filter(u => !u.me);
  $("#onBtn").classList.toggle("hide", !PPL.users.length);
  $("#onStk").innerHTML = (oth.length ? oth : on).slice(0, 3).map(u => `<i style="background:${pcol(u.name)}">${esc(pini(u.name))}</i>`).join("");
  $("#onTxt").textContent = `ออนไลน์ ${on.length}`;
}
function drawPpl() {
  const box = $("#pplList"); if (!box) return;
  const q = PPL.q.trim().toLowerCase(), L = PPL.users.filter(u => !q || `${u.name} ${u.dept}`.toLowerCase().includes(q));
  const row = u => `<div class="ppl-r"><div class="pav" style="background:${pcol(u.name)}">${esc(pini(u.name))}<b class="${u.online ? "on" : ""}"></b></div>
    <div class="t"><b>${esc(u.name)}${u.me ? ` <span class="sub" style="font-weight:400">(คุณ)</span>` : ""}${u.dept ? `<span class="ppl-d">${esc(u.dept)}</span>` : ""}</b><small class="${u.online ? "on" : ""}">${pago(u)}</small></div></div>`;
  const on = L.filter(u => u.online), off = L.filter(u => !u.online);
  box.innerHTML = (on.length ? `<div class="ppl-h">ออนไลน์ (${on.length})</div>` + on.map(row).join("") : "") + (off.length ? `<div class="ppl-h">ออฟไลน์ (${off.length})</div>` + off.map(row).join("") : "") || `<p class="sub">ไม่พบชื่อที่ค้นหา</p>`;
}
$("#bellBtn").onclick = ntOpen;
$("#onBtn").onclick = () => {
  PPL.q = ""; PPL.open = true;
  modal(`<div class="row sp" style="margin-bottom:10px"><h2>ใครออนไลน์</h2><button class="ghost sm" data-close>${I("x")}ปิด</button></div>
    <input id="pplQ" placeholder="ค้นหาชื่อ หรือแผนก" autocomplete="off"><div id="pplList" class="ppl-list"></div>`, box => {
    box.querySelector("#pplQ").oninput = e => { PPL.q = e.target.value; drawPpl(); }; drawPpl(); }, "ntsheet");
  loadPpl();
};
// ปิดหน้าต่าง → หยุดอัปเดตรายการในหน้าต่าง
new MutationObserver(() => { if (!$("#ntBox")) NT.open = false; if (!$("#pplList")) PPL.open = false; }).observe($("#modalRoot"), { childList: true });
setInterval(loadNotif, 45000); setInterval(loadPpl, 60000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) { loadNotif(); loadPpl(); } });
setTimeout(() => { loadNotif(); loadPpl(); }, 800);


