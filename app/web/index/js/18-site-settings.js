/* ---------- ตั้งค่าจากหน้า Admin: แถบที่เปิด · ฟีเจอร์ · ประกาศ (โหลดตอนเปิดและทุก 2 นาที) ---------- */
let SITE = null;
async function loadSite(){
  try{ const r = await fetch("/api/site", {cache: "no-store"}); if(!r.ok) return; SITE = await r.json(); }catch{ return; }
  const F = SITE.feats || {};
  applyTabs();
  Object.keys(F).forEach(k => document.body.classList.toggle("no-" + k, F[k] === false));
  const bn = $("#siteBanner"), B = SITE.banner || {};
  bn.hidden = !(B.on && B.text); bn.className = "sitebn " + (B.tone || "info");
  if(!bn.hidden) bn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg><span>${esc(B.text)}</span>`;
}
/* แท็บที่เห็น = ที่เปิดในหน้า Admin และตามแผนกของบัญชี: PD เห็นแท็บ PD ไม่เห็น QC · QC เห็นแท็บ QC ไม่เห็น PD · แผนกอื่นเห็นทั้งคู่
   (เรียกตอนโหลดตั้งค่า และหลังเข้าสู่ระบบ — setMe) */
const ROLE_TAB_OFF = {PD: "form", QC: "pd"};
function applyTabs(){
  const T = (SITE && SITE.tabs) || {}, off = ME && ROLE_TAB_OFF[ME.dept];
  document.querySelectorAll("nav.tabs button[data-tab]").forEach(b => { b.hidden = T[b.dataset.tab] === false || b.dataset.tab === off; });
  const cur = document.querySelector("nav.tabs button.on");
  if(cur && cur.hidden){ const first = document.querySelector("nav.tabs button[data-tab]:not([hidden])"); if(first) first.click(); }
}
loadSite(); setInterval(() => { if(!document.hidden) loadSite(); }, 120000);

