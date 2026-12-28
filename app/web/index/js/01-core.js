
const $ = s => document.querySelector(s);
const TH_M = ["ม.ค.","ก.พ.","มี.ค.","เม.ย.","พ.ค.","มิ.ย.","ก.ค.","ส.ค.","ก.ย.","ต.ค.","พ.ย.","ธ.ค."];
const thDate = iso => { const [y,m,d] = iso.slice(0,10).split("-").map(Number); return `${d} ${TH_M[m-1]} ${y+543}`; };
const hm = iso => iso ? iso.slice(11,16) : "";
// วันแบบ i-Tail: วันใหม่เริ่มเวลาตัดรอบ (07:00) · 00:00–06:59 ยังเป็นวันก่อนหน้า
const cutMs = () => { const [h, m] = String((typeof CFG !== "undefined" && CFG && CFG.cutoff) || "07:00").split(":").map(Number); return ((h || 0) * 60 + (m || 0)) * 6e4; };
const _bizC = new Map();  // จำผลไว้ (หน้าเรื่องติดตามเรียกซ้ำหลายพันครั้ง)
const bizISO = t => { const c = cutMs(), k = t + "|" + c; let v = _bizC.get(k); if(v) return v;
  const d = new Date((typeof t === "number" ? t : Date.parse(t)) - c); v = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
  if(_bizC.size > 20000) _bizC.clear(); _bizC.set(k, v); return v; };
const bizDM = t => { const [y, m, d] = bizISO(t).split("-").map(Number); return `${d} ${TH_M[m-1]}`; };
/* เลขเคส: GMP-261207-001 / PCC-261207-001 (เคสที่ยังไม่มี = เลขเดิม #n) */
const caseLbl = x => (x && (x.case_code || (x.case_no ? "#" + x.case_no : ""))) || "";
// ป้ายเลขเคส (+ Noti) สำหรับแสดงในรายการต่าง ๆ — ว่างถ้ายังไม่มีเลขเคส (ผลตรวจที่ไม่ใช่ "พบปัญหา")
const caseChip = (x, noti) => caseLbl(x) ? `<span class="cno" title="เลขเคส">เคส ${esc(caseLbl(x))}</span>${noti && x.noti_no ? `<span class="cno n" title="เลข Noti">Noti ${esc(x.noti_no)}</span>` : ""}` : "";
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const store = { get(k,d){ try{ return localStorage.getItem(k) ?? d }catch{ return d } }, set(k,v){ try{ localStorage.setItem(k,v) }catch{} } };
/* ชื่อผู้ตรวจของเครื่องนี้: เก็บทั้ง localStorage และ cookie (บางเบราว์เซอร์ในแอปล้าง localStorage) */
function getMyName(){
  const ls = store.get("pc_inspector","");
  if(ls) return ls;
  const m = document.cookie.match(/(?:^|; )pc_name=([^;]*)/);
  return m ? decodeURIComponent(m[1]) : "";
}
function setMyName(n){
  n = (n||"").trim().slice(0,60);
  store.set("pc_inspector", n);
  document.cookie = `pc_name=${encodeURIComponent(n)}; max-age=${60*60*24*400}; path=/; samesite=lax`;
  $("#meName").textContent = n || "ตั้งชื่อผู้ตรวจ";
  $("#inspector").value = n;
}

