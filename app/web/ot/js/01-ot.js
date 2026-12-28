/* ---------- แบบฟอร์มกรอก OT รายวัน (QC) ----------
   โครงเหมือนโฟลเดอร์เดิม: ปี → เดือน (1 JAN 27 …) → งวด 1 (1–15) / งวด 2 (16–สิ้นเดือน)
   ตาราง: แถว = วันที่ · คอลัมน์ = พนักงาน · ช่อง = เวลาเลิก (เช่น 17:30) หรือ "08:00-17:30" ถ้าเริ่มไม่ใช่เวลาปกติ · ว่าง = ไม่มี OT
   บันทึกอัตโนมัติ · ส่งออก Excel ตามแบบฟอร์มนำเข้า (emCode … CreaterName)
   พนักงาน: แต่ละบัญชีกรอกของตัวเอง (รหัส/ชื่อพนักงานกรอกครั้งแรกครั้งเดียว) · โหมดหัวหน้า (รหัส): เห็นทุกคน · ตั้งค่า · Excel */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const pad = n => String(n).padStart(2, "0");
const MON = ["JAN", "FEB", "MAR", "APR", "MAY", "JUNE", "JULY", "AUG", "SEP", "OCT", "NOV", "DEC"];
const MON_TH = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
const DOW = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];
const TIMES = ["16:00", "16:30", "17:00", "17:20", "17:30", "18:00", "18:30", "19:00", "20:00"];
const MOB = matchMedia("(max-width:600px)");  // มือถือ: กรอกทีละรายการด้วยช่อง input (คอม: ตาราง)
const OT = { mgr: false, me: null, profile: null, y: 0, m: 0, p: 1, set: null, days: [], rows: [], sum: {}, dirty: false, saving: false, at: 0, by: "" };

function toast(t) { const e = $("#toast"); e.textContent = t; e.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => e.hidden = true, 2600); }
async function api(url, opt = {}) {
  const r = await fetch(url, Object.assign({ headers: opt.body ? { "Content-Type": "application/json" } : {} }, opt));
  let j = null; try { j = await r.json(); } catch {}
  if (!r.ok) { const e = new Error((j && j.detail) || r.statusText); e.status = r.status; throw e; }
  return j;
}
const keyOf = x => x.code || x.name;
const curPeriod = () => { const d = new Date(); return { y: d.getFullYear(), m: d.getMonth() + 1, p: d.getDate() <= 15 ? 1 : 2 }; };
const lastDay = (y, m) => new Date(y, m, 0).getDate();
const perLab = (y, m, p) => p === 1 ? `1-15.${pad(m)}.${pad(y % 100)}` : `16-${lastDay(y, m)}.${pad(m)}.${pad(y % 100)}`;

/* ---------- เข้าใช้งาน: เฉพาะบัญชีแผนก QC · ตอนนี้ล็อคด้วยรหัส ---------- */
async function boot() {
  const c = curPeriod(); Object.assign(OT, c);
  try { const q = new URLSearchParams(location.search); if (+q.get("y")) OT.y = +q.get("y"); if (+q.get("m")) OT.m = +q.get("m"); if (+q.get("p")) OT.p = +q.get("p"); } catch {}
  let st;
  try { st = await api("/api/ot/state"); }
  catch (e) {
    $("#main").innerHTML = e.status === 401 ? `<div class="card gate"><h2>ยังไม่ได้เข้าสู่ระบบ</h2><p class="sub">เข้าสู่ระบบด้วยบัญชีแผนก QC ที่หน้าหลักก่อน</p><a class="pri" href="/">ไปหน้าหลัก</a></div>`
      : `<div class="card gate"><h2>แบบฟอร์ม OT</h2><p class="sub">${esc(e.message)}</p><a class="pri" href="/">กลับหน้าหลัก</a></div>`; return; }
  OT.mgr = !!st.mgr; OT.me = st.me; OT.profile = st.profile || null;
  if (!st.unlocked) return gate();
  $("#lockBtn").hidden = false;
  await loadAll();
}
function gate() {
  $("#lockBtn").hidden = true; $("#mgrBtn").hidden = true;
  $("#main").innerHTML = `<form class="card gate" id="gForm" autocomplete="off"><div class="gic">🔒</div><h2>แบบฟอร์ม OT รายวัน</h2>
    <p class="sub">เริ่มใช้งานเดือนมกราคม 2570 · ตอนนี้ล็อคไว้ ใส่รหัสเพื่อเข้า</p>
    <input type="password" id="gPin" inputmode="numeric" placeholder="รหัส" autocomplete="off" required><p class="err" id="gErr"></p>
    <button class="pri" type="submit">เข้า</button></form>`;
  $("#gPin").focus();
  $("#gForm").onsubmit = async e => { e.preventDefault();
    try { await api("/api/ot/unlock", { method: "POST", body: JSON.stringify({ pin: $("#gPin").value }) }); boot(); }
    catch (er) { $("#gErr").textContent = er.message || "รหัสไม่ถูกต้อง"; $("#gPin").select(); } };
}
/* โหมดหัวหน้า: เห็นทุกคน · ตั้งค่ารายชื่อ/ผู้อนุมัติ · ส่งออก Excel (ใช้รหัส) */
$("#mgrBtn").onclick = async () => { await flush();
  if (OT.mgr) { try { await api("/api/ot/mgr", { method: "POST", body: JSON.stringify({ off: true }) }); } catch {} OT.mgr = false; MF.ks = []; MF.edit = null; return loadAll(); }
  const pin = prompt("รหัสโหมดหัวหน้า"); if (!pin) return;
  try { await api("/api/ot/mgr", { method: "POST", body: JSON.stringify({ pin }) }); OT.mgr = true; MF.ks = []; MF.edit = null; await loadAll(); toast("เข้าโหมดหัวหน้าแล้ว"); }
  catch (e) { toast(e.message); } };
