/* ================= Present ปัญหาแต่ละ case: ตาราง + สไลด์ · Excel / PDF ================= */
const PR = { view: store.get("pc_prview", "table"), days: 7, start: "", end: "", deck: "all", reply: "all", q: "", rows: [], data: null, busy: false, pick: null, sig: "" };
const prRangeOf = () => { const end = PR.pend ? CFG.current_round : PR.end || CFG.current_round, start = PR.pend ? isoAdd(end, -399) : PR.start || isoAdd(end, -(PR.days - 1)); return {start, end}; };
async function prLoad(force){
  if(!CFG || PR.busy) return;
  const {start, end} = prRangeOf(), key = start + end + (PR.pend ? "p" : "");
  if(!force && PR.data && PR.key === key){ prDraw(); return; }
  PR.busy = true; if(!PR.data || PR.key !== key) $("#prBody").innerHTML = `<p class="muted-s">กำลังโหลด…</p>`;
  try{ const d = await api(`/api/problems?start=${start}&end=${end}${PR.pend ? "" : "&all=1"}`);
    // กระบวนการ Retort&Store ไม่นำมา Present ที่นี่ (Present ที่หน้า Retort Analysis › ผลตรวจ PC / GMP)
    const rp = d.rt_procs || ["Retort&Store"]; d.rt_n = d.items.filter(x => rp.includes(x.proc)).length; d.items = d.items.filter(x => !rp.includes(x.proc));
    PR.data = d; PR.key = key; PR.pick = null; PR.lim = 400; }
  catch(err){ $("#prBody").innerHTML = `<p class="muted-s">โหลดไม่สำเร็จ: ${esc(err.message)}</p>`; }
  finally{ PR.busy = false; }
  if(PR.data) prDraw();
}
const isNG = x => (x.status || "พบปัญหา") === "พบปัญหา";
function prState(x){ const d = x.pdr || {}; if(!isNG(x)) return "na"; return pdrEmpty(d) ? "wait" : pdrDue(d) === "over" ? "over" : "done"; }
// คอลัมน์ของตาราง (แบบ Excel): v = ค่าที่ใช้กรอง/เรียง · show = ค่าที่แสดง (ถ้าไม่ระบุใช้ v)
function prCols(){
  const xl = PDRF.map(f => f.label); ((PR.data && PR.data.items) || []).forEach(x => ((x.pdr || {}).extra || []).forEach(e => { if(e.k && !xl.includes(e.k)) xl.push(e.k); }));
  const P = x => x.pdr || {}, ex = (x, k) => (((P(x).extra || []).find(e => e.k === k)) || {}).v || "", who = n => n ? nmd(n) : "";
  const dt = v => /^\d{4}-\d{2}-\d{2}$/.test(v || "") ? thDate(v) : esc(v || "");
  return [
    {k: "round", l: "วันที่", v: x => x.round, show: x => `<b>${thDate(x.round)}</b>`},
    {k: "time", l: "เวลา", v: x => hm(x.at)},
    {k: "shift", l: "กะ", v: x => x.shift || ""},
    {k: "plant", l: "Plant", v: x => x.plant || ""},
    {k: "zone", l: "พื้นที่", v: x => x.zone || ""},
    {k: "deck", l: "ประเภท", v: x => x.deck === "gmp" ? "GMP" : x.deck === "retort" ? "Retort" : "Process Control"},
    {k: "proc", l: "กระบวนการ", v: x => x.proc || ""},
    {k: "item", l: "หัวข้อ Checklist", v: x => `${x.no ? x.no + ". " : ""}${x.name}`, long: 1},
    {k: "topic", l: "เรื่อง (หัวข้อเพิ่มเติม)", v: x => x.topic || "", long: 1},
    {k: "cust", l: "ลูกค้า", v: x => x.cust || ""},
    {k: "status", l: "ผลการตรวจ", v: x => x.status || "พบปัญหา", show: x => `<span class="pill ${isNG(x) ? "ng" : x.status === NO_ACT ? "na" : "ok"}">${esc(x.status || "พบปัญหา")}</span>`},
    {k: "note", l: "รายละเอียดที่พบ", v: x => x.note || "", long: 2},
    {k: "cause", l: "สาเหตุ (QC)", v: x => x.cause || "", long: 1},
    {k: "action", l: "การแก้ไข (QC)", v: x => x.action || "", long: 1},
    {k: "remark", l: "หมายเหตุ", v: x => x.remark || "", long: 1},
    {k: "qty", l: "จำนวน", v: x => x.qty == null ? "" : `${x.qty} ${x.qty_unit || ""}`.trim()},
    {k: "inspector", l: "ผู้ตรวจ", v: x => x.inspector || "", show: x => who(x.inspector)},
    {k: "notify_to", l: "ผู้รับแจ้ง", v: x => x.notify_to || "", show: x => who(x.notify_to)},
    {k: "supervisor", l: "PD Supervisor", v: x => x.supervisor || "", show: x => who(x.supervisor)},
    {k: "photos", l: "รูป", v: x => String(prImgs(x).length), photo: 1},  // รูปที่ QC แนบ → อยู่ต่อจากส่วนของ QC (ก่อนส่วนของ PD)
    {k: "pdst", l: "สถานะตอบกลับ PD", v: x => ({wait: "ยังไม่ตอบกลับ", done: "ตอบแล้ว", over: "เกินกำหนด", na: "-"})[prState(x)], pd: 1,
      show: (x, i) => prStateTag(x) + (ME && ME.dept === "PD" && isNG(x) ? `<button type="button" class="pr-rep" data-prrep="${i}">✎ ${pdrEmpty(P(x)) ? "ตอบกลับ" : "แก้ไข"}</button>` : "")},
    ...PDR_F.map(([k, l]) => ({k: "p_" + k, l, v: x => P(x)[k] || "", long: 1, pd: 1})),
    {k: "p_noti", l: "Noti No", v: x => P(x).noti_no || "", pd: 1},
    {k: "p_due", l: "Due date", v: x => P(x).due || "", pd: 1, show: x => P(x).due ? `<span class="prdue ${pdrDue(P(x))}">${thDate(P(x).due)}</span>` : ""},
    ...xl.map(l => ({k: "x_" + l, l, v: x => ex(x, l), long: 1, pd: 1, show: x => dt(ex(x, l))})),
    {k: "pd_by", l: "PD ผู้ตอบ", v: x => P(x).by || "", pd: 1, show: x => who(P(x).by)},
    {k: "pd_at", l: "ตอบเมื่อ", v: x => (P(x).at || "").slice(0, 16).replace("T", " "), pd: 1},
  ];
}
const PRV = (c, x) => String(c.v(x) ?? "");
function prBase(){
  const q = norm(PR.q);
  return (PR.data ? PR.data.items : []).filter(x => (PR.deck === "all" || x.deck === PR.deck)
    && (PR.reply === "all" || (PR.reply === "done" ? ["done", "over"].includes(prState(x)) : prState(x) === PR.reply))
    && (!q || norm([x.no, x.name, x.zone, x.plant, x.shift, x.topic, x.note, x.inspector, x.notify_to, x.supervisor, x.cause, x.action, x.remark, ...Object.values(x.pdr || {}).map(v => typeof v === "string" ? v : ""), ...((x.pdr || {}).extra || []).map(e => e.v)].join(" ")).includes(q)));
}
function prFilter(skip){
  const C = prCols(), cf = PR.cf || {};
  let L = prBase().filter(x => Object.entries(cf).every(([k, set]) => { if(k === skip || !set) return true; const c = C.find(y => y.k === k); return !c || set.has(PRV(c, x)); }));
  const cs = PR.cs, c = cs && C.find(y => y.k === cs.k);
  if(c) L.sort((a, b) => { if(c.k === "round") return (a.round + a.at).localeCompare(b.round + b.at) * cs.dir;
    const va = PRV(c, a), vb = PRV(c, b); if(!va !== !vb) return va ? -1 : 1;  // ช่องว่าง (ยังไม่ระบุ) ไว้ท้ายเสมอ
    return va.localeCompare(vb, "th", {numeric: true}) * cs.dir || (b.round + b.at).localeCompare(a.round + a.at); });
  else L.sort((a, b) => (isNG(b) - isNG(a)) || (b.round + b.at).localeCompare(a.round + a.at));  // เปิดมา: ปัญหาขึ้นก่อน แล้วใหม่ → เก่า
  return L;
}
const prImgs = x => (x.media || []).filter(m => m.kind === "image");
const prTitle = x => (x.topic ? x.topic : `${x.no ? x.no + ". " : ""}${x.name}`);
const prDate = x => `${thDate(x.round)} ${hm(x.at)} น.`;
function prStateTag(x){ const st = prState(x), d = x.pdr || {}; if(st === "na") return `<span class="prst na">–</span>`;
  return st === "wait" ? `<span class="prst w">ยังไม่ตอบกลับ</span>` : `<span class="prst ${st === "over" ? "over" : "ok"}">PD ตอบแล้ว${st === "over" ? " · เกินกำหนด" : ""}</span>`
    + (d.noti_no ? `<small class="prno">Noti ${esc(d.noti_no)}</small>` : "") + (d.due ? `<small class="prdue ${pdrDue(d)}">Due ${thDate(d.due)}</small>` : ""); }
