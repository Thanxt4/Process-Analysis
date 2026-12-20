/* ---------- เก็บข้อความที่พิมพ์ค้างไว้ (หน้าหลัก) ----------
   1) ฟอร์มส่งผลตรวจ (หน้าต่างหัวข้อ): เก็บแยกตามหัวข้อ + รอบ · เปิดหัวข้อเดิมอีกครั้ง = ข้อความที่พิมพ์ไว้กลับมา (เดิม openSheet ล้างฟอร์มทุกครั้งที่เปิด)
   2) ช่องพิมพ์อื่น ๆ (ตอบความคิดเห็น แชท เรื่องติดตาม Remark ของ PD ฯลฯ): เก็บอัตโนมัติ (ดู DK.fields ใน keep/js)
   รูป/วิดีโอที่แนบไว้เก็บข้ามการปิดหน้าไม่ได้ → ข้อความกลับมาครบ แต่ไฟล์ต้องแนบใหม่ (ระบบบอกจำนวนไฟล์ที่หายให้) */
DK.who = () => (typeof ME !== "undefined" && ME && (ME.emp_id || ME.id)) || "";
const SHEET_DRAFT_IDS = ["topic", "remark", "action", "cause", "notifyTo", "supervisorIn", "notiNo", "dueDate"];
const sheetKey = () => sheetItem ? `sheet:${sheetItem.id}:${sheetItem.round}` : "";
function sheetDraft(){
  if(!sheetItem || editingId) return null;  // แก้ไขรายการที่ส่งไปแล้ว: ข้อมูลเดิมอยู่ที่เซิร์ฟเวอร์ ไม่จดซ้ำ
  const f = {}; SHEET_DRAFT_IDS.forEach(id => { const el = $("#" + id); if(el && el.value) f[id] = el.value; });
  const notes = pages.map(p => p.note), q = [...document.querySelectorAll("#qtyWrap input")].map(i => i.value);
  const nf = pages.reduce((n, p) => n + p.files.length, 0);
  const any = Object.keys(f).length || notes.some(n => n.trim()) || q.some(v => v !== "") || nf || sheetStatus !== "ปกติ";
  return any ? {f, notes, q, nf, status: sheetStatus, resp: sheetResp} : null;
}
function sheetDraftSave(){ const k = sheetKey(); if(k) DK.later(k, () => sheetKey() === k ? sheetDraft() : undefined); }
function sheetDraftRestore(){  // เรียกหลัง resetForm() ใน openSheet
  if(editingId || $("#entryForm").style.display === "none") return;
  const d = DK.load(sheetKey()); if(!d) return;
  setStatus(d.status || "ปกติ"); if(d.resp) sheetResp = d.resp;
  Object.entries(d.f || {}).forEach(([id, v]) => { const el = $("#" + id); if(el) el.value = v; });
  if((d.notes || []).some(n => n)){ pages = d.notes.map(n => ({note: n, files: []})); renderPages(); }
  (d.q || []).forEach((v, i) => { const el = document.querySelectorAll("#qtyWrap input")[i]; if(el) el.value = v; });
  toast("คืนข้อความที่พิมพ์ค้างไว้ให้แล้ว" + (d.nf ? ` · รูป/วิดีโอ ${d.nf} ไฟล์ที่แนบไว้ต้องแนบใหม่` : ""));
}
["input", "change"].forEach(t => $("#entryForm").addEventListener(t, sheetDraftSave));
["#statusSeg", "#naSeg", "#pagesWrap", "#addPage"].forEach(s => { const el = $(s); if(el) el.addEventListener("click", () => setTimeout(sheetDraftSave, 0)); });

DK.fields.start({ skip: el => !!el.closest("#entryForm") || /(^|\s)e-/.test(el.className || "") || !!el.closest(".hc-eg") || el.id === "hcNote"
  || /^(lg|rg|rs)[A-Z]/.test(el.id) || ["gateCode", "nameInput", "inspector"].includes(el.id) });
