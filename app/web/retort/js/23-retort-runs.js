/* ---------- จำนวนรอบที่หม้อใช้ (ต่อวัน ต่อกะ) · ใช้คำนวณ % รอบที่มีปัญหา ---------- */
// วันที่ของกะ: กะ NS ที่ข้ามเที่ยงคืน (เช่น 02:00 น.) นับเป็นวันที่เริ่มกะ (คืนวันที่ 12 → เช้าวันที่ 13 = วันที่ 12)
const prodDate = x => x.date;  // วันที่ของรายการเป็นแบบ i-Tail แล้ว (วันใหม่เริ่ม 07:00) จึงตรงกับวันที่เริ่มกะ NS
const RN = { day: "", plant: "", data: {}, dirty: false, loading: false, by: "", at: 0, hn: lsGet("rt_rnhist", 7), hk: "", hist: [] };
/* ตารางย้อนหลังวันต่อวัน: แถว = หม้อ · คอลัมน์ = วัน · ช่อง = รอบ DS / NS + จุดแดงถ้ามีปัญหา */
// จำนวนรอบต่อวัน: ค่ารวมทั้งวัน (ALL · กะ NS กรอก) · ข้อมูลเก่าที่แยกกะ = DS + NS
function runsDaily(items) {
  const A = {}, S2 = {};
  (items || []).forEach(x => { const k = x.date + "|" + x.retort; if (x.shift === "ALL") A[k] = x.n; else S2[k] = (S2[k] || 0) + x.n; });
  return Object.assign(S2, A);
}
function runsHist(rl) {
  const days = dayList(addDays(todayISO(), -(RN.hn - 1)), todayISO()), H = runsDaily(RN.hist);
  const P = {}; Object.values(S.items).forEach(x => { const d = prodDate(x); if (d >= days[0] && x.retort) { const k = d + "|" + x.retort; P[k] = (P[k] || 0) + 1; } });
  const sum = (d, src) => rl.reduce((a, r) => a + (src[d + "|" + r] || 0), 0);
  const cell = (d, r) => { const a = H[d + "|" + r], p = P[d + "|" + r] || 0;
    if (a == null && !p) return `<td class="rh-c e" data-rhd="${d}">·</td>`;
    return `<td class="rh-c ${p ? "bad" : ""}" data-rhd="${d}" title="${esc(r)} · ${dmy(d)}&#10;${a ?? "–"} รอบ${p ? ` · ปัญหา ${p}` : ""}"><span class="d">${a ?? "–"}${p ? `<i>${p}</i>` : ""}</span></td>`; };
  const pct = (p, n) => n ? `${Math.round(p / n * 1000) / 10}%` : "–";
  return `<div class="card rh">
    <div class="rh-h"><div><b>ย้อนหลังวันต่อวัน · ${esc(RN.plant)}</b><span class="sub">ตัวเลข = จำนวนรอบทั้งวัน (DS + NS) · ตัวเลขแดง = ปัญหา · แตะวันที่เพื่อไปกรอก/แก้</span></div>
      <div class="seg">${[7, 14, 30].map(n => `<button data-rhn="${n}" class="${RN.hn === n ? "on" : ""}">${n} วัน</button>`).join("")}</div></div>
    <div class="tscroll"><table class="rh-t"><thead><tr><th class="r">หม้อ</th>${days.map(d => { const dt = new Date(d + "T00:00:00");
      return `<th class="${d === RN.day ? "on" : ""} ${dt.getDay() === 0 ? "sun" : ""}" data-rhd="${d}"><small>${TH_DOW[dt.getDay()]}</small>${dt.getDate()}/${dt.getMonth() + 1}</th>`; }).join("")}</tr></thead>
      <tbody>${rl.map(r => `<tr><th class="r">${esc(r)}</th>${days.map(d => cell(d, r)).join("")}</tr>`).join("")}</tbody>
      <tfoot>
        <tr><th class="r">รอบรวม</th>${days.map(d => `<td>${sum(d, H) || "–"}</td>`).join("")}</tr>
        <tr class="p"><th class="r">ปัญหา</th>${days.map(d => `<td>${sum(d, P) || "–"}</td>`).join("")}</tr>
        <tr class="pc"><th class="r">% ปัญหา/รอบ</th>${days.map(d => `<td>${pct(rl.reduce((a, r) => a + (H[d + "|" + r] != null ? P[d + "|" + r] || 0 : 0), 0), sum(d, H))}</td>`).join("")}</tr>
      </tfoot></table></div></div>`;
}
const RUNS = { key: "", items: null, busy: false };  // ข้อมูลรอบสำหรับหน้าวิเคราะห์
async function runsLoad(day) {
  RN.loading = true;
  try { const r = await api(`/api/retort/runs?from=${day}&to=${day}`); RN.data = {}; RN.by = ""; RN.at = 0;
    const D = runsDaily(r.items); Object.keys(D).forEach(k => { RN.data[k.split("|")[1]] = String(D[k]); });
    (r.items || []).forEach(x => { if (x.updated_at > RN.at) { RN.at = x.updated_at; RN.by = x.by; } }); }
  catch (e) { if (e.status === 401) showLock(true); else toast("โหลดจำนวนรอบไม่สำเร็จ: " + e.message); }
  RN.loading = false; RN.dirty = false; RUNS.key = "";
}
async function viewRuns() {
  if (!RN.day) RN.day = todayISO();
  if (!RN.plant || !plantsList().includes(RN.plant)) RN.plant = (lsGet("rt_last", {}) || {}).plant || plantsList()[0];
  const m = $("#main");
  const hk = RN.hn + "|" + todayISO();
  if (RN.hk !== hk) { RN.hk = hk; try { RN.hist = (await api(`/api/retort/runs?from=${addDays(todayISO(), -(RN.hn - 1))}&to=${todayISO()}`)).items || []; } catch { RN.hist = []; } if (S.view !== "runs") return; }
  if (RN.loadedDay !== RN.day) { RN.loadedDay = RN.day; m.innerHTML = `<div class="card"><p class="sub">กำลังโหลด…</p></div>`; await runsLoad(RN.day); if (S.view !== "runs") return; }
  const rl = plantRetorts(RN.plant), probs = Object.values(S.items).filter(x => prodDate(x) === RN.day);
  const pc = (r, sh) => probs.filter(x => x.retort === r && (!sh || (sh === "DS") === (x.shift === "DS"))).length;
  const tot = () => rl.reduce((a, r) => a + (+RN.data[r] || 0), 0);
  const filled = rl.filter(r => RN.data[r] != null).length;
  m.innerHTML = `<div class="rn">
    <div class="rn-head"><div class="t"><b>จำนวนรอบหม้อ</b><span>ใส่จำนวนรอบรวมทั้งวัน (DS + NS) ของหม้อแต่ละใบ · <b>กะ NS เป็นผู้กรอก</b> ก่อนจบกะ · ใช้คำนวณ % รอบที่มีปัญหา ในหน้าวิเคราะห์</span></div></div>
    <div class="card rn-bar">
      <div class="rn-day"><button class="ghost" data-rnd="-1" aria-label="วันก่อนหน้า">${I("down")}</button>
        <label><input type="date" id="rnDate" value="${RN.day}" max="${todayISO()}"><span>${thDate(RN.day)}</span></label>
        <button class="ghost" data-rnd="1" aria-label="วันถัดไป" ${RN.day >= todayISO() ? "disabled" : ""}>${I("right")}</button></div>
      <div class="rn-pl">${plantsList().map(p => `<button class="${p === RN.plant ? "on" : ""}" data-rnpl="${esc(p)}">${esc(p)}</button>`).join("")}</div>
    </div>
    <p class="sub rn-note">${I("info")} วันใหม่เริ่ม ${DAY_START} น. แบบ i-Tail · กะ NS คืนวันที่ 12 ถึงเช้าวันที่ 13 = วันที่ 12 (ทั้งจำนวนรอบและปัญหา)</p>
    <div class="card rn-card">
      <div class="rn-th"><span>หม้อ</span><span class="all">รอบรวมทั้งวัน<small>DS ${U.dsStart} – NS ${minHM(hmMin(U.dsStart) - 1)} · กะ NS กรอก</small></span><span>ปัญหาที่บันทึกวันนี้</span></div>
      ${rl.map(r => { const pd = pc(r, "DS"), pn = pc(r, "NS");
        return `<div class="rn-r"><b>${esc(r)}</b><label class="rn-c all"><input type="number" inputmode="numeric" min="0" max="99" data-rn="${esc(r)}" value="${esc(RN.data[r] ?? "")}" placeholder="–"><span class="rn-u">รอบ</span></label>
          <span class="rn-p">${pd + pn ? `<em>ปัญหา ${pd + pn}</em><small>DS ${pd} · NS ${pn}</small>` : `<small class="mut">–</small>`}</span></div>`; }).join("") || `<p class="sub">ยังไม่มีหม้อในพื้นที่นี้</p>`}
      <div class="rn-r rn-sum"><b>รวม</b><span id="rnSum">${tot()} รอบ</span><span>${probs.filter(x => rl.includes(x.retort)).length} ปัญหา</span></div>
    </div>
    <div class="rn-tools"><button class="ghost sm" id="rnCopy">${I("download")}คัดลอกจากวันก่อนหน้า</button><button class="ghost sm" id="rnZero">ช่องว่าง = 0 (หม้อไม่ได้ใช้)</button>
      <span class="sub" style="margin-left:auto">${RN.at ? `บันทึกล่าสุด ${esc(RN.by || "")} · ${fmtTs(RN.at)}` : `กรอกแล้ว ${filled}/${rl.length} หม้อ`}</span></div>
    ${runsHist(rl)}
    <div class="svx-savebar"><button class="pri blk savebig" id="rnSave">${I("check")}บันทึกจำนวนรอบ ${esc(RN.plant)} · ${dmy(RN.day)}</button></div>
  </div>`;
  const sums = () => { $("#rnSum").textContent = tot() + " รอบ"; };
  const go = async day => { if (RN.dirty && !confirm("ยังไม่ได้บันทึก เปลี่ยนวันที่?")) return; RN.day = day; viewRuns(); };
  m.oninput = e => { const t = e.target; if (t.dataset.rn) { const v = t.value.replace(/[^0-9]/g, "").slice(0, 2); if (v !== t.value) t.value = v; if (v === "") delete RN.data[t.dataset.rn]; else RN.data[t.dataset.rn] = v; RN.dirty = true; sums(); } };
  m.onchange = e => { if (e.target.id === "rnDate" && e.target.value) go(e.target.value > todayISO() ? todayISO() : e.target.value); };
  m.onkeydown = e => { if (e.key === "Enter" && e.target.dataset.rn) { e.preventDefault(); const L = [...m.querySelectorAll("[data-rn]")], i = L.indexOf(e.target); (L[i + 1] || $("#rnSave")).focus(); } };
  m.onclick = async e => { const hd = e.target.closest("[data-rhd]"); if (hd) { if (hd.dataset.rhd !== RN.day) { await go(hd.dataset.rhd); } window.scrollTo({ top: 0, behavior: "smooth" }); return; }
    const b = e.target.closest("button"); if (!b) return; const ds = b.dataset;
    if (ds.rnd) go(addDays(RN.day, +ds.rnd));
    else if (ds.rhn) { RN.hn = +ds.rhn; lsSet("rt_rnhist", RN.hn); RN.hk = ""; viewRuns(); }
    else if (ds.rnpl) { RN.plant = ds.rnpl; viewRuns(); }
    else if (b.id === "rnZero") { rl.forEach(r => { if (RN.data[r] == null) RN.data[r] = "0"; }); RN.dirty = true; viewRuns(); }
    else if (b.id === "rnCopy") { const prev = addDays(RN.day, -1);
      try { const r = await api(`/api/retort/runs?from=${prev}&to=${prev}`); let n = 0;
        const D = runsDaily(r.items); Object.keys(D).forEach(k => { const ret = k.split("|")[1]; if (rl.includes(ret) && RN.data[ret] == null) { RN.data[ret] = String(D[k]); n++; } });
        RN.dirty = RN.dirty || n > 0; toast(n ? `คัดลอก ${n} ช่องจาก ${dmy(prev)} · ตรวจแล้วกดบันทึก` : `ไม่มีข้อมูลของ ${dmy(prev)}`); viewRuns(); } catch (err) { toast(err.message); } }
    else if (b.id === "rnSave") {
      const rows = rl.map(r => ({ retort: r, shift: "ALL", plant: RN.plant, n: RN.data[r] ?? "" }));
      b.disabled = true;
      try { await jpost("/api/retort/runs", { date: RN.day, rows, by: S.user }); toast(`บันทึกจำนวนรอบ ${RN.plant} วันที่ ${dmy(RN.day)} แล้ว`); RN.loadedDay = ""; RN.hk = ""; RUNS.key = ""; viewRuns(); }
      catch (err) { b.disabled = false; if (err.status === 401) showLock(true); else toast("บันทึกไม่สำเร็จ: " + err.message); } } };
}
/* หน้าวิเคราะห์: รอบที่ใช้ vs รอบที่มีปัญหา แยกกะ DS / NS · % · ปัญหาหลัก */
/* รอบที่มีปัญหา: 1 รอบหม้อมีได้หลายปัญหา → นับรอบละครั้ง (ใช้คิด % ต่อรอบ)
   แยกรอบจากเลขรอบใน "Retort no./รอบหม้อ" (เช่น RC01/7 หรือ 7) · ไม่มีเลขรอบ = 1 รายงานนับเป็น 1 รอบ */
