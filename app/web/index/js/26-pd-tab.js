/* ---------- แท็บ PD: ใส่เลข Noti / เลขเคส → เห็นเคส → ถ่ายรูป → ปิดเคส ----------
   เคส = ผลตรวจที่พบปัญหา · เลข Noti QC กรอกในฟอร์ม QC · เลขเคสวิ่งอัตโนมัติ · ไม่มีหัวข้อให้ PD ตอบ (ถ่ายรูป + ปิดเคสเท่านั้น) */
const PDC_PAGE = 30;  // แสดงเคสทีละกี่ใบ (กด "แสดงเพิ่ม" เพื่อดูต่อ)
const PDC = { items: [], files: {}, dr: {}, notes: {}, q: "", busy: false, mode: "", shown: PDC_PAGE, f: (() => { let o = {}; try{ o = JSON.parse(store.get("pc_pdcf", "{}")) || {}; }catch{} return {state: o.state || "open", sort: o.sort === "old" ? "old" : "new"}; })(), counts: null, plants: [] };  // files: sid → [{kind: "image"|"video", file, url, vurl?, poster?}] ที่เลือกไว้ รอปิดเคส · dr: sid → {noti, remark} ที่พิมพ์ค้างไว้ (ไม่หายเมื่อวาดการ์ดใหม่)
const pdcQC = () => !!(ME && ME.dept === "QC");  // QC ปิดเคสเองได้โดยไม่ต้องแนบรูป
const pdcCan = () => !!(ME && ME.dept === "PD");  // ใส่เลข Noti / Remark: เฉพาะ PD
const cbxCan = () => !!(ME && (ME.dept === "PD" || ME.dept === "QC"));  // ถ่ายรูป/วิดีโอ + ปิดเคส / เปิดเคสอีกครั้ง: PD และ QC (QC ปิดเคสเองได้)
const pdcFmt = iso => iso ? `${thDate(bizISO(iso))} ${hm(iso)} น.` : "";

function pdcPreview(sid){
  const L = PDC.files[sid] || [];
  return L.map((f, k) => `<div class="pdc-pv">${f.url ? `<img src="${f.url}" alt="">` : ""}${f.kind === "video" ? `<span class="pdc-vb">▶ ${f.dur ? Math.round(f.dur) + " วิ" : "วิดีโอ"}</span>` : ""}<button type="button" data-pdcrm="${esc(sid)}:${k}" aria-label="เอาไฟล์นี้ออก">×</button></div>`).join("");
}
const pdcRevoke = f => { if(f.url) URL.revokeObjectURL(f.url); if(f.vurl) URL.revokeObjectURL(f.vurl); };
/* ----- ฟอมปิดเคส (ถ่ายรูป / วิดีโอ → ปิดเคส) ใช้ร่วมกันหลายหน้า: แท็บ PD · ฟอร์ม QC (ใต้ผลตรวจที่พบปัญหา) · หน้าต่างดูเคส / การ์ดใน Present
   ไฟล์ที่เลือกเก็บใน PDC.files[sid] · วาดซ้ำเฉพาะกล่อง (.cbx) ไม่ทำให้ช่อง Noti / Remark ที่กำลังพิมพ์หาย ----- */
function cbxInner(sid){
  const L = PDC.files[sid] || [], n = L.length, nvid = L.filter(f => f.kind === "video").length, k = esc(sid);
  return `<div class="pdc-pick">
      <label class="btn"><input type="file" accept="image/*" capture="environment" data-pdcfile="${k}" hidden>ถ่ายรูป</label>
      <label class="btn"><input type="file" accept="video/*" capture="environment" data-pdcfile="${k}" hidden>ถ่ายวิดีโอ</label>
      <label class="btn ghost"><input type="file" accept="image/*,video/*" multiple data-pdcfile="${k}" hidden>เลือกรูป / วิดีโอจากเครื่อง</label></div>
    <small class="pdc-lim">วิดีโอยาวไม่เกิน ${CFG.max_video_sec || 15} วินาที · แนบรวมไม่เกิน ${CFG.max_images || 8} ไฟล์</small>
    <div class="pdc-pvs">${pdcPreview(sid)}</div>
    ${n ? `<button type="button" class="btn pdc-close" data-pdcclose="${k}" ${PDC.busy ? "disabled" : ""}>ปิดเคส (${n} ไฟล์${nvid ? ` · วิดีโอ ${nvid}` : ""})</button>`
      : pdcQC() ? `<button type="button" class="btn pdc-close" data-pdcclose="${k}" ${PDC.busy ? "disabled" : ""}>ปิดเคส (ไม่แนบรูป)</button>` : ""}`;
}
const closeBox = sid => cbxCan() ? `<div class="pdc-act cbx" data-cbx="${esc(sid)}">${cbxInner(sid)}</div>` : "";
const cbxReopen = sid => cbxCan() ? `<div class="cbx-ro"><button type="button" class="btn ghost sm" data-pdcreopen="${esc(sid)}">เปิดเคสอีกครั้ง</button></div>` : "";
function cbxRefresh(sid){ document.querySelectorAll(".cbx").forEach(el => { if(el.dataset.cbx === sid) el.innerHTML = cbxInner(sid); });
  const n = (PDC.files[sid] || []).length;  // ปุ่ม "ปิดเคส" ข้างบันทึก Noti / Remark: บอกจำนวนไฟล์ที่แนบไว้
  cbxBtns("data-pdcqclose", sid).forEach(b => { b.disabled = PDC.busy; if(!PDC.busy) b.textContent = "ปิดเคส" + (n ? ` (${n} ไฟล์)` : ""); }); }
