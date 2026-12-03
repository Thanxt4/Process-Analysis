/* ---------- Dashboard: สรุปภาพรวมแบบการ์ด ดูง่าย (Top N ปัญหา (จ่อดูสาเหตุ) / หม้อ (จ่อดูปัญหา) · กลุ่ม · ช่วงเวลา · แนวโน้ม · Plant) ----------
   จำนวนอันดับ (Top N) ตั้งได้ที่หน้า ตั้งค่า → Dashboard (เก็บใน config.ui.board.top · ทุกเครื่องเห็นเหมือนกัน) */
const BD = { range: lsGet("rt_bd_range", "30"), plant: lsGet("rt_bd_plant", "all"), sort: lsGet("rt_bd_sort", "most"), from: lsGet("rt_bd_from", ""), to: lsGet("rt_bd_to", "") };
// การเรียงการ์ดอันดับ (Top ปัญหา / หม้อ / Plant): เทียบกับช่วงก่อนหน้าที่ยาวเท่ากัน
const BD_SORTS = [["most", "มากที่สุด"], ["latest", "เกิดล่าสุด"], ["up", "เพิ่มขึ้นมากสุด"], ["down", "ลดลงมากสุด"], ["least", "น้อยที่สุด"], ["name", "ชื่อ ก–ฮ"]];
function bdSort(rows, prevMap, nameFn, lastMap) {
  const d = r => r[1] - (prevMap.get(r[0]) || 0), nm = r => String(nameFn(r[0]));
  const by = { most: (a, b) => b[1] - a[1], least: (a, b) => a[1] - b[1], up: (a, b) => d(b) - d(a) || b[1] - a[1], down: (a, b) => d(a) - d(b) || b[1] - a[1],
    name: (a, b) => nm(a).localeCompare(nm(b), "th", { numeric: true }),
    latest: (a, b) => { const x = (lastMap && lastMap.get(a[0])) || "", y = (lastMap && lastMap.get(b[0])) || ""; return x < y ? 1 : x > y ? -1 : b[1] - a[1]; } }[BD.sort] || ((a, b) => b[1] - a[1]);
  const have = new Set(rows.map(r => r[0])), all = BD.sort === "down" ? rows.concat([...prevMap.keys()].filter(k => !have.has(k)).map(k => [k, 0])) : rows;  // ลดลงจนเป็น 0 = ลดลงมากที่สุด
  return [...all].sort(by);
}
const BD_TOPS = [3, 5, 10, 15, 20];
const bdTop = () => (U.board && BD_TOPS.includes(+U.board.top)) ? +U.board.top : 5;
function bdRange() {
  const t = todayISO();
  if (BD.range === "custom" && BD.from && BD.to) {  // เลือกวันที่เอง · ช่วงก่อนหน้า = ยาวเท่ากันก่อนวันเริ่ม
    const from = BD.from <= BD.to ? BD.from : BD.to, to = BD.from <= BD.to ? BD.to : BD.from;
    let n = 1; for (let d = from; d < to && n < 3700; d = addDays(d, 1)) n++;
    const pto = addDays(from, -1), pfrom = addDays(pto, -(n - 1)); return { from, to, pfrom, pto, n }; }
  const n = BD.range === "1" ? 1 : parseInt(BD.range, 10) || 30;
  const to = t, from = addDays(t, -(n - 1)), pto = addDays(from, -1), pfrom = addDays(pto, -(n - 1));
  return { from, to, pfrom, pto, n };
}
function bdItems(from, to) {
  return Object.values(S.items).filter(x => !x.deleted && x.date >= from && x.date <= to && (BD.plant === "all" || x.plant === BD.plant));
}
const bdPct = (a, b) => b ? Math.round(a / b * 100) : 0;
function bdChg(cur, prev) {  // เทียบกับช่วงก่อนหน้า (ลดลง = ดี)
  if (!prev && !cur) return `<span class="bd-chg z">–</span>`;
  if (!prev) return `<span class="bd-chg up">ใหม่</span>`;
  const d = Math.round((cur - prev) / prev * 100);
  return d === 0 ? `<span class="bd-chg z">เท่าเดิม</span>` : d > 0 ? `<span class="bd-chg up">▲ ${d}%</span>` : `<span class="bd-chg dn">▼ ${-d}%</span>`;
}
function bdCount(L, keyFn) { const m = new Map(); L.forEach(x => { const k = keyFn(x); if (k == null || k === "") return; m.set(k, (m.get(k) || 0) + 1); }); return [...m.entries()].sort((a, b) => b[1] - a[1]); }
// กล่องรายละเอียดเมื่อเอาเมาส์จ่อ / แตะ: รายการ [ชื่อ, จำนวน] พร้อมแถบสัดส่วน
function bdTipHtml(head, rows, tot, color, more) {
  if (!rows.length) return "";
  const mx = rows[0][1] || 1;
  return `<div class="bd-tip"><b>${head}</b><ul>${rows.map(([k, v]) => `<li><span>${esc(k)}</span><em>${v} ครั้ง · ${bdPct(v, tot)}%</em><i><u style="width:${Math.max(4, v / mx * 100)}%;background:${color}"></u></i></li>`).join("")}</ul>${more ? `<small>${more}</small>` : ""}</div>`;
}
function bdRank(title, icon, sub, rows, prevMap, total, nameFn, extraFn, color, tipFn, lastMap) {
  rows = bdSort(rows, prevMap, nameFn, lastMap);
  const lastTxt = k => { const t = lastMap && lastMap.get(k); return t ? `<span class="bd-last">ล่าสุด ${dmy(t.slice(0, 10))}${t.slice(11, 16) ? " " + t.slice(11, 16) : ""}</span>` : ""; };
  const N = bdTop(), top = rows.slice(0, N), max = top.length ? Math.max(...top.map(r => r[1])) : 1, rest = rows.slice(N).reduce((a, r) => a + r[1], 0);
  return `<div class="card bd-card"><div class="bd-h"><span class="bd-ic" style="--c:${color}">${I(icon)}</span><div><b>${title}</b><small>${sub}</small></div><em class="bd-top">${BD.sort === "most" ? `Top ${N}` : `${N} อันดับ · ${(BD_SORTS.find(x => x[0] === BD.sort) || [])[1] || ""}`}</em></div>
    ${top.length ? `<ol class="bd-rank">${top.map(([k, v], i) => `<li${tipFn ? ` tabindex="0" class="bd-hv${i >= top.length - 2 && top.length > 2 ? " up" : ""}"` : ""}><span class="bd-no ${i < 3 ? "m" + (i + 1) : ""}">${i + 1}</span><div class="bd-rb"><div class="bd-rt"><b>${esc(nameFn(k))}</b><span>${v} ครั้ง · ${bdPct(v, total)}% ${bdChg(v, prevMap.get(k) || 0)}</span></div>
        ${extraFn || lastMap ? `<small>${[extraFn ? extraFn(k) : "", lastTxt(k)].filter(Boolean).join(" · ")}</small>` : ""}<i class="bd-bar"><u style="width:${Math.max(3, v / max * 100)}%;background:${color}"></u></i></div>${tipFn ? tipFn(k, v) : ""}</li>`).join("")}</ol>
      ${rest ? `<p class="bd-rest">อื่น ๆ อีก ${rows.length - N} รายการ · รวม ${rest} ครั้ง (${bdPct(rest, total)}%)</p>` : ""}` : `<p class="bd-empty">ไม่มีข้อมูลในช่วงนี้ ✓</p>`}</div>`;
}
function viewBoard() {
  const R = bdRange(), L = bdItems(R.from, R.to), P = bdItems(R.pfrom, R.pto), n = L.length, N = bdTop();
  const seg = (id, opts, cur) => `<div class="seg bd-seg" data-bd="${id}">${opts.map(([v, l]) => `<button data-v="${v}" class="${cur === v ? "on" : ""}">${l}</button>`).join("")}</div>`;
  const rangeTxt = R.n === 1 ? dmy(R.to) : `${dmy(R.from)} – ${dmy(R.to)}`;
  // ---- ตัวเลขหลัก
  const rets = new Set(L.map(x => x.retort).filter(Boolean)), prets = new Set(P.map(x => x.retort).filter(Boolean));
  const mins = Math.round(L.reduce((a, x) => a + (num(x.duration) || 0), 0)), pmins = Math.round(P.reduce((a, x) => a + (num(x.duration) || 0), 0));
  const hold = L.filter(x => x.impact === "hold").length, phold = P.filter(x => x.impact === "hold").length;
  const ir = L.filter(x => kindOf(x) === "ir"), wait = ir.filter(x => !x.approvedBy).length;
  const days = new Set(L.map(x => x.date)).size;
  const kpi = (cls, icon, lab, val, unit, chg, sub) => `<div class="card bd-kpi ${cls}"><span class="bd-ic">${I(icon)}</span><div class="bd-kv"><small>${lab}</small><b>${val}<i>${unit}</i></b><span>${chg}${sub ? ` <em>${sub}</em>` : ""}</span></div></div>`;
  // ---- Top N
  const catRows = bdCount(L, x => x.category), catPrev = new Map(bdCount(P, x => x.category));
  const retRows = bdCount(L, x => x.retort), retPrev = new Map(bdCount(P, x => x.retort));
  const bdLast = keyFn => { const m = new Map(); L.forEach(x => { const k = keyFn(x); if (k == null || k === "") return; const t = `${x.date || ""} ${x.time || ""}`.trim(); if (!m.has(k) || t > m.get(k)) m.set(k, t); }); return m; };
  const TIPN = 6, tipMore = (rows, v) => rows.length > TIPN ? `อื่น ๆ อีก ${rows.length - TIPN} รายการ · ${rows.slice(TIPN).reduce((a, r) => a + r[1], 0)} ครั้ง` : "";
  const catTip = (k, v) => { const r = bdCount(L.filter(x => x.category === k), x => x.retort || "ไม่ระบุหม้อ"); return bdTipHtml(`"${esc(catById(k)?.name || "-")}" เจอที่หม้อ`, r.slice(0, TIPN), v, "#2563eb", tipMore(r, v)); };
  const retTip = (k, v) => { const r = bdCount(L.filter(x => x.retort === k), x => catById(x.category)?.name || "หัวข้อที่ถูกลบ"); return bdTipHtml(`ปัญหาของหม้อ ${esc(k)}`, r.slice(0, TIPN), v, "#dc2626", tipMore(r, v)); };
  const retTopProb = k => { const t = bdCount(L.filter(x => x.retort === k), x => x.category)[0]; const pl = [...new Set(L.filter(x => x.retort === k).map(x => x.plant).filter(Boolean))].join(", ");
    return [pl, t ? `เจอบ่อย: ${esc(catById(t[0])?.name || "-")} (${t[1]})` : ""].filter(Boolean).join(" · "); };
  // ---- กลุ่มปัญหา (โดนัท)
  const grpRows = bdCount(L, x => catById(x.category)?.grp || "other");
  let off = 0; const donut = grpRows.map(([g, v]) => { const G = GROUPS[g] || GROUPS.other, p = v / (n || 1) * 100, len = Math.max(.01, p - (grpRows.length > 1 ? .6 : 0));
    const s = `<circle r="15.9155" cx="21" cy="21" fill="none" stroke="${G.color}" stroke-width="5.2" stroke-dasharray="${len.toFixed(2)} ${(100 - len).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}"></circle>`; off += p; return s; }).join("");
  // ---- ช่วงเวลา
  const hr = Array(24).fill(0), hrNS = Array(24).fill(false); L.forEach(x => { const h = hourOf(x); if (h >= 0) { hr[h]++; } });
  for (let h = 0; h < 24; h++) hrNS[h] = shiftOf(`${pad(h)}:30`) === "NS";
  const hmax = Math.max(1, ...hr), ds = L.filter(x => x.shift === "DS").length, ns = L.filter(x => x.shift === "NS").length;
  const TH = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"], wd = Array(7).fill(0); L.forEach(x => { wd[new Date(x.date + "T00:00:00").getDay()]++; });
  const wmax = Math.max(1, ...wd);
  // ---- แนวโน้มรายวัน
  const dayList = []; for (let d = R.from; d <= R.to; d = addDays(d, 1)) dayList.push(d);
  const perDay = dayList.map(d => L.filter(x => x.date === d).length), dmax = Math.max(1, ...perDay), avg = n / dayList.length;
  // ---- Plant
  const plRows = bdCount(L, x => x.plant || "ไม่ระบุ"), plPrev = new Map(bdCount(P, x => x.plant || "ไม่ระบุ"));
  // ---- ข้อสังเกตสั้น ๆ
  const notes = [];
  if (n) { if (catRows[0]) notes.push(`ปัญหาอันดับ 1 <b>${esc(catById(catRows[0][0])?.name || "-")}</b> ${catRows[0][1]} ครั้ง (${bdPct(catRows[0][1], n)}% ของทั้งหมด)`);
    if (retRows[0]) notes.push(`หม้อที่พบปัญหามากที่สุด <b>${esc(retRows[0][0])}</b> ${retRows[0][1]} ครั้ง`);
    if (ds + ns) notes.push(`กะ <b>${ns > ds ? "NS" : "DS"}</b> พบปัญหามากกว่า (${Math.max(ds, ns)} เทียบ ${Math.min(ds, ns)} ครั้ง)`);
    const unk = L.filter(x => causeText(x) === UNKNOWN).length; if (unk) notes.push(`ยังไม่ทราบสาเหตุ <b>${unk}</b> รายการ ควรติดตาม`);
    if (wait) notes.push(`IR รออนุมัติ <b>${wait}</b> รายการ`); }
  $("#main").innerHTML = `<div class="bd">
    <div class="bd-head"><div><b>Dashboard</b><span>สรุปปัญหา Retort · ${rangeTxt}${BD.plant !== "all" ? " · " + esc(BD.plant) : ""} · เทียบกับช่วงก่อนหน้า (${dmy(R.pfrom)} – ${dmy(R.pto)})</span></div>
      <div class="bd-f">${seg("range", [["1", "วันนี้"], ["7", "7 วัน"], ["30", "30 วัน"], ["90", "90 วัน"], ["custom", "เลือกวันที่"]], BD.range)}${BD.range === "custom" ? `<span class="bd-dates"><input type="date" id="bdF" value="${esc(R.from)}" max="${todayISO()}" aria-label="ตั้งแต่วันที่"><span>ถึง</span><input type="date" id="bdT" value="${esc(R.to)}" max="${todayISO()}" aria-label="ถึงวันที่"></span>` : ""}${seg("plant", [["all", "ทุก Plant"], ...plantsList().map(p => [p, p])], BD.plant)}<span class="bd-sortw"><span class="bd-sortl">เรียงอันดับ</span>${seg("sort", BD_SORTS, BD.sort)}</span></div></div>
    <div class="bd-kpis">
      ${kpi("k1", "alert", "ปัญหาทั้งหมด", n, "ครั้ง", bdChg(n, P.length), `${days}/${R.n} วันที่พบ`)}
      ${kpi("", "grid", "หม้อที่มีปัญหา", rets.size, "หม้อ", bdChg(rets.size, prets.size), "")}
      ${kpi("", "clock", "เวลาที่เสียรวม", mins.toLocaleString(), "นาที", bdChg(mins, pmins), n ? `เฉลี่ย ${Math.round(mins / n)} นาที/ครั้ง` : "")}
      ${kpi(hold ? "bad" : "ok", "alert", "Hold สินค้า", hold, "ครั้ง", bdChg(hold, phold), "")}
      ${kpi(wait ? "warn" : "ok", "check", "IR", ir.length, "รายการ", wait ? `<span class="bd-chg up">รออนุมัติ ${wait}</span>` : `<span class="bd-chg dn">อนุมัติครบ</span>`, "")}
    </div>
    ${notes.length ? `<div class="card bd-notes"><div class="bd-h"><span class="bd-ic" style="--c:#f97316">${I("spark")}</span><div><b>สรุปสั้น ๆ</b><small>ระบบสรุปจากข้อมูลในช่วงนี้</small></div></div><ul>${notes.map(t => `<li>${t}</li>`).join("")}</ul></div>` : ""}
    <div class="bd-grid">
      ${bdRank(`Top ${N} ปัญหาที่พบบ่อย`, "alert", "จำนวนครั้ง · % ของทั้งหมด · เอาเมาส์จ่อ/แตะ เพื่อดูว่าเจอที่หม้อไหน", catRows, catPrev, n, k => catById(k)?.name || "หัวข้อที่ถูกลบ", k => esc(grpOf(catById(k)).name), "#dc2626", catTip, bdLast(x => x.category))}
      ${bdHeat(L, retRows, catRows)}
      <div class="card bd-card"><div class="bd-h"><span class="bd-ic" style="--c:#7c3aed">${I("pie")}</span><div><b>สัดส่วนตามกลุ่มปัญหา</b><small>จำนวนครั้ง</small></div></div>
        ${n ? `<div class="bd-donut"><div class="bd-dw"><svg viewBox="0 0 42 42">${donut}</svg><div><b>${n}</b><span>ครั้ง</span></div></div>
          <ul>${grpRows.slice(0, N).map(([g, v]) => { const G = GROUPS[g] || GROUPS.other; return `<li><i style="background:${G.color}"></i><span>${esc(G.name)}</span><b>${v}</b><em>${bdPct(v, n)}%</em></li>`; }).join("")}</ul></div>` : `<p class="bd-empty">ไม่มีข้อมูลในช่วงนี้ ✓</p>`}</div>
      <div class="card bd-card"><div class="bd-h"><span class="bd-ic" style="--c:#0891b2">${I("clock")}</span><div><b>ช่วงเวลาที่เกิดปัญหา</b><small>แยกตามชั่วโมง · กะ · วันในสัปดาห์</small></div></div>
        <div class="bd-hours">${hr.map((v, h) => `<div title="${pad(h)}:00–${pad(h)}:59 · ${v} ครั้ง"><span class="${hrNS[h] ? "ns" : "ds"}" style="height:${v ? Math.max(6, v / hmax * 100) : 0}%"></span>${v ? `<em>${v}</em>` : ""}<small>${h % 3 === 0 ? pad(h) : ""}</small></div>`).join("")}</div>
        <div class="bd-shift"><span class="ds">กะ DS <b>${ds}</b> (${bdPct(ds, ds + ns)}%)</span><span class="ns">กะ NS <b>${ns}</b> (${bdPct(ns, ds + ns)}%)</span></div>
        <div class="bd-sbar"><i class="ds" style="width:${bdPct(ds, ds + ns || 1)}%"></i><i class="ns" style="width:${bdPct(ns, ds + ns || 1)}%"></i></div>
        <div class="bd-wd">${[1, 2, 3, 4, 5, 6, 0].map(i => `<div style="--a:${(wd[i] / wmax * .85).toFixed(2)}"><small>${TH[i]}</small><b>${wd[i]}</b></div>`).join("")}</div></div>
      <div class="card bd-card"><div class="bd-h"><span class="bd-ic" style="--c:#2563eb">${I("chart")}</span><div><b>แนวโน้มรายวัน</b><small>จำนวนปัญหาต่อวัน · เส้นประ = ค่าเฉลี่ย ${avg.toFixed(1)} ครั้ง/วัน</small></div></div>
        <div class="bd-trend" style="--avg:${(avg / dmax * 100).toFixed(1)}%">${perDay.map((v, i) => `<div title="${dmy(dayList[i])} · ${v} ครั้ง"><span style="height:${v ? Math.max(4, v / dmax * 100) : 0}%" class="${v > avg * 1.5 ? "hi" : ""}"></span></div>`).join("")}<i class="bd-avg"></i></div>
        <div class="bd-tl"><small>${dmy(R.from)}</small><small>${dmy(R.to)}</small></div></div>
      ${bdRank("แยกตาม Plant", "target", "จำนวนปัญหาของแต่ละพื้นที่", plRows, plPrev, n, k => k, null, "#16a34a", null, bdLast(x => x.plant || "ไม่ระบุ"))}
    </div>
    <p class="bd-foot">Top ${N}: เปลี่ยนจำนวนอันดับได้ที่หน้า <b>ตั้งค่า → Dashboard</b> · กดชื่อปัญหาในหน้า วิเคราะห์ เพื่อดูรายละเอียดเพิ่ม</p></div>`;
  bdWatch();
  $("#main").onclick = e => { const b = e.target.closest(".bd-seg [data-v]"); if (!b) return; const k = b.parentElement.dataset.bd;
    BD[k] = b.dataset.v; lsSet("rt_bd_" + k, BD[k]);
    if (k === "range" && BD.range === "custom" && !(BD.from && BD.to)) { BD.to = todayISO(); BD.from = addDays(BD.to, -29); lsSet("rt_bd_from", BD.from); lsSet("rt_bd_to", BD.to); }
    viewBoard(); };
  $("#main").onchange = e => { if (e.target.id !== "bdF" && e.target.id !== "bdT") return; const v = e.target.value; if (!v) return;
    BD[e.target.id === "bdF" ? "from" : "to"] = v; if (BD.from > BD.to) [BD.from, BD.to] = [BD.to, BD.from]; lsSet("rt_bd_from", BD.from); lsSet("rt_bd_to", BD.to); viewBoard(); };
}

