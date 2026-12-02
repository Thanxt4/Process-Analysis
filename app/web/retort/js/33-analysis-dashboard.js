/* ---------- วิเคราะห์: Dashboard แบบหน้า Process Control / GMP ---------- */
const TH_MON = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
const TH_DOW = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];
const thShort = s => { const d = new Date(s + "T00:00:00"); return `${d.getDate()} ${TH_MON[d.getMonth()]}`; };
const thLong = s => { const d = new Date(s + "T00:00:00"); return `${d.getDate()} ${TH_MON[d.getMonth()]} ${d.getFullYear() + 543}`; };
const dayList = (a, b) => { const out = []; for (let d = a; d <= b; d = addDays(d, 1)) out.push(d); return out; };
function dashState() {
  const D = S.d || (S.d = Object.assign({ n: U.dash.days, f1: "", t1: "", f2: "", t2: "", plant: "all", by: "cat", metric: "count" }, lsGet("rt_dash", {})));
  return D;
}
const saveDash = () => lsSet("rt_dash", S.d);
function dashRanges() {
  const D = dashState(), t = todayISO();
  const [f1, t1] = D.f1 && D.t1 && D.f1 <= D.t1 ? [D.f1, D.t1] : [addDays(t, -((+D.n || 14) - 1)), t];
  const span = daysBetween(f1, t1) + 1;
  const [f2, t2] = D.f2 && D.t2 && D.f2 <= D.t2 ? [D.f2, D.t2] : [addDays(f1, -span), addDays(f1, -1)];
  return { f1, t1, f2, t2, custom2: !!(D.f2 && D.t2) };
}
const dmv = x => S.d.metric === "minutes" ? (num(x.duration) || 0) : 1;
const dfmt = v => S.d.metric === "minutes" ? `${Math.round(v)} นาที` : `${v} ครั้ง`;
const dunit = () => S.d.metric === "minutes" ? "นาที" : "ครั้ง";
function dItems(from, to, plant) { const k = (S.d || {}).kind || "all"; return Object.values(S.items).filter(x => x.date >= from && x.date <= to && (plant === "all" || x.plant === plant) && (k === "all" || (k === "pd" ? isPD(x) : kindOf(x) === k))); }
function dKey(x) { return S.d.by === "retort" ? (x.retort || "-") : x.category; }
function dName(k) { return S.d.by === "retort" ? k : (catById(k)?.name || "หัวข้อที่ถูกลบ"); }
function dSub(k, L) {
  if (S.d.by === "retort") { const ps = [...new Set(L.filter(x => (x.retort || "-") === k).map(x => x.plant).filter(Boolean))]; return ps.join(", ") || "ไม่ระบุพื้นที่"; }
  return grpOf(catById(k)).name;
}
const sumBy = (L, f) => { const m = {}; L.forEach(x => { const k = f(x); m[k] = (m[k] || 0) + dmv(x); }); return m; };
function chgPill(a, b, big) {
  const d = a - b; if (!a && !b) return `<span class="cpill z">–</span>`;
  const t = S.d.metric === "minutes" ? Math.round(Math.abs(d)) : Math.abs(d);
  return d > 0 ? `<span class="cpill up">▲ +${t}</span>` : d < 0 ? `<span class="cpill dn">▼ -${t}</span>` : `<span class="cpill z">เท่าเดิม</span>`;
}
const DX = { c1: false };  // เปิดช่องเลือกวันที่เอง
/* Dashboard: รายงานปัญหา Retort ล้วนๆ (ไม่มีเทียบดีขึ้น/แย่ลง) · ตัวเลขสรุป → แนวโน้ม → อันดับปัญหา/หม้อ → สัดส่วน/ช่วงเวลา → ตารางรายวัน */
function viewAnalyze() {
  const D = dashState(); const R = dashRanges(); const UD = U.dash;
  if (!Object.keys(S.items).length) {
    $("#main").innerHTML = `<div class="card empty"><div class="ic">${I("chart")}</div><h2>ยังไม่มีข้อมูลให้วิเคราะห์</h2><p class="sub">เริ่มบันทึกปัญหาที่หน้า บันทึก แล้วกลับมาดูที่นี่</p><button class="pri" data-go-log style="margin-top:12px">${I("plus")}ไปหน้าบันทึก</button></div>`;
    $("[data-go-log]").onclick = () => { S.view = "log"; render(); }; return;
  }
  const plants = plantsList();
  const A1 = dItems(R.f1, R.t1, "all"), L1 = dItems(R.f1, R.t1, D.plant);
  const days1 = daysBetween(R.f1, R.t1) + 1, tot1 = L1.reduce((a, x) => a + dmv(x), 0), n1 = L1.length;
  const plantLabel = D.plant === "all" ? "ทุกพื้นที่" : D.plant, pr = `${thShort(R.f1)} – ${thShort(R.t1)}`;
  // ตัวเลขสรุป
  const withDur = L1.filter(x => num(x.duration) != null), mins = Math.round(withDur.reduce((a, x) => a + num(x.duration), 0));
  const byRet = Object.entries(L1.reduce((m, x) => { if (x.retort) m[x.retort] = (m[x.retort] || 0) + dmv(x); return m; }, {})).sort((a, b) => b[1] - a[1]);
  const byCat = Object.entries(L1.reduce((m, x) => { m[x.category] = (m[x.category] || 0) + dmv(x); return m; }, {})).sort((a, b) => b[1] - a[1]);
  const hold = L1.filter(x => x.impact === "hold").length, wait = reportGroups(L1.filter(x => kindOf(x) === "ir" && !x.approvedBy)).length, daysWith = new Set(L1.map(x => x.date)).size;
  const nGen = L1.filter(x => kindOf(x) === "gen").length, nIR = L1.length - nGen, dk = D.kind || "all";
  const daily = dayList(R.f1, R.t1).map(d => L1.filter(x => x.date === d).length);
  const spark = (() => { const mx = Math.max(1, ...daily), w = 120, h = 34, k = daily.length;
    if (k < 2) return ""; const pts = daily.map((v, i) => `${(i / (k - 1) * w).toFixed(1)},${(h - 2 - v / mx * (h - 6)).toFixed(1)}`);
    return `<svg class="kp-sp" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><path d="M0,${h} L${pts.join(" L")} L${w},${h} Z" fill="rgba(245,158,11,.18)"/><path d="M${pts.join(" L")}" fill="none" stroke="#f59e0b" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>`; })();
  const topCat = byCat[0] ? catById(byCat[0][0]) : null;
  // ปัญหาที่ออก Process Deviation ในช่วงนี้ (นับเป็นฉบับ = 1 รายงาน) · ใหม่ → เก่า
  const pdDayOf = x => (x.values || {}).ir_pddate || x.date || "";
  const PDG = reportGroups(L1.filter(isPD)).sort((a, b) => (pdDayOf(b[0]) + (b[0].time || "")).localeCompare(pdDayOf(a[0]) + (a[0].time || "")));
  const kpi = (cls, ic, lab, val, unit, sub, extra = "") => `<div class="kp ${cls}"><div class="kp-h"><span class="kp-ic">${I(ic)}</span><small>${lab}</small></div><b>${val}<i>${unit}</i></b><span class="kp-s">${sub}</span>${extra}</div>`;
  // อันดับ (แถบเดียว ไม่มีการเทียบ)
  // จำนวนรอบหม้อในช่วงที่เลือก (จากหน้า รอบหม้อ) · ใช้ในอันดับหม้อ
  const RR = RUNS.key === R.f1 + R.t1 ? runsDaily(RUNS.items) : null, runN = {};
  if (RR) Object.entries(RR).forEach(([k, n]) => { const r = k.split("|")[1]; runN[r] = (runN[r] || 0) + n; });
  const retRun = k => { const L = L1.filter(x => x.retort === k), n = runN[k] || 0;
    if (!RR) return `<span class="rk-run">${L.length} ปัญหา · กำลังโหลดจำนวนรอบ…</span>`;
    const p = probRunsCapped(L.filter(x => RR[prodDate(x) + "|" + k] != null), RR).total, pc = n ? p / n * 100 : null;
    return `<span class="rk-run"><b>${n ? n.toLocaleString() : "–"}</b> รอบ · มีปัญหา <b>${p}</b> รอบ${pc != null ? ` · <b class="${pc >= 20 ? "hi" : pc >= 10 ? "md" : "lo"}">${pc < 10 && pc > 0 ? pc.toFixed(1) : Math.round(pc)}%</b> <span class="na">(% = รอบที่มีปัญหา ${p} ÷ ${n} รอบ)</span>` : n ? "" : ` <span class="na">(ยังไม่ใส่รอบ)</span>`}</span>`; };
  // อันดับหม้อ: จำนวนรอบที่มีปัญหา (นับเฉพาะวันที่ใส่จำนวนรอบแล้ว · ไม่เกินจำนวนรอบของวันนั้น)
  const byRetRun = RR ? [...new Set(L1.map(x => x.retort).filter(Boolean))].map(k => [k, probRunsCapped(L1.filter(x => x.retort === k && RR[prodDate(x) + "|" + k] != null), RR).total]).filter(r => r[1] > 0).sort((a, b) => b[1] - a[1]) : [];
  const rank = (rows, kind) => { if (!rows.length) return `<p class="sub" style="margin:6px 2px">ไม่พบปัญหาในช่วงนี้</p>`;
    const mx = rows[0][1], tot = rows.reduce((a, r) => a + r[1], 0);
    return `<div class="rk-l">${rows.slice(0, 10).map(([k, v], i) => { const c = kind === "cat" ? catById(k) : null, G = c ? grpOf(c) : null;
      const sub = kind === "cat" ? (G ? G.name : "") : ((L1.find(x => x.retort === k) || {}).plant || "");
      const topC = kind === "retort" ? (Object.entries(L1.filter(x => x.retort === k).reduce((m, x) => { m[x.category] = (m[x.category] || 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1])[0] || [])[0] : "";
      return `<button class="rk ${i < 3 ? "top" : ""}" data-trend="${esc(k)}" data-tby="${kind}" style="--rc:${G ? G.color : "#1b2a41"}"><em>${i + 1}</em>
        <span class="nm"><b>${esc(kind === "cat" ? (c ? c.name : "หัวข้อที่ถูกลบ") : k)}</b><small>${esc(sub)}${topC ? ` · บ่อยสุด: ${esc(catById(topC)?.name || "-")}` : ""}</small>${kind === "retort" ? retRun(k) : ""}</span>
        <span class="tr"><i style="width:${Math.max(3, v / mx * 100)}%"></i></span><span class="v">${dv(v)}<small>${Math.round(v / tot * 100)}%</small></span></button>`; }).join("")}</div>`; };
  let h = `<div class="dash dx">
  <div class="dx-head"><div class="dx-t"><b>Dashboard</b><span>รายงานปัญหา Retort · ${esc(plantLabel)} · ${pr} · ${days1} วัน</span></div>
    <button class="dh-btn sm" id="dPrint">${I("printer")}<span>พิมพ์ / PDF</span></button></div>
  <div class="dx-bar">
    <div class="dx-row">
      <div class="dx-grp"><span class="dx-lab">${I("calendar")}ช่วงเวลา</span>
        <div class="seg dseg">${[7, 14, 30, 90].map(n => `<button data-dn="${n}" class="${!D.f1 && +D.n === n ? "on" : ""}">${n} วัน</button>`).join("")}<button id="dC1" class="${D.f1 || DX.c1 ? "on" : ""}">กำหนดเอง</button></div></div>
      <div class="seg dseg3">${[["count", "จำนวนครั้ง"], ["minutes", "รวมนาที"]].map(([v, l]) => `<button data-dm="${v}" class="${D.metric === v ? "on" : ""}">${l}</button>`).join("")}</div>
    </div>
    ${DX.c1 ? `<div class="dx-cust"><span class="dx-lab">ตั้งแต่</span><input type="date" id="dF1" value="${R.f1}"><span>–</span><input type="date" id="dT1" value="${R.t1}"><button class="pri sm" id="dGo1">แสดง</button></div>` : ""}
    <div class="dx-row"><div class="dx-grp"><span class="dx-lab">${I("list")}ประเภท</span>
      <div class="seg dseg dkind">${[["all", "ทั้งหมด"], ["gen", "ปัญหาทั่วไป"], ["ir", "IR"], ["pd", "Process Deviation"]].map(([v, l]) => `<button data-dkind="${v}" class="${dk === v ? "on" : ""} k-${v}">${l}</button>`).join("")}</div></div></div>
    <div class="dx-row"><div class="dx-grp dx-pl"><span class="dx-lab">${I("factory")}พื้นที่</span>
      ${[...plants, "all"].map(p => { const n = A1.filter(x => p === "all" || x.plant === p).reduce((a, x) => a + dmv(x), 0);
        return `<button class="pchip ${D.plant === p ? "on" : ""}" data-dpl="${esc(p)}">${p === "all" ? "ทุกพื้นที่" : esc(p)}<span>${dv(n)}</span></button>`; }).join("")}</div></div>
  </div>
  <div class="kps">
    ${kpi("k1", "alert", dk === "pd" ? "ปัญหาที่ออก PD" : dk === "ir" ? "ปัญหา IR" : dk === "gen" ? "ปัญหาทั่วไป" : "ปัญหาทั้งหมด", n1, "ครั้ง", `เฉลี่ย ${(n1 / days1).toFixed(1)} ครั้ง/วัน · พบ ${daysWith}/${days1} วัน`, spark)}
    ${dk === "all" ? `<div class="kp ksplit"><div class="kp-h"><span class="kp-ic">${I("list")}</span><small>แยกประเภท</small></div>
      <div class="ks"><button data-dkind="gen"><b>${nGen}</b><span>ปัญหาทั่วไป</span></button><button data-dkind="ir" class="ir"><b>${nIR}</b><span>IR</span></button></div>
      <span class="kp-s">ทั่วไป ${n1 ? Math.round(nGen / n1 * 100) : 0}% · IR ${n1 ? Math.round(nIR / n1 * 100) : 0}%</span></div>` : ""}
    ${kpi("k2", "clock", "เวลาที่เสียไป", mins.toLocaleString(), "นาที", withDur.length ? `≈ ${(mins / 60).toFixed(1)} ชม. · เฉลี่ย ${Math.round(mins / withDur.length)} นาที/ครั้ง` : "ยังไม่มีการกรอกระยะเวลา")}
    ${kpi(hold ? "k5 bad" : "k5", "alert", "Hold สินค้า", hold, "ครั้ง", (() => { const q = L1.filter(x => x.impact === "hold").reduce((a, x) => a + (+x.holdQty || 0), 0);
      return (q ? `จำนวนรวม <b>${q.toLocaleString()}</b>` : "") + (dk !== "gen" ? `${q ? " · " : ""}IR รออนุมัติ ${wait} รายการ` : ""); })())}
  </div>
  ${UD.trend ? `<div class="card dcard">${sec("trend", "แนวโน้มปัญหา", `${pr} · ชี้/แตะกราฟเพื่อดูตัวเลข`)}<div class="chart"><div class="svgc" id="cDash"></div></div><div class="legend" id="lDash"></div></div>` : ""}
  ${UD.trend && byRet.length ? `<div class="card dcard">${sec("trend", "แนวโน้มหม้อที่พบปัญหามากสุด", `Top ${Math.min(5, byRet.length)} หม้อ · แตะชื่อหม้อเพื่อดูแนวโน้มของแต่ละปัญหา`)}
    <div class="rtt" id="rtTabs"></div><div class="chart" style="height:290px"><div class="svgc" id="cRet"></div></div><div class="legend" id="lRet"></div></div>` : ""}
  <div class="dgrid2">
    <div class="card dcard">${sec("tag", "ปัญหาที่พบบ่อย", `Top 10 · แตะเพื่อดูแนวโน้ม`)}${rank(byCat, "cat")}</div>
    <div class="card dcard">${sec("grid", "หม้อที่มีรอบเกิดปัญหามากที่สุด", RR ? `Top 10 · เรียงตามจำนวนรอบที่มีปัญหา (รอบเดียวหลายปัญหา = 1 รอบ) · แตะเพื่อดูแนวโน้ม` : `Top 10 · กำลังโหลดจำนวนรอบ…`)}${rank(RR ? byRetRun : byRet, "retort")}</div>
  </div>
  ${runSection(R, D.plant)}
  ${UD.groups || UD.hours ? `<div class="dgrid2">${UD.groups ? groupSection(L1) : ""}${UD.hours ? hourSection(L1) : ""}</div>` : ""}
  ${UD.heat && L1.length ? `<div class="dtitle"><div><h2>ตารางรายวัน</h2><div class="sub">สีเข้ม = พบมาก · แตะแถวเพื่อดูกราฟแนวโน้ม</div></div>
    <div class="seg dseg2">${[["cat", "ตามปัญหา"], ["retort", "ตามหม้อ"]].map(([v, l]) => `<button data-dby="${v}" class="${D.by === v ? "on" : ""}">${l}</button>`).join("")}</div></div>${heatSection(R, L1, [])}` : ""}
  ${UD.more ? moreSection(L1, tot1) : ""}
  </div>`;
  $("#main").innerHTML = h; wireDash();
  drawDashTrend(R, L1);
  drawRetTrend(R, L1, byRet);
}
/* แนวโน้มหม้อที่พบปัญหามากสุด (กราฟเส้นโค้ง) · ภาพรวม = เส้นของ Top 5 หม้อ · เลือกหม้อ = เส้นแยกตามปัญหาของหม้อนั้น */
const RT_COL = ["#2563eb", "#ea580c", "#16a34a", "#f59e0b", "#db2777", "#7c3aed", "#94a3b8"];
function drawRetTrend(R, L1, byRet) {
  const el = $("#cRet"); if (!el) return;
  const top = byRet.slice(0, 5); if (top.length && DX.rt && !top.some(r => r[0] === DX.rt)) DX.rt = "";
  $("#rtTabs").innerHTML = `<button data-rt="" class="${!DX.rt ? "on" : ""}">ภาพรวม Top ${top.length}</button>` +
    top.map(([k, v], i) => `<button data-rt="${esc(k)}" class="${DX.rt === k ? "on" : ""}"><i style="background:${RT_COL[i]}"></i>${esc(k)} · ${dv(v)}</button>`).join("");
  $("#rtTabs").onclick = e => { const b = e.target.closest("[data-rt]"); if (!b) return; DX.rt = b.dataset.rt; drawRetTrend(R, L1, byRet); };
  const n = daysBetween(R.f1, R.t1) + 1, B = bucketsOf(R.f1, R.t1, n <= 45 ? "day" : n <= 200 ? "week" : "month");
  const inB = (x, b) => x.date >= b.from && x.date <= b.to;
  let series;
  if (!DX.rt) series = top.map(([k], i) => ({ name: k, color: RT_COL[i], data: B.list.map(b => L1.filter(x => x.retort === k && inB(x, b)).reduce((a, x) => a + dmv(x), 0)) }));
  else {
    const L = L1.filter(x => x.retort === DX.rt);
    const cats = Object.entries(L.reduce((m, x) => { m[x.category] = (m[x.category] || 0) + dmv(x); return m; }, {})).sort((a, b) => b[1] - a[1]);
    const main = cats.slice(0, 5).map(c => c[0]), rest = cats.slice(5).map(c => c[0]);
    series = main.map((c, i) => ({ name: catById(c)?.name || "หัวข้อที่ถูกลบ", color: RT_COL[i], data: B.list.map(b => L.filter(x => x.category === c && inB(x, b)).reduce((a, x) => a + dmv(x), 0)) }));
    if (rest.length) series.push({ name: "อื่น ๆ", color: RT_COL[6], data: B.list.map(b => L.filter(x => rest.includes(x.category) && inB(x, b)).reduce((a, x) => a + dmv(x), 0)) });
  }
  $("#lRet").innerHTML = series.map((s, k) => `<button type="button" class="lg-b" data-sk="${k}"><i style="background:${s.color}"></i>${esc(s.name)}<b>${dv(s.data.reduce((a, v) => a + v, 0))}</b></button>`).join("") + `<span class="sub" style="font-size:12px">· แตะชื่อเพื่อเน้นเส้น</span>`;
  svgSmooth(el, B, series, v => S.d.metric === "minutes" ? `${Math.round(v)} นาที` : `${Math.round(v * 10) / 10} ครั้ง`, $("#lRet"));
}
// กราฟเส้นโค้งนุ่ม (monotone · ไม่พุ่งเกินจริง/ไม่ติดลบ) + พื้นไล่สี · ชี้ดูตัวเลข · แตะชื่อในคำอธิบายเพื่อเน้นเส้นนั้น
function smoothPath(P) {
  if (P.length < 2) return P.length ? `M${P[0][0]},${P[0][1]}` : "";
  const n = P.length, dx = [], m = [], t = [];
  for (let i = 0; i < n - 1; i++) { dx[i] = P[i + 1][0] - P[i][0]; m[i] = (P[i + 1][1] - P[i][1]) / (dx[i] || 1); }
  t[0] = m[0]; t[n - 1] = m[n - 2];
  for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : 3 * (dx[i - 1] + dx[i]) / ((2 * dx[i] + dx[i - 1]) / m[i - 1] + (dx[i] + 2 * dx[i - 1]) / m[i]);
  let d = `M${P[0][0].toFixed(1)},${P[0][1].toFixed(1)}`;
  for (let i = 0; i < n - 1; i++) { const h = dx[i] / 3;
    d += ` C${(P[i][0] + h).toFixed(1)},${(P[i][1] + t[i] * h).toFixed(1)} ${(P[i + 1][0] - h).toFixed(1)},${(P[i + 1][1] - t[i + 1] * h).toFixed(1)} ${P[i + 1][0].toFixed(1)},${P[i + 1][1].toFixed(1)}`; }
  return d;
}
function svgSmooth(el, B, series, fmt, legend) {
  if (!el) return;
  const W = Math.max(280, el.clientWidth || 600), H = Math.max(160, el.clientHeight || 240), L = 34, R = 18, T = 14, Bt = 26;
  const n = B.list.length, max = Math.max(1, ...series.flatMap(s => s.data));
  const step = max <= 5 ? 1 : Math.ceil(max / 5 / (max > 50 ? 10 : max > 20 ? 5 : 1)) * (max > 50 ? 10 : max > 20 ? 5 : 1), top = Math.ceil(max * 1.08 / step) * step;
  const x = i => L + (n <= 1 ? (W - L - R) / 2 : i * (W - L - R) / (n - 1)), y = v => T + (H - T - Bt) * (1 - v / top);
  const uid = "sm" + Math.random().toString(36).slice(2, 8);
  let defs = "", g = "";
  for (let v = 0; v <= top; v += step) g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="#e2e8f0" stroke-width="1" ${v ? 'stroke-dasharray="3 5"' : ""}/><text class="ax" x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${Math.round(v)}</text>`;
  const every = Math.ceil(n / Math.max(1, Math.floor((W - L - R) / 56)));
  B.list.forEach((b, i) => { if (!((n - 1 - i) % every)) g += `<text class="ax" x="${x(i)}" y="${H - 8}" text-anchor="middle">${esc(b.label)}</text>`; });
  series.forEach((s, k) => {
    const P = s.data.map((v, i) => [x(i), y(v)]), d = smoothPath(P);
    defs += `<linearGradient id="${uid}g${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s.color}" stop-opacity="${series.length > 3 ? .14 : .22}"/><stop offset="1" stop-color="${s.color}" stop-opacity="0"/></linearGradient>`;
    const last = s.data.length - 1, lv = s.data[last];
    g += `<g class="sm-s" data-k="${k}"><path class="sm-a" d="${d} L${x(last)},${y(0)} L${x(0)},${y(0)} Z" fill="url(#${uid}g${k})"/>
      <path class="sm-l" d="${d}" fill="none" stroke="${s.color}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" pathLength="1" filter="url(#${uid}sh)"/>
      ${n <= 16 ? s.data.map((v, i) => `<circle class="sm-p" cx="${x(i)}" cy="${y(v)}" r="2.6" fill="#fff" stroke="${s.color}" stroke-width="1.8"/>`).join("") : ""}
      <circle cx="${x(last)}" cy="${y(lv)}" r="4.2" fill="${s.color}" stroke="#fff" stroke-width="2"/></g>`;
  });
  defs += `<filter id="${uid}sh" x="-5%" y="-20%" width="110%" height="140%"><feDropShadow dx="0" dy="2" stdDeviation="2" flood-opacity=".18"/></filter>`;
  g += `<line class="xh" y1="${T}" y2="${H - Bt}" stroke="#64748b" stroke-width="1" stroke-dasharray="3 3" visibility="hidden"/><g class="hv"></g>`;
  el.innerHTML = `<svg class="smc" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><defs>${defs}</defs>${g}<rect x="${L - 10}" y="0" width="${W - L - R + 20}" height="${H - Bt}" fill="transparent"/></svg><div class="tip"></div>`;
  const svg = el.querySelector("svg"), tip = el.querySelector(".tip"), xh = el.querySelector(".xh"), hv = el.querySelector(".hv");
  let focus = -1;
  const setFocus = k => { focus = focus === k ? -1 : k; el.querySelectorAll(".sm-s").forEach(e => e.classList.toggle("dim", focus >= 0 && +e.dataset.k !== focus));
    if (legend) legend.querySelectorAll("[data-sk]").forEach(e => e.classList.toggle("off", focus >= 0 && +e.dataset.sk !== focus)); };
  if (legend) legend.onclick = e => { const b = e.target.closest("[data-sk]"); if (b) setFocus(+b.dataset.sk); };
  const move = e => {
    const r = svg.getBoundingClientRect(), sx = (e.clientX - r.left) * W / r.width;
    const i = n <= 1 ? 0 : Math.max(0, Math.min(n - 1, Math.round((sx - L) / ((W - L - R) / (n - 1))))), b = B.list[i], px = x(i);
    xh.setAttribute("x1", px); xh.setAttribute("x2", px); xh.setAttribute("visibility", "visible");
    hv.innerHTML = series.map((s, k) => focus >= 0 && k !== focus ? "" : `<circle cx="${px}" cy="${y(s.data[i])}" r="5.5" fill="${s.color}" stroke="#fff" stroke-width="2.5"/>`).join("");
    const rows = series.map((s, k) => ({ s, k, v: s.data[i] })).filter(o => focus < 0 || o.k === focus).sort((a, b) => b.v - a.v);
    tip.innerHTML = `<b>${b.from === b.to ? dmy(b.from) : `${dmy(b.from)} – ${dmy(b.to)}`}</b>` + rows.map(o => `<div style="opacity:${o.v ? 1 : .55}"><i style="background:${o.s.color}"></i>${esc(o.s.name)}: ${fmt(o.v)}</div>`).join("") +
      (series.length > 1 && focus < 0 ? `<div style="opacity:.8;border-top:1px solid rgba(255,255,255,.2);margin-top:4px;padding-top:4px">รวม ${fmt(series.reduce((a, s) => a + s.data[i], 0))}</div>` : "");
    tip.style.display = "block"; const left = px * r.width / W;
    tip.style.left = (left + 14 + tip.offsetWidth > el.clientWidth ? Math.max(0, left - 14 - tip.offsetWidth) : left + 14) + "px"; tip.style.top = "4px";
  };
  svg.addEventListener("pointermove", move); svg.addEventListener("pointerdown", move);
  svg.addEventListener("pointerleave", () => { tip.style.display = "none"; xh.setAttribute("visibility", "hidden"); hv.innerHTML = ""; });
}
