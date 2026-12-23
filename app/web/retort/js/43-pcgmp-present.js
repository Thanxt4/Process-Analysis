/* ---------- Present สไลด์ (ผลตรวจ PC / GMP): เลือกวัน → เปิดทีละเรื่องเต็มจอ · รูปใหญ่สูงสุด 9 รูป + รายละเอียดด้านขวา ----------
   ลำดับ: GMP ก่อน แล้ว Process Control · ในแต่ละหมวดเรียงตามกระบวนการ → พื้นที่ → ลำดับหัวข้อ · หัวข้อเพิ่มเติมไว้ท้ายหมวด */
const PCS_PROC = ["จุดเตรียม", "ห้องเย็น1", "บรรจุ", "Seam & Seal", "เรียงสินค้าเข้าฆ่าเชื้อ", "Retort", "Store", "อิ้ง", "ห้องเคมี", "Rawmat", "Warehouse", "ห้องเย็น", "Retort&Store", "ห้องอิ้ง"];
function pcsBase() {
  if (!PCV.data) return [];
  const q = PCV.q.toLowerCase();
  return PCV.data.items.filter(x => pcvNG(x) && (PCV.deck === "all" || x.deck === PCV.deck)
    && (!q || [x.no, x.name, x.zone, x.topic, x.note, x.cause, x.action, x.inspector, x.notify_to, x.supervisor].join(" ").toLowerCase().includes(q)));
}
function pcsList() {
  const sel = PCV.ssel, pr = p => { const i = PCS_PROC.indexOf(p || ""); return p ? (i < 0 ? 50 : i) : 99; }, num = n => parseFloat(n) || 0;
  return pcsBase().filter(x => !sel || sel.has(x.round)).sort((a, b) => (a.deck === "gmp" ? 0 : 1) - (b.deck === "gmp" ? 0 : 1)
    || (!!a.extra - !!b.extra) || pr(a.proc) - pr(b.proc) || String(a.zone).localeCompare(String(b.zone), "th", { numeric: true })
    || num(a.no) - num(b.no) || (a.round + a.at).localeCompare(b.round + b.at));
}
const pcsGrpOn = () => PCV.sgrp != null ? PCV.sgrp : (PCV.sgrp = lsGet("rt_pcsgrp", true) !== false);
/* รวมหัวข้อเดียวกัน (พื้นที่ + หัวข้อ Checklist · หัวข้อเพิ่มเติมแยกตามเรื่อง) เป็นสไลด์เดียว · ในสไลด์เรียงครั้งที่พบตามเวลา */
function pcsGroups(L) {
  if (!pcsGrpOn()) return L.map(x => ({ items: [x] }));
  const m = new Map(); L.forEach(x => { const k = [x.deck, x.zone, x.area_id || x.no + x.name, x.extra ? x.topic || "" : ""].join("|"); if (!m.has(k)) m.set(k, { items: [] }); m.get(k).items.push(x); });
  const G = [...m.values()]; G.forEach(g => g.items.sort((a, b) => (a.round + a.at).localeCompare(b.round + b.at))); return G;
}
const pcsPdHas = x => { const d = x.pdr || {}; return ["containment", "rca", "corrective", "preventive", "noti_no", "due"].some(k => d[k]) || (d.extra || []).length > 0; };
function pcvSlidePick(box) {
  if (!PCV.data) { box.innerHTML = `<p class="sub" style="padding:16px">กำลังโหลด…</p>`; return; }
  const all = pcsBase(), days = {}; all.forEach(x => { days[x.round] = (days[x.round] || 0) + 1; });
  const D = Object.keys(days).sort().reverse();
  if (!PCV.ssel || PCV.sselKey !== D.join()) { PCV.ssel = new Set(D); PCV.sselKey = D.join(); }
  const L = pcsList(), G = pcsGroups(L), rep = G.filter(g => g.items.length > 1).length, pdOk = L.filter(x => Object.keys(x.pdr || {}).some(k => !["by", "at", "extra"].includes(k) && x.pdr[k])).length;
  $("#pcvSum").innerHTML = `<span>พบปัญหา <b>${all.length}</b> เรื่อง</span><span>GMP <b>${all.filter(x => x.deck === "gmp").length}</b></span><span>Process Control <b>${all.filter(x => x.deck !== "gmp").length}</b></span><span class="ok">PD ตอบกลับแล้ว <b>${pdOk}</b></span><span class="bad">ยังไม่ตอบกลับ <b>${L.length - pdOk}</b></span>`;
  if (!D.length) { box.innerHTML = `<div class="empty" style="padding:28px"><h3>ไม่มีเรื่องที่พบปัญหาในช่วงนี้ ✓</h3><p class="sub">เลือกช่วงวันที่ให้กว้างขึ้นด้านบน</p></div>`; return; }
  box.innerHTML = `<div class="pcs-h"><b>เลือกวันที่จะ Present</b><span class="sub">แตะวันเพื่อเลือก/ไม่เลือก</span><span class="sp"></span><button class="ghost sm" data-ssall>เลือกทั้งหมด</button><button class="ghost sm" data-ssnone>ไม่เลือก</button></div>
    <div class="pcs-days">${D.map(r => `<button class="pcs-day ${PCV.ssel.has(r) ? "on" : ""}" data-sday="${r}"><b>${dmy(r)}</b><span>${days[r]} เรื่อง</span></button>`).join("")}</div>
    <button type="button" class="pcs-grp ${pcsGrpOn() ? "on" : ""}" data-sgrp aria-pressed="${pcsGrpOn()}"><i class="sw"></i><span><b>รวมหัวข้อเดียวกันเป็นสไลด์เดียว</b><small>หัวข้อที่พบซ้ำหลายวันจะอยู่สไลด์เดียว มีปุ่มวันที่ให้กดดูแต่ละครั้ง${rep ? ` · ตอนนี้มี ${rep} หัวข้อที่พบซ้ำ` : ""}</small></span></button>
    <button class="pri pcs-go" data-sgo ${L.length ? "" : "disabled"}>▶ เริ่ม Present (${pcsGrpOn() && G.length !== L.length ? `${G.length} สไลด์ · ${L.length} เรื่อง` : `${L.length} เรื่อง`})</button>
    <p class="sub" style="margin:8px 0 0">ระหว่าง Present ใช้ปุ่ม ‹ › หรือลูกศร ← → / ปัดซ้าย-ขวา เพื่อเปลี่ยนสไลด์ · ลูกศร ↑ ↓ หรือกดปุ่มวันที่ เพื่อดูครั้งอื่นของหัวข้อเดียวกัน · กด F เพื่อเต็มจอ · Esc เพื่อปิด · ลำดับ GMP ก่อน แล้ว Process Control</p>`;
}
function pcsOpen(i) {
  PCV.sl = pcsGroups(pcsList()); if (!PCV.sl.length) return toast("ไม่มีเรื่องให้ Present");
  PCV.ov = pcsOvData(); PCV.lo = PCV.ov ? -2 : -1;  // -2 = หน้าปก, -1 = สรุปรายพื้นที่ (ถ้ามีข้อมูลภาพรวม) · 0.. = สไลด์ปัญหา
  PCV.si = i == null ? PCV.lo : Math.max(0, Math.min(i, PCV.sl.length - 1)); if (PCV.si >= 0) PCV.so = PCV.sl[PCV.si].items.length - 1;
  if (!(history.state && history.state.pcs)) history.pushState({ pcs: 1 }, "");  // ปุ่ม/ท่าปัด "ย้อนกลับ" ของเบราว์เซอร์ = ปิด Present (ไม่หลุดออกจากหน้า)
  let f = $("#pcsFull"); if (!f) { f = document.createElement("div"); f.id = "pcsFull"; document.body.appendChild(f); pcsBind(f); }
  f.classList.add("on"); document.body.style.overflow = "hidden"; pcsDraw();
}
function pcsClose(fromPop) { if (!fromPop && history.state && history.state.pcs) { history.back(); return; } const f = $("#pcsFull"); if (f) f.classList.remove("on"); document.body.style.overflow = ""; if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); }
function pcsDraw() {
  if (PCV.si < 0) return pcsPageDraw();
  const f = $("#pcsFull"), g = PCV.sl[PCV.si]; if (!f || !g) return; const N = g.items.length; PCV.so = Math.max(0, Math.min(PCV.so == null ? N - 1 : PCV.so, N - 1)); const x = g.items[PCV.so];
  const days = new Set(g.items.map(y => y.round)).size;
  const occ = N > 1 ? `<div class="pcs-occ"><div class="pcs-occ-h"><b>พบซ้ำ ${N} ครั้ง${days !== N ? ` ใน ${days} วัน` : ""}</b><span>ดูครั้งที่ ${PCV.so + 1} / ${N} · ↑ ↓</span></div><div class="pcs-occ-l">${g.items.map((y, k) => `<button class="${k === PCV.so ? "on" : ""}" data-so="${k}" title="${pcsPdHas(y) ? "PD ตอบกลับแล้ว" : "PD ยังไม่ตอบกลับ"}"><i class="${pcsPdHas(y) ? "ok" : "ng"}"></i>${dmy(y.round).slice(0, 5)}<small>${esc(y.shift || "")} ${esc((y.at || "").slice(11, 16))}</small></button>`).join("")}</div></div>` : "";
  const media = x.media || [], big = media.slice(0, 9), rest = media.slice(9), n = big.length, cols = n <= 1 ? 1 : n <= 4 ? 2 : 3;
  const d = x.pdr || {}, P = [["containment", "Containment Action"], ["rca", "Root Cause Analysis"], ["corrective", "Corrective Action"], ["preventive", "Preventive Action"], ["noti_no", "Noti No"], ["due", "Due date"]];
  const pdHas = P.some(([k]) => d[k]) || (d.extra || []).length;
  const kv = (l, v, cls) => `<div class="pcs-kv ${cls || ""}"><span>${l}</span><b>${v || "–"}</b></div>`;
  const ttl = x.topic ? `${x.no ? x.no + ". " : ""}${x.name} – ${x.topic}` : `${x.no ? x.no + ". " : ""}${x.name}`;
  const ph = (m, k, cls) => `<button class="pcs-ph ${cls || ""}" data-sz="${k}"><img src="${esc(cls ? m.thumb || m.poster || m.url : (m.kind === "video" ? m.poster || m.thumb : m.url || m.thumb))}" alt="" loading="lazy">${cls ? "" : `<i>${k + 1}</i>`}${m.kind === "video" ? `<em>▶</em>` : ""}</button>`;
  f.innerHTML = `<div class="pcs-top"><span class="pcs-n">${PCV.si + 1} / ${PCV.sl.length}</span>${N > 1 ? `<span class="pcs-rep">ซ้ำ ${N} ครั้ง</span>` : ""}<span class="pcs-tag ${x.deck === "gmp" ? "gmp" : ""}">${x.deck === "gmp" ? "GMP" : "Process Control"}${x.proc ? " · " + esc(x.proc) : ""}</span>
      <b class="pcs-t">${esc(ttl)}</b><button class="pcs-b" data-sfs title="เต็มจอ (F)">⛶</button><button class="pcs-b x" data-sx title="ปิด (Esc)">✕</button></div>
    <div class="pcs-body"><div class="pcs-left">${n ? `<div class="pcs-grid c${cols}">${big.map((m, k) => ph(m, k)).join("")}</div>${rest.length ? `<div class="pcs-strip">${rest.map((m, k) => ph(m, k + 9, "sm")).join("")}</div>` : ""}<p class="pcs-cap">${media.length} รูป · แตะรูปเพื่อขยายเต็มจอ</p>` : `<div class="pcs-noimg">ไม่มีรูปภาพ</div>`}</div>
      <div class="pcs-right"><div class="pcs-ckh"><span>หัวข้อ Checklist</span><b>${esc(`${x.no ? x.no + ". " : ""}${x.name}`)}</b>${x.topic ? `<em>เรื่อง: ${esc(x.topic)}</em>` : ""}</div>${occ}<div class="pcs-kvs">${kv("วันที่ / เวลาที่ QC ส่งผลตรวจ", `${dmy(x.round)} ${esc((x.at || "").slice(11, 16))} น.`)}${kv("กะ", esc(x.shift))}${kv("Plant", esc(x.plant))}${kv("พื้นที่", esc(x.zone))}
        ${kv("ประเภท", x.deck === "gmp" ? "GMP" : "Process Control")}${kv("กระบวนการ", esc(x.proc))}
        ${kv("ผลการตรวจ", `<span class="pcv-st ng">${esc(x.status || "พบปัญหา")}</span>`)}${kv("ผู้ตรวจ", esc(x.inspector))}${kv("ผู้รับแจ้ง", esc(x.notify_to))}${kv("PD Supervisor", esc(x.supervisor))}</div>
        ${x.note ? `<div class="pcs-box"><h4>รายละเอียดที่พบ</h4><p>${esc(x.note)}</p></div>` : ""}
        ${x.cause || x.action || x.remark ? `<div class="pcs-box qc"><h4>QC</h4>${x.cause ? `<p><i>สาเหตุ:</i> ${esc(x.cause)}</p>` : ""}${x.action ? `<p><i>การแก้ไข:</i> ${esc(x.action)}</p>` : ""}${x.remark ? `<p><i>หมายเหตุ:</i> ${esc(x.remark)}</p>` : ""}</div>` : ""}
        <div class="pcs-box pd"><h4>การตอบกลับของ PD <small>${pdHas ? "ตอบแล้ว" : "ยังไม่ตอบกลับ"}</small></h4>${pdHas ? P.map(([k, l]) => d[k] ? `<p><i>${l}:</i> ${esc(d[k])}</p>` : "").join("") + (d.extra || []).map(e => `<p><i>${esc(e.k)}:</i> ${esc(e.v)}</p>`).join("") + (d.by ? `<small>ตอบโดย ${esc(d.by)}</small>` : "") : `<p class="mut">ยังไม่มีการตอบกลับ</p>`}</div></div></div>
    <button class="pcs-nav prev" data-sp ${PCV.si > PCV.lo ? "" : "disabled"}>‹</button><button class="pcs-nav next" data-sn ${PCV.si < PCV.sl.length - 1 ? "" : "disabled"}>›</button>
    ${pcsDots()}<div class="pcs-zoom" hidden></div>`;
}
function pcsZoom(k) {
  const x = PCV.sl[PCV.si].items[PCV.so], m = (x.media || [])[k], z = $("#pcsFull .pcs-zoom"); if (!m || !z) return; PCV.zk = k;
  z.innerHTML = `${m.kind === "video" ? `<video src="${esc(m.url)}" controls autoplay playsinline></video>` : `<img src="${esc(m.url || m.thumb)}" alt="">`}<button class="pcs-b x" data-zx>✕</button><span>${k + 1} / ${x.media.length}</span>
    <button class="pcs-nav prev" data-zp ${k ? "" : "disabled"}>‹</button><button class="pcs-nav next" data-zn ${k < x.media.length - 1 ? "" : "disabled"}>›</button>`;
  z.hidden = false;
}
function pcsGo(dlt) { const j = PCV.si + dlt; if (j < PCV.lo || j >= PCV.sl.length) return; PCV.si = j; if (j >= 0) PCV.so = PCV.sl[j].items.length - 1; pcsDraw(); }
function pcsOcc(k) { const g = PCV.sl[PCV.si]; if (!g || k < 0 || k >= g.items.length || k === PCV.so) return; PCV.so = k; pcsDraw(); }
function pcsBind(f) {
  f.addEventListener("click", e => {
    const z = $("#pcsFull .pcs-zoom");
    if (e.target.closest("[data-zx]") || e.target === z) { z.hidden = true; z.innerHTML = ""; return; }
    if (e.target.closest("[data-zp]")) return pcsZoom(PCV.zk - 1); if (e.target.closest("[data-zn]")) return pcsZoom(PCV.zk + 1);
    const ph = e.target.closest("[data-sz]"); if (ph) return pcsZoom(+ph.dataset.sz);
    if (e.target.closest("[data-sx]")) return pcsClose();
    if (e.target.closest("[data-sfs]")) { if (document.fullscreenElement) document.exitFullscreen(); else f.requestFullscreen && f.requestFullscreen().catch(() => {}); return; }
    const so = e.target.closest("[data-so]"); if (so) return pcsOcc(+so.dataset.so);
    const og = e.target.closest("[data-povgo]"); if (og) { const t = f.querySelector("#pcsov-" + og.dataset.povgo), pg = f.querySelector(".pcs-page"); if (t && pg) pg.scrollTo({ top: t.offsetTop - 64, behavior: "smooth" }); return; }
    if (e.target.closest("[data-sp]")) return pcsGo(-1); if (e.target.closest("[data-sn]")) return pcsGo(1);
  });
  let tx = null; f.addEventListener("touchstart", e => { tx = e.target.closest(".hwrap,.pov-nav") ? null : e.touches[0].clientX; }, { passive: true });  // เลื่อนตารางสรุปซ้าย-ขวา ไม่ใช่เปลี่ยนสไลด์
  f.addEventListener("touchend", e => { if (tx == null) return; const dx = e.changedTouches[0].clientX - tx; tx = null; const z = $("#pcsFull .pcs-zoom");
    if (Math.abs(dx) > 60) { if (z && !z.hidden) pcsZoom(PCV.zk + (dx < 0 ? 1 : -1)); else pcsGo(dx < 0 ? 1 : -1); } }, { passive: true });
  window.addEventListener("popstate", () => { if (f.classList.contains("on")) pcsClose(true); });
  document.addEventListener("keydown", e => {
    if (!f.classList.contains("on") || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; const z = $("#pcsFull .pcs-zoom"), zo = z && !z.hidden;
    if (e.key === "ArrowRight" || e.key === "PageDown" || e.key === " ") { e.preventDefault(); zo ? pcsZoom(PCV.zk + 1) : pcsGo(1); }
    else if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); zo ? pcsZoom(PCV.zk - 1) : pcsGo(-1); }
    else if (!zo && PCV.si >= 0 && (e.key === "ArrowUp" || e.key === "ArrowDown")) { e.preventDefault(); pcsOcc(PCV.so + (e.key === "ArrowDown" ? 1 : -1)); }
    else if (e.key === "Escape") { if (zo) { z.hidden = true; z.innerHTML = ""; } else if (!document.fullscreenElement) pcsClose(); }
    else if (e.key === "f" || e.key === "F") { if (document.fullscreenElement) document.exitFullscreen(); else f.requestFullscreen && f.requestFullscreen().catch(() => {}); }
  });
}

