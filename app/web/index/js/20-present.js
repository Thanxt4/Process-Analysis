/* ================= Present ปัญหาแต่ละ case: ตาราง + สไลด์ · Excel / PDF ================= */
/* วาดตารางทีละ PR_LIM แถว (แถวละ ~50 DOM node · 400 แถวพร้อมกันทำให้เครื่องช้า/แท็บเล็ตค้างตอนเปิดแท็บ) · Excel / PDF ใช้ทุกแถวที่กรองไว้ ไม่จำกัด */
const PR_LIM = 100, PR_STEP = 200;
const PR = { cust: store.get("pc_prcust", ""), view: store.get("pc_prview", "table"), slideAll: store.get("pc_prslall", "0") === "1", days: 7, start: "", end: "", deck: "all", reply: "all", q: "", rows: [], data: null, busy: false, pick: null, sig: "" };
const prRangeOf = () => { const end = PR.pend ? CFG.current_round : PR.end || CFG.current_round, start = PR.pend ? isoAdd(end, -399) : PR.start || isoAdd(end, -(PR.days - 1)); return {start, end}; };
async function prLoad(force){
  if(!CFG || PR.busy) return;
  const {start, end} = prRangeOf(), key = start + end + (PR.pend ? "p" : "");
  if(!force && PR.data && PR.key === key){ prDraw(); return; }
  PR.busy = true; if(!PR.data || PR.key !== key) $("#prBody").innerHTML = `<p class="muted-s">กำลังโหลด…</p>`;
  try{ const d = await api(`/api/problems?start=${start}&end=${end}${PR.pend ? "" : "&all=1"}`);
    // กระบวนการ Retort&Store ไม่นำมา Present ที่นี่ (Present ที่หน้า Retort Analysis › ผลตรวจ PC / GMP)
    // ยกเว้นตอนเลือกลูกค้า: หัวข้อของลูกค้า (เช่น MARS) แสดงครบทุกกระบวนการ รวม Retort&Store
    const rp = d.rt_procs || ["Retort&Store"]; d.rt = d.items.filter(x => rp.includes(x.proc)); d.rt_n = d.rt.length; d.items = d.items.filter(x => !rp.includes(x.proc));
    PR.data = d; PR.key = key; PR.pick = null; PR.lim = PR_LIM; }
  catch(err){ $("#prBody").innerHTML = `<p class="muted-s">โหลดไม่สำเร็จ: ${esc(err.message)}</p>`; }
  finally{ PR.busy = false; }
  if(PR.data) prDraw();
}
const isNG = x => (x.status || "พบปัญหา") === "พบปัญหา";
function prState(x){ const d = x.pdr || {}; if(!isNG(x)) return "na"; return pdrEmpty(d) ? "wait" : "done"; }
// คอลัมน์ของตาราง (แบบ Excel): v = ค่าที่ใช้กรอง/เรียง · show = ค่าที่แสดง (ถ้าไม่ระบุใช้ v)
function prCols(){
  const P = x => x.pdr || {}, who = n => n ? nmd(n) : "";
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
    {k: "cust", l: "ลูกค้า", v: x => custTxt(x.cust)},
    {k: "status", l: "ผลการตรวจ", v: x => x.status || "พบปัญหา", show: x => `<span class="pill ${isNG(x) ? "ng" : stCls(x.status)}">${esc(x.status || "พบปัญหา")}</span>`},
    {k: "note", l: "รายละเอียดที่พบ", v: x => x.note || "", long: 2},
    {k: "cause", l: "สาเหตุ (QC)", v: x => x.cause || "", long: 1},
    {k: "action", l: "การแก้ไข (QC)", v: x => x.action || "", long: 1},
    {k: "remark", l: "หมายเหตุ", v: x => x.remark || "", long: 1},
    {k: "qty", l: "จำนวน", v: x => x.qty == null ? "" : `${x.qty} ${x.qty_unit || ""}`.trim()},
    {k: "inspector", l: "ผู้ตรวจ", v: x => x.inspector || "", show: x => who(x.inspector)},
    {k: "notify_to", l: "ผู้รับแจ้ง", v: x => x.notify_to || "", show: x => who(x.notify_to)},
    {k: "supervisor", l: "PD Supervisor", v: x => x.supervisor || "", show: x => who(x.supervisor)},
    {k: "case_no", l: "เลขเคส", v: x => caseLbl(x)},
    {k: "noti_no", l: "Noti No", v: x => x.noti_no || ""},
    {k: "due_date", l: "Due date", v: x => x.due_date || "", show: dueTag},
    {k: "photos", l: "รูป / วิดีโอที่พบปัญหา", v: x => String(prMedia(x).length), photo: 1, media: prMedia},  // รูปที่ QC แนบ → อยู่ต่อจากส่วนของ QC (ก่อนส่วนของ PD)
    {k: "pd_at", l: "ปิดเคสเมื่อ", v: x => (P(x).at || "").slice(0, 16).replace("T", " "), pd: 1},
    {k: "pd_remark", l: "Remark (PD)", v: x => x.pd_remark || "", pd: 1, long: 1},
    {k: "pd_photos", l: "รูป / วิดีโอแก้ไขปัญหา (PD)", v: x => String((x.pd_media || []).length), pd: 1, photo: 1, media: x => x.pd_media || []},  // รูปที่ PD (หรือ QC) ถ่ายตอนปิดเคส
    {k: "pd_by", l: "Account ผู้ถ่ายรูปปิดเคส", v: x => P(x).by || "", show: x => P(x).by ? pdrBy(P(x)) : "", pd: 1},  // บัญชี + แผนกที่ถ่ายรูป/วิดีโอปิดเคส
  ];
}
const PRV = (c, x) => String(c.v(x) ?? "");
/* Present สไลด์: แสดงเฉพาะหัวข้อลูกค้า (มีป้ายลูกค้า หรือลิงก์กับ Check List ลูกค้า · ข้อมูลชุดเดียวกัน) · ติ๊กออกได้เพื่อดูทุกหัวข้อ */
// ตัวเลือก "ลูกค้า" ด้านบนเป็นตัวกรองเดียว (ทั้งตารางและสไลด์) · ช่องติ๊ก "Present เฉพาะหัวข้อลูกค้า" ในสไลด์ = ทางลัดสลับตัวเลือกนี้ระหว่าง ทั้งหมด ↔ เฉพาะหัวข้อลูกค้า
// (เดิมช่องติ๊กกรองซ้อนอีกชั้น → เลือก "ทั้งหมด" แล้วสไลด์ยังขึ้นเฉพาะหัวข้อลูกค้า)
const prSlideCust = () => false;
// ตัวเลือกลูกค้า: "" ทั้งหมด · any ทุกลูกค้า · none ไม่มีลูกค้า · ชื่อลูกค้า = หัวข้อที่มีลูกค้านั้น · only:ชื่อ = หัวข้อของลูกค้านั้นอย่างเดียว
const prCustOk = (v, cust) => { if(!v) return true; const L = custList(cust);
  if(v === "any") return L.length > 0; if(v === "none") return !L.length;
  if(v.startsWith("only:")) return L.length === 1 && L[0] === v.slice(5); return L.includes(v); };
