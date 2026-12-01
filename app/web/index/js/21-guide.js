/* ================= วิธีใช้งาน (ครั้งแรกที่เข้า + ปุ่ม ? บนหัวเว็บ) ================= */
const GUIDE = {
  qc: [["📍", "เลือกพื้นที่", "แท็บ <b>กรอกฟอร์ม</b> → แตะพื้นที่ที่ไปตรวจ (เช่น PF1, PF2)"],
       ["✅", "แตะหัวข้อแล้วเลือกผล", "แตะหัวข้อที่ตรวจ → เลือก <b>✓ ปกติ</b> หรือ <b>! พบปัญหา</b> ถ่ายรูป/พิมพ์รายละเอียด"],
       ["📣", "ถ้าพบปัญหา", "ใส่สาเหตุ การแก้ไข <b>ผู้รับแจ้ง</b> และ <b>Supervisor</b> แล้วกด <b>บันทึกผลการตรวจ</b> · ระบบแจ้งเตือนคนที่ระบุให้"],
       ["📊", "ดูภาพรวม", "แท็บ <b>Checklist</b> มีเมนูย่อย: รายการตรวจ · Dashboard · รวมผลตรวจ · <b>Present ปัญหา</b> (ตาราง/สไลด์ + Excel/PDF)"]],
  pd: [["🔔", "ดูแจ้งเตือน", "กระดิ่งมุมขวาบนจะบอกเมื่อมีปัญหาที่แจ้งถึงคุณ"],
       ["🎞", "ดูปัญหาทีละ case", "แท็บ <b>Checklist</b> → <b>Present ปัญหา</b> · กด 👁 เพื่อดูรายละเอียดและรูปเต็มจอ"],
       ["✍️", "ตอบกลับว่าแก้ไขอย่างไร", "กด <b>ตอบกลับ</b> ใส่ Containment · Root Cause · Corrective · Preventive · Noti No · Due date · เพิ่มหัวข้อเองได้"],
       ["✅", "บันทึก", "กด <b>บันทึกคำตอบ</b> · QC และทุกคนเห็นคำตอบใน Dashboard / รวมผลตรวจ / Present ทันที"]]
};
function guideOpen(){
  const k = ME && ME.dept === "PD" ? "pd" : "qc", L = GUIDE[k];
  $("#guide").innerHTML = `<div class="gd"><div class="gd-h"><small>ยินดีต้อนรับ${ME ? " · " + esc(ME.name) : ""}</small><h3>เริ่มใช้งานใน 4 ขั้นตอน</h3><button type="button" class="gd-x" data-gdx aria-label="ปิด">✕</button></div>
    <ol class="gd-l">${L.map(([ic, t, d], i) => `<li><span class="gd-i">${ic}</span><div><b>${i + 1}. ${t}</b><p>${d}</p></div></li>`).join("")}</ol>
    <button type="button" class="btn gd-ok" data-gdx>เข้าใจแล้ว เริ่มใช้งาน</button><small class="gd-f">เปิดดูวิธีใช้ได้อีกครั้งที่ปุ่ม <b>?</b> มุมบน</small></div>`;
  $("#guide").hidden = false;
}
$("#guide").addEventListener("click", e => { if(e.target.closest("[data-gdx]") || e.target.id === "guide"){ $("#guide").hidden = true; store.set("pc_guide1", "1"); } });
$("#helpBtn").onclick = guideOpen;
(function guideFirst(n){ if(store.get("pc_guide1", "") === "1") return; if(typeof ME === "undefined" || !ME){ if(n < 60) setTimeout(() => guideFirst(n + 1), 500); return; } setTimeout(guideOpen, 600); })(0);

