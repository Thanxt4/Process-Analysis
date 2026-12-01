/* ---------- ถาม-ตอบ / ความคิดเห็น ในแต่ละหัวข้อ Checklist ---------- */
const CM = { sum: {}, open: [], threads: [], area: "", kind: store.get("pc_cmkind", "c") };
const CM_IC = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1.1-4.6A8 8 0 1 1 21 12Z"/></svg>`;
const cmMine = x => { const a = (getMyName() || "").trim().replace(/\s+/g, " ").toLowerCase(); return !!a && a === String(x.by || "").trim().replace(/\s+/g, " ").toLowerCase(); };
const cmAt = ms => { const d = new Date(ms); return `${bizDM(ms)} ${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")} น.`; };
async function loadCmSummary(){
  return;  // ความคิดเห็นถูกแทนที่ด้วยส่วนตอบกลับของ PD แล้ว
  let r; try{ r = await api("/api/comments/summary"); }catch{ return; }
  const sig = JSON.stringify(r); if(sig === loadCmSummary.sig) { cmDecorate(); return; } loadCmSummary.sig = sig;
  CM.sum = r.items || {}; CM.open = r.open || [];
  cmDecorate(); renderCmOpen();
}
// ป้ายจำนวนความคิดเห็น/คำถามรอตอบ ต่อท้ายชื่อหัวข้อในทุกรายการ
function cmDecorate(){
  document.querySelectorAll("#tab-form .item[data-a], #tab-check .item[data-a], #tab-check .crow[data-a]").forEach(el => {
    const s = CM.sum[el.dataset.a], b = el.classList.contains("crow") ? el.querySelector(".t") : (el.querySelector(".t b") || el.querySelector("b")); if(!b) return;
    let t = b.querySelector(".cmb");
    if(!s || !s.n){ if(t) t.remove(); return; }
    if(!t){ t = document.createElement("span"); t.className = "cmb"; b.appendChild(t); }
    const key = s.n + ":" + s.open; if(t.dataset.v === key) return;  // ไม่แตะ DOM ถ้าไม่เปลี่ยน (กันวนซ้ำกับตัวเฝ้าดู)
    t.dataset.v = key; t.classList.toggle("q", s.open > 0); t.title = s.open ? `คำถามรอตอบ ${s.open}` : `ความคิดเห็น ${s.n}`;
    t.innerHTML = CM_IC + (s.open ? `รอตอบ ${s.open}` : s.n);
  });
}
{ let tm = 0; const mo = new MutationObserver(() => { clearTimeout(tm); tm = setTimeout(cmDecorate, 60); });
  ["#tab-form", "#tab-check"].forEach(q => { const el = $(q); if(el) mo.observe(el, {childList: true, subtree: true}); }); }
function renderCmOpen(){
  const L = CM.open, open = store.get("pc_cmopen", "1") === "1";
  $("#cmOpen").innerHTML = L.length ? `<details class="card cmopen" id="cmOpenBox" ${open ? "open" : ""}><summary><b>คำถามรอตอบในหัวข้อ Checklist</b><span class="ct">${L.length}</span></summary>
    ${L.slice(0, 30).map(q => `<button type="button" class="cmq" data-cma="${esc(q.area_id)}" data-cmid="${q.id}"><b>${esc(q.no)} ${esc(q.name)}</b><small>${esc(q.zone)} · ${esc(q.by)} · ${cmAt(q.at)}</small><p>${esc(q.text)}</p></button>`).join("")}</details>` : "";
  const box = $("#cmOpenBox"); if(box) box.ontoggle = () => store.set("pc_cmopen", box.open ? "1" : "0");
}
$("#cmOpen").addEventListener("click", async e => { const b = e.target.closest("[data-cma]"); if(!b) return;
  await openSheet(b.dataset.cma, CFG.current_round); setTimeout(() => { const el = document.querySelector(`[data-cmt="${b.dataset.cmid}"]`) || $("#cmWrap"); el.scrollIntoView({behavior: "smooth", block: "center"}); }, 350); });