function runKeysOf(x) {
  const bs = (x.irRows ? irRowsOf(x).map(r => r.b) : [x.batch]).map(b => String(b || "").trim()).filter(Boolean);
  const ns = [...new Set(bs.map(b => { const m = b.match(/(?:\/|^)\s*(\d{1,3})\s*$/); return m ? +m[1] : null; }).filter(n => n != null))];
  const base = prodDate(x) + "|" + x.retort + "|";
  return ns.length ? ns.map(n => base + n) : [base + "g:" + grpKey(x)];
}
function probRuns(L) {  // key → กะของรอบนั้น (กะของปัญหาแรกที่พบ)
  const m = new Map(); [...L].sort((a, b) => (a.time || "").localeCompare(b.time || "")).forEach(x => runKeysOf(x).forEach(k => { if (!m.has(k)) m.set(k, x.shift === "DS" ? "DS" : "NS"); })); return m;
}
/* รอบที่มีปัญหาของหม้อเดียว: นับตามรอบ (รอบเดียวมีหลายปัญหา = 1 รอบ) · ต่อวันไม่เกินจำนวนรอบที่ใส่ไว้ของวันนั้น
   คืน { ds, ns, total } · RD = จำนวนรอบรายวัน (วันที่|หม้อ → รอบ) */
