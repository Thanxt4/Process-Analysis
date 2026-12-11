/* ---------- ปรับแต่งหน้าจอ: เก็บใน config.ui บนเซิร์ฟเวอร์ (ทุกเครื่องเห็นเหมือนกัน) ---------- */
const UI_DEFAULT = {
  brand: "LINE QC / RETORT ANALYSIS", title: "บันทึกปัญหา Retort", subtitle: "หาสาเหตุ · วิเคราะห์แนวโน้ม",
  stamp: "i-Tail Corporation: Retort Analysis",
  navy: "#1b2a41", amber: "#f59e0b", scale: 100,
  tabs: [{ k: "log", label: "บันทึก", show: true }, { k: "list", label: "รายการ", show: true }, { k: "pd", label: "Process Deviation", show: true }, { k: "followup", label: "Follow Up", show: true }, { k: "runs", label: "รอบหม้อ", show: true }, { k: "board", label: "Dashboard", show: true }, { k: "analyze", label: "วิเคราะห์", show: true }, { k: "pcgmp", label: "ผลตรวจ PC / GMP", show: true },
    { k: "progs", label: "โปรแกรม", show: true }, { k: "survey", label: "Survey", show: true }, { k: "hp", label: "ฟอร์ม HP", show: true }, { k: "ai", label: "AI", show: true }, { k: "settings", label: "ตั้งค่า", show: true }, { k: "ui", label: "ปรับแต่ง", show: true }],
  defaultTab: "log",
  dsStart: "07:00", dsEnd: "17:30",
  steps: ["เวลา", "พื้นที่", "หม้อ", "ปัญหา", "รายละเอียด"],
  form: { photo: true, action: true, impact: true, program: true, more: true, todaybar: true, recent: true, maxPhotos: 8 },
  dash: { insight: true, trend: true, groups: true, hours: true, heat: true, more: true, days: 14 },
  board: { top: 5 },  // Dashboard: จำนวนอันดับ Top N
  groups: {}, aiQuick: null
};
const VIEW_ICON = { board: "pie", pcgmp: "check", log: "plus", list: "list", analyze: "chart", progs: "thermo", survey: "tool", runs: "target", irlist: "alert", pd: "alert", followup: "flag", hp: "doc", ai: "spark", settings: "settings", ui: "palette" };
let U = JSON.parse(JSON.stringify(UI_DEFAULT));
// ขนาดตัวอักษร/ปุ่ม: ของฉัน > ของทีม · ค่าเริ่มต้น 120% (ทีมยังเป็นค่าเดิม 100 = ใช้ 120)
const myScale = () => MY.p.scale || (U.scale === 100 ? 120 : U.scale);
/* รวมค่าตั้งต้นกับค่าที่บันทึกไว้ และตรวจทุกค่า (สี/เวลา/ข้อความ) ก่อนใช้ */
function uiCfg(raw) {
  const c = raw && typeof raw === "object" ? raw : {}, D = UI_DEFAULT;
  const str = (v, d, n) => typeof v === "string" && v.trim() ? v.replace(/\s+/g, " ").trim().slice(0, n) : d;
  const hex = (v, d) => /^#[0-9a-f]{6}$/i.test(v || "") ? v.toLowerCase() : d;
  const hm = (v, d) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v || "") ? v : d;
  const bool = (v, d) => typeof v === "boolean" ? v : d;
  const seen = new Set(); let tabs = (Array.isArray(c.tabs) ? c.tabs : []).filter(t => t && D.tabs.some(x => x.k === t.k) && !seen.has(t.k) && seen.add(t.k));
  D.tabs.forEach((t, i) => { if (tabs.some(x => x.k === t.k)) return;  // แท็บใหม่: วางต่อจากแท็บที่อยู่ก่อนหน้าในค่าเริ่มต้น
    const prev = i ? tabs.findIndex(x => x.k === D.tabs[i - 1].k) : -1; tabs.splice(prev + 1, 0, t); });
  tabs = tabs.map(t => { const d = D.tabs.find(x => x.k === t.k); return { k: t.k, label: str(t.label, d.label, 20), show: t.k === "ui" || bool(t.show, true) }; });
  let dsStart = hm(c.dsStart, D.dsStart), dsEnd = hm(c.dsEnd, D.dsEnd); if (hmMin(dsStart) >= hmMin(dsEnd)) { dsStart = D.dsStart; dsEnd = D.dsEnd; }
  const f = c.form || {}, ds = c.dash || {}, groups = {};
  Object.keys(GROUPS_DEFAULT).forEach(g => { const o = (c.groups || {})[g] || {}, d = GROUPS_DEFAULT[g];
    groups[g] = { name: str(o.name, d.name, 40), color: hex(o.color, d.color), icon: GROUP_ICONS.includes(o.icon) ? o.icon : d.icon }; });
  // กลุ่มที่ผู้ดูแลเพิ่มเอง (คีย์ gxxxxxx) ต่อท้ายกลุ่มมาตรฐาน
  Object.entries(c.groups || {}).filter(([g, o]) => /^g[0-9a-z]{4,10}$/.test(g) && !GROUPS_DEFAULT[g] && o && typeof o === "object").slice(0, 30)
    .forEach(([g, o]) => { groups[g] = { name: str(o.name, "กลุ่มใหม่", 40), color: hex(o.color, "#64748b"), icon: GROUP_ICONS.includes(o.icon) ? o.icon : "tag", custom: true }; });
  return {
    brand: str(c.brand, D.brand, 60), title: str(c.title, D.title, 60), subtitle: str(c.subtitle, D.subtitle, 80), stamp: str(c.stamp, D.stamp, 60),
    navy: hex(c.navy, D.navy), amber: hex(c.amber, D.amber), scale: Math.min(130, Math.max(85, parseInt(c.scale, 10) || 100)),
    tabs, defaultTab: tabs.some(t => t.k === c.defaultTab && t.show) ? c.defaultTab : tabs.find(t => t.show).k,
    dsStart, dsEnd, steps: D.steps.map((s, i) => { const v = str((c.steps || [])[i], s, 16); return i === 4 && v === "สาเหตุ" ? s : v; }),  // ขั้นที่ 5 ไม่มีสาเหตุแล้ว
    form: Object.fromEntries(Object.entries(D.form).map(([k, v]) => [k, k === "maxPhotos" ? Math.min(8, Math.max(1, parseInt(f[k], 10) || v)) : bool(f[k], v)])),
    dash: Object.fromEntries(Object.entries(D.dash).map(([k, v]) => [k, k === "days" ? ([7, 14, 30, 90].includes(+ds[k]) ? +ds[k] : v) : bool(ds[k], v)])),
    board: { top: [3, 5, 10, 15, 20].includes(+((c.board || {}).top)) ? +c.board.top : 5 },
    groups, aiQuick: Array.isArray(c.aiQuick) ? c.aiQuick.map(q => str(q, "", 200)).filter(Boolean).slice(0, 12) : null
  };
}
/* ธีมสี: เปลี่ยนทุกเฉดของสีหลัก (กรมท่า) และสีเน้น (ส้ม) ใน stylesheet ตามสีที่เลือก โดยคงความเข้ม/อ่อนเดิมของแต่ละเฉด */
const NAVY_FAM = ["#1b2a41", "#14213a", "#0f1f38", "#10203a", "#0f1a2e", "#0f2a47", "#24364f", "#26405f", "#28456b", "#24406a", "#2a4466", "#2a4a72", "#2c4a72", "#3b5577", "#46668f"];
const AMBER_FAM = ["#f59e0b", "#fbbf24", "#fcd34d", "#fde68a", "#d97706", "#92400e", "#fef3c7", "#fffbeb", "#fff7e6", "#fff8eb"];
const hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
function rgbHsl([r, g, b]) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let h = 0, s = 0;
  if (mx !== mn) { const d = mx - mn; s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; }
  return [h, s * 100, l * 100]; }
