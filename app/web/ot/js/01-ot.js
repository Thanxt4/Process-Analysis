/* ---------- แบบฟอร์มกรอก OT รายวัน (QC) ----------
   โครงเหมือนโฟลเดอร์เดิม: ปี → เดือน (1 JAN 27 …) → งวด 1 (1–15) / งวด 2 (16–สิ้นเดือน)
   คอม: หน้ากรอกหน้าตาเหมือนไฟล์ Excel (คอลัมน์ A–L · 1 แถว = 1 คน 1 วัน) · มือถือ: การ์ดรายวันของตัวเอง (renderPhone) · EndWorkingTime ว่าง = ไม่มี OT
   บันทึกอัตโนมัติ · ส่งออก Excel ตามแบบฟอร์มนำเข้า (emCode … CreaterName)
   พนักงาน: แต่ละบัญชีกรอกของตัวเอง (เลือกชื่อครั้งแรกครั้งเดียว) · ดูทั้งหมด: เห็นทุกคน · ตั้งค่า · Excel */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const pad = n => String(n).padStart(2, "0");
const MON = ["JAN", "FEB", "MAR", "APR", "MAY", "JUNE", "JULY", "AUG", "SEP", "OCT", "NOV", "DEC"];
const MON_TH = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
const DOW = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];
const TIMES = ["16:00", "16:30", "17:00", "17:20", "17:30", "18:00", "18:30", "19:00", "20:00"];
const PHONE = matchMedia("(max-width:600px), (max-height:500px) and (pointer:coarse)").matches;  // มือถือ: เฉพาะของตัวเอง · ไม่เป็นตาราง
if (PHONE) document.body.classList.add("phone");
const OT = { areas: [], mgr: false, me: null, profile: null, y: 0, m: 0, p: 1, set: null, days: [], rows: [], chg: {}, sum: {}, dirty: false, at: 0, by: "" };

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

/* ---------- เข้าใช้งาน: เฉพาะบัญชีแผนก QC ---------- */
async function boot() {
  const c = curPeriod(); Object.assign(OT, c);
  try { const q = new URLSearchParams(location.search); if (+q.get("y")) OT.y = +q.get("y"); if (+q.get("m")) OT.m = +q.get("m"); if (+q.get("p")) OT.p = +q.get("p"); } catch {}
  let st;
  try { st = await api("/api/ot/state"); }
  catch (e) {
    $("#main").innerHTML = e.status === 401 ? `<div class="card gate"><h2>ยังไม่ได้เข้าสู่ระบบ</h2><p class="sub">เข้าสู่ระบบด้วยบัญชีแผนก QC ที่หน้าหลักก่อน</p><a class="pri" href="/">ไปหน้าหลัก</a></div>`
      : `<div class="card gate"><h2>แบบฟอร์ม OT</h2><p class="sub">${esc(e.message)}</p><a class="pri" href="/">กลับหน้าหลัก</a></div>`; return; }
  OT.mgr = !!st.mgr; OT.me = st.me; OT.profile = st.profile || null; OT.areas = st.areas || [];
  if (st.unlocked === false) { $("#main").innerHTML = `<div class="card gate"><h2>แบบฟอร์ม OT</h2><p class="sub">ระบบกำลังอัปเดต · รอสักครู่แล้วเปิดใหม่ (ต้อง restart เซิร์ฟเวอร์)</p></div>`; return; }
  if (PHONE && OT.mgr) {  // เครื่องนี้เคยเปิด "ดูทั้งหมด" ไว้ → กลับเป็นของตัวเอง
    try { await api("/api/ot/mgr", { method: "POST", body: JSON.stringify({ off: true }) }); OT.mgr = false; } catch (e) { toast(e.message); return; } }
  await loadAll();
}
/* มุมมอง: ดูทั้งหมด (เห็นทุกคน · ตั้งค่ารายชื่อ/ผู้อนุมัติ · ส่งออก Excel) / ดูเฉพาะของตัวเอง */
async function setView(all) {
  if (all === OT.mgr) return;
  if (!await flush()) { toast("ยังบันทึกไม่สำเร็จ · ลองอีกครั้ง"); return; }
  try { await api("/api/ot/mgr", { method: "POST", body: JSON.stringify(all ? {} : { off: true }) }); OT.mgr = all; await loadAll(); }
  catch (e) { toast(e.message); }
}
$("#viewAll").onclick = () => setView(true);
$("#viewMine").onclick = () => setView(false);

async function loadAll() {
  $("#viewSeg").hidden = PHONE;
  [["#viewAll", OT.mgr], ["#viewMine", !OT.mgr]].forEach(([id, on]) => { $(id).classList.toggle("on", on); $(id).setAttribute("aria-pressed", on); });
  await loadPeriod();
}
async function loadPeriod() {
  try {
    const [t, d, s] = await Promise.all([api("/api/ot/settings"), api(`/api/ot/period?y=${OT.y}&m=${OT.m}&p=${OT.p}`), api(`/api/ot/summary?y=${OT.y}`)]);
    OT.set = t.settings; OT.days = d.days; OT.rows = d.rows; OT.at = d.updatedAt; OT.by = d.by; OT.sum = s.n || {}; OT.dirty = false; OT.chg = {};
  } catch (e) { if (e.status === 403) return boot(); toast(e.message); return; }
  history.replaceState(null, "", `?y=${OT.y}&m=${OT.m}&p=${OT.p}`);
  enter();
}
/* ดูเฉพาะของตัวเอง: ต้องเลือกรายชื่อ + พื้นที่ก่อน */
function enter() { if (!OT.mgr && !OT.profile) return pickForm(); if (!OT.mgr && OT.areas.length && !OT.profile.area) return areaForm(OT.profile); render(); }

