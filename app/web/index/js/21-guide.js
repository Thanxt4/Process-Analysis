/* ================= วิธีใช้งาน (ครั้งแรกที่เข้า + ปุ่ม ? บนหัวเว็บ) ================= */
const GUIDE = {
  qc: [[ic("pin", 22), "เลือกพื้นที่", "แท็บ <b>Form</b> → แตะพื้นที่ที่ไปตรวจ (เช่น PF1, PF2)"],
       [ic("check", 22), "แตะหัวข้อแล้วเลือกผล", "แตะหัวข้อที่ตรวจ → เลือก <b>✓ ปกติ</b> หรือ <b>! พบปัญหา</b> ถ่ายรูป/พิมพ์รายละเอียด"],
       [ic("megaphone", 22), "ถ้าพบปัญหา", "ใส่สาเหตุ การแก้ไข <b>ผู้รับแจ้ง</b> และ <b>PD Supervisor</b> (ต้องกรอกทั้งสองช่อง) และ <b>Noti No</b> (ถ้ามี · PD ใช้เลขนี้ค้นเคส) แล้วกด <b>บันทึกผลการตรวจ</b> · ระบบแจ้งเตือนคนที่ระบุให้"],
       [ic("camera", 22), "ปิดเคสเอง (ถ้าแก้ไขเสร็จแล้ว)", "ใต้ผลตรวจที่พบปัญหา (แท็บ <b>Form</b>) หรือปุ่ม <b>ปิดเคส</b> ในตาราง Present → ถ่ายรูป/วิดีโอ แล้วกด <b>ปิดเคส</b> · ตารางจะแสดง Account ผู้ที่ถ่ายรูปปิดเคส"],
       [ic("chart", 22), "ดูภาพรวม", "แท็บ <b>Checklist</b> มีเมนูย่อย: Present · Items · Dashboard · Results (ตาราง/สไลด์ + Excel/PDF)"]],
  pd: [[ic("bell", 22), "ดูแจ้งเตือน", "กระดิ่งมุมขวาบนจะบอกเมื่อมีปัญหาที่แจ้งถึงคุณ"],
       [ic("eye", 22), "ใส่เลขเคส หรือเลข Noti", "แท็บ <b>PD</b> → พิมพ์เลขเคส (เช่น GMP-261207-001 / PCC-261207-001) หรือเลข Noti แล้วกด <b>ค้นหา</b> · เห็นรายละเอียดและรูปจาก QC"],
       [ic("camera", 22), "ถ่ายรูป", "กด <b>ถ่ายรูป</b> ถ่ายหน้างานหลังแก้ไข (แนบได้หลายรูป)"],
       [ic("check", 22), "ปิดเคส", "กด <b>ปิดเคส</b> · QC และทุกคนเห็นสถานะ + รูปใน Dashboard / Results / Present ทันที"]]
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

