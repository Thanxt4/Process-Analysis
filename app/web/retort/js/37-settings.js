/* ---------- settings ---------- */
/* หน้าตั้งค่า (2 คอลัมน์): จัดการ์ดแบบ masonry ให้แต่ละการ์ดต่อจากใบด้านบนทันที ไม่เว้นช่องว่างตามการ์ดที่สูงกว่าในแถว */
let VSET_RO = null, VSET_MO = null, VSET_T = 0;
function vsetLayout() {
  const m = $("#main"); if (!m) return; const on = m.classList.contains("vset") && innerWidth >= 1000;
  [...m.children].forEach(c => { if (!on) { c.style.gridRowEnd = ""; return; }
    const cs = getComputedStyle(c), h = c.offsetHeight + parseFloat(cs.marginTop || 0) + parseFloat(cs.marginBottom || 0);  // offsetHeight = ขนาดก่อนซูม (หน้าเว็บขยาย 120% ได้)
    c.style.gridRowEnd = "span " + Math.max(1, Math.ceil(h / 2)); });
}
const vsetQueue = () => { cancelAnimationFrame(VSET_T); VSET_T = requestAnimationFrame(vsetLayout); };
function vsetWatch() {
  const m = $("#main"); if (!m || typeof ResizeObserver === "undefined") return;
  if (!VSET_RO) { VSET_RO = new ResizeObserver(vsetQueue); addEventListener("resize", vsetQueue);
    VSET_MO = new MutationObserver(() => { VSET_RO.disconnect(); if (m.classList.contains("vset")) [...m.children].forEach(c => VSET_RO.observe(c)); vsetQueue(); });
    VSET_MO.observe(m, { childList: true }); }
  VSET_RO.disconnect(); if (m.classList.contains("vset")) [...m.children].forEach(c => VSET_RO.observe(c)); vsetQueue();
}
/* วาดหน้าตั้งค่าใหม่โดยคงตำแหน่งที่เลื่อนอยู่ (จัดคอลัมน์ masonry ให้เสร็จก่อน แล้วค่อยเลื่อนกลับ) */
function settingsRedraw() { const y = window.scrollY; viewSettings(); vsetLayout(); window.scrollTo(0, y); requestAnimationFrame(() => { vsetLayout(); window.scrollTo(0, y); }); }
const CAT_OPEN = new Set();  // หัวข้อที่กางอยู่ (จำระหว่างวาดใหม่)
function viewSettings() {
  const ro = !S.canAdmin;
  let h = ro ? `<div class="alert a-warn">${I("info")}<div style="flex:1">ดูได้อย่างเดียว · ผู้ดูแลกดปลดล็อกเพื่อแก้หัวข้อ/สาเหตุ/รายชื่อ Retort</div><button class="pri sm" id="unlock">ปลดล็อกแก้ไข</button></div>` : "";
  h += `<div class="alert a-info">${I("info")}<div>เพิ่มหัวข้อปัญหาและสาเหตุได้ที่นี่ หัวข้อที่ปิดไว้จะไม่ขึ้นในหน้าบันทึก แต่ข้อมูลเก่ายังอยู่ในการวิเคราะห์</div></div>`;

  // Dashboard: จำนวนอันดับ Top N (ทุกเครื่องเห็นเหมือนกัน)
  h += `<div class="card">${sec("pie", "Dashboard", "จำนวนอันดับที่แสดงในการ์ด Top (ปัญหา · หม้อ · สาเหตุ · กลุ่ม · Plant)")}
    <div class="row sp" style="flex-wrap:wrap;gap:8px"><span class="lab" style="margin:0">แสดง Top</span><div class="seg" style="width:auto">${BD_TOPS.map(n => `<button data-bdtop="${n}" class="${bdTop() === n ? "on" : ""}" ${ro ? "disabled" : ""}>Top ${n}</button>`).join("")}</div></div></div>`;
  h += "<!--ADDCAT-->";
  h += `<div class="card catq"><div class="catq-r"><span class="ic">${I("search")}</span><input id="catQ" type="search" name="catq-find" placeholder="ค้นหาหัวข้อปัญหา…" value="${esc(S.catQ || "")}" autocomplete="off" autocorrect="off" spellcheck="false" data-lpignore="true" data-1p-ignore>
    <button class="ghost sm" data-call="1">กางทั้งหมด</button><button class="ghost sm" data-call="0">ย่อทั้งหมด</button></div></div>`;  // กล่องเพิ่มหัวข้อ: อยู่บนสุดก่อนรายการหัวข้อ (ไม่ลอยตามจอ)
  S.config.categories.forEach((c, ci) => {
    if (c.deleted) return;  // หัวข้อที่ลบแล้ว (เก็บไว้ให้ประวัติเก่าแสดงชื่อได้)
    const op = CAT_OPEN.has(c.id), G = grpOf(c);
    h += `<div class="card catc ${op ? "open" : ""} ${c.active ? "" : "off"}" id="cat-${esc(c.id)}" data-catname="${esc(c.name.toLowerCase())}" style="--gc:${G.color}">
      <div class="catc-h"><span class="ic" style="background:${G.color}1f;color:${G.color}">${I(G.icon)}</span>
        <div class="catc-t"><b>${esc(c.name)}</b><small>${esc(G.name)} · สาเหตุ ${c.causes.length}${(c.fields || []).length ? ` · ค่าที่วัด ${c.fields.length}` : ""}${c.active ? "" : ` · <em>ปิดอยู่</em>`}</small></div>
        <button class="catc-sw ${c.active ? "on" : ""}" data-cact="${ci}" data-v="${c.active ? 0 : 1}" ${ro ? "disabled" : ""} title="${c.active ? "กดเพื่อปิด" : "กดเพื่อเปิด"}" aria-label="ใช้งาน"><i></i></button>
        <button class="ghost sm catc-tg" data-ctog="${esc(c.id)}">${op ? "ย่อ" : "แก้ไข"}</button></div>
      <div class="catc-b">
      <label class="f"><span class="lab">ชื่อหัวข้อ</span><input data-cname="${ci}" value="${esc(c.name)}" ${ro ? "disabled" : ""} style="font-weight:600"></label>
      <div class="row sp" style="margin-bottom:6px"><span class="lab" style="margin:0">กลุ่ม (สี/ไอคอน)</span><select data-cgrp="${ci}" style="width:auto;min-height:42px;font-size:15px;padding:6px 36px 6px 12px" ${ro ? "disabled" : ""}>${Object.keys(GROUPS).map(g => `<option value="${g}" ${(c.grp || "other") === g ? "selected" : ""}>${esc(GROUPS[g].name)}</option>`).join("")}</select></div>
      <span class="lab" style="margin-top:12px">สาเหตุ (${c.causes.length})</span>
      ${c.causes.map((x, i) => `<div class="set-row"><input class="grow" data-cause-ed="${ci}.${i}" value="${esc(x)}" ${ro ? "disabled" : ""}>${ro ? "" : `<button class="ghost sm" data-cmv="${ci}.${i}.-1" aria-label="เลื่อนขึ้น">${I("up")}</button><button class="ghost sm danger" data-cdel="${ci}.${i}" aria-label="ลบ">${I("x")}</button>`}</div>`).join("")}
      ${ro ? "" : `<div class="set-row"><input class="grow" id="newCause${ci}" placeholder="เพิ่มสาเหตุใหม่"><button class="soft sm" data-cadd="${ci}">${I("plus")}เพิ่ม</button></div>`}
      ${(() => { const others = [...new Set(Object.values(S.items).filter(x => x.category === c.id && x.cause === "__other" && x.causeOther).map(x => x.causeOther.trim()))]; return others.length && !ro ? `<p class="sub" style="margin:10px 0 4px">สาเหตุที่พนักงานพิมพ์เองใน "อื่นๆ" กดเพื่อเพิ่มเป็นสาเหตุมาตรฐาน:</p><div class="chips">${others.slice(0, 15).map(o => `<button class="chip" data-promote="${ci}" data-txt="${esc(o)}">${I("plus")}${esc(o)}</button>`).join("")}</div>` : ""; })()}
      <span class="lab" style="margin-top:16px">ช่องค่าที่วัด</span>
      ${(c.fields || []).map((fl, i) => `<div class="set-row"><input class="grow" data-fl="${ci}.${i}.label" value="${esc(fl.label)}" ${ro ? "disabled" : ""}><input style="width:80px" data-fl="${ci}.${i}.unit" value="${esc(fl.unit || "")}" placeholder="หน่วย" ${ro ? "disabled" : ""}>${ro ? "" : `<button class="ghost sm danger" data-fdel="${ci}.${i}" aria-label="ลบ">${I("x")}</button>`}</div>`).join("")}
      ${ro ? "" : `<button class="dash blk sm" data-fadd="${ci}" style="margin-top:8px">${I("plus")}เพิ่มช่องค่าที่วัด</button>`}
      <button class="ghost sm danger" data-catdel="${esc(c.id)}" style="margin-top:12px">${I("trash")}ลบหัวข้อนี้ (ต้องใส่รหัสผ่าน)</button>
    </div></div>`;
  });
  const nDemo = Object.values(S.items).filter(x => x.demo).length;
  if (nDemo && !ro) h += `<div class="card">${sec("info", "ข้อมูลตัวอย่าง (Demo)", `มีข้อมูลตัวอย่าง ${nDemo} รายการ ลบออกก่อนเริ่มใช้งานจริง`)}<button class="blk danger" id="delDemo">${I("trash")}ลบข้อมูลตัวอย่างทั้งหมด</button></div>`;
  h += `<div class="card">${sec("spark", "ผู้ช่วย AI", AI.status ? (AI.status.configured ? `ตั้งค่าแล้ว${AI.status.from_env ? " (จาก start_server.bat)" : ""}` : "ยังไม่ได้ตั้งค่า API Key") : "")}
    <div class="row"><input id="gemKey" type="password" name="gemini-api-key" placeholder="วาง API Key (ขึ้นต้นด้วย AIza…)" autocomplete="new-password" ${ro ? "disabled" : ""}><button class="pri" id="gemSave" style="flex:0 0 auto" ${ro ? "disabled" : ""}>บันทึก</button></div>
    <small class="hint">สร้าง Key ได้ที่ Google AI Studio (aistudio.google.com) · Key เก็บไว้ที่เครื่อง server เท่านั้น ไม่ส่งไปที่มือถือ · เว้นว่างแล้วกดบันทึก = ลบ Key</small></div>`;
  h += `<div class="card">${sec("grid", "หม้อของแต่ละพื้นที่", "ใช้แสดงในหน้าบันทึก (เลือกพื้นที่ → หม้อ) คั่นด้วยเครื่องหมายจุลภาค")}
    ${plantsList().map(pl => `<label class="f" style="margin-top:8px"><span class="lab">${pl}</span><input data-plret="${pl}" value="${esc(plantRetorts(pl).join(", "))}" ${ro ? "disabled" : ""}></label>`).join("")}</div>`;
  const addBox = ro ? "" : `<div class="card addcat">${sec("plus", "เพิ่มหัวข้อปัญหาใหม่", `ตอนนี้มี ${S.config.categories.filter(c => !c.deleted).length} หัวข้อ · หัวข้อใหม่จะขึ้นในหน้าบันทึกทันที`)}
    <div class="addcat-r"><input id="newCat" placeholder="ชื่อหัวข้อ เช่น Cooling ผิดปกติ, Flow rate ต่ำ" maxlength="120" autocomplete="off">
      <select id="newCatGrp" aria-label="กลุ่ม">${Object.keys(GROUPS).map(g => `<option value="${g}" ${g === "other" ? "selected" : ""}>${esc(GROUPS[g].name)}</option>`).join("")}</select>
      <button class="pri" id="addCat">${I("plus")}เพิ่มหัวข้อ</button></div><div class="addcat-err" id="newCatErr"></div></div>`;
  h = h.replace("<!--ADDCAT-->", addBox);
  $("#main").innerHTML = h;
  if (!AI.status) aiStatus().then(() => { if (S.view === "settings") { settingsRedraw(); } });
  $("#main").querySelectorAll("[data-catdel]").forEach(b => b.onclick = () => askDelete("category", b.dataset.catdel, () => { settingsRedraw(); }));
  if (ro) { $("#unlock").onclick = async () => { if (await unlockAdmin()) viewSettings(); }; return; }
  $("#gemSave").onclick = async () => {
    try { const r = await jpost("/api/retort/ai/key", { pin: S.pin, key: $("#gemKey").value.trim() }); AI.status = null; await aiStatus(); toast(r.configured ? "บันทึก API Key แล้ว" : "ลบ API Key แล้ว"); viewSettings(); }
    catch (e) { toast(e.message); } };
  const m = $("#main"); let t;
  const later = () => { clearTimeout(t); t = setTimeout(saveConfig, 700); };
  const catFilter = () => { const q = (S.catQ || "").trim().toLowerCase(); m.querySelectorAll(".catc").forEach(c => { c.hidden = !!q && !c.dataset.catname.includes(q); }); vsetQueue(); };
  catFilter();
  // เบราว์เซอร์บางตัวเติมชื่อผู้ใช้ที่จำไว้ลงช่องค้นหาเอง (เพราะในหน้ามีช่องรหัส API Key) → ล้างทิ้ง
  [150, 700, 1500].forEach(ms => setTimeout(() => { const q = $("#catQ"); if (q && q.value !== (S.catQ || "") && document.activeElement !== q) q.value = S.catQ || ""; }, ms));
  m.oninput = e => {
    const x = e.target, ds = x.dataset;
    if (x.id === "catQ") { S.catQ = x.value; catFilter(); return; }
    if (ds.cname) { S.config.categories[+ds.cname].name = x.value; const hb = x.closest(".catc")?.querySelector(".catc-t b"); if (hb) hb.textContent = x.value; later(); }
    else if (ds.causeEd) { const [ci, i] = ds.causeEd.split(".").map(Number); S.config.categories[ci].causes[i] = x.value; later(); }
    else if (ds.fl) { const [ci, i, k] = ds.fl.split("."); S.config.categories[+ci].fields[+i][k] = x.value; later(); }
    else if (ds.cgrp) { S.config.categories[+ds.cgrp].grp = x.value; saveConfig(); settingsRedraw(); }
    else if (ds.plret) { S.config.plantRetorts = { ...(S.config.plantRetorts || {}), [ds.plret]: x.value.split(",").map(v => v.trim().toUpperCase()).filter(Boolean) }; later(); }
    else if (x.id === "retCfg") { S.config.retorts = x.value.split(",").map(s => s.trim().toUpperCase()).filter(Boolean); later(); }
  };
  m.onkeydown = e => { if (e.key !== "Enter") return; const t = e.target;
    if (t.id === "newCat") { e.preventDefault(); $("#addCat").click(); }
    else if (/^newCause\d+$/.test(t.id)) { e.preventDefault(); const b = m.querySelector(`[data-cadd="${t.id.slice(8)}"]`); if (b) b.click(); } };
  m.onclick = e => {
    const b = e.target.closest("button"); if (!b) return; const ds = b.dataset; const C = S.config.categories;
    const redo = () => { saveConfig(); settingsRedraw(); };
    if (ds.bdtop) { const c = JSON.parse(JSON.stringify(U)); c.board = { top: +ds.bdtop }; S.config.ui = c; applyUI(); redo(); toast(`Dashboard แสดง Top ${ds.bdtop} แล้ว`); return; }
    if (ds.ctog) { CAT_OPEN.has(ds.ctog) ? CAT_OPEN.delete(ds.ctog) : CAT_OPEN.add(ds.ctog); settingsRedraw(); return; }
    if (ds.call) { C.forEach(c => ds.call === "1" ? CAT_OPEN.add(c.id) : CAT_OPEN.delete(c.id)); settingsRedraw(); return; }
    if (ds.cact) { C[+ds.cact].active = ds.v === "1"; redo(); toast(C[+ds.cact].active ? "เปิดใช้หัวข้อแล้ว" : "ปิดหัวข้อแล้ว (ไม่ขึ้นในหน้าบันทึก)"); }
    else if (ds.cadd) { const inp = $("#newCause" + ds.cadd); const v = inp.value.trim(); if (v && !C[+ds.cadd].causes.includes(v)) { C[+ds.cadd].causes.push(v); redo(); } }
    else if (ds.cdel) { const [ci, i] = ds.cdel.split(".").map(Number); confirmBox(`ลบสาเหตุ "${C[ci].causes[i]}"? รายการเก่ายังเก็บชื่อสาเหตุนี้ไว้`, () => { C[ci].causes.splice(i, 1); redo(); }); }
    else if (ds.cmv) { const [ci, i] = ds.cmv.split(".").map(Number); if (i > 0) { const a = C[ci].causes; [a[i-1], a[i]] = [a[i], a[i-1]]; redo(); } }
    else if (ds.promote) { const ci = +ds.promote, txt = ds.txt; if (!C[ci].causes.includes(txt)) C[ci].causes.push(txt);
      Object.values(S.items).filter(x => x.category === C[ci].id && x.cause === "__other" && (x.causeOther || "").trim() === txt).forEach(x => { x.cause = txt; x.causeOther = ""; saveItem(x); }); redo(); toast("เพิ่มเป็นสาเหตุมาตรฐานแล้ว"); }
    else if (ds.fadd) { const c = C[+ds.fadd]; c.fields = c.fields || []; c.fields.push({ key: uid("f"), label: "ค่าใหม่", unit: "" }); redo(); }
    else if (ds.fdel) { const [ci, i] = ds.fdel.split(".").map(Number); C[ci].fields.splice(i, 1); redo(); }
    else if (b.id === "delDemo") { const ids = Object.values(S.items).filter(x => x.demo).map(x => x.id); confirmBox(`ลบข้อมูลตัวอย่าง ${ids.length} รายการ?`, async () => { for (const id of ids) await deleteItem(id); toast("ลบข้อมูลตัวอย่างแล้ว"); render(); }); }
    else if (b.id === "addCat") {
      const inp = $("#newCat"), v = inp.value.replace(/\s+/g, " ").trim(), err = $("#newCatErr");
      if (!v) { err.textContent = "พิมพ์ชื่อหัวข้อก่อน"; inp.focus(); return; }
      const dup = C.find(c => c.name.trim().toLowerCase() === v.toLowerCase());
      if (dup && !dup.deleted) { err.textContent = `มีหัวข้อ "${dup.name}" อยู่แล้ว`; inp.select(); return; }
      let id = dup ? dup.id : uid("c");
      if (dup) { dup.deleted = false; dup.active = true; dup.grp = $("#newCatGrp").value; }  // เคยลบไปแล้ว → นำกลับมา (ประวัติเก่ายังผูกกับหัวข้อเดิม)
      else C.push({ id, name: v, active: true, causes: [], fields: [], grp: $("#newCatGrp").value });
      CAT_OPEN.add(id);
      saveConfig(); viewSettings(); toast(`เพิ่มหัวข้อ "${v}" แล้ว · เพิ่มสาเหตุต่อได้เลย`);
      const card = document.getElementById("cat-" + id);
      if (card) { card.scrollIntoView({ behavior: "smooth", block: "center" }); card.classList.add("flashnew"); setTimeout(() => card.classList.remove("flashnew"), 2600);
        const ci = C.findIndex(c => c.id === id), ni = $("#newCause" + ci); if (ni) setTimeout(() => ni.focus({ preventScroll: true }), 500); } }
  };
}

