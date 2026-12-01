/* ---------- Dashboard heat map ---------- */
let hmDays = +store.get("pc_hmdays", 7) || 7, HM = null;
// Dashboard เลือกดูเฉพาะลูกค้า: "" = ทั้งหมด · Weruva / Smucker (รวมหัวข้อของทั้งสองลูกค้า) · none = เฉพาะหัวข้อที่ไม่มีลูกค้า
let hmCust = store.get("pc_hmcust", "");
const custQ = () => hmCust ? "&cust=" + encodeURIComponent(hmCust) : "";
const TH_DOW = ["อา","จ","อ","พ","พฤ","ศ","ส"];
function pctColor(p){ // sequential สีเขียวเข้มขึ้นตาม % (มีตัวเลขกำกับทุกช่อง)
  if(p <= 0) return ["#f1f5f9", "#64748b"];
  if(p < 0.4) return ["#dcfce7", "#166534"];
  if(p < 0.7) return ["#86efac", "#14532d"];
  if(p < 1) return ["#22c55e", "#052e16"];
  return ["#15803d", "#ffffff"];
}
/* กราฟเส้น: ความถี่ที่พบปัญหารายวัน ของ 5 อันดับแรกในแต่ละกลุ่ม (สีตามลำดับคงที่ ตรวจสอบสีด้วย validator แล้ว) */
/* กราฟเส้น: ความถี่ที่พบปัญหารายวัน · เริ่มต้น 5 อันดับแรก เลือกเพิ่ม/ลดได้ (สูงสุด 8 เส้น)
   สีผูกกับรายการ (ไม่เปลี่ยนสีเมื่อเลือก/เอาออกรายการอื่น) · palette ผ่าน validator แล้ว */
const SERIES = ["#2a78d6", "#eb6834", "#1baf7a", "#eda100", "#e87ba4", "#008300", "#6250d6", "#e34948"];
const MAX_LINES = SERIES.length;
const hotCharts = [];
const hotSel = {};      // groupId → Map(itemId → ช่องสี)
let hotPickOpen = "";
let hotTop5 = [];   // กลุ่มที่เปิดหน้าต่างเลือกรายการค้างไว้
function selFor(gid, hot){
  if(!hotSel[gid]){ hotSel[gid] = new Map(hot.slice(0, 5).map((r, i) => [r.it.id, i])); }
  return hotSel[gid];
}
function freeSlot(m){ const used = new Set(m.values()); for(let i = 0; i < MAX_LINES; i++) if(!used.has(i)) return i; return -1; }
/* แนวโน้ม: เฉลี่ยครั้งที่พบปัญหาต่อวัน ครึ่งหลังของช่วง เทียบครึ่งแรก (บวก = สูงขึ้น) */
function trendOf(v){
  const n = v.length; if(n < 4) return null;
  const h = Math.floor(n / 2), a = v.slice(0, h), b = v.slice(n - h);
  const ea = a.reduce((x, y) => x + y, 0) / a.length, eb = b.reduce((x, y) => x + y, 0) / b.length;
  return {early: ea, late: eb, diff: eb - ea};
}
const f1 = x => (Math.round(x * 10) / 10).toString();
/* 1) เทียบกับช่วงก่อนหน้าที่ยาวเท่ากัน: อัตราพบปัญหา (พบ ÷ ตรวจ) ช่วงนี้ − ช่วงก่อน */
function cmpPrev(it, cnt, ng){
  if(!it.pcnt || !cnt) return null;
  const a = it.png / it.pcnt * 100, b = ng / cnt * 100;
  return {pc: it.pcnt, pg: it.png, prev: a, now: b, diff: b - a, ok: it.pcnt >= 2 && cnt >= 2};
}
/* 2) เส้นแนวโน้มจากทุกวัน: ถดถอยเชิงเส้นของ % รายวัน (ถ่วงน้ำหนักด้วยจำนวนครั้งที่ตรวจ)
   แสดงเป็น "เส้นแนวโน้มเปลี่ยนไปกี่ % จากต้นช่วงถึงปลายช่วง" (จำกัด ±100) */
