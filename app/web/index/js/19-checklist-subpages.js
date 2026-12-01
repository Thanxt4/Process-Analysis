/* ================= Checklist: หน้าย่อย (รายการตรวจ / Dashboard / รวมผลตรวจ / Present ปัญหา) ================= */
const CKPG = ["list", "dash", "prob", "present"];
function ckGo(pg, keepScroll){
  if(!CKPG.includes(pg)) pg = "list";
  $("#tab-check").dataset.pg = pg; store.set("pc_ckpg", pg);
  document.querySelectorAll("#ckNav button").forEach(b => { b.classList.toggle("on", b.dataset.pg === pg); b.setAttribute("aria-selected", b.dataset.pg === pg); });
  const d = $("#dashBox"), p = $("#probBox");
  if(d.open !== (pg === "dash")) d.open = pg === "dash";   // เปิด = โหลดข้อมูล (ผ่าน toggle เดิม)
  if(p.open !== (pg === "prob")) p.open = pg === "prob";
  if(pg === "present") prLoad();
  setTimeout(() => typeof prFit === "function" && prFit(), 0);
  if(!keepScroll && curTab() === "check") scrollTo({top: 0});
}
$("#ckNav").addEventListener("click", e => { const b = e.target.closest("[data-pg]"); if(b) ckGo(b.dataset.pg); });
// ความสูงของ header / แถบเมนู → ให้แถบเมนูย่อยค้างอยู่ใต้กันพอดี
/* วงกลมสีส้มในแถบเมนูหลัก: เลื่อนตามแท็บที่เลือก */
function tabInd(){
  const n = document.querySelector("nav.tabs"), ind = $("#tabInd"), b = n && n.querySelector("button.on:not([hidden])"); if(!ind) return;
  if(!b){ ind.style.opacity = 0; return; }
  const sv = b.querySelector("svg"); if(sv && ind.dataset.k !== b.dataset.tab){ ind.innerHTML = sv.outerHTML; ind.dataset.k = b.dataset.tab; }
  ind.style.left = (b.offsetLeft + b.offsetWidth / 2) + "px"; ind.style.opacity = 1;
}
new MutationObserver(tabInd).observe(document.querySelector("nav.tabs"), { attributes: true, subtree: true, attributeFilter: ["class", "hidden"] });
addEventListener("resize", tabInd); setTimeout(tabInd, 0);
// เลื่อนหน้าลง → ซ่อนวงกลมสีส้ม (ไม่บังเนื้อหา) · กลับขึ้นบนสุด → แสดงอีกครั้ง
let tabScr = false;
addEventListener("scroll", () => { const on = scrollY > 30; if(on === tabScr) return; tabScr = on;
  const n = document.querySelector("nav.tabs"); if(n){ n.classList.toggle("scr", on); if(typeof stickVars === "function") stickVars(); } }, { passive: true });
if(typeof ResizeObserver !== "undefined") new ResizeObserver(tabInd).observe(document.querySelector("nav.tabs"));
function stickVars(){
  const h = document.querySelector("header"), t = document.querySelector("nav.tabs"), mob = innerWidth < 700;
  const hz = h ? (parseFloat(getComputedStyle(h).zoom) || 1) : 1;  // ตั้งค่าขนาดตัวอักษร: หัวไม่ขยาย → แปลงความสูงให้ตรง
  document.documentElement.style.setProperty("--hh", (h ? h.offsetHeight * hz : 64) + "px");
  document.documentElement.style.setProperty("--th", mob || !t ? "0px" : (t.offsetHeight + (t.offsetHeight > 80 && !t.classList.contains("scr") ? 46 : 8)) + "px");
}
if(typeof ResizeObserver !== "undefined"){ const ro = new ResizeObserver(stickVars); ro.observe(document.querySelector("header")); ro.observe(document.querySelector("nav.tabs")); }
addEventListener("resize", stickVars); stickVars();

