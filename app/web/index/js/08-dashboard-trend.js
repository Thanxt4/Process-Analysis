/* ===== กราฟแนวโน้มของแต่ละหัวข้อ (คลิกชื่อในตาราง/กราฟแท่ง) ===== */
const TR = {id: "", rng: "cur", cache: {}};
function trItem(){ for(const z of HM.zones){ const it = z.items.find(x => x.id === TR.id); if(it) return {z, it}; } return null; }
async function openTrend(id){
  TR.id = id; TR.rng = "cur";
  const f = trItem(); if(!f) return;
  $("#trZone").textContent = `${f.z.name}${f.it.proc && !f.z.name.includes(f.it.proc) ? " · " + f.it.proc : ""} · กราฟแนวโน้ม`;
  $("#trTitle").textContent = f.it.name;
  $("#trBg").classList.add("on"); document.body.style.overflow = "hidden";
  renderTrend();
}
function closeTrend(){ $("#trBg").classList.remove("on"); document.body.style.overflow = ""; }
$("#trClose").onclick = closeTrend;
$("#trBg").addEventListener("click", e => { if(e.target.id === "trBg") closeTrend(); });
document.addEventListener("keydown", e => { if(e.key === "Escape" && $("#trBg").classList.contains("on")) closeTrend(); });
$("#trRange").addEventListener("click", e => { const b = e.target.closest("button"); if(!b) return; TR.rng = b.dataset.r; renderTrend(); });
$("#hmHot").addEventListener("click", e => {
  if(e.target.closest("td.cell")) return;
  const el = e.target.closest("[data-tr]"); if(el) openTrend(el.dataset.tr);
});
async function trData(){
  // คืน {R: [วัน], c: [ตรวจ], g: [พบปัญหา]} ไม่รวมวันอาทิตย์
  if(TR.rng === "cur"){ const f = trItem(); return {R: HM.rounds, c: f.it.counts, g: f.it.ngs || [], q: f.it.qty || []}; }
  const n = +TR.rng, end = HM.rounds[HM.rounds.length - 1] || CFG.current_round;
  const key = n + "|" + end + "|" + hmCust;
  if(!TR.cache[key]) TR.cache[key] = await api(`/api/heatmap?start=${shiftDay(end, -(Math.ceil(n * 7 / 6) + 1))}&end=${end}${custQ()}`);
  const H = TR.cache[key];
  let it = null; for(const z of H.zones){ it = z.items.find(x => x.id === TR.id); if(it) break; }
  const keep = H.rounds.map((r, i) => [r, i]).filter(([r]) => new Date(r + "T00:00:00").getDay() !== 0).slice(-n);
  return {R: keep.map(([r]) => r), c: keep.map(([, i]) => it ? it.counts[i] || 0 : 0), g: keep.map(([, i]) => it ? (it.ngs || [])[i] || 0 : 0),
    q: keep.map(([, i]) => it && it.qty ? it.qty[i] : null)};
}
async function renderTrend(){
  const K0 = HM.rounds.length;
  $("#trRange").innerHTML = [["cur", `ช่วงที่เลือก (${K0} วัน)`], ["30", "30 วัน"], ["60", "60 วัน"], ["90", "90 วัน"]]
    .map(([r, t]) => `<button type="button" data-r="${r}" class="${TR.rng === r ? "on" : ""}">${t}</button>`).join("");
  const body = $("#trBody");
  if(TR.rng !== "cur") body.innerHTML = `<div class="tr-load">กำลังโหลด...</div>`;
  let D; try{ D = await trData(); }catch(err){ body.innerHTML = `<div class="tr-load">${esc(err.message)}</div>`; return; }
  const fi = trItem(); if(fi && fi.it.qty_cfg){ renderQtyTrend(D, fi.it.qty_cfg); return; }
  const {R, c, g} = D, N = R.length;
  // ช่วงยาว (> 16 วัน) รวมเป็นรายสัปดาห์ (จ.–ส.) เพื่อให้อ่านแนวโน้มง่าย
  const weekly = N > 16;
  const B = [];
  R.forEach((r, i) => {
    const d = new Date(r + "T00:00:00"), mon = shiftDay(r, -((d.getDay() + 6) % 7));
    const k = weekly ? mon : r, last = B[B.length - 1];
    if(last && last.k === k){ last.c += c[i] || 0; last.g += g[i] || 0; last.to = r; }
    else B.push({k, from: r, to: r, c: c[i] || 0, g: g[i] || 0});
  });
  const dm = r => { const d = new Date(r + "T00:00:00"); return `${d.getDate()}/${d.getMonth() + 1}`; };
  B.forEach(b => { b.p = b.c ? b.g / b.c * 100 : null; b.lbl = weekly ? `${dm(b.from)}–${dm(b.to)}` : dm(b.from);
    b.full = weekly ? `${thDate(b.from)} – ${thDate(b.to)}` : thDate(b.from); });
  const tc = c.reduce((a, x) => a + (x || 0), 0), tg = g.reduce((a, x) => a + (x || 0), 0);
  // เส้นแนวโน้ม: ถดถอยเชิงเส้นของ % (ถ่วงน้ำหนักด้วยจำนวนครั้งที่ตรวจ)
  const pts = B.map((b, i) => b.c ? {x: i, y: b.p, w: b.c} : null).filter(Boolean);
  let reg = null;
  if(pts.length >= 3){ const W = pts.reduce((a, p) => a + p.w, 0), mx = pts.reduce((a, p) => a + p.w * p.x, 0) / W, my = pts.reduce((a, p) => a + p.w * p.y, 0) / W;
    let nu = 0, de = 0; pts.forEach(p => { nu += p.w * (p.x - mx) * (p.y - my); de += p.w * (p.x - mx) ** 2; });
    if(de){ const sl = nu / de; reg = {a: my - sl * mx, sl}; } }
  const regAt = i => Math.max(0, Math.min(100, reg.a + reg.sl * i));
  const chg = reg && pts.length >= 3 ? regAt(pts[pts.length - 1].x) - regAt(pts[0].x) : null;
  // ครึ่งแรก vs ครึ่งหลัง
  const h = Math.floor(N / 2), sumR = (a, s, e) => a.slice(s, e).reduce((x, y) => x + (y || 0), 0);
  const c1 = sumR(c, 0, h), g1 = sumR(g, 0, h), c2 = sumR(c, N - h, N), g2 = sumR(g, N - h, N);
  let streak = 0; for(let i = N - 1; i >= 0 && (g[i] || 0) > 0; i--) streak++;
  const ngDays = R.filter((r, i) => (g[i] || 0) > 0);
  const lastNg = ngDays[ngDays.length - 1];
  // ----- SVG -----
  const Wd = Math.max(300, (body.clientWidth || 640) - 22), H = 230, L = 34, Rr = 8, T = 18, Bt = 34;
  const n = B.length, cw = (Wd - L - Rr) / Math.max(1, n), bw = Math.min(34, cw * 0.62);
  const cmax = Math.max(1, ...B.map(b => b.c)), cstep = cmax <= 5 ? 1 : Math.ceil(cmax / 4);
  const cTop = Math.ceil(cmax / cstep) * cstep;
  const x = i => L + cw * (i + 0.5), yC = v => T + (H - T - Bt) * (1 - v / cTop), yP = v => T + (H - T - Bt) * (1 - v / 100);
  let svg = "";
  for(let v = 0; v <= cTop; v += cstep) svg += `<line class="gl" x1="${L}" x2="${Wd - Rr}" y1="${yC(v)}" y2="${yC(v)}"/><text class="ax" x="${L - 6}" y="${yC(v) + 3.5}" text-anchor="end">${v}</text>`;
  const every = Math.ceil(n / Math.max(1, Math.floor((Wd - L - Rr) / (weekly ? 70 : 40))));
  B.forEach((b, i) => {
    const ok = b.c - b.g;
    if(b.c){ svg += `<rect x="${x(i) - bw / 2}" y="${yC(b.c)}" width="${bw}" height="${yC(b.g) - yC(b.c)}" rx="3" fill="#bbf7d0"/>`;
      if(b.g) svg += `<rect x="${x(i) - bw / 2}" y="${yC(b.g)}" width="${bw}" height="${yC(0) - yC(b.g)}" rx="3" fill="#f87171"/>`;
      if(b.g && cw >= 26) svg += `<text x="${x(i)}" y="${yC(b.c) - 5}" text-anchor="middle" font-size="10.5" font-weight="800" fill="#b91c1c">${Math.round(b.p)}%</text>`; }
    else svg += `<rect x="${x(i) - bw / 2}" y="${yC(0) - 3}" width="${bw}" height="3" rx="1.5" fill="#e2e8f0"/>`;
    if(!((n - 1 - i) % every)) svg += `<text class="ax" x="${x(i)}" y="${H - Bt + 16}" text-anchor="middle">${b.lbl}</text>`;
  });
  svg += `<line class="tr-xh" y1="${T}" y2="${H - Bt}" stroke="#94a3b8" stroke-dasharray="3 3" visibility="hidden"/>`;
  TR.B = B; TR.geo = {Wd, L, Rr, cw};
  const pct = (a, b) => b ? Math.round(a / b * 100) + "%" : "–";
  const chgTxt = chg == null ? `<b>–</b><span>ข้อมูลยังน้อยเกินไป</span>` : Math.abs(chg) < 0.5 ? `<b>คงที่</b><span>เส้นแนวโน้มทั้งช่วง</span>`
    : `<b class="${chg > 0 ? "up" : "dn"}">${chg > 0 ? "▲ +" : "▼ "}${Math.round(chg)}%</b><span>${chg > 0 ? "แนวโน้มแย่ลง" : "แนวโน้มดีขึ้น"} (จากต้นถึงปลายช่วง)</span>`;
  body.innerHTML = `
    <div class="tr-kpi">
      <div><small>% พบปัญหา</small><b class="ng">${pct(tg, tc)}</b><span>พบ ${tg} จาก ${tc} ครั้ง</span></div>
      <div><small>แนวโน้ม</small>${chgTxt}</div>
      <div><small>ครึ่งแรก → ครึ่งหลัง</small><b>${pct(g1, c1)} → ${pct(g2, c2)}</b><span>${h} วัน vs ${h} วัน</span></div>
      <div><small>วันที่พบปัญหา</small><b>${ngDays.length}/${N}</b><span>${streak ? `พบติดกัน ${streak} วันล่าสุด` : lastNg ? `ล่าสุด ${thDate(lastNg)}` : "ไม่พบในช่วงนี้"}</span></div>
    </div>
    <div class="tr-chart">
      <div class="tr-leg"><span><i style="background:#f87171"></i>พบปัญหา (ครั้ง)</span><span><i style="background:#bbf7d0"></i>ปกติ (ครั้ง)</span>
        <span style="color:#b91c1c">ตัวเลขบนแท่ง = % พบปัญหา${weekly ? "ของสัปดาห์" : "ของวัน"}</span></div>
      <svg viewBox="0 0 ${Wd} ${H}" height="${H}" role="img" aria-label="กราฟแนวโน้มการพบปัญหา">${svg}<rect x="${L}" y="0" width="${Wd - L - Rr}" height="${H - Bt}" fill="transparent"/></svg>
      <div class="tr-tip"></div>
    </div>
    <div class="tr-note">ความสูงแท่ง = จำนวนครั้งที่ตรวจ${weekly ? "ในแต่ละสัปดาห์" : "ในแต่ละวัน"} (ส่วนสีแดง = พบปัญหา) · "แนวโน้ม" ในการ์ดด้านบน คำนวณจาก % พบปัญหาตลอดช่วง · ไม่รวมวันอาทิตย์${weekly ? " · ช่วงยาวกว่า 16 วันรวมเป็นรายสัปดาห์" : ""}</div>
    ${ngDays.length ? `<div class="tr-days"><h4>วันที่พบปัญหา (แตะเพื่อดูรายละเอียด/รูป)</h4><div class="d">${ngDays.slice().reverse().slice(0, 40).map(r =>
      `<button type="button" data-r="${r}">${thDate(r)}</button>`).join("")}</div></div>` : ""}`;
}
/* กราฟแนวโน้มของหัวข้อที่มีช่องนับจำนวน (เช่น วัตถุดิบ Delay): ดูจากจำนวนรวมทั้งหมด แยกสีตามห้อง */
const QCOL = ["#2563eb", "#f97316", "#10b981", "#ec4899", "#8b5cf6", "#06b6d4", "#ef4444", "#84cc16", "#64748b"];
function renderQtyTrend(D, cfg){
  const body = $("#trBody"), {R, q} = D, N = R.length, unit = cfg.unit || "คัน";
  const weekly = N > 16;
  const dm = r => { const d = new Date(r + "T00:00:00"); return `${d.getDate()}/${d.getMonth() + 1}`; };
  // ห้องที่เคยกรอก (ตามลำดับที่ตั้งไว้ + ห้องเก่าที่ไม่มีแล้ว)
  const rooms = [...(cfg.rooms || [])];
  q.forEach(v => v && Object.keys(v.rooms || {}).forEach(k => { if(!rooms.includes(k)) rooms.push(k); }));
  // รายวัน = ค่าที่กรอก / รายสัปดาห์ = ค่าเฉลี่ยต่อวันที่กรอก
  const B = [];
  R.forEach((r, i) => {
    const d = new Date(r + "T00:00:00"), mon = shiftDay(r, -((d.getDay() + 6) % 7)), k = weekly ? mon : r, last = B[B.length - 1];
    let b = last && last.k === k ? last : null;
    if(!b){ b = {k, from: r, to: r, n: 0, t: 0, rm: {}}; B.push(b); }
    b.to = r;
    const v = q[i]; if(v && v.total != null){ b.n++; b.t += v.total; Object.entries(v.rooms || {}).forEach(([k2, x]) => b.rm[k2] = (b.rm[k2] || 0) + x); }
  });
  B.forEach(b => { b.v = b.n ? b.t / b.n : null; b.rv = Object.fromEntries(Object.entries(b.rm).map(([k, x]) => [k, x / b.n]));
    b.lbl = weekly ? `${dm(b.from)}–${dm(b.to)}` : dm(b.from); b.full = weekly ? `${thDate(b.from)} – ${thDate(b.to)}` : thDate(b.from); });
  const vals = q.filter(v => v && v.total != null).map(v => v.total);
  const has = B.filter(b => b.v != null);
  const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null, mx = vals.length ? Math.max(...vals) : null;
  const lastI = (() => { for(let i = N - 1; i >= 0; i--) if(q[i] && q[i].total != null) return i; return -1; })();
  // แนวโน้ม: เส้นตรงของจำนวนรวม (ต้องมีข้อมูลอย่างน้อย 3 จุด)
  let chg = null;
  if(has.length >= 3){ const pts = B.map((b, i) => b.v == null ? null : {x: i, y: b.v}).filter(Boolean);
    const mxx = pts.reduce((a, p) => a + p.x, 0) / pts.length, my = pts.reduce((a, p) => a + p.y, 0) / pts.length;
    let nu = 0, de = 0; pts.forEach(p => { nu += (p.x - mxx) * (p.y - my); de += (p.x - mxx) ** 2; });
    if(de) chg = nu / de * (pts[pts.length - 1].x - pts[0].x); }
  const h = Math.floor(N / 2), avgOf = a => { const v = a.filter(x => x && x.total != null).map(x => x.total); return v.length ? v.reduce((p, c) => p + c, 0) / v.length : null; };
  const a1 = avgOf(q.slice(0, h)), a2 = avgOf(q.slice(N - h));
  const f1 = x => x == null ? "–" : (Math.round(x * 10) / 10).toString();
  // ----- SVG: แท่งซ้อนตามห้อง สูงรวม = จำนวนทั้งหมด -----
  const Wd = Math.max(300, (body.clientWidth || 640) - 22), H = 240, L = 34, Rr = 8, T = 20, Bt = 34;
  const n = B.length, cw = (Wd - L - Rr) / Math.max(1, n), bw = Math.min(36, cw * 0.62);
  const vmax = Math.max(1, ...B.map(b => b.v || 0)), step = vmax <= 5 ? 1 : Math.ceil(vmax / 4 / (vmax > 20 ? 5 : 1)) * (vmax > 20 ? 5 : 1);
  const top = Math.ceil(vmax / step) * step;
  const x = i => L + cw * (i + 0.5), y = v => T + (H - T - Bt) * (1 - v / top);
  let svg = "";
  for(let v = 0; v <= top; v += step) svg += `<line class="gl" x1="${L}" x2="${Wd - Rr}" y1="${y(v)}" y2="${y(v)}"/><text class="ax" x="${L - 6}" y="${y(v) + 3.5}" text-anchor="end">${v}</text>`;
  const every = Math.ceil(n / Math.max(1, Math.floor((Wd - L - Rr) / (weekly ? 70 : 40))));
  const useRooms = rooms.length > 0;
  B.forEach((b, i) => {
    if(b.v == null) svg += `<rect x="${x(i) - bw / 2}" y="${y(0) - 3}" width="${bw}" height="3" rx="1.5" fill="#e2e8f0"/>`;
    else if(b.v === 0) svg += `<rect x="${x(i) - bw / 2}" y="${y(0) - 3}" width="${bw}" height="3" rx="1.5" fill="#86efac"/>`;
    else if(useRooms && Object.keys(b.rv).length){
      let acc = 0; rooms.forEach((rm, k) => { const v = b.rv[rm] || 0; if(!v) return;
        svg += `<rect x="${x(i) - bw / 2}" y="${y(acc + v)}" width="${bw}" height="${Math.max(0, y(acc) - y(acc + v) - 1)}" rx="2" fill="${QCOL[k % QCOL.length]}"/>`; acc += v; });
    } else svg += `<rect x="${x(i) - bw / 2}" y="${y(b.v)}" width="${bw}" height="${y(0) - y(b.v)}" rx="3" fill="#2563eb"/>`;
    if(b.v != null && cw >= 22) svg += `<text x="${x(i)}" y="${y(b.v) - 5}" text-anchor="middle" font-size="11" font-weight="800" fill="#1e3a8a">${f1(b.v)}</text>`;
    if(!((n - 1 - i) % every)) svg += `<text class="ax" x="${x(i)}" y="${H - Bt + 16}" text-anchor="middle">${b.lbl}</text>`;
  });
  svg += `<line class="tr-xh" y1="${T}" y2="${H - Bt}" stroke="#94a3b8" stroke-dasharray="3 3" visibility="hidden"/>`;
  TR.B = B.map(b => ({...b, qty: true, unit, rooms})); TR.geo = {Wd, L, Rr, cw};
  const chgTxt = chg == null ? `<b>–</b><span>ข้อมูลยังน้อยเกินไป</span>` : Math.abs(chg) < 0.5 ? `<b>คงที่</b><span>เส้นแนวโน้มทั้งช่วง</span>`
    : `<b class="${chg > 0 ? "up" : "dn"}">${chg > 0 ? "▲ +" : "▼ "}${f1(Math.abs(chg))} ${esc(unit)}</b><span>${chg > 0 ? "แนวโน้มเพิ่มขึ้น" : "แนวโน้มลดลง"} (จากต้นถึงปลายช่วง)</span>`;
  body.innerHTML = `
    <div class="tr-kpi">
      <div><small>ล่าสุด${lastI >= 0 ? ` · ${dm(R[lastI])}` : ""}</small><b>${lastI >= 0 ? q[lastI].total + " " + esc(unit) : "–"}</b><span>${lastI >= 0 && Object.keys(q[lastI].rooms || {}).length ? Object.entries(q[lastI].rooms).map(([k, v]) => `${esc(k)} ${v}`).join(" · ") : "จำนวนรวมทั้งหมด"}</span></div>
      <div><small>เฉลี่ยต่อวัน</small><b>${f1(avg)}${avg != null ? " " + esc(unit) : ""}</b><span>สูงสุด ${mx ?? "–"} ${esc(unit)} · กรอก ${vals.length}/${N} วัน</span></div>
      <div><small>แนวโน้ม</small>${chgTxt}</div>
      <div><small>ครึ่งแรก → ครึ่งหลัง (เฉลี่ย)</small><b>${f1(a1)} → ${f1(a2)}</b><span>${h} วัน vs ${h} วัน</span></div>
    </div>
    <div class="tr-chart">
      <div class="tr-leg">${useRooms ? rooms.map((rm, k) => `<span><i style="background:${QCOL[k % QCOL.length]}"></i>${esc(rm)}</span>`).join("") : `<span><i style="background:#2563eb"></i>จำนวนทั้งหมด</span>`}
        <span style="color:#1e3a8a">ตัวเลขบนแท่ง = รวมทั้งหมด (${esc(unit)})</span></div>
      <svg viewBox="0 0 ${Wd} ${H}" height="${H}" role="img" aria-label="กราฟแนวโน้มจำนวน${esc(cfg.label || "")}">${svg}<rect x="${L}" y="0" width="${Wd - L - Rr}" height="${H - Bt}" fill="transparent"/></svg>
      <div class="tr-tip"></div>
    </div>
    <div class="tr-note">${esc(cfg.label || "จำนวน")} · ความสูงแท่ง = จำนวน${esc(unit)}ทั้งหมด${useRooms ? " (สีแยกตามห้อง)" : ""}${weekly ? " · ช่วงยาวกว่า 16 วันแสดงเป็นค่าเฉลี่ยต่อวันของแต่ละสัปดาห์" : " · วันที่กรอกหลายครั้งใช้ค่าล่าสุด"} · แถบเทา = ไม่ได้กรอก · ไม่รวมวันอาทิตย์</div>`;
}
$("#trBody").addEventListener("click", e => { const b = e.target.closest(".tr-days button"); if(!b) return; closeTrend(); openSheet(TR.id, b.dataset.r); });
$("#trBody").addEventListener("pointermove", e => {
  const box = e.target.closest(".tr-chart"); if(!box || !TR.B) return;
  const svg = box.querySelector("svg"), r = svg.getBoundingClientRect(), {Wd, L, Rr, cw} = TR.geo;
  const sx = (e.clientX - r.left) * Wd / r.width, i = Math.floor((sx - L) / cw);
  const tip = box.querySelector(".tr-tip"), xh = box.querySelector(".tr-xh");
  if(i < 0 || i >= TR.B.length){ tip.style.display = "none"; xh.setAttribute("visibility", "hidden"); return; }
  const b = TR.B[i], px = L + cw * (i + 0.5);
  xh.setAttribute("x1", px); xh.setAttribute("x2", px); xh.setAttribute("visibility", "visible");
  tip.innerHTML = b.qty ? `<b>${b.full}</b>` + (b.v == null ? `<div>ไม่ได้กรอก</div>` : `<div>รวม ${Math.round(b.v * 10) / 10} ${esc(b.unit)}${b.n > 1 ? ` (เฉลี่ย ${b.n} วัน)` : ""}</div>` +
      Object.entries(b.rv).map(([k, v]) => `<div>${esc(k)}: ${Math.round(v * 10) / 10}</div>`).join(""))
    : `<b>${b.full}</b><div>ตรวจ ${b.c} ครั้ง · พบปัญหา ${b.g} ครั้ง</div><div>${b.c ? Math.round(b.p) + "% พบปัญหา" : "ไม่ได้ตรวจ"}</div>`;
  tip.style.display = "block";
  const bx = box.getBoundingClientRect(), left = px * r.width / Wd + (r.left - bx.left);
  tip.style.left = Math.min(Math.max(4, left + 12), bx.width - tip.offsetWidth - 4) + "px"; tip.style.top = "30px";
});
$("#trBody").addEventListener("pointerleave", e => { const t = $("#trBody .tr-tip"); if(t) t.style.display = "none"; const xh = $("#trBody .tr-xh"); if(xh) xh.setAttribute("visibility", "hidden"); }, true);
const PROC_ORDER = ["จุดเตรียม", "ห้องเย็น1", "บรรจุ", "Seam & Seal", "เรียงสินค้าเข้าฆ่าเชื้อ", "Retort", "Store", "อิ้ง", "ห้องเคมี", "Rawmat", "Warehouse", "ห้องเย็น", "Retort&Store", "ห้องอิ้ง"];
let hotMode = store.get("pc_hotmode", "zone");  // "zone" = ตามพื้นที่, "proc" = ตามกระบวนการ
/* จุดที่พบปัญหาบ่อย: แยกตามพื้นที่ (เฉพาะ Process Control) · Top 10 ต่อพื้นที่ · 7 วันทำงานล่าสุด
   ตรวจ = จำนวนครั้งที่ส่ง, พบปัญหา = จำนวนครั้งที่ส่งเป็นพบปัญหา, % = พบปัญหา ÷ ตรวจ */
