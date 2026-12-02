/* ----- หัวคอลัมน์แบบ Excel: กดแล้วเลือกเรียง / กรองค่า (มีช่องค้นหา) ----- */
const PRP = { k: "", sel: null, q: "" };
function prPopOpen(th){
  const k = th.dataset.prcol, c = prCols().find(y => y.k === k); if(!c) return;
  const vals = new Map(); prFilter(k).forEach(x => { const v = PRV(c, x); vals.set(v, (vals.get(v) || 0) + 1); });
  PRP.k = k; PRP.q = ""; PRP.all = [...vals.entries()].sort((a, b) => a[0].localeCompare(b[0], "th", {numeric: true}));
  PRP.sel = PR.cf && PR.cf[k] ? new Set(PR.cf[k]) : null;
  const pop = $("#prPop"), r = th.getBoundingClientRect();
  pop.hidden = false; pop.style.top = Math.min(innerHeight - 80, r.bottom + 4) + "px"; pop.style.left = Math.max(8, Math.min(innerWidth - 300, r.left)) + "px";
  prPopDraw(c);
  setTimeout(() => { const i = pop.querySelector(".pp-q"); if(i) i.focus(); }, 30);
}
function prPopDraw(c){
  c = c || prCols().find(y => y.k === PRP.k); const q = norm(PRP.q), L = PRP.all.filter(([v]) => !q || norm(v || "(ว่าง)").includes(q));
  const on = v => !PRP.sel || PRP.sel.has(v);
  $("#prPop").innerHTML = `<div class="pp-h"><b>${esc(c.l)}</b><button type="button" class="pp-x" data-pp="x" aria-label="ปิด">✕</button></div>
    <button type="button" class="pp-s ${PR.cs && PR.cs.k === c.k && PR.cs.dir > 0 ? "on" : ""}" data-pp="asc">↑ เรียงจากน้อยไปมาก (ก→ฮ / A→Z / เก่า→ใหม่)</button>
    <button type="button" class="pp-s ${PR.cs && PR.cs.k === c.k && PR.cs.dir < 0 ? "on" : ""}" data-pp="desc">↓ เรียงจากมากไปน้อย (ฮ→ก / Z→A / ใหม่→เก่า)</button>
    <input type="search" class="pp-q" placeholder="ค้นหาในคอลัมน์นี้…" value="${esc(PRP.q)}">
    <label class="pp-all"><input type="checkbox" data-pp="all" ${L.every(([v]) => on(v)) ? "checked" : ""}> เลือกทั้งหมด${q ? " (ที่ค้นเจอ)" : ""}</label>
    <div class="pp-l">${L.slice(0, 400).map(([v, n], i) => `<label><input type="checkbox" data-ppv="${i}" ${on(v) ? "checked" : ""}><span>${v ? esc(v.length > 80 ? v.slice(0, 80) + "…" : v) : "<i>(ว่าง)</i>"}</span><em>${n}</em></label>`).join("") || `<p class="muted-s">ไม่พบ</p>`}${L.length > 400 ? `<p class="muted-s">แสดง 400 จาก ${L.length} ค่า · พิมพ์ค้นหาเพื่อหาค่าที่ต้องการ</p>` : ""}</div>
    <div class="pp-f"><button type="button" class="btn ghost sm" data-pp="clr">ล้างตัวกรอง</button><button type="button" class="btn sm" data-pp="ok">ตกลง</button></div>`;
  PRP.vis = L;
}
function prPopClose(){ $("#prPop").hidden = true; }
$("#prBody").addEventListener("click", e => { const th = e.target.closest("[data-prcol]"); if(th){ e.stopPropagation(); prPopOpen(th); return; }
  if(e.target.closest("[data-prclr]")){ PR.cf = {}; PR.cs = null; prDraw(); }
  if(e.target.closest("[data-prmore]")){ PR.lim = (PR.lim || 400) + 400; prDraw(); } }, true);
$("#prPop").addEventListener("input", e => { if(e.target.classList.contains("pp-q")){ PRP.q = e.target.value; const pos = e.target.selectionStart; prPopDraw(); const i = $("#prPop .pp-q"); i.focus(); i.setSelectionRange(pos, pos); } });
$("#prPop").addEventListener("change", e => { const t = e.target;
  if(t.dataset.pp === "all"){ const vis = PRP.vis.map(([v]) => v); if(!PRP.sel) PRP.sel = new Set(PRP.all.map(([v]) => v)); vis.forEach(v => t.checked ? PRP.sel.add(v) : PRP.sel.delete(v)); prPopDraw(); return; }
  if(t.dataset.ppv != null){ const v = PRP.vis[+t.dataset.ppv][0]; if(!PRP.sel) PRP.sel = new Set(PRP.all.map(([x]) => x)); t.checked ? PRP.sel.add(v) : PRP.sel.delete(v); prPopDraw(); } });