/* การ์ดต่อกันแนวตั้ง (masonry): แถวกริดสูง 2px · การ์ดกินแถวตามความสูงจริง → ไม่มีช่องว่างใต้การ์ดที่สั้นกว่า · ลำดับซ้าย→ขวาเหมือนเดิม */
let BD_LT = 0, BD_RO = null;
/* ตารางหม้อ × ปัญหา: แถว = หม้อที่มีปัญหามากสุด · คอลัมน์ = ปัญหาที่พบบ่อย · สีเข้ม = เกิดบ่อย */
function bdHeat(L, retRows, catRows) {
  const R = retRows.slice(0, 12).map(r => r[0]), C = catRows.slice(0, 8).map(r => r[0]);
  const head = `<div class="bd-h"><span class="bd-ic" style="--c:#2563eb">${I("grid")}</span><div><b>หม้อ × ปัญหา</b><small>หม้อที่มีปัญหามากสุด ${R.length} หม้อ · ปัญหาที่พบบ่อย ${C.length} หัวข้อ · สีเข้ม = เกิดบ่อย</small></div></div>`;
  if (!R.length) return `<div class="card bd-card bd-heat">${head}<p class="bd-empty">ไม่มีข้อมูลในช่วงนี้ ✓</p></div>`;
  const m = new Map(); L.forEach(x => { if (R.includes(x.retort) && C.includes(x.category)) { const k = x.retort + "|" + x.category; m.set(k, (m.get(k) || 0) + 1); } });
  const mx = Math.max(1, ...m.values()), tot = new Map(retRows), ct = new Map(catRows);
  const nm = k => catById(k)?.name || "หัวข้อที่ถูกลบ";
  const cell = (r, c) => { const v = m.get(r + "|" + c) || 0, a = v / mx;
    return `<td title="${esc(r)} · ${esc(nm(c))}: ${v} ครั้ง" style="${v ? `background:rgba(220,38,38,${(0.1 + a * 0.85).toFixed(2)});color:${a > .45 ? "#fff" : "#7f1d1d"}` : ""}">${v || ""}</td>`; };
  return `<div class="card bd-card bd-heat">${head}<div class="bd-hw"><table><thead><tr><th class="bd-hr">หม้อ</th>${C.map(c => `<th title="${esc(nm(c))} · รวม ${ct.get(c)} ครั้ง"><span>${esc(nm(c))}</span></th>`).join("")}<th class="bd-ht">รวม</th></tr></thead>
    <tbody>${R.map(r => `<tr><th class="bd-hr">${esc(r)}</th>${C.map(c => cell(r, c)).join("")}<td class="bd-ht">${tot.get(r)}</td></tr>`).join("")}</tbody></table></div>
    <small class="bd-hn">รวม = ทุกปัญหาของหม้อนั้นในช่วงนี้ (รวมปัญหาที่ไม่อยู่ในตาราง)</small></div>`;
}
function bdLayout() {
  const g = document.querySelector("#main .bd-grid"); if (!g) return;
  const cols = getComputedStyle(g).gridTemplateColumns.split(" ").filter(Boolean).length, on = cols > 1;
  g.classList.toggle("bd-mas", on);
  [...g.children].forEach(c => { c.style.gridRowEnd = on ? "span " + Math.max(1, Math.ceil((c.offsetHeight + 12) / 2)) : ""; });  // offsetHeight = ขนาดก่อนซูม (ตรงกับหน่วยของกริด)
}
const bdQueue = () => { cancelAnimationFrame(BD_LT); BD_LT = requestAnimationFrame(bdLayout); };
function bdWatch() {
  const g = document.querySelector("#main .bd-grid"); if (!g) return; bdLayout();
  if (typeof ResizeObserver === "undefined") return;
  if (BD_RO) BD_RO.disconnect(); BD_RO = new ResizeObserver(bdQueue); [g, ...g.children].forEach(c => BD_RO.observe(c));
}
