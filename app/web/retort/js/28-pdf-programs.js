/* ---------- อัปเดตค่าโปรแกรมจาก PDF (หัวหน้า) : อัปโหลด → ระบบอ่านตาราง → ตรวจ/แก้ → ยืนยัน ---------- */
const TPD = { d: null };
function tpCard() {
  const ups = Object.values(progOv()).filter(o => o && o.doc).sort((a, b) => a.doc.localeCompare(b.doc));
  return `<div class="card">${sec("thermo", "อัปเดตค่าโปรแกรมจากเอกสาร", "อัปโหลด PDF ของ Rev. ใหม่ ระบบอ่านค่าให้ แล้วตรวจก่อนยืนยัน (เฉพาะหัวหน้า)")}
    <div class="row" style="gap:8px;flex-wrap:wrap"><label class="blk pri tpup" style="flex:1"><input type="file" accept="application/pdf,.pdf" id="tpFile" multiple hidden>${I("download")}อัปโหลด PDF อ่านค่าอัตโนมัติ</label>
      <button class="blk" id="tpManual" style="flex:1">${I("pen")}แก้ไขค่าเอง</button></div>
    <div class="tpdrop">หรือ <b>ลากไฟล์ PDF มาวาง</b> ที่หน้านี้ (หลายไฟล์พร้อมกันได้)</div>
    <p class="sub" style="margin:8px 0 0">อ่านได้เฉพาะ PDF ที่เป็นตัวอักษร (ไฟล์สแกนเป็นรูปอ่านไม่ได้) · ค่าที่อ่านได้ต้องตรวจเทียบเอกสารทุกครั้งก่อนยืนยัน</p>
    ${ups.length ? `<div class="sub" style="margin:10px 0 0"><b>เอกสารที่อัปเดตค่าแล้ว ${ups.length} เอกสาร</b>${ups.some(o => !tpRetsOf(o).length) ? ` · <span style="color:var(--bad);font-weight:700">${ups.filter(o => !tpRetsOf(o).length).length} เอกสารยังไม่ผูกกับหม้อ</span>` : ""}</div>
      <div class="isolist" style="margin-top:4px">${ups.map(o => { const rs = tpRetsOf(o); return `<div class="isorow"><div class="b"><b>${esc(o.doc)} Rev.${esc(o.rev || "-")}</b>
        <span class="sub">${rs.length ? `หม้อ ${esc(retRangeText(rs.slice().sort(byRetort)))}` : `<span class="isowarn">ยังไม่ระบุหม้อ — หม้อไหนก็ยังไม่เห็นโปรแกรมของเอกสารนี้</span>`}</span><span class="sub">${(o.progs || []).length} โปรแกรม · อัปเดตโดย ${esc(o.by || "-")}${o.at ? " · " + new Date(o.at).toLocaleDateString("th-TH") : ""}${o.src ? " · จาก " + esc(o.src) : ""}</span></div>
      <button class="ghost sm" data-tpedit="${esc(o.doc)}">${I("pen")}แก้ไข</button>${BASE_DOCS.some(d => d.doc === o.doc) ? `<button class="ghost sm" data-tprev="${esc(o.doc)}">ใช้ค่าเดิมในแอป</button>` : `<button class="ghost sm" data-tprev="${esc(o.doc)}">ลบ</button>`}</div>`; }).join("")}</div>` : ""}</div>`;
}
const tpCur = doc => TP_PROGS.filter(p => p.doc === doc);
const tpRetsOf = o => [...new Set([...(o.retorts || []), ...(o.progs || []).flatMap(p => p.retorts || [])])];
function tpEditDoc(doc) { const cur = docOf(doc) || {}; tpOpen({ doc, rev: cur.rev || "", eff: cur.eff || "", title: cur.title || "", progs: tpCur(doc).map(p => ({ no: p.no, note: p.note, steps: p.steps, retorts: (cur.retorts || []).join(",") === p.retorts.join(",") ? [] : p.retorts })) }, ""); }
function tpOpen(parsed, src, dry) {
  const doc = parsed.doc || "", cur = docOf(doc) || {};
  const tt = parsed.title || "", plant0 = cur.plant || (/PF\s*2/i.test(tt) ? "PF2" : "PF1");
  const curP = new Map(TP_PROGS.filter(p => p.doc === doc).map(p => [String(p.no), p]));
  TPD.d = { doc, rev: parsed.rev || "", eff: parsed.eff || cur.eff || "", title: cur.title || tt, plant: plant0, retorts: ((cur.retorts || []).length ? cur.retorts : (parsed.retorts || [])).join(", "), src: src || "",
    progs: (parsed.progs || []).map(p => { const c = curP.get(String(p.no)), docR = (cur.retorts || parsed.retorts || []).join(","), cr = c && c.retorts.join(",") !== docR ? c.retorts : [];
      return { no: String(p.no || ""), note: p.note || "", retorts: ((p.retorts || []).length ? p.retorts : cr).join(", "), steps: (p.steps || []).map(s => [s[0], s[1], s[2], s[3], s[4] ?? ""]) }; }),
    keep: {}, ok: false, parsed: !!src };
  if (!dry) tpModal();
}
function tpDiff() {  // เทียบกับค่าปัจจุบันของเอกสารเดียวกัน
  const d = TPD.d, cur = new Map(tpCur(d.doc).map(p => [String(p.no), p]));
  const res = { chg: 0, add: 0, same: 0, miss: [...cur.keys()].filter(no => !d.progs.some(p => p.no === no)) };
  d.progs.forEach(p => { const c = cur.get(p.no); if (!c) { res.add++; return; }
    const diff = c.steps.length !== p.steps.length || p.steps.some((s, i) => [0, 1, 2, 3, 4].some(k => String(s[k] ?? "") !== String((c.steps[i] || [])[k] ?? (k === 4 ? "" : "")))); diff ? res.chg++ : res.same++; });
  return res;
}
function tpNear(p) {  // โปรแกรมในแอปที่ค่าใกล้เคียงที่สุด (นับช่องที่ต่าง)
  let best = null;
  TP_PROGS.forEach(c => { if (Math.abs(c.steps.length - p.steps.length) > 1) return;
    let diff = Math.abs(c.steps.length - p.steps.length) * 4;
    p.steps.forEach((s, i) => { const b = c.steps[i] || []; [0, 1, 2, 3].forEach(k => { if (String(s[k] ?? "").toUpperCase() !== String(b[k] ?? "").toUpperCase()) diff++; }); });
    if (!best || diff < best.diff) best = { c, diff }; });
  return best && best.diff <= Math.max(4, p.steps.length) ? best : null;
}
function tpModal() {
  const d = TPD.d, cur = new Map(tpCur(d.doc).map(p => [String(p.no), p])), r = tpDiff(), oldRev = (docOf(d.doc) || {}).rev;
  const cell = (pi, si, k, v, base) => { const ch = base !== undefined && String(v ?? "") !== String(base ?? ""); return `<td><input class="tpc ${ch ? "chg" : ""}" data-p="${pi}" data-s="${si}" data-k="${k}" value="${esc(v ?? "")}" ${base !== undefined ? `data-b="${esc(base ?? "")}"` : ""} ${ch ? `title="เดิม: ${esc(base ?? "-")}"` : ""} inputmode="decimal"></td>`; };
  modal(`<h2>${d.parsed ? "ตรวจค่าที่อ่านจาก PDF" : "แก้ไขค่าโปรแกรม"}</h2>
    ${d.src ? `<div class="tpfile">${I("doc")}<div><b>${esc(d.src)}</b><span>${d.doc ? `อ่านได้เป็นเอกสาร <b>${esc(d.doc)}</b>${d.rev ? ` Rev.${esc(d.rev)}` : ""}${d.title ? ` · ${esc(d.title)}` : ""}` : `<em>อ่านรหัสเอกสารจากไฟล์ไม่เจอ — พิมพ์รหัสในช่อง เอกสาร ด้านล่าง</em>`}</span></div></div>` : ""}
    <div class="tpmeta"><label class="f"><span class="lab">เอกสาร</span><input id="tpDoc" value="${esc(d.doc)}" placeholder="TP002-N"></label>
      <label class="f"><span class="lab">Rev.</span><input id="tpRev" value="${esc(d.rev)}" inputmode="numeric"></label>
      <label class="f"><span class="lab">วันที่ประกาศใช้</span><input id="tpEff" value="${esc(d.eff)}" placeholder="18/06/69"></label>
      <label class="f"><span class="lab">Plant</span><select id="tpPlant">${plantsList().map(pl => `<option ${pl === d.plant ? "selected" : ""}>${esc(pl)}</option>`).join("")}</select></label>
      <label class="f wide"><span class="lab">หม้อที่ใช้ (คั่นด้วย ,)</span><input id="tpRet" value="${esc(d.retorts)}" placeholder="RP01, RP02"></label></div>
    <div class="tpsum">${d.doc ? `เทียบกับค่าปัจจุบัน${oldRev ? ` (Rev.${esc(oldRev)})` : ""}: ` : ""}<b>${d.progs.length} โปรแกรม</b> · <span class="c">เปลี่ยน ${r.chg}</span> · <span class="n">ใหม่ ${r.add}</span> · เหมือนเดิม ${r.same}
      ${r.miss.length ? `<div class="tpmiss">ไม่พบใน PDF: ${r.miss.map(no => `<label><input type="checkbox" data-keep="${esc(no)}" ${d.keep[no] !== false ? "checked" : ""}> เก็บโปรแกรม ${esc(no)}</label>`).join("")}</div>` : ""}</div>
    ${d.parsed && !d.progs.length ? `<div class="alert a-warn">${I("alert")}<div>อ่านตารางค่าควบคุมไม่พบ (รูปแบบเอกสารอาจต่างจากที่รองรับ) · เพิ่มโปรแกรมแล้วใส่ค่าเองได้</div></div>` : ""}
    <div class="tplist">${d.progs.map((p, pi) => { const c = cur.get(p.no);
      return `<div class="tpp ${!c ? "isnew" : ""}"><div class="tph"><label>โปรแกรม <input class="tpno" data-pno="${pi}" value="${esc(p.no)}"></label>${!c ? `<span class="tag">ใหม่</span>` : ""}
        <input class="tpnote" data-pnote="${pi}" value="${esc(p.note)}" placeholder="หมายเหตุ เช่น เฉพาะ RP01-RP04"><input class="tpret" data-pret="${pi}" value="${esc(p.retorts)}" placeholder="หม้อ (ว่าง = ทุกหม้อของเอกสาร)" title="ใช้กับหม้อไหน (ว่าง = ทุกหม้อของเอกสาร)"><button class="ghost sm" data-pdel="${pi}">ลบ</button></div>
        ${!c ? (() => { const n = tpNear(p); return n ? `<div class="tpnear">${n.diff ? "ค่าใกล้เคียง" : "ค่าตรงกับ"} <b>${esc(n.c.doc)} โปรแกรม ${esc(n.c.no)}</b>${n.c.note ? ` (${esc(n.c.note)})` : ""}${n.diff ? ` · ต่าง ${n.diff} ช่อง` : ""}${!/^\d+$/.test(p.no) ? ` <button class="ghost sm" data-pusen="${pi}" data-n="${esc(n.c.no)}">ใช้เลข ${esc(n.c.no)}</button>` : ""}</div>` : (!/^\d+$/.test(p.no) ? `<div class="tpnear">อ่านเลขโปรแกรมไม่เจอ — พิมพ์เลขโปรแกรมตามเอกสารในช่อง ${esc(p.no)}</div>` : ""); })() : ""}
        <div class="tscroll"><table class="tbl tpt"><thead><tr><th>#</th><th>ช่วง</th><th>อุณหภูมิ °C</th><th>เวลา (นาที)</th><th>ความดัน Bar</th><th>Holding</th><th></th></tr></thead><tbody>
        ${p.steps.map((s, si) => { const b = c ? c.steps[si] : null;
          return `<tr><td class="n">${si + 1}</td><td><select class="tpc ${b && b[0] !== s[0] ? "chg" : ""}" data-p="${pi}" data-s="${si}" data-k="0">${Object.entries(PHASE).map(([k, l]) => `<option value="${k}" ${s[0] === k ? "selected" : ""}>${l}</option>`).join("")}</select></td>
            ${cell(pi, si, 1, s[1], b ? b[1] : c ? "" : undefined)}${cell(pi, si, 2, s[2], b ? b[2] : c ? "" : undefined)}${cell(pi, si, 3, s[3], b ? b[3] : c ? "" : undefined)}${cell(pi, si, 4, s[4], b ? (b[4] ?? "") : c ? "" : undefined)}
            <td><button class="ghost sm" data-sdel="${pi}.${si}" aria-label="ลบแถว">×</button></td></tr>`; }).join("")}
        ${c && c.steps.length > p.steps.length ? `<tr><td colspan="7" class="sub" style="color:var(--bad)">ค่าเดิมมี ${c.steps.length} ขั้น · PDF มี ${p.steps.length} ขั้น</td></tr>` : ""}
        </tbody></table></div><button class="ghost sm" data-sadd="${pi}">+ เพิ่มขั้นตอน</button></div>`; }).join("")}</div>
    <button class="blk" id="tpAddP" style="margin-top:8px">+ เพิ่มโปรแกรม</button>
    <label class="tpok"><input type="checkbox" id="tpOk" ${d.ok ? "checked" : ""}> ตรวจค่าทุกช่องเทียบกับเอกสาร PDF แล้ว (ช่องสีเหลือง = ต่างจากค่าเดิม)</label>
    ${(TPD.queue || []).length ? `<p class="sub" style="margin:10px 0 0">เหลืออีก ${TPD.queue.length} ไฟล์: ${TPD.queue.map(f => esc(f.name)).join(", ")}</p>` : ""}
    <div class="row" style="margin-top:12px"><button class="blk" data-close>${(TPD.queue || []).length ? "หยุด" : "ยกเลิก"}</button>${(TPD.queue || []).length ? `<button class="blk" id="tpSkip">ข้ามไฟล์นี้</button>` : ""}<button class="blk pri" id="tpSave" ${d.ok ? "" : "disabled"}>ยืนยันและบันทึก</button></div>`, box => {
    const grab = () => { d.doc = box.querySelector("#tpDoc").value.trim().toUpperCase(); d.rev = box.querySelector("#tpRev").value.trim(); d.eff = box.querySelector("#tpEff").value.trim();
      d.plant = box.querySelector("#tpPlant").value; d.retorts = box.querySelector("#tpRet").value; };
    const redraw = () => { grab(); const y = box.scrollTop; tpModal(); const nb = $("#modalRoot .box"); if (nb) nb.scrollTop = y; };
    box.addEventListener("input", e => { const t = e.target;
      if (t.dataset.k != null) { d.progs[+t.dataset.p].steps[+t.dataset.s][+t.dataset.k] = t.value.trim();
        if (t.dataset.b != null) { const ch = t.value.trim() !== t.dataset.b; t.classList.toggle("chg", ch); t.title = ch ? `เดิม: ${t.dataset.b || "-"}` : ""; }
        if (d.ok) { d.ok = false; box.querySelector("#tpOk").checked = false; box.querySelector("#tpSave").disabled = true; } }
      else if (t.dataset.pno != null) d.progs[+t.dataset.pno].no = t.value.trim();
      else if (t.dataset.pnote != null) d.progs[+t.dataset.pnote].note = t.value;
      else if (t.dataset.pret != null) d.progs[+t.dataset.pret].retorts = t.value; });
    box.addEventListener("change", e => { const t = e.target;
      if (t.id === "tpOk") { d.ok = t.checked; box.querySelector("#tpSave").disabled = !t.checked; }
      else if (t.dataset.keep != null) d.keep[t.dataset.keep] = t.checked;
      else if (t.dataset.k === "0" || t.dataset.pno != null || t.id === "tpDoc") { d.ok = false; redraw(); } });
    box.addEventListener("click", async e => { const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.pusen != null) { d.progs[+b.dataset.pusen].no = b.dataset.n; d.ok = false; redraw(); }
      else if (b.dataset.pdel != null) { d.progs.splice(+b.dataset.pdel, 1); d.ok = false; redraw(); }
      else if (b.dataset.sdel) { const [pi, si] = b.dataset.sdel.split(".").map(Number); d.progs[pi].steps.splice(si, 1); d.ok = false; redraw(); }
      else if (b.dataset.sadd != null) { const st = d.progs[+b.dataset.sadd].steps, l = st[st.length - 1]; st.push([l ? l[0] : "come", "", "", "", ""]); d.ok = false; redraw(); }
      else if (b.id === "tpAddP") { d.progs.push({ no: "", note: "", retorts: "", steps: [["come", "", "", "", ""]] }); d.ok = false; redraw(); }
      else if (b.id === "tpSkip") { closeModal(); tpNext(); }
      else if (b.dataset.close != null) { TPD.queue = []; TPD.stat = null; }
      else if (b.id === "tpSave") { grab(); await tpSave(); } });
  }, "wide");
}
async function tpSave() {
  const d = TPD.d;
  if (!/^[A-Z]{2,6}\d{2,4}-[A-Z0-9]+$/.test(d.doc)) { toast("ใส่รหัสเอกสาร เช่น TP002-N"); return; }
  const nos = d.progs.map(p => p.no);
  if (nos.some(n => !/^\d{1,3}$/.test(n))) { toast("ใส่เลขโปรแกรมให้ครบ (ตัวเลข)"); return; }
  if (new Set(nos).size !== nos.length) { toast("เลขโปรแกรมซ้ำกัน"); return; }
  const num = v => v === "XX" || (v !== "" && !isNaN(+v));
  for (const p of d.progs) for (const [i, s] of p.steps.entries())
    if (!num(s[1]) || !num(s[2]) || !num(s[3]) || (s[4] !== "" && !num(s[4]))) { toast(`โปรแกรม ${p.no} ขั้นที่ ${i + 1}: ใส่ตัวเลขให้ครบ`); return; }
  const rets = d.retorts.split(",").map(x => x.trim().toUpperCase()).filter(Boolean).map(r => d.plant === "PF2" ? toRC(r) : r);
  const noRet = d.progs.filter(p => !String(p.retorts || "").trim()).map(p => p.no);
  if (!rets.length && noRet.length) { toast(`ใส่ "หม้อที่ใช้" ก่อน (โปรแกรม ${noRet.join(", ")} ยังไม่ผูกกับหม้อไหน) เช่น RP05, RP06`); const i = $("#tpRet"); if (i) { i.focus(); i.classList.add("err"); } return; }
  const keepOld = tpCur(d.doc).filter(p => !nos.includes(String(p.no)) && d.keep[String(p.no)] !== false)
    .map(p => ({ no: String(p.no), note: p.note, retorts: p.retorts, steps: p.steps }));
  const progs = [...d.progs.map(p => { const hold = p.steps.some(s => s[4] !== ""); return { no: p.no, note: p.note.trim(), retorts: String(p.retorts || "").split(",").map(x => x.trim().toUpperCase()).filter(Boolean).map(r => d.plant === "PF2" ? toRC(r) : r), steps: p.steps.map(s => hold ? s.slice(0, 5) : s.slice(0, 4)) }; }), ...keepOld];
  const prev = S.config.progDocs;
  const prevIso = S.config.isoDocs;
  S.config.progDocs = { ...progOv(), [d.doc]: { doc: d.doc, rev: d.rev, eff: d.eff, title: d.title, plant: d.plant, retorts: rets, progs, by: S.user, at: Date.now(), src: d.src } };
  if (isoOf(d.doc)) S.config.isoDocs = isoDocs().map(x => x.doc === d.doc ? { ...x, rev: d.rev || x.rev, eff: d.eff || x.eff } : x);
  if (await saveConfig()) { closeModal(); progCfgRef = null; if (TPD.stat) TPD.stat.saved++; toast(`บันทึกค่าโปรแกรม ${d.doc} Rev.${d.rev} แล้ว`); render(); tpNext(); }
  else { S.config.progDocs = prev; S.config.isoDocs = prevIso; }
}
function tpQueue(files) {
  const pdfs = [...files].filter(f => /\.pdf$/i.test(f.name) || f.type === "application/pdf");
  if (!pdfs.length) { toast("วางได้เฉพาะไฟล์ PDF"); return; }
  needEditPin("อัปเดตค่าโปรแกรมจาก PDF", () => { TPD.queue = pdfs.slice(1); TPD.stat = { n: pdfs.length, saved: 0, same: 0 }; tpUpload(pdfs[0]); });
}
function tpNext() {
  const f = (TPD.queue || []).shift(); if (f) { setTimeout(() => tpUpload(f), 150); return; }
  const st = TPD.stat; if (st && st.n > 1) toast(`อัปเดตครบ ${st.n} ไฟล์ · บันทึก ${st.saved} · ไม่เปลี่ยน ${st.same} · อ่านไม่ได้/ข้าม ${st.n - st.saved - st.same}`); TPD.stat = null;
}
async function tpUpload(file) {
  const fd = new FormData(); fd.append("file", file); if (S.pin) fd.append("pin", S.pin);
  toast("กำลังอ่านค่าจาก PDF…");
  try { const r = await fetch("/api/retort/tp/parse", { method: "POST", body: fd }); const j = await r.json().catch(() => ({}));
    if (!r.ok) { toast(`${file.name}: ${j.detail || "อ่าน PDF ไม่สำเร็จ"}`); tpNext(); return; }
    const cur = docOf(j.doc), dd = cur && (j.progs || []).length ? (() => { tpOpen(j, file.name, true); return tpDiff(); })() : null;
    if (dd && String(cur.rev) === String(j.rev || "") && !dd.chg && !dd.add) {  // โปรแกรมที่ไม่อยู่ใน PDF แต่เคยเลือก "เก็บไว้" ไม่นับ
      if (TPD.stat) TPD.stat.same++; toast(`${j.doc} Rev.${j.rev} ค่าตรงกับในแอปแล้ว — ข้าม`); tpNext(); return; }
    tpOpen(j, file.name); }
  catch (e) { toast("อ่าน PDF ไม่สำเร็จ: " + e.message); }
}
function tpManualPick() {
  const docs = TP_DOCS.map(d => d.doc);
  modal(`<h2>แก้ไขค่าโปรแกรมเอง</h2><p class="sub" style="margin:2px 0 10px">เลือกเอกสาร (เริ่มจากค่าปัจจุบัน) หรือพิมพ์รหัสเอกสารใหม่</p>
    <input id="tpmDoc" list="tpmList" placeholder="TP002-N"><datalist id="tpmList">${docs.map(x => `<option value="${esc(x)}">`).join("")}</datalist>
    <div class="row" style="margin-top:12px"><button class="blk" data-close>ยกเลิก</button><button class="blk pri" id="tpmGo">ถัดไป</button></div>`, box => {
    box.querySelector("#tpmGo").onclick = () => { const doc = box.querySelector("#tpmDoc").value.trim().toUpperCase(); if (!doc) return;
      const cur = docOf(doc) || {}; tpOpen({ doc, rev: cur.rev || "", eff: cur.eff || "", progs: tpCur(doc).map(p => ({ no: p.no, note: p.note, steps: p.steps })) }, ""); };
  });
}
function isoCard() {
  const L = isoDocs().slice().sort((a, b) => NUM_CMP(a.doc, b.doc));
  const app = new Map(TP_DOCS.map(d => [d.doc, d]));
  return `<div class="card">${sec("doc", `เอกสาร ISO Master (${L.length})`, "เปิดไฟล์ PDF จากระบบ ISO โดยตรง · ต้องล็อกอินบัญชีบริษัทในเครื่อง", `<span class="row" style="gap:6px;flex-wrap:wrap;justify-content:flex-end">${L.length ? `<button class="sm pri" id="isoAll">${I("download")}โหลด PDF ทั้งหมดแล้วอัปเดต</button>` : ""}<button class="ghost sm" id="isoEdit">${I("pen")}วางลิงก์ / แก้ไข</button></span>`)}
    ${L.length ? `<div class="isolist">${L.map(x => { const a = app.get(x.doc), diff = a && x.rev && a.rev !== x.rev;
      return `<div class="isorow"><div class="b"><b>${esc(x.doc)}</b><span class="sub">${x.rev ? `Rev.${esc(x.rev)}` : ""}${x.eff ? ` · ประกาศใช้ ${esc(x.eff)}` : ""}${a ? ` · ${esc(a.title)}` : ""}</span>
        ${diff ? `<span class="isowarn">ค่าในแอปเป็น Rev.${esc(a.rev)} — ตรวจสอบกับเอกสารล่าสุด</span>` : ""}</div>
        <a class="isolink" href="${esc(x.url)}" target="_blank" rel="noopener">${I("doc")}เปิด PDF</a></div>`; }).join("")}</div>`
      : `<p class="sub" style="margin:4px 0 0">ยังไม่มีลิงก์ · กด <b>วางลิงก์ / แก้ไข</b> แล้ววางลิงก์ไฟล์จาก ISO Master (วางทีละหลายลิงก์ได้)</p>`}</div>`;
}
// ดาวน์โหลดทุกไฟล์ผ่านเบราว์เซอร์ที่ล็อกอินบริษัทไว้ (แอปดึงเองไม่ได้) → ลากทั้งหมดกลับมาวาง
const isoDl = u => u + (u.includes("?") ? "&" : "?") + "download=1";
function openIsoAll() {
  // เบราว์เซอร์ยอมให้เปิด/ดาวน์โหลดได้ 1 ไฟล์ต่อการกด 1 ครั้ง (เปิดหลายแท็บพร้อมกันจะถูกบล็อกเป็นป๊อปอัป) → กดปุ่มเดิมไปเรื่อย ๆ
  const L = isoDocs().slice().sort((a, b) => NUM_CMP(a.doc, b.doc));
  const got = new Set();
  modal(`<h2>โหลด PDF ทั้งหมดแล้วอัปเดต</h2>
    <ol class="isosteps"><li>กดปุ่มด้านล่าง<b>ทีละครั้ง</b> กด 1 ครั้ง = ดาวน์โหลด 1 ไฟล์ ด้วยบัญชีบริษัทที่ล็อกอินไว้ (กดซ้ำได้เรื่อย ๆ จนครบ)</li>
      <li>ครบแล้ว เปิดโฟลเดอร์ Downloads เลือกไฟล์ทั้งหมด แล้ว<b>ลากมาวางที่หน้านี้</b></li>
      <li>ระบบอ่านทีละไฟล์ · ค่าไม่เปลี่ยนข้ามให้เอง · ที่เปลี่ยนให้ตรวจแล้วกดยืนยัน</li></ol>
    <a class="blk pri isonext" id="isoGo" target="_blank" rel="noopener"></a>
    <p class="sub" style="margin:8px 0 0">ถ้ากดแล้วเปิดเป็นหน้า PDF แทนการดาวน์โหลด ให้กด ดาวน์โหลด (⤓) ที่มุมขวาบนของหน้านั้น · ถ้าขึ้นหน้าล็อกอิน ให้ล็อกอิน Thai Union ก่อน แล้วกดใหม่</p>
    <div class="isolist" style="margin-top:10px">${L.map(x => `<div class="isorow sm"><div class="b"><b>${esc(x.doc)}</b><span class="sub">${x.rev ? "Rev." + esc(x.rev) : ""}</span></div>
      <a class="isolink" href="${esc(isoDl(x.url))}" target="_blank" rel="noopener" data-iso="${esc(x.doc)}">${I("download")}ดาวน์โหลด</a><a class="isolink" href="${esc(x.url)}" target="_blank" rel="noopener" title="เปิดดูในเบราว์เซอร์">เปิดดู</a></div>`).join("")}</div>
    <div class="row" style="margin-top:12px"><button class="blk" data-close>ปิด</button></div>`, box => {
    const go = box.querySelector("#isoGo");
    const next = () => { const x = L.find(y => !got.has(y.doc));
      if (!x) { go.removeAttribute("href"); go.classList.add("fin"); go.innerHTML = `${I("check")}ครบ ${L.length} ไฟล์แล้ว · ลากไฟล์จาก Downloads มาวางที่หน้านี้`; return; }
      go.href = isoDl(x.url); go.dataset.doc = x.doc; go.innerHTML = `${I("download")}ดาวน์โหลดไฟล์ถัดไป (${got.size + 1}/${L.length}): ${esc(x.doc)}`; };
    const mark = doc => { got.add(doc); const r = box.querySelector(`[data-iso="${CSS.escape(doc)}"]`); if (r) r.classList.add("done"); };
    go.onclick = e => { if (!go.getAttribute("href")) { e.preventDefault(); closeModal(); return; } const d = go.dataset.doc; setTimeout(() => { mark(d); next(); }, 50); };
    box.querySelectorAll("[data-iso]").forEach(a => a.addEventListener("click", () => setTimeout(() => { mark(a.dataset.iso); next(); }, 50)));
    next();
  });
}
function openIsoEditor(done) {
  const cur = isoDocs();
  modal(`<h2>เอกสาร ISO Master</h2><p class="sub" style="margin:2px 0 10px">วางลิงก์ไฟล์ PDF ทีเดียวหลายอันได้ (หรือคัดลอกทั้งตารางมาวาง) ระบบอ่านรหัสเอกสารและ Rev. จากชื่อไฟล์ให้เอง</p>
    <textarea id="isoIn" rows="5" placeholder="https://thaiunion.sharepoint.com/.../MAIN_TP002-N%20(ISO)%20Re.36.pdf"></textarea>
    <p class="sub" id="isoMsg" style="min-height:20px;margin:6px 0"></p>
    <div id="isoCur">${cur.length ? cur.slice().sort((a, b) => NUM_CMP(a.doc, b.doc)).map(x => `<div class="isorow sm"><div class="b"><b>${esc(x.doc)}</b><span class="sub">${x.rev ? "Rev." + esc(x.rev) : ""}${x.eff ? " · " + esc(x.eff) : ""}</span></div><button class="ghost sm" data-isodel="${esc(x.doc)}">ลบ</button></div>`).join("") : ""}</div>
    <div class="row" style="margin-top:12px"><button class="blk" data-close>ปิด</button><button class="blk pri" id="isoSave">บันทึก</button></div>`, box => {
    let html = ""; const inp = box.querySelector("#isoIn"), msg = box.querySelector("#isoMsg"), del = new Set();
    const preview = () => { const n = isoParse(inp.value, html); msg.innerHTML = inp.value.trim() ? (n.length ? `พบ ${n.length} เอกสาร: <b>${n.map(x => esc(x.doc) + (x.rev ? " Rev." + esc(x.rev) : "")).join(", ")}</b>` : `<span style="color:var(--bad)">ไม่พบลิงก์เอกสาร (ต้องเป็นลิงก์ https)</span>`) : ""; };
    inp.addEventListener("paste", e => { html = e.clipboardData.getData("text/html") || ""; setTimeout(preview, 0); });
    inp.addEventListener("input", preview);
    box.querySelector("#isoCur").onclick = e => { const b = e.target.closest("[data-isodel]"); if (!b) return; del.add(b.dataset.isodel); b.closest(".isorow").remove(); };
    box.querySelector("#isoSave").onclick = async () => {
      const add = isoParse(inp.value, html);
      if (inp.value.trim() && !add.length) { preview(); return; }
      const m = new Map(cur.filter(x => !del.has(x.doc)).map(x => [x.doc, x]));
      add.forEach(x => m.set(x.doc, { ...(m.get(x.doc) || {}), ...x, eff: x.eff || (m.get(x.doc) || {}).eff || "" }));
      const prev = S.config.isoDocs; S.config.isoDocs = [...m.values()];
      if (await saveConfig()) { closeModal(); toast(add.length ? `บันทึกลิงก์ ${add.length} เอกสารแล้ว` : "บันทึกแล้ว"); done(); } else S.config.isoDocs = prev;
    };
  });
}
function viewProgs() {
  const f = S.pf || (S.pf = { rt: lsGet("rt_pf_rt", ""), q: "", open: "" });
  const rets = [...new Set(TP_PROGS.flatMap(p => p.retorts))].sort(byRetort);
  if (f.rt && !rets.includes(f.rt)) f.rt = "";
  const L = TP_PROGS.filter(p => (!f.rt || p.retorts.includes(f.rt)) && (!f.q || p.no === f.q.trim()))
    .sort((a, b) => (+a.no - +b.no) || a.doc.localeCompare(b.doc));
  let h = `<div class="alert a-info">${I("info")}<div>ค่าควบคุมจากเอกสาร Thermal Process Specification (SQCTP001) · เลือกหม้อเพื่อดูเฉพาะโปรแกรมที่ใช้กับหม้อนั้น แล้วกดโปรแกรมเพื่อดูค่า</div></div>
    <div class="retbar"><span class="lab" style="margin:0 0 6px 2px">หม้อ</span><div class="retscroll"><button class="chip ${!f.rt ? "on" : ""}" data-prt="">ทุกหม้อ</button>${rets.map(r => `<button class="chip ${f.rt === r ? "on" : ""}" data-prt="${r}">${r}</button>`).join("")}</div></div>
    <div class="row" style="margin-bottom:12px"><input id="pq" inputmode="numeric" value="${esc(f.q)}" placeholder="ค้นหาเลขโปรแกรม เช่น 7"></div>
    <div class="card">${sec("thermo", `โปรแกรม (${L.length})`, f.rt ? `ที่ใช้กับ ${f.rt}${plantOfRetort(f.rt) ? " · " + plantOfRetort(f.rt) : ""}` : "ทุกเอกสาร")}
    ${L.length ? L.map(p => { const k = progKey(p), d = docOf(p.doc) || {}, op = f.open === k;
      const cook = [...new Set(p.steps.filter(s => s[0] === "cook").map(s => s[1]))].join("/");
      return `<div class="pgrow ${op ? "open" : ""}"><button class="pgh" data-popen="${esc(k)}"><span class="pno">${esc(p.no)}</span><span class="b"><b>${esc(p.doc)} <small>Rev.${esc(d.rev || "")}</small></b><span class="meta">${esc(p.retorts.join(", "))} · Cooking ${esc(cook)} °C${p.note ? " · " + esc(p.note) : ""}</span></span>${I(op ? "up" : "down")}</button>${op ? specTable(p) : ""}</div>`; }).join("") : `<p class="sub">ไม่พบโปรแกรม</p>`}</div>`;
  $("#main").innerHTML = h + tpCard() + isoCard();
  const m = $("#main");
  m.onclick = e => { const b = e.target.closest("button"); if (!b) return;
    if (b.id === "tpManual") needEditPin("แก้ไขค่าโปรแกรม", tpManualPick);
    else if (b.dataset.tpedit) needEditPin("แก้ไขค่าโปรแกรม", () => tpEditDoc(b.dataset.tpedit));
    else if (b.dataset.tprev) needEditPin("ใช้ค่าเดิมในแอป", () => confirmBox(`เลิกใช้ค่าที่อัปเดตของ ${b.dataset.tprev}?`, async () => {
      const prev = S.config.progDocs, ov = { ...progOv() }; delete ov[b.dataset.tprev]; S.config.progDocs = ov;
      if (await saveConfig()) { progCfgRef = null; toast("กลับไปใช้ค่าเดิมแล้ว"); render(); } else S.config.progDocs = prev; }));
    else if (b.id === "isoAll") needEditPin("อัปเดตจาก PDF ทั้งหมด", openIsoAll);
    else if (b.id === "isoEdit") needEditPin("แก้ไขลิงก์เอกสาร ISO Master", () => openIsoEditor(() => { const y = window.scrollY; viewProgs(); window.scrollTo(0, y); }));
    else if (b.dataset.prt != null) { f.rt = b.dataset.prt; lsSet("rt_pf_rt", f.rt); f.open = ""; viewProgs(); }
    else if (b.dataset.popen) { f.open = f.open === b.dataset.popen ? "" : b.dataset.popen; const y = window.scrollY; viewProgs(); window.scrollTo(0, y); } };
  m.onchange = e => { if (e.target.id === "tpFile") { const fs = [...e.target.files]; e.target.value = ""; if (fs.length) tpQueue(fs); } };
  m.oninput = e => { if (e.target.id === "pq") { f.q = e.target.value; clearTimeout(S.pqT); S.pqT = setTimeout(() => { viewProgs(); const q = $("#pq"); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }, 300); } };
}

