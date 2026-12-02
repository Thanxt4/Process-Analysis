/* ---------- ตอบกลับของ PD: Containment / Root Cause / Corrective / Preventive / Noti No / Due date + หัวข้อที่ผู้ใช้เพิ่มเอง ---------- */
const PDR_F = [["containment", "Containment Action", "การแก้ไขเฉพาะหน้า / มาตรการกักกัน"], ["rca", "Root Cause Analysis", "วิเคราะห์สาเหตุที่แท้จริง"],
  ["corrective", "Corrective Action", "การแก้ไขที่ต้นเหตุ"], ["preventive", "Preventive Action", "การป้องกันการเกิดซ้ำ"]];
const pdrEmpty = d => !d || !(PDR_F.some(([k]) => d[k]) || d.noti_no || d.due || (d.extra || []).length);
const pdrDue = d => { if(!d || !d.due) return ""; const t = CFG ? CFG.current_round : ""; return d.due < t ? "over" : d.due <= shiftDay(t, 3) ? "soon" : ""; };
function pdrReadHtml(d, compact){
  if(pdrEmpty(d)) return "";
  const dueTag = pdrDue(d), row = (l, v, sub) => v ? `<div class="pdr-r"><b>${l}${sub ? ` <small>${sub}</small>` : ""}</b><p>${esc(v)}</p></div>` : "";
  return `<div class="pdr-read ${compact ? "cp" : ""}">
    ${PDR_F.map(([k, l, sub]) => row(l, d[k], compact ? "" : sub)).join("")}
    ${(d.extra || []).map(e => row(e.k, /^\d{4}-\d{2}-\d{2}$/.test(e.v || "") ? thDate(e.v) : e.v)).join("")}
    ${d.noti_no || d.due ? `<div class="pdr-m">${d.noti_no ? `<span><b>Noti No</b> ${esc(d.noti_no)}</span>` : ""}${d.due ? `<span class="${dueTag}"><b>Due date</b> ${thDate(d.due)}${dueTag === "over" ? " · เกินกำหนด" : dueTag === "soon" ? " · ใกล้ครบกำหนด" : ""}</span>` : ""}</div>` : ""}
    ${d.by ? `<small class="pdr-by">ตอบโดย ${nmd(d.by)}${d.at ? ` · ${thDate(bizISO(d.at))} ${hm(d.at)} น.` : ""}</small>` : ""}</div>`;
}
const PDR_UI = {};  // sid → {open, draft}
function pdPanel(s){
  if(s.status !== "พบปัญหา") return "";
  const d = s.pdr || {}, canPD = ME && ME.dept === "PD", ui = PDR_UI[s.id];
  const head = `<div class="pdr-h"><span class="pdr-t">${I_PD}การตอบกลับของ PD <small>แก้ไขอะไร อย่างไร</small></span>${canPD && !(ui && ui.open) ? `<button type="button" class="btn sm pdr-go" data-pdropen="${s.id}">${pdrEmpty(d) ? "＋ ตอบกลับ" : "✎ แก้ไขคำตอบ"}</button>` : ""}</div>`;
  if(ui && ui.open){ const x = ui.draft;
    return `<div class="pdr" data-pdr="${s.id}">${head}<div class="pdr-form">
      ${PDR_F.map(([k, l, sub]) => `<label class="pdr-l">${l} <small>(${sub})</small><textarea rows="2" data-pdrk="${k}" placeholder="พิมพ์รายละเอียด (ไม่บังคับ)">${esc(x[k] || "")}</textarea></label>`).join("")}
      <div class="pdr-2"><label class="pdr-l">Noti No<input type="text" data-pdrk="noti_no" maxlength="60" value="${esc(x.noti_no || "")}" placeholder="เช่น N-69-123"></label>
        <label class="pdr-l">Due date<input type="date" data-pdrk="due" value="${esc(x.due || "")}"></label></div>
      ${pdrExtraDefs(x).map((f, i) => { const v = ((x.extra || []).find(e => e.k === f.label) || {}).v || "";
        return `<label class="pdr-l">${esc(f.label)}${f.hint ? ` <small>(${esc(f.hint)})</small>` : ""}${f.type === "date" ? `<input type="date" data-pdrf="${i}" value="${esc(v)}">`
          : f.type === "line" ? `<input type="text" data-pdrf="${i}" maxlength="300" value="${esc(v)}">` : `<textarea rows="2" data-pdrf="${i}">${esc(v)}</textarea>`}</label>`; }).join("")}
      <div class="pdr-cfg"><button type="button" class="linkb" data-pdrcfg="1">${ic("gear", 14)} ตั้งค่าหัวข้อเพิ่มเติม (ใช้รหัส)</button></div>
      <div class="pdr-acts"><button type="button" class="btn" data-pdrsave="${s.id}">บันทึกคำตอบ</button><button type="button" class="btn ghost" data-pdrcancel="${s.id}">ยกเลิก</button>${pdrEmpty(d) ? "" : `<button type="button" class="btn ghost danger" data-pdrdel="${s.id}">ลบคำตอบ</button>`}</div></div></div>`; }
  return `<div class="pdr" data-pdr="${s.id}">${head}${pdrEmpty(d) ? `<p class="pdr-none">${canPD ? "ยังไม่มีการตอบกลับ · กด “ตอบกลับ” เพื่อบันทึกว่าแก้ไขอะไร อย่างไร" : "ยังไม่มีการตอบกลับจาก PD"}</p>` : pdrReadHtml(d)}</div>`;
}
const I_PD = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 9l-5 5M5 21l4-1 11-11a2.1 2.1 0 0 0-3-3L6 17l-1 4Z"/></svg>`;
function pdrRedraw(sid){ const el = document.querySelector(`[data-pdr="${sid}"]`), s = prevSubs[sid]; if(!el || !s) return; el.outerHTML = pdPanel(s); }
function pdrGrab(sid){ const el = document.querySelector(`[data-pdr="${sid}"]`), ui = PDR_UI[sid]; if(!el || !ui) return;
  el.querySelectorAll("[data-pdrk]").forEach(i => { ui.draft[i.dataset.pdrk] = i.value; });
  const defs = pdrExtraDefs(ui.draft), ex = [];
  el.querySelectorAll("[data-pdrf]").forEach(i => { const f = defs[+i.dataset.pdrf]; if(f) ex.push({k: f.label, v: i.value}); });
  ui.draft.extra = ex; }
