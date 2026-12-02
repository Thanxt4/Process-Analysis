/* ---------- ตั้งค่าการแสดงผล (เฉพาะบนคอม): ฟอนต์ · ขนาดตัวอักษร · ความหนา ----------
   เข้าสู่ระบบอยู่ = เก็บที่เซิร์ฟเวอร์ตามบัญชี (ใช้ได้ทุกเครื่อง) · มีผลเฉพาะจอกว้างเกิน 820px (มือถือไม่เปลี่ยน) */
const LOOK = { p: (() => { try{ return JSON.parse(store.get("pc_look", "{}")) || {}; }catch(e){ return {}; } })(), t: 0 };
const LOOK_FONT = [["", "Noto Sans Thai", "ค่าเริ่มต้น · สะอาด อ่านง่าย", "'Noto Sans Thai'"], ["plex", "IBM Plex Sans Thai", "ทันสมัย คมชัด", "'IBM Plex Sans Thai'"], ["sarabun", "Sarabun", "สารบรรณ · เป็นทางการ", "Sarabun"],
  ["th", "TH Sarabun New", "แบบเอกสารราชการ", "THSN"], ["sys", "ฟอนต์ของเครื่อง", "Leelawadee UI / Tahoma", "'Leelawadee UI',Tahoma"]];
const LOOK_PHONE = 100;  // ขนาดบนมือถือ (%) · 100 = ขนาดปกติ
const LOOK_DEF = 90;  // ขนาดเริ่มต้นบนคอม 90%
const LOOK_SIZE = [[75, "75%"], [90, "90%"], [100, "100%"], [110, "110%"], [125, "125%"]];
const LOOK_W = [["normal", "ปกติ"], ["bold", "หนาขึ้น"]];
const LOOK_WDEF = "bold";  // ความหนาเริ่มต้น = หนาขึ้น
const lookW = P => P.w === "normal" ? "normal" : P.w === "bold" ? "bold" : LOOK_WDEF;
function lookCss(){
  const P = LOOK.p, f = LOOK_FONT.find(x => x[0] === (P.font || "")) || LOOK_FONT[0];
  let c = `@font-face{font-family:'THSN';src:url(/fonts/THSarabunNew.woff) format('woff');font-weight:400}@font-face{font-family:'THSN';src:url(/fonts/THSarabunNew-Bold.woff) format('woff');font-weight:500 900}`, m = "";
  if(P.font) m += `html,body,button,input,select,textarea{font-family:${f[3]},Sarabun,sans-serif!important}` + (P.font === "th" ? `html,body,button,input,select,textarea{font-size-adjust:.56}` : "");
  if(P.font) m += `header,header *{font-family:'Noto Sans Thai',Sarabun,sans-serif!important;font-size-adjust:none!important}`;  // หัวใช้ฟอนต์เดิม ไม่ล้น
  const sz = P.size || LOOK_DEF;
  if(sz !== 100) m += `html{zoom:${sz / 100}}` + (sz > 100 ? `header{zoom:${(100 / sz).toFixed(4)}}` : "");  // ย่อ/ขยายทั้งหน้า · ขยายเกิน 100% หัวคงขนาดเดิม ไม่ล้น
  if(lookW(P) === "bold") m += `body{font-weight:500}p,span,small,td,label,input,select,textarea,.muted-s,.sub{font-weight:500}b,strong,h1,h2,h3,h4,th{font-weight:800!important}`;
  if(m) c += `@media(min-width:821px){${m}}`;
  // มือถือ: ตั้งแยกจากคอม (บัญชีของฉัน → ตัวอักษรบนมือถือ) · mfont / msize
  const mf = LOOK_FONT.find(x => x[0] === (P.mfont || "")) || LOOK_FONT[0], msz = P.msize || LOOK_PHONE;
  let mm = msz !== 100 ? `html{zoom:${msz / 100}}` : "";
  if(P.mfont) mm += `html,body,button,input,select,textarea{font-family:${mf[3]},Sarabun,sans-serif!important}` + (P.mfont === "th" ? `html,body,button,input,select,textarea{font-size-adjust:.56}` : "")
    + `header,header *,nav.tabs,nav.tabs *{font-family:'Noto Sans Thai',Sarabun,sans-serif!important;font-size-adjust:none!important}`;
  if(mm) c += `@media(max-width:820px){${mm}}`;
  let st = document.getElementById("lookCss"); if(!st){ st = document.createElement("style"); st.id = "lookCss"; document.head.appendChild(st); }
  if(st.textContent !== c) st.textContent = c;
  setTimeout(() => { if(typeof stickVars === "function") stickVars(); if(typeof tabInd === "function") tabInd(); }, 60);
}
const LOOK_MSIZE = [[80, "เล็ก"], [90, "ค่อนข้างเล็ก"], [100, "ปกติ"], [110, "ใหญ่"], [125, "ใหญ่มาก"]];
function acLookDraw(){
  const box = $("#acLook"); if(!box) return; const P = LOOK.p, sz = P.msize || LOOK_PHONE, fk = P.mfont || "";
  box.innerHTML = `<div class="acl-h">${ic("pen", 15)} ตัวอักษรบนมือถือ <small>มีผลเฉพาะเครื่องมือถือ</small></div>
    <div class="acl-l">ขนาด <em>${sz}%</em></div><div class="acl-seg">${LOOK_MSIZE.map(([v, l]) => `<button type="button" data-mlk="msize" data-v="${v}" class="${sz === v ? "on" : ""}"><span style="font-size:${Math.round(v / 100 * 16)}px">ก</span>${l}</button>`).join("")}</div>
    <div class="acl-l">ฟอนต์</div><div class="acl-f">${LOOK_FONT.map(f => `<button type="button" data-mlk="mfont" data-v="${f[0]}" class="${fk === f[0] ? "on" : ""}" style="font-family:${f[3]},sans-serif"><b>${f[1]}</b><span>กขค ตรวจพื้นที่ 123</span></button>`).join("")}</div>
    ${P.msize || P.mfont ? `<button type="button" class="alink acl-rs" data-mlk="reset">คืนค่าเริ่มต้น</button>` : ""}`;
}
document.addEventListener("click", e => { const b = e.target.closest("#acLook [data-mlk]"); if(!b) return;
  if(b.dataset.mlk === "reset"){ delete LOOK.p.msize; delete LOOK.p.mfont; lookSet("_", ""); return; }
  lookSet(b.dataset.mlk, b.dataset.mlk === "msize" ? +b.dataset.v : b.dataset.v); });
