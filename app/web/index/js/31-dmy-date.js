/* ---------- ช่อง Due date ทุกหน้า: แสดงเป็น วัน/เดือน/ปี (พ.ศ.) เช่น 18/12/2569 ไม่ว่าเบราว์เซอร์ตั้งภาษาอะไร ----------
   ครอบ input[type=date] ด้วยกล่องข้อความ · ตัว input จริงซ้อนอยู่ด้านบนแบบโปร่งใส (แตะ / คลิกแล้วเปิดปฏิทินเหมือนเดิม)
   ใช้กับ: ฟอร์ม QC (#dueDate) · ใต้ผลตรวจ ([data-due]) · การ์ด Present ([data-prdue]) · กำหนดเสร็จของเรื่องที่ต้องติดตาม (#fuDue)
   (แท็บ PD วาดกล่องแบบเดียวกันเองใน 26-pd-tab.js) */
const DMY_SEL = "#dueDate,[data-due],[data-prdue],#fuDue";
const dmyTxt = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ""); return m ? `${m[3]}/${m[2]}/${+m[1] + 543}` : "วว/ดด/ปปปป"; };
const DMY_VAL = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
function dmyWrap(inp){
  if(inp._dmy || inp.type !== "date") return; inp._dmy = 1;
  const box = document.createElement("span"); box.className = "dmy-box";
  inp.parentNode.insertBefore(box, inp); box.innerHTML = `<span class="dmy-t"></span>${ic("calendar", 16)}`; box.appendChild(inp);
  const t = box.firstChild, sync = () => { const v = DMY_VAL.get.call(inp); t.textContent = dmyTxt(v); t.classList.toggle("ph", !v); };
  // โค้ดเดิมตั้งค่าด้วย inp.value = ... (ไม่มี event) → ดักไว้ให้ข้อความที่เห็นเปลี่ยนตาม
  Object.defineProperty(inp, "value", {configurable: true, get(){ return DMY_VAL.get.call(this); }, set(v){ DMY_VAL.set.call(this, v); sync(); }});
  inp.addEventListener("input", sync); inp.addEventListener("change", sync);
  inp.addEventListener("click", () => { if(inp.showPicker){ try{ inp.showPicker(); }catch{} } });  // คอม: คลิกตรงไหนของช่องก็เปิดปฏิทิน
  sync();
}
let dmyQ = 0;
const dmyScan = () => { dmyQ = 0; document.querySelectorAll(DMY_SEL).forEach(dmyWrap); };
new MutationObserver(() => { if(!dmyQ) dmyQ = requestAnimationFrame(dmyScan); }).observe(document.body, {childList: true, subtree: true});
dmyScan();
