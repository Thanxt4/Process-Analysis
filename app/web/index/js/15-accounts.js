/* ---------- บัญชีผู้ใช้: ต้องเข้าสู่ระบบก่อนใช้งาน · ชื่อผู้ตรวจ = ชื่อในบัญชี ---------- */
let ME = null, authWait = null;
function setMe(u){
  if(u && u.dept === "EN"){ location.replace("/retort.html"); return; }  // บัญชี EN: ไปหน้า Retort Analysis เลย (ไม่ต้องใส่รหัส)
  ME = u;
  if(u){ setMyName(u.name); $("#meName").textContent = u.name; $("#meDept").textContent = u.dept; $("#meFac").textContent = u.factory || "ITC-SK"; $("#meFac").hidden = false; $("#inspector").value = u.name; $("#inspector").readOnly = true; $("#inspector").title = "ชื่อจากบัญชีที่เข้าสู่ระบบ"; }
  applyTabs();  // PD เห็นเฉพาะแท็บ PD · QC เห็นเฉพาะแท็บ QC
}
function authTab(t){
  $("#authTabs").querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.at === t));
  $("#authTabs").classList.toggle("reg", t === "reg");
  const hd = {login: ["ยินดีต้อนรับ", "เข้าสู่ระบบด้วยรหัสพนักงานของคุณ"], reg: ["สร้างบัญชีใหม่", "กรอกข้อมูลครั้งเดียว ใช้ได้ทุกเครื่อง"], reset: ["ลืมรหัสผ่าน", "ใส่รหัสพนักงาน แล้วตั้งรหัสผ่านใหม่ได้เลย"]}[t];
  $("#authHead").innerHTML = `<h2>${hd[0]}</h2><p>${hd[1]}</p>`;
  $("#loginForm").hidden = t !== "login"; $("#regForm").hidden = t !== "reg"; $("#rsForm").hidden = t !== "reset"; $("#authTabs").hidden = t === "reset";
  setTimeout(() => { const f = {login: "#lgEmp", reg: "#rgName", reset: "#rsEmp"}[t]; const el = $(f); if(el && !el.value) el.focus(); }, 30);
}
function showAuth(){
  if(!authWait) authWait = new Promise(res => {
    $("#auth").hidden = false; document.body.style.overflow = "hidden"; authTab("login");  // เปิดลิงก์มา = หน้าเข้าสู่ระบบเสมอ (สมัครสมาชิกกดแท็บเอง)
    const done = u => { if(typeof CFG !== "undefined" && CFG && CFG.factory && u.factory && u.factory !== CFG.factory){ store.set("pc_hasacct", "1"); location.reload(); return; }
      setMe(u); store.set("pc_hasacct", "1"); $("#auth").hidden = true; document.body.style.overflow = ""; authWait = null; res(u); toast(`ยินดีต้อนรับ ${u.name}`); };
    const post = async (url, body) => { const r = await fetch(url, {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify(body)}); const j = await r.json().catch(() => ({})); if(!r.ok) throw new Error(j.detail || "ไม่สำเร็จ"); return j; };
    $("#loginForm").onsubmit = async e => { e.preventDefault(); const b = $("#lgBtn"); b.disabled = true; $("#lgErr").textContent = "";
      try{ const j = await post("/api/auth/login", {emp_id: $("#lgEmp").value.trim(), password: $("#lgPw").value}); $("#lgPw").value = ""; done(j.user); }
      catch(err){ $("#lgErr").textContent = err.message; $("#lgPw").select(); } finally{ b.disabled = false; } };
    $("#regForm").onsubmit = async e => { e.preventDefault(); $("#rgErr").textContent = "";
      if($("#rgPw").value !== $("#rgPw2").value){ $("#rgErr").textContent = "รหัสผ่านทั้งสองช่องไม่ตรงกัน"; $("#rgPw2").focus(); return; }
      const b = $("#rgBtn"); b.disabled = true;
      try{ const j = await post("/api/auth/register", {name: $("#rgName").value.trim(), emp_id: $("#rgEmp").value.trim(), dept: $("#rgDept").value, factory: $("#rgFac").value, password: $("#rgPw").value}); $("#rgPw").value = $("#rgPw2").value = ""; done(j.user); }
      catch(err){ $("#rgErr").textContent = err.message; } finally{ b.disabled = false; } };
    $("#rsForm").onsubmit = async e => { e.preventDefault(); $("#rsErr").textContent = "";
      if($("#rsPw").value !== $("#rsPw2").value){ $("#rsErr").textContent = "รหัสผ่านทั้งสองช่องไม่ตรงกัน"; $("#rsPw2").focus(); return; }
      try{ await post("/api/auth/reset", {emp_id: $("#rsEmp").value.trim(), password: $("#rsPw").value, password2: $("#rsPw2").value}); $("#lgEmp").value = $("#rsEmp").value.trim(); $("#rsPw").value = $("#rsPw2").value = ""; authTab("login"); toast("ตั้งรหัสผ่านใหม่แล้ว · เข้าสู่ระบบได้เลย"); }
      catch(err){ $("#rsErr").textContent = err.message; } };
  });
  return authWait;
}
$("#authTabs").addEventListener("click", e => { const b = e.target.closest("[data-at]"); if(b) authTab(b.dataset.at); });
$("#auth").addEventListener("click", e => { const b = e.target.closest("[data-aeye]"); if(!b) return; const i = b.parentElement.querySelector("input"); const show = i.type === "password"; i.type = show ? "text" : "password"; i.classList.toggle("pwv", show); b.style.color = show ? "var(--navy)" : ""; i.focus(); });
$("#lgForgot").onclick = () => { $("#rsEmp").value = $("#lgEmp").value.trim(); authTab("reset"); };
$("#rsBack").onclick = () => authTab("login");
async function ensureLogin(){
  try{ const r = await fetch("/api/auth/me"); const j = await r.json(); if(j.user){ setMe(j.user); return j.user; } }catch{}
  return showAuth();
}
// ปุ่มชื่อ = บัญชีของฉัน (เปลี่ยนชื่อเองไม่ได้แล้ว)
function openAcct(){
  if(!ME) return showAuth();
  $("#acName").textContent = ME.name;
  $("#acInfo").innerHTML = `<span>รหัสพนักงาน</span><b>${esc(ME.emp_id)}</b><span>แผนก</span><b>${esc(ME.dept)}</b>`;
  if(typeof acLookDraw === "function") acLookDraw(); $("#acctBg").classList.add("on"); document.body.style.overflow = "hidden";
}
function closeAcct(){ $("#acctBg").classList.remove("on"); document.body.style.overflow = ""; }
$("#acX").onclick = closeAcct;
$("#acctBg").addEventListener("click", e => { if(e.target.id === "acctBg") closeAcct(); });
$("#acLogout").onclick = async () => { if(!confirm("ออกจากระบบ?")) return; try{ localStorage.removeItem("pc_boot1"); }catch{} try{ await fetch("/api/auth/logout", {method: "POST"}); }catch{} location.reload(); };