$("#lockBtn").onclick = async () => { await flush(); try { await api("/api/ot/lock", { method: "POST" }); } catch {} gate(); };

async function loadAll() {
  $("#mgrBtn").hidden = false; $("#mgrBtn").textContent = OT.mgr ? "ออกโหมดหัวหน้า" : "โหมดหัวหน้า"; $("#mgrBtn").classList.toggle("on", OT.mgr);
  try { OT.set = (await api("/api/ot/settings")).settings; } catch (e) { if (e.status === 403) return gate(); toast(e.message); return; }
  await loadPeriod();
}
async function loadPeriod() {
  try {
    const [d, s] = await Promise.all([api(`/api/ot/period?y=${OT.y}&m=${OT.m}&p=${OT.p}`), api(`/api/ot/summary?y=${OT.y}`)]);
    OT.days = d.days; OT.rows = d.rows; OT.at = d.updatedAt; OT.by = d.by; OT.sum = s.n || {}; OT.dirty = false;
  } catch (e) { if (e.status === 403) return gate(); toast(e.message); return; }
  history.replaceState(null, "", `?y=${OT.y}&m=${OT.m}&p=${OT.p}`);
  if (!OT.mgr && !OT.profile) return profileForm();
  render();
}

/* ---------- รหัส / ชื่อพนักงานของบัญชีนี้ (กรอกครั้งแรกครั้งเดียว · แก้ได้ภายหลัง) ---------- */
function profileForm(edit) {
  const pf = OT.profile || {};
  $("#main").innerHTML = `<form class="card gate pform" id="pfForm" autocomplete="off"><div class="gic">🪪</div><h2>${edit ? "แก้ไขข้อมูลพนักงาน" : "ข้อมูลพนักงาน"}</h2>
    <p class="sub">${edit ? "" : "กรอกครั้งแรกครั้งเดียว · ครั้งต่อไประบบจำไว้ให้ · "}ใช้เป็น emCode / emName ในไฟล์ OT</p>
    <label class="mf1"><span>รหัสพนักงาน (emCode)</span><input id="pfCode" value="${esc(pf.code || "")}" placeholder="เช่น ITC16930395" autocapitalize="characters" required></label>
    <label class="mf1"><span>ชื่อ-สกุล (emName)</span><input id="pfName" value="${esc(pf.name || (OT.me && OT.me.name) || "")}" placeholder="ชื่อ นามสกุล" required></label>
    <p class="err" id="pfErr"></p><div class="mf3">${edit ? `<button type="button" class="ghost" id="pfBack">ยกเลิก</button>` : ""}<button class="pri" type="submit">บันทึก</button></div></form>`;
  if (edit) $("#pfBack").onclick = () => render();
  $("#pfForm").onsubmit = async e => { e.preventDefault();
    try { const r = await api("/api/ot/me", { method: "PUT", body: JSON.stringify({ code: $("#pfCode").value, name: $("#pfName").value }) });
      OT.profile = r.profile; toast("บันทึกข้อมูลพนักงานแล้ว"); await loadPeriod(); }
    catch (er) { $("#pfErr").textContent = er.message; } };
}
/* ---------- ตาราง ---------- */
const people = () => { if (!OT.mgr) return OT.profile ? [OT.profile] : []; const L = (OT.set.people || []).slice(), ks = new Set(L.map(keyOf));
  OT.rows.forEach(r => { const k = keyOf(r); if (!ks.has(k)) { ks.add(k); L.push({ code: r.code, name: r.name, gone: true }); } }); return L; };