const hotAll = new Set();
const HOT_AC = ["#6d28d9","#1d4ed8","#b45309","#be123c","#0f766e","#a21caf","#4338ca","#475569"];
// ขยาย/ย่อหน้าต่าง → วาดกราฟใหม่ให้พอดีความกว้าง
let hotRsz = 0, hotW = 0;
addEventListener("resize", () => { clearTimeout(hotRsz); hotRsz = setTimeout(() => {
  const w = $("#hmHot").clientWidth; if(w && Math.abs(w - hotW) > 40 && typeof HM !== "undefined" && HM && $("#dashBox").open){ hotW = w; renderHot(); } }, 250); });
$("#dashBox").addEventListener("toggle", () => { if($("#dashBox").open && typeof HM !== "undefined" && HM){ hotW = $("#hmHot").clientWidth; requestAnimationFrame(renderHot); } });
function hotColor(p){ return p >= 0.75 ? ["#f87171","#7f1d1d"] : p >= 0.5 ? ["#fca5a5","#7f1d1d"] : p >= 0.25 ? ["#fecaca","#991b1b"] : ["#fef2f2","#b91c1c"]; }
let hotDeck = store.get("pc_hotdeck", "pc");
function renderHotDeck(){
  // Dashboard เลือกได้ 2 หัวข้อ: Process Control / GMP
  const ds = DECK_LIST.filter(d => d.key !== "retort" && HM.zones.some(z => deckOf(z) === d.key && z.items.some(it => !it.extra)));
  if(!ds.some(d => d.key === hotDeck)) hotDeck = "pc";
  const el = $("#hotDeck"); el.hidden = ds.length < 2;
  el.innerHTML = ds.map(d => `<button type="button" data-d="${d.key}" class="${d.key === hotDeck ? "on" : ""}">${d.name}</button>`).join("");
}
$("#hotDeck").addEventListener("click", e => { const b = e.target.closest("button"); if(!b || !HM) return;
  hotDeck = b.dataset.d; store.set("pc_hotdeck", hotDeck); hotBarAll = false; renderHot(); });