// เคสถูกปิด / เปิดใหม่ (c = เคสจากเซิร์ฟเวอร์) → อัปเดตทุกที่ที่แสดงเคสนี้อยู่ โดยไม่ต้องโหลดหน้าใหม่
function pdcApply(sid, c){
  const pdr = c.closed ? {closed: true, by: c.closed_by, dept: c.closed_dept, at: c.closed_at, note: c.close_note || "", photos: (c.photos || []).map(m => m.file)} : {};
  PDC.items = PDC.items.map(x => x.sid === sid ? c : x);
  if(PDC.items.some(x => x.sid === sid)) pdcDraw();
  if(typeof PDN !== "undefined" && PDN.by && PDC.mode === "b") pdnLoadCounts();  // ตัวเลขบนการ์ด / ปุ่มสถานะ
  if(typeof prevSubs !== "undefined" && prevSubs[sid]){  // ฟอร์ม QC: กล่องสถานะเคสใต้ผลตรวจ (รวมสำเนาในหน้าต่างขยายเต็มจอ)
    prevSubs[sid].pdr = pdr; document.querySelectorAll(".pdr[data-pdr]").forEach(el => { if(el.dataset.pdr === sid) el.outerHTML = pdPanel(prevSubs[sid]); });
  }
  if(typeof PB !== "undefined" && PB.data && PB.data.items){ PB.data.items.forEach(x => { if(x.sid === sid) x.pdr = pdr; }); if($("#probBox") && $("#probBox").open) drawProb(); }
  if(typeof PR !== "undefined"){
    const rows = ((PR.data && PR.data.items) || []).filter(x => x.sid === sid);
    if(!rows.length) PR.key = "";  // ไม่ได้โหลดอยู่ → เปิด Present ครั้งหน้าโหลดใหม่
    rows.forEach(x => { x.pdr = pdr; x.pd_media = c.closed ? (c.photos || []) : []; });
    if(rows.length && PR.data && !$("#tab-check").hidden && $("#tab-check").classList.contains("on") && $("#tab-check").dataset.pg === "present") prDraw();
    if(rows.length && !$("#prFull").hidden) prFullDraw();
  }
  if(typeof loadHeatmap === "function") loadHeatmap();
  setTimeout(loadNotif, 300);
}
const pdcDueTag = c => c.due_date && typeof dueTag === "function" ? dueTag({due_date: c.due_date, status: c.status || "พบปัญหา", pdr: c.closed ? {closed: true} : {}}) : "";
// ช่อง Due date แสดงเป็น วัน/เดือน/ปี (พ.ศ.) เสมอ · ช่องเลือกวันที่ของเบราว์เซอร์ซ้อนอยู่ด้านบนแบบโปร่งใส (แตะแล้วเปิดปฏิทินเหมือนเดิม)
const pdcDmy = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ""); return m ? `${m[3]}/${m[2]}/${+m[1] + 543}` : "วว/ดด/ปปปป"; };
async function pdcDue(sid, v){
  const c = PDC.items.find(x => x.sid === sid); if(!c) return;
  try{
    const r = await api(`/api/submissions/${sid}/due`, {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({due_date: v, by: typeof getMyName === "function" ? getMyName() : ""})});
    c.due_date = r.due_date || ""; toast(c.due_date ? "บันทึก Due date แล้ว ✓" : "ลบ Due date แล้ว");
    if(typeof PR !== "undefined") PR.key = "";  // Present โหลดใหม่ครั้งหน้า (เห็น Due date ที่แก้)
  }catch(err){ console.error("pd due save error:", err); toast("บันทึก Due date ไม่สำเร็จ: " + err.message, true); }
  pdcDraw();
}
function pdcCard(c){
  const can = pdcCan();
  const qcPh = (c.qc_media || []).length ? `<div class="thumbs pdc-ph">${c.qc_media.map(m => `<div><img src="${m.thumb || m.poster}" data-full="${m.kind === "video" ? m.poster : m.url}" loading="lazy" alt=""></div>`).join("")}</div>` : "";
  const head = `<div class="pdc-h"><b class="pdc-no">เคส ${esc(caseLbl(c) || "#-")}</b>${c.noti_no ? `<span class="pdc-noti">Noti ${esc(c.noti_no)}</span>` : `<span class="pdc-noti none">ไม่มีเลข Noti</span>`}
    ${pdcDueTag(c)}<span class="pdc-st ${c.closed ? "done" : "open"}">${c.closed ? "ปิดเคสแล้ว" : "รอปิดเคส"}</span>${c.aid ? `<button type="button" class="pdc-zoom" data-pdczoom="${esc(c.sid)}" title="ดูรายละเอียดผลตรวจแบบเต็มจอ (เหมือนหน้า QC)">${ic("eye", 15)}ดูรายละเอียด</button>` : ""}</div>`;
  const info = `<div class="pdc-i"><b>${esc(c.area)}</b>${c.topic ? ` · ${esc(c.topic)}` : ""}<small>${esc(c.zone)}${c.zone ? " · " : ""}ผู้ตรวจ ${nmd(c.inspector)} · ${pdcFmt(c.at)}</small>
    ${c.notify_to || c.supervisor ? `<small>ผู้รับแจ้ง ${esc(c.notify_to || "–")} · PD Supervisor ${esc(c.supervisor || "–")}</small>` : ""}</div>`;
  const note = c.note ? `<p class="pdc-n">${esc(c.note)}</p>` : "";
  const dr = PDC.dr[c.sid] || {}, nv = dr.noti ?? c.noti_no, rv = dr.remark ?? c.pd_remark;
  // Noti No / Remark: ไม่บังคับกรอก · PD ใส่ย้อนหลังได้ตลอด (ก่อนหรือหลังปิดเคส)
  // Due date (กำหนดแก้ไขเสร็จ): ช่องเดียวกับที่ QC ใส่ในฟอร์ม · PD / QC ใส่ แก้ หรือลบได้ตลอด → บันทึกทันทีเมื่อเลือกวันที่
  const due = cbxCan() ? `<div class="pdc-due"><label>Due date <small>กำหนดแก้ไขเสร็จ</small><span class="pdc-dbox"><span class="pdc-dtxt ${c.due_date ? "" : "ph"}">${pdcDmy(c.due_date)}</span>${ic("calendar", 16)}<input type="date" data-pdcdue="${esc(c.sid)}" value="${esc(c.due_date || "")}" aria-label="Due date (วัน/เดือน/ปี)"></span></label>${c.due_date ? `<button type="button" class="btn ghost sm" data-pdcdueclr="${esc(c.sid)}">ลบ Due date</button>` : ""}</div>` : "";
  const edit = can ? `<div class="pdc-edit"><div class="pdc-et">เลข Noti / Remark <small>ไม่บังคับกรอก · ใส่ย้อนหลังได้</small></div>
      <label>Noti No<input type="text" data-pdcnoti="${esc(c.sid)}" maxlength="60" autocomplete="off" value="${esc(nv)}" placeholder="เช่น N-69-123"></label>
      <label>Remark<textarea data-pdcremark="${esc(c.sid)}" rows="2" maxlength="1000" placeholder="หมายเหตุจากฝ่ายผลิต">${esc(rv)}</textarea></label>
      <div class="pdc-ebtn"><button type="button" class="btn ghost sm" data-pdcsave="${esc(c.sid)}" ${PDC.busy ? "disabled" : ""}>บันทึก Noti / Remark</button>${c.closed ? "" : `<button type="button" class="btn sm pdc-qclose" data-pdcqclose="${esc(c.sid)}" ${PDC.busy ? "disabled" : ""}>ปิดเคส${(PDC.files[c.sid] || []).length ? ` (${PDC.files[c.sid].length} ไฟล์)` : ""}</button>`}</div></div>`
    : (c.pd_remark ? `<p class="pdc-n"><b>Remark (PD):</b> ${esc(c.pd_remark)}</p>` : "");
  let foot;
  if(c.closed){
    foot = `<div class="pdc-done"><b>ปิดเคสโดย ${pdrBy({by: c.closed_by, dept: c.closed_dept})}</b><small>${pdcFmt(c.closed_at)}</small>${c.close_note ? `<p class="pdc-cn">${esc(c.close_note)}</p>` : ""}${pdrPhotos({photos: (c.photos || []).map(m => m.file)})}${cbxReopen(c.sid)}</div>`;
  }else if(cbxCan()){
    foot = closeBox(c.sid);
  }else{
    foot = `<p class="pdc-hint">เฉพาะแผนก PD หรือ QC ปิดเคสได้</p>`;
  }
  return `<article class="pdc ${c.closed ? "closed" : ""}" data-pdcase="${esc(c.sid)}">${head}${info}${note}${qcPh}${due}${edit}${foot}</article>`;
}
/* ดูเคสแบบการ์ด (เหมือนหน้า QC): ประเภท (Process Control / GMP) → พื้นที่ (PF1, PF2, WH, ห้องเคมี …) → รายการเคสของพื้นที่นั้น
   แต่ละพื้นที่เลือกดู รอปิดเคส / ปิดแล้ว / ทั้งหมด และเรียง ใหม่ → เก่า / เก่า → ใหม่ ได้ · แต่ละเคสแนบรูป / วิดีโอแล้วปิดเคสได้เลย */
