/* ---------- IR (Incident Report) · ช่องตามแบบฟอร์ม Excel "IR Retort" คอลัมน์ D–AM · คัดลอกไปวางใน Excel / LINE ได้ ---------- */
const IR_COLS = [  // [key, ชื่อในแบบฟอร์ม, คอลัมน์ Excel]
  ["nrft", "NRFT?", "D"], ["doc", "รหัสเอกสาร", "E"], ["market", "ตลาด", "F"], ["irNo", "หมายเลข IR", "G"], ["plant", "โรง", "H"],
  ["prodDate", "วันผลิต", "I"], ["prodShift", "กะผลิต", "J"], ["repDate", "วันรายงาน", "K"], ["repShift", "กะรายงาน", "L"], ["checkpoint", "จุดตรวจสอบ", "M"],
  ["productCode", "โค๊ตผลิตภัณฑ์", "N"], ["shotCode", "Shot Code", "O"], ["qtyHold", "จำนวนกันของ", "P"], ["qtyNrft", "จำนวน (NRFT)", "Q"], ["line", "ไลน์", "R"],
  ["problem", "ปัญหา", "S"], ["detail", "รายละเอียดของปัญหา", "T"], ["cause", "สาเหตุของปัญหา", "U"], ["inkNo", "หมายเลขเครื่อง INK", "V"], ["fix", "วิธีการแก้ไขปัญหา", "W"],
  ["decision", "การตัดสินใจดำเนินการ", "X"], ["bsk", "หมายเลข BSK", "Y"], ["by", "ผู้บันทึก", "Z"], ["approver", "ผู้อนุมัติ", "AA"], ["result", "ผลการแก้ไข/ติดตาม/ตรวจสอบ", "AB"],
  ["status", "Status", "AC"], ["closeDate", "วันปิด IR", "AD"], ["decision2", "การตัดสินใจดำเนินการ2", "AE"], ["otr", "ยอด OTR สโตร์", "AF"], ["ots", "ยอด OTS สโตร์", "AG"],
  ["ncpNo", "NCP No.", "AH"], ["remark", "หมายเหตุ", "AI"], ["by3", "ผู้บันทึก3", "AJ"], ["approvedBy", "อนุมัติโดย", "AK"], ["ncpLevel", "NCP LEVEL", "AL"], ["trim", "TRIM", "AM"]];
const IR_LABEL = Object.fromEntries(IR_COLS.map(c => [c[0], c[1]]));
const IR = { items: [], loaded: false, codes: null, d: null, q: "", open2: false };
// ประเภทไลน์: Cup · Can · Pouch · Freeze Dry · ช่อง "ไลน์" (คอลัมน์ R) = ประเภท + ไลน์ย่อย เช่น "Can Z"
const IR_LINES = ["Cup", "Can", "Pouch", "Freeze Dry"];
const irLtLab = t => t === "Freeze Dry" ? "FD" : t;  // ป้ายบนปุ่ม: Freeze Dry ย่อเป็น FD
const irLtCls = t => t ? "t-" + t.toLowerCase().replace(/\s+/g, "-") : "";
// รายชื่อไลน์ทั้งหมด (จากตารางไลน์ของโรงงาน) · ไลน์ใหม่ที่หน้างานพิมพ์เองใน IR จะขึ้นเป็นตัวเลือกให้ครั้งหน้าอัตโนมัติ
const IR_LINE_MASTER = {
  Cup: Array.from({ length: 14 }, (_, i) => "Cup" + (i + 1)),
  Can: ["B", "C", "D", "E", "F", "H", "J", "K", "P", "R", "T", "U", "Y", "Z"].map(x => "Can " + x),
  Pouch: ["Pouch PF1", "Pouch PF2", "Pouch VS", "Pouch Sachet", "Pouch Spout 1", "Pouch Spout 2", "Pouch Spout 3", "Big Spout", "Pouch Jerky",
    "Auto A", "Auto B", "Auto C", "Auto D", "Auto E", "Auto F", "Auto B+C", "Auto C+D"],
  "Freeze Dry": ["FD"] };