$("#prPop").addEventListener("click", e => { const b = e.target.closest("[data-pp]"); if(!b || b.tagName === "INPUT") return; const a = b.dataset.pp;
  if(a === "x") return prPopClose();
  if(a === "asc" || a === "desc"){ PR.cs = {k: PRP.k, dir: a === "asc" ? 1 : -1}; prPopClose(); return prDraw(); }
  PR.cf = PR.cf || {};
  if(a === "clr"){ delete PR.cf[PRP.k]; prPopClose(); return prDraw(); }
  if(a === "ok"){ if(!PRP.sel || PRP.sel.size === PRP.all.length) delete PR.cf[PRP.k]; else PR.cf[PRP.k] = PRP.sel; prPopClose(); prDraw(); } });
document.addEventListener("mousedown", e => { if(!$("#prPop").hidden && !e.target.closest("#prPop") && !e.target.closest("[data-prcol]")) prPopClose(); });
addEventListener("keydown", e => { if(e.key === "Escape" && !$("#prPop").hidden){ prPopClose(); e.stopPropagation(); } }, true);

/* ----- หน้า Present แบบตาราง: ล็อกหน้า ให้เลื่อนเฉพาะในตาราง (หัวตารางค้างไว้) ----- */
function prFit(){
  const on = curTab() === "check" && $("#tab-check").dataset.pg === "present" && PR.view !== "slide" && !prCardMode(), tw = $("#prBody .pr-tw");
  if(!on || !tw){ document.documentElement.classList.remove("prlock"); if(tw) tw.style.height = ""; return; }
  const navH = innerWidth < 700 ? (document.querySelector("nav.tabs") || {}).offsetHeight || 0 : 0;
  scrollTo(0, 0); document.documentElement.classList.add("prlock");
  const h = Math.floor(innerHeight - tw.getBoundingClientRect().top - navH - 12);
  if(h < 260){ document.documentElement.classList.remove("prlock"); tw.style.height = ""; return; }  // จอเตี้ยมาก: ให้เลื่อนทั้งหน้าแทน
  tw.style.height = h + "px";
}
addEventListener("resize", () => { clearTimeout(prFit.t); prFit.t = setTimeout(prFit, 120); });
document.querySelectorAll("nav.tabs button").forEach(b => b.addEventListener("click", () => setTimeout(prFit, 0)));

