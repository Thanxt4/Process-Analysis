/* ---------- Process Deviation Data Sheet (F3QCRE18) : กรอกในแอป · พิมพ์ตามแบบฟอร์ม ---------- */
const PD_PARAMS = ["Process Temperature ( TID/ MIG) ( °C)", "Recorded Process Temperature ( °C)", "Process time ( minutes )", "IT. of product ( °C)", "Venting / Come up time ( minutes )", "Flow rate ( l/sec.)", "Minimum moisture (%)"];
const PD_FORM_NO = "F3QCRE18-4-03/12/26";  // แบบฟอร์มแก้ไขครั้งที่ 4 (เริ่มใช้ 03/12/26) · เพิ่มช่องลงนาม Section Manager / Sr. Section Manager
const PD_CO = "i-Tail Corporation Public Company Limited", PD_TITLE = "PROCESS DEVIATION REPORT";
/* Data Sheet ตาม IR: ช่องที่ดึงมาจาก IR และยังไม่ได้แก้เองใน Data Sheet → ใช้ค่าล่าสุดของ IR เสมอ (แก้ IR แล้วตามไปด้วย)
   ช่องที่แก้เองใน Data Sheet → คงค่าที่แก้ไว้ · _auto = ลายนิ้วมือของค่าจาก IR ตอนบันทึก Data Sheet ครั้งล่าสุด */
