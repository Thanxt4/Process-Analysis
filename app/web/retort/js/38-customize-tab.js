/* ---------- แท็บ ปรับแต่ง: แก้หน้าตาทั้งหมด (ผู้ดูแล · บันทึกอัตโนมัติ · เห็นผลทันที) ---------- */
const THEME_PRESETS = [["กรมท่า · ส้ม (ค่าเริ่มต้น)", "#1b2a41", "#f59e0b"], ["เขียวเข้ม · เหลือง", "#14532d", "#eab308"], ["น้ำเงิน · ฟ้า", "#1e3a8a", "#06b6d4"],
  ["แดงเลือดหมู · ทอง", "#7f1d1d", "#d4a017"], ["ม่วง · ชมพู", "#3b0764", "#ec4899"], ["เทาเข้ม · เขียว", "#1f2937", "#10b981"]];
const ICON_TH = { bolt: "ไฟฟ้า", gauge: "เกจ/ความดัน", drop: "หยดน้ำ", thermo: "อุณหภูมิ", user: "คน", tool: "เครื่องมือ", chart: "กราฟ", tag: "ป้าย", alert: "เตือน",
  factory: "โรงงาน", settings: "เฟือง", clock: "นาฬิกา", camera: "กล้อง", grid: "ตาราง", target: "เป้า" };
