/* ---------- ฟอร์ม 4.HP: ทะเบียนสินค้า / HP / SID (เฉพาะบัญชี RD / TP) · เพิ่ม/แก้ไข/คัดลอก/ลบ · นำเข้า-ส่งออก Excel ---------- */
const HP_GROUPS = [
  ["คำขอจาก TP", "#2563eb", [["plant", "Plant", "text"], ["tpDate", "วันที่ TP ส่งคำขอ", "date"], ["comDate", "Com. Date", "date"], ["status", "Project status", "list"],
    ["tpPic", "TP PIC", "list"], ["customer", "Customer / Destination", "list", 2], ["needSid", "Need SID number", "yn"], ["project", "Project #", "list"], ["rdPic", "RD PIC", "list"], ["item", "Item #", "text"]]],
  ["ผลิตภัณฑ์", "#f97316", [["product", "Product name (TP request)", "text", 2], ["label", "Label name", "text", 2], ["formula", "Formula code", "text"],
    ["code16", "Code 16 digit", "text"], ["code18", "Code 18 digit (USA only)", "text"], ["pack", "Pack.", "list"], ["size", "Size", "list"]]],
  ["HP / รายงาน", "#059669", [["refQrhp", "REF. QRHP #", "text"], ["report", "Report", "yn"], ["sterTable", "ตารางฆ่าเชื้อ", "yn"], ["update", "Update", "date"]]],
  ["SID (FDA)", "#7c3aed", [["fdaSize", "FDA size (L×W×TH)", "text", 2], ["sidName", "SID name", "list"], ["sidNumber", "SID number", "text"], ["sidDate", "SID filed date", "date"],
    ["mdc", "MDC", "yn"], ["jumble", "Jumble load", "yn"], ["sidTable", "ตาราง SID", "list"]]]];
