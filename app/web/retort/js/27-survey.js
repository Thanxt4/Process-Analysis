/* ---------- Retort Survey Filling Form: ข้อมูลอุปกรณ์ของหม้อแต่ละใบ (คอลัมน์ = เลขหม้อ) ---------- */
const SV_TABLES = [
  { no: 1, head: "The part of Retort", groups: [
    [["steam_inlet", "Steam Inlet size"], ["steam_spreader", "Steam Spreader size"], ["steam_hole", "Steam spreader Hole size"], ["steam_hole_n", "Number of hole steam spreader"]],
    [["water_inlet", "Water Inlet size"], ["water_spreader", "Water spreader size"], ["water_hole", "Water spreader Hole size"], ["water_hole_n", "Number of hole water spreader"], ["spray_pipe", "Spray water pipe size"], ["nozzle_hole", "Nozzle hole size"], ["nozzle_n", "Number of Nozzle per pipe"]],
    [["vent_pipe", "Vent pipe size"], ["air_pipe", "Air pipe size"], ["cool_pipe", "Cooling water pipe size"], ["drain_pipe", "Drain pipe size"]]] },
  { no: 2, head: "Circulation heating medium system", groups: [
    [["pump_brand", "Brand of Pump Motor Circulate"], ["pump_rpm", "Pump Model RPM"], ["pump_hp", "Pump Horse Power"], ["flow_model", "Flow meter Model"], ["flow_cal", " - Last Calibration"], ["flow_due", " - Due date"], ["press_rec", "Pressure record Model"]],
    [["mig", "MIG Thermometer (°C)/ TID"], ["mig_cal", " - Last Calibration/ Due date"], ["pgauge", "Pressure gauge ( Kg/cm2)"], ["pgauge_cal", " - Last Calibration/ Due date"], ["chart", "Chart recorder (°C)"], ["chart_cal", " - Last Calibration/ Due date"], ["pt100", "PT100/RTD"], ["pt100_cal", " - Last Calibration/ Due date"]]] }];
const SV_FIELDS = SV_TABLES.flatMap(t => t.groups.flat());
const SV_PER_PAGE = 12;
const SV = { items: [], loaded: false, cur: null, dirty: false, mode: "", ri: 0, pick: false };
async function svLoad() { try { const r = await api("/api/retort/surveys"); SV.items = r.items || []; SV.loaded = true; } catch (e) { if (e.status === 401) showLock(true); else toast("โหลด Survey ไม่สำเร็จ: " + e.message); SV.loaded = true; } if (S.view === "survey") viewSurvey(); }
const svMode = () => SV.mode || (innerWidth < 760 ? "one" : "grid");
const svFilled = c => Object.keys(c.v || {}).length;
function svNew() { SV.cur = { id: "", ref: "", date: todayISO(), rev: "", type: "WATER SPRAY RETORT", plant: plantsList()[0] || "PF1", note: "", cols: [] }; SV.dirty = false; SV.ri = 0; SV.pick = true; viewSurvey(); scrollTo(0, 0); }
function svOpen(id) { const x = SV.items.find(y => y.id === id); if (!x) return; SV.cur = JSON.parse(JSON.stringify(x)); SV.dirty = false; SV.ri = 0; SV.pick = false; viewSurvey(); scrollTo(0, 0); }
function svPrev(retort, skipId) { return SV.items.filter(x => x.id !== skipId).sort((a, b) => (b.date || "").localeCompare(a.date || "") || b.updatedAt - a.updatedAt).map(x => (x.cols || []).find(c => c.retort === retort && svFilled(c))).find(Boolean); }
/* หัวข้อย่อยของแต่ละกลุ่มในตาราง (ใช้แสดงบนจอ · แบบฟอร์มที่พิมพ์ยังเหมือนเดิม) */
const SV_GNAME = [[["ระบบสตีม", "Steam", "gauge"], ["ระบบน้ำ / สเปรย์", "Water", "drop"], ["ท่อ", "Pipes", "tool"]],
  [["ปั๊มหมุนเวียน · Flow meter", "Pump & flow", "gauge"], ["เครื่องมือวัด · สอบเทียบ", "Instruments", "thermo"]]];