const prCustName = v => !v || v === "any" || v === "none" ? "" : v.startsWith("only:") ? v.slice(5) + " อย่างเดียว" : custTxt(v);
const prCustQ = () => PR.cust || (prSlideCust() ? "any" : "");  // ค่าลูกค้าที่ใช้กับหน้าสรุปรายพื้นที่ (heatmap)
const prRtOn = () => (!!PR.cust && PR.cust !== "none") || prSlideCust();  // เลือกลูกค้าอยู่ → รวมหัวข้อ Retort&Store ของลูกค้านั้นด้วย
function prBase(){
  const q = norm(PR.q);
  const cm = x => prCustOk(PR.cust, x.cust) && (!prSlideCust() || custList(x.cust).length > 0);
  const src = PR.data ? (prRtOn() ? PR.data.items.concat(PR.data.rt || []) : PR.data.items) : [];
  return src.filter(x => (PR.deck === "all" || x.deck === PR.deck) && cm(x)
    && (PR.reply === "all" || (prState(x) === PR.reply))
    && (!q || norm([x.no, x.name, x.zone, x.plant, x.shift, x.topic, x.note, x.inspector, x.notify_to, x.supervisor, x.cause, x.action, x.remark, x.noti_no, caseLbl(x), x.pd_remark, ...Object.values(x.pdr || {}).map(v => typeof v === "string" ? v : ""), ...((x.pdr || {}).extra || []).map(e => e.v)].join(" ")).includes(q)));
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
const prMedia = x => (x.media || []).filter(m => m.kind === "image" || m.kind === "video");   // รูป + วิดีโอ (เรียงตามที่แนบ)
const prThumb = m => `<div${m.kind === "video" ? ' class="isv"' : ""}><img src="${m.thumb || m.poster}" data-full="${m.kind === "video" ? m.poster : m.url}" ${m.kind === "video" ? `data-video="${m.url}"` : ""} loading="lazy" alt="">${m.kind === "video" ? `<span class="vbadge">▶</span>` : ""}</div>`;
const prMediaCount = L => { const nv = L.filter(m => m.kind === "video").length, ni = L.length - nv; return [ni ? `${ni} รูป` : "", nv ? `${nv} วิดีโอ` : ""].filter(Boolean).join(" · "); };
// จำนวนแยกตามห้อง (เช่น วัตถุดิบ Delay: Chill3 1 · CSR3 4) · ห้องที่มีจำนวนขึ้นก่อน
const prQtyRooms = x => { const R = Object.entries(x.qty_rooms || {}); if(!R.length) return "";
  const u = esc(x.qty_unit || ""), L = [...R.filter(([, v]) => +v > 0).sort((a, b) => b[1] - a[1]), ...R.filter(([, v]) => !(+v > 0))];
  return `<div class="pc-qr"><div class="pc-qh"><b>${esc(x.qty_label || "จำนวน")} แยกตามห้อง</b><span>รวม <b>${x.qty ?? 0}</b> ${u}</span></div>
    <div class="pc-qg">${L.map(([k, v]) => `<span class="${+v > 0 ? "on" : ""}"><small>${esc(k)}</small><b>${esc(v)}</b></span>`).join("")}</div></div>`; };
const prQtyTxt = x => Object.entries(x.qty_rooms || {}).filter(([, v]) => +v > 0).map(([k, v]) => `${k} ${v}`).join(" · ");
const prTitle = x => (x.topic ? x.topic : `${x.no ? x.no + ". " : ""}${x.name}`);
const prDate = x => `${thDate(x.round)} ${hm(x.at)} น.`;
function prStateTag(x, short){ const st = prState(x); if(st === "na") return `<span class="prst na">–</span>`;  // short = ไม่แสดงเลขเคส / Noti ซ้ำ (หน้านั้นแสดงไว้ที่อื่นแล้ว)
  const tag = st === "wait" ? `<span class="prst w">ยังไม่ปิดเคส</span>` : `<span class="prst ok">ปิดเคสแล้ว</span>`;
  if(short) return tag;
  return tag + (caseLbl(x) ? `<small class="prno">เคส ${esc(caseLbl(x))}</small>` : "") + (x.noti_no ? `<small class="prno">Noti ${esc(x.noti_no)}</small>` : ""); }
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
  { const nw = prBase().filter(x => prState(x) === "wait").length; $("#prPend").innerHTML = PR.pend ? `${ic("hourglass", 15)} ค้างปิดเคส · ทั้งหมด <b>${nw}</b> เรื่อง <span>· แตะเพื่อกลับ</span>` : `${ic("hourglass", 15)} ค้างปิดเคส · ทั้งหมด`; }
  const L = PR.rows = prFilter(), ng = L.filter(isNG), n = ng.length, done = ng.filter(x => prState(x) !== "wait").length;
  const nOk = L.filter(x => x.status === "ปกติ").length, nPend = L.filter(x => x.status === PENDING).length, nNa = L.length - n - nOk - nPend;
  $("#prSum").innerHTML = (PR.pend ? `<span class="bad"><b>${ic("hourglass", 14)} เคสที่ PD ยังไม่ปิด ทุกวันที่</b> (ย้อนหลังถึง ${thDate(start)})</span>` : `<span>ช่วง <b style="color:var(--navy)">${start === end ? thDate(start) : `${thDate(start)} – ${thDate(end)}`}</b></span>`) + `<span>ทั้งหมด <b style="color:var(--navy)">${L.length}</b> รายการ</span>`
    + `<span class="bad">พบปัญหา <b>${n}</b></span><span class="ok">ปกติ <b>${nOk}</b></span>${nPend ? `<span class="pend">รอแก้ไข <b>${nPend}</b></span>` : ""}${nNa ? `<span>ไม่มีกิจกรรม <b>${nNa}</b></span>` : ""}`
    + `<span class="ok">ปิดเคสแล้ว <b>${done}</b></span><span>ยังไม่ปิดเคส <b>${n - done}</b></span>`
    + (prRtOn() ? `<span title="เลือกลูกค้าอยู่ จึงแสดงหัวข้อของลูกค้าทุกกระบวนการ">รวม ${esc((PR.data.rt_procs || ["Retort&Store"]).join(", "))} ของลูกค้านี้แล้ว</span>`
      : `<span title="Present ที่หน้า Retort Analysis › ผลตรวจ PC / GMP">ไม่รวม ${esc((PR.data.rt_procs || ["Retort&Store"]).join(", "))}${PR.data.rt_n ? ` <b>${PR.data.rt_n}</b> รายการ` : ""} · ดูที่ Retort Analysis หรือเลือกลูกค้าเพื่อรวม</span>`);
  if(!L.length){ $("#prBody").innerHTML = (PR.view === "slide" ? prSlideCustBar() : "") + `<div class="pr-empty">ไม่พบรายการในช่วง/ตัวกรองที่เลือก${prSlideCust() ? " (แสดงเฉพาะหัวข้อลูกค้า)" : ""}</div>`; prFit(); return; }
  if(PR.view === "sum") return prDrawSum(L);
  if(PR.view === "slide") return prDrawPick(L);
  if(prCardMode()) return prDrawCards(L);
  const C = prColsView(), cf = PR.cf || {}, CA = prCols(), lim = PR.lim || PR_LIM, LV = L.slice(0, lim);
  const cls = c => [c.pd ? "pdc" : "qcc", c.fz ? "fz" : ""].join(" ");
  $("#prBody").innerHTML = `${Object.keys(cf).length || PR.cs ? `<div class="pr-act">ตัวกรองคอลัมน์: ${Object.keys(cf).map(k => `<span>${esc((CA.find(c => c.k === k) || {}).l || k)} (${cf[k].size})</span>`).join("")}${PR.cs ? `<span>เรียง: ${esc((CA.find(c => c.k === PR.cs.k) || {}).l || "")} ${PR.cs.dir > 0 ? "↑" : "↓"}</span>` : ""}<button type="button" class="linkb" data-prclr="1">ล้างทั้งหมด</button></div>` : ""}
    <div class="pr-tw"><table class="pr-t xl"><thead><tr><th class="eye fz" title="ดูแบบขยายเต็มจอ">${ic("eye", 15)}</th>${C.map(c => `<th data-prcol="${esc(c.k)}" class="${c.pd ? "pdh" : "qch"} ${c.fz ? "fz" : ""} ${cf[c.k] ? "flt" : ""} ${PR.cs && PR.cs.k === c.k ? "srt" : ""}"><span>${c.fz ? ic("pushpin", 12) + " " : ""}${esc(c.l)}</span><i class="fi">${PR.cs && PR.cs.k === c.k ? (PR.cs.dir > 0 ? "▲" : "▼") : cf[c.k] ? "⧩" : "▾"}</i></th>`).join("")}</tr></thead><tbody>`
    + LV.map((x, i) => `<tr class="${isNG(x) ? "ng" : "okr"}"><td class="eye fz"><button type="button" class="pr-eye" data-pri="${i}" title="ดูแบบขยายเต็มจอ" aria-label="ดูแบบขยายเต็มจอ"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12Z"/><circle cx="12" cy="12" r="3"/></svg></button></td>`
      + C.map(c => { if(c.photo){ const im = c.media(x); return `<td class="ph ${cls(c)}">${im.length ? `<div class="thumbs prth">${im.map(prThumb).join("")}</div>${im.length > 3 ? `<span class="prmore">+${im.length - 3}</span>` : ""}` : c.k === "pd_photos" && isNG(x) && prState(x) === "wait" && cbxCan() ? `<button type="button" class="pr-closebtn" data-pri="${i}" data-prpd="1" title="เปิดฟอมถ่ายรูป / วิดีโอเพื่อปิดเคส">ปิดเคส</button>` : `<span class="muted-s">–</span>`}</td>`; }
        const v = PRV(c, x); return `<td class="${c.long ? "lg" + c.long : ""} ${cls(c)}">${c.show ? c.show(x, i) : v ? `<div class="cv">${esc(v)}</div>` : ""}</td>`; }).join("") + `</tr>`).join("")
    + `</tbody></table>${L.length > lim ? `<div class="pr-more"><button type="button" class="btn ghost sm" data-prmore="1">แสดงเพิ่มอีก ${Math.min(PR_STEP, L.length - lim)} รายการ (แสดง ${lim} จาก ${L.length})</button></div>` : ""}</div>`;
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
    <p class="pcf-s">ติ๊ก = แสดง · ${ic("pushpin", 13)} = ตรึงไว้ซ้าย (เลื่อนตารางแล้วยังเห็น) · ▲▼ = ลำดับคอลัมน์ · จำไว้ในเครื่องนี้</p>
    <div class="pcc-l">${L.map((c, i) => `<div class="pcc-r ${c.pd ? "pd" : "qc"}"><label><input type="checkbox" data-pccs="${esc(c.k)}" ${hide.has(c.k) ? "" : "checked"}><span>${esc(c.l)}</span><small>${c.pd ? "PD" : "QC"}</small></label>
      <button type="button" class="pin ${fz.has(c.k) ? "on" : ""}" data-pccf="${esc(c.k)}" title="ตรึงคอลัมน์">${ic("pushpin", 15)}</button><button type="button" data-pccm="${i}|-1" ${i ? "" : "disabled"} aria-label="เลื่อนขึ้น">▲</button><button type="button" data-pccm="${i}|1" ${i < L.length - 1 ? "" : "disabled"} aria-label="เลื่อนลง">▼</button></div>`).join("")}</div>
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
  const sel = L.filter(x => PR.pick.has(x.round)), G = prGroups(prSlideSort(sel)), rep = G.filter(g => g.length > 1).length;
  $("#prBody").innerHTML = prSlideCustBar() + `<div class="pr-pick"><div class="pr-ph"><b>เลือกวันที่จะ Present</b><span>แตะวันที่เพื่อเลือก/ไม่เลือก</span>
      <button type="button" class="btn ghost sm" data-prall="1">เลือกทั้งหมด</button><button type="button" class="btn ghost sm" data-prall="0">ไม่เลือก</button></div>
    <div class="pr-days">${days.map(d => { const k = L.filter(x => x.round === d).length; return `<button type="button" data-prday="${d}" class="${PR.pick.has(d) ? "on" : ""}"><b>${thDate(d)}</b><span>${k} เรื่อง</span></button>`; }).join("")}</div>
    <button type="button" class="pr-grp ${prGrpOn() ? "on" : ""}" data-prgrp aria-pressed="${prGrpOn()}"><i class="sw"></i><span><b>รวมหัวข้อเดียวกันเป็นสไลด์เดียว</b><small>หัวข้อที่พบซ้ำหลายครั้งจะอยู่สไลด์เดียว มีปุ่มวันที่ให้กดดูแต่ละครั้ง${rep ? ` · ตอนนี้มี ${rep} หัวข้อที่พบซ้ำ` : ""}</small></span></button>
    <button type="button" class="btn pr-go" id="prGo" ${sel.length ? "" : "disabled"}>▶ เริ่ม Present (${prGrpOn() && G.length !== sel.length ? `${G.length} สไลด์ · ${sel.length} เรื่อง` : `${sel.length} เรื่อง`})</button>
    <p class="muted-s">ระหว่าง Present ใช้ปุ่ม ‹ › หรือลูกศรบนคีย์บอร์ดเพื่อเปลี่ยนสไลด์ · ลูกศร ↑ ↓ หรือกดปุ่มวันที่ เพื่อดูครั้งอื่นของหัวข้อเดียวกัน · กด F เพื่อเต็มจอ · Esc เพื่อปิด</p></div>`;
}
// แถบเลือก: Present เฉพาะหัวข้อลูกค้า (ค่าเริ่มต้น) หรือทุกหัวข้อ
function prSlideCustBar(){
  return `<label class="pr-slcust"><input type="checkbox" data-prslcust="1" ${PR.cust === "any" ? "checked" : ""}><span><b>Present เฉพาะหัวข้อลูกค้า</b> (${CUST_MENU.join(", ")}) · Check List ลูกค้าลิงก์ข้อมูลกับ Check List ทั่วไป จึงไม่แสดงซ้ำ · ติ๊กออกเพื่อแสดงทุกหัวข้อ</span></label>`;
}
// ลำดับสไลด์: GMP ก่อน → Process Control → Retort · ในแต่ละหมวดเรียงตามกระบวนการ (ไม่ระบุกระบวนการต่อท้าย) · หัวข้อเพิ่มเติมไว้หลังสุดของหมวด
function prSlideSort(L){
  const tags = CFG.process_tags || [], order = PROC_ORDER.filter(t => tags.includes(t)).concat(tags.filter(t => !PROC_ORDER.includes(t)));
  const dk = x => ({gmp: 0, pc: 1, retort: 2})[x.deck] ?? 3, isX = x => x.extra || (!!x.topic && !x.no);
  const pr = x => isX(x) ? 2e3 : x.proc && order.includes(x.proc) ? order.indexOf(x.proc) : x.proc ? 900 : 1e3;
  const no = x => parseFloat(x.no) || 0;
  return [...L].sort((a, b) => dk(a) - dk(b) || pr(a) - pr(b) || String(a.proc || "").localeCompare(String(b.proc || ""), "th") || no(a) - no(b) || (a.round + a.at).localeCompare(b.round + b.at));
}
/* รวมหัวข้อเดียวกัน (ประเภท + พื้นที่ + หัวข้อ Checklist · หัวข้อเพิ่มเติมแยกตามเรื่อง) เป็นสไลด์เดียว เหมือน Present ในหน้า Retort
   ในสไลด์เรียงครั้งที่พบตามเวลา · เปิดมาเห็นครั้งล่าสุด · กดปุ่มวันที่ / ลูกศร ↑ ↓ ดูครั้งอื่น */