// หัวข้อเพิ่มเติม = ที่ตั้งไว้ในหน้าตั้งค่า + หัวข้อเก่าที่เคยตอบไว้ (ไม่ให้ข้อมูลเดิมหาย)
let PDRF = [];
async function loadPdrFields(){ try{ PDRF = (await api("/api/pdr/fields")).fields || []; }catch{} }
function pdrExtraDefs(d){ const L = PDRF.map(f => ({...f})), have = new Set(L.map(f => f.label));
  ((d && d.extra) || []).forEach(e => { if(e.k && !have.has(e.k)){ have.add(e.k); L.push({label: e.k, hint: "", type: "text"}); } }); return L; }
document.addEventListener("click", async e => {
  if(e.target.closest("[data-pdrcfg]")){ pdrCfgOpen(); return; }
  const b = e.target.closest("[data-pdropen],[data-pdrsave],[data-pdrcancel],[data-pdrdel]"); if(!b) return;
  const d0 = b.dataset, sid = d0.pdropen || d0.pdrsave || d0.pdrcancel || d0.pdrdel, s = prevSubs[sid];
  if(d0.pdropen){ PDR_UI[sid] = {open: true, draft: JSON.parse(JSON.stringify({extra: [], ...(s.pdr || {})}))}; pdrRedraw(sid); return; }
  if(d0.pdrcancel){ delete PDR_UI[sid]; pdrRedraw(sid); return; }
  const ui = PDR_UI[sid]; if(!ui) return; pdrGrab(sid);
  const clear = !!d0.pdrdel; if(clear && !confirm("ลบคำตอบกลับของ PD ในผลตรวจนี้?")) return;
  const body = clear ? {} : {...ui.draft, extra: (ui.draft.extra || []).filter(e => String(e.v || "").trim())}; b.disabled = true;
  try{ const r = await api(`/api/submissions/${sid}/pdreply`, {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify(body)});
    s.pdr = r.pdr || {}; delete PDR_UI[sid]; toast(clear ? "ลบคำตอบแล้ว" : "บันทึกคำตอบแล้ว ✓"); pdrRedraw(sid);
    if(typeof loadHeatmap === "function") loadHeatmap(); if(typeof loadProb === "function") loadProb(); setTimeout(loadNotif, 300);
    if(typeof PR !== "undefined"){ PR.key = ""; if($("#tab-check").dataset.pg === "present") prLoad(true); }
  }catch(err){ toast(err.message, true); b.disabled = false; }
});
let editingId = null, prevSubs = {};
async function renderPrev(){
  const subs = await api(`/api/submissions?round=${sheetItem.round}&area=${sheetItem.id}`);
  prevSubs = Object.fromEntries(subs.map(x => [x.id, x]));
  setTimeout(drawIg, 0);
  const editable = canEdit(sheetItem.round);
  $("#prevWrap").innerHTML = subs.length ? `<h4>ผลการตรวจในรอบ${sheetItem.round===CFG.current_round?"นี้":" "+thDate(sheetItem.round)} (${subs.length})</h4>` + subs.map(s => `
    <div class="sub ${s.id===editingId?"being-edited":""}"><div class="h"><span class="pill ${s.status==="พบปัญหา"?"ng":s.status===NO_ACT?"na":"ok"}">${esc(s.status)}</span><b>${s.topic?esc(s.topic)+" · ":""}${nmd(s.inspector)}</b>
      <span class="note">${thDate(bizISO(s.created_at))} ${hm(s.created_at)} น.${s.late?`<span class="tag-late">ส่งย้อนหลัง</span>`:""}${s.edited_at?`<span class="tag-ed" title="${esc(editSummary(s))}">แก้ไขแล้ว ${hm(s.edited_at)} น.</span>`:""}</span><button class="zoom" data-id="${s.id}" title="ขยายเต็มหน้าจอ" aria-label="ขยายเต็มหน้าจอ"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>ขยาย</button>${s.status==="พบปัญหา"?`<button class="fumk" data-id="${s.id}" title="เปิดเรื่องที่ต้องติดตามจากผลตรวจนี้">${FU.items.some(x => (x.src||{}).sid === s.id) ? "✓ ติดตามแล้ว" : "＋ ติดตาม"}</button>`:""}${editable&&canReport()?`<button class="edit" data-id="${s.id}">แก้ไข</button><button class="del" data-id="${s.id}">ลบ</button>`:""}</div>
      ${s.pages.map((p,i)=>`${s.pages.length>1?`<div class="pl">สไลด์ ${i+1}</div>`:""}
        ${p.note?`<p>${esc(p.note)}</p>`:""}
        ${(p.media||[]).length?`<div class="thumbs">${p.media.map(m=>`<div><img src="${m.thumb||m.poster}" data-full="${m.poster}" loading="lazy" decoding="async" alt="" ${m.kind==="video"?`data-video="${m.url}"`:""}>${m.kind==="video"?`<span class="vbadge"><svg class="ic" width="10" height="10" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 4l15 8-15 8z"/></svg> วิดีโอ</span>`:""}</div>`).join("")}</div>`:""}`).join("")}
      ${qtyLine(s)}
      ${respBlock(s)}${s.status === "พบปัญหา" ? whoChips(s) : ""}
      ${s.remark?`<p class="extra-l"><b>หมายเหตุ:</b> ${esc(s.remark)}</p>`:""}${pdPanel(s)}</div>`).join("")
    : (editable ? "" : `<div class="empty">ไม่มีการตรวจพื้นที่นี้ในรอบนั้น</div>`);
}
function startEdit(id){
  const sb = prevSubs[id]; if(!sb) return;
  resetForm();
  editingId = id;
  setStatus(sb.status);
  $("#topic").value = sb.topic || "";
  $("#inspector").value = sb.inspector;
  pages = sb.pages.map(p => ({note: p.note || "", files: (p.media || []).map(m => ({existing: m.file, url: m.thumb||m.poster, full: m.poster, kind: m.kind, vurl: m.url}))}));
  $("#remark").value = sb.remark || ""; $("#action").value = sb.action || ""; $("#cause").value = sb.cause || ""; $("#notifyTo").value = sb.notify_to || ""; $("#supervisorIn").value = sb.supervisor || ""; setResp(sb.resp || "QC");
  renderQty(sb.qty);
  if(!pages.length) pages = [{note:"", files:[]}];
  renderPages();
  $("#editingTxt").textContent = `กำลังแก้ไขรายการของ ${sb.inspector} (${hm(sb.created_at)} น.)`;
  $("#editingBar").hidden = false;
  $("#submitBtn").textContent = "บันทึกการแก้ไข";
  document.querySelectorAll("#prevWrap .sub").forEach(el => el.classList.toggle("being-edited", !!el.querySelector(`.edit[data-id="${id}"]`)));
  $("#entryForm").scrollIntoView({behavior:"smooth", block:"start"});
}
$("#cancelEdit").onclick = () => { resetForm(); document.querySelectorAll("#prevWrap .sub").forEach(el=>el.classList.remove("being-edited")); };
function openSubFull(id){
  const card = [...$("#prevWrap").querySelectorAll(".sub")].find(c => c.querySelector(`.zoom[data-id="${id}"]`)); if(!card) return;
  const cl = card.cloneNode(true); cl.classList.remove("being-edited");
  cl.querySelectorAll(".thumbs img").forEach(im => { if(im.dataset.full) im.src = im.dataset.full; im.loading = "eager"; });  // รูปเต็มความละเอียด
  $("#subFullBody").innerHTML = ""; $("#subFullBody").appendChild(cl);
  $("#subFull").classList.add("on");
  fitSubFull();
}
/* จัดรูปให้พอดีหน้าจอ (ไม่ต้องเลื่อน): เลือกจำนวนคอลัมน์ที่ทำให้รูปใหญ่ที่สุดแต่ยังอยู่ในความสูงของจอ */
function fitSubFull(){
  const box = $("#subFull .box"); if(!box || !$("#subFull").classList.contains("on")) return;
  const grids = [...box.querySelectorAll(".thumbs")]; if(!grids.length) return;
  const cells = grids.map(g => [...g.children]); const N = cells.reduce((a, c) => a + c.length, 0); if(!N) return;
  grids.forEach(g => { g.style.gridTemplateColumns = ""; g.style.display = "none"; });
  const st = getComputedStyle(box), padV = parseFloat(st.paddingTop) + parseFloat(st.paddingBottom);
  const other = $("#subFullBody").offsetHeight;  // ความสูงของข้อความทั้งหมด (ไม่รวมรูป)
  grids.forEach(g => g.style.display = "");
  const W = box.clientWidth - parseFloat(st.paddingLeft) - parseFloat(st.paddingRight), gap = 10, mt = 8;
  const availH = Math.max(160, box.clientHeight - padV - other - grids.length * mt - 6);
  let best = null;
  for(let c = 1; c <= N; c++){
    const rows = cells.reduce((a, cl) => a + Math.ceil(cl.length / c), 0);
    const cw = (W - (c - 1) * gap) / c, ch = Math.min(cw * 0.75, (availH - (rows - 1) * gap) / rows);
    if(ch <= 40) continue;
    const area = ch * Math.min(cw, ch / 0.75);
    if(!best || area > best.area) best = {c, ch, cw: Math.min(cw, ch / 0.75), area};
  }
  if(!best) return;
  grids.forEach(g => { g.style.gridTemplateColumns = `repeat(${best.c}, ${Math.floor(best.cw)}px)`; });
  cells.flat().forEach(d => { d.style.height = Math.floor(best.ch) + "px"; d.style.width = Math.floor(best.cw) + "px"; });
}
addEventListener("resize", () => fitSubFull());
function closeSubFull(){ $("#subFull").classList.remove("on"); $("#subFullBody").innerHTML = "";
  if(pbFull){ pbFull = false; closeSheet(); $("#sheetBg").classList.remove("pb-hide"); } }
