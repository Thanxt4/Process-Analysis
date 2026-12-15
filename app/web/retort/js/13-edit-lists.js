/* ---------- เพิ่ม/ลบ พื้นที่ · หม้อ · หัวข้อปัญหา (ลบต้องใส่รหัสผ่านผู้ดูแล) ---------- */
const MG_LABEL = { plant: "พื้นที่ (Plant)", retort: "หม้อ", category: "หัวข้อปัญหา" };
const qHead = (title, kind) => `<div class="qrow"><h2 class="q">${title}</h2><button class="ghost sm mgbtn ${S.mg === kind ? "on" : ""}" data-mg="${S.mg === kind ? "" : kind}">${I(S.mg === kind ? "check" : "pen")}${S.mg === kind ? "เสร็จ" : "เพิ่ม/ลบ"}</button></div>`;
function mgPanel(kind, d) {
  const all = Object.values(S.items);
  const rows = kind === "plant" ? plantsList().map(pl => ({ key: pl, name: pl, sub: `${plantRetorts(pl).length} หม้อ · บันทึกแล้ว ${all.filter(x => x.plant === pl).length} รายการ`, icon: "factory" }))
    : kind === "retort" ? plantRetorts(d.plant).map(r => ({ key: r, name: r, sub: `บันทึกแล้ว ${all.filter(x => x.retort === r).length} รายการ`, icon: "grid" }))
    : S.config.categories.filter(c => c.active && !c.deleted).map(c => ({ key: c.id, name: c.name, sub: `${esc(grpOf(c).name)} · บันทึกแล้ว ${all.filter(x => x.category === c.id).length} รายการ`, icon: grpOf(c).icon, color: grpOf(c).color }));
  const ph = { plant: "ชื่อพื้นที่ใหม่ เช่น PF3", retort: `ชื่อหม้อใหม่ เช่น ${d.plant === "PF2" ? "RC22" : "RP22"}`, category: "ชื่อหัวข้อปัญหาใหม่" }[kind];
  return `<div class="card mgcard">
    <div class="mg-add"><input id="mgIn" placeholder="${esc(ph)}" maxlength="${kind === "category" ? 120 : 20}" autocomplete="off"${kind === "category" ? "" : ' autocapitalize="characters"'}><button class="pri" id="mgAdd" data-kind="${kind}">${I("plus")}เพิ่ม</button></div>
    ${rows.map(r => `<div class="mgrow"><span class="gic" ${r.color ? `style="--gc:${r.color};color:${r.color};background:color-mix(in srgb,${r.color} 13%,#fff)"` : ""}>${I(r.icon)}</span><div><b>${esc(r.name)}</b><small>${r.sub}</small></div>
      <button class="danger sm mgdel" data-del="${kind}" data-key="${esc(r.key)}" ${rows.length <= 1 && kind !== "category" ? 'disabled title="ต้องมีอย่างน้อย 1 รายการ"' : ""}>${I("trash")}ลบ</button></div>`).join("") || `<p class="sub">ยังไม่มีรายการ</p>`}
    <small class="hint">${I("info")} เพิ่มได้ทันที · การลบต้องใส่รหัสผ่านผู้ดูแล · ข้อมูลที่บันทึกไว้แล้วยังอยู่ครบ</small></div>`;
}
function askDelete(kind, key, after) {
  const d = S.draft || {};
  const name = kind === "category" ? (catById(key)?.name || key) : key;
  const sup = S.role === "sup";  // หัวหน้าที่เข้าระบบแล้ว ไม่ต้องใส่รหัสซ้ำ
  modal(`<div class="delic">${I("trash")}</div><h2 style="text-align:center">ลบ${MG_LABEL[kind]} "${esc(name)}"?</h2>
    <p class="sub" style="text-align:center;margin:4px 0 14px">${kind === "plant" ? "หม้อในรายการของพื้นที่นี้จะถูกเอาออกด้วย · " : ""}รายการที่บันทึกไว้แล้วยังอยู่ครบ และยังดูในหน้ารายการ/วิเคราะห์ได้</p>
    ${sup ? "" : `<label class="f"><span class="lab">รหัสผ่านสำหรับลบ</span><input type="password" id="delPin" inputmode="numeric" autocomplete="off" placeholder="ใส่รหัสผ่าน" style="text-align:center;font-size:20px;letter-spacing:4px"></label>`}
    <p class="sub" id="delErr" style="color:var(--bad);min-height:20px;margin:6px 0 0"></p>
    <div class="row" style="margin-top:6px"><button class="blk" data-close>ยกเลิก</button><button class="blk delbtn" id="delOk">${I("trash")}ลบ</button></div>`, box => {
    const inp = box.querySelector("#delPin"), err = box.querySelector("#delErr"), ok = box.querySelector("#delOk");
    setTimeout(() => (inp || ok).focus(), 60);
    if (inp) inp.onkeydown = e => { if (e.key === "Enter") ok.click(); };
    ok.onclick = async () => {
      const pin = sup ? "" : inp.value.trim(); if (!sup && !pin) { err.textContent = "กรุณาใส่รหัสผ่าน"; inp.focus(); return; }
      ok.disabled = true;
      const body = { pin, kind, name: kind === "category" ? "" : key, id: kind === "category" ? key : "" };
      if (kind === "retort") { body.plant = d.plant; body.base = plantRetorts(d.plant); }
      if (kind === "category") body.base = S.config.categories;
      try {
        const r = await jpost("/api/retort/remove", body); S.config = migrate(r.config)[0];
        if (kind === "plant" && d.plant === key) { d.plant = ""; d.retort = ""; }
        if (kind === "retort" && d.retort === key) d.retort = "";
        if (kind === "category" && d.cats && d.cats.includes(key)) setCats(d, d.cats.filter(x => x !== key));
        closeModal(); toast(`ลบ${MG_LABEL[kind]} "${name}" แล้ว`); after && after();
      } catch (e) {
        ok.disabled = false;
        if (e.status === 401) { closeModal(); showLock(true); return; }
        err.textContent = e.status === 403 ? "รหัสผ่านไม่ถูกต้อง" : e.status === 405 || e.status === 404 && /Not Found/.test(e.message) ? "เซิร์ฟเวอร์ยังเป็นเวอร์ชันเก่า: วาง main.py ใหม่แล้วรีสตาร์ท" : e.message;
        if (inp) inp.select();
      }
    };
  });
}
/* แผงด้านข้างบนจอคอม: สรุปเร็ว + บันทึกล่าสุด (ใช้ทั้งหน้าบันทึกปกติ และหน้าออก IR) */
function logSide(all) {
    const t = todayISO(), w7 = addDays(t, -6);
    const today = all.filter(x => x.date === t), week = all.filter(x => x.date >= w7 && x.date <= t);
    const topW = groupSum(week.map(x => ({ ...x })), x => x.category)[0];
    const recent = [...all].sort((a, b) => b.createdAt - a.createdAt).slice(0, 6);
    const d7 = dayList(w7, t).map(d => [d, week.filter(x => x.date === d).length]); const mx7 = Math.max(1, ...d7.map(r => r[1]));
    const nWait = reportGroups(all.filter(x => kindOf(x) === "ir" && !x.approvedBy)).length;
    const side = `<div class="card">${sec("chart", "สรุปเร็ว", nWait ? `รออนุมัติ ${nWait} รายการ` : "อนุมัติครบแล้ว")}
        <div class="cmpbox"><div><b>${today.length}</b><span>ปัญหาวันนี้</span></div><div><b>${week.length}</b><span>7 วันล่าสุด</span></div></div>
        <div class="mini7">${d7.map(([d, v]) => `<div class="${d === t ? "td" : ""}" title="${thLong(d)} · ${v} ครั้ง"><b>${v || ""}</b><span class="bw"><span class="${v ? "on" : ""}" style="height:${v ? Math.max(8, v / mx7 * 100) : 0}%"></span></span><small>${TH_DOW[new Date(d + "T00:00:00").getDay()]}</small></div>`).join("")}</div>
        ${topW ? `<div class="sub">เกิดบ่อยสุดใน 7 วัน: <b style="color:var(--ink)">${esc(catById(topW[0])?.name || "-")}</b> (${topW[1]} ครั้ง)</div>` : `<div class="sub">7 วันล่าสุดยังไม่มีปัญหา</div>`}</div>
      ${U.form.recent ? `<div class="card">${sec("list", "บันทึกล่าสุด", "", `<button class="ghost sm" data-view-go="list">ดูทั้งหมด</button>`)}${recent.length ? recent.map(itemRow).join("") : `<p class="sub">ยังไม่มีบันทึก</p>`}</div>` : ""}`;
  return side;
}
function viewLog() {
  if (!S.draft) { S.draft = newDraft(); S.step = 1; S.more = false; S.catPick = true; }
  if (S.justSaved) return viewSaved();
  const d = S.draft; d.photos = d.photos || []; if (!d.cats) setCats(d, d.category ? [d.category] : []);
  d.cats = d.cats.filter(id => catById(id)); d.category = d.cats[0] || "";
  if (S.step === 4 && !S.catPick && d.cats.length) S.step = 5;  // ไม่มีขั้นถ่ายรูปแยกแล้ว · เพิ่มรูปในหน้ารายละเอียด (ขั้น 5)
  const cats = S.config.categories.filter(c => c.active || d.cats.includes(c.id));
  const editing = !!S.editingId;
  let h = editing ? `<div class="alert a-info">${I("pen")}<div>กำลังแก้ไขรายการที่บันทึกไว้ <button class="ghost sm" id="cancelEdit">ยกเลิก</button></div></div>` : "";
  h += stepHead(d);
  const all = Object.values(S.items), t0 = todayISO(), w0 = addDays(t0, -6);
  const stat = f => { const L = all.filter(f); return { today: L.filter(x => x.date === t0).length, week: L.filter(x => x.date >= w0 && x.date <= t0).length }; };
  const badge = st => `<span class="zbadge ${st.today ? "ng" : "ok"}">${st.today ? `วันนี้พบปัญหา ${st.today} ครั้ง` : "วันนี้ยังไม่มีปัญหา ✓"}</span><span class="zsub2">7 วัน ${st.week} ครั้ง</span>`;
  const last = lsGet("rt_last", {}) || {};
  const wide = matchMedia("(min-width:1000px)").matches;
  if (S.step === 1 && !wide && !editing && all.length && U.form.todaybar) {
    const nT = all.filter(x => x.date === t0).length, nW = all.filter(x => x.date >= w0 && x.date <= t0).length, nA = all.filter(x => !x.approvedBy).length;
    h += `<div class="todaybar"><div class="${nT ? "bad" : "ok"}"><b>${nT}</b><span>ปัญหาวันนี้</span></div><div><b>${nW}</b><span>7 วันล่าสุด</span></div><div class="${nA ? "warn" : "ok"}"><b>${nA}</b><span>รออนุมัติ</span></div></div>`;
  }
  if (S.step === 1) {
    h += `<h2 class="q">เวลาบันทึก</h2>
      <div class="card timecard">
        <div class="tc-top"><div><div class="tc-date">${thDate(d.date)}</div><div class="tc-time" id="tcTime">${esc(d.time)} น.</div></div>
          <div class="shiftbig ${d.shift}" id="shiftBig"><small>กะ</small><b>${d.shift}</b></div></div>
        <div class="grid" style="margin-top:14px">
          <label class="f"><span class="lab">วันที่</span><input type="date" data-k="date" value="${d.date}"></label>
          <label class="f"><span class="lab">เวลา</span><input type="time" data-k="time" value="${d.time}"></label></div>
        <div class="row sp" style="margin-top:10px;flex-wrap:wrap"><small class="hint" style="margin:0">กะคำนวณจากเวลาอัตโนมัติ · ${shiftHint()}<br>วันใหม่เริ่ม ${DAY_START} น. (แบบ i-Tail) · เวลา 00:00–06:59 นับเป็นวันก่อนหน้า</small><button class="ghost sm" id="nowBtn">${I("clock")}ใช้เวลาปัจจุบัน</button></div>
      </div>
      <button class="pri blk savebig" id="timeOk">ถัดไป${I("right")}</button>`;
  } else if (S.step === 2) {
    h += qHead(`เลือกพื้นที่`, "plant") + (S.mg === "plant" ? mgPanel("plant", d) : `${pickBar("plant", "ค้นหาพื้นที่ · พิมพ์ชื่อใหม่แล้วกด เพิ่ม เช่น PF3")}<div class="zcards two">${plantsList().map(pl => { const rs = plantRetorts(pl);
      return `<button class="zc big2 ${d.plant === pl ? "on" : ""}" data-plant="${esc(pl)}" data-s="${esc(pl.toLowerCase())}"><b>${esc(pl)}<span class="gtag">${rs.length} หม้อ</span></b>
        <span class="zrow">${badge(stat(x => x.plant === pl))}${last.plant === pl ? `<span class="zsub2">· ล่าสุด</span>` : ""}</span>${I("right")}</button>`; }).join("")}</div>`);
  } else if (S.step === 3) {
    const rl = plantRetorts(d.plant), groups = retGroups(rl);
    const card = (r, srch) => { const n = progsFor(r).length;
      return `<button class="zc ${d.retort === r ? "on" : ""}" data-retort="${esc(r)}"${srch ? ` data-s="${esc(r.toLowerCase())}"` : ""}><b>${esc(r)}</b><span class="zs">${n ? `${n} โปรแกรม` : "ยังไม่มีตารางโปรแกรม"}</span><span class="zrow">${badge(stat(x => x.retort === r))}</span>${I("right")}</button>`; };
    // หลายกลุ่ม (เช่น PF1: RP / RA / RS / RT) → เลือกกลุ่มก่อน · พิมพ์ค้นหา = หาหม้อจากทุกกลุ่ม
    const g = groups.length < 2 ? "" : S.rgrp && S.rgrp.plant === d.plant ? S.rgrp.g : d.retort && rl.includes(d.retort) ? retPre(d.retort) : "";
    const cur = groups.find(([k]) => k === g), eg = d.plant === "PF2" ? "RC22" : g ? `${g}${String(Math.max(0, ...cur[1].map(retNum).filter(isFinite)) + 1).padStart(2, "0")}` : groups.length > 1 ? "RT08" : "RP22";
    const title = groups.length < 2 ? `${esc(d.plant)} · เลือกหม้อ <span class="sub" style="font-weight:400">${rl.length} หม้อ</span>`
      : cur ? `${esc(d.plant)} · หม้อ ${esc(g)} <span class="sub" style="font-weight:400">${cur[1].length} หม้อ</span>`
      : `${esc(d.plant)} · เลือกกลุ่มหม้อ <span class="sub" style="font-weight:400">${groups.length} กลุ่ม · ${rl.length} หม้อ</span>`;
    const main = groups.length < 2 ? "" : cur
      ? `<div class="rgtabs" role="tablist">${groups.map(([k, L]) => `<button type="button" role="tab" class="${k === g ? "on" : ""}" data-rgrp="${esc(k)}">${esc(k)}<em>${L.length}</em></button>`).join("")}</div>
        <div class="zcards">${cur[1].map(r => card(r, false)).join("")}</div>`
      : `<div class="zcards two">${groups.map(([k, L]) => `<button class="zc big2 rgcard ${L.includes(d.retort) ? "on" : ""}" data-rgrp="${esc(k)}"><b>${esc(k)}<span class="gtag">${L.length} หม้อ</span></b>
          <span class="zs">${retRangeText(L).split(", ").map(t => `<span class="rgr">${esc(t)}</span>`).join(", ")}</span><span class="zrow">${badge(stat(x => L.includes(x.retort)))}</span>${I("right")}</button>`).join("")}</div>`;
    h += qHead(title, "retort") + (S.mg === "retort" ? mgPanel("retort", d) : `
      ${pickBar("retort", `ค้นหาหม้อ · พิมพ์หม้อใหม่แล้วกด เพิ่ม เช่น ${eg}`)}
      ${groups.length < 2 ? `<div class="zcards">${rl.map(r => card(r, true)).join("")}</div>`
        : `<div class="rgw"><div class="rgmain">${main}</div><div class="zcards rgall hide">${rl.map(r => card(r, true)).join("")}</div></div>`}`);
  } else if (S.step === 4 && (S.catPick || !d.cats.length)) {
    const multi = !editing;
    const wk = {}; all.filter(x => x.date >= w0 && x.date <= t0 && x.retort === d.retort).forEach(x => wk[x.category] = (wk[x.category] || 0) + 1);
    h += qHead(`${esc(d.retort)} · เกิดปัญหาอะไร? <span class="sub" style="font-weight:400">${cats.length} หัวข้อ</span>`, "category") + (S.mg === "category" ? mgPanel("category", d) : `
      ${multi ? `<p class="pickhelp">${I("check")}เลือกได้หลายปัญหา แตะเพื่อเลือก/เอาออก แล้วกด <b>ถัดไป</b></p>` : ""}
      ${pickBar("category", "ค้นหาปัญหา เช่น cooling, กราฟ, สตีม, ไฟฟ้า")}
      <div class="biglist catlist">${cats.map((c, i) => { const G = grpOf(c); const nc = (c.causes || []).length;
        const si = d.cats.indexOf(c.id);
        return `<button class="big cat ${si >= 0 ? "on" : ""} ${multi ? "multi" : ""}" data-cat="${c.id}" data-s="${esc((i + 1) + " " + c.name + " " + (c.causes || []).join(" ") + " " + G.name).toLowerCase()}" data-n="${esc(c.name.toLowerCase())}" style="--gc:${G.color}"><span class="gic">${I(G.icon)}</span><span class="nm"><span class="cn"><em>${i + 1}</em>${esc(c.name)}</span><small>${nc ? esc(c.causes.join(" · ")) : esc(G.name)}</small></span>${wk[c.id] ? `<span class="wk" title="หม้อนี้ 7 วันล่าสุด">${wk[c.id]}</span>` : ""}${multi ? `<span class="ck">${si >= 0 ? si + 1 : ""}</span>` : I("right")}</button>`; }).join("")}</div>
      ${cats.length ? "" : `<p class="sub">ยังไม่มีหัวข้อ เพิ่มได้ที่ช่องค้นหาด้านบน</p>`}
      ${multi ? `<button class="pri blk savebig catnext" id="catNext" ${d.cats.length ? "" : "disabled"}>${catNextLabel(d)}</button>` : ""}`);
  } else if (S.step === 4) {  // หน้าถ่ายรูปแยก (เดิม) → ย้ายไปอยู่ในการ์ดรายละเอียดของขั้นที่ 5 แล้ว
    S.step = 5; return viewLog();
  } else {
    const progs = progsFor(d.retort); const sel = d.programDoc ? progByKey(d.programDoc + "#" + d.program) : null;
    const cs = d.cats.map(catById).filter(Boolean), many = cs.length > 1;
    // Retort no./รอบหม้อ: เติม "หม้อ/" ให้ (เช่น RC02/) เหลือพิมพ์เลขรอบต่อท้าย · เปลี่ยนหม้อแล้วยังไม่ได้พิมพ์เลข → เปลี่ยนตาม
    if (!editing && d.retort && (!String(d.batch || "").trim() || /^[A-Za-z]+\d+\/$/.test(d.batch))) d.batch = d.retort + "/";
    const fields = []; cs.forEach(c => (c.fields || []).forEach(fl => { if (!fields.some(x => x.key === fl.key)) fields.push(fl); }));
    if (editing && !d.kind) d.kind = kindOf(d);
    const photoCard = `<div class="card photocard">${sec("camera", "รูปถ่ายปัญหา", d.photos.length ? `${d.photos.length} รูป · เพิ่มหรือลบรูปได้` : "ยังไม่มีรูป · รูปจะมีเวลาประทับอัตโนมัติ (ไม่บังคับ)")}${photoPicker(d)}</div>`;
    h += catHead(d, `data-step="4"`) + (!d.kind ? kindPick() : `
      ${kindSeg(d)}
      ${d.kind === "gen" ? genCard(d, many) : U.form.more ? pirCard(d, many, fields) : photoCard}
      ${!editing ? "" : cs.map((c, ci) => { const G = grpOf(c), pc = d.pc[c.id] || { cause: "", action: "" };
        return `<div class="card formcard pcard ${many ? "many" : ""}" data-cid="${c.id}" style="--gc:${G.color}">
        ${many ? `<div class="pchead"><span class="gic">${I(G.icon)}</span><div><small>ปัญหาที่ ${ci + 1} / ${cs.length}</small><b>${esc(c.name)}</b></div></div>` : ""}
        <label class="f"><span class="lab">สาเหตุ</span><textarea class="causeIn" data-cid="${c.id}" rows="2" placeholder="กรอกสาเหตุของปัญหา">${esc(pc.cause)}</textarea></label>
        <div style="margin-top:10px">${pickBar("cause", "ค้นหาสาเหตุ หรือเพิ่มสาเหตุใหม่เข้ารายการ", c.id)}</div>
        <div class="sugg">${[...(c.causes || []), UNKNOWN].map(x => `<button class="chip ${pc.cause === x ? "on" : ""}" data-sug="${esc(x)}" data-s="${esc(x.toLowerCase())}">${esc(x)}</button>`).join("")}</div>
        ${U.form.action ? `<label class="f" style="margin-top:14px"><span class="lab">การแก้ไข</span><textarea class="actIn" data-cid="${c.id}" rows="3" placeholder="แก้ไขอย่างไร เช่น ปรับวาล์ว แจ้งช่าง ฆ่าเชื้อซ้ำ">${esc(pc.action)}</textarea></label>` : ""}
      </div>`; }).join("")}
      ${U.form.impact || U.form.program ? `<div class="card formcard sharedcard">
        ${U.form.impact ? `<div><span class="lab">ผลต่อสินค้า</span><div class="seg"><button data-impact="none" class="${d.impact === "none" ? "on" : ""}">ไม่กระทบสินค้า</button><button data-impact="hold" class="${d.impact === "hold" ? "on warnc" : ""}">Hold สินค้า</button></div>
          <div class="holdq" id="holdQ" ${d.impact === "hold" ? "" : "hidden"}><span class="lab">จำนวนที่ Hold <span class="req">*</span></span>
            <div class="holdq-r"><input id="holdQty" data-k="holdQty" inputmode="decimal" value="${esc(d.holdQty || "")}" placeholder="0" autocomplete="off"></div></div></div>` : ""}
        ${U.form.program ? `<label class="f" ${U.form.impact ? 'style="margin-top:14px"' : ""}><span class="lab">โปรแกรมที่ใช้ <span class="req">*</span></span>
          <div class="row pgrow"><span class="pgbox ${d.program === PG_NONE ? "off" : ""}"><b>P</b><input id="progIn" list="progList" value="${esc(d.program === PG_NONE ? "" : pgNorm(d.program))}" placeholder="${d.program === PG_NONE ? "ไม่มี PG" : "เลขโปรแกรม เช่น 38"}" autocomplete="off" maxlength="3" inputmode="numeric" pattern="[0-9]*" ${d.program === PG_NONE ? "disabled" : ""}></span>
            <button type="button" class="soft sm pgnone ${d.program === PG_NONE ? "on" : ""}" id="pgNone" style="flex:0 0 auto">${d.program === PG_NONE ? "✓ " : ""}ไม่มี PG</button>
            <datalist id="progList">${[...new Set(progs.map(p => p.no))].map(no => { const ps = progs.filter(x => x.no === no); return `<option value="${esc(no)}">${esc(ps.map(p => p.note || p.doc).filter(Boolean).join(" · ") || `โปรแกรม P${no}`)}</option>`; }).join("")}</datalist>${sel ? `<button class="soft sm" id="progSpec" style="flex:0 0 auto">ดูค่าควบคุม</button>` : ""}</div></label>` : ""}
      </div>` : ""}
      <div class="card signcard"><span class="lab">ลงนามผู้บันทึก <span class="req">*</span></span>
        <input id="signIn" data-k="by" value="${esc(d.by || S.user)}" placeholder="ชื่อผู้บันทึก" autocomplete="off">
        <div class="signline"><span>(${esc(d.by || S.user || "................")})</span><small>วันที่ ${dmy(d.date)} เวลา ${esc(d.time)} น. กะ ${d.shift}</small></div></div>
      <div id="formErr"></div>
      <button class="pri blk savebig" id="saveBtn">${I("check")}${editing ? "บันทึกการแก้ไข" : many ? `บันทึก ${cs.length} ปัญหา` : "บันทึก"}</button>`);
  }
  if (wide) {
    const side = logSide(all);
    h = `<div class="logL">${h}</div><aside class="logR">${side}</aside>`;
  } else if (S.step <= 2 && !editing) {
    const recent = [...all].sort((a, b) => b.createdAt - a.createdAt).slice(0, 3);
    if (recent.length && U.form.recent) h += `<div class="card mrecent" style="margin-top:18px">${sec("list", "บันทึกล่าสุด", "", `<button class="ghost sm" data-view-go="list">ดูทั้งหมด</button>`)}${recent.map(itemRow).join("")}</div>`;
  }
  $("#main").classList.toggle("split", wide);
  markAnim("log" + S.step + (S.catPick ? "c" : "") + (editing ? "e" : ""));
  $("#main").innerHTML = h;
  wireLog();
}
function viewSaved() {
  const L = Array.isArray(S.justSaved) ? S.justSaved : [S.justSaved], x = L[0], many = L.length > 1;
  markAnim("saved" + x.id);
  $("#main").innerHTML = `<div class="card done-card"><div class="okic">${I("check")}</div><h2>${many ? `บันทึกแล้ว ${L.length} ปัญหา` : "บันทึกแล้ว"}</h2>
    ${many ? `<p class="sub" style="margin:6px 0 0">${esc(x.plant)} · ${esc(x.retort)}</p>
      <div class="savedlist">${L.map(r => `<div class="srow"><div><b>${esc(catById(r.category)?.name || "")}</b><small>${esc(causeText(r))}</small></div><button class="ghost sm" data-esaved="${esc(r.id)}">${I("pen")}แก้ไข</button></div>`).join("")}</div>`
      : `<p class="sub" style="margin:6px 0 0">${esc(catById(x.category)?.name || "")} · ${esc(x.retort)}${causeText(x) ? `<br>${esc(causeText(x))}` : ""}</p>`}
    <div class="meta2"><span>${dmy(x.date)} ${esc(x.time)} น.</span><span>กะ ${esc(x.shift)}</span>${x.plant ? `<span>${esc(x.plant)}</span>` : ""}${(x.photos || []).length ? `<span>รูป ${x.photos.length}</span>` : ""}${x.impact === "hold" ? `<span style="color:var(--warn)">${esc(holdTxt(x))}</span>` : ""}</div></div>
    <button class="pri blk savebig" id="again">${I("plus")}บันทึกปัญหาอื่น</button>
    ${kindOf(L[0]) === "ir" ? `<button class="blk" id="savedIR" style="margin-top:10px">${I("grid")}คัดลอกเป็นแบบฟอร์ม IR</button>` : ""}
    <div class="row" style="margin-top:10px">${many ? "" : `<button class="blk" id="editSaved">${I("pen")}แก้ไขรายการนี้</button>`}${S.role === "sup" ? `<button class="blk" id="seeAn">${I("chart")}ดูสรุป</button>` : `<button class="blk" id="seeList">${I("list")}ดูรายการ</button>`}</div>
    <p class="sub" style="text-align:center;margin:12px 0 0">แก้ไขรายการที่บันทึกไว้ก่อนหน้าได้ที่แท็บ <b>${esc((U.tabs.find(t => t.k === "list") || {}).label || "รายการ")}</b> → แตะรายการ → แก้ไข</p>`;
  if ($("#savedIR")) $("#savedIR").onclick = () => irCopyDlg([problemToIRG(L)]);
  $("#again").onclick = () => { S.justSaved = null; S.draft = null; render(); };
  if ($("#editSaved")) $("#editSaved").onclick = () => { S.justSaved = null; S.draft = null; openEdit(x.id); };
  document.querySelectorAll("[data-esaved]").forEach(b => b.onclick = () => { S.justSaved = null; S.draft = null; openEdit(b.dataset.esaved); });
  const go2 = v => { S.justSaved = null; S.draft = null; S.view = v; S.viewAuto = false; lsSet("rt_view", S.view); render(); };
  if ($("#seeAn")) $("#seeAn").onclick = () => go2("analyze");
  if ($("#seeList")) $("#seeList").onclick = () => go2("list");
}
// จำนวนที่ Hold: "Hold 120 กระป๋อง" (รายการเก่าที่ไม่มีจำนวน = "Hold")
const holdTxt = x => x.impact !== "hold" ? "" : "Hold" + (x.holdQty ? ` ${Number(x.holdQty).toLocaleString()} ${x.holdUnit || ""}`.trimEnd() : "");
function causeText(x) { return x.cause === "__other" ? (x.causeOther || "อื่นๆ") : x.cause; }
const itemTitle = x => causeText(x) || catById(x.category)?.name || "ไม่ระบุสาเหตุ";  // ไม่ได้กรอกสาเหตุ → ใช้ชื่อหัวข้อปัญหา
const fmtTs = ms => { if (!ms) return ""; const d = new Date(ms); return `${dmy(bizISO(d))} ${pad(d.getHours())}:${pad(d.getMinutes())} น.`; };
const apprTag = x => kindOf(x) !== "ir" ? "" : x.approvedBy
  ? `<span class="tag ok" title="อนุมัติเมื่อ ${esc(fmtTs(x.approvedAt))}">${I("check")} อนุมัติ · ${esc(x.approvedBy)}</span>`
  : `<span class="tag wait">รออนุมัติ</span>`;
