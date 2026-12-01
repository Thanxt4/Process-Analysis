/* ---------- modal ---------- */
function modal(html, wire, cls) { $("#modalRoot").innerHTML = `<div class="modal"><div class="box ${cls || ""}">${html}</div></div>`; const box = $("#modalRoot .box"); box.querySelectorAll("[data-close]").forEach(b => b.onclick = closeModal); $("#modalRoot .modal").onclick = e => { if (e.target.classList.contains("modal") && S.user) closeModal(); }; wire && wire(box); }
function closeModal() { $("#modalRoot").innerHTML = ""; }
function confirmBox(msg, ok) { modal(`<h2>${esc(msg)}</h2><div class="row" style="margin-top:16px"><button class="blk" data-close>ยกเลิก</button><button class="blk pri" id="cfOk">ยืนยัน</button></div>`, box => box.querySelector("#cfOk").onclick = () => { closeModal(); ok(); }); }
function askName(force) {
  modal(`<h2>ชื่อผู้บันทึก</h2><p class="sub" style="margin:2px 0 12px">ใช้แสดงในรายการว่าใครบันทึก</p><input id="nm" value="${esc(S.user)}" placeholder="ชื่อเล่น หรือ ชื่อ-สกุล">
    <div class="row" style="margin-top:14px">${force ? "" : '<button class="blk" data-close>ยกเลิก</button>'}<button class="blk pri" id="nmOk">บันทึก</button></div>`, box => {
    box.querySelector("#nmOk").onclick = () => { const v = box.querySelector("#nm").value.trim(); if (!v) return; S.user = v; setName(v); if (S.draft && !S.editingId) S.draft.by = v; closeModal(); render(); };
  });
}

setRole(S.role);
if (!S.role) showLock(true);  // ยังไม่ได้เข้าสู่ระบบ: แสดงหน้าใส่รหัสเลย ไม่ต้องรอเซิร์ฟเวอร์