/* ---------- เลือกรายชื่อของตัวเองก่อนกรอก (เลือกครั้งเดียว ระบบจำไว้กับบัญชี · เปลี่ยนได้ภายหลัง) ---------- */
async function setMe(body) { const r = await api("/api/ot/me", { method: "PUT", body: JSON.stringify(body) }); OT.profile = r.profile; toast(`เลือก ${r.profile.name || r.profile.code}${r.profile.area ? " · " + r.profile.area : ""} แล้ว`); scrollTo(0, 0); await loadPeriod(); }
async function pickForm() {
  if (OT.dirty && !await flush()) { toast("ยังบันทึกไม่สำเร็จ · ลองอีกครั้ง"); return; }
  let L; try { L = (await api("/api/ot/people")).people; } catch (e) { if (e.status === 403) return boot(); toast(e.message); return; }
  const cur = OT.profile && keyOf(OT.profile); if (!L.length) return newMeForm();
  scrollTo(0, 0);
  $("#main").innerHTML = `<section class="card pick"><h2>${cur ? "เปลี่ยนรายชื่อ" : "เลือกรายชื่อของคุณ"}</h2>
    <p class="sub">${cur ? "เวลาที่กรอกไว้แล้วยังอยู่กับชื่อเดิม" : "เลือกครั้งเดียว ครั้งต่อไประบบจำไว้ให้ · เปลี่ยนได้ภายหลัง"}</p>
    <input id="pkQ" type="text" placeholder="ค้นหาชื่อ / รหัสพนักงาน" autocomplete="off" enterkeyhint="search" aria-label="ค้นหาชื่อหรือรหัสพนักงาน">
    <div class="pk-list">${L.map((x, i) => { const on = keyOf(x) === cur; return `<button type="button" data-pk="${i}" class="${on ? "on" : ""}"><span><b>${esc(x.name || x.code)}</b><small>${esc(x.code)}</small></span>${on ? "<em>✓ เลือกอยู่</em>" : ""}</button>`; }).join("")}</div>
    <p class="sub" id="pkNo" hidden>ไม่พบชื่อที่ค้นหา</p>
    <div class="pk-f"><button type="button" class="ghost" id="pkNew">ไม่มีชื่อในรายการ</button>${cur ? `<button type="button" class="ghost" id="pkBack">ยกเลิก</button>` : ""}</div></section>`;
  const B = [...document.querySelectorAll("[data-pk]")];
  $("#pkQ").oninput = e => { const W = e.target.value.toLowerCase().split(/\s+/).filter(Boolean); let n = 0;
    B.forEach(b => { const x = L[+b.dataset.pk], t = (x.name + " " + x.code).toLowerCase(); b.hidden = !W.every(w => t.includes(w)); if (!b.hidden) n++; }); $("#pkNo").hidden = n > 0; };
  $("#main").onclick = async e => { const b = e.target.closest("button"); if (!b) return;
    if (b.id === "pkBack") return enter();
    if (b.id === "pkNew") return newMeForm(true);
    if (!b.dataset.pk) return; const x = L[+b.dataset.pk]; if (OT.areas.length) return areaForm(x); if (keyOf(x) === cur) return render();
    B.forEach(y => y.disabled = true);
    try { await setMe({ pick: keyOf(x) }); } catch (er) { toast(er.message); B.forEach(y => y.disabled = false); } };
}
/* เลือกพื้นที่ต่อจากเลือกรายชื่อ (บันทึกชื่อ + พื้นที่พร้อมกัน) */
const areaOpts = (v, none) => `<option value="">${none}</option>` + OT.areas.map(a => `<option ${a === v ? "selected" : ""}>${esc(a)}</option>`).join("");
function areaForm(x) {
  scrollTo(0, 0);
  $("#main").innerHTML = `<form class="card pick" id="arForm"><h2>เลือกพื้นที่ของคุณ</h2><p class="sub">เลือกครั้งเดียว ครั้งต่อไประบบจำไว้ให้ · เปลี่ยนได้ภายหลัง</p>
    <div class="ar-me"><b>${esc(x.name || x.code)}</b><small>${esc(x.code)}</small></div>
    <label class="dd"><span>พื้นที่</span><select id="arSel" required>${areaOpts(x.area, "— เลือกพื้นที่ —")}</select></label>
    <div class="pk-f"><button type="button" class="ghost" id="arBack">เปลี่ยนรายชื่อ</button><button class="pri" type="submit">เข้าหน้ากรอก OT</button></div></form>`;
  const go = $("#arForm .pri"), sel = $("#arSel"), upd = () => go.disabled = !sel.value; sel.onchange = upd; upd();
  $("#main").onclick = null; $("#arBack").onclick = () => pickForm();
  $("#arForm").onsubmit = async e => { e.preventDefault(); go.disabled = true; try { await setMe({ pick: keyOf(x), area: sel.value }); } catch (er) { toast(er.message); upd(); } };
}
/* หน้ากรอก: เปลี่ยนพื้นที่ได้จาก dropdown เลย */
const areaSel = () => OT.areas.length ? `<select id="meArea" aria-label="พื้นที่">${OT.areas.map(a => `<option ${a === OT.profile.area ? "selected" : ""}>${esc(a)}</option>`).join("")}</select>` : "";
function wireArea() { const e = $("#meArea"); if (e) e.onchange = async () => { try { OT.profile = (await api("/api/ot/me", { method: "PUT", body: JSON.stringify({ pick: keyOf(OT.profile), area: e.value }) })).profile; document.querySelectorAll(".arc").forEach(c => c.textContent = e.value); toast(`เปลี่ยนพื้นที่เป็น ${e.value} แล้ว`); } catch (er) { e.value = OT.profile.area; toast(er.message); } }; }
function newMeForm(back) {  // ไม่มีชื่อในรายการ → เพิ่มเอง (เข้ารายชื่อของ "ดูทั้งหมด" ด้วย)
  $("#main").innerHTML = `<form class="card gate pform" id="pfForm" autocomplete="off"><h2>เพิ่มชื่อของคุณ</h2>
    <p class="sub">ใช้เป็น emCode / emName ในไฟล์ OT</p>
    <label class="mf1"><span>รหัสพนักงาน (emCode)</span><input id="pfCode" placeholder="เช่น ITC00000000" autocapitalize="characters" required></label>
    <label class="mf1"><span>ชื่อ-สกุล (emName)</span><input id="pfName" value="${esc((OT.me && OT.me.name) || "")}" placeholder="ชื่อ นามสกุล" required></label>
    ${OT.areas.length ? `<label class="dd"><span>พื้นที่</span><select id="pfArea" required>${areaOpts("", "— เลือกพื้นที่ —")}</select></label>` : ""}
    <p class="err" id="pfErr"></p><div class="mf3">${back ? `<button type="button" class="ghost" id="pfBack">กลับ</button>` : ""}<button class="pri" type="submit">บันทึก</button></div></form>`;
  $("#main").onclick = null; if (back) $("#pfBack").onclick = () => pickForm();
  $("#pfForm").onsubmit = async e => { e.preventDefault(); try { await setMe({ code: $("#pfCode").value, name: $("#pfName").value, area: ($("#pfArea") || {}).value }); } catch (er) { $("#pfErr").textContent = er.message; } };
}
/* ---------- ตาราง ---------- */
const people = () => { if (!OT.mgr) return OT.profile ? [OT.profile] : []; const L = (OT.set.people || []).slice(), ks = new Set(L.map(keyOf));
  OT.rows.forEach(r => { const k = keyOf(r); if (!ks.has(k)) { ks.add(k); L.push({ code: r.code, name: r.name, gone: true }); } }); return L; };
