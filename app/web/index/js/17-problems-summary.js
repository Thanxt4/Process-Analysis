/* ---------- รวมปัญหา (แถบ Checklist): กล่องหัวข้อที่พบปัญหา → แตะเพื่อขยายดูทุกครั้งที่พบ ---------- */
const PB = { days: 7, start: "", end: "", deck: "all", proc: "all", kind: "all", sort: "n", open: null, data: null, busy: false };
const isoAdd = (iso, n) => { const d = new Date(iso + "T00:00:00"); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; };
async function loadProb(){
  if(!CFG || !$("#probBox").open || PB.busy) return;
  const end = PB.end || CFG.current_round, start = PB.start || isoAdd(end, -(PB.days - 1));
  PB.busy = true; if(!PB.data) $("#pbGrid").innerHTML = `<p class="muted-s">กำลังโหลด…</p>`;
  let same = false;
  try{ const d = await api(`/api/problems?start=${start}&end=${end}`), sig = JSON.stringify(d); same = !!PB.data && sig === loadProb.sig; loadProb.sig = sig; PB.data = d; }
  catch(e){ $("#pbGrid").innerHTML = `<p class="muted-s">โหลดไม่สำเร็จ: ${esc(e.message)}</p>`; }
  finally{ PB.busy = false; }
  if(PB.data && !same) drawProb();
}
function drawProb(){
  const D = PB.data, okD = x => PB.deck === "all" || x.deck === PB.deck;
  const L0 = D.items.filter(okD), K0 = (D.ok || []).filter(okD);
  // เลือกกระบวนการ (จุดเตรียม / บรรจุ / Retort ...) · เรียงตามลำดับกระบวนการที่ตั้งไว้ · ตัวเลข = จำนวนครั้งที่ตรวจ (ปัญหา + ปกติ)
  const order = CFG.process_tags || [], pc = {}; L0.forEach(x => { const k = x.proc || ""; pc[k] = (pc[k] || 0) + 1; }); K0.forEach(x => { const k = x.proc || ""; pc[k] = (pc[k] || 0) + x.n; });
  const procs = Object.keys(pc).sort((a, b) => (a ? (order.includes(a) ? order.indexOf(a) : 900) : 999) - (b ? (order.includes(b) ? order.indexOf(b) : 900) : 999));
  if(PB.proc !== "all" && !(PB.proc in pc)) PB.proc = "all";
  const nAll = L0.length + K0.reduce((a, x) => a + x.n, 0);
  $("#pbProc").innerHTML = `<span class="pb-lab">กระบวนการ</span><button type="button" data-pp="all" class="${PB.proc === "all" ? "on" : ""}">ทั้งหมด<em>${nAll}</em></button>` +
    procs.map(k => `<button type="button" data-pp="${esc(k)}" class="${PB.proc === k ? "on" : ""}">${esc(k || "ไม่ระบุ")}<em>${pc[k]}</em></button>`).join("");
  const inP = x => PB.proc === "all" || (x.proc || "") === PB.proc;
  const L = L0.filter(inP), K = K0.filter(inP);
  // รวมเป็นกล่องต่อหัวข้อ: ครั้งที่พบปัญหา (n) + ครั้งที่ปกติ (ok)
  const G = new Map();
  L.forEach(x => { if(!G.has(x.area_id)) G.set(x.area_id, { a: x, arr: [], n: 0, ok: 0, okx: null, last: "" }); const t = G.get(x.area_id); t.arr.push(x); t.n++; if(String(x.at) > String(t.last)) t.last = x.at; });
  K.forEach(x => { if(!G.has(x.area_id)) G.set(x.area_id, { a: x, arr: [], n: 0, ok: 0, okx: null, last: "" }); const t = G.get(x.area_id); t.ok = x.n; t.okx = x; if(String(x.last) > String(t.last)) t.last = x.last; });
  const all = [...G.values()], nBadT = all.filter(t => t.n).length, nOkT = all.length - nBadT, nOk = K.reduce((a, x) => a + x.n, 0);
  let tiles = all.filter(t => PB.kind === "all" || (PB.kind === "bad" ? t.n > 0 : t.n === 0));
  tiles.sort(PB.sort === "new" ? (p, q) => String(q.last).localeCompare(String(p.last)) : (p, q) => q.n - p.n || q.ok - p.ok || String(q.last).localeCompare(String(p.last)));
  const zones = new Set(tiles.map(t => t.a.zone)).size, dl = D.start === D.end ? thDate(D.start) : `${thDate(D.start)} – ${thDate(D.end)}`;
  const tot = L.length + nOk, pOk = tot ? Math.round(nOk / tot * 100) : 0;
  $("#pbSum").innerHTML = `<span><b>${tot}</b> ครั้งที่ตรวจ</span><span class="bad"><b>${L.length}</b> พบปัญหา</span><span class="ok"><b>${nOk}</b> ปกติ${tot ? ` (${pOk}%)` : ""}</span>
    <span><b>${nBadT}</b> หัวข้อมีปัญหา · <b class="g">${nOkT}</b> หัวข้อปกติทั้งหมด</span><span><b>${zones}</b> พื้นที่</span><span class="pb-dl">${dl}</span>`;
  [...$("#pbRange").children].forEach(b => b.classList.toggle("on", !PB.start && +b.dataset.d === PB.days));
  [...$("#pbKind").children].forEach(b => b.classList.toggle("on", b.dataset.k === PB.kind));
  $("#pbStart").value = D.start; $("#pbEnd").value = D.end;
  if(!tiles.length){ $("#pbGrid").innerHTML = `<div class="pb-empty">${PB.kind === "bad" ? "ไม่พบปัญหาในช่วงนี้ ✓" : PB.kind === "ok" ? "ไม่มีหัวข้อที่ปกติทั้งหมดในช่วงนี้" : "ไม่มีผลตรวจในช่วงนี้"}</div>`; return; }
  const lv = n => n >= 7 ? 4 : n >= 4 ? 3 : n >= 2 ? 2 : 1;
  const rows = tiles.map(t => { const on = PB.open === t.a.area_id, bad = t.n > 0;
    const srt = [...t.arr].sort((p, q) => String(q.at).localeCompare(String(p.at))), lastX = srt[0], ph = srt.flatMap(x => x.media || []);
    const vid = ph.length && ph[0].kind === "video";
    const phH = ph.length ? `<span class="pb-ph thumbs">${ph.map((m, k) => `<div${k ? ' class="more"' : ""}><img src="${m.thumb || m.poster}" data-full="${m.poster}" loading="lazy" decoding="async" alt="" ${m.kind === "video" ? `data-video="${m.url}"` : ""}></div>`).join("")}<i class="pb-phn">${vid ? "▶" : ic("camera", 12)} ${ph.length}</i></span>`
      : `<span class="pb-ph none">${bad ? "ไม่มีรูป" : "✓"}</span>`;
    const who = bad ? (lastX && lastX.inspector) : (t.okx && t.okx.inspector);
    const tile = `<button type="button" class="pb-t pbc ${bad ? "lv" + lv(t.n) : "okt"} ${on ? "on" : ""}" data-pa="${esc(t.a.area_id)}" title="${esc(t.a.name)}">${phH}
      <span class="pb-bd"><span class="pb-loc">${esc(t.a.zone)}${t.a.proc ? " · " + esc(t.a.proc) : ""}</span><b>${esc(t.a.no)}. ${esc(t.a.name)}</b>${custTag(t.a) ? `<i class="pb-cust">${custTag(t.a)}</i>` : ""}
      <span class="pb-meta">ล่าสุด ${esc(bizDM(t.last))}${who ? " · " + esc(who) : ""}${bad && t.ok ? ` · <i class="okn">ปกติ ${t.ok} ครั้ง</i>` : ""}</span>
      <span class="pb-ft">${bad ? `<span class="pb-fl">พบปัญหา<small>${t.n >= 3 ? "เกิดซ้ำบ่อย" : "ครั้ง"}</small></span><em>${t.n}</em>` : `<span class="pb-fl g">ปกติ<small>ทุกครั้ง</small></span><em class="g">${t.ok}</em>`}<u>${on ? "ย่อ ‹" : "ดูรายละเอียด ›"}</u></span></span></button>`;
    if(!on) return {tile, det: ""};
    const okRow = t.okx ? `<div class="pb-o okrow"><div class="pb-oh"><b>ปกติ ${t.ok} ครั้ง</b><span>ล่าสุด ${esc(thDate(t.okx.round))} ${esc(hm(t.okx.last))} น. · ${nmd(t.okx.inspector || "")}</span>
          <button type="button" class="btn sm ghost" data-pbopen="${esc(t.a.area_id)}|${esc(t.okx.round)}|${esc(t.okx.sid)}">เปิดผลตรวจล่าสุด</button></div></div>` : "";
    const det = `<div class="pb-x"><div class="pb-xh"><div><small>${esc(t.a.zone)}${t.a.proc ? " · " + esc(t.a.proc) : ""}</small><b>${esc(t.a.no)}. ${esc(t.a.name)}</b>${custTag(t.a)}</div><em${bad ? "" : ' class="g"'}>${bad ? `${t.n} ครั้งที่พบปัญหา` : "ปกติทุกครั้ง"}</em><button type="button" class="pb-close" data-pa="${esc(t.a.area_id)}" aria-label="ย่อ">×</button></div>
      ${okRow}${t.arr.map(x => `<div class="pb-o"><div class="pb-oh"><b>${esc(thDate(x.round))}</b><span>${esc(hm(x.at))} น. · ${nmd(x.inspector)}</span>${caseChip(x, 1)}
          <button type="button" class="btn sm ghost" data-pbopen="${esc(x.area_id)}|${esc(x.round)}|${esc(x.sid)}">เปิดผลตรวจ</button>${ccShBtn({k: "sub", sid: x.sid}, "แชท")}</div>
        ${x.topic ? `<div class="pb-tp">${esc(x.topic)}</div>` : ""}${x.note ? `<div class="pb-nt">${esc(x.note)}</div>` : ""}
        ${x.cause ? `<div class="pb-kv"><b>สาเหตุ:</b> ${esc(x.cause)}</div>` : ""}${x.action ? `<div class="pb-kv"><b>การแก้ไข:</b> ${esc(x.action)}</div>` : ""}${x.remark ? `<div class="pb-kv mut"><b>หมายเหตุ:</b> ${esc(x.remark)}</div>` : ""}
        ${pbPD(x)}
        ${(x.media || []).length ? `<div class="thumbs">${x.media.map(m => `<div><img src="${m.thumb || m.poster}" data-full="${m.poster}" loading="lazy" decoding="async" alt="" ${m.kind === "video" ? `data-video="${m.url}"` : ""}></div>`).join("")}</div>` : ""}</div>`).join("")}</div>`; return {tile, det}; });
  // กดการ์ด → หน้าจอแบ่งซ้าย/ขวา: ซ้าย = การ์ด · ขวา = รายละเอียดของการ์ดที่เลือก (จอแคบ/มือถือ = ขยายใต้การ์ดเหมือนเดิม)
  if(PB.open && !rows.some(r => r.det)) PB.open = null;
  const split = !!PB.open && pbWide.matches, g = $("#pbGrid");
  g.classList.toggle("pb-split", split);
  g.innerHTML = split ? `<div class="pb-list">${rows.map(r => r.tile).join("")}</div><aside class="pb-side">${rows.map(r => r.det).join("")}</aside>` : rows.map(r => r.tile + r.det).join("");
  if(split){ pbFit(); const on = g.querySelector(".pb-list .pb-t.on"); if(on && drawProb.sc !== PB.open){ drawProb.sc = PB.open; on.scrollIntoView({ block: "nearest" }); } } else { drawProb.sc = null; g.style.height = ""; }
}
// โหมดแบ่งซ้าย/ขวา: ความสูงเท่าที่เหลือของจอ → ซ้าย (การ์ด) กับขวา (รายละเอียด) เลื่อนแยกกัน
function pbFit(){
  const g = $("#pbGrid"); if(!g || !g.classList.contains("pb-split")) return;
  const z = parseFloat(getComputedStyle(document.documentElement).zoom) || 1;
  g.style.height = Math.max(380, Math.floor((innerHeight - g.getBoundingClientRect().top - 12) / z)) + "px";
}
addEventListener("resize", () => { clearTimeout(pbFit.t); pbFit.t = setTimeout(pbFit, 100); });
const pbWide = matchMedia("(min-width: 900px)");
pbWide.addEventListener("change", () => { if(PB.data && PB.open) drawProb(); });
// คำตอบฝ่ายผลิต (PD) ในหน้ารวมปัญหา + ช่องตอบสำหรับคนแผนก PD (ตอบหรือไม่ก็ได้)
function whoChips(x){ const v = n => n ? nmd(n) : `<i class="na">ยังไม่ระบุ</i>`;
  return `<div class="who-c"><span><b>ผู้รับแจ้ง</b> ${v(x.notify_to)}</span><span><b>PD Supervisor</b> ${v(x.supervisor)}</span></div>`; }