$("#subFullX").onclick = closeSubFull;
$("#subFull").addEventListener("click", e => { if(e.target.id === "subFull") closeSubFull(); });
document.addEventListener("keydown", e => { if(e.key === "Escape" && $("#subFull").classList.contains("on") && !$("#lb").classList.contains("on")) closeSubFull(); });
$("#prevWrap").addEventListener("click", async e => {
  const zb = e.target.closest(".zoom"); if(zb){ openSubFull(zb.dataset.id); return; }
  const fm = e.target.closest(".fumk");
  if(fm){
    const s = prevSubs[fm.dataset.id]; if(!s) return;
    const had = FU.items.find(x => (x.src || {}).sid === s.id);
    if(had){ toast("หัวข้อนี้อยู่ในเรื่องที่ต้องติดตามแล้ว"); return; }
    const it = (sheetItem && sheetItem.id === s.area_id ? sheetItem : findItem(s.area_id)) || {};
    fm.disabled = true; fm.textContent = "กำลังเพิ่ม…";
    try{ await fuAddSub(fuFromSub({sid: s.id, no: it.no || "", name: s.area_name, zone: s.zone, zone_id: s.zone_id, round: s.round_date, inspector: s.inspector,
      note: s.pages.map(p => p.note).filter(Boolean).join("\n") || s.note || "", cause: s.cause, action: s.action, media: s.pages.flatMap(p => p.media || [])})); }
    catch(err){ toast(err.message, true); }
    fm.disabled = false; fm.textContent = FU.items.some(x => (x.src || {}).sid === s.id) ? "✓ ติดตามแล้ว" : "＋ ติดตาม";
    return;
  }
  const ed = e.target.closest(".edit");
  if(ed){ startEdit(ed.dataset.id); return; }
  const d = e.target.closest(".del");
  if(d){
    if(!confirm("ลบผลการตรวจรายการนี้?")) return;
    let pin = "";
    if(CFG.pin_required){ pin = prompt("ใส่ PIN ผู้ดูแล"); if(pin===null) return; }
    try{ await api(`/api/submissions/${d.dataset.id}?pin=${encodeURIComponent(pin)}`, {method:"DELETE"}); toast("ลบแล้ว"); if(formRound && formRound !== CFG.current_round) FSTATUS = await api("/api/status?round="+formRound); await renderPrev(); await loadStatus(); }
    catch(err){ toast(err.message, true); }
  }
});