const irNormLine = v => String(v || "").replace(/\s+/g, " ").trim().replace(/^cup\s+(\d+)$/i, "Cup$1");
const irLineType = v => { const n = irNormLine(v).toLowerCase(); if (!n) return "";
  for (const t of IR_LINES) if (IR_LINE_MASTER[t].some(x => x.toLowerCase() === n)) return t;
  const w = n.split(" ")[0]; return IR_LINES.find(t => n.startsWith(t.toLowerCase()) || t.toLowerCase() === w) || ""; };
const irLT = x => x.lineType || irLineType(x.line);  // ประเภทไลน์ของ IR (เก็บไว้ หรือเดาจากชื่อไลน์)
const irLinesOf = t => [...new Set([...(IR_LINE_MASTER[t] || []), ...IR.items.filter(x => irLT(x) === t && x.line).map(x => irNormLine(x.line))])];
function irLineField(d) {
  const t = d.lineType || irLineType(d.line), L = t ? irLinesOf(t) : [], cur = irNormLine(d.line), other = IR.lineNew || (cur && !L.includes(cur));
  return `<div class="irline"><div class="seg">${IR_LINES.map(x => `<button type="button" data-irlt="${x}" class="${t === x ? "on" : ""}">${irLtLab(x)}</button>`).join("")}</div>
    <select id="irLineSel" ${t ? "" : "disabled"}><option value="">${t ? "— เลือกไลน์ —" : "เลือกประเภทก่อน"}</option>${L.map(x => `<option ${x === cur && !other ? "selected" : ""}>${esc(x)}</option>`).join("")}<option value="__new" ${other && t ? "selected" : ""}>＋ ไลน์อื่น (พิมพ์เอง)</option></select></div>
    ${t && other ? `<input id="irLineNew" value="${esc(cur)}" placeholder="พิมพ์ชื่อไลน์ เช่น ${t === "Can" ? "Can Z" : t === "Cup" ? "Cup15" : t + " 1"}" autocomplete="off" style="margin-top:8px"><small class="hint">ไลน์ใหม่จะขึ้นเป็นตัวเลือกให้ครั้งหน้าอัตโนมัติ</small>` : ""}`;
}
const irNew = () => { const t = nowHM(), sh = shiftOf(t), last = lsGet("rt_irlast", {}) || {};
  return { id: "ir" + Math.random().toString(36).slice(2, 12), nrft: "N", doc: "", market: "", irNo: "", plant: last.plant || (lsGet("rt_last", {}) || {}).plant || "PF1",
    prodDate: todayISO(), prodShift: sh, repDate: todayISO(), repShift: sh, checkpoint: last.checkpoint || "Retort", productCode: "", shotCode: "", qtyHold: "", qtyNrft: "",
    line: "", lineType: "", problem: "", detail: "", cause: "", inkNo: "", fix: "", decision: "", bsk: "", by: S.user, approver: last.approver || "", result: "", status: "Open", closeDate: "",
    decision2: "", otr: "", ots: "", ncpNo: "", remark: "", by3: "", approvedBy: "", ncpLevel: "", trim: "" }; };
async function irLoad() {
  try { IR.items = (await api("/api/retort/ir")).items || []; } catch (e) { if (e.status === 401) showLock(true); else toast("โหลด IR ไม่สำเร็จ: " + e.message); IR.items = []; }
  IR.loaded = true;
  if (!IR.codes) { try { IR.codes = await api("/api/retort/ir/codes"); } catch { try { IR.codes = await (await fetch("/ir_codes.json")).json(); } catch { IR.codes = {}; } } }
}
const irDMY = s => { if (!s) return ""; const [y, m, d] = s.split("-"); return `${d}/${m}/${y}`; };  // วว/ดด/ปปปป (ค.ศ.) ให้ Excel อ่านเป็นวันที่
// แถวสำหรับวางใน Excel (เริ่มที่คอลัมน์ D) · ช่องที่มีขึ้นบรรทัด/แท็บ ใส่ "…" ให้อยู่ในช่องเดียว
// แบบฟอร์มไฟล์ IR: PF1 = D–AM · PF2 (ชีท IR Retort) มีคอลัมน์ว่างเพิ่ม 2 ช่อง: T (หลัง ปัญหา) และ AF (หลัง วันปิด IR) → D–AO
// แบบฟอร์มตามชีทที่จะวาง: แต่ละชีทในไฟล์ IR มีคอลัมน์ว่างไม่เหมือนกัน
const IR_LAYOUTS = {
  // PF2 (หัวตารางล่าสุด): … จำนวน (NRFT) · ปัญหา · Column2 (ว่าง) · ไลน์ · รายละเอียดของปัญหา … วันปิด IR · Column1 (ว่าง) · การตัดสินใจดำเนินการ2 …
  PF2: { gaps: ["problem", "closeDate"], end: "AO", name: "ไฟล์ PF2", note: "R ปัญหา · S ว่าง (Column2) · T ไลน์ · AF ว่าง (Column1) · D–AO",
    order: ["nrft", "doc", "market", "irNo", "plant", "prodDate", "prodShift", "repDate", "repShift", "checkpoint", "productCode", "shotCode", "qtyHold", "qtyNrft", "problem", "line"] },
  PF1: { gaps: [], end: "AM", name: "ไฟล์ PF1", note: "R ไลน์ · S ปัญหา · ไม่มีคอลัมน์ว่าง · D–AM" } };
