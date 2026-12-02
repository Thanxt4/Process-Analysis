/* ================= ตั้งค่าหัวข้อเพิ่มเติมของการตอบกลับ PD (ต้องใส่รหัส) ================= */
const PCFG = { pin: "", rows: [] };
function pdrCfgOpen(){
  $("#pdrCfg").hidden = false; document.body.style.overflow = "hidden";
  if(!PCFG.pin) return pdrCfgPin();
  PCFG.rows = PDRF.map(f => ({...f})); pdrCfgDraw();
}
function pdrCfgClose(){ $("#pdrCfg").hidden = true; if(!document.querySelector(".sheet-bg.on")) document.body.style.overflow = ""; }
function pdrCfgPin(err){
  $("#pdrCfg").innerHTML = `<div class="pcf pcf-pin"><div class="pcf-h"><b>${ic("gear", 16)} ตั้งค่าหัวข้อตอบกลับของ PD</b><button type="button" class="pcf-x" data-pcf="x" aria-label="ปิด">✕</button></div>
    <p>ใส่รหัสเพื่อแก้ไขหัวข้อ</p><input type="password" id="pcfPin" inputmode="numeric" autocomplete="off" placeholder="รหัส">${err ? `<p class="pcf-err">${esc(err)}</p>` : ""}
    <button type="button" class="btn pcf-go" data-pcf="pin">ยืนยัน</button></div>`;
  setTimeout(() => $("#pcfPin").focus(), 50);
}
const PCF_T = [["text", "ข้อความยาว"], ["line", "ข้อความสั้น"], ["date", "วันที่"]];
function pdrCfgDraw(){
  const R = PCFG.rows;
  $("#pdrCfg").innerHTML = `<div class="pcf"><div class="pcf-h"><b>${ic("gear", 16)} ตั้งค่าหัวข้อตอบกลับของ PD</b><button type="button" class="pcf-x" data-pcf="x" aria-label="ปิด">✕</button></div>
    <p class="pcf-s">หัวข้อหลัก (Containment · Root Cause · Corrective · Preventive · Noti No · Due date) มีให้เสมอ · ตั้งหัวข้อเพิ่มเติมได้ที่นี่ ทุกคนจะเห็นชุดเดียวกันในฟอร์มตอบกลับ</p>
    <div class="pcf-l">${R.length ? R.map((f, i) => `<div class="pcf-r"><span class="pcf-n">${i + 1}</span>
      <input type="text" data-pcfl="${i}" maxlength="60" value="${esc(f.label)}" placeholder="ชื่อหัวข้อ เช่น ผู้รับผิดชอบ">
      <input type="text" data-pcfh="${i}" maxlength="120" value="${esc(f.hint || "")}" placeholder="คำอธิบาย (ไม่บังคับ)">
      <select data-pcft="${i}">${PCF_T.map(([v, l]) => `<option value="${v}" ${(f.type || "text") === v ? "selected" : ""}>${l}</option>`).join("")}</select>
      <span class="pcf-a"><button type="button" data-pcfu="${i}" ${i ? "" : "disabled"} aria-label="เลื่อนขึ้น">▲</button><button type="button" data-pcfd="${i}" ${i < R.length - 1 ? "" : "disabled"} aria-label="เลื่อนลง">▼</button><button type="button" class="del" data-pcfx="${i}" aria-label="ลบ">✕</button></span></div>`).join("")
      : `<p class="muted-s" style="padding:10px 0">ยังไม่มีหัวข้อเพิ่มเติม · กด “＋ เพิ่มหัวข้อ”</p>`}</div>
    <button type="button" class="btn ghost pcf-add" data-pcf="add" ${R.length >= 20 ? "disabled" : ""}>＋ เพิ่มหัวข้อ</button>
    <div class="pcf-f"><button type="button" class="btn ghost" data-pcf="x">ยกเลิก</button><button type="button" class="btn pcf-go" data-pcf="save">บันทึก</button></div></div>`;
}
function pdrCfgGrab(){ document.querySelectorAll("#pdrCfg [data-pcfl]").forEach(i => { const r = PCFG.rows[+i.dataset.pcfl]; r.label = i.value; });
  document.querySelectorAll("#pdrCfg [data-pcfh]").forEach(i => { PCFG.rows[+i.dataset.pcfh].hint = i.value; });
  document.querySelectorAll("#pdrCfg [data-pcft]").forEach(i => { PCFG.rows[+i.dataset.pcft].type = i.value; }); }
$("#pdrCfg").addEventListener("click", async e => {
  if(e.target.id === "pdrCfg") return pdrCfgClose();
  const b = e.target.closest("button"); if(!b) return; const d = b.dataset;
  if(d.pcf === "x") return pdrCfgClose();
  if(d.pcf === "pin"){ const pin = $("#pcfPin").value.trim(); if(!pin) return $("#pcfPin").focus(); b.disabled = true;
    try{ const r = await api("/api/pdr/fields", {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({pin, check: true})});
      PCFG.pin = pin; PDRF = r.fields || []; PCFG.rows = PDRF.map(f => ({...f})); pdrCfgDraw(); }
    catch(err){ pdrCfgPin(err.message); } return; }
  pdrCfgGrab(); const R = PCFG.rows;
  if(d.pcf === "add"){ R.push({label: "", hint: "", type: "text"}); pdrCfgDraw(); const L = document.querySelectorAll("#pdrCfg [data-pcfl]"); if(L.length) L[L.length - 1].focus(); return; }
  if(d.pcfu != null){ const i = +d.pcfu; [R[i - 1], R[i]] = [R[i], R[i - 1]]; return pdrCfgDraw(); }
  if(d.pcfd != null){ const i = +d.pcfd; [R[i + 1], R[i]] = [R[i], R[i + 1]]; return pdrCfgDraw(); }
  if(d.pcfx != null){ R.splice(+d.pcfx, 1); return pdrCfgDraw(); }
  if(d.pcf === "save"){ const rows = R.filter(r => String(r.label || "").trim()); b.disabled = true;
    try{ const r = await api("/api/pdr/fields", {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({pin: PCFG.pin, fields: rows})});
      PDRF = r.fields || []; toast("บันทึกหัวข้อแล้ว ✓"); pdrCfgClose();
      Object.keys(PDR_UI).forEach(sid => { pdrGrab(sid); pdrRedraw(sid); }); }
    catch(err){ toast(err.message, true); b.disabled = false; if(/รหัส/.test(err.message)){ PCFG.pin = ""; pdrCfgPin(err.message); } } }
});
$("#pdrCfg").addEventListener("keydown", e => { if(e.key === "Enter" && e.target.id === "pcfPin"){ e.preventDefault(); document.querySelector('#pdrCfg [data-pcf="pin"]').click(); } if(e.key === "Escape") pdrCfgClose(); });

