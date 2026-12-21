/* ---------- เก็บข้อความที่พิมพ์ค้างไว้ (หน้า Retort) ----------
   ฟอร์ม "บันทึก" เก็บอยู่ในตัวแปร S.draft ในหน้าเว็บอย่างเดียว → เดิมหายเมื่อ
     • กดแท็บ "บันทึก" ซ้ำ (เดิมล้างฟอร์มทุกครั้ง) · • เบราว์เซอร์มือถือปิดหน้าที่พับไว้แล้วโหลดใหม่ · • หน้าโหลดใหม่ / เปิดแอปใหม่
   ตอนนี้จด S.draft ลงเครื่องระหว่างกรอก คืนให้เมื่อกลับมาเปิดฟอร์ม · ล้างเมื่อบันทึกสำเร็จหรือกด "เริ่มใหม่"
   (รูปที่อัปโหลดไปแล้วเก็บชื่อไฟล์ไว้ด้วย จึงกลับมาครบ) */
const LOG_DK = "log";
const logWip = () => !!S.draft && !S.editingId && (draftDirty(S.draft) || S.step > 1);  // กรอกอะไรไว้แล้ว หรือเดินมาถึงขั้นถัดไปแล้ว
function draftDirty(d) {
  if (!d) return false;
  const has = v => String(v ?? "").trim() !== "";
  return !!(has(d.retort) || has(d.program) || has(d.product) || has(d.batch) || has(d.detail) || has(d.action) || has(d.cause) || has(d.causeOther) || has(d.holdQty)
    || (d.cats || []).length || (d.photos || []).length || Object.values(d.values || {}).some(has) || Object.values(d.pc || {}).some(x => x && (has(x.cause) || has(x.action)))
    || (d._rows || []).some(r => has(r.b) || has(r.t) || has(r.a)));
}
function logDraftSave() {
  DK.later(LOG_DK, () => {
    if (S.view !== "log" || S.editingId || S.justSaved) return undefined;  // อยู่หน้าอื่น / กำลังแก้ไขรายการเดิม: ไม่แตะของที่จดไว้
    return logWip() ? { d: S.draft, step: S.step, more: S.more, catPick: S.catPick } : null;
  });
}
function logDraftRestore() {  // viewLog เรียกตอนยังไม่มีฟอร์มค้างในหน้า
  const o = DK.load(LOG_DK); if (!o || !o.d || !(draftDirty(o.d) || (o.step || 1) > 1)) return false;
  S.draft = o.d; S.step = o.step || 1; S.more = !!o.more; S.catPick = !!o.catPick; S.mg = "";
  setTimeout(() => toast("คืนข้อมูลที่กรอกค้างไว้ให้แล้ว · กด “เริ่มใหม่” ถ้าไม่ต้องการ"), 0);
  return true;
}
function logDraftDrop() { DK.clear(LOG_DK); S.draft = null; S.editingId = null; S.justSaved = null; S.mg = ""; render(); window.scrollTo(0, 0); }
["input", "change", "click"].forEach(t => document.addEventListener(t, e => { if (S.view === "log" && $("#main").contains(e.target)) setTimeout(logDraftSave, 0); }, true));
document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("#dropDraft"); if (b) confirmBox("ล้างข้อมูลที่กรอกค้างไว้แล้วเริ่มบันทึกใหม่?", logDraftDrop); });
/* หน้าอื่น ๆ (ตอบติดตาม ผลสำรวจ ช่องกรอกใน pop-up ฯลฯ): จดช่องพิมพ์ให้อัตโนมัติ · หน้าบันทึกใช้ S.draft ข้างบน จึงไม่ต้อง */
DK.fields.start({ skip: el => (S.view === "log" && !!el.closest("#main")) || el.id === "lockPin" || ["nm", "myName", "signIn"].includes(el.id) });