function resetForm(){
  pages.forEach(p => p.files.forEach(f => { if(!f.existing){ URL.revokeObjectURL(f.url); if(f.vurl) URL.revokeObjectURL(f.vurl); } }));
  pages = [{note:"", files:[]}]; setStatus("ปกติ"); renderPages(); renderQty(null); $("#topic").value = ""; $("#remark").value = ""; $("#action").value = ""; $("#cause").value = ""; $("#notifyTo").value = ""; $("#supervisorIn").value = ""; setResp("QC");
  if(editingId){ editingId = null; $("#inspector").value = getMyName(); }
  $("#editingBar").hidden = true; $("#submitBtn").textContent = "บันทึกผลการตรวจ";
}
/* ช่องนับจำนวน (เช่น วัตถุดิบ Delay แยกตามห้อง) */
function renderQty(val){
  const q = sheetItem && sheetItem.qty, w = $("#qtyWrap");
  w.hidden = !q || sheetStatus === NO_ACT; if(!q){ w.innerHTML = ""; return; }
  const unit = q.unit || "คัน", rooms = q.rooms || [], v = (val && val.rooms) || {};
  const tot = val && val.total != null ? val.total : "";
  w.innerHTML = `<div class="qh"><b>${esc(q.label || "จำนวน")}</b><span>${rooms.length ? `กรอกจำนวน${esc(unit)}ของแต่ละห้อง (ไม่มีใส่ 0)` : `กรอกจำนวน${esc(unit)}ทั้งหมด`}</span></div>` +
    (rooms.length ? `<div class="qgrid">${rooms.map(r => `<label><span title="${esc(r)}">${esc(r)}</span><input type="number" inputmode="numeric" min="0" step="1" class="qin" data-room="${esc(r)}" value="${v[r] ?? ""}"><small>${esc(unit)}</small></label>`).join("")}</div>
      <div class="qtot"><span>รวมทั้งหมด</span><span><b id="qtyTotal">${tot === "" ? 0 : tot}</b> ${esc(unit)}</span></div>`
      : `<div class="qtot"><span>รวมทั้งหมด</span><span><input type="number" inputmode="numeric" min="0" step="1" id="qtyOnly" value="${tot}"> ${esc(unit)}</span></div>`);
}
$("#qtyWrap").addEventListener("input", () => {
  const t = $("#qtyTotal"); if(!t) return;
  t.textContent = [...document.querySelectorAll("#qtyWrap .qin")].reduce((a, i) => a + (parseInt(i.value) || 0), 0);
});
function readQty(){  // คืน {rooms, total} / null = ไม่ต้องกรอก / false = กรอกไม่ครบ
  const q = sheetItem && sheetItem.qty; if(!q) return null;
  if((q.rooms || []).length){
    const ins = [...document.querySelectorAll("#qtyWrap .qin")];
    if(ins.some(i => i.value.trim() === "" || +i.value < 0)) return false;
    const rooms = Object.fromEntries(ins.map(i => [i.dataset.room, parseInt(i.value) || 0]));
    return {rooms, total: Object.values(rooms).reduce((a, b) => a + b, 0)};
  }
  const v = $("#qtyOnly").value.trim(); if(v === "" || +v < 0) return false;
  return {rooms: {}, total: parseInt(v) || 0};
}
const qtyLine = s => { if(!s.qty || s.qty.total == null) return ""; const u = (s.qty_cfg && s.qty_cfg.unit) || "คัน";
  const parts = Object.entries(s.qty.rooms || {}).map(([k, v]) => `${esc(k)} <b>${v}</b>`);
  return `<p class="qty-l"><b>${esc((s.qty_cfg && s.qty_cfg.label) || "จำนวน")}:</b> ${parts.length ? parts.join(" · ") + " · " : ""}รวม <b>${s.qty.total}</b> ${esc(u)}</p>`; };