function probRunsCapped(L, RD) {
  const byDay = new Map(); [...L].sort((a, b) => (a.time || "").localeCompare(b.time || "")).forEach(x => runKeysOf(x).forEach(k => {
    const d = k.split("|").slice(0, 2).join("|"); if (!byDay.has(d)) byDay.set(d, new Map()); const m = byDay.get(d); if (!m.has(k)) m.set(k, x.shift === "DS" ? "DS" : "NS"); }));
  let ds = 0, ns = 0; byDay.forEach((m, d) => { const cap = RD && RD[d] != null ? RD[d] : Infinity; [...m.values()].slice(0, cap).forEach(v => v === "DS" ? ds++ : ns++); });
  return { ds, ns, total: ds + ns };
}
function runSection(R, plant) {
  const key = R.f1 + R.t1;
  if (RUNS.key !== key) {
    if (!RUNS.busy) { RUNS.busy = true; api(`/api/retort/runs?from=${R.f1}&to=${R.t1}`).then(r => { RUNS.items = r.items || []; RUNS.key = key; })
      .catch(() => { RUNS.items = []; RUNS.key = key; }).finally(() => { RUNS.busy = false; if (S.view === "analyze" && $("#runSec")) { const y = scrollY; render(); scrollTo(0, y); } }); }
    return `<div class="card dcard" id="runSec">${sec("target", "% รอบที่มีปัญหา (แยกตามหม้อ)", "กำลังโหลดจำนวนรอบ…")}</div>`;
  }
  const inPl = r => plant === "all" || plantRetorts(plant).includes(r);
  const RD = runsDaily(RUNS.items), runs = {}; Object.entries(RD).forEach(([k, n]) => { const r = k.split("|")[1]; if (inPl(r)) runs[r] = (runs[r] || 0) + n; });
  const P0 = Object.values(S.items).filter(x => x.retort && inPl(x.retort) && (plant === "all" || x.plant === plant) && prodDate(x) >= R.f1 && prodDate(x) <= R.t1);
  // นับเฉพาะปัญหาของวันที่หม้อนั้นใส่จำนวนรอบแล้ว · วันที่ยังไม่ใส่รอบ ไม่นำมาคิด % (กันตัวเลขเกิน 100%)
  const P = P0.filter(x => RD[prodDate(x) + "|" + x.retort] != null), skipped = P0.length - P.length, skipDays = new Set(P0.filter(x => !P.includes(x)).map(x => prodDate(x))).size;
  const rets = [...new Set([...Object.keys(runs), ...P.map(x => x.retort)])].sort(byRetort);
  const head = sec("target", "% รอบที่มีปัญหา (แยกตามหม้อ)", `รอบที่ใช้ (รวมทั้งวัน) vs รอบที่มีปัญหา · ${thShort(R.f1)} – ${thShort(R.t1)} · แตะหม้อเพื่อดูแนวโน้ม`,
    `<button class="ghost sm" data-view-go2="runs">${I("pen")}ใส่จำนวนรอบ</button>`);
  if (!rets.length) return `<div class="card dcard" id="runSec">${head}<p class="sub">ไม่มีข้อมูลในช่วงนี้</p></div>`;
  const pct = (p, n) => n ? p / n * 100 : null;
  const pctTxt = v => v == null ? `<span class="rt-na">–</span>` : `<b class="${v >= 20 ? "hi" : v >= 10 ? "md" : v > 0 ? "lo" : "ok"}">${v < 10 && v > 0 ? v.toFixed(1) : Math.round(v)}%</b>`;
  const top = (L, f) => { const e = Object.entries(L.reduce((m, x) => { const k = f(x); if (k) m[k] = (m[k] || 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1])[0]; return e || null; };
  const topR = (L, f) => { const ks = [...new Set(L.map(f).filter(Boolean))].map(k => [k, probRunsCapped(L.filter(x => f(x) === k), RD).total]).sort((a, b) => b[1] - a[1]); return ks[0] || null; };
  const rows = rets.map(r => { const L = P.filter(x => x.retort === r), n = runs[r] || 0, PR = probRunsCapped(L, RD);
    return { r, n, pd: PR.ds, pn: PR.ns, pt: PR.total, L, tc: topR(L, x => x.category), tz: topR(L, x => causeText(x)) }; })
    .sort((a, b) => (pct(b.pt, b.n) ?? -1) - (pct(a.pt, a.n) ?? -1) || b.pt - a.pt);
  const T = rows.reduce((a, x) => ({ n: a.n + x.n, pd: a.pd + x.pd, pn: a.pn + x.pn }), { n: 0, pd: 0, pn: 0 });
  const noRuns = skipped;
  return `<div class="card dcard" id="runSec">${head}
    <div class="rt-sum"><div class="all"><small>% รอบที่มีปัญหา</small><b>${pctTxt(pct(T.pd + T.pn, T.n))}</b><span>${T.pd + T.pn} รอบที่มีปัญหา / ${T.n} รอบ</span></div>
      <div class="ds"><small>รอบที่มีปัญหา กะ DS</small><b>${T.pd}</b><span>รอบ</span></div>
      <div class="ns"><small>รอบที่มีปัญหา กะ NS</small><b>${T.pn}</b><span>รอบ</span></div></div>
    <div class="tscroll"><table class="rt-t"><thead>
      <tr><th class="l">หม้อ</th><th class="all">รอบ</th><th class="ds">รอบมีปัญหา DS</th><th class="ns">รอบมีปัญหา NS</th><th class="all">รอบมีปัญหารวม</th><th class="all">% รอบที่มีปัญหา</th><th class="l">ปัญหาหลัก / สาเหตุหลัก (นับเป็นรอบ)</th></tr></thead><tbody>
      ${rows.map(x => `<tr data-trend="${esc(x.r)}" data-tby="retort"><td class="l"><b>${esc(x.r)}</b></td><td class="n">${x.n || "–"}</td><td class="n">${x.pd || "–"}</td><td class="n">${x.pn || "–"}</td><td class="n p">${x.pt || "–"}</td><td class="n">${pctTxt(pct(x.pt, x.n))}</td>
        <td class="l mc">${x.tc ? `<b>${esc(catById(x.tc[0])?.name || "-")}</b> <em>${x.tc[1]} รอบ</em>${x.tz ? `<small>สาเหตุ: ${esc(x.tz[0])} (${x.tz[1]} รอบ)</small>` : ""}` : `<span class="rt-na">ไม่พบปัญหา</span>`}</td></tr>`).join("")}
      </tbody><tfoot><tr><td class="l">รวม ${rows.length} หม้อ</td><td class="n">${T.n || "–"}</td><td class="n">${T.pd || "–"}</td><td class="n">${T.pn || "–"}</td><td class="n p">${T.pd + T.pn || "–"}</td><td class="n">${pctTxt(pct(T.pd + T.pn, T.n))}</td><td></td></tr></tfoot></table></div>
    <p class="sub" style="margin:8px 2px 0">% = รอบที่มีปัญหา ÷ จำนวนรอบ × 100 · รอบเดียวมีหลายปัญหานับเป็น 1 รอบ (ไม่นับจำนวนปัญหา) · รอบที่มีปัญหาในแต่ละวันไม่เกินจำนวนรอบที่ใส่ไว้ของวันนั้น (แยกรอบจากเลขใน Retort no./รอบหม้อ เช่น RC01/7 · รายงานที่ไม่ใส่เลขรอบนับรายงานละ 1 รอบ) · นับเฉพาะวันที่ใส่จำนวนรอบแล้ว · เรียงจาก % มากไปน้อย</p></div>`;
}