function regWeek(ngs, cnts){
  const pts = cnts.map((c, i) => c ? {x: i, y: (ngs[i] || 0) / c * 100, w: c} : null).filter(Boolean);
  if(pts.length < 4) return null;
  const W = pts.reduce((a, p) => a + p.w, 0), mx = pts.reduce((a, p) => a + p.w * p.x, 0) / W, my = pts.reduce((a, p) => a + p.w * p.y, 0) / W;
  let nu = 0, de = 0; pts.forEach(p => { nu += p.w * (p.x - mx) * (p.y - my); de += p.w * (p.x - mx) ** 2; });
  if(!de) return null;
  const span = pts[pts.length - 1].x - pts[0].x;
  return {week: Math.max(-100, Math.min(100, nu / de * span)), days: pts.length};
}
const pctTxt = (g, c) => c ? `${Math.round(g / c * 100)}% (${g}/${c})` : "–";
const arrow = (d, unit = "%") => Math.round(d) === 0 ? "คงที่" : d > 0 ? `<b class="up">▲ ${Math.round(Math.abs(d) * 10) / 10}${unit}</b>` : `<b class="dn">▼ ${Math.round(Math.abs(d) * 10) / 10}${unit}</b>`;
/* (เดิม) แนวโน้มแบบแบ่งครึ่ง — ไม่ใช้แล้ว */
function pctTrend(ngs, cnts){
  const n = ngs.length; if(n < 4) return null;
  const h = Math.floor(n / 2), sum = a => a.reduce((x, y) => x + (y || 0), 0);
  const c1 = sum(cnts.slice(0, h)), c2 = sum(cnts.slice(n - h)), g1 = sum(ngs.slice(0, h)), g2 = sum(ngs.slice(n - h));
  if(!c1 || !c2) return null;  // ช่วงใดช่วงหนึ่งไม่มีการตรวจ เทียบไม่ได้
  const a = g1 / c1 * 100, b = g2 / c2 * 100;
  return {early: a, late: b, diff: b - a, c1, c2};
}
/* สถิติของแต่ละรายการในช่วงที่เลือก */
function statsOf(r, R){
  const v = r.v, K = v.length, days = v.filter(x => x > 0).length;
  let streak = 0; for(let i = K - 1; i >= 0 && v[i] > 0; i--) streak++;
  let lastI = -1; for(let i = K - 1; i >= 0; i--) if(v[i] > 0){ lastI = i; break; }
  // ความชันเส้นตรง (least squares): ครั้งที่พบต่อวัน เปลี่ยนไปวันละเท่าไร
  let slope = null;
  if(K >= 4){ const mx = (K - 1) / 2, my = v.reduce((a, b) => a + b, 0) / K; let nu = 0, de = 0;
    v.forEach((y, i) => { nu += (i - mx) * (y - my); de += (i - mx) ** 2; }); slope = de ? nu / de : 0; }
  return {days, K, avg: K ? r.ng / K : 0, max: Math.max(0, ...v), streak, last: lastI >= 0 ? R[lastI] : "", slope};
}
const STAT_COLS = [
  ["name", "รายการ"], ["cnt", "ตรวจ"], ["ng", "พบปัญหา"], ["p", "%"], ["days", "วันที่พบ"], ["reg", "เส้นแนวโน้มตลอดช่วง"], ["slope", "แนวโน้ม ครั้ง/วัน"]];
