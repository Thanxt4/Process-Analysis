/* ---------- Dashboard: สรุปภาพรวมแบบการ์ด ดูง่าย (Top N ปัญหา (จ่อดูสาเหตุ) / หม้อ (จ่อดูปัญหา) · กลุ่ม · ช่วงเวลา · แนวโน้ม · Plant) ----------
   จำนวนอันดับ (Top N) ตั้งได้ที่หน้า ตั้งค่า → Dashboard (เก็บใน config.ui.board.top · ทุกเครื่องเห็นเหมือนกัน) */
const BD = { tcat: "", tcu: "all", tscope: "top5", tgrp: "all", tsort: "count", hide: new Set(), range: lsGet("rt_bd_range", "30"), plant: lsGet("rt_bd_plant", "all"), sort: lsGet("rt_bd_sort", "most"), from: lsGet("rt_bd_from", ""), to: lsGet("rt_bd_to", "") };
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
const bdLastTxt = (lastMap, k) => { const t = lastMap && lastMap.get(k); return t ? `<span class="bd-last">ล่าสุด ${dmy(t.slice(0, 10))}${t.slice(11, 16) ? " " + t.slice(11, 16) : ""}</span>` : ""; };
function bdRank(title, icon, sub, rows, prevMap, total, nameFn, extraFn, color, tipFn, lastMap) {
  rows = bdSort(rows, prevMap, nameFn, lastMap);
  const lastTxt = k => bdLastTxt(lastMap, k);
  const N = bdTop(), top = rows.slice(0, N), max = top.length ? Math.max(...top.map(r => r[1])) : 1, rest = rows.slice(N).reduce((a, r) => a + r[1], 0);
  return `<div class="card bd-card"><div class="bd-h"><span class="bd-ic" style="--c:${color}">${I(icon)}</span><div><b>${title}</b><small>${sub}</small></div><em class="bd-top">${BD.sort === "most" ? `Top ${N}` : `${N} อันดับ · ${(BD_SORTS.find(x => x[0] === BD.sort) || [])[1] || ""}`}</em></div>
    ${top.length ? `<ol class="bd-rank">${top.map(([k, v], i) => `<li${tipFn ? ` tabindex="0" class="bd-hv${i >= top.length - 2 && top.length > 2 ? " up" : ""}"` : ""}><span class="bd-no ${i < 3 ? "m" + (i + 1) : ""}">${i + 1}</span><div class="bd-rb"><div class="bd-rt"><b>${esc(nameFn(k))}</b><span>${v} ครั้ง · ${bdPct(v, total)}% ${bdChg(v, prevMap.get(k) || 0)}</span></div>
        ${extraFn || lastMap ? `<small>${[extraFn ? extraFn(k) : "", lastTxt(k)].filter(Boolean).join(" · ")}</small>` : ""}<i class="bd-bar"><u style="width:${Math.max(3, v / max * 100)}%;background:${color}"></u></i></div>${tipFn ? tipFn(k, v) : ""}</li>`).join("")}</ol>
      ${rest ? `<p class="bd-rest">อื่น ๆ อีก ${rows.length - N} รายการ · รวม ${rest} ครั้ง (${bdPct(rest, total)}%)</p>` : ""}` : `<p class="bd-empty">ไม่มีข้อมูลในช่วงนี้ ✓</p>`}</div>`;
}
/* ---- Top N ปัญหา เรียงซ้าย→ขวา · ใต้แต่ละปัญหา = Top 5 สาเหตุ + หม้อที่เจอสาเหตุนั้น (ไม่กรอกสาเหตุ = รวมเป็น "ไม่ระบุสาเหตุ") ---- */
const BD_CAUSES = 5, BD_RETS = 8, BD_NOCAUSE = "ไม่ระบุสาเหตุ", BD_NORET = "ไม่ระบุหม้อ";
function bdProblems(L, rows, prevMap, total, lastMap) {
  const N = bdTop(), nameOf = k => catById(k)?.name || "หัวข้อที่ถูกลบ";
  rows = bdSort(rows, prevMap, nameOf, lastMap);
  const top = rows.slice(0, N), max = top.length ? Math.max(...top.map(r => r[1])) : 1, rest = rows.slice(N).reduce((a, r) => a + r[1], 0);
  // วันในช่วงที่เลือก → เส้นแนวโน้มเล็ก (sparkline) ของแต่ละปัญหา · ยาวเกิน 30 จุด = รวมเป็นช่วง
  const RR = bdRange(), days = []; for (let d = RR.from; d <= RR.to; d = addDays(d, 1)) days.push(d);
  const step = Math.max(1, Math.ceil(days.length / 30)), buckets = []; for (let j = 0; j < days.length; j += step) buckets.push([days[j], days[Math.min(days.length - 1, j + step - 1)]]);
  const spark = (items, id) => { if (buckets.length < 2) return "";
    const vals = buckets.map(([a, z]) => items.filter(x => x.date >= a && x.date <= z).length), mx = Math.max(1, ...vals), W = 240, H = 44;
    const P = vals.map((v, j) => [j * W / (vals.length - 1), H - 3 - v / mx * (H - 8)]);
    let d = `M${P[0][0]},${P[0][1]}`; for (let j = 1; j < P.length; j++) { const [x0, y0] = P[j - 1], [x1, y1] = P[j], cx = (x0 + x1) / 2; d += `C${cx},${y0} ${cx},${y1} ${x1},${y1}`; }
    const L2 = P[P.length - 1];
    return `<svg class="bdp-sp" viewBox="-2 -2 ${W + 4} ${H + 4}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="sp${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--a)" stop-opacity=".35"/><stop offset="1" stop-color="var(--a)" stop-opacity="0"/></linearGradient></defs>
      <path d="${d}L${W},${H}L0,${H}Z" fill="url(#sp${id})"/><path d="${d}" fill="none" stroke="var(--a)" stroke-width="2.2" vector-effect="non-scaling-stroke" stroke-linecap="round"/><circle cx="${L2[0]}" cy="${L2[1]}" r="3.2" fill="#fff" stroke="var(--a)" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`; };
  const ring = pct => { const c = 2 * Math.PI * 22, o = c * (1 - Math.min(100, pct) / 100);
    return `<div class="bdp-ring"><svg viewBox="0 0 56 56"><circle cx="28" cy="28" r="22" class="tr"/><circle cx="28" cy="28" r="22" class="pr" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${o.toFixed(1)}"/></svg><b>${pct}<i>%</i></b></div>`; };
  const cuSplit = items => { if (!items.length || !isCuCat(items[0].category)) return "";
    const n = { gt: 0, le: 0, none: 0 }; items.forEach(x => n[cuKind(x)]++); const T = items.length, seg = k => n[k] ? `<u class="cu-${k}" style="width:${n[k] / T * 100}%"></u>` : "";
    return `<div class="bdp-cu"><div class="cu-bar">${seg("gt")}${seg("le")}${seg("none")}</div>${["gt", "le", "none"].filter(k => n[k]).map(k => `<span class="cu-${k}"><i></i>${CU_LBL[k]} <b>${n[k]}</b> ครั้ง · ${bdPct(n[k], T)}%</span>`).join("")}</div>`; };
  const col = ([k, v], i) => {
    const items = L.filter(x => x.category === k), byRet = new Map();
    items.forEach(x => { const t = x.retort || BD_NORET; if (!byRet.has(t)) byRet.set(t, []); byRet.get(t).push(x); });
    const rets = [...byRet.entries()].sort((a, b) => b[1].length - a[1].length), shown = rets.slice(0, BD_CAUSES), rmax = shown.length ? shown[0][1].length : 1;
    const rrest = rets.slice(BD_CAUSES).reduce((a, c) => a + c[1].length, 0);
    const last = a => a.reduce((m, x) => { const t = `${x.date || ""} ${x.time || ""}`; return t > m ? t : m; }, "").trim().split(" ");
    const lt = last(items), pct = Math.round(bdPct(v, total));
    return `<section class="bdp-col r${Math.min(i + 1, 6)}" data-bdprob="${esc(k)}" tabindex="0" role="button" title="แตะเพื่อดูกราฟแนวโน้มของปัญหานี้">
      <div class="bdp-h"><span class="bdp-medal">${i + 1}</span><div class="bdp-hn"><b title="${esc(nameOf(k))}">${esc(nameOf(k))}</b>
        <div class="bdp-tags"><span>${esc(grpOf(catById(k)).name)}</span><span>${rets.length} หม้อ</span></div></div></div>
      <div class="bdp-hero"><div class="bdp-num"><strong>${v.toLocaleString()}</strong><span>ครั้ง</span><div class="bdp-chg">${bdChg(v, prevMap.get(k) || 0)}</div></div>${ring(pct)}</div>
      ${spark(items, i)}${cuSplit(items)}
      <div class="bdp-when">${I("clock")}ล่าสุด <b>${dmy(lt[0])}</b> ${lt[1] || ""}<span class="bdp-trbtn">${I("chart")}ดูกราฟแนวโน้ม ›</span></div>
      <div class="bdp-cl"><span>หม้อที่เจอบ่อย</span><small>แตะเพื่อดูรายละเอียด</small></div>
      <ol class="bdp-cs">${shown.map(([t, a], j) => { const l2 = last(a);
        return `<li><button type="button" class="bdp-rb" data-bdret="${esc(t)}" data-bdcat="${esc(k)}"><span class="bdp-n">${j + 1}</span>
          <div class="bdp-cb"><div class="bdp-ct"><b>${esc(t)}</b><span><strong>${a.length}</strong> ครั้ง · ${bdPct(a.length, v)}%</span></div>
          <i class="bdp-bar"><u style="width:${Math.max(4, a.length / rmax * 100)}%"></u></i><small class="bdp-lt">ล่าสุด ${dmy(l2[0])} ${l2[1] || ""}</small></div><span class="bdp-go">›</span></button></li>`; }).join("")}</ol>
      ${rrest ? `<p class="bdp-rest">+ หม้ออื่น ๆ อีก ${rets.length - BD_CAUSES} หม้อ · ${rrest} ครั้ง</p>` : ""}</section>`;
  };
  BD._L = L;
  return `<div class="card bd-card bd-probs"><div class="bd-h"><span class="bd-ic" style="--c:#dc2626">${I("alert")}</span><div><b>Top ${N} ปัญหาที่พบบ่อย</b><small>จำนวนครั้ง · % ของทั้งหมด · เทียบช่วงก่อน · เรียงซ้าย → ขวา · ใต้แต่ละปัญหา = Top ${BD_CAUSES} หม้อที่เจอ · แตะหม้อเพื่อดูรายละเอียด</small></div><em class="bd-top">${BD.sort === "most" ? `Top ${N}` : `${N} อันดับ · ${(BD_SORTS.find(x => x[0] === BD.sort) || [])[1] || ""}`}</em></div>
    ${top.length ? `<div class="bdp">${top.map(col).join("")}</div>${rest ? `<p class="bd-rest">ปัญหาอื่น ๆ อีก ${rows.length - N} รายการ · รวม ${rest} ครั้ง (${bdPct(rest, total)}%)</p>` : ""}` : `<p class="bd-empty">ไม่มีข้อมูลในช่วงนี้ ✓</p>`}</div>`;
}
/* ===== หน้าเต็ม: แนวโน้มของ "ปัญหา" หนึ่งข้อ · 1 เส้น = 1 หม้อ · แกน X = วันที่ · แกน Y = จำนวนครั้ง ===== */
const BD_TGRPS = [["all", "ทุกหม้อ"], ["PF1", "PF1"], ["PF2", "PF2"], ["RP", "RP"], ["RA", "RA"], ["RS", "RS"], ["RT", "RT"], ["RC", "RC"]];
const BD_TSORTS = [["count", "จำนวนมาก → น้อย"], ["name", "ชื่อหม้อ (RP→RA→RS→RT→RC)"], ["latest", "เกิดล่าสุด"]];
const BD_TCOL = ["#ef4444", "#2563eb", "#16a34a", "#f59e0b", "#8b5cf6", "#0ea5e9", "#ec4899", "#14b8a6", "#84cc16", "#f97316", "#6366f1", "#64748b"];
/* แถวที่แตะเปิดได้ (หน้าแนวโน้มปัญหา): แตะแถว PG / สาเหตุ → ขึ้นรายการที่เกิดจากแถวนั้น (ใหม่ → เก่า) · แตะรายการ → เปิดรายละเอียดทุกข้อมูลของรายการนั้น (showItem) */
const BD_XMAX = 300;
function bdXReg(its, mode) { BD._XN = (BD._XN || 0) + 1; const id = "x" + BD._XN; (BD._X = BD._X || {})[id] = { its, mode }; return id; }
function bdXList(id) {
  const d = (BD._X || {})[id]; if (!d) return "";
  const tk = x => `${x.date || ""} ${x.time || ""}`, a = [...d.its].sort((p, q) => tk(q) < tk(p) ? -1 : tk(q) > tk(p) ? 1 : 0), shown = a.slice(0, BD_XMAX);
  const one = x => `<button type="button" data-bdi="${esc(x.id)}"><b>${dmy(x.date)}</b> ${esc(x.time || "")}${x.shift ? ` · กะ ${esc(x.shift)}` : ""}${x.plant ? ` · ${esc(x.plant)}` : ""} · หม้อ ${esc(x.retort || BD_NORET)}`
    + (d.mode === "pg" ? ` · สาเหตุ: ${esc(causeText(x) || BD_NOCAUSE)}` : (x.program ? ` · PG ${esc(pgTxt(x.program))}` : ""))
    + `${x.action ? ` · <small>${esc(x.action)}</small>` : ""}${x.impact === "hold" ? ` <em>${esc(holdTxt(x))}</em>` : ""}<span class="go">›</span></button>`;
  return `<p class="bdt-xh">เกิดจาก ${a.length} รายการ · แตะรายการเพื่อดูรายละเอียดทั้งหมด${a.length > BD_XMAX ? ` (แสดง ${BD_XMAX} ล่าสุด)` : ""}</p>${shown.map(one).join("")}`;
}
/* กราฟ "โปรแกรม (PG) ที่ใช้ตอนเกิดปัญหา" ของปัญหาหนึ่งข้อ (หน้าเต็มแนวโน้ม) · ใต้แต่ละ PG = หม้อที่ใช้ PG นั้นตอนเกิดปัญหา */
function bdPgCard(L, shownRets, tag) {
  if (!L.length) return "";
  const PGU = "__unset", nameOf = k => k === PGU ? "ไม่ได้ระบุ PG" : pgTxt(k), key = x => pgNorm(x.program) || PGU, rows = bdCount(L, key), mx = rows[0][1];
  const lastOf = a => a.reduce((m, x) => `${x.date || ""} ${x.time || ""}` > m ? `${x.date || ""} ${x.time || ""}` : m, "").split(" ")[0];
  return `<div class="card bdt-card bdt-pg"><div class="bd-h"><span class="bd-ic" style="--c:#7c3aed">${I("target")}</span><div><b>โปรแกรม (PG) ที่ใช้ตอนเกิดปัญหา${tag ? " · " + esc(tag) : ""}</b><small>${L.length} ครั้ง · ${rows.length} โปรแกรม · มาจากช่อง "โปรแกรมที่ใช้" · ตามกลุ่มหม้อที่เลือก</small></div></div>
    <ul class="bdr-b bdt-pgl">${rows.map(([k, v]) => { const its = L.filter(x => key(x) === k), h = its.filter(x => x.impact === "hold").length, rr = bdCount(its, x => x.retort || BD_NORET);
      return `<li class="bdt-row" data-bdx="${bdXReg(its, "pg")}" tabindex="0" role="button" title="แตะเพื่อดูรายการที่เกิดจากโปรแกรมนี้"><div><span><b class="bdr-pgn">${esc(nameOf(k))}</b>${its[0].programDoc ? ` <small>(${esc(its[0].programDoc)})</small>` : ""}</span><em><b>${v}</b> ครั้ง · ${bdPct(v, L.length)}%${h ? ` · Hold ${h}` : ""} · ล่าสุด ${dmy(lastOf(its))}</em></div>
        <i><u style="width:${Math.max(4, v / mx * 100)}%;background:${k === PGU ? "#94a3b8" : "#7c3aed"}"></u></i>
        <p class="bdt-pgr">${rr.slice(0, 8).map(([r, n]) => `<span title="${esc(r)} · ${n} จาก ${v} ครั้งของ ${esc(nameOf(k))}">${esc(r)}<b>${n}</b> <small>(${n / v < .005 ? "&lt;1" : bdPct(n, v)}%)</small></span>`).join("")}${rr.length > 8 ? `<span>+${rr.length - 8} หม้อ</span>` : ""}</p><div class="bdt-x"></div></li>`; }).join("")}</ul></div>`;
}
/* การ์ด "สาเหตุของปัญหานี้" (หน้าเต็มแนวโน้ม) · แตกเป็นสาเหตุ: กี่ครั้ง · กี่ % · หม้อที่เจอ · ไม่กรอกสาเหตุ = "ไม่ระบุสาเหตุ" */
function bdCauseCard(L, tag) {
  if (!L.length) return "";
  const key = x => String(causeText(x) || "").trim() || BD_NOCAUSE, rows = bdCount(L, key), mx = rows[0][1];
  const lastOf = a => a.reduce((m, x) => `${x.date || ""} ${x.time || ""}` > m ? `${x.date || ""} ${x.time || ""}` : m, "").split(" ")[0];
  return `<div class="card bdt-card bdt-pg bdt-cause"><div class="bd-h"><span class="bd-ic" style="--c:#dc2626">${I("alert")}</span><div><b>สาเหตุของปัญหานี้${tag ? " · " + esc(tag) : ""}</b><small>${L.length} ครั้ง · ${rows.length} สาเหตุ · คิดเป็น % ของปัญหานี้ทั้งหมด (ตามช่วงวันที่/กลุ่มที่เลือก)</small></div></div>
    <ul class="bdr-b bdt-pgl">${rows.map(([k, v]) => { const its = L.filter(x => key(x) === k), h = its.filter(x => x.impact === "hold").length, rr = bdCount(its, x => x.retort || BD_NORET), un = k === BD_NOCAUSE;
      return `<li class="bdt-row" data-bdx="${bdXReg(its, "cause")}" tabindex="0" role="button" title="แตะเพื่อดูรายการที่เกิดจากสาเหตุนี้"><div><span><b class="bdr-pgn" style="${un ? "color:#64748b" : ""}">${esc(k)}</b></span><em><b>${v}</b> ครั้ง · <b>${bdPct(v, L.length)}%</b>${h ? ` · Hold ${h}` : ""} · ล่าสุด ${dmy(lastOf(its))}</em></div>
        <i><u style="width:${Math.max(4, v / mx * 100)}%;background:${un ? "#94a3b8" : "#dc2626"}"></u></i>
        <p class="bdt-pgr">${rr.slice(0, 8).map(([r, n]) => `<span>${esc(r)}<b style="color:#dc2626">${n}</b></span>`).join("")}${rr.length > 8 ? `<span>+${rr.length - 8} หม้อ</span>` : ""}</p><div class="bdt-x"></div></li>`; }).join("")}</ul></div>`;
}
function bdProbTrend(cat) {
  BD.tcat = cat; BD._X = {}; BD._XN = 0; window.scrollTo(0, 0);
  const R = bdRange(), nm = catById(cat)?.name || "หัวข้อที่ถูกลบ", all = (BD._L && BD._L.length ? BD._L : bdItems(R.from, R.to)).filter(x => x.category === cat);
  const inGrp = x => BD.tgrp === "all" || (BD.tgrp === "PF1" || BD.tgrp === "PF2" ? x.plant === BD.tgrp : retPre(x.retort) === BD.tgrp);
  const cuOn = isCuCat(cat), allG = all.filter(inGrp), cuN = { gt: 0, le: 0, none: 0 }; if (cuOn) allG.forEach(x => cuN[cuKind(x)]++);
  const L = cuOn && BD.tcu !== "all" ? allG.filter(x => cuKind(x) === BD.tcu) : allG, tk = x => `${x.date || ""} ${x.time || ""}`;
  const by = new Map(); L.forEach(x => { const r = x.retort || BD_NORET; if (!by.has(r)) by.set(r, []); by.get(r).push(x); });
  let rets = [...by.entries()].sort((a, b) => b[1].length - a[1].length); const nAll = rets.length;
  if (BD.tscope === "top5") rets = rets.slice(0, 5);
  rets.sort(BD.tsort === "name" ? (a, b) => byRetort(a[0], b[0]) : BD.tsort === "latest" ? (a, b) => (tk(b[1].reduce((m, x) => tk(x) > tk(m) ? x : m)) < tk(a[1].reduce((m, x) => tk(x) > tk(m) ? x : m)) ? -1 : 1) : (a, b) => b[1].length - a[1].length || byRetort(a[0], b[0]));
  const days = []; for (let d = R.from; d <= R.to; d = addDays(d, 1)) days.push(d);
  const step = days.length > 60 ? 7 : 1, bk = []; for (let i = 0; i < days.length; i += step) bk.push([days[i], days[Math.min(days.length - 1, i + step - 1)]]);
  const lab = ([a, z]) => step === 1 ? dmy(a) : `${dmy(a)}–${dmy(z)}`;
  const series = rets.map(([r, xs], i) => ({ r, n: xs.length, color: BD_TCOL[i % BD_TCOL.length], data: bk.map(([a, z]) => xs.filter(x => x.date >= a && x.date <= z).length) })).filter(sr => !BD.hide.has(sr.r));
  const vis = rets.map(([r, xs], i) => ({ r, n: xs.length, color: BD_TCOL[i % BD_TCOL.length] }));
  const mx = Math.max(1, ...series.flatMap(s2 => s2.data)), hi2 = mx * 2, st = hi2 <= 6 ? 1 : Math.ceil(hi2 / 6), top = Math.ceil(hi2 / st) * st;  // แกนตั้งสูง 2 เท่าของค่ามากสุด เส้นไม่ดูแกว่ง
  const n = bk.length, PL = 70, PR = 30, PT = 24, PB = 84, W = Math.max(1400, n * 34 + PL + PR), H = 600;
  const X = i => PL + (n <= 1 ? (W - PL - PR) / 2 : i * (W - PL - PR) / (n - 1)), Y = v => PT + (H - PT - PB) * (1 - v / top);
  let g = ""; for (let v = 0; v <= top; v += st) g += `<line x1="${PL}" x2="${W - PR}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e8edf5"/><text x="${PL - 8}" y="${Y(v) + 4}" text-anchor="end" class="ax">${v}</text>`;
  g += `<line x1="${PL}" x2="${PL}" y1="${PT}" y2="${H - PB}" stroke="#94a3b8"/><line x1="${PL}" x2="${W - PR}" y1="${H - PB}" y2="${H - PB}" stroke="#94a3b8"/><text x="${PL - 8}" y="${PT - 6}" text-anchor="end" class="ax" font-weight="700">ครั้ง</text>`;
  bk.forEach((b, i) => { g += `<line x1="${X(i)}" x2="${X(i)}" y1="${H - PB}" y2="${H - PB + 4}" stroke="#94a3b8"/><text transform="translate(${X(i)},${H - PB + 16}) rotate(-40)" text-anchor="end" class="ax">${lab(b)}</text>`; });
  series.forEach(sr => { g += `<path fill="none" stroke="${sr.color}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" d="${smoothPath(sr.data.map((v, i) => [X(i), Y(v)]))}"/>`;
    g += sr.data.map((v, i) => `<circle cx="${X(i)}" cy="${Y(v)}" r="${v ? 4.5 : 2.6}" fill="${v ? sr.color : "#fff"}" stroke="${sr.color}" stroke-width="1.8"><title>${esc(sr.r)} · ${lab(bk[i])} · ${v} ครั้ง</title></circle>${v ? `<text x="${X(i)}" y="${Y(v) - 8}" text-anchor="middle" class="ax" style="fill:${sr.color}" font-weight="700">${v}</text>` : ""}`).join(""); });
  const seg = (id, opts, cur) => `<div class="seg bdt-seg" data-bdt="${id}">${opts.map(([v, l]) => `<button data-v="${v}" class="${cur === v ? "on" : ""}">${l}</button>`).join("")}</div>`;
  const cuTot = cuN.gt + cuN.le + cuN.none, cuSeg = cuOn ? `<span class="bdt-l">ชนิด Come up เกิน</span>${seg("cu", [["all", `ทั้งหมด ${cuTot}`], ["gt", `> ${CU_MIN} นาที · ${cuN.gt} ครั้ง (${bdPct(cuN.gt, cuTot)}%)`], ["le", `≤ ${CU_MIN} นาที · ${cuN.le} ครั้ง (${bdPct(cuN.le, cuTot)}%)`], ...(cuN.none ? [["none", `ไม่ระบุเวลา · ${cuN.none}`]] : [])], BD.tcu)}` : "";
  const pgCards = cuOn && BD.tcu === "all" ? ["gt", "le", "none"].map(k => bdPgCard(allG.filter(x => cuKind(x) === k), [], CU_LBL[k])).join("") : bdPgCard(L, rets.map(r => r[0]), cuOn ? CU_LBL[BD.tcu] : "");
  $("#main").innerHTML = `<div class="bd bdt"><div class="bdt-head"><button type="button" class="bdt-back" data-bdtback>‹ กลับ Dashboard</button>
      <div><b>แนวโน้มปัญหา: ${esc(nm)}</b><span>${dmy(R.from)} – ${dmy(R.to)}${BD.plant !== "all" ? " · " + esc(BD.plant) : ""} · รวม ${L.length} ครั้ง · ${nAll} หม้อ${step > 1 ? " · จุดละ 7 วัน" : " · จุดละ 1 วัน"}</span></div></div>
    <div class="bdt-f"><span class="bdt-l">แสดง</span>${seg("scope", [["top5", "Top 5 หม้อ"], ["all", "หม้อทั้งหมด"]], BD.tscope)}<span class="bdt-l">กลุ่ม</span>${seg("grp", BD_TGRPS, BD.tgrp)}<span class="bdt-l">เรียง</span>${seg("sort", BD_TSORTS, BD.tsort)}${cuSeg}</div>
    <div class="card bdt-card">${series.length || vis.length ? `<div class="bdt-leg">${vis.map(v => `<button type="button" data-bdth="${esc(v.r)}" class="${BD.hide.has(v.r) ? "off" : ""}"><i style="background:${v.color}"></i>${esc(v.r)} <b>${v.n}</b></button>`).join("")}</div>
      <div class="bdt-sc"><svg viewBox="0 0 ${W} ${H}" style="width:100%;min-width:${W}px;height:auto">${g}</svg></div>` : `<p class="bd-empty">ไม่มีข้อมูลในช่วง/กลุ่มนี้</p>`}</div>${pgCards}${bdCauseCard(L, cuOn ? CU_LBL[BD.tcu] : "")}</div>`;
  $("#main").onclick = e => {
    if (e.target.closest("[data-bdtback]")) { BD.tcat = ""; BD.tcu = "all"; BD.hide.clear(); viewBoard(); window.scrollTo(0, 0); return; }
    const bi = e.target.closest(".bdt-x [data-bdi]"); if (bi) { showItem(bi.dataset.bdi); return; }
    const xr = e.target.closest(".bdt-row"); if (xr && !e.target.closest(".bdt-x")) { const on = xr.classList.toggle("open"), bx = xr.querySelector(".bdt-x"); if (on && bx && !bx.innerHTML) bx.innerHTML = bdXList(xr.dataset.bdx); return; }
    const h = e.target.closest("[data-bdth]"); if (h) { const r = h.dataset.bdth; BD.hide.has(r) ? BD.hide.delete(r) : BD.hide.add(r); bdProbTrend(cat); return; }
    const b = e.target.closest(".bdt-f [data-v]"); if (!b) return; const k = b.parentElement.dataset.bdt; BD[{ scope: "tscope", grp: "tgrp", sort: "tsort", cu: "tcu" }[k]] = b.dataset.v; BD.hide.clear(); bdProbTrend(cat); };
  $("#main").onchange = null;
}
function viewBoard() {
  if (BD.tcat) return bdProbTrend(BD.tcat);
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
  }
  $("#main").innerHTML = `<div class="bd">
    <div class="bd-head"><div><b>Dashboard</b><span>สรุปปัญหา Retort · ${rangeTxt}${BD.plant !== "all" ? " · " + esc(BD.plant) : ""} · เทียบกับช่วงก่อนหน้า (${dmy(R.pfrom)} – ${dmy(R.pto)})</span></div>
      <div class="bd-f">${seg("range", [["1", "วันนี้"], ["7", "7 วัน"], ["30", "30 วัน"], ["90", "90 วัน"], ["custom", "เลือกวันที่"]], BD.range)}${BD.range === "custom" ? `<span class="bd-dates"><input type="date" id="bdF" value="${esc(R.from)}" max="${todayISO()}" aria-label="ตั้งแต่วันที่"><span>ถึง</span><input type="date" id="bdT" value="${esc(R.to)}" max="${todayISO()}" aria-label="ถึงวันที่"></span>` : ""}${seg("plant", [["all", "ทุก Plant"], ...plantsList().map(p => [p, p])], BD.plant)}<span class="bd-sortw"><span class="bd-sortl">เรียงอันดับ</span>${seg("sort", BD_SORTS, BD.sort)}</span></div></div>
    ${bdKpis(L, P, R)}
    ${notes.length ? `<div class="card bd-notes"><div class="bd-h"><span class="bd-ic" style="--c:#f97316">${I("spark")}</span><div><b>สรุปสั้น ๆ</b><small>ระบบสรุปจากข้อมูลในช่วงนี้</small></div></div><ul>${notes.map(t => `<li>${t}</li>`).join("")}</ul></div>` : ""}
    <div class="bd-grid">
      ${bdProblems(L, catRows, catPrev, n, bdLast(x => x.category))}
      ${bdHold(L, P, R)}
      ${bdRunRank(L, R)}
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
  $("#main").onclick = e => { const kb = e.target.closest("[data-bdkind]"); if (kb) { const D = dashState(); D.kind = kb.dataset.bdkind; saveDash(); S.view = "analyze"; render(); return; }
    if (e.target.closest("[data-bdop]")) { bdOnePage(); return; } if (e.target.closest("[data-bhtx]")) { bhtExpand(); return; } const rb = e.target.closest("[data-bdret]"); if (rb) { bdRetDetail(rb.dataset.bdret, rb.dataset.bdcat, ((rb.closest(".bdp-col, .bht, .bht-c") || {}).className || "").match(/\br(\d)\b/)?.[1]); return; }
    const pb = e.target.closest("[data-bdprob]"); if (pb) { BD.tcu = "all"; bdProbTrend(pb.dataset.bdprob); return; }
    const b = e.target.closest(".bd-seg [data-v]"); if (!b) return; const k = b.parentElement.dataset.bd;
    BD[k] = b.dataset.v; lsSet("rt_bd_" + k, BD[k]);
    if (k === "range" && BD.range === "custom" && !(BD.from && BD.to)) { BD.to = todayISO(); BD.from = addDays(BD.to, -29); lsSet("rt_bd_from", BD.from); lsSet("rt_bd_to", BD.to); }
    viewBoard(); };
  $("#main").onchange = e => { if (e.target.id !== "bdF" && e.target.id !== "bdT") return; const v = e.target.value; if (!v) return;
    BD[e.target.id === "bdF" ? "from" : "to"] = v; if (BD.from > BD.to) [BD.from, BD.to] = [BD.to, BD.from]; lsSet("rt_bd_from", BD.from); lsSet("rt_bd_to", BD.to); viewBoard(); };
}

/* การ์ดต่อกันแนวตั้ง (masonry): แถวกริดสูง 2px · การ์ดกินแถวตามความสูงจริง → ไม่มีช่องว่างใต้การ์ดที่สั้นกว่า · ลำดับซ้าย→ขวาเหมือนเดิม */
let BD_LT = 0, BD_RO = null;
/* ===== แนวโน้มการ Hold สินค้า: พื้นที่ไล่สี = จำนวนที่ Hold · แท่ง = จำนวนครั้ง · เส้นประ = ช่วงก่อนหน้า ===== */
// Infographic: 5 หม้อที่ Hold บ่อยสุด · แต่ละหม้อ = ปัญหาที่ทำให้ Hold + สาเหตุหลัก · แตะเพื่อดูรายละเอียดหม้อ
// Infographic: 5 หม้อที่พบปัญหามากที่สุด · แต่ละหม้อ = ปัญหาหลัก + สาเหตุ · แตะเพื่อดูรายละเอียดหม้อ
/* ตัวเลขสรุปด้านบน (แบบหน้าวิเคราะห์): ปัญหาทั้งหมด · แยกประเภท · เวลาที่เสียไป · Hold สินค้า · เทียบกับช่วงก่อนหน้า */
function bdKpis(L, P, R) {
  const n = L.length, days = new Set(L.map(x => x.date)).size, nGen = L.filter(x => kindOf(x) === "gen").length, nIR = n - nGen;
  const withDur = L.filter(x => num(x.duration) != null), mins = Math.round(withDur.reduce((a, x) => a + num(x.duration), 0)), pmins = Math.round(P.reduce((a, x) => a + (num(x.duration) || 0), 0));
  const H = L.filter(x => x.impact === "hold"), hq = H.reduce((a, x) => a + (+x.holdQty || 0), 0), wait = reportGroups(L.filter(x => kindOf(x) === "ir" && !x.approvedBy)).length;
  const dl = []; for (let d = R.from; d <= R.to; d = addDays(d, 1)) dl.push(d);
  const daily = dl.map(d => L.filter(x => x.date === d).length);
  const spark = (() => { const mx = Math.max(1, ...daily), w = 120, h = 34, k = daily.length; if (k < 2) return "";
    const pts = daily.map((v, i) => `${(i / (k - 1) * w).toFixed(1)},${(h - 2 - v / mx * (h - 6)).toFixed(1)}`);
    return `<svg class="kp-sp" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><path d="M0,${h} L${pts.join(" L")} L${w},${h} Z" fill="rgba(239,68,68,.16)"/><path d="M${pts.join(" L")}" fill="none" stroke="#ef4444" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>`; })();
  const kpi = (cls, ic, lab, val, unit, sub, extra = "") => `<div class="kp ${cls}"><div class="kp-h"><span class="kp-ic">${I(ic)}</span><small>${lab}</small></div><b>${val}<i>${unit}</i></b><span class="kp-s">${sub}</span>${extra}</div>`;
  return `<div class="kps bd-kps">
    ${kpi("k1", "alert", "ปัญหาทั้งหมด", n, "ครั้ง", `เฉลี่ย ${(n / dl.length).toFixed(1)} ครั้ง/วัน · พบ ${days}/${dl.length} วัน ${bdChg(n, P.length)}`, spark)}
    <div class="kp ksplit"><div class="kp-h"><span class="kp-ic">${I("list")}</span><small>แยกประเภท</small></div>
      <div class="ks"><button type="button" data-bdkind="gen"><b>${nGen}</b><span>ปัญหาทั่วไป</span></button><button type="button" data-bdkind="ir" class="ir"><b>${nIR}</b><span>IR</span></button></div>
      <span class="kp-s">ทั่วไป ${bdPct(nGen, n)}% · IR ${bdPct(nIR, n)}%</span></div>
    ${kpi("k2", "clock", "เวลาที่เสียไป", mins.toLocaleString(), "นาที", (withDur.length ? `≈ ${(mins / 60).toFixed(1)} ชม. · เฉลี่ย ${Math.round(mins / withDur.length)} นาที/ครั้ง` : "ยังไม่มีการกรอกระยะเวลา") + ` ${bdChg(mins, pmins)}`)}
    ${kpi(H.length ? "k5 bad" : "k5", "alert", "Hold สินค้า", H.length, "ครั้ง", hq ? `จำนวนรวม <b>${hq.toLocaleString()}</b>` : "ไม่มีจำนวนที่ Hold")}
  </div>`;
}
/* หม้อที่มีรอบเกิดปัญหามากที่สุด (แบบหน้าวิเคราะห์) · นับรอบที่มีปัญหา (รอบเดียวหลายปัญหา = 1 รอบ) ÷ จำนวนรอบที่ใส่ไว้ */
function bdRunRank(L, R) {
  const key = R.from + R.to, head = sub => `<div class="bd-h"><span class="bd-ic" style="--c:#1e293b">${I("grid")}</span><div><b>หม้อที่มีรอบเกิดปัญหามากที่สุด</b><small>${sub}</small></div></div>`;
  if (RUNS.key !== key) {
    if (!RUNS.busy) { RUNS.busy = true; api(`/api/retort/runs?from=${R.from}&to=${R.to}`).then(r => { RUNS.items = r.items || []; RUNS.key = key; })
      .catch(() => { RUNS.items = []; RUNS.key = key; }).finally(() => { RUNS.busy = false; if (S.view === "board" && $("#bdRun")) { const y = scrollY; viewBoard(); scrollTo(0, y); } }); }
    return `<div class="card bd-card bd-run" id="bdRun">${head("กำลังโหลดจำนวนรอบ…")}</div>`;
  }
  const RR = runsDaily(RUNS.items), runN = {}; Object.entries(RR).forEach(([k, v]) => { const r = k.split("|")[1]; runN[r] = (runN[r] || 0) + v; });
  const rows = [...new Set(L.map(x => x.retort).filter(Boolean))].map(k => [k, probRunsCapped(L.filter(x => x.retort === k && RR[prodDate(x) + "|" + k] != null), RR).total]).filter(r => r[1] > 0).sort((a, b) => b[1] - a[1]);
  if (!rows.length) return `<div class="card bd-card bd-run" id="bdRun">${head("Top 10 · เรียงตามจำนวนรอบที่มีปัญหา")}<p class="bd-empty">${Object.keys(RR).length ? "ไม่พบรอบที่มีปัญหาในช่วงนี้" : "ยังไม่ได้ใส่จำนวนรอบในช่วงนี้ (หน้า รอบหม้อ)"}</p></div>`;
  const mx = rows[0][1], tot = rows.reduce((a, r) => a + r[1], 0);
  return `<div class="card bd-card bd-run" id="bdRun">${head("Top 10 · เรียงตามจำนวนรอบที่มีปัญหา (รอบเดียวหลายปัญหา = 1 รอบ) · แตะเพื่อดูรายละเอียดหม้อ")}
    <div class="rk-l">${rows.slice(0, 10).map(([k, v], i) => { const A = L.filter(x => x.retort === k), top = bdCount(A, x => x.category)[0], nr = runN[k] || 0, pc = nr ? v / nr * 100 : null;
      return `<button type="button" class="rk ${i < 3 ? "top" : ""}" data-bdret="${esc(k)}" data-bdcat="${esc(top ? top[0] : "")}" style="--rc:#1b2a41"><em>${i + 1}</em>
        <span class="nm"><b>${esc(k)}</b><small>${esc((A[0] || {}).plant || "")}${top ? ` · บ่อยสุด: ${esc(catById(top[0])?.name || "-")}` : ""}</small>
          <span class="rk-run"><b>${nr ? nr.toLocaleString() : "–"}</b> รอบ · มีปัญหา <b>${v}</b> รอบ${pc != null ? ` · <b class="${pc >= 20 ? "hi" : pc >= 10 ? "md" : "lo"}">${pc < 10 && pc > 0 ? pc.toFixed(1) : Math.round(pc)}%</b>` : ""}</span></span>
        <span class="tr"><i style="width:${Math.max(3, v / mx * 100)}%"></i></span><span class="v">${v}<small>${Math.round(v / tot * 100)}%</small></span></button>`; }).join("")}</div>
    <p class="bd-rn">% = รอบที่มีปัญหา ÷ จำนวนรอบของหม้อในช่วงนี้ · นับเฉพาะวันที่ใส่จำนวนรอบแล้ว</p></div>`;
}
// จำนวนที่ Hold รวม (แยกตามหน่วย) เช่น "1,200 ถาด · 30 ลัง"
function bdHoldQty(H) {
  const m = new Map(); let nq = 0; H.forEach(x => { const q = +x.holdQty || 0; if (!q) { nq++; return; } const u = x.holdUnit || ""; m.set(u, (m.get(u) || 0) + q); });
  const t = [...m.entries()].sort((a, b) => b[1] - a[1]).map(([u, q]) => `${q.toLocaleString()}${u ? " " + esc(u) : ""}`).join(" · ");
  return t ? `รวม ${t}${nq ? ` <s>(+${nq} ไม่ระบุ)</s>` : ""}` : "ไม่ระบุจำนวน";
}
function bdHoldTop(L, q, fmt, PV) {
  L = L.filter(x => x.retort); const RG = bdRange(), DAY = 864e5, d0 = new Date(RG.from), nd = Math.max(1, Math.round((new Date(RG.to) - d0) / DAY) + 1), pv = bdCount((PV || []).filter(x => x.retort), x => x.retort), pvm = new Map(pv); const RA = bdCount(L, x => x.retort), R = RA.slice(0, 5); if (!R.length) return "";
  const mx = R[0][1];
  const card = ([ret, n], i) => { const A = L.filter(x => x.retort === ret), Hd = A.filter(x => x.impact === "hold");
    const P = bdCount(A, x => x.category).slice(0, 3);
    const tk = x => `${x.date || ""} ${x.time || ""}`, rec = [...A].sort((p, r) => tk(r) < tk(p) ? -1 : 1).slice(0, 1), last = rec[0], sh = bdCount(A, x => x.shift).sort((p, r) => String(p[0]).localeCompare(String(r[0])));
    const pn = pvm.get(ret) || 0, chg = pn ? Math.round((n - pn) / pn * 100) : null, nc = A.filter(x => !causeText(x)).length;
    const days = new Array(nd).fill(0); A.forEach(x => { const k = Math.round((new Date(x.date) - d0) / DAY); if (k >= 0 && k < nd) days[k]++; });
    const dm = Math.max(1, ...days), sp = days.map((v, k) => `${(k / Math.max(1, nd - 1) * 100).toFixed(1)},${(28 - v / dm * 26).toFixed(1)}`).join(" "), spd = smoothPath(sp.split(" ").map(q => q.split(",").map(Number)));
    const pg = bdCount(A.filter(x => pgNorm(x.program)), x => pgNorm(x.program)).slice(0, 2), worst = days.indexOf(dm);
    const prob = ([c, v]) => { const C = bdCount(A.filter(x => x.category === c), x => causeText(x) || BD_NOCAUSE).slice(0, 1);
      return `<li><div><b>${esc(catById(c)?.name || "หัวข้อที่ถูกลบ")}</b><em>${v}<s> ครั้ง · ${bdPct(v, n)}%</s></em></div><i><u style="width:${v / n * 100}%"></u></i>
        <small>${C.map(([k, m]) => `<span><t>${esc(k)}</t><s>${m}</s></span>`).join("")}</small></li>`; };
    return `<button type="button" class="bht r${i + 1}" data-bdret="${esc(ret)}" data-bdcat="${esc(P[0][0])}" style="animation-delay:${i * 70}ms">
      <div class="bht-h"><span class="bht-n">${i + 1}</span><div><b>${esc(ret)}</b><small>${n} ครั้ง · ${bdCount(A, x => x.category).length} หัวข้อ</small></div>
        <svg class="bht-g" viewBox="0 0 36 36"><circle cx="18" cy="18" r="15" class="t"/><circle cx="18" cy="18" r="15" class="p" pathLength="100" stroke-dasharray="${Math.round(n / L.length * 100)} 100"/><text x="18" y="21.5">${Math.round(n / L.length * 100)}%</text></svg></div>
      <i class="bht-bar"><u style="width:${n / mx * 100}%"></u></i>
      <div class="bht-st"><span class="${Hd.length ? "hd" : ""}"><small>Hold</small><b>${Hd.length} ครั้ง</b></span>${Hd.length ? `<span class="w hq"><small>จำนวนที่ Hold</small><b>${bdHoldQty(Hd)}</b></span>` : ""}<span class="w"><small>แยกกะ</small><b>${sh.map(([k, v]) => `${esc(k)} ${v}`).join(" · ") || "-"}</b></span><span><small>ล่าสุด</small><b>${last ? dmy(last.date).slice(0, 5) : "-"}</b></span></div>
      <div class="bht-tr"><span class="${chg == null ? "" : chg > 0 ? "up" : chg < 0 ? "dn" : ""}">${chg == null ? "ช่วงก่อนไม่มี" : chg === 0 ? "เท่าช่วงก่อน" : `${chg > 0 ? "▲" : "▼"} ${Math.abs(chg)}% จากช่วงก่อน (${pn})`}</span><span>เฉลี่ย <b>${(n / nd).toFixed(1)}</b> ครั้ง/วัน</span></div>
      <svg class="bht-sp" viewBox="0 0 100 30" preserveAspectRatio="none"><path d="${spd} L100,30 L0,30Z" class="a"/><path d="${spd}" class="l"/></svg>
      <small class="bht-pk">วันที่พบมากสุด <b>${dmy(addDays(RG.from, worst))}</b> (${dm} ครั้ง)${nc ? ` · ไม่ระบุสาเหตุ <b>${nc}</b>` : ""}</small>
      <ul>${P.map(prob).join("")}</ul>
      ${pg.length ? `<div class="bht-pg"><small>โปรแกรมที่พบบ่อย</small>${pg.map(([k, v]) => `<span>${esc(pgTxt(k))} <s>×${v}</s></span>`).join("")}</div>` : ""}
      ${rec.length ? `<div class="bht-rc"><small>พบล่าสุด</small>${rec.map(x => `<span><b>${dmy(x.date)} ${esc(x.time || "")}</b> ${esc(catById(x.category)?.name || "")}${x.impact === "hold" ? ' <em>Hold</em>' : ""}<i>${esc([causeText(x) || BD_NOCAUSE, x.action ? "แก้ไข: " + x.action : ""].filter(Boolean).join(" · "))}</i></span>`).join("")}</div>` : ""}</button>`; };
  return `<div class="bht-w"><div class="bht-t"><b>${I("target")}5 หม้อที่พบปัญหามากที่สุด</b><small>ปัญหาหลัก · สาเหตุ · % = สัดส่วนของปัญหาทั้งหมด · แตะเพื่อดูรายละเอียดหม้อ</small><button type="button" class="bht-x" data-bhtx="1">${I("expand")}ขยาย</button></div>
    <div class="bht-g5">${R.map(card).join("")}</div>${bhtSearch(L, RA)}</div>`;
}
// ค้นหาหม้ออื่น (นอกจาก 5 อันดับแรก): พิมพ์ชื่อหม้อ → แตะเพื่อเปิดรายละเอียดหม้อ
function bhtSearch(L, RA) {
  const chip = ([ret, n], i) => { const top = bdCount(L.filter(x => x.retort === ret), x => x.category)[0][0];
    return `<button type="button" class="bht-c${i < 5 ? " r" + (i + 1) : ""}" data-bdret="${esc(ret)}" data-bdcat="${esc(top)}" data-k="${esc(String(ret).toLowerCase())}"${i < 5 ? " hidden" : ""}><s>#${i + 1}</s>${esc(ret)}<b>${n}</b></button>`; };
  return `<div class="bht-sr"><div class="bht-sh"><label>${I("search")}<input type="search" data-bhts placeholder="ค้นหาหม้ออื่น เช่น RC12" autocomplete="off"></label><small>${RA.length > 5 ? `หม้ออื่นอีก ${RA.length - 5} หม้อ · เรียงตามจำนวนปัญหา` : "มีแค่หม้อใน 5 อันดับแรก · พิมพ์เพื่อค้นหา"}</small></div>
    <div class="bht-cs">${RA.map(chip).join("")}<p class="bht-no" hidden>ไม่พบหม้อนี้ในช่วงที่เลือก</p></div></div>`;
}
document.addEventListener("input", e => { const q = e.target.closest && e.target.closest("[data-bhts]"); if (!q) return;
  const w = q.closest(".bht-sr"), v = q.value.trim().toLowerCase(); let n = 0;
  w.querySelectorAll(".bht-c").forEach((b, i) => { const on = v ? b.dataset.k.includes(v) : i >= 5; b.hidden = !on; if (on) n++; });
  w.querySelector(".bht-no").hidden = n > 0 || !v; });