const SV_TYPES = ["WATER SPRAY RETORT", "WATER IMMERSION RETORT", "STEAM RETORT", "STEAM AIR RETORT"];
const svPct = (n, t) => !t || !n ? 0 : Math.max(1, Math.min(100, Math.floor(n / t * 100)));  // กรอกแล้วอย่างน้อย 1 ช่อง = ไม่ขึ้น 0%
addEventListener("keydown", e => { if (e.key === "Escape" && SV.full && S.view === "survey" && !$("#modalRoot").innerHTML) { SV.full = false; viewSurvey(); } });
const svBar = p => `<span class="svx-bar"><i style="width:${p}%"></i></span>`;
function viewSurvey() {
  if (!SV.loaded) { $("#main").innerHTML = `<div class="card"><p class="sub">กำลังโหลด…</p></div>`; svLoad(); return; }
  const m = $("#main");
  if (!SV.cur) {
    const L = SV.items.slice().sort((a, b) => (b.date || "").localeCompare(a.date || "") || b.updatedAt - a.updatedAt);
    const card = x => { const rs = (x.cols || []).map(c => c.retort).filter(Boolean).sort(byRetort), full = (x.cols || []).reduce((a, c) => a + svFilled(c), 0), tot = rs.length * SV_FIELDS.length, p = svPct(full, tot);
      const dt = x.date ? new Date(x.date + "T00:00:00") : null;
      return `<button class="svx-card" data-svopen="${x.id}">
        <span class="svx-cal">${dt ? `<b>${dt.getDate()}</b><small>${dt.toLocaleDateString("th-TH", { month: "short" })} ${String(dt.getFullYear() + 543).slice(2)}</small>` : `<b>–</b><small>ไม่ระบุ</small>`}</span>
        <span class="svx-cb"><b>${esc(x.type || "Retort Survey")}</b>
          <span class="svx-tags">${x.plant ? `<span>${I("factory")}${esc(x.plant)}</span>` : ""}<span>${I("grid")}${rs.length} หม้อ${rs.length ? ` · ${esc(retRangeText(rs))}` : ""}</span>${x.ref ? `<span>Ref ${esc(x.ref)}</span>` : ""}${x.rev ? `<span>Rev.${esc(x.rev)}</span>` : ""}</span>
          <span class="svx-prog">${svBar(p)}<em class="${p >= 100 ? "ok" : ""}">${p >= 100 ? "ครบ" : p + "%"}</em></span>
          <small class="svx-by">${esc(x.by || x.createdBy || "")}${x.updatedAt ? ` · แก้ไข ${new Date(x.updatedAt).toLocaleDateString("th-TH")}` : ""}</small></span>${I("right")}</button>`; };
    m.innerHTML = `<div class="svx">
      <div class="svx-hero"><span class="ic">${I("tool")}</span><div class="t"><h2>Retort Survey</h2><p>ข้อมูลอุปกรณ์ของหม้อแต่ละใบ · กรอกทีละหม้อ แล้วพิมพ์เป็นแบบฟอร์มได้</p></div>
        <button class="svx-new" id="svNew">${I("plus")}สร้าง Survey ใหม่</button></div>
      ${L.length ? `<div class="svx-sub">Survey ทั้งหมด <em>${L.length}</em></div><div class="svx-list">${L.map(card).join("")}</div>`
        : `<div class="svx-empty"><span class="ic">${I("list")}</span><b>ยังไม่มี Survey</b><p>กด <b>สร้าง Survey ใหม่</b> → เลือกหม้อ → กรอกข้อมูลทีละหม้อ</p></div>`}</div>`;
    m.onclick = e => { const b = e.target.closest("button"); if (!b) return;
      if (b.id === "svNew") needEditPin("สร้าง Survey", svNew); else if (b.dataset.svopen) svOpen(b.dataset.svopen); };
    m.oninput = m.onchange = null; return;
  }
  const c = SV.cur, mode = svMode(), cols = c.cols, NF = SV_FIELDS.length;
  if (SV.ri >= cols.length) SV.ri = Math.max(0, cols.length - 1);
  const filledAll = cols.reduce((a, x) => a + svFilled(x), 0), pAll = svPct(filledAll, cols.length * NF);
  const inp = (ci, k, ph = "") => { const v = (cols[ci].v || {})[k] || ""; return `<input class="svin ${v ? "has" : ""}" data-c="${ci}" data-k="${k}" value="${esc(v)}" placeholder="${esc(ph)}" autocomplete="off">`; };
  const picking = SV.pick || !cols.length;
  const picker = () => { const rl = plantRetorts(c.plant), have = new Set(cols.map(x => x.retort));
    return `<div class="svx-plants">${plantsList().map(pl => `<button class="${pl === c.plant ? "on" : ""}" data-svplant="${esc(pl)}">${esc(pl)}<small>${plantRetorts(pl).length} หม้อ</small></button>`).join("")}</div>
      ${retGroups(rl).map(([g, R]) => { const all = R.every(r => have.has(r));
        return `<div class="svx-rg"><div class="h"><b>${esc(g)}</b><button class="ghost sm" data-svgrp="${esc(g)}">${all ? "เอาออกทั้งกลุ่ม" : "เลือกทั้งกลุ่ม"}</button></div>
          <div class="svx-rets">${R.map(r => `<button class="${have.has(r) ? "on" : ""}" data-svret="${esc(r)}">${have.has(r) ? I("check") : ""}${esc(r)}</button>`).join("")}</div></div>`; }).join("") || `<p class="sub">ยังไม่มีหม้อในพื้นที่นี้</p>`}
      ${cols.length ? `<button class="soft blk" id="svPickDone" style="margin-top:12px">${I("check")}เสร็จ · เลือกแล้ว ${cols.length} หม้อ</button>` : ""}`; };
  let body = "";
  if (!cols.length) body = "";
  else if (mode === "grid") {
    body = `<div class="svx-fbar"><div class="t"><b>Retort Survey · ตาราง</b><small>${cols.length} หม้อ · ${esc(retRangeText(cols.map(x => x.retort).sort(byRetort)))} · กรอกแล้ว ${filledAll}/${cols.length * NF} ช่อง</small></div>
      <button class="pri sm" id="svSaveF">${I("check")}บันทึก</button><button class="sm" id="svFull">${I("shrink")}ย่อ</button></div>` + SV_TABLES.map((t, ti) => `<div class="svx-tt">Table ${t.no} · ${esc(t.head)}</div><div class="tscroll svscroll"><table class="svt svx-t"><thead>
      <tr><th class="lab">รายการ</th>${cols.map(x => `<th>${esc(x.retort)}</th>`).join("")}</tr>
      <tr><th class="lab sub2">หมายเหตุหัวคอลัมน์</th>${cols.map((x, ci) => `<th><input class="svnote" data-cn="${ci}" value="${esc(x.note || "")}" placeholder="–"></th>`).join("")}</tr></thead><tbody>
      ${t.groups.map((g, gi) => `<tr class="gh"><td colspan="${cols.length + 1}">${I(SV_GNAME[ti][gi][2])}${esc(SV_GNAME[ti][gi][0])}</td></tr>` + g.map(([k, l]) => `<tr><th class="lab">${esc(l.trim())}</th>${cols.map((x, ci) => `<td>${inp(ci, k)}</td>`).join("")}</tr>`).join("")).join("")}
      </tbody></table></div>`).join("");
    body = `<div class="svx-gridwrap ${SV.full ? "full" : ""}" style="--nc:${cols.length}">${body}</div>`;
  } else {
    const ci = SV.ri, x = cols[ci], prev = svPrev(x.retort, c.id), nx = svFilled(x), px = svPct(nx, NF);
    body = `<div class="svx-tabs">${cols.map((y, i) => { const p = svPct(svFilled(y), NF);
        return `<button class="${i === ci ? "on" : ""} ${p >= 100 ? "full" : ""}" data-svri="${i}" style="--p:${p}"><b>${esc(y.retort)}</b><small>${p >= 100 ? "ครบ" : p + "%"}</small></button>`; }).join("")}</div>
      <div class="svx-one svone">
        <div class="svx-oh"><div><small>หม้อ ${ci + 1} / ${cols.length}</small><h3>${esc(x.retort)}</h3></div>
          <div class="svx-op">${svBar(px)}<em>${nx}/${NF} ช่อง</em></div></div>
        ${prev && !nx ? `<button class="svx-copy" data-svcp1="${ci}">${I("download")}<span><b>คัดลอกค่าจาก Survey ก่อนหน้า</b><small>หม้อนี้เคยกรอกไว้แล้ว · คัดลอกมาแล้วแก้เฉพาะที่เปลี่ยน</small></span></button>` : ""}
        <label class="f"><span class="lab">หมายเหตุหัวคอลัมน์</span><input class="svnote" data-cn="${ci}" value="${esc(x.note || "")}" placeholder="เช่น หม้อใหม่ / เปลี่ยนปั๊ม"></label>
        ${SV_TABLES.map((t, ti) => t.groups.map((g, gi) => { const G = SV_GNAME[ti][gi], n = g.filter(([k]) => (x.v || {})[k]).length;
          return `<div class="svx-grp"><div class="gh"><span class="gi">${I(G[2])}</span><b>${esc(G[0])}</b><small>${n}/${g.length}</small></div>
            <div class="svx-fields">${g.map(([k, l]) => `<label class="f"><span class="lab">${esc(l.trim().replace(/^- /, "↳ "))}</span>${inp(ci, k)}</label>`).join("")}</div></div>`; }).join("")).join("")}
        <div class="svx-nav"><button data-svri="${Math.max(0, ci - 1)}" ${ci ? "" : "disabled"}>${I("down")}${ci ? esc(cols[ci - 1].retort) : "ก่อนหน้า"}</button>
          <button class="pri" data-svri="${Math.min(cols.length - 1, ci + 1)}" ${ci < cols.length - 1 ? "" : "disabled"}>${ci < cols.length - 1 ? `หม้อถัดไป ${esc(cols[ci + 1].retort)}` : "หม้อสุดท้าย"}${I("right")}</button></div></div>`;
  }
  const hasPrev = cols.some(x => !svFilled(x) && svPrev(x.retort, c.id));
  const types = SV_TYPES.includes(c.type) || !c.type ? SV_TYPES : [...SV_TYPES, c.type];
  m.innerHTML = `<div class="svx svx-ed">
    <div class="svx-top"><button class="ghost sm" id="svBack">${I("down")}รายการ Survey</button>
      <span class="svx-state svstate ${SV.dirty ? "dirty" : c.id ? "" : "new"}">${SV.dirty ? "ยังไม่บันทึก" : c.id ? "บันทึกแล้ว" : "Survey ใหม่"}</span></div>
    <div class="card svx-card2"><div class="svx-h"><span class="n">1</span><h3>ข้อมูลแบบฟอร์ม</h3></div>
      <div class="svx-types">${types.map(tp => `<button class="${c.type === tp ? "on" : ""}" data-svtype="${esc(tp)}">${esc(tp.replace(/ RETORT$/, ""))}</button>`).join("")}</div>
      <div class="svx-meta"><label class="f"><span class="lab">วันที่สำรวจ</span><input type="date" id="svDate" value="${esc(c.date)}"></label>
        <label class="f"><span class="lab">Ref #</span><input id="svRef" value="${esc(c.ref)}" placeholder="–"></label>
        <label class="f"><span class="lab">Revision</span><input id="svRev" value="${esc(c.rev)}" placeholder="–"></label></div></div>
    <div class="card svx-card2"><div class="svx-h"><span class="n">2</span><h3>หม้อที่สำรวจ</h3>${!picking ? `<button class="ghost sm" id="svPickOpen">${I("pen")}เพิ่ม/ลบ</button>` : ""}</div>
      ${picking ? picker() : `<div class="svx-sel"><b>${cols.length}</b><span>หม้อ · ${esc(c.plant || "")}<small>${esc(retRangeText(cols.map(x => x.retort).sort(byRetort)))}</small></span></div>`}</div>
    ${cols.length ? `<div class="card svx-card2"><div class="svx-h"><span class="n">3</span><h3>กรอกข้อมูล</h3>
        ${mode === "grid" ? `<button class="ghost sm svx-fullbtn" id="svFull">${I("expand")}ขยายเต็มจอ</button>` : ""}<div class="seg svx-mode"><button class="${mode === "one" ? "on" : ""}" data-svmode="one">ทีละหม้อ</button><button class="${mode === "grid" ? "on" : ""}" data-svmode="grid">ตาราง</button></div></div>
      <div class="svx-all">${svBar(pAll)}<span>รวม <b>${pAll}%</b> · ${filledAll}/${cols.length * NF} ช่อง</span></div>
      ${hasPrev ? `<button class="ghost sm" id="svCopy" style="margin:-4px 0 8px">${I("download")}คัดลอกค่าจาก Survey ก่อนหน้า (หม้อที่ยังว่าง)</button>` : ""}
      ${body}</div>
    <div class="svx-tools"><button class="ghost sm" id="svPrint">${I("printer")}พิมพ์ / PDF</button><button class="ghost sm" id="svCsv">${I("download")}ไฟล์ CSV</button>
      ${c.id ? `<button class="ghost sm" id="svDel" style="color:var(--bad);margin-left:auto">${I("trash")}ลบ Survey</button>` : ""}</div>` : ""}
    ${cols.length ? `<div class="svx-savebar"><button class="pri blk savebig" id="svSave">${I("check")}บันทึก Survey</button></div>` : ""}</div>`;
  document.body.classList.toggle("svfull", !!(SV.full && mode === "grid" && cols.length));
  const dirty = () => { if (!SV.dirty) { SV.dirty = true; const st = m.querySelector(".svstate"); if (st) { st.textContent = "ยังไม่บันทึก"; st.className = "svx-state svstate dirty"; } } };
  // อัปเดตตัวเลขความคืบหน้าในที่ (ไม่วาดหน้าใหม่ระหว่างพิมพ์ เคอร์เซอร์จะได้ไม่หลุด)
  const setBar = (el, p) => { const i = el && el.querySelector(".svx-bar i"); if (i) i.style.width = p + "%"; };
  const prog = ci => { const x = cols[ci], n = svFilled(x), p = svPct(n, NF), tot = cols.reduce((a, y) => a + svFilled(y), 0), pa = svPct(tot, cols.length * NF);
    const all = m.querySelector(".svx-all"); if (all) { setBar(all, pa); all.querySelector("span").innerHTML = `รวม <b>${pa}%</b> · ${tot}/${cols.length * NF} ช่อง`; }
    const tab = m.querySelector(`.svx-tabs [data-svri="${ci}"]`); if (tab) { tab.style.setProperty("--p", p); tab.classList.toggle("full", p >= 100); tab.querySelector("small").textContent = p >= 100 ? "ครบ" : p + "%"; }
    const op = m.querySelector(".svx-op"); if (op && ci === SV.ri && mode === "one") { setBar(op, p); op.querySelector("em").textContent = `${n}/${NF} ช่อง`; }
    if (mode === "one") m.querySelectorAll(".svx-grp").forEach(g => { const ks = [...g.querySelectorAll("[data-k]")]; g.querySelector(".gh small").textContent = `${ks.filter(i => i.value.trim()).length}/${ks.length}`; }); };
  const redo = () => { const y = scrollY; viewSurvey(); scrollTo(0, y); };
  m.oninput = e => { const t = e.target;
    if (t.dataset.k) { const col = cols[+t.dataset.c]; col.v = col.v || {}; const v = t.value.trim(); if (v) col.v[t.dataset.k] = t.value; else delete col.v[t.dataset.k]; t.classList.toggle("has", !!v); dirty(); prog(+t.dataset.c); }
    else if (t.dataset.cn != null) { cols[+t.dataset.cn].note = t.value; dirty(); }
    else if (["svRef", "svRev", "svDate"].includes(t.id)) { c[{ svRef: "ref", svRev: "rev", svDate: "date" }[t.id]] = t.value; dirty(); } };
  m.onchange = null;
  m.onclick = async e => { const b = e.target.closest("button"); if (!b) return; const ds = b.dataset;
    if (b.id === "svBack") { if (SV.dirty && !confirm("ยังไม่ได้บันทึก ออกจากหน้านี้?")) return; SV.full = false; SV.cur = null; SV.dirty = false; viewSurvey(); scrollTo(0, 0); }
    else if (b.id === "svPickOpen") { SV.pick = true; redo(); }
    else if (b.id === "svFull") { SV.full = !SV.full; if (SV.full) viewSurvey(); else redo(); }
    else if (b.id === "svPickDone") { SV.pick = false; redo(); }
    else if (ds.svtype) { c.type = ds.svtype; dirty(); m.querySelectorAll("[data-svtype]").forEach(x => x.classList.toggle("on", x === b)); }
    else if (ds.svplant) { c.plant = ds.svplant; redo(); }
    else if (ds.svret) { const i = cols.findIndex(x => x.retort === ds.svret);
      if (i >= 0) { if (svFilled(cols[i]) && !confirm(`เอาหม้อ ${ds.svret} ออก? ค่าที่กรอกของหม้อนี้จะหายไป`)) return; cols.splice(i, 1); }
      else { cols.push({ retort: ds.svret, plant: c.plant, note: "", v: {} }); cols.sort((a, b2) => byRetort(a.retort, b2.retort)); }
      SV.dirty = true; redo(); }
    else if (ds.svgrp) { const L = plantRetorts(c.plant).filter(r => retPre(r) === ds.svgrp), all = L.every(r => cols.some(x => x.retort === r));
      if (all) { if (L.some(r => svFilled(cols.find(x => x.retort === r))) && !confirm(`เอาหม้อกลุ่ม ${ds.svgrp} ออกทั้งหมด?`)) return; c.cols = cols.filter(x => !L.includes(x.retort)); }
      else L.forEach(r => { if (!cols.some(x => x.retort === r)) cols.push({ retort: r, plant: c.plant, note: "", v: {} }); });
      c.cols.sort((a, b2) => byRetort(a.retort, b2.retort)); SV.dirty = true; redo(); }
    else if (ds.svmode) { SV.mode = ds.svmode; SV.pick = false; SV.full = false; redo(); }
    else if (ds.svri != null) { SV.ri = +ds.svri; viewSurvey(); const o = m.querySelector(".svx-tabs"); if (o) { o.scrollIntoView({ block: "start", behavior: "smooth" }); const on = o.querySelector(".on"); if (on) on.scrollIntoView({ inline: "center", block: "nearest" }); } }
    else if (ds.svcp1 != null || b.id === "svCopy") { let n = 0;
      (ds.svcp1 != null ? [cols[+ds.svcp1]] : cols).forEach(x => { if (svFilled(x)) return; const p = svPrev(x.retort, c.id); if (p) { x.v = { ...p.v }; x.note = x.note || p.note || ""; n++; } });
      SV.dirty = true; toast(n ? `คัดลอกค่า ${n} หม้อจาก Survey ก่อนหน้าแล้ว · ตรวจ/แก้ก่อนบันทึก` : "ไม่มีค่าให้คัดลอก"); redo(); }
    else if (b.id === "svPrint") svPrint(c);
    else if (b.id === "svCsv") svCsv(c);
    else if (b.id === "svDel") needEditPin("ลบ Survey", () => confirmBox("ลบ Survey นี้? (ต้องใส่รหัส)", async () => {
      const pin = S.pin || prompt("ใส่รหัสเพื่อลบ Survey"); if (!pin) return;
      try { await api(`/api/retort/surveys/${c.id}?pin=${encodeURIComponent(pin)}`, { method: "DELETE" }); SV.items = SV.items.filter(x => x.id !== c.id); SV.cur = null; SV.dirty = false; toast("ลบ Survey แล้ว"); viewSurvey(); }
      catch (err) { toast(err.message); } }));
    else if (b.id === "svSave" || b.id === "svSaveF") needEditPin("บันทึก Survey", async () => {
      b.disabled = true;
      try { const r = await jpost("/api/retort/surveys", { survey: c, by: S.user, pin: S.pin || undefined });
        SV.cur = JSON.parse(JSON.stringify(r.survey)); const i = SV.items.findIndex(x => x.id === r.survey.id); if (i >= 0) SV.items[i] = r.survey; else SV.items.unshift(r.survey);
        SV.dirty = false; SV.pick = false; toast("บันทึก Survey แล้ว"); redo(); }
      catch (err) { b.disabled = false; toast("บันทึกไม่สำเร็จ: " + err.message); if (err.status === 401) showLock(true); } }); };
}
function svCsv(c) {
  const q = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const rows = [["Retort Survey Filling Form"], ["Ref #", c.ref], ["Survey Date", c.date], ["Revision", c.rev], ["Type", c.type], [],
    ["Item", ...c.cols.map(x => x.retort)], ["หมายเหตุ", ...c.cols.map(x => x.note || "")]];
  SV_TABLES.forEach(t => { rows.push([], [`Table # ${t.no} · ${t.head}`]); t.groups.flat().forEach(([k, l]) => rows.push([l.trim(), ...c.cols.map(x => (x.v || {})[k] || "")])); });
  const blob = new Blob(["﻿" + rows.map(r => r.map(q).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `retort-survey-${c.date || "nodate"}${c.ref ? "-" + c.ref.replace(/[^\w-]+/g, "") : ""}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function svPrint(c) {
  const pages = []; for (let i = 0; i < c.cols.length; i += SV_PER_PAGE) pages.push(c.cols.slice(i, i + SV_PER_PAGE));
  const total = pages.length * SV_TABLES.length; let n = 0;
  const page = (t, cs) => { n++; const pad = Array.from({ length: SV_PER_PAGE - cs.length }, () => ({ retort: "", note: "", v: {} })), all = [...cs, ...pad];
    return `<section class="pg"><div class="pno">Page ${n}/${total}</div><h1>i-Tail Corporation Public Company Limited</h1>
      <div class="hd"><div></div><div class="ttl"><b>Retort Survey Filling Form</b><div>Table # <u>&nbsp;&nbsp;&nbsp;${t.no}&nbsp;&nbsp;&nbsp;</u></div></div>
        <div class="meta"><div>Ref # <span>${esc(c.ref)}</span></div><div>Survey Date: <span>${c.date ? dmy(c.date) : ""}</span></div><div>Revision : <span>${esc(c.rev)}</span></div></div></div>
      <div class="typ">${esc(c.type || "")}</div>
      <table><tr><td class="l" rowspan="2">${esc(t.head)}</td>${all.map(x => `<td class="h">${esc(x.retort)}</td>`).join("")}</tr><tr>${all.map(x => `<td class="h2">${esc(x.note || "")}</td>`).join("")}</tr>
      ${t.groups.map((g, gi) => (gi ? `<tr class="gap"><td colspan="${SV_PER_PAGE + 1}"></td></tr>` : "") + g.map(([k, l]) => `<tr><td class="l">${esc(l)}</td>${all.map(x => `<td>${esc((x.v || {})[k] || "")}</td>`).join("")}</tr>`).join("")).join("")}</table></section>`; };
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>Retort Survey ${esc(c.date || "")}</title><style>
    @page{size:A4 landscape;margin:10mm}body{font-family:Arial,Helvetica,sans-serif;margin:0;color:#000}
    .pg{position:relative;page-break-after:always;padding:2mm}.pg:last-child{page-break-after:auto}
    .pno{position:absolute;right:2mm;top:0;font-size:9pt}h1{text-align:center;font:bold 17pt "Times New Roman",serif;margin:6px 0 4px}
    .hd{display:grid;grid-template-columns:1fr 1fr 1fr;align-items:end}.ttl{text-align:center;font:12pt "Times New Roman",serif;line-height:1.7}.ttl b{font-size:13pt}
    .meta{font:9.5pt "Times New Roman",serif;line-height:2.1;justify-self:end;min-width:62mm}.meta span{display:inline-block;min-width:38mm;border-bottom:1px solid #000;margin-left:4px;padding-left:4px}
    .typ{font-size:9.5pt;margin:8px 0 4px}table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:8.5pt}
    td{border:1px solid #000;height:7.2mm;padding:1px 3px;text-align:center;overflow:hidden;word-break:break-word}td.l{width:52mm;text-align:left}td.h{font-weight:bold}
    tr.gap td{height:3mm;border-left:1px solid #000;border-right:1px solid #000}</style></head><body>
    ${pages.map(cs => SV_TABLES.map(t => page(t, cs)).join("")).join("")}<script>onload=()=>setTimeout(()=>print(),300)<\/script></body></html>`;
  printHTML(html);
}