function prDraw(){
  document.querySelectorAll("#prView button").forEach(b => b.classList.toggle("on", b.dataset.v === PR.view));
  document.querySelectorAll("#prRange button").forEach(b => b.classList.toggle("on", !PR.start && +b.dataset.d === PR.days));
  document.querySelectorAll("#prDeck button").forEach(b => b.classList.toggle("on", b.dataset.k === PR.deck));
  document.querySelectorAll("#prReply button").forEach(b => b.classList.toggle("on", b.dataset.k === PR.reply));
  const {start, end} = prRangeOf(); $("#prStart").value = start; $("#prEnd").value = end; $("#prStart").max = $("#prEnd").max = CFG.current_round;
  { const sups = [...new Set(prBase().map(x => x.supervisor || ""))].sort((a, b) => a.localeCompare(b, "th")), cur = PR.cf && PR.cf.supervisor && PR.cf.supervisor.size === 1 ? [...PR.cf.supervisor][0] : null;
    $("#prSup").innerHTML = `<option value="">ทั้งหมด (${sups.length} คน)</option>` + sups.map(v => `<option value="${esc(v)}" ${cur === v ? "selected" : ""}>${v ? esc(v) : "(ยังไม่ระบุ)"}</option>`).join("");
    if(cur === null) $("#prSup").value = ""; $("#prSort").value = PR.cs ? `${PR.cs.k}|${PR.cs.dir}` : ""; if($("#prSort").selectedIndex < 0) $("#prSort").value = "";
    $("#prPend").classList.toggle("on", !!PR.pend); }
  { const nw = prBase().filter(x => prState(x) === "wait").length; $("#prPend").innerHTML = PR.pend ? `⏳ ค้าง PD ตอบ · ทั้งหมด <b>${nw}</b> เรื่อง <span>· แตะเพื่อกลับ</span>` : "⏳ ค้าง PD ตอบ · ทั้งหมด"; }
  const L = PR.rows = prFilter(), ng = L.filter(isNG), n = ng.length, done = ng.filter(x => prState(x) !== "wait").length, over = ng.filter(x => prState(x) === "over").length;
  const nOk = L.filter(x => x.status === "ปกติ").length, nNa = L.length - n - nOk;
  $("#prSum").innerHTML = (PR.pend ? `<span class="bad"><b>⏳ ปัญหาที่ PD ยังไม่ตอบกลับ ทุกวันที่</b> (ย้อนหลังถึง ${thDate(start)})</span>` : `<span>ช่วง <b style="color:var(--navy)">${start === end ? thDate(start) : `${thDate(start)} – ${thDate(end)}`}</b></span>`) + `<span>ทั้งหมด <b style="color:var(--navy)">${L.length}</b> รายการ</span>`
    + `<span class="bad">พบปัญหา <b>${n}</b></span><span class="ok">ปกติ <b>${nOk}</b></span>${nNa ? `<span>ไม่มีกิจกรรม <b>${nNa}</b></span>` : ""}`
    + `<span class="ok">PD ตอบกลับแล้ว <b>${done}</b></span><span>ยังไม่ตอบกลับ <b>${n - done}</b></span>${over ? `<span class="bad">เกินกำหนด <b>${over}</b></span>` : ""}`
    + `<span title="Present ที่หน้า Retort Analysis › ผลตรวจ PC / GMP">ไม่รวม ${esc((PR.data.rt_procs || ["Retort&Store"]).join(", "))}${PR.data.rt_n ? ` <b>${PR.data.rt_n}</b> รายการ` : ""} · ดูที่ Retort Analysis</span>`;
  if(!L.length){ $("#prBody").innerHTML = `<div class="pr-empty">ไม่พบรายการในช่วง/ตัวกรองที่เลือก</div>`; prFit(); return; }
  if(PR.view === "slide") return prDrawPick(L);
  if(prCardMode()) return prDrawCards(L);
  const C = prColsView(), cf = PR.cf || {}, CA = prCols(), lim = PR.lim || 400, LV = L.slice(0, lim);
  const cls = c => [c.pd ? "pdc" : "qcc", c.fz ? "fz" : ""].join(" ");
  $("#prBody").innerHTML = `${Object.keys(cf).length || PR.cs ? `<div class="pr-act">ตัวกรองคอลัมน์: ${Object.keys(cf).map(k => `<span>${esc((CA.find(c => c.k === k) || {}).l || k)} (${cf[k].size})</span>`).join("")}${PR.cs ? `<span>เรียง: ${esc((CA.find(c => c.k === PR.cs.k) || {}).l || "")} ${PR.cs.dir > 0 ? "↑" : "↓"}</span>` : ""}<button type="button" class="linkb" data-prclr="1">ล้างทั้งหมด</button></div>` : ""}
    <div class="pr-tw"><table class="pr-t xl"><thead><tr><th class="eye fz" title="ดูแบบขยายเต็มจอ">👁</th>${C.map(c => `<th data-prcol="${esc(c.k)}" class="${c.pd ? "pdh" : "qch"} ${c.fz ? "fz" : ""} ${cf[c.k] ? "flt" : ""} ${PR.cs && PR.cs.k === c.k ? "srt" : ""}"><span>${c.fz ? "📌 " : ""}${esc(c.l)}</span><i class="fi">${PR.cs && PR.cs.k === c.k ? (PR.cs.dir > 0 ? "▲" : "▼") : cf[c.k] ? "⧩" : "▾"}</i></th>`).join("")}</tr></thead><tbody>`
    + LV.map((x, i) => `<tr class="${isNG(x) ? "ng" : "okr"}"><td class="eye fz"><button type="button" class="pr-eye" data-pri="${i}" title="ดูแบบขยายเต็มจอ" aria-label="ดูแบบขยายเต็มจอ"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12Z"/><circle cx="12" cy="12" r="3"/></svg></button></td>`
      + C.map(c => { if(c.photo){ const im = prImgs(x); return `<td class="ph ${cls(c)}">${im.length ? `<div class="thumbs prth">${im.map(m => `<div><img src="${m.thumb}" data-full="${m.url}" loading="lazy" alt=""></div>`).join("")}</div>${im.length > 3 ? `<span class="prmore">+${im.length - 3}</span>` : ""}` : `<span class="muted-s">–</span>`}</td>`; }
        const v = PRV(c, x); return `<td class="${c.long ? "lg" + c.long : ""} ${cls(c)}">${c.show ? c.show(x, i) : v ? `<div class="cv">${esc(v)}</div>` : ""}</td>`; }).join("") + `</tr>`).join("")
    + `</tbody></table>${L.length > lim ? `<div class="pr-more"><button type="button" class="btn ghost sm" data-prmore="1">แสดงเพิ่มอีก ${Math.min(400, L.length - lim)} รายการ (แสดง ${lim} จาก ${L.length})</button></div>` : ""}</div>`;
  requestAnimationFrame(() => { prFreeze(); prFit(); });
}
/* ----- ตั้งค่าคอลัมน์: ซ่อน / ตรึง (freeze) / ลำดับ · จำไว้ในเครื่อง ----- */
const PRCC = (() => { try{ return JSON.parse(localStorage.getItem("pc_prcols") || "null") || {}; }catch{ return {}; } })();
// ลำดับคอลัมน์ที่เคยจัดเก็บไว้: ย้ายคอลัมน์ "รูป" มาอยู่ต่อจาก Supervisor (ส่วนของ QC) ครั้งเดียว
if(Array.isArray(PRCC.order) && !PRCC.ph2){ const o = PRCC.order.filter(k => k !== "photos"), i = o.indexOf("supervisor");
  if(i >= 0){ o.splice(i + 1, 0, "photos"); PRCC.order = o; } PRCC.ph2 = 1; try{ localStorage.setItem("pc_prcols", JSON.stringify(PRCC)); }catch(e){} }