const cellOf = (d, k) => OT.rows.find(r => r.d === d && keyOf(r) === k);
const cellTxt = r => !r ? "" : (r.s && r.s !== (OT.set.start || "07:00") ? `${r.s}-${r.e}` : r.e);
function parseCell(v) {
  v = String(v || "").trim().replace(/[.;]/g, ":").replace(/\s+/g, "");
  if (!v) return null;
  const hm = t => { const m = /^(\d{1,2}):?(\d{2})$/.exec(t); if (!m || +m[1] > 23 || +m[2] > 59) return ""; return pad(+m[1]) + ":" + m[2]; };
  const parts = v.split(/[-–~]/);
  if (parts.length === 2) { const s = hm(parts[0]), e = hm(parts[1]); return s && e ? { s, e } : undefined; }
  const e = hm(v); return e ? { s: OT.set.start || "07:00", e } : undefined;
}
function render() {
  const P = people(), y = OT.y;
  const cnt = n => n ? ` · ${n} รายการ` : "";
  const years = []; for (let k = 2026; k <= Math.max(new Date().getFullYear() + 1, y); k++) years.push(k);
  const selY = `<label class="dd"><span>ปี</span><select id="selY">${years.map(k => `<option value="${k}" ${k === y ? "selected" : ""}>${k}</option>`).join("")}</select></label>`;
  const selM = `<label class="dd"><span>เดือน</span><select id="selM">${MON.map((n, i) => `<option value="${i + 1}" ${OT.m === i + 1 ? "selected" : ""}>${i + 1} ${n} ${pad(y % 100)}${cnt((OT.sum[`${i + 1}-1`] || 0) + (OT.sum[`${i + 1}-2`] || 0))}</option>`).join("")}</select></label>`;
  const selP = `<label class="dd"><span>งวด</span><select id="selP">${[1, 2].map(p => `<option value="${p}" ${OT.p === p ? "selected" : ""}>งวด ${p} ( ${perLab(y, OT.m, p)} )${cnt(OT.sum[`${OT.m}-${p}`])}</option>`).join("")}</select></label>`;
  const head = P.map(x => `<th class="pc ${x.gone ? "gone" : ""}" title="${esc(x.code)}"><b>${esc(x.name || x.code)}</b><small>${esc(x.code)}</small>
      <span class="pa"><button type="button" data-fill="${esc(keyOf(x))}" title="เติมเวลาเลิกปกติ (${esc(OT.set.end)}) ในวันที่ยังว่าง">เติม</button><button type="button" data-clr="${esc(keyOf(x))}" title="ล้างทั้งงวด">ล้าง</button></span></th>`).join("");
  const body = OT.days.map((d, i) => { const dt = new Date(d + "T00:00:00"), we = dt.getDay() === 0;
    return `<tr class="${we ? "we" : ""}"><th class="dc"><b>${pad(dt.getDate())}/${pad(OT.m)}</b><small>${DOW[dt.getDay()]}</small>${i ? `<button type="button" class="cp" data-copy="${d}" title="ใช้เวลาเหมือนวันก่อนหน้า">↓ เหมือนเมื่อวาน</button>` : ""}</th>
      ${P.map(x => { const r = cellOf(d, keyOf(x)); return `<td><input class="cell ${r ? "has" : ""} ${r && r.s !== (OT.set.start || "07:00") ? "alt" : ""}" data-d="${d}" data-k="${esc(keyOf(x))}" value="${esc(cellTxt(r))}" list="otTimes" inputmode="numeric" placeholder="–" autocomplete="off"></td>`; }).join("")}</tr>`; }).join("");
  const tot = P.map(x => `<td class="tc">${OT.rows.filter(r => keyOf(r) === keyOf(x)).length || ""}</td>`).join("");
  $("#main").innerHTML = `
    <section class="card nav"><div class="dds">${selY}${selM}${selP}<span class="path">OT รายวัน › ${y} › ${OT.m} ${MON[OT.m - 1]} ${pad(y % 100)} › งวด ${OT.p}</span></div></section>
    <section class="card">
      <div class="bar"><div class="bt"><b>งวด ${OT.p} · ${OT.p === 1 ? 1 : 16}–${OT.p === 1 ? 15 : lastDay(y, OT.m)} ${MON_TH[OT.m - 1]} ${y + 543}</b><small id="saveSt">${OT.at ? `บันทึกล่าสุด ${new Date(OT.at).toLocaleString("th-TH", { dateStyle: "short", timeStyle: "short" })}${OT.by ? " · " + esc(OT.by) : ""}` : "ยังไม่มีข้อมูล"}</small></div>
        ${OT.mgr ? `<button type="button" class="ghost" id="setBtn">⚙ รายชื่อ / ผู้อนุมัติ</button><button type="button" class="pri" id="xlBtn" ${OT.rows.length ? "" : "disabled"}>⬇ Excel งวดนี้ (${OT.rows.length} รายการ)</button>` : `<div class="mine"><small>OT ของ</small><b>${esc(OT.profile.name)}</b><span>${esc(OT.profile.code)}</span><button type="button" class="lnk" id="pfEdit">แก้ไข</button></div>`}</button></div>
      ${MOB.matches || !OT.mgr ? mobHtml(P) : `<p class="hint">พิมพ์ <b>เวลาเลิก</b> เช่น 17:30 (เริ่ม ${esc(OT.set.start)} อัตโนมัติ) · เริ่มเวลาอื่นพิมพ์ <b>08:00-17:30</b> · ลบให้ว่าง = ไม่มี OT · บันทึกอัตโนมัติ</p>
      ${P.length ? `<div class="tw"><table class="ot"><thead><tr><th class="dc">วันที่</th>${head}</tr></thead><tbody>${body}</tbody><tfoot><tr><th class="dc">รวม (วัน)</th>${tot}</tr></tfoot></table></div>`
        : `<div class="empty">ยังไม่มีรายชื่อพนักงาน · กด <b>⚙ รายชื่อ / ผู้อนุมัติ</b> เพื่อเพิ่ม (วางจาก Excel ได้)</div>`}`}
      <datalist id="otTimes">${TIMES.map(t => `<option value="${t}">`).join("")}</datalist>
    </section>`;
  wire();
}
/* ---------- มือถือ: ฟอร์มกรอก (วันที่ · พนักงาน · เวลาเริ่ม · เวลาเลิก) + รายการที่กรอกแล้ว ---------- */
const MF = { d: "", ks: [], s: "", e: "", edit: null };
const dLab = d => { const t = new Date(d + "T00:00:00"); return `${pad(t.getDate())}/${pad(t.getMonth() + 1)} ${DOW[t.getDay()]}`; };
function mobHtml(P) {
  if (!P.length) return `<div class="empty">ยังไม่มีรายชื่อพนักงาน · กด <b>⚙ รายชื่อ / ผู้อนุมัติ</b> เพื่อเพิ่ม</div>`;
  const t = new Date(), today = `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`;
  if (!OT.days.includes(MF.d)) MF.d = OT.days.includes(today) ? today : OT.days[0];
  MF.ks = OT.mgr ? MF.ks.filter(k => P.some(x => keyOf(x) === k)) : [keyOf(P[0])]; MF.s = MF.s || OT.set.start || "07:00"; MF.e = MF.e || OT.set.end || "17:30";
  const ed = MF.edit;
  const list = OT.days.map(d => { const R = P.map(x => cellOf(d, keyOf(x))).filter(Boolean); if (!R.length) return "";
    return `<div class="mday"><b>${dLab(d)}</b>${R.map(r => `<div class="mrow ${ed && ed.d === r.d && ed.k === keyOf(r) ? "on" : ""}"><span class="nm">${esc(r.name || r.code)}</span><span class="tm ${r.s !== OT.set.start ? "alt" : ""}">${esc(r.s)}–${esc(r.e)}</span>
      <button type="button" data-med="${esc(r.d)}|${esc(keyOf(r))}">แก้</button><button type="button" class="del" data-mdel="${esc(r.d)}|${esc(keyOf(r))}">ลบ</button></div>`).join("")}</div>`; }).join("");
  return `<div class="mform">
    <div class="mh2">${ed ? "แก้ไขรายการ" : "กรอก OT"}</div>
    <label class="mf1"><span>วันที่</span><select id="mfD" ${ed ? "disabled" : ""}>${OT.days.map(d => `<option value="${d}" ${d === MF.d ? "selected" : ""}>${(t => `${DOW[t.getDay()]} ${pad(t.getDate())}/${pad(t.getMonth() + 1)}/${t.getFullYear() + 543}`)(new Date(d + "T00:00:00"))}</option>`).join("")}</select></label>
    ${!OT.mgr ? "" : `    <div class="mf1"><span>พนักงาน ${ed ? "" : `<button type="button" class="lnk" id="mfAll">${MF.ks.length === P.length ? "ไม่เลือกทั้งหมด" : "เลือกทุกคน"}</button>`}</span>
      <div class="mppl">${P.map(x => { const k = keyOf(x), has = cellOf(MF.d, k), on = ed ? ed.k === k : MF.ks.includes(k);
        return `<button type="button" class="pp ${on ? "on" : ""}" data-mk="${esc(k)}" ${ed && !on ? "disabled" : ""}>${on ? "✓ " : ""}${esc(x.name || x.code)}${has && !ed ? `<small>${esc(has.e)}</small>` : ""}</button>`; }).join("")}</div></div>`}
    <div class="mf2"><label class="mf1"><span>เวลาเริ่ม</span><input type="time" id="mfS" value="${esc(MF.s)}"></label><label class="mf1"><span>เวลาเลิก</span><input type="time" id="mfE" value="${esc(MF.e)}"></label></div>
    <div class="mf3">${ed ? `<button type="button" class="ghost" id="mfCancel">ยกเลิก</button>` : ""}<button type="button" class="pri" id="mfSave">${ed ? "บันทึกการแก้ไข" : `บันทึก OT${MF.ks.length > 1 ? ` (${MF.ks.length} คน)` : ""}`}</button></div>
  </div>
  <div class="mlist"><div class="mh2">รายการในงวดนี้ · ${OT.rows.length} รายการ</div>${list || `<p class="sub">ยังไม่มีรายการ</p>`}</div>`;
}
function wireMob() {
  const m = $("#main"), P = people(), rd = () => { const y = scrollY; render(); scrollTo(0, y); };
  const keep = () => { const s = $("#mfS"), e = $("#mfE"); if (s) MF.s = s.value; if (e) MF.e = e.value; };
  const d = $("#mfD"); if (d) d.onchange = () => { keep(); MF.d = d.value; rd(); };
  m.querySelectorAll("[data-mk]").forEach(b => b.onclick = () => { if (MF.edit) return; keep(); const k = b.dataset.mk;
    MF.ks = MF.ks.includes(k) ? MF.ks.filter(x => x !== k) : [...MF.ks, k]; rd(); });
  const all = $("#mfAll"); if (all) all.onclick = () => { keep(); MF.ks = MF.ks.length === P.length ? [] : P.map(keyOf); rd(); };
  const cancel = $("#mfCancel"); if (cancel) cancel.onclick = () => { MF.edit = null; MF.s = MF.e = ""; rd(); };
  const sv = $("#mfSave"); if (sv) sv.onclick = () => { keep();
    if (!/^\d\d:\d\d$/.test(MF.s) || !/^\d\d:\d\d$/.test(MF.e)) { toast("ใส่เวลาเริ่ม / เวลาเลิกให้ครบ"); return; }
    const ks = MF.edit ? [MF.edit.k] : MF.ks, day = MF.edit ? MF.edit.d : MF.d;
    if (!ks.length) { toast("เลือกพนักงานก่อน"); return; }
    const over = !MF.edit && ks.filter(k => cellOf(day, k));
    if (over && over.length && !confirm(`มีเวลาของ ${over.length} คนในวันนี้อยู่แล้ว · บันทึกทับไหม?`)) return;
    ks.forEach(k => setCell(day, k, { s: MF.s, e: MF.e }));
    toast(MF.edit ? "แก้ไขแล้ว" : `บันทึก ${ks.length} รายการ · ${dLab(day)}`); MF.edit = null; MF.ks = []; rd(); };
  m.querySelectorAll("[data-med]").forEach(b => b.onclick = () => { const [dd, k] = b.dataset.med.split("|"), r = cellOf(dd, k); if (!r) return;
    MF.edit = { d: dd, k }; MF.d = dd; MF.s = r.s; MF.e = r.e; render(); $(".mform").scrollIntoView({ behavior: "smooth", block: "start" }); });
  m.querySelectorAll("[data-mdel]").forEach(b => b.onclick = () => { const [dd, k] = b.dataset.mdel.split("|"), r = cellOf(dd, k);
    if (!r || !confirm(`ลบ OT ของ ${r.name || r.code} วันที่ ${dLab(dd)}?`)) return; setCell(dd, k, null); if (MF.edit && MF.edit.d === dd && MF.edit.k === k) MF.edit = null; rd(); });
}
MOB.addEventListener("change", () => { if (OT.set && OT.days.length) render(); });
function setCell(d, k, v) {
  const i = OT.rows.findIndex(r => r.d === d && keyOf(r) === k);
  if (v === null) { if (i >= 0) OT.rows.splice(i, 1); }
  else { const x = people().find(p => keyOf(p) === k) || {}; const r = { d, code: x.code || "", name: x.name || "", s: v.s, e: v.e };
    if (i >= 0 && OT.rows[i].u) r.u = OT.rows[i].u;  // แถวที่พนักงานกรอกเอง: คงเจ้าของเดิม
    if (i >= 0) OT.rows[i] = r; else OT.rows.push(r); }
  OT.dirty = true; schedule();
}
function wire() {
  const m = $("#main"); if (MOB.matches || !OT.mgr) wireMob();
  m.onclick = e => { const b = e.target.closest("button"); if (!b) return; const ds = b.dataset;
    if (ds.fill) { OT.days.forEach(d => { if (!cellOf(d, ds.fill) && new Date(d + "T00:00:00").getDay() !== 0) setCell(d, ds.fill, { s: OT.set.start, e: OT.set.end }); }); render(); }
    else if (ds.clr) { if (!confirm("ล้างเวลาของพนักงานคนนี้ทั้งงวด?")) return; OT.days.forEach(d => setCell(d, ds.clr, null)); render(); }
    else if (ds.copy) { const i = OT.days.indexOf(ds.copy), prev = OT.days[i - 1];
      people().forEach(x => { const r = cellOf(prev, keyOf(x)); setCell(ds.copy, keyOf(x), r ? { s: r.s, e: r.e } : null); }); render(); }
    else if (b.id === "setBtn") openSettings();
    else if (b.id === "pfEdit") profileForm(true);
    else if (b.id === "xlBtn") exportXl(); };
  [["#selY", "y"], ["#selM", "m"], ["#selP", "p"]].forEach(([id, k]) => { const e = m.querySelector(id); if (e) e.onchange = () => flush().then(() => { OT[k] = +e.value; loadPeriod(); }); });
  m.querySelectorAll("input.cell").forEach(inp => {
    inp.onchange = () => { const v = parseCell(inp.value);
      if (v === undefined) { inp.classList.add("bad"); toast("รูปแบบเวลาไม่ถูกต้อง · เช่น 17:30 หรือ 08:00-17:30"); return; }
      inp.classList.remove("bad"); setCell(inp.dataset.d, inp.dataset.k, v);
      const r = cellOf(inp.dataset.d, inp.dataset.k); inp.value = cellTxt(r); inp.classList.toggle("has", !!r); inp.classList.toggle("alt", !!r && r.s !== OT.set.start);
      updTotals(); };
    inp.onkeydown = e => { if (e.key !== "Enter" && e.key !== "ArrowDown" && e.key !== "ArrowUp") return; e.preventDefault();
      const all = [...m.querySelectorAll(`input.cell[data-k="${CSS.escape(inp.dataset.k)}"]`)], i = all.indexOf(inp), n = all[i + (e.key === "ArrowUp" ? -1 : 1)];
      inp.dispatchEvent(new Event("change")); if (n) { n.focus(); n.select(); } };
  });
}
function updTotals() { const P = people(); document.querySelectorAll("tfoot .tc").forEach((td, i) => td.textContent = OT.rows.filter(r => keyOf(r) === keyOf(P[i])).length || "");
  const x = $("#xlBtn"); if (x) { x.disabled = !OT.rows.length; x.textContent = `⬇ Excel งวดนี้ (${OT.rows.length} รายการ)`; } }

