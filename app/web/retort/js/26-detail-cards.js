/* ---------- ขั้นที่ 5: การ์ดรายละเอียดแบบ IR · ข้อมูลเก็บใน code / product / batch / duration / detail + values.ir_* ---------- */
const PIR = { lineNew: false };
const pv = (d, k) => (d.values || {})["ir_" + k] ?? "";
function pirLineField(d) {
  const t = d.product && IR_LINES.includes(d.product) ? d.product : irLineType(pv(d, "line")), L = t ? irLinesOf(t) : [], cur = irNormLine(pv(d, "line")), other = PIR.lineNew || (cur && !L.includes(cur));
  return `<div class="irline"><div class="seg">${IR_LINES.map(x => `<button type="button" data-plt="${x}" class="${t === x ? "on" : ""}">${irLtLab(x)}</button>`).join("")}</div>
    <select id="pLineSel" ${t ? "" : "disabled"}><option value="">${t ? "— เลือกไลน์ —" : "เลือกประเภทก่อน"}</option>${L.map(x => `<option ${x === cur && !other ? "selected" : ""}>${esc(x)}</option>`).join("")}<option value="__new" ${other && t ? "selected" : ""}>＋ ไลน์อื่น (พิมพ์เอง)</option></select></div>
    ${t && other ? `<input id="pLineNew" value="${esc(cur)}" placeholder="พิมพ์ชื่อไลน์" autocomplete="off" style="margin-top:8px">` : ""}`;
}
function pirHint(d) { return irCodeHint({ doc: d.code, market: pv(d, "market"), productCode: pv(d, "pcode") }); }
/* IR 1 ใบ มีได้หลายหม้อ: แต่ละแถว = Retort no./รอบหม้อ + รายละเอียดของหม้อนั้น · เพิ่มหม้อ = คัดลอกแถวก่อนหน้ามาแก้ */
const irRowsOf = x => { try { const L = JSON.parse(x.irRows || "[]"); if (Array.isArray(L) && L.length) return L.map(r => ({ b: String(r.b || ""), t: String(r.t || ""), a: String(r.a || "") })); } catch {} return [{ b: x.batch || "", t: x.detail || "", a: "" }]; };
function irRowsBlock(d) {
  if (!d._rows) d._rows = irRowsOf(d);
  // แถวแรก: ใส่เลขหม้อเดิมให้ (เช่น RC09/) · มีแค่เลขรอบ (เช่น 2) → RC09/2
  if (d.retort) { const r0 = d._rows[0], b0 = String(r0.b || "").trim();
    if (!b0 || (/^[A-Za-z]+\d+\/$/.test(b0) && b0 !== d.retort + "/")) r0.b = String(d.batch || "").trim() && !/^[A-Za-z]+\d+\/$/.test(d.batch) ? d.batch : d.retort + "/";
    if (/^\d+$/.test(String(r0.b).trim())) r0.b = d.retort + "/" + String(r0.b).trim(); }
  const n = d._rows.length;
  return `<span class="lab">หม้อ / รายละเอียดของปัญหา <small class="sub">(${n} หม้อ · กรอกรายละเอียด + Action taken แยกแต่ละหม้อ · ขึ้นใน Data Sheet ให้เอง)</small></span>
    <div class="irrows">${d._rows.map((r, i) => `<div class="irrow2"><em>${i + 1}</em>
      <input data-rf="b" data-ri="${i}" value="${esc(r.b)}" placeholder="RC10/2" autocomplete="off" title="Retort no./รอบหม้อ">
      <div class="irr-tx"><label><small>รายละเอียดความเบี่ยงเบน</small><textarea data-rf="t" data-ri="${i}" rows="2" placeholder="รายละเอียด เช่น ช่วงฆ่าเชื้ออุณหภูมิสูงกว่าข้อกำหนด TID 122.9-122.5 C">${esc(r.t)}</textarea></label>
      <label><small>Action taken <i>(การดำเนินการที่ทำไปแล้ว ของหม้อนี้)</i></small><textarea data-rf="a" data-ri="${i}" rows="2" placeholder="เช่น Hold สินค้า รอผลเช็ค สี กลิ่น เนื้อ">${esc(r.a || "")}</textarea></label></div>
      <div class="irr-b"><button type="button" class="ghost sm" data-rcopy="${i}" title="คัดลอกแถวนี้เป็นหม้อใหม่">${I("plus")}</button>${n > 1 ? `<button type="button" class="ghost sm danger" data-rdel="${i}" title="ลบหม้อนี้">${I("trash")}</button>` : ""}</div></div>`).join("")}</div>
    <button type="button" class="dash blk irr-add" data-radd="1">${I("plus")}เพิ่มหม้อ <small>(คัดลอกจากหม้อล่าสุด แล้วแก้เฉพาะรายละเอียด)</small></button>`;
}
/* Process Deviation: เลือกตอนออก IR · ถ้าออกให้กรอกเลขที่ / วันที่ / รายละเอียด · ดูรวมได้ที่แท็บ Process Deviation ในหน้ารายการ */
const isPD = x => (x.values || {}).ir_pd === "Y";
function pdBlock(d) { const on = pv(d, "pd") === "Y";
  return `<span class="lab">ออก Process Deviation ไหม?</span>
    <div class="seg pdseg"><button type="button" data-ppd="N" class="${on ? "" : "on"}">ไม่ออก</button><button type="button" data-ppd="Y" class="${on ? "on pdon" : ""}">${I("alert")}ออก Process Deviation</button></div>
    ${on ? `<div class="pdfields"><label class="f"><span class="lab">เลขที่ Process Deviation</span><input data-v="ir_pdno" value="${esc(pv(d, "pdno"))}" placeholder="เช่น PD-PF2-001" maxlength="40" autocomplete="off"></label>
      <label class="f"><span class="lab">วันที่ออก</span><input type="date" data-v="ir_pddate" value="${esc(pv(d, "pddate") || d.date || todayISO())}"></label>
      </div>${pdDetHtml(d)}${pdSlotsHtml(d)}` : ""}`; }
