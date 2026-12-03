/* ---------- ชื่อผู้ตรวจของเครื่องนี้ ---------- */
let knownNames = [];
// รายชื่อให้เลือกในช่องชื่อ (ผู้ตรวจ / ผู้รับแจ้ง / Supervisor): ผู้ตรวจเดิม + บัญชีที่ลงทะเบียน (พร้อมแผนก)
function drawNames(){
  const seen = new Set(), out = [];
  const add = (n, d) => { const k = String(n || "").trim(); if(!k || seen.has(k.toLowerCase())) return; seen.add(k.toLowerCase()); out.push(`<option value="${esc(k)}"${d ? ` label="${esc(k)} · ${esc(d)}"` : ""}>`); };
  ((typeof PPL !== "undefined" && PPL.users) || []).forEach(u => add(u.name, u.dept)); knownNames.forEach(n => add(n));
  $("#inspList").innerHTML = out.join("");
  drawPdNames();
}
// ช่อง ผู้รับแจ้ง / PD Supervisor = คนฝ่าย PD: บัญชีแผนก PD + ชื่อที่เคยกรอกในสองช่องนี้ (ไม่แสดงบัญชีแผนกอื่น เช่น QC) · พิมพ์ชื่ออื่นเองได้
let pdNames = [];
function drawPdNames(){
  const el = $("#pdList"); if(!el) return;
  const users = (typeof PPL !== "undefined" && PPL.users) || [], other = new Set(users.filter(u => String(u.dept || "").toUpperCase() !== "PD").map(u => String(u.name || "").trim().toLowerCase()));
  const seen = new Set(), out = [];
  const add = (n, lab) => { const k = String(n || "").trim(); if(!k || seen.has(k.toLowerCase()) || other.has(k.toLowerCase())) return; seen.add(k.toLowerCase()); out.push(`<option value="${esc(k)}"${lab ? ` label="${esc(k)} · ${esc(lab)}"` : ""}>`); };
  users.filter(u => String(u.dept || "").toUpperCase() === "PD").forEach(u => add(u.name, "PD")); pdNames.forEach(n => add(n));
  el.innerHTML = out.join("");
}
async function loadNames(){
  try{ knownNames = await api("/api/inspectors"); }catch{ knownNames = []; }
  try{ pdNames = await api("/api/pd-names"); }catch{ pdNames = []; }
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

