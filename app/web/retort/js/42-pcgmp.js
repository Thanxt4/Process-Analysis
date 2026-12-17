/* ---------- ผลตรวจ Process Control / GMP ของ Retort&Store (ดูอย่างเดียว · กรอก/แก้ที่หน้า Process Control & GMP) ---------- */
const PCV = { range: "7", from: "", to: "", deck: "all", st: "all", q: "", data: null, key: "", busy: false, mode: lsGet("rt_pcvmode", "heat"), heat: null, hkey: "", all: {} };
const pcvRange = () => { const t = todayISO(); if (PCV.range === "custom" && PCV.from && PCV.to) return [PCV.from, PCV.to]; return [addDays(t, -(+PCV.range - 1)), t]; };
async function pcvLoad(force) {
  const [a, b] = pcvRange(), key = a + b;
  if (PCV.hkey !== key || force) api(`/api/retort/pcgmp/heat?start=${a}&end=${b}`).then(h => { PCV.heat = h; PCV.hkey = key; if (S.view === "pcgmp") pcvDraw(); }).catch(() => {}); if (PCV.busy || (!force && PCV.key === key && PCV.data)) return pcvDraw();
  PCV.busy = true; const box = $("#pcvBody"); if (box) box.innerHTML = `<p class="sub" style="padding:16px">กำลังโหลด…</p>`;
  try { PCV.data = await api(`/api/retort/pcgmp?start=${a}&end=${b}`); PCV.key = key; } catch (e) { if (box) box.innerHTML = `<p class="sub" style="padding:16px">โหลดไม่สำเร็จ: ${esc(e.message)}</p>`; PCV.busy = false; return; }
  PCV.busy = false; if (S.view === "pcgmp") pcvDraw();
}
function viewPcgmp() {
  const [a, b] = pcvRange(), seg = (id, L, cur) => `<div class="seg pcv-seg" id="${id}">${L.map(([v, l]) => `<button data-v="${v}" class="${cur === v ? "on" : ""}">${l}</button>`).join("")}</div>`;
  $("#main").innerHTML = `<div class="card pcv">
    <div class="pcv-top">${sec("check", "ผลตรวจ Process Control / GMP", `กระบวนการ ${esc((PCV.data && PCV.data.procs || ["Retort&Store"]).join(", "))} · ดูอย่างเดียว`)}
      <a class="ghost sm pcv-go" href="/" title="ไปหน้า Process Control & GMP">${I("plus")}เพิ่ม/แก้ผลตรวจที่หน้า Process Control & GMP</a></div>
    <div class="pcv-bar">${seg("pcvMode", [["heat", "ภาพรวมรายวัน"], ["list", "รายการรายละเอียด"], ["slide", "▶ Present สไลด์"]], PCV.mode)}
      ${seg("pcvRange", [["1", "วันนี้"], ["7", "7 วัน"], ["14", "14 วัน"], ["30", "30 วัน"], ["90", "90 วัน"]], PCV.range)}
      <label class="pcv-d ${PCV.range === "custom" ? "on" : ""}">${I("calendar")}<span>เลือกวัน</span><input type="date" id="pcvDay" value="${PCV.range === "custom" ? b : ""}" max="${todayISO()}"></label>
      ${seg("pcvDeck", [["all", "ทั้งหมด"], ["pc", "Process Control"], ["gmp", "GMP"]], PCV.deck)}
      ${seg("pcvSt", [["all", "ทุกผล"], ["ng", "พบปัญหา"], ["ok", "ปกติ"]], PCV.st)}
      <input type="search" id="pcvQ" value="${esc(PCV.q)}" placeholder="ค้นหา หัวข้อ / รายละเอียด / ผู้ตรวจ"></div>
    <div id="pcvSum" class="pcv-sum"></div><div id="pcvBody"></div></div>`;
  const m = $("#main");
  m.onclick = e => { const sb = e.target.closest(".pcv-seg [data-v]"); if (sb) { const id = sb.parentElement.id, v = sb.dataset.v;
      if (id === "pcvMode") { PCV.mode = v; lsSet("rt_pcvmode", v); sb.parentElement.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === sb)); pcvDraw(); return; }
      if (id === "pcvRange") { PCV.range = v; viewPcgmp(); pcvLoad(); } else { if (id === "pcvDeck") PCV.deck = v; else PCV.st = v; sb.parentElement.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === sb)); pcvDraw(); } return; }
    const r = e.target.closest("[data-pcvi]"); if (r && !e.target.closest("img[data-pcvimg]")) { pcvOpen(PCV.rows[+r.dataset.pcvi]); return; }
    const im = e.target.closest("img[data-pcvimg]"); if (im) window.open(im.dataset.pcvimg, "_blank");
    const cell = e.target.closest("[data-hc]"); if (cell) { const [aid, rd] = cell.dataset.hc.split("|"); const L = (PCV.data ? PCV.data.items : []).filter(x => x.area_id === aid && x.round === rd);
      if (!L.length) { toast(cell.dataset.st || "ไม่มีผลตรวจ"); return; } if (L.length === 1) return pcvOpen(L[0]);
      modal(`<div class="row sp" style="margin-bottom:8px"><h2 style="margin:0">${esc(L[0].name)} · ${dmy(rd)}</h2><button class="ghost sm" data-close>${I("x")}ปิด</button></div>${L.map((x, i) => `<button class="pcv-li" data-pli="${i}"><span class="pcv-st ${pcvNG(x) ? "ng" : "ok"}">${esc(x.status)}</span> ${esc((x.at || "").slice(11, 16))} · ${esc(x.inspector)}<small>${esc((x.note || "").slice(0, 80))}</small></button>`).join("")}`,
        box => box.addEventListener("click", ev => { const b2 = ev.target.closest("[data-pli]"); if (b2) { closeModal(); pcvOpen(L[+b2.dataset.pli]); } })); return; }
    const sd = e.target.closest("[data-sday]"); if (sd) { const r = sd.dataset.sday; PCV.ssel.has(r) ? PCV.ssel.delete(r) : PCV.ssel.add(r); pcvDraw(); return; }
    if (e.target.closest("[data-ssall]")) { PCV.ssel = null; PCV.sselKey = ""; pcvDraw(); return; }
    if (e.target.closest("[data-ssnone]")) { PCV.ssel = new Set(); pcvDraw(); return; }
    if (e.target.closest("[data-sgrp]")) { PCV.sgrp = !pcsGrpOn(); lsSet("rt_pcsgrp", PCV.sgrp); pcvDraw(); return; }
    if (e.target.closest("[data-sgo]")) { pcsOpen(); return; }
    const more = e.target.closest("[data-hmore]"); if (more) { PCV.all[more.dataset.hmore] = !PCV.all[more.dataset.hmore]; pcvDraw(); } };
  m.onchange = e => { if (e.target.id === "pcvDay") { const d = e.target.value; if (!d) return; Object.assign(PCV, { range: "custom", from: d, to: d }); viewPcgmp(); pcvLoad(); } };  // เลือกวันเดียวจากปฏิทิน
  $("#pcvQ").oninput = e => { clearTimeout(PCV.t); PCV.t = setTimeout(() => { PCV.q = e.target.value.trim(); pcvDraw(); }, 200); };
  pcvLoad();
}
const pcvNG = x => (x.status || "พบปัญหา") === "พบปัญหา";
function pcvDraw() {
  const box = $("#pcvBody"); if (!box) return;
  if (PCV.mode === "heat") return pcvHeatDraw(box);
  if (PCV.mode === "slide") return pcvSlidePick(box);
  if (!PCV.data) return;
  const q = PCV.q.toLowerCase(), L = PCV.data.items.filter(x => (PCV.deck === "all" || x.deck === PCV.deck) && (PCV.st === "all" || (PCV.st === "ng") === pcvNG(x))
    && (!q || [x.no, x.name, x.zone, x.topic, x.note, x.cause, x.action, x.inspector, x.notify_to, x.supervisor].join(" ").toLowerCase().includes(q)))
    .sort((a, b) => (pcvNG(b) - pcvNG(a)) || (b.round + b.at).localeCompare(a.round + a.at));
  PCV.rows = L; const ng = L.filter(pcvNG).length;
  $("#pcvSum").innerHTML = `<span>ทั้งหมด <b>${L.length}</b></span><span class="bad">พบปัญหา <b>${ng}</b></span><span class="ok">ปกติ <b>${L.filter(x => x.status === "ปกติ").length}</b></span>${L.some(x => x.status === "รอแก้ไข") ? `<span class="pend">รอแก้ไข <b>${L.filter(x => x.status === "รอแก้ไข").length}</b></span>` : ""}`;
  if (!L.length) { box.innerHTML = `<div class="empty" style="padding:28px"><h3>ไม่มีผลตรวจในช่วงนี้</h3><p class="sub">ผลตรวจหัวข้อกระบวนการ Retort&Store ที่หน้า Process Control & GMP จะขึ้นที่นี่</p></div>`; return; }
  const pdS = x => { const d = x.pdr || {}; if (!pcvNG(x)) return "–"; const has = Object.keys(d).some(k => !["by", "at", "extra"].includes(k) && d[k]) || (d.extra || []).length; return has ? `<span class="pcv-pd ok">PD ตอบแล้ว</span>` : `<span class="pcv-pd">ยังไม่ตอบกลับ</span>`; };
  box.innerHTML = `<div class="pcv-tw"><table class="pcv-t"><thead><tr><th>วันที่</th><th>เวลา</th><th>กะ</th><th>ประเภท</th><th>พื้นที่</th><th>หัวข้อ</th><th>ผล</th><th>รายละเอียดที่พบ</th><th>สาเหตุ / การแก้ไข (QC)</th><th>ผู้ตรวจ</th><th>ผู้รับแจ้ง</th><th>PD Supervisor</th><th>ตอบกลับ PD</th><th>รูป</th></tr></thead><tbody>`
    + L.map((x, i) => { const im = (x.media || []).filter(m => m.kind === "image");
      return `<tr data-pcvi="${i}" class="${pcvNG(x) ? "ng" : ""}"><td><b>${dmy(x.round)}</b></td><td>${esc((x.at || "").slice(11, 16))}</td><td>${esc(x.shift || "")}</td><td>${x.deck === "gmp" ? "GMP" : "Process Control"}</td><td>${esc(x.zone)}</td>
        <td class="l"><b>${esc(x.topic || `${x.no ? x.no + ". " : ""}${x.name}`)}</b></td><td><span class="pcv-st ${pcvNG(x) ? "ng" : x.status === "ปกติ" ? "ok" : x.status === "รอแก้ไข" ? "pend" : "na"}">${esc(x.status || "พบปัญหา")}</span></td>
        <td class="l">${esc(x.note || "")}</td><td class="l">${x.cause ? `<b>สาเหตุ:</b> ${esc(x.cause)}<br>` : ""}${x.action ? `<b>แก้ไข:</b> ${esc(x.action)}` : ""}</td>
        <td>${esc(x.inspector || "")}</td><td>${esc(x.notify_to || "–")}</td><td>${esc(x.supervisor || "–")}</td><td>${pdS(x)}</td>
        <td class="ph">${im.slice(0, 3).map(m => `<img src="${m.thumb}" data-pcvimg="${m.url}" loading="lazy" alt="">`).join("")}${im.length > 3 ? `<em>+${im.length - 3}</em>` : ""}</td></tr>`; }).join("") + `</tbody></table></div>`;
}
function pcvOpen(x) {
  if (!x) return; const d = x.pdr || {}, im = (x.media || []).filter(m => m.kind === "image");
  const kv = (l, v) => v ? `<div class="pcv-kv"><span>${l}</span><b>${esc(v)}</b></div>` : "";
  const P = [["containment", "Containment Action"], ["rca", "Root Cause Analysis"], ["corrective", "Corrective Action"], ["preventive", "Preventive Action"], ["noti_no", "Noti No"], ["due", "Due date"]];
  modal(`<div class="row sp" style="margin-bottom:8px"><h2 style="margin:0">${esc(x.topic || `${x.no ? x.no + ". " : ""}${x.name}`)}</h2><button class="ghost sm" data-close>${I("x")}ปิด</button></div>
    <div class="pcv-grid">${kv("วันที่ / เวลาที่ QC ส่งผลตรวจ", `${dmy(x.round)} ${(x.at || "").slice(11, 16)}`)}${kv("กะ", x.shift)}${kv("ประเภท", x.deck === "gmp" ? "GMP" : "Process Control")}${kv("พื้นที่", x.zone)}${kv("กระบวนการ", x.proc)}${kv("ผลการตรวจ", x.status)}${kv("ผู้ตรวจ", x.inspector)}${kv("ผู้รับแจ้ง", x.notify_to)}${kv("PD Supervisor", x.supervisor)}</div>
    ${x.note ? `<div class="pcv-box"><b>รายละเอียดที่พบ</b><p>${esc(x.note)}</p></div>` : ""}
    ${x.cause || x.action || x.remark ? `<div class="pcv-box qc"><b>QC</b>${x.cause ? `<p>สาเหตุ: ${esc(x.cause)}</p>` : ""}${x.action ? `<p>การแก้ไข: ${esc(x.action)}</p>` : ""}${x.remark ? `<p>หมายเหตุ: ${esc(x.remark)}</p>` : ""}</div>` : ""}
    ${pcvNG(x) ? `<div class="pcv-box pd"><b>การตอบกลับของ PD</b>${P.map(([k, l]) => d[k] ? `<p><i>${l}:</i> ${esc(d[k])}</p>` : "").join("")}${(d.extra || []).map(e => `<p><i>${esc(e.k)}:</i> ${esc(e.v)}</p>`).join("")}${d.by ? `<small>ตอบโดย ${esc(d.by)}</small>` : ""}${!Object.keys(d).length ? `<p class="sub">ยังไม่มีการตอบกลับ</p>` : ""}</div>` : ""}
    ${im.length ? `<div class="pcv-ph">${im.map(m => `<img src="${m.thumb}" data-full="${m.url}" alt="" loading="lazy">`).join("")}</div><p class="sub" style="margin:4px 0 0">แตะรูปเพื่อเปิดขนาดเต็ม</p>` : ""}
    <p class="sub" style="margin-top:12px">ดูอย่างเดียว · แก้ไขผลตรวจได้ที่หน้า Process Control & GMP</p>`,
    box => { box.addEventListener("click", e => { const i = e.target.closest("img[data-full]"); if (i) window.open(i.dataset.full, "_blank"); }); }, "wide");
}