async function renderCm(areaId){
  CM.area = areaId; return;  // เลิกใช้ความคิดเห็นในหน้ากรอก (เปลี่ยนเป็นตอบกลับของ PD)
  CM.area = areaId; CM.threads = []; drawCm(true);
  try{ const r = await api(`/api/comments?area=${encodeURIComponent(areaId)}`); if(CM.area !== areaId) return; CM.threads = r.threads || []; }catch(err){ $("#cmWrap").innerHTML = `<p class="note">โหลดถาม-ตอบไม่ได้: ${esc(err.message)}</p>`; return; }
  drawCm();
}
function cmUpdateSum(){
  const n = CM.threads.reduce((a, t) => a + 1 + t.replies.length, 0), open = CM.threads.filter(t => t.open).length;
  if(n) CM.sum[CM.area] = {n, open, last: Date.now()}; else delete CM.sum[CM.area];
  CM.open = CM.open.filter(q => q.area_id !== CM.area).concat(CM.threads.filter(t => t.open).map(t => { const it = findItem(CM.area) || {}; return {id: t.id, area_id: CM.area, no: it.no || "", name: it.name || "", zone: it.zone || "", text: t.text, by: t.by, at: t.at}; })).sort((a, b) => b.at - a.at);
  cmDecorate(); renderCmOpen();
}
function drawCm(loading){
  setTimeout(drawIg, 0);
  const T = CM.threads, n = T.reduce((a, t) => a + 1 + t.replies.length, 0), open = T.filter(t => t.open).length;
  const j = $("#shCm"); j.hidden = true;  // ไม่แสดงปุ่มถาม-ตอบใต้ชื่อหัวข้อ (ดูความคิดเห็นใต้ผลตรวจแต่ละรายการแทน)
  const head = `<h4>${CM_IC.replace("<svg", '<svg width="18" height="18"')}ถาม-ตอบ / ความคิดเห็น${n ? ` (${n})` : ""}</h4>`;
  if(loading){ $("#cmWrap").innerHTML = head + `<p class="note">กำลังโหลด…</p>`; return; }
  const one = (x, isRep) => `<div class="cmh"><b>${nmd(x.by)}</b><span>${cmAt(x.at)}</span>${x.round && x.round !== CFG.current_round ? `<span>· รอบ ${thDate(x.round)}</span>` : ""}</div><p class="cmx">${esc(x.text)}</p>${cmPhotos(x)}`;
  const L0 = T.filter(t => !t.sid);
  $("#cmWrap").innerHTML = head.replace("ถาม-ตอบ / ความคิดเห็น", "ความคิดเห็นทั่วไปของหัวข้อ (ก่อนอัปเดต)") + (L0.length ? L0.map(t => {
    const st = t.question ? (t.closed ? `<span class="cmk cl">ปิดแล้ว</span>` : t.replies.length ? `<span class="cmk ok">ตอบแล้ว</span>` : `<span class="cmk wait">รอตอบ</span>`) : "";
    return `<div class="cmth ${t.open ? "open" : ""}" data-cmt="${t.id}"><div class="cmh"><span class="cmk ${t.question ? "q" : "c"}">${t.question ? "คำถาม" : "ความคิดเห็น"}</span>${st}</div>${one(t)}
      ${t.replies.map(r => `<div class="cmr">${one(r, true)}<div class="cma">${cmMine(r) ? `<button type="button" class="del" data-cmdel="${r.id}">ลบ</button>` : ""}</div></div>`).join("")}
      <div class="cma"><button type="button" data-cmrep="${t.id}">ตอบ</button>${t.question ? `<button type="button" data-cmclose="${t.id}" data-v="${t.closed ? 0 : 1}">${t.closed ? "เปิดคำถามอีกครั้ง" : "ปิดคำถาม"}</button>` : ""}${cmMine(t) && !t.deleted ? `<button type="button" class="del" data-cmdel="${t.id}">ลบ</button>` : ""}</div>
      <div class="cmrep" id="cmrep-${t.id}"><textarea maxlength="1000" placeholder="พิมพ์คำตอบ…"></textarea><button type="button" class="btn sm" data-cmsend="${t.id}">ส่งคำตอบ</button></div></div>`; }).join("")
    : `<p class="note" style="margin:0 0 10px">ยังไม่มีความคิดเห็นในหัวข้อนี้ · ถามหรือฝากข้อมูลให้ทีมได้ด้านล่าง</p>`)
    + `<p class="note" style="margin:0">ความคิดเห็นใหม่ ให้พิมพ์ใต้ผลตรวจแต่ละรายการด้านบน</p>`;
}
async function cmPost(body){
  const by = getMyName(); if(!by){ toast("ตั้งชื่อผู้ใช้ก่อน", true); openNameBox(); return false; }
  try{ const r = await api("/api/comments", {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({...body, area_id: CM.area, by, round: sheetItem ? sheetItem.round : ""})});
    CM.threads = r.threads; drawCm(); cmUpdateSum(); setTimeout(loadNotif, 300); return true; }
  catch(err){ toast(err.message, true); return false; }
}
$("#shCm").onclick = () => { const t = CM.threads.find(x => x.open) || CM.threads[CM.threads.length - 1]; const el = t && t.sid ? document.querySelector(`.igc[data-igsid="${t.sid}"]`) : $("#cmWrap"); if(t && t.sid) IG.open.add(t.sid), drawIg(); (el || $("#prevWrap")).scrollIntoView({behavior: "smooth", block: "center"}); };
$("#cmWrap").addEventListener("igact", e => cmAct(e.detail));
$("#cmWrap").addEventListener("click", e => { const b = e.target.closest("button"); if(b) cmAct(b); });
async function cmAct(b){
  if(b.dataset.k){ CM.kind = b.dataset.k; store.set("pc_cmkind", CM.kind); const t = $("#cmText").value; drawCm(); $("#cmText").value = t; $("#cmText").focus(); return; }
  if(b.id === "cmSend"){ const t = $("#cmText").value.trim(); if(!t){ $("#cmText").focus(); return; } b.disabled = true; if(await cmPost({text: t, question: CM.kind === "q"})) toast(CM.kind === "q" ? "ส่งคำถามแล้ว" : "ส่งความคิดเห็นแล้ว"); else b.disabled = false; return; }
  if(b.dataset.cmrep){ const box = $(`#cmrep-${b.dataset.cmrep}`); box.classList.toggle("on"); if(box.classList.contains("on")) box.querySelector("textarea").focus(); return; }
  if(b.dataset.cmsend){ const ta = $(`#cmrep-${b.dataset.cmsend} textarea`), t = ta.value.trim(); if(!t){ ta.focus(); return; } b.disabled = true; if(await cmPost({text: t, parent: b.dataset.cmsend})) toast("ส่งคำตอบแล้ว"); else b.disabled = false; return; }
  if(b.dataset.cmclose){ try{ const r = await api(`/api/comments/${b.dataset.cmclose}/close`, {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({closed: b.dataset.v === "1", by: getMyName()})}); CM.threads = r.threads; drawCm(); cmUpdateSum(); }catch(err){ toast(err.message, true); } return; }
  if(b.dataset.cmdel){ if(!confirm("ลบความคิดเห็นของคุณ?")) return;
    try{ const r = await api(`/api/comments/${b.dataset.cmdel}?by=${encodeURIComponent(getMyName())}`, {method: "DELETE"}); CM.threads = r.threads; drawCm(); cmUpdateSum(); toast("ลบแล้ว"); }catch(err){ toast(err.message, true); } }
}

