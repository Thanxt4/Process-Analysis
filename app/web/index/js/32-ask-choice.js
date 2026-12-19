/* ---------- หน้าต่างถามแบบ 2 ปุ่ม (แทน confirm ของเบราว์เซอร์ที่เปลี่ยนคำบนปุ่มไม่ได้) ----------
   askChoice({title, msg, no: "ยังไม่ปิดเคส", yes: "ปิดเคสเลย"}) → Promise<true | false> · Esc / แตะพื้นหลัง = ปุ่ม no */
function askChoice(o){
  return new Promise(done => {
    const bg = document.createElement("div"); bg.className = "ask-bg";
    bg.innerHTML = `<div class="ask-box" role="dialog" aria-modal="true"><b class="ask-t">${esc(o.title || "")}</b>${o.msg ? `<p class="ask-m">${esc(o.msg)}</p>` : ""}
      <div class="ask-btns"><button type="button" class="btn ghost" data-ask="0">${esc(o.no || "ยกเลิก")}</button><button type="button" class="btn ask-yes" data-ask="1">${esc(o.yes || "ตกลง")}</button></div></div>`;
    const end = v => { document.removeEventListener("keydown", key, true); bg.remove(); done(v); };
    const key = e => { if(e.key === "Escape"){ e.preventDefault(); e.stopPropagation(); end(false); } };
    bg.addEventListener("click", e => { const b = e.target.closest("[data-ask]"); if(b) end(b.dataset.ask === "1"); else if(e.target === bg) end(false); });
    document.addEventListener("keydown", key, true);
    document.body.appendChild(bg); setTimeout(() => bg.querySelector(".ask-yes").focus(), 30);
  });
}