/* ---------- บันทึกอัตโนมัติ ---------- */
function schedule() { clearTimeout(schedule.t); const s = $("#saveSt"); if (s) s.textContent = "กำลังบันทึก…"; schedule.t = setTimeout(save, 700); }
async function save() {
  if (!OT.dirty) return; if (OT.saving) { schedule(); return; }
  OT.saving = true; OT.dirty = false; const y = OT.y, m = OT.m, p = OT.p;
  try { const r = OT.mgr ? await api(`/api/ot/period?y=${y}&m=${m}&p=${p}`, { method: "PUT", body: JSON.stringify({ rows: OT.rows, base: OT.at || 0 }) })
      : await api(`/api/ot/mine?y=${y}&m=${m}&p=${p}`, { method: "PUT", body: JSON.stringify({ rows: OT.rows.map(r => ({ d: r.d, s: r.s, e: r.e })) }) });
    OT.at = r.updatedAt; OT.sum[`${m}-${p}`] = r.n; const s = $("#saveSt"); if (s) s.textContent = "บันทึกแล้ว ✓ " + new Date(r.updatedAt).toLocaleTimeString("th-TH", { timeStyle: "short" });
    const om = document.querySelector(`#selM option[value="${m}"]`), op = document.querySelector(`#selP option[value="${p}"]`), c = n => n ? ` · ${n} รายการ` : "";
    if (om && OT.m === m) om.textContent = `${m} ${MON[m - 1]} ${pad(y % 100)}${c((OT.sum[`${m}-1`] || 0) + (OT.sum[`${m}-2`] || 0))}`;
    if (op && OT.p === p) op.textContent = `งวด ${p} ( ${perLab(y, m, p)} )${c(r.n)}`; }
  catch (e) { OT.dirty = true; const s = $("#saveSt"); if (s) s.textContent = "บันทึกไม่สำเร็จ · " + e.message;
    if (e.status === 409) { OT.dirty = false; toast(e.message); OT.saving = false; return loadPeriod(); }
    if (e.status === 403) { OT.dirty = false; OT.saving = false; return boot(); } }
  finally { OT.saving = false; }
}
async function flush() { clearTimeout(schedule.t); if (OT.dirty) await save(); }
addEventListener("beforeunload", e => { if (OT.dirty) { save(); e.preventDefault(); } });

