/* ---------- ลายเซ็นของบัญชีอื่น: ใส่รหัส (0000) → เลือกบัญชี → ถ่ายรูป/เลือกรูป → ตัดพื้นหลัง (ใช้ sigProcess) → บันทึกให้บัญชีนั้น */
const SGA = { pin: "", users: [], q: "" };
const sgaApi = (url, opt = {}) => api(url, { ...opt, headers: { ...(opt.headers || {}), "X-Sig-Pin": SGA.pin, ...(opt.body ? { "Content-Type": "application/json" } : {}) } });
function sigAdminOpen() {
  if (!MY.acct) { toast("ต้องเข้าสู่ระบบบัญชีที่หน้าหลักก่อน"); return; }
  if (SGA.pin) return sgaList();
  modal(`<h2>ลายเซ็นของบัญชีอื่น</h2><p class="sub" style="margin:2px 0 12px">ใส่รหัสเพื่อเพิ่ม/เปลี่ยนรูปลายเซ็นให้บัญชีอื่น</p>
    <input id="sgaPin" type="password" inputmode="numeric" autocomplete="off" placeholder="รหัส">
    <div class="row" style="margin-top:14px"><button class="blk" data-close>ยกเลิก</button><button class="blk pri" id="sgaOk">ตกลง</button></div>`, box => {
    const go = async () => { SGA.pin = box.querySelector("#sgaPin").value.trim();
      try { await sgaLoad(); sgaList(); } catch (e) { SGA.pin = ""; toast(e.status === 403 ? "รหัสไม่ถูกต้อง" : e.status === 404 ? "เซิร์ฟเวอร์ยังเป็นเวอร์ชันเก่า · ปิดแล้วเปิด start_server.bat ใหม่" : "ผิดพลาด: " + e.message); } };
    box.querySelector("#sgaOk").onclick = go; const i = box.querySelector("#sgaPin"); i.focus(); i.onkeydown = e => { if (e.key === "Enter") go(); };
  });
}
async function sgaLoad() { SGA.users = (await sgaApi("/api/sig-admin/users")).users || []; }
function sgaList() {
  modal("", box => {
    const draw = () => { const q = SGA.q.toLowerCase(), L = SGA.users.filter(u => !q || (u.name + " " + u.emp_id + " " + u.dept).toLowerCase().includes(q));
      box.innerHTML = `<div class="row" style="align-items:center"><h2 style="flex:1;margin:0">ลายเซ็นของบัญชีอื่น</h2><button class="tm-x" data-close aria-label="ปิด">${I("x")}</button></div>
        <input id="sgaQ" value="${esc(SGA.q)}" placeholder="ค้นหาชื่อ / รหัสพนักงาน / แผนก" style="margin:10px 0" autocomplete="off">
        <div class="sga-l">${L.map(u => `<button data-emp="${esc(u.emp_id)}"><span><b>${esc(u.name)}</b><small>${esc(u.emp_id)} · ${esc(u.dept || "")}</small></span><em class="${u.has ? "y" : ""}">${u.has ? `มีลายเซ็น ${u.has} แบบ` : "ยังไม่มี"}</em></button>`).join("") || `<p class="sub">ไม่พบบัญชี</p>`}</div>`;
      box.querySelectorAll("[data-close]").forEach(x => x.onclick = closeModal);
      const qi = box.querySelector("#sgaQ"); qi.oninput = () => { SGA.q = qi.value; const p = qi.selectionStart; draw(); const n = box.querySelector("#sgaQ"); n.focus(); n.setSelectionRange(p, p); };
      box.querySelectorAll("[data-emp]").forEach(b => b.onclick = () => sgaEdit(SGA.users.find(u => u.emp_id === b.dataset.emp))); };
    draw();
  }, "sga");
}
async function sgaEdit(u) {
  const st = { list: [], n: 0, src: null, out: "", sens: 50, ink: "orig", loaded: false }, H = { "X-Sig-Pin": SGA.pin }, url = n => `/api/sig-admin/${encodeURIComponent(u.emp_id)}?n=${n}`;
  modal("", box => {
    const draw = () => { box.innerHTML = `<div class="row" style="align-items:center"><button class="soft sm" data-back style="flex:0 0 auto">← กลับ</button><h2 style="flex:1;margin:0 8px">ลายเซ็นของ ${esc(u.name)} <small class="sub">(${esc(u.emp_id)})</small></h2></div>
      <div class="sig-box ${st.src ? "edit" : ""}" style="margin-top:10px">${sigSlotsHtml(st, "บันทึกให้บัญชีนี้")}</div>`;
      box.querySelector("[data-back]").onclick = sgaList; };
    draw();
    sigSlotsWire(box, st, draw, {
      save: (n, png) => sgaApi(url(n), { method: "POST", body: JSON.stringify({ png }) }),
      del: n => sgaApi(url(n), { method: "DELETE" }),
      after: () => { u.has = st.list.length; if (MY.acct && MY.acct.emp_id === u.emp_id) SIG.loaded = false; } });
    (async () => { const slots = (u.slots || []).length ? u.slots : [1];
      st.list = (await Promise.all(slots.map(async n => ({ n, url: await sigFetchUrl(url(n), H) })))).filter(x => x.url); st.loaded = true; draw(); })();
  }, "sga");
}
