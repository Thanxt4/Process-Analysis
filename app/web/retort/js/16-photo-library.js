/* ---------- คลังรูปของฉัน (แยกตามบัญชี · แยกตามหม้อ) ----------
   แนบรูปแล้วกด "เพิ่มเข้าคลัง" → เก็บไว้กับบัญชี พร้อมรายละเอียด (หม้อ / รอบ / วันที่ / ปัญหา) · ดึงกลับมาแนบใหม่ได้จาก "คลังในแอป" */
const LIB = { items: null, busy: false, q: "", ret: "all" };
const libHas = fn => !!(LIB.items && LIB.items.some(x => x.fn === fn));
async function libLoad(force) {
  if (LIB.items && !force) return LIB.items;
  try { const r = await fetch("/api/me/photolib", { cache: "no-store" }); LIB.items = r.ok ? (await r.json()).items || [] : null; } catch { LIB.items = null; }
  return LIB.items;
}
function libMeta(d, fn) {  // รายละเอียดของรูปจากฟอร์มที่กำลังกรอก
  const rows = d._rows || (typeof irRowsOf === "function" ? irRowsOf(d) : []), tags = pdTagsOf(rows);
  return { fn, retort: d.retort || "", plant: d.plant || "", batch: tags.join(", ") || (/\/\d/.test(d.batch || "") ? d.batch : ""), date: d.date || "", time: d.time || "", shift: d.shift || "",
    cats: (d.cats || []).map(c => catById(c)?.name || "").filter(Boolean).join(" · "), kind: d.kind || "", by: d.by || S.user || "" };
}
async function libAdd(d, fns) {
  if (!MY.acct) { toast("เข้าสู่ระบบบัญชีที่หน้าหลักก่อน · คลังรูปแยกตามบัญชี"); return false; }
  try { const r = await jpost("/api/me/photolib", { items: fns.map(fn => libMeta(d, fn)) }); await libLoad(true);
    toast(r.added > 1 ? `เพิ่ม ${r.added} รูปเข้าคลังแล้ว` : "เพิ่มรูปเข้าคลังแล้ว"); return true; }
  catch (e) { toast("เพิ่มเข้าคลังไม่สำเร็จ: " + e.message); return false; }
}
// กลุ่มตามหม้อ (หม้อล่าสุดก่อน)
function libGroups(L) { const m = new Map(); L.forEach(x => { const k = x.retort || "ไม่ระบุหม้อ"; if (!m.has(k)) m.set(k, []); m.get(k).push(x); }); return [...m.entries()]; }
function libCardHtml(x, pick, on) {
  return `<div class="lib-c ${on ? "on" : ""}"><img src="${photoUrl(x.fn)}?w=1" ${pick ? `data-libpick="${esc(x.fn)}"` : `data-libview="${esc(x.fn)}"`} alt="" loading="lazy">
    <div class="lib-m"><b>${esc(x.batch || x.retort || "-")}</b><small>${esc([x.date ? dmy(x.date) : "", x.time, x.shift].filter(Boolean).join(" "))}</small>${x.cats ? `<small>${esc(x.cats)}</small>` : ""}</div>
    ${pick ? (on ? `<span class="lib-ok">${I("check")}</span>` : "") : `<button type="button" class="lib-del" data-libdel="${esc(x.fn)}" title="เอาออกจากคลัง">${I("trash")}</button>`}</div>`;
}
// หน้าต่างคลังรูป · pick = เลือกรูปไปแนบในฟอร์ม (คืนค่าผ่าน onPick)
async function libOpen(pick, onPick, cur) {
  if (!MY.acct) { toast("เข้าสู่ระบบบัญชีที่หน้าหลักก่อน · คลังรูปแยกตามบัญชี"); return; }
  const sel = new Set();
  modal(`<div class="row sp" style="margin-bottom:8px"><h2>${pick ? "เลือกรูปจากคลังของฉัน" : "คลังรูปของฉัน"}</h2><button class="ghost sm" data-close>${I("x")}ปิด</button></div><div id="libBox"><p class="sub">กำลังโหลด…</p></div>`, async box => {
    const L0 = await libLoad(true); const host = box.querySelector("#libBox"); if (!host) return;
    const draw = () => { const L = L0 || [], rets = [...new Set(L.map(x => x.retort || "ไม่ระบุหม้อ"))], q = LIB.q.trim().toLowerCase();
      if (LIB.ret !== "all" && !rets.includes(LIB.ret)) LIB.ret = "all";
      const F = L.filter(x => (LIB.ret === "all" || (x.retort || "ไม่ระบุหม้อ") === LIB.ret) && (!q || [x.retort, x.batch, x.cats, x.date, x.plant].join(" ").toLowerCase().includes(q)));
      host.innerHTML = !L.length ? `<div class="empty"><h3>ยังไม่มีรูปในคลัง</h3><p class="sub">แนบรูปในหน้าบันทึก แล้วกด "เพิ่มเข้าคลัง" ที่รูป</p></div>` : `
        <div class="lib-bar"><div class="lib-rets"><button type="button" data-libret="all" class="${LIB.ret === "all" ? "on" : ""}">ทุกหม้อ <em>${L.length}</em></button>${rets.map(r => `<button type="button" data-libret="${esc(r)}" class="${LIB.ret === r ? "on" : ""}">${esc(r)} <em>${L.filter(x => (x.retort || "ไม่ระบุหม้อ") === r).length}</em></button>`).join("")}</div>
          <input type="search" id="libQ" value="${esc(LIB.q)}" placeholder="ค้นหา หม้อ / รอบ / ปัญหา / วันที่"></div>
        <div class="lib-list">${libGroups(F).map(([r, xs]) => `<div class="lib-g"><div class="lib-gh"><b>${esc(r)}</b><small>${xs.length} รูป</small></div><div class="lib-grid">${xs.map(x => libCardHtml(x, pick, sel.has(x.fn) || (cur || []).includes(x.fn))).join("")}</div></div>`).join("") || `<p class="sub">ไม่พบรูป</p>`}</div>
        ${pick ? `<button class="pri blk" id="libUse" ${sel.size ? "" : "disabled"} style="margin-top:12px">${I("check")}แนบ ${sel.size || ""} รูปที่เลือก</button>` : ""}`; };
    draw();
    host.onclick = async e => {
      const r = e.target.closest("[data-libret]"); if (r) { LIB.ret = r.dataset.libret; draw(); return; }
      const v = e.target.closest("[data-libview]"); if (v) { window.open(photoUrl(v.dataset.libview), "_blank"); return; }
      const p = e.target.closest("[data-libpick]"); if (p) { const f = p.dataset.libpick; if ((cur || []).includes(f)) return; sel.has(f) ? sel.delete(f) : sel.add(f); draw(); return; }
      const dl = e.target.closest("[data-libdel]"); if (dl) { if (!confirm("เอารูปนี้ออกจากคลัง? (รูปในรายการที่บันทึกไปแล้วไม่หาย)")) return;
        try { await api(`/api/me/photolib/${encodeURIComponent(dl.dataset.libdel)}`, { method: "DELETE" }); const i = L0.findIndex(x => x.fn === dl.dataset.libdel); if (i >= 0) L0.splice(i, 1); LIB.items = L0; draw(); } catch (err) { toast(err.message); } return; }
      if (e.target.closest("#libUse")) { closeModal(); onPick && onPick([...sel]); } };
    host.oninput = e => { if (e.target.id !== "libQ") return; LIB.q = e.target.value; clearTimeout(LIB.t); LIB.t = setTimeout(() => { draw(); const i = host.querySelector("#libQ"); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 200); };
  }, "wide");
}
function photoPicker(d) {
  if (!LIB.items && !LIB.busy && MY.acct) { LIB.busy = true; libLoad().then(() => { LIB.busy = false; if (S.view === "log" && S.step === 5) { const y = scrollY; viewLog(); scrollTo(0, y); } }); }
  const full = d.photos.length >= U.form.maxPhotos;
  return `<div class="phbtns">
      <label class="phb cam ${full ? "dis" : ""}"><input type="file" accept="image/*" capture="environment" id="camIn" hidden ${full ? "disabled" : ""}>${I("camera")}<span><b>ถ่ายรูป</b><small>เปิดกล้อง</small></span></label>
      <label class="phb gal ${full ? "dis" : ""}"><input type="file" accept="image/*" id="galIn" multiple hidden ${full ? "disabled" : ""}>${I("image")}<span><b>คลังรูป</b><small>เลือกจากเครื่อง</small></span></label>
      <button type="button" class="phb lib ${full ? "dis" : ""}" id="libPick" ${full ? "disabled" : ""}>${I("grid")}<span><b>คลังในแอป</b><small>รูปที่เก็บไว้ของฉัน</small></span></button>
    </div>
    <small class="phhint">${full ? `ครบ ${U.form.maxPhotos} รูปแล้ว · ลบรูปเดิมก่อนถ้าจะเพิ่ม` : `ประทับ ${esc(U.stamp)} · วันที่ เวลา กะ (รูปจากคลังใช้เวลาที่ถ่ายจริง)`}</small>
    <div class="photos" id="photos">${d.photos.map((f, i) => `<div class="ph"><img src="${thumbUrl(f)}" alt="" loading="lazy" decoding="async" data-zoom="${esc(f)}"><button class="phx" data-delph="${i}" aria-label="ลบรูป">${I("x")}</button>
      ${libHas(f) ? `<span class="phlib on" title="อยู่ในคลังของฉันแล้ว">${I("check")}ในคลัง</span>` : `<button type="button" class="phlib" data-libadd="${i}" title="เก็บรูปนี้ไว้ในคลังของฉัน">${I("plus")}เข้าคลัง</button>`}</div>`).join("")}</div>
    ${d.photos.filter(f => !libHas(f)).length > 1 ? `<button type="button" class="soft sm phliball" id="libAll">${I("plus")}เพิ่มทุกรูปเข้าคลัง (${d.photos.filter(f => !libHas(f)).length})</button>` : ""}
    <div id="upState" class="sub"></div>`;
}
function zoomPhoto(f) { modal(`<img src="${photoUrl(f)}" alt="" style="width:100%;border-radius:12px;display:block"><button class="blk" data-close style="margin-top:12px">ปิด</button>`); }
const catNextLabel = d => d.cats.length ? `ถัดไป · เลือกแล้ว ${d.cats.length} ปัญหา ${I("right")}` : "เลือกปัญหาอย่างน้อย 1 ข้อ";
const PICK_NOADD = ["category"];  // หัวข้อปัญหา: ค้นหาอย่างเดียว ไม่ให้พิมพ์เพิ่มหัวข้อใหม่ (เพิ่มได้ที่ เพิ่ม/ลบ หรือแท็บ ตั้งค่า)
function pickBar(kind, ph, cat) {
  const na = PICK_NOADD.includes(kind);
  return `<div class="addbar ${na ? "noadd" : ""}" data-kind="${kind}" data-cat="${esc(cat || "")}"><span class="gic">${I("search")}</span><input class="pickIn" placeholder="${esc(ph)}" autocomplete="off" maxlength="${kind === "plant" || kind === "retort" ? 20 : 120}"${kind === "plant" || kind === "retort" ? ' autocapitalize="characters"' : ""}>${na ? "" : `<button class="pri pickAdd" disabled>${I("plus")}เพิ่ม</button>`}</div><div class="pickHint"></div>`;
}
function pickFilter(inp) {
  const bar = inp.closest(".addbar"); const q = inp.value.trim().toLowerCase(); const scope = bar.parentElement.parentElement;
  const items = [...scope.querySelectorAll("[data-s]")]; let vis = 0, exact = null;
  items.forEach(el => { const ok = !q || el.dataset.s.includes(q); el.classList.toggle("hide", !ok); if (ok) vis++; if (q && (el.dataset.n || el.dataset.s) === q) exact = el; });
  const rg = scope.querySelector(".rgw"); if (rg) { rg.querySelector(".rgmain").classList.toggle("hide", !!q); rg.querySelector(".rgall").classList.toggle("hide", !q); }
  const btn = bar.querySelector(".pickAdd"), na = !btn; if (btn) btn.disabled = !q || !!exact;
  const hint = bar.nextElementSibling;
  if (hint) hint.innerHTML = q && !vis ? `ไม่พบ "<b>${esc(inp.value.trim())}</b>"${na ? "" : " — กด <b>เพิ่ม</b> เพื่อเพิ่มเข้ารายการ"}` : q ? `พบ ${vis} รายการ${exact || na ? "" : " · หรือกด เพิ่ม เพื่อเพิ่มใหม่"}` : "";
  return { exact, vis: items.filter(el => !el.classList.contains("hide")) };
}
async function addOption(kind, name, catId) {
  const d = S.draft; name = String(name || "").replace(/\s+/g, " ").trim();
  if (kind === "plant" || kind === "retort") { name = name.toUpperCase(); if (!/^[A-Z0-9][A-Z0-9 _./-]{0,19}$/.test(name)) { toast("ใช้ตัวอักษร/ตัวเลข ไม่เกิน 20 ตัว"); return; } }
  if (kind === "retort" && d.plant === "PF2") name = toRC(name);  // PF2 ใช้ชื่อ RC
  if (!name) return;
  if (kind === "cause") {  // สาเหตุในรายการ = ตัวเลือกสั้นๆ ที่ใช้ซ้ำ · รายละเอียดยาวๆ ให้พิมพ์ในช่องของรายการนั้นแทน
    if (name.length > 60) { toast("สาเหตุยาวเกิน 60 ตัว · ใส่เป็นตัวเลือกสั้นๆ แล้วเขียนรายละเอียดในช่องรายละเอียดเพิ่มเติม"); return; }
    const cn = (catById(catId || d.category) || {}).name || "";
    if (!confirm(`เพิ่ม "${name}" เป็นสาเหตุในรายการของ "${cn}"?\nทุกคนจะเห็นตัวเลือกนี้ (ลบได้ที่แท็บ ตั้งค่า)`)) return;
  }
  const body = { kind, name };
  if (kind === "retort") { body.plant = d.plant; body.base = plantRetorts(d.plant); }
  if (kind === "category" || kind === "cause") { body.base = S.config.categories; body.category = catId || d.category; }
  let label = { plant: "พื้นที่", retort: "หม้อ", category: "หัวข้อปัญหา", cause: "สาเหตุ" }[kind];
  try { const r = await jpost("/api/retort/add", body); S.config = migrate(r.config)[0]; toast(`เพิ่ม${label} "${name}" แล้ว`); }
  catch (e) { if (e.status === 401) { showLock(true); return; } toast(`เพิ่ม${label}ไม่สำเร็จ: ` + e.message); return; }
  if (S.mg) { const y = window.scrollY; viewLog(); window.scrollTo(0, y); const i = $("#mgIn"); if (i) i.focus(); return; }  // โหมดเพิ่ม/ลบ: อยู่หน้าเดิม
  const go = n => { S.step = n; viewLog(); window.scrollTo(0, 0); };
  if (kind === "plant") { d.plant = name; d.retort = ""; d.program = ""; d.programDoc = ""; lsSet("rt_last", { ...lsGet("rt_last", {}), plant: name }); go(3); }
  else if (kind === "retort") { if (d.retort !== name) { d.retort = name; d.program = ""; d.programDoc = ""; } S.rgrp = { plant: d.plant, g: retPre(name) }; go(4); }
  else if (kind === "category") { const c = S.config.categories.find(x => x.name.toLowerCase() === name.toLowerCase());
    if (c && S.editingId) { setCats(d, [c.id]); S.catPick = false; go(4); }
    else { if (c && !d.cats.includes(c.id)) setCats(d, [...d.cats, c.id]); const y = window.scrollY; viewLog(); window.scrollTo(0, y); } }
  else { const cid = catId || d.category; if (d.pc && d.pc[cid]) d.pc[cid].cause = name; const y = window.scrollY; viewLog(); window.scrollTo(0, y); }
}
function wireLog() {
  const d = S.draft; const m = $("#main");
  const go = n => { S.step = n; S.mg = ""; if (n === 4 && !d.cats.length) S.catPick = true; viewLog(); window.scrollTo(0, 0); };
  const refreshPick = () => { m.querySelectorAll(".big.cat.multi").forEach(el => { const i = d.cats.indexOf(el.dataset.cat); el.classList.toggle("on", i >= 0); el.querySelector(".ck").textContent = i >= 0 ? i + 1 : ""; });
    const nb = $("#catNext"); if (nb) { nb.disabled = !d.cats.length; nb.innerHTML = catNextLabel(d); } };
  const stay = () => { const y = window.scrollY; viewLog(); window.scrollTo(0, y); };
  const setTime = () => { d.shift = shiftOf(d.time); const sb = $("#shiftBig"); if (sb) { sb.className = "shiftbig " + d.shift; sb.querySelector("b").textContent = d.shift; } const tt = $("#tcTime"); if (tt) tt.textContent = d.time + " น."; const td = $(".tc-date"); if (td) td.textContent = thDate(d.date); };
  // เลือกสาเหตุ: อื่นๆ → เปิดช่องระบุรายละเอียด (ต้องกรอก) · เลือกจากรายการ → ปิดช่อง
  const causePick = (ids, v, cid) => { const oth = v === CAUSE_OTHER, was = ids.some(id => (d.pc[id] || {}).other) || !!$(cid ? `.causeInO[data-cid="${cid}"]` : ".pCauseO");
    ids.forEach(id => { const pc = d.pc[id] = d.pc[id] || { cause: "", action: "" }; pc.other = oth; pc.cause = oth ? "" : v; });
    if (oth || was) { stay(); const i = $(cid ? `.causeInO[data-cid="${cid}"]` : ".pCauseO"); if (i && oth) i.focus(); }
    else { const s = $(cid ? `.causeIn[data-cid="${cid}"]` : ".pCause"); if (s) { s.classList.toggle("ph", !v); s.classList.remove("err"); } } };
  m.oninput = e => { const t = e.target; if (t.id === "progIn") { const v = t.value.replace(/\D/g, "").slice(0, 3); if (v !== t.value) t.value = v; t.classList.remove("err");
      const mm = progsFor(d.retort).filter(p => String(p.no) === pgNorm(v)); d.program = pgNorm(v); d.programDoc = mm.length ? mm[0].doc : ""; return; }  // โปรแกรม: ตัวเลขอย่างเดียว (P ล็อกไว้หน้าช่อง)
    if (t.dataset.k) d[t.dataset.k] = t.value; if (t.id === "holdQty") t.classList.remove("err"); if (t.dataset.v) d.values[t.dataset.v] = t.value; pirOnInput(d, t, m);
    if (t.dataset.k === "time" || t.dataset.k === "date") setTime();
    if (t.id === "signIn") { const s = m.querySelector(".signline span"); if (s) s.textContent = `(${t.value || "................"})`; }
    if (t.classList.contains("pickIn")) pickFilter(t);
    if (t.classList.contains("causeIn")) { causePick([t.dataset.cid], t.value, t.dataset.cid); return; }
    if (t.classList.contains("causeInO")) { d.pc[t.dataset.cid].cause = t.value; t.classList.remove("err"); }
    if (t.classList.contains("pCauseO")) { d.cats.forEach(id => { (d.pc[id] = d.pc[id] || { cause: "", action: "" }).cause = t.value; }); t.classList.remove("err"); }
    if (t.classList.contains("actIn")) d.pc[t.dataset.cid].action = t.value;
    if (t.classList.contains("pAct")) d.cats.forEach(id => { (d.pc[id] = d.pc[id] || { cause: "", action: "" }).action = t.value; });
    if (t.classList.contains("pCause")) { causePick(d.cats, t.value, ""); return; }
    if (t.dataset.dur) { const w = t.closest(".hm2"), h = num(w.querySelector('[data-dur="h"]').value) || 0, mm = num(w.querySelector('[data-dur="m"]').value) || 0;
      d.duration = h || mm ? String(Math.round((h * 60 + mm) * 100) / 100) : ""; } };
  m.onkeydown = e => { if (e.key === "Enter" && e.target.id === "mgIn") { e.preventDefault(); $("#mgAdd").click(); return; }
    if (e.key === "Enter" && e.target.classList.contains("pickIn")) { e.preventDefault(); const { exact, vis } = pickFilter(e.target); const t = exact || (vis.length === 1 ? vis[0] : null);
    const bar = e.target.closest(".addbar");
    if (t) t.click(); else if (e.target.value.trim() && bar.dataset.kind !== "cause" && !PICK_NOADD.includes(bar.dataset.kind)) addOption(bar.dataset.kind, e.target.value, bar.dataset.cat);
    else if (e.target.value.trim()) toast("กด เพิ่ม ถ้าต้องการเพิ่มเป็นสาเหตุถาวรในรายการ"); } };  // สาเหตุ: Enter ไม่เพิ่มเข้ารายการ (กันพิมพ์ผิด/ข้อความยาวหลุดเข้ารายการ)
  m.onchange = e => { const t = e.target; if (pirOnChange(d, t)) return;
    if (t.id === "camIn" || t.id === "galIn") { const fs = [...t.files]; t.value = ""; if (fs.length) addPhotos(fs, t.id === "camIn"); }
    else if (t.id === "progIn") { const v = pgNorm(t.value.replace(/\D/g, "")), m = progsFor(d.retort).filter(p => String(p.no) === v); d.program = v; d.programDoc = m.length ? m[0].doc : "";
      // ไม่วาดหน้าใหม่ (กันปุ่ม "ไม่มี PG" ที่แตะต่อทันทีหาย) · แค่เพิ่ม/ซ่อนปุ่ม "ดูค่าควบคุม" ตามเลขที่พิมพ์
      const sp = $("#progSpec"), has = !!(d.programDoc && progByKey(d.programDoc + "#" + d.program));
      if (has && !sp) $("#pgNone").insertAdjacentHTML("afterend", `<button class="soft sm" id="progSpec" style="flex:0 0 auto">ดูค่าควบคุม</button>`);
      else if (!has && sp) sp.remove(); } };
  m.onclick = e => {
    const im = e.target.closest("[data-zoom]"); if (im) { zoomPhoto(im.dataset.zoom); return; }
    const b = e.target.closest("button"); if (!b) return; const ds = b.dataset; if (pirOnClick(d, b)) return;
    if (ds.mg != null) { S.mg = ds.mg; stay(); return; }
    if (b.id === "mgAdd") { const v = $("#mgIn").value; if (v.trim()) addOption(ds.kind, v); else $("#mgIn").focus(); return; }
    if (ds.del) { askDelete(ds.del, ds.key, stay); return; }
    if (ds.cat) {
      if (b.classList.contains("multi")) { setCats(d, d.cats.includes(ds.cat) ? d.cats.filter(x => x !== ds.cat) : [...d.cats, ds.cat]); refreshPick(); }  // เลือก/เอาออก (หลายปัญหา)
      else { if (d.category !== ds.cat) { setCats(d, [ds.cat]); d.pc = { [ds.cat]: { cause: "", action: d.pc?.[d.category]?.action || "" } }; } S.catPick = false; go(4); }  // แก้ไขรายการเดิม: เลือกได้ 1 ปัญหา
    }
    else if (b.id === "catNext") { if (!d.cats.length) return; S.catPick = false; go(5); }
    else if (b.id === "catChange") { S.catPick = true; go(4); }
    else if (ds.step) { if (+ds.step === 4) S.catPick = true; go(+ds.step); }
    else if (b.id === "nowBtn") { const n = nowHM(); d.date = todayISO(); d.time = n; m.querySelector('[data-k=date]').value = d.date; m.querySelector('[data-k=time]').value = n; setTime(); }
    else if (b.id === "timeOk") { if (!d.date || !d.time) { toast("ใส่วันที่และเวลา"); return; } d.shift = shiftOf(d.time); go(2); }
    else if (ds.plant) { if (d.plant !== ds.plant) { d.plant = ds.plant; d.retort = ""; d.program = ""; d.programDoc = ""; } S.rgrp = null; lsSet("rt_last", { ...lsGet("rt_last", {}), plant: d.plant }); go(3); }
    else if (ds.rgrp != null) { S.rgrp = { plant: d.plant, g: ds.rgrp }; go(3); }
    else if (ds.retort != null) { if (d.retort !== ds.retort) { d.retort = ds.retort; d.program = ""; d.programDoc = ""; } S.rgrp = { plant: d.plant, g: retPre(d.retort) }; go(4); }
    else if (b.classList.contains("pickAdd")) { const bar = b.closest(".addbar"); addOption(bar.dataset.kind, bar.querySelector(".pickIn").value, bar.dataset.cat); }
    else if (ds.delph != null) { d.photos.splice(+ds.delph, 1); const y = window.scrollY; viewLog(); window.scrollTo(0, y); }
    else if (ds.libadd != null) { b.disabled = true; libAdd(d, [d.photos[+ds.libadd]]).then(() => stay()); }
    else if (b.id === "libAll") { b.disabled = true; libAdd(d, d.photos.filter(f => !libHas(f))).then(() => stay()); }
    else if (b.id === "libPick") libOpen(true, fns => { const room = U.form.maxPhotos - d.photos.length, add = fns.filter(f => !d.photos.includes(f)).slice(0, Math.max(0, room));
      d.photos.push(...add); if (add.length < fns.length) toast(`แนบได้สูงสุด ${U.form.maxPhotos} รูป`); else toast(`แนบจากคลัง ${add.length} รูปแล้ว`); stay(); }, d.photos);
    else if (b.id === "photoOk") go(5);
    else if (b.id === "detEdit") needEditPin("แก้ไขหัวข้อรายละเอียด", () => openDetailEditor(stay));
    else if (b.id === "usePt") { const at = new Date(+ds.t); d.date = bizISO(at); d.time = `${pad(at.getHours())}:${pad(at.getMinutes())}`; d.shift = shiftOf(d.time); toast(`ใช้เวลา ${dmy(d.date)} ${d.time} น. กะ ${d.shift}`); stay(); }
    else if (ds.addcause) { const n = prompt("ชื่อสาเหตุใหม่ (สั้นๆ ไม่เกิน 60 ตัว)"); if (n && n.trim()) addOption("cause", n.trim(), ds.addcause); }  // หน้าแก้ไข: เพิ่มเข้ารายการแล้วเลือกให้เลย
    else if (ds.sug) { const card = b.closest(".pcard"), ci = card.querySelector(".causeIn"); ci.value = ds.sug; ci.classList.remove("err"); d.pc[card.dataset.cid].cause = ds.sug;
      card.querySelectorAll("[data-sug]").forEach(x => x.classList.toggle("on", x === b)); $("#formErr").innerHTML = ""; }
    else if (b.id === "pgNone") { if (d.program === PG_NONE) { d.program = ""; d.programDoc = ""; } else { d.program = PG_NONE; d.programDoc = ""; }
      const y = window.scrollY; viewLog(); window.scrollTo(0, y); if (d.program !== PG_NONE) setTimeout(() => { const i = $("#progIn"); if (i) i.focus(); }, 30); }
    else if (b.id === "progSpec") { if (d.programDoc) showSpec(d.programDoc + "#" + d.program); }
    else if (ds.impact) { d.impact = ds.impact; m.querySelectorAll("[data-impact]").forEach(x => { x.classList.toggle("on", x === b); x.classList.toggle("warnc", x === b && ds.impact === "hold"); });
      const hq = $("#holdQ"); if (hq) { hq.hidden = ds.impact !== "hold"; if (ds.impact === "hold") setTimeout(() => $("#holdQty").focus(), 30); } }
    else if (b.id === "saveBtn") submitLog();
    else if (b.id === "cancelEdit") { S.editingId = null; S.draft = null; S.view = "list"; render(); }
    else if (ds.edit) showItem(ds.edit);
    else if (ds.viewGo) { S.view = ds.viewGo; render(); }
  };
}
async function submitLog() {
  const d = S.draft; const cs = d.cats.map(catById).filter(Boolean);
  const err = msg => { $("#formErr").innerHTML = `<div class="alert a-bad" style="margin-top:12px">${I("alert")}<div>${msg}</div></div>`; $("#formErr").scrollIntoView({ block: "center" }); };
  if (!cs.length) return err("เลือกปัญหาอย่างน้อย 1 ข้อ");
  if (d.impact === "hold" && U.form.impact) {
    const q = parseFloat(String(d.holdQty || "").replace(/,/g, ""));
    if (!(q > 0)) { $("#holdQty").classList.add("err"); return err("กรอกจำนวนที่ Hold สินค้า"); }
    d.holdQty = String(q); d.holdUnit = "";
  } else { d.holdQty = ""; d.holdUnit = ""; }
  if (cs.some(isCuCat) && !(num(d.duration) > 0)) { const w = $('[data-dur="m"]'); if (w) { w.classList.add("err"); w.focus(); } return err("Come up เกิน: ใส่ ระยะเวลาที่เกิดปัญหา (นาที) เพื่อแยก มากกว่า / ไม่เกิน 3 นาที"); }
  const oc = cs.find(c => (d.pc[c.id] || {}).other && !String(d.pc[c.id].cause || "").trim());
  if (oc) { const i = $(S.editingId ? `.causeInO[data-cid="${oc.id}"]` : ".pCauseO"); if (i) { i.classList.add("err"); i.focus(); } return err("เลือกสาเหตุ อื่นๆ: กรอกรายละเอียดสาเหตุด้วย"); }
  if (U.form.program) { d.program = pgNorm(d.program); if (!d.program) { $("#progIn").classList.add("err"); $("#progIn").focus(); return err("กรอกเลขโปรแกรมที่ใช้ (ตัวเลขหลัง P) · ถ้าไม่มี PG กดปุ่ม ไม่มี PG"); } }
  d.by = String(d.by || "").trim(); if (!d.by) { $("#signIn").classList.add("err"); return err("ลงนามผู้บันทึก"); }
  d.retort = String(d.retort).trim().toUpperCase(); if (d.plant === "PF2") d.retort = toRC(d.retort); d.shift = shiftOf(d.time);
  if (/^[A-Za-z]+\d+\/$/.test(String(d.batch || "").trim())) d.batch = "";  // มีแค่ "หม้อ/" ไม่ได้ใส่เลขรอบ = ไม่บันทึก
  lsSet("rt_last", { ...lsGet("rt_last", {}), category: d.category, plant: d.plant });
  const wasEdit = !!S.editingId;
  if (cs.length > 1 && !d.grp) d.grp = uid("g");  // แจ้ง 1 ครั้งหลายปัญหา = รายการเดียวกัน
  if (d.kind === "ir" && d._rows) { const R = d._rows.map(r => ({ b: r.b.trim(), t: r.t.trim(), a: String(r.a || "").trim() })).filter((r, i) => i === 0 || r.b || r.t || r.a);
    if (/^[A-Za-z]+\d+\/$/.test(R[0].b)) R[0].b = "";
    d.batch = R[0].b; d.detail = R[0].t; d.irRows = R.length > 1 || R.some(r => r.a) ? JSON.stringify(R.map(r => r.a ? r : { b: r.b, t: r.t })) : ""; }
  const base = JSON.parse(JSON.stringify(d)); ["cats", "pc", "ids", "ptimes", "_rows"].forEach(k => delete base[k]);
  d.ids = d.ids || [];  // รหัสของแต่ละรายการคงที่ → กดบันทึกซ้ำหลังเน็ตหลุดไม่เกิดรายการซ้ำ
  const recs = cs.map((c, i) => { const pc = d.pc[c.id] || { cause: "", action: "" }, txt = String(pc.cause || "").trim();
    const match = txt ? [...(c.causes || []), UNKNOWN].find(x => x.toLowerCase() === txt.toLowerCase()) : "";
    const keys = new Set((c.fields || []).map(f => f.key));
    return { ...base, id: i === 0 ? d.id : (d.ids[i] = d.ids[i] || uid("p")), category: c.id, cause: !txt ? "" : match || "__other", causeOther: match || !txt ? "" : txt,
      action: String(pc.action || ""), values: wasEdit ? base.values : Object.fromEntries(Object.entries(base.values || {}).filter(([k, v]) => (keys.has(k) || k.startsWith("x_") || k.startsWith("ir_")) && String(v).trim() !== "")),
      createdAt: (base.createdAt || Date.now()) + i }; });
  const btn = $("#saveBtn"); if (btn) { btn.disabled = true; btn.textContent = "กำลังบันทึก…"; }
  for (const r of recs) {
    if (!(await saveItem(r))) { if (btn) { btn.disabled = false; btn.innerHTML = `${I("check")}${wasEdit ? "บันทึกการแก้ไข" : recs.length > 1 ? `บันทึก ${recs.length} ปัญหา` : "บันทึก"}`; } return; }
    r.updatedAt = S.items[r.id].updatedAt;
  }
  S.editingId = null; S.draft = null; DK.clear(LOG_DK);
  if (wasEdit) { toast("แก้ไขแล้ว"); S.view = "list"; } else S.justSaved = recs;
  render(); window.scrollTo(0, 0);
}
function openEdit(id) {
  const x = S.items[id]; if (!x) return;
  S.draft = JSON.parse(JSON.stringify(x)); S.draft.values = S.draft.values || {}; S.draft.photos = S.draft.photos || []; S.draft.by = S.draft.by || S.user;
  const G = groupOf(x).filter(y => y.category); const first = G[0] || x;
  if (G.length > 1) { S.draft = JSON.parse(JSON.stringify(first)); S.draft.values = S.draft.values || {}; S.draft.photos = S.draft.photos || []; S.draft.by = S.draft.by || S.user; S.draft.grp = first.grp || uid("g"); id = first.id; }
  setCats(S.draft, G.map(y => y.category)); S.draft.ids = G.map(y => y.id);
  S.draft.pc = Object.fromEntries(G.map(y => [y.category, { cause: y.cause === "__other" ? (y.causeOther || "") : (y.cause || ""), action: y.action || "" }]));
  S.editingId = id; S.step = 5; S.catPick = false; S.more = true; S.justSaved = null; S.view = "log"; render(); window.scrollTo(0, 0);
}