function uiSave() {
  clearTimeout(S.uiT); const st = $("#uiSaved"); if (st) st.textContent = "· กำลังบันทึก…";
  S.uiT = setTimeout(async () => { const ok = await saveConfig(); const e = $("#uiSaved"); if (e) e.textContent = ok ? `· บันทึกแล้ว ${nowHM()} น.` : "· บันทึกไม่สำเร็จ"; }, 600);
}
function uiExport() {
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify({ ui: U, plants: plantsList() }, null, 1)], { type: "application/json" }));
  a.download = `retort-ui_${todayISO()}.json`; document.body.appendChild(a); a.click(); a.remove();
}
function viewUI() {
  const ro = !S.canAdmin, dis = ro ? "disabled" : "";
  const inp = (path, v, ph, n) => `<input data-up="${path}" value="${esc(v)}" placeholder="${esc(ph || "")}" maxlength="${n || 60}" autocomplete="off" ${dis}>`;
  const sw = (path, on, label, sub) => `<label class="sw"><input type="checkbox" data-ub="${path}" ${on ? "checked" : ""} ${dis}><i></i><span>${label}${sub ? `<small>${sub}</small>` : ""}</span></label>`;
  const col = (path, v) => `<div class="colrow"><input type="color" data-uc="${path}" value="${v}" ${dis}><input class="hex" data-uc="${path}" value="${v}" maxlength="7" spellcheck="false" ${dis}></div>`;
  let h = ro ? `<div class="alert a-warn">${I("info")}<div style="flex:1">ดูได้อย่างเดียว · ผู้ดูแลกดปลดล็อก (รหัสเดียวกับหน้าแก้ไข Checklist) เพื่อแก้หน้าตา</div><button class="pri sm" id="unlock">ปลดล็อกแก้ไข</button></div>`
    : `<div class="alert a-info">${I("palette")}<div style="flex:1">แก้แล้วเห็นผลทันทีและบันทึกอัตโนมัติ · ทุกเครื่องเห็นเหมือนกัน <b id="uiSaved"></b></div></div>`;
  h += `<div class="card">${sec("pen", "ข้อความหัวเว็บ", "แสดงด้านบนทุกหน้า")}
    <label class="f"><span class="lab">บรรทัดบน (ตัวเล็กสีเน้น)</span>${inp("brand", U.brand, UI_DEFAULT.brand)}</label>
    <label class="f" style="margin-top:10px"><span class="lab">ชื่อหน้า</span>${inp("title", U.title, UI_DEFAULT.title)}</label>
    <label class="f" style="margin-top:10px"><span class="lab">คำอธิบายใต้ชื่อ</span>${inp("subtitle", U.subtitle, UI_DEFAULT.subtitle, 80)}</label>
    <label class="f" style="margin-top:10px"><span class="lab">ข้อความประทับบนรูปถ่าย</span>${inp("stamp", U.stamp, UI_DEFAULT.stamp)}<small class="hint">บรรทัดที่ 2 เป็นวันที่ เวลา กะ อัตโนมัติ · เว้นว่าง = ใช้ค่าเริ่มต้น</small></label></div>`;
  h += `<div class="card">${sec("palette", "สีและขนาดตัวอักษร (ค่าเริ่มต้นของทุกคน)", "แต่ละคนตกแต่งของตัวเองได้ที่ปุ่มรูปโปรไฟล์ มุมขวาบน")}
    <div class="grid"><div><span class="lab">สีหลัก</span>${col("navy", U.navy)}</div><div><span class="lab">สีเน้น</span>${col("amber", U.amber)}</div></div>
    <span class="lab" style="margin-top:14px">ชุดสีสำเร็จรูป</span><div class="swatches">${THEME_PRESETS.map(([n, a, b]) => `<button class="swatch ${U.navy === a && U.amber === b ? "on" : ""}" data-preset="${a}${b}" style="--a:${a};--b:${b}" ${dis}><i></i>${n}</button>`).join("")}</div>
    <span class="lab" style="margin-top:16px">ขนาดตัวอักษร / ปุ่ม</span><div class="seg segfit">${[90, 100, 110, 120, 130].map(v => `<button data-uscale="${v}" class="${U.scale === v ? "on" : ""}" ${dis}>${v}%</button>`).join("")}</div>
    <small class="hint">ขยายทั้งหน้า เหมาะกับจอมือถือที่ตัวหนังสือเล็ก</small></div>`;
  h += `<div class="card">${sec("list", "แถบเมนู", "เปลี่ยนชื่อ · เรียงลำดับ · เปิด/ซ่อน")}
    ${U.tabs.map((t, i) => `<div class="tabrow"><span class="ti">${I(VIEW_ICON[t.k])}</span><input type="text" data-utl="${i}" value="${esc(t.label)}" maxlength="20" ${dis}>
      <button class="ghost mv" data-utmv="${i}.-1" ${ro || !i ? "disabled" : ""} aria-label="เลื่อนขึ้น">${I("up")}</button><button class="ghost mv" data-utmv="${i}.1" ${ro || i === U.tabs.length - 1 ? "disabled" : ""} aria-label="เลื่อนลง">${I("down")}</button>
      <label class="sw mini" title="${t.k === "ui" ? "ซ่อนไม่ได้" : "เปิด/ซ่อน"}"><input type="checkbox" data-uts="${i}" ${t.show ? "checked" : ""} ${ro || t.k === "ui" ? "disabled" : ""}><i></i></label></div>`).join("")}
    <label class="f" style="margin-top:12px"><span class="lab">แท็บที่เปิดเป็นหน้าแรก</span><select data-udef ${dis}>${U.tabs.filter(t => t.show).map(t => `<option value="${t.k}" ${U.defaultTab === t.k ? "selected" : ""}>${esc(t.label)}</option>`).join("")}</select></label>
    <small class="hint">ตั้งค่านี้ใช้กับหัวหน้า (Supervisor) · พนักงานเห็นเฉพาะ ${esc(U.tabs.filter(t => STAFF_TABS.includes(t.k)).map(t => t.label).join(" และ "))} เสมอ · แท็บ "${esc(U.tabs.find(t => t.k === "ui").label)}" ซ่อนไม่ได้</small></div>`;
  h += `<div class="card">${sec("pen", "ฟอร์มบันทึก", "ช่องที่แสดงในหน้าบันทึก")}
    <span class="lab">ชื่อขั้นตอน</span><div class="grow5">${U.steps.map((s, i) => `<input data-ustep="${i}" value="${esc(s)}" maxlength="16" aria-label="ขั้นที่ ${i + 1}" ${dis}>`).join("")}</div>
    <div class="grid" style="margin-top:12px"><label class="f"><span class="lab">กะ DS เริ่ม</span><input type="time" data-utime="dsStart" value="${U.dsStart}" ${dis}></label><label class="f"><span class="lab">กะ DS สิ้นสุด</span><input type="time" data-utime="dsEnd" value="${U.dsEnd}" ${dis}></label></div>
    <small class="hint">${shiftHint()} · มีผลกับรายการที่บันทึกใหม่ (รายการเก่าคงกะเดิม)</small>
    <div style="margin-top:10px">${sw("form.action", U.form.action, "ช่อง การแก้ไข")}${sw("form.impact", U.form.impact, "ช่อง ผลต่อสินค้า (Hold)")}
      ${sw("form.program", U.form.program, "ช่อง โปรแกรมที่ใช้")}${sw("form.more", U.form.more, "ส่วน รายละเอียด (เหนือสาเหตุ)", "ค่าที่วัด · ระยะเวลา · สินค้า · Batch · รายละเอียดเพิ่มเติม")}${sw("form.todaybar", U.form.todaybar, "สรุปวันนี้ (มือถือ)", "ปัญหาวันนี้ · 7 วัน · รออนุมัติ")}${sw("form.recent", U.form.recent, "รายการบันทึกล่าสุด")}</div>
    <label class="f" style="margin-top:10px"><span class="lab">จำนวนรูปสูงสุดต่อรายการ</span><select data-umax ${dis}>${[1, 2, 3, 4, 5, 6, 7, 8].map(n => `<option ${U.form.maxPhotos === n ? "selected" : ""}>${n}</option>`).join("")}</select></label>
    <small class="hint">ช่อง สาเหตุ และ ลงนามผู้บันทึก บังคับกรอกเสมอ</small></div>`;
  h += `<div class="card">${sec("tag", "กลุ่มปัญหา", "ชื่อ · สี · ไอคอน ใช้ในหน้าบันทึกและหน้าวิเคราะห์")}
    ${Object.keys(U.groups).map(g => { const G = U.groups[g]; return `<div class="grprow" style="--gc:${G.color}"><span class="gic">${I(G.icon)}</span><input data-ugn="${g}" value="${esc(G.name)}" maxlength="40" ${dis}>
      <div class="colrow"><input type="color" data-ugc="${g}" value="${G.color}" ${dis}><select data-ugi="${g}" ${dis}>${GROUP_ICONS.map(ic => `<option value="${ic}" ${G.icon === ic ? "selected" : ""}>${ICON_TH[ic]}</option>`).join("")}</select></div>${G.custom && !ro ? `<button class="ghost sm danger grpdel" data-ugdel="${g}" aria-label="ลบกลุ่ม" title="ลบกลุ่ม">${I("trash")}</button>` : `<span></span>`}</div>`; }).join("")}
    ${ro ? "" : `<div class="grpadd"><span class="lab">เพิ่มกลุ่มใหม่</span><div class="grpadd-r"><input id="ugNewName" placeholder="ชื่อกลุ่ม เช่น ระบบปั๊ม, วัตถุดิบ" maxlength="40" autocomplete="off">
      <input type="color" id="ugNewColor" value="${["#0d9488", "#be123c", "#4d7c0f", "#a16207", "#6d28d9", "#0369a1"][Object.keys(U.groups).length % 6]}" aria-label="สี">
      <select id="ugNewIcon" aria-label="ไอคอน">${GROUP_ICONS.map(ic => `<option value="${ic}" ${ic === "target" ? "selected" : ""}>${ICON_TH[ic]}</option>`).join("")}</select>
      <button class="pri" id="ugAdd">${I("plus")}เพิ่มกลุ่ม</button></div></div>`}
    <small class="hint">เลือกว่าหัวข้อปัญหาไหนอยู่กลุ่มไหน ได้ที่แท็บ ตั้งค่า · กลุ่มที่เพิ่มเองลบได้ (หัวข้อในกลุ่มนั้นจะย้ายไป "${esc(U.groups.other.name)}")</small></div>`;
  h += `<div class="card">${sec("chart", "หน้าวิเคราะห์", "เลือกส่วนที่แสดง")}
    ${sw("dash.insight", U.dash.insight, "ข้อสังเกตอัตโนมัติ")}${sw("dash.trend", U.dash.trend, "กราฟแนวโน้มตามเวลา")}${sw("dash.groups", U.dash.groups, "สัดส่วนตามกลุ่มปัญหา")}${sw("dash.hours", U.dash.hours, "ช่วงเวลาที่เกิดปัญหา")}${sw("dash.heat", U.dash.heat, "ตารางรายวัน")}${sw("dash.more", U.dash.more, "แยกตามพื้นที่ / โปรแกรม")}
    <label class="f" style="margin-top:10px"><span class="lab">ช่วงวันที่เริ่มต้น</span><select data-udays ${dis}>${[7, 14, 30, 90].map(n => `<option value="${n}" ${U.dash.days === n ? "selected" : ""}>${n} วัน</option>`).join("")}</select></label>
    <small class="hint">ส่วน Top 10 และการเทียบ 2 ช่วงแสดงเสมอ</small></div>`;
  h += `<div class="card">${sec("factory", "พื้นที่ (Plant)", "คั่นด้วยเครื่องหมายจุลภาค เช่น PF1, PF2, PF3")}<input data-uplants value="${esc(plantsList().join(", "))}" autocapitalize="characters" ${dis}>
    <small class="hint">รายชื่อหม้อของแต่ละพื้นที่ แก้ได้ที่แท็บ ตั้งค่า · เอาพื้นที่ออกจากรายการ ข้อมูลเก่ายังอยู่ครบ</small></div>`;
  h += `<div class="card">${sec("spark", "ปุ่มคำถามด่วน AI", "บรรทัดละ 1 คำถาม (สูงสุด 12) · เว้นว่าง = ใช้ชุดเริ่มต้น")}<textarea data-uai rows="6" ${dis}>${esc(aiQuick().join("\n"))}</textarea></div>`;
  h += `<div class="card">${sec("download", "สำรอง / คืนค่า")}
    <div class="row" style="flex-wrap:wrap"><button class="soft" id="uiExport">${I("download")}ส่งออกไฟล์ตั้งค่า</button><button class="soft" id="uiImportBtn" ${dis}>${I("up")}นำเข้าไฟล์</button><input type="file" accept="application/json,.json" id="uiImport" hidden>
      <button class="danger" id="uiReset" ${dis}>${I("x")}คืนค่าเริ่มต้นทั้งหมด</button></div>
    <small class="hint">คืนค่าเฉพาะหน้าตา (แท็บนี้) ไม่กระทบข้อมูลที่บันทึก หัวข้อปัญหา หรือรายชื่อหม้อ</small></div>`;
  $("#main").innerHTML = h; wireUI();
}
function wireUI() {
  const m = $("#main");
  $("#uiExport").onclick = uiExport;
  if (!S.canAdmin) { $("#unlock").onclick = async () => { if (await unlockAdmin()) viewUI(); }; return; }
  const redo = () => { const y = window.scrollY; viewUI(); window.scrollTo(0, y); };
  const ed = (fn, re) => { const c = JSON.parse(JSON.stringify(U)); fn(c); S.config.ui = c; applyUI(); renderNav(); uiSave(); if (re) redo(); };
  const setP = (c, path, v) => { const ks = path.split("."), last = ks.pop(); ks.reduce((o, k) => o[k], c)[last] = v; };
  const isHex = v => /^#[0-9a-f]{6}$/i.test(v);
  m.oninput = e => { const x = e.target, ds = x.dataset;  // ช่องข้อความ: ไม่วาดหน้าใหม่ เคอร์เซอร์จะได้ไม่หลุด
    if (ds.up) ed(c => setP(c, ds.up, x.value));
    else if (ds.utl != null) ed(c => { c.tabs[+ds.utl].label = x.value; });
    else if (ds.ustep != null) ed(c => { c.steps[+ds.ustep] = x.value; });
    else if (ds.ugn) ed(c => { c.groups[ds.ugn].name = x.value; });
    else if (ds.uai != null) ed(c => { c.aiQuick = x.value.split("\n").map(q => q.trim()).filter(Boolean); });
    else if (ds.uc && isHex(x.value)) { const v = x.value.toLowerCase(); ed(c => setP(c, ds.uc, v)); m.querySelectorAll(`[data-uc="${ds.uc}"]`).forEach(o => { if (o !== x) o.value = v; }); m.querySelectorAll(".swatch").forEach(s => s.classList.toggle("on", s.dataset.preset === U.navy + U.amber)); }
    else if (ds.ugc) { ed(c => { c.groups[ds.ugc].color = x.value; }); x.closest(".grprow").style.setProperty("--gc", U.groups[ds.ugc].color); }
  };
  m.onchange = e => { const x = e.target, ds = x.dataset;
    if (ds.ub) ed(c => setP(c, ds.ub, x.checked));
    else if (ds.uts != null) ed(c => { c.tabs[+ds.uts].show = x.checked; }, true);
    else if (ds.udef != null) ed(c => { c.defaultTab = x.value; });
    else if (ds.umax != null) ed(c => { c.form.maxPhotos = +x.value; });
    else if (ds.udays != null) ed(c => { c.dash.days = +x.value; });
    else if (ds.ugi) ed(c => { c.groups[ds.ugi].icon = x.value; }, true);
    else if (ds.utime) { const c2 = { ...U, [ds.utime]: x.value }; if (hmMin(c2.dsStart) >= hmMin(c2.dsEnd)) { toast("เวลาเริ่มกะ DS ต้องก่อนเวลาสิ้นสุด"); x.value = U[ds.utime]; return; } ed(c => { c[ds.utime] = x.value; }, true); }
    else if (ds.uplants != null) {
      const L = [...new Set(x.value.split(",").map(v => v.replace(/\s+/g, " ").trim().toUpperCase()).filter(v => /^[A-Z0-9][A-Z0-9 _./-]{0,19}$/.test(v)))].slice(0, 20);
      if (!L.length) { toast("ต้องมีอย่างน้อย 1 พื้นที่"); x.value = plantsList().join(", "); return; }
      S.config.plants = L; saveConfig(); redo(); toast("บันทึกรายชื่อพื้นที่แล้ว");
    }
    else if (x.id === "uiImport" && x.files[0]) { const fr = new FileReader(); fr.onload = () => { try { const o = JSON.parse(fr.result); S.config.ui = JSON.parse(JSON.stringify(uiCfg(o.ui || o)));
        applyUI(); renderNav(); uiSave(); redo(); toast("นำเข้าการตั้งค่าแล้ว"); } catch { toast("ไฟล์ไม่ถูกต้อง"); } }; fr.readAsText(x.files[0]); x.value = ""; }
  };
  m.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.id === "ugNewName") { e.preventDefault(); $("#ugAdd").click(); } });
  m.onclick = e => { const b = e.target.closest("button"); if (!b) return; const ds = b.dataset;
    if (b.id === "ugAdd") {  // เพิ่มกลุ่มปัญหาใหม่
      const inp = $("#ugNewName"), name = inp.value.replace(/\s+/g, " ").trim();
      if (!name) { toast("พิมพ์ชื่อกลุ่มก่อน"); inp.focus(); return; }
      if (Object.values(U.groups).some(G => G.name.trim().toLowerCase() === name.toLowerCase())) { toast(`มีกลุ่ม "${name}" อยู่แล้ว`); inp.select(); return; }
      const key = "g" + Math.random().toString(36).slice(2, 8), color = $("#ugNewColor").value, icon = $("#ugNewIcon").value;
      ed(c => { c.groups[key] = { name, color, icon }; }, true); toast(`เพิ่มกลุ่ม "${name}" แล้ว · ไปเลือกหัวข้อเข้ากลุ่มนี้ได้ที่แท็บ ตั้งค่า`);
      setTimeout(() => { const r = m.querySelector(`[data-ugn="${key}"]`); if (r) { r.closest(".grprow").scrollIntoView({ block: "center", behavior: "smooth" }); r.closest(".grprow").classList.add("flashnew"); } }, 50);
      return; }
    if (ds.ugdel) { const g = ds.ugdel, G = U.groups[g], used = S.config.categories.filter(c => !c.deleted && c.grp === g);
      confirmBox(`ลบกลุ่ม "${G.name}"?${used.length ? ` หัวข้อ ${used.length} หัวข้อในกลุ่มนี้จะย้ายไป "${U.groups.other.name}"` : ""}`, () => {
        used.forEach(c => { c.grp = "other"; }); ed(c => { delete c.groups[g]; }, true); toast(`ลบกลุ่ม "${G.name}" แล้ว`); });
      return; }
    if (ds.preset) ed(c => { c.navy = ds.preset.slice(0, 7); c.amber = ds.preset.slice(7); }, true);
    else if (ds.uscale) ed(c => { c.scale = +ds.uscale; }, true);
    else if (ds.utmv) { const [i, d] = ds.utmv.split(".").map(Number); ed(c => { [c.tabs[i], c.tabs[i + d]] = [c.tabs[i + d], c.tabs[i]]; }, true); }
    else if (b.id === "uiImportBtn") $("#uiImport").click();
    else if (b.id === "uiReset") confirmBox("คืนค่าหน้าตาทั้งหมดเป็นค่าเริ่มต้น?", () => { S.config.ui = {}; applyUI(); renderNav(); uiSave(); redo(); toast("คืนค่าเริ่มต้นแล้ว"); });
  };
}

