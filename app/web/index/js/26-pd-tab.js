/* ---------- แท็บ PD: ใส่เลข Noti / เลขเคส → เห็นเคส → ถ่ายรูป → ปิดเคส ----------
   เคส = ผลตรวจที่พบปัญหา · เลข Noti QC กรอกในฟอร์ม QC · เลขเคสวิ่งอัตโนมัติ · ไม่มีหัวข้อให้ PD ตอบ (ถ่ายรูป + ปิดเคสเท่านั้น) */
const PDC = { items: [], files: {}, dr: {}, notes: {}, q: "", busy: false, mode: "", f: Object.assign({deck: "", plant: "", state: "open", days: "30", sort: "new"}, (() => { try{ return JSON.parse(store.get("pc_pdcf", "{}")) || {}; }catch{ return {}; } })()), counts: null, plants: [] };  // files: sid → [{kind: "image"|"video", file, url, vurl?, poster?}] ที่เลือกไว้ รอปิดเคส · dr: sid → {noti, remark} ที่พิมพ์ค้างไว้ (ไม่หายเมื่อวาดการ์ดใหม่)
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
    ${n ? `<button type="button" class="btn pdc-close" data-pdcclose="${k}" ${PDC.busy ? "disabled" : ""}>ปิดเคส (${n} ไฟล์${nvid ? ` · วิดีโอ ${nvid}` : ""})</button>` : ""}`;
}
const closeBox = sid => cbxCan() ? `<div class="pdc-act cbx" data-cbx="${esc(sid)}">${cbxInner(sid)}</div>` : "";
const cbxReopen = sid => cbxCan() ? `<div class="cbx-ro"><button type="button" class="btn ghost sm" data-pdcreopen="${esc(sid)}">เปิดเคสอีกครั้ง</button></div>` : "";
function cbxRefresh(sid){ document.querySelectorAll(".cbx").forEach(el => { if(el.dataset.cbx === sid) el.innerHTML = cbxInner(sid); }); }
// เคสถูกปิด / เปิดใหม่ (c = เคสจากเซิร์ฟเวอร์) → อัปเดตทุกที่ที่แสดงเคสนี้อยู่ โดยไม่ต้องโหลดหน้าใหม่
function pdcApply(sid, c){
  const pdr = c.closed ? {closed: true, by: c.closed_by, dept: c.closed_dept, at: c.closed_at, note: c.close_note || "", photos: (c.photos || []).map(m => m.file)} : {};
  PDC.items = PDC.items.map(x => x.sid === sid ? c : x);
  if(PDC.items.some(x => x.sid === sid)) pdcDraw();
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
function pdcCard(c){
  const can = pdcCan();
  const qcPh = (c.qc_media || []).length ? `<div class="thumbs pdc-ph">${c.qc_media.map(m => `<div><img src="${m.thumb || m.poster}" data-full="${m.kind === "video" ? m.poster : m.url}" loading="lazy" alt=""></div>`).join("")}</div>` : "";
  const head = `<div class="pdc-h"><b class="pdc-no">เคส ${esc(caseLbl(c) || "#-")}</b>${c.noti_no ? `<span class="pdc-noti">Noti ${esc(c.noti_no)}</span>` : `<span class="pdc-noti none">ไม่มีเลข Noti</span>`}
    <span class="pdc-st ${c.closed ? "done" : "open"}">${c.closed ? "ปิดเคสแล้ว" : "รอปิดเคส"}</span></div>`;
  const info = `<div class="pdc-i"><b>${esc(c.area)}</b>${c.topic ? ` · ${esc(c.topic)}` : ""}<small>${esc(c.zone)}${c.zone ? " · " : ""}ผู้ตรวจ ${nmd(c.inspector)} · ${pdcFmt(c.at)}</small>
    ${c.notify_to || c.supervisor ? `<small>ผู้รับแจ้ง ${esc(c.notify_to || "–")} · PD Supervisor ${esc(c.supervisor || "–")}</small>` : ""}</div>`;
  const note = c.note ? `<p class="pdc-n">${esc(c.note)}</p>` : "";
  const dr = PDC.dr[c.sid] || {}, nv = dr.noti ?? c.noti_no, rv = dr.remark ?? c.pd_remark;
  // Noti No / Remark: ไม่บังคับกรอก · PD ใส่ย้อนหลังได้ตลอด (ก่อนหรือหลังปิดเคส)
  const edit = can ? `<div class="pdc-edit"><div class="pdc-et">เลข Noti / Remark <small>ไม่บังคับกรอก · ใส่ย้อนหลังได้</small></div>
      <label>Noti No<input type="text" data-pdcnoti="${esc(c.sid)}" maxlength="60" autocomplete="off" value="${esc(nv)}" placeholder="เช่น N-69-123"></label>
      <label>Remark<textarea data-pdcremark="${esc(c.sid)}" rows="2" maxlength="1000" placeholder="หมายเหตุจากฝ่ายผลิต">${esc(rv)}</textarea></label>
      <button type="button" class="btn ghost sm" data-pdcsave="${esc(c.sid)}" ${PDC.busy ? "disabled" : ""}>บันทึก Noti / Remark</button></div>`
    : (c.pd_remark ? `<p class="pdc-n"><b>Remark (PD):</b> ${esc(c.pd_remark)}</p>` : "");
  let foot;
  if(c.closed){
    foot = `<div class="pdc-done"><b>ปิดเคสโดย ${pdrBy({by: c.closed_by, dept: c.closed_dept})}</b><small>${pdcFmt(c.closed_at)}</small>${c.close_note ? `<p class="pdc-cn">${esc(c.close_note)}</p>` : ""}${pdrPhotos({photos: (c.photos || []).map(m => m.file)})}${cbxReopen(c.sid)}</div>`;
  }else if(cbxCan()){
    foot = closeBox(c.sid);
  }else{
    foot = `<p class="pdc-hint">เฉพาะแผนก PD หรือ QC ปิดเคสได้</p>`;
  }
  return `<article class="pdc ${c.closed ? "closed" : ""}" data-pdcase="${esc(c.sid)}">${head}${info}${note}${qcPh}${edit}${foot}</article>`;
}
/* ดูเคสตามประเภท / พื้นที่ / สถานะ (เฉพาะผลตรวจที่พบปัญหา) · แต่ละเคสแนบรูป + พิมพ์ข้อความ แล้วปิดเคสได้เลย */
const pdcToday = (o = 0) => bizISO(Date.now() - o * 864e5);
function pdcBrDraw(){
  if(PDC.f.days === "d"){ if(!PDC.f.d2) PDC.f.d2 = pdcToday(); if(!PDC.f.d1) PDC.f.d1 = pdcToday(6); }
  const f = PDC.f, c = PDC.counts, on = (k, v) => PDC.mode === "b" && String(f[k]) === String(v),
    seg = (k, opts, lab) => `<div class="seg pdc-seg">${opts.map(([v, l]) => `<button type="button" data-pdcf="${k}" data-v="${esc(v)}" class="${on(k, v) ? "on" : ""}">${l}</button>`).join("")}</div>`
      + `<label class="pdc-dd"><span>${lab}</span><select data-pdcs="${k}">${PDC.mode === "b" ? "" : `<option value="" selected disabled>—</option>`}${opts.map(([v, l]) => `<option value="${esc(v)}" ${on(k, v) ? "selected" : ""}>${l}</option>`).join("")}</select></label>`;
  const pls = [...new Set(["PF1", "PF2", ...(PDC.plants || [])])].sort();
  $("#pdcBr").innerHTML = `<div class="pdc-bh"><b>ดูเคสที่พบปัญหา</b><small>เลือกประเภท / พื้นที่ แล้วแนบรูป / วิดีโอเพื่อปิดเคส</small></div>
    <div class="pdc-fs">${seg("deck", [["", "ทั้งหมด"], ["pc", "Process Control"], ["gmp", "GMP"]], "ประเภท")}${seg("plant", [["", "ทุกพื้นที่"], ...pls.map(p => [p, p])], "พื้นที่")}
      ${seg("state", [["open", `รอปิดเคส${c ? ` (${c.open})` : ""}`], ["closed", `ปิดแล้ว${c ? ` (${c.closed})` : ""}`], ["all", "ทั้งหมด"]], "สถานะ")}${seg("days", [["7", "7 วัน"], ["30", "30 วัน"], ["90", "90 วัน"], ["d", "เลือกวันที่"]], "ช่วงเวลา")}${seg("sort", [["new", "ใหม่ → เก่า"], ["old", "เก่า → ใหม่"]], "เรียงวันที่")}</div>${f.days === "d" ? `<div class="pdc-dr"><label><span>ตั้งแต่วันที่</span><input type="date" data-pdcd="d1" value="${esc(f.d1)}" max="${pdcToday()}"></label><span class="pdc-drs">ถึง</span><label><span>ถึงวันที่</span><input type="date" data-pdcd="d2" value="${esc(f.d2)}" max="${pdcToday()}"></label></div>` : ""}`;
}
async function pdcBrowse(){
  PDC.mode = "b"; pdcBrDraw(); pdcDraw("กำลังโหลดเคส…");
  const f = PDC.f;
  try{
    const r = await api(`/api/pd/cases?deck=${encodeURIComponent(f.deck)}&plant=${encodeURIComponent(f.plant)}&state=${f.state}&days=${f.days === "d" ? 400 : f.days}&sort=${f.sort || "new"}${f.days === "d" ? `&d1=${f.d1}&d2=${f.d2}` : ""}`);
    if(PDC.mode !== "b") return;
    PDC.items = r.items || []; PDC.counts = r.counts; PDC.plants = r.plants || []; pdcBrDraw();
    pdcDraw(PDC.items.length ? "" : (f.state === "open" ? "ไม่มีเคสที่รอปิดในช่วงนี้" : "ไม่มีเคสในช่วงนี้"));
    if(r.total > PDC.items.length) $("#pdcOut").insertAdjacentHTML("beforeend", `<p class="pdc-msg">แสดง ${PDC.items.length} จาก ${r.total} เคส · เลือกช่วงวันให้สั้นลงเพื่อดูเคสที่เหลือ</p>`);
  }catch(err){ console.error("pd cases error:", err); pdcDraw(`โหลดเคสไม่สำเร็จ: ${esc(err.message)}`); }
}
function pdcDraw(msg){
  const out = $("#pdcOut");
  out.innerHTML = msg ? `<p class="pdc-msg">${msg}</p>` : PDC.items.map(pdcCard).join("");
}
async function pdcSearch(){
  const q = $("#pdcQ").value.trim(); if(!q) { $("#pdcQ").focus(); return; }
  PDC.q = q; PDC.mode = "q"; pdcBrDraw(); $("#pdcGo").disabled = true; pdcDraw("กำลังค้นหา…");
  try{
    const r = await api("/api/pd/case?q=" + encodeURIComponent(q));
    PDC.items = r.items || [];
    pdcDraw(PDC.items.length ? "" : `ไม่พบเคส “${esc(q)}” · ตรวจเลขเคส (เช่น GMP-261207-001) / เลข Noti อีกครั้ง`);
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
  const L = PDC.files[sid] || []; if(!L.length || PDC.busy) return;
  if(!confirm("ปิดเคสนี้?")) return;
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
$("#pdcBr").addEventListener("click", e => { const b = e.target.closest("[data-pdcf]"); if(!b) return;
  PDC.f[b.dataset.pdcf] = b.dataset.v; store.set("pc_pdcf", JSON.stringify(PDC.f)); $("#pdcQ").value = ""; pdcBrowse(); });
$("#pdcBr").addEventListener("change", e => { const dt = e.target.closest("[data-pdcd]");
  if(dt){ if(!dt.value) return; PDC.f[dt.dataset.pdcd] = dt.value; store.set("pc_pdcf", JSON.stringify(PDC.f)); $("#pdcQ").value = ""; pdcBrowse(); return; }
  const sel = e.target.closest("[data-pdcs]"); if(!sel) return;
  PDC.f[sel.dataset.pdcs] = sel.value; store.set("pc_pdcf", JSON.stringify(PDC.f)); $("#pdcQ").value = ""; pdcBrowse(); });
$("#pdcQ").addEventListener("keydown", e => { if(e.key === "Enter"){ e.preventDefault(); pdcSearch(); } });
// ฟอมปิดเคสอยู่ได้หลายหน้า (แท็บ PD · ฟอร์ม QC · Present) → รับเหตุการณ์ที่ document
document.addEventListener("change", e => {
  const inp = e.target.closest && e.target.closest("[data-pdcfile]"); if(!inp) return;
  const files = [...inp.files]; inp.value = ""; if(files.length) pdcAddFiles(inp.dataset.pdcfile, files);
});
$("#pdcOut").addEventListener("input", e => {  // จำที่พิมพ์ไว้ — การ์ดถูกวาดใหม่ตอนเพิ่ม/เอารูปออก ต้องไม่ทำให้ข้อความหาย
  const n = e.target.closest("[data-pdcnoti]"), r = e.target.closest("[data-pdcremark]");
  if(n) (PDC.dr[n.dataset.pdcnoti] = PDC.dr[n.dataset.pdcnoti] || {}).noti = n.value;
  if(r) (PDC.dr[r.dataset.pdcremark] = PDC.dr[r.dataset.pdcremark] || {}).remark = r.value;
});
document.addEventListener("click", e => {
  const rm = e.target.closest("[data-pdcrm]"), cl = e.target.closest("[data-pdcclose]"), ro = e.target.closest("[data-pdcreopen]"), sv = e.target.closest("[data-pdcsave]");
  if(rm){ const [sid, k] = rm.dataset.pdcrm.split(":"), L = PDC.files[sid] || []; const f = L.splice(+k, 1)[0]; if(f) pdcRevoke(f); cbxRefresh(sid); }
  else if(cl) pdcClose(cl.dataset.pdcclose);
  else if(ro) pdcReopen(ro.dataset.pdcreopen);
  else if(sv) pdcSave(sv.dataset.pdcsave);
});
document.querySelector('nav.tabs [data-tab="pd"]').addEventListener("click", () => { if(PDC.mode !== "q" && !PDC.busy && !Object.keys(PDC.files).length) pdcBrowse(); });  // เปิดแท็บ = แสดงรายการเคสเลย
// บัญชี PD: เข้าระบบแล้วไปแท็บ PD ทันที (ใส่เลข Noti ได้เลย) · เรียกจากขั้นตอนเปิดหน้าเว็บหลังเข้าสู่ระบบ
function pdcLanding(){ if(pdcCan()){ const b = document.querySelector('nav.tabs [data-tab="pd"]'); if(b && !b.hidden) b.click(); } }