/* ภาพรวมรายวัน: แยกตามหมวด · Plant · ช่อง ✓ / ! ต่อวัน (ไม่รวมวันอาทิตย์) · ตรวจ / พบปัญหา / % / แนวโน้ม */
function pcvHeatDraw(box) {
  const H = PCV.heat; if (!H) { box.innerHTML = `<p class="sub" style="padding:16px">กำลังโหลด…</p>`; return; }
  const idx = H.rounds.map((r, i) => [r, i]).filter(([r]) => new Date(r + "T00:00:00").getDay() !== 0), R = idx.map(([r]) => r);
  const q = PCV.q.toLowerCase(), TH = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];
  const rows = []; H.zones.filter(z => PCV.deck === "all" || z.deck === PCV.deck).forEach(z => z.items.forEach(it => {
    if (q && !`${it.no} ${it.name} ${z.name}`.toLowerCase().includes(q)) return;
    const codes = idx.map(([, i]) => it.codes[i] || 0), cnt = idx.reduce((a, [, i]) => a + (it.counts[i] || 0), 0), ng = idx.reduce((a, [, i]) => a + ((it.ngs || [])[i] || 0), 0);
    const half = Math.floor(idx.length / 2), part = (from, to) => { let c = 0, g = 0; idx.slice(from, to).forEach(([, i]) => { c += it.counts[i] || 0; g += (it.ngs || [])[i] || 0; }); return c ? g / c * 100 : null; };
    rows.push({ z, it, codes, cnt, ng, p: cnt ? ng / cnt * 100 : 0, a: part(0, half), b: part(half, idx.length) });
  }));
  if (!rows.length) { box.innerHTML = `<div class="empty" style="padding:28px"><h3>ไม่มีหัวข้อกระบวนการ ${esc((PCV.data && PCV.data.procs || ["Retort&Store"]).join(", "))}</h3></div>`; return; }
  const deckName = d => d === "gmp" ? "GMP" : "Process Control";
  const groups = new Map(); rows.forEach(r => { const k = deckName(r.z.deck) + " · " + (r.z.plant || r.z.name); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); });
  const order = [...groups.keys()].sort((a, b) => (a.startsWith("GMP") ? 0 : 1) - (b.startsWith("GMP") ? 0 : 1) || a.localeCompare(b, "th", {numeric: true}));
  const head = `<thead><tr><th class="rh"></th>${R.map(r => { const d = new Date(r + "T00:00:00"); return `<th class="${r === H.current ? "today" : ""}">${TH[d.getDay()]}<br>${d.getDate()}/${d.getMonth() + 1}</th>`; }).join("")}<th>ตรวจ</th><th>พบปัญหา</th><th>%</th><th>แนวโน้ม</th></tr></thead>`;
  const trend = r => r.a == null || r.b == null ? "–" : Math.abs(r.b - r.a) < 0.5 ? "คงที่" : r.b < r.a ? `<b class="dn">▼ ${(r.a - r.b).toFixed(1)}%</b>` : `<b class="up">▲ ${(r.b - r.a).toFixed(1)}%</b>`;
  const tot = (c, g) => c ? Math.round(g / c * 100) : 0;
  box.innerHTML = order.map((k, gi) => { const L = groups.get(k).sort((a, b) => (b.p - a.p) || (b.ng - a.ng) || (b.cnt - a.cnt)), c = L.reduce((a, r) => a + r.cnt, 0), g = L.reduce((a, r) => a + r.ng, 0), hot = L.filter(r => r.ng).length;
    const all = PCV.all[k], shown = all ? L : L.slice(0, 10);
    return `<div class="hgrp ${k.startsWith("GMP") ? "gmp" : "pc"}"><div class="hgh"><span class="n">${gi + 1}</span><b>${esc(k)}</b><span class="chips"><em>ตรวจ ${c} ครั้ง</em><em class="${g ? "ng" : "ok"}">พบปัญหา ${g} ครั้ง${c ? ` · ${tot(c, g)}%` : ""}</em><em>${hot ? `${hot} หัวข้อที่พบปัญหา` : "ไม่พบปัญหา ✓"}</em></span></div>
      <div class="hwrap"><table class="htab">${head}<tbody>${shown.map((r, i) => `<tr><th class="rh"><span class="hrk">${i + 1}</span><span class="rn">${esc(r.it.no)} ${esc(r.it.name)}${r.it.pilot ? ` <i class="star">★</i>` : ""}${r.it.cust ? ` <i class="cu">${esc(r.it.cust)}</i>` : ""}</span><small>${esc(r.z.name)}</small></th>`
        + r.codes.map((cd, j) => `<td class="hc c${cd}" data-hc="${esc(r.it.id)}|${R[j]}" data-st="${cd === 2 ? "พบปัญหา" : cd === 1 ? "ตรวจแล้ว ปกติ" : cd === 3 ? "ไม่มีกิจกรรม" : cd === 4 ? "รอแก้ไข" : "ไม่ได้ตรวจ"}" title="${dmy(R[j])}">${cd === 2 ? "!" : cd === 1 ? "✓" : cd === 3 ? "–" : cd === 4 ? "⏳" : ""}</td>`).join("")
        + `<td class="num">${r.cnt}</td><td class="num ng">${r.ng}</td><td class="pct ${r.p >= 20 ? "hi" : r.p > 0 ? "md" : "z"}">${r.cnt ? Math.round(r.p) + "%" : "–"}</td><td class="tr">${trend(r)}</td></tr>`).join("")}</tbody></table></div>
      ${L.length > 10 ? `<button class="hmore" data-hmore="${esc(k)}">${all ? "แสดงเฉพาะ Top 10" : `ดูทั้งหมด (${L.length} รายการ)`}</button>` : ""}</div>`; }).join("")
    + `<div class="hleg"><span><i class="c1">✓</i>ตรวจแล้ว ปกติ</span><span><i class="c2">!</i>พบปัญหา</span><span><i class="c3">–</i>ไม่มีกิจกรรม</span><span><i class="c4">⏳</i>รอแก้ไข</span><span><i class="c0"></i>ไม่ได้ตรวจ</span><span class="sub">แตะช่องเพื่อดูผลตรวจวันนั้น · ไม่แสดงวันอาทิตย์</span></div>`;
  box.querySelectorAll(".hwrap").forEach(w => { w.scrollLeft = w.scrollWidth; });
}

