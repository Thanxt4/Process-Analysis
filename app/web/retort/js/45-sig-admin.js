/* ---------- ลายเซ็นของบัญชีอื่น: ใส่รหัส (0000) → เลือกบัญชี → ถ่ายรูป/เลือกรูป → ตัดพื้นหลัง (ใช้ sigProcess) → บันทึกให้บัญชีนั้น */
const SGA = { pin: "", users: [], q: "", who: null, cur: "", src: null, out: "", sens: 50, ink: "orig" };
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
        <div class="sga-l">${L.map(u => `<button data-emp="${esc(u.emp_id)}"><span><b>${esc(u.name)}</b><small>${esc(u.emp_id)} · ${esc(u.dept || "")}</small></span><em class="${u.has ? "y" : ""}">${u.has ? "มีลายเซ็นแล้ว" : "ยังไม่มี"}</em></button>`).join("") || `<p class="sub">ไม่พบบัญชี</p>`}</div>`;
      box.querySelectorAll("[data-close]").forEach(x => x.onclick = closeModal);
      const qi = box.querySelector("#sgaQ"); qi.oninput = () => { SGA.q = qi.value; const p = qi.selectionStart; draw(); const n = box.querySelector("#sgaQ"); n.focus(); n.setSelectionRange(p, p); };
      box.querySelectorAll("[data-emp]").forEach(b => b.onclick = () => sgaEdit(SGA.users.find(u => u.emp_id === b.dataset.emp))); };
    draw();
  }, "sga");
}
async function sgaEdit(u) {
  Object.assign(SGA, { who: u, cur: "", src: null, out: "" });
  try { const r = await fetch("/api/sig-admin/" + encodeURIComponent(u.emp_id), { headers: { "X-Sig-Pin": SGA.pin }, cache: "no-store" });
    if (r.ok) { const b = await r.blob(); SGA.cur = await new Promise(z => { const fr = new FileReader(); fr.onload = () => z(fr.result); fr.readAsDataURL(b); }); } } catch {}
  modal("", box => {
    const run = () => { if (SGA.src) SGA.out = sigProcess(SGA.src, SGA.sens, SGA.ink); draw(); };
    const draw = () => { const edit = !!SGA.src;
      box.innerHTML = `<div class="row" style="align-items:center"><button class="soft sm" data-back style="flex:0 0 auto">← กลับ</button><h2 style="flex:1;margin:0 8px">ลายเซ็นของ ${esc(u.name)} <small class="sub">(${esc(u.emp_id)})</small></h2></div>
      <div class="sig-box ${edit ? "edit" : ""}" style="margin-top:10px"><div class="sig-prev">${edit ? (SGA.out ? `<img src="${SGA.out}" alt="">` : `<span class="sub">ไม่พบเส้นลายเซ็น · ลองเพิ่มความไว หรือถ่ายใหม่</span>`)
        : SGA.cur ? `<img src="${SGA.cur}" alt="">` : `<span class="sub">ยังไม่มีลายเซ็น</span>`}</div>
      ${edit ? `<div class="sig-ctl"><label><span>ความไวในการเก็บเส้น</span><input type="range" id="sgaSens" min="0" max="100" value="${SGA.sens}"></label>
          <div class="seg sm">${[["orig", "สีเดิม"], ["black", "ดำ"], ["blue", "น้ำเงิน"]].map(([v, l]) => `<button data-ink="${v}" class="${SGA.ink === v ? "on" : ""}">${l}</button>`).join("")}</div></div>
        <div class="row"><button class="blk" data-x>ยกเลิก</button><button class="blk pri" data-ok ${SGA.out ? "" : "disabled"}>${I("check")}บันทึกให้บัญชีนี้</button></div>`
      : `<div class="row sig-btns"><label class="blk">${I("camera")}ถ่ายรูปลายเซ็น<input type="file" accept="image/*" capture="environment" data-f hidden></label>
          <label class="blk">${I("image")}เลือกรูป<input type="file" accept="image/*" data-f hidden></label>${SGA.cur ? `<button class="blk" data-del>${I("trash")}ลบ</button>` : ""}</div>`}</div>`; };
    draw();
    box.onchange = e => { const t = e.target; if (t.dataset.f == null || !t.files[0]) return; const img = new Image();
      img.onload = () => { SGA.src = img; run(); URL.revokeObjectURL(img.src); }; img.onerror = () => toast("เปิดรูปไม่ได้"); img.src = URL.createObjectURL(t.files[0]); };
    box.oninput = e => { if (e.target.id === "sgaSens") { SGA.sens = +e.target.value; clearTimeout(SGA.t); SGA.t = setTimeout(run, 120); } };
    box.onclick = async e => { const b = e.target.closest("button"); if (!b) return; const ds = b.dataset;
      if (ds.back != null) sgaList();
      else if (ds.ink) { SGA.ink = ds.ink; run(); }
      else if (ds.x != null) { SGA.src = null; SGA.out = ""; draw(); }
      else if (ds.ok != null) { b.disabled = true;
        try { await sgaApi("/api/sig-admin/" + encodeURIComponent(u.emp_id), { method: "POST", body: JSON.stringify({ png: SGA.out }) });
          u.has = true; SGA.cur = SGA.out; SGA.src = null; SGA.out = ""; draw(); toast(`บันทึกลายเซ็นของ ${u.name} แล้ว`);
          if (MY.acct && MY.acct.emp_id === u.emp_id) { SIG.url = SGA.cur; } }
        catch (err) { b.disabled = false; toast("บันทึกไม่สำเร็จ: " + err.message); } }
      else if (ds.del != null) { if (!confirm(`ลบลายเซ็นของ ${u.name}?`)) return;
        try { await sgaApi("/api/sig-admin/" + encodeURIComponent(u.emp_id), { method: "DELETE" }); u.has = false; SGA.cur = ""; draw(); toast("ลบลายเซ็นแล้ว"); }
        catch (err) { toast("ลบไม่สำเร็จ: " + err.message); } } };
  }, "sga");
}
