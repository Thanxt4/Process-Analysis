/* ---------- วิเคราะห์เชิงลึก: ข้อสังเกตอัตโนมัติ · แนวโน้ม · สัดส่วนกลุ่ม · ช่วงเวลา ---------- */
const dv = v => S.d.metric === "minutes" ? Math.round(v) : v;
const hourOf = x => { const h = parseInt(String(x.time || "").split(":")[0], 10); return h >= 0 && h < 24 ? h : -1; };
function insightSection(R, L1) {
  const days1 = daysBetween(R.f1, R.t1) + 1, n = L1.length;
  if (!n) return `<div class="card"><div class="note ok"><span class="ni">${I("check")}</span><div>ช่วงที่ 1 <b>ไม่พบปัญหาเลย</b> ตลอด ${days1} วัน</div></div></div>`;
  const daysWith = new Set(L1.map(x => x.date)).size;
  const hold = L1.filter(x => x.impact === "hold").length, wait = L1.filter(x => kindOf(x) === "ir" && !x.approvedBy).length;
  const withDur = L1.filter(x => num(x.duration) != null); const mins = Math.round(withDur.reduce((a, x) => a + num(x.duration), 0));
  const tile = (cls, ic, lab, val, unit, sub) => `<div class="ins ${cls}"><span class="ii">${I(ic)}</span><div><small>${lab}</small><b>${val} <i>${unit}</i></b><span>${sub}</span></div></div>`;
  let h = `<div class="ins-grid">
    ${tile(daysWith / days1 > .5 ? "bad" : "", "calendar", "วันที่พบปัญหา", daysWith, `/ ${days1} วัน`, `ไม่มีปัญหา ${days1 - daysWith} วัน`)}
    ${tile("warn", "clock", "เวลาที่เกิดปัญหารวม", mins.toLocaleString(), "นาที", withDur.length ? `เฉลี่ย ${Math.round(mins / withDur.length)} นาที/ครั้ง` : "ยังไม่มีการกรอกระยะเวลา")}
    ${tile(hold ? "bad" : "ok", "alert", "Hold สินค้า", hold, "ครั้ง", `${Math.round(hold / n * 100)}% ของปัญหาทั้งหมด`)}
  </div>`;
  const notes = []; const byR = S.d.by === "retort", unitK = byR ? "หม้อ" : "หัวข้อ";
  // 80/20: กี่รายการแรกที่รวมกันได้ ≥ 80%
  const ranked = Object.entries(sumBy(L1, dKey)).sort((a, b) => b[1] - a[1]); const tot = ranked.reduce((a, r) => a + r[1], 0);
  if (tot > 0 && ranked.length >= 3) { let acc = 0, k = 0; for (const [, v] of ranked) { acc += v; k++; if (acc / tot >= .8) break; }
    if (k < ranked.length) { const names = ranked.slice(0, Math.min(k, 3)).map(([key]) => dName(key));
      notes.push(["info", "target", `<b>${k} ${unitK}แรก</b> (${esc(names.join(", "))}${k > 3 ? " …" : ""}) คิดเป็น <b>${Math.round(acc / tot * 100)}%</b> ของทั้งหมด จาก ${ranked.length} ${unitK} — แก้กลุ่มนี้ก่อนจะลดปัญหาได้มากที่สุด (หลัก 80/20)`]); } }
  // ปัญหาเดิมเกิดซ้ำที่หม้อเดิม
  const rep = {}; L1.forEach(x => { if (x.retort) { const k = x.retort + "|" + x.category; rep[k] = (rep[k] || 0) + 1; } });
  Object.entries(rep).filter(([, v]) => v >= 3).sort((a, b) => b[1] - a[1]).slice(0, 2).forEach(([k, v]) => { const [r, c] = k.split("|");
    notes.push(["bad", "alert", `<b>${esc(r)} · ${esc(catById(c)?.name || "หัวข้อที่ถูกลบ")}</b> เกิดซ้ำ ${v} ครั้ง — ควรวิเคราะห์สาเหตุราก (5 Why) และวางแผนป้องกัน`]); });
  // หม้อที่พบมากที่สุด
  if (!byR) { const rr = Object.entries(L1.reduce((m, x) => { const r = x.retort || "-"; m[r] = (m[r] || 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]);
    if (rr.length > 1 && rr[0][1] >= 3) notes.push(["info", "grid", `หม้อที่พบปัญหามากที่สุด <b>${esc(rr[0][0])}</b> ${rr[0][1]} ครั้ง (${Math.round(rr[0][1] / n * 100)}% ของทั้งหมด)`]); }
  // กะ
  const ds = L1.filter(x => x.shift === "DS").length, ns = n - ds;
  if (n >= 5 && Math.max(ds, ns) >= Math.max(1, Math.min(ds, ns)) * 1.5) notes.push(["warn", "clock", `กะ <b>${ns > ds ? "NS" : "DS"}</b> พบปัญหามากกว่าอย่างชัดเจน (${Math.max(ds, ns)} เทียบ ${Math.min(ds, ns)} ครั้ง)`]);
  // ช่วง 3 ชั่วโมงที่พบบ่อย
  const hr = Array(24).fill(0); L1.forEach(x => { const h = hourOf(x); if (h >= 0) hr[h]++; });
  let bi = 0, bv = -1; for (let i = 0; i < 24; i++) { const v = hr[i] + hr[(i + 1) % 24] + hr[(i + 2) % 24]; if (v > bv) { bv = v; bi = i; } }
  if (n >= 5 && bv / n >= .25) notes.push(["info", "clock", `ช่วงเวลาที่พบบ่อยที่สุด <b>${pad(bi)}:00–${pad((bi + 3) % 24)}:00 น.</b> (${bv} ครั้ง · ${Math.round(bv / n * 100)}%)`]);
  // ยังไม่ทราบสาเหตุ
  const unk = L1.filter(x => causeText(x) === UNKNOWN).length;
  if (unk) notes.push(["warn", "search", `ยังไม่ทราบสาเหตุ <b>${unk} รายการ</b> (${Math.round(unk / n * 100)}%) — ควรติดตามหาสาเหตุเพื่อป้องกันการเกิดซ้ำ`]);
  if (!notes.length) notes.push(["ok", "check", "ไม่พบรูปแบบผิดปกติที่ต้องจับตาในช่วงนี้"]);
  h += `<div class="notes">${notes.map(([c, ic, t]) => `<div class="note ${c}"><span class="ni">${I(ic)}</span><div>${t}</div></div>`).join("")}</div>`;
  return `<div class="card">${sec("spark", "ข้อสังเกตอัตโนมัติ", "ระบบคำนวณจากข้อมูลที่บันทึก · ใช้ประกอบการประชุม/รายงาน")}${h}</div>`;
}
function drawDashTrend(R, L1) {
  const el = $("#cDash"); if (!el) return;
  const n = daysBetween(R.f1, R.t1) + 1; const B = bucketsOf(R.f1, R.t1, n <= 45 ? "day" : n <= 200 ? "week" : "month");
  const d1 = B.list.map(b => L1.filter(x => x.date >= b.from && x.date <= b.to).reduce((a, x) => a + dmv(x), 0));
  const series = [{ name: "ปัญหา", color: "#2563eb", data: d1 }];
  const ma = B.unit === "วัน" && d1.length >= 10 ? d1.map((_, i) => { const w = d1.slice(Math.max(0, i - 6), i + 1); return w.reduce((a, v) => a + v, 0) / w.length; }) : null;
  if (ma) series.push({ name: "เฉลี่ย 7 วัน", color: "#f59e0b", data: ma, dash: true });
  $("#lDash").innerHTML = `<span><i style="background:#2563eb"></i>${B.unit === "วัน" ? "รายวัน" : "ราย" + B.unit}</span>${ma ? `<span><i style="background:#f59e0b"></i>ค่าเฉลี่ย 7 วัน</span>` : ""}`;
  svgChart(el, B, series, v => S.d.metric === "minutes" ? `${Math.round(v)} นาที` : `${Math.round(v * 10) / 10} ครั้ง`, true);
}
function groupSection(L1) {
  const m = {}; L1.forEach(x => { const g = catById(x.category)?.grp || "other"; m[g] = (m[g] || 0) + dmv(x); });
  const rows = Object.entries(m).filter(r => r[1] > 0).sort((a, b) => b[1] - a[1]); const tot = rows.reduce((a, r) => a + r[1], 0);
  const head = sec("pie", "สัดส่วนตามกลุ่มปัญหา", (S.d.metric === "minutes" ? "รวมนาที" : "จำนวนครั้ง"));
  if (!tot) return `<div class="card">${head}<p class="sub">ไม่มีข้อมูล</p></div>`;
  let off = 0; const gap = rows.length > 1 ? .6 : 0;
  const segs = rows.map(([g, v]) => { const G = GROUPS[g] || GROUPS.other, p = v / tot * 100, len = Math.max(.01, p - gap);
    const s = `<circle r="15.9155" cx="21" cy="21" fill="none" stroke="${G.color}" stroke-width="5.4" stroke-dasharray="${len.toFixed(2)} ${(100 - len).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}"><title>${esc(G.name)} · ${dfmt(dv(v))} (${Math.round(p)}%)</title></circle>`; off += p; return s; }).join("");
  return `<div class="card">${head}<div class="donut">
    <svg viewBox="0 0 42 42" role="img" aria-label="สัดส่วนตามกลุ่มปัญหา"><circle r="15.9155" cx="21" cy="21" fill="none" stroke="#f1f5f9" stroke-width="5.4"/><g transform="rotate(-90 21 21)">${segs}</g>
      <text x="21" y="22" text-anchor="middle" class="dn-v">${dv(tot)}</text><text x="21" y="27" text-anchor="middle" class="dn-u">${dunit()}</text></svg>
    <div class="dl">${rows.map(([g, v]) => { const G = GROUPS[g] || GROUPS.other, p = Math.round(v / tot * 100);
      return `<div class="dl-r"><i style="background:${G.color}"></i><span>${esc(G.name)}</span><b>${dv(v)}<small>${p}%</small></b><span class="tr"><s style="width:${v / rows[0][1] * 100}%;background:${G.color}"></s></span></div>`; }).join("")}</div>
  </div></div>`;
}
function hourSection(L1) {
  const head = sec("clock", "ช่วงเวลาที่เกิดปัญหา", "แยกตามชั่วโมง กะ และวันในสัปดาห์");
  if (!L1.length) return `<div class="card">${head}<p class="sub">ไม่มีข้อมูล</p></div>`;
  const hr = Array(24).fill(0); L1.forEach(x => { const h = hourOf(x); if (h >= 0) hr[h] += dmv(x); }); const mx = Math.max(1, ...hr);
  const ds = L1.filter(x => x.shift === "DS").reduce((a, x) => a + dmv(x), 0), ns = L1.filter(x => x.shift !== "DS").reduce((a, x) => a + dmv(x), 0), tot = ds + ns;
  const dow = Array(7).fill(0); L1.forEach(x => { dow[new Date(x.date + "T00:00:00").getDay()] += dmv(x); }); const mxd = Math.max(1, ...dow);
  const pc = v => tot ? Math.round(v / tot * 100) : 0;
  return `<div class="card">${head}
    <div class="hrs">${hr.map((v, i) => `<span class="${v ? (shiftOf(pad(i) + ":00") === "DS" ? "ds" : "ns") : "z"}" style="height:${v ? Math.max(4, v / mx * 100) : 0}%" title="${pad(i)}:00–${pad(i)}:59 น. · ${dfmt(dv(v))}">${v ? `<em>${dv(v)}</em>` : ""}</span>`).join("")}</div>
    <div class="hrs-x">${hr.map((_, i) => `<span>${i % 3 ? "" : pad(i)}</span>`).join("")}</div>
    <div class="shl"><span><i class="ds"></i>กะ DS <b>${dv(ds)}</b> (${pc(ds)}%)</span><span><i class="ns"></i>กะ NS <b>${dv(ns)}</b> (${pc(ns)}%)</span><span class="sub" style="font-size:12px">${shiftHint()}</span></div>
    <div class="split2">${ds ? `<i class="ds" style="width:${pc(ds)}%"></i>` : ""}${ns ? `<i class="ns" style="flex:1"></i>` : ""}</div>
    <span class="lab" style="margin:14px 0 6px 2px">วันในสัปดาห์</span>
    <div class="dows">${[1, 2, 3, 4, 5, 6, 0].map(d => `<div class="${dow[d] ? "on" : ""}" style="--a:${(0.1 + 0.55 * dow[d] / mxd).toFixed(2)}" title="วัน${TH_DAYS[d]} · ${dfmt(dv(dow[d]))}">${TH_DOW[d]}<b>${dv(dow[d])}</b></div>`).join("")}</div>
  </div>`;
}
function cmpBars(rows, pr, pr2, L) {
  if (!rows.length) return `<div class="empty"><div class="ic">${I("check")}</div><h3>ไม่พบปัญหาในช่วงที่เลือก</h3></div>`;
  const mx = Math.max(1, ...rows.flatMap(r => [r.a, r.b]));
  const st = mx <= 4 ? 1 : Math.ceil(mx / 4); const top = Math.ceil(mx / st) * st; const ticks = []; for (let v = 0; v <= top; v += st) ticks.push(v);
  return `<div class="cb-leg"><span><i class="c1"></i><b>ช่วงที่ 1</b> ${pr}</span><span><i class="c2"></i><b>ช่วงที่ 2</b> ${pr2}</span><em>เรียงตามจำนวนช่วงนี้ · ▲ แย่ลง ▼ ดีขึ้น · แตะเพื่อดูแนวโน้ม</em></div>
  <div class="cb">
    <div class="cb-row cb-ax"><span></span><span class="cb-track">${ticks.map(v => `<i style="left:${v / top * 100}%">${v}</i>`).join("")}</span><span class="cb-ch">เปลี่ยนแปลง</span></div>
    ${rows.map((r, i) => `<button class="cb-row" data-trend="${esc(r.k)}"><span class="cb-n"><em>${i + 1}</em><span><b>${esc(dName(r.k))}</b><small>${esc(dSub(r.k, L))}</small></span></span>
      <span class="cb-track">${ticks.map(v => `<s style="left:${v / top * 100}%"></s>`).join("")}
        <span class="bar1" style="width:${r.a / top * 100}%"></span><label class="v1" style="left:${r.a / top * 100}%">${S.d.metric === "minutes" ? Math.round(r.a) : r.a}</label>
        <span class="bar2" style="width:${r.b / top * 100}%"></span><label class="v2" style="left:${r.b / top * 100}%">${S.d.metric === "minutes" ? Math.round(r.b) : r.b}</label></span>
      <span class="cb-ch">${chgPill(r.a, r.b)}</span></button>`).join("")}
  </div>`;
}
function heatSection(R, L1, L2) {
  const days = dayList(R.f1, R.t1).slice(-31);
  const m1 = sumBy(L1, dKey), m2 = sumBy(L2, dKey);
  const keys = Object.keys(m1).filter(k => m1[k] > 0).sort((a, b) => m1[b] - m1[a]);
  if (!keys.length) return "";
  const groups = {};
  keys.forEach(k => { const g = S.d.by === "retort" ? (dSub(k, L1).split(",")[0] || "อื่นๆ") : (catById(k)?.grp || "other"); (groups[g] = groups[g] || []).push(k); });
  const gOrder = Object.keys(groups).sort((a, b) => groups[b].reduce((s, k) => s + m1[k], 0) - groups[a].reduce((s, k) => s + m1[k], 0));
  const cell = {}; L1.forEach(x => { const k = dKey(x) + "|" + x.date; cell[k] = (cell[k] || 0) + dmv(x); });
  const mxc = Math.max(1, ...Object.values(cell));
  const head = `<tr><th class="hn"></th>${days.map(d => { const dt = new Date(d + "T00:00:00"); return `<th class="hd${dt.getDay() === 0 ? " sun" : ""}"><small>${TH_DOW[dt.getDay()]}</small>${dt.getDate()}/${dt.getMonth() + 1}</th>`; }).join("")}<th class="hx">รวม</th><th class="hx">หม้อที่พบบ่อย</th></tr>`;
  const topRet = k => { const m = {}; L1.filter(x => dKey(x) === k).forEach(x => { const r = S.d.by === "retort" ? (causeText(x) || "-") : (x.retort || "-"); m[r] = (m[r] || 0) + 1; }); const e = Object.entries(m).sort((a, b) => b[1] - a[1])[0]; return e ? `${e[0]} (${e[1]})` : "-"; };
  return gOrder.map(g => { const ks = groups[g]; const G = S.d.by === "retort" ? { name: g, color: "#1b2a41", icon: "factory" } : (GROUPS[g] || GROUPS.other);
    const gt = ks.reduce((s, k) => s + m1[k], 0);
    return `<div class="hgrp" style="--gc:${G.color}"><div class="hg-h"><span class="gic">${I(G.icon)}</span><b>${esc(G.name)}</b><span class="hchip bad">พบ ${dfmt(gt)}</span><span class="hchip">${ks.length} ${S.d.by === "retort" ? "หม้อ" : "หัวข้อ"}ที่พบปัญหา</span></div>
      <div class="tscroll"><table class="heat">${head}${ks.map((k, i) => `<tr data-trend="${esc(k)}"><td class="hn">${S.d.by === "retort" ? `<small>${esc(dSub(k, L1))}</small>` : ""}<span><em>${i + 1}</em>${esc(dName(k))}</span></td>
        ${days.map(d => { const v = cell[k + "|" + d] || 0; return v ? `<td class="hc on" style="--a:${(0.3 + 0.7 * v / mxc).toFixed(2)}" title="${thLong(d)} · ${dfmt(v)}">${S.d.metric === "minutes" ? Math.round(v) : v}</td>` : `<td class="hc"></td>`; }).join("")}
        <td class="hx"><b>${S.d.metric === "minutes" ? Math.round(m1[k]) : m1[k]}</b></td><td class="hx small">${esc(S.d.by === "retort" ? "" : topRet(k))}</td></tr>`).join("")}</table></div></div>`; }).join("")
    + (dayList(R.f1, R.t1).length > 31 ? `<p class="sub" style="margin:-4px 4px 12px">ตารางรายวันแสดง 31 วันล่าสุดของช่วงที่เลือก</p>` : "");
}
function moreSection(L, total) {
  if (!L.length) return "";
  const g = f => { const m = {}; L.forEach(x => { const k = f(x); m[k] = (m[k] || 0) + dmv(x); }); return Object.entries(m).sort((a, b) => b[1] - a[1]); };
  const fm = v => dfmt(v);
  const hb = (rows) => rows.map(([n, v]) => `<div class="hb"><span class="n">${esc(n)}</span><span class="v">${S.d.metric === "minutes" ? Math.round(v) : v}<small>${total ? Math.round(v / total * 100) : 0}%</small></span><span class="track"><span class="fill" style="width:${total ? v / total * 100 : 0}%"></span></span></div>`).join("");
  return `<div style="margin-top:4px">
    <div class="card">${sec("factory", "แยกตามพื้นที่ / โปรแกรม")}${hb(g(x => x.plant || "ไม่ระบุพื้นที่"))}
      <span class="lab" style="margin:16px 0 4px 2px">โปรแกรมที่ใช้ตอนเกิดปัญหา</span>${(() => { const P = g(x => pgNorm(x.program) ? (pgNorm(x.program) === PG_NONE ? "ไม่มี PG" : "โปรแกรม P" + pgNorm(x.program)) : "").filter(r => r[0]); const none = L.filter(x => !x.program).length;
        return (P.length ? hb(P.slice(0, 8)) : `<p class="sub" style="margin:4px 2px">ยังไม่มีรายการที่ระบุโปรแกรม</p>`) + (none && P.length ? `<div class="sub" style="margin-top:6px">ไม่ระบุโปรแกรม ${none} รายการ</div>` : ""); })()}</div>
  </div>`;
}
function pdDashSection(PDG) {
  const pdDayOf = x => (x.values || {}).ir_pddate || x.date || "";
  const rows = PDG.slice(0, 12).map(g => { const x = g[0], v = x.values || {}, tags = (typeof pdTagsOf === "function" ? pdTagsOf(irRowsOf(x)) : []).join(", ");
    return `<tr><td class="l"><b>${esc(v.ir_pdno || "—")}</b></td><td>${esc(dmy(pdDayOf(x)))}</td><td class="l">${esc([x.plant, x.retort].filter(Boolean).join(" · "))}${tags || x.batch ? `<small>${esc(tags || x.batch)}</small>` : ""}</td>
      <td class="l">${esc(g.map(y => catById(y.category)?.name || "หัวข้อที่ถูกลบ").join(" · "))}${causeText(x) ? `<small>สาเหตุ: ${esc(causeText(x))}</small>` : ""}</td>
      <td>${(n => n ? `<span class="pdd-st ok">${esc(n)} อนุมัติ</span>` : `<span class="pdd-st">${pdWaitTxt()}</span>`)([...new Set(["sm", "ddm", "pa", "coo"].map(k => String((pdShOf(x) || {})[k + "_sig"] || "").trim()).filter(Boolean))].join(", "))}</td></tr>`; }).join("");
  return `<div class="card dcard pdd">${sec("alert", "ปัญหาที่ออก Process Deviation", `${PDG.length} ฉบับในช่วงนี้ · เรียงจากวันที่ออก PD ล่าสุด`, S.role === "sup" ? `<button class="ghost sm" data-pdgo="1">ดูในหน้า Process Deviation ›</button>` : "")}
    <div class="tscroll"><table class="pdd-t"><thead><tr><th class="l">เลขที่ PD</th><th>วันที่ออก</th><th class="l">พื้นที่ · หม้อ / รอบ</th><th class="l">ปัญหา</th><th>สถานะ</th></tr></thead><tbody>${rows}</tbody></table></div>
    ${PDG.length > 12 ? `<p class="sub" style="margin:8px 2px 0">แสดง 12 ฉบับล่าสุด จากทั้งหมด ${PDG.length} ฉบับ</p>` : ""}</div>`;
}
function wireDash() {
  const D = S.d; const m = $("#main"); const re = () => { saveDash(); viewAnalyze(); };
  m.onclick = e => {
    const b = e.target.closest("button,[data-trend]"); if (!b) return; const ds = b.dataset;
    if (b.id === "dPrint") { window.print(); return; }
    if (ds.viewGo2) { S.view = ds.viewGo2; render(); window.scrollTo(0, 0); return; }
    if (ds.pdgo) { const R = dashRanges(); Object.assign(PDV, { range: "custom", from: R.f1, to: R.t1, q: "" }); S.view = "pd"; render(); window.scrollTo(0, 0); return; }
    if (ds.dn) { D.n = +ds.dn; D.f1 = D.t1 = ""; DX.c1 = false; re(); }
    else if (ds.dby) { D.by = ds.dby; re(); }
    else if (ds.dpl) { D.plant = ds.dpl; re(); }
    else if (ds.dkind) { D.kind = ds.dkind; re(); }
    else if (ds.dm) { D.metric = ds.dm; re(); }
    else if (b.id === "dGo1") { const f = $("#dF1").value, t = $("#dT1").value; if (!f || !t || f > t) return toast("เลือกวันที่ให้ถูกต้อง"); D.f1 = f; D.t1 = t; re(); }
    else if (b.id === "dPrev") { D.f2 = D.t2 = ""; re(); }
    else if (b.id === "dC1") { DX.c1 = !DX.c1; viewAnalyze(); }
    else if (b.id === "dGo2") { const f = $("#dF2").value, t = $("#dT2").value; if (!f || !t || f > t) return toast("เลือกวันที่ให้ถูกต้อง"); D.f2 = f; D.t2 = t; re(); }
    else if (ds.trend != null) { if (ds.tby && D.by !== ds.tby) { D.by = ds.tby; saveDash(); } trendModal(ds.trend, "sel"); }
  };
}
