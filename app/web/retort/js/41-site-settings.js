/* ---------- ตั้งค่าจากหน้า Admin: ปิดหน้า Retort ชั่วคราว · ซ่อนกระดิ่ง/ออนไลน์ · ประกาศ ---------- */
async function loadSite() {
  let st; try { const r = await fetch("/api/site", { cache: "no-store" }); if (!r.ok) return; st = await r.json(); } catch { return; }
  const F = st.feats || {}, B = st.banner || {};
  ["bell", "online"].forEach(k => document.body.classList.toggle("no-" + k, F[k] === false));
  $("#siteBannerW").hidden = !(B.on && B.text);
  const bn = $("#siteBanner"); bn.className = "sitebn " + (B.tone || "info"); bn.textContent = B.text || "";
  let off = document.getElementById("siteOff");
  if (F.retort === false && !off) { off = document.createElement("div"); off.id = "siteOff"; off.className = "siteoff";
    off.innerHTML = `<div>${I("alert")}<h2>ปิดใช้งานหน้า Retort ชั่วคราว</h2><p class="sub">ผู้ดูแลระบบปิดหน้านี้ไว้ชั่วคราว · ข้อมูลที่บันทึกไว้ยังอยู่ครบ</p><a class="pri blk" href="/" style="display:inline-flex;justify-content:center;margin-top:12px;padding:12px 18px;border-radius:12px;background:var(--navy);color:#fff;text-decoration:none">กลับหน้าหลัก</a></div>`;
    document.body.appendChild(off); }
  else if (F.retort !== false && off) off.remove();
}
loadSite(); setInterval(() => { if (!document.hidden) loadSite(); }, 120000);

setTimeout(render, 0);  // หลังโหลดสคริปต์ครบ (Dashboard อยู่ท้ายไฟล์)
setTimeout(async () => {  // รอให้สคริปต์ทุกส่วนโหลดครบก่อน (หน้าแรกของ EN = Dashboard ซึ่งอยู่ท้ายไฟล์)
 if (S.role && await loadCache()) softRender(); syncAll(!lastSync); }, 0);
/* ลากไฟล์ PDF มาวางในแถบ โปรแกรม → อัปเดตค่าโปรแกรม */
{ let dc = 0; const isFile = e => [...(e.dataTransfer?.types || [])].includes("Files"), on = v => document.body.classList.toggle("tpdrag", v);
  addEventListener("dragenter", e => { if (S.view !== "progs" || !isFile(e)) return; e.preventDefault(); dc++; on(true); });
  addEventListener("dragover", e => { if (S.view !== "progs" || !isFile(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = "copy"; });
  addEventListener("dragleave", e => { if (S.view !== "progs") return; dc = Math.max(0, dc - 1); if (!dc) on(false); });
  addEventListener("drop", e => { if (S.view !== "progs" || !isFile(e)) return; e.preventDefault(); dc = 0; on(false); tpQueue(e.dataTransfer.files); }); }
/* แอปบนมือถือ: เปิดหน้าจากที่จำไว้ในเครื่องทันที · มีเวอร์ชันใหม่จะบอกให้แตะโหลดใหม่ */
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("/sw.js").catch(() => {});
  navigator.serviceWorker.addEventListener("message", e => {
    if (!e.data || e.data.type !== "page-updated" || $("#updBar")) return;
    const b = document.createElement("button"); b.id = "updBar"; b.className = "updbar"; b.type = "button";
    b.innerHTML = "มีเวอร์ชันใหม่ · <b>แตะเพื่อโหลดใหม่</b>"; b.onclick = () => location.reload(); document.body.appendChild(b);
  });
}
/* อัปเดตสด: เซิร์ฟเวอร์ส่งสัญญาณทันทีเมื่อมีคนบันทึก → ดึงเฉพาะที่เปลี่ยน (ไม่ต้องรอรอบ 20 วินาที)
   ปิดช่องตอนพับแอป/สลับแท็บ (ประหยัดแบต และไม่กินช่องเชื่อมต่อของเบราว์เซอร์) · เปิดกลับแล้วซิงก์ทันที */
let liveES = null, liveT = 0;
function liveStart() {
  if (liveES || document.hidden || !S.role || !window.EventSource) return;
  liveES = new EventSource("/api/live?ch=rt");
  liveES.onmessage = () => { clearTimeout(liveT); liveT = setTimeout(() => syncAll(false), 300); };
  liveES.onerror = () => { if (liveES && liveES.readyState === 2) { liveES = null; setTimeout(liveStart, 5000); } };
}
function liveStop() { if (liveES) { liveES.close(); liveES = null; } }
document.addEventListener("visibilitychange", () => { if (document.hidden) liveStop(); else { liveStart(); if (S.role) syncAll(false); } });
setInterval(() => { if (!S.role) liveStop(); else liveStart(); }, 3000);
setInterval(() => { if (!document.hidden) syncAll(false); }, 120000);  // สำรอง เผื่อช่องอัปเดตสดหลุด
document.addEventListener("visibilitychange", () => { if (!document.hidden) syncAll(false); });
let rz; addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => { if (S.view === "analyze" || S.view === "log") softRender(); }, 250); });

