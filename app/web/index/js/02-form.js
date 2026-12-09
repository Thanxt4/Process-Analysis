/* ---------- form tab ---------- */
function renderRoundPicker(){
  if(!formRound || !canEdit(formRound)) formRound = CFG.current_round;
  const n = CFG.backdate_days ?? 7, opts = [];
  for(let i = 0; i <= n; i++){
    const d = new Date(CFG.current_round+"T00:00:00"); d.setDate(d.getDate()-i);
    const iso = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
    opts.push(`<option value="${iso}" ${iso===formRound?"selected":""}>${i===0?"รอบปัจจุบัน · ":""}${thDate(iso)}${i===1?" (เมื่อวาน)":""}</option>`);
  }
  $("#formRoundSel").innerHTML = opts.join("");
  const cal = $("#formRoundDate"); if(cal){ const last = opts.length ? opts[opts.length-1].match(/value="([^"]+)"/)[1] : CFG.current_round; cal.min = last; cal.max = CFG.current_round; cal.value = formRound; }
  const late = formRound !== CFG.current_round;
  $("#lateBar").hidden = !late;
  if(late) $("#lateBar").textContent = `กำลังส่งย้อนหลังของรอบ ${thDate(formRound)} — ข้อมูลจะไปอยู่ในรอบนั้น และสไลด์ของรอบนั้นจะอัปเดตให้อัตโนมัติ`;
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
    const pill = it.extra ? `<span class="pill opt">เพิ่มเติม</span>` : it.issue ? `<span class="pill ng">พบปัญหา</span>` : it.noact ? `<span class="pill na">${NO_ACT}</span>` : it.checked ? `<span class="pill ok">ตรวจแล้ว</span>` : it.pilot ? `<span class="pill opt">ไม่บังคับ</span>` : `<span class="pill">ยังไม่ตรวจ</span>`;
    return `<button class="item" data-a="${it.id}"><span class="mark ${cls}">${it.issue?"!":it.checked?"✓":""}</span>
      <span class="t"><span class="zl">${hl(zLabel(z), fQuery)}</span><b>${it.extra?"":`<span class="no">${it.no}</span>`}${hl(it.name, fQuery)}${procTag(it)}</b></span>${pill}</button>`;
  }).join("") : `<div class="empty">ไม่พบหัวข้อที่ตรงกับ "${esc($("#formSearch").value)}"</div>`;
}
$("#formSearch").addEventListener("input", e => { fQuery = norm(e.target.value); renderSearch(); });
$("#searchResults").addEventListener("click", e => { const b = e.target.closest(".item"); if(b) openSheet(b.dataset.a, formRound || CFG.current_round); });
// เลือกวันจากปฏิทิน (ย้อนหลังได้ตามที่ตั้งไว้) → เหมือนเลือกในรายการ
$("#formRoundDate").addEventListener("click", e => { try{ e.target.showPicker(); }catch{} });
$("#formRoundDate").addEventListener("change", e => { const v = e.target.value, sel = $("#formRoundSel");
  if(!v) return; if(![...sel.options].some(o => o.value === v)){ toast(`เลือกได้ตั้งแต่ ${thDate(e.target.min)} ถึง ${thDate(e.target.max)}`); e.target.value = formRound; return; }
  if(v === formRound) return; sel.value = v; sel.dispatchEvent(new Event("change")); });
$("#formRoundSel").addEventListener("change", async e => {
  formRound = e.target.value; curZone = null; curGroup = null; curSub = null;
  FSTATUS = formRound !== CFG.current_round ? await api("/api/status?round="+formRound) : null;
  renderForm();
});