/* ---------- ความคิดเห็นใต้แต่ละผลตรวจ (แบบ Instagram): ปุ่ม 💬 · ความคิดเห็นล่าสุด · ช่องพิมพ์ ---------- */
const IG = { open: new Set(), reply: {}, ph: {}, txt: {} };  // ph = รูปที่แนบรอส่ง · txt = ข้อความที่พิมพ์ค้าง (คงไว้ตอนวาดใหม่)
function drawIg(){
  if(!sheetItem || CM.area !== sheetItem.id) return;
  igKeep();
  document.querySelectorAll("#prevWrap .igc[data-igsid]").forEach(box => {
    const sid = box.dataset.igsid, T = CM.threads.filter(t => t.sid === sid), n = T.reduce((a, t) => a + 1 + t.replies.length, 0);
    const wait = T.filter(t => t.open).length, all = IG.open.has(sid), show = all ? T : T.slice(-2), rp = IG.reply[sid];
    const line = (x, top) => x.deleted ? `<div class="igl del" data-cid="${x.id}"><p><i>ความคิดเห็นนี้ถูกลบโดยผู้เขียน</i></p></div>` : `<div class="igl ${top ? "" : "rep"}" data-cid="${x.id}"><p><b>${nmd(x.by)}</b> ${top && x.question ? `<span class="cmk ${x.closed ? "cl" : x.parent || (T.find(t => t.id === x.id) || {}).replies?.length ? "ok" : "wait"}">${x.closed ? "ปิดแล้ว" : (T.find(t => t.id === x.id) || {}).replies?.length ? "ตอบแล้ว" : "คำถาม · รอตอบ"}</span> ` : ""}${mtext(x.text)}</p>${cmPhotos(x)}
      <div class="igm"><span>${cmAt(x.at)}</span>${top ? `<button type="button" data-igrep="${x.id}" data-n="${esc(x.by)}">ตอบกลับ</button>` : ""}${top && x.question ? `<button type="button" data-cmclose="${x.id}" data-v="${x.closed ? 0 : 1}">${x.closed ? "เปิดคำถาม" : "ปิดคำถาม"}</button>` : ""}${cmMine(x) ? `<button type="button" class="del" data-cmdel="${x.id}">ลบ</button>` : ""}</div></div>`;
    box.innerHTML = `<div class="igbar"><button type="button" class="igbtn ${wait ? "q" : ""}" data-igtog="${sid}">${CM_IC}${n ? `${n} ความคิดเห็น${wait ? ` · รอตอบ ${wait}` : ""}` : "แสดงความคิดเห็น"}</button></div>
      ${!all && T.length > 2 ? `<button type="button" class="igmore" data-igtog="${sid}">ดูความคิดเห็นทั้งหมด ${n} รายการ</button>` : ""}
      ${(all || T.length) ? show.map(t => line(t, true) + t.replies.map(r => line(r, false)).join("")).join("") : ""}
      ${all || T.length || IG.open.has(sid) ? `<div class="igin">${rp ? `<div class="igto">ตอบกลับ <b>${esc(rp.n)}</b> <button type="button" data-igcancel="${sid}">ยกเลิก</button></div>` : ""}
        ${igPvHtml(sid)}
        <div class="igrow"><input type="text" maxlength="1000" placeholder="${rp ? `ตอบกลับ ${esc(rp.n)}…` : "เพิ่มความคิดเห็น…"}" data-igtext="${sid}" value="${esc(IG.txt[sid] || "")}">
        <label class="igph" title="แนบรูป (เลือกได้หลายรูป · วางรูปจากคลิปบอร์ดได้)"><input type="file" accept="image/*" multiple data-igfile="${sid}" hidden><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3.5"/></svg></label>
        <button type="button" class="igat" data-tagbtn title="แท็กชื่อ (ดูใครออนไลน์)">@</button>${rp ? "" : `<button type="button" class="igq ${IG.q === sid ? "on" : ""}" data-igq="${sid}" title="ตั้งเป็นคำถาม (รอคำตอบ)">ถาม?</button>`}<button type="button" class="igsend" data-igsend="${sid}">ส่ง</button></div></div>` : ""}`;
  });
  // ความคิดเห็นเก่าที่ไม่ได้ผูกกับผลตรวจ (ก่อนอัปเดต) ยังแสดงด้านล่างเหมือนเดิม
  const legacy = CM.threads.filter(t => !t.sid);
  $("#cmWrap").hidden = !legacy.length;
}
/* รูปในความคิดเห็น: อัปโหลดทันทีที่เลือก/วาง → ส่งพร้อมข้อความ (ส่งรูปอย่างเดียวก็ได้) */
const CMPH_MAX = 6;
function cmPhotos(x){ const P = x.photos || []; return P.length ? `<div class="thumbs cmph">${P.map(f => `<div><img src="/t/${esc(f)}" data-full="/uploads/${esc(f)}" loading="lazy" alt=""></div>`).join("")}</div>` : ""; }
function igPvHtml(sid){ const L = IG.ph[sid] || []; if(!L.length) return "";
  return `<div class="igpv">${L.map((p, k) => p.f ? `<div><img src="/t/${esc(p.f)}" alt=""><button type="button" data-igphrm="${k}" aria-label="เอารูปออก">×</button></div>` : `<div class="up"><span>กำลังอัปโหลด…</span></div>`).join("")}</div>`; }