const cellOf = (d, k) => OT.rows.find(r => r.d === d && keyOf(r) === k);
/* "17:30" / "1730" / "17.30" → "17:30" · ว่าง → null · ผิดรูปแบบ → undefined */
function parseCell(v) {
  v = String(v || "").trim().replace(/[.;]/g, ":").replace(/\s+/g, "");
  if (!v) return null;
  const m = /^(\d{1,2}):?(\d{2})$/.exec(v); return m && +m[1] < 24 && +m[2] < 60 ? pad(+m[1]) + ":" + m[2] : undefined;
}
const dmy = d => d.split("-").reverse().join("/");
const nextDay = d => { const t = new Date(d + "T00:00:00"); t.setDate(t.getDate() + 1); return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`; };
const dateTo = (d, s, e) => dmy((e ? e <= s : s >= "16:00") ? nextDay(d) : d);  // เลิกหลังเที่ยงคืน = วันถัดไป · ยังไม่ใส่เวลาเลิก: กะเย็น/ดึกถือว่าวันถัดไป

/* ---------- แบบฟอร์มเหมือนไฟล์ Excel · แถวที่ EndWorkingTime ว่าง = ไม่มี OT (ไม่ออกในไฟล์) ----------
   พนักงาน: 1 แถว = 1 วัน ของตัวเองทั้งงวด · หัวหน้า: 1 ชีต = 1 วัน เห็นทุกคน เลือกวันที่แท็บด้านล่าง · มีผู้อนุมัติ · ทั้งสองแบบมีคอลัมน์หมายเหตุ */
const COLS = ["emCode", "emName", "OTDateFrom", "StartWorkingTime", "OTDateTo", "EndWorkingTime", "SupervisorCode", "SupervisorName", "AdminCode", "AdminName", "CreaterCode", "CreaterName"];
const SH = { day: "", q: "", area: "" };  // area = พื้นที่ที่กรอง ("*" เรียงตามพื้นที่ · "-" ยังไม่เลือกพื้นที่) · q = คำค้นหาพนักงาน (คงไว้เมื่อเปลี่ยนวัน) · day = วันที่ของชีตที่เปิดอยู่
const isoToday = () => { const t = new Date(); return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`; };
/* ใส่เวลาเข้า/ออกมาช่องเดียว → เตือนช่องที่ยังขาด */
const miss = r => !r ? "" : r.e && !r.s ? "s" : r.s && !r.e ? "e" : "";
const markMiss = (tr, r) => ["s", "e"].forEach(c => tr.querySelector(`input[data-c="${c}"]`).parentNode.classList.toggle("miss", miss(r) === c));
const filled = () => OT.rows.filter(r => r.e).length;
function render() {
  if (PHONE) return renderPhone();
  const all = people(), y = OT.y, aIdx = x => { const i = OT.areas.indexOf(x.area); return i < 0 ? 99 : i; }, aN = {};
  if (OT.mgr) all.forEach(x => { const a = x.area || "-"; aN[a] = (aN[a] || 0) + 1; });
  const P = !OT.mgr || !OT.areas.length || !SH.area ? all : SH.area === "*" ? all.slice().sort((a, b) => aIdx(a) - aIdx(b)) : all.filter(x => (x.area || "-") === SH.area);
  const selA = !OT.mgr || !OT.areas.length || !all.length ? "" : `<label class="dd ara"><select id="selA" aria-label="เลือกพื้นที่">${[["", "ทุกพื้นที่"], ["*", "เรียงตามพื้นที่"], ...OT.areas.map(a => [a, a]), ["-", "ยังไม่เลือกพื้นที่"]].map(([v, t]) => `<option value="${esc(v)}" ${v === SH.area ? "selected" : ""}>${esc(t)}${v === "*" ? "" : ` (${v ? aN[v] || 0 : all.length})`}</option>`).join("")}</select></label>`;
  if (!OT.days.includes(SH.day)) SH.day = OT.days.includes(isoToday()) ? isoToday() : OT.days[0];
  const cnt = n => n ? ` · ${n} รายการ` : "";
  const years = []; for (let k = 2026; k <= Math.max(new Date().getFullYear() + 1, y); k++) years.push(k);
  const selY = `<label class="dd"><span>ปี</span><select id="selY">${years.map(k => `<option value="${k}" ${k === y ? "selected" : ""}>${k}</option>`).join("")}</select></label>`;
  const selM = `<label class="dd"><span>เดือน</span><select id="selM">${MON.map((n, i) => `<option value="${i + 1}" ${OT.m === i + 1 ? "selected" : ""}>${i + 1} ${n} ${pad(y % 100)}${cnt((OT.sum[`${i + 1}-1`] || 0) + (OT.sum[`${i + 1}-2`] || 0))}</option>`).join("")}</select></label>`;
  const selP = `<label class="dd"><span>งวด</span><select id="selP">${[1, 2].map(p => `<option value="${p}" ${OT.p === p ? "selected" : ""}>งวด ${p} ( ${perLab(y, OT.m, p)} )${cnt(OT.sum[`${OT.m}-${p}`])}</option>`).join("")}</select></label>`;
  const W = ["sup", "admin", "creator"].flatMap(k => { const w = OT.set[k] || {}; return [w.code || "", w.name || ""]; });
  const cols = COLS.map((c, i) => [c, "c" + i, i === 1 || (i > 6 && i % 2)]); cols.splice(6, 0, ["หมายเหตุ", "nt", false]); if (!OT.mgr) cols.length = 7;  // พนักงาน: ถึงหมายเหตุ (ไม่มีผู้อนุมัติ)
  if (OT.areas.length) cols.splice(2, 0, ["พื้นที่", "ar", false]);
  let n = 1;
  const body = (OT.mgr ? [SH.day] : OT.days).map(d => P.map(x => {
    const k = keyOf(x), r = cellOf(d, k), s = r ? r.s || "" : "", dow = new Date(d + "T00:00:00").getDay(), at = `data-d="${d}" data-k="${esc(k)}"`; n++;
    return `<tr class="${r && r.e ? "has" : ""} ${dow || OT.mgr ? "" : "sun"}"><th>${n}</th><td class="c">${esc(x.code)}</td><td class="nm" title="${esc(x.name)}">${esc(x.name)}</td>${OT.areas.length ? `<td class="c arc">${esc(x.area)}</td>` : ""}<td class="c dt" title="${DOW[dow]}">${dmy(d)}</td>
      <td class="in ${miss(r) === "s" ? "miss" : ""}"><input data-c="s" ${at} value="${esc(s)}" inputmode="numeric" autocomplete="off" aria-label="StartWorkingTime ${dmy(d)} ${esc(x.name)}"></td><td class="c dt to">${dateTo(d, s, r && r.e)}</td>
      <td class="in ${miss(r) === "e" ? "miss" : ""}"><input data-c="e" ${at} value="${esc(r ? r.e : "")}" list="otTimes" inputmode="numeric" autocomplete="off" aria-label="EndWorkingTime ${dmy(d)} ${esc(x.name)}"></td>
      <td class="in note"><input data-c="n" ${at} value="${esc((r && r.n) || "")}" maxlength="200" autocomplete="off" aria-label="หมายเหตุ ${esc(x.name)}"></td>
      ${!OT.mgr ? "" : W.map((v, j) => `<td class="w ${n === 2 && v ? "ap" : ""} ${j % 2 ? "dim" : ""}">${n === 2 ? esc(v) : ""}</td>`).join("")}</tr>`; }).join("")).join("");
  const one = !OT.mgr && P[0] && keyOf(P[0]);
  const tabs = !OT.mgr ? "" : `<div class="tabs"><button type="button" class="ar" data-step="-1" aria-label="วันก่อนหน้า">‹</button><button type="button" class="ar" data-step="1" aria-label="วันถัดไป">›</button>
        <div class="ts">${OT.days.map(d => `<button type="button" data-day="${d}" class="${d === SH.day ? "on" : ""}">${d.slice(8)}.${d.slice(5, 7)}.${d.slice(2, 4)}</button>`).join("")}</div></div>`;
  $("#main").innerHTML = `
    <section class="card nav"><div class="dds">${selY}${selM}${selP}<span class="path">OT รายวัน › ${y} › ${OT.m} ${MON[OT.m - 1]} ${pad(y % 100)} › งวด ${OT.p}</span></div></section>
    <section class="card sheetcard">
      <div class="bar"><div class="bt"><b>งวด ${OT.p} · ${OT.p === 1 ? 1 : 16}–${OT.p === 1 ? 15 : lastDay(y, OT.m)} ${MON_TH[OT.m - 1]} ${y + 543}</b><small id="saveSt">${OT.at ? `บันทึกล่าสุด ${new Date(OT.at).toLocaleString("th-TH", { dateStyle: "short", timeStyle: "short" })}${OT.mgr && OT.by ? " · " + esc(OT.by) : ""}` : "ยังไม่มีข้อมูล"}</small></div>
        ${OT.mgr ? `<button type="button" class="ghost" id="setBtn">⚙ รายชื่อ / ผู้อนุมัติ</button><button type="button" class="ghost" id="xlImp" title="ทั้งงวดในชีตเดียว ตามแบบฟอร์มนำเข้า · เฉพาะแถวที่มีเวลาเลิก">⬇ ไฟล์นำเข้า (ชีตเดียว)</button><button type="button" class="pri" id="xlBtn" title="1 วัน = 1 ชีต · พนักงานทุกคน + หมายเหตุ"></button>` : ""}</div>
      <div class="tools">${selA}${OT.mgr && all.length ? `<div class="otq"><input id="otQ" type="text" value="${esc(SH.q)}" placeholder="ค้นหาชื่อ / รหัสพนักงาน" autocomplete="off" enterkeyhint="search" aria-label="ค้นหาชื่อหรือรหัสพนักงาน"><button type="button" id="otQx" aria-label="ล้างคำค้นหา" hidden>✕</button></div><span class="otqn" id="otQn" aria-live="polite"></span>` : ""}${one ? `<button type="button" class="tb" id="clrBtn">ล้างเวลาทั้งงวด</button>` : ""}${OT.mgr ? "" : `<button type="button" class="tb" id="pfEdit">เปลี่ยนรายชื่อ</button><b class="mename">${esc((OT.profile || {}).name || "")}</b><label class="dd mea">${areaSel()}</label>`}
        <span class="hint">${OT.mgr ? "เลือกวันที่จากแท็บด้านล่าง · " : ""}พิมพ์เวลาเข้า–ออกเอง เช่น 0700 และ 1730 · วันที่ไม่มี OT เว้นว่าง<span class="ph"> · เลื่อนตารางไปทางขวาเพื่อใส่หมายเหตุ</span> · บันทึกอัตโนมัติ</span></div>
      ${all.length && !P.length ? `<div class="empty">ไม่มีพนักงานในพื้นที่ที่เลือก</div>` : !P.length ? `<div class="empty">ยังไม่มีรายชื่อพนักงาน · กด <b>⚙ รายชื่อ / ผู้อนุมัติ</b> เพื่อเพิ่ม (วางจาก Excel ได้)</div>`
        : `<div class="tw"><table class="xl ${OT.mgr ? "mgr" : ""}"><colgroup><col class="n">${cols.map(c => `<col class="${c[1]}">`).join("")}</colgroup>
        <thead><tr class="abc"><th></th>${cols.map((c, i) => `<th>${String.fromCharCode(65 + i)}</th>`).join("")}</tr><tr class="hd"><th>1</th>${cols.map(c => `<td class="${c[2] ? "dim" : ""}">${c[0].replace(/([a-z])([A-Z])/g, "$1<wbr>$2")}</td>`).join("")}</tr></thead>
        <tbody>${body}</tbody></table></div>${tabs}`}
      <datalist id="otTimes">${TIMES.map(t => `<option value="${t}">`).join("")}</datalist>
    </section>`;
  updTotals(); wire(one); wireArea(); applySearch();
}
/* ค้นหาชื่อ / รหัสพนักงาน (ดูทั้งหมด): ซ่อนแถวที่ไม่ตรง · หลายคำ = ต้องตรงทุกคำ */
function applySearch() {
  const box = $("#otQ"); if (!box) return;
  const W = SH.q.toLowerCase().split(/\s+/).filter(Boolean), R = [...document.querySelectorAll(".xl tbody tr")]; let n = 0;
  R.forEach(tr => { const t = (tr.cells[1].textContent + " " + tr.cells[2].textContent).toLowerCase(), ok = W.every(w => t.includes(w)); tr.hidden = !ok; if (ok) n++; });
  $("#otQx").hidden = !SH.q; $("#otQn").textContent = W.length ? (n ? `พบ ${n} คน` : SH.area && SH.area !== "*" ? "ไม่พบในพื้นที่ที่เลือก" : "ไม่พบพนักงานที่ค้นหา") : ""; $("#otQn").classList.toggle("no", !n);
}
/* ล้างเวลาทั้งงวด: ยืนยันก่อน บอกชื่อ งวด และจำนวนวันที่จะหาย (หมายเหตุไม่ถูกล้าง) */
function askClear(k, done) {
  const has = () => OT.days.filter(d => { const r = cellOf(d, k); return r && (r.s || r.e); }), n = has().length;
  if (!n) { toast("งวดนี้ยังไม่มีเวลาที่กรอกไว้"); return; }
  const box = $("#mbox"), md = $("#modal"), x = OT.profile || {};
  box.innerHTML = `<div class="ask" role="alertdialog" aria-labelledby="askT"><h2 id="askT">ล้างเวลาทั้งงวด?</h2>
    <p><b>${esc(x.name || x.code)}</b><br>งวด ${OT.p} · ${OT.p === 1 ? 1 : 16}–${OT.p === 1 ? 15 : lastDay(OT.y, OT.m)} ${MON_TH[OT.m - 1]} ${OT.y + 543}</p>
    <p class="warn">เวลาเข้า–ออกที่กรอกไว้ ${n} วัน จะถูกลบ และเรียกคืนไม่ได้</p><p class="sub">หมายเหตุยังอยู่เหมือนเดิม</p>
    <div class="mf"><button type="button" class="ghost" id="askNo">ยกเลิก</button><button type="button" class="pri red" id="askYes">ล้างเวลา ${n} วัน</button></div></div>`;
  box.onclick = null; md.hidden = false; $("#askNo").focus();
  const close = () => { md.hidden = true; };
  box.firstChild.onkeydown = e => { if (e.key === "Escape") close(); };
  $("#askNo").onclick = close;
  $("#askYes").onclick = () => { close(); has().forEach(d => setCell(d, k, { s: "", e: "" })); done(); toast("ล้างเวลาแล้ว"); };
}
function setCell(d, k, v) {
  const i = OT.rows.findIndex(r => r.d === d && keyOf(r) === k), old = OT.rows[i] || {}, x = people().find(p => keyOf(p) === k) || {};
  const r = { d, code: x.code || "", name: x.name || "", s: ("s" in v ? v.s : old.s) || "", e: ("e" in v ? v.e : old.e) || "", n: ("n" in v ? v.n : old.n) || "" };
  if (old.u) r.u = old.u;  // แถวที่พนักงานกรอกเอง: คงเจ้าของเดิม
  const keep = r.e || r.n || r.s;
  if (i >= 0) OT.rows.splice(i, 1, ...(keep ? [r] : [])); else if (keep) OT.rows.push(r); else return;
  mark(Object.assign({ d, code: r.code, name: r.name }, r.u ? { u: r.u } : {}, v));
}
function mark(r) { const k = r.d + "|" + keyOf(r); OT.chg[k] = Object.assign(OT.chg[k] || {}, r); OT.dirty = true; schedule(); }  // ส่งเฉพาะช่องที่แก้ (ช่องที่คนอื่นเพิ่งกรอกไม่ถูกทับ)
/* หัวหน้า: หลังบันทึก แสดงค่าล่าสุดที่พนักงานคนอื่นกรอกเข้ามาด้วย (ไม่แตะช่องที่กำลังพิมพ์) */
function refresh(rows) {
  OT.rows = rows;
  document.querySelectorAll(".xl tbody tr").forEach(tr => { const I = [...tr.querySelectorAll("input")]; if (!I.length || I.includes(document.activeElement) || tr.querySelector(".bad")) return;
    const { d, k } = I[0].dataset, r = cellOf(d, k) || { s: "", e: "", n: "" }; I.forEach(x => x.value = r[x.dataset.c] || ""); tr.classList.toggle("has", !!r.e); markMiss(tr, r); tr.querySelector(".to").textContent = dateTo(d, r.s, r.e); });
  updTotals();
}
/* ออกจากชีต/งวดนี้: บันทึกให้เสร็จก่อน แล้วโหลดข้อมูลล่าสุด (พนักงานคนอื่นอาจกรอกเพิ่ม) */
async function leave(fn) { if (!await flush()) { toast("ยังบันทึกไม่สำเร็จ · ลองอีกครั้ง"); render(); return; } fn(); const y = scrollY; await loadPeriod(); scrollTo(0, y); }
function wire(one) {
  const m = $("#main"), rd = () => { const w = $(".tw"), t = w ? w.scrollTop : 0, l = w ? w.scrollLeft : 0, y = scrollY; render(); const z = $(".tw"); if (z) { z.scrollTop = t; z.scrollLeft = l; } scrollTo(0, y); };
  m.onclick = e => { const b = e.target.closest("button"); if (!b) return;
    if (b.id === "otQx") { SH.q = $("#otQ").value = ""; applySearch(); $("#otQ").focus(); }
    else if (b.id === "clrBtn") askClear(one, rd);
    else if (b.dataset.day) leave(() => { SH.day = b.dataset.day; });
    else if (b.dataset.step) { const d = OT.days[OT.days.indexOf(SH.day) + +b.dataset.step]; if (d) leave(() => { SH.day = d; }); }
    else if (b.id === "setBtn") openSettings();
    else if (b.id === "pfEdit") pickForm();
    else if (b.id === "xlBtn") exportXl(1);
    else if (b.id === "xlImp") exportXl(0); };
  [["#selY", "y"], ["#selM", "m"], ["#selP", "p"]].forEach(([id, k]) => { const e = m.querySelector(id); if (e) e.onchange = () => { const v = +e.value; leave(() => { OT[k] = v; }); }; });
  const sa = $("#selA"); if (sa) sa.onchange = () => { const v = sa.value; leave(() => { SH.area = v; }); };
  const ts = $(".ts"), on = $(".ts .on"); if (on) ts.scrollLeft = on.offsetLeft - ts.offsetLeft - (ts.clientWidth - on.offsetWidth) / 2;
  const q = $("#otQ"); if (q) { q.oninput = () => { SH.q = q.value.trim(); applySearch(); }; q.onkeydown = e => { if (e.key === "Escape") { SH.q = q.value = ""; applySearch(); } }; }
  m.querySelectorAll(".xl input").forEach(inp => {
    const { d, k, c } = inp.dataset, tr = inp.closest("tr"), other = tr.querySelector(`input[data-c="${c === "s" ? "e" : "s"}"]`);
    inp.onfocus = () => inp.select();
    if (c === "n") inp.onchange = () => { inp.value = inp.value.trim(); setCell(d, k, { n: inp.value }); };
    else inp.onchange = () => { let v = parseCell(inp.value);
      if (v === undefined) { inp.parentNode.classList.add("bad"); toast("เวลาไม่ถูกต้อง · พิมพ์เช่น 17:30 หรือ 1730"); return; }
      inp.parentNode.classList.remove("bad"); inp.value = v || "";
      const s = c === "s" ? v : parseCell(other.value) || "", en = c === "e" ? v : parseCell(other.value) || null;
      setCell(d, k, c === "s" ? { s: s || "" } : { e: en || "" });
      tr.classList.toggle("has", !!en); tr.querySelector(".to").textContent = dateTo(d, s || "", en); markMiss(tr, { s, e: en }); updTotals(); };
    inp.onkeydown = e => { const up = e.key === "ArrowUp"; if (!up && e.key !== "Enter" && e.key !== "ArrowDown") return; e.preventDefault();
      const all = [...m.querySelectorAll(`.xl tr:not([hidden]) input[data-c="${c}"]`)], n = all[all.indexOf(inp) + (up ? -1 : 1)]; if (n) n.focus(); else inp.blur(); };
  });
}
function updTotals() { const x = $("#xlBtn"), n = filled(); if (x) { x.disabled = !people().length; x.textContent = `⬇ Excel รายวัน (${n} รายการ)`; $("#xlImp").disabled = !n; } }

