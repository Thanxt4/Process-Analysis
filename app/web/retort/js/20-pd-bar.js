/* ---------- แถบ Process Deviation: IR ที่ออก Process Deviation ---------- */
const PDV = { range: "1", from: "", to: "", q: "", sort: lsGet("rt_pdsort", "new"), plant: lsGet("rt_pdplant", ""), sig: "" };  // เปิดหน้ามา = วันนี้ทุกครั้ง
// สถานะลงนามแยก QC / TP · นับเอกสารตั้งแต่ 21/12/69 (2026-12-21) กะ NS
const PD_SIG_FROM = "2026-12-21";
const pdSigOk = (sh, k) => !!(sh && (String(sh[k + "_img"] || "").trim() || String(sh[k] || "").trim()));
const pdQCdone = x => { const s = pdShOf(x); return pdSigOk(s, "sm_sig") && pdSigOk(s, "ddm_sig"); }, pdTPdone = x => pdSigOk(pdShOf(x), "pa_sig");
const pdSinceSig = x => { const d = x.date || ""; return d > PD_SIG_FROM || (d === PD_SIG_FROM && x.shift === "NS" && (!x.time || x.time > U.dsEnd)); };
const PD_SIGF = { qc0: x => !pdQCdone(x), qc1: pdQCdone, tp0: x => !pdTPdone(x), tp1: pdTPdone, all: () => true };
function viewPD() {
  if (S.role !== "sup" && S.role !== "en" && S.role !== "staff") { S.view = "list"; return render(); }  // เฉพาะรหัสหัวหน้า · บัญชี EN ดูอย่างเดียว
  const ro = isRO();
  // ช่วงเวลา: วันนี้ / 7 / 30 / 90 วัน / 1 ปี / ทั้งหมด / เลือกเอง · นับตามวันที่ออก PD
  const t = todayISO(), cust = PDV.range === "custom";
  const from = cust ? PDV.from : PDV.range === "all" ? "" : addDays(t, -(+PDV.range - 1)), to = cust ? PDV.to : t;
  const pdDay = x => (x.values || {}).ir_pddate || x.date || "";
  const sg = PD_SIGF[PDV.sig] ? PDV.sig : "";
  const all = Object.values(S.items).filter(x => isPD(x) && (sg ? pdSinceSig(x) : (!from || pdDay(x) >= from) && (!to || pdDay(x) <= to)));
  const rangeTxt = sg ? `ตั้งแต่ ${dmy(PD_SIG_FROM)} กะ NS` : PDV.range === "all" ? "ทั้งหมด" : from === to ? (from === t ? "วันนี้ · " : "") + dmy(from) : `${dmy(from)} – ${dmy(to)}`;
  // เรียงตามวันที่ออก PD (+ วันเวลาที่บันทึก) · ใหม่ → เก่า หรือ เก่า → ใหม่
  const sk = g => pdDay(g[0]) + " " + (g[0].date || "") + " " + (g[0].time || "") + " " + String(g[0].createdAt || 0).padStart(15, "0");
  const G0 = reportGroups(sortItems(all, "new")).sort((a, b) => (sk(a) < sk(b) ? -1 : sk(a) > sk(b) ? 1 : 0) * (PDV.sort === "old" ? 1 : -1)), q = PDV.q.trim().toLowerCase();
  const GS = reportGroups(sortItems(Object.values(S.items).filter(x => isPD(x) && pdSinceSig(x)), "new")).filter(g => !PDV.plant || g.some(x => (x.plant || "PF2") === PDV.plant));
  const nS = k => GS.filter(g => PD_SIGF[k](g[0])).length;
  const G1 = (PDV.plant ? G0.filter(g => g.some(x => (x.plant || "PF2") === PDV.plant)) : G0).filter(g => !sg || PD_SIGF[sg](g[0]));
  const G = q ? G1.filter(g => g.some(x => (itemText(x) + " " + ((x.values || {}).ir_pdno || "") + " " + ((x.values || {}).ir_pdnote || "")).toLowerCase().includes(q))) : G1;
  PDV.order = G.map(g => g[0].id);  // ลำดับตามที่แสดงในรายการ → ปุ่ม ก่อนหน้า / ถัดไป ในหน้าเอกสาร
  const mon = t.slice(0, 7), nMon = reportGroups(Object.values(S.items).filter(x => isPD(x) && pdDay(x).startsWith(mon))).length;
  const nWait = G0.filter(g => !pdShG(g)).length, nRet = new Set(all.map(x => x.retort).filter(Boolean)).size;
  const card = g => { const x = g[0], v = x.values || {}, xs = pdShG(g), names = g.map(y => catById(y.category)?.name || "หัวข้อที่ถูกลบ").join(" · ");
    return `<div class="pdc"><div class="pdc-no"><small>เลขที่</small><b>${esc(v.ir_pdno || "—")}</b><span>ออก ${esc(dmy(v.ir_pddate || x.date))}</span></div>
      <div class="pdc-b"><b>${v.ir_irno ? `<span class="kb ir">IR</span>${esc(v.ir_irno)} · ` : ""}${esc(names)}</b>
        <small>${esc([`${x.plant || ""} ${x.retort || ""}`.trim(), `${dmy(x.date)} ${x.time || ""} กะ ${x.shift || ""}`, x.code ? x.code + (v.ir_market || "") : "", x.by].filter(Boolean).join(" · "))}</small>
        ${(t => t ? `<p class="pdc-cause">${esc(t)}</p>` : "")(pdSheetOf(g).cause)}${v.ir_decision ? `<small class="dec"><b>การตัดสินใจ:</b> ${esc(v.ir_decision)}</small>` : ""}
        <span class="irl-tags">${pdSinceSig(x) ? `${(n => `<span class="tag ${n === 2 ? "pdok" : "pdno"}">QC ${n === 2 ? "เซ็นแล้ว" : n ? "เซ็น 1/2" : "ยังไม่เซ็น"}</span>`)(["sm_sig", "ddm_sig"].filter(k => pdSigOk(xs, k)).length)}<span class="tag ${pdTPdone(x) ? "pdok" : "pdno"}">TP ${pdTPdone(x) ? "เซ็นแล้ว" : "ยังไม่เซ็น"}</span>` : ""}${xs ? `${pdApprTags(xs)}${(() => { const sh = xs, n = phList(sh.photos).length + phList(sh.photo_rep).length + phList(sh.photo_graph).length, miss = [!sh.photo_rep && "รายงาน", !sh.photo_graph && "กราฟ"].filter(Boolean);
          return (n ? `<span class="tag">รูป ${n}</span>` : "") + (miss.length ? `<span class="tag pdno">ยังไม่แนบรูป${miss.join(" / ")}</span>` : ""); })()}` : `<span class="tag pdno">${pdWaitTxt()}</span>`}${apprTag(x)}${x.impact === "hold" ? `<span class="tag hold">${esc(holdTxt(x))}</span>` : ""}</span></div>
      <div class="pdc-a">${ro ? (xs ? `<button class="pri sm" data-pdprint="${esc(x.id)}">${I("doc")}ดูเอกสาร</button>` : "") : `<button class="pri sm" data-pdsheet="${esc(x.id)}">${I("doc")}Data Sheet</button>${xs ? `<button class="ghost sm" data-pdprint="${esc(x.id)}">${I("printer")}พิมพ์</button>` : ""}`}<button class="ghost sm" data-pdview="${esc(x.id)}">${I("list")}รายละเอียด</button>${ro ? "" : `<button class="ghost sm" data-pdedit="${esc(x.id)}">${I("pen")}แก้ไข</button>`}</div></div>`; };
  $("#main").innerHTML = `<div class="pdv">
    <div class="pdv-head"><div><b>Process Deviation</b><span>${ro ? "รายงาน Process Deviation (F3QCRE18 แก้ไขครั้งที่ 3) · เปิดดู / พิมพ์เอกสารได้" : "กรอก Process Deviation Report (F3QCRE18 แก้ไขครั้งที่ 3) · พิมพ์ตามแบบฟอร์มได้"}</span></div>${ro ? `<span class="pdv-ro">${I("eye")}ดูอย่างเดียว</span>` : `<button class="pdv-new" data-pdnew="1">${I("plus")}ออก Process Deviation</button>`}</div>
    <div class="pdv-kpi"><div><b>${G0.length}</b><span>ฉบับ · ${esc(rangeTxt)}</span></div><div><b>${nMon}</b><span>ออกเดือนนี้</span></div><div class="${nWait ? "w" : ""}"><b>${nWait}</b><span>${pdWaitTxt()}</span></div><div><b>${nRet}</b><span>หม้อที่เกี่ยวข้อง</span></div></div>
    <div class="pdv-sig"><div class="pdv-sig-h"><b>${I("pen")}สถานะลงนาม</b><span>เอกสารตั้งแต่ ${dmy(PD_SIG_FROM)} กะ NS · ${GS.length} ฉบับ</span><button data-pdsig="all" class="${sg === "all" ? "on" : ""}">ดูทั้งหมด</button></div>
      ${[["qc", "QC", "Section Manager + QC DDM/DM"], ["tp", "TP", "Process authority"]].map(([k, l, d]) => `<div class="pdv-sig-g"><div class="t"><b>${l}</b><small>${d}</small></div>
        <button data-pdsig="${k}0" class="no ${sg === k + "0" ? "on" : ""}"><b>${nS(k + "0")}</b>ยังไม่เซ็น</button><button data-pdsig="${k}1" class="ok ${sg === k + "1" ? "on" : ""}"><b>${nS(k + "1")}</b>เซ็นแล้ว</button></div>`).join("")}</div>
    <div class="pdv-bar"><div class="seg">${[["1", "วันนี้"], ["7", "7 วัน"], ["30", "30 วัน"], ["90", "90 วัน"], ["365", "1 ปี"], ["all", "ทั้งหมด"]].map(([v, l]) => `<button data-pdr="${v}" class="${!sg && PDV.range === v ? "on" : ""}">${l}</button>`).join("")}</div>
      <div class="seg pdv-plant" title="แยกตามพื้นที่">${[["", "PF ทั้งหมด"], ["PF1", "PF1"], ["PF2", "PF2"]].map(([v, l]) => `<button data-pdplant="${v}" class="${PDV.plant === v ? "on" : ""}">${l}</button>`).join("")}</div>
      <div class="seg pdv-sort" title="เรียงตามวันที่ออก">${[["new", "ใหม่ → เก่า"], ["old", "เก่า → ใหม่"]].map(([v, l]) => `<button data-pdsort="${v}" class="${PDV.sort === v ? "on" : ""}">${I("calendar")}${l}</button>`).join("")}</div>
      <div class="pdv-dates ${cust ? "on" : ""}"><input type="date" id="pdF" value="${esc(from || "")}" aria-label="ตั้งแต่วันที่"><span>ถึง</span><input type="date" id="pdT" value="${esc(to || t)}" aria-label="ถึงวันที่"><button class="pri sm" id="pdGo">แสดง</button></div>
      <div class="addbar listsearch pdv-q"><span class="gic">${I("search")}</span><input id="pdQ" value="${esc(PDV.q)}" placeholder="ค้นหา เลขที่ / IR / หม้อ / รายละเอียด" autocomplete="off"></div></div>
    <div class="pdv-list">${G.length ? G.map(card).join("") : `<div class="empty"><div class="ic">${I("alert")}</div><h3>${q ? "ไม่พบที่ค้นหา" : "ยังไม่มี Process Deviation ในช่วงนี้"}</h3><p class="sub">กด "ออก Process Deviation" ด้านบนเพื่อเลือก IR แล้วกรอก Data Sheet · หรือเลือกตอนออก IR (ขั้นที่ 5)</p></div>`}</div></div>`;
  const m = $("#main");
  m.onclick = e => { const b = e.target.closest("button"); if (!b) return; const ds = b.dataset;
    if (ds.pdr) { PDV.range = ds.pdr; PDV.sig = ""; viewPD(); }
    else if (ds.pdsig) { PDV.sig = PDV.sig === ds.pdsig ? "" : ds.pdsig; viewPD(); }
    else if (ds.pdplant != null) { PDV.plant = ds.pdplant; lsSet("rt_pdplant", PDV.plant); viewPD(); }
    else if (ds.pdsort) { PDV.sort = ds.pdsort; lsSet("rt_pdsort", PDV.sort); viewPD(); }
    else if (b.id === "pdGo") { let a = $("#pdF").value, z = $("#pdT").value; if (!a || !z) { toast("เลือกวันที่ให้ครบ"); return; } if (a > z) [a, z] = [z, a]; PDV.range = "custom"; PDV.sig = ""; PDV.from = a; PDV.to = z; viewPD(); }
    else if (ds.pdnew && !ro) openPDNew();
    else if (ds.pdsheet) { const x = S.items[ds.pdsheet]; if (x) openPDSheet(groupOf(x)); }
    else if (ds.pdprint) { const x = S.items[ds.pdprint]; if (x) printPDSheet(pdSheetOf(groupOf(x))); }
    else if (ds.pdview) showItem(ds.pdview);
    else if (ds.pdedit && !ro) openEdit(ds.pdedit); };
  m.onchange = null; orientPD(all);
  $("#pdQ").oninput = e => { PDV.q = e.target.value; clearTimeout(PDV.t); PDV.t = setTimeout(() => { const y = scrollY; viewPD(); scrollTo(0, y); const i = $("#pdQ"); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 200); };
}
// ตัวกรองแบบปุ่มดรอปดาวน์ (แถวเดียว) · ปุ่มที่ไม่ใช่ค่าเริ่มต้นเป็นสีเน้น
const lcDD = (id, ic, on, opts, cur, pre) => `<label class="lc-pill ${on ? "on" : ""}">${ic}${pre ? `<span class="pre">${pre}</span>` : ""}<select id="${id}">${opts.map(([v, l]) => `<option value="${esc(v)}" ${String(cur) === String(v) ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></label>`;
const LSEL = new Set();  // รายการที่ติ๊กเลือกไว้ (คัดลอกเป็น IR)
// แถวรายการแบบ IR: ติ๊กเลือก · เลข IR · ปัญหา · รายละเอียดย่อ · สถานะ · อนุมัติ / คัดลอก / แก้ไข / ลบ
function lsIRRow(G) {
  const x = G[0], v = x.values || {}, on = G.every(y => LSEL.has(y.id)), id = esc(G.map(y => y.id).join(",")), lt = irLineType(v.ir_line), sup = S.role === "sup", isIR = kindOf(x) === "ir";
  const names = G.map(y => catById(y.category)?.name || "หัวข้อที่ถูกลบ").join(" · ");
  const nR = irRowsOf(x).length;
  const meta = [`${x.plant || ""} ${x.retort || ""}`.trim() + (isIR && nR > 1 ? ` (+${nR - 1} หม้อ)` : ""), x.code ? x.code + (v.ir_market || "") : "", v.ir_pcode, `รายงาน ${irDMY(x.date)} ${x.shift || ""}`, x.time ? x.time + " น." : "",
    x.impact === "hold" ? holdTxt(x) : "", x.by].filter(Boolean).join(" · ");
  return `<div class="irl-r ${on ? "on" : ""}">
    <label class="irl-cb"><input type="checkbox" data-psel="${id}" ${on ? "checked" : ""} aria-label="เลือก"></label>
    <div class="t" data-xview="${esc(x.id)}"><b>${isIR ? `<span class="kb ir">IR</span>${esc(v.ir_irno || "(ยังไม่มีเลข IR)")} · ` : `<span class="kb gen">ทั่วไป</span>`}${esc(names)}${G.length > 1 ? ` <span class="kb n">${G.length} ปัญหา</span>` : ""}</b><small>${esc(meta)}</small>
      ${causeText(x) || x.action ? `<small class="irl-ca">${causeText(x) ? `สาเหตุ: ${esc(causeText(x))}` : ""}${causeText(x) && x.action ? " · " : ""}${x.action ? `แก้ไข: ${esc(x.action)}` : ""}</small>` : ""}
      ${G.some(isPD) ? `<small class="pd-line">${I("alert")}Process Deviation${v.ir_pdno ? " " + esc(v.ir_pdno) : ""}${v.ir_pddate ? " · ออก " + esc(dmy(v.ir_pddate)) : ""}${v.ir_pdnote ? " · " + esc(v.ir_pdnote) : ""}</small>` : ""}
      <span class="irl-tags">${G.some(isPD) ? `<span class="kb pd">PD</span>` : ""}${v.ir_line ? `<span class="irln ${irLtCls(lt)}">${esc(v.ir_line)}</span>` : ""}${apprTag(x)}${v.ir_nrft === "Y" ? `<span class="tag hold">NRFT</span>` : ""}${(x.photos || []).length ? `<span class="tag">${I("camera")} ${x.photos.length}</span>` : ""}</span></div>
    <div class="acts">
      ${isIR ? `<button class="ghost sm" data-pcopy="${id}" title="คัดลอกรายการนี้เป็น IR">${I("list")}คัดลอก</button>` : ""}<button class="ghost sm" data-pedit="${id}">${I("pen")}แก้ไข</button>
      ${sup ? `<button class="ghost sm danger" data-pdel="${id}" aria-label="ลบ">${I("trash")}</button>` : ""}</div></div>`;
}
function viewList() {
  const f = S.f; f.plant = f.plant || "all"; f.retort = f.retort || "all"; f.cat = f.cat || "all"; if (!f.sortV2) { f.sort = "plant"; f.sortV2 = 1; } f.sort = SORT_FN[f.sort] ? f.sort : "plant";
  if (!RANGE_OPTS.some(o => o[0] === f.range)) f.range = "30";
  if (f.plant !== "all" && !listPlants().includes(f.plant)) f.plant = "all";
  if (f.retort !== "all" && !listRets(f.plant).includes(f.retort)) f.retort = "all";
  const [from, to] = rangeOf();
  const inRange = sortItems(filtered(from, to), f.sort);
  const ap = "all";  // ไม่มีขั้นตอนอนุมัติแล้ว → ไม่กรองตามสถานะอนุมัติ
  const kd = f.kind || "all", kOk = (x, k) => k === "pd" ? isPD(x) : kindOf(x) === k, nKind = k => reportGroups(inRange.filter(x => kOk(x, k))).length;
  const all = inRange.filter(x => (ap === "all" || (kindOf(x) === "ir" && (ap === "done") === !!x.approvedBy)) && (kd === "all" || kOk(x, kd)));
  S.q = S.q || "";
  const rLabel = (RANGE_OPTS.find(o => o[0] === f.range) || [])[1] || "";
  const nAct = ["plant", "retort", "cat", "range", "sort"].filter(k => f[k] !== LIST_DEF[k]).length;
  const dirty = nAct > 0 || ap !== "all";
  const dLabel = f.range === "day" ? thDate(from) : f.range === "custom" ? `${dmy(from)} – ${dmy(to)}` : rLabel;
  let h = `<div class="lsearch-row"><div class="addbar listsearch"><span class="gic">${I("search")}</span><input id="listQ" value="${esc(S.q)}" placeholder="ค้นหา สาเหตุ / หม้อ / ปัญหา / การแก้ไข / ชื่อผู้บันทึก / วันที่" autocomplete="off">${S.q ? `<button class="ghost sm" id="listQx">${I("x")}ล้าง</button>` : ""}</div>
    <button class="fbtn ${nAct ? "act" : ""}" id="fOpen" aria-label="ตัวกรองและการเรียงข้อมูล" title="ตัวกรอง / เรียงข้อมูล">${I("settings")}<span>ตัวกรอง</span>${nAct ? `<em>${nAct}</em>` : ""}</button></div>
  <div class="lkind">${[["all", "list", "ทั้งหมด", reportGroups(inRange).length], ["gen", "list", "ปัญหาทั่วไป", nKind("gen")], ["ir", "alert", "รายการ IR", nKind("ir")]]
    .map(([v, ic, l, n]) => `<button data-qkind="${v}" class="${kd === v ? "on" : ""} k-${v}">${I(ic)}<span>${l}</span><em>${n}</em></button>`).join("")}</div>
  <div class="lbar">
    ${lcDD("qSort", I("list"), f.sort !== LIST_DEF.sort, [["new", "ใหม่ → เก่า"], ["old", "เก่า → ใหม่"], ["plant", "Plant / หม้อ"], ["cat", "หัวข้อปัญหา"]], f.sort, "เรียง")}
    ${lcDD("qRange", I("calendar"), f.range !== LIST_DEF.range, [["today", "วันนี้"], ["yesterday", "เมื่อวาน"], ["7", "7 วัน"], ["30", "30 วัน"], ["90", "90 วัน"], ["all", "ทั้งหมด"],
      ...(["day", "custom", "year"].includes(f.range) ? [[f.range, dLabel]] : []), ["pick", "เลือกวัน…"]], f.range)}
    ${lcDD("qPl", I("factory"), f.plant !== "all", [["all", "ทุก Plant"], ...listPlants().map(p => [p, p])], f.plant)}
    ${lcDD("qRet", "", f.retort !== "all", [["all", "ทุกหม้อ"], ...listRets(f.plant).map(r => [r, r])], f.retort)}
    ${lcDD("qCat", I("tag"), f.cat !== "all", [["all", "ทุกหัวข้อปัญหา"], ...S.config.categories.filter(c => !c.deleted).map(c => [c.id, c.name])], f.cat)}
    ${dirty ? `<button class="ghost sm lc-reset" id="fReset">${I("x")}ล้าง</button>` : ""}
  </div>
  <div class="card" id="listCard"></div>`;
  $("#main").innerHTML = h;
  const save = () => { lsSet("rt_filter", f); S.listN = 60; const y = window.scrollY; viewList(); window.scrollTo(0, y); };
  const m = $("#main");
  m.onclick = e => {
    // ตาราง: แตะหัวคอลัมน์ = เรียง · แตะแถว = เปิดรายละเอียด
    const th = e.target.closest("th[data-xs]"); if (th) { const k = th.dataset.xs; f.sort = k === "date" ? (f.sort === "new" ? "old" : "new") : k; save(); return; }
    const b = e.target.closest("button");
    if (e.target.closest(".lcb,.irl-cb")) return;  // ช่องติ๊กเลือก
    const xv = e.target.closest("[data-xview]"); if (xv && !e.target.closest("button")) { showItem(xv.dataset.xview); return; }
    if (!b) { const tr = e.target.closest("tr[data-xid]"); if (tr) showItem(tr.dataset.xid); return; }
    const ds = b.dataset;
    if (b.id === "fOpen") openListFilter();
    else if (ds.qkind) { f.kind = ds.qkind; save(); }
    else if (ds.qsort) { f.sort = ds.qsort; f.sortV2 = 1; save(); }
    else if (ds.qrange) { if (ds.qrange === "pick") openListFilter(); else { f.range = ds.qrange; save(); } }
    else if (ds.qpl) { f.plant = ds.qpl; f.retort = "all"; save(); }
    else if (ds.appr) { f.appr = ds.appr; save(); }
    else if (b.id === "fReset") { Object.assign(f, LIST_DEF, { appr: "all" }); save(); }
    else if (b.id === "listQx") { S.q = ""; save(); }
    else if (b.id === "csvBtn") exportCsv(L, from, to);
    else if (ds.lbx) { S.lbOpen = S.lbOpen === ds.lbx ? null : ds.lbx; redraw(); if (S.lbOpen) { const x = $("#listCard .lb-x"); if (x) x.scrollIntoView({ block: "nearest", behavior: "smooth" }); } }
    else if (ds.lbitem) showItem(ds.lbitem);
    else if (ds.lay) { f.layout = ds.lay; f.layV2 = 1; lsSet("rt_filter", f); draw(); }
    else if (b.id === "lsClr") { LSEL.clear(); redraw(); }
    else if (ds.pap || ds.punap) approveItem(ds.pap || ds.punap, !!ds.punap);
    else if (ds.pcopy) irCopyDlg([problemToIRG(ds.pcopy.split(",").map(k => S.items[k]).filter(Boolean))]);
    else if (ds.pedit) openEdit(ds.pedit.split(",")[0]);
    else if (ds.pdel) { const ids = ds.pdel.split(","); confirmBox(ids.length > 1 ? `ลบรายการนี้ (${ids.length} ปัญหา)?` : "ลบรายการนี้?", async () => { const st = {}; let ok = true;
      for (const k of ids) { if (!(await deleteItem(k, st))) { ok = false; break; } LSEL.delete(k); } if (ok) toast("ลบแล้ว"); render(); }); }
    else if (b.id === "lsPick") irCopyDlg(selItems().map(problemToIRG));
    else if (ds.edit) showItem(ds.edit); };
  const selItems = () => reportGroups(L).filter(g => g.every(x => LSEL.has(x.id)));
  const redraw = () => { const y = window.scrollY; draw(); window.scrollTo(0, y); };
  m.onchange = e => { const t = e.target;
    if (t.id === "qSort") { f.sort = t.value; f.sortV2 = 1; save(); return; }
    if (t.id === "qRange") { if (t.value === "pick") { t.value = f.range; openListFilter(); } else { f.range = t.value; save(); } return; }
    if (t.id === "qPl") { f.plant = t.value; f.retort = "all"; save(); return; }
    if (t.id === "qAppr") { f.appr = t.value; save(); return; }
    if (t.id === "qRet") { f.retort = t.value; save(); return; }
    if (t.id === "qCat") { f.cat = t.value; save(); return; }
    if (t.dataset.psel) { t.dataset.psel.split(",").forEach(k => t.checked ? LSEL.add(k) : LSEL.delete(k)); redraw(); }
    else if (t.id === "lsAll" || t.id === "lsAll2") { L.slice(0, 300).forEach(x => t.checked ? LSEL.add(x.id) : LSEL.delete(x.id)); redraw(); } };
  let L = all;
  const draw = () => {
    const words = S.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    L = words.length ? all.filter(x => { const t = itemText(x); return words.every(w => t.includes(w)); }) : all;
    const where = [f.plant === "all" ? "ทุก Plant" : f.plant, f.retort === "all" ? "" : f.retort, f.range === "day" || from === to ? thDate(from) : f.range === "all" ? "ทั้งหมด" : `${dmy(from)} – ${dmy(to)}`].filter(Boolean).join(" · ");
    const RG = reportGroups(L), cnt = {}, cntG = {}; L.forEach(x => { const g = GROUP_OF[f.sort](x); cnt[g] = (cnt[g] || 0) + 1; }); RG.forEach(G => { const g = GROUP_OF[f.sort](G[0]); cntG[g] = (cntG[g] || 0) + 1; });
    let last = null;
    const lay = listLayout();
    [...LSEL].forEach(id => { if (!S.items[id]) LSEL.delete(id); });
    const NL = S.listN || 60;  // แสดงทีละชุด: เร็วขึ้นมากเมื่อมีรายการเยอะ · เลื่อนลงแล้วโหลดเพิ่มเอง
    const vis = L.slice(0, NL), VG = RG.slice(0, NL), nSel = RG.filter(G => G.every(x => LSEL.has(x.id))).length, allOn = vis.length > 0 && vis.every(x => LSEL.has(x.id));
    const rows = lay === "table" ? xlsTable(L.slice(0, NL), cnt) : VG.map(G => { const g = GROUP_OF[f.sort](G[0]); const head = g !== last ? `<div class="lgrp"><b>${esc(f.sort === "new" || f.sort === "old" ? thDate(g) : g)}</b><span>${cntG[g]} รายการ</span></div>` : ""; last = g; return head + lsIRRow(G); }).join("");
    const bar = `<div class="lsbar"><label class="lcb lsall"><input type="checkbox" id="lsAll" ${allOn ? "checked" : ""}><span>เลือกทั้งหมด (${VG.length})</span></label>
      <span class="lsn">${nSel ? `เลือกแล้ว <b>${nSel}</b> รายการ` : "ติ๊กเลือกรายการเพื่อคัดลอกเป็น IR"}</span>
      <button class="sm" id="lsPick" ${nSel ? "" : "disabled"} title="เลือกรูปแบบ และเลือกช่องที่จะคัดลอก">${I("settings")}<span>เลือกช่อง…</span></button>
      ${nSel ? `<button class="ghost sm" id="lsClr">${I("x")}<span>ล้าง</span></button>` : ""}</div>`;
    $("#listCard").innerHTML = sec("list", `รายการปัญหา (${RG.length}${words.length ? ` จาก ${reportGroups(all).length}` : ""})`, `${esc(where)} · ${esc(rLabel.replace("…", ""))}${words.length ? ` · ค้นหา "${esc(S.q.trim())}"` : ""}`,
      `<div class="seg vseg">${[["card", "list", "รายการ"], ["box", "target", "กล่อง"], ["table", "grid", "ตาราง"]].map(([v, ic, l]) => `<button data-lay="${v}" class="${lay === v ? "on" : ""}" title="แสดงแบบ${l}">${I(ic)}<span>${l}</span></button>`).join("")}</div><button class="soft sm" id="csvBtn">${I("download")}CSV</button>`)
      + (L.length && lay === "box" ? lsBoxes(L) : L.length ? bar + rows + ((lay === "table" ? L.length : RG.length) > NL ? `<button class="ghost blk ls-more" id="lsMore">แสดงเพิ่ม (เหลืออีก ${(lay === "table" ? L.length : RG.length) - NL} รายการ)</button>` : "") : `<div class="empty"><div class="ic">${I(words.length ? "search" : "list")}</div><h3>${words.length ? "ไม่พบรายการที่ค้นหา" : "ไม่มีรายการตามตัวกรองนี้"}</h3><p class="sub">ลองเปลี่ยน Plant / หม้อ / วันที่ ด้านบน</p></div>`);
    const more = $("#lsMore"); if (more) { more.onclick = () => { S.listN = NL + 100; redraw(); };
      if (window.IntersectionObserver) { const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); more.click(); } }, { rootMargin: "600px" }); io.observe(more); } }
  };
  draw();
  $("#listQ").oninput = e => { S.q = e.target.value; S.listN = 60; clearTimeout(S.qT); S.qT = setTimeout(draw, 150); };
}