const PDN = {g: null, c: null, by: null};
const pdnSkip = z => String(z.sub || "").trim().toUpperCase() === "WH" || /\bWH\d*\b|warehouse/i.test(z.name || "");  // แท็บ PD ไม่แสดงพื้นที่คลังสินค้า (WH / Warehouse) · เซิร์ฟเวอร์ก็ไม่ส่งเคสของพื้นที่นี้มา
const pdnZones = () => ((typeof CFG !== "undefined" && CFG && CFG.zones) || []).filter(z => !pdnSkip(z));  // CFG ยังไม่โหลด (เพิ่งเข้าระบบ) = ยังไม่มีพื้นที่
const pdnSum = aids => aids.reduce((a, k) => { const c = (PDN.by || {})[k]; if(c){ a[0] += c[0]; a[1] += c[1]; } return a; }, [0, 0]);
function pdnCards(g){  // การ์ดพื้นที่ในประเภท g · โครงเดียวกับหน้า QC (พื้นที่เดี่ยว · กลุ่มย่อย เช่น WH · ห้องเคมี)
  const by = PDN.by || {}, aidsOf = zids => Object.keys(by).filter(k => zids.includes(by[k][2]) && !chemIds.has(k));
  const CZ = chemZones(g, {zones: pdnZones()}), chemIds = new Set(CZ.flatMap(z => z.items.map(it => it.id)));  // เคสห้องเคมีอยู่ในการ์ดห้องเคมีที่เดียว
  const zs = pdnZones().filter(z => deckOf(z) === g && noChem(z)), out = [], seen = new Set();
  zs.forEach(z => {
    if(!z.sub){ out.push({key: "z:" + z.id, name: z.name, aids: aidsOf([z.id])}); return; }
    if(seen.has(z.sub)) return; seen.add(z.sub);
    const m = zs.filter(x => x.sub === z.sub);
    out.push({key: "s:" + z.sub, name: z.sub, chip: `${m.length} จุด`, aids: aidsOf(m.map(x => x.id))});
  });
  if(CZ.length){
    out.splice(Math.min(3, out.length), 0, {key: "chem", name: CHEM_SUB, chip: `${CZ.length} จุด`, aids: Object.keys(by).filter(k => chemIds.has(k))}); }
  const live = new Set(pdnZones().map(z => z.id)), old = Object.keys(by).filter(k => by[k][3] === g && !live.has(by[k][2]));
  if(old.length) out.push({key: "old", name: "พื้นที่เดิม", sub: "พื้นที่ที่ถูกลบ / ย้ายแล้ว", aids: old});
  return out;
}
function pdnCard(attr, color, title, chip, sub, aids, cls){
  const [o, c] = pdnSum(aids), t = o + c;
  return `<button type="button" class="zbtn fc fc-${color} ${cls || ""} ${PDN.by && !o ? "pdn-ok" : ""}" ${attr}>
      <span class="fc-panel"><b class="fc-t">${title}${chip ? `<span class="gtag">${chip}</span>` : ""}</b>${sub ? `<span class="fc-sub">${sub}</span>` : ""}
        <span class="badge ${o ? "" : "ok"}">${!PDN.by ? "กำลังโหลด…" : o ? `รอปิดเคส ${o} เคส` : t ? "ปิดเคสครบแล้ว ✓" : "ไม่มีเคส ✓"}</span>
        <span class="zrow${t ? "" : " pdn-none"}"><span class="bar"><i style="width:${t ? c / t * 100 : 0}%"></i></span><em title="ปิดแล้ว / ทั้งหมด">${c}/${t}</em></span>
        <span class="fc-go">Open</span></span></button>`;
}
const pdnGroups = () => DECK_LIST.filter(g => g.key !== "retort").filter(g => pdnZones().some(z => deckOf(z) === g.key) || Object.values(PDN.by || {}).some(v => v[3] === g.key));
function pdnCur(){ return PDN.g && PDN.c ? pdnCards(PDN.g).find(x => x.key === PDN.c) : null; }
function pdcBrDraw(){  // แถบด้านบน + การ์ด / ตัวเลือกสถานะของพื้นที่ที่เปิดอยู่
  const grid = $("#pdcGrid"), bar = $("#pdcBr"), C = pdnCur(), G = PDN.g && DECK_LIST.find(g => g.key === PDN.g);
  if(PDC.mode === "q"){ grid.hidden = true; bar.innerHTML = `<div class="zbar-top pdn-bar"><button type="button" class="back" data-pdnback aria-label="กลับ">${pdnBackIc}</button><div class="t"><b>ผลการค้นหา “${esc(PDC.q)}”</b><span>กดย้อนกลับเพื่อดูเคสตามพื้นที่</span></div></div>`; return; }
  if(PDN.c && !C){ PDN.c = null; }
  if(!G){  // หน้าแรก: การ์ดประเภท
    bar.innerHTML = PDN.since ? `<p class="pdn-since">แสดงเคสตั้งแต่ ${thDate(PDN.since)} (วันที่เริ่มใช้งาน) เป็นต้นไป</p>` : "";
    grid.hidden = false; grid.className = "zgrid groups pdn-grid";
    grid.innerHTML = pdnGroups().map(g => { const zs = pdnCards(g.key), aids = [...new Set(zs.flatMap(x => x.aids))];
      return pdnCard(`data-pdng="${g.key}"`, g.key === "gmp" ? "b" : "o", esc(g.name), `${zs.filter(x => x.key !== "chem" && x.key !== "old").length} พื้นที่`, "", aids, "grp"); }).join("") + (typeof retortCard === "function" ? retortCard() : "");
    return;
  }
  const back = `<button type="button" class="back" data-pdnback aria-label="ย้อนกลับ">${pdnBackIc}</button>`;
  if(!C){  // การ์ดพื้นที่ในประเภทนั้น
    const zs = pdnCards(G.key), aids = [...new Set(zs.flatMap(x => x.aids))], [o, c] = pdnSum(aids);
    bar.innerHTML = `<div class="zbar-top pdn-bar">${back}<div class="t"><b>${esc(G.name)}</b><span>เลือกพื้นที่เพื่อดูเคส</span></div><div class="zcount" title="ปิดแล้ว / ทั้งหมด">${o ? `<i class="pdn-o">รอปิด ${o}</i>` : ""}${c}/${o + c}</div></div>`;
    grid.hidden = false; grid.className = "zgrid pdn-grid";
    grid.innerHTML = zs.map((x, i) => pdnCard(`data-pdnc="${esc(x.key)}"`, ["o", "b", "c", "v"][i % 4], esc(x.name), x.chip || "", esc(x.sub || ""), x.aids, x.chip ? "grp sub" : "")).join("");
    return;
  }
  // รายการเคสของพื้นที่: เลือกสถานะ + เรียงวันที่
  const [o, c] = pdnSum(C.aids), st = PDC.f.state, so = PDC.f.sort || "new";
  const seg = [["open", `รอปิดเคส <b>${o}</b>`], ["closed", `ปิดแล้ว <b>${c}</b>`], ["all", `ทั้งหมด <b>${o + c}</b>`]]
    .map(([v, l]) => `<button type="button" data-pdcf="state" data-v="${v}" class="${st === v ? "on" : ""}">${l}</button>`).join("");
  bar.innerHTML = `<div class="zbar-top pdn-bar">${back}<div class="t"><b>${esc(G.name)} · ${esc(C.name)}</b><span>เคสที่พบปัญหาในพื้นที่นี้</span></div><div class="zcount">${c}/${o + c}</div></div>
    <div class="pdn-tools"><div class="seg pdc-seg">${seg}</div>
      <label class="pdn-sort">เรียง<select data-pdcs="sort"><option value="new" ${so === "new" ? "selected" : ""}>ใหม่ → เก่า</option><option value="old" ${so === "old" ? "selected" : ""}>เก่า → ใหม่</option></select></label></div>`;
  grid.hidden = true;
}
const pdnBackIc = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M15 18l-6-6 6-6"/></svg>`;
async function pdnLoadCounts(){
  try{ const r = await api("/api/pd/case_counts"); PDN.by = r.by_aid || {}; PDN.since = r.since || ""; }catch(err){ console.error("pd case counts error:", err); PDN.by = PDN.by || {}; }
  for(let i = 0; i < 50 && !pdnZones().length; i++) await new Promise(ok => setTimeout(ok, 200));  // รอข้อมูลพื้นที่ (CFG) โหลดเสร็จก่อนวาดการ์ด
  if(PDC.mode !== "q") pdcBrDraw();
}
async function pdcBrowse(){  // เปิดแท็บ / กลับจากการค้นหา / เปลี่ยนสถานะ → วาดหน้าตามตำแหน่งที่อยู่ (การ์ด หรือ รายการเคสของพื้นที่)
  PDC.mode = "b"; PDC.shown = PDC_PAGE; pdcBrDraw();
  const C = pdnCur();
  if(!C){ PDC.items = []; $("#pdcOut").innerHTML = ""; pdnLoadCounts(); return; }
  pdcDraw("กำลังโหลดเคส…");
  const f = PDC.f, key = C.key;
  if(!C.aids.length){ PDC.items = []; pdcDraw("ยังไม่มีเคสในพื้นที่นี้"); return; }
  try{
    const r = await api(`/api/pd/cases?state=${f.state}&days=3650&sort=${f.sort === "old" ? "old" : "new"}&aids=${encodeURIComponent(C.aids.join(","))}`);
    if(PDC.mode !== "b" || PDN.c !== key) return;
    PDC.items = r.items || [];
    pdcDraw(PDC.items.length ? "" : (f.state === "open" ? "ไม่มีเคสที่รอปิดในพื้นที่นี้ ✓" : f.state === "closed" ? "ยังไม่มีเคสที่ปิดแล้ว" : "ไม่มีเคส"));
    if(r.total > PDC.items.length) $("#pdcOut").insertAdjacentHTML("beforeend", `<p class="pdc-msg">แสดง ${PDC.items.length} จาก ${r.total} เคส</p>`);
  }catch(err){ console.error("pd cases error:", err); pdcDraw(`โหลดเคสไม่สำเร็จ: ${esc(err.message)}`); }
}
function pdnGo(g, c){ PDN.g = g; PDN.c = c; $("#pdcQ").value = ""; PDC.q = ""; pdcBrowse(); scrollTo({top: 0}); }
function pdcDraw(msg){
  const out = $("#pdcOut");
  if(msg){ out.innerHTML = `<p class="pdc-msg">${msg}</p>`; return; }
  const n = PDC.items.length, k = Math.min(PDC.shown, n);
  out.innerHTML = PDC.items.slice(0, k).map(pdcCard).join("") + (k < n ? `<button type="button" class="btn ghost pdc-more" data-pdcmore>แสดงเพิ่ม (เหลืออีก ${n - k} เคส)</button>` : "");
}
async function pdcSearch(){
  const q = $("#pdcQ").value.trim(); if(!q){ pdcBrowse(); return; }  // ช่องว่าง = กลับไปดูรายการตามตัวกรอง
  PDC.q = q; PDC.mode = "q"; PDC.shown = PDC_PAGE; pdcBrDraw(); $("#pdcGo").disabled = true; pdcDraw("กำลังค้นหา…");
  try{
    const r = await api("/api/pd/case?q=" + encodeURIComponent(q));
    PDC.items = r.items || [];
    pdcDraw(PDC.items.length ? "" : `ไม่พบเคส “${esc(q)}” · ลองพิมพ์คำให้สั้นลง หรือตรวจเลขเคส (เช่น GMP-261207-001) / เลข Noti อีกครั้ง`);
    if(PDC.items.length) $("#pdcOut").insertAdjacentHTML("afterbegin", `<p class="pdc-cnt">${r.text ? "ค้นจากหัวข้อ / รายละเอียด · " : ""}พบ ${r.total || PDC.items.length} เคส${r.total > PDC.items.length ? ` (แสดง ${PDC.items.length} เคสล่าสุด · พิมพ์คำเพิ่มเพื่อให้แคบลง)` : ""}</p>`);
  }catch(err){ console.error("pd case search error:", err); pdcDraw(`ค้นหาไม่สำเร็จ: ${esc(err.message)}`); }
  finally{ $("#pdcGo").disabled = false; }
}
async function pdcAddFiles(sid, list){
  const L = PDC.files[sid] = PDC.files[sid] || [];
  const max = CFG.max_images || 8;
  for(const f of list){
    if(L.length >= max){ toast(`แนบได้ไม่เกิน ${max} ไฟล์`, true); break; }
    if((f.type || "").startsWith("video/") || /\.(mp4|mov|m4v|webm|3gp)$/i.test(f.name || "")){
      const v = await prepVideo(f);  // ตรวจความยาว / ขนาด + ทำภาพหน้าปก (ฟังก์ชันเดียวกับฟอร์ม QC)
      if(v){ L.push(v); const mb = f.size / 1048576; if(mb > 15) toast(`วิดีโอขนาด ${mb.toFixed(0)} MB อาจอัปโหลดนาน — แนะนำตั้งกล้องเป็น 720p/1080p (ไม่ใช่ 4K)`, true); }
      continue;
    }
    const g = await compress(f);
    L.push({kind: "image", file: g, url: URL.createObjectURL(g)});
  }
  cbxRefresh(sid);
}
const cbxBtns = (attr, sid) => [...document.querySelectorAll(`[${attr}]`)].filter(b => b.getAttribute(attr) === sid);
async function pdcClose(sid){
  const L = PDC.files[sid] || []; if((!L.length && !pdcQC()) || PDC.busy) return;
  if(!await askChoice({title: "ปิดเคสนี้เลยไหม?", msg: pdcQC() && !L.length ? "ไม่แนบรูป · ข้อความในช่องการแก้ไข (QC) จะแสดงเป็น Remark" : `แนบ ${L.length} ไฟล์`, no: "ยังไม่ปิดเคส", yes: "ปิดเคสเลย"})) return;
  const fd = new FormData();
  L.forEach(f => { if(f.kind === "video"){ fd.append("videos_0", f.file, f.file.name || "video.mp4"); fd.append("vposters_0", f.poster || new Blob(), "poster.jpg"); }
    else fd.append("images_0", f.file, f.file.name || "photo.jpg"); });
  PDC.busy = true; cbxRefresh(sid);
  const btns = cbxBtns("data-pdcclose", sid), say = t => btns.forEach(b => { b.disabled = true; b.textContent = t; }); say("กำลังปิดเคส…");
  try{
    const r = await upload(`/api/pd/case/${sid}/close`, "POST", fd, (a, t) => say(a < t ? `กำลังอัปโหลด ${Math.round(a / t * 100)}%` : "กำลังปิดเคส…"));
    L.forEach(pdcRevoke); delete PDC.files[sid]; delete PDC.notes[sid];
    toast("ปิดเคสแล้ว ✓"); pdcApply(sid, r.case);
  }catch(err){ console.error("pd case close error:", err); toast("ปิดเคสไม่สำเร็จ: " + err.message, true); }
  finally{ PDC.busy = false; if(PDC.items.length) pdcDraw(); cbxRefresh(sid); }
}
/* ปุ่ม "ปิดเคส" ข้างปุ่มบันทึก Noti / Remark: บันทึก Noti / Remark ที่พิมพ์ค้างไว้ก่อน แล้วปิดเคสด้วยรูป / วิดีโอที่แนบไว้
   ยังไม่ได้แนบ → บอกให้ถ่ายรูป / วิดีโอก่อน (ปิดเคสต้องมีรูปหรือวิดีโออย่างน้อย 1 ไฟล์) */