async function exportXl() {
  await flush();
  try { const r = await fetch(`/api/ot/export.xlsx?y=${OT.y}&m=${OT.m}&p=${OT.p}`); if (!r.ok) throw new Error((await r.json().catch(() => ({}))).detail || r.statusText);
    const b = await r.blob(), a = document.createElement("a"); a.href = URL.createObjectURL(b);
    a.download = `OT งวด ${OT.p} (${perLab(OT.y, OT.m, OT.p)}).xlsx`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
  catch (e) { toast("ส่งออกไม่สำเร็จ: " + e.message); }
}

/* ---------- ตั้งค่า: รายชื่อพนักงาน · ผู้อนุมัติ / ผู้สร้าง · เวลาปกติ ---------- */
function openSettings() {
  const s = JSON.parse(JSON.stringify(OT.set)); s.people = s.people || [];
  const box = $("#mbox"), md = $("#modal");
  const who = (k, l) => `<div class="wrow"><span>${l}</span><input data-w="${k}" data-f="code" value="${esc(s[k].code)}" placeholder="รหัส เช่น ITC…"><input data-w="${k}" data-f="name" value="${esc(s[k].name)}" placeholder="ชื่อ-สกุล"></div>`;
  const draw = () => {
    box.innerHTML = `<div class="mh"><b>รายชื่อ / ผู้อนุมัติ</b><button type="button" class="x" data-close>✕</button></div>
      <h3>พนักงาน (เรียงตามลำดับใน Excel)</h3>
      <div class="plist">${s.people.map((x, i) => `<div class="prow"><span class="n">${i + 1}</span><input data-pi="${i}" data-f="code" value="${esc(x.code)}" placeholder="emCode"><input data-pi="${i}" data-f="name" value="${esc(x.name)}" placeholder="emName">
        <button type="button" data-up="${i}" ${i ? "" : "disabled"}>↑</button><button type="button" data-dn="${i}" ${i < s.people.length - 1 ? "" : "disabled"}>↓</button><button type="button" class="del" data-del="${i}">ลบ</button></div>`).join("") || `<p class="sub">ยังไม่มีรายชื่อ</p>`}</div>
      <div class="prow-add"><button type="button" class="ghost" id="pAdd">＋ เพิ่มพนักงาน</button><button type="button" class="ghost" id="pPaste">วางจาก Excel (รหัส ↹ ชื่อ)</button></div>
      <textarea id="pPasteTx" hidden rows="5" placeholder="คัดลอก 2 คอลัมน์ emCode, emName จาก Excel แล้ววางที่นี่ (บรรทัดละคน)"></textarea>
      <h3>ผู้อนุมัติ / ผู้สร้าง (ใส่ในแถวแรกของ Excel)</h3>
      ${who("sup", "Supervisor")}${who("admin", "Admin")}${who("creator", "Creater")}
      <h3>เวลาปกติ</h3>
      <div class="wrow"><span>เริ่ม</span><input id="sStart" value="${esc(s.start)}" placeholder="07:00"><span>เลิก (ปุ่ม "เติม")</span><input id="sEnd" value="${esc(s.end)}" placeholder="17:30"></div>
      <div class="mf"><button type="button" class="ghost" data-close>ยกเลิก</button><button type="button" class="pri" id="sSave">บันทึก</button></div>`;
  };
  const sync = () => { box.querySelectorAll("[data-pi]").forEach(e => s.people[+e.dataset.pi][e.dataset.f] = e.value.trim());
    box.querySelectorAll("[data-w]").forEach(e => s[e.dataset.w][e.dataset.f] = e.value.trim());
    if ($("#sStart")) { s.start = $("#sStart").value.trim(); s.end = $("#sEnd").value.trim(); } };
  draw(); md.hidden = false;
  box.onclick = async e => { const b = e.target.closest("button"); if (!b) return; const ds = b.dataset;
    if ("close" in ds) { md.hidden = true; return; }
    sync();
    if (b.id === "pAdd") { s.people.push({ code: "", name: "" }); draw(); box.querySelector(`[data-pi="${s.people.length - 1}"]`).focus(); }
    else if (b.id === "pPaste") { const t = $("#pPasteTx");
      if (t.hidden) { t.hidden = false; t.focus(); b.textContent = "เพิ่มจากที่วาง"; return; }
      const add = t.value.split(/\r?\n/).map(l => l.split("\t").map(v => v.trim())).filter(c => c[0] || c[1]).map(c => c.length > 1 ? { code: c[0], name: c[1] } : /^[A-Z]{2,}\d+$/i.test(c[0]) ? { code: c[0], name: "" } : { code: "", name: c[0] });
      const ks = new Set(s.people.map(keyOf)); add.forEach(x => { if (!ks.has(keyOf(x))) { ks.add(keyOf(x)); s.people.push(x); } }); draw(); toast(`เพิ่ม ${add.length} รายชื่อ`); }
    else if (ds.up) { const i = +ds.up; [s.people[i - 1], s.people[i]] = [s.people[i], s.people[i - 1]]; draw(); }
    else if (ds.dn) { const i = +ds.dn; [s.people[i + 1], s.people[i]] = [s.people[i], s.people[i + 1]]; draw(); }
    else if (ds.del) { s.people.splice(+ds.del, 1); draw(); }
    else if (b.id === "sSave") {
      s.people = s.people.filter(x => x.code || x.name);
      if (parseCell(s.start) === undefined || parseCell(s.end) === undefined) { toast("เวลาปกติไม่ถูกต้อง เช่น 07:00"); return; }
      // เปลี่ยนรหัส/ชื่อ → ช่องที่กรอกไว้ตามไปด้วย (จับคู่ตามลำดับเดิม)
      const old = OT.set.people || [];
      try { b.disabled = true; const r = await api("/api/ot/settings", { method: "PUT", body: JSON.stringify(s) });
        const ren = {}; old.forEach((o, i) => { const n = s.people[i]; if (n && keyOf(o) !== keyOf(n) && !old.some(z => keyOf(z) === keyOf(n))) ren[keyOf(o)] = n; });
        if (Object.keys(ren).length) { OT.rows.forEach(r2 => { const n = ren[keyOf(r2)]; if (n) { r2.code = n.code; r2.name = n.name; } }); OT.dirty = true; schedule(); }
        OT.rows.forEach(r2 => { const n = s.people.find(p => p.code && p.code === r2.code); if (n && n.name !== r2.name) { r2.name = n.name; OT.dirty = true; schedule(); } });
        OT.set = r.settings; md.hidden = true; toast("บันทึกแล้ว"); render(); }
      catch (er) { toast(er.message); } finally { b.disabled = false; } } };
}
$("#modal").addEventListener("click", e => { if (e.target.id === "modal") $("#modal").hidden = true; });
boot();
