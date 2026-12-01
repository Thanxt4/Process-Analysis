/* ---------- หน้า "รายการ IR" (แยกจากรายการปัญหา): ค้นหา · กรอง · เลือกหลายรายการ · อนุมัติ · คัดลอก/ส่งออก ---------- */
const IRL = { sel: new Set(), q: "", st: "all", ap: "all", pl: "all", ln: "all", flash: "", form: false };
const irApprTag = x => x.approvedAt ? `<span class="tag ok" title="อนุมัติเมื่อ ${esc(fmtTs(x.approvedAt))}">${I("check")} อนุมัติ · ${esc(x.approvedBy || "")}</span>` : `<span class="tag wait">รออนุมัติ</span>`;
async function viewIRList() {
  if (IRL.form) return viewIR();  // ฟอร์มออก IR / แก้ไข IR อยู่ในหน้านี้
  const m = $("#main"); m.classList.remove("split");
  if (!IR.loaded) { m.innerHTML = `<div class="card"><p class="sub">กำลังโหลด…</p></div>`; await irLoad(); if (S.view !== "irlist") return; }
  const q = IRL.q.trim().toLowerCase();
  const L = IR.items.filter(x => (IRL.st === "all" || (x.status || "Open") === IRL.st) && (IRL.ap === "all" || (IRL.ap === "done") === !!x.approvedAt)
    && (IRL.pl === "all" || x.plant === IRL.pl) && (IRL.ln === "all" || irLT(x) === IRL.ln || (IRL.ln === "other" && !irLT(x))) && (!q || IR_COLS.some(([k]) => String(x[k] || "").toLowerCase().includes(q))));
  [...IRL.sel].forEach(id => { if (!IR.items.some(x => x.id === id)) IRL.sel.delete(id); });
  const nSel = IRL.sel.size, allOn = L.length && L.every(x => IRL.sel.has(x.id)), nWait = IR.items.filter(x => !x.approvedAt).length;
  const chip = (attr, v, lab, on) => `<button class="chip ${on ? "on" : ""}" ${attr}="${v}">${lab}</button>`;
  m.innerHTML = `<div class="irl">
    ${listSwitch("ir")}
    <div class="card irl-filt">
      <div class="addbar listsearch"><span class="gic">${I("search")}</span><input id="irlQ" value="${esc(IRL.q)}" placeholder="ค้นหา หมายเลข IR / รหัส / ปัญหา / ไลน์ / ผู้บันทึก" autocomplete="off"></div>
      <div class="irl-chips">${chip("data-irlst", "all", "ทุกสถานะ", IRL.st === "all")}${chip("data-irlst", "Open", "Open", IRL.st === "Open")}${chip("data-irlst", "Close", "Close", IRL.st === "Close")}
        <span class="sep"></span>${chip("data-irlap", "all", "ทั้งหมด", IRL.ap === "all")}${chip("data-irlap", "wait", `รออนุมัติ (${nWait})`, IRL.ap === "wait")}${chip("data-irlap", "done", "อนุมัติแล้ว", IRL.ap === "done")}
        <span class="sep"></span>${chip("data-irlpl", "all", "ทุกโรง", IRL.pl === "all")}${chip("data-irlpl", "PF1", "PF1", IRL.pl === "PF1")}${chip("data-irlpl", "PF2", "PF2", IRL.pl === "PF2")}</div>
      <div class="irl-chips irl-ln"><span class="irl-lab">ไลน์</span>${chip("data-irlln", "all", "ทุกไลน์", IRL.ln === "all")}${IR_LINES.map(t => { const n = IR.items.filter(x => irLT(x) === t).length; return chip("data-irlln", t, `${t}${n ? ` (${n})` : ""}`, IRL.ln === t); }).join("")}</div></div>
    <div class="irl-bar"><label class="irl-ck"><input type="checkbox" id="irlAll" ${allOn ? "checked" : ""}><span>เลือกทั้งหมด (${L.length})</span></label>
      <span class="irl-n">${nSel ? `เลือกแล้ว <b>${nSel}</b> รายการ` : "ติ๊กเลือก IR ที่ต้องการคัดลอก"}</span>
      <button class="pri" id="irlRow" ${nSel ? "" : "disabled"} title="วางที่คอลัมน์ D ของแถวว่างในไฟล์ IR · 1 IR = 1 แถว">${I("grid")}คัดลอกแถวไปวางใน Excel${nSel > 1 ? ` (${nSel})` : ""}</button>
      <button id="irlTxt" ${nSel ? "" : "disabled"}>${I("list")}คัดลอกเป็นข้อความ</button>
      <button id="irlCopy" ${nSel ? "" : "disabled"} title="เลือกรูปแบบ และเลือกช่องที่จะคัดลอก">${I("settings")}เลือกช่อง…</button>
      <button id="irlCsv" ${L.length ? "" : "disabled"}>${I("download")}CSV${nSel ? " (ที่เลือก)" : ""}</button>${nSel ? `<button class="ghost" id="irlClr">${I("x")}ล้าง</button>` : ""}</div>
    <div class="card irl-list">${L.length ? L.map(x => `<div class="irl-r ${IRL.sel.has(x.id) ? "on" : ""} ${IRL.flash === x.id ? "flashnew" : ""}" data-irid="${x.id}">
        <label class="irl-cb"><input type="checkbox" data-irsel="${x.id}" ${IRL.sel.has(x.id) ? "checked" : ""}></label>
        <div class="t" data-irview="${x.id}"><b>${esc(x.irNo || "(ยังไม่มีเลข IR)")} · ${esc(x.problem || "-")}</b>
          <small>${esc([x.plant, x.doc ? x.doc + (x.market || "") : "", x.productCode, `รายงาน ${irDMY(x.repDate)} ${x.repShift || ""}`, x.qtyHold ? `กัน ${x.qtyHold}` : "", x.by].filter(Boolean).join(" · "))}</small>
          <span class="irl-tags">${x.line ? `<span class="irln ${irLtCls(irLT(x))}">${esc(x.line)}</span>` : ""}<span class="irst ${x.status === "Close" ? "ok" : ""}">${esc(x.status || "Open")}</span>${irApprTag(x)}${x.nrft === "Y" ? `<span class="tag hold">NRFT</span>` : ""}</span></div>
        <div class="acts">${S.role === "sup" ? (x.approvedAt ? `<button class="ghost sm" data-irunap="${x.id}">${I("x")}ยกเลิกอนุมัติ</button>` : `<button class="soft sm irap" data-irap="${x.id}">${I("check")}อนุมัติ</button>`) : ""}
          <button class="ghost sm" data-irone="${x.id}" title="คัดลอกรายการนี้">${I("list")}คัดลอก</button><button class="ghost sm" data-iredit2="${x.id}">${I("pen")}แก้ไข</button>
          ${S.role === "sup" ? `<button class="ghost sm danger" data-irdel2="${x.id}" aria-label="ลบ">${I("trash")}</button>` : ""}</div></div>`).join("")
      : `<p class="sub" style="padding:10px 4px">${IR.items.length ? "ไม่พบ IR ตามที่ค้นหา/กรอง" : "ยังไม่มี IR · กด ออก IR ใหม่"}</p>`}</div></div>`;
  markAnim("irl");
  if (IRL.flash) { const f = m.querySelector(".irl-r.flashnew"); if (f) f.scrollIntoView({ block: "center" }); IRL.flash = ""; }
  const redo = () => { const y = scrollY; viewIRList(); scrollTo(0, y); };
  const pick = id => IR.items.find(x => x.id === id);
  m.oninput = e => { if (e.target.id === "irlQ") { IRL.q = e.target.value; redo(); setTimeout(() => { const i = $("#irlQ"); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 0); } };
  m.onchange = e => { const t = e.target;
    if (t.dataset.irsel) { if (t.checked) IRL.sel.add(t.dataset.irsel); else IRL.sel.delete(t.dataset.irsel); redo(); }
    else if (t.id === "irlAll") { L.forEach(x => t.checked ? IRL.sel.add(x.id) : IRL.sel.delete(x.id)); redo(); } };
  m.onclick = async e => {
    const v = e.target.closest("[data-irview]"); if (v && !e.target.closest("button,input,label")) { irShow(pick(v.dataset.irview)); return; }
    const b = e.target.closest("button"); if (!b) return; const ds = b.dataset;
    if (ds.irlln) { IRL.ln = ds.irlln; redo(); }
    else if (ds.irlst) { IRL.st = ds.irlst; redo(); } else if (ds.irlap) { IRL.ap = ds.irlap; redo(); } else if (ds.irlpl) { IRL.pl = ds.irlpl; redo(); }
    else if (b.id === "irlNew") { IR.d = irNew(); IR.lineNew = false; IRL.form = true; viewIR(); window.scrollTo(0, 0); }
    else if (b.id === "irlClr") { IRL.sel.clear(); redo(); }
    else if (b.id === "irlCopy") irCopyDlg(IR.items.filter(x => IRL.sel.has(x.id)));
    else if (b.id === "irlRow") { const S2 = IR.items.filter(x => IRL.sel.has(x.id)); irCopy(S2.map(x => irRow(x)).join("\n"), S2.length > 1 ? `${S2.length} แถว Excel` : "แถว Excel"); }
    else if (b.id === "irlTxt") irCopy(IR.items.filter(x => IRL.sel.has(x.id)).map(x => irText(x)).join("\n\n────────\n\n"), "ข้อความ");
    else if (b.id === "irlCsv") { const keep = IR.items; IR.items = nSel ? IR.items.filter(x => IRL.sel.has(x.id)) : L; irExportCsv(); IR.items = keep; }
    else if (ds.irone) irCopyDlg([pick(ds.irone)]);
    else if (ds.iredit2) { IR.d = JSON.parse(JSON.stringify(pick(ds.iredit2))); IR.lineNew = false; IRL.form = true; viewIR(); window.scrollTo(0, 0); }
    else if (ds.irap || ds.irunap) irApprove(pick(ds.irap || ds.irunap), !!ds.irunap, redo);
    else if (ds.irdel2) { const x = pick(ds.irdel2); confirmBox(`ลบ IR ${x.irNo || ""} "${x.problem || ""}"?`, async () => {
      try { await api(`/api/retort/ir/${encodeURIComponent(x.id)}`, { method: "DELETE" }); IR.items = IR.items.filter(y => y.id !== x.id); IRL.sel.delete(x.id); toast("ลบ IR แล้ว"); redo(); } catch (err) { toast(err.message); } }); }
  };
}
function irApprove(x, undo, after) {
  modal(`<h2>${undo ? "ยกเลิกการอนุมัติ IR" : "อนุมัติ IR"}</h2><p class="sub" style="margin:2px 0 12px">${esc(x.irNo || "")} · ${esc(x.problem || "")}</p>
    ${undo ? "" : `<label class="f"><span class="lab">ชื่อผู้อนุมัติ <span class="req">*</span></span><input id="irApN" value="${esc(lsGet("rt_approver", "") || S.user)}" autocomplete="off"></label><small class="hint">ชื่อนี้จะลงช่อง "อนุมัติโดย" (คอลัมน์ AK)</small>`}
    <p class="sub" id="irApE" style="color:var(--bad);min-height:20px;margin:8px 0 0"></p>
    <div class="row" style="margin-top:6px"><button class="blk" data-close>ยกเลิก</button><button class="blk pri" id="irApOk">${I("check")}${undo ? "ยืนยันยกเลิก" : "อนุมัติ"}</button></div>`, box => {
    const nm = box.querySelector("#irApN"); setTimeout(() => (nm || box.querySelector("#irApOk")).focus(), 50);
    if (nm) nm.onkeydown = e => { if (e.key === "Enter") box.querySelector("#irApOk").click(); };
    box.querySelector("#irApOk").onclick = async () => { const name = nm ? nm.value.trim() : "";
      if (!undo && !name) { box.querySelector("#irApE").textContent = "กรุณาใส่ชื่อผู้อนุมัติ"; return; }
      try { const r = await jpost(`/api/retort/ir/${encodeURIComponent(x.id)}/approve`, { name, undo: !!undo }); const i = IR.items.findIndex(y => y.id === x.id); if (i >= 0) IR.items[i] = r.item;
        if (name) lsSet("rt_approver", name); closeModal(); toast(undo ? "ยกเลิกการอนุมัติแล้ว" : `อนุมัติแล้ว · ${name}`); after && after(); }
      catch (err) { if (err.status === 401) { closeModal(); showLock(true); return; } box.querySelector("#irApE").textContent = err.message; } };
  });
}
function irShow(x) {
  modal(`<h2>${esc(x.irNo || "IR")} · ${esc(x.problem || "")}</h2><div style="margin:8px 0 4px">${irApprTag(x)} <span class="irst ${x.status === "Close" ? "ok" : ""}">${esc(x.status || "Open")}</span></div>
    ${IR_COLS.filter(([k]) => String(x[k] ?? "").trim()).map(([k, l, col]) => `<div class="hb" style="grid-template-columns:auto 1fr"><span class="n" style="color:var(--mute)">${esc(l)} <small>(${col})</small></span><span class="v" style="font-weight:500;white-space:pre-wrap">${esc(/Date$/.test(k) ? irDMY(x[k]) : x[k])}</span></div>`).join("")}
    <div class="row" style="margin-top:14px"><button class="blk pri" id="isCopy">${I("list")}คัดลอก</button><button class="blk" data-close>ปิด</button></div>`, box => { box.querySelector("#isCopy").onclick = () => irCopyDlg([x]); });
}
// ตรวจก่อนวาง: แต่ละค่าจะลงคอลัมน์ไหนของไฟล์ (ตามแบบฟอร์ม PF1 / PF2)
const colName = n => { let s = ""; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
function irColPreview(x, lay) {
  const cells = []; irColsOf(lay).forEach(([k, l]) => { cells.push([l, String(x[k] ?? "")]); if (IR_LAYOUTS[lay].gaps.includes(k)) cells.push(["(คอลัมน์ว่างในชีทนี้)", ""]); });
  return `<span class="lab" style="margin-top:14px">ตรวจคอลัมน์ก่อนวาง · ${esc(IR_LAYOUTS[lay].name)}</span>
    <div class="irk-cols">${cells.map(([l, v], i) => `<div class="${v ? "" : "e"} ${l.startsWith("(") ? "gap" : ""}"><b>${colName(i + 4)}</b><span>${esc(l)}</span><em>${esc(v.replace(/\n/g, " ↵ ").slice(0, 40)) || "–"}</em></div>`).join("")}</div>`;
}
// หน้าต่างคัดลอก: เลือกรูปแบบ (แถว Excel / ข้อความ) และเลือกช่องที่จะคัดลอก (จำไว้ในเครื่อง)
function irCopyDlg(list) {
  if (!list.length) return;
  const st = Object.assign({ fmt: "excel", keys: IR_COLS.map(c => c[0]), head: false }, lsGet("rt_ircopy", {}), { all: true, lay: "auto" });  // เปิดทุกครั้ง = ทุกช่อง + แบบฟอร์มตามโรง (ไม่จำค่าเดิม กันวางเพี้ยน)
  st.keys = st.keys.filter(k => IR_LABEL[k]); if (!st.keys.length) st.keys = IR_COLS.map(c => c[0]);
  const keys = () => st.all ? IR_COLS.map(c => c[0]) : IR_COLS.map(c => c[0]).filter(k => st.keys.includes(k));
  const build = () => { const K = keys();
    const KK = st.all ? undefined : K, lay = irLay(st.lay, list[0]);
    if (st.fmt === "excel") return (st.head ? irCells(KK, lay, c => c[1]).join("\t") + "\n" : "") + list.map(x => irRow(x, KK, st.lay)).join("\n");
    return list.map(x => irText(x, K)).join("\n\n────────\n\n"); };
  const draw = box => {
    box.innerHTML = `<h2>คัดลอก IR ${list.length} รายการ</h2>
      <span class="lab" style="margin-top:10px">รูปแบบ</span>
      <div class="seg"><button data-cf="excel" class="${st.fmt === "excel" ? "on" : ""}">${I("grid")}แถว Excel</button><button data-cf="text" class="${st.fmt === "text" ? "on" : ""}">${I("list")}ข้อความ (LINE / อีเมล)</button></div>
      <span class="lab" style="margin-top:14px">ช่องที่จะคัดลอก</span>
      <div class="seg"><button data-ca="1" class="${st.all ? "on" : ""}">ทุกช่องตามแบบฟอร์ม</button><button data-ca="0" class="${st.all ? "" : "on"}">เลือกช่องเอง</button></div>
      ${st.all ? "" : `<div class="irk-grid">${IR_COLS.map(([k, l, col]) => `<label><input type="checkbox" data-ck="${k}" ${st.keys.includes(k) ? "checked" : ""}><span>${esc(l)} <small>${col}</small></span></label>`).join("")}</div>
        <div class="row" style="gap:6px;margin-top:6px"><button class="ghost sm" data-cset="all">เลือกทั้งหมด</button><button class="ghost sm" data-cset="none">ล้าง</button></div>`}
      ${st.fmt === "excel" && st.all ? `<span class="lab" style="margin-top:14px">จะวางในไฟล์ไหน? <small style="font-weight:500;color:var(--mute)">· แบบคอลัมน์ฉบับ 23/11/26 · วางที่คอลัมน์ D</small></span>
      <div class="laysel">${["PF1", "PF2"].map(v => `<button data-clay="${v}" class="${irLay(st.lay, list[0]) === v ? "on" : ""}"><b>${esc(IR_LAYOUTS[v].name)}</b><small>${esc(IR_LAYOUTS[v].note)}</small></button>`).join("")}</div>
      <small class="hint">เลือกให้ตรงกับ<b>ชีทที่จะวาง</b> · แต่ละชีทมีคอลัมน์ว่างไม่เหมือนกัน · ค่าเริ่มต้น: PF2 = ชีท IR Retort · PF1 = ไม่มีคอลัมน์ว่าง</small>` : ""}
      ${st.fmt === "excel" ? `<label class="irl-ck" style="margin-top:10px"><input type="checkbox" id="cHead" ${st.head ? "checked" : ""}><span>ใส่หัวคอลัมน์บรรทัดแรก</span></label>
        <small class="hint">${st.all && !st.head ? "วางที่ <b>คอลัมน์ D</b> ของแถวว่างในไฟล์ IR · 1 IR = 1 แถว" : "วางที่ช่องแรกที่ต้องการ · ช่องจะเรียงตามลำดับในแบบฟอร์ม"}</small>` : ""}
      ${st.fmt === "excel" && st.all ? irColPreview(list[0], irLay(st.lay, list[0])) : ""}
      <span class="lab" style="margin-top:12px">ตัวอย่าง</span><textarea class="irk-prev" rows="${st.fmt === "excel" && st.all ? 2 : 5}" readonly>${esc(build())}</textarea>
      <div class="row" style="margin-top:10px"><button class="blk" data-close>ปิด</button><button class="blk pri" id="cGo" ${keys().length ? "" : "disabled"}>${I("list")}คัดลอก</button></div>`;
  };
  modal("", box => {
    draw(box);
    box.onclick = e => { const b = e.target.closest("button"); if (!b) return; const ds = b.dataset;
      if (b.hasAttribute("data-close")) { closeModal(); return; }
      if (ds.cf) st.fmt = ds.cf; else if (ds.clay) st.lay = ds.clay; else if (ds.ca) st.all = ds.ca === "1"; else if (ds.cset) st.keys = ds.cset === "all" ? IR_COLS.map(c => c[0]) : [];
      else if (b.id === "cGo") { irCopy(build(), st.fmt === "excel" ? `${list.length} แถว Excel` : "ข้อความ"); lsSet("rt_ircopy", st); return; }
      else return;
      lsSet("rt_ircopy", st); draw(box); };
    box.onchange = e => { const t = e.target;
      if (t.dataset.ck) { st.keys = t.checked ? [...st.keys, t.dataset.ck] : st.keys.filter(k => k !== t.dataset.ck); }
      else if (t.id === "cHead") st.head = t.checked; else return;
      lsSet("rt_ircopy", st); draw(box); };
  }, "irkbox");
}
