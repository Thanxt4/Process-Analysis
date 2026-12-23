/* ---------- แก้ไขหัวข้อ Checklist (รหัส) ---------- */
let editPin = "", editZones = [];
$("#editBtn").onclick = async () => {
  const pin = editPin || prompt("ใส่รหัสสำหรับแก้ไขหัวข้อ Checklist");
  if(!pin) return;
  try{
    const r = await api("/api/admin/check", {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({pin})});
    editPin = pin; editZones = JSON.parse(JSON.stringify(r.zones)); renderEditor();
    respUsersLoad().then(() => renderEditor());
    $("#editBg").classList.add("on"); document.body.style.overflow="hidden";
  }catch(err){ editPin=""; toast(err.message, true); }
};
function closeEditor(){ $("#editBg").classList.remove("on"); document.body.style.overflow=""; }
$("#editClose").onclick = closeEditor; $("#editCancel").onclick = closeEditor;
const EYE_ON = `<svg class="ic" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>`;
const EYE_OFF = `<svg class="ic" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3l18 18"/><path d="M10.6 5.1A10.7 10.7 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a10 10 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>`;
/* ตัวช่วยหาหัวข้อ: กรอง Process Control / GMP · เลือกพื้นที่ · ค้นหา · เรียงพื้นที่ (เฉพาะการแสดง ไม่เปลี่ยนลำดับที่บันทึก) */
const ED = { deck: store.get("pc_eddeck", "all"), zone: "all", q: "", sort: store.get("pc_edsort", "orig") };
const edNorm = t => String(t || "").toLowerCase().replace(/\s+/g, " ").trim();
function edTools(){
  const decks = [["all", "ทั้งหมด"], ["pc", "Process Control"], ["gmp", "GMP"]].concat(editZones.some(z => z.deck === "retort") ? [["retort", "Retort (เก่า)"]] : []);
  const cnt = d => editZones.filter(z => d === "all" || (z.deck || "pc") === d).reduce((a, z) => a + z.items.filter(it => !it.extra).length, 0);
  const zs = editZones.map((z, zi) => ({z, zi})).filter(({z}) => ED.deck === "all" || (z.deck || "pc") === ED.deck);
  const og = d => { const L = zs.filter(({z}) => (z.deck || "pc") === d); return L.length ? `<optgroup label="${deckName(d)}">${L.map(({z, zi}) => `<option value="${zi}" ${String(ED.zone) === String(zi) ? "selected" : ""}>${esc(z.name || "(ยังไม่ตั้งชื่อ)")} · ${z.items.filter(it => !it.extra).length} หัวข้อ</option>`).join("")}</optgroup>` : ""; };
  $("#edTools").innerHTML = `<div class="edt-r"><div class="seg sm" id="edDeck">${decks.map(([k, l]) => `<button type="button" data-ed="${k}" class="${ED.deck === k ? "on" : ""}">${l} <b>${cnt(k)}</b></button>`).join("")}</div>
      <select id="edZone" aria-label="เลือกพื้นที่"><option value="all">ทุกพื้นที่ (${zs.length})</option>${["pc", "gmp", "retort"].map(og).join("")}</select>
      <select id="edSort" aria-label="เรียงพื้นที่"><option value="orig" ${ED.sort === "orig" ? "selected" : ""}>เรียงพื้นที่: ลำดับเดิม</option><option value="name" ${ED.sort === "name" ? "selected" : ""}>เรียงพื้นที่: ชื่อ ก → ฮ</option><option value="count" ${ED.sort === "count" ? "selected" : ""}>เรียงพื้นที่: หัวข้อมาก → น้อย</option></select></div>
    <div class="edt-r"><input type="search" id="edQ" value="${esc(ED.q)}" placeholder="ค้นหาหัวข้อ / เลขลำดับ / กระบวนการ" autocomplete="off"><span class="edt-n" id="edN"></span></div>`;
}
/* ----- Check List ลูกค้า (MARS, Smucker, Weruva) = สำเนาหัวข้อ เก็บแยกใน z.citems · แต่ละข้อลิงก์กับหัวข้อใน Check List ทั่วไป (links)
   ผลตรวจที่ส่งจากเมนูไหนก็บันทึกที่หัวข้อทั่วไปที่ลิงก์ไว้ (ข้อมูลชุดเดียว เคสเดียว) · สำเนาแก้ชื่อ/เลขที่/ลำดับ/ลูกค้าได้เอง ----- */
