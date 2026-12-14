/* ---------- ส่งเข้าแชทชุมชน: ปุ่ม 💬 ที่หัวข้อ Checklist / ผลตรวจ / ปัญหาที่พบ / เรื่องที่ต้องติดตาม → แนบเป็นการ์ดในแชท
   แตะการ์ดในแชท → เปิดรายการนั้นในหน้านี้ (window.ccOpenRef) · มาจากหน้า Retort = ลิงก์ /#ccref=... ----------
   ปุ่มแสดงเฉพาะเมื่อแชทใช้งานได้ (html.cc-on ตั้งโดย /app/chat.js) */
function ccShBtn(ref, lbl){
  return `<button type="button" class="ccsh${lbl ? " ccsh-l" : ""}" data-ccref="${esc(JSON.stringify(ref))}" title="ส่งเข้าแชท" aria-label="ส่งเข้าแชท"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.6A8 8 0 1 1 21 12z"/><path d="M8.5 11h.01M12 11h.01M15.5 11h.01" stroke-width="3"/></svg>${lbl ? `<span>${lbl}</span>` : ""}</button>`;
}
function ccShareRef(ref){ if(window.ccShare) window.ccShare(ref); else toast("แชทยังไม่พร้อม ลองใหม่อีกครั้ง", true); }
// จับก่อนตัวจัดการของแถว (แตะแถว = เปิดฟอร์ม) → แตะปุ่มแชทไม่เปิดฟอร์ม
document.addEventListener("click", e => {
  const b = e.target.closest(".ccsh[data-ccref]"); if(!b) return;
  e.preventDefault(); e.stopPropagation();
  try{ ccShareRef(JSON.parse(b.dataset.ccref)); }catch{}
}, true);
$("#shChat").onclick = () => { if(sheetItem && sheetItem.id) ccShareRef({k: "item", area: sheetItem.id, round: sheetItem.round}); };
$("#fuChat").onclick = () => { if(FU.cur && FU.cur.id) ccShareRef({k: "fu", id: FU.cur.id}); };

window.ccOpenRef = async ref => {
  if(!ref || !CFG) return;
  if($("#fuBg").classList.contains("on")) fuClose();
  if(ref.k === "fu"){
    if(!FU.loaded) await loadFollowups();
    const x = FU.items.find(y => y.id === ref.id);
    if(!x){ toast("ไม่พบเรื่องนี้ (อาจถูกลบแล้ว หรือเป็นของโรงงานอื่น)", true); return; }
    closeSheet(); document.querySelector('nav.tabs [data-tab="follow"]')?.click(); fuOpen(x); return;
  }
  const area = ref.area || "";
  if(ref.k === "sub" && !area){  // ไม่รู้พื้นที่/รอบ → ถามเซิร์ฟเวอร์ผ่านตัวสร้างการ์ด
    try{ const r = await api("/api/chat/ref", {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({ref})}); return window.ccOpenRef({...ref, area: r.card.area, round: r.card.round}); }
    catch(e){ toast(e.message, true); return; }
  }
  if(!findItem(area)){ toast("ไม่พบหัวข้อนี้ (อาจถูกลบแล้ว หรือเป็นของโรงงานอื่น)", true); return; }
  closeSheet();
  if(ref.k === "sub") await pbOpenFull(area, ref.round, ref.sid);
  else await openSheet(area, ref.round && ref.round <= CFG.current_round ? ref.round : CFG.current_round);
};
// เปิดจากลิงก์ /#ccref={...} (แตะการ์ดในแชทของหน้า Retort)
function ccHash(){
  const m = location.hash.match(/^#ccref=(.+)$/); if(!m) return;
  let ref; try{ ref = JSON.parse(decodeURIComponent(m[1])); }catch{ return; }
  history.replaceState(null, "", location.pathname + location.search);
  let n = 0; const t = setInterval(() => { if(++n > 80){ clearInterval(t); return; } if(typeof CFG !== "undefined" && CFG && STATUS){ clearInterval(t); window.ccOpenRef(ref); } }, 250);
}
ccHash(); addEventListener("hashchange", ccHash);