/* ---------- มือถือ: 1 การ์ด = 1 วัน · เวลาเข้า → เวลาออก + หมายเหตุ ---------- */
const DOW_TH = ["อาทิตย์", "จันทร์", "อังคาร", "พุธ", "พฤหัส", "ศุกร์", "เสาร์"];
const overnight = (d, s, e) => s && e && e <= s ? `ออกวันที่ ${dateTo(d, s, e).slice(0, 5)}` : "";
function stepPeriod(n) { const i = OT.y * 24 + (OT.m - 1) * 2 + OT.p - 1 + n; return { y: Math.floor(i / 24), m: Math.floor(i % 24 / 2) + 1, p: i % 2 + 1 }; }
function renderPhone() {
  const x = OT.profile, k = keyOf(x), today = isoToday();
  const opts = MON_TH.flatMap((t, i) => [1, 2].map(p => { const n = OT.sum[`${i + 1}-${p}`], on = OT.m === i + 1 && OT.p === p;
    return `<option value="${i + 1}-${p}" ${on ? "selected" : ""}>${p === 1 ? 1 : 16}–${p === 1 ? 15 : lastDay(OT.y, i + 1)} ${t} ${OT.y + 543}${n && !on ? ` · ${n} วัน` : ""}</option>`; })).join("");
  $("#main").innerHTML = `
    <section class="pn"><button type="button" data-pstep="-1" aria-label="งวดก่อนหน้า">‹</button>
      <label><small>งวด ${OT.p}</small><select id="pPer" aria-label="เลือกงวด">${opts}</select></label>
      <button type="button" data-pstep="1" aria-label="งวดถัดไป">›</button></section>
    <section class="pw"><div class="pw-t"><b>${esc(x.name)}</b><small>${esc(x.code)}</small></div>${areaSel()}<button type="button" id="pfEdit">เปลี่ยนรายชื่อ</button></section>
    <div class="ps"><small id="saveSt">บันทึกอัตโนมัติ</small></div>
    <div class="pd-list">${OT.days.map(d => { const r = cellOf(d, k) || {}, w = new Date(d + "T00:00:00").getDay(), nt = r.n || "";
      const lab = `${DOW_TH[w]} ${+d.slice(8)}`, t = (c, l) => `<label class="pt ${miss(r) === c ? "miss" : ""}"><span>${l}</span><input data-c="${c}" value="${esc(r[c] || "")}" inputmode="numeric" maxlength="5" placeholder="--:--" autocomplete="off" aria-label="${l} ${lab}"></label>`;
      return `<article class="pdy ${r.e ? "has" : ""} ${w ? "" : "sun"} ${d === today ? "today" : ""}" data-d="${d}">
        <div class="pb"><small>${DOW_TH[w]}</small><b>${+d.slice(8)}</b>${d === today ? "<em>วันนี้</em>" : ""}</div>
        <div class="pc"><div class="ptr">${t("s", "เข้า")}<i aria-hidden="true">→</i>${t("e", "ออก")}</div>
          <p class="po" ${overnight(d, r.s, r.e) ? "" : "hidden"}>${overnight(d, r.s, r.e)}</p>
          <button type="button" class="pna" ${nt ? "hidden" : ""}>＋ หมายเหตุ</button>
          <input class="pnt" data-c="n" value="${esc(nt)}" maxlength="200" placeholder="หมายเหตุ เช่น ลาป่วย" autocomplete="off" aria-label="หมายเหตุ ${lab}" ${nt ? "" : "hidden"}></div></article>`; }).join("")}</div>
    <button type="button" class="pclr" id="clrBtn">ล้างเวลาทั้งงวด</button>`;
  wirePhone(k); wireArea();
  const key = `${OT.y}-${OT.m}-${OT.p}`, tc = $(".pdy.today");  // เปิดงวดปัจจุบันครั้งแรก → เลื่อนไปที่วันนี้
  if (tc && renderPhone.key !== key) requestAnimationFrame(() => tc.scrollIntoView({ block: "center" }));
  renderPhone.key = key;
}
function wirePhone(k) {
  const m = $("#main");
  m.onclick = e => { const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.pstep) { const t = stepPeriod(+b.dataset.pstep); if (t.y >= 2020) leave(() => { Object.assign(OT, t); scrollTo(0, 0); }); }
    else if (b.id === "pfEdit") pickForm();
    else if (b.id === "clrBtn") askClear(k, renderPhone);
    else if (b.classList.contains("pna")) { const i = b.nextElementSibling; b.hidden = true; i.hidden = false; i.focus(); } };
  $("#pPer").onchange = e => { const [a, p] = e.target.value.split("-").map(Number); leave(() => { OT.m = a; OT.p = p; }); };
  m.querySelectorAll(".pdy").forEach(c => { const d = c.dataset.d, [s, e, n] = ["s", "e", "n"].map(x => c.querySelector(`input[data-c="${x}"]`));
    const upd = () => { const r = cellOf(d, k) || {}; c.classList.toggle("has", !!r.e); [s, e].forEach(i => i.parentNode.classList.toggle("miss", miss(r) === i.dataset.c));
      const o = overnight(d, r.s, r.e), po = c.querySelector(".po"); po.textContent = o; po.hidden = !o; };
    const put = i => { const v = parseCell(i.value), bad = v === undefined; i.parentNode.classList.toggle("bad", bad);
      if (bad) { toast("เวลาไม่ถูกต้อง · พิมพ์เช่น 0700 หรือ 1730"); return false; }
      i.value = v || ""; if (((cellOf(d, k) || {})[i.dataset.c] || "") !== i.value) { setCell(d, k, { [i.dataset.c]: i.value }); upd(); } return true; };
    [s, e].forEach(i => { i.onfocus = () => i.select(); i.onchange = i.onblur = () => put(i);
      i.oninput = ev => { i.parentNode.classList.remove("bad"); if (ev.inputType && ev.inputType.startsWith("delete")) return;  // ครบ 4 ตัว → ใส่ : ให้ แล้วไปช่องถัดไป
        if (/^\d{4}$/.test(i.value.trim()) && put(i)) { if (i === s && !e.value) e.focus(); else i.blur(); } };
      i.onkeydown = ev => { if (ev.key === "Enter") { ev.preventDefault(); if (i === s) e.focus(); else i.blur(); } }; });
    n.onchange = () => { n.value = n.value.trim(); setCell(d, k, { n: n.value }); };
    n.onkeydown = ev => { if (ev.key === "Enter") n.blur(); };
    n.onblur = () => { if (!n.value.trim()) { n.hidden = true; c.querySelector(".pna").hidden = false; } }; });
}