const prGrpOn = () => store.get("pc_prgrp", "1") !== "0";
function prGroups(L){
  if(!prGrpOn()) return L.map(x => [x]);
  const m = new Map(), isX = x => x.extra || (!!x.topic && !x.no);
  L.forEach(x => { const k = [x.deck, x.zone, x.area_id || x.no + x.name, isX(x) ? x.topic || "" : ""].join("|"); if(!m.has(k)) m.set(k, []); m.get(k).push(x); });
  const G = [...m.values()]; G.forEach(g => g.sort((a, b) => (a.round + a.at).localeCompare(b.round + b.at))); return G;
}
const prSel = () => PR.view === "slide" && PR.pick ? prSlideSort(PR.rows.filter(x => isNG(x) && PR.pick.has(x.round))) : PR.rows;
/* ----- เต็มจอ: แบบดูรายแถว (case) และแบบสไลด์ (มีหน้าปก) ----- */
/* ลำดับหน้า (โหมดสไลด์): หน้าปก (PF.i = prLo()) → สรุปรายพื้นที่ (PF.i < 0 · PF.ov) → ทีละเรื่อง (PF.i = 0..n-1) */
const PF = { list: [], i: 0, cover: false, ph: 0, ov: [], tok: 0, g: null, so: 0 };  // g = กลุ่มหัวข้อเดียวกัน (โหมดสไลด์) · so = ครั้งที่กำลังดูในกลุ่ม
const pfN = () => PF.g ? PF.g.length : PF.list.length;
const pfCur = () => PF.g ? (PF.g[PF.i] || [])[PF.so] : PF.list[PF.i];
const prLo = () => PF.cover ? -(1 + PF.ov.length) : 0;
function prOpen(list, i, cover){ PF.list = list; PF.cover = !!cover; PF.ov = []; PF.i = cover ? -1 : i; PF.ph = 0; PF.g = cover ? prGroups(list) : null; PF.so = 0; $("#prFull").hidden = false; document.body.style.overflow = "hidden"; prFullDraw();
  if(cover){ const tok = ++PF.tok; prOvLoad(list).then(pages => { if(tok !== PF.tok || $("#prFull").hidden || !pages.length) return;
    const onCover = PF.i < 0; PF.ov = pages; if(onCover) PF.i = prLo(); prFullDraw(); }); } }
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
function prCaseBody(x, big, occ){
  const im = prMedia(x), d = x.pdr || {}, na = `<span class="na">–</span>`;
  const b9 = im.slice(0, 9), rest = im.slice(9), n = b9.length, cols = n <= 1 ? 1 : n <= 4 ? 2 : 3, rows = Math.ceil(n / cols) || 1;
  const kv = (l, v, raw) => `<div class="pc-kv"><span>${l}</span><b>${raw ? (v || na) : v ? esc(v) : na}</b></div>`;
  const pgs = (x.pages || []).filter(p => (p.note || "").trim() || (p.media || []).length);
  return `<div class="pc-main">
    <div class="pc-ph">${n ? `<div class="pc-grid9 ${rest.length ? "has-rest" : ""}" style="--c:${cols};--r:${rows}">${b9.map((m, k) => m.kind === "video"
        ? `<button type="button" class="pc-g isv" data-pcbig="${k}" title="วิดีโอ · กดเพื่อดูเต็มจอพร้อมเสียง"><video src="${m.url}" poster="${m.poster}" muted autoplay loop playsinline preload="auto"></video><span>${k + 1}</span><em class="pc-vb">▶ วิดีโอ</em></button>`
        : `<button type="button" class="pc-g" data-pcbig="${k}" title="กดเพื่อขยาย"><img src="${m.url}" alt="" loading="lazy"><span>${k + 1}</span></button>`).join("")}</div>` : `<div class="pc-noph">ไม่มีรูป</div>`}
      ${rest.length ? `<div class="pc-strip"><small>อีก ${prMediaCount(rest)}</small>${rest.map((m, k) => `<span class="pc-st${m.kind === "video" ? " isv" : ""}"><img src="${m.thumb || m.poster}" data-pcbig="${k + 9}" alt="" title="กดเพื่อขยาย">${m.kind === "video" ? "<i>▶</i>" : ""}</span>`).join("")}</div>` : ""}
      ${im.length ? `<small class="pc-hint">${prMediaCount(im)} · กดที่รูป/วิดีโอเพื่อดูเต็มจอ</small>` : ""}</div>
    <div class="pc-info">
      <div class="pc-ckh"><span>หัวข้อ Checklist</span><b>${esc(`${x.no ? x.no + ". " : ""}${x.name}`)}</b>${x.topic ? `<em>เรื่อง: ${esc(x.topic)}</em>` : ""}</div>${occ || ""}
      <div class="pc-grid">
        ${kv("วันที่ / เวลาที่ QC ส่งผลตรวจ", `${thDate((x.at || x.round).slice(0, 10))} ${hm(x.at)} น.` + ((x.at || "").slice(0, 10) !== x.round ? ` <small class="pc-rd">(นับเป็นรอบ ${thDate(x.round)}${x.late ? " · ส่งย้อนหลัง" : ""})</small>` : ""), 1)}${kv("กะ", x.shift)}${kv("Plant", x.plant)}${kv("พื้นที่", x.zone)}
        ${kv("ประเภท", x.deck === "gmp" ? "GMP" : x.deck === "retort" ? "Retort" : "Process Control")}${kv("กระบวนการ", x.proc)}
        ${kv("ลูกค้า", custTxt(x.cust))}
        ${kv("ผลการตรวจ", `<span class="pill ng">${esc(x.status || "พบปัญหา")}</span>`, 1)}${x.qty != null ? kv(x.qty_label || "จำนวน", `${x.qty} ${x.qty_unit || ""}`) : ""}
        ${kv("เลขเคส", caseLbl(x) ? `<span class="cno">${esc(caseLbl(x))}</span>` : "", 1)}${kv("Noti No", x.noti_no)}
        ${kv("ผู้ตรวจ", nmd(x.inspector), 1)}${kv("ผู้รับแจ้ง", x.notify_to ? nmd(x.notify_to) : "", 1)}${kv("PD Supervisor", x.supervisor ? nmd(x.supervisor) : "", 1)}
${x.late ? kv("หมายเหตุการส่ง", "ส่งย้อนหลัง") : ""}
      </div>
      ${prQtyRooms(x)}
      ${x.edited_at ? prEditsHtml(x) : ""}
      <div class="pc-sec"><b>รายละเอียดที่พบ</b>${pgs.length > 1 ? pgs.map((p, i) => `<p><i>สไลด์ ${i + 1}${(p.media || []).length ? ` · ${p.media.length} รูป` : ""}:</i> ${esc(p.note || "-")}</p>`).join("") : `<p>${esc(x.note || "-")}</p>`}</div>
      <div class="pc-sec qc"><b>QC</b><p><i>สาเหตุ:</i> ${x.cause ? esc(x.cause) : na}</p><p><i>การแก้ไข:</i> ${x.action ? esc(x.action) : na}</p>${x.remark ? `<p><i>หมายเหตุ:</i> ${esc(x.remark)}</p>` : ""}</div>
      <div class="pc-sec pd"><b>สถานะเคส (PD) ${prStateTag(x, 1)}</b>${x.pd_remark ? `<p><i>Remark (PD):</i> ${esc(x.pd_remark)}</p>` : ""}${pdrEmpty(d) ? (cbxCan() ? `<p class="muted-s">ยังไม่ปิดเคส · ถ่ายรูป / วิดีโอแล้วกดปิดเคสได้ตรงนี้</p>${closeBox(x.sid)}` : `<p class="muted-s">ยังไม่ปิดเคส · แผนก PD หรือ QC เป็นผู้ถ่ายรูป / วิดีโอและปิดเคส</p>`) : pdrReadHtml(d, !big) + cbxReopen(x.sid)}</div>
    </div></div>`;
}
/* หน้าปก Present: รายงานปัญหา Process Control & GMP (หน้าปกนำเสนอ · ช่วงวันที่ · ลูกค้า · ยอดปัญหาทั้งหมด) */
function prCoverHtml(L, start, end, days){
  const n = L.length;
  const d1 = days[0] || start, d2 = days[days.length - 1] || end, rng = d1 === d2 ? thDate(d1) : `${thDate(d1)} – ${thDate(d2)}`;
  const cu = prCustName(PR.cust) || (prSlideCust() ? CUST_MENU.join(", ") : "");
  const ic = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4h6a1 1 0 0 1 1 1v1H8V5a1 1 0 0 1 1-1z"/><path d="M16 5h2a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2"/><path d="m8.5 13.5 2.3 2.3 4.7-4.8"/></svg>';
  return `<div class="pfc"><div class="pfc-bg"><i class="g1"></i><i class="g2"></i><i class="g3"></i><i class="st"></i><i class="sw"></i><svg class="pfc-wv" viewBox="0 0 2880 320" preserveAspectRatio="none"><path class="w1" d="M0 190Q360 110 720 190T1440 190T2160 190T2880 190V320H0Z"/><path class="w2" d="M0 240Q360 300 720 240T1440 240T2160 240T2880 240V320H0Z"/></svg>${Array.from({length: 18}, (_, i) => `<b style="--x:${(i * 37 + 7) % 100}%;--s:${6 + (i * 7) % 14}px;--t:${9 + (i * 5) % 9}s;--dl:-${(i * 13) % 17}s;--c:${["#38bdf8", "#f97316", "#2563eb", "#fdba74"][i % 4]}"></b>`).join("")}</div>
    <div class="pfc-art"><i class="r1"></i><i class="r2"></i><i class="r3"></i><div class="pfc-ic">${ic}</div></div>
    <div class="pfc-in">
      <div class="pfc-top"><span class="pfc-brand">${esc(CFG.factory || "QA")}</span><span>QUALITY ASSURANCE · PROBLEM REPORT</span></div>
      <div class="pfc-main">
        <p class="pfc-kick">รายงานปัญหา</p>
        <h1>Process Control<br><em>&amp; GMP</em></h1>
        <div class="pfc-line"></div>
        <div class="pfc-meta"><span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></svg>${rng}</span>${cu ? `<span>ลูกค้า: ${esc(cu)}</span>` : ""}</div>
      </div>
      <div class="pfc-st"><div class="tot"><b>${n}</b><span>ปัญหาที่พบทั้งหมด</span></div>
        <p class="pfc-go">กด <kbd>›</kbd> เพื่อเริ่มนำเสนอ</p></div>
    </div></div>`;
}
function prFullDraw(){
  const L = PF.list, lo = prLo(), cov = PF.cover && PF.i === lo, ov = PF.i < 0 && !cov ? PF.ov[PF.i + PF.ov.length] : null, n = pfN();
  const g = !cov && !ov && PF.g ? PF.g[PF.i] : null, N = g ? g.length : 1; if(g) PF.so = Math.max(0, Math.min(PF.so, N - 1));
  const x = cov || ov ? null : pfCur();
  const occ = N > 1 ? (() => { const dd = new Set(g.map(y => y.round)).size;
    return `<div class="pr-occ"><div class="pr-occ-h"><b>พบซ้ำ ${N} ครั้ง${dd !== N ? ` ใน ${dd} วัน` : ""}</b><span>ดูครั้งที่ ${PF.so + 1} / ${N} · ↑ ↓</span></div>
      <div class="pr-occ-l">${g.map((y, k) => `<button type="button" class="${k === PF.so ? "on" : ""}" data-pfso="${k}" title="${prState(y) === "done" ? "ปิดเคสแล้ว" : "ยังไม่ปิดเคส"}"><i class="${prState(y) === "done" ? "ok" : "ng"}"></i>${thDate(y.round).replace(/ \d{4}$/, "")}<small>${esc(y.shift || "")} ${hm(y.at)}</small></button>`).join("")}</div></div>`; })() : "";
  const {start, end} = prRangeOf(), days = [...new Set(L.map(y => y.round))].sort();
  const head = `<div class="pf-bar"><span class="pf-n">${cov ? "หน้าปก" : ov ? "สรุป" : `${PF.i + 1} / ${n}`}</span>${N > 1 ? `<span class="pf-rep">ซ้ำ ${N} ครั้ง</span>` : ""}${!cov && !ov && PF.cover ? `<span class="pf-g">${x.deck === "gmp" ? "GMP" : x.deck === "retort" ? "Retort" : "Process Control"} · ${esc(x.extra || (x.topic && !x.no) ? "หัวข้อเพิ่มเติม" : x.proc || "ไม่ระบุกระบวนการ")}</span>` : ""}<b class="pf-t">${cov ? "Present ปัญหา" : ov ? esc(ov.title) : esc(prTitle(x))}</b>
    <button type="button" data-pf="pdf" title="ส่งออก PDF ทั้งชุด ${n} เรื่อง (ข้อมูลครบเหมือนหน้านี้ · 1 เรื่องต่อหน้า)">⬇ PDF</button><button type="button" data-pf="xlsx" title="ส่งออก Excel ทั้งชุด ${n} เรื่อง (รูปใหญ่ในแถวเดียวกับข้อมูล)">⬇ Excel</button>
    <button type="button" data-pf="fs" title="เต็มจอ (F)">⛶</button><button type="button" data-pf="x" class="x" title="ปิด (Esc)">✕</button></div>`;
  const body = cov ? prCoverHtml(L, start, end, days) : ov ? prOvHtml(ov) : prCaseBody(x, true, occ);
  $("#prFull").innerHTML = `<div class="pf ${PF.cover ? "slide" : "case"}">${head}<div class="pf-body">${body}</div>
    <button type="button" class="pf-nav l" data-pf="prev" ${PF.i <= lo ? "disabled" : ""} aria-label="ก่อนหน้า">‹</button>
    <button type="button" class="pf-nav r" data-pf="next" ${PF.i >= n - 1 ? "disabled" : ""} aria-label="ถัดไป">›</button>
    <div class="pf-dots">${PF.cover ? `<i class="${cov ? "on" : ""}"></i>` + PF.ov.map((_, k) => `<i class="ov ${PF.i === k - PF.ov.length ? "on" : ""}"></i>`).join("") : ""}${n <= 40 ? Array.from({length: n}, (_, k) => `<i class="${k === PF.i ? "on" : ""}"></i>`).join("") : ""}</div></div>`;
  if(ov) $("#prFull").querySelectorAll(".pov .hm-wrap").forEach(w => w.scrollLeft = w.scrollWidth);  // จอแคบ: เห็นวันล่าสุดก่อน
}
function prStep(d){ const lo = prLo(), j = Math.max(lo, Math.min(pfN() - 1, PF.i + d)); if(j !== PF.i){ PF.i = j; PF.ph = 0; PF.so = PF.g && j >= 0 ? PF.g[j].length - 1 : 0; prFullDraw(); } }  // เข้าสไลด์ใหม่ = ดูครั้งล่าสุด
function prOcc(d){ const g = PF.g && PF.i >= 0 ? PF.g[PF.i] : null; if(!g) return; const k = Math.max(0, Math.min(g.length - 1, PF.so + d)); if(k !== PF.so){ PF.so = k; PF.ph = 0; prFullDraw(); } }
$("#prFull").addEventListener("click", e => {
  const g = e.target.closest("[data-povgo]"); if(g){ const t = $("#pov-" + g.dataset.povgo), bd = $("#prFull .pf-body"), nv = $("#prFull .pov-nav");
    if(t && bd) bd.scrollTo({top: t.getBoundingClientRect().top - bd.getBoundingClientRect().top + bd.scrollTop - (nv ? nv.offsetHeight : 0) - 8, behavior: "smooth"}); return; }
  const so = e.target.closest("[data-pfso]"); if(so){ PF.so = +so.dataset.pfso; PF.ph = 0; prFullDraw(); return; }
  const b = e.target.closest("[data-pf],[data-pfgo],[data-pcph],[data-pcbig]"); if(!b) return; const k = b.dataset.pf;
  if(b.dataset.pfgo != null){ PF.i = +b.dataset.pfgo; PF.ph = 0; PF.so = PF.g && PF.i >= 0 ? PF.g[PF.i].length - 1 : 0; prFullDraw(); return; }
  if(b.dataset.pcph != null){ PF.ph = +b.dataset.pcph; prFullDraw(); return; }
  if(b.dataset.pcbig != null && PF.i >= 0){ const im = prMedia(pfCur()); LB.list = im.map(m => ({src: m.kind === "video" ? m.poster : m.url, video: m.kind === "video" ? m.url : ""})); $("#lb").classList.add("on"); lbShow(+b.dataset.pcbig || 0); return; }
  if(k === "x") prClose(); else if(k === "prev") prStep(-1); else if(k === "next") prStep(1);
  else if(k === "fs"){ const el = $("#prFull"); document.fullscreenElement ? document.exitFullscreen().catch(() => {}) : (el.requestFullscreen ? el.requestFullscreen().catch(() => {}) : 0); }
  else if(k === "pdf") prPdf(PF.list, "slide");   // ทั้งชุดที่กำลัง Present (เรียงตามสไลด์)
  else if(k === "xlsx") prXlsx(PF.list);
});
addEventListener("keydown", e => {
  if($("#prFull").hidden || $("#lb").classList.contains("on") || /INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName || "")) return;
  if(e.key === "ArrowRight" || e.key === "PageDown" || e.key === " "){ e.preventDefault(); prStep(1); }
  else if(e.key === "ArrowLeft" || e.key === "PageUp"){ e.preventDefault(); prStep(-1); }
  else if((e.key === "ArrowUp" || e.key === "ArrowDown") && PF.g && PF.i >= 0 && PF.g[PF.i].length > 1){ e.preventDefault(); prOcc(e.key === "ArrowUp" ? -1 : 1); }
  else if(e.key === "Escape"){ if(!document.fullscreenElement) prClose(); }
  else if(e.key === "f" || e.key === "F"){ const el = $("#prFull"); document.fullscreenElement ? document.exitFullscreen().catch(() => {}) : (el.requestFullscreen && el.requestFullscreen().catch(() => {})); }
});
{ let sx = 0; $("#prFull").addEventListener("touchstart", e => { sx = e.touches[0].clientX; }, {passive: true});
  $("#prFull").addEventListener("touchend", e => { const dx = e.changedTouches[0].clientX - sx; if(Math.abs(dx) > 60 && !e.target.closest(".pc-strip,.pov .hm-wrap")) prStep(dx < 0 ? 1 : -1); }, {passive: true}); }
/* ----- ส่งออก ----- */
async function prXlsx(list){ const {start, end} = prRangeOf(), L = list || (PR.view === "slide" ? prSel() : PR.rows);
  if(!L.length){ toast("ไม่มีรายการให้ส่งออก", true); return; } toast("กำลังสร้างไฟล์ Excel…");
  try{ const r = await fetch("/api/present/export.xlsx", {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({start, end, sids: L.map(x => x.sid)})});
    if(!r.ok) throw new Error("HTTP " + r.status); const bl = await r.blob(), u = URL.createObjectURL(bl);
    const a = document.createElement("a"); a.href = u; a.download = `present_${start}_${end}.xlsx`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000); }
  catch(err){ toast("ส่งออกไม่สำเร็จ: " + err.message, true); } }
function prPdf(list, mode){
  if(!list.length){ toast("ไม่มีรายการให้ส่งออก", true); return; }
  const {start, end} = prRangeOf(), days = [...new Set(list.map(y => y.round))].sort();
  const rng = days.length ? (days.length === 1 ? thDate(days[0]) : `${thDate(days[0])} – ${thDate(days[days.length - 1])}`) : (start === end ? thDate(start) : `${thDate(start)} – ${thDate(end)}`);
  const deckN = x => x.deck === "gmp" ? "GMP" : x.deck === "retort" ? "Retort" : "Process Control", na = `<i class="na">–</i>`;
  const sent = x => `${thDate((x.at || x.round).slice(0, 10))} ${hm(x.at)} น.` + ((x.at || "").slice(0, 10) !== x.round ? ` <small class="rd">(นับเป็นรอบ ${thDate(x.round)}${x.late ? " · ส่งย้อนหลัง" : ""})</small>` : "");
  const stTxt = x => ({wait: "ยังไม่ปิดเคส", done: "ปิดเคสแล้ว", na: "–"})[prState(x)];
  const pdrTxt = d => pdrEmpty(d) ? `<p class="mut">ยังไม่ปิดเคส</p>` : [...PDR_F.map(([k, l]) => d[k] ? `<p><b>${l}:</b> ${esc(d[k])}</p>` : ""), ...(d.extra || []).map(e => `<p><b>${esc(e.k)}:</b> ${esc(e.v)}</p>`),
    d.by ? `<p class="mut">${d.legacy ? "ตอบโดย" : "ปิดเคสโดย"} ${esc(d.by)}${d.dept ? ` (${esc(d.dept)})` : ""}${d.at ? " · " + esc(String(d.at).replace("T", " ").slice(0, 16)) + " น." : ""}${(d.photos || []).length ? ` · รูป/วิดีโอ ${d.photos.length} ไฟล์` : ""}</p>` : ""].join("");
  const editTxt = x => { if(!x.edited_at) return ""; const e = (x.edits || [])[0];
    return `<div class="bx ed"><b>QC แก้ไขผลตรวจล่าสุด</b><p>${thDate(x.edited_at.slice(0, 10))} ${hm(x.edited_at)} น.${e && e.by ? " · โดย " + esc(e.by) : ""}</p>`
      + (e ? `<ul>${e.ch.map(c => `<li><b>${esc(c.f)}</b>${c.f === "รูป/วิดีโอ" ? " " + esc(c.b) : `: ${c.a ? esc(c.a) : "ว่าง"} → ${c.b ? esc(c.b) : "ว่าง"}`}</li>`).join("")}</ul>` : `<p class="mut">ไม่มีบันทึกว่าแก้ช่องไหน</p>`) + `</div>`; };
  const notes = x => { const pgs = (x.pages || []).filter(p => (p.note || "").trim() || (p.media || []).length);
    return pgs.length > 1 ? pgs.map((p, i) => `<p><i>สไลด์ ${i + 1}${(p.media || []).length ? ` · ${p.media.length} รูป` : ""}:</i> ${esc(p.note || "-")}</p>`).join("") : `<p>${x.note ? esc(x.note) : "-"}</p>`; };
  const kv = (l, v, w) => `<div class="kv${w ? " w" : ""}"><span>${l}</span><b>${v || na}</b></div>`;
  const css = `@page{size:A4 landscape;margin:8mm}*{box-sizing:border-box}body{font-family:"IBM Plex Sans Thai",Sarabun,"Leelawadee UI",Tahoma,sans-serif;color:#1e293b;margin:0;font-size:10.5px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    p{margin:2px 0;white-space:pre-wrap}.mut,.na{color:#94a3b8;font-style:normal}.rd{display:block;color:#c2410c;font-weight:600}
    .cv{height:190mm;page-break-after:always;break-after:page;display:flex;flex-direction:column;justify-content:center;padding:0 18mm;background:linear-gradient(135deg,#1d4ed8,#3b82f6);color:#fff;border-radius:8px}
    .cv small{letter-spacing:.08em;opacity:.85;font-weight:700}.cv h1{font-size:34px;margin:6px 0}.cv .r{font-size:16px;opacity:.95}.cv .k{display:flex;gap:10px;margin-top:18px}.cv .k div{background:rgba(255,255,255,.16);border-radius:8px;padding:10px 16px}.cv .k b{display:block;font-size:24px}
    .pg{page-break-after:always;break-after:page;display:grid;grid-template-columns:55% 1fr;gap:8px;align-content:start}.pg:last-child{page-break-after:auto;break-after:auto}
    .hd{grid-column:1/-1;display:flex;align-items:center;gap:8px;background:#1d4ed8;color:#fff;border-radius:6px;padding:6px 10px;border-bottom:3px solid #f97316}
    .hd .n{background:rgba(255,255,255,.2);border-radius:5px;padding:1px 7px;font-weight:800}.hd .g{background:#f97316;border-radius:5px;padding:1px 7px;font-weight:800;font-size:10px}.hd b{font-size:14px;flex:1}
    .ph{display:grid;gap:4px;align-content:start}.ph .im{background:#0f172a;border-radius:5px;overflow:hidden;position:relative}.ph .im img{width:100%;height:100%;object-fit:contain;display:block}.ph .im i{position:absolute;left:3px;top:3px;background:rgba(15,23,42,.75);color:#fff;font-style:normal;font-size:9px;border-radius:4px;padding:0 5px}
    .strip{display:flex;flex-wrap:wrap;gap:3px;margin-top:4px}.strip img{width:40px;height:30px;object-fit:cover;border-radius:3px}.noimg{border:1px dashed #cbd5e1;border-radius:6px;height:60mm;display:flex;align-items:center;justify-content:center;color:#94a3b8}
    .ck{background:#2563eb;color:#fff;border-left:5px solid #f97316;border-radius:6px;padding:6px 9px;margin-bottom:5px}.ck span{display:block;font-size:9px;opacity:.85;font-weight:700}.ck b{font-size:13px}.ck em{display:block;font-style:normal;color:#fed7aa;font-weight:600}
    .kvs{display:grid;grid-template-columns:repeat(3,1fr);gap:3px;margin-bottom:5px}.kv{border:1px solid #dbe6f7;border-radius:5px;padding:3px 6px;break-inside:avoid}.kv.w{grid-column:span 2}.kv span{display:block;font-size:8.5px;color:#64748b}.kv b{font-size:10.5px}
    .bx{border:1px solid #dbe6f7;border-radius:6px;padding:5px 8px;margin-bottom:5px;break-inside:avoid}.bx>b{color:#1d4ed8;display:block;margin-bottom:1px}.bx.qc{background:#fff7ed;border-color:#fdba74}.bx.qc>b{color:#c2410c}.bx.pd{background:#eff6ff;border-color:#bfdbfe}.bx.ed{background:#f8fafc}.bx ul{margin:2px 0 0;padding-left:14px}
    h1.t{font-size:17px;color:#1e40af;margin:0 0 2px}.s{color:#64748b;margin-bottom:6px}table{width:100%;border-collapse:collapse}th{background:#1d4ed8;color:#fff;padding:4px;font-size:9.5px}td{border:1px solid #cbd5e1;padding:4px;vertical-align:top;font-size:9.5px}tr{break-inside:avoid}
    td img{width:56px;height:56px;object-fit:cover;border-radius:3px;margin:0 2px 2px 0}td.qcc{background:#fff7f9}td.pdc{background:#f5f9ff}`;
  const page = (x, i) => {
    const im = prMedia(x), b9 = im.slice(0, 9), rest = im.slice(9), n = b9.length, cols = n <= 1 ? 1 : n <= 4 ? 2 : 3, rows = Math.ceil(n / cols) || 1, nv = 0;
    const h = Math.floor((150 - (rows - 1) * 1.5) / rows);
    return `<div class="pg"><div class="hd"><span class="n">${i + 1} / ${list.length}</span><span class="g">${deckN(x)}${x.proc ? " · " + esc(x.proc) : ""}</span><b>${esc(prTitle(x))}</b><span>${sent(x).replace(/<small[^]*<\/small>/, "")}</span></div>
      <div>${n ? `<div class="ph" style="grid-template-columns:repeat(${cols},1fr)">${b9.map((m, k) => `<div class="im" style="height:${h}mm"><img src="${m.kind === "video" ? m.poster : m.url}"><i>${k + 1}${m.kind === "video" ? " · ▶ วิดีโอ (ภาพหน้าปก)" : ""}</i></div>`).join("")}</div>` : `<div class="noimg">ไม่มีรูป</div>`}
        ${rest.length ? `<div class="strip"><small>อีก ${prMediaCount(rest)}:</small>${rest.map(m => `<img src="${m.thumb || m.poster}">`).join("")}</div>` : ""}${nv > 0 ? `<p class="mut">+ วิดีโอ ${nv} ไฟล์ (ดูในระบบ)</p>` : ""}</div>
      <div><div class="ck"><span>หัวข้อ Checklist</span><b>${esc(`${x.no ? x.no + ". " : ""}${x.name}`)}</b>${x.topic ? `<em>เรื่อง: ${esc(x.topic)}</em>` : ""}</div>
        <div class="kvs">${kv("วันที่ / เวลาที่ QC ส่งผลตรวจ", sent(x), 1)}${kv("กะ", esc(x.shift))}${kv("Plant", esc(x.plant))}${kv("พื้นที่", esc(x.zone))}${kv("ประเภท", deckN(x))}
          ${kv("กระบวนการ", esc(x.proc))}${kv("ลูกค้า", esc(custTxt(x.cust)))}${kv("ผลการตรวจ", esc(x.status || "พบปัญหา"))}${x.qty != null ? kv(esc(x.qty_label || "จำนวน"), esc(`${x.qty} ${x.qty_unit || ""}`) + (prQtyTxt(x) ? ` <small>(${esc(prQtyTxt(x))})</small>` : "")) : ""}
          ${kv("เลขเคส", esc(caseLbl(x)))}${kv("Noti No", esc(x.noti_no))}
          ${kv("ผู้ตรวจ", esc(x.inspector))}${kv("ผู้รับแจ้ง", esc(x.notify_to))}${kv("PD Supervisor", esc(x.supervisor))}${kv("สถานะเคส (PD)", stTxt(x))}</div>
        <div class="bx"><b>รายละเอียดที่พบ</b>${notes(x)}</div>
        <div class="bx qc"><b>QC</b><p><b>สาเหตุ:</b> ${x.cause ? esc(x.cause) : na}</p><p><b>การแก้ไข:</b> ${x.action ? esc(x.action) : na}</p>${x.remark ? `<p><b>หมายเหตุ:</b> ${esc(x.remark)}</p>` : ""}</div>
        <div class="bx pd"><b>สถานะเคส (PD)</b>${x.pd_remark ? `<p><b>Remark (PD):</b> ${esc(x.pd_remark)}</p>` : ""}${pdrTxt(x.pdr || {})}</div>${editTxt(x)}</div></div>`; };
  const ng = list.filter(isNG), cover = `<div class="cv"><small>PROCESS CONTROL &amp; GMP</small><h1>Present ปัญหา</h1><div class="r">${rng}</div>
    <div class="k"><div><b>${list.length}</b>เรื่อง</div><div><b>${ng.length}</b>พบปัญหา</div><div><b>${ng.filter(y => prState(y) !== "wait").length}</b>ปิดเคสแล้ว</div><div><b>${ng.filter(y => prState(y) === "wait").length}</b>ยังไม่ตอบกลับ</div><div><b>${new Set(list.map(y => y.zone)).size}</b>พื้นที่</div></div></div>`;
  const body = mode === "table" ? `<h1 class="t">Present ปัญหาแต่ละ case</h1><div class="s">${rng} · ${list.length} เรื่อง</div><table><thead><tr><th>วันที่ / เวลาที่ส่งผล</th><th>กะ</th><th>Plant / พื้นที่ / กระบวนการ</th><th>หัวข้อ / รายละเอียดที่พบ</th><th>QC: สาเหตุ / การแก้ไข</th><th>ผู้ตรวจ</th><th>ผู้รับแจ้ง</th><th>PD Supervisor</th><th>รูป</th><th>ตอบกลับของ PD</th></tr></thead><tbody>`
      + list.map(x => `<tr><td>${sent(x)}</td><td>${esc(x.shift || "")}</td><td>${esc(x.plant || "")}<br>${esc(x.zone)}${x.proc ? `<br><small>${esc(x.proc)}</small>` : ""}</td>
        <td class="qcc"><b>${esc(prTitle(x))}</b>${caseLbl(x) ? `<p><b>เคส ${esc(caseLbl(x))}</b>${x.noti_no ? ` · Noti ${esc(x.noti_no)}` : ""}</p>` : ""}${x.topic && x.no ? `<p>เรื่อง: ${esc(x.topic)}</p>` : ""}${x.note ? `<p>${esc(x.note)}</p>` : ""}</td>
        <td class="qcc">${x.cause ? `<p><b>สาเหตุ:</b> ${esc(x.cause)}</p>` : ""}${x.action ? `<p><b>แก้ไข:</b> ${esc(x.action)}</p>` : ""}${x.remark ? `<p><b>หมายเหตุ:</b> ${esc(x.remark)}</p>` : ""}</td>
        <td>${esc(x.inspector)}</td><td>${esc(x.notify_to || "-")}</td><td>${esc(x.supervisor || "-")}</td><td>${prImgs(x).slice(0, 6).map(m => `<img src="${m.thumb}">`).join("")}${prImgs(x).length > 6 ? `<p class="mut">+${prImgs(x).length - 6}</p>` : ""}</td>
        <td class="pdc"><p><b>${stTxt(x)}</b></p>${x.pd_remark ? `<p><b>Remark (PD):</b> ${esc(x.pd_remark)}</p>` : ""}${pdrTxt(x.pdr || {})}</td></tr>`).join("") + `</tbody></table>`
    : (list.length > 1 ? cover : "") + list.map(page).join("");
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>Present ปัญหา ${rng}</title><style>${css}</style></head><body>${body}</body></html>`;
  const f = document.createElement("iframe"); f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden"; document.body.appendChild(f);
  const w = f.contentWindow; w.document.open(); w.document.write(html); w.document.close();
  const go = () => { try{ w.focus(); w.print(); }catch{} setTimeout(() => f.remove(), 60000); };
  const imgs = [...w.document.images]; let left = imgs.length; toast(`กำลังเตรียม PDF ${list.length} เรื่อง… เลือก “บันทึกเป็น PDF” ในหน้าต่างพิมพ์`);
  if(!left) setTimeout(go, 300); else { const one = () => { if(--left <= 0) setTimeout(go, 200); }; imgs.forEach(im => { if(im.complete) one(); else { im.onload = im.onerror = one; } }); setTimeout(() => { if(left > 0){ left = 0; go(); } }, 20000); }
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
  const eye = e.target.closest("[data-pri]"); if(eye){ prOpen(PR.rows, +eye.dataset.pri, false); if(eye.dataset.prpd){ const s = document.querySelector("#prFull .pc-sec.pd"); if(s) s.scrollIntoView({block: "center"}); } return; }
  const dy = e.target.closest("[data-prday]"); if(dy){ const d = dy.dataset.prday; PR.pick.has(d) ? PR.pick.delete(d) : PR.pick.add(d); if(!PR.pick.size) PR.pick.add("-"); prDrawPick(PR.rows); return; }
  if(e.target.closest("[data-prgrp]")){ store.set("pc_prgrp", prGrpOn() ? "0" : "1"); prDrawPick(PR.rows); return; }  // รวมหัวข้อเดียวกันเป็นสไลด์เดียว (เปิด / ปิด)
  const al = e.target.closest("[data-prall]"); if(al){ PR.pick = new Set(al.dataset.prall === "1" ? PR.rows.map(x => x.round) : ["-"]); prDrawPick(PR.rows); return; }
  if(e.target.closest("#prGo")){ const L = prSel(); if(L.length) prOpen(L, 0, true); }
});
ckGo(store.get("pc_ckpg", "present"), true);


/* ----- ค้างปิดเคสทั้งหมด (ทุกวันที่) · กรอง/เรียงตาม PD Supervisor: ใช้ได้ทั้งตารางและการ์ดบนมือถือ ----- */
$("#prPend").onclick = () => { PR.pend = !PR.pend; if(PR.pend){ PR.reply = "wait"; PR.start = PR.end = ""; } else PR.reply = "all"; PR.lim = PR_LIM; prLoad(true); };
/* ----- Present เฉพาะลูกค้า (ใช้กับตาราง · สไลด์ · Excel/PDF) ----- */
$("#prCust").innerHTML = [["", "ทั้งหมด"], ["any", "เฉพาะหัวข้อลูกค้า (MARS, Smucker, Weruva)"]].map(([v, l]) => `<option value="${v}">${l}</option>`).join("")
  + `<optgroup label="มีลูกค้านี้ (รวมหัวข้อที่ใช้หลายลูกค้า)">${CUST_MENU.map(c => `<option value="${c}">${c}</option>`).join("")}</optgroup>`
  + `<optgroup label="เฉพาะลูกค้าเดียว">${CUST_MENU.map(c => `<option value="only:${c}">เฉพาะ ${c}</option>`).join("")}</optgroup>`
  + `<option value="none">ไม่มีลูกค้า</option>`;
$("#prCust").value = PR.cust; if($("#prCust").selectedIndex < 0){ PR.cust = ""; $("#prCust").value = ""; }
$("#prCust").onchange = e => { PR.cust = e.target.value; store.set("pc_prcust", PR.cust); PR.pick = null; PR.lim = PR_LIM; prDraw(); };
$("#prSup").onchange = e => { const v = e.target.value; PR.cf = PR.cf || {}; if(e.target.selectedIndex === 0) delete PR.cf.supervisor; else PR.cf.supervisor = new Set([v]); PR.lim = PR_LIM; prDraw(); };
$("#prSort").onchange = e => { const v = e.target.value; if(!v) PR.cs = null; else { const [k, d] = v.split("|"); PR.cs = {k, dir: +d}; } prDraw(); };