const HP_F = HP_GROUPS.flatMap(g => g[2].map(f => ({ k: f[0], l: f[1], t: f[2], w: f[3] || 1, g: g[0], c: g[1] })));
const HP_STATUS = ["Completed", "In progress", "Waiting", "On hold", "Cancelled"];
const HP = { items: [], loaded: false, at: 0, q: "", st: "all", busy: false };
const hpDate = v => /^\d{4}-\d{2}-\d{2}$/.test(v || "") ? dmy(v) : (v || "");
const hpStCls = s => { const t = String(s || "").toLowerCase(); return t.startsWith("complete") ? "ok" : t.startsWith("cancel") ? "x" : t ? "wait" : ""; };
async function hpLoad(silent) {
  try { const r = await api("/api/retort/hp"); HP.items = r.items || []; HP.loaded = true; HP.at = Date.now(); }
  catch (e) { HP.loaded = true; HP.err = e.status === 403 ? "ฟอร์ม HP: เฉพาะบัญชีแผนก RD และ TP" : e.status === 401 ? "เข้าสู่ระบบด้วยบัญชี RD / TP ก่อน" : "โหลดไม่สำเร็จ: " + e.message; }
  if (S.view === "hp" && !$("#modalRoot").innerHTML) viewHP(silent);
}
function hpShown() {
  const q = HP.q.trim().toLowerCase();
  return HP.items.filter(x => (HP.st === "all" || (HP.st === "done" ? hpStCls(x.status) === "ok" : hpStCls(x.status) !== "ok"))
    && (!q || HP_F.some(f => String(x[f.k] || "").toLowerCase().includes(q))));
}
function viewHP(silent) {
  const m = $("#main");
  if (!hpOk() && S.role !== "hp") { m.innerHTML = `<div class="card"><h2>ฟอร์ม HP</h2><p class="sub">แถบนี้สำหรับบัญชีแผนก RD และ TP เท่านั้น</p></div>`; return; }
  if (!HP.loaded) { m.innerHTML = `<div class="card"><p class="sub">กำลังโหลด…</p></div>`; hpLoad(); return; }
  if (HP.err) { m.innerHTML = `<div class="card"><h2>ฟอร์ม HP</h2><p class="sub">${esc(HP.err)}</p></div>`; HP.err = ""; HP.loaded = false; return; }
  if (!silent && Date.now() - HP.at > 30000) hpLoad(true);
  const A = HP.items, nOk = A.filter(x => hpStCls(x.status) === "ok").length, L = hpShown();
  const kpi = (k, l, n, c) => `<button class="hp-k ${HP.st === k ? "on" : ""}" data-hps="${k}" style="--c:${c}"><b>${n}</b><span>${l}</span></button>`;
  const keep = document.activeElement && document.activeElement.id === "hpQ" ? [document.activeElement.selectionStart, document.activeElement.selectionEnd] : null;
  m.innerHTML = `<div class="hp">
    <div class="hp-hero"><span class="ic">${I("doc")}</span><div class="t"><small>FORM 4.HP · RD / TP</small><h2>ทะเบียนสินค้า · HP · SID</h2><p>บันทึกคำขอจาก TP ข้อมูลผลิตภัณฑ์ รายงาน HP และ SID ของแต่ละสินค้า${MY.acct ? ` · ${esc(MY.acct.name)} (${esc(MY.acct.dept)})` : ""}</p></div>
      <div class="hp-acts"><button class="hp-new" id="hpNew">${I("plus")}เพิ่มรายการ</button><button class="hp-b" id="hpImp" title="นำเข้าจากไฟล์ Excel (ชีต 4.HP)">${I("download")}นำเข้า Excel</button><a class="hp-b" href="/api/retort/hp/export.xlsx" title="ส่งออกเป็นไฟล์ Excel แบบชีต 4.HP">${I("up")}ส่งออก Excel</a>
      ${S.role === "hp" ? `<button class="hp-b" id="hpPin" title="มีรหัสหน้า Retort? ใส่รหัสเพื่อเห็นแถบอื่นด้วย">${I("settings")}ใส่รหัส Retort</button>` : ""}</div></div>
    <div class="hp-bar"><label class="hp-s">${I("search")}<input id="hpQ" type="search" value="${esc(HP.q)}" placeholder="ค้นหา สินค้า / Formula / Customer / Project / SID / QRHP" autocomplete="off"></label>
      <div class="hp-kpis">${kpi("all", "ทั้งหมด", A.length, "#1e3a8a")}${kpi("wait", "ยังไม่ Completed", A.length - nOk, "#d97706")}${kpi("done", "Completed", nOk, "#047857")}</div><button class="ghost sm" id="hpRef">${I("up")}รีเฟรช</button></div>
    ${L.length ? `<p class="hp-cnt">แสดง ${L.length} จาก ${A.length} รายการ · เลื่อนตารางซ้าย-ขวาเพื่อดูทุกคอลัมน์ · แตะแถวเพื่อแก้ไข</p>
      <div class="hp-tw"><table class="hp-t"><thead><tr class="g"><th colspan="2"></th>${HP_GROUPS.map(g => `<th colspan="${g[2].length}" style="--c:${g[1]}">${g[0]}</th>`).join("")}<th></th></tr>
        <tr><th class="n">No</th><th class="ac0"></th>${HP_F.map(f => `<th style="--c:${f.c}">${esc(f.l)}</th>`).join("")}<th></th></tr></thead><tbody>
        ${L.map(x => `<tr data-hpedit="${x.id}"><td class="n">${x.no || ""}</td><td class="ac0"><button class="ghost sm" data-hpcopy="${x.id}" title="คัดลอกเป็นรายการใหม่">⧉</button></td>${HP_F.map(f => {
          const v = x[f.k] || "";
          if (f.k === "status") return `<td><span class="hp-st ${hpStCls(v)}">${esc(v || "-")}</span></td>`;
          if (f.t === "yn") return `<td class="c"><span class="hp-yn ${v === "Y" ? "y" : v === "N" ? "n" : ""}">${esc(v || "-")}</span></td>`;
          return `<td class="${f.t === "date" ? "nw" : f.w > 1 ? "wd" : ""}">${esc(f.t === "date" ? hpDate(v) : v) || `<span class="mu">-</span>`}</td>`; }).join("")}
          <td class="ac"><button class="ghost sm bad" data-hpdel="${x.id}" title="ลบ">${I("trash")}</button></td></tr>`).join("")}</tbody></table></div>`
      : `<div class="hp-empty"><span class="ic">${I("doc")}</span><b>${A.length ? "ไม่พบรายการตามตัวกรอง" : "ยังไม่มีรายการ"}</b><p>${A.length ? "ลองล้างคำค้นหา" : "กด <b>เพิ่มรายการ</b> หรือ <b>นำเข้า Excel</b> (ชีต 4.HP) เพื่อเริ่มต้น"}</p></div>`}</div>`;
  if (keep) { const q = $("#hpQ"); q.focus(); try { q.setSelectionRange(keep[0], keep[1]); } catch {} }
  m.oninput = e => { if (e.target.id === "hpQ") { HP.q = e.target.value; clearTimeout(hpQT); hpQT = setTimeout(() => viewHP(true), 220); } };
  m.onchange = null;
  m.onclick = e => { const b = e.target.closest("button,[data-hpedit]"); if (!b) return; const d = b.dataset;
    if (d.hps) { HP.st = d.hps; viewHP(true); }
    else if (b.id === "hpNew") hpEdit(null);
    else if (b.id === "hpImp") hpImport();
    else if (b.id === "hpPin") showLock(true);
    else if (b.id === "hpRef") { toast("กำลังโหลด…"); hpLoad(true); }
    else if (d.hpcopy) hpEdit(d.hpcopy, true);
    else if (d.hpdel) hpDelete(d.hpdel);
    else if (d.hpedit) hpEdit(d.hpedit); };
}
let hpQT = 0;
function hpEdit(id, copy) {
  const old = id ? HP.items.find(x => x.id === id) : null;
  if (id && !old) return;
  const d = old ? JSON.parse(JSON.stringify(old)) : { plant: "SK", status: "In progress" };
  if (copy) { d.id = ""; d.no = 0; d.status = "In progress"; ["product", "label", "formula", "code16", "code18"].forEach(k => d[k] = ""); d.item = /^\d+$/.test(old.item || "") ? String(+old.item + 1) : ""; }
  const opts = k => [...new Set((k === "status" ? HP_STATUS : []).concat(HP.items.map(x => x[k]).filter(Boolean)))].slice(0, 60);
  const fld = f => {
    const v = d[f.k] || "", lab = `<span class="lab">${esc(f.l)}</span>`;
    if (f.t === "yn") return `<div class="f"><span class="lab">${esc(f.l)}</span><div class="seg hp-ynseg">${[["Y", "Y"], ["N", "N"], ["", "–"]].map(([o, l]) => `<button type="button" data-hpyn="${f.k}" data-v="${o}" class="${v === o ? "on" : ""}">${l}</button>`).join("")}</div></div>`;
    if (f.t === "date") { const iso = /^\d{4}-\d{2}-\d{2}$/.test(v); return `<label class="f">${lab}<span class="hp-dw"><input type="date" data-hpk="${f.k}" value="${iso ? v : ""}">${!iso && v ? `<em title="ค่าเดิมในไฟล์">${esc(v)}</em>` : ""}</span></label>`; }
    return `<label class="f ${f.w > 1 ? "w2" : ""}">${lab}<input data-hpk="${f.k}" value="${esc(v)}" ${f.t === "list" ? `list="hpL_${f.k}"` : ""} autocomplete="off">${f.t === "list" ? `<datalist id="hpL_${f.k}">${opts(f.k).map(o => `<option value="${esc(o)}">`).join("")}</datalist>` : ""}</label>`;
  };
  modal(`<h2>${copy ? "คัดลอกเป็นรายการใหม่" : old ? `แก้ไขรายการ No. ${old.no || ""}` : "เพิ่มรายการใหม่ (4.HP)"}</h2>
    ${old && !copy ? `<p class="sub" style="margin:2px 0 10px">แก้ไขล่าสุดโดย ${esc(old.by || "-")}${old.byDept ? ` (${esc(old.byDept)})` : ""}</p>` : copy ? `<p class="sub" style="margin:2px 0 10px">คัดลอกข้อมูลโครงการ/ลูกค้า/HP/SID มาให้แล้ว · กรอกข้อมูลสินค้าตัวใหม่</p>` : ""}
    <div class="hp-fm">${HP_GROUPS.map(g => `<fieldset style="--c:${g[1]}"><legend>${g[0]}</legend><div class="hp-fg">${HP_F.filter(f => f.g === g[0]).map(fld).join("")}</div></fieldset>`).join("")}</div>
    <p class="sub" id="hpErr" style="color:var(--bad);min-height:20px;margin:8px 0 0"></p>
    <div class="row" style="margin-top:6px"><button class="blk" data-close>ยกเลิก</button><button class="blk pri" id="hpSave">${I("check")}บันทึก</button></div>`, box => {
    const err = t => { box.querySelector("#hpErr").textContent = t || ""; };
    box.oninput = e => { const t = e.target; if (t.dataset.hpk) { d[t.dataset.hpk] = t.value; err(""); } };
    box.onchange = e => { const t = e.target; if (t.dataset.hpk) { d[t.dataset.hpk] = t.value; const em = t.parentNode.querySelector("em"); if (em && t.value) em.remove(); } };
    box.onclick = async e => { const b = e.target.closest("[data-hpyn],#hpSave"); if (!b) return;
      if (b.dataset.hpyn) { d[b.dataset.hpyn] = b.dataset.v; b.parentNode.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); return; }
      if (![d.product, d.project, d.customer, d.formula].some(v => String(v || "").trim())) { err("กรอกอย่างน้อย Product name / Project # / Customer หรือ Formula code"); return; }
      b.disabled = true; err("");
      try { const r = await jpost("/api/retort/hp", { item: d }); const i = HP.items.findIndex(y => y.id === r.item.id); if (i >= 0) HP.items[i] = r.item; else HP.items.push(r.item);
        HP.items.sort((a, c) => (a.no || 0) - (c.no || 0)); closeModal(); toast(old && !copy ? "บันทึกการแก้ไขแล้ว" : "เพิ่มรายการแล้ว"); viewHP(true); }
      catch (x) { b.disabled = false; err("บันทึกไม่สำเร็จ: " + x.message); } };
  }, "wide hpbox");
}
function hpDelete(id) {
  const x = HP.items.find(y => y.id === id); if (!x) return;
  confirmBox(`ลบรายการ No. ${x.no || ""} ${String(x.product || x.project || "").slice(0, 50)} ?`, async () => {
    try { await api(`/api/retort/hp/${id}`, { method: "DELETE" }); HP.items = HP.items.filter(y => y.id !== id); toast("ลบแล้ว"); } catch (e) { toast("ลบไม่สำเร็จ: " + e.message); }
    viewHP(true); });
}
function hpImport() {
  modal(`<h2>นำเข้าจาก Excel</h2><p class="sub" style="margin:4px 0 12px">เลือกไฟล์ .xlsx ที่มีชีต <b>4.HP</b> (หัวคอลัมน์แบบเดียวกับไฟล์ Form) · ระบบอ่านเฉพาะชีต 4.HP · รายการที่ Formula + Product + Project ซ้ำกับที่มีอยู่จะข้าม</p>
    <label class="blk pri" style="display:flex;justify-content:center;gap:8px">${I("download")}เลือกไฟล์ Excel<input type="file" id="hpFile" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden></label>
    <p class="sub" id="hpImpSt" style="min-height:22px;margin:10px 0 0"></p><div class="row" style="margin-top:6px"><button class="blk" id="hpImpX">ปิด</button></div>`, box => {
    box.querySelector("#hpImpX").onclick = () => { closeModal(); if (S.view === "hp") viewHP(true); };
    box.querySelector("#hpFile").onchange = async e => { const f = e.target.files[0]; e.target.value = ""; if (!f) return; const st = box.querySelector("#hpImpSt");
      st.textContent = "กำลังอ่านไฟล์…"; const fd = new FormData(); fd.append("file", f);
      try { const r = await fetch("/api/retort/hp/import", { method: "POST", body: fd }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.detail || r.statusText);
        st.innerHTML = `<b style="color:var(--ok)">นำเข้าสำเร็จ</b> · เพิ่ม ${j.added} รายการ${j.skipped ? ` · ข้าม (ซ้ำ) ${j.skipped}` : ""}`; await hpLoad(true); }
      catch (x) { st.innerHTML = `<span style="color:var(--bad)">นำเข้าไม่สำเร็จ: ${esc(x.message)}</span>`; } };
  });
}