const NO_ACT = "ไม่มีกิจกรรม";  // ไม่มีกิจกรรม: ไม่ต้องนับจำนวน และไม่นับในกราฟ/การวิเคราะห์
let sheetResp = "QC";
// ผู้ตรวจกรอกสาเหตุ/การแก้ไขเองเสมอ (เลิกใช้ตัวเลือก "ให้ PD ตอบ" แล้ว · ผลตรวจเก่าที่เคยส่งให้ PD ยังแสดงตามเดิม)
function setResp(){ sheetResp = "QC"; }
function setStatus(s){ sheetStatus=s; document.querySelectorAll("#statusSeg button, #naSeg button").forEach(b=>b.classList.toggle("on", b.dataset.s===s));
  $("#actionWrap").hidden = s !== "พบปัญหา";
  $("#qtyWrap").hidden = s === NO_ACT || !(sheetItem && sheetItem.qty); }
$("#statusSeg").addEventListener("click", e => { const b=e.target.closest("button"); if(b) setStatus(b.dataset.s); });
$("#naSeg").addEventListener("click", e => { const b=e.target.closest("button"); if(b) setStatus(sheetStatus === NO_ACT ? "ปกติ" : NO_ACT); });

/* ประทับวันที่-เวลาลงบนรูป (มุมขวาล่าง) */
/* เวลาถ่ายจริงของรูปจากคลัง: EXIF DateTimeOriginal (มือถือใส่ไว้ทุกรูป) → ไม่มีใช้เวลาไฟล์ → ไม่มีใช้เวลาตอนนี้ */
function exifDate(v){
  if(v.byteLength < 4 || v.getUint16(0) !== 0xFFD8) return null;
  let o = 2;
  while(o + 10 < v.byteLength){
    const mk = v.getUint16(o), len = v.getUint16(o + 2);
    if((mk & 0xFF00) !== 0xFF00 || mk === 0xFFDA) break;
    if(mk === 0xFFE1 && v.getUint32(o + 4) === 0x45786966){
      const t = o + 10, le = v.getUint16(t) === 0x4949;
      const u16 = q => v.getUint16(t + q, le), u32 = q => v.getUint32(t + q, le);
      const ifd = off => { const out = {}, n = u16(off); for(let i = 0; i < n && i < 400; i++){ const e = off + 2 + i * 12; out[u16(e)] = e; } return out; };
      const str = e => { const n = u32(e + 4), q = n > 4 ? u32(e + 8) : e + 8; let r = ""; for(let i = 0; i < n - 1 && i < 40; i++) r += String.fromCharCode(v.getUint8(t + q + i)); return r; };
      const i0 = ifd(u32(4)); let dt = "";
      if(i0[0x8769]){ const ex = ifd(u32(i0[0x8769] + 8)); if(ex[0x9003]) dt = str(ex[0x9003]); else if(ex[0x9004]) dt = str(ex[0x9004]); }
      if(!dt && i0[0x0132]) dt = str(i0[0x0132]);
      const m = /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/.exec(dt);
      return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) : null;
    }
    o += 2 + len;
  }
  return null;
}
async function photoTime(file){
  const ok = d => d && !isNaN(d) && d.getFullYear() >= 2015 && d.getTime() <= Date.now() + 5 * 60e3;
  try{ const t = exifDate(new DataView(await file.slice(0, 256 * 1024).arrayBuffer())); if(ok(t)) return t.getTime(); }catch{}
  if(file.lastModified && ok(new Date(file.lastModified))) return file.lastModified;
  return Date.now() + clockOffset;
}
function stampText(ts){
  const d = new Date(ts), p2 = n => String(n).padStart(2,"0");
  return `${p2(d.getDate())}/${p2(d.getMonth()+1)}/${d.getFullYear()+543}  ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`;
}
function drawStamp(ctx, w, h, ts){
  const txt = stampText(ts);
  const fs = Math.max(16, Math.round(Math.min(w, h) * 0.045));
  ctx.font = `700 ${fs}px Sarabun, "Leelawadee UI", Tahoma, Arial, sans-serif`;
  const tw = ctx.measureText(txt).width, padX = fs * 0.5, padY = fs * 0.32, m = Math.round(fs * 0.6);
  const bw = tw + padX * 2, bh = fs + padY * 2, x = m, y = m;  // มุมบนซ้าย
  ctx.fillStyle = "rgba(0,0,0,.55)";
  if(ctx.roundRect){ ctx.beginPath(); ctx.roundRect(x, y, bw, bh, fs * 0.25); ctx.fill(); } else ctx.fillRect(x, y, bw, bh);
  ctx.fillStyle = "#fbbf24"; ctx.textBaseline = "middle";
  ctx.fillText(txt, x + padX, y + bh / 2 + fs * 0.04);
}
async function compress(file, stampTs){
  try{
    const bmp = await createImageBitmap(file, {imageOrientation:"from-image"});
    const max = 1280, k = Math.min(1, max/Math.max(bmp.width,bmp.height));  // 1280px: ชัดพอสำหรับสไลด์/ซูมดู ไฟล์เล็กลง ~40%
    const c = document.createElement("canvas"); c.width=Math.round(bmp.width*k); c.height=Math.round(bmp.height*k);
    const ctx = c.getContext("2d");
    ctx.drawImage(bmp,0,0,c.width,c.height);
    if(stampTs) drawStamp(ctx, c.width, c.height, stampTs);
    const blob = await new Promise(r=>c.toBlob(r,"image/jpeg",0.8));
    return blob ? new File([blob], (file.name||"photo").replace(/\.\w+$/,"")+".jpg", {type:"image/jpeg"}) : file;
  }catch{ return file; }
}
function pageHTML(p, i){
  return `<div class="pg" data-p="${i}"><div class="pgh"><b><span>${i+1}</span>สไลด์ที่ ${i+1}</b>${pages.length>1?`<button type="button" class="pgdel">ลบสไลด์นี้</button>`:""}</div>
    <textarea class="pnote" placeholder="พิมพ์สิ่งที่พบ หรือข้อเสนอแนะ">${esc(p.note)}</textarea>
    <div class="pick pick3"><label class="btn ghost"><input type="file" accept="image/*" capture="environment" class="cam"><svg class="ic" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8a2 2 0 0 1 2-2h2l2-2h6l2 2h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><circle cx="12" cy="13" r="3.5"/></svg> ถ่ายรูป</label>
    <label class="btn ghost"><input type="file" accept="video/*" capture="environment" class="vid"><svg class="ic" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="6" width="14" height="12" rx="2"/><path d="m16 10 6-3v10l-6-3"/></svg> วิดีโอ</label>
    <label class="btn ghost"><input type="file" accept="image/*,video/*" multiple class="fil"><svg class="ic" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/></svg> คลัง</label></div>
    <div class="thumbs">${thumbsHTML(p)}</div><div class="cnt">${cntText(p)}</div></div>`;
}
function thumbsHTML(p){ return p.files.map((f,j)=>`<div><img src="${f.url}" ${f.full?`data-full="${f.full}"`:""} loading="lazy" decoding="async" alt="" ${f.kind==="video"?`data-video="${f.vurl}"`:""}>${f.kind==="video"?`<span class="vbadge"><svg class="ic" width="10" height="10" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 4l15 8-15 8z"/></svg> ${f.dur?f.dur.toFixed(0)+" วิ":"วิดีโอ"}</span>`:""}<button type="button" data-j="${j}">×</button></div>`).join(""); }
function cntText(p){ if(!p.files.length) return ""; const v = p.files.filter(f=>f.kind==="video").length;
  return `ไฟล์ ${p.files.length}/${CFG.max_images}${v?` (วิดีโอ ${v})`:""}`; }
function renderPages(){
  $("#pagesWrap").innerHTML = pages.map(pageHTML).join("");
  $("#addPage").style.display = pages.length >= CFG.max_pages ? "none" : "";
}
function renderPageThumbs(i){
  const el = $("#pagesWrap").querySelector(`.pg[data-p="${i}"]`);
  el.querySelector(".thumbs").innerHTML = thumbsHTML(pages[i]);
  el.querySelector(".cnt").textContent = cntText(pages[i]);
}
/* วิดีโอ: ตรวจความยาว ≤ 10 วินาที และสร้างภาพหน้าปก */
function prepVideo(file){
  return new Promise(resolve => {
    const maxSec = CFG.max_video_sec || 10, maxMb = CFG.max_video_mb || 80;
    if(file.size > maxMb*1024*1024){ toast(`วิดีโอใหญ่เกิน ${maxMb} MB`, true); return resolve(null); }
    const vurl = URL.createObjectURL(file);
    const v = document.createElement("video");
    v.preload = "metadata"; v.muted = true; v.playsInline = true; v.src = vurl;
    let done = false;
    const fail = msg => { if(done) return; done = true; URL.revokeObjectURL(vurl); toast(msg, true); resolve(null); };
    const timer = setTimeout(() => fail("อ่านไฟล์วิดีโอไม่ได้ ลองถ่ายใหม่หรือใช้ไฟล์ .mp4"), 15000);
    v.onerror = () => { clearTimeout(timer); fail("อ่านไฟล์วิดีโอไม่ได้ ลองถ่ายใหม่หรือใช้ไฟล์ .mp4"); };
    v.onloadedmetadata = () => {
      const dur = v.duration;
      if(!isFinite(dur) || dur > maxSec + 0.4){ clearTimeout(timer); return fail(`วิดีโอยาว ${isFinite(dur)?dur.toFixed(1):"?"} วินาที — ต้องไม่เกิน ${maxSec} วินาที`); }
      v.currentTime = Math.min(0.5, dur/2);
      v.onseeked = () => {
        clearTimeout(timer); if(done) return; done = true;
        const c = document.createElement("canvas"), k = Math.min(1, 960/Math.max(v.videoWidth||960, v.videoHeight||540));
        c.width = Math.round((v.videoWidth||1280)*k); c.height = Math.round((v.videoHeight||720)*k);
        const ctx = c.getContext("2d");
        try{ ctx.drawImage(v, 0, 0, c.width, c.height); }catch{ ctx.fillStyle="#1e293b"; ctx.fillRect(0,0,c.width,c.height); }
        c.toBlob(b => resolve({file, kind:"video", vurl, poster:b, url: b ? URL.createObjectURL(b) : "", dur}), "image/jpeg", 0.85);
      };
    };
  });
}
async function addFiles(i, list, stamp){
  const ts = Date.now() + clockOffset; // เวลาถ่าย (เทียบกับเวลา server)
  for(const f of list){
    if(pages[i].files.length >= CFG.max_images){ toast(`แนบได้ไม่เกิน ${CFG.max_images} รูปต่อสไลด์`, true); break; }
    if((f.type||"").startsWith("video/") || /\.(mp4|mov|m4v|webm|3gp)$/i.test(f.name||"")){
      const v = await prepVideo(f);
      if(v){ pages[i].files.push(v); const mb = f.size/1048576;
        if(mb > 15) toast(`วิดีโอขนาด ${mb.toFixed(0)} MB อาจอัปโหลดนาน — แนะนำตั้งกล้องเป็น 720p/1080p (ไม่ใช่ 4K)`, true); }
      continue;
    }
    const cf = await compress(f, stamp ? ts : await photoTime(f));  // ถ่ายตอนนี้ = เวลาปัจจุบัน · จากคลัง = เวลาถ่ายจริงของรูป
    pages[i].files.push({file:cf, url:URL.createObjectURL(cf), kind:"image"});
  }
  renderPageThumbs(i);
}
$("#addPage").onclick = () => {
  pages.push({note:"", files:[]}); renderPages();
  $("#pagesWrap").lastElementChild.scrollIntoView({behavior:"smooth", block:"center"});
};
$("#pagesWrap").addEventListener("input", e => {
  if(e.target.classList.contains("pnote")) pages[+e.target.closest(".pg").dataset.p].note = e.target.value;
});
$("#pagesWrap").addEventListener("change", e => {
  if(e.target.type !== "file") return;
  addFiles(+e.target.closest(".pg").dataset.p, [...e.target.files], e.target.classList.contains("cam")); e.target.value = "";
});
$("#pagesWrap").addEventListener("click", e => {
  const pg = e.target.closest(".pg"); if(!pg) return; const i = +pg.dataset.p;
  if(e.target.classList.contains("pgdel")){
    const p = pages[i];
    if((p.note || p.files.length) && !confirm(`ลบสไลด์ที่ ${i+1}?`)) return;
    p.files.forEach(f=>URL.revokeObjectURL(f.url)); pages.splice(i,1); renderPages(); return;
  }
  const x = e.target.closest(".thumbs button");
  if(x){ const j=+x.dataset.j; URL.revokeObjectURL(pages[i].files[j].url); pages[i].files.splice(j,1); renderPageThumbs(i); }
});

$("#entryForm").addEventListener("submit", async e => {
  e.preventDefault();
  const name = $("#inspector").value.trim();
  if(!name){ toast("กรุณาใส่ชื่อผู้ตรวจ", true); return; }
  if(sheetStatus === "พบปัญหา" && !$("#notifyTo").value.trim()){  // พบปัญหา: ต้องระบุผู้รับแจ้ง
    const nt = $("#notifyTo"); nt.classList.add("need"); nt.scrollIntoView({block: "center", behavior: "smooth"}); setTimeout(() => nt.focus(), 300);
    toast("กรุณาใส่ผู้รับแจ้ง (แจ้งปัญหานี้ให้ใคร)", true); return; }
  if(sheetStatus === "พบปัญหา" && !$("#supervisorIn").value.trim()){  // พบปัญหา: ต้องระบุ PD Supervisor ผู้ดูแลพื้นที่
    const sv = $("#supervisorIn"); sv.classList.add("need"); sv.scrollIntoView({block: "center", behavior: "smooth"}); setTimeout(() => sv.focus(), 300);
    toast("กรุณาใส่ PD Supervisor (ผู้ดูแลพื้นที่ฝ่ายผลิต)", true); return; }
  if(!editingId) setMyName(name);
  const fd = new FormData();
  fd.append("area_id", sheetItem.id); fd.append("inspector", name);
  fd.append("status", sheetStatus);
  if(sheetItem.round !== CFG.current_round) fd.append("round", sheetItem.round);  // ส่งย้อนหลัง
  fd.append("remark", $("#remark").value);
  if(sheetStatus === "พบปัญหา") fd.append("resp", sheetResp);
  if(sheetStatus !== "พบปัญหา" || sheetResp === "QC"){  // ให้ PD ตอบ: ไม่ส่งสาเหตุ/การแก้ไข (คงคำตอบของ PD ไว้)
    fd.append("action", sheetStatus === "พบปัญหา" ? $("#action").value : "");
    fd.append("cause", sheetStatus === "พบปัญหา" ? $("#cause").value : ""); }
  fd.append("notify_to", sheetStatus === "พบปัญหา" ? $("#notifyTo").value.trim() : ""); fd.append("supervisor", $("#supervisorIn").value.trim());
  const qv = sheetStatus === NO_ACT ? null : readQty();
  if(qv === false){ toast(`กรุณากรอกจำนวน${(sheetItem.qty.rooms || []).length ? "ให้ครบทุกห้อง (ไม่มีใส่ 0)" : ""}`, true); $("#qtyWrap").scrollIntoView({behavior:"smooth", block:"center"}); return; }
  if(qv) fd.append("qty", JSON.stringify(qv));
  if(sheetItem.free){
    const tp = $("#topic").value.trim();
    if(sheetItem.extra && !tp){ toast("กรุณาใส่หัวข้อเรื่อง", true); $("#topic").focus(); return; }
    fd.append("topic", tp);
  }
  const used = pages.filter(p => p.note.trim() || p.files.length);
  fd.append("page_count", used.length);
  used.forEach((p,i) => {
    fd.append(`note_${i}`, p.note);
    fd.append(`keep_${i}`, JSON.stringify(p.files.filter(f=>f.existing).map(f=>f.existing)));
    p.files.filter(f=>!f.existing).forEach(f => {
      if(f.kind === "video"){ fd.append(`videos_${i}`, f.file, f.file.name || "video.mp4"); fd.append(`vposters_${i}`, f.poster || new Blob(), "poster.jpg"); }
      else fd.append(`images_${i}`, f.file, f.file.name);
    });
  });
  if(!used.length) fd.set("page_count", 1);
  const btn = $("#submitBtn"); btn.disabled = true; btn.textContent = "กำลังบันทึก…";
  const wasEditing = editingId;
  const prog = (a, t) => { const mb = t/1048576;
    btn.textContent = a < t ? `กำลังอัปโหลด ${Math.round(a/t*100)}%${mb >= 0.5 ? ` (${mb.toFixed(1)} MB)` : ""}` : "กำลังบันทึก…";
    btn.style.background = a < t ? `linear-gradient(90deg, var(--navy) ${a/t*100}%, #64748b ${a/t*100}%)` : ""; };
  try{
    if(wasEditing){
      await upload(`/api/submissions/${wasEditing}`, "PUT", fd, prog);
      toast("แก้ไขเรียบร้อย ✓"); if(sheetStatus === "พบปัญหา" && sheetResp !== "QC") loadFollowups();
      resetForm();
      await Promise.all([formRound && formRound !== CFG.current_round ? api("/api/status?round="+formRound).then(r => FSTATUS = r) : null,
        loadStatus(), renderPrev()]);
      return;
    }
    const r = await upload("/api/submissions", "POST", fd, prog);
    if(r.fu){ toast("บันทึกแล้ว · ส่งให้ PD ตอบ และเพิ่มในเรื่องที่ต้องติดตามแล้ว ✓"); loadFollowups(); }
    else if(r.late) toast(`บันทึกย้อนหลังของรอบ ${thDate(r.round)} แล้ว ✓`);
    else if(r.round !== CFG.current_round){ await loadConfig(); toast("บันทึกแล้ว (เข้ารอบใหม่หลังตัดรอบ "+CFG.cutoff+" น.)"); }
    else toast("บันทึกผลการตรวจแล้ว ✓");
    resetForm(); btn.textContent = "บันทึกแล้ว ✓ กำลังอัปเดตรายการ…"; btn.style.background = "";
    // โหลดข้อมูลใหม่พร้อมกัน (ไม่ต้องรอทีละอย่าง)
    await Promise.all([formRound && formRound !== CFG.current_round ? api("/api/status?round="+formRound).then(r => FSTATUS = r) : null,
      loadStatus(), renderPrev()]);
    loadNames();
  }catch(err){ toast("บันทึกไม่สำเร็จ: "+err.message, true); }
  finally{ btn.disabled=false; btn.style.background = ""; btn.textContent = editingId ? "บันทึกการแก้ไข" : "บันทึกผลการตรวจ"; }
});

