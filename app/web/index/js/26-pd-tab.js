/* ---------- แท็บ PD: ใส่เลข Noti / เลขเคส → เห็นเคส → ถ่ายรูป → ปิดเคส ----------
   เคส = ผลตรวจที่พบปัญหา · เลข Noti QC กรอกในฟอร์ม QC · เลขเคสวิ่งอัตโนมัติ · ไม่มีหัวข้อให้ PD ตอบ (ถ่ายรูป + ปิดเคสเท่านั้น) */
const PDC = { items: [], files: {}, dr: {}, q: "", busy: false };  // files: sid → [{kind: "image"|"video", file, url, vurl?, poster?}] ที่เลือกไว้ รอปิดเคส · dr: sid → {noti, remark} ที่พิมพ์ค้างไว้ (ไม่หายเมื่อวาดการ์ดใหม่)
const pdcCan = () => !!(ME && ME.dept === "PD");
const pdcFmt = iso => iso ? `${thDate(bizISO(iso))} ${hm(iso)} น.` : "";

function pdcPreview(sid){
  const L = PDC.files[sid] || [];
  return L.map((f, k) => `<div class="pdc-pv">${f.url ? `<img src="${f.url}" alt="">` : ""}${f.kind === "video" ? `<span class="pdc-vb">▶ ${f.dur ? Math.round(f.dur) + " วิ" : "วิดีโอ"}</span>` : ""}<button type="button" data-pdcrm="${esc(sid)}:${k}" aria-label="เอาไฟล์นี้ออก">×</button></div>`).join("");
}
const pdcRevoke = f => { if(f.url) URL.revokeObjectURL(f.url); if(f.vurl) URL.revokeObjectURL(f.vurl); };
function pdcCard(c){
  const can = pdcCan(), n = (PDC.files[c.sid] || []).length, nvid = (PDC.files[c.sid] || []).filter(f => f.kind === "video").length;
  const qcPh = (c.qc_media || []).length ? `<div class="thumbs pdc-ph">${c.qc_media.map(m => `<div><img src="${m.thumb || m.poster}" data-full="${m.kind === "video" ? m.poster : m.url}" loading="lazy" alt=""></div>`).join("")}</div>` : "";
  const head = `<div class="pdc-h"><b class="pdc-no">เคส ${esc(caseLbl(c) || "#-")}</b>${c.noti_no ? `<span class="pdc-noti">Noti ${esc(c.noti_no)}</span>` : `<span class="pdc-noti none">ไม่มีเลข Noti</span>`}
    <span class="pdc-st ${c.closed ? "done" : "open"}">${c.closed ? "ปิดเคสแล้ว" : "รอปิดเคส"}</span></div>`;
  const info = `<div class="pdc-i"><b>${esc(c.area)}</b>${c.topic ? ` · ${esc(c.topic)}` : ""}<small>${esc(c.zone)}${c.zone ? " · " : ""}ผู้ตรวจ ${nmd(c.inspector)} · ${pdcFmt(c.at)}</small>
    ${c.notify_to || c.supervisor ? `<small>ผู้รับแจ้ง ${esc(c.notify_to || "–")} · PD Supervisor ${esc(c.supervisor || "–")}</small>` : ""}</div>`;
  const note = c.note ? `<p class="pdc-n">${esc(c.note)}</p>` : "";
  const dr = PDC.dr[c.sid] || {}, nv = dr.noti ?? c.noti_no, rv = dr.remark ?? c.pd_remark;
  // Noti No / Remark: ไม่บังคับกรอก · PD ใส่ย้อนหลังได้ตลอด (ก่อนหรือหลังปิดเคส)
  const edit = can ? `<div class="pdc-edit"><div class="pdc-et">เลข Noti / Remark <small>ไม่บังคับกรอก · ใส่ย้อนหลังได้</small></div>
      <label>Noti No<input type="text" data-pdcnoti="${esc(c.sid)}" maxlength="60" autocomplete="off" value="${esc(nv)}" placeholder="เช่น N-69-123"></label>
      <label>Remark<textarea data-pdcremark="${esc(c.sid)}" rows="2" maxlength="1000" placeholder="หมายเหตุจากฝ่ายผลิต">${esc(rv)}</textarea></label>
      <button type="button" class="btn ghost sm" data-pdcsave="${esc(c.sid)}" ${PDC.busy ? "disabled" : ""}>บันทึก Noti / Remark</button></div>`
    : (c.pd_remark ? `<p class="pdc-n"><b>Remark (PD):</b> ${esc(c.pd_remark)}</p>` : "");
  let foot;
  if(c.closed){
    foot = `<div class="pdc-done"><b>ปิดเคสโดย ${nmd(c.closed_by)}</b><small>${pdcFmt(c.closed_at)}</small>${pdrPhotos({photos: (c.photos || []).map(m => m.file)})}
      ${can ? `<button type="button" class="btn ghost sm" data-pdcreopen="${esc(c.sid)}">เปิดเคสอีกครั้ง</button>` : ""}</div>`;
  }else if(can){
    foot = `<div class="pdc-act"><div class="pdc-pick">
        <label class="btn"><input type="file" accept="image/*" capture="environment" data-pdcfile="${esc(c.sid)}" hidden>📷 ถ่ายรูป</label>
        <label class="btn"><input type="file" accept="video/*" capture="environment" data-pdcfile="${esc(c.sid)}" hidden>🎥 ถ่ายวิดีโอ</label>
        <label class="btn ghost"><input type="file" accept="image/*,video/*" multiple data-pdcfile="${esc(c.sid)}" hidden>เลือกรูป / วิดีโอจากเครื่อง</label></div>
      <small class="pdc-lim">วิดีโอยาวไม่เกิน ${CFG.max_video_sec || 10} วินาที · แนบรวมไม่เกิน ${CFG.max_images || 8} ไฟล์</small>
      <div class="pdc-pvs">${pdcPreview(c.sid)}</div>
      <button type="button" class="btn pdc-close" data-pdcclose="${esc(c.sid)}" ${n && !PDC.busy ? "" : "disabled"}>${n ? `ปิดเคส (${n} ไฟล์${nvid ? ` · วิดีโอ ${nvid}` : ""})` : "ถ่ายรูป / วิดีโอก่อน แล้วกดปิดเคส"}</button></div>`;
  }else{
    foot = `<p class="pdc-hint">เฉพาะแผนก PD ปิดเคสได้</p>`;
  }
  return `<article class="pdc ${c.closed ? "closed" : ""}" data-pdcase="${esc(c.sid)}">${head}${info}${note}${qcPh}${edit}${foot}</article>`;
}
function pdcDraw(msg){
  const out = $("#pdcOut");
  out.innerHTML = msg ? `<p class="pdc-msg">${msg}</p>` : PDC.items.map(pdcCard).join("");
}
async function pdcSearch(){
  const q = $("#pdcQ").value.trim(); if(!q) { $("#pdcQ").focus(); return; }
  PDC.q = q; $("#pdcGo").disabled = true; pdcDraw("กำลังค้นหา…");
  try{
    const r = await api("/api/pd/case?q=" + encodeURIComponent(q));
    PDC.items = r.items || [];
    pdcDraw(PDC.items.length ? "" : `ไม่พบเคส “${esc(q)}” · ตรวจเลขเคส (เช่น GMP-261207-001) / เลข Noti อีกครั้ง`);
  }catch(err){ console.error("pd case search error:", err); pdcDraw(`ค้นหาไม่สำเร็จ: ${esc(err.message)}`); }
  finally{ $("#pdcGo").disabled = false; }
}
async function pdcAddFiles(sid, list){
  const L = PDC.files[sid] = PDC.files[sid] || [];
  const max = CFG.max_images || 8;
  for(const f of list){
    if(L.length >= max){ toast(`แนบได้ไม่เกิน ${max} ไฟล์`, true); break; }
    if((f.type || "").startsWith("video/") || /\.(mp4|mov|m4v|webm|3gp)$/i.test(f.name || "")){
      const v = await prepVideo(f);  // ตรวจความยาว / ขนาด + ทำภาพหน้าปก (ฟังก์ชันเดียวกับฟอร์ม QC)
      if(v){ L.push(v); const mb = f.size / 1048576; if(mb > 15) toast(`วิดีโอขนาด ${mb.toFixed(0)} MB อาจอัปโหลดนาน — แนะนำตั้งกล้องเป็น 720p/1080p (ไม่ใช่ 4K)`, true); }
      continue;
    }
    const g = await compress(f);
    L.push({kind: "image", file: g, url: URL.createObjectURL(g)});
  }
  pdcDraw();
}
async function pdcClose(sid){
  const L = PDC.files[sid] || []; if(!L.length || PDC.busy) return;
  if(!confirm("ปิดเคสนี้?")) return;
  const fd = new FormData();
  L.forEach(f => { if(f.kind === "video"){ fd.append("videos_0", f.file, f.file.name || "video.mp4"); fd.append("vposters_0", f.poster || new Blob(), "poster.jpg"); }
    else fd.append("images_0", f.file, f.file.name || "photo.jpg"); });
  PDC.busy = true; pdcDraw();
  const btn = document.querySelector(`[data-pdcclose="${sid}"]`); if(btn){ btn.disabled = true; btn.textContent = "กำลังปิดเคส…"; }
  try{
    const r = await upload(`/api/pd/case/${sid}/close`, "POST", fd, (a, t) => { if(btn) btn.textContent = a < t ? `กำลังอัปโหลด ${Math.round(a / t * 100)}%` : "กำลังปิดเคส…"; });
    L.forEach(pdcRevoke); delete PDC.files[sid];
    PDC.items = PDC.items.map(c => c.sid === sid ? r.case : c);
    toast("ปิดเคสแล้ว ✓"); setTimeout(loadNotif, 300);
    if(typeof loadHeatmap === "function") loadHeatmap();
    if(typeof PR !== "undefined"){ PR.key = ""; }
  }catch(err){ console.error("pd case close error:", err); toast("ปิดเคสไม่สำเร็จ: " + err.message, true); }
  finally{ PDC.busy = false; pdcDraw(); }
}
async function pdcSave(sid){
  if(PDC.busy) return;
  const noti = document.querySelector(`[data-pdcnoti="${sid}"]`), rem = document.querySelector(`[data-pdcremark="${sid}"]`); if(!noti || !rem) return;
  PDC.busy = true;
  const btn = document.querySelector(`[data-pdcsave="${sid}"]`); if(btn){ btn.disabled = true; btn.textContent = "กำลังบันทึก…"; }
  try{
    const r = await api(`/api/pd/case/${sid}/info`, {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({noti_no: noti.value.trim(), remark: rem.value.trim()})});
    delete PDC.dr[sid]; PDC.items = PDC.items.map(c => c.sid === sid ? r.case : c);
    toast("บันทึก Noti / Remark แล้ว ✓");
    if(typeof PR !== "undefined"){ PR.key = ""; }  // ตาราง Present โหลดใหม่ครั้งหน้า (เห็น Noti / Remark ที่ใส่)
  }catch(err){ console.error("pd case info save error:", err); toast("บันทึกไม่สำเร็จ: " + err.message, true); }
  finally{ PDC.busy = false; pdcDraw(); }
}
async function pdcReopen(sid){
  if(!confirm("เปิดเคสนี้อีกครั้ง? (รูปที่ถ่ายตอนปิดเคสจะถูกลบ)")) return;
  try{
    const r = await api(`/api/pd/case/${sid}/reopen`, {method: "POST"});
    PDC.items = PDC.items.map(c => c.sid === sid ? r.case : c); pdcDraw(); toast("เปิดเคสอีกครั้งแล้ว");
    if(typeof PR !== "undefined"){ PR.key = ""; }
  }catch(err){ console.error("pd case reopen error:", err); toast(err.message, true); }
}
$("#pdcGo").addEventListener("click", pdcSearch);
$("#pdcQ").addEventListener("keydown", e => { if(e.key === "Enter"){ e.preventDefault(); pdcSearch(); } });
$("#pdcOut").addEventListener("change", e => {
  const inp = e.target.closest("[data-pdcfile]"); if(!inp) return;
  const files = [...inp.files]; inp.value = ""; if(files.length) pdcAddFiles(inp.dataset.pdcfile, files);
});
$("#pdcOut").addEventListener("input", e => {  // จำที่พิมพ์ไว้ — การ์ดถูกวาดใหม่ตอนเพิ่ม/เอารูปออก ต้องไม่ทำให้ข้อความหาย
  const n = e.target.closest("[data-pdcnoti]"), r = e.target.closest("[data-pdcremark]");
  if(n) (PDC.dr[n.dataset.pdcnoti] = PDC.dr[n.dataset.pdcnoti] || {}).noti = n.value;
  if(r) (PDC.dr[r.dataset.pdcremark] = PDC.dr[r.dataset.pdcremark] || {}).remark = r.value;
});
$("#pdcOut").addEventListener("click", e => {
  const rm = e.target.closest("[data-pdcrm]"), cl = e.target.closest("[data-pdcclose]"), ro = e.target.closest("[data-pdcreopen]"), sv = e.target.closest("[data-pdcsave]");
  if(rm){ const [sid, k] = rm.dataset.pdcrm.split(":"), L = PDC.files[sid] || []; const f = L.splice(+k, 1)[0]; if(f) pdcRevoke(f); pdcDraw(); }
  else if(cl) pdcClose(cl.dataset.pdcclose);
  else if(ro) pdcReopen(ro.dataset.pdcreopen);
  else if(sv) pdcSave(sv.dataset.pdcsave);
});
document.querySelector('nav.tabs [data-tab="pd"]').addEventListener("click", () => { if(!PDC.items.length) setTimeout(() => $("#pdcQ").focus(), 50); });
// บัญชี PD: เข้าระบบแล้วไปแท็บ PD ทันที (ใส่เลข Noti ได้เลย) · เรียกจากขั้นตอนเปิดหน้าเว็บหลังเข้าสู่ระบบ
function pdcLanding(){ if(pdcCan()){ const b = document.querySelector('nav.tabs [data-tab="pd"]'); if(b && !b.hidden) b.click(); } }