function igKeep(){ document.querySelectorAll("[data-igtext]").forEach(i => { IG.txt[i.dataset.igtext] = i.value; }); }
function igRedraw(sid){ igKeep(); const a = document.activeElement, foc = a && a.dataset && a.dataset.igtext; drawIg(); if(foc){ const i = document.querySelector(`[data-igtext="${foc}"]`); if(i){ i.focus(); i.setSelectionRange(i.value.length, i.value.length); } } }
async function igAddPhotos(sid, files){
  files = files.filter(f => /^image\//.test(f.type)); if(!files.length) return;
  const L = IG.ph[sid] = IG.ph[sid] || [], room = CMPH_MAX - L.length;
  if(room <= 0){ toast(`แนบได้สูงสุด ${CMPH_MAX} รูปต่อความคิดเห็น`, true); return; }
  if(files.length > room){ toast(`แนบได้อีก ${room} รูป (สูงสุด ${CMPH_MAX})`, true); files = files.slice(0, room); }
  IG.open.add(sid);
  await Promise.all(files.map(async f => { const slot = {f: ""}; L.push(slot); igRedraw(sid);
    try{ const fd = new FormData(); fd.append("file", await compress(f)); const r = await api("/api/comments/photo", {method: "POST", body: fd}); slot.f = r.file; }
    catch(err){ L.splice(L.indexOf(slot), 1); toast("แนบรูปไม่สำเร็จ: " + err.message, true); }
    igRedraw(sid); }));
}
async function igSend(sid, box){
  const inp = box.querySelector(`[data-igtext="${sid}"]`), t = inp.value.trim(), L = IG.ph[sid] || [];
  if(L.some(p => !p.f)){ toast("รอให้รูปอัปโหลดเสร็จก่อน", true); return; }
  const photos = L.map(p => p.f); if(!t && !photos.length){ inp.focus(); return; }
  const rp = IG.reply[sid], ok = await cmPost(rp ? {text: t, parent: rp.id, photos} : {text: t, sid, question: IG.q === sid, photos});
  if(ok){ inp.value = ""; delete IG.reply[sid]; delete IG.ph[sid]; delete IG.txt[sid]; IG.q = ""; IG.open.add(sid); drawIg(); }
}
$("#prevWrap").addEventListener("change", e => { const i = e.target.closest("[data-igfile]"); if(!i) return; const fs = [...i.files]; i.value = ""; igAddPhotos(i.dataset.igfile, fs); });
$("#prevWrap").addEventListener("paste", e => { const i = e.target.closest("[data-igtext]"); if(!i) return;
  const fs = [...(e.clipboardData && e.clipboardData.files || [])].filter(f => /^image\//.test(f.type)); if(fs.length){ e.preventDefault(); igAddPhotos(i.dataset.igtext, fs); } });
$("#prevWrap").addEventListener("click", e => {
  const b = e.target.closest(".igc button"); if(!b) return; e.stopPropagation();
  const box = b.closest(".igc"), sid = box.dataset.igsid, d = b.dataset;
  if(d.igtog){ if(IG.open.has(sid)) IG.open.delete(sid); else IG.open.add(sid); drawIg(); const i = document.querySelector(`[data-igtext="${sid}"]`); if(i && IG.open.has(sid)) i.focus(); }
  else if(d.igrep){ IG.reply[sid] = {id: d.igrep, n: d.n}; IG.open.add(sid); drawIg(); document.querySelector(`[data-igtext="${sid}"]`).focus(); }
  else if(d.igcancel){ delete IG.reply[sid]; drawIg(); }
  else if(d.igq){ IG.q = IG.q === sid ? "" : sid; const keep = box.querySelector("input").value; drawIg(); const i = document.querySelector(`[data-igtext="${sid}"]`); i.value = keep; i.focus(); }
  else if(d.igsend) igSend(sid, box);
  else if(d.igphrm != null){ (IG.ph[sid] || []).splice(+d.igphrm, 1); igRedraw(sid); }
  else if(d.cmclose || d.cmdel) $("#cmWrap").dispatchEvent(new CustomEvent("igact", {detail: b}));
}, true);
$("#prevWrap").addEventListener("keydown", e => { const i = e.target.closest("[data-igtext]"); if(i && e.key === "Enter"){ e.preventDefault(); igSend(i.dataset.igtext, i.closest(".igc")); } });

