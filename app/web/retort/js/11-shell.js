/* ---------- shell ---------- */
// แถบที่ Admin ซ่อนไว้ตามแผนกของบัญชี (ตั้งที่หน้า Admin → ตั้งค่าหน้าบ้าน · มีผลทุกบัญชีในแผนกนั้น)
let RT_HIDE = {};
const rtHideFor = () => RT_HIDE[((MY.acct || {}).dept || "").toUpperCase()] || [];
const rtNoHidden = L => { const h = rtHideFor(), v = L.filter(t => !h.includes(t.k)); return v.length ? v : L; };
/* แถบตามบทบาท · ฟอร์ม HP: เฉพาะบัญชี RD / TP (บทบาท hp = เข้าโดยไม่ใช้รหัส เห็นแค่แถบนี้) */
function navTabs(mobile) {
  // พนักงาน: เห็นเฉพาะ บันทึก + รายการ เสมอ · หัวหน้า: ทุกแท็บตามที่ตั้งไว้ในแท็บ ปรับแต่ง
  let vis = S.role === "hp" ? [] : S.role === "sup" ? U.tabs.filter(t => t.show) : S.role === "en" ? EN_TABS.map(k => U.tabs.find(t => t.k === k)).filter(Boolean) : U.tabs.filter(t => STAFF_TABS.includes(t.k));
  // มือถือ (ทั้งหัวหน้าและพนักงาน): เหลือ บันทึก · รายการ (ปัญหา + IR) · รอบหม้อ · Survey ตามลำดับเดิม
  if (mobile && S.role !== "en" && S.role !== "hp") { const mv = U.tabs.filter(t => MOBILE_TABS.includes(t.k) && (t.k !== "board" || S.role === "sup") && (t.show || S.role !== "sup")); if (mv.length) vis = mv; }
  vis = vis.filter(t => t.k !== "hp");
  const hp = U.tabs.find(t => t.k === "hp");
  if (hp && (hpOk() || (S.role === "hp" && !vis.length))) vis.push(hp);
  return rtNoHidden(vis);
}
function renderNav() {
  let vis = navTabs(MOBILE_MQ.matches);
  const home = MY.p.home && vis.some(t => t.k === MY.p.home) ? MY.p.home : U.defaultTab;  // หน้าแรกของฉัน
  const dflt = vis.some(t => t.k === home) ? home : vis[0].k;
  // เครื่องที่ยังไม่เคยเลือกแท็บ: เปิดแท็บเริ่มต้นตามการตั้งค่า (เลิกทำทันทีที่ผู้ใช้กดอะไรก็ตาม)
  if (S.viewAuto) { if (!S.view || S.view === S.autoPick) S.view = S.autoPick = dflt; else S.viewAuto = false; }
  if (S.view === "irlist") S.view = "list";  // รายการ IR รวมเข้ากับ รายการ แล้ว (บันทึกปัญหา = ออก IR)
  if (!vis.some(t => t.k === S.view)) S.view = dflt;
  const cur = S.view;
  $("#nav").innerHTML = vis.map(t => `<button data-view="${t.k}" class="${cur === t.k ? "on" : ""}">${I(VIEW_ICON[t.k])}${esc(t.label)}</button>`).join("");
}
function render() {
  applyProgOverrides();
  RANK = RANK_COLOR = null;
  applyUI();
  $("#userBtn").textContent = initials(S.user);
  renderNav();
  $("#main").classList.toggle("wide", S.view === "board" || S.view === "pcgmp" || S.view === "analyze" || S.view === "list" || S.view === "survey" || S.view === "irlist" || S.view === "pd" || S.view === "followup" || S.view === "hp");
  $("#main").classList.toggle("xwide", S.view === "analyze");
  $("#main").classList.toggle("vset", S.view === "settings" || S.view === "ui");
  vsetWatch();
  S.charts = {}; $("#main").classList.remove("split");
  document.body.classList.remove("svfull");  // ออกจากตาราง Survey แบบเต็มจอ เมื่อไปแท็บอื่น
  ({ board: viewBoard, pcgmp: viewPcgmp, log: viewLog, list: viewList, analyze: viewAnalyze, progs: viewProgs, survey: viewSurvey, followup: viewFollowup, hp: viewHP, runs: viewRuns, irlist: viewIRList, pd: viewPD, ai: viewAI, settings: viewSettings, ui: viewUI })[S.view || "log"]();
  if (S.view !== "log") markAnim(S.view);
  if (!S.user && (S.role === "en" || S.role === "hp") && MY.acct) S.user = MY.acct.name;  // EN / RD / TP (เข้าด้วยบัญชี): ชื่อจากบัญชี
  if (!S.user && S.role && S.role !== "en" && S.role !== "hp") askName(true);  // ยังไม่เข้าระบบ (หน้าใส่รหัส) ยังไม่ต้องถามชื่อ
  persistSoon();
}
/* เล่นแอนิเมชันเข้าหน้าเฉพาะตอนเปลี่ยนหน้า/ขั้นตอน (ไม่เล่นซ้ำตอนซิงก์ข้อมูลหรือเปลี่ยนตัวกรอง) */
let animKey = "";
function markAnim(k) { $("#main").classList.toggle("anim", k !== animKey); animKey = k; }
$("#nav").onclick = e => { const b = e.target.closest("[data-view]"); if (!b) return; BD.tcat = ""; BD.tcu = "all"; S.navUsed = true; S.view = b.dataset.view; S.viewAuto = false; lsSet("rt_view", S.view); if (S.view === "log" && !S.editingId && !logWip()) S.draft = null; S.justSaved = null; render(); window.scrollTo(0, 0); };  // มีข้อมูลที่กรอกค้างอยู่ → ไม่ล้าง (เดิมกดแท็บ บันทึก ซ้ำแล้วหายหมด)
$("#userBtn").onclick = () => myPanel();
myLoad();
document.addEventListener("pointerdown", () => { S.viewAuto = false; }, true);
// กลับเข้าหน้านี้จากปุ่มย้อนกลับ (เบราว์เซอร์คืนหน้าเดิมจากแคช) ก็ให้กลับมาที่แท็บ บันทึก เหมือนเปิดใหม่
addEventListener("pageshow", e => { if (e.persisted && S.view !== (MY.p.home || "log")) { S.view = MY.p.home || "log"; S.justSaved = null; render(); window.scrollTo(0, 0); } });