function pbPD(x){ const h = whoChips(x) + (x.due_date ? `<div class="due-c">${dueTag(x)}</div>` : "") + (pdrEmpty(x.pdr) ? "" : `<div class="pdr pdr-sm"><div class="pdr-h"><span class="pdr-t">${I_PD}สถานะเคส (PD)</span></div>${pdrReadHtml(x.pdr, true)}</div>`); return h; }
// เปิดผลตรวจแบบขยายเต็มจอ (หน้าต่างเดียวกับปุ่ม ขยาย ในฟอร์ม) · ปิดแล้วกลับมาหน้ารวมปัญหา
var pbFull = false;
async function pbOpenFull(area, round, sid){
  $("#sheetBg").classList.add("pb-hide"); pbFull = true;
  try{ await openSheet(area, round); }catch(e){ $("#sheetBg").classList.remove("pb-hide"); pbFull = false; toast("เปิดผลตรวจไม่สำเร็จ"); return; }
  openSubFull(sid);
  if(!$("#subFull").classList.contains("on")){ $("#sheetBg").classList.remove("pb-hide"); pbFull = false; }  // ไม่พบ → แสดงฟอร์มตามปกติ
}
$("#probBox").addEventListener("toggle", () => { if($("#probBox").open) loadProb(); });
$("#pbRange").addEventListener("click", e => { const b = e.target.closest("button"); if(!b) return; PB.days = +b.dataset.d; PB.start = PB.end = ""; PB.open = null; loadProb(); });
$("#pbApply").onclick = () => { const a = $("#pbStart").value, b = $("#pbEnd").value; if(!a || !b){ toast("เลือกวันที่ให้ครบ"); return; } PB.start = a; PB.end = b; PB.open = null; loadProb(); };
$("#pbDeck").addEventListener("click", e => { const b = e.target.closest("button"); if(!b) return; PB.deck = b.dataset.k; [...$("#pbDeck").children].forEach(x => x.classList.toggle("on", x === b)); if(PB.data) drawProb(); });
$("#pbProc").addEventListener("click", e => { const b = e.target.closest("[data-pp]"); if(!b) return; PB.proc = b.dataset.pp; PB.open = null; store.set("pc_pbproc", PB.proc); drawProb(); });
PB.proc = store.get("pc_pbproc", "all");
$("#pbKind").addEventListener("click", e => { const b = e.target.closest("button"); if(!b) return; PB.kind = b.dataset.k; PB.open = null; store.set("pc_pbkind", PB.kind); if(PB.data) drawProb(); });
PB.kind = store.get("pc_pbkind", "all");
$("#pbSort").addEventListener("click", e => { const b = e.target.closest("button"); if(!b) return; PB.sort = b.dataset.s; [...$("#pbSort").children].forEach(x => x.classList.toggle("on", x === b)); if(PB.data) drawProb(); });
$("#pbGrid").addEventListener("click", e => {
  if(e.target.closest(".thumbs")) return;  // รูป → เปิดดูเต็มจอ (ตัวจัดการกลาง)
  const o = e.target.closest("[data-pbopen]"); if(o){ const [a, r, sid] = o.dataset.pbopen.split("|"); pbOpenFull(a, r, sid); return; }
  const t = e.target.closest("[data-pa]"); if(!t) return;
  PB.open = PB.open === t.dataset.pa ? null : t.dataset.pa; drawProb();
  if(PB.open && !pbWide.matches){ const x = $("#pbGrid .pb-x"); if(x) x.scrollIntoView({ block: "nearest", behavior: "smooth" }); }
});
/* อัปเดตสด: มีคนส่งผลตรวจ/ความคิดเห็น/เรื่องติดตาม → หน้านี้อัปเดตเองภายในไม่กี่วินาที
   ถ้ากำลังกรอกฟอร์มอยู่ รออัปเดตหลังปิดฟอร์ม · ปิดช่องตอนพับแอป/สลับแท็บ */