/* รายละเอียดการเบี่ยงเบน (เหมือนส่วนที่ 2 ของ Process Deviation Report) · เก็บใน values.ir_pddet (JSON) แล้วไปขึ้นใน Data Sheet ให้เอง */
const pdDetOf = v => { try { const o = JSON.parse((v || {}).ir_pddet || "{}"); return o && typeof o === "object" ? o : {}; } catch { return {}; } };
function pdDetHtml(d) {
  const D = pdDetOf(d.values), P = D.p || [], rno = pdTagsOf(d._rows || irRowsOf(d)).join(", ") || d.retort || "";
  const pr = d.programDoc ? progByKey(d.programDoc + "#" + d.program) : null, cook = pr && pr.steps.find(x => x[0] === "cook");
  const inp = (k, ph, list) => `<input data-pdd="${k}" value="${esc(D[k] || "")}" placeholder="${esc(ph)}" ${list ? `list="${list}"` : ""} autocomplete="off">`;
  return `<div class="pd-det"><span class="lab">รายละเอียดการเบี่ยงเบน (Detail of Deviation)</span>
    <div class="pdfields"><label class="f"><span class="lab">Retort type</span>${inp("rtype", "เลือกหรือพิมพ์", "pdRtypes2")}</label>
      <label class="f"><span class="lab">Retort no./Batch</span><input value="${esc(rno)}" disabled title="มาจากช่อง หม้อ / รายละเอียดของปัญหา"></label>
      <label class="f"><span class="lab">Packaging size</span>${inp("pack", "เช่น 70 g / 85 g x 12")}</label>
      <label class="f"><span class="lab">Deviation step</span>${inp("step", "เช่น Come up / Cooking / Cooling")}</label></div>
    <datalist id="pdRtypes2"><option value="Water Spray"><option value="Water Immersion"><option value="Steam / Air"><option value="Rotary"><option value="Static"></datalist>
    <table class="ps-t pd-pt"><thead><tr><th>Process Parameters</th><th>Official <small>(ค่าที่กำหนด)</small></th><th>Actual <small>(ค่าจริง)</small></th></tr></thead><tbody>
      ${PD_PARAMS.map((p, i) => { const r = P[i] || [], o0 = r[0] != null && r[0] !== "" ? r[0] : (i === 0 && cook ? cook[1] : "");
        return `<tr><td>${esc(p)}</td><td><input data-pdp="${i}|0" value="${esc(o0)}" inputmode="decimal" autocomplete="off"></td><td class="act"><input data-pdp="${i}|1" value="${esc(r[1] || "")}" inputmode="decimal" autocomplete="off"></td></tr>`; }).join("")}</tbody></table></div>`;
}
document.addEventListener("input", e => {
  const t = e.target, d = S.draft; if (!d || !t.dataset || (t.dataset.pdd == null && t.dataset.pdp == null)) return;
  d.values = d.values || {}; const D = pdDetOf(d.values);
  if (t.dataset.pdd != null) D[t.dataset.pdd] = t.value;
  else { const [i, j] = t.dataset.pdp.split("|").map(Number); D.p = D.p || []; while (D.p.length <= i) D.p.push(["", ""]); D.p[i][j] = t.value; }
  const any = String(D.rtype || "").trim() || String(D.step || "").trim() || String(D.pack || "").trim() || (D.p || []).some(r => r.some(x => String(x || "").trim()));
  if (any) d.values.ir_pddet = JSON.stringify(D, (k, v) => typeof v === "string" ? v.slice(0, 60) : v); else delete d.values.ir_pddet;
});
/* แนบรูปตอนออก Process Deviation (ตามลำดับ): 1 รูปรายงาน · 2 รูปกราฟ · เก็บใน values (ir_pdrep / ir_pdgraph) แล้วไปขึ้นใน Data Sheet ให้เอง */
const PD_SLOTS = [["ir_pdrep", "รูปรายงาน"], ["ir_pdgraph", "รูปกราฟ"]];
// หมุนรูป 90° ตามเข็มนาฬิกา → ได้ไฟล์ใหม่ (รูปเดิมยังอยู่)
const rtRotate = async fn => (await jpost(`/api/retort/photo/${encodeURIComponent(ORIENT[fn] || fn)}/rotate`, { deg: 90 })).file;
const phList = v => String(v || "").split(",").map(x => x.trim()).filter(Boolean);
// รูปแต่ละรูปผูกกับหม้อ/รอบได้: เก็บเป็น "ชื่อไฟล์~RC13/2" คั่นด้วย , (ไม่ผูก = ชื่อไฟล์อย่างเดียว)
const phParse = e => { const i = String(e).indexOf("~"); return i < 0 ? { fn: String(e), tag: "" } : { fn: e.slice(0, i), tag: e.slice(i + 1) }; };
const phMake = (fn, tag) => tag ? `${fn}~${String(tag).replace(/[,~]/g, " ").trim()}` : fn;
const phFns = v => phList(v).map(e => phParse(e).fn);
// หม้อ/รอบของ IR (จากช่อง หม้อ / รายละเอียดของปัญหา)
const pdTagsOf = rows => [...new Set(rows.map(r => String(r.b || "").replace(/[,~]/g, " ").trim()).filter(t => t && !/\/$/.test(t)))];
// เรียงรูปตามลำดับหม้อ (รูปที่ยังไม่ระบุหม้ออยู่ท้าย) → [ไฟล์, หม้อ]
const phOrdered = (v, tags) => { const E = phList(v).map(phParse); return [...tags.flatMap(t => E.filter(e => e.tag === t)), ...E.filter(e => !tags.includes(e.tag))].map(e => [e.fn, e.tag]); };
// กล่องรูปตามลำดับ (แต่ละช่องใส่ได้หลายรูป · แยกตามหม้อ) · pre = คำนำหน้า data-* ของหน้านั้น
function slotBoxHtml(pre, k, l, i, list, irPh, busy, picking, tags) {
  tags = tags || []; const E = list.map((e, j) => Object.assign(phParse(e), { j })), fns = E.map(e => e.fn);
  const thumb = e => `<div class="ps-slx"><img src="${photoUrl(e.fn)}${pre === "sl" ? "" : "?w=1"}" loading="lazy" data-${pre}view="${esc(e.fn)}" alt="${l}"><button type="button" data-${pre}del="${k}|${e.j}" aria-label="ลบรูป">${I("x")}</button><button type="button" class="rot" data-${pre}rot="${k}|${e.j}" title="หมุนรูป 90° ตามเข็มนาฬิกา" aria-label="หมุนรูป">↻</button>
    ${tags.length ? `<select class="ps-tag" data-${pre}tag="${k}|${e.j}" title="รูปนี้เป็นของหม้อไหน">${tags.map(t => `<option ${t === e.tag ? "selected" : ""}>${esc(t)}</option>`).join("")}<option value="" ${tags.includes(e.tag) ? "" : "selected"}>ไม่ระบุหม้อ</option></select>` : ""}</div>`;
  const ld = n => n ? `<div class="ps-slx ld"><span class="ai-dots"><i></i><i></i><i></i></span>${n} รูป</div>` : "";
  const add = (t, has) => `<label class="ghost sm">${I("camera")}${has ? "เพิ่มรูป" : "ถ่าย / เลือกรูป"}${t ? ` <b>${esc(t)}</b>` : ""}<input type="file" accept="image/*" multiple data-${pre}file="${k}|${esc(t)}" hidden></label>`;
  const groups = tags.length ? tags.map(t => ({ t, L: E.filter(e => e.tag === t) })).concat([{ t: "", L: E.filter(e => !tags.includes(e.tag)), other: true }]) : [{ t: "", L: E }];
  const body = groups.filter(gr => !gr.other || gr.L.length || busy[""]).map(gr => {
    const n = busy[gr.t] || 0, inner = gr.L.length || n ? `<div class="ps-slm">${gr.L.map(thumb).join("")}${ld(n)}</div>` : (tags.length ? "" : `<div class="ps-sle">${I("camera")}ยังไม่มีรูป</div>`);
    return tags.length ? `<div class="ps-grp ${gr.other ? "other" : ""}"><div class="ps-grph"><b>${gr.other ? "ยังไม่ระบุหม้อ" : esc(gr.t)}</b><small>${gr.L.length ? gr.L.length + " รูป" : "ยังไม่มีรูป"}</small>${gr.other ? "" : add(gr.t, gr.L.length)}</div>${inner}</div>` : inner + `<div class="ps-sla">${add("", gr.L.length)}</div>`;
  }).join("");
  return `<div class="ps-slot ${list.length ? "has" : ""}"><div class="ps-slt"><em>${i + 1}</em><b>${l}</b>${list.length ? `<span class="ok">${I("check")}${list.length} รูป</span>` : `<span class="no">ยังไม่แนบ</span>`}</div>
    <div class="ps-slb">${body}</div>
    ${irPh.length ? `<div class="ps-sla"><button type="button" class="ghost sm" data-${pre}ir="${k}">${I("image")}จากรูปที่แนบ</button></div>` : ""}
    ${picking ? `<div class="ps-slp">${irPh.map(p => `<img src="${photoUrl(p)}?w=1" data-${pre}pick="${k}|${esc(p)}" class="${fns.includes(p) ? "on" : ""}" alt="">`).join("")}<small>แตะรูปเพื่อเพิ่ม / เอาออก · แล้วเลือกหม้อใต้รูป</small></div>` : ""}</div>`;
}
async function rtUploadPhoto(fl) {
  const pt = await photoTime(fl, false), blob = await stampPhoto(fl, pt.at), fd = new FormData(); fd.append("file", blob, "photo.jpg");
  const r = await fetch("/api/retort/photo", { method: "POST", body: fd });
  if (r.status === 401) { showLock(true); throw new Error("ต้องเข้าสู่ระบบใหม่"); }
  if (!r.ok) { let m = r.statusText; try { m = (await r.json()).detail || m; } catch {} throw new Error(m); }
  return (await r.json()).file;
}
function pdSlotsHtml(d) {
  const v = d.values || {}, irPh = d.photos || [], busy = d._pdbusy || {}, pick = d._pdpick || {}, tags = pdTagsOf(d._rows || irRowsOf(d));
  orientSoon([...phList(v.ir_pdrep), ...phList(v.ir_pdgraph)].map(e => phParse(e).fn));
  return `<div class="pd-slots"><span class="lab">แนบรูป (ตามลำดับ · แยกตามหม้อ · ใส่ได้หลายรูป)</span><div class="ps-slg">` + PD_SLOTS.map(([k, l], i) => slotBoxHtml("pdslot", k, l, i, phList(v[k]), irPh, busy[k] || {}, pick[k], tags)).join("") + `</div></div>`;
}
// แก้ชื่อหม้อ/รอบในฟอร์ม → กลุ่มรูปตามหม้ออัปเดตตาม
document.addEventListener("input", e => { if (!e.target.matches || !e.target.matches('[data-rf="b"]') || !S.draft || !$("#pdBox")) return; clearTimeout(pdSlotsHtml.t); pdSlotsHtml.t = setTimeout(() => pdSlotRedraw(S.draft), 400); });
document.addEventListener("click", e => {  // รูปในช่องแนบ (ไม่ใช่ปุ่ม): ดูรูปใหญ่ / เลือกจากรูปที่แนบ
  const v = e.target.closest("img[data-pdslotview]"); if (v) { window.open(photoUrl(v.dataset.pdslotview), "_blank"); return; }
  const p = e.target.closest("img[data-pdslotpick]"), d = S.draft; if (!p || !d) return;
  const [k, f] = p.dataset.pdslotpick.split("|"); d.values = d.values || {}; const L = phList(d.values[k]), has = L.some(e => phParse(e).fn === f);
  d.values[k] = (has ? L.filter(e => phParse(e).fn !== f) : L.concat(f)).join(","); if (!d.values[k]) delete d.values[k]; pdSlotRedraw(d);
});
const pdSlotRedraw = d => { const box = $("#pdBox"); if (box) box.innerHTML = pdBlock(d); };
document.addEventListener("change", async e => {
  const d = S.draft, ds = (e.target.dataset || {});
  if (ds.pdslottag && d) { const [k, j] = ds.pdslottag.split("|"), L = phList(d.values[k]); L[+j] = phMake(phParse(L[+j]).fn, e.target.value); d.values[k] = L.join(","); pdSlotRedraw(d); return; }
  const files = [...(e.target.files || [])]; if (!ds.pdslotfile || !files.length || !d) return; e.target.value = "";
  const [k, tag] = ds.pdslotfile.split("|");
  d.values = d.values || {}; d._pdbusy = d._pdbusy || {}; const B = d._pdbusy[k] = d._pdbusy[k] || {};
  B[tag] = (B[tag] || 0) + files.length; pdSlotRedraw(d);
  for (const fl of files) { try { const fn = await rtUploadPhoto(fl); d.values[k] = phList(d.values[k]).concat(phMake(fn, tag)).join(","); } catch (err) { toast("อัปโหลดรูปไม่สำเร็จ: " + err.message); }
    B[tag]--; pdSlotRedraw(d); }
});
function pirCard(d, many, fields) {
  if (!IR.codes && !PIR.loading) { PIR.loading = true; irLoad().then(() => { PIR.loading = false; if (S.view === "log" && S.step === 5) { const y = scrollY; viewLog(); scrollTo(0, y); } }); }
  const mk = irMarkets(d.code), inp = (k, lab, attrs = "", wide = "") => `<label class="f ${wide}"><span class="lab">${lab}</span><input data-v="ir_${k}" value="${esc(pv(d, k))}" ${attrs} autocomplete="off"></label>`;
  const custom = detailFields().filter(x => !x.hide && !x.builtin);
  return `<div class="card detcard pircard">${sec("list", "รายละเอียด (แบบ IR)", (many ? "ใช้ร่วมกันทุกปัญหา · " : "") + "คัดลอกเป็นแบบฟอร์ม IR ได้หลังบันทึก")}<div class="grid">
    ${photoIn(d)}
    <div class="f"><span class="lab">NRFT?</span><div class="seg">${["N", "Y"].map(v => `<button type="button" data-pnrft="${v}" class="${(pv(d, "nrft") || "N") === v ? "on" : ""}">${v}</button>`).join("")}</div></div>
    <label class="f"><span class="lab">รหัสเอกสาร</span><input data-k="code" value="${esc(d.code || "")}" list="irDocs" placeholder="เช่น M022" autocapitalize="characters" autocomplete="off" style="text-transform:uppercase"></label>
    <label class="f"><span class="lab">ตลาด</span><input data-v="ir_market" value="${esc(pv(d, "market"))}" list="pMk" placeholder="${mk.length ? "เช่น " + esc(mk.join(", ")) : "เช่น P, N, E"}" autocapitalize="characters" autocomplete="off" style="text-transform:uppercase"></label>
    ${inp("pcode", "โค๊ตผลิตภัณฑ์ <small class=\"sub\">(เติมจากรหัสเอกสาร + ตลาด · แก้ได้)</small>", 'autocapitalize="characters" style="text-transform:uppercase"', "full")}
    <div class="full irhint" id="pCodeHint">${pirHint(d)}</div>
    <div class="f full"><span class="lab">ไลน์</span>${pirLineField(d)}</div>
    ${inp("irno", "หมายเลข IR", 'placeholder="เช่น IR-PF1-001"')}${inp("shot", "Shot Code")}${inp("qnrft", "จำนวน (NRFT)", 'inputmode="decimal"')}
    <label class="f"><span class="lab">วันผลิต</span><input type="date" data-v="ir_pdate" value="${esc(pv(d, "pdate") || d.date)}"></label>
    <div class="f"><span class="lab">กะผลิต</span><div class="seg">${["DS", "NS"].map(v => `<button type="button" data-ppsh="${v}" class="${(pv(d, "pshift") || d.shift) === v ? "on" : ""}">${v}</button>`).join("")}</div></div>
    ${inp("ink", "หมายเลขเครื่อง INK")}<label class="f full"><span class="lab">หมายเลข Basket (BSK) <small class="sub">(กด Enter ขึ้นบรรทัดใหม่ได้)</small></span><textarea data-v="ir_bsk" rows="3" maxlength="200" placeholder="เช่น BSK 11/21, 12/21&#10;BSK 13/21, 14/21">${esc(pv(d, "bsk"))}</textarea></label>
    ${fields.map(fl => `<label class="f"><span class="lab">${esc(fl.label)}${fl.unit ? ` (${esc(fl.unit)})` : ""}</span><input inputmode="decimal" data-v="${fl.key}" value="${esc(d.values[fl.key] ?? "")}"></label>`).join("")}
    ${detailInput(detailFields().find(x => x.key === "duration") || DEFAULT_DETAILS[1], d)}
    ${custom.map(x => detailInput(x, d)).join("")}
    <div class="f full" id="irRowsBox">${irRowsBlock(d)}</div>
    ${S.editingId ? "" : (() => { const cs = (d.cats || []).map(catById).filter(Boolean), pc = (d.pc || {})[d.cats[0]] || { cause: "", action: "" };
      const sug = [...new Set([...cs.flatMap(c => c.causes || []), UNKNOWN])];  // ช่องเดียว ใช้ร่วมกันทุกปัญหาที่เลือก
      return `${causeSel(pc, sug)}
        <label class="f full"><span class="lab">การแก้ไข</span><textarea class="pAct" rows="2" placeholder="แก้ไขอย่างไร เช่น ปรับวาล์ว แจ้งช่าง ฆ่าเชื้อซ้ำ">${esc(pc.action)}</textarea></label>`; })()}
    <label class="f full"><span class="lab">การตัดสินใจดำเนินการ</span><textarea data-v="ir_decision" rows="2" placeholder="เช่น Hold รอตรวจสอบ, ปล่อยผ่าน, ฆ่าเชื้อซ้ำ">${esc(pv(d, "decision"))}</textarea></label>
    <div class="f full pdbox" id="pdBox">${pdBlock(d)}</div>
  </div></div>
  <datalist id="irDocs">${Object.keys(IR.codes || {}).map(v => `<option value="${esc(v)}">`).join("")}</datalist>
  <datalist id="pMk">${(mk.length ? mk : ["P", "N", "E", "X", "C", "S"]).map(v => `<option value="${esc(v)}">`).join("")}</datalist>`;
}
// ช่อง code / ตลาด เปลี่ยน → เติมโค๊ตผลิตภัณฑ์ (ถ้ามีในตาราง)
function pirOnInput(d, t, m) {
  if (t.dataset.rf && d._rows) { const r = d._rows[+t.dataset.ri]; if (r) r[t.dataset.rf] = t.value; if (t.dataset.ri === "0" && t.dataset.rf === "b") d.batch = t.value; return; }
  const k = t.dataset.k === "code" ? "code" : t.dataset.v === "ir_market" ? "market" : t.dataset.v === "ir_pcode" ? "pcode" : t.id === "pLineNew" ? "line" : "";
  if (!k) return;
  d.values = d.values || {};
  if (k === "code") d.code = t.value.trim().toUpperCase();
  if (k === "market") d.values.ir_market = t.value.trim().toUpperCase();
  if (k === "line") { d.values.ir_line = irNormLine(t.value); return; }
  if (k === "pcode") d.values.ir_pcode = t.value.trim().toUpperCase();
  if (k !== "pcode") { const x = { doc: d.code, market: d.values.ir_market, productCode: d.values.ir_pcode };
    if (irFill(x)) { if (x.market !== d.values.ir_market) { d.values.ir_market = x.market; const mi = m.querySelector('[data-v="ir_market"]'); if (mi && mi !== t) mi.value = x.market; }
      d.values.ir_pcode = x.productCode; const pc = m.querySelector('[data-v="ir_pcode"]'); if (pc) pc.value = x.productCode; }
    const dl = $("#pMk"); if (dl) { const ks = irMarkets(d.code); dl.innerHTML = (ks.length ? ks : ["P", "N", "E", "X", "C", "S"]).map(v => `<option value="${esc(v)}">`).join(""); } }
  const h = $("#pCodeHint"); if (h) h.innerHTML = pirHint(d);
}
/* ขั้นที่ 5: เลือกประเภท · แจ้งปัญหาทั่วไป หรือ ออก IR */
const kindOf = x => x.kind === "ir" ? "ir" : "gen";  // รายการเก่า (ก่อนมีตัวเลือก) = ปัญหาทั่วไป
// แจ้ง 1 ครั้ง (เลือกหลายปัญหา) = 1 รายการ · รายการเก่าที่ไม่มี grp: ใช้ข้อมูลที่บันทึกพร้อมกัน
const grpKey = x => x.grp || ["L", x.date, x.time, x.plant, x.retort, x.by, causeText(x), x.action, x.impact, x.holdQty, x.batch, x.createdAt ? Math.floor(x.createdAt / 60000) : x.id].join("|");
function reportGroups(L) { const m = new Map(); L.forEach(x => { const k = grpKey(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); }); return [...m.values()]; }
const groupOf = x => reportGroups(Object.values(S.items).filter(y => grpKey(y) === grpKey(x)).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0)))[0] || [x];
const KIND_LAB = { gen: "ปัญหาทั่วไป", ir: "IR" };
function kindPick() {
  return `<h2 class="q">บันทึกเป็นแบบไหน?</h2><div class="kpick">
    <button class="kp gen" data-pkind="gen"><span class="ic">${I("list")}</span><b>แจ้งปัญหาทั่วไป</b><small>ไลน์ · ระยะเวลา · สาเหตุ · การแก้ไข · ผลต่อสินค้า · โปรแกรม</small><span class="go">${I("right")}</span></button>
    <button class="kp ir" data-pkind="ir"><span class="ic">${I("alert")}</span><b>ออก IR</b><small>กรอกตามแบบฟอร์ม IR Retort · คัดลอกไปวางใน Excel ได้</small><span class="go">${I("right")}</span></button></div>`;
}
const kindSeg = d => `<div class="kseg"><span>ประเภท</span><div class="seg">${["gen", "ir"].map(k => `<button data-pkind="${k}" class="${d.kind === k ? "on" : ""}">${k === "gen" ? I("list") + "ปัญหาทั่วไป" : I("alert") + "ออก IR"}</button>`).join("")}</div></div>`;
/* สาเหตุ: เลือกจากรายการเท่านั้น (ไม่ให้พิมพ์เอง) · รายการ = สาเหตุของหัวข้อปัญหาที่เลือก + "ยังไม่ทราบสาเหตุ" + "อื่นๆ (ระบุ)"
   เลือก อื่นๆ → ต้องพิมพ์รายละเอียดเพิ่ม (บันทึกเป็นสาเหตุ อื่นๆ ตามเดิม) · ค่าเดิมที่พิมพ์เองไว้ = อื่นๆ + ข้อความเดิม */
