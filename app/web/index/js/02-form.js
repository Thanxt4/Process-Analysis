/* ---------- form tab ---------- */
function renderRoundPicker(){
  if(!formRound || formRound > CFG.current_round) formRound = CFG.current_round;  // ย้อนดูได้ทุกวัน (ส่ง/แก้ได้เฉพาะในช่วงย้อนหลังที่ตั้งไว้)
  const n = CFG.backdate_days ?? 7, opts = [];
  for(let i = 0; i <= n; i++){
    const d = new Date(CFG.current_round+"T00:00:00"); d.setDate(d.getDate()-i);
    const iso = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
    opts.push(`<option value="${iso}" ${iso===formRound?"selected":""}>${i===0?"รอบปัจจุบัน · ":""}${thDate(iso)}${i===1?" (เมื่อวาน)":""}</option>`);
  }
  if(!canEdit(formRound)) opts.push(`<option value="${formRound}" selected>${thDate(formRound)} (ดูอย่างเดียว)</option>`);  // วันที่เลือกจากปฏิทิน เกินช่วงส่งย้อนหลัง
  $("#formRoundSel").innerHTML = opts.join("");
  const cal = $("#formRoundDate"); if(cal){ cal.removeAttribute("min"); cal.max = CFG.current_round; cal.value = formRound; }
  const late = formRound !== CFG.current_round, ro = !canEdit(formRound);
  $("#lateBar").hidden = !late; $("#lateBar").classList.toggle("ro", ro);
  if(late) $("#lateBar").textContent = ro ? `กำลังดูรอบ ${thDate(formRound)} — ดูอย่างเดียว (ส่ง / แก้ไขย้อนหลังได้ไม่เกิน ${n} วัน)` : `กำลังส่งย้อนหลังของรอบ ${thDate(formRound)} — ข้อมูลจะไปอยู่ในรอบนั้น และสไลด์ของรอบนั้นจะอัปเดตให้อัตโนมัติ`;
}
let fQuery = "";
function renderSearch(){
  const on = !!fQuery;
  $("#searchResults").hidden = !on; $("#zoneBlock").hidden = on;
  if(!on) return;
  const rows = [];
  FS().zones.forEach(z => z.items.forEach(it => {
    const hay = norm(`${it.extra?"":it.no} ${it.name} ${zLabel(z)} ${it.proc||""} ${custText(it)}`);
    if(hay.includes(fQuery)) rows.push({z, it});
  }));
  $("#searchResults").innerHTML = rows.length ? rows.slice(0, 60).map(({z, it}) => {
    const cls = it.issue ? "ng" : it.checked ? "ok" : "";
    const pill = it.extra ? `<span class="pill opt">เพิ่มเติม</span>` : it.issue ? `<span class="pill ng">พบปัญหา</span>` : it.noact ? `<span class="pill na">${NO_ACT}</span>` : it.pending ? `<span class="pill pend">${PENDING}</span>` : it.checked ? `<span class="pill ok">ตรวจแล้ว</span>` : it.pilot ? `<span class="pill opt">ไม่บังคับ</span>` : `<span class="pill">ยังไม่ตรวจ</span>`;
    return `<button class="item" data-a="${it.id}"><span class="mark ${cls}">${it.issue?"!":it.checked?"✓":""}</span>
      <span class="t"><span class="zl">${hl(zLabel(z), fQuery)}</span><b>${it.extra?"":`<span class="no">${it.no}</span>`}${hl(it.name, fQuery)}${procTag(it)}</b></span>${pill}</button>`;
  }).join("") : `<div class="empty">ไม่พบหัวข้อที่ตรงกับ "${esc($("#formSearch").value)}"</div>`;
}
$("#formSearch").addEventListener("input", e => { fQuery = norm(e.target.value); renderSearch(); });
$("#searchResults").addEventListener("click", e => { const b = e.target.closest(".item"); if(b) openSheet(b.dataset.a, formRound || CFG.current_round); });
// เลือกวันจากปฏิทิน (ย้อนหลังได้ตามที่ตั้งไว้) → เหมือนเลือกในรายการ
$("#formRoundDate").addEventListener("click", e => { try{ e.target.showPicker(); }catch{} });
$("#formRoundDate").addEventListener("change", e => { const v = e.target.value, sel = $("#formRoundSel");
  if(!v) return; if(v > CFG.current_round){ toast("เลือกได้ถึงรอบปัจจุบัน"); e.target.value = formRound; return; }
  if(v === formRound) return;
  if(![...sel.options].some(o => o.value === v)) sel.insertAdjacentHTML("beforeend", `<option value="${v}">${thDate(v)} (ดูอย่างเดียว)</option>`);
  sel.value = v; sel.dispatchEvent(new Event("change")); });
$("#formRoundSel").addEventListener("change", async e => {
  formRound = e.target.value; curZone = null; curGroup = null; curSub = null; curList = null;
  FSTATUS = formRound !== CFG.current_round ? await api("/api/status?round="+formRound) : null;
  renderForm();
});