async function pdcQuickClose(sid){
  if(PDC.busy) return;
  if(!(PDC.files[sid] || []).length && !pdcQC()){
    toast("ถ่ายรูป / วิดีโอ หรือเลือกจากเครื่องอย่างน้อย 1 ไฟล์ก่อนปิดเคส", true);
    const box = [...document.querySelectorAll(".cbx")].find(el => el.dataset.cbx === sid);
    if(box){ box.scrollIntoView({behavior: "smooth", block: "center"}); box.classList.remove("pdc-flash"); void box.offsetWidth; box.classList.add("pdc-flash"); }
    return;
  }
  const d = PDC.dr[sid], c = PDC.items.find(x => x.sid === sid) || {};
  if(d && ((d.noti ?? c.noti_no) !== c.noti_no || (d.remark ?? c.pd_remark) !== c.pd_remark)) await pdcSave(sid);
  pdcClose(sid);
}
async function pdcSave(sid){
  if(PDC.busy) return;
  const noti = document.querySelector(`[data-pdcnoti="${sid}"]`), rem = document.querySelector(`[data-pdcremark="${sid}"]`); if(!noti || !rem) return;
  PDC.busy = true;
  const btn = document.querySelector(`[data-pdcsave="${sid}"]`); if(btn){ btn.disabled = true; btn.textContent = "กำลังบันทึก…"; }
  try{
    const r = await api(`/api/pd/case/${sid}/info`, {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({noti_no: noti.value.trim(), remark: rem.value.trim()})});
    delete PDC.dr[sid]; PDC.items = PDC.items.map(c => c.sid === sid ? r.case : c);
    toast("บันทึก Noti / Remark แล้ว ✓");
    if(typeof PR !== "undefined"){ PR.key = ""; }  // ตาราง Present โหลดใหม่ครั้งหน้า (เห็น Noti / Remark ที่ใส่)
  }catch(err){ console.error("pd case info save error:", err); toast("บันทึกไม่สำเร็จ: " + err.message, true); }
  finally{ PDC.busy = false; pdcDraw(); }
}
async function pdcReopen(sid){
  if(!confirm("เปิดเคสนี้อีกครั้ง? (รูป/วิดีโอที่ถ่ายตอนปิดเคสจะถูกลบ)")) return;
  try{
    const r = await api(`/api/pd/case/${sid}/reopen`, {method: "POST"});
    toast("เปิดเคสอีกครั้งแล้ว"); pdcApply(sid, r.case);
  }catch(err){ console.error("pd case reopen error:", err); toast(err.message, true); }
}
$("#pdcGo").addEventListener("click", pdcSearch);
$("#pdcBr").addEventListener("click", e => {
  if(e.target.closest("[data-pdnback]")){
    if(PDC.mode === "q"){ $("#pdcQ").value = ""; PDC.q = ""; pdcBrowse(); }
    else pdnGo(PDN.c ? PDN.g : null, null);
    return; }
  const b = e.target.closest("[data-pdcf]"); if(!b) return;
  PDC.f[b.dataset.pdcf] = b.dataset.v; store.set("pc_pdcf", JSON.stringify(PDC.f)); pdcBrowse(); });