let CFG = null, STATUS = null, clockOffset = 0;
let formRound = null, FSTATUS = null;
const daysBetween = (a, b) => Math.round((new Date(b+"T00:00:00") - new Date(a+"T00:00:00")) / 864e5);
const canEdit = r => { const d = daysBetween(r, CFG.current_round); return d >= 0 && d <= (CFG.backdate_days ?? 7); };
const FS = () => (formRound && formRound !== CFG.current_round && FSTATUS) ? FSTATUS : STATUS;
const isG = z => z && z.deck === "gmp";
/* ป้ายกระบวนการของรายการ (Rawmat / จุดเตรียม / บรรจุ / Retort&Store) */
const CUSTS = ["Weruva", "Smucker", "MARS"];
const BOTH = "both", BOTH_CUST = "Weruva, Smucker";  // ค่าเดิม both = Weruva + Smucker · หลายลูกค้า = คั่นด้วย , · ไม่ระบุ (ค่าว่าง) = ไม่มีลูกค้า
const custList = v => { v = String(v || "").trim(); if(v === BOTH) return ["Weruva", "Smucker"]; const g = v.split(",").map(x => x.trim().toUpperCase()); return CUSTS.filter(c => g.includes(c.toUpperCase())); };
const custTxt = v => custList(v).join(", ");  // แสดงชื่อลูกค้าเต็ม (both → Weruva, Smucker)
const custVal = L => L.join(",") === "Weruva,Smucker" ? BOTH : L.join(",");  // ค่าที่เก็บ
const CUST_OPTS = [["Weruva"], ["Smucker"], ["MARS"], ["Weruva", "Smucker"], ["Weruva", "MARS"], ["Smucker", "MARS"], ["Weruva", "Smucker", "MARS"]];
const custKey = it => { if(!it || it.extra) return "none"; const L = custList(it.cust); return !L.length ? "none" : L.length === 1 ? L[0] : custVal(L) === BOTH ? "both" : "multi"; };
const custText = it => it && !it.extra ? custList(it.cust).join(", ") : "";
const custTag = it => { const k = custKey(it); if(k === "none") return "";
  return `<span class="ctag c-${k.toLowerCase()}" title="Checklist ของลูกค้า ${esc(custText(it))}">${esc(custText(it))}</span>`; };
