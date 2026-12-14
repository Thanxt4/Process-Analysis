/* ---------- มีเวอร์ชันใหม่ของแอป (ใช้ร่วมกันในหน้าหลักและหน้า Retort) ----------
   แอปบนมือถือเปิดหน้าจากที่จำไว้ในเครื่องก่อน แล้วโหลดเวอร์ชันใหม่เบื้องหลัง → ถ้ามีเวอร์ชันใหม่ ขึ้นปุ่มเล็ก "แตะเพื่ออัปเดต"
   (ไม่โหลดใหม่เอง: กันข้อมูลที่กรอกค้างไว้หาย เช่น ระหว่างเปิดกล้องถ่ายรูป)
   iPhone มักไม่ปิดแอปจริง (กลับมาจากพื้นหลัง = หน้าเดิม) → ทุกครั้งที่กลับเข้าแอป ถามเซิร์ฟเวอร์ว่ามีเวอร์ชันใหม่ไหม */
(() => {
  if (!("serviceWorker" in navigator)) return;
  const d = document, key = location.pathname === "/retort.html" ? "/retort.html" : "/";
  let shown = false, lastCheck = Date.now();
  function show() {
    if (shown) return; shown = true;
    const b = d.createElement("button"); b.type = "button"; b.className = "app-upd";
    b.innerHTML = `<span>✨</span>มีเวอร์ชันใหม่ · แตะเพื่ออัปเดต`;
    b.onclick = () => { b.textContent = "กำลังอัปเดต…"; location.reload(); };
    d.body.appendChild(b);
  }
  navigator.serviceWorker.addEventListener("message", e => { if (e.data && e.data.type === "page-updated") show(); });
  const check = () => { lastCheck = Date.now();
    navigator.serviceWorker.getRegistration().then(r => r && r.update()).catch(() => {});
    fetch(key, { cache: "no-cache", credentials: "same-origin" }).catch(() => {}); };  // ผ่าน service worker → ถ้าหน้าเปลี่ยน จะส่ง page-updated กลับมา
  d.addEventListener("visibilitychange", () => { if (!d.hidden && Date.now() - lastCheck > 60e3) check(); });
  setInterval(() => { if (!d.hidden) check(); }, 15 * 60e3);
})();