/* ---------- บันทึกอัตโนมัติ ---------- */
function schedule() { clearTimeout(schedule.t); const s = $("#saveSt"); if (s) s.textContent = "กำลังบันทึก…"; schedule.t = setTimeout(save, 700); }
function save() { return save.p = (save.p || Promise.resolve()).then(doSave); }  // ทีละครั้งตามลำดับ
async function doSave() {
  if (!OT.dirty) return;
  const y = OT.y, m = OT.m, p = OT.p, chg = OT.chg; OT.dirty = false; OT.chg = {};
  try { const r = await api(`/api/ot/${OT.mgr ? "period" : "mine"}?y=${y}&m=${m}&p=${p}`, { method: "PUT", body: JSON.stringify({ changes: Object.values(chg), who: OT.mgr ? undefined : keyOf(OT.profile) }) });
    if (r.rows && !OT.dirty && OT.y === y && OT.m === m && OT.p === p) refresh(r.rows);
    OT.at = r.updatedAt; OT.sum[`${m}-${p}`] = r.n; const s = $("#saveSt"); if (s) s.textContent = "บันทึกแล้ว ✓ " + new Date(r.updatedAt).toLocaleTimeString("th-TH", { timeStyle: "short" });
    const om = document.querySelector(`#selM option[value="${m}"]`), op = document.querySelector(`#selP option[value="${p}"]`), c = n => n ? ` · ${n} รายการ` : "";
    if (om && OT.m === m) om.textContent = `${m} ${MON[m - 1]} ${pad(y % 100)}${c((OT.sum[`${m}-1`] || 0) + (OT.sum[`${m}-2`] || 0))}`;
    if (op && OT.p === p) op.textContent = `งวด ${p} ( ${perLab(y, m, p)} )${c(r.n)}`; }
  catch (e) { OT.chg = Object.entries(OT.chg).reduce((a, [k, v]) => (a[k] = Object.assign(a[k] || {}, v), a), chg); OT.dirty = true; const s = $("#saveSt"); if (s) s.textContent = "บันทึกไม่สำเร็จ · " + e.message;
    if (e.status === 403) { OT.dirty = false; OT.chg = {}; toast(e.message); return boot(); } }
}
async function flush() { clearTimeout(schedule.t); await save(); return !OT.dirty; }
addEventListener("beforeunload", e => { if (OT.dirty) { save(); e.preventDefault(); } });