function approveItem(idv, undo) {
  const ids = String(idv).split(",").filter(k => S.items[k]), id = ids[0], x = S.items[id]; if (!x) return;
  const last = lsGet("rt_approver", "") || S.user;
  modal(`<h2>${undo ? "ยกเลิกการอนุมัติ" : "อนุมัติรายการนี้"}</h2>
    <p class="sub" style="margin:2px 0 12px">${esc(itemTitle(x))} · ${esc(x.retort || "")} · ${dmy(x.date)} ${esc(x.time)}</p>
    ${undo ? "" : `<label class="f"><span class="lab">ชื่อผู้อนุมัติ <span class="req">*</span></span><input id="apName" value="${esc(last)}" placeholder="ชื่อผู้อนุมัติ" autocomplete="off"></label>`}
    <p class="sub" id="apErr" style="color:var(--bad);min-height:20px;margin:8px 0 0"></p>
    <div class="row" style="margin-top:6px"><button class="blk" data-close>ยกเลิก</button><button class="blk pri" id="apOk">${I("check")}${undo ? "ยืนยันยกเลิก" : "อนุมัติ"}</button></div>`, box => {
    const nm = box.querySelector("#apName");
    setTimeout(() => (nm || box.querySelector("#apOk")).focus(), 50);
    box.querySelector("#apOk").onclick = async () => {
      const name = nm ? nm.value.trim() : "";
      if (!undo && !name) { box.querySelector("#apErr").textContent = "กรุณาใส่ชื่อผู้อนุมัติ"; return; }
      try {
        for (const k of ids) { const r = await jpost(`/api/retort/problems/${encodeURIComponent(k)}/approve`, { name, undo: !!undo }); S.items[k] = normItem(r.item); } if (name) lsSet("rt_approver", name);
        closeModal(); toast(undo ? "ยกเลิกการอนุมัติแล้ว" : `อนุมัติแล้ว · ${name}`); render();
      } catch (e) { if (e.status === 401) { closeModal(); showLock(true); return; } box.querySelector("#apErr").textContent = e.status === 405 ? "เซิร์ฟเวอร์ยังเป็นเวอร์ชันเก่า: วาง main.py ใหม่แล้วรีสตาร์ทเซิร์ฟเวอร์" : e.message; }
    };
    if (nm) nm.onkeydown = e => { if (e.key === "Enter") box.querySelector("#apOk").click(); };
  });
}
function itemRow(x) {
  const c = catById(x.category);
  return `<button class="item" data-edit="${x.id}"><span class="bar" style="background:${catColor(x.category)}"></span><span class="b"><b>${esc(itemTitle(x) || "ไม่ระบุสาเหตุ")}</b>
    <span class="meta">${esc(c ? c.name : "หัวข้อที่ถูกลบ")} · ${esc([x.plant, x.retort || "-", x.program ? "P" + x.program : ""].filter(Boolean).join(" "))} · ${dmy(x.date)} ${esc(x.time)} ${x.shift}${x.duration ? ` · ${esc(fmtDur(x.duration))}` : ""}${x.by ? ` · บันทึก ${esc(x.by)}` : ""}</span></span><span class="tags">${apprTag(x)}<span>${(x.photos || []).length ? `<span class="tag">${I("camera")} ${x.photos.length}</span> ` : ""}${x.impact === "hold" ? `<span class="tag hold">${esc(holdTxt(x))}</span>` : ""}${x.demo ? ' <span class="tag">Demo</span>' : ""}</span></span></button>`;
}