function syncCmpInputs(){
  const st = $("#cmpStart"), en = $("#cmpEnd"); if(!st) return;
  const v = cmpCustom || (HM.prev ? {start: HM.prev.from, end: HM.prev.to} : {start: "", end: ""});
  if(document.activeElement !== st) st.value = v.start; if(document.activeElement !== en) en.value = v.end;
  st.max = en.max = HM.current;
  $("#cmpAuto").classList.toggle("on", !cmpCustom); $(".dash-cmp").classList.toggle("custom", !!cmpCustom);
}
function renderHot(){
  renderHotDeck(); syncCmpInputs();
  // ใช้ช่วงวันตามปุ่ม 7 / 14 / 30 วัน (นับเฉพาะวันทำงาน)
  const R = HM.rounds, K = R.length, R7 = R.slice(-K), off = R.length - K;
  hotCharts.length = 0;
  const byProc = hotMode === "proc";
  [...$("#hotMode").children].forEach(b => b.classList.toggle("on", b.dataset.m === hotMode));
  $("#hotTitle").innerHTML = `<span class="ht-t"><b>จุดที่พบปัญหาบ่อย <em>Top 10</em></b>` +
    `<span class="ht-s"><i>${byProc ? "แยกตามกระบวนการ" : "แยกตามพื้นที่"}</i><i>${deckName(hotDeck)}</i><i>` + (hmCustom && K
    ? `${thDate(R[0])} – ${thDate(R[K - 1])} (${K} วันทำงาน)` : `${K} วันทำงานล่าสุด`) + `</i><small>ไม่รวมวันอาทิตย์</small></span></span>`;
  const sum = a => a.reduce((x, y) => x + (y || 0), 0);
  const head = `<thead><tr><th class="rh"></th>${R7.map(r => { const d = new Date(r+"T00:00:00");
    return `<th class="${r===HM.current?"today":""}">${TH_DOW[d.getDay()]}<br>${d.getDate()}/${d.getMonth()+1}</th>`; }).join("")}<th>ตรวจ</th><th>พบปัญหา</th><th>%</th><th title="เส้นแนวโน้มของ % พบปัญหารายวัน เปลี่ยนไปกี่ % จากต้นช่วงถึงปลายช่วง">เส้นแนวโน้ม</th></tr></thead>`;
  // แต่ละรายการ (เฉพาะ Process Control ไม่นับหัวข้อเพิ่มเติม)
  const all_rows = [];
  HM.zones.filter(z => deckOf(z) === hotDeck).forEach(z => z.items.filter(it => !it.extra).forEach(it => {
    const codes = it.codes.slice(-K), cnt = sum(it.counts.slice(-K)), ng = sum((it.ngs || []).slice(-K));
    const v = (it.ngs || []).slice(off, off + K).map(n => n || 0);
    all_rows.push({z, it, codes, cnt, ng, p: cnt ? ng / cnt : 0, v, tr: trendOf(v),
      cp: cmpPrev(it, cnt, ng), rg: regWeek(v, it.counts.slice(off, off + K))});
  }));
  // จัดกลุ่ม: ตามพื้นที่ (PF2, ห้องเย็น ...) หรือ ตามกระบวนการ (Rawmat → จุดเตรียม → ห้องเคมี → ห้องอิ้ง → บรรจุ → ...)
  let groups;
  if(byProc){
    const tags = (CFG.process_tags || []);
    const order = PROC_ORDER.filter(t => tags.includes(t)).concat(tags.filter(t => !PROC_ORDER.includes(t)));
    groups = order.map(t => ({id: "p:" + t, name: t, rows: all_rows.filter(r => r.it.proc === t)}))
      .concat([{id: "p:-", name: "ยังไม่ระบุกระบวนการ", rows: all_rows.filter(r => !r.it.proc || !tags.includes(r.it.proc))}])
      .filter(g => g.rows.length).map(g => ({...g, subs: [{id: g.id, name: "", rows: g.rows}]}));
  } else {
    // รวมพื้นที่ชื่อขึ้นต้นเหมือนกัน (PF1 - จุดเตรียม, PF1 - บรรจุ → PF1) แต่แยกเป็นส่วนย่อยมีเส้นกั้น
    // รวมพื้นที่ชื่อขึ้นต้นเหมือนกัน (PF1 - จุดเตรียม, PF1 - บรรจุ → PF1) เป็นรายการยาวรายการเดียว · PF1 ก่อน PF2
    const zs = HM.zones.filter(z => deckOf(z) === hotDeck && z.items.length).sort((a, b) => plantRank(a) - plantRank(b));
    groups = [...new Set(zs.map(z => plantOf(z).p))].map(p => {
      const rows = all_rows.filter(r => plantOf(r.z).p === p);
      return {id: "pl:" + p, name: p, rows, subs: [{id: "pl:" + p, name: "", rows}]};
    });
  }
  // กราฟเดียวรวมทุกจุด (Process Control): รายการที่พบปัญหาก่อน เรียงตาม % แล้วตามด้วยรายการที่ตรวจแล้วปกติ
  const hotAllRows = all_rows.filter(r => r.ng).sort((a, b) => (b.p - a.p) || (b.ng - a.ng));
  const cands = hotAllRows.concat(all_rows.filter(r => !r.ng && r.cnt));
  const sel = new Map();
  const chart = hotBars(all_rows);
  // ปัญหาเพิ่มเติม (หัวข้อที่หน้างานแจ้งเอง) ในช่วงที่เลือก · แสดงเป็นรายการ ไม่มีช่องสีรายวัน
  const inR = new Set(R7), zById = Object.fromEntries(HM.zones.map(z => [z.id, z]));
  const X = (HM.extras || []).filter(x => x.status === "พบปัญหา" && inR.has(x.round) && zById[x.zone_id] && deckOf(zById[x.zone_id]) === hotDeck && (!dashQ || norm(`${x.topic} ${x.note} ${x.inspector}`).includes(norm(dashQ))))
    .map(x => ({...x, z: zById[x.zone_id]}));
  const blocks = groups.map((g, gi) => {
    const z = {id: g.id, name: g.name}, rows = g.rows;
    const zc = sum(rows.filter(r => !r.it.pilot).map(r => r.cnt)), zn = sum(rows.filter(r => !r.it.pilot).map(r => r.ng));
    const hot = rows.filter(r => r.ng).sort((a, b) => (b.p - a.p) || (b.ng - a.ng));  // เรียงตาม % พบปัญหา (เท่ากันดูจำนวนครั้ง)
    const zp = zc ? Math.round(zn / zc * 100) : 0;
    const ac = HOT_AC[byProc ? (((CFG.process_tags || []).indexOf(g.name) + 1 || 8) - 1) % 8 : gi % 7];
    const zh = `<div class="hot-zh"><span class="zi">${byProc ? esc(g.name.slice(0, 1)) : gi + 1}</span><b>${esc(z.name)}</b>` +
      `<div class="zs"><span>ตรวจ ${zc} ครั้ง</span><span class="${zn ? "ng" : "ok"}">พบปัญหา ${zn} ครั้ง${zc ? ` · ${zp}%` : ""}</span>` +
      `<span>${hot.length ? `${hot.length} หัวข้อที่พบปัญหา` : "ไม่มีหัวข้อที่พบปัญหา"}</span></div></div>`;
    const open = `<div class="hot-grp" style="--ac:${ac}">`;
    return open + zh + g.subs.map((sb, k) => {
    const sc = sum(sb.rows.filter(r => !r.it.pilot).map(r => r.cnt)), sn = sum(sb.rows.filter(r => !r.it.pilot).map(r => r.ng));
    const shot = sb.rows.filter(r => r.ng).sort((a, b) => (b.p - a.p) || (b.ng - a.ng));
    // แสดงทุกหัวข้อที่มีการแจ้ง: พบปัญหาก่อน (เรียงตาม %) → ตรวจแล้วปกติ → ยังไม่ได้ตรวจ
    const lst = shot.concat(sb.rows.filter(r => !r.ng && r.cnt).sort((a, b) => b.cnt - a.cnt), sb.rows.filter(r => !r.cnt));
    const sh = sb.name ? `<div class="hot-subh"><span class="n">${k + 1}</span><b>${esc(sb.name)}</b><em>ตรวจ ${sc} · พบปัญหา ${sn} ครั้ง${sc ? ` · ${Math.round(sn / sc * 100)}%` : ""}</em><span class="c">${shot.length ? `${shot.length} หัวข้อที่พบปัญหา` : ""}</span></div>` : "";
    if(!lst.length) return sh + `<div class="hot-none empty">ไม่มีหัวข้อ</div>`;
    const okNote = !shot.length && sc ? `<div class="hot-none ok-top">ไม่พบปัญหาในช่วงนี้ ✓ · ตรวจแล้ว ${sc} ครั้ง</div>` : "";
    const all = hotAll.has(sb.id) || !!dashQ, shown = all ? lst : lst.slice(0, 10);
    const body = shown.map(({z: rz, it, codes, cnt, ng, p, cp, rg}, i) => {
      const tds = codes.map((c, j) => { const r = R[off + j];
        const cls = c === 2 ? "c2" : c === 1 ? "ok" : c === 3 ? "c3" : c === 4 ? "c4" : "na", st = c === 2 ? "พบปัญหา" : c === 1 ? "ตรวจแล้ว ปกติ" : c === 3 ? NO_ACT : c === 4 ? PENDING : "ไม่ได้ตรวจ";
        return `<td class="cell ${cls}" data-a="${it.id}" data-r="${r}" title="${thDate(r)} · ${st}">${c===2?"!":c===1?"✓":c===3?"–":c===4?"⏳":""}</td>`; }).join("");
      const [bg, fg] = !cnt ? ["#f1f5f9", "#94a3b8"] : !ng ? ["#dcfce7", "#166534"] : hotColor(p);
      return `<tr><th class="rh" data-tr="${it.id}" title="คลิกเพื่อดูกราฟแนวโน้ม · ${esc(it.name)}">${byProc || isSubGrp(rz) ? `<span class="zl">${esc(rz.name)}</span>` : ""}<div class="rn"><span class="rk${sel.has(it.id) ? " c" : ""}"${sel.has(it.id) ? ` style="background:${SERIES[sel.get(it.id)]}"` : ""}>${i+1}</span>${esc(it.name)}${byProc ? pilotTag(it) : procTag(it)}</div></th>${tds}
        <td class="num">${cnt}</td><td class="num ng">${ng}</td><td class="tot" style="background:${bg};color:${fg}">${cnt ? Math.round(p*100) + "%" : "–"}</td>
        <td class="trd" title="${rg ? `จาก ${rg.days} วันที่มีการตรวจ` : "มีการตรวจน้อยกว่า 4 วัน"}">${rg ? arrow(rg.week) : "–"}</td></tr>`;
    }).join("");
    return sh + okNote + `<div class="hm-wrap"><table class="hm hot">${head}<tbody>${body}</tbody></table></div>` +
      (lst.length > 10 ? `<button type="button" class="hot-more" data-z="${sb.id}">${all ? "แสดงเฉพาะ Top 10" : `ดูทั้งหมด (${lst.length} รายการ)`}</button>` : "");
    }).join("") + (byProc ? "" : hotExtras(g.id, X.filter(x => plantOf(x.z).p === g.name))) + `</div>`;
  });
  if(byProc && X.length) blocks.push(`<div class="hot-grp" style="--ac:#b45309"><div class="hot-zh"><span class="zi">＋</span><b>ปัญหาเพิ่มเติม</b></div>${hotExtras("x:all", X, true)}</div>`);
  $("#hmHot").innerHTML = chart + (blocks.join("") || `<div class="hot-none">ไม่มีข้อมูล</div>`);
  $("#hmHot").querySelectorAll(".hm-wrap").forEach(w => w.scrollLeft = w.scrollWidth);  // เห็นวันล่าสุดก่อน
}
function drawPdStat(){
  const p = (HM && HM.pdstat) || null, el = $("#pdStat"); if(!el) return;
  el.innerHTML = ""; return;  // ไม่แสดงกล่องสรุป ปัญหาที่พบ / ปิดเคสแล้ว / ยังไม่ปิดเคส ในหน้า Dashboard (ดูสถานะเคสที่แท็บ PD แทน)
  if(!p || !p.ng){ el.innerHTML = ""; return; }
  el.innerHTML = `<div><b>${p.ng}</b><span>ปัญหาที่พบในช่วงนี้</span></div><div class="ok"><b>${p.replied}</b><span>ปิดเคสแล้ว</span></div>`
    + `<div class="w"><b>${p.ng - p.replied}</b><span>ยังไม่ปิดเคส</span></div>`
    + `<button type="button" class="btn sm" data-ckgo="present">ดูรายละเอียดทีละ case ›</button>`;
}
document.addEventListener("click", e => { const b = e.target.closest("[data-ckgo]"); if(b){ ckGo(b.dataset.ckgo); } });
function hxChips(x){ const d = x.pdr || {}, c = [];
  if(x.notify_to) c.push(`<span>ผู้รับแจ้ง ${esc(x.notify_to)}</span>`); if(x.supervisor) c.push(`<span>Sup. ${esc(x.supervisor)}</span>`);
  if(caseLbl(x)) c.push(`<span>เคส ${esc(caseLbl(x))}</span>`);
  if(x.noti_no) c.push(`<span>Noti ${esc(x.noti_no)}</span>`);
  c.push(pdrEmpty(d) ? `<span class="w">ยังไม่ปิดเคส</span>` : `<span class="ok">ปิดเคสแล้ว</span>`);
  return `<div class="hx-c">${c.join("")}</div>`; }