function lookSet(k, v){
  if(v === "" || v == null || (k === "size" && v === LOOK_DEF) || (k === "w" && v === LOOK_WDEF) || (k === "msize" && v === LOOK_PHONE)) delete LOOK.p[k]; else LOOK.p[k] = v;
  store.set("pc_look", JSON.stringify(LOOK.p)); lookCss(); lookDraw(); acLookDraw();
  clearTimeout(LOOK.t); LOOK.t = setTimeout(() => fetch("/api/me/prefs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ app: "main", prefs: LOOK.p }) }).catch(() => {}), 500);
}
async function lookLoad(){
  try{ const r = await fetch("/api/me/prefs?app=main"); if(r.ok){ const j = await r.json(); LOOK.p = j.prefs || {}; store.set("pc_look", JSON.stringify(LOOK.p)); lookCss(); } }catch(e){}
}
function lookDraw(){
  const box = $("#lookBody"); if(!box) return; const P = LOOK.p, sz = P.size || LOOK_DEF;
  box.innerHTML = `<div class="lk-sec"><h4>ฟอนต์</h4><div class="lk-fonts">${LOOK_FONT.map(f => `<button type="button" class="lk-f ${(P.font || "") === f[0] ? "on" : ""}" data-lk="font" data-v="${f[0]}" style="font-family:${f[3]},sans-serif"><b>${f[1]}</b><span>กขค ตรวจพื้นที่ 123</span><small>${f[2]}</small></button>`).join("")}</div></div>
    <div class="lk-sec"><h4>ขนาดตัวอักษร <em>${sz}%</em></h4><div class="lk-seg">${LOOK_SIZE.map(s => `<button type="button" class="${sz === s[0] ? "on" : ""}" data-lk="size" data-v="${s[0]}"><span style="font-size:${Math.round(s[0] / 100 * 15)}px">ก</span>${s[1]}</button>`).join("")}</div></div>
    <div class="lk-sec"><h4>ความหนาตัวอักษร</h4><div class="lk-seg">${LOOK_W.map(s => `<button type="button" class="${lookW(P) === s[0] ? "on" : ""}" data-lk="w" data-v="${s[0]}" style="font-weight:${s[0] === "bold" ? 700 : 400}">${s[1]}</button>`).join("")}</div></div>
    <div class="lk-foot"><button type="button" class="btn ghost" data-lkreset>คืนค่าเริ่มต้น</button><span>${ME ? "บันทึกตามบัญชี " + esc(ME.name || "") + " · ใช้ได้ทุกเครื่อง" : "บันทึกไว้ในเครื่องนี้"} · มีผลเฉพาะบนคอม</span></div>`;
}
function lookOpen(){ lookDraw(); $("#lookBg").classList.add("on"); }
$("#lookBtn").onclick = lookOpen;
$("#lookBg").addEventListener("click", e => {
  if(e.target === $("#lookBg") || e.target.closest("[data-lkx]")) { $("#lookBg").classList.remove("on"); return; }
  const b = e.target.closest("[data-lk]"); if(b){ lookSet(b.dataset.lk, b.dataset.lk === "size" ? +b.dataset.v : b.dataset.v); return; }
  if(e.target.closest("[data-lkreset]")){ LOOK.p = {}; lookSet("font", ""); }
});
document.addEventListener("keydown", e => { if(e.key === "Escape") $("#lookBg").classList.remove("on"); });
lookCss(); lookLoad();