let pcES = null, pcT = 0, pcPend = false;
function pcRefresh(){ if($("#sheetBg").classList.contains("on")){ pcPend = true; return; } pcPend = false; refreshAll(); loadProb(); if(FU.cur && FU.cur.id && $("#fuBg").classList.contains("on")) fuChatLoad(); }
function pcLive(){
  if(pcES || document.hidden || !ME || !window.EventSource) return;
  pcES = new EventSource("/api/live?ch=pc"); let first = true;
  pcES.onmessage = () => { if(first){ first = false; return; } clearTimeout(pcT); pcT = setTimeout(pcRefresh, 600); };
  pcES.onerror = () => { if(pcES && pcES.readyState === 2){ pcES = null; setTimeout(pcLive, 5000); } };
}
document.addEventListener("visibilitychange", () => { if(document.hidden){ if(pcES){ pcES.close(); pcES = null; } } else pcLive(); });
setInterval(() => { pcLive(); if(pcPend && !$("#sheetBg").classList.contains("on")) pcRefresh(); }, 2000);

/* ส่งออก Excel: ปัญหาที่เห็นบนจอ (ตามช่วงวันที่ / หมวด / กระบวนการ) · คอลัมน์ Do / Don't ว่างไว้ให้ AI เติม + ชีตคำสั่งให้ AI */
$("#pbDoXl").addEventListener("click", async () => {
  const b = $("#pbDoXl"), D = PB.data; if(!D || b.disabled) return;
  const L = D.items.filter(x => (PB.deck === "all" || x.deck === PB.deck) && (PB.proc === "all" || (x.proc || "") === PB.proc))
    .sort((p, q) => String(q.at).localeCompare(String(p.at)));
  if(!L.length){ toast("ไม่มีปัญหาให้ส่งออกในช่วงนี้", true); return; }
  const t0 = b.innerHTML; b.disabled = true; b.innerHTML = `กำลังสร้าง Excel ${L.length} รายการ…`;
  try{
    const r = await fetch("/api/problems/export_ai.xlsx", {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({start: D.start, end: D.end, sids: L.map(x => x.sid)})});
    if(!r.ok){ let m = "HTTP " + r.status; try{ m = (await r.json()).detail || m; }catch{} throw new Error(m); }
    const bl = await r.blob(), u = URL.createObjectURL(bl), a = document.createElement("a");
    a.href = u; a.download = `DoDont_${D.start}_${D.end}.xlsx`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000);
    toast(`ส่งออก Excel แล้ว ✓ ${L.length} รายการ · แนบไฟล์ให้ AI พร้อมข้อความในชีต "คำสั่งให้ AI"`);
  }catch(err){ toast("ส่งออกไม่สำเร็จ: " + err.message, true); }
  finally{ b.disabled = false; b.innerHTML = t0; }
});