function hotExtras(gid, L, noHead){
  if(!L.length) return "";
  const key = "x:" + gid, all = hotAll.has(key), shown = all ? L : L.slice(0, 8);
  const d = r => { const t = new Date(r + "T00:00:00"); return `${t.getDate()}/${t.getMonth() + 1}`; };
  return `<div class="hot-ex">${`<div class="hx-h"><b>${noHead ? "" : "＋ ปัญหาเพิ่มเติม"}</b><span><em>พบปัญหา ${L.length} เรื่อง</em></span></div>`}
    ${shown.map(x => `<button type="button" class="hx-r" data-hxa="${esc(x.area_id)}" data-hxr="${esc(x.round)}"><span class="d">${d(x.round)}</span>
      <span class="t"><b>${esc(x.topic || "(ไม่ระบุหัวข้อ)")}</b><small>${esc([x.z.name, x.inspector].filter(Boolean).join(" · "))}${x.note ? ` · ${esc(x.note.replace(/\s+/g, " ").slice(0, 90))}` : ""}</small>${hxChips(x)}</span>
      <span class="pill ${stCls(x.status)}">${esc(x.status)}</span></button>`).join("")}
    ${L.length > 8 ? `<button type="button" class="hot-more" data-z="${esc(key)}">${all ? "แสดงน้อยลง" : `ดูทั้งหมด (${L.length} เรื่อง)`}</button>` : ""}</div>`;
}
$("#hmHot").addEventListener("click", e => { const b = e.target.closest("[data-hxa]"); if(b){ e.stopPropagation(); openSheet(b.dataset.hxa, b.dataset.hxr); } }, true);
$("#hmHot").addEventListener("toggle", e => {
  const d = e.target; if(!d.classList || !d.classList.contains("hot-pick")) return;
  if(d.open) hotPickOpen = d.dataset.g; else if(hotPickOpen === d.dataset.g) hotPickOpen = "";
}, true);
$("#hmHot").addEventListener("change", e => {
  const cb = e.target; if(cb.type !== "checkbox") return;
  const gid = cb.closest(".hot-pick").dataset.g, m = hotSel[gid];
  if(cb.checked){ const sl = freeSlot(m); if(sl >= 0) m.set(cb.value, sl); } else m.delete(cb.value);
  renderHot();
});
$("#hmHot").addEventListener("click", e => {
  const th = e.target.closest(".stat-t th[data-sort]");
  if(th){ const k = th.dataset.sort; hotStatSort = hotStatSort.k === k ? {k, d: -hotStatSort.d} : {k, d: k === "name" ? 1 : -1}; renderHot(); return; }
  const b = e.target.closest(".hot-pick-acts button"); if(!b) return;
  const det = b.closest(".hot-pick"), gid = det.dataset.g;
  const ids = [...det.querySelectorAll("input[type=checkbox]")].map(c => c.value);
  if(b.dataset.act === "none") hotSel[gid] = new Map();
  else if(b.dataset.act === "top5") hotSel[gid] = new Map(hotTop5.map((id, i) => [id, i]));
  else if(b.dataset.act === "trend"){  // รายการที่แนวโน้มสูงขึ้นมากที่สุด 5 อันดับ
    const ups = [...det.querySelectorAll(".hot-pick-list tbody tr")].map(tr => ({id: tr.querySelector("input").value,
      d: parseFloat(tr.dataset.up) || 0})).filter(x => x.d > 0).sort((a, b) => b.d - a.d);
    hotSel[gid] = new Map(ups.slice(0, 5).map((x, i) => [x.id, i]));
  }
  renderHot();
});
$("#hmHot").addEventListener("pointermove", e => {
  const box = e.target.closest(".hot-chart"); if(!box) return;
  const c = hotCharts[+box.dataset.c], svg = box.querySelector("svg"), r = svg.getBoundingClientRect();
  const W = +box.dataset.w, L = +box.dataset.l, Rr = +box.dataset.r, K = c.R.length;
  const sx = (e.clientX - r.left) * W / r.width;
  if(sx < L - 10 || sx > W - Rr + 10){ box.querySelector(".hot-tip").style.display = "none"; box.querySelector(".xh").style.visibility = "hidden"; return; }
  const i = K <= 1 ? 0 : Math.max(0, Math.min(K - 1, Math.round((sx - L) / ((W - L - Rr) / (K - 1)))));
  const px = L + (K <= 1 ? (W - L - Rr) / 2 : i * (W - L - Rr) / (K - 1));
  const xh = box.querySelector(".xh"); xh.setAttribute("x1", px); xh.setAttribute("x2", px); xh.style.visibility = "visible";
  const tip = box.querySelector(".hot-tip");
  tip.innerHTML = `<b>${thDate(c.R[i])}</b>` + c.series.map(sr => `<div><i style="background:${sr.color}"></i>${esc(sr.name.length > 28 ? sr.name.slice(0, 27) + "…" : sr.name)}: ${sr.v[i]} ครั้ง</div>`).join("");
  tip.style.display = "block";
  const bx = box.getBoundingClientRect(), left = px * r.width / W + (r.left - bx.left);
  tip.style.left = Math.min(Math.max(4, left + 12), bx.width - tip.offsetWidth - 4) + "px";
  tip.style.top = "36px";
});
$("#hmHot").addEventListener("pointerleave", e => {
  const box = e.target.classList && e.target.classList.contains("hot-chart") ? e.target : null; if(!box) return;
  box.querySelector(".hot-tip").style.display = "none"; box.querySelector(".xh").style.visibility = "hidden";
}, true);
let hotRz; addEventListener("resize", () => { clearTimeout(hotRz); hotRz = setTimeout(() => { if(HM && $("#dashBox").open) renderHot(); }, 250); });
$("#hotMode").addEventListener("click", e => { const b = e.target.closest("button"); if(!b || !HM) return;
  hotMode = b.dataset.m; store.set("pc_hotmode", hotMode); renderHot(); });