const prCcSave = () => { try{ localStorage.setItem("pc_prcols", JSON.stringify(PRCC)); }catch{} };
function prColsView(){
  const C = prCols(), ord = PRCC.order || [], hide = new Set(PRCC.hide || []), fz = new Set(PRCC.freeze || []);
  const pos = k => { const i = ord.indexOf(k); return i < 0 ? 1e4 + C.findIndex(c => c.k === k) : i; };
  const V = C.filter(c => !hide.has(c.k)).sort((a, b) => pos(a.k) - pos(b.k)).map(c => ({...c, fz: fz.has(c.k)}));
  return [...V.filter(c => c.fz), ...V.filter(c => !c.fz)];  // คอลัมน์ที่ตรึงอยู่ซ้ายสุดเสมอ
}
function prFreeze(){  // ตั้งตำแหน่ง left ของคอลัมน์ที่ตรึง ตามความกว้างจริง
  const t = $("#prBody .pr-t"); if(!t) return; const ths = [...t.querySelectorAll("thead th")]; let left = 0; const lefts = [];
  ths.forEach((th, i) => { if(th.classList.contains("fz")){ lefts[i] = left; left += th.offsetWidth; } });
  t.querySelectorAll("tr").forEach(tr => [...tr.children].forEach((td, i) => { if(lefts[i] != null){ td.style.left = lefts[i] + "px"; td.classList.toggle("fzl", lefts[i] + (ths[i] ? ths[i].offsetWidth : 0) === left); } }));
}
function prColPanel(){
  const C = prCols(), ord = PRCC.order || [], hide = new Set(PRCC.hide || []), fz = new Set(PRCC.freeze || []);
  const pos = k => { const i = ord.indexOf(k); return i < 0 ? 1e4 + C.findIndex(c => c.k === k) : i; };
  const L = [...C].sort((a, b) => pos(a.k) - pos(b.k));
  $("#prCols").innerHTML = `<div class="pcf"><div class="pcf-h"><b>☰ จัดการคอลัมน์</b><button type="button" class="pcf-x" data-pcc="x" aria-label="ปิด">✕</button></div>
    <p class="pcf-s">ติ๊ก = แสดง · 📌 = ตรึงไว้ซ้าย (เลื่อนตารางแล้วยังเห็น) · ▲▼ = ลำดับคอลัมน์ · จำไว้ในเครื่องนี้</p>
    <div class="pcc-l">${L.map((c, i) => `<div class="pcc-r ${c.pd ? "pd" : "qc"}"><label><input type="checkbox" data-pccs="${esc(c.k)}" ${hide.has(c.k) ? "" : "checked"}><span>${esc(c.l)}</span><small>${c.pd ? "PD" : "QC"}</small></label>
      <button type="button" class="pin ${fz.has(c.k) ? "on" : ""}" data-pccf="${esc(c.k)}" title="ตรึงคอลัมน์">📌</button><button type="button" data-pccm="${i}|-1" ${i ? "" : "disabled"} aria-label="เลื่อนขึ้น">▲</button><button type="button" data-pccm="${i}|1" ${i < L.length - 1 ? "" : "disabled"} aria-label="เลื่อนลง">▼</button></div>`).join("")}</div>
    <div class="pcf-f"><button type="button" class="btn ghost" data-pcc="reset">คืนค่าเริ่มต้น</button><button type="button" class="btn pcf-go" data-pcc="x">เสร็จ</button></div></div>`;
  PRCC._list = L.map(c => c.k);
}
$("#prCols").addEventListener("click", e => {
  if(e.target.id === "prCols"){ $("#prCols").hidden = true; return; }
  const b = e.target.closest("button"); if(!b) return; const d = b.dataset;
  if(d.pcc === "x"){ $("#prCols").hidden = true; return; }
  if(d.pcc === "reset"){ for(const k of ["order", "hide", "freeze"]) delete PRCC[k]; prCcSave(); prColPanel(); prDraw(); return; }
  if(d.pccf){ const f = new Set(PRCC.freeze || []); f.has(d.pccf) ? f.delete(d.pccf) : f.add(d.pccf); PRCC.freeze = [...f]; }
  if(d.pccm){ const [i, dd] = d.pccm.split("|").map(Number), L = [...PRCC._list]; [L[i], L[i + dd]] = [L[i + dd], L[i]]; PRCC.order = L; }
  prCcSave(); prColPanel(); prDraw();
});
$("#prCols").addEventListener("change", e => { const k = e.target.dataset.pccs; if(!k) return; const h = new Set(PRCC.hide || []); e.target.checked ? h.delete(k) : h.add(k); PRCC.hide = [...h]; prCcSave(); prDraw(); });
// โหมดสไลด์: เลือกวันที่ที่จะนำเสนอ (แตะเพื่อเลือก/ไม่เลือก) แล้วเริ่ม Present
function prDrawPick(L0){
  const L = L0.filter(isNG);
  document.documentElement.classList.remove("prlock");
  const days = [...new Set(L.map(x => x.round))].sort().reverse();
  if(!PR.pick) PR.pick = new Set(days);
  const sel = L.filter(x => PR.pick.has(x.round));
  $("#prBody").innerHTML = `<div class="pr-pick"><div class="pr-ph"><b>เลือกวันที่จะ Present</b><span>แตะวันที่เพื่อเลือก/ไม่เลือก</span>
      <button type="button" class="btn ghost sm" data-prall="1">เลือกทั้งหมด</button><button type="button" class="btn ghost sm" data-prall="0">ไม่เลือก</button></div>
    <div class="pr-days">${days.map(d => { const k = L.filter(x => x.round === d).length; return `<button type="button" data-prday="${d}" class="${PR.pick.has(d) ? "on" : ""}"><b>${thDate(d)}</b><span>${k} เรื่อง</span></button>`; }).join("")}</div>
    <button type="button" class="btn pr-go" id="prGo" ${sel.length ? "" : "disabled"}>▶ เริ่ม Present (${sel.length} เรื่อง)</button>
    <p class="muted-s">ระหว่าง Present ใช้ปุ่ม ‹ › หรือลูกศรบนคีย์บอร์ดเพื่อเปลี่ยนสไลด์ · กด F เพื่อเต็มจอ · Esc เพื่อปิด</p></div>`;
}
// ลำดับสไลด์: GMP ก่อน → Process Control → Retort · ในแต่ละหมวดเรียงตามกระบวนการ (ไม่ระบุกระบวนการต่อท้าย) · หัวข้อเพิ่มเติมไว้หลังสุดของหมวด
function prSlideSort(L){
  const tags = CFG.process_tags || [], order = PROC_ORDER.filter(t => tags.includes(t)).concat(tags.filter(t => !PROC_ORDER.includes(t)));
  const dk = x => ({gmp: 0, pc: 1, retort: 2})[x.deck] ?? 3, isX = x => x.extra || (!!x.topic && !x.no);
  const pr = x => isX(x) ? 2e3 : x.proc && order.includes(x.proc) ? order.indexOf(x.proc) : x.proc ? 900 : 1e3;
  const no = x => parseFloat(x.no) || 0;
  return [...L].sort((a, b) => dk(a) - dk(b) || pr(a) - pr(b) || String(a.proc || "").localeCompare(String(b.proc || ""), "th") || no(a) - no(b) || (a.round + a.at).localeCompare(b.round + b.at));
}
const prSel = () => PR.view === "slide" && PR.pick ? prSlideSort(PR.rows.filter(x => isNG(x) && PR.pick.has(x.round))) : PR.rows;
/* ----- เต็มจอ: แบบดูรายแถว (case) และแบบสไลด์ (มีหน้าปก) ----- */
const PF = { list: [], i: 0, cover: false, ph: 0 };
function prOpen(list, i, cover){ PF.list = list; PF.cover = !!cover; PF.i = cover ? -1 : i; PF.ph = 0; $("#prFull").hidden = false; document.body.style.overflow = "hidden"; prFullDraw(); }
function prClose(){ $("#prFull").hidden = true; $("#prFull").innerHTML = ""; if(!document.querySelector(".sheet-bg.on")) document.body.style.overflow = ""; if(document.fullscreenElement) document.exitFullscreen().catch(() => {}); }
// ประวัติการแก้ไขผลตรวจของ QC: แก้เมื่อไร โดยใคร แก้ช่องไหน จากอะไรเป็นอะไร
function editSummary(s){
  let L = s.edits; if(!L && s.edit_log){ try{ L = JSON.parse(s.edit_log).reverse(); }catch(e){ L = []; } }
  const e = (L || [])[0]; if(!e) return `แก้ไขล่าสุด ${hm(s.edited_at)} น. (ไม่มีบันทึกว่าแก้ช่องไหน)`;
  return `แก้ไขล่าสุด ${hm(e.at)} น.${e.by ? " โดย " + e.by : ""} · แก้: ${e.ch.map(c => c.f).join(", ")}`;
}
function prEditsHtml(x){
  const L = x.edits || [], v = t => t ? esc(t) : `<i class="na">ว่าง</i>`;
  const one = e => `<div class="pe-r"><div class="pe-h"><b>${thDate(e.at.slice(0, 10))} ${hm(e.at)} น.</b>${e.by ? ` · โดย ${nmd(e.by)}` : ""}</div>
    <ul>${e.ch.map(c => `<li><b>${esc(c.f)}</b>${c.f === "รูป/วิดีโอ" ? ` ${esc(c.b)}` : `: ${v(c.a)} <span class="pe-ar">→</span> ${v(c.b)}`}</li>`).join("")}</ul></div>`;
  return `<details class="pc-sec pe" ${L.length ? "" : ""}><summary><b>QC แก้ไขผลตรวจล่าสุด</b> <span>${thDate(x.edited_at.slice(0, 10))} ${hm(x.edited_at)} น.${L[0] && L[0].by ? " · โดย " + esc(L[0].by) : ""}${L[0] ? ` · แก้ ${esc(L[0].ch.map(c => c.f).join(", "))}` : ""}</span></summary>
    ${L.length ? L.map(one).join("") : `<p class="muted-s">ไม่มีบันทึกว่าแก้ช่องไหน (แก้ไขก่อนระบบเริ่มเก็บประวัติการแก้ไข)</p>`}
    <small class="muted-s">ประวัติการแก้ไขผลตรวจโดย QC หลังส่งครั้งแรก (ไม่รวมการตอบกลับของ PD)</small></details>`;
}
function prCaseBody(x, big){
  const im = prImgs(x), d = x.pdr || {}, na = `<span class="na">–</span>`;
  const b9 = im.slice(0, 9), rest = im.slice(9), n = b9.length, cols = n <= 1 ? 1 : n <= 4 ? 2 : 3, rows = Math.ceil(n / cols) || 1;
  const kv = (l, v, raw) => `<div class="pc-kv"><span>${l}</span><b>${raw ? (v || na) : v ? esc(v) : na}</b></div>`;
  const pgs = (x.pages || []).filter(p => (p.note || "").trim() || (p.media || []).length);
  return `<div class="pc-main">
    <div class="pc-ph">${n ? `<div class="pc-grid9 ${rest.length ? "has-rest" : ""}" style="--c:${cols};--r:${rows}">${b9.map((m, k) => `<button type="button" class="pc-g" data-pcbig="${k}" title="กดเพื่อขยาย"><img src="${m.url}" alt="" loading="lazy"><span>${k + 1}</span></button>`).join("")}</div>` : `<div class="pc-noph">ไม่มีรูป</div>`}
      ${rest.length ? `<div class="pc-strip"><small>อีก ${rest.length} รูป</small>${rest.map((m, k) => `<img src="${m.thumb}" data-pcbig="${k + 9}" alt="" title="กดเพื่อขยาย">`).join("")}</div>` : ""}
      ${im.length ? `<small class="pc-hint">${im.length} รูป · กดที่รูปเพื่อขยายเต็มจอ</small>` : ""}</div>
    <div class="pc-info">
      <div class="pc-ckh"><span>หัวข้อ Checklist</span><b>${esc(`${x.no ? x.no + ". " : ""}${x.name}`)}</b>${x.topic ? `<em>เรื่อง: ${esc(x.topic)}</em>` : ""}</div>
      <div class="pc-grid">
        ${kv("วันที่ / เวลาที่ QC ส่งผลตรวจ", `${thDate((x.at || x.round).slice(0, 10))} ${hm(x.at)} น.` + ((x.at || "").slice(0, 10) !== x.round ? ` <small class="pc-rd">(นับเป็นรอบ ${thDate(x.round)}${x.late ? " · ส่งย้อนหลัง" : ""})</small>` : ""), 1)}${kv("กะ", x.shift)}${kv("Plant", x.plant)}${kv("พื้นที่", x.zone)}
        ${kv("ประเภท", x.deck === "gmp" ? "GMP" : x.deck === "retort" ? "Retort" : "Process Control")}${kv("กระบวนการ", x.proc)}
        ${kv("ลูกค้า", x.cust)}
        ${kv("ผลการตรวจ", `<span class="pill ng">${esc(x.status || "พบปัญหา")}</span>`, 1)}${x.qty != null ? kv("จำนวน", `${x.qty} ${x.qty_unit || ""}`) : ""}
        ${kv("ผู้ตรวจ", nmd(x.inspector), 1)}${kv("ผู้รับแจ้ง", x.notify_to ? nmd(x.notify_to) : "", 1)}${kv("PD Supervisor", x.supervisor ? nmd(x.supervisor) : "", 1)}
${x.late ? kv("หมายเหตุการส่ง", "ส่งย้อนหลัง") : ""}
      </div>
      ${x.edited_at ? prEditsHtml(x) : ""}
      <div class="pc-sec"><b>รายละเอียดที่พบ</b>${pgs.length > 1 ? pgs.map((p, i) => `<p><i>สไลด์ ${i + 1}${(p.media || []).length ? ` · ${p.media.length} รูป` : ""}:</i> ${esc(p.note || "-")}</p>`).join("") : `<p>${esc(x.note || "-")}</p>`}</div>
      <div class="pc-sec qc"><b>QC</b><p><i>สาเหตุ:</i> ${x.cause ? esc(x.cause) : na}</p><p><i>การแก้ไข:</i> ${x.action ? esc(x.action) : na}</p>${x.remark ? `<p><i>หมายเหตุ:</i> ${esc(x.remark)}</p>` : ""}</div>
      <div class="pc-sec pd"><b>การตอบกลับของ PD ${prStateTag(x)}${ME && ME.dept === "PD" ? `<button type="button" class="pc-rep" data-pf="reply">✎ ${pdrEmpty(d) ? "ตอบกลับ" : "แก้ไขคำตอบ"}</button>` : ""}</b>${pdrEmpty(d) ? `<p class="muted-s">ยังไม่มีการตอบกลับ</p>` : pdrReadHtml(d, !big)}</div>
    </div></div>`;
}
function prFullDraw(){
  const L = PF.list, cov = PF.i < 0, x = cov ? null : L[PF.i], n = L.length;
  const {start, end} = prRangeOf(), days = [...new Set(L.map(y => y.round))].sort();
  const head = `<div class="pf-bar"><span class="pf-n">${cov ? "หน้าปก" : `${PF.i + 1} / ${n}`}</span>${!cov && PF.cover ? `<span class="pf-g">${x.deck === "gmp" ? "GMP" : x.deck === "retort" ? "Retort" : "Process Control"} · ${esc(x.extra || (x.topic && !x.no) ? "หัวข้อเพิ่มเติม" : x.proc || "ไม่ระบุกระบวนการ")}</span>` : ""}<b class="pf-t">${cov ? "Present ปัญหา" : esc(prTitle(x))}</b>
    <button type="button" data-pf="pdf" title="ส่งออก PDF">⬇ PDF</button><button type="button" data-pf="xlsx" title="ส่งออก Excel">⬇ Excel</button>
    <button type="button" data-pf="fs" title="เต็มจอ (F)">⛶</button><button type="button" data-pf="x" class="x" title="ปิด (Esc)">✕</button></div>`;
  const body = cov ? `<div class="pf-cover"><small>PROCESS CONTROL &amp; GMP</small><h1>สรุปปัญหาที่พบ</h1>
      <p>${days.length === 1 ? thDate(days[0]) : `${thDate(days[0] || start)} – ${thDate(days[days.length - 1] || end)}`}</p>
      <div class="pf-k"><div><b>${n}</b><span>เรื่องที่พบปัญหา</span></div><div><b>${L.filter(y => prState(y) !== "wait").length}</b><span>PD ตอบกลับแล้ว</span></div><div><b>${new Set(L.map(y => y.zone)).size}</b><span>พื้นที่</span></div></div>
      <ol class="pf-idx">${L.slice(0, 14).map((y, k) => `<li data-pfgo="${k}"><b>${esc(prTitle(y))}</b><span>${y.deck === "gmp" ? "GMP" : y.deck === "retort" ? "Retort" : "Process Control"} · ${esc(y.extra || (y.topic && !y.no) ? "หัวข้อเพิ่มเติม" : y.proc || "ไม่ระบุกระบวนการ")} · ${esc(y.zone)} · ${thDate(y.round)}</span></li>`).join("")}${n > 14 ? `<li class="more">และอีก ${n - 14} เรื่อง</li>` : ""}</ol></div>`
    : prCaseBody(x, true);
  $("#prFull").innerHTML = `<div class="pf ${PF.cover ? "slide" : "case"}">${head}<div class="pf-body">${body}</div>
    <button type="button" class="pf-nav l" data-pf="prev" ${PF.i <= (PF.cover ? -1 : 0) ? "disabled" : ""} aria-label="ก่อนหน้า">‹</button>
    <button type="button" class="pf-nav r" data-pf="next" ${PF.i >= n - 1 ? "disabled" : ""} aria-label="ถัดไป">›</button>
    <div class="pf-dots">${PF.cover ? `<i class="${cov ? "on" : ""}"></i>` : ""}${L.length <= 40 ? L.map((_, k) => `<i class="${k === PF.i ? "on" : ""}"></i>`).join("") : ""}</div></div>`;
}
async function prReply(x){
  await openSheet(x.area_id, x.round);
  const s = prevSubs[x.sid]; if(!s) return;
  PDR_UI[x.sid] = {open: true, draft: JSON.parse(JSON.stringify({extra: [], ...(s.pdr || {})}))}; pdrRedraw(x.sid);
  setTimeout(() => { const el = document.querySelector(`[data-pdr="${x.sid}"]`); if(el){ el.scrollIntoView({behavior: "smooth", block: "start"}); const t = el.querySelector("textarea"); if(t) t.focus({preventScroll: true}); } }, 250);
}
function prStep(d){ const lo = PF.cover ? -1 : 0, j = Math.max(lo, Math.min(PF.list.length - 1, PF.i + d)); if(j !== PF.i){ PF.i = j; PF.ph = 0; prFullDraw(); } }
$("#prFull").addEventListener("click", e => {
  const b = e.target.closest("[data-pf],[data-pfgo],[data-pcph],[data-pcbig]"); if(!b) return; const k = b.dataset.pf;
  if(b.dataset.pfgo != null){ PF.i = +b.dataset.pfgo; PF.ph = 0; prFullDraw(); return; }
  if(b.dataset.pcph != null){ PF.ph = +b.dataset.pcph; prFullDraw(); return; }
  if(b.dataset.pcbig != null){ const im = prImgs(PF.list[PF.i]); LB.list = im.map(m => ({src: m.url, video: ""})); $("#lb").classList.add("on"); lbShow(+b.dataset.pcbig || 0); return; }
  if(k === "reply"){ const x = PF.list[PF.i]; prClose(); prReply(x); return; }
  if(k === "x") prClose(); else if(k === "prev") prStep(-1); else if(k === "next") prStep(1);
  else if(k === "fs"){ const el = $("#prFull"); document.fullscreenElement ? document.exitFullscreen().catch(() => {}) : (el.requestFullscreen ? el.requestFullscreen().catch(() => {}) : 0); }
  else if(k === "pdf") prPdf(PF.cover ? PF.list : [PF.list[PF.i]], PF.cover ? "slide" : "case");
  else if(k === "xlsx") prXlsx();
});
addEventListener("keydown", e => {
  if($("#prFull").hidden || $("#lb").classList.contains("on") || /INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName || "")) return;
  if(e.key === "ArrowRight" || e.key === "PageDown" || e.key === " "){ e.preventDefault(); prStep(1); }
  else if(e.key === "ArrowLeft" || e.key === "PageUp"){ e.preventDefault(); prStep(-1); }
  else if(e.key === "Escape"){ if(!document.fullscreenElement) prClose(); }
  else if(e.key === "f" || e.key === "F"){ const el = $("#prFull"); document.fullscreenElement ? document.exitFullscreen().catch(() => {}) : (el.requestFullscreen && el.requestFullscreen().catch(() => {})); }
});
{ let sx = 0; $("#prFull").addEventListener("touchstart", e => { sx = e.touches[0].clientX; }, {passive: true});
  $("#prFull").addEventListener("touchend", e => { const dx = e.changedTouches[0].clientX - sx; if(Math.abs(dx) > 60 && !e.target.closest(".pc-strip")) prStep(dx < 0 ? 1 : -1); }, {passive: true}); }
