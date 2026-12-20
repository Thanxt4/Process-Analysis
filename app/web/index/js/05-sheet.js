/* ---------- sheet ---------- */
let lastCk = null;
function findItem(id){
  for(const src of [CFG, lastCk, STATUS, FSTATUS, HM]){
    if(!src || !src.zones) continue;
    for(const z of src.zones){ const it = z.items.find(i=>i.id===id); if(it) return {...it, zone:zLabel(z)}; }
  }
  return {id, no:"-", name:id, zone:""};
}
async function openSheet(areaId, round){
  DK.flush();  // จดฟอร์มของหัวข้อที่เปิดอยู่ก่อนสลับไปหัวข้ออื่น
  const it = findItem(areaId); sheetItem = {...it, round};
  const editable = canEdit(round), late = round !== CFG.current_round;
  $("#shZone").textContent = it.zone + (!late ? "" : editable ? ` · ส่งย้อนหลัง รอบ ${thDate(round)}` : ` · รอบ ${thDate(round)} (ดูอย่างเดียว เกิน ${CFG.backdate_days} วัน)`);
  $("#shTitle").innerHTML = esc(it.extra ? `${it.name}` : `${it.no}. ${it.name}`) + custTag(it);  // ลูกค้า (ถ้ามี)
  $("#topicWrap").hidden = !it.free; $("#shChat").hidden = !!it.extra;
  // วิธีตรวจของหัวข้อนี้ (ตั้งในหน้าแก้ไขหัวข้อ) · เปิดไว้ก่อนให้อ่าน
  { const g = String((CFG.zones.flatMap(z => z.items).find(x => x.id === areaId) || {}).guide || "").trim(); $("#shGuide").hidden = !g; $("#shGuide").open = true; $("#shGuideTx").textContent = g; }
  $("#inspector").value = getMyName();
  $("#entryForm").style.display = editable && canReport() ? "" : "none";
  $("#noRep").hidden = canReport(); $("#noRepD").textContent = (ME && ME.dept) || "";
  resetForm();
  sheetDraftRestore();  // เปิดหัวข้อเดิมที่เคยพิมพ์ค้างไว้ → คืนข้อความให้
  $("#sheetBg").classList.add("on"); document.body.style.overflow="hidden";
  renderCm(areaId);
  await renderPrev();
}
if(store.get("pc_wide","") === "1") document.querySelector(".sheet").classList.add("wide");
$("#shWide").onclick = () => { const sh = document.querySelector(".sheet"); sh.classList.toggle("wide"); store.set("pc_wide", sh.classList.contains("wide") ? "1" : "0"); };
function closeSheet(){ DK.flush(); $("#sheetBg").classList.remove("on"); document.body.style.overflow=""; }
$("#shClose").onclick = closeSheet;
$("#sheetBg").addEventListener("click", e => { if(e.target.id==="sheetBg") closeSheet(); });

/* ผลตรวจที่พบปัญหา: สาเหตุ/การแก้ไขของผู้ตรวจ (QC) · ส่วนตอบกลับของ PD อยู่ใน pdPanel (แทนความคิดเห็น) */
function respBlock(s){
  if(s.status !== "พบปัญหา" && !s.cause && !s.action) return "";
  return (s.cause ? `<p class="extra-l act"><b>สาเหตุ:</b> ${esc(s.cause)}</p>` : "") + (s.action ? `<p class="extra-l act"><b>การแก้ไข:</b> ${esc(s.action)}</p>` : "");
}
