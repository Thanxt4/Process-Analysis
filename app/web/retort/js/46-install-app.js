/* ปุ่ม "ติดตั้งแอป": คอม = ติดตั้งไอคอนที่ Desktop/Start · โทรศัพท์ = ไอคอนใน Menu (หน้าจอหลัก) ของเครื่อง */
{
  const btn = $("#installBtn"); let deferred = null;
  const standalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  const ua = navigator.userAgent, isIOS = /iphone|ipad|ipod/i.test(ua), isAndroid = /android/i.test(ua), isMobile = isIOS || isAndroid;
  const show = () => btn.classList.toggle("hide", !!standalone());
  show();
  addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferred = e; show(); });
  addEventListener("appinstalled", () => { deferred = null; btn.classList.add("hide"); toast("ติดตั้งแอปแล้ว ✓"); });
  const steps = () => isIOS
    ? ["กดปุ่ม <b>แชร์</b> (สี่เหลี่ยมมีลูกศรขึ้น) ที่แถบล่างของ Safari", "เลื่อนลงแล้วเลือก <b>เพิ่มไปยังหน้าจอโฮม</b>", "กด <b>เพิ่ม</b> · ไอคอนจะอยู่หน้าจอโฮมของโทรศัพท์"]
    : isAndroid
      ? ["กดเมนู <b>⋮</b> มุมขวาบนของ Chrome", "เลือก <b>ติดตั้งแอป</b> (หรือ <b>เพิ่มไปยังหน้าจอหลัก</b>)", "กด <b>ติดตั้ง</b> · ไอคอนจะอยู่ใน Menu แอปของโทรศัพท์"]
      : ["ใช้ Chrome หรือ Edge · กดไอคอนติดตั้ง <b>⊕</b> ที่ท้ายช่องที่อยู่เว็บ (หรือเมนู <b>⋮</b> → <b>ติดตั้ง Retort</b>)", "กด <b>ติดตั้ง</b>", "ไอคอนจะอยู่ที่ Desktop / Start Menu ของเครื่อง"];
  btn.onclick = async () => {
    if (deferred) { const p = deferred; deferred = null; p.prompt(); try { await p.userChoice; } catch (e) { console.error("install prompt error:", e); } return; }
    modal(`<h2>ติดตั้งแอป Retort</h2><p class="sub" style="margin:2px 0 12px">${isMobile ? "ติดตั้งแล้วไอคอนจะอยู่ใน Menu โทรศัพท์" : "ติดตั้งแล้วไอคอนจะอยู่ที่ Desktop"} · เปิดใช้ได้เหมือนแอปทั่วไป</p>
      <ol class="inststeps">${steps().map(t => `<li>${t}</li>`).join("")}</ol><div class="row" style="margin-top:14px"><button class="blk pri" data-close>ตกลง</button></div>`);
  };
}
