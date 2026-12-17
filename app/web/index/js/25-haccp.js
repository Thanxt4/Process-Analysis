/* ---------- HACCP: แผนผังกระบวนการ (flowchart) → แตะกล่อง = จุด CCP + Checklist ทั้งหมดของกระบวนการนั้น ---------- */
const HC = { d: null, sel: null, pin: "", busy: false };
const HC_F = [["no", "CCP No.", "เช่น CCP 1"], ["step", "ขั้นตอน / จุดควบคุม", "เช่น การฆ่าเชื้อในหม้อ Retort"], ["hazard", "อันตราย (Hazard)", "เช่น จุลินทรีย์ก่อโรค C. botulinum"],
  ["limit", "ค่าวิกฤต (Critical Limit)", "เช่น F0 ≥ 3.0 นาที, อุณหภูมิ ≥ 121°C"], ["monitor", "วิธีเฝ้าระวัง (Monitoring)", "ตรวจอะไร · อย่างไร"], ["freq", "ความถี่", "เช่น ทุกรอบ / ทุก 2 ชม."],
  ["action", "การแก้ไข (Corrective Action)", "ทำอย่างไรเมื่อเกินค่าวิกฤต"], ["verify", "การทวนสอบ (Verification)", ""], ["record", "บันทึก (Records)", "ชื่อแบบฟอร์ม"], ["owner", "ผู้รับผิดชอบ", ""]];
