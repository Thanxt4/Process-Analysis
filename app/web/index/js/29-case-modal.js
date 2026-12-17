/* ---------- หน้าต่างแสดงเลขเคส: เปิดหลังบันทึกผลตรวจที่พบปัญหา → คัดลอกเลข (Running Number) ไปใช้ต่อได้ ----------
   เรียก showCaseNo(r, {area, topic, fu}) ด้วยผลตอบกลับของเซิร์ฟเวอร์ (case_code / case_no / noti_no / round / late) · คืน true ถ้าเปิดหน้าต่างแล้ว */
let kcCopyText = "";
function kcClose(){
  $("#kcBg").classList.remove("on");
  if(!document.querySelector(".sheet-bg.on")) document.body.style.overflow = "";
}
function showCaseNo(r, info = {}){
  const shown = caseLbl(r); if(!shown) return false;
  kcCopyText = r.case_code || String(r.case_no);
  $("#kcCode").textContent = shown;
  const b = $("#kcCopy"); b.classList.remove("done"); b.textContent = "คัดลอกเลขเคส";
  const row = (k, v, none) => `<dt>${k}</dt><dd${none ? ` class="none"` : ""}>${v}</dd>`;
  const where = [info.area, info.topic].filter(Boolean).join(" · ");
  $("#kcMeta").innerHTML = (where ? row("พื้นที่ / หัวข้อ", esc(where)) : "")
    + (r.round ? row("รอบ", `${thDate(r.round)}${r.late ? " (ส่งย้อนหลัง)" : ""}`) : "")
    + row("เลข Noti", r.noti_no ? esc(r.noti_no) : "ยังไม่มี · ฝ่ายผลิต (PD) ใส่ภายหลังได้", !r.noti_no);
  $("#kcNote").textContent = r.fu ? "ส่งให้ PD ตอบ และเพิ่มในเรื่องที่ต้องติดตามแล้ว · ใช้เลขเคสนี้ค้นหาที่แท็บ PD เพื่อติดตามและปิดเคส"
    : "ใช้เลขเคสนี้ค้นหาที่แท็บ PD เพื่อติดตามและปิดเคส";
  $("#kcSub").textContent = info.edited ? "แก้ไขแล้ว · ออกเลขเคสใหม่" : "บันทึกผลตรวจที่พบปัญหาแล้ว";
  $("#kcBg").classList.add("on"); document.body.style.overflow = "hidden";
  setTimeout(() => b.focus(), 50);
  return true;
}
$("#kcCopy").addEventListener("click", async () => {
  const b = $("#kcCopy"), ok = await copyText(kcCopyText);
  if(ok){ b.classList.add("done"); b.textContent = "คัดลอกแล้ว ✓"; setTimeout(() => { if(b.classList.contains("done")){ b.classList.remove("done"); b.textContent = "คัดลอกเลขเคส"; } }, 2500); }
  else{  // เบราว์เซอร์ไม่ให้คัดลอกอัตโนมัติ → เลือกข้อความทั้งหมดให้กดคัดลอกเอง
    const el = $("#kcCode"), sel = getSelection(), rg = document.createRange(); rg.selectNodeContents(el); sel.removeAllRanges(); sel.addRange(rg);
    b.textContent = "แตะค้างที่เลขเคสแล้วเลือก คัดลอก";
  }
});
$("#kcX").addEventListener("click", kcClose);
$("#kcOk").addEventListener("click", kcClose);
$("#kcBg").addEventListener("click", e => { if(e.target.id === "kcBg") kcClose(); });
document.addEventListener("keydown", e => { if(e.key === "Escape" && $("#kcBg").classList.contains("on")) kcClose(); });