// ★ หัวข้อทดลอง (pilot): แสดงในฟอร์ม/Dashboard แต่ยังไม่นับใน % ของ Dashboard
const pilotTag = it => it && it.pilot ? `<span class="ptag pilot" title="หัวข้อใหม่ · ยังไม่นับใน % ของ Dashboard">★</span>` : "";
function procTag(it){
  if(!it) return "";
  if(!it.proc) return pilotTag(it) + custTag(it);
  const i = ((CFG && CFG.process_tags) || []).indexOf(it.proc);
  return pilotTag(it) + `<span class="ptag pt${i < 0 ? "x" : i}">${esc(it.proc)}</span>` + custTag(it);
}
/* หัวข้อใหญ่ (ชุดสไลด์): Process Control / GMP / Retort Analysis */
const DECK_LIST = [{key: "pc", name: "Process Control"}, {key: "gmp", name: "GMP"}, {key: "retort", name: "Retort Analysis"}];
const deckOf = z => (z && z.deck) || "pc";
const deckIdx = z => Math.max(0, DECK_LIST.findIndex(d => d.key === deckOf(z)));
const deckName = k => (DECK_LIST.find(d => d.key === k) || DECK_LIST[0]).name;
/* การ์ด "ห้องเคมี" ใน Process Control / GMP: รวมหัวข้อห้องเคมีของหมวดนั้นจากทุกพื้นที่ แยกเป็น PF1 / PF2 · หน้ากรอกฟอร์ม / แท็บ PD แสดงหัวข้อเหล่านี้เฉพาะในการ์ดนี้ ไม่แสดงซ้ำในพื้นที่เดิม (noChem) */
const CHEM = "chem", CHEM_SUB = "ห้องเคมี", isChemItem = it => !it.extra && (it.proc === "ห้องเคมี" || /ห้องเคมี/.test(it.name || ""));
function chemZones(deck, src){
  const by = new Map();
  ((src || FS() || {}).zones || []).forEach(z => { if(deckOf(z) === "retort" || (deck && deckOf(z) !== deck)) return; const pl = (/^(PF\s*\d+)/i.exec(String(z.name || "")) || [])[1];
    z.items.filter(isChemItem).forEach(it => { const k = pl ? pl.replace(/\s+/g, "").toUpperCase() : "อื่น ๆ";
      if(!by.has(k)) by.set(k, []); const ci = it.cust ? null : (z.citems || []).find(c => (c.links || [c.id]).includes(it.id));  // ป้ายลูกค้าจาก Check List ลูกค้าของพื้นที่เดิม
      by.get(k).push({...it, ...(ci ? {cust: ci.cust} : {}), _src: deckName(deckOf(z)) + " · " + z.name}); }); });
  return [...by.entries()].sort((a, b) => a[0].localeCompare(b[0], "th", {numeric: true})).map(([k, items]) => { const cnt = items.filter(it => !it.pilot);
    return {id: CHEM + ":" + (deck ? deck + ":" : "") + k, name: "ห้องเคมี " + k, sub: CHEM_SUB, cdeck: deck, owner: [...new Set(items.map(it => it._src))].join(" / "), deck: CHEM, chem: true, items,
      done: cnt.filter(it => it.checked).length, total: cnt.length}; });
}
/* พื้นที่เดิมที่ตัดหัวข้อห้องเคมีออกแล้ว (นับจำนวนใหม่) · พื้นที่ที่มีแต่หัวข้อห้องเคมี = null (ไม่ต้องแสดงการ์ด) */
function noChem(z){
  if(deckOf(z) === "retort") return z;
  const ch = z.items.filter(isChemItem); if(!ch.length) return z;
  const items = z.items.filter(it => !isChemItem(it)); if(!items.some(it => !it.extra)) return null;
  const ids = new Set(ch.map(it => it.id)), cnt = ch.filter(it => !it.pilot);
  return {...z, items, citems: (z.citems || []).filter(c => !(c.links || [c.id]).every(id => ids.has(id))),
    done: (z.done || 0) - cnt.filter(it => it.checked).length, total: (z.total || 0) - cnt.length};
}
const zLabel = z => z.chem ? (z.cdeck && z.cdeck !== "pc" ? deckName(z.cdeck) + " · " : "") + z.name : deckOf(z) === "pc" ? z.name : deckName(deckOf(z)) + " · " + z.name;
let curSub = null;    // กลุ่มย่อยในหัวข้อ เช่น "WH" (WH1, WH5, ...)
let curGroup = null;  // "pc" / "gmp" = กำลังดูพื้นที่ในหัวข้อนั้น (null = หน้าเลือกหัวข้อ)
let curList = null;   // ในพื้นที่ที่มีหัวข้อลูกค้า: null = หน้าเลือกเมนู · "gen" = Check List ทั่วไป · "cust" = Check List ลูกค้า (MARS, Smucker, Weruva)
let inSubList = false;  // กำลังดู Check List ทั่วไป / ลูกค้า ของพื้นที่ที่มีทั้งสองเมนู (ปุ่มย้อนกลับ → หน้าเลือกเมนู)
let curCust = "";     // Check List ลูกค้า: กรองเฉพาะลูกค้าเดียว (ว่าง = ทุกลูกค้า)
/* Check List ลูกค้า = หัวข้อที่มีป้ายลูกค้า (หัวข้อเดียวกับใน Check List ทั่วไป · ผลตรวจชุดเดียวกัน ส่งที่เมนูไหนก็ขึ้นทั้งสองเมนู) */
const CUST_MENU = ["MARS", "Smucker", "Weruva"];  // ลำดับที่แสดงในเมนูลูกค้า
let curZone = null, viewRound = null, filter = "pending", sortMode = store.get("pc_sort","default");
let sheetItem = null, sheetStatus = "ปกติ", pages = [];

