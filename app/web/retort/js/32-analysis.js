/* ---------- analysis ---------- */
function granOf(from, to) {
  const n = daysBetween(from, to) + 1; const g = S.f.gran || "auto";
  if (g !== "auto") return g;
  return n <= 10 ? "day" : n <= 200 ? "week" : "month";
}
function granBar(from, to) { const g = granOf(from, to); return `<div class="seg gran">${[["day","รายวัน"],["week","รายสัปดาห์"],["month","รายเดือน"]].map(([v, l]) => `<button data-gran="${v}" class="${g === v ? "on" : ""}">${l}</button>`).join("")}</div>`; }
function wireGran() { document.querySelectorAll("[data-gran]").forEach(b => b.onclick = () => { S.f.gran = b.dataset.gran; lsSet("rt_filter", S.f); const y = window.scrollY; render(); window.scrollTo(0, y); }); }
function bucketsOf(from, to, gran) {
  const n = daysBetween(from, to) + 1; const out = []; const g = gran || granOf(from, to);
  if (g === "day") { for (let i = 0; i < n; i++) { const d = addDays(from, i); out.push({ key: d, from: d, to: d, label: dmy(d).slice(0, 5) }); } return { unit: "วัน", list: out }; }
  if (g === "week") {
    let e = to; while (e >= from) { const st = addDays(e, -6) < from ? from : addDays(e, -6); out.unshift({ key: st, from: st, to: e, label: dmy(st).slice(0, 5) }); e = addDays(st, -1); }
    return { unit: "สัปดาห์", list: out };
  }
  let d = new Date(from + "T00:00:00"); d.setDate(1);
  const TH = ["ม.ค.","ก.พ.","มี.ค.","เม.ย.","พ.ค.","มิ.ย.","ก.ค.","ส.ค.","ก.ย.","ต.ค.","พ.ย.","ธ.ค."];
  while (iso(d) <= to) { const s = iso(d); const e = new Date(d); e.setMonth(e.getMonth() + 1); e.setDate(0); out.push({ key: s, from: s < from ? from : s, to: iso(e) > to ? to : iso(e), label: TH[d.getMonth()] + " " + String(d.getFullYear() + 543).slice(2) }); d.setMonth(d.getMonth() + 1); }
  return { unit: "เดือน", list: out };
}
function groupSum(L, keyFn) { const m = new Map(); L.forEach(x => { const k = keyFn(x); m.set(k, (m.get(k) || 0) + metricOf(x)); }); return [...m.entries()].sort((a, b) => b[1] - a[1]); }
function hbars(rows, total, colorFn, cum) {
  if (!rows.length) return `<p class="sub">ไม่มีข้อมูล</p>`;
  const max = rows[0][1] || 1; let acc = 0;
  return rows.map(([k, v]) => { acc += v; const pct = total ? Math.round(v / total * 100) : 0; const cp = total ? Math.round(acc / total * 100) : 0;
    return `<div class="hb" title="${esc(k)}: ${fmtN(v)}"><span class="n">${esc(k)}</span><span class="v">${fmtN(v)}<small>${pct}%${cum ? ` · สะสม ${cp}%` : ""}</small></span><div class="track"><div class="fill" style="width:${v / max * 100}%;background:${colorFn ? colorFn(k) : SERIES[0]}"></div></div></div>`; }).join("");
}
function modeBar() { return `<div class="seg mb" style="max-width:360px"><button data-mode="simple" class="${S.f.mode !== "detail" ? "on" : ""}">สรุปง่าย</button><button data-mode="detail" class="${S.f.mode === "detail" ? "on" : ""}">ละเอียด</button></div>`; }
function wireMode() { document.querySelectorAll("[data-mode]").forEach(b => b.onclick = () => { S.f.mode = b.dataset.mode; lsSet("rt_filter", S.f); render(); window.scrollTo(0, 0); }); }
function viewSimple() {
  const n = ["7", "30", "90"].includes(S.f.range) ? parseInt(S.f.range, 10) : 30;
  const to = todayISO(), from = addDays(to, -(n - 1)), pTo = addDays(from, -1), pFrom = addDays(pTo, -(n - 1));
  const inR = (x, a, b) => x.date >= a && x.date <= b; const all = Object.values(S.items);
  const rets = [...new Set([...(S.config.retorts || []), ...all.map(x => x.retort).filter(Boolean)])].sort(byRetort);
  const sel = S.f.retort !== "all" && rets.includes(S.f.retort) ? S.f.retort : "all";
  const okR = x => sel === "all" || x.retort === sel;
  const Lall = all.filter(x => inR(x, from, to));
  const L = Lall.filter(okR), P = all.filter(x => inR(x, pFrom, pTo) && okR(x));
  const cnt = (arr, k) => { const m = {}; arr.forEach(x => { const v = k(x); m[v] = (m[v] || 0) + 1; }); return m; };
  const cL = cnt(L, x => x.category), cP = cnt(P, x => x.category);
  const top = Object.entries(cL).sort((a, b) => b[1] - a[1]);
  const rL = Object.entries(cnt(Lall, x => x.retort || "-")).sort((a, b) => b[1] - a[1]);
  const diff = L.length - P.length;
  const chg = (a, b) => { const d = a - b; return d > 0 ? `<span class="chg up">${I("up")}${d}</span>` : d < 0 ? `<span class="chg down">${I("down")}${-d}</span>` : `<span class="chg">เท่าเดิม</span>`; };
  const rising = Object.keys(cL).map(k => [k, (cL[k] || 0) - (cP[k] || 0)]).filter(x => x[1] >= 2).sort((a, b) => b[1] - a[1])[0];
  let h = modeBar() + `<div class="seg mb" style="max-width:360px">${[["7","7 วัน"],["30","30 วัน"],["90","90 วัน"]].map(([v, l]) => `<button data-rng="${v}" class="${String(n) === v ? "on" : ""}">${l}</button>`).join("")}</div>
    <div class="retbar"><span class="lab" style="margin:0 0 6px 2px">ดูหม้อ</span><div class="retscroll"><button data-sret="all" class="chip ${sel === "all" ? "on" : ""}">ทุกหม้อรวมกัน</button>${rets.map(r => `<button data-sret="${esc(r)}" class="chip ${sel === r ? "on" : ""}">${esc(r)}</button>`).join("")}</div></div>`;
  if (!all.length) { $("#main").innerHTML = h + `<div class="card empty"><div class="ic">${I("chart")}</div><h2>ยังไม่มีข้อมูล</h2><p class="sub">เริ่มบันทึกปัญหาที่หน้า บันทึก แล้วสรุปจะขึ้นที่นี่</p></div>`; wireSimple(); return; }
  const who = sel === "all" ? `ทุกหม้อ (${rets.length} หม้อ)` : sel;
  h += `<div class="card hero"><div class="sub"><b style="color:var(--ink)">${esc(who)}</b> · ${n} วันที่ผ่านมา เกิดปัญหา</div><div class="big">${L.length} <span>ครั้ง</span></div>
    <div class="cmp ${diff > 0 ? "up" : diff < 0 ? "down" : ""}">${diff > 0 ? `${I("up")}มากกว่า ${n} วันก่อนหน้า ${diff} ครั้ง` : diff < 0 ? `${I("down")}น้อยกว่า ${n} วันก่อนหน้า ${-diff} ครั้ง` : `เท่ากับ ${n} วันก่อนหน้า`} <span class="sub">(ก่อนหน้า ${P.length} ครั้ง)</span></div></div>`;
  if (rising) h += `<div class="alert a-warn">${I("alert")}<div><b>ต้องจับตา:</b> ${esc(catById(rising[0])?.name || "")} เพิ่มขึ้น ${rising[1]} ครั้งจากช่วงก่อน</div></div>`;
  h += `<div class="dgrid"><div class="card">${sec("bars", "เรื่องที่เกิดบ่อยที่สุด", "กดเพื่อดูสาเหตุ")}${top.length ? top.slice(0, 5).map(([k, v], i) => `<button class="rank" data-cat-go="${k}"><span class="rk r${i}">${i + 1}</span><span class="nm"><b>${esc(catById(k)?.name || "หัวข้อที่ถูกลบ")}</b><span class="track"><span class="fill" style="width:${v / top[0][1] * 100}%"></span></span></span><span class="ct"><b>${v}</b> ครั้ง${chg(v, cP[k] || 0)}</span></button>`).join("") : `<p class="sub">ช่วงนี้ไม่มีปัญหา</p>`}</div>
    <div class="card">${sec("grid", sel === "all" ? "Retort ที่เกิดบ่อย" : `${esc(sel)} เทียบกับหม้ออื่น`, sel === "all" ? "กดเพื่อดูเฉพาะหม้อนั้น" : `${n} วันที่ผ่านมา`)}${(() => {
      if (sel !== "all") { const idx = rL.findIndex(x => x[0] === sel); const pct = Lall.length ? Math.round(L.length / Lall.length * 100) : 0;
        return `<div class="cmpbox"><div><b>${pct}%</b><span>ของปัญหาทุกหม้อ</span></div><div><b>${idx >= 0 ? "อันดับ " + (idx + 1) : "-"}</b><span>จาก ${rL.length} หม้อที่มีปัญหา</span></div></div><button class="soft blk" data-sret="all">ดูทุกหม้อรวมกัน</button>`; }
      return rL.length ? rL.slice(0, 5).map(([k, v], i) => `<button class="rank" data-sret="${esc(k)}"><span class="rk">${i + 1}</span><span class="nm"><b>${esc(k)}</b><span class="track"><span class="fill" style="width:${v / rL[0][1] * 100}%"></span></span></span><span class="ct"><b>${v}</b> ครั้ง</span></button>`).join("") : `<p class="sub">-</p>`; })()}</div>
    <div class="card span2">${sec("trend", `จำนวนปัญหาตามเวลา · ${esc(sel === "all" ? "ทุกหม้อ" : sel)}`, "")}${granBar(from, to)}<div class="chart" style="height:220px"><div class="svgc" id="cSimple"></div></div></div></div>`;
  $("#main").innerHTML = h; wireSimple(); wireGran();
  const B = bucketsOf(from, to);
  svgChart($("#cSimple"), B, [{ name: "จำนวนปัญหา", color: SERIES[0], data: B.list.map(b => L.filter(x => x.date >= b.from && x.date <= b.to).length) }], v => `${v} ครั้ง`, true);
}
function wireSimple() {
  wireMode();
  document.querySelectorAll("[data-rng]").forEach(b => b.onclick = () => { S.f.range = b.dataset.rng; lsSet("rt_filter", S.f); render(); });
  document.querySelectorAll("[data-cat-go]").forEach(b => b.onclick = () => { S.f.mode = "detail"; S.f.cat = b.dataset.catGo; lsSet("rt_filter", S.f); render(); window.scrollTo(0, 0); });
  document.querySelectorAll("[data-sret]").forEach(b => b.onclick = () => { S.f.retort = b.dataset.sret; lsSet("rt_filter", S.f); const y = window.scrollY; render(); window.scrollTo(0, y); });
}
