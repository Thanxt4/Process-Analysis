/* ---------- ชื่อผู้ตรวจของเครื่องนี้ ---------- */
let knownNames = [], pdNames = [];
// รายชื่อให้เลือกในช่องชื่อ (ผู้ตรวจ / ผู้รับแจ้ง / Supervisor): ผู้ตรวจเดิม + บัญชีที่ลงทะเบียน (พร้อมแผนก)
function drawNames(){
  const seen = new Set(), out = [];
  const add = (n, d) => { const k = String(n || "").trim(); if(!k || seen.has(k.toLowerCase())) return; seen.add(k.toLowerCase()); out.push(`<option value="${esc(k)}"${d ? ` label="${esc(k)} · ${esc(d)}"` : ""}>`); };
  ((typeof PPL !== "undefined" && PPL.users) || []).forEach(u => add(u.name, u.dept)); knownNames.forEach(n => add(n));
  $("#inspList").innerHTML = out.join("");
  drawPdNames();
}
// ช่องผู้รับแจ้ง / PD Supervisor: เฉพาะบัญชีฝ่าย PD + ชื่อที่เคยใส่ในสองช่องนี้ (ตัดชื่อที่เป็นบัญชีฝ่ายอื่น เช่น QC ออก)
function drawPdNames(){
  const users = (typeof PPL !== "undefined" && PPL.users) || [], other = new Set(), seen = new Set(), out = [];
  users.forEach(u => { if(u.dept !== "PD") other.add(String(u.name || "").trim().toLowerCase()); });
  const add = (n, d) => { const k = String(n || "").trim(), l = k.toLowerCase(); if(!k || seen.has(l) || (!d && other.has(l))) return; seen.add(l); out.push(`<option value="${esc(k)}"${d ? ` label="${esc(k)} · ${esc(d)}"` : ""}>`); };
  users.forEach(u => { if(u.dept === "PD") add(u.name, u.dept); }); pdNames.forEach(n => add(n));
  $("#pdList").innerHTML = out.join("");
}
async function loadNames(){
  const [a, b] = await Promise.all([api("/api/inspectors").catch(() => []), api("/api/pd-names").catch(() => [])]);
  knownNames = a || []; pdNames = b || [];
  drawNames();
}
function openNameBox(){
  if(ME) return openAcct();  // มีบัญชีแล้ว: ชื่อมาจากบัญชี
  const cur = getMyName();
  $("#nameInput").value = cur;
  $("#nameChips").innerHTML = knownNames.slice(0,20).map(n=>`<button type="button" class="${n===cur?"on":""}">${esc(n)}</button>`).join("");
  $("#nameBg").classList.add("on"); document.body.style.overflow="hidden";
  setTimeout(()=>$("#nameInput").focus(), 50);
}
function closeNameBox(){ $("#nameBg").classList.remove("on"); document.body.style.overflow=""; }
$("#meBtn").onclick = () => openAcct();
$("#nameClose").onclick = closeNameBox;
$("#nameChips").addEventListener("click", e => { const b=e.target.closest("button"); if(!b) return; $("#nameInput").value=b.textContent; [...$("#nameChips").children].forEach(x=>x.classList.toggle("on",x===b)); });
$("#nameSave").onclick = () => { const n=$("#nameInput").value.trim(); if(!n){ toast("กรุณาใส่ชื่อ", true); return; } setMyName(n); closeNameBox(); toast("เครื่องนี้จะจำชื่อ "+n+" ไว้ ✓"); };
$("#nameInput").addEventListener("keydown", e => { if(e.key==="Enter") $("#nameSave").click(); });
$("#inspector").addEventListener("change", e => { if(e.target.value.trim()) setMyName(e.target.value); });
loadNames();  // ชื่อผู้ตรวจมาจากบัญชีที่เข้าสู่ระบบ (ไม่ต้องเด้งหน้าตั้งชื่อ)