/* ---------- หน้าปก + สรุปรายพื้นที่ (เหมือน Present ของหน้า Process Control & GMP) ---------- */
const pcsDots = () => `<div class="pcs-dots"><i style="width:${(PCV.si - PCV.lo + 1) / (PCV.sl.length - PCV.lo) * 100}%"></i></div>`;
const pcsRng = (a, b) => !a ? "" : a === b ? thDate(a) : `${thDate(a)} – ${thDate(b)}`;
/* ตาราง หัวข้อ × วัน ของวันที่เลือก Present (ไม่รวมวันอาทิตย์) · แยกตามหมวด + Plant · แสดงหัวข้อที่พบปัญหา เรียงตาม % */
function pcsOvData() {
  const H = PCV.heat; if (!H || !H.rounds || !H.rounds.length) return null;
  const sel = PCV.ssel && PCV.ssel.size ? [...PCV.ssel].sort() : null, d1 = sel ? sel[0] : H.rounds[0], d2 = sel ? sel[sel.length - 1] : H.rounds[H.rounds.length - 1];
  const idx = H.rounds.map((r, i) => [r, i]).filter(([r]) => r >= d1 && r <= d2 && new Date(r + "T00:00:00").getDay() !== 0); if (!idx.length) return null;
  const R = idx.map(([r]) => r), M = new Map(), sum = (it, k) => idx.reduce((a, [, i]) => a + ((it[k] || [])[i] || 0), 0), half = Math.floor(idx.length / 2);
  H.zones.filter(z => PCV.deck === "all" || (z.deck === "gmp" ? "gmp" : "pc") === PCV.deck).forEach(z => z.items.forEach(it => {
    const dk = z.deck === "gmp" ? "gmp" : "pc", k = dk + "|" + (z.plant || z.name);
    if (!M.has(k)) M.set(k, { deck: dk, deckName: dk === "gmp" ? "GMP" : "Process Control", plant: z.plant || z.name, rows: [] });
    const cnt = sum(it, "counts"), ng = sum(it, "ngs");
    const part = (a, b) => { let c = 0, g = 0; idx.slice(a, b).forEach(([, i]) => { c += it.counts[i] || 0; g += (it.ngs || [])[i] || 0; }); return c ? g / c * 100 : null; };
    M.get(k).rows.push({ z, it, codes: idx.map(([, i]) => it.codes[i] || 0), cnt, ng, p: cnt ? ng / cnt * 100 : 0, a: half ? part(0, half) : null, b: half ? part(half, idx.length) : null });
  }));
  const G = [...M.values()].sort((a, b) => (a.deck === "gmp" ? 0 : 1) - (b.deck === "gmp" ? 0 : 1) || String(a.plant).localeCompare(String(b.plant), "th", { numeric: true }));
  if (!G.length) return null;
  G.forEach((g, k) => { const real = g.rows.filter(r => !r.it.pilot); g.no = k + 1; g.zc = real.reduce((a, r) => a + r.cnt, 0); g.zn = real.reduce((a, r) => a + r.ng, 0);
    g.okN = g.rows.filter(r => !r.ng && r.cnt).length; g.noN = g.rows.filter(r => !r.cnt).length; g.rows = g.rows.filter(r => r.ng).sort((a, b) => (b.p - a.p) || (b.ng - a.ng)); });
  return { R, cur: H.current, groups: G, rng: pcsRng(R[0], R[R.length - 1]) };
}
function pcsOvHtml(O) {
  const G = O.groups, TH = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"], tz = G.reduce((a, g) => a + g.zc, 0), tn = G.reduce((a, g) => a + g.zn, 0), multi = new Set(G.map(g => g.deck)).size > 1;
  const head = `<thead><tr><th class="rh"></th>${O.R.map(r => { const d = new Date(r + "T00:00:00"); return `<th class="${r === O.cur ? "today" : ""}">${TH[d.getDay()]}<br>${d.getDate()}/${d.getMonth() + 1}</th>`; }).join("")}<th>ตรวจ</th><th>พบปัญหา</th><th>%</th><th>แนวโน้ม</th></tr></thead>`;
  const trend = r => r.a == null || r.b == null ? "–" : Math.abs(r.b - r.a) < 0.5 ? "คงที่" : r.b < r.a ? `<b class="dn">▼ ${(r.a - r.b).toFixed(1)}%</b>` : `<b class="up">▲ ${(r.b - r.a).toFixed(1)}%</b>`;
  const st = cd => cd === 2 ? "พบปัญหา" : cd === 1 ? "ตรวจแล้ว ปกติ" : cd === 3 ? "ไม่มีกิจกรรม" : cd === 4 ? "รอแก้ไข" : "ไม่ได้ตรวจ";
  const row = (r, i) => `<tr><th class="rh"><span class="hrk">${i + 1}</span><span class="rn">${esc(r.it.no)} ${esc(r.it.name)}${r.it.pilot ? ` <i class="star">★</i>` : ""}${r.it.cust ? ` <i class="cu">${esc(r.it.cust)}</i>` : ""}</span><small>${esc(r.z.name)}</small></th>`
    + r.codes.map((cd, j) => `<td class="hc c${cd}" title="${dmy(O.R[j])} · ${st(cd)}">${cd === 2 ? "!" : cd === 1 ? "✓" : cd === 3 ? "–" : cd === 4 ? "⏳" : ""}</td>`).join("")
    + `<td class="num">${r.cnt}</td><td class="num ng">${r.ng}</td><td class="pct ${r.p >= 20 ? "hi" : r.p > 0 ? "md" : "z"}">${r.cnt ? Math.round(r.p) + "%" : "–"}</td><td class="tr">${trend(r)}</td></tr>`;
  const grp = g => `<div class="hgrp ${g.deck}" id="pcsov-${g.no}"><div class="hgh"><span class="n">${g.no}</span><b>${esc(g.plant)}</b><span class="chips"><em>ตรวจ ${g.zc} ครั้ง</em><em class="${g.zn ? "ng" : "ok"}">พบปัญหา ${g.zn} ครั้ง${g.zc ? ` · ${Math.round(g.zn / g.zc * 100)}%` : ""}</em><em>${g.rows.length ? `${g.rows.length} หัวข้อที่พบปัญหา` : "ไม่พบปัญหา ✓"}</em></span></div>
    ${g.rows.length ? `<div class="hwrap"><table class="htab">${head}<tbody>${g.rows.map(row).join("")}</tbody></table></div>`
      : `<div class="pov-ok">${g.zc ? `<b>✓</b><span>ไม่พบปัญหาในช่วงนี้</span><small>ตรวจแล้ว ${g.zc} ครั้ง</small>` : `<b>–</b><span>ยังไม่มีการตรวจในช่วงนี้</span>`}</div>`}
    ${g.okN || g.noN ? `<div class="pov-ft">${g.okN ? `<span class="ok">✓ ปกติทุกครั้ง ${g.okN} หัวข้อ</span>` : ""}${g.noN ? `<span>ไม่ได้ตรวจในช่วงนี้ ${g.noN} หัวข้อ</span>` : ""}</div>` : ""}</div>`;
  let body = "", dk = ""; G.forEach(g => { if (g.deck !== dk) { dk = g.deck; body += `<div class="pov-dh ${g.deck}"><span>${esc(g.deckName)}</span></div>`; } body += grp(g); });
  return `<div class="pcs-ov"><div class="pov-top"><span class="pov-d">สรุปรายพื้นที่</span><span>ผลการตรวจ ${esc((PCV.data && PCV.data.procs || ["Retort&Store"]).join(", "))} · ${esc(O.rng)}</span><small>ไม่รวมวันอาทิตย์ · ตรวจ ${tz} ครั้ง · พบปัญหา ${tn} ครั้ง${tz ? ` (${Math.round(tn / tz * 100)}%)` : ""} · เลื่อนลงเพื่อดูพื้นที่ถัดไป</small></div>
    <div class="pov-nav">${G.map(g => `<button type="button" data-povgo="${g.no}" class="${g.zn ? "ng" : "ok"}"><i>${g.no}</i>${multi ? `<small class="d-${g.deck}">${g.deck === "gmp" ? "GMP" : "PC"}</small>` : ""}${esc(g.plant)}${g.rows.length ? `<em>${g.rows.length}</em>` : ""}</button>`).join("")}</div>
    ${body}<div class="hleg"><span><i class="c1">✓</i>ตรวจแล้ว ปกติ</span><span><i class="c2">!</i>พบปัญหา</span><span><i class="c3">–</i>ไม่มีกิจกรรม</span><span><i class="c4">⏳</i>รอแก้ไข</span><span><i class="c0"></i>ไม่ได้ตรวจ</span></div></div>`;
}
/* หน้าปก: รายงานปัญหา Process Control & GMP · Retort&Store · ช่วงวันที่ · ปัญหาที่พบทั้งหมด */
function pcsCoverHtml() {
  const L = pcsList(), D = [...new Set(L.map(x => x.round))].sort(), rng = pcsRng(D[0], D[D.length - 1]);
  const ic = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4h6a1 1 0 0 1 1 1v1H8V5a1 1 0 0 1 1-1z"/><path d="M16 5h2a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2"/><path d="m8.5 13.5 2.3 2.3 4.7-4.8"/></svg>';
  const cal = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></svg>';
  return `<div class="pfc"><div class="pfc-bg"><i class="g1"></i><i class="g2"></i><i class="g3"></i><i class="st"></i><i class="sw"></i><svg class="pfc-wv" viewBox="0 0 2880 320" preserveAspectRatio="none"><path class="w1" d="M0 190Q360 110 720 190T1440 190T2160 190T2880 190V320H0Z"/><path class="w2" d="M0 240Q360 300 720 240T1440 240T2160 240T2880 240V320H0Z"/></svg>${Array.from({ length: 18 }, (_, i) => `<b style="--x:${(i * 37 + 7) % 100}%;--s:${6 + (i * 7) % 14}px;--t:${9 + (i * 5) % 9}s;--dl:-${(i * 13) % 17}s;--c:${["#38bdf8", "#f97316", "#2563eb", "#fdba74"][i % 4]}"></b>`).join("")}</div>
    <div class="pfc-art"><i class="r1"></i><i class="r2"></i><i class="r3"></i><div class="pfc-ic">${ic}</div></div>
    <div class="pfc-in"><div class="pfc-top"><span class="pfc-brand">RETORT ANALYSIS</span><span>QUALITY ASSURANCE · PROBLEM REPORT</span></div>
      <div class="pfc-main"><p class="pfc-kick">รายงานปัญหา</p><h1>Process Control<br><em>&amp; GMP</em></h1><div class="pfc-line"></div>
        <div class="pfc-meta">${rng ? `<span>${cal}${rng}</span>` : ""}<span>กระบวนการ ${esc((PCV.data && PCV.data.procs || ["Retort&Store"]).join(", "))}</span>${PCV.deck !== "all" ? `<span>${PCV.deck === "gmp" ? "GMP" : "Process Control"}</span>` : ""}</div></div>
      <div class="pfc-st"><div class="tot"><b>${L.length}</b><span>ปัญหาที่พบทั้งหมด</span></div><p class="pfc-go">กด <kbd>›</kbd> เพื่อเริ่มนำเสนอ</p></div></div></div>`;
}
function pcsPageDraw() {
  const f = $("#pcsFull"); if (!f) return; const cov = PCV.si === PCV.lo;
  f.innerHTML = `<div class="pcs-top"><span class="pcs-n">${cov ? "หน้าปก" : "สรุป"}</span><b class="pcs-t">${cov ? "รายงานปัญหา Process Control &amp; GMP" : `สรุปรายพื้นที่ · ${PCV.ov.groups.length} พื้นที่`}</b><button class="pcs-b" data-sfs title="เต็มจอ (F)">⛶</button><button class="pcs-b x" data-sx title="ปิด (Esc)">✕</button></div>
    <div class="pcs-page ${cov ? "cov" : "ov"}">${cov ? pcsCoverHtml() : pcsOvHtml(PCV.ov)}</div>
    <button class="pcs-nav prev" data-sp ${PCV.si > PCV.lo ? "" : "disabled"}>‹</button><button class="pcs-nav next" data-sn>›</button>${pcsDots()}<div class="pcs-zoom" hidden></div>`;
  f.querySelectorAll(".hwrap").forEach(w => { w.scrollLeft = w.scrollWidth; });  // จอแคบ: เห็นวันล่าสุดก่อน
}
