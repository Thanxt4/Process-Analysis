/* ---------- ป๊อปอัปกราฟแนวโน้ม (กราฟแท่งรายวัน) ---------- */
const TRN = { key: "", items: [], busy: "" };  // จำนวนรอบหม้อ สำหรับป๊อปอัปแนวโน้มของหม้อ
function trendModal(k, span) {
  const D = S.d, R = dashRanges(), t = todayISO();
  const [from, to] = span === "sel" ? [R.f1, R.t1] : [addDays(t, -(+span - 1)), t];
  const L = dItems(from, to, D.plant).filter(x => dKey(x) === k);
  const days = dayList(from, to); const weekly = days.length > 45;
  // หม้อ: ดึงจำนวนรอบในช่วงนี้ (หน้า รอบหม้อ) → แสดงรอบ / ปัญหา / % ในป๊อปอัป
  const isRet = D.by === "retort", rkey = from + to;
  if (isRet && TRN.key !== rkey && TRN.busy !== rkey) { TRN.busy = rkey;
    api(`/api/retort/runs?from=${from}&to=${to}`).then(r => { TRN.items = r.items || []; }).catch(() => { TRN.items = []; })
      .finally(() => { TRN.key = rkey; TRN.busy = ""; const m = document.querySelector("#modalRoot [data-trk]"); if (m && m.dataset.trk === k + "|" + span) trendModal(k, span); }); }
  const RD = isRet && TRN.key === rkey ? runsDaily(TRN.items) : null, runOf = d => RD ? (RD[d + "|" + k] ?? null) : null;
  const runTot = RD ? days.reduce((a, d) => a + (runOf(d) || 0), 0) : 0, pOnRun = RD ? probRuns(L.filter(x => runOf(prodDate(x)) != null)).size : 0;
  const pctR = runTot ? pOnRun / runTot * 100 : null, pctTxt = v => v == null ? "–" : (v < 10 && v > 0 ? v.toFixed(1) : Math.round(v)) + "%";
  const buckets = weekly ? (() => { const out = []; for (let i = 0; i < days.length; i += 7) { const ds = days.slice(i, i + 7); out.push({ from: ds[0], to: ds[ds.length - 1] }); } return out; })() : days.map(d => ({ from: d, to: d }));
  buckets.forEach(b => { const xs = L.filter(x => x.date >= b.from && x.date <= b.to); b.v = xs.reduce((a, x) => a + dmv(x), 0); b.n = xs.length;
    if (RD) { const ds = dayList(b.from, b.to), rs = ds.map(runOf).filter(v => v != null); b.run = rs.length ? rs.reduce((a, v) => a + v, 0) : null; } });
  const tot = L.reduce((a, x) => a + dmv(x), 0);
  const half = Math.floor(days.length / 2), mid = days[half] || to;
  const h1 = L.filter(x => x.date < mid).reduce((a, x) => a + dmv(x), 0), h2 = L.filter(x => x.date >= mid).reduce((a, x) => a + dmv(x), 0);
  const pdays = [...new Set(L.map(x => x.date))].sort().reverse();
  const mx = Math.max(1, ...buckets.map(b => b.v)); const st = mx <= 5 ? 1 : Math.ceil(mx / 5); const top = Math.ceil(mx / st) * st;
  const W = Math.max(buckets.length * 44, 600), H = RD ? 262 : 240, PL = 34, PB = RD ? 46 : 26, PT = 22;
  const bw = (W - PL - 10) / buckets.length;
  let svg = ""; for (let v = 0; v <= top; v += st) { const y = PT + (H - PT - PB) * (1 - v / top); svg += `<line x1="${PL}" x2="${W - 6}" y1="${y}" y2="${y}" stroke="#eef2f6"/><text x="${PL - 8}" y="${y + 4}" text-anchor="end" class="ax">${v}</text>`; }
  const every = Math.ceil(buckets.length / 24);
  buckets.forEach((b, i) => { const x = PL + i * bw + bw * 0.15, w = bw * 0.7, hh = (H - PT - PB) * b.v / top, y = H - PB - hh;
    if (RD) svg += `<text x="${x + w / 2}" y="${H - 6}" text-anchor="middle" class="ax rn">${b.run == null ? "– รอบ" : b.run + " รอบ"}</text>`;
    if (b.v) svg += `<rect x="${x}" y="${y}" width="${w}" height="${hh}" rx="4" fill="#f87171"><title>${weekly ? `${thShort(b.from)} – ${thShort(b.to)}` : thLong(b.from)} · ${dfmt(b.v)}${RD && b.run != null ? ` · ${b.run} รอบ` : ""}</title></rect><text x="${x + w / 2}" y="${y - 6}" text-anchor="middle" class="bv">${S.d.metric === "minutes" ? Math.round(b.v) : b.v}</text>`;
    else svg += `<rect x="${x}" y="${H - PB - 4}" width="${w}" height="4" rx="2" fill="#bbf7d0"/>`;
    if (!(i % every)) { const d = new Date(b.from + "T00:00:00"); svg += `<text x="${x + w / 2}" y="${H - (RD ? 26 : 8)}" text-anchor="middle" class="ax">${d.getDate()}/${d.getMonth() + 1}</text>`; } });
  const causes = Object.entries(L.reduce((m, x) => { const c = S.d.by === "retort" ? (catById(x.category)?.name || "-") : (causeText(x) || "ไม่ระบุ"); m[c] = (m[c] || 0) + dmv(x); return m; }, {})).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const rets = Object.entries(L.reduce((m, x) => { const c = S.d.by === "retort" ? (causeText(x) || "ไม่ระบุ") : (x.retort || "-"); m[c] = (m[c] || 0) + dmv(x); return m; }, {})).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const hb = rows => rows.map(([n, v]) => `<div class="hb"><span class="n">${esc(n)}</span><span class="v">${S.d.metric === "minutes" ? Math.round(v) : v}</span><span class="track"><span class="fill" style="width:${tot ? v / tot * 100 : 0}%;background:#ef4444"></span></span></div>`).join("") || `<p class="sub">ไม่มีข้อมูล</p>`;
  const tr = h1 || h2 ? (h2 > h1 ? `<b class="up">▲ แย่ลง</b>` : h2 < h1 ? `<b class="dn">▼ ดีขึ้น</b>` : `<b>เท่าเดิม</b>`) : `<b>–</b>`;
  modal(`<div class="tm-h" data-trk="${esc(k + "|" + span)}"><div><small>${esc(D.plant === "all" ? "ทุกพื้นที่" : D.plant)} · ${esc(dSub(k, L))} · กราฟแนวโน้ม</small><h2>${esc(dName(k))}</h2></div><button class="tm-x" data-close>${I("x")}</button></div>
    <div class="seg tm-seg">${[["sel", `ช่วงที่เลือก (${daysBetween(R.f1, R.t1) + 1} วัน)`], ["30", "30 วัน"], ["60", "60 วัน"], ["90", "90 วัน"]].map(([v, l]) => `<button data-tspan="${v}" class="${String(span) === v ? "on" : ""}">${l}</button>`).join("")}</div>
    <div class="tm-k">
      <div><small>จำนวนที่พบ</small><b class="bad">${S.d.metric === "minutes" ? Math.round(tot) : tot}</b><span>${dunit()} · ${thShort(from)} – ${thShort(to)}</span></div>
      <div><small>แนวโน้ม</small>${tr}<span>เทียบครึ่งแรกกับครึ่งหลังของช่วง</span></div>
      <div><small>ครึ่งแรก → ครึ่งหลัง</small><b>${S.d.metric === "minutes" ? Math.round(h1) : h1} → ${S.d.metric === "minutes" ? Math.round(h2) : h2}</b><span>${half} วัน vs ${days.length - half} วัน</span></div>
      <div><small>วันที่พบปัญหา</small><b>${pdays.length}/${days.length}</b><span>${pdays[0] ? "ล่าสุด " + thLong(pdays[0]) : "ไม่พบในช่วงนี้"}</span></div>
    </div>${isRet ? `<div class="tm-run">${RD ? `<div><small>รอบหม้อ</small><b>${runTot ? runTot.toLocaleString() : "–"}</b><span>รอบ · ${thShort(from)} – ${thShort(to)}</span></div>
      <div><small>พบปัญหา</small><b class="bad">${L.length}</b><span>ครั้ง</span></div>
      <div><small>% รอบที่มีปัญหา</small><b class="${pctR == null ? "" : pctR >= 20 ? "bad" : pctR >= 10 ? "md" : "lo"}">${pctTxt(pctR)}</b><span>${!runTot ? "ยังไม่ใส่จำนวนรอบในช่วงนี้" : `${pOnRun} รอบที่มีปัญหา ÷ ${runTot} รอบ`}</span></div>`
      : `<div class="ld"><small>รอบหม้อ</small><span>กำลังโหลดจำนวนรอบ…</span></div>`}</div>` : ""}
    <div class="tm-c"><div class="cb-leg" style="margin:0 0 6px"><span><i style="background:#f87171"></i>พบปัญหา (${dunit()})</span><span><i style="background:#bbf7d0"></i>ไม่พบ</span>${RD ? `<span><b style="color:var(--navy)">n รอบ</b> = จำนวนรอบหม้อ (ใต้วันที่)</span>` : ""}${weekly ? "<em>ช่วงยาว แสดงเป็นรายสัปดาห์</em>" : ""}</div>
      <div class="tscroll"><svg viewBox="0 0 ${W} ${H}" style="width:100%;min-width:${Math.min(W, 900)}px;height:${H}px" preserveAspectRatio="none">${svg}</svg></div></div>
    <div class="grid" style="margin-top:12px"><div>${sec("tool", S.d.by === "retort" ? "ปัญหาที่พบ" : "สาเหตุที่พบ")}${hb(causes)}</div><div>${sec(S.d.by === "retort" ? "list" : "grid", S.d.by === "retort" ? "สาเหตุที่พบ" : "หม้อที่พบ")}${hb(rets)}</div></div>
    <h3 style="margin:16px 0 8px">วันที่พบปัญหา <span class="sub" style="font-weight:400">(แตะเพื่อดูรายการ)</span></h3>
    <div class="tm-days">${pdays.map(d => `<button class="chip" data-tday="${d}">${thLong(d)}</button>`).join("") || `<p class="sub">ไม่พบปัญหาในช่วงนี้</p>`}</div>
    <div id="tmList"></div>`, box => {
    box.parentElement.classList.add("center");
    box.querySelectorAll("[data-tspan]").forEach(b => b.onclick = () => trendModal(k, b.dataset.tspan));
    box.querySelectorAll("[data-tday]").forEach(b => b.onclick = () => {
      box.querySelectorAll("[data-tday]").forEach(x => x.classList.toggle("on", x === b));
      const xs = L.filter(x => x.date === b.dataset.tday).sort((a, c) => a.time.localeCompare(c.time));
      box.querySelector("#tmList").innerHTML = `<div class="card" style="margin-top:10px">${xs.map(itemRow).join("")}</div>`;
      box.querySelectorAll("#tmList [data-edit]").forEach(it => it.onclick = () => { closeModal(); showItem(it.dataset.edit); });
    });
  }, "wide");
}
function crossTable(L) {
  if (!L.length) return `<p class="sub">ไม่มีข้อมูล</p>`;
  const lab = S.f.cat === "all" ? (x => catById(x.category)?.name || "หัวข้อที่ถูกลบ") : (x => causeText(x) || "ไม่ระบุ");
  const causes = groupSum(L, lab).map(x => x[0]).slice(0, 15);
  const rets = [...new Set(L.map(x => x.retort || "-"))].sort();
  const cnt = (c, r) => L.filter(x => lab(x) === c && (x.retort || "-") === r).length;
  return `<table class="tbl"><thead><tr><th>${S.f.cat === "all" ? "ปัญหา" : "สาเหตุ"}</th>${rets.map(r => `<th style="text-align:right">${esc(r)}</th>`).join("")}<th style="text-align:right">รวม</th></tr></thead><tbody>
    ${causes.map(c => { const vals = rets.map(r => cnt(c, r)); const mx = Math.max(...vals);
      return `<tr><td>${esc(c)}</td>${vals.map(v => `<td class="num" style="${v && v === mx && rets.length > 1 ? "font-weight:600;color:var(--bad)" : v ? "" : "color:#cbd5e1"}">${v || "·"}</td>`).join("")}<td class="num" style="font-weight:600">${vals.reduce((a, b) => a + b, 0)}</td></tr>`; }).join("")}
  </tbody></table>`;
}
function drawTrend(L, B) {
  const el = $("#cTrend"); if (!el) return;
  const byCat = S.f.cat === "all";
  let keys = byCat ? catRank().filter(id => L.some(x => x.category === id)) : groupSum(L, x => causeText(x) || "ไม่ระบุ").map(x => x[0]);
  const keyOf = x => byCat ? x.category : (causeText(x) || "ไม่ระบุ");
  let other = false; if (keys.length > 6) { keys = keys.slice(0, 5); other = true; }
  if (byCat) { const top = catRank().slice(0, 5); const extra = keys.filter(k => !top.includes(k)); keys = keys.filter(k => top.includes(k)); other = other || extra.length > 0; }
  const series = keys.map((k, i) => ({ k, name: byCat ? (catById(k)?.name || k) : k, color: byCat ? catColor(k) : SERIES[i] }));
  if (other) series.push({ k: "__other", name: "อื่นๆ", color: OTHER });
  const inS = new Set(keys);
  series.forEach(sr => sr.data = B.list.map(b => L.filter(x => x.date >= b.from && x.date <= b.to && (sr.k === "__other" ? !inS.has(keyOf(x)) : keyOf(x) === sr.k)).reduce((a, x) => a + metricOf(x), 0)));
  $("#lTrend").innerHTML = series.length > 1 ? series.map(s => `<span><i style="background:${s.color}"></i>${esc(s.name)}</span>`).join("") : "";
  svgChart(el, B, series, fmtN, series.length === 1);
}
/* กราฟเส้น SVG (ไม่ต้องโหลดไลบรารีภายนอก) · ชี้/แตะเพื่อดูตัวเลข */
function svgChart(el, B, series, fmt, area) {
  if (!el) return;
  const W = Math.max(280, el.clientWidth || 600), H = Math.max(160, el.clientHeight || 240), L = 34, R = 10, T = 10, Bt = 26;
  const n = B.list.length, max = Math.max(1, ...series.flatMap(s => s.data));
  const step = max <= 5 ? 1 : Math.ceil(max / 5 / (max > 50 ? 10 : max > 20 ? 5 : 1)) * (max > 50 ? 10 : max > 20 ? 5 : 1), top = Math.ceil(max / step) * step;
  const x = i => L + (n <= 1 ? (W - L - R) / 2 : i * (W - L - R) / (n - 1)), y = v => T + (H - T - Bt) * (1 - v / top);
  let g = "";
  for (let v = 0; v <= top; v += step) g += `<line class="gl" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="ax" x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${Math.round(v)}</text>`;
  const every = Math.ceil(n / Math.max(1, Math.floor((W - L - R) / 52)));
  B.list.forEach((b, i) => { if (!((n - 1 - i) % every)) g += `<text class="ax" x="${x(i)}" y="${H - 8}" text-anchor="middle">${esc(b.label)}</text>`; });
  const hasDash = series.some(s => s.dash);  // เส้นประ = เส้นอ้างอิง (เช่น ค่าเฉลี่ยช่วงก่อน) ไม่นำไปรวม
  series.forEach(s => {
    const pts = s.data.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`);
    if (area && !s.dash) g += `<path d="M${x(0)},${y(0)} L${pts.join(" L")} L${x(n - 1)},${y(0)} Z" fill="${s.color}" opacity=".12"/>`;
    g += `<polyline fill="none" stroke="${s.color}" stroke-width="${area ? 2.5 : 2}" stroke-linejoin="round" stroke-linecap="round"${s.dash ? ' stroke-dasharray="6 5"' : ""} points="${pts.join(" ")}"/>`;
    if (n <= 40 && !s.dash) g += s.data.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="3.2" fill="#fff" stroke="${s.color}" stroke-width="2"/>`).join("");
  });
  g += `<line class="xh" y1="${T}" y2="${H - Bt}" stroke="#94a3b8" stroke-dasharray="3 3" visibility="hidden"/>`;
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${g}<rect x="${L - 10}" y="0" width="${W - L - R + 20}" height="${H - Bt}" fill="transparent"/></svg><div class="tip"></div>`;
  const svg = el.querySelector("svg"), tip = el.querySelector(".tip"), xh = el.querySelector(".xh");
  const move = e => {
    const r = svg.getBoundingClientRect(), sx = (e.clientX - r.left) * W / r.width;
    const i = n <= 1 ? 0 : Math.max(0, Math.min(n - 1, Math.round((sx - L) / ((W - L - R) / (n - 1)))));
    const b = B.list[i], px = x(i);
    xh.setAttribute("x1", px); xh.setAttribute("x2", px); xh.setAttribute("visibility", "visible");
    const rows = series.filter(s => s.data[i] > 0 || series.length === 1 || hasDash);
    tip.innerHTML = `<b>${b.from === b.to ? dmy(b.from) : `${dmy(b.from)} – ${dmy(b.to)}`}</b>` + rows.map(s => `<div><i style="background:${s.color}"></i>${series.length > 1 ? esc(s.name) + ": " : ""}${fmt(s.data[i])}</div>`).join("") +
      (series.length > 1 && !hasDash ? `<div style="opacity:.8">รวม ${fmt(series.reduce((a, s) => a + s.data[i], 0))}</div>` : "");
    tip.style.display = "block";
    const left = px * r.width / W; tip.style.left = Math.min(Math.max(0, left + 12), el.clientWidth - tip.offsetWidth) + "px"; tip.style.top = "4px";
  };
  svg.addEventListener("pointermove", move); svg.addEventListener("pointerdown", move);
  svg.addEventListener("pointerleave", () => { tip.style.display = "none"; xh.setAttribute("visibility", "hidden"); });
}

