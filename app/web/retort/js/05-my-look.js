/* ---------- ตกแต่งของฉัน: แยกตามบัญชี (เข้าสู่ระบบหน้าหลักไว้ = เก็บที่เซิร์ฟเวอร์ ใช้ได้ทุกเครื่อง · ไม่ได้เข้า = เก็บในเครื่องนี้) ---------- */
const MY = { p: lsGet("rt_my", {}) || {}, acct: null, t: 0 };
const MY_FONT = [["", "IBM Plex Sans Thai (ค่าเริ่มต้น)"], ["th", "TH Sarabun New"], ["sys", "ตัวอักษรของเครื่อง"]];
const MY_RADIUS = [["sharp", "เหลี่ยม"], ["", "ปกติ"], ["round", "โค้งมน"]];
const MY_DENSE = [["compact", "กระชับ"], ["", "ปกติ"], ["comfy", "โปร่ง"]];
const MY_BG = [["", "ปกติ", "#eef2f7"], ["white", "ขาวล้วน", "#ffffff"], ["soft", "ไล่สีนุ่ม", "linear-gradient(135deg,#fef3c7,#dbeafe)"], ["dots", "ลายจุด", "radial-gradient(#cbd5e1 1.5px,#f8fafc 1.5px) 0 0/10px 10px"], ["cream", "ครีม", "#fdf8ef"], ["mint", "เขียวอ่อน", "#ecfdf5"]];
const MY_AV = ["", "#f59e0b", "#3b82f6", "#10b981", "#ef4444", "#8b5cf6", "#ec4899", "#0ea5e9", "#1b2a41"];
function myCss() {
  const P = MY.p; let c = "";
  if (P.font === "th") c += `@font-face{font-family:'THSN';src:url(/fonts/THSarabunNew.woff) format('woff');font-weight:400}@font-face{font-family:'THSN';src:url(/fonts/THSarabunNew-Bold.woff) format('woff');font-weight:600 800}
    html,body,button,input,select,textarea{font-family:THSN,Sarabun,sans-serif!important;font-size-adjust:.55}`;
  if (P.font === "sys") c += `html,body,button,input,select,textarea{font-family:system-ui,-apple-system,"Segoe UI","Leelawadee UI",sans-serif!important}`;
  if (P.radius === "sharp") c += `.card,.modal,button,input,select,textarea,.seg,.chip,.irl-r,.lb-t,.kp,.lswitch{border-radius:6px!important}`;
  if (P.radius === "round") c += `.card,.modal{border-radius:30px!important}button,input,select,textarea{border-radius:18px!important}`;
  if (P.dense === "compact") c += `.card{padding:12px 14px!important;margin-bottom:10px!important}button{min-height:38px}.irl-r{padding:8px 4px!important}`;
  if (P.dense === "comfy") c += `.card{padding:26px 28px!important;margin-bottom:22px!important}.irl-r{padding:16px 6px!important}`;
  const bg = MY_BG.find(b => b[0] === P.bg); if (bg && P.bg) c += `html,body{background:${bg[2]}!important;background-attachment:fixed!important}`;
  if (P.av) c += `.av{background:${P.av}!important;color:#fff!important}`;
  if (P.motion === "off") c += `*,*::before,*::after{animation:none!important;transition:none!important}`;
  let st = document.getElementById("myCss"); if (!st) { st = document.createElement("style"); st.id = "myCss"; document.head.appendChild(st); }
  if (st.textContent !== c) st.textContent = c;
}
async function myLoad() {
  try { const r = await fetch("/api/me/prefs?app=retort"); if (r.ok) { const j = await r.json(); MY.acct = j.user; MY.p = j.prefs || {}; lsSet("rt_my", MY.p); applyUI(); if (S.role && (rtHideFor().length || hpOk())) render();
    if (MY.p.home && !S.navUsed && S.view === "log" && !S.draft && !S.editingId) { S.view = MY.p.home; render(); } } } catch {}
}
function mySet(k, v) { if (v === "" || v == null) delete MY.p[k]; else MY.p[k] = v; lsSet("rt_my", MY.p); applyUI(); renderNav();
  clearTimeout(MY.t); if (MY.acct) MY.t = setTimeout(() => jpost("/api/me/prefs", { app: "retort", prefs: MY.p }).catch(() => toast("บันทึกการตกแต่งไม่สำเร็จ")), 500); }