$("#hmHot").addEventListener("click", e => {
  const mb = e.target.closest(".hot-more");
  if(mb){ const z = mb.dataset.z; hotAll.has(z) ? hotAll.delete(z) : hotAll.add(z); renderHot(); return; }
  const td = e.target.closest("td.cell"); if(td) openSheet(td.dataset.a, td.dataset.r);
});
// เปิด/ปิด Dashboard (จำไว้ในเครื่อง) — โหลด heat map เฉพาะตอนเปิด
if(store.get("pc_dash", "") === "1") $("#dashBox").open = true;
$("#dashBox").addEventListener("toggle", () => { store.set("pc_dash", $("#dashBox").open ? "1" : "0"); if($("#dashBox").open) loadHeatmap(); });
let hmCustom = null;  // {start, end} เมื่อเลือกช่วงวันที่เอง
async function loadHeatmap(){
  if(!$("#dashBox").open || !CFG) return;
  // ปุ่ม 7/14/30: ดึงเผื่อไว้ แล้วตัดวันอาทิตย์ออกให้เหลือ hmDays วันทำงาน / เลือกช่วงเอง: ทุกวัน (ยกเว้นวันอาทิตย์) ในช่วงนั้น
  // ดึงช่วงที่เลือก (ปุ่ม 7/14/30: ดึงเผื่อแล้วตัดวันอาทิตย์ให้เหลือจำนวนวันทำงานที่ต้องการ)
  const end = hmCustom ? hmCustom.end : CFG.current_round;
  const span = hmCustom ? Math.round((new Date(hmCustom.end) - new Date(hmCustom.start)) / 864e5) + 1 : Math.ceil(hmDays * 7 / 6) + 2;
  // ดึงย้อนไปอีกเท่าตัว เพื่อใช้เป็น "ช่วงก่อนหน้า" ในกราฟแท่งเปรียบเทียบ (API ดึงได้สูงสุด 200 วัน)
  const from = shiftDay(end, -(Math.min(2 * span, 200) - 1));
  $("#hmCust").value = hmCust;
  $("#hmCustNote").textContent = hmCust === "none" ? "แสดงเฉพาะหัวข้อที่ไม่มีลูกค้า" : hmCust === "any" ? "แสดงเฉพาะหัวข้อที่มีลูกค้า (Weruva, Smucker, MARS) · ไม่รวมหัวข้อที่ไม่มีลูกค้า" : hmCust ? `แสดงเฉพาะหัวข้อของ ${hmCust} (รวมหัวข้อที่ใช้ร่วมกับลูกค้าอื่น)` : "";
  $("#dashBox").classList.toggle("cust-on", !!hmCust);
  let hm; try{ hm = await api(`/api/heatmap?start=${from}&end=${end}${custQ()}`); }catch(err){ toast(err.message, true); return; }
  const hs = from + end + custQ() + hmDays + JSON.stringify(typeof cmpCustom === "undefined" ? null : cmpCustom) + JSON.stringify(hm);
  if(hs === loadHeatmap.sig) return;  // ข้อมูลเดิม → ไม่วาดใหม่ (และไม่ล้างหัวข้อที่เลือกไว้)
  loadHeatmap.sig = hs; HM = hm; drawPdStat();
  for(const k in hotSel) delete hotSel[k];  // เปลี่ยนช่วงวัน → กลับไปเริ่มที่ 5 อันดับแรกของช่วงใหม่
  {
    const work = HM.rounds.map((r, i) => [r, i]).filter(([r]) => new Date(r + "T00:00:00").getDay() !== 0);
    const cur = hmCustom ? work.filter(([r]) => r >= hmCustom.start && r <= hmCustom.end) : work.slice(-hmDays);
    const before = cur.length ? work.filter(([r]) => r < cur[0][0]) : [];
    const prev = before.slice(-cur.length).map(([, i]) => i);
    HM.prev = prev.length ? {from: HM.rounds[prev[0]], to: HM.rounds[prev[prev.length - 1]], k: prev.length} : null;
    const sumAt = (a, idx) => idx.reduce((x, i) => x + ((a || [])[i] || 0), 0);
    HM.zones.forEach(z => z.items.forEach(it => { it.pcnt = sumAt(it.counts, prev); it.png = sumAt(it.ngs, prev); }));
    const keep = cur.map(([, i]) => i);
    const pick = a => a ? keep.map(i => a[i]) : a;
    HM.rounds = pick(HM.rounds);
    HM.zones.forEach(z => { z.done = pick(z.done); z.totals = pick(z.totals);
      z.items.forEach(it => { it.codes = pick(it.codes); it.counts = pick(it.counts); it.ngs = pick(it.ngs || []); if(it.qty) it.qty = pick(it.qty); }); });
  }
  [...$("#hmRange").children].forEach(b => b.classList.toggle("on", !hmCustom && +b.dataset.d === hmDays));
  $(".dash-range").classList.toggle("on", !!hmCustom);
  $("#hmStart").max = $("#hmEnd").max = HM.current;
  if(HM.rounds.length){ $("#hmStart").value = HM.rounds[0]; $("#hmEnd").value = HM.rounds[HM.rounds.length - 1]; }
  if(cmpCustom) await applyCmp();  // เลือกช่วงเทียบเองไว้ → ใช้ช่วงนั้นต่อ
  const R = HM.rounds;
  const head = `<thead><tr><th class="rh"></th>${R.map(r => { const d = new Date(r+"T00:00:00");
    return `<th class="${r===HM.current?"today":""}">${TH_DOW[d.getDay()]}<br>${d.getDate()}/${d.getMonth()+1}</th>`; }).join("")}</tr></thead>`;
  renderHot();
  // 1) พื้นที่ × วัน
  // หัวข้อกลุ่ม: Process Control / GMP (ขึ้นเมื่อพื้นที่แรกของกลุ่มนั้น)
  const multiDeck = new Set(HM.zones.map(deckOf)).size > 1;
  const grpName = (z, k) => !multiDeck ? "" : (k===0 || deckOf(HM.zones[k-1]) !== deckOf(z)) ? deckName(deckOf(z)) : "";
  const grpRow = (z, k) => { const n = grpName(z, k); return n ? `<tr class="grp"><th class="rh">${n}</th><td colspan="${R.length}"></td></tr>` : ""; };
  HM.zones.sort((a, b) => (deckIdx(a) - deckIdx(b)) || (plantRank(a) - plantRank(b)));
  const nPilot = z => z.items.filter(it => it.pilot).length;   // หัวข้อ ★ ใหม่ (แสดง แต่ไม่นับใน %)
  $("#hmZones").innerHTML = head + "<tbody>" + HM.zones.map((z, k) => `${grpRow(z, k)}<tr><th class="rh">${esc(z.name)}<small>${z.total} รายการ${nPilot(z) ? ` · ★ ${nPilot(z)}` : ""}</small></th>${
    z.done.map((d,i) => { const tot = z.totals ? z.totals[i] : z.total;
      if(!tot) return `<td class="z" style="background:#f8fafc;color:#94a3b8" title="${esc(z.name)} · ${thDate(R[i])}\n${nPilot(z) ? `มีแต่หัวข้อใหม่ ★ ${nPilot(z)} รายการ (ยังไม่นับใน %)` : "ยังไม่มีพื้นที่/รายการนี้ในวันนั้น"}">–</td>`;
      const p = d/tot; const [bg,fg] = pctColor(p);
      return `<td class="z" style="background:${bg};color:${fg}" title="${esc(z.name)} · ${thDate(R[i])}\nตรวจแล้ว ${d}/${tot} (${Math.round(p*100)}%)">${Math.round(p*100)}</td>`; }).join("")}</tr>`).join("") + "</tbody>";
  // 2) รายการ (แยกตามพื้นที่ พับ/ขยายได้) — แสดงเฉพาะวันนี้
  const K = 1, R3 = R.slice(-K);  // แสดงเฉพาะวันนี้
  const head3 = `<thead><tr><th class="rh"></th>${R3.map(r => { const d = new Date(r+"T00:00:00");
    return `<th class="${r===HM.current?"today":""}">${TH_DOW[d.getDay()]}<br>${d.getDate()}/${d.getMonth()+1}</th>`; }).join("")}</tr></thead>`;
  const openSet = new Set(JSON.parse(store.get("pc_hmopen","[]")));
  // ใช้เฉพาะพื้นที่ที่มีรายการแสดง (พื้นที่เก่าที่ถูกซ่อนไม่มีรายการ) แล้วค่อยใส่หัวข้อกลุ่ม
  const ZI = HM.zones.filter(z => z.items.length);
  const lastR = R[R.length - 1] || HM.current, dayLbl = lastR === HM.current ? "วันนี้" : thDate(lastR);
  $("#hmItemsTitle").textContent = lastR === HM.current ? "สถานะรายการวันนี้" : `สถานะรายการวันที่ ${thDate(lastR)}`;
  $("#hmItems").innerHTML = ZI.map((z, k) => {
    const gn = (k===0 || deckOf(ZI[k-1]) !== deckOf(z)) ? deckName(deckOf(z)) : "";
    const gh = gn ? `<div class="grp-h">${gn}</div>` : "";
    const today = z.done[z.done.length-1];
    const rows = z.items.filter(it => !it.extra || it.codes.slice(-K).some(c=>c)).map(it => {
      const tds = it.codes.slice(-K).map((c,j) => {
        const i = R.length - K + j, cur = R[i] === HM.current;
        const cls = c===2 ? "c2" : c===1 ? "c1" : c===3 ? "c3" : c===4 ? "c4" : it.extra ? "none" : "miss";   // ไม่ส่ง = แดงอ่อน (หัวข้อเพิ่มเติมไม่บังคับ = ว่าง)
        const st = c===2 ? "พบปัญหา" : c===1 ? "ตรวจแล้ว" : c===3 ? NO_ACT + " (ไม่นับใน %)" : c===4 ? PENDING + " (ปัญหาเดิมยังไม่ได้แก้)" : (cur ? "ยังไม่ส่ง (รอบนี้ยังไม่ปิด)" : "ไม่ได้ส่ง");
        return `<td class="cell ${cls}" data-a="${it.id}" data-r="${R[i]}" title="${esc(it.no)} ${esc(it.name)}\n${thDate(R[i])} · ${st}${it.counts[i]>1?` · ส่ง ${it.counts[i]} ครั้ง`:""}">${c===2?"!":c===1?"✓":c===3?"–":c===4?"⏳":""}</td>`;
      }).join("");
      return `<tr><th class="rh ${it.extra?"extra":""}" title="${esc(it.name)}"><div class="rn">${it.extra?"＋ เพิ่มเติม":`${esc(it.no)} ${esc(it.name)}${pilotTag(it)}`}</div></th>${tds}</tr>`;
    }).join("");
    return gh + `<details class="hmz" data-z="${z.id}" ${openSet.has(z.id)?"open":""}><summary><b>${esc(z.name)}</b><span>${dayLbl} ${today}/${z.total}${nPilot(z) ? ` · ★ ${nPilot(z)}` : ""}</span></summary>
      <div class="hm-wrap"><table class="hm hm3">${head3}<tbody>${rows}</tbody></table></div></details>`;
  }).join("");
  // เลื่อนตารางไปวันล่าสุด (ขวาสุด) ให้เห็นก่อน
  document.querySelectorAll(".dash .hm-wrap").forEach(w => w.scrollLeft = w.scrollWidth);
}
$("#hmCust").addEventListener("change", e => { hmCust = e.target.value; store.set("pc_hmcust", hmCust); loadHeatmap(); });
$("#hmRange").addEventListener("click", e => { const b=e.target.closest("button"); if(!b) return; hmCustom = null; hmDays=+b.dataset.d; store.set("pc_hmdays", hmDays); loadHeatmap(); });
$("#hmApply").onclick = () => {
  let a = $("#hmStart").value, b = $("#hmEnd").value;
  if(!a || !b) return toast("เลือกวันที่เริ่มและวันที่สิ้นสุดก่อน", true);
  if(a > b) [a, b] = [b, a];
  if((new Date(b) - new Date(a)) / 864e5 > 92) return toast("เลือกช่วงได้ไม่เกิน 93 วัน", true);
  hmCustom = {start: a, end: b}; loadHeatmap();
};
$("#hmItems").addEventListener("click", e => { const td=e.target.closest("td.cell"); if(td) openSheet(td.dataset.a, td.dataset.r); });
$("#hmItems").addEventListener("toggle", e => {
  const w = e.target.querySelector && e.target.querySelector(".hm-wrap"); if(w) w.scrollLeft = w.scrollWidth;
  const open = [...$("#hmItems").querySelectorAll("details.hmz[open]")].map(d=>d.dataset.z);
  store.set("pc_hmopen", JSON.stringify(open));
}, true);