/* ----- มือถือ: แสดงเป็นการ์ด มีช่องกรอก (QC: ผู้รับแจ้ง / Supervisor · PD: ตอบกลับ) แทนตาราง ----- */
const prCardMode = () => innerWidth < 820;
function prCardHtml(x, i){
  const d = x.pdr || {}, ng = isNG(x), im = prImgs(x), isPD = ME && ME.dept === "PD", isQC = ME && ME.dept === "QC";
  const f = (k, l, sub, type) => { const v = k.startsWith("x:") ? (((d.extra || []).find(e => e.k === k.slice(2))) || {}).v || "" : d[k] || "";
    return `<label class="pcd-l">${esc(l)}${sub ? ` <small>${esc(sub)}</small>` : ""}${type === "date" ? `<input type="date" data-pcdk="${esc(k)}" value="${esc(v)}">` : type === "line" ? `<input type="text" data-pcdk="${esc(k)}" maxlength="300" value="${esc(v)}">` : `<textarea rows="2" data-pcdk="${esc(k)}">${esc(v)}</textarea>`}</label>`; };
  return `<div class="pcd ${ng ? "ng" : "ok"}" data-pcd="${i}">
    <div class="pcd-h"><span class="pill ${ng ? "ng" : x.status === NO_ACT ? "na" : "ok"}">${esc(x.status || "พบปัญหา")}</span><span class="pcd-m">${thDate((x.at || x.round).slice(0, 10))} ${hm(x.at)} น.${x.shift ? ` · ${esc(x.shift)}` : ""}</span>
      <button type="button" class="pr-eye" data-pri="${i}" aria-label="ดูแบบขยาย"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12Z"/><circle cx="12" cy="12" r="3"/></svg></button></div>
    <b class="pcd-t">${esc(prTitle(x))}</b><small class="pcd-z">${esc([x.plant, x.zone, x.proc].filter(Boolean).join(" · "))} · ผู้ตรวจ ${esc(x.inspector)}</small>
    ${x.note ? `<p class="pcd-n">${esc(x.note)}</p>` : ""}
    ${im.length ? `<div class="thumbs pcd-ph">${im.map(m => `<div><img src="${m.thumb}" data-full="${m.url}" loading="lazy" alt=""></div>`).join("")}</div>` : ""}
    ${x.cause || x.action ? `<div class="pcd-qc">${x.cause ? `<p><b>สาเหตุ:</b> ${esc(x.cause)}</p>` : ""}${x.action ? `<p><b>การแก้ไข:</b> ${esc(x.action)}</p>` : ""}</div>` : ""}
    ${ng ? (isQC ? `<div class="pcd-f qc"><div class="pcd-ft">ผู้รับแจ้ง / PD Supervisor</div>
        <label class="pcd-l">ผู้รับแจ้ง <b class="req">*</b> <small>แจ้งปัญหานี้ให้ใคร · ต้องกรอก</small><input type="text" list="inspList" data-pcdw="notify_to" maxlength="120" value="${esc(x.notify_to || "")}" placeholder="พิมพ์ชื่อ หรือเลือก"></label>
        <label class="pcd-l">PD Supervisor <b class="req">*</b> <small>ผู้ดูแลพื้นที่ฝ่ายผลิต · ต้องกรอก</small><input type="text" list="inspList" data-pcdw="supervisor" maxlength="120" value="${esc(x.supervisor || "")}" placeholder="พิมพ์ชื่อ หรือเลือก"></label>
        <button type="button" class="btn pcd-save" data-pcdwho="${i}">บันทึก</button></div>`
      : `<div class="pcd-who"><span>ผู้รับแจ้ง: <b>${esc(x.notify_to || "–")}</b></span><span>PD Supervisor: <b>${esc(x.supervisor || "–")}</b></span></div>`) : ""}
    ${ng ? (isPD ? `<div class="pcd-f pd"><div class="pcd-ft">การตอบกลับของ PD ${prStateTag(x)}</div>
        ${PDR_F.map(([k, l, sub]) => f(k, l, sub)).join("")}${f("noti_no", "Noti No", "", "line")}${f("due", "Due date", "", "date")}
        ${pdrExtraDefs(d).map(e => f("x:" + e.label, e.label, e.hint, e.type)).join("")}
        <button type="button" class="btn pcd-save" data-pcdpd="${i}">บันทึกคำตอบ</button></div>`
      : `<div class="pcd-pdr"><div class="pcd-ft">การตอบกลับของ PD ${prStateTag(x)}</div>${pdrEmpty(d) ? `<p class="muted-s">ยังไม่มีการตอบกลับ</p>` : pdrReadHtml(d, true)}</div>`) : ""}
  </div>`;
}
function prDrawCards(L){
  const lim = PR.lim || 400, LV = L.slice(0, lim);
  $("#prBody").innerHTML = `<div class="pcd-list">${LV.map((x, i) => prCardHtml(x, i)).join("")}</div>${L.length > lim ? `<div class="pr-more"><button type="button" class="btn ghost sm" data-prmore="1">แสดงเพิ่ม (แสดง ${lim} จาก ${L.length})</button></div>` : ""}`;
  document.documentElement.classList.remove("prlock");
}
$("#prBody").addEventListener("click", async e => {
  const bw = e.target.closest("[data-pcdwho]"), bp = e.target.closest("[data-pcdpd]"); if(!bw && !bp) return;
  const b = bw || bp, i = +(bw ? bw.dataset.pcdwho : bp.dataset.pcdpd), x = PR.rows[i], card = b.closest(".pcd"); if(!x) return;
  b.disabled = true; const t0 = b.textContent; b.textContent = "กำลังบันทึก…";
  try{
    if(bw){ const body = {}; card.querySelectorAll("[data-pcdw]").forEach(inp => { body[inp.dataset.pcdw] = inp.value.trim(); });
      const r = await api(`/api/submissions/${x.sid}/who`, {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify(body)});
      x.notify_to = r.notify_to; x.supervisor = r.supervisor; }
    else { const body = {extra: []}; card.querySelectorAll("[data-pcdk]").forEach(inp => { const k = inp.dataset.pcdk, v = inp.value.trim(); if(k.startsWith("x:")){ if(v) body.extra.push({k: k.slice(2), v}); } else body[k] = v; });
      const r = await api(`/api/submissions/${x.sid}/pdreply`, {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify(body)});
      x.pdr = r.pdr || {}; }
    toast("บันทึกแล้ว ✓"); card.outerHTML = prCardHtml(x, i); setTimeout(loadNotif, 300);
  }catch(err){ toast(err.message, true); b.disabled = false; b.textContent = t0; }
});
{ let wasCard = null; addEventListener("resize", () => { const m = prCardMode(); if(wasCard !== null && m !== wasCard && PR.data && $("#tab-check").dataset.pg === "present") prDraw(); wasCard = m; }); }

