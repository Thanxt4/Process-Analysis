/* ---------- log form ---------- */
function newDraft() {
  const t = nowHM();
  return { id: uid("p"), bd: 1, date: todayISO(), time: t, shift: shiftOf(t), plant: (lsGet("rt_last", {}) || {}).plant || "", retort: "", program: "", programDoc: "", product: "", batch: "", category: "", cause: "", causeOther: "", values: {}, duration: "", detail: "", action: "", impact: "none", photos: [], by: S.user, createdAt: Date.now(), cats: [], pc: {} };
}
function retortList() {
  const seen = {}; Object.values(S.items).sort((a, b) => b.createdAt - a.createdAt).forEach(x => { if (x.retort) seen[x.retort] = (seen[x.retort] || 0) + 1; });
  const fromCfg = (S.config.retorts || []).length ? S.config.retorts : DEFAULT_RETORTS;
  return [...new Set([...fromCfg, ...Object.keys(seen)])].sort(byRetort).slice(0, 40);
}
function stepHead(d) {
  const st = S.step; const names = (d.cats || []).map(id => catById(id)?.name).filter(Boolean);
  const vals = [`${d.time} ${d.shift}`, d.plant, d.retort, names.length > 1 ? `${names.length} ปัญหา` : names[0] || "", ""];
  return `<div class="steps">${U.steps.map((l, i) => { const k = i + 1; const v = vals[i]; const cls = k === st ? "on" : k < st ? "done" : "";
    return `<button class="st ${cls}" ${k < st ? `data-step="${k}"` : "disabled"}><span class="no">${k < st ? I("check") : k}</span><span class="tx"><small>${l}</small>${k < st && v ? `<b>${esc(v)}</b>` : ""}</span></button>`; }).join("")}</div>
    <div class="stepbar" aria-hidden="true"><i style="width:${Math.round(st / U.steps.length * 100)}%"></i></div>`;
}
/* รูปที่ตะแคง/กลับหัวใน Process Deviation: เซิร์ฟเวอร์ให้ AI ตรวจแล้วสร้างไฟล์ที่ตั้งตรง → ORIENT[เดิม] = ไฟล์ตั้งตรง ใช้แสดงแทนทุกที่ */
const ORIENT = {}, ORQ = { t: 0, n: 0 };
const photoUrl = f => "/api/retort/photo/" + encodeURIComponent(ORIENT[f] || f);
const pdPhotoFns = x => { const v = x.values || {}, sh = x.pdSheet || {};
  return [...(x.photos || []), ...[v.ir_pdrep, v.ir_pdgraph, sh.photo_rep, sh.photo_graph].flatMap(s => typeof phList === "function" ? phList(s).map(e => phParse(e).fn) : []), ...String(sh.photos || "").split(",")].filter(Boolean); };
async function orientSync(fns, again) {
  fns = [...new Set(fns.filter(Boolean))]; if (!fns.length) return;
  let r; try { r = await jpost("/api/retort/photo/orient", { fns }); } catch { return; }
  const ch = Object.entries(r.map || {}).filter(([a, b]) => ORIENT[a] !== b);
  ch.forEach(([a, b]) => { ORIENT[a] = b; const ea = encodeURIComponent(a), eb = encodeURIComponent(b);
    document.querySelectorAll(`img[src*="${ea}"]`).forEach(im => { im.src = im.getAttribute("src").split(ea).join(eb); }); });
  clearTimeout(ORQ.t);
  if (r.pending) { ORQ.n = again ? ORQ.n + 1 : 0; if (ORQ.n < 15) ORQ.t = setTimeout(() => orientSync(fns, true), 6000); }
}
const orientSoon = fns => { clearTimeout(ORQ.s); ORQ.s = setTimeout(() => orientSync(fns), 500); };
const orientPD = items => orientSync(items.filter(x => isPD(x) || x.pdSheet).flatMap(pdPhotoFns));
const thumbUrl = f => photoUrl(f) + "?w=1";  // รูปย่อ (เร็วกว่ารูปเต็มหลายเท่า) · กดดูรูปใหญ่ยังเป็นรูปเต็ม
function catHead(d, changeStep) {
  const cs = (d.cats || []).map(catById).filter(Boolean); if (!cs.length) return ""; const G = grpOf(cs[0]);
  return `<div class="catsel" style="--gc:${G.color}"><span class="gic">${I(G.icon)}</span><div><small>${dmy(d.date)} ${esc(d.time)} กะ ${d.shift} · ${esc(d.plant)} · ${esc(d.retort)}${cs.length > 1 ? ` · <b class="ncat">${cs.length} ปัญหา</b>` : ""}</small><b>${cs.map(c => esc(c.name)).join(" · ")}</b></div><button class="ghost sm" ${changeStep}>เปลี่ยน</button></div>`;
}
/* ปัญหาที่เลือกใน 1 หม้อ (เลือกได้หลายปัญหา) · d.category = ปัญหาแรก (ใช้กับโค้ดเดิม) */
function setCats(d, ids) { d.cats = ids; d.category = ids[0] || ""; d.pc = d.pc || {}; ids.forEach(id => { d.pc[id] = d.pc[id] || { cause: "", action: "" }; }); }
