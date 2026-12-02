/* ---------- Present สไลด์ (ผลตรวจ PC / GMP): เลือกวัน → เปิดทีละเรื่องเต็มจอ · รูปใหญ่สูงสุด 9 รูป + รายละเอียดด้านขวา ----------
   ลำดับ: GMP ก่อน แล้ว Process Control · ในแต่ละหมวดเรียงตามกระบวนการ → พื้นที่ → ลำดับหัวข้อ · หัวข้อเพิ่มเติมไว้ท้ายหมวด */
const PCS_PROC = ["Rawmat", "จุดเตรียม", "ห้องเย็น", "ห้องเคมี", "บรรจุ", "ห้องอิ้ง", "Retort&Store", "Warehouse"];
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
  PCV.si = Math.max(0, Math.min(i || 0, PCV.sl.length - 1)); PCV.so = PCV.sl[PCV.si].items.length - 1;
  if (!(history.state && history.state.pcs)) history.pushState({ pcs: 1 }, "");  // ปุ่ม/ท่าปัด "ย้อนกลับ" ของเบราว์เซอร์ = ปิด Present (ไม่หลุดออกจากหน้า)
  let f = $("#pcsFull"); if (!f) { f = document.createElement("div"); f.id = "pcsFull"; document.body.appendChild(f); pcsBind(f); }
  f.classList.add("on"); document.body.style.overflow = "hidden"; pcsDraw();
}
function pcsClose(fromPop) { if (!fromPop && history.state && history.state.pcs) { history.back(); return; } const f = $("#pcsFull"); if (f) f.classList.remove("on"); document.body.style.overflow = ""; if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); }
function pcsDraw() {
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
    <button class="pcs-nav prev" data-sp ${PCV.si ? "" : "disabled"}>‹</button><button class="pcs-nav next" data-sn ${PCV.si < PCV.sl.length - 1 ? "" : "disabled"}>›</button>
    <div class="pcs-dots"><i style="width:${(PCV.si + 1) / PCV.sl.length * 100}%"></i></div><div class="pcs-zoom" hidden></div>`;
}
function pcsZoom(k) {
  const x = PCV.sl[PCV.si].items[PCV.so], m = (x.media || [])[k], z = $("#pcsFull .pcs-zoom"); if (!m || !z) return; PCV.zk = k;
  z.innerHTML = `${m.kind === "video" ? `<video src="${esc(m.url)}" controls autoplay playsinline></video>` : `<img src="${esc(m.url || m.thumb)}" alt="">`}<button class="pcs-b x" data-zx>✕</button><span>${k + 1} / ${x.media.length}</span>
    <button class="pcs-nav prev" data-zp ${k ? "" : "disabled"}>‹</button><button class="pcs-nav next" data-zn ${k < x.media.length - 1 ? "" : "disabled"}>›</button>`;
  z.hidden = false;
}
function pcsGo(dlt) { const j = PCV.si + dlt; if (j < 0 || j >= PCV.sl.length) return; PCV.si = j; PCV.so = PCV.sl[j].items.length - 1; pcsDraw(); }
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
    if (e.target.closest("[data-sp]")) return pcsGo(-1); if (e.target.closest("[data-sn]")) return pcsGo(1);
  });
  let tx = null; f.addEventListener("touchstart", e => { tx = e.touches[0].clientX; }, { passive: true });
  f.addEventListener("touchend", e => { if (tx == null) return; const dx = e.changedTouches[0].clientX - tx; tx = null; const z = $("#pcsFull .pcs-zoom");
    if (Math.abs(dx) > 60) { if (z && !z.hidden) pcsZoom(PCV.zk + (dx < 0 ? 1 : -1)); else pcsGo(dx < 0 ? 1 : -1); } }, { passive: true });
  window.addEventListener("popstate", () => { if (f.classList.contains("on")) pcsClose(true); });
  document.addEventListener("keydown", e => {
    if (!f.classList.contains("on") || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; const z = $("#pcsFull .pcs-zoom"), zo = z && !z.hidden;
    if (e.key === "ArrowRight" || e.key === "PageDown" || e.key === " ") { e.preventDefault(); zo ? pcsZoom(PCV.zk + 1) : pcsGo(1); }
    else if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); zo ? pcsZoom(PCV.zk - 1) : pcsGo(-1); }
    else if (!zo && (e.key === "ArrowUp" || e.key === "ArrowDown")) { e.preventDefault(); pcsOcc(PCV.so + (e.key === "ArrowDown" ? 1 : -1)); }
    else if (e.key === "Escape") { if (zo) { z.hidden = true; z.innerHTML = ""; } else if (!document.fullscreenElement) pcsClose(); }
    else if (e.key === "f" || e.key === "F") { if (document.fullscreenElement) document.exitFullscreen(); else f.requestFullscreen && f.requestFullscreen().catch(() => {}); }
  });
}