let hotStatSort = {k: "", d: -1};
function statsTable(cands, sel){
  const R = HM.rounds;
  let rows = cands.map(r => ({r, st: statsOf(r, R)}));
  const val = (x, k) => k === "name" ? x.r.it.name : k === "prev" ? (x.r.cp ? x.r.cp.prev : -999) : k === "cmp" ? (x.r.cp ? x.r.cp.diff : -999)
    : k === "reg" ? (x.r.rg ? x.r.rg.week : -999) : k in x.st ? (x.st[k] ?? -99) : (x.r[k] ?? 0);
  if(hotStatSort.k){ const k = hotStatSort.k, d = hotStatSort.d;
    rows.sort((a, b) => { const A = val(a, k), B = val(b, k); return (A > B ? 1 : A < B ? -1 : 0) * d; }); }
  const sd = d => `<span class="sdir">${d > 0 ? "▲" : "▼"}</span>`;
  const head = `<tr><th></th>${STAT_COLS.map(([k, t]) => `<th data-sort="${k}" class="${hotStatSort.k === k ? "on" : ""}">${t}${hotStatSort.k === k ? sd(hotStatSort.d) : ""}</th>`).join("")}</tr>`;
  const body = rows.map(({r, st}) => {
    const on = sel.has(r.it.id), full = !on && sel.size >= MAX_LINES, tr = r.tr;
    const ld = st.last ? (() => { const d = new Date(st.last + "T00:00:00"); return `${d.getDate()}/${d.getMonth() + 1}`; })() : "–";
    const sl = st.slope == null ? "–" : Math.abs(st.slope) < 0.005 ? "คงที่" : (st.slope > 0 ? `<b class="up">▲ ${st.slope.toFixed(2)}</b>` : `<b class="dn">▼ ${(-st.slope).toFixed(2)}</b>`);
    return `<tr class="${full ? "dis" : ""}" data-up="${r.rg && r.cnt >= 4 && r.rg.week > 0 ? r.rg.week : 0}">
      <td><label class="cb"><input type="checkbox" value="${r.it.id}" ${on ? "checked" : ""} ${full ? "disabled" : ""}><i ${on ? `style="background:${SERIES[sel.get(r.it.id)]}"` : ""}></i></label></td>
      <td class="nm" title="${esc(r.z.name)} · ${esc(r.it.name)}"><span class="pz">${esc(r.z.name)}</span>${esc(r.it.name)}</td>
      <td>${r.cnt}</td><td class="ng">${r.ng}</td><td><b>${r.cnt ? Math.round(r.p * 100) + "%" : "–"}</b></td>
      <td>${st.days}/${st.K}</td>
      <td>${r.rg ? arrow(r.rg.week) : "–"}</td>
      <td>${sl}</td></tr>`;
  }).join("");
  return `<table class="stat-t"><thead>${head}</thead><tbody>${body}</tbody></table>
    <div class="stat-note">วันที่พบ = จำนวนวันที่มีปัญหา / วันทำงานในช่วง ·  เส้นแนวโน้มตลอดช่วง = ลากเส้นตรงผ่าน % พบปัญหารายวันทุกวัน (ถ่วงน้ำหนักตามจำนวนครั้งที่ตรวจ) แล้วดูว่าจากต้นช่วงถึงปลายช่วงเปลี่ยนไปกี่ % (ต้องมีการตรวจอย่างน้อย 4 วัน) ·
    แนวโน้ม ครั้ง/วัน = ความชันเส้นตรงของจำนวนครั้งที่พบ · กดหัวคอลัมน์เพื่อเรียง</div>`;
}
function hotChart(gid, cands, sel, R, off, K){
  const series = cands.filter(r => sel.has(r.it.id)).map(r => ({id: r.it.id, name: r.it.name, zone: r.z.name, color: SERIES[sel.get(r.it.id)], v: r.v}));
  const idx = hotCharts.push({series, R: R.slice(off, off + K)}) - 1;
  const max = Math.max(1, ...series.flatMap(sr => sr.v));
  const W = Math.max(280, ($("#hmHot").clientWidth || 600) - 24), H = 150, L = 26, Rr = 8, T = 8, B = 22;
  const x = i => L + (K <= 1 ? (W - L - Rr) / 2 : i * (W - L - Rr) / (K - 1)), y = v => T + (H - T - B) * (1 - v / max);
  const step = max <= 5 ? 1 : Math.ceil(max / 4);
  let grid = "";
  for(let v = 0; v <= max; v += step) grid += `<line class="gl" x1="${L}" x2="${W - Rr}" y1="${y(v)}" y2="${y(v)}"/><text class="ax" x="${L - 6}" y="${y(v) + 3.5}" text-anchor="end">${v}</text>`;
  const every = Math.ceil(K / Math.max(1, Math.floor((W - L) / 46)));  // ไม่ให้วันที่ชนกัน
  const xl = hotCharts[idx].R.map((r, i) => ((K - 1 - i) % every) ? "" : (() => { const d = new Date(r + "T00:00:00");
    return `<text class="ax" x="${x(i)}" y="${H - 6}" text-anchor="middle">${d.getDate()}/${d.getMonth() + 1}</text>`; })()).join("");
  const lines = series.map(sr => `<polyline fill="none" stroke="${sr.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" points="${sr.v.map((v, i) => `${x(i)},${y(v)}`).join(" ")}"/>` +
    (K <= 14 ? sr.v.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="3.2" fill="${sr.color}" stroke="#fcfcfb" stroke-width="1.5"/>`).join("") : "")).join("");
  const leg = series.length ? `<div class="hot-leg">${series.map(sr => `<span title="${esc(sr.zone)} · ${esc(sr.name)}"><i style="background:${sr.color}"></i><em>${esc(sr.name)} <small>(${esc(sr.zone)})</small></em></span>`).join("")}</div>`
                            : `<div class="hot-leg muted">ยังไม่ได้เลือกรายการ</div>`;
  // แนวโน้มสูงขึ้นมากที่สุดในกลุ่ม
  // แนวโน้มสูงขึ้นมากที่สุด 2 แบบ (ต้องตรวจอย่างน้อย 2 ครั้งในแต่ละช่วง / มีข้อมูลอย่างน้อย 3 วัน กันตัวเลขแกว่ง)
  const upR = cands.filter(r => r.rg && r.cnt >= 4 && Math.round(r.rg.week) > 0).sort((a, b) => b.rg.week - a.rg.week)[0];
  const prevLbl = HM.prev ? `${thDate(HM.prev.from)} – ${thDate(HM.prev.to)}` : "";
  const trendBox = upR
    ? `<div class="hot-trend">
       ${upR ? `<div><b>▲ เส้นแนวโน้มชันขึ้นมากที่สุด:</b> ${esc(upR.it.name)} (${esc(upR.z.name)}) — เส้นแนวโน้มเพิ่มขึ้น <b>+${Math.round(upR.rg.week)}% ตลอดช่วง</b> (จาก ${upR.rg.days} วันที่มีการตรวจ)</div>` : ""}
</div>`
    : (K >= 3 ? `<div class="hot-trend ok">✓ ไม่มีรายการที่มีแนวโน้มสูงขึ้นในช่วงนี้</div>` : "");
  // หน้าต่างเลือกรายการ
  const pick = `<details class="hot-pick" data-g="${esc(gid)}" ${hotPickOpen === gid ? "open" : ""}>
    <summary>เลือกรายการในกราฟ (${sel.size}/${MAX_LINES})</summary>
    <div class="hot-pick-acts"><button type="button" data-act="top5">5 อันดับแรก</button><button type="button" data-act="trend">แนวโน้มสูงขึ้น</button><button type="button" data-act="none">ล้างทั้งหมด</button></div>
    <div class="hot-pick-list">${statsTable(cands, sel)}</div>
  </details>`;
  return `<div class="hot-chart" data-c="${idx}" data-w="${W}" data-l="${L}" data-r="${Rr}">
    <div class="hot-ttl"><span><b style="color:var(--navy);font-size:13px">กราฟความถี่ที่พบปัญหารายวัน (ครั้ง) · ทุกจุด Process Control</b></span>${pick}</div>${trendBox}${leg}
    <svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="กราฟเส้นจำนวนครั้งที่พบปัญหารายวัน">${grid}${xl}<line class="xh" y1="${T}" y2="${H - B}"/>${lines}
      <rect x="${L}" y="0" width="${W - L - Rr}" height="${H - B}" fill="transparent"/></svg><div class="hot-tip"></div></div>`;
}
/* ชื่อพื้นที่แบบ "PF1 - จุดเตรียม" → plant "PF1" + ส่วนย่อย "จุดเตรียม" (รวมเป็น plant เดียวในหน้า Dashboard) */
function plantOf(z){
  // พื้นที่ที่มีกลุ่มย่อย (เช่น GMP WH1, WH5 ... กลุ่ม "WH") → รวมเป็น plant เดียวตามกลุ่มย่อย
  const sb = z.sub || ((CFG && CFG.zones.find(x => x.id === z.id)) || {}).sub;
  if(sb) return {p: sb, sub: String(z.name || "").trim()};
  const m = String(z.name || "").match(/^(.+?)\s+[-–—]\s+(.+)$/) || String(z.name || "").match(/^([A-Za-z]+\d*)\s*[-–—]\s*(.+)$/);
  return m ? {p: m[1].trim(), sub: m[2].trim()} : {p: String(z.name || "").trim(), sub: ""};
}
const isSubGrp = z => !!(z.sub || ((CFG && CFG.zones.find(x => x.id === z.id)) || {}).sub);  // เช่น WH1, WH5 ใต้กลุ่ม WH
/* ลำดับ plant: PF1 → PF2 → ... ก่อน แล้วตามด้วยพื้นที่อื่นตามลำดับเดิม */
function plantRank(z){ const m = /^PF\s*(\d+)/i.exec(plantOf(z).p); return m ? +m[1] : 1000; }
/* กราฟแท่ง: เทียบช่วงที่เลือก กับช่วงก่อนหน้าที่ยาวเท่ากัน · เลือก plant ได้ */
let hotPlant = store.get("pc_hotplant", "");
/* ช่วงที่ใช้เปรียบเทียบ: null = ช่วงก่อนหน้าที่ยาวเท่ากัน (อัตโนมัติ) / {start, end} = เลือกเอง */
let cmpCustom = null, cmpPickOpen = false;
async function applyCmp(){
  if(!cmpCustom || !HM) return;
  let H;
  try{ H = await api(`/api/heatmap?start=${cmpCustom.start}&end=${cmpCustom.end}${custQ()}`); }catch(err){ toast(err.message, true); cmpCustom = null; return; }
  const idx = H.rounds.map((r, i) => [r, i]).filter(([r]) => new Date(r + "T00:00:00").getDay() !== 0).map(([, i]) => i);
  const sumAt = (a, ix) => ix.reduce((x, i) => x + ((a || [])[i] || 0), 0);
  const m = {}; H.zones.forEach(z => z.items.forEach(it => m[it.id] = it));
  HM.zones.forEach(z => z.items.forEach(it => { const o = m[it.id]; it.pcnt = o ? sumAt(o.counts, idx) : 0; it.png = o ? sumAt(o.ngs, idx) : 0; }));
  HM.prev = idx.length ? {from: H.rounds[idx[0]], to: H.rounds[idx[idx.length - 1]], k: idx.length} : null;
}
let hotMetric = store.get("pc_hotmetric", "p");  // "p" = % พบปัญหา, "n" = จำนวนครั้ง
let hotBarAll = false, dashQ = "";
function hotBars(all_rows){
  const zones0 = HM.zones.filter(z => deckOf(z) === hotDeck && z.items.some(it => !it.extra)).sort((a, b) => plantRank(a) - plantRank(b));
  if(!zones0.length) return "";
  const zones = [...new Set(zones0.map(z => plantOf(z).p))].map(p => ({id: p, name: p}));
  if(hotPlant !== "*" && !zones.some(z => z.id === hotPlant)) hotPlant = zones[0].id;
  const withPrev = r => ({...r, pc: r.it.pcnt || 0, pg: r.it.png || 0});
  const allR = all_rows.map(withPrev);
  const rows = allR.filter(r => hotPlant === "*" || plantOf(r.z).p === hotPlant);
  const hasPrev = !!HM.prev;
  const pctOf = (g, c) => c ? Math.round(g / c * 100) : 0;
  const isN = hotMetric === "n";
  const val = (g, c) => isN ? g : pctOf(g, c);
  const unit = isN ? "" : "%";
  const sum = (a, k) => a.reduce((x, r) => x + (r.it && r.it.pilot ? 0 : (r[k] || 0)), 0);  // หัวข้อ ★ ไม่นับในยอดรวม/%
  const tc = sum(rows, "cnt"), tg = sum(rows, "ng"), pc = sum(rows, "pc"), pg = sum(rows, "pg");
  const byV = (a, b) => (val(b.ng, b.cnt) - val(a.ng, a.cnt)) || (b.ng - a.ng) || (val(b.pg, b.pc) - val(a.pg, a.pc));
  const list = rows.filter(r => r.ng || r.pg).sort(byV);
  // plant ที่มีหลายส่วน (เช่น PF1 - จุดเตรียม / PF1 - บรรจุ) → แยกเป็นช่วงย่อย มีเส้นกั้น · Top 10 ต่อส่วน
  const subNames = [];  // plant ที่มีหลายส่วน (PF1 - จุดเตรียม / บรรจุ) แสดงเป็นรายการยาวรายการเดียว
  const parts = subNames.length > 1
    ? subNames.map(sn => { const rr = rows.filter(r => plantOf(r.z).sub === sn); const l = list.filter(r => plantOf(r.z).sub === sn);
        return {name: sn || hotPlant, all: l, rows: hotBarAll || dashQ ? l : l.slice(0, 10), c: sum(rr, "cnt"), g: sum(rr, "ng")}; })
    : [{name: "", all: list, rows: hotBarAll || dashQ ? list : list.slice(0, 10)}];
  const shown = parts.flatMap(pt => pt.rows);
  // สเกลแกน: ปัดให้เป็นเลขสวย แบ่ง 4 ช่อง
  const rawMax = Math.max(1, ...shown.flatMap(r => [val(r.ng, r.cnt), hasPrev ? val(r.pg, r.pc) : 0]));
  const mag = Math.pow(10, Math.floor(Math.log10(rawMax / 4)));
  const step = [1, 2, 2.5, 5, 10].map(m => m * mag).filter(s => !isN || Number.isInteger(s)).find(s => s * 4 >= rawMax) || Math.ceil(rawMax / 4);
  const max = isN ? Math.max(4, Math.ceil(step) * 4) : Math.min(100, step * 4) || 100;
  const ticks = [0, 1, 2, 3, 4].map(i => +(max * i / 4).toFixed(1));
  const short = r => { const d = new Date(r + "T00:00:00"); return `${d.getDate()} ${["ม.ค.","ก.พ.","มี.ค.","เม.ย.","พ.ค.","มิ.ย.","ก.ค.","ส.ค.","ก.ย.","ต.ค.","พ.ย.","ธ.ค."][d.getMonth()]}`; };
  const curLbl = HM.rounds.length ? `${short(HM.rounds[0])} – ${short(HM.rounds[HM.rounds.length - 1])}` : "";
  const prvLbl = hasPrev ? `${short(HM.prev.from)} – ${short(HM.prev.to)}` : "ไม่มีข้อมูล";
  const pill = (d, u) => d === 0 ? `<span class="hb-d eq">● เท่าเดิม</span>`
    : d > 0 ? `<span class="hb-d up">▲ ${d}${u}</span>` : `<span class="hb-d dn">▼ ${-d}${u}</span>`;
  const cmpOk = rows.filter(r => r.cnt >= 2 && r.pc >= 2).map(r => ({r, d: pctOf(r.ng, r.cnt) - pctOf(r.pg, r.pc)}));
  const up = cmpOk.filter(x => x.d > 0).sort((a, b) => b.d - a.d)[0], dn = cmpOk.filter(x => x.d < 0).sort((a, b) => a.d - b.d)[0];
  const zsub = r => hotPlant === "*" || isSubGrp(r.z) ? `<small>${esc(r.z.name)}</small>` : "";
  const zsubMv = r => hotPlant === "*" || subNames.length > 1 ? `<small>${esc(r.z.name)}</small>` : "";
  // ปุ่มเลือก plant พร้อม % ช่วงนี้
  const chip = (id, n, rr) => { const c = sum(rr, "cnt"), g = sum(rr, "ng"), p = pctOf(g, c);
    const tone = !c ? "na" : p >= 30 ? "hi" : p >= 10 ? "md" : "lo";
    return `<button type="button" data-plant="${esc(id)}" class="${hotPlant === id ? "on" : ""}">${esc(n)}<em class="${tone}">${c ? p + "%" : "–"}</em></button>`; };
  const chips = zones.map(z => chip(z.id, z.name, allR.filter(r => plantOf(r.z).p === z.id))).join("") + chip("*", "ทุกพื้นที่", allR);
  const pos = v => `${(Math.min(1, v / max) * 100).toFixed(2)}%`;
  const rowHtml = (r, i) => {
    const a = val(r.ng, r.cnt), b = val(r.pg, r.pc);
    const bar = (cls, v, has, tip) => `<div class="hb-b ${cls}" title="${tip}"><i style="width:${v ? `max(4px,${pos(v)})` : "0"}"></i><b style="left:${v ? `max(4px,${pos(v)})` : "0px"}">${has ? v + (isN ? " ครั้ง" : "%") : "ไม่ได้ตรวจ"}</b></div>`;
    return `<div class="hb-row" data-tr="${r.it.id}">
      <div class="hb-name" title="คลิกเพื่อดูกราฟแนวโน้ม · ${esc(r.z.name)} · ${esc(r.it.name)}"><span class="hb-rk${i < 3 ? " top" : ""}">${i + 1}</span><div>${esc(r.it.name)}${pilotTag(r.it)}${zsub(r)}</div></div>
      <div class="hb-bars">
        ${bar("cur", a, r.cnt, `ช่วงนี้ ${curLbl}: พบปัญหา ${r.ng}/${r.cnt} ครั้ง (${pctOf(r.ng, r.cnt)}%)`)}
        ${hasPrev ? bar("prv", b, r.pc, `ช่วงก่อน ${prvLbl}: พบปัญหา ${r.pg}/${r.pc} ครั้ง (${pctOf(r.pg, r.pc)}%)`) : ""}
      </div>
      <div class="hb-chg">${hasPrev && r.cnt && r.pc ? pill(a - b, isN ? " ครั้ง" : "%") : `<span class="hb-d eq">–</span>`}</div>
    </div>`;
  };
  const bars = parts.map((pt, k) => (pt.name ? `<div class="hb-part"><span class="n">${k + 1}</span><b>${esc(pt.name)}</b>
      <em>พบปัญหา ${pt.g}/${pt.c} ครั้ง${pt.c ? ` · ${pctOf(pt.g, pt.c)}%` : ""}</em><span class="c">${pt.all.length ? `${pt.all.length} หัวข้อที่พบปัญหา` : "ไม่พบปัญหา ✓"}</span></div>` : "") +
    pt.rows.map(rowHtml).join("")).join("");
  const moreN = parts.reduce((x, pt) => x + Math.max(0, pt.all.length - 10), 0);
  const axis = `<div class="hb-row hb-axis"><div></div><div class="hb-ax">${ticks.map(t => `<span style="left:${pos(t)}">${t}${unit}</span>`).join("")}</div><div class="hb-ax-r">เปลี่ยนแปลง</div></div>`;
  const plantName = hotPlant === "*" ? "ทุกพื้นที่" : (zones.find(z => z.id === hotPlant) || {}).name;
  const curP = pctOf(tg, tc), prvP = pctOf(pg, pc), dd = curP - prvP;
  const ring = p => `<svg class="hb-ring" viewBox="0 0 36 36"><circle cx="18" cy="18" r="15.5"/><circle class="v" cx="18" cy="18" r="15.5" stroke-dasharray="${(p / 100 * 97.4).toFixed(1)} 97.4"/></svg>`;
  return `<div class="hot-bar">
    <div class="hb-head">
      <div class="hb-ic"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg></div>
      <div class="hb-plants" title="${deckName(hotDeck)} · ${HM.rounds.length} วันทำงาน เทียบกับ ${hasPrev ? HM.prev.k : 0} วันก่อนหน้า (ไม่รวมวันอาทิตย์)">${chips}</div>
      <div class="seg sm" id="hbMetric"><button type="button" data-m="p" class="${!isN ? "on" : ""}">% พบปัญหา</button><button type="button" data-m="n" class="${isN ? "on" : ""}">จำนวนครั้ง</button></div>
    </div>
    <div class="hb-sum">
      <div class="hb-k cur">${ring(curP)}<div><small>ช่วงที่ 1 · ${curLbl}</small><b>${curP}%</b><span>พบปัญหา ${tg} จาก ${tc} ครั้ง</span></div></div>
      <div class="hb-k prv">${ring(prvP)}<div><small>ช่วงที่ 2 · ${prvLbl}</small><b>${hasPrev ? prvP + "%" : "–"}</b><span>${hasPrev ? `พบปัญหา ${pg} จาก ${pc} ครั้ง` : "ไม่มีข้อมูล"}</span></div></div>
      <div class="hb-k chg ${!hasPrev || !tc || !pc ? "" : dd > 0 ? "up" : dd < 0 ? "dn" : "eq"}"><div><small>${esc(plantName)} · ภาพรวม</small>
        <b>${hasPrev && tc && pc ? (dd > 0 ? "▲ " : dd < 0 ? "▼ " : "") + Math.abs(dd) + "%" : "–"}</b>
        <span>${hasPrev && tc && pc ? (dd > 0 ? "พบปัญหาเพิ่มขึ้น (แย่ลง)" : dd < 0 ? "พบปัญหาลดลง (ดีขึ้น)" : "เท่ากับช่วงก่อน") : "เทียบไม่ได้"}</span></div></div>
    </div>
    ${up || dn ? `<div class="hb-movers">
      ${up ? `<div class="hb-mv up"><span class="t">▲ แย่ลงมากที่สุด</span><b>${esc(up.r.it.name)}${zsubMv(up.r)}</b><span class="v">${pctOf(up.r.pg, up.r.pc)}% <i>→</i> <strong>${pctOf(up.r.ng, up.r.cnt)}%</strong> <em>+${up.d}%</em></span></div>` : ""}
      ${dn ? `<div class="hb-mv dn"><span class="t">▼ ดีขึ้นมากที่สุด</span><b>${esc(dn.r.it.name)}${zsubMv(dn.r)}</b><span class="v">${pctOf(dn.r.pg, dn.r.pc)}% <i>→</i> <strong>${pctOf(dn.r.ng, dn.r.cnt)}%</strong> <em>${dn.d}%</em></span></div>` : ""}
    </div>` : ""}
    <div class="hb-chart">
      <div class="hb-leg"><span><i class="cur"></i>ช่วงที่ 1 <small>${curLbl}</small></span>${hasPrev ? `<span><i class="prv"></i>ช่วงที่ 2 <small>${prvLbl}</small></span>` : ""}
        <span class="hb-note">เรียงตาม${isN ? "จำนวนครั้ง" : "% พบปัญหา"}ช่วงนี้ · <b class="r">▲ แย่ลง</b> <b class="g">▼ ดีขึ้น</b></span></div>
      ${shown.length ? axis + `<div class="hb-list">${bars}</div>` : `<div class="hot-none">ไม่พบปัญหาทั้งสองช่วง ✓</div>`}
      ${moreN ? `<button type="button" class="hb-more">${hotBarAll ? "แสดงเฉพาะ Top 10 ▴" : `ดูทั้งหมด ${list.length} รายการ ▾`}</button>` : ""}
    </div>
  </div>`;
}
document.addEventListener("click", async e => {
  if(e.target.closest("#cmpAuto")){ if(cmpCustom){ cmpCustom = null; await loadHeatmap(); } return; }
  if(e.target.closest("#cmpApply")){
    let a = $("#cmpStart").value, b = $("#cmpEnd").value;
    if(!a || !b) return toast("เลือกวันที่ของช่วงที่ 2 ให้ครบ", true);
    if(a > b) [a, b] = [b, a];
    if(daysBetween(a, b) > 200) return toast("ช่วงที่เทียบยาวได้ไม่เกิน 200 วัน", true);
    cmpCustom = {start: a, end: b}; await applyCmp(); renderHot(); return;
  }
  const pb = e.target.closest(".hb-plants button[data-plant]");
  if(pb){ hotPlant = pb.dataset.plant; store.set("pc_hotplant", hotPlant); hotBarAll = false; renderHot(); return; }
  const mb = e.target.closest("#hbMetric button");
  if(mb){ hotMetric = mb.dataset.m; store.set("pc_hotmetric", hotMetric); renderHot(); return; }
  if(e.target.closest(".hb-more")){ hotBarAll = !hotBarAll; renderHot(); }
});