async function exportXl(daily) {
  if (!await flush()) { toast("ยังบันทึกไม่สำเร็จ · ลองอีกครั้ง"); return; }
  const ms = OT.rows.filter(r => r.e && !r.s); if (ms.length) toast(`มี ${ms.length} รายการยังไม่ใส่เวลาเข้า · ในไฟล์จะเว้นว่าง`);
  try { const r = await fetch(`/api/ot/export.xlsx?y=${OT.y}&m=${OT.m}&p=${OT.p}&daily=${daily}`); if (!r.ok) throw new Error((await r.json().catch(() => ({}))).detail || r.statusText);
    const b = await r.blob(), a = document.createElement("a"); a.href = URL.createObjectURL(b);
    a.download = `OT งวด ${OT.p} (${perLab(OT.y, OT.m, OT.p)})${daily ? " รายวัน" : ""}.xlsx`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
  catch (e) { toast("ส่งออกไม่สำเร็จ: " + e.message); }
}

/* ---------- ตั้งค่า: รายชื่อพนักงาน · ผู้อนุมัติ / ผู้สร้าง ---------- */
/* ข้อความที่คัดลอกมา → [{code, name}] · รหัส + ชื่อ คั่นด้วย Tab / เว้นวรรค / ขึ้นบรรทัดใหม่ ได้หมด · ข้ามหัวตาราง */
function parsePeople(txt) {
  const one = v => v.replace(/[\s\u00a0]+/g, " ").trim(), L = [];
  for (const m of String(txt).matchAll(/([A-Z]{2,4}\d{6,})(?!\d)([^]*?)(?=[A-Z]{2,4}\d{6,}|$)/gi)) L.push({ code: m[1].toUpperCase(), name: one(m[2].split(/[\t\r\n]/).find(x => one(x)) || "") });
  if (L.length) return L;
  return String(txt).split(/\r?\n/).map(one).filter(l => l && !/^em ?(code|name)\b/i.test(l))
    .map(l => { const m = /^(\d{4,})(?: (.+))?$/.exec(l); return m ? { code: m[1], name: m[2] || "" } : { code: "", name: l }; });
}
function openSettings() {
  const s = JSON.parse(JSON.stringify(OT.set)); s.people = (s.people || []).map(x => ({ ...x, was: keyOf(x), area0: x.area || "" }));  // was = รหัสเดิมก่อนแก้
  const gone = new Set(); let pin = "";
  const askPin = async who => {  // ลบพนักงาน: ใส่รหัสครั้งแรกครั้งเดียวต่อการเปิดหน้าต่างนี้
    if (pin) return true; const v = prompt(`ใส่รหัสเพื่อลบ ${who}`); if (v === null) return false;
    try { await api("/api/ot/delpin", { method: "POST", body: JSON.stringify({ pin: v }) }); pin = v; return true; } catch (e) { toast(e.message); return false; } };
  const box = $("#mbox"), md = $("#modal");
  const who = (k, l) => `<div class="wrow"><span>${l}</span><input data-w="${k}" data-f="code" value="${esc(s[k].code)}" placeholder="รหัส เช่น ITC…"><input data-w="${k}" data-f="name" value="${esc(s[k].name)}" placeholder="ชื่อ-สกุล"></div>`;
  const draw = () => {
    box.innerHTML = `<div class="mh"><b>รายชื่อ / ผู้อนุมัติ</b><button type="button" class="x" data-close>✕</button></div>
      <h3>พนักงาน ${s.people.length} คน (เรียงตามลำดับใน Excel)</h3>
      <div class="plist">${s.people.map((x, i) => `<div class="prow"><span class="n">${i + 1}</span><input data-pi="${i}" data-f="code" value="${esc(x.code)}" placeholder="emCode"><input data-pi="${i}" data-f="name" value="${esc(x.name)}" placeholder="emName">${OT.areas.length ? `<select data-pi="${i}" data-f="area" aria-label="พื้นที่ ${esc(x.name)}">${areaOpts(x.area, "พื้นที่ –")}</select>` : ""}
        <button type="button" data-up="${i}" ${i ? "" : "disabled"}>↑</button><button type="button" data-dn="${i}" ${i < s.people.length - 1 ? "" : "disabled"}>↓</button><button type="button" class="del" data-del="${i}">ลบ</button></div>`).join("") || `<p class="sub">ยังไม่มีรายชื่อ</p>`}</div>
      <div class="prow-add"><button type="button" class="ghost" id="pAdd">＋ เพิ่มพนักงาน</button><button type="button" class="ghost" id="pPaste">วางจาก Excel (รหัส ↹ ชื่อ)</button></div>
      <p class="pmsg" id="pMsg" hidden></p>
      <textarea id="pPasteTx" hidden rows="5" placeholder="กด Ctrl+V ที่นี่ (โทรศัพท์: แตะค้างแล้วเลือก วาง) · คัดลอก 2 คอลัมน์ emCode, emName มาก่อน · วางแล้วเพิ่มให้ทันที"></textarea>
      <h3>ผู้อนุมัติ / ผู้สร้าง (ใส่ในแถวแรกของ Excel)</h3>
      ${who("sup", "Supervisor")}${who("admin", "Admin")}${who("creator", "Creater")}
      <div class="mf"><button type="button" class="ghost" data-close>ยกเลิก</button><button type="button" class="pri" id="sSave">บันทึก</button></div>`;
  };
  const sync = () => { box.querySelectorAll("[data-pi]").forEach(e => s.people[+e.dataset.pi][e.dataset.f] = e.value.trim());
    box.querySelectorAll("[data-w]").forEach(e => s[e.dataset.w][e.dataset.f] = e.value.trim()); };
  const say = (t, ok) => { const e = $("#pMsg"); e.hidden = false; e.textContent = t; e.classList.toggle("ok", !!ok); };
  const addText = txt => { sync(); const add = parsePeople(txt); s.people = s.people.filter(x => x.code || x.name);
    const ks = new Set(s.people.map(keyOf)), n0 = s.people.length; add.forEach(x => { if (!ks.has(keyOf(x))) { ks.add(keyOf(x)); s.people.push(x); } });
    const n = s.people.length - n0; draw(); say(!add.length ? "ไม่พบรายชื่อในข้อความที่วาง" : `เพิ่ม ${n} รายชื่อแล้ว${add.length > n ? ` · มีอยู่แล้ว ${add.length - n}` : ""}${n ? " · กด บันทึก ด้านล่างเพื่อยืนยัน" : ""}`, n); };
  // วางในช่องไหนก็ได้: ช่องวาง หรือช่องรหัส/ชื่อ (หลายบรรทัด = เพิ่มเป็นรายชื่อ)
  box.onpaste = e => { const t = e.clipboardData ? e.clipboardData.getData("text") : ""; if (!t.trim() || (e.target.id !== "pPasteTx" && !/[\r\n]./.test(t.trim()) && !/\t/.test(t.trim()))) return; e.preventDefault(); addText(t); };
  draw(); md.hidden = false;
  box.onclick = async e => { const b = e.target.closest("button"); if (!b) return; const ds = b.dataset;
    if ("close" in ds) { md.hidden = true; return; }
    sync();
    if (b.id === "pAdd") { s.people.push({ code: "", name: "" }); draw(); box.querySelector(`[data-pi="${s.people.length - 1}"]`).focus(); }
    else if (b.id === "pPaste") { const t = $("#pPasteTx");
      if (t.hidden) {  // อ่านจากที่คัดลอกไว้ให้เลย (ถ้าเบราว์เซอร์อนุญาต) · ไม่ได้ → เปิดช่องให้กด Ctrl+V
        let c = ""; try { c = await navigator.clipboard.readText(); } catch (er) { /* http / ไม่อนุญาต */ }
        if (/[A-Z]{2,4}\d{6,}/i.test(c)) return addText(c);
        t.hidden = false; t.focus(); b.textContent = "เพิ่มจากที่วาง"; say("กด Ctrl+V ในช่องด้านล่าง แล้วรายชื่อจะเพิ่มให้ทันที"); return; }
      if (t.value.trim()) return addText(t.value);
      t.focus(); }
    else if (ds.up) { const i = +ds.up; [s.people[i - 1], s.people[i]] = [s.people[i], s.people[i - 1]]; draw(); }
    else if (ds.dn) { const i = +ds.dn; [s.people[i + 1], s.people[i]] = [s.people[i], s.people[i + 1]]; draw(); }
    else if (ds.del) { const x = s.people[+ds.del], had = pin;  // แถวที่เพิ่งเพิ่ม ยังไม่บันทึก = ลบได้เลย
      if (x.was) { if (!await askPin(x.name || x.code || x.was)) return; if (had && !confirm(`ลบ ${x.name || x.code || x.was} ออกจากรายชื่อ?`)) return; gone.add(x.was); }
      const l = box.querySelector(".plist"), t = l.scrollTop, i = s.people.indexOf(x); if (i < 0) return; s.people.splice(i, 1); draw(); box.querySelector(".plist").scrollTop = t; }
    else if (b.id === "sSave") {
      if ($("#pPasteTx").value.trim()) addText($("#pPasteTx").value);  // พิมพ์/วางค้างไว้แล้วกดบันทึกเลย
      const blank = s.people.filter(x => x.was && !x.code && !x.name);  // ลบข้อความจนว่าง = ลบคนนั้น → ต้องใส่รหัสเหมือนกัน
      if (blank.length && !await askPin(blank.map(x => x.was).join(", "))) return;
      blank.forEach(x => gone.add(x.was)); s.people = s.people.filter(x => x.code || x.name);
      const dup = s.people.find((x, i) => s.people.findIndex(y => keyOf(y) === keyOf(x)) !== i); if (dup) { toast(`รหัส ${keyOf(dup)} ซ้ำกันในรายชื่อ`); return; }
      const ren = {}, renk = {}; s.people.forEach(x => { if (x.was && x.was !== keyOf(x)) { ren[x.was] = x; renk[x.was] = keyOf(x); } });  // แก้รหัส → เวลาที่กรอกไว้ตามไปด้วย
      try { b.disabled = true; const r = await api("/api/ot/settings", { method: "PUT", body: JSON.stringify({ ...s, people: s.people.map(x => ({ code: x.code, name: x.name, ...((x.area || "") !== (x.area0 || "") ? { area: x.area } : {}) })), del: [...gone].filter(k => !s.people.some(x => keyOf(x) === k)), ren: renk, pin }) });
        OT.set = r.settings;
        OT.rows.forEach(r2 => { const n = ren[keyOf(r2)]; if (n) { mark({ d: r2.d, code: r2.code, name: r2.name, s: "", e: "", n: "" }); r2.code = n.code; r2.name = n.name; mark(r2); } });
        OT.rows.forEach(r2 => { const n = s.people.find(p => p.code && p.code === r2.code); if (n && n.name !== r2.name) { r2.name = n.name; mark(r2); } });
        md.hidden = true; toast("บันทึกแล้ว"); render(); }
      catch (er) { toast(er.message); } finally { b.disabled = false; } } };
}
$("#modal").addEventListener("click", e => { if (e.target.id === "modal") $("#modal").hidden = true; });
boot();