$("#pdcBr").addEventListener("change", e => {
  const sel = e.target.closest("[data-pdcs]"); if(!sel) return;
  PDC.f[sel.dataset.pdcs] = sel.value; store.set("pc_pdcf", JSON.stringify(PDC.f)); pdcBrowse(); });
$("#pdcGrid").addEventListener("click", e => {
  const g = e.target.closest("[data-pdng]"), c = e.target.closest("[data-pdnc]");
  if(g) pdnGo(g.dataset.pdng, null); else if(c) pdnGo(PDN.g, c.dataset.pdnc); });
$("#pdcQ").addEventListener("keydown", e => { if(e.key === "Enter"){ e.preventDefault(); pdcSearch(); } });
// ฟอมปิดเคสอยู่ได้หลายหน้า (แท็บ PD · ฟอร์ม QC · Present) → รับเหตุการณ์ที่ document
document.addEventListener("change", e => {
  const inp = e.target.closest && e.target.closest("[data-pdcfile]"); if(!inp) return;
  const files = [...inp.files]; inp.value = ""; if(files.length) pdcAddFiles(inp.dataset.pdcfile, files);
});
// ดูรายละเอียด → เปิดผลตรวจแบบขยายเต็มจอ หน้าต่างเดียวกับปุ่ม "ขยาย" ของ QC (อ่านอย่างเดียว)
$("#pdcOut").addEventListener("click", e => { const b = e.target.closest("[data-pdczoom]"); if(!b) return; const c = PDC.items.find(x => x.sid === b.dataset.pdczoom); if(c){ $("#subFull").classList.add("pdv"); pbOpenFull(c.aid, c.round, c.sid).then(() => { if(!$("#subFull").classList.contains("on")) $("#subFull").classList.remove("pdv"); }); } });
$("#pdcOut").addEventListener("click", e => { const d = e.target.closest("[data-pdcdue]"); if(d && d.showPicker){ try{ d.showPicker(); }catch{} } });  // คอม: คลิกตรงไหนของช่องก็เปิดปฏิทิน
$("#pdcOut").addEventListener("change", e => { const d = e.target.closest("[data-pdcdue]"); if(d && !PDC.busy) pdcDue(d.dataset.pdcdue, d.value); });
$("#pdcOut").addEventListener("click", e => { const b = e.target.closest("[data-pdcdueclr]"); if(b && confirm("ลบ Due date ของเคสนี้?")) pdcDue(b.dataset.pdcdueclr, ""); });
$("#pdcOut").addEventListener("input", e => {  // จำที่พิมพ์ไว้ — การ์ดถูกวาดใหม่ตอนเพิ่ม/เอารูปออก ต้องไม่ทำให้ข้อความหาย
  const n = e.target.closest("[data-pdcnoti]"), r = e.target.closest("[data-pdcremark]");
  if(n) (PDC.dr[n.dataset.pdcnoti] = PDC.dr[n.dataset.pdcnoti] || {}).noti = n.value;
  if(r) (PDC.dr[r.dataset.pdcremark] = PDC.dr[r.dataset.pdcremark] || {}).remark = r.value;
});
document.addEventListener("click", e => {
  if(e.target.closest("[data-pdcmore]")){ PDC.shown += PDC_PAGE; pdcDraw(); return; }
  const rm = e.target.closest("[data-pdcrm]"), cl = e.target.closest("[data-pdcclose]"), ro = e.target.closest("[data-pdcreopen]"), sv = e.target.closest("[data-pdcsave]");
  if(rm){ const [sid, k] = rm.dataset.pdcrm.split(":"), L = PDC.files[sid] || []; const f = L.splice(+k, 1)[0]; if(f) pdcRevoke(f); cbxRefresh(sid); }
  else if(cl) pdcClose(cl.dataset.pdcclose);
  else if(ro) pdcReopen(ro.dataset.pdcreopen);
  else if(sv) pdcSave(sv.dataset.pdcsave);
  else if(e.target.closest("[data-pdcqclose]")) pdcQuickClose(e.target.closest("[data-pdcqclose]").dataset.pdcqclose);
});
document.querySelector('nav.tabs [data-tab="pd"]').addEventListener("click", () => { if(PDC.mode !== "q" && !PDC.busy && !Object.keys(PDC.files).length) pdcBrowse(); });  // เปิดแท็บ = แสดงรายการเคสเลย
// บัญชี PD: เข้าระบบแล้วไปแท็บ PD ทันที (ใส่เลข Noti ได้เลย) · เรียกจากขั้นตอนเปิดหน้าเว็บหลังเข้าสู่ระบบ
function pdcLanding(){ if(pdcCan()){ const b = document.querySelector('nav.tabs [data-tab="pd"]'); if(b && !b.hidden) b.click(); } }