const pdHash = t => { let h = 5381; t = String(t ?? ""); for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
function pdAutoOf(sh) { try { return JSON.parse(sh._auto || "null"); } catch { return null; } }
/* Data Sheet ของกลุ่ม (IR หลายหัวข้อ): ใช้ฉบับที่บันทึกล่าสุดในกลุ่ม · เดิมบันทึกไว้ที่รายการแรกของกลุ่มเท่านั้น
   แต่หน้ารายการอ่านจากอีกรายการ → ลงนามแล้วยังขึ้น "รอ QC อนุมัติ" */
const pdShG = g => g.reduce((m, y) => y.pdSheet && (!m || +(y.pdSheet._at || 0) > +(m._at || 0)) ? y.pdSheet : m, null);
const pdShOf = x => pdShG(groupOf(x));
function pdSheetOf(g) {
  const x = g[0], sh = Object.assign({}, pdShG(g) || {}), dflt = pdDefaults(g), auto = pdAutoOf(sh);
  for (const k in dflt) if (sh[k] == null || sh[k] === "" || (auto && auto[k] && auto[k] === pdHash(sh[k]))) sh[k] = dflt[k];
  return sh;
}
function pdDefaults(g) {
  const x = g[0], v = x.values || {};
  const pr = x.programDoc ? progByKey(x.programDoc + "#" + x.program) : null, cook = pr && pr.steps.find(s => s[0] === "cook");
  const dflt = {
    no: v.ir_pdno || "", prod: v.ir_pdate || x.date || "", dev: v.ir_pddate || x.date || "", plant: x.plant || "", shift: v.ir_pshift || x.shift || "",
    product: x.product || "", code: v.ir_pcode || (x.code ? x.code + (v.ir_market || "") : ""), pack: pdDetOf(v).pack || "", qty: v.ir_qnrft || x.holdQty || "", unit: x.holdUnit || "", ref: x.code || "",
    rtype: pdDetOf(v).rtype || "", rno: [...new Set(g.flatMap(y => irRowsOf(y).map(r => String(r.b || "").trim())).filter(Boolean))].join(", ") || x.retort || "", step: pdDetOf(v).step || "",
    ...Object.fromEntries(PD_PARAMS.flatMap((_, i) => { const r = (pdDetOf(v).p || [])[i] || []; return [["p" + i + "o", r[0] || ""], ["p" + i + "a", r[1] || ""]]; })),
    p0o: ((pdDetOf(v).p || [])[0] || [])[0] || (cook ? cook[1] : ""), photo_rep: v.ir_pdrep || "", photo_graph: v.ir_pdgraph || "", rep_by: v.ir_pdby || x.by || "", cause: v.ir_pdnote || pdCauseDflt(x), action: pdActAll(x)
  };
  return dflt;
}
/* แยกตามหม้อ: รายละเอียดความเบี่ยงเบน / Action taken ที่หน้างานกรอกแต่ละหม้อ → บรรทัดละหม้อ "RC10/1: ..." */
const pdRowLines = (x, k) => { const R = irRowsOf(x).filter(r => String(r[k] || "").trim()); return R.map(r => (String(r.b || "").trim() && !/\/$/.test(String(r.b).trim()) && irRowsOf(x).length > 1 ? String(r.b).trim() + ": " : "") + String(r[k]).trim()).join("\n"); };
function pdCauseDflt(x) { const n = irRowsOf(x).length;
  return n > 1 ? [causeText(x), pdRowLines(x, "t")].filter(Boolean).join("\n") : [causeText(x), x.detail].filter(Boolean).join(" · "); }
const pdActDflt = x => pdRowLines(x, "a");
// Action taken = "การแก้ไข" จาก IR (บรรทัดแรก) + การดำเนินการแต่ละหม้อ (หรือการตัดสินใจ)
const pdActAll = x => { const a = pdActDflt(x) || String((x.values || {}).ir_decision || "").trim(), f = String(x.action || "").trim();
  return [f && !a.includes(f) ? "การแก้ไข: " + f : "", a].filter(Boolean).join("\n"); };
const PD_SIGS = [["ddm", "QC DDM/DM"], ["pa", "Process authority"], ["coo", "COO./Sr. QA Department Manager"]];
/* ช่อง QC DDM/DM: คนที่ลงนามแทน → มีคำว่า "for" ที่มุมล่างขวาของลายเซ็น · บัญชี Piyawat R. (เจ้าของตำแหน่ง) ไม่ต้องมี */
const pdNoFor = () => [MY.acct && MY.acct.name, MY.p && MY.p.fullname, S.user].some(n => /^\s*piyawat\s*r\b/i.test(String(n || "")));
const pdSigned = sh => PD_SIGS.filter(([k]) => (sh[k + "_sig"] || "").trim()).length;
/* ป้ายผู้อนุมัติ: ชื่อคนที่ลงนามใน Data Sheet (Section Manager · QC DDM · Process authority · COO) → "สุนันทา อนุมัติ" · ยังไม่มีใครลงนาม → รอ QC/TP อนุมัติ */
const pdApprTags = sh => { const ns = [...new Set(["sm", "ddm", "pa", "coo"].map(k => String((sh || {})[k + "_sig"] || "").trim()).filter(Boolean))];
  return ns.length ? ns.map(n => `<span class="tag pdok">${I("check")} ${esc(n)} อนุมัติ</span>`).join("") : `<span class="tag pdno">${pdWaitTxt()}</span>`; };
function openPDSheet(g) {
  const x = g[0], sh = pdSheetOf(g); setTimeout(() => orientSync(g.flatMap(pdPhotoFns)), 300);
  const f = (k, type, ph) => type === "ta" ? `<textarea data-ps="${k}" rows="5" placeholder="${esc(ph || "")}">${esc(sh[k] || "")}</textarea>`
    : `<input data-ps="${k}" type="${type || "text"}" value="${esc(sh[k] || "")}" placeholder="${esc(ph || "")}" ${k === "rtype" ? 'list="pdRtypes"' : ""} autocomplete="off">`;
  const row = (l, k, type, ph) => `<label class="ps-f"><span>${l}</span>${f(k, type, ph)}</label>`;
  // ช่องลงนาม: ชื่อ + ปุ่มแนบลายเซ็นของฉัน (เก็บสำเนารูปไว้กับเอกสาร: <ช่อง>_img)
  // ก่อนหน้า / ถัดไป: ตามลำดับในหน้า Process Deviation (เปิดจากรายการเท่านั้น)
  const ord = S.view === "pd" && typeof PDV !== "undefined" ? (PDV.order || []).filter(id => S.items[id]) : [], oi = ord.findIndex(id => g.some(y => y.id === id));
  const nav = oi < 0 || ord.length < 2 ? "" : `<div class="ps-nav"><button type="button" class="ghost sm" data-psgo="-1" ${oi ? "" : "disabled"}>‹ ก่อนหน้า</button><span>${oi + 1} / ${ord.length}</span><button type="button" class="ghost sm" data-psgo="1" ${oi < ord.length - 1 ? "" : "disabled"}>ถัดไป ›</button></div>`;
  const sigCell = (k, ph) => `<div class="ps-sigrow">${f(k, "text", ph)}<button type="button" class="ps-sigbtn" data-sigfor="${k}">${I("pen")}แนบลายเซ็น</button></div>
    <input type="hidden" data-ps="${k}_img" value="${esc(sh[k + "_img"] || "")}"><input type="hidden" data-ps="${k}_for" value="${esc(sh[k + "_for"] || "")}"><div class="ps-sigimg" data-sigimg="${k}"></div>`;
  modal(`<div class="ps">
    <div class="ps-top"><div><small>${PD_FORM_NO}</small><b>${PD_TITLE}</b><span>${PD_CO}</span></div>${nav}
      <label class="ps-att">${I("camera")}รูปอื่น ๆ<em id="psPhN"></em><input type="file" id="psPhIn" accept="image/*" multiple hidden></label>
      <button class="ghost sm" data-close>${I("x")}</button></div>

    <div class="ps-body">
      <div class="ps-left"><div class="ps-slots" id="psSlots"></div>
      <div class="ps-photos" id="psPh"></div></div>
      <div class="pdp" title="กรอกลงในช่องได้เลย · หน้าตาเหมือนเอกสารที่พิมพ์ออกมา">
        <div class="pdp-fn">${PD_FORM_NO}</div><div class="pdp-co">${PD_CO}</div>
        <table class="pdp-t"><colgroup><col style="width:27%"><col style="width:15%"><col style="width:15%"><col style="width:17%"><col style="width:14%"><col style="width:12%"></colgroup>
          <tr><td colspan="6" class="g">${PD_TITLE}</td></tr>
          <tr><th>Deviation Number</th><td colspan="5">${f("no", "text", "เช่น 12-019/26")}</td></tr>
          <tr><th>Production Date</th><td colspan="5">${f("prod", "date")}</td></tr>
          <tr><th>Deviation Date</th><td colspan="5">${f("dev", "date")}</td></tr>
          <tr><th>Plant</th><td colspan="2">${f("plant")}</td><th class="c">Shift</th><td colspan="2">${f("shift")}</td></tr>
          <tr><th>Product Name</th><td colspan="2">${f("product")}</td><th class="c">Code</th><td colspan="2">${f("code")}</td></tr>
          <tr><th>Packaging size</th><td colspan="2">${f("pack")}</td><th class="c">Quntity</th><td>${f("qty")}</td><td>${f("unit", "text", "Units")}</td></tr>
          <tr><th>Formulation document# No.</th><td colspan="5">${f("ref")}</td></tr>
          <tr><td colspan="6" class="g">DETAIL OF DEVIATION</td></tr>
          <tr><th>Retort type</th><td colspan="2">${f("rtype", "text", "เลือกหรือพิมพ์")}</td><th class="c">Retort no./Batch</th><td colspan="2">${f("rno")}</td></tr>
          <tr><th>Deviation step</th><td colspan="5">${f("step", "text", "เช่น Come up / Cooking / Cooling")}</td></tr>
          <tr><th colspan="2" class="c">Process Parameters</th><th colspan="2" class="c">Official (ค่าที่กำหนด)</th><th colspan="2" class="c">Actual (ค่าจริง)</th></tr>
          ${PD_PARAMS.map((p, i) => `<tr><td colspan="2" class="pl">${esc(p)}</td><td colspan="2" class="ce">${f("p" + i + "o")}</td><td colspan="2" class="ce act">${f("p" + i + "a")}</td></tr>`).join("")}
        </table>
        <datalist id="pdRtypes"><option value="Water Spray"><option value="Water Immersion"><option value="Steam / Air"><option value="Rotary"><option value="Static"></datalist>
        <div class="pdp-g">DETAIL OF DEVIATION WITH EXACT CAUSE(S). WHY OFFICIAL PROCESS WAS NOT FOLLOWED?<small>(รายละเอียดของความเบี่ยงเบนพร้อมระบุสาเหตุที่แน่ชัด เหตุใดจึงไม่มีการปฏิบัติตามกระบวนการที่เป็นทางการ?)</small></div>
        <div class="pdp-ta">${f("cause", "ta")}</div>
        <div class="pdp-rb"><span></span><span><b>Reported by:</b>${sigCell("rep_by", "ชื่อผู้รายงาน")}</span></div>
        <div class="pdp-g">ACTION TAKEN (การดำเนินการที่ได้ทำไปแล้ว) ( QC/PD Section manager)</div>
        <div class="pdp-ta">${f("action", "ta")}</div>
        <div class="pdp-g">QC DEPUTY DEPARTMENT MANAGER / QC DEPARTMENT MANAGER COMMENTS</div>
        <div class="pdp-ta">${f("ddm_cmt", "ta")}</div>
        <table class="pdp-t pdp-s"><colgroup><col style="width:30%"><col style="width:38%"><col style="width:8%"><col></colgroup>
          <tr><th class="gg">Section Manager/ Sr. Section Manager</th><td>${sigCell("sm_sig", "ชื่อผู้ลงนาม")}</td><th class="gg c">Date</th><td>${f("sm_date", "date")}</td></tr>
          <tr><th class="gg">QC DDM/DM .signature</th><td>${sigCell("ddm_sig", "ชื่อผู้ลงนาม")}</td><th class="gg c">Date</th><td>${f("ddm_date", "date")}</td></tr>
          <tr><th class="c">Process Authority Disposition</th><td colspan="3" class="tac">${f("pa_disp", "ta")}</td></tr>
          <tr><th class="gg">Process authority signature</th><td>${sigCell("pa_sig", "ชื่อผู้ลงนาม")}</td><th class="gg c">Date</th><td>${f("pa_date", "date")}</td></tr>
          <tr><th class="gg sm">COO./Sr. QA Department Manager signature</th><td>${sigCell("coo_sig", "ชื่อผู้ลงนาม")}</td><th class="gg c">Date</th><td>${f("coo_date", "date")}</td></tr>
        </table>
      </div>
    </div>
    <div class="ps-foot"><button class="ghost" id="psPrint">${I("printer")}พิมพ์ / PDF</button><span style="flex:1"></span><button class="ghost" data-close>ยกเลิก</button><button class="pri" id="psSave">${I("check")}บันทึก Data Sheet</button></div></div>`, box => {
    // ช่องข้อความยาว: ขยายตามเนื้อหาอัตโนมัติ (อย่างน้อย ~5 บรรทัด)
    const grow = t => { t.style.height = "auto"; t.style.height = Math.max(t.closest(".pdp") ? 62 : 130, t.scrollHeight + 4) + "px"; };
    box.querySelectorAll("textarea[data-ps]").forEach(t => { grow(t); t.addEventListener("input", () => grow(t)); });
    // รูปแนบ (เก็บชื่อไฟล์ใน pdSheet.photos คั่นด้วย ,) · อัปโหลดแบบเดียวกับรูปปัญหา (ประทับเวลา)
    let ph = String(sh.photos || "").split(",").filter(Boolean), up = 0; const PH_MAX = 12;
    const upload = async fl => { const pt = await photoTime(fl, false), blob = await stampPhoto(fl, pt.at), fd = new FormData(); fd.append("file", blob, "photo.jpg");
      const r = await fetch("/api/retort/photo", { method: "POST", body: fd });
      if (r.status === 401) { showLock(true); throw new Error("ต้องเข้าสู่ระบบใหม่"); }
      if (!r.ok) { let m = r.statusText; try { m = (await r.json()).detail || m; } catch {} throw new Error(m); }
      return (await r.json()).file; };
    // รูปที่ต้องแนบเมื่อออก Process Deviation (ตามลำดับ): 1 รูปรายงาน · 2 รูปกราฟ
    const SLOTS = [["photo_rep", "รูปรายงาน"], ["photo_graph", "รูปกราฟ"]], slot = { photo_rep: phList(sh.photo_rep), photo_graph: phList(sh.photo_graph) }, busy = {}, pick = {};
    const irPh = [...new Set(g.flatMap(y => y.photos || []))];
    const tags = pdTagsOf(g.flatMap(y => irRowsOf(y)));
    const drawSlots = () => { box.querySelector("#psSlots").innerHTML = `<div class="ps-slh">${I("image")}รูปที่ต้องแนบเมื่อออก Process Deviation <small>เรียงตามลำดับ · แยกตามหม้อ · พิมพ์ออกมาตามลำดับนี้</small></div><div class="ps-slg">` +
      SLOTS.map(([k, l], i) => slotBoxHtml("sl", k, l, i, slot[k], irPh, busy[k] || {}, pick[k], tags)).join("") + `</div>`;
      orientSoon([...slot.photo_rep, ...slot.photo_graph].map(e => phParse(e).fn).concat(ph || [])); };
    drawSlots();
    box.querySelector("#psSlots").addEventListener("click", e => {
      const im = e.target.closest("img[data-slview]"); if (im) { window.open(photoUrl(im.dataset.slview), "_blank"); return; }
      const pk = e.target.closest("[data-slpick]"); if (pk) { const [k, p] = pk.dataset.slpick.split("|"); slot[k] = slot[k].some(x => phParse(x).fn === p) ? slot[k].filter(x => phParse(x).fn !== p) : slot[k].concat(p); drawSlots(); return; }
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.slir) { pick[b.dataset.slir] = !pick[b.dataset.slir]; drawSlots(); }
      else if (b.dataset.sldel) { const [k, j] = b.dataset.sldel.split("|"); slot[k].splice(+j, 1); drawSlots(); }
      else if (b.dataset.slrot) { const [k, j] = b.dataset.slrot.split("|"); b.disabled = true;
        rtRotate(phParse(slot[k][+j]).fn).then(nf => { slot[k][+j] = phMake(nf, phParse(slot[k][+j]).tag); drawSlots(); }).catch(err => { b.disabled = false; toast("หมุนรูปไม่สำเร็จ: " + err.message); }); } });
    box.querySelector("#psSlots").addEventListener("change", async e => { const ds = e.target.dataset;
      if (ds.sltag) { const [k, j] = ds.sltag.split("|"); slot[k][+j] = phMake(phParse(slot[k][+j]).fn, e.target.value); drawSlots(); return; }
      const files = [...(e.target.files || [])]; if (!ds.slfile || !files.length) return; e.target.value = "";
      const [k, tag] = ds.slfile.split("|"), B = busy[k] = busy[k] || {}; B[tag] = (B[tag] || 0) + files.length; drawSlots();
      for (const fl of files) { try { slot[k] = slot[k].concat(phMake(await upload(fl), tag)); } catch (err) { toast("อัปโหลดรูปไม่สำเร็จ: " + err.message); } B[tag]--; drawSlots(); } });
    const drawPh = () => { box.querySelector("#psPhN").textContent = ph.length ? ` (${ph.length})` : "";
      box.querySelector("#psPh").innerHTML = ph.map(fn => `<div class="pp"><img src="${photoUrl(fn)}?w=1" data-full="${esc(fn)}" alt="" loading="lazy"><button type="button" data-phdel="${esc(fn)}" aria-label="ลบรูป">${I("x")}</button><button type="button" class="rot" data-phrot="${esc(fn)}" title="หมุนรูป 90°" aria-label="หมุนรูป">↻</button></div>`).join("")
        + (up ? `<div class="pp ld"><span class="ai-dots"><i></i><i></i><i></i></span>กำลังอัปโหลด ${up} รูป…</div>` : ""); };
    drawPh();
    box.querySelector("#psPh").onclick = e => { const d = e.target.closest("[data-phdel]"); if (d) { ph = ph.filter(x => x !== d.dataset.phdel); drawPh(); return; }
      const r = e.target.closest("[data-phrot]"); if (r) { r.disabled = true; rtRotate(r.dataset.phrot).then(nf => { ph = ph.map(x => x === r.dataset.phrot ? nf : x); drawPh(); }).catch(err => { r.disabled = false; toast("หมุนรูปไม่สำเร็จ: " + err.message); }); return; }
      const im = e.target.closest("img[data-full]"); if (im) window.open(photoUrl(im.dataset.full), "_blank"); };
    box.querySelector("#psPhIn").onchange = async e => { const files = [...e.target.files]; e.target.value = "";
      for (const fl of files) { if (ph.length >= PH_MAX) { toast(`แนบรูปได้สูงสุด ${PH_MAX} รูป`); break; }
        up++; drawPh();
        try { ph.push(await upload(fl)); } catch (err) { toast("อัปโหลดรูปไม่สำเร็จ: " + err.message); }
        up--; drawPh(); } };
    // ลายเซ็นในช่องลงนาม
    let sigShow = k => { const fn = box.querySelector(`[data-ps="${k}_img"]`).value, el = box.querySelector(`[data-sigimg="${k}"]`);
      const fo = (box.querySelector(`[data-ps="${k}_for"]`) || {}).value;
      el.innerHTML = fn ? `<img src="/api/retort/sign/${encodeURIComponent(fn)}" alt="ลายเซ็น">${fo ? `<i class="sgf">(for)</i>` : ""}<button type="button" data-sigdel="${k}" aria-label="เอาลายเซ็นออก">${I("x")}</button>` : "";
      const bt = box.querySelector(`[data-sigfor="${k}"]`); if (bt) bt.innerHTML = `${I("pen")}${fn ? "เปลี่ยนลายเซ็น" : "แนบลายเซ็น"}`; };
    // ลำดับการลงนาม: Section Manager + QC DDM/DM = แผนก QC → Process authority = แผนก TP (หลัง QC ลงครบ 2 ช่อง) → COO (หลัง QC + TP ลงครบ)
    const done = k => !!(box.querySelector(`[data-ps="${k}_img"]`).value || box.querySelector(`[data-ps="${k}"]`).value.trim());
    const dept = () => ((MY.acct || {}).dept || "").toUpperCase();
    const gate = k => {
      if (k === "sm_sig" || k === "ddm_sig") return dept() === "QC" ? "" : "ช่องนี้สำหรับแผนก QC เท่านั้น";
      if (k === "pa_sig") return dept() !== "TP" ? "ช่องนี้สำหรับแผนก TP เท่านั้น" : !(done("sm_sig") && done("ddm_sig")) ? "รอ QC ลงนามให้ครบ 2 ช่องก่อน (Section Manager + QC DDM/DM)" : "";
      if (k === "coo_sig") return !(done("sm_sig") && done("ddm_sig")) ? "รอ QC ลงนามให้ครบก่อน" : !done("pa_sig") ? "รอ TP ลงนาม (Process authority) ก่อน" : "";
      return ""; };
    const SG = ["sm_sig", "ddm_sig", "pa_sig", "coo_sig"];
    const gateAll = () => SG.forEach(k => { const row = box.querySelector(`[data-sigfor="${k}"]`)?.closest(".ps-sigrow"); if (!row) return;
      const nm = row.querySelector(`[data-ps="${k}"]`), lock = !!gate(k) && !done(k);
      row.classList.toggle("lk", lock); nm.readOnly = !!gate(k); row.title = gate(k);
      let w = row.parentElement.querySelector(`.ps-why[data-why="${k}"]`); if (lock) { if (!w) { row.insertAdjacentHTML("afterend", `<small class="ps-why" data-why="${k}"></small>`); w = row.parentElement.querySelector(`.ps-why[data-why="${k}"]`); } w.textContent = "🔒 " + gate(k); } else if (w) w.remove(); });
    box.addEventListener("input", e => { if (SG.includes(e.target.dataset.ps)) gateAll(); });
    const sigShow0 = sigShow; sigShow = k => { sigShow0(k); gateAll(); };
    ["rep_by", "sm_sig", "ddm_sig", "pa_sig", "coo_sig"].forEach(sigShow);
    box.addEventListener("click", async e => {
      const d = e.target.closest("[data-sigdel]"); if (d) { e.preventDefault(); if (SG.includes(d.dataset.sigdel) && gate(d.dataset.sigdel)) { toast("🔒 " + gate(d.dataset.sigdel)); return; } box.querySelector(`[data-ps="${d.dataset.sigdel}_img"]`).value = ""; const fo = box.querySelector(`[data-ps="${d.dataset.sigdel}_for"]`); if (fo) fo.value = ""; sigShow(d.dataset.sigdel); return; }
      const pk = e.target.closest("[data-sigpick]");
      const b = pk || e.target.closest("[data-sigfor]"); if (!b) return; e.preventDefault(); const k = pk ? pk.dataset.k : b.dataset.sigfor; if (gate(k)) { toast("🔒 " + gate(k)); return; }
      box.querySelectorAll(".sig-pick").forEach(x => x.remove());
      if (!SIG.loaded) await sigLoad();
      if (!SIG.list.length) { toast("ยังไม่มีลายเซ็น · ตั้งได้ที่ปุ่มรูปโปรไฟล์มุมขวาบน (ของฉัน) → ลายเซ็นของฉัน"); return; }
      // มีหลายแบบ → ให้เลือกก่อน
      if (!pk && SIG.list.length > 1) { const row = b.closest(".ps-sigrow");
        row.insertAdjacentHTML("afterend", `<div class="sig-pick"><span>เลือกลายเซ็น</span>${SIG.list.map((x, i) => `<button type="button" data-sigpick="${i}" data-k="${k}" title="แบบ ${i + 1}"><img src="${x.url}" alt="แบบ ${i + 1}"></button>`).join("")}</div>`); return; }
      const png = SIG.list[pk ? +pk.dataset.sigpick : 0].url;
      b.disabled = true;
      try { const r = await jpost("/api/retort/sign", { png });
        box.querySelector(`[data-ps="${k}_img"]`).value = r.file;
        const fo = box.querySelector(`[data-ps="${k}_for"]`); if (fo) fo.value = k === "ddm_sig" && !pdNoFor() ? "1" : "";  // QC DDM/DM: เซ็นแทน → "for" (ยกเว้น Piyawat R.)
        const nm = box.querySelector(`[data-ps="${k}"]`); if (nm) nm.value = MY.p.fullname || nm.value.trim() || S.user || "";  // ลายเซ็นของฉัน → ชื่อจริงของฉัน
        if (!MY.p.fullname) toast("ยังไม่ได้ตั้งชื่อ-นามสกุลจริง · ตั้งได้ที่ ของฉัน → ลายเซ็นของฉัน");
        const dt = box.querySelector(`[data-ps="${k.replace(/_sig$/, "_date")}"]`); if (dt && k !== "rep_by" && !dt.value) dt.value = todayISO();
        sigShow(k); toast("แนบลายเซ็นแล้ว · กด บันทึก Data Sheet เพื่อยืนยัน"); }
      catch (err) { toast("แนบลายเซ็นไม่สำเร็จ: " + err.message); }
      b.disabled = false; });
    const read = () => { const o = {}; box.querySelectorAll("[data-ps]").forEach(e => o[e.dataset.ps] = e.value.trim()); o.photos = ph.join(","); o.photo_rep = slot.photo_rep.join(","); o.photo_graph = slot.photo_graph.join(","); return o; };
    // พิมพ์: มีหลายหม้อ → เลือกว่าจะพิมพ์ของหม้อไหน (หรือทุกหม้อรวมใบเดียว)
    box.querySelector("#psPrint").onclick = e => { e.stopPropagation(); const o = read(), tags = pdTagsOf(String(o.rno || "").split(",").map(b => ({ b })));
      const old = box.querySelector(".ps-prpick"); if (old) { old.remove(); return; }
      if (tags.length < 2) { printPDSheet(o); return; }
      const pk = document.createElement("div"); pk.className = "ps-prpick";
      pk.innerHTML = `<b>พิมพ์ของหม้อไหน?</b><button type="button" class="ghost sm" data-prtag="*">ทุกหม้อ <small>(${tags.length} หม้อ รวมใบเดียว)</small></button>${tags.map(t => `<button type="button" class="ghost sm" data-prtag="${esc(t)}">${esc(t)}</button>`).join("")}`;
      pk.onclick = ev => { const b = ev.target.closest("[data-prtag]"); if (!b) return; pk.remove(); printPDSheet(b.dataset.prtag === "*" ? o : pdForTag(o, b.dataset.prtag, tags)); };
      box.querySelector(".ps-foot").appendChild(pk);
      setTimeout(() => document.addEventListener("click", function off(ev) { if (!pk.contains(ev.target)) { pk.remove(); document.removeEventListener("click", off); } }), 0); };
    const save = async (btn, quiet) => {
      const o = read(); if (!o.no) { toast("กรุณากรอก Deviation Number"); box.querySelector('[data-ps="no"]').focus(); return false; }
      if (up || Object.values(busy).some(B => Object.values(B).some(n => n > 0))) { toast("รออัปโหลดรูปให้เสร็จก่อน"); return false; }
      const miss = SLOTS.filter(([k]) => !o[k]).map(([, l]) => l);
      if (!quiet && miss.length && !confirm(`ยังไม่ได้แนบ ${miss.join(" และ ")}\nเมื่อออก Process Deviation ควรแนบรูปรายงานและรูปกราฟ · บันทึกไปก่อนไหม?`)) { box.querySelector("#psSlots").scrollIntoView({ block: "nearest" }); return false; }
      btn.disabled = true; let ok = true;
      const df = pdDefaults(g), au = {}; for (const k in df) if (df[k] !== "" && o[k] === df[k]) au[k] = pdHash(df[k]);  // ช่องที่ยังเป็นค่าจาก IR
      const sheet = Object.assign({}, o, { _at: String(Date.now()), _by: S.user || "", _auto: JSON.stringify(au) });
      for (const y of g) {
        const z = JSON.parse(JSON.stringify(y)); z.values = Object.assign({}, z.values, { ir_pd: "Y", ir_pdno: o.no.slice(0, 200), ir_pddate: o.dev, ir_pdrep: o.photo_rep || "", ir_pdgraph: o.photo_graph || "" });
        if (!z.values.ir_pdrep) delete z.values.ir_pdrep; if (!z.values.ir_pdgraph) delete z.values.ir_pdgraph;
        z.values.ir_pddet = JSON.stringify({ rtype: o.rtype || "", step: o.step || "", p: PD_PARAMS.map((_, k) => [o["p" + k + "o"] || "", o["p" + k + "a"] || ""]) }, (kk, vv) => typeof vv === "string" ? vv.slice(0, 60) : vv);
        z.pdSheet = sheet;  // ทุกรายการในกลุ่มได้ Data Sheet เดียวกัน
        ok = (await saveItem(z)) && ok;
      }
      btn.disabled = false; return ok;
    };
    box.querySelector("#psSave").onclick = async e => { if (!(await save(e.currentTarget))) return; closeModal(); toast("บันทึก Process Deviation Data Sheet แล้ว"); if (S.view === "pd") viewPD(); };
    const snap = JSON.stringify(read());
    box.querySelectorAll("[data-psgo]").forEach(b => b.onclick = async () => {
      const id = ord[oi + +b.dataset.psgo]; if (!id || !S.items[id]) return;
      if (JSON.stringify(read()) !== snap) {  // มีการแก้ → บันทึกให้ก่อนไปฉบับถัดไป
        if (!(await save(b, true))) { if (!confirm("บันทึกฉบับนี้ไม่สำเร็จ · ไปฉบับถัดไปโดยไม่บันทึกไหม?")) return; }
        else toast("บันทึกแล้ว"); }
      closeModal(); if (S.view === "pd") viewPD(); openPDSheet(groupOf(S.items[id])); });
  }, "wide");
}
/* Data Sheet เฉพาะหม้อเดียว: Retort no. = หม้อนั้น · บรรทัด "หม้ออื่น: ..." ตัดออก (บรรทัดของหม้อนี้ตัดคำนำหน้าออก) · รูปของหม้ออื่นไม่พิมพ์ */
function pdForTag(o, tag, tags) {
  const r = Object.assign({}, o, { rno: tag });
  const keep = t => String(t || "").split("\n").flatMap(l => { const m = /^\s*([^:]+?)\s*:\s*(.*)$/.exec(l);
    return m && tags.includes(m[1]) ? (m[1] === tag ? [m[2]] : []) : [l]; }).join("\n");
  r.cause = keep(o.cause); r.action = keep(o.action);
  const ph = v => phList(v).filter(e => { const g = phParse(e).tag; return !g || g === tag || !tags.includes(g); }).join(",");
  r.photo_rep = ph(o.photo_rep); r.photo_graph = ph(o.photo_graph);
  return r;
}
function printPDSheet(o) {
  const v = k => esc(o[k] || ""), d = k => esc(o[k] ? dmy(o[k]) : ""), ml = k => esc(o[k] || "").replace(/\n/g, "<br>");
  const brk = t => !t ? "" : /^\s*[\[(]/.test(t) ? esc(t) : `[ ${esc(t)} ]`;
  const sg = k => o[k + "_img"] ? `<span class="sgw"><span class="sgb"><img class="sg" src="/api/retort/sign/${encodeURIComponent(o[k + "_img"])}" alt="">${o[k + "_for"] ? `<i class="sgf">(for)</i>` : ""}</span><span class="sgn">${brk(o[k])}</span></span>` : v(k);
  // ช่องข้อความหลายบรรทัด = ตารางจริง (เส้นขอบข้างพิมพ์ติดเหมือนตารางด้านบน · เดิมเป็น div เส้นข้างหายในบางเครื่องพิมพ์)
  const lines = (k, n) => `<table class="lt"><tr><td class="lm">${ml(k)}</td></tr>${Array.from({ length: Math.max(0, n - Math.ceil((o[k] || "").length / 95) - (o[k] || "").split("\n").length + 1) }, () => '<tr><td class="ld"></td></tr>').join("")}</table>`;
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Process Deviation ${v("no")}</title><style>
    @font-face{font-family:'THSN';src:url(/fonts/THSarabunNew.woff) format('woff');font-weight:400}@font-face{font-family:'THSN';src:url(/fonts/THSarabunNew-Bold.woff) format('woff');font-weight:700}@page{size:A4;margin:0}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}html,body{margin:0}body{font:10pt "THSN","TH Sarabun New","TH SarabunPSK",sans-serif;line-height:1.4;color:#000;padding:0 1px}.fit1{width:100%;transform-origin:top left}
    .fn{text-align:right;font-weight:bold;font-size:10pt}.co{text-align:center;font-weight:bold;font-size:13pt;margin:4px 0 8px}
    table{width:100%;border-collapse:collapse;table-layout:fixed}td,th{border:1px solid #000;padding:1px 4px;height:5.6mm;vertical-align:middle;word-break:break-word}
    .bd{background:#d9d9d9;text-align:center;font-weight:bold;border:1px solid #000;padding:2px;margin-top:-1px}.b{font-weight:bold}.c{text-align:center}
    .sec{margin-top:-1px}.ml{padding:2px 4px;min-height:5mm;border-bottom:1px dotted #000;line-height:1.5}.dl{border-bottom:1px dotted #000;height:5.4mm}.fit1>.ml,.fit1>.dl{border-left:1px solid #000;border-right:1px solid #000}.fit1 .bd+.ml,.fit1 .dl+.bd,.fit1 .ml+.bd{margin-top:0}.fit1 .dl:has(+.bd),.fit1 .dl:has(+table),.fit1 .ml:has(+.bd),.fit1 .ml:has(+table){border-bottom-style:solid}.fit1 .bd{border-top:1px solid #000}
    .nw{white-space:nowrap;letter-spacing:-.1px}.tbl2 td{height:5.8mm}.sgn{white-space:nowrap}.sgw{display:flex;flex-wrap:wrap;align-items:center;column-gap:2mm;row-gap:0;line-height:1.1}.sgw .sgn{font-size:9pt}.sgb{position:relative;display:inline-block}.sgb .sgf{position:absolute;left:54%;bottom:2%;font-family:"Ink Free","Segoe Print","Bradley Hand","Comic Sans MS",cursive;font-style:normal;font-weight:400;font-size:7.5pt;color:#1e2638;line-height:1;white-space:nowrap}img.sg{height:8mm;max-width:30mm;object-fit:contain;vertical-align:middle;margin-right:4px}.g{background:#d9d9d9}.th{font-size:9.5pt}.rb{display:grid;grid-template-columns:66% 34%;border:1px solid #000;border-top:0}.rb span{padding:2px 4px;min-height:5.4mm}.rb span+span{border-left:1px solid #000}
    td.pa{padding:0;vertical-align:top}td.pa .ml0{padding:2px 4px;line-height:1.5;border-bottom:1px dotted #000;min-height:5mm}td.pa .dl:last-child{border-bottom:0}
    .dc{width:72%;margin:8mm auto 0;font-weight:bold;font-size:9.5pt;border:1.5px solid #000}.dc td{height:6mm;white-space:nowrap}.pg{page-break-before:always}.ph{display:grid;grid-template-columns:1fr 1fr;gap:4mm;margin-top:4mm}
    .ph figure{margin:0;break-inside:avoid;border:1px solid #000;padding:2mm;text-align:center}.ph img{max-width:100%;max-height:100mm;object-fit:contain}.ph figcaption{font-size:9.5pt;margin-top:1mm}table.lt{margin-top:-1px}table.lt td{border:1px solid #000;border-top:0;border-bottom:1px dotted #000;height:5.4mm;padding:1px 4px}table.lt td.lm{line-height:1.5;height:5.6mm}table.lt tr:last-child td,table.rbt td{border-bottom-style:solid}table.rbt td{height:5.8mm}table.pgt{table-layout:auto}table.pgt>*>tr>td{border:0;padding:0;height:auto}@media print{body{padding:0 10mm}.fit1{margin-top:10mm}table.pgt>thead td,table.pgt>tfoot td{height:10mm}}</style></head><body>
    <div class="fit1"><div class="fn">${PD_FORM_NO}</div><div class="co">${PD_CO}</div>
    <table><colgroup><col style="width:27%"><col style="width:15%"><col style="width:15%"><col style="width:17%"><col style="width:14%"><col style="width:12%"></colgroup><tr><td colspan="6" class="bd">${PD_TITLE}</td></tr>
      <tr><td class="b">Deviation Number</td><td colspan="5">${v("no")}</td></tr>
      <tr><td class="b">Production Date</td><td colspan="5">${d("prod")}</td></tr>
      <tr><td class="b">Deviation Date</td><td colspan="5">${d("dev")}</td></tr>
      <tr><td class="b">Plant</td><td colspan="2">${v("plant")}</td><td class="b c">Shift</td><td colspan="2">${v("shift")}</td></tr>
      <tr><td class="b">Product Name</td><td colspan="2">${v("product")}</td><td class="b c">Code</td><td colspan="2">${v("code")}</td></tr>
      <tr><td class="b">Packaging size</td><td colspan="2">${v("pack")}</td><td class="b c">Quntity</td><td>${v("qty")}</td><td class="b c">${v("unit") || "Units"}</td></tr>
      <tr><td class="b nw">Formulation document# No.</td><td colspan="5">${v("ref")}</td></tr>
      <tr><td colspan="6" class="bd">DETAIL OF DEVIATION</td></tr>
      <tr><td class="b">Retort type</td><td colspan="2">${v("rtype")}</td><td class="b c nw">Retort no./Batch</td><td colspan="2">${v("rno")}</td></tr>
      <tr><td class="b">Deviation step</td><td colspan="5">${v("step")}</td></tr>
      <tr><td colspan="2" class="b c">Process Parameters</td><td colspan="2" class="b c">Official (ค่าที่กำหนด)</td><td colspan="2" class="b c">Actual (ค่าจริง)</td></tr>
      ${PD_PARAMS.map((p, i) => `<tr><td colspan="2">${esc(p)}</td><td colspan="2" class="c">${v("p" + i + "o")}</td><td colspan="2" class="c">${v("p" + i + "a")}</td></tr>`).join("")}</table>
    <div class="bd">DETAIL OF DEVIATION WITH EXACT CAUSE(S). WHY OFFICIAL PROCESS WAS NOT FOLLOWED?<br><span class="th">(รายละเอียดของความเบี่ยงเบนพร้อมระบุสาเหตุที่แน่ชัด เหตุใดจึงไม่มีการปฏิบัติตามกระบวนการที่เป็นทางการ?)</span></div>${lines("cause", 2)}
    <table class="lt rbt"><tr><td style="width:66%"></td><td>Reported by: ${sg("rep_by")}</td></tr></table>
    <div class="bd sec">ACTION TAKEN (การดำเนินการที่ได้ทำไปแล้ว) ( QC/PD Section manager)</div>${lines("action", 2)}
    <div class="bd sec">QC DEPUTY DEPARTMENT MANAGER / QC DEPARTMENT MANAGER COMMENTS</div>${lines("ddm_cmt", 2)}
    <table class="tbl2 sec"><tr><td class="b g nw" style="width:37%">Section Manager/ Sr. Section Manager</td><td style="width:30%">${sg("sm_sig")}</td><td class="b c g" style="width:8%">Date</td><td>${d("sm_date")}</td></tr>
      <tr><td class="b g">QC DDM/DM .signature</td><td>${sg("ddm_sig")}</td><td class="b c g">Date</td><td>${d("ddm_date")}</td></tr>
      <tr><td class="b c" style="height:22mm">Process Authority Disposition</td><td colspan="3" class="pa"><div class="ml0">${ml("pa_disp")}</div>${Array.from({ length: Math.max(0, 4 - (o.pa_disp || "").split("\n").length) }, () => '<div class="dl"></div>').join("")}</td></tr>
      <tr><td class="b g">Process authority signature</td><td>${sg("pa_sig")}</td><td class="b c g">Date</td><td>${d("pa_date")}</td></tr>
      <tr><td class="b g" style="font-size:9pt">COO./Sr. QA Department Manager signature</td><td>${sg("coo_sig")}</td><td class="b c g">Date</td><td>${d("coo_date")}</td></tr></table>
</div>
    ${(() => { const tags = pdTagsOf(String(o.rno || "").split(",").map(b => ({ b })));
      const lab = (v, t) => { const L = phOrdered(v, tags.concat(phList(v).map(e => phParse(e).tag).filter(x => x && !tags.includes(x)))); const cnt = {}, tot = {}; L.forEach(([, g]) => tot[g] = (tot[g] || 0) + 1);
        return L.map(([f, g]) => { cnt[g] = (cnt[g] || 0) + 1; return [f, `${t}${g ? " · " + g : ""}${tot[g] > 1 ? ` (${cnt[g]}/${tot[g]})` : ""}`]; }); };
      const P = [...lab(o.photo_rep, "รูปรายงาน"), ...lab(o.photo_graph, "รูปกราฟ"), ...phList(o.photos).map(f => [f, ""])]; return P.length ? `<table class="pg pgt"><thead><tr><td></td></tr></thead><tfoot><tr><td></td></tr></tfoot><tbody><tr><td><div class="fn">${PD_FORM_NO}</div><div class="bd">ภาพประกอบ / Attached photos · ${v("no")}</div>
      <div class="ph">${P.map(([fn, l], i) => `<figure><img src="${photoUrl(fn)}" alt=""><figcaption>รูปที่ ${i + 1}${l ? ` · ${l}` : ""}</figcaption></figure>`).join("")}</div></td></tr></tbody></table>` : ""; })()}
    <script>onload=()=>setTimeout(()=>print(),300)<\/script></body></html>`;
  printHTML(html);
}
// ออก Process Deviation ใหม่: เลือก IR ที่ยังไม่ออก PD → กรอก Data Sheet
function openPDNew() {
  const from = addDays(todayISO(), -89);
  const G = reportGroups(sortItems(Object.values(S.items).filter(x => kindOf(x) === "ir" && !isPD(x) && (x.date || "") >= from), "new"));
  const rowH = g => { const x = g[0], v = x.values || {}; return `<button class="pdn-r" data-pdpick="${esc(x.id)}"><b>${v.ir_irno ? esc(v.ir_irno) + " · " : ""}${esc(g.map(y => catById(y.category)?.name || "").filter(Boolean).join(" · "))}</b>
    <small>${esc([`${x.plant || ""} ${x.retort || ""}`.trim(), `${dmy(x.date)} ${x.time || ""} กะ ${x.shift || ""}`, x.by].filter(Boolean).join(" · "))}</small></button>`; };
  modal(`<h2>ออก Process Deviation</h2>
    <p class="sub" style="margin:0 0 10px">เลือก IR ที่ต้องการออก Process Deviation (IR ใน 90 วันล่าสุดที่ยังไม่ได้ออก) แล้วกรอก Data Sheet</p>
    <div class="addbar listsearch" style="margin:0 0 10px"><span class="gic">${I("search")}</span><input id="pdnQ" placeholder="ค้นหา IR / หม้อ / ปัญหา" autocomplete="off"></div>
    <div class="pdn-l" id="pdnL">${G.length ? G.map(rowH).join("") : `<p class="sub">ไม่มี IR ที่ยังไม่ได้ออก Process Deviation ใน 90 วันล่าสุด</p>`}</div>`, box => {
    box.querySelector("#pdnQ").oninput = e => { const q = e.target.value.trim().toLowerCase(); box.querySelector("#pdnL").innerHTML = G.filter(g => !q || g.some(x => itemText(x).includes(q))).map(rowH).join("") || `<p class="sub">ไม่พบ</p>`; };
    box.querySelector("#pdnL").onclick = e => { const b = e.target.closest("[data-pdpick]"); if (!b) return; const x = S.items[b.dataset.pdpick]; if (x) openPDSheet(groupOf(x)); };
  });
}