const CAUSE_OTHER = "__other";
function causeSel(pc, sug, cls = "pCause", attr = "") {
  const cur = String(pc.cause || "").trim(), oth = !!pc.other || (!!cur && !sug.includes(cur)), v = oth ? CAUSE_OTHER : cur;
  if (oth) pc.other = true;  // ค่าเดิมที่พิมพ์เอง = อื่นๆ (ลบข้อความทิ้ง → ต้องกรอกใหม่)
  return `<label class="f full"><span class="lab">สาเหตุ</span><select class="${cls} causesel ${v ? "" : "ph"}" ${attr}><option value="" ${v ? "" : "selected"}>— เลือกสาเหตุ —</option>${sug.map(x => `<option value="${esc(x)}" ${x === v ? "selected" : ""}>${esc(x)}</option>`).join("")}<option value="${CAUSE_OTHER}" ${oth ? "selected" : ""}>อื่นๆ (ระบุ)</option></select></label>
    ${oth ? `<label class="f full causeoth"><span class="lab">รายละเอียดสาเหตุ (อื่นๆ) <span class="req">*</span></span><input class="${cls}O" ${attr} value="${esc(cur)}" placeholder="ระบุสาเหตุ เช่น วาล์วไอน้ำรั่ว" maxlength="200" autocomplete="off"></label>` : ""}`;
}
function genCard(d, many) {
  const cs = (d.cats || []).map(catById).filter(Boolean), pc = (d.pc || {})[d.cats[0]] || { cause: "", action: "" };
  const sug = [...new Set([...cs.flatMap(c => c.causes || []), UNKNOWN])];
  return `<div class="card detcard gencard">${sec("list", "รายละเอียดปัญหา", many ? "ใช้ร่วมกันทุกปัญหาที่เลือก" : "แจ้งปัญหาทั่วไป")}<div class="grid">
    ${photoIn(d)}
    <div class="f full"><span class="lab">ไลน์</span>${pirLineField(d)}</div>
    ${detailInput(detailFields().find(x => x.key === "duration") || DEFAULT_DETAILS[1], d)}
    ${S.editingId ? "" : `${causeSel(pc, sug)}
      <label class="f full"><span class="lab">การแก้ไข</span><textarea class="pAct" rows="2" placeholder="แก้ไขอย่างไร เช่น ปรับวาล์ว แจ้งช่าง ฆ่าเชื้อซ้ำ">${esc(pc.action)}</textarea></label>`}
  </div></div>`;
}
function pirOnClick(d, b) {
  const ds = b.dataset; d.values = d.values || {};
  if (ds.radd || ds.rcopy || ds.rdel) { d._rows = d._rows || irRowsOf(d);
    if (ds.rdel) d._rows.splice(+ds.rdel, 1);
    else { const i = ds.rcopy != null ? +ds.rcopy : d._rows.length - 1, src = d._rows[i] || { b: "", t: "", a: "" };
      const nb = src.b.replace(/(\/)(\d+)$/, (m0, sl, n) => sl + (+n + 1));  // RC10/2 → RC10/3
      d._rows.splice(i + 1, 0, { b: nb, t: src.t, a: src.a || "" }); }
    const box = $("#irRowsBox"); if (box) { box.innerHTML = irRowsBlock(d); if (!ds.rdel) { const L = box.querySelectorAll('textarea[data-rf="t"]'), j = ds.rcopy != null ? +ds.rcopy + 1 : L.length - 1; const ta = L[j]; if (ta) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); } } }
    return true; }
  if (ds.pkind) { const first = !d.kind; d.kind = ds.pkind; const y = window.scrollY; viewLog(); window.scrollTo(0, first ? 0 : y); return true; }
  if (ds.pcpick) { d.values.ir_pcode = ds.pcpick; const pc = document.querySelector('[data-v="ir_pcode"]'); if (pc) pc.value = ds.pcpick; const h = $("#pCodeHint"); if (h) h.innerHTML = pirHint(d); return true; }
  if (ds.pdslotview) { window.open(photoUrl(ds.pdslotview), "_blank"); return true; }
  if (ds.pdslotir) { d._pdpick = d._pdpick || {}; d._pdpick[ds.pdslotir] = !d._pdpick[ds.pdslotir]; pdSlotRedraw(d); return true; }
  if (ds.pdslotrot) { const [k, j] = ds.pdslotrot.split("|"); b.disabled = true;
    const e0 = phParse(phList(d.values[k])[+j]);
    rtRotate(e0.fn).then(nf => { const L = phList(d.values[k]); L[+j] = phMake(nf, phParse(L[+j]).tag); d.values[k] = L.join(","); pdSlotRedraw(d); }).catch(err => { b.disabled = false; toast("หมุนรูปไม่สำเร็จ: " + err.message); });
    return true; }
  if (ds.pdslotdel) { const [k, j] = ds.pdslotdel.split("|"); const L = phList(d.values[k]); L.splice(+j, 1); if (L.length) d.values[k] = L.join(","); else delete d.values[k]; pdSlotRedraw(d); return true; }
  if (ds.ppd) { d.values.ir_pd = ds.ppd; if (ds.ppd === "Y" && !d.values.ir_pddate) d.values.ir_pddate = d.date || todayISO(); if (ds.ppd === "N") ["ir_pdno", "ir_pddate", "ir_pdnote"].forEach(k => delete d.values[k]);
    const box = $("#pdBox"); if (box) box.innerHTML = pdBlock(d); return true; }
  if (ds.pnrft) { d.values.ir_nrft = ds.pnrft; b.parentElement.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); return true; }
  if (ds.ppsh) { d.values.ir_pshift = ds.ppsh; b.parentElement.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); return true; }
  if (ds.plt) { if (d.product !== ds.plt) { d.product = ds.plt; if (irLineType(d.values.ir_line) !== ds.plt) d.values.ir_line = ""; PIR.lineNew = false; }
    const box = b.closest(".f"); box.innerHTML = box.querySelector(".lab").outerHTML + pirLineField(d); return true; }
  return false;
}
function pirOnChange(d, t) {
  if (t.id !== "pLineSel") return false; d.values = d.values || {};
  PIR.lineNew = t.value === "__new"; d.values.ir_line = PIR.lineNew ? "" : t.value;
  const box = t.closest(".f"); box.innerHTML = box.querySelector(".lab").outerHTML + pirLineField(d); const ni = $("#pLineNew"); if (ni) ni.focus(); return true;
}
// รายการปัญหา → แถวตามแบบฟอร์ม IR (คอลัมน์ D–AM)
// แจ้ง 1 ครั้ง (หลายปัญหา) → IR 1 แถว · ปัญหา = ทุกหัวข้อ
function problemToIRG(G) { G = Array.isArray(G) ? G : [G]; const r = problemToIR(G[0]); r.problem = G.map(y => (catById(y.category)?.name || "").trim()).filter(Boolean).join(" / "); return r; }
function problemToIR(x) {
  const v = x.values || {}, c = catById(x.category);
  return { nrft: v.ir_nrft || "N", doc: x.code || "", market: v.ir_market || "", irNo: v.ir_irno || "", plant: x.plant || "", prodDate: v.ir_pdate || x.date, prodShift: v.ir_pshift || x.shift,
    repDate: x.date, repShift: x.shift, checkpoint: "Retort", productCode: v.ir_pcode || "", shotCode: v.ir_shot || "",
    qtyHold: x.impact === "hold" ? (x.holdQty || "") : "", qtyNrft: v.ir_qnrft || "", line: v.ir_line || "", problem: c ? c.name : "", detail: irRowsOf(x).map(r => r.b + r.t).filter(Boolean).join("\n"),
    cause: causeText(x) || "", inkNo: v.ir_ink || "", fix: x.action || "", decision: v.ir_decision || (x.impact === "hold" ? "Hold" : ""), bsk: v.ir_bsk || "", by: x.by || "",
    approver: x.approvedBy || "", result: "", status: "เปิด", closeDate: "", decision2: "", otr: "", ots: "", ncpNo: "", remark: "",
    by3: "", approvedBy: "", /* ผู้อนุมัติใส่ช่อง AA ช่องเดียว */ ncpLevel: "", trim: "" };
}