const edKey = t => edNorm(t).replace(/^\d+[.)\s]*/, "").replace(/[\s.,:;()\-–—]+/g, "");
const edCit = z => (z.citems = Array.isArray(z.citems) ? z.citems : []);
const edCitLbl = c => `ข้อ ${c.no ?? ""} ${c.name || ""}`.trim();
function edLinkCell(z, it){
  if(!it.id) return `<div class="e-link"><small class="e-twin">กด บันทึกการแก้ไข ก่อน แล้วจึงส่งหัวข้อนี้ไป Check List ลูกค้าได้</small></div>`;
  const C = edCit(z), linked = C.filter(c => (c.links || []).includes(it.id));
  if(linked.length) return `<div class="e-link on" title="ผลตรวจของหัวข้อนี้แสดงที่ Check List ลูกค้าด้วย (บันทึกครั้งเดียว นับเคสเดียว)"><span>${ic("link", 14)} ลิงก์กับ Check List ลูกค้า</span>
    ${linked.map(c => `<b>${esc(edCitLbl(c))} <span class="ctag c-${custKey(c).toLowerCase()}">${esc(custText(c))}</span></b>`).join("")}
    <button type="button" class="e-unlink" title="เลิกลิงก์ (หัวข้อในทั้งสอง Check List ยังอยู่ · ผลตรวจเดิมไม่หาย)">ยกเลิกลิงก์</button></div>`;
  const k = edKey(it.name), twin = k ? C.find(c => edKey(c.name) === k) : null, own = custVal(custList(it.cust));
  const pre = it._lc != null ? it._lc : twin ? "link:" + C.indexOf(twin) : own ? "new:" + own : "";
  const opt = (v, l) => `<option value="${esc(v)}" ${v === pre ? "selected" : ""}>${esc(l)}</option>`;
  return `<div class="e-link"><label><span>เป็นหัวข้อเดียวกับ Check List ลูกค้า</span><select class="e-lcust" aria-label="ส่งหัวข้อนี้ไป Check List ลูกค้า">${opt("", "— ไม่มีใน Check List ลูกค้า —")}
      ${C.length ? `<optgroup label="ลิงก์กับหัวข้อที่มีใน Check List ลูกค้า">${C.map((c, ci) => opt("link:" + ci, `${edCitLbl(c)} (${custText(c)})`)).join("")}</optgroup>` : ""}
      <optgroup label="คัดลอกเป็นหัวข้อใหม่ใน Check List ลูกค้า">${(own && !CUST_MENU.includes(own) ? [own] : []).concat(CUST_MENU).map(c => opt("new:" + c, `ใหม่ · ${custTxt(c)}`)).join("")}</optgroup></select></label>
    <button type="button" class="e-send" ${pre ? "" : "disabled"} title="ส่งข้อมูลหัวข้อนี้ไป Check List ลูกค้า (ลิงก์ข้อมูลกัน)">${ic("link", 13)} ส่งไป Check List ลูกค้า</button>
    ${twin ? `<small class="e-twin">ชื่อเดียวกับ ${esc(edCitLbl(twin))} ใน Check List ลูกค้า (${esc(custText(twin))})</small>` : ""}</div>`;
}
// รายการ Check List ลูกค้าของพื้นที่ (ใต้ Check List ทั่วไป)
function edCitBlock(z, zi){
  const C = edCit(z), name = id => { const g = z.items.find(x => x.id === id); return g ? `ข้อ ${g.no} ${g.name}` : "(หัวข้อถูกลบ)"; };
  return `<div class="ecl"><div class="ecl-h">${ic("users", 15)} <b>Check List ลูกค้า</b> <span>สำเนาหัวข้อ MARS, Smucker, Weruva · ${C.length} หัวข้อ · ผลตรวจมาจากหัวข้อใน Check List ทั่วไปที่ลิงก์ไว้</span></div>
    ${C.length ? C.map((c, ci) => `<div class="ecr" data-z="${zi}" data-c="${ci}">
      <input type="text" class="e-cno" value="${esc(c.no ?? "")}" placeholder="ลำดับ">
      <textarea class="e-cname" rows="1" placeholder="ชื่อหัวข้อใน Check List ลูกค้า">${esc(c.name || "")}</textarea>
      <button type="button" class="e-cust c-${custKey(c).toLowerCase()}" title="ลูกค้าของหัวข้อนี้ · แตะเพื่อติ๊กเลือก"><span>${esc(custText(c) || "เลือกลูกค้า")}</span><i>▾</i></button>
      <div class="ecr-l">${ic("link", 13)} ลิงก์กับ ${(c.links || []).map(l => `<b>${esc(name(l))}</b>`).join(" · ") || "—"}</div>
      <div class="acts"><button type="button" class="cup" ${ci === 0 ? "disabled" : ""} title="เลื่อนขึ้น">▲</button><button type="button" class="cdown" ${ci >= C.length - 1 ? "disabled" : ""} title="เลื่อนลง">▼</button>
        <button type="button" class="cdel" title="เอาออกจาก Check List ลูกค้า (หัวข้อใน Check List ทั่วไปยังอยู่)"><svg class="ic" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg></button></div>
    </div>`).join("") : `<p class="ecl-empty">ยังไม่มีหัวข้อ · เลือกที่คอลัมน์ "Check List ลูกค้า" ของหัวข้อด้านบน แล้วกด ส่งไป Check List ลูกค้า</p>`}</div>`;
}
function edGrow(t){ t.style.height = "auto"; t.style.height = t.scrollHeight + 2 + "px"; }
function renderEditor(){
  edTools();
  const q = edNorm(ED.q), hitIt = it => !q || edNorm(`${it.no} ${it.name} ${it.proc || ""} ${custText(it)}`).includes(q);
  let shownN = 0;
  const block = (z, zi) => {
    const rows = z.items.map((it, ii) => {
      if(q && !hitIt(it) && !edNorm(z.name).includes(q)) return "";
      if(!it.extra) shownN++;
      const movable = !it.extra;
      return `<div class="er ${it.extra?"extra":""} ${it.paused?"paused":""}" data-z="${zi}" data-i="${ii}">
        <input type="text" class="e-no" value="${esc(it.no)}" ${it.extra?"disabled":""} placeholder="ลำดับ">
        <textarea class="e-name" rows="1" placeholder="ชื่อรายการตรวจ">${esc(it.name)}</textarea>
        ${it.extra ? `<span></span>` : `<select class="e-proc" title="อยู่ในกระบวนการไหน"><option value="">— กระบวนการ —</option>${(CFG.process_tags||[]).concat(it.proc && !(CFG.process_tags||[]).includes(it.proc) ? [it.proc] : []).map(t=>`<option ${t===it.proc?"selected":""}>${esc(t)}</option>`).join("")}</select>`}
        ${it.extra ? `<span></span>` : `<button type="button" class="e-cust c-${custKey(it).toLowerCase()}" title="Checklist นี้ใช้กับลูกค้าไหน · แตะเพื่อติ๊กเลือก"><span>${esc(custText(it) || "ไม่มีลูกค้า")}</span><i>▾</i></button>`}
        ${it.extra ? `<span></span>` : edLinkCell(z, it)}
        <div class="acts">${movable?`<button type="button" class="hidet ${it.paused?"on":""}" title="${it.paused?"ซ่อนอยู่ · แตะเพื่อแสดงในฟอร์มอีกครั้ง":"ซ่อนหัวข้อนี้ (ไม่แสดงในฟอร์มและ Dashboard · ข้อมูลเก่ายังอยู่)"}">${it.paused?EYE_OFF:EYE_ON}</button>`:""}${movable?`<button type="button" class="pilt ${it.pilot?"on":""}" title="★ หัวข้อใหม่/ทดลอง: แสดงใน Dashboard แต่ยังไม่นับใน % (กดอีกครั้งเพื่อเริ่มนับ)">★</button>`:""}${movable?`<button type="button" class="qtyt ${it.qty?"on":""}" title="ช่องให้พนักงานกรอกจำนวน (เช่น จำนวนคันแยกตามห้อง)">#</button><button type="button" class="guidet ${it.guide?"on":""}" title="${it.guide?"มีวิธีตรวจแล้ว · แตะเพื่อแก้ไข":"เพิ่มวิธีตรวจ (หน้างานเห็นในฟอร์ม)"}"><svg class="ic" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 4h7a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H2z"/><path d="M22 4h-7a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h8z"/></svg></button>
        <button type="button" class="up" ${ii===0?"disabled":""} title="เลื่อนขึ้น">▲</button>
        <button type="button" class="down" ${ii>=z.items.filter(x=>!x.extra).length-1?"disabled":""} title="เลื่อนลง">▼</button>
        <button type="button" class="del" title="ลบรายการ"><svg class="ic" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg></button>`:`<span class="note">หัวข้อเพิ่มเติม</span>`}</div>
        ${it._off && !it.paused ? `<div class="e-off">⚠ หัวข้อนี้ไม่ขึ้นในฟอร์มวันนี้: ${esc(it._off)} · กด <b>บันทึกการแก้ไข</b> เพื่อให้กลับมาแสดง</div>` : ""}
        ${!it.extra && (it.guide || it._gopen) ? `<div class="e-guide"><span>วิธีตรวจ / จุดที่ต้องดู <small>(หน้างานเห็นในฟอร์มตอนกรอก)</small></span><textarea class="e-guidein" rows="3" placeholder="เช่น 1) ดูอุณหภูมิที่จอ PLC ต้อง 121–123 °C  2) เปิดฝาตะกร้า ดูว่าไม่มีถาดล้ม  3) ถ่ายรูปหน้าจอแนบ">${esc(it.guide || "")}</textarea></div>` : ""}
        ${it.qty ? `<div class="e-qty"><span>ห้อง (คั่นด้วย ,)</span><input type="text" class="e-rooms" value="${esc((it.qty.rooms || []).join(", "))}" placeholder="เช่น ห้อง 1, ห้อง 2, ห้อง 3 (เว้นว่าง = กรอกยอดรวมอย่างเดียว)"><span>หน่วย</span><input type="text" class="e-unit" value="${esc(it.qty.unit || "คัน")}" style="flex:0 0 56px"></div>` : ""}</div>`;
    }).join("");
    return `<div class="ez" data-z="${zi}"><div class="ez-h">
      <input type="text" class="e-zname" value="${esc(z.name)}" placeholder="ชื่อพื้นที่">
      <input type="text" class="e-owner" value="${esc(z.owner)}" placeholder="ผู้รับผิดชอบ">
      <div class="e-resp"><span>ผู้รับผิดชอบ (หลังบ้าน · หน้างานไม่เห็น · รับแจ้งเตือนถ้ายังไม่ส่ง)</span><button type="button" class="e-respb" data-resp="${zi}">${respText(z) || "ยังไม่ได้เลือก · แตะเพื่อเลือก"}</button></div>
      <input type="text" class="e-sub" value="${esc(z.sub || "")}" placeholder="กลุ่มย่อย เช่น WH" title="พื้นที่ที่ใส่กลุ่มย่อยเดียวกัน จะรวมเป็นการ์ดเดียว กดแล้วเห็นจุดย่อยข้างใน">
      <button type="button" class="zcopy" title="คัดลอกพื้นที่นี้ (พร้อมรายการตรวจ)"><svg class="ic" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg></button>
      <button type="button" class="del zdel" title="ลบพื้นที่นี้"><svg class="ic" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg></button></div>
      ${rows}<button type="button" class="additem">＋ เพิ่มรายการ</button>${(z.deck || "pc") === "retort" ? "" : edCitBlock(z, zi)}</div>`;
  };
  const sect = (deck, title) => `<div class="ed-grp"><span>${title}</span><span class="ed-bulk">ลูกค้าทุกหัวข้อ: <button type="button" data-bulk="${deck}" data-v="">ไม่มีลูกค้า</button><button type="button" data-bulk="${deck}" data-v="${BOTH}">${BOTH_CUST}</button><button type="button" data-bulk="${deck}" data-v="Weruva,Smucker,MARS">Weruva, Smucker, MARS</button></span><span class="ed-bulk"><button type="button" data-psort="${deck}" title="${esc((CFG.process_tags || []).join(" → "))}">เรียงตามกระบวนการ</button></span></div>` +
    editZones.map((z, zi) => ({z, zi})).filter(({z, zi}) => (z.deck || "pc") === deck && (ED.zone === "all" || String(ED.zone) === String(zi)) && (!q || edNorm(z.name).includes(q) || z.items.some(hitIt)))
      .sort((a, b) => ED.sort === "name" ? String(a.z.name).localeCompare(String(b.z.name), "th", {numeric: true}) : ED.sort === "count" ? b.z.items.length - a.z.items.length : a.zi - b.zi)
      .map(({z, zi}) => block(z, zi)).join("") +
    `<button type="button" class="btn ghost addpage addzone" data-deck="${deck}">＋ เพิ่มพื้นที่${deck==="pc"?"":" " + deckName(deck)}</button>`;
  const show = d => ED.deck === "all" || ED.deck === d;
  $("#editZones").innerHTML = (show("pc") ? sect("pc", "Process Control") : "") + (show("gmp") ? sect("gmp", "GMP") : "") + (show("retort") && editZones.some(z => z.deck === "retort") ? sect("retort", "Retort Analysis (แบบเก่า)") : "");
  $("#editZones").querySelectorAll("textarea.e-name,textarea.e-cname").forEach(edGrow);
  $("#edN").textContent = q || ED.zone !== "all" ? `แสดง ${shownN} หัวข้อ` : "";
}
$("#edTools").addEventListener("click", e => { const b = e.target.closest("[data-ed]"); if(!b) return; ED.deck = b.dataset.ed; ED.zone = "all"; store.set("pc_eddeck", ED.deck); renderEditor(); $("#editBg .sheet").scrollTop = 0; });
$("#edTools").addEventListener("change", e => {
  if(e.target.id === "edZone"){ ED.zone = e.target.value; renderEditor(); $("#editBg .sheet").scrollTop = 0; }
  if(e.target.id === "edSort"){ ED.sort = e.target.value; store.set("pc_edsort", ED.sort); renderEditor(); }
});
$("#edTools").addEventListener("input", e => { if(e.target.id !== "edQ") return; ED.q = e.target.value; clearTimeout(ED.t);
  ED.t = setTimeout(() => { renderEditor(); const i = $("#edQ"); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 250); });
$("#editZones").addEventListener("input", e => {
  const ez = e.target.closest(".ez"); if(!ez) return; const z = editZones[+ez.dataset.z];
  if(e.target.classList.contains("e-zname")) z.name = e.target.value;
  else if(e.target.classList.contains("e-owner")) z.owner = e.target.value;
  else if(e.target.classList.contains("e-sub")) z.sub = e.target.value;
  else if(e.target.closest(".ecr")){ const c = edCit(z)[+e.target.closest(".ecr").dataset.c];
    if(e.target.classList.contains("e-cno")) c.no = e.target.value;
    else if(e.target.classList.contains("e-cname")){ if(/\n/.test(e.target.value)) e.target.value = e.target.value.replace(/\n+/g, " "); c.name = e.target.value; edGrow(e.target); } }
  else { const er = e.target.closest(".er"); const it = z.items[+er.dataset.i];
    if(e.target.classList.contains("e-no")) it.no = e.target.value;
    else if(e.target.classList.contains("e-proc")) it.proc = e.target.value;
    else if(e.target.classList.contains("e-lcust")){ it._lc = e.target.value; const sb = er.querySelector(".e-send"); if(sb) sb.disabled = !it._lc; }
    else if(e.target.classList.contains("e-rooms")) it.qty = {...it.qty, rooms: e.target.value.split(/[,，]/).map(x => x.trim()).filter(Boolean)};
    else if(e.target.classList.contains("e-unit")) it.qty = {...it.qty, unit: e.target.value.trim() || "คัน"};
    else if(e.target.classList.contains("e-guidein")){ it.guide = e.target.value; edGrow(e.target); }
    else { if(e.target.tagName === "TEXTAREA"){ if(/\n/.test(e.target.value)) e.target.value = e.target.value.replace(/\n+/g, " "); edGrow(e.target); } it.name = e.target.value; } }
});
// ผู้รับผิดชอบพื้นที่ (บัญชีผู้ใช้) → ได้รับแจ้งเตือนเมื่อพื้นที่ยังไม่ส่งก่อนตัดรอบ
// รายชื่อบัญชีสำหรับเลือกผู้รับผิดชอบ (หลังบ้าน · ต้องใส่รหัสแก้ไข) — หน้างานไม่เห็นข้อมูลนี้
const RESP = { users: [] };
async function respUsersLoad(){ try{ RESP.users = (await api("/api/admin/users", {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({pin: editPin})})).users || []; }catch{ RESP.users = []; } }
const pplName = emp => (RESP.users.find(u => u.emp === emp) || {}).name || emp;
const respText = z => (z.resp || []).map(pplName).map(esc).join(", ");
function respPopOpen(btn, z){
  custPopClose(); if(!RESP.users.length) respUsersLoad().then(() => { if($("#custPop")) respPopOpen(btn, z); });
  const p = document.createElement("div"); p.id = "custPop"; p.className = "resppop"; let q = "";
  const draw = () => { const cur = z.resp || [], L = RESP.users.filter(u => !q || `${u.name} ${u.dept} ${u.emp}`.toLowerCase().includes(q));
    p.innerHTML = `<input type="search" class="rp-q" placeholder="ค้นหาชื่อ / แผนก" value="${esc(q)}"><div class="rp-l">${L.map(u => `<label><input type="checkbox" value="${esc(u.emp)}" ${cur.includes(u.emp) ? "checked" : ""}>${esc(u.name)}<small>${esc(u.dept || "")}</small></label>`).join("") || `<p class="muted-s">${RESP.users.length ? "ไม่พบชื่อ" : "กำลังโหลดรายชื่อ…"}</p>`}</div>
      <div class="cp-b"><button type="button" class="cp-none">ล้าง</button><button type="button" class="ok">ตกลง</button></div>`;
    const qi = p.querySelector(".rp-q"); qi.oninput = () => { q = qi.value.trim().toLowerCase(); draw(); const n = p.querySelector(".rp-q"); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }; };
  draw(); document.body.appendChild(p);
  const r = btn.getBoundingClientRect(), h = p.offsetHeight, w = Math.max(r.width, 280);
  p.style.minWidth = w + "px"; p.style.left = Math.min(r.left, innerWidth - w - 8) + "px";
  p.style.top = (r.bottom + h + 8 > innerHeight ? Math.max(8, r.top - h - 6) : r.bottom + 6) + "px";
  const apply = () => { btn.innerHTML = respText(z) || "ยังไม่ได้เลือก · แตะเพื่อเลือก"; };
  p.addEventListener("change", e => { if(e.target.type !== "checkbox") return; const v = e.target.value, cur = new Set(z.resp || []); e.target.checked ? cur.add(v) : cur.delete(v); z.resp = [...cur]; apply(); });
  p.addEventListener("click", e => { if(e.target.closest(".cp-none")){ z.resp = []; apply(); draw(); } else if(e.target.closest(".ok")) custPopClose(); });
  p._btn = btn;
}
// ช่องลูกค้า: ติ๊กเลือกได้หลายลูกค้า (แบบตัวกรองใน Excel)
const CUST_DOT = {Weruva: "#10b981", Smucker: "#f43f5e", MARS: "#8b5cf6"};
function custPopClose(){ const p = $("#custPop"); if(p) p.remove(); }
function custPopOpen(btn, it){
  custPopClose();
  const p = document.createElement("div"); p.id = "custPop"; const cur = custList(it.cust);
  p.innerHTML = CUSTS.map(c => `<label><input type="checkbox" value="${c}" ${cur.includes(c) ? "checked" : ""}><span class="dot" style="background:${CUST_DOT[c]}"></span>${c}</label>`).join("") +
    `<div class="cp-sep"></div><label><input type="checkbox" class="cp-all" ${cur.length === CUSTS.length ? "checked" : ""}>(เลือกทั้งหมด)</label>
    <div class="cp-b"><button type="button" class="cp-none">ไม่มีลูกค้า</button><button type="button" class="ok">ตกลง</button></div>`;
  document.body.appendChild(p);
  const r = btn.getBoundingClientRect(), h = p.offsetHeight, w = Math.max(r.width, p.offsetWidth);
  p.style.minWidth = w + "px"; p.style.left = Math.min(r.left, innerWidth - w - 8) + "px";
  p.style.top = (r.bottom + h + 8 > innerHeight ? Math.max(8, r.top - h - 6) : r.bottom + 6) + "px";
  const apply = () => { const L = [...p.querySelectorAll("input[value]")].filter(x => x.checked).map(x => x.value);
    it.cust = custVal(L); btn.className = "e-cust c-" + custKey(it).toLowerCase(); btn.querySelector("span").textContent = custText(it) || "ไม่มีลูกค้า";
    p.querySelector(".cp-all").checked = L.length === CUSTS.length;
    const er = btn.closest(".er"), lc = er && er.querySelector(".e-link"); if(lc){ delete it._lc; lc.outerHTML = edLinkCell(editZones[+er.dataset.z], it); } };
  p.addEventListener("change", e => { if(e.target.classList.contains("cp-all")) p.querySelectorAll("input[value]").forEach(x => x.checked = e.target.checked); apply(); });
  p.addEventListener("click", e => { if(e.target.closest(".cp-none")){ p.querySelectorAll("input").forEach(x => x.checked = false); apply(); custPopClose(); } else if(e.target.closest(".ok")) custPopClose(); });
}
document.addEventListener("pointerdown", e => { if($("#custPop") && !e.target.closest("#custPop,.e-cust,.e-respb")) custPopClose(); }, true);
document.addEventListener("scroll", e => { if($("#custPop") && !(e.target.closest && e.target.closest("#custPop"))) custPopClose(); }, true);
document.addEventListener("keydown", e => { if(e.key === "Escape") custPopClose(); });
$("#editZones").addEventListener("click", e => {
  const b = e.target.closest("button"); if(!b) return;
  if(b.dataset.resp != null){ const z = editZones[+b.dataset.resp]; if($("#custPop") && $("#custPop")._btn === b) custPopClose(); else respPopOpen(b, z); return; }
  if(b.classList.contains("e-cust")){ const z = editZones[+b.closest(".ez").dataset.z], cr = b.closest(".ecr"), it = cr ? edCit(z)[+cr.dataset.c] : z.items[+b.closest(".er").dataset.i];
    if($("#custPop") && $("#custPop")._btn === b) custPopClose(); else { custPopOpen(b, it); $("#custPop")._btn = b; } return; }
  if(b.dataset.bulk != null){  // ตั้งลูกค้าของทุกหัวข้อในกลุ่มนี้ (ยังไม่บันทึกจนกว่าจะกด บันทึกการแก้ไข)
    let n = 0; editZones.forEach(z => { if((z.deck || "pc") === b.dataset.bulk) z.items.forEach(it => { if(!it.extra){ it.cust = b.dataset.v; n++; } }); });
    renderEditor(); toast(`ตั้ง ${n} หัวข้อเป็น "${b.dataset.v ? custList(b.dataset.v).join(", ") : "ไม่มีลูกค้า"}" แล้ว · กด บันทึกการแก้ไข เพื่อยืนยัน`); return;
  }
  if(b.dataset.psort){  // เรียงหัวข้อในทุกพื้นที่ของชุดนี้ตามลำดับกระบวนการ (ตัวที่อยู่กระบวนการเดียวกันคงลำดับเดิม)
    const order = CFG.process_tags || [], rk = it => it.extra ? 2e3 : order.includes(it.proc) ? order.indexOf(it.proc) : 1e3;
    let n = 0; editZones.forEach(z => { if((z.deck || "pc") !== b.dataset.psort) return; const s0 = z.items.slice();
      z.items = z.items.map((it, i) => [it, i]).sort((x, y) => rk(x[0]) - rk(y[0]) || x[1] - y[1]).map(x => x[0]); n += z.items.filter((it, i) => it !== s0[i]).length; });
    renderEditor(); toast(n ? `เรียงตามกระบวนการแล้ว (ย้าย ${n} หัวข้อ) · กด บันทึกการแก้ไข เพื่อใช้งาน` : "เรียงตามกระบวนการอยู่แล้ว"); return;
  }
  if(b.classList.contains("addzone")){
    editZones.push({name:"", owner:"", deck:b.dataset.deck, items:[{no:1, name:""}]}); renderEditor();
    const zi = editZones.length-1; $("#editZones").querySelector(`.ez[data-z="${zi}"] .e-zname`).focus(); return;
  }
  const ez = b.closest(".ez"); const zi = +ez.dataset.z; const z = editZones[zi];
  if(b.classList.contains("zcopy")){
    const c = {name: z.name + " (สำเนา)", owner: z.owner, deck: z.deck, sub: z.sub || "",
      items: z.items.filter(it => !it.extra).map(it => ({no: it.no, name: it.name, proc: it.proc || "", cust: it.cust || ""}))};
    editZones.splice(zi + 1, 0, c); renderEditor();
    const inp = $("#editZones").querySelector(`.ez[data-z="${zi + 1}"] .e-zname`); inp.focus(); inp.select(); return;
  }
  if(b.classList.contains("zdel")){ if(confirm(`ลบพื้นที่ "${z.name}" ทั้งหมด?`)){ editZones.splice(zi,1); renderEditor(); } return; }
  if(b.classList.contains("additem")){
    const nos = z.items.map(i=>parseInt(i.no)).filter(n=>!isNaN(n));
    const pos = z.items.findIndex(i=>i.extra); const item = {no: nos.length?Math.max(...nos)+1:"", name:""};
    if(pos<0) z.items.push(item); else z.items.splice(pos,0,item);
    renderEditor(); const inp = $("#editZones").querySelectorAll(`.ez[data-z="${zi}"] .e-name`); (pos<0?inp[inp.length-1]:inp[pos]).focus(); return;
  }
  const cr = b.closest(".ecr");
  if(cr){ const C = edCit(z), ci = +cr.dataset.c, c = C[ci];
    if(b.classList.contains("cup") && ci > 0){ [C[ci - 1], C[ci]] = [C[ci], C[ci - 1]]; renderEditor(); }
    if(b.classList.contains("cdown") && ci < C.length - 1){ [C[ci + 1], C[ci]] = [C[ci], C[ci + 1]]; renderEditor(); }
    if(b.classList.contains("cdel") && confirm(`เอา "${c.name}" ออกจาก Check List ลูกค้า?\n(หัวข้อใน Check List ทั่วไปยังอยู่ · ผลตรวจเดิมไม่หาย)`)){ C.splice(ci, 1); renderEditor(); }
    return; }
  const er = b.closest(".er"); if(!er) return; const ii = +er.dataset.i;
  if(b.classList.contains("e-send")){ const it = z.items[ii], v = it._lc != null ? it._lc : (er.querySelector(".e-lcust") || {}).value, C = edCit(z);
    if(!v || !it.id) return;
    if(v.startsWith("link:")){ const c = C[+v.slice(5)]; if(!c) return; c.links = (c.links || []).concat(it.id); delete it._lc; renderEditor();
      toast(`ลิงก์ "${it.name}" กับ ${edCitLbl(c)} ใน Check List ลูกค้าแล้ว · กด บันทึกการแก้ไข เพื่อยืนยัน`); return; }
    const cust = v.slice(4), nos = C.map(c => parseInt(c.no)).filter(n => !isNaN(n));
    C.push({id: "", links: [it.id], no: nos.length ? Math.max(...nos) + 1 : 1, name: it.name, cust, proc: it.proc || ""}); delete it._lc; renderEditor();
    toast(`คัดลอก "${it.name}" ไป Check List ลูกค้า ${custTxt(cust)} แล้ว (ลิงก์ข้อมูลกัน) · กด บันทึกการแก้ไข เพื่อยืนยัน`); return; }
  if(b.classList.contains("e-unlink")){ const it = z.items[ii], C = edCit(z);
    if(!confirm(`ยกเลิกลิงก์ "${it.name}" กับ Check List ลูกค้า?\n(ผลตรวจใหม่ของหัวข้อนี้จะไม่ขึ้นใน Check List ลูกค้า · สำเนาที่ไม่มีหัวข้อลิงก์เหลือจะถูกเอาออก)`)) return;
    C.forEach(c => { c.links = (c.links || []).filter(l => l !== it.id); }); z.citems = C.filter(c => c.links.length); renderEditor(); toast("ยกเลิกลิงก์แล้ว · กด บันทึกการแก้ไข เพื่อยืนยัน"); return; }
  if(b.classList.contains("del")){ if(!z.items[ii].name || confirm(`ลบรายการ "${z.items[ii].name}"?`)){ const gone = z.items[ii].id; z.items.splice(ii,1);
    if(gone){ edCit(z).forEach(c => { c.links = (c.links || []).filter(l => l !== gone); }); z.citems = z.citems.filter(c => c.links.length); } renderEditor(); } }
  if(b.classList.contains("hidet")){ const it = z.items[ii]; it.paused = !it.paused; renderEditor();
    toast(it.paused ? `ซ่อน "${it.name}" · กด บันทึกการแก้ไข เพื่อยืนยัน` : `แสดง "${it.name}" อีกครั้ง · กด บันทึกการแก้ไข เพื่อยืนยัน`); return; }
  if(b.classList.contains("guidet")){ const it = z.items[ii]; it._gopen = !it._gopen || !!it.guide; renderEditor();
    const t = $("#editZones").querySelector(`.er[data-z="${zi}"][data-i="${ii}"] .e-guidein`); if(t){ t.focus(); t.setSelectionRange(t.value.length, t.value.length); } return; }
  if(b.classList.contains("pilt")){ const it = z.items[ii]; it.pilot = !it.pilot; b.classList.toggle("on", it.pilot);
    toast(it.pilot ? "★ หัวข้อนี้ยังไม่นับใน % ของ Dashboard" : "หัวข้อนี้นับใน % ของ Dashboard แล้ว"); return; }
  if(b.classList.contains("qtyt")){ const it = z.items[ii];
    if(it.qty){ if(confirm(`ยกเลิกช่องกรอกจำนวนของ "${it.name}"?`)) it.qty = null; }
    else it.qty = {unit: "คัน", label: "จำนวน", rooms: []};
    renderEditor(); return; }
  if(b.classList.contains("up") && ii>0){ [z.items[ii-1], z.items[ii]] = [z.items[ii], z.items[ii-1]]; renderEditor(); }
  if(b.classList.contains("down")){ [z.items[ii+1], z.items[ii]] = [z.items[ii], z.items[ii+1]]; renderEditor(); }
});
$("#addZone").hidden = true;  // ปุ่มเพิ่มพื้นที่อยู่ในแต่ละกลุ่มแล้ว
$("#editSave").onclick = async () => {
  // พื้นที่ที่ยังไม่ตั้งชื่อและไม่มีหัวข้อ (เช่น กด "เพิ่มพื้นที่" แล้วไม่ได้ใช้) → ตัดทิ้งให้อัตโนมัติ
  editZones = editZones.filter(z => z.name.trim() || z.items.some(it => (it.name || "").trim()));
  const bad = editZones.findIndex(z => !z.name.trim());
  if(bad >= 0){  // พื้นที่ที่ยังไม่มีชื่อแต่มีหัวข้อ: พาไปที่พื้นที่นั้น (อาจถูกซ่อนอยู่เพราะกรองหมวด/พื้นที่/คำค้นไว้)
    const z = editZones[bad], n = z.items.filter(it => (it.name || "").trim()).length;
    ED.deck = z.deck || "pc"; ED.zone = String(bad); ED.q = ""; renderEditor();
    const inp = document.querySelector(`#editList .ez[data-z="${bad}"] .e-zname`) || document.querySelector(`.ez[data-z="${bad}"] .e-zname`);
    if(inp){ inp.scrollIntoView({block: "center", behavior: "smooth"}); inp.classList.add("e-need"); setTimeout(() => inp.focus(), 350); }
    toast(`มีพื้นที่ใน ${z.deck === "gmp" ? "GMP" : z.deck === "retort" ? "Retort" : "Process Control"} ที่ยังไม่ตั้งชื่อ (มี ${n} หัวข้อ) · ใส่ชื่อ หรือกดลบพื้นที่นั้น`, true); return;
  }
  const btn = $("#editSave"); btn.disabled = true; btn.textContent = "กำลังบันทึก…";
  try{
    await api("/api/admin/areas", {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({pin:editPin, zones:editZones})});
    toast("บันทึกหัวข้อแล้ว ✓"); closeEditor(); curZone = null; curGroup = null; curSub = null; curList = null; await refreshAll();
  }catch(err){ toast("บันทึกไม่สำเร็จ: "+err.message, true); }
  finally{ btn.disabled=false; btn.textContent="บันทึกการแก้ไข"; }
};

function curTab(){ const b = document.querySelector("nav.tabs button.on"); return b ? b.dataset.tab : "form"; }
/* lightbox: ดูรูปเต็มจอ · ซูม (ดับเบิลคลิก/ลูกกลิ้ง/สองนิ้ว) · ลากเลื่อน · ปัดหรือกดลูกศรเพื่อดูรูปถัดไป */
const LB = {list: [], i: 0, s: 1, x: 0, y: 0, ptype: "mouse"};
function lbApply(){ $("#lbImg").style.transform = `translate(${LB.x}px,${LB.y}px) scale(${LB.s})`; $("#lbImg").classList.toggle("zoomed", LB.s > 1); }
function lbReset(){ LB.s = 1; LB.x = 0; LB.y = 0; lbApply(); }
function lbShow(i){
  LB.i = (i + LB.list.length) % LB.list.length;
  const it = LB.list[LB.i];
  $("#lbVid").pause();
  $("#lbImg").hidden = !!it.video; $("#lbVid").hidden = !it.video;
  if(it.video){ $("#lbVid").src = it.video; $("#lbVid").play().catch(()=>{}); } else { $("#lbImg").src = it.src; }
  lbReset();
  const many = LB.list.length > 1;
  $("#lbPrev").hidden = $("#lbNext").hidden = !many;
  $("#lbCount").textContent = many ? `${LB.i + 1} / ${LB.list.length}` : "";
}
function lbClose(){ $("#lbVid").pause(); $("#lb").classList.remove("on"); }
function lbZoomAt(ns, cx, cy){  // ซูมโดยให้จุด (cx,cy) บนจออยู่ที่เดิม
  ns = Math.max(1, Math.min(6, ns));
  const r = $("#lbImg").getBoundingClientRect(), ox = r.left - LB.x, oy = r.top - LB.y;
  const px = (cx - ox - LB.x) / LB.s, py = (cy - oy - LB.y) / LB.s;
  LB.x = cx - ox - px * ns; LB.y = cy - oy - py * ns; LB.s = ns;
  if(ns === 1){ LB.x = 0; LB.y = 0; }
  lbApply();
}
document.addEventListener("click", e => {
  const img = e.target.closest(".thumbs img"); if(!img) return;
  const box = img.closest(".cmph, .sub, .pg, .thumbs");
  const imgs = [...box.querySelectorAll(".thumbs img")];
  LB.list = imgs.map(m => ({src: m.dataset.full || m.src, video: m.dataset.video || ""}));
  $("#lb").classList.add("on");
  lbShow(imgs.indexOf(img));
});
document.addEventListener("error", e => { const t = e.target; if(t.tagName === "IMG" && t.closest(".thumbs")) t.parentElement.classList.add("gone"); }, true);
$("#lbX").onclick = lbClose;
$("#lbPrev").onclick = () => lbShow(LB.i - 1);
$("#lbNext").onclick = () => lbShow(LB.i + 1);
$("#lbIn").onclick = () => lbZoomAt(LB.s * 1.5, innerWidth / 2, innerHeight / 2);
$("#lbOut").onclick = () => lbZoomAt(LB.s / 1.5, innerWidth / 2, innerHeight / 2);
// แตะพื้นหลังสีดำ (ไม่ใช่ตัวรูป) = ปิด
$("#lbStage").addEventListener("pointerdown", e => { LB.bg = e.target.id === "lbStage"; }, true);
$("#lbStage").addEventListener("click", () => { if(LB.bg && LB.s === 1) lbClose(); });
$("#lbStage").addEventListener("dblclick", e => !$("#lbImg").hidden && LB.ptype === "mouse" && lbZoomAt(LB.s > 1 ? 1 : 2.5, e.clientX, e.clientY));
$("#lbStage").addEventListener("wheel", e => { if($("#lbImg").hidden) return; e.preventDefault(); lbZoomAt(LB.s * (e.deltaY < 0 ? 1.2 : 1 / 1.2), e.clientX, e.clientY); }, {passive: false});
document.addEventListener("keydown", e => {
  if(!$("#lb").classList.contains("on")) return;
  if(e.key === "Escape") lbClose(); else if(e.key === "ArrowLeft") lbShow(LB.i - 1); else if(e.key === "ArrowRight") lbShow(LB.i + 1);
});
// ลาก / สองนิ้ว / ปัด / แตะสองครั้ง
{
  const pts = new Map(); let start = null, pinch = null, lastTap = 0;
  const st = $("#lbStage");
  st.addEventListener("pointerdown", e => {
    LB.ptype = e.pointerType;
    if($("#lbImg").hidden) return;
    pts.set(e.pointerId, {x: e.clientX, y: e.clientY}); st.setPointerCapture(e.pointerId);
    if(pts.size === 1){ start = {x: e.clientX, y: e.clientY, lx: LB.x, ly: LB.y, t: Date.now()}; }
    if(pts.size === 2){ const [a, b] = [...pts.values()]; pinch = {d: Math.hypot(a.x - b.x, a.y - b.y), s: LB.s}; }
  });
  st.addEventListener("pointermove", e => {
    if(!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, {x: e.clientX, y: e.clientY});
    if(pts.size === 2 && pinch){
      const [a, b] = [...pts.values()];
      lbZoomAt(pinch.s * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d, (a.x + b.x) / 2, (a.y + b.y) / 2);
    } else if(pts.size === 1 && start && LB.s > 1){
      LB.x = start.lx + e.clientX - start.x; LB.y = start.ly + e.clientY - start.y; lbApply();
    }
  });
  const up = e => {
    if(!pts.has(e.pointerId)) return;
    pts.delete(e.pointerId);
    if(pts.size < 2) pinch = null;
    if(pts.size === 0 && start){
      const dx = e.clientX - start.x, dy = e.clientY - start.y, quick = Date.now() - start.t < 400;
      if(LB.s === 1 && quick && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) lbShow(LB.i + (dx < 0 ? 1 : -1));  // ปัดซ้าย/ขวา
      else if(e.pointerType !== "mouse" && quick && Math.abs(dx) < 10 && Math.abs(dy) < 10){
        if(Date.now() - lastTap < 300){ lbZoomAt(LB.s > 1 ? 1 : 2.5, e.clientX, e.clientY); lastTap = 0; } else lastTap = Date.now();
      }
      start = null;
    }
  };
  st.addEventListener("pointerup", up); st.addEventListener("pointercancel", up);
}

/* tabs */
document.querySelectorAll("nav.tabs button").forEach(b => b.onclick = () => {
  document.querySelectorAll("nav.tabs button").forEach(x=>x.classList.toggle("on",x===b));
  document.querySelectorAll("section").forEach(s=>s.classList.toggle("on", s.id==="tab-"+b.dataset.tab));
  if(b.dataset.tab==="check" || b.dataset.tab==="slides") loadRounds();
  if(b.dataset.tab==="check"){ if(ckDirty && CFG && STATUS){ ckDirty = false; renderChecklist(); } else loadHeatmap(); }
  if(b.dataset.tab==="check" && $("#tab-check").dataset.pg === "present" && typeof prLoad === "function") prLoad();  // Present เป็นหน้าย่อยแรก: เปิดแท็บแล้วโหลดตารางทันที
  if(b.dataset.tab==="follow"){ renderFollow(); loadFollowups(); }
});
/* ต้องใส่รหัสก่อน Generate / ดาวน์โหลดสไลด์ */
let slidePin = "";
async function getSlides(round, live, deck){
  let pin = slidePin || prompt("ใส่รหัสเพื่อ Generate สไลด์");
  if(!pin) return;
  try{
    await api("/api/slides/check", {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({pin})});
    slidePin = pin;
    location.href = `/api/slides/${round}.pptx?pin=${encodeURIComponent(pin)}&deck=${deck||"pc"}${live?"&live=1":""}&order=${slideOrder}`;
  }catch(err){ slidePin = ""; toast(err.message, true); }
}
document.querySelectorAll(".gen").forEach(b => b.onclick = () => getSlides(CFG.current_round, true, b.dataset.deck));
/* เรียงสไลด์: ตามพื้นที่ / ตามกระบวนการ (จำไว้ในเครื่อง) */
let slideOrder = store.get("pc_slideorder", "zone");
function showSlideOrder(){
  [...$("#slideOrder").children].forEach(b => b.classList.toggle("on", b.dataset.o === slideOrder));
  $("#slideOrderHint").textContent = slideOrder === "proc"
    ? ((CFG && CFG.process_tags) || []).join(" → ")
    : "PF2 → PF1 จุดเตรียม → PF1 บรรจุ → ห้องเย็น → …";
}
$("#slideOrder").addEventListener("click", e => { const b = e.target.closest("button"); if(!b) return;
  slideOrder = b.dataset.o; store.set("pc_slideorder", slideOrder); showSlideOrder(); });
showSlideOrder();
/* รวมสไลด์หลายวัน */
function rgRange(){
  const end = $("#rgEnd").value || CFG.current_round, n = +$("#rgDays").value || 2;
  return [shiftDay(end, -(n - 1)), end, n];
}
function rgShow(){
  if(!CFG) return;
  if(!$("#rgEnd").value) $("#rgEnd").value = CFG.current_round;
  $("#rgEnd").max = CFG.current_round;
  const [a, b, n] = rgRange();
  $("#rgLbl").textContent = `ช่วงที่จะรวม: ${thDate(a)} – ${thDate(b)} (${n} วัน)`;
}
$("#rgEnd").addEventListener("change", rgShow); $("#rgDays").addEventListener("change", rgShow);
async function getRange(deck){
  const [a, b] = rgRange();
  let pin = slidePin || prompt("ใส่รหัสเพื่อ Generate สไลด์");
  if(!pin) return;
  try{
    await api("/api/slides/check", {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({pin})});
    slidePin = pin;
    toast("กำลังสร้างสไลด์รวม อาจใช้เวลาสักครู่…");
    location.href = `/api/slides/range.pptx?start=${a}&end=${b}&deck=${deck}&pin=${encodeURIComponent(pin)}&order=${slideOrder}`;
  }catch(err){ slidePin = ""; toast(err.message, true); }
}
$("#rgPc").onclick = () => getRange("pc"); $("#rgGmp").onclick = () => getRange("gmp"); $("#rgRt").onclick = () => getRange("retort");
function olderGet(deck){ const d = $("#olderDate").value; if(!d) return toast("เลือกวันที่ก่อน", true); getSlides(d, d === CFG.current_round, deck); }
$("#olderPc").onclick = () => olderGet("pc"); $("#olderGmp").onclick = () => olderGet("gmp"); $("#olderRt").onclick = () => olderGet("retort");
async function adminPost(url, body){
  const pin = editPin || prompt("ใส่รหัสแก้ไข"); if(!pin) return null;
  try{ const r = await api(url, {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({...body, pin})}); editPin = pin; return r; }
  catch(err){ if(/รหัส/.test(err.message)) editPin = ""; toast(err.message, true); return null; }
}
function showDisk(d){
  const hot = d.disk_used_pct >= 85;
  $("#diskInfo").innerHTML = `<div class="disk">
    <div class="dbar"><i class="${hot?"hot":""}" style="width:${Math.min(100,d.disk_used_pct)}%"></i></div>
    <span>ดิสก์ใช้ไป</span><b>${d.disk_used_pct}% (เหลือ ${d.disk_free_gb} GB)</b>
    <span>รูป/วิดีโอในเครื่อง</span><b>${d.uploads_gb} GB · ${d.upload_days} วัน</b>
    <span>ไฟล์สไลด์</span><b>${d.slides_gb} GB</b>
    <span>รูปเก่าสุดในเครื่อง</span><b>${d.oldest?thDate(d.oldest):"-"}</b>
    <span>คลังรูปเก่า</span><b>${d.archived_gb} GB</b>
  </div>${hot?'<div class="note">ดิสก์ใกล้เต็ม แนะนำให้ย้ายรูปเก่าไปคลัง</div>':""}`;
}
$("#diskBtn").onclick = async () => { const d = await adminPost("/api/admin/disk", {}); if(d) showDisk(d); };
$("#archBtn").onclick = async () => {
  const v = prompt("เก็บรูปไว้ในเครื่องกี่วันล่าสุด?\nรูปที่เก่ากว่านี้จะย้ายไปคลัง ส่วนสไลด์ของวันนั้นยังดาวน์โหลดได้ครบ (ขั้นต่ำ 30 วัน)", "180");
  if(!v) return; const days = parseInt(v, 10);
  if(!(days >= 30)) return toast("ต้องเก็บไว้อย่างน้อย 30 วัน", true);
  const btn = $("#archBtn"); btn.disabled = true; btn.textContent = "กำลังย้าย...";
  try{
    const r = await adminPost("/api/admin/archive", {days});
    if(r) toast(r.moved_days ? `ย้ายรูป ${r.moved_days} วัน ได้พื้นที่คืน ${r.freed_gb} GB` : "ไม่มีรูปที่เก่ากว่านั้น");
    const d = await adminPost("/api/admin/disk", {}); if(d) showDisk(d);
  } finally { btn.disabled = false; btn.textContent = "ย้ายรูปเก่าไปคลัง"; }
};
$("#roundList").addEventListener("click", e => { const b = e.target.closest(".dl"); if(b) getSlides(b.dataset.r, b.dataset.live === "1", b.dataset.deck); });