/* countdown + round rollover */
function tick(){
  if(!CFG) return;
  const left = new Date(CFG.round_end) - (Date.now()+clockOffset);
  if(left <= 0){ refreshAll(); return; }
  const h=Math.floor(left/3.6e6), m=Math.floor(left%3.6e6/6e4), s=Math.floor(left%6e4/1e3);
  $("#countdown").textContent = [h,m,s].map(n=>String(n).padStart(2,"0")).join(":");
}
let busy=false;
async function refreshAll(pre){
  if(busy) return; busy=true;
  try{
    const prevRound = pre ? null : CFG && CFG.current_round;
    // ดึงข้อมูลพร้อมกันทีเดียว (ไม่ต้องรอทีละอย่าง — ลดเวลารอเมื่อเน็ตช้า) · ตอนเปิดแอปใช้ชุดที่ดึงไว้แล้ว
    const [cfg, st, rounds] = await Promise.all([pre ? pre.cfg : api("/api/config"), pre ? pre.st : api("/api/status"),
      ["check", "slides"].includes(curTab()) ? api("/api/rounds") : null]);
    loadFollowups();  // ตัวเลขเรื่องค้างบนแถบ ติดตาม
    loadCmSummary();  // ป้ายถาม-ตอบ ในแต่ละหัวข้อ
    loadNotif();      // กระดิ่งแจ้งเตือน
    await loadConfig(cfg);
    if(prevRound && prevRound !== CFG.current_round){ viewRound = CFG.current_round; toast("ตัดรอบแล้ว เริ่มรอบใหม่ "+thDate(CFG.current_round)); }
    await loadStatus(st);
    if(st && st.round === CFG.current_round){ try{ localStorage.setItem(BOOT_KEY, JSON.stringify({cfg: CFG, st, at: Date.now()})); }catch{} }
    if(rounds) await loadRounds(rounds);
  }catch(err){ toast("เชื่อมต่อเซิร์ฟเวอร์ไม่ได้", true); }
  finally{ busy=false; }
}