// ลำดับคอลัมน์ของแต่ละไฟล์ (PF2 สลับ ไลน์ ไปไว้หลัง ปัญหา + คอลัมน์ว่าง) · ช่องที่ไม่ได้ระบุใน order เรียงต่อตามแบบฟอร์มเดิม
const irColsOf = lay => { const o = (IR_LAYOUTS[lay] || {}).order; if (!o) return IR_COLS;
  const head = o.map(k => IR_COLS.find(c => c[0] === k)).filter(Boolean); return head.concat(IR_COLS.filter(c => !o.includes(c[0]))); };
const irLay = (lay, x) => IR_LAYOUTS[lay] ? lay : (x && x.plant === "PF2" ? "PF2" : "PF1");
// เรียงช่องตามแบบฟอร์ม (ทุกช่อง = ใส่คอลัมน์ว่างตามแบบฟอร์มของไฟล์ · เลือกช่องเอง = เรียงต่อกันไม่เว้น)
function irCells(keys, lay, fn) {
  const C = irColsOf(lay), out = []; (keys ? C.filter(c => keys.includes(c[0])) : C).forEach(c => { out.push(fn(c)); if (!keys && IR_LAYOUTS[lay].gaps.includes(c[0])) out.push(""); });
  return out;
}
function irRow(x, keys, lay) {
  return irCells(keys, irLay(lay, x), ([k]) => { let v = String(x[k] ?? "");  // วันที่ส่งแบบ ปปปป-ดด-วว: Excel อ่านเป็นวันที่ได้ทุกเครื่อง
    return /[\t\n"]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; }).join("\t");
}
function irText(x, keys) {
  const L = IR_COLS.filter(([k]) => (!keys || keys.includes(k)) && String(x[k] ?? "").trim()).map(([k, l]) => `${l}: ${/Date$/.test(k) ? irDMY(x[k]) : x[k]}`);
  return `IR Retort${x.irNo ? " " + x.irNo : ""}\n` + L.join("\n");
}
async function irCopy(txt, what) {
  let ok = false;
  try { if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(txt); ok = true; } } catch {}
  if (!ok) { const ta = document.createElement("textarea"); ta.value = txt; ta.style.cssText = "position:fixed;left:-9999px;top:0"; document.body.appendChild(ta); ta.select();
    try { ok = document.execCommand("copy"); } catch {} ta.remove(); }
  if (ok) toast(`คัดลอก${what}แล้ว · ไปวางได้เลย`); else modal(`<h2>คัดลอกข้อความ</h2><p class="sub">กดค้างที่ข้อความ แล้วเลือกคัดลอก</p><textarea rows="10" style="width:100%">${esc(txt)}</textarea><button class="blk" data-close style="margin-top:10px">ปิด</button>`);
}
// สถานะรหัส: มีในระบบ / รหัสใหม่ (กรอกเอง แล้วระบบจำไว้ตอนบันทึก)
// โค๊ตผลิตภัณฑ์ของ รหัสเอกสาร + ตลาด (บางคู่มีหลายโค๊ต → ให้เลือก)
const irCodesFor = (doc, mk) => { const v = ((IR.codes || {})[String(doc || "").trim().toUpperCase()] || {})[String(mk || "").trim().toUpperCase()]; return v ? (Array.isArray(v) ? v : [v]) : []; };
function irCodeHint(d) {
  const doc = String(d.doc || "").trim().toUpperCase(), mk = String(d.market || "").trim().toUpperCase(), m = (IR.codes || {})[doc], pc = String(d.productCode || "").toUpperCase();
  if (!doc) return "";
  if (!m) return `<span class="new">${I("plus")}รหัส <b>${esc(doc)}</b> ยังไม่มีในระบบ · กรอกตลาดและโค๊ตผลิตภัณฑ์เอง แล้วกดบันทึก ระบบจะจำไว้ให้ครั้งหน้า</span>`;
  if (!mk) return "";
  const L = irCodesFor(doc, mk);
  if (!L.length) return `<span class="new">${I("plus")}ตลาด <b>${esc(mk)}</b> ของรหัส ${esc(doc)} ยังไม่มีในระบบ · กรอกโค๊ตผลิตภัณฑ์เอง แล้วระบบจะจำไว้ให้</span>`;
  if (L.length > 1) return `<div class="irpickc"><small>${I("info")}${esc(doc)} ตลาด ${esc(mk)} มี ${L.length} โค๊ต · แตะเลือก${L.includes(pc) ? "" : " (ยังไม่ได้เลือก)"}</small>
    <div>${L.map(c => `<button type="button" class="chip ${c === pc ? "on" : ""}" data-pcpick="${esc(c)}">${esc(c)}</button>`).join("")}</div></div>`;
  if (L[0] === pc) return `<span class="ok">${I("check")}มีในระบบ · เติมโค๊ตผลิตภัณฑ์ให้แล้ว</span>`;
  if (pc) return `<span class="new">${I("plus")}โค๊ตนี้ต่างจากในระบบ (${esc(L[0])}) · บันทึกแล้วระบบจะเพิ่มเป็นอีกตัวเลือก</span>`;
  return "";
}
const irMarkets = doc => Object.keys((IR.codes || {})[String(doc || "").trim().toUpperCase()] || {});
function irFill(d) {  // รหัสเอกสาร + ตลาด → โค๊ตผลิตภัณฑ์ (SAP) · หลายโค๊ต = รอให้เลือก
  const m = (IR.codes || {})[String(d.doc || "").trim().toUpperCase()]; if (!m) return false;
  if (!d.market || !m[d.market]) { const ks = Object.keys(m); if (ks.length === 1) d.market = ks[0]; }
  const L = irCodesFor(d.doc, d.market); if (!L.length) return false;
  if (L.length === 1) d.productCode = L[0]; else if (!L.includes(String(d.productCode || "").toUpperCase())) d.productCode = "";
  return true;
}
const irAddCode = (doc, mk, code) => { IR.codes = IR.codes || {}; const m = IR.codes[doc] = IR.codes[doc] || {}, L = irCodesFor(doc, mk); if (!L.includes(code)) m[mk] = L.length ? [...L, code] : code; };
async function viewIR() {
  const m = $("#main"); m.classList.remove("split");
  if (!IR.loaded) { m.innerHTML = `<div class="card"><p class="sub">กำลังโหลด…</p></div>`; await irLoad(); if (S.view !== "irlist" || !IRL.form) return; }
  if (!IR.d) IR.d = irNew();
  const d = IR.d, editing = IR.items.some(x => x.id === d.id), mk = irMarkets(d.doc);
  const fld = (k, attrs = "", wide = "") => `<label class="f ${wide}"><span class="lab">${esc(IR_LABEL[k])}</span><input data-ir="${k}" value="${esc(d[k] ?? "")}" ${attrs} autocomplete="off"></label>`;
  const ta = (k, rows = 2) => `<label class="f full"><span class="lab">${esc(IR_LABEL[k])}</span><textarea data-ir="${k}" rows="${rows}">${esc(d[k] ?? "")}</textarea></label>`;
  const seg = (k, opts) => `<div class="f"><span class="lab">${esc(IR_LABEL[k])}</span><div class="seg">${opts.map(o => `<button type="button" data-irk="${k}" data-v="${o}" class="${d[k] === o ? "on" : ""}">${o}</button>`).join("")}</div></div>`;
  const past = k => [...new Set(IR.items.map(x => x[k]).filter(Boolean))].slice(0, 30);
  const dl = (id, L) => `<datalist id="${id}">${L.map(v => `<option value="${esc(v)}">`).join("")}</datalist>`;
  const q = IR.q.trim().toLowerCase(), L = IR.items.filter(x => !q || IR_COLS.some(([k]) => String(x[k] || "").toLowerCase().includes(q))).slice(0, 40);
  let h = `<div class="irf-head"><button class="ghost" id="irBack">${I("down")}รายการ IR</button><div><b>${editing ? `แก้ไข IR ${esc(d.irNo || "")}` : "ออก IR ใหม่"}</b><span>กรอกตามแบบฟอร์ม IR Retort (คอลัมน์ D–AM)</span></div></div>
  <div class="ir">
    <div class="card irc"><div class="irh"><span class="n">1</span><b>ข้อมูลผลิตภัณฑ์</b></div><div class="grid">
      ${seg("nrft", ["N", "Y"])}${seg("plant", ["PF1", "PF2"])}
      <label class="f"><span class="lab">รหัสเอกสาร</span><input data-ir="doc" value="${esc(d.doc)}" list="irDocs" placeholder="เช่น M022" autocapitalize="characters" autocomplete="off"></label>
      <label class="f"><span class="lab">ตลาด</span><input data-ir="market" value="${esc(d.market)}" list="irMk" placeholder="${mk.length ? "เลือก หรือพิมพ์ เช่น " + esc(mk.join(", ")) : "เช่น P, N, E"}" autocapitalize="characters" autocomplete="off"></label>
      <label class="f full"><span class="lab">โค๊ตผลิตภัณฑ์ <small class="sub">(เติมจากรหัสเอกสาร + ตลาด · แก้ได้)</small></span><input data-ir="productCode" value="${esc(d.productCode)}" autocapitalize="characters" autocomplete="off"></label>
      <div class="full irhint" id="irCodeHint">${irCodeHint(d)}</div>
      ${fld("shotCode")}${fld("irNo", 'placeholder="เช่น IR-PF1-001"')}
    </div></div>
    <div class="card irc"><div class="irh"><span class="n">2</span><b>วัน · กะ · จุดที่พบ</b></div><div class="grid">
      ${fld("prodDate", 'type="date"')}${seg("prodShift", ["DS", "NS"])}${fld("repDate", 'type="date"')}${seg("repShift", ["DS", "NS"])}
      ${fld("checkpoint", 'list="irCk"')}<div class="f full"><span class="lab">ไลน์ <small class="sub">(เลือกประเภท แล้วเลือกไลน์ · คอลัมน์ R)</small></span>${irLineField(d)}</div>
      ${fld("qtyHold", 'inputmode="decimal"')}${fld("qtyNrft", 'inputmode="decimal"')}
    </div></div>
    <div class="card irc"><div class="irh"><span class="n">3</span><b>ปัญหา และการแก้ไข</b></div><div class="grid">
      <label class="f full"><span class="lab">ปัญหา <span class="req">*</span></span><input data-ir="problem" value="${esc(d.problem)}" list="irProb" autocomplete="off"></label>
      ${ta("detail", 3)}${ta("cause")}${fld("inkNo")}${fld("bsk")}${ta("fix")}${fld("decision", 'list="irDec"', "full")}
      ${fld("by")}${fld("approver", 'list="irAppr"')}
    </div></div>
    <details class="card irc" ${IR.open2 || d.result || d.closeDate || d.ncpNo ? "open" : ""} id="irMore"><summary class="irh"><span class="n">4</span><b>ติดตาม / ปิด IR</b><small class="sub">กรอกภายหลังได้</small></summary><div class="grid" style="margin-top:10px">
      ${ta("result")}${seg("status", ["Open", "Close"])}${fld("closeDate", 'type="date"')}${fld("decision2", "", "full")}
      ${fld("otr", 'inputmode="decimal"')}${fld("ots", 'inputmode="decimal"')}${fld("ncpNo")}${fld("ncpLevel")}${fld("by3")}<div class="f"><span class="lab">อนุมัติโดย</span><div class="iraprv">${d.approvedAt ? `${I("check")} ${esc(d.approvedBy)} · ${esc(fmtTs(d.approvedAt))}` : "รออนุมัติ · อนุมัติได้ที่หน้า รายการ IR (หัวหน้า)"}</div></div>${fld("trim", "", "full")}${ta("remark")}
    </div></details>
    <div id="irErr"></div>
    <div class="ir-save"><button class="pri blk savebig" id="irSave">${I("check")}${editing ? "บันทึกการแก้ไข IR" : "บันทึก IR"}</button>
    </div>
  </div>
  ${dl("irDocs", Object.keys(IR.codes || {}))}${dl("irMk", mk.length ? mk : [...new Set(Object.values(IR.codes || {}).flatMap(o => Object.keys(o)))].slice(0, 30))}${dl("irCk", ["Retort", ...past("checkpoint")])}
  ${dl("irProb", [...S.config.categories.filter(c => c.active && !c.deleted).map(c => c.name), ...past("problem")])}${dl("irDec", past("decision"))}${dl("irAppr", past("approver"))}`;
  m.innerHTML = `<div class="irf">${h}</div>`;
  markAnim("ir");
  const redo = () => { const y = scrollY; viewIR(); scrollTo(0, y); };
  const more = $("#irMore"); if (more) more.ontoggle = () => { IR.open2 = more.open; };
  m.oninput = e => { const t = e.target;
    if (t.dataset.ir) { d[t.dataset.ir] = t.value; t.classList.remove("err");
      if (t.dataset.ir === "doc" || t.dataset.ir === "market") d[t.dataset.ir] = t.value.trim().toUpperCase();
      if (t.dataset.ir === "doc") { const ks = irMarkets(t.value); if (ks.length) { if (!ks.includes(d.market)) d.market = ks.length === 1 ? ks[0] : ""; irFill(d); const k = t.dataset.ir; redo(); setTimeout(() => { const i = m.querySelector(`[data-ir="${k}"]`); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 0); } }
      if (t.dataset.ir === "market" && irFill(d)) { const pc = m.querySelector('[data-ir="productCode"]'); if (pc) pc.value = d.productCode; }
      if (t.dataset.ir === "productCode") d.productCode = t.value.trim().toUpperCase();
      const hn = $("#irCodeHint"); if (hn && ["doc", "market", "productCode"].includes(t.dataset.ir)) hn.innerHTML = irCodeHint(d); } 
    else if (t.id === "irLineNew") { d.line = irNormLine(t.value); d.lineType = d.lineType || irLineType(d.line); }
    else if (t.id === "irQ") { IR.q = t.value; const y = scrollY; viewIR(); scrollTo(0, y); setTimeout(() => { const i = $("#irQ"); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 0); } };
  m.onchange = e => { const t = e.target;
    if (t.id === "irLineSel") { IR.lineNew = t.value === "__new"; if (!IR.lineNew) d.line = t.value; else d.line = "";
      const box = t.closest(".f"); box.innerHTML = box.querySelector(".lab").outerHTML + irLineField(d); const ni = $("#irLineNew"); if (ni) ni.focus(); return; }
    if (t.dataset.ir === "market") { d.market = t.value.trim().toUpperCase(); if (irFill(d)) redo(); } else if (t.dataset.ir === "plant") redo(); };
  m.onclick = async e => { const b = e.target.closest("button"); if (!b) return; const ds = b.dataset;
    if (b.id === "irBack" || b.id === "irCancel") { IRL.form = false; viewIRList(); window.scrollTo(0, 0); return; }
    if (b.id === "irExport") { irExportCsv(); return; }
    if (ds.pcpick) { d.productCode = ds.pcpick; const pc = m.querySelector('[data-ir="productCode"]'); if (pc) pc.value = d.productCode; $("#irCodeHint").innerHTML = irCodeHint(d); return; }
    if (ds.edit) { showItem(ds.edit); return; }
    if (ds.viewGo) { S.view = ds.viewGo; render(); window.scrollTo(0, 0); return; }
    if (ds.irlt) { if ((d.lineType || irLineType(d.line)) !== ds.irlt) { d.lineType = ds.irlt; if (irLineType(d.line) !== ds.irlt) d.line = ""; IR.lineNew = false; }
      const box = b.closest(".f"); box.innerHTML = box.querySelector(".lab").outerHTML + irLineField(d); const sel = $("#irLineSel"); if (sel && !d.line) sel.focus(); return; }
    if (ds.irk) { d[ds.irk] = ds.v; b.parentElement.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); if (ds.irk === "plant") redo(); return; }
    const pick = id => IR.items.find(x => x.id === id);
    if (ds.irrow) irCopy(irRow(pick(ds.irrow)), "แถว Excel");
    else if (ds.irtxt) irCopy(irText(pick(ds.irtxt)), "ข้อความ");
    else if (ds.iredit) { IR.d = JSON.parse(JSON.stringify(pick(ds.iredit))); viewIR(); window.scrollTo(0, 0); }
    else if (ds.irdel) { const x = pick(ds.irdel); confirmBox(`ลบ IR ${x.irNo || ""} "${x.problem || ""}"?`, async () => {
      try { await api(`/api/retort/ir/${encodeURIComponent(x.id)}`, { method: "DELETE" }); IR.items = IR.items.filter(y => y.id !== x.id); toast("ลบ IR แล้ว"); redo(); } catch (err) { toast(err.message); } }); }
    else if (b.id === "irSave") {
      const err = msg => { $("#irErr").innerHTML = `<div class="alert a-bad">${I("alert")}<div>${msg}</div></div>`; $("#irErr").scrollIntoView({ block: "center" }); };
      d.line = irNormLine(d.line); d.lineType = d.line ? (d.lineType || irLineType(d.line)) : "";
      if (!d.problem.trim() && !d.detail.trim()) { m.querySelector('[data-ir="problem"]').classList.add("err"); return err("กรอกปัญหา"); }
      if (!d.repDate) return err("ใส่วันรายงาน");
      if (!String(d.by || "").trim()) { m.querySelector('[data-ir="by"]').classList.add("err"); return err("กรอกชื่อผู้บันทึก"); }
      b.disabled = true;
      try { const r = await jpost("/api/retort/ir", d); const i = IR.items.findIndex(x => x.id === r.item.id); if (i >= 0) IR.items[i] = r.item; else IR.items.unshift(r.item);
        lsSet("rt_irlast", { plant: d.plant, checkpoint: d.checkpoint, approver: d.approver });
        if (r.learned) { const x = r.item; irAddCode(x.doc, x.market, x.productCode); setTimeout(() => toast(`เพิ่มรหัส ${x.doc}${x.market} → ${x.productCode} เข้าระบบแล้ว · ครั้งหน้าเติมให้อัตโนมัติ`), 2600); }
        const saved = r.item; IR.d = irNew(); IRL.form = false; IRL.sel = new Set([saved.id]); IRL.flash = saved.id; IRL.q = ""; IRL.st = IRL.ap = IRL.pl = "all";
        S.view = "irlist"; render(); toast(`บันทึก IR ${saved.irNo || ""} แล้ว · เลือกไว้ให้แล้ว กด คัดลอก ได้เลย`); }
      catch (er) { b.disabled = false; if (er.status === 401) showLock(true); else err(esc(er.message)); } } };
}
// ส่งออก IR ทั้งหมดเป็น CSV (หัวคอลัมน์ตามแบบฟอร์ม Excel · เปิดใน Excel ได้ภาษาไทยถูก)
function irExportCsv() {
  const q = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const rows = [IR_COLS.map(c => q(c[1])).join(","), ...IR.items.map(x => IR_COLS.map(([k]) => q(/Date$/.test(k) ? irDMY(x[k]) : x[k])).join(","))];
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + rows.join("\r\n")], { type: "text/csv;charset=utf-8" }));
  a.download = `IR_Retort_${todayISO()}.csv`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast(`ส่งออก IR ${IR.items.length} รายการแล้ว`);
}