// One Page Summary: สรุปการ Hold ทั้งหน้า (KPI · กราฟ · 5 หม้อที่ Hold บ่อย) · พิมพ์ / บันทึก PDF ได้ 1 หน้า A4 แนวนอน
// ขยาย 5 หม้อที่พบปัญหามากที่สุด เต็มจอ (การ์ดใหญ่ อ่านง่าย · แตะการ์ดเพื่อดูรายละเอียดหม้อ)
function bhtExpand() {
  const L = (BD._L || []).filter(x => x.retort), R = bdCount(L, x => x.retort).slice(0, 5); if (!R.length) return;
  const RG = bdRange(), ov = document.createElement("div"); ov.id = "bhtX";
  ov.innerHTML = `<div class="op-bar"><b>5 หม้อที่พบปัญหามากที่สุด · ${dmy(RG.from)} – ${dmy(RG.to)}</b><span></span><button type="button" class="ghost sm" data-bhtc>${I("x")}ปิด</button></div>
    <div class="bhtx-b">${R.map(([r, n], i) => `<section class="bhtx-p" data-i="${i}"><div class="bhtx-rk r${i + 1}"><b>${i + 1}</b><span>${n} ครั้ง</span></div><div class="bhtx-d bdr"></div></section>`).join("")}</div>`;
  document.body.appendChild(ov); document.body.classList.add("op-on");
  ov.querySelectorAll(".bhtx-p").forEach((sec, i) => { const ret = R[i][0], cat = bdCount(L.filter(x => x.retort === ret), x => x.category)[0][0]; bdRetDetail(ret, cat, i + 1, sec.querySelector(".bhtx-d")); });
  const close = () => { ov.remove(); document.body.classList.remove("op-on"); document.removeEventListener("keydown", esc1); };
  const esc1 = e => { if (e.key === "Escape" && !$("#modalRoot").innerHTML) close(); }; document.addEventListener("keydown", esc1);
  ov.querySelector("[data-bhtc]").onclick = close;
}
function bdOnePage() {
  const src = document.querySelector("#main .bd-hold"); if (!src) return;
  const R = bdRange(), c = src.cloneNode(true); c.querySelectorAll(".bd-h, .bdh-ov").forEach(e => e.remove());
  c.querySelectorAll("[data-bdret]").forEach(b => b.removeAttribute("data-bdret"));
  const ov = document.createElement("div"); ov.id = "bdOP";
  ov.innerHTML = `<div class="op-bar"><b>One Page Summary · การ Hold สินค้า</b><span></span><button type="button" class="pri sm" data-op="p">${I("printer")}พิมพ์ / PDF</button><button type="button" class="ghost sm" data-op="x">${I("x")}ปิด</button></div>
    <div class="op-page"><header><div><small>Retort Analysis · One Page Summary</small><h1>สรุปการ Hold สินค้า</h1></div>
      <div class="op-meta"><b>${dmy(R.from)} – ${dmy(R.to)}</b><span>${esc(BD.plant && BD.plant !== "all" ? "พื้นที่ " + BD.plant : "ทุก Plant")} · พิมพ์ ${dmy(todayISO())} ${new Date().toTimeString().slice(0, 5)}</span></div></header>
      <div class="op-body"></div></div>`;
  ov.querySelector(".op-body").appendChild(c); document.body.appendChild(ov); document.body.classList.add("op-on");
  ov.onclick = e => { const b = e.target.closest("[data-op]"); if (!b) return; if (b.dataset.op === "p") window.print(); else { ov.remove(); document.body.classList.remove("op-on"); } };
}
function bdHold(L, P, R) {
  const H = L.filter(x => x.impact === "hold"), HP = P.filter(x => x.impact === "hold"), q = x => +x.holdQty || 0;
  const days = []; for (let d = R.from; d <= R.to; d = addDays(d, 1)) days.push(d);
  // ช่วงสั้น = รายวัน · ≤ 120 วัน = รายสัปดาห์ · ยาวกว่านั้น = รายเดือน
  const mode = days.length <= 31 ? "d" : days.length <= 120 ? "w" : "m", step = mode === "d" ? 1 : mode === "w" ? 7 : 30;
  const B = []; for (let i = 0; i < days.length; i += step) B.push({ a: days[i], z: days[Math.min(days.length - 1, i + step - 1)] });
  if (mode === "m") { B.length = 0; let cur = ""; days.forEach(d => { const m = d.slice(0, 7); if (m !== cur) { cur = m; B.push({ a: d, z: d }); } else B[B.length - 1].z = d; }); }
  const off = (a, b) => Math.round((new Date(b + "T00:00:00") - new Date(a + "T00:00:00")) / 864e5);
  const shift = off(R.pfrom || R.from, R.from);
  B.forEach(b => { const I = H.filter(x => x.date >= b.a && x.date <= b.z), pa = addDays(b.a, -shift), pz = addDays(b.z, -shift), IP = HP.filter(x => x.date >= pa && x.date <= pz);
    b.n = I.length; b.q = I.reduce((s, x) => s + q(x), 0); b.pq = IP.reduce((s, x) => s + q(x), 0); b.ret = bdCount(I, x => x.retort).slice(0, 3); });
  const tq = H.reduce((s, x) => s + q(x), 0), tpq = HP.reduce((s, x) => s + q(x), 0), units = bdCount(H.filter(x => x.holdUnit), x => x.holdUnit), unit = units[0]?.[0] || "หน่วย";
  const fmt = v => Number(Math.round(v)).toLocaleString();
  const head = `<div class="bd-h"><span class="bd-ic" style="--c:#f59e0b">${I("alert")}</span><div><b>แนวโน้มการ Hold สินค้า</b><small>${mode === "d" ? "รายวัน" : mode === "w" ? "รายสัปดาห์" : "รายเดือน"} · พื้นที่ = จำนวนที่ Hold · แท่ง = จำนวนครั้ง · เส้นประ = ช่วงก่อนหน้า</small></div><button type="button" class="bdh-op" data-bdop="1">${I("doc")}One Page Summary</button></div>`;
  if (!H.length && !HP.length) return `<div class="card bd-card bd-hold">${head}<div class="bdh-zero"><b>ไม่มีการ Hold สินค้าในช่วงนี้</b><span>เยี่ยมมาก ✓ สินค้าไม่ถูกกระทบจากปัญหา Retort</span></div></div>`;
  const ak = R.from + R.to + (BD.plant || ""), an = BD._hak !== ak; BD._hak = ak;  // วาดแบบเคลื่อนไหวครั้งแรกเท่านั้น (ข้อมูลอัปเดตสด → ไม่วาดซ้ำ)
  const W = 900, Ht = 280, pl = 52, pr = 40, pt = 26, pb = 34, cw = W - pl - pr, ch = Ht - pt - pb;
  const mq = Math.max(1, ...B.map(b => Math.max(b.q, b.pq))), nice = v => { const e = 10 ** Math.floor(Math.log10(v)), f = v / e; return ([1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(k => k >= f - 1e-9)) * e; }, yq = nice(mq * 1.08);
  const mn = Math.max(1, ...B.map(b => b.n)), yn = Math.max(2, Math.ceil(mn * 1.25));
  const X = i => pl + (B.length === 1 ? cw / 2 : i * cw / (B.length - 1)), Yq = v => pt + ch - v / yq * ch, Yn = v => pt + ch - v / yn * ch * .55;
  const path = vals => { const P = vals.map((v, i) => [X(i), Yq(v)]); if (P.length === 1) return `M${P[0][0] - 20},${P[0][1]}L${P[0][0] + 20},${P[0][1]}`;
    let d = `M${P[0][0]},${P[0][1]}`; for (let i = 0; i < P.length - 1; i++) { const p0 = P[i - 1] || P[i], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2] || p2;
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, Math.min(pt + ch, p1[1] + (p2[1] - p0[1]) / 6)], c2 = [p2[0] - (p3[0] - p1[0]) / 6, Math.min(pt + ch, p2[1] - (p3[1] - p1[1]) / 6)];
      d += `C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`; } return d; };
  const line = path(B.map(b => b.q)), area = `${line}L${X(B.length - 1)},${pt + ch}L${X(0)},${pt + ch}Z`, prev = path(B.map(b => b.pq));
  const bw = Math.max(4, Math.min(26, cw / B.length * .45));
  const grid = [0, .25, .5, .75, 1].map(f => `<line x1="${pl}" x2="${W - pr}" y1="${Yq(yq * f)}" y2="${Yq(yq * f)}" class="g"/><text x="${pl - 8}" y="${Yq(yq * f) + 4}" class="ya">${fmt(yq * f)}</text>`).join("");
  const lab = b => mode === "m" ? ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."][+b.a.slice(5, 7) - 1] : dmy(b.a).slice(0, 5);
  const every = Math.ceil(B.length / 10), xl = B.map((b, i) => i % every && i !== B.length - 1 ? "" : `<text x="${X(i)}" y="${Ht - 10}" class="xa">${lab(b)}</text>`).join("");
  const bars = B.map((b, i) => b.n ? `<rect x="${X(i) - bw / 2}" y="${Yn(b.n)}" width="${bw}" height="${pt + ch - Yn(b.n)}" rx="${Math.min(6, bw / 2)}" class="bar" style="animation-delay:${(i * 25)}ms"/>` : "").join("");
  const pk = B.reduce((m, b, i) => b.q > B[m].q ? i : m, 0), pkb = B[pk];
  const dots = B.map((b, i) => b.q ? `<circle cx="${X(i)}" cy="${Yq(b.q)}" r="${i === pk ? 6 : 3.5}" class="${i === pk ? "pk" : "dt"}"/>` : "").join("");
  const pkLab = pkb.q ? `<g class="pkl"><rect x="${Math.min(W - pr - 130, Math.max(pl, X(pk) - 65))}" y="${Math.max(2, Yq(pkb.q) - 38)}" width="130" height="24" rx="12"/><text x="${Math.min(W - pr - 65, Math.max(pl + 65, X(pk)))}" y="${Math.max(2, Yq(pkb.q) - 38) + 16}">สูงสุด ${fmt(pkb.q)} ${esc(unit)}</text></g>` : "";
  const svg = `<svg viewBox="0 0 ${W} ${Ht}" class="bdh-svg ${an ? "an" : ""}" role="img" aria-label="กราฟแนวโน้มการ Hold">
    <defs><linearGradient id="bdhA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f97316" stop-opacity=".55"/><stop offset=".6" stop-color="#fb923c" stop-opacity=".18"/><stop offset="1" stop-color="#fdba74" stop-opacity="0"/></linearGradient>
      <linearGradient id="bdhL" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f59e0b"/><stop offset=".5" stop-color="#f97316"/><stop offset="1" stop-color="#dc2626"/></linearGradient>
      <linearGradient id="bdhB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6366f1" stop-opacity=".55"/><stop offset="1" stop-color="#6366f1" stop-opacity=".08"/></linearGradient>
      <filter id="bdhG" x="-10%" y="-30%" width="120%" height="160%"><feGaussianBlur stdDeviation="5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
    ${grid}${bars}<path d="${prev}" class="pv"/><path d="${area}" fill="url(#bdhA)" class="ar"/><path d="${line}" class="ln" pathLength="1000" filter="url(#bdhG)"/>${dots}${pkLab}${xl}</svg>`;
  const cols = B.map((b, i) => { const L1 = i ? (X(i - 1) + X(i)) / 2 : pl - 10, R1 = i < B.length - 1 ? (X(i) + X(i + 1)) / 2 : W - pr + 10;
    return `<div class="bdh-c ${i > B.length / 2 ? "lf" : ""}" style="left:${L1 / W * 100}%;width:${(R1 - L1) / W * 100}%" tabindex="0"><i style="left:${(X(i) - L1) / (R1 - L1) * 100}%"></i>
      <div class="bdh-tip"><b>${b.a === b.z ? dmy(b.a) : `${dmy(b.a)} – ${dmy(b.z)}`}</b><span><em class="o"></em>Hold <strong>${fmt(b.q)}</strong> ${esc(unit)}</span><span><em class="v"></em><strong>${b.n}</strong> ครั้ง</span>
      <span><em class="p"></em>ช่วงก่อน ${fmt(b.pq)}</span>${b.ret.length ? `<small>${b.ret.map(([r, v]) => `${esc(r)} ×${v}`).join(" · ")}</small>` : ""}</div></div>`; }).join("");
  const chg = tpq ? Math.round((tq - tpq) / tpq * 100) : null;
  const topR = bdCount(H, x => x.retort).slice(0, 3), topC = bdCount(H, x => x.category).slice(0, 3);
  const stat = (lab, val, sub, cls) => `<div class="bdh-k ${cls || ""}"><small>${lab}</small><b>${val}</b><span>${sub}</span></div>`;
  return `<div class="card bd-card bd-hold">${head}
    <div class="bdh-ks">${stat("จำนวนที่ Hold รวม", `${fmt(tq)} <i>${esc(unit)}</i>`, chg == null ? "ช่วงก่อนไม่มี Hold" : chg === 0 ? "เท่าช่วงก่อน" : `${chg > 0 ? "▲" : "▼"} ${Math.abs(chg)}% จากช่วงก่อน`, chg > 0 ? "up" : chg < 0 ? "dn" : "")}
      ${stat("ครั้งที่ Hold", `${H.length} <i>ครั้ง</i>`, `ช่วงก่อน ${HP.length} ครั้ง`)}
      ${stat("เฉลี่ยต่อครั้ง", `${fmt(H.length ? tq / H.length : 0)} <i>${esc(unit)}</i>`, units.length > 1 ? `หลายหน่วย: ${units.map(u => esc(u[0])).join(", ")}` : "ต่อการ Hold 1 ครั้ง")}
      ${stat("หม้อที่ Hold บ่อย", topR.length ? esc(topR[0][0]) : "-", topR.length ? topR.map(([r, v]) => `${esc(r)} ${v}`).join(" · ") : "ไม่มี")}</div>
    <div class="bdh-wrap">${svg}<div class="bdh-ov">${cols}</div></div>
    <div class="bdh-lg"><span><em class="o"></em>จำนวนที่ Hold</span><span><em class="v"></em>จำนวนครั้ง</span><span><em class="p"></em>ช่วงก่อนหน้า</span>${topC.length ? `<span class="bdh-cz">สาเหตุที่ทำให้ Hold: ${topC.map(([c, v]) => `<b>${esc(catById(c)?.name || "-")}</b> ${v}`).join(" · ")}</span>` : ""}</div>${bdHoldTop(L, q, fmt, P)}</div>`;
}
/* แตะหม้อในการ์ด Top ปัญหา → รายละเอียดของหม้อนั้น (ปัญหานี้ + ภาพรวมหม้อในช่วงที่เลือก) */
const BD_RC = { 1: ["#ef4444", "#f97316"], 2: ["#f97316", "#f59e0b"], 3: ["#eab308", "#f59e0b"], 4: ["#3b82f6", "#6366f1"], 5: ["#8b5cf6", "#6366f1"] };
/* กราฟละเอียดของหม้อ × ปัญหา: ทุกครั้งที่เกิด = 1 จุด · แกน X ใส่วันที่ทุกจุด · แกน Y = ค่าที่บันทึก (หรือเวลา/จำนวนครั้งถ้าไม่มีค่า) · เส้นแนวนอน = ต่ำสุด/เฉลี่ย/สูงสุด · ป้ายเหนือจุด = PG ที่ใช้ตอนเกิดปัญหา */
function bdValChart(A, cat, fkey) {
  const c = catById(cat), fields = (c?.fields || []).filter(f => A.some(x => isFinite(parseFloat(String(x.values?.[f.key] ?? "").replace(/,/g, "")))));
  const f = fields.find(z => z.key === fkey) || fields[0], tk = x => `${x.date || ""} ${x.time || ""}`, asc = [...A].sort((p, q) => tk(p) < tk(q) ? -1 : tk(p) > tk(q) ? 1 : 0);
  let pts, unit, what;
  if (f) { pts = asc.map(x => ({ x, y: parseFloat(String(x.values?.[f.key] ?? "").replace(/,/g, "")) })).filter(p => isFinite(p.y)); unit = f.unit || ""; what = f.label; }
  else if (asc.some(x => num(x.duration) > 0)) { pts = asc.map(x => ({ x, y: num(x.duration) || 0 })); unit = "นาที"; what = "ระยะเวลาที่เกิดปัญหา"; }
  else { const m = new Map(); asc.forEach(x => { if (!m.has(x.date)) m.set(x.date, []); m.get(x.date).push(x); }); pts = [...m.entries()].map(([d, xs]) => ({ x: xs[0], xs, y: xs.length })); unit = "ครั้ง"; what = "จำนวนครั้งต่อวัน"; }
  const tabs = fields.length > 1 ? `<div class="seg bdr-ft">${fields.map(z => `<button data-bdf="${esc(z.key)}" class="${z === f ? "on" : ""}">${esc(z.label)}${z.unit ? ` (${esc(z.unit)})` : ""}</button>`).join("")}</div>` : "";
  if (!pts.length) return `${tabs}<p class="sub" style="padding:14px 0">ยังไม่มีข้อมูลให้ทำกราฟ</p>`;
  const ys = pts.map(p => p.y), mn = Math.min(...ys), mxv = Math.max(...ys), avg = ys.reduce((a, v) => a + v, 0) / ys.length;
  const span = (mxv - mn) || Math.max(1, Math.abs(mxv) * .1), fromZero = unit === "นาที" || unit === "ครั้ง", lo = fromZero ? 0 : mn - span * .25, hi = fromZero ? Math.max(1, mxv * 2) : mxv + span * .35, fm = v => (Math.round(v * 100) / 100).toLocaleString();
  const n = pts.length, PL = 96, PR = 96, PT = 36, PB = 96, W = Math.max(1400, n * 84 + PL + PR), H = 520;
  const IN = 44, X = i => PL + IN + (n <= 1 ? (W - PL - PR - 2 * IN) / 2 : i * (W - PL - PR - 2 * IN) / (n - 1)), Y = v => PT + (H - PT - PB) * (1 - (v - lo) / (hi - lo));
  let g = ""; const st = 5;
  for (let k = 0; k <= st; k++) { const v = lo + (hi - lo) * k / st; g += `<line x1="${PL}" x2="${W - PR}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e8edf5"/><text x="${PL - 8}" y="${Y(v) + 4}" text-anchor="end" class="ax">${fm(v)}</text>`; }
  g += `<line x1="${PL}" x2="${PL}" y1="${PT}" y2="${H - PB}" stroke="#94a3b8"/><line x1="${PL}" x2="${W - PR}" y1="${H - PB}" y2="${H - PB}" stroke="#94a3b8"/>`;
  g += `<text x="${PL - 8}" y="${PT - 14}" text-anchor="end" class="ax" font-weight="700">${esc(unit)}</text>`;
  [[mxv, "สูงสุด", "#dc2626", ""], [avg, "เฉลี่ย", "#2563eb", "6 5"], [mn, "ต่ำสุด", "#16a34a", ""]].forEach(([v, t, col, da]) => {
    g += `<line x1="${PL}" x2="${W - PR}" y1="${Y(v)}" y2="${Y(v)}" stroke="${col}" stroke-width="1.6"${da ? ` stroke-dasharray="${da}"` : ""}/><text x="${W - PR + 6}" y="${Y(v) + 4}" class="ax" style="fill:${col}" font-weight="700">${t} ${fm(v)}</text>`; });
  g += `<path fill="none" stroke="#475569" stroke-width="2" stroke-linejoin="round" d="${smoothPath(pts.map((p, i) => [X(i), Y(p.y)]))}"/>`;
  pts.forEach((p, i) => { const x = p.x, px = X(i), py = Y(p.y), pgl = [...new Set((p.xs || [x]).map(z => pgNorm(z.program)).filter(Boolean))].map(pgTxt), pg0 = pgl.length > 1 ? pgl[0] + " +" + (pgl.length - 1) : pgl[0] || "", pg = pg0.length > 13 ? pg0.slice(0, 12) + "…" : pg0, hold = (p.xs || [x]).some(z => z.impact === "hold");
    const ttl = `${dmy(x.date)} ${x.time || ""}${x.shift ? " · กะ " + x.shift : ""} · ${what}: ${fm(p.y)} ${unit}${pgl.length ? " · PG: " + pgl.join(", ") : ""}${p.xs ? "" : causeText(x) ? " · " + causeText(x) : ""}`;
    g += `<g><title>${esc(ttl)}</title><line x1="${px}" x2="${px}" y1="${py}" y2="${H - PB}" stroke="#cbd5e1" stroke-dasharray="2 3"/><circle cx="${px}" cy="${py}" r="6" fill="${hold ? "#ef4444" : "#fff"}" stroke="${hold ? "#b91c1c" : "#2563eb"}" stroke-width="2.5"/>
      <text x="${px}" y="${py - 12}" text-anchor="middle" class="ax" font-weight="700" style="fill:#0f172a">${fm(p.y)}</text>
      <text x="${px}" y="${H - PB + 16}" text-anchor="middle" class="ax" style="fill:${pg ? "#7c3aed" : "#94a3b8"}" font-weight="700">${esc(pg || "–")}</text>
      <text transform="translate(${px},${H - PB + 30}) rotate(-35)" text-anchor="end" class="ax">${dmy(x.date)}${x.time ? " " + esc(x.time) : ""}</text></g>`; });
  g += `<text x="${PL - 8}" y="${H - PB + 16}" text-anchor="end" class="ax" style="fill:#7c3aed" font-weight="700">PG</text>`;
  return `${tabs}<div class="bdr-cv-sum"><span><i style="background:#16a34a"></i>ต่ำสุด <b>${fm(mn)}</b></span><span><i style="background:#2563eb"></i>เฉลี่ย <b>${fm(avg)}</b></span><span><i style="background:#dc2626"></i>สูงสุด <b>${fm(mxv)}</b></span><span>ช่วงค่า <b>${fm(mn)} – ${fm(mxv)}</b> ${esc(unit)}</span><span><em class="hd"></em>จุดแดง = Hold สินค้า</span></div>
    <div class="bdr-cv"><svg viewBox="0 0 ${W} ${H}" style="width:100%;min-width:${W}px;height:auto">${g}</svg></div>`;
}
function bdRetDetail(ret, cat, rank, host) {
  const L = (BD._L || []).filter(x => (x.retort || BD_NORET) === ret), A = L.filter(x => x.category === cat), nm = catById(cat)?.name || "หัวข้อที่ถูกลบ";
  const allCat = (BD._L || []).filter(x => x.category === cat).length, [ca, cb] = BD_RC[rank] || BD_RC[4];
  const tk = x => `${x.date || ""} ${x.time || ""}`, srt = a => [...a].sort((p, q) => tk(q) < tk(p) ? -1 : 1);
  const causes = bdCount(A, x => causeText(x) || BD_NOCAUSE), others = bdCount(L, x => catById(x.category)?.name || "หัวข้อที่ถูกลบ");
  const shifts = bdCount(A, x => x.shift || "-").sort((p, q) => String(p[0]).localeCompare(String(q[0]))), holds = A.filter(x => x.impact === "hold"), hq = holds.reduce((s, x) => s + (+x.holdQty || 0), 0);
  const R = bdRange(), H = srt(A), last = H[0], DAY = 864e5, ago = last ? Math.round((new Date(todayISO()) - new Date(last.date)) / DAY) : 0;
  const PGU = "__unset", pgName = k => k === PGU ? "ไม่ได้ระบุ PG" : pgTxt(k), pgs = bdCount(A, x => pgNorm(x.program) || PGU), SH = ["#3b82f6", "#8b5cf6", "#14b8a6", "#f59e0b"];
  const bar = (k, v, tot, max, cls = "", ttl = "") => `<li class="${cls}" title="${esc(ttl || k)}"><div><span>${esc(k)}</span><em><b>${v}</b> · ${bdPct(v, tot)}%</em></div><i><u style="width:${Math.max(4, v / max * 100)}%"></u></i></li>`;
  const list = (rows, tot, n, cur) => rows.map(([k, v], i) => bar(k, v, tot, rows[0][1], (i >= n ? "more " : "") + (k === cur ? "cur" : ""))).join("");
  const more = (rows, n, what) => rows.length > n ? `<button type="button" class="bdr-more" data-bdmore>${I("plus")}ดูอีก ${rows.length - n} ${what}</button>` : "";
  const NC = 5, NO = 6, NH = 8;
  // ปัญหาทั้งหมดของหม้อ: ใต้แต่ละปัญหาแสดงทุกสาเหตุที่พบ (มากไปน้อย)
  const pcz = k => { const its = L.filter(x => (catById(x.category)?.name || "หัวข้อที่ถูกลบ") === k), cs = bdCount(its, x => causeText(x) || BD_NOCAUSE);
    return `<p class="bdr-cz">${cs.map(([c, n]) => `<span class="${c === BD_NOCAUSE ? "nc" : ""}" title="${esc(c)}: ${n} ครั้ง">${esc(c)}<b>${n}</b></span>`).join("")}</p>`; };
  // สาเหตุ: เฉพาะที่ตั้งไว้ในกลุ่มของปัญหานี้ (ตัวเลือกหน้างาน) · ที่เหลือรวมเป็น "อื่นๆ"
  const CG = (catById(cat)?.causes || []).filter(Boolean), inG = x => CG.includes(causeText(x));
  const byC = new Map(); A.filter(inG).forEach(x => { const k = causeText(x); if (!byC.has(k)) byC.set(k, []); byC.get(k).push(x); });
  const OT = A.filter(x => !inG(x)), otC = new Map(); OT.forEach(x => { const k = causeText(x) || BD_NOCAUSE; if (!otC.has(k)) otC.set(k, []); otC.get(k).push(x); });
  const cRows = [...byC.entries()].sort((p, q) => q[1].length - p[1].length), cMax = Math.max(1, ...cRows.map(r => r[1].length), OT.length);
  const CX = {};  // id → รายการ
  const cLi = (k, its, cls, sub) => { const id = "c" + Object.keys(CX).length; CX[id] = { its, sub }; return `<li class="bdr-cl ${cls || ""}" data-bdc="${id}" title="${esc(k)}"><div><span>${sub ? I("list") : ""}${esc(k)}</span><em><b>${its.length}</b> · ${bdPct(its.length, A.length)}% <s class="ch">›</s></em></div><i><u style="width:${Math.max(4, its.length / cMax * 100)}%"></u></i><div class="bdr-cx"></div></li>`; };
  const cgHtml = (cRows.map(([k, its]) => cLi(k, its)).join("") + (OT.length ? cLi("อื่นๆ", OT, "ot", [...otC.entries()].sort((p, q) => q[1].length - p[1].length)) : "")) || `<li class="sub">ไม่มีข้อมูล</li>`;
  const row = x => `<button type="button" data-bdi="${esc(x.id)}" class="${x.impact === "hold" ? "hd" : ""}"><span class="d"><b>${dmy(x.date)}</b><small>${esc(x.time || "")}${x.shift ? ` · กะ ${esc(x.shift)}` : ""}</small></span>
      <span class="c"><b>${esc(causeText(x) || BD_NOCAUSE)}</b>${x.program ? `<small class="bdr-pg">PG: ${esc(pgTxt(x.program))}</small>` : ""}${x.action ? `<small>${I("tool")}${esc(x.action)}</small>` : ""}</span>${x.impact === "hold" ? `<em>${esc(holdTxt(x))}</em>` : ""}<span class="go">›</span></button>`;
  const fill = box => {
    box.innerHTML = `<div class="bdr-hero" style="--a:${ca};--b:${cb}">
        <div class="bdr-hi"><span class="bdr-pot">${I("thermo")}</span><div><small>${I("calendar")}${dmy(R.from)} – ${dmy(R.to)}</small><h2>${esc(ret)}</h2><span class="bdr-chip">${esc(nm)}</span><span class="bdr-chip bdr-pgc">PG ที่ใช้: ${pgs.slice(0, 4).map(([k, v]) => `${esc(pgName(k))} (${v})`).join(" · ")}${pgs.length > 4 ? ` · +${pgs.length - 4} โปรแกรม (ดูทั้งหมดด้านล่าง)` : ""}</span></div></div>
        <button class="tm-x" data-close aria-label="ปิด">${I("x")}</button></div>
      <div class="bdr-k" style="--a:${ca};--b:${cb}">
        <div class="k1"><span class="kl">${I("alert")}เกิดปัญหานี้</span><b>${A.length}<small>ครั้ง</small></b><span class="ks">${bdPct(A.length, allCat)}% ของ "${esc(nm)}" ทุกหม้อ</span><i class="kbar"><u style="width:${Math.max(3, A.length / Math.max(1, allCat) * 100)}%"></u></i></div>
        <div><span class="kl">${I("clock")}แยกตามกะ</span><div class="bdr-sh">${shifts.map(([k, v], i) => `<u style="flex:${v};background:${SH[i % 4]}" title="กะ ${esc(k)} ${v} ครั้ง"></u>`).join("")}</div>
          <span class="bdr-shl">${shifts.map(([k, v], i) => `<span><i style="background:${SH[i % 4]}"></i>${esc(k)} <b>${v}</b></span>`).join("") || "-"}</span></div>
        <div class="${holds.length ? "h" : "ok"}"><span class="kl">${I("tag")}Hold สินค้า</span><b>${holds.length}<small>ครั้ง</small></b><span class="ks">${holds.length ? (hq ? `รวม ${Number(hq).toLocaleString()} ${esc(holds[0].holdUnit || "")}` : "มีการ Hold") : "ไม่มีการ Hold"}</span></div>
        <div><span class="kl">${I("calendar")}เกิดล่าสุด</span><b class="sm">${last ? dmy(last.date) : "-"}</b><span class="ks">${last ? (ago <= 0 ? "วันนี้" : ago === 1 ? "เมื่อวาน" : `${ago} วันก่อน`) + (last.time ? ` · ${esc(last.time)} น.` : "") : ""}</span></div></div>
      <section class="bdr-sec bdr-tr" style="--a:${ca};--b:${cb}"><h3>${I("chart")}กราฟรายละเอียด <small>ทุกครั้งที่เกิด ${A.length} ครั้ง · วันที่ทุกจุดอยู่ใต้แกน · PG ที่ใช้อยู่เหนือวันที่ · เลื่อนซ้าย-ขวาได้</small></h3><div id="bdrChart">${bdValChart(A, cat)}</div></section>
      <section class="bdr-sec bdr-pgs"><h3>${I("target")}โปรแกรม (PG) ที่ใช้ตอนเกิดปัญหา <small>${A.length} ครั้ง · ${pgs.length} โปรแกรม · มาจากช่อง "โปรแกรมที่ใช้"</small></h3>
        <ul class="bdr-b">${pgs.map(([k, v], i) => { const its = A.filter(x => (pgNorm(x.program) || PGU) === k), h = its.filter(x => x.impact === "hold").length, lt = srt(its)[0];
          return `<li title="${esc(pgName(k))}"><div><span><b class="bdr-pgn">${esc(pgName(k))}</b>${its[0]?.programDoc ? ` <small>(${esc(its[0].programDoc)})</small>` : ""}</span><em><b>${v}</b> ครั้ง · ${bdPct(v, A.length)}%${h ? ` · Hold ${h}` : ""} · ล่าสุด ${lt ? dmy(lt.date) : "-"}</em></div><i><u style="width:${Math.max(4, v / pgs[0][1] * 100)}%;background:${k !== PGU ? "#7c3aed" : "#94a3b8"}"></u></i></li>`; }).join("")}</ul></section>
      <div class="bdr-g">
        <section class="bdr-sec c1"><h3>${I("target")}รายละเอียดในแต่ละรอบ <small>แตะเพื่อดูแต่ละครั้ง</small></h3><ul class="bdr-b bdr-cg">${cgHtml}</ul></section>
        <section class="bdr-sec c2"><h3>${I("pie")}ปัญหาทั้งหมดของ ${esc(ret)} <small>${L.length} ครั้ง</small></h3><ul class="bdr-b bdr-pc">${others.map(([k, v], i) => bar(k, v, L.length, others[0][1], (i >= NO ? "more " : "") + (k === nm ? "cur" : "")).replace(/<\/li>$/, pcz(k) + "</li>")).join("")}</ul>${more(others, NO, "หัวข้อ")}</section></div>
      <section class="bdr-sec bdr-his"><h3>${I("list")}ประวัติการเกิด <small>${A.length} ครั้ง · ใหม่ → เก่า · แตะเพื่อดูบันทึก</small></h3>
        <div class="bdr-l">${H.slice(0, NH).map(row).join("")}</div>
        ${H.length > NH ? `<button type="button" class="bdr-more" id="bdrAll">${I("list")}ดูทั้งหมด ${H.length} ครั้ง</button>` : ""}</section>`;
    box.querySelectorAll("[data-close]").forEach(b => b.onclick = closeModal);
    box.onclick = e => { const ft = e.target.closest("[data-bdf]"); if (ft) { box.querySelector("#bdrChart").innerHTML = bdValChart(A, cat, ft.dataset.bdf); return; }
      const b = e.target.closest("[data-bdi]"); if (b) return showItem(b.dataset.bdi);
      const cl = e.target.closest("[data-bdc]"); if (cl && !e.target.closest(".bdr-cx")) { const d = CX[cl.dataset.bdc], cx = cl.querySelector(".bdr-cx"), on = cl.classList.toggle("open");
        if (on && !cx.innerHTML) cx.innerHTML = d.sub
          ? d.sub.map(([k, its]) => `<details><summary><span>${esc(k)}</span><b>${its.length}</b></summary>${its.slice(0, 50).map(x => `<button type="button" data-bdi="${esc(x.id)}">${dmy(x.date)} ${esc(x.time || "")}${x.shift ? " · กะ " + esc(x.shift) : ""}${x.impact === "hold" ? " · Hold" : ""}</button>`).join("")}</details>`).join("")
          : srt(d.its).slice(0, 80).map(x => `<button type="button" data-bdi="${esc(x.id)}"><b>${dmy(x.date)}</b> ${esc(x.time || "")}${x.shift ? " · กะ " + esc(x.shift) : ""}${x.program ? ` · PG ${esc(pgTxt(x.program))}` : ""}${x.action ? ` · <small>${esc(x.action)}</small>` : ""}${x.impact === "hold" ? " <em>Hold</em>" : ""}</button>`).join("");
        return; }
      const m = e.target.closest("[data-bdmore]"); if (m) { m.previousElementSibling.classList.add("all"); m.remove(); return; }
      if (e.target.closest("#bdrAll")) { box.querySelector(".bdr-l").insertAdjacentHTML("beforeend", H.slice(NH, 300).map(row).join("")); e.target.closest("#bdrAll").remove(); } };
  };
  if (host) return fill(host);
  modal("", fill, "wide bdr full");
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