const HC_ST = {
  "Rawmat": ["#0ea5e9", '<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><path d="M3.27 6.96 12 12.01l8.73-5.05M12 22.08V12M16.5 9.4 7.55 4.24"/>', "รับวัตถุดิบ"],
  "จุดเตรียม": ["#f97316", '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>', "เตรียม / ตัดแต่ง"],
  "ห้องเย็น": ["#06b6d4", '<path d="M2 12h20M12 2v20M20 16l-4-4 4-4M4 8l4 4-4 4M16 4l-4 4-4-4M8 20l4-4 4 4"/>', "จัดเก็บแช่เย็น"],
  "ห้องเคมี": ["#8b5cf6", '<path d="M9 3h6M10 3v6.5L4.5 19a2 2 0 0 0 1.7 3h11.6a2 2 0 0 0 1.7-3L14 9.5V3"/><path d="M7 15h10"/>', "ผสม / ปรุง"],
  "บรรจุ": ["#2563eb", '<path d="m16 16 2 2 4-4"/><path d="M21 10V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l2-1.14"/><path d="M3.29 7 12 12l8.71-5M12 22V12"/>', "บรรจุ / ปิดผนึก"],
  "ห้องอิ้ง": ["#64748b", '<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8" rx="1"/>', "พิมพ์รหัส"],
  "Retort&Store": ["#ef4444", '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>', "ฆ่าเชื้อ / พักสินค้า"],
  "Warehouse": ["#10b981", '<path d="M22 8.35V20a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8.35A2 2 0 0 1 3.26 6.5l8-3.2a2 2 0 0 1 1.48 0l8 3.2A2 2 0 0 1 22 8.35Z"/><path d="M6 18h12M6 14h12"/><rect x="6" y="10" width="12" height="12"/>', "คลังสินค้า"]
};
const hcSt = p => HC_ST[p] || ["#475569", '<circle cx="12" cy="12" r="9"/><path d="M12 8v4l3 2"/>', ""];
const hcIcon = (p, sz) => `<svg viewBox="0 0 24 24" width="${sz || 22}" height="${sz || 22}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${hcSt(p)[1]}</svg>`;
const hcLabel = p => (HC.d && HC.d.labels && HC.d.labels[p]) || p;
async function hcLoad(){
  if(HC.busy) return; HC.busy = true;
  try{ HC.d = await api("/api/haccp"); }catch(e){ $("#hcFlow").innerHTML = `<p class="muted-s">โหลดไม่สำเร็จ: ${esc(e.message)}</p>`; }
  finally{ HC.busy = false; }
  if(HC.d) hcDraw();
}
function hcItems(proc){
  const st = {}; ((STATUS && STATUS.zones) || []).forEach(z => (z.items || []).forEach(it => { st[it.id] = it; }));
  const zm = (HC.d && HC.d.zmap) || {}, mine = zm[proc] && zm[proc].length ? new Set(zm[proc]) : null, taken = new Set(Object.values(zm).flat());
  const out = []; ((CFG && CFG.zones) || []).forEach(z => (z.items || []).forEach(it => { if(it.extra) return;
    if(mine ? mine.has(z.id) : (!taken.has(z.id) && (it.proc || "") === proc)) out.push({ z, it, s: st[it.id] || {} }); }));
  return out;
}
function hcDraw(){
  const D = HC.d; if(!D || !CFG) return;
  const steps = D.main, box = $("#hcFlow");
  if(HC.sel && !steps.includes(HC.sel)) HC.sel = null;
  const tot = steps.reduce((a, p) => a + (D.ccp[p] || []).length, 0);
  box.innerHTML = `<div class="hc-bar"><div class="hc-bt"><b>Process Flow</b><span>${steps.length} ขั้นตอน · CCP ${tot} จุด</span></div>
      <div class="hc-leg"><span><i class="s"></i>สายการผลิตหลัก</span>${D.alt.length ? `<span><i class="d"></i>ทางลัด ${D.alt.map(([a, b]) => `${esc(hcLabel(a))} → ${esc(hcLabel(b))}`).join(" · ")}</span>` : ""}<span><em class="cp">CCP</em>จุดควบคุมวิกฤต</span></div></div>
    <div class="hc-canvas"><svg class="hc-svg" aria-hidden="true"></svg><div class="hc-row">${steps.map((p, i) => { const L = hcItems(p), ng = L.filter(r => r.s.issue).length, done = L.filter(r => r.s.checked).length, ccp = (D.ccp[p] || []).length, [col] = hcSt(p), lab = hcLabel(p);
      return `<button type="button" class="hc-box ${HC.sel === p ? "on" : ""}" data-hc="${esc(p)}" style="--c:${col}">
        ${ccp ? `<span class="hc-ccpb" title="จุด CCP ${ccp} จุด">CCP${ccp > 1 ? " ×" + ccp : ""}</span>` : ""}
        <span class="hc-btop"><span class="hc-ic">${hcIcon(p)}</span><span class="hc-step">STEP ${String(i + 1).padStart(2, "0")}</span></span>
        <b>${esc(lab)}</b><small>${esc(lab !== p ? p : hcSt(p)[2])}</small>
        <span class="hc-prog"><i style="width:${L.length ? Math.round(done / L.length * 100) : 0}%"></i></span>
        <span class="hc-m"><em>${L.length} หัวข้อ</em>${ng ? `<em class="ng">⚠ ${ng}</em>` : `<em class="ok">${L.length ? done + "/" + L.length : "–"}</em>`}</span></button>`; }).join("")}</div></div>
    <p class="hc-hint">แตะกล่องเพื่อดูจุด CCP และ Checklist ทั้งหมดของขั้นตอนนั้น · แถบใต้ชื่อ = ตรวจแล้วในรอบนี้</p>`;
  requestAnimationFrame(hcLines); if(HC.sel && $("#hcPop").classList.contains("on")) hcDetail();
}
function hcLines(){
  const cv = document.querySelector("#hcFlow .hc-canvas"), svg = cv && cv.querySelector(".hc-svg"), D = HC.d; if(!svg || !D) return;
  const R = cv.getBoundingClientRect(), vert = innerWidth < 700;
  svg.setAttribute("width", cv.scrollWidth); svg.setAttribute("height", cv.scrollHeight); svg.setAttribute("viewBox", `0 0 ${cv.scrollWidth} ${cv.scrollHeight}`);
  const P = p => { const b = cv.querySelector(`.hc-box[data-hc="${CSS.escape(p)}"]`); if(!b) return null; const r = b.getBoundingClientRect();
    return { x: r.left - R.left + cv.scrollLeft, y: r.top - R.top + cv.scrollTop, w: r.width, h: r.height }; };
  let main = "";
  D.main.forEach((p, i) => { const n = D.main[i + 1]; if(!n) return; const A = P(p), B = P(n); if(!A || !B) return;
    const d = vert ? `M${A.x + A.w / 2} ${A.y + A.h + 2} L${B.x + B.w / 2} ${B.y - 6}` : `M${A.x + A.w + 2} ${A.y + A.h / 2} L${B.x - 6} ${B.y + B.h / 2}`;
    main += `<path d="${d}" class="hc-ln" marker-end="url(#hcArB)"/><path d="${d}" class="hc-flow"/>`; });
  const alt = D.alt.map(([a, b], k) => { const A = P(a), B = P(b); if(!A || !B) return "";
    if(vert){ const x = A.x + A.w + 4, y1 = A.y + A.h / 2, y2 = B.y + B.h / 2, dx = 26 + k * 12;
      return `<path d="M${x} ${y1} C ${x + dx} ${y1}, ${x + dx} ${y2}, ${x + 4} ${y2}" class="hc-alt" marker-end="url(#hcArO)"/>`; }
    const x1 = A.x + A.w / 2, x2 = B.x + B.w / 2, y = A.y - 2, top = Math.max(16, y - 44 - k * 16), mx = (x1 + x2) / 2;
    return `<path d="M${x1} ${y} C ${x1} ${top}, ${x2} ${top}, ${x2} ${y - 4}" class="hc-alt" marker-end="url(#hcArO)"/>
      <g class="hc-altl"><rect x="${mx - 34}" y="${top + 1}" width="68" height="20" rx="10"/><text x="${mx}" y="${top + 15}">ทางลัด</text></g>`; }).join("");
  svg.innerHTML = `<defs><marker id="hcArB" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 1L9 5L0 9z" fill="#2563eb"/></marker>
    <marker id="hcArO" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 1L9 5L0 9z" fill="#f97316"/></marker></defs>` + main + alt;
}
addEventListener("resize", () => { if($("#tab-haccp") && $("#tab-haccp").classList.contains("on")) hcLines(); });
function hcDetail(){
  const p = HC.sel, D = HC.d, el = $("#hcDetail"); if(!el || !p) return;
  const L = hcItems(p), cc = D.ccp[p] || [], i = D.main.indexOf(p), zones = new Map();
  L.forEach(r => { const k = r.z.id; if(!zones.has(k)) zones.set(k, { z: r.z, L: [] }); zones.get(k).L.push(r); });
  const nx = D.main[i + 1], pv = D.main[i - 1], altOut = D.alt.filter(e => e[0] === p).map(e => e[1]), altIn = D.alt.filter(e => e[1] === p).map(e => e[0]);
  const st = r => r.s.issue ? `<span class="pill ng">พบปัญหา</span>` : r.s.noact ? `<span class="pill na">ไม่มีกิจกรรม</span>` : r.s.pending ? `<span class="pill pend">รอแก้ไข</span>` : r.s.checked ? `<span class="pill ok">ตรวจแล้ว</span>` : `<span class="pill">ยังไม่ตรวจ</span>`;
  el.innerHTML = `<div class="hc-dh" style="--c:${hcSt(p)[0]}"><span class="hc-dic">${hcIcon(p, 28)}</span><div><small>STEP ${String(i + 1).padStart(2, "0")} จาก ${D.main.length} · ${esc(hcSt(p)[2])}</small><h3>${esc(p)}</h3>
      <span class="hc-route">${pv || altIn.length ? `จาก ${[pv, ...altIn].filter(Boolean).map(esc).join(" / ")} · ` : ""}${nx || altOut.length ? `ไป ${[nx, ...altOut].filter(Boolean).map(esc).join(" / ")}` : "ขั้นตอนสุดท้าย"}</span></div>
      <span class="sp"></span><button type="button" class="btn sm ghost" data-hcgo="-1" ${pv ? "" : "disabled"}>‹ ก่อนหน้า</button><button type="button" class="btn sm ghost" data-hcgo="1" ${nx ? "" : "disabled"}>ถัดไป ›</button></div>
    <div class="hc-cols">
      <div class="hc-card ccp"><div class="hc-ch"><b>จุด CCP <em>${cc.length}</em></b><span class="sp"></span><button type="button" class="btn sm" data-hcedit>${cc.length ? "✎ แก้ไขจุด CCP" : "+ เพิ่มจุด CCP"}</button></div>
        ${cc.length ? cc.map(c => `<div class="hc-ccp"><div class="hc-ccph"><span>${esc(c.no || "CCP")}</span><b>${esc(c.step || "–")}</b></div>
          <dl>${HC_F.slice(2).filter(([k]) => c[k]).map(([k, l]) => `<dt>${l}</dt><dd>${esc(c[k])}</dd>`).join("")}</dl></div>`).join("")
          : `<div class="hc-empty">ยังไม่ได้กรอกจุด CCP ของขั้นตอนนี้<br><small>กด "+ เพิ่มจุด CCP" เพื่อกรอก (ใช้รหัส)</small></div>`}
        ${(D.notes || {})[p] ? `<div class="hc-note"><b>หมายเหตุ</b><p>${esc(D.notes[p])}</p></div>` : ""}</div>
      <div class="hc-card"><div class="hc-ch"><b>Checklist ของ ${esc(p)} <em>${L.length}</em></b><span class="sp"></span><span class="muted-s">สถานะรอบ ${esc(thDate(CFG.current_round))}</span></div>
        ${L.length ? [...zones.values()].map(g => `<div class="hc-zone"><div class="hc-zh">${esc(zLabel ? zLabel(g.z) : g.z.name)}<small>${g.L.length} หัวข้อ</small></div>
          ${g.L.map(r => `<button type="button" class="hc-it" data-hcit="${esc(r.it.id)}"><span class="no">${esc(r.it.no)}</span><span class="nm">${esc(r.it.name)}${custTag(r.it)}</span>${st(r)}</button>`).join("")}</div>`).join("")
          : `<div class="hc-empty">ยังไม่มีหัวข้อ Checklist ที่ระบุกระบวนการ "${esc(p)}"<br><small>ระบุกระบวนการของหัวข้อได้ที่ แก้ไขหัวข้อ</small></div>`}</div>
    </div>`;
}
function hcClose(){ $("#hcPop").classList.remove("on"); document.body.style.overflow = ""; HC.sel = null; hcDraw(); }
document.addEventListener("keydown", e => { if(e.key === "Escape" && $("#hcPop").classList.contains("on") && !$("#hcEdit").classList.contains("on")) hcClose(); });
async function hcAskPin(){
  if(HC.pin) return HC.pin; const pin = prompt("ใส่รหัสสำหรับแก้ไข HACCP"); if(!pin) return "";
  try{ await api("/api/haccp", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pin, check: 1 }) }); HC.pin = pin; return pin; }
  catch(e){ toast("รหัสไม่ถูกต้อง"); return ""; }
}
function hcEditDraw(list){
  $("#hcEditBody").innerHTML = list.map((c, k) => `<div class="hc-er" data-k="${k}"><div class="hc-erh"><b>จุดที่ ${k + 1}</b><button type="button" class="btn sm ghost" data-hcdel="${k}">ลบ</button></div>
    <div class="hc-eg">${HC_F.map(([f, l, ph]) => `<label class="${["hazard", "limit", "monitor", "action"].includes(f) ? "w" : ""}"><span>${l}</span><textarea data-f="${f}" rows="${["hazard", "limit", "monitor", "action"].includes(f) ? 2 : 1}" placeholder="${esc(ph)}">${esc(c[f] || "")}</textarea></label>`).join("")}</div></div>`).join("")
    + `<button type="button" class="btn ghost hc-add" data-hcadd>+ เพิ่มจุด CCP</button>
    <label class="hc-nt"><span>หมายเหตุของขั้นตอนนี้</span><textarea id="hcNote" rows="2">${esc((HC.d.notes || {})[HC.sel] || "")}</textarea></label>`;
}
function hcEditRead(){ return [...document.querySelectorAll("#hcEditBody .hc-er")].map(r => { const o = { id: (HC.edit[+r.dataset.k] || {}).id }; r.querySelectorAll("[data-f]").forEach(t => { o[t.dataset.f] = t.value; }); return o; }); }
async function hcEditOpen(){
  const pin = await hcAskPin(); if(!pin) return;
  HC.edit = JSON.parse(JSON.stringify(HC.d.ccp[HC.sel] || [])); if(!HC.edit.length) HC.edit.push({});
  $("#hcEditT").textContent = `จุด CCP · ${HC.sel}`; hcEditDraw(HC.edit); $("#hcEdit").classList.add("on");
}
document.addEventListener("click", async e => {
  const t = e.target;
  if(t.closest("#tab-haccp")){
    if(t.closest("[data-hcclose]") || t.id === "hcPop"){ hcClose(); return; }
    const b = t.closest("[data-hc]"); if(b){ HC.sel = b.dataset.hc; $("#hcPop").classList.add("on"); document.body.style.overflow = "hidden"; hcDraw(); $("#hcPop .hc-pb").scrollTop = 0; return; }
    const g = t.closest("[data-hcgo]"); if(g){ const i = HC.d.main.indexOf(HC.sel) + +g.dataset.hcgo; if(HC.d.main[i]){ HC.sel = HC.d.main[i]; hcDraw(); } return; }
    const it = t.closest("[data-hcit]"); if(it){ hcClose(); openSheet(it.dataset.hcit, CFG.current_round); return; }
    if(t.closest("[data-hcedit]")) return hcEditOpen();
  }
  if(t.closest("#hcEdit")){
    if(t.id === "hcEdit" || t.closest("[data-hcx]")){ $("#hcEdit").classList.remove("on"); return; }
    if(t.closest("[data-hcadd]")){ HC.edit = hcEditRead(); HC.edit.push({}); hcEditDraw(HC.edit); return; }
    const dl = t.closest("[data-hcdel]"); if(dl){ HC.edit = hcEditRead(); HC.edit.splice(+dl.dataset.hcdel, 1); hcEditDraw(HC.edit); return; }
    if(t.closest("[data-hcsave]")){
      const list = hcEditRead();
      try{ HC.d = await api("/api/haccp", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pin: HC.pin, step: HC.sel, ccp: list, note: $("#hcNote").value }) });
        $("#hcEdit").classList.remove("on"); toast("บันทึกจุด CCP แล้ว ✓"); hcDraw(); }
      catch(err){ if(/รหัส/.test(err.message)) HC.pin = ""; toast("บันทึกไม่สำเร็จ: " + err.message); }
    }
  }
});
document.querySelector('nav.tabs [data-tab="haccp"]').addEventListener("click", () => { if(HC.d) hcDraw(); hcLoad(); });