/* ----- ส่งออก ----- */
async function prXlsx(){ const {start, end} = prRangeOf(), L = PR.view === "slide" ? prSel() : PR.rows;
  if(!L.length){ toast("ไม่มีรายการให้ส่งออก", true); return; } toast("กำลังสร้างไฟล์ Excel…");
  try{ const r = await fetch("/api/present/export.xlsx", {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({start, end, sids: L.map(x => x.sid)})});
    if(!r.ok) throw new Error("HTTP " + r.status); const bl = await r.blob(), u = URL.createObjectURL(bl);
    const a = document.createElement("a"); a.href = u; a.download = `present_${start}_${end}.xlsx`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000); }
  catch(err){ toast("ส่งออกไม่สำเร็จ: " + err.message, true); } }
function prPdf(list, mode){
  if(!list.length){ toast("ไม่มีรายการให้ส่งออก", true); return; }
  const {start, end} = prRangeOf(), rng = start === end ? thDate(start) : `${thDate(start)} – ${thDate(end)}`;
  const pdrTxt = d => pdrEmpty(d) ? `<i style="color:#64748b">ยังไม่มีการตอบกลับ</i>` : [...PDR_F.map(([k, l]) => d[k] ? `<div><b>${l}:</b> ${esc(d[k])}</div>` : ""), ...(d.extra || []).map(e => `<div><b>${esc(e.k)}:</b> ${esc(e.v)}</div>`),
    d.noti_no ? `<div><b>Noti No:</b> ${esc(d.noti_no)}</div>` : "", d.due ? `<div><b>Due date:</b> ${thDate(d.due)}</div>` : "", d.by ? `<div style="color:#64748b">ตอบโดย ${esc(d.by)}</div>` : ""].join("");
  const css = `@page{size:A4 landscape;margin:10mm}body{font-family:"IBM Plex Sans Thai",Sarabun,"Leelawadee UI",Tahoma,sans-serif;color:#1e293b;margin:0;font-size:11.5px}h1{font-size:18px;color:#1e40af;margin:0 0 2px}.s{color:#64748b;margin-bottom:8px}
    table{width:100%;border-collapse:collapse}th{background:#1d4ed8;color:#fff;padding:5px;font-size:11px;-webkit-print-color-adjust:exact;print-color-adjust:exact}td{border:1px solid #cbd5e1;padding:5px;vertical-align:top}tr{break-inside:avoid}
    td img{width:70px;height:70px;object-fit:cover;border-radius:4px;margin:0 3px 3px 0}.pg{page-break-after:always;break-after:page;display:grid;grid-template-columns:52% 1fr;gap:12px;height:180mm}
    .pg:last-child{page-break-after:auto}.pg .ph{display:grid;grid-template-columns:1fr 1fr;gap:6px;align-content:start}.pg .ph img{width:100%;height:84mm;object-fit:cover;border-radius:6px}.pg .ph img:only-child{grid-column:1/-1;height:170mm;object-fit:contain;background:#f1f5f9}
    .hd{grid-column:1/-1;border-bottom:3px solid #f97316;padding-bottom:4px;-webkit-print-color-adjust:exact;print-color-adjust:exact}.hd b{font-size:17px;color:#1e40af}.hd span{color:#64748b;margin-left:8px}
    .bx{border:1px solid #bfdbfe;background:#eff6ff;border-radius:6px;padding:6px 8px;margin-bottom:6px;-webkit-print-color-adjust:exact;print-color-adjust:exact}.bx>b{color:#1e40af;display:block;margin-bottom:2px}.qc{background:#fff7ed;border-color:#fdba74}`;
  const rows = mode === "table" ? `<h1>Present ปัญหาแต่ละ case</h1><div class="s">${rng} · ${list.length} เรื่อง</div><table><thead><tr><th>วันที่</th><th>กะ</th><th>Plant / พื้นที่</th><th>หัวข้อ / รายละเอียด</th><th>ผู้ตรวจ</th><th>ผู้รับแจ้ง</th><th>Supervisor</th><th>ตอบกลับของ PD</th><th>รูป</th></tr></thead><tbody>`
      + list.map(x => `<tr><td>${thDate(x.round)}<br>${hm(x.at)}</td><td>${esc(x.shift || "")}</td><td>${esc(x.plant || "")}<br>${esc(x.zone)}${x.proc ? `<br><small>${esc(x.proc)}</small>` : ""}</td><td><b>${esc(prTitle(x))}</b>${x.note ? `<div>${esc(x.note)}</div>` : ""}${x.cause ? `<div><b>สาเหตุ:</b> ${esc(x.cause)}</div>` : ""}${x.action ? `<div><b>แก้ไข:</b> ${esc(x.action)}</div>` : ""}</td>
        <td>${esc(x.inspector)}</td><td>${esc(x.notify_to || "-")}</td><td>${esc(x.supervisor || "-")}</td><td>${pdrTxt(x.pdr || {})}</td><td>${prImgs(x).slice(0, 4).map(m => `<img src="${m.thumb}">`).join("")}</td></tr>`).join("") + `</tbody></table>`
    : list.map(x => { const im = prImgs(x).slice(0, 4);
      return `<div class="pg"><div class="hd"><b>${esc(prTitle(x))}</b><span>${esc([x.plant, x.zone, x.proc].filter(Boolean).join(" · "))} · ${prDate(x)}${x.shift ? " · กะ " + esc(x.shift) : ""} · ผู้ตรวจ ${esc(x.inspector)}${x.notify_to ? " · ผู้รับแจ้ง " + esc(x.notify_to) : ""}${x.supervisor ? " · PD Supervisor " + esc(x.supervisor) : ""}</span></div>
        <div class="ph">${im.length ? im.map(m => `<img src="${m.url}">`).join("") : `<div style="color:#94a3b8">ไม่มีรูป</div>`}</div>
        <div>${x.note ? `<div class="bx"><b>รายละเอียดที่พบ</b>${esc(x.note)}</div>` : ""}<div class="bx qc"><b>QC</b>${x.cause ? `<div>สาเหตุ: ${esc(x.cause)}</div>` : ""}${x.action ? `<div>การแก้ไข: ${esc(x.action)}</div>` : ""}<div>ผู้รับแจ้ง: ${esc(x.notify_to || "ยังไม่ระบุ")}</div><div>Supervisor: ${esc(x.supervisor || "ยังไม่ระบุ")}</div></div><div class="bx"><b>การตอบกลับของ PD</b>${pdrTxt(x.pdr || {})}</div></div></div>`; }).join("");
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>Present ปัญหา ${rng}</title><style>${css}</style></head><body>${rows}</body></html>`;
  const f = document.createElement("iframe"); f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden"; document.body.appendChild(f);
  const w = f.contentWindow; w.document.open(); w.document.write(html); w.document.close();
  const go = () => { try{ w.focus(); w.print(); }catch{} setTimeout(() => f.remove(), 60000); };
  const imgs = [...w.document.images]; let left = imgs.length; toast("กำลังเตรียม PDF… เลือก “บันทึกเป็น PDF” ในหน้าต่างพิมพ์");
  if(!left) setTimeout(go, 300); else { const one = () => { if(--left <= 0) setTimeout(go, 200); }; imgs.forEach(im => { if(im.complete) one(); else { im.onload = im.onerror = one; } }); setTimeout(() => { if(left > 0){ left = 0; go(); } }, 15000); }
}
/* ----- ตัวควบคุมแถบด้านบน ----- */
$("#prView").addEventListener("click", e => { const b = e.target.closest("[data-v]"); if(!b) return; PR.view = b.dataset.v; store.set("pc_prview", PR.view); prDraw(); });
$("#prRange").addEventListener("click", e => { const b = e.target.closest("[data-d]"); if(!b) return; PR.days = +b.dataset.d; PR.start = PR.end = ""; if(PR.pend){ PR.pend = false; PR.reply = "all"; } prLoad(); });
["#prStart", "#prEnd"].forEach(q => $(q).addEventListener("change", () => { let a = $("#prStart").value, b = $("#prEnd").value; if(!a || !b) return; if(a > b) [a, b] = [b, a]; PR.start = a; PR.end = b; if(PR.pend){ PR.pend = false; PR.reply = "all"; } prLoad(); }));
$("#prDeck").addEventListener("click", e => { const b = e.target.closest("[data-k]"); if(!b) return; PR.deck = b.dataset.k; prDraw(); });
$("#prReply").addEventListener("click", e => { const b = e.target.closest("[data-k]"); if(!b) return; PR.reply = b.dataset.k; prDraw(); });
$("#prQ").addEventListener("input", e => { clearTimeout(PR.t); PR.t = setTimeout(() => { PR.q = e.target.value.trim(); prDraw(); }, 200); });
$("#prColBtn").onclick = () => { prColPanel(); $("#prCols").hidden = false; };
$("#prXlsx").onclick = () => { if(!PR.rows.length){ toast("ไม่มีรายการให้ส่งออก", true); return; } prXlsx(); };
$("#prPdf").onclick = () => prPdf(PR.view === "slide" ? prSel() : PR.rows, PR.view === "slide" ? "slide" : "table");
$("#prBody").addEventListener("click", e => {
  const eye = e.target.closest("[data-pri]"); if(eye){ prOpen(PR.rows, +eye.dataset.pri, false); return; }
  const rp = e.target.closest("[data-prrep]"); if(rp){ prReply(PR.rows[+rp.dataset.prrep]); return; }
  const dy = e.target.closest("[data-prday]"); if(dy){ const d = dy.dataset.prday; PR.pick.has(d) ? PR.pick.delete(d) : PR.pick.add(d); if(!PR.pick.size) PR.pick.add("-"); prDrawPick(PR.rows); return; }
  const al = e.target.closest("[data-prall]"); if(al){ PR.pick = new Set(al.dataset.prall === "1" ? PR.rows.map(x => x.round) : ["-"]); prDrawPick(PR.rows); return; }
  if(e.target.closest("#prGo")){ const L = prSel(); if(L.length) prOpen(L, 0, true); }
});
ckGo(store.get("pc_ckpg", "present"), true);


/* ----- ค้าง PD ตอบทั้งหมด (ทุกวันที่) · กรอง/เรียงตาม PD Supervisor: ใช้ได้ทั้งตารางและการ์ดบนมือถือ ----- */
$("#prPend").onclick = () => { PR.pend = !PR.pend; if(PR.pend){ PR.reply = "wait"; PR.start = PR.end = ""; } else PR.reply = "all"; PR.lim = 400; prLoad(true); };
$("#prSup").onchange = e => { const v = e.target.value; PR.cf = PR.cf || {}; if(e.target.selectedIndex === 0) delete PR.cf.supervisor; else PR.cf.supervisor = new Set([v]); PR.lim = 400; prDraw(); };
$("#prSort").onchange = e => { const v = e.target.value; if(!v) PR.cs = null; else { const [k, d] = v.split("|"); PR.cs = {k, dir: +d}; } prDraw(); };