function toast(msg, err){ const t=$("#toast"); t.textContent=msg; t.className="toast on"+(err?" err":""); clearTimeout(t._h); t._h=setTimeout(()=>t.className="toast",2600); }
let gateWait = null;
function askAccess(){
  if(!gateWait) gateWait = new Promise(res => {
    $("#gate").classList.add("on"); $("#gateCode").focus();
    $("#gateForm").onsubmit = async e => {
      e.preventDefault();
      const fd = new FormData(); fd.append("code", $("#gateCode").value.trim());
      const r = await fetch("/api/login", {method:"POST", body:fd});
      if(r.ok){ $("#gate").classList.remove("on"); gateWait = null; res(); } else toast("รหัสไม่ถูกต้อง", true);
    };
  });
  return gateWait;
}
/* อัปโหลดแบบเห็นความคืบหน้า (%) */
function upload(url, method, fd, onProg){
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest(); x.open(method, url);
    x.upload.onprogress = e => { if(e.lengthComputable) onProg(e.loaded, e.total); };
    x.onload = () => {
      let j = null; try{ j = JSON.parse(x.responseText); }catch{}
      if(x.status >= 200 && x.status < 300) resolve(j);
      else reject(new Error((j && j.detail) || x.statusText || ("HTTP " + x.status)));
    };
    x.onerror = () => reject(new Error("เน็ตหลุดระหว่างอัปโหลด ลองกดบันทึกอีกครั้ง"));
    x.send(fd);
  });
}
async function api(url, opt){ let r = await fetch(url, opt);
  if(r.status===401){ let d = ""; try{ d = (await r.clone().json()).detail; }catch{} if(d === "LOGIN_REQUIRED") await showAuth(); else await askAccess(); r = await fetch(url, opt); } if(!r.ok){ let m=r.statusText; try{ m=(await r.json()).detail||m }catch{} throw new Error(m) } return r.json(); }

async function loadConfig(pre){
  CFG = pre || await api("/api/config");
  clockOffset = new Date(CFG.server_time) - Date.now();
  $("#appTitle").textContent = CFG.title;
  $("#cutLbl").textContent = CFG.cutoff;
  $("#roundLbl").textContent = "รอบ " + thDate(CFG.current_round);
  if(curZone && !String(curZone).startsWith(CHEM + ":") && !CFG.zones.find(z=>z.id===curZone)) curZone = null;
  if(!viewRound) viewRound = CFG.current_round;
  if(!$("#sheetBg").classList.contains("on")) $("#inspector").value = getMyName();
  $("#meName").textContent = getMyName() || "ตั้งชื่อผู้ตรวจ";
  document.querySelectorAll(".need-retort").forEach(b => b.hidden = !hasRetort());
}
function hasRetort(){ return !!(CFG && CFG.zones.some(z => deckOf(z) === "retort")); }

/* ลดงานหน้าจอ: ข้อมูลไม่เปลี่ยน → ไม่วาดใหม่ · แท็บที่ไม่ได้เปิดอยู่ → วาดตอนกดเปิดแท็บ */
let ST_SIG = "", ckDirty = false;
const cfgSig = () => CFG ? JSON.stringify(CFG.zones) + CFG.current_round + "|" + (CFG.title || "") : "";
async function loadStatus(pre, force){
  const cur = (pre && pre.round === CFG.current_round) ? pre : await api("/api/status?round="+CFG.current_round);
  STATUS = cur;
  $("#ovNum").textContent = `${cur.done}/${cur.total}`;
  $("#ovBar").style.width = (cur.total? cur.done/cur.total*100:0)+"%";
  $("#ovIssue").innerHTML = cur.issues ? `<b style="color:#fca5a5">พบปัญหา ${cur.issues}</b>` : "";
  const sig = JSON.stringify(cur) + "#" + cfgSig() + "#" + (ME ? ME.emp_id : "");
  if(!force && sig === ST_SIG) return;
  ST_SIG = sig;
  renderForm();
  if($("#tab-check").classList.contains("on")){ ckDirty = false; await renderChecklist(); } else ckDirty = true;
}