function hslHex(h, s, l) { h = ((h % 360) + 360) % 360; s = Math.max(0, Math.min(100, s)) / 100; l = Math.max(0, Math.min(100, l)) / 100;
  const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = n => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return "#" + [f(0), f(8), f(4)].map(v => Math.round(v * 255).toString(16).padStart(2, "0")).join(""); }
function shadeLike(shade, base, nb) {
  const [sh, ss, sl] = rgbHsl(hexRgb(shade)), [bh, bs, bl] = rgbHsl(hexRgb(base)), [nh, ns, nl] = rgbHsl(hexRgb(nb));
  const l = sl >= bl ? nl + (sl - bl) / (100 - bl || 1) * (100 - nl) : nl - (bl - sl) / (bl || 1) * nl;
  return hslHex(nh + (sh - bh), bs ? ns * ss / bs : ns, l);
}
const BASE_CSS = document.querySelector("style").textContent; let themeKey = UI_DEFAULT.navy + UI_DEFAULT.amber;
function applyTheme(navy, amber) {
  if (navy + amber === themeKey) return; themeKey = navy + amber;
  const st = document.querySelector("style"); $("meta[name=theme-color]").content = navy;
  if (navy === UI_DEFAULT.navy && amber === UI_DEFAULT.amber) { st.textContent = BASE_CSS; return; }
  const map = {}; NAVY_FAM.forEach(h => map[h] = shadeLike(h, UI_DEFAULT.navy, navy)); AMBER_FAM.forEach(h => map[h] = shadeLike(h, UI_DEFAULT.amber, amber));
  const rgb = { "27,42,65": hexRgb(navy).join(","), "44,74,114": hexRgb(map["#2c4a72"]).join(","), "245,158,11": hexRgb(amber).join(",") };
  st.textContent = BASE_CSS.replace(/#[0-9a-fA-F]{6}\b/g, m => map[m.toLowerCase()] || m).replace(/rgba\((27,42,65|44,74,114|245,158,11),/g, (m, k) => `rgba(${rgb[k]},`);
}
function applyUI() {
  U = uiCfg(S.config.ui);
  $(".ttl .brand").textContent = U.brand; $("#title").textContent = U.title; $("#subtitle").textContent = U.subtitle;
  Object.keys(GROUPS).forEach(g => { if (!U.groups[g] && !GROUPS_DEFAULT[g]) delete GROUPS[g]; });  // กลุ่มที่ถูกลบ
  Object.keys(U.groups).forEach(g => { GROUPS[g] = Object.assign(GROUPS[g] || {}, U.groups[g]); });
  const P = MY.p;  // ตกแต่งของฉัน (แยกตามบัญชี) ทับค่าเริ่มต้นของทีม
  applyTheme(P.navy || U.navy, P.amber || U.amber);
  const sc = myScale(); document.body.style.zoom = sc === 100 || MOBILE_MQ.matches ? "" : String(sc / 100);  // มือถือ: ใช้ขนาดมือถือ (ย่อทั้งหน้า) แทน
  myCss();
}
