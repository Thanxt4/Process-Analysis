/* ---------- เรื่องที่ต้องติดตาม: เพิ่ม/แก้ไข/ปิดเรื่องได้จากหน้าเว็บ · ลบต้องใส่รหัส ---------- */
const FU_ST = {open: "รอดำเนินการ", doing: "กำลังดำเนินการ", done: "เสร็จแล้ว"};
const FU = {items: [], issues: [], days: 14, loaded: false, filter: store.get("pc_fufilter", "active"), q: "", cur: null, ups: 0, issAll: false, issSort: store.get("pc_fuisssort", "desc")};
const fuToday = () => bizISO(Date.now() + clockOffset);  // "วันนี้" แบบ i-Tail (วันใหม่เริ่ม 07:00)
const fuDays = due => Math.round((new Date(due + "T00:00:00") - new Date(fuToday() + "T00:00:00")) / 864e5);
const fuOver = x => x.status !== "done" && !!x.due && fuDays(x.due) < 0;
const fuAt = ms => { const d = new Date(ms); return `${bizDM(ms)} ${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")} น.`; };
function fuDueTxt(x){
  if(!x.due) return ""; const n = fuDays(x.due);
  if(x.status === "done") return thDate(x.due);
  return `${thDate(x.due)} · ${n < 0 ? `เกินกำหนด ${-n} วัน` : n === 0 ? "ครบกำหนดวันนี้" : `เหลือ ${n} วัน`}`;
}
async function loadFollowups(){
  let r; try{ r = await api("/api/followups"); }catch(err){ if(curTab() === "follow") toast(err.message, true); return; }
  const sig = JSON.stringify(r);
  if(FU.loaded && sig === loadFollowups.sig) return;  // ไม่มีอะไรเปลี่ยน → ไม่วาดใหม่
  loadFollowups.sig = sig; FU.items = r.items || []; FU.issues = r.issues || []; FU.days = r.issue_days || 14; FU.loaded = true;
  fuBadge(); if(curTab() === "follow") renderFollow();
}
// ค้นเรื่องติดตามจากผลตรวจ: ทำดัชนีไว้ (เดิมวนหาทุกครั้ง → ช้าเมื่อรายการเยอะ)
const fuIdx = { items: null, m: null };
const fuOf = sid => { if(fuIdx.items !== FU.items || fuIdx.n !== FU.items.length){ fuIdx.items = FU.items; fuIdx.n = FU.items.length; fuIdx.m = new Map(); FU.items.forEach(x => { const k = (x.src || {}).sid; if(k && !fuIdx.m.has(k)) fuIdx.m.set(k, x); }); } return fuIdx.m.get(sid); };
const fuBtn = sid => { const x = fuOf(sid); return `<button type="button" class="fubtn ${x ? "on" : ""}" data-fusid="${esc(sid)}" title="${x ? "ดูในหน้า เรื่องที่ต้องติดตาม" : "เพิ่มหัวข้อนี้ไปที่ เรื่องที่ต้องติดตาม"}">${x ? "✓ ติดตามแล้ว" : "＋ ติดตาม"}</button>`; };
function fuMarkBtns(){ document.querySelectorAll(".fubtn[data-fusid]").forEach(b => { const on = !!fuOf(b.dataset.fusid); if(b.classList.contains("on") !== on){ b.classList.toggle("on", on); b.textContent = on ? "✓ ติดตามแล้ว" : "＋ ติดตาม"; } }); }
async function fuAddSub(pre){
  const by = getMyName(); if(!by){ toast("ตั้งชื่อผู้ใช้ก่อน", true); openNameBox(); return null; }
  const r = await api("/api/followups", {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({...pre, src_info: undefined, status: "open", by})});
  r.item.src_info = pre.src_info || null; fuPut(r.item); loadFollowups();
  toast(`เพิ่ม "${pre.title}" ไปที่ เรื่องที่ต้องติดตามแล้ว`); return r.item;
}
async function fuQuick(b){
  const sid = b.dataset.fusid, had = fuOf(sid);
  if(had){ document.querySelector('nav.tabs [data-tab="follow"]')?.click(); fuOpen(had); return; }
  const by = getMyName(); if(!by){ toast("ตั้งชื่อผู้ใช้ก่อน", true); openNameBox(); return; }
  const row = b.closest("[data-a]"), area = row ? row.dataset.a : "", it = findItem(area) || {};
  b.disabled = true; b.textContent = "กำลังเพิ่ม…";
  try{
    const subs = await api(`/api/submissions?round=${viewRound}&area=${encodeURIComponent(area)}`), s = subs.find(x => x.id === sid) || {};
    const pre = fuFromSub({sid, no: it.no || "", name: it.name || s.area_name || "", zone_id: s.zone_id || it.zone_id || "",
      note: (s.pages || []).map(p => p.note).filter(Boolean).join("\n") || s.note || "", cause: s.cause, action: s.action});
    await fuAddSub(pre);
  }catch(err){ toast(err.message, true); }
  finally{ b.disabled = false; const on = !!fuOf(sid); b.classList.toggle("on", on); b.textContent = on ? "✓ ติดตามแล้ว" : "＋ ติดตาม"; fuMarkBtns(); }
}
function fuBadge(){
  fuMarkBtns();
  const act = FU.items.filter(x => x.status !== "done"), ov = act.filter(fuOver).length, b = $("#fuCount"); if(!b) return;
  b.hidden = !act.length; b.textContent = act.length; b.classList.toggle("ov", ov > 0);
  b.title = `ยังไม่เสร็จ ${act.length} เรื่อง${ov ? ` · เกินกำหนด ${ov} เรื่อง` : ""}`;
}
// ยังไม่เสร็จขึ้นก่อน: เกินกำหนด → ด่วน → ใกล้กำหนด → ไม่มีกำหนด · เสร็จแล้ว: ล่าสุดก่อน
function fuSort(a, b){
  const ad = a.status === "done", bd = b.status === "done";
  if(ad !== bd) return ad ? 1 : -1;
  if(ad) return (b.done_at || 0) - (a.done_at || 0);
  const ao = fuOver(a), bo = fuOver(b); if(ao !== bo) return ao ? -1 : 1;
  if(!!a.urgent !== !!b.urgent) return a.urgent ? -1 : 1;
  const ax = a.due || "9999", bx = b.due || "9999"; if(ax !== bx) return ax < bx ? -1 : 1;
  return (b.updated_at || 0) - (a.updated_at || 0);
}
function renderFollow(){
  if(!FU.loaded){ $("#fuList").innerHTML = `<div class="fu-empty">กำลังโหลด…</div>`; return; }
  const all = FU.items, act = all.filter(x => x.status !== "done");
  const n = {active: act.length, over: act.filter(fuOver).length, urgent: act.filter(x => x.urgent).length, done: all.length - act.length, all: all.length};
  $("#fuSum").textContent = all.length ? `ยังไม่เสร็จ ${n.active} เรื่อง${n.over ? ` · เกินกำหนด ${n.over} เรื่อง` : ""} · เสร็จแล้ว ${n.done} เรื่อง` : "ยังไม่มีเรื่องที่ต้องติดตาม";
  const chips = [["active", "ยังไม่เสร็จ"], ["over", "เกินกำหนด"], ["urgent", "ด่วน"], ["done", "เสร็จแล้ว"], ["all", "ทั้งหมด"]];
  $("#fuChips").innerHTML = chips.map(([k, l]) => `<button type="button" data-fuf="${k}" class="${FU.filter === k ? "on" : ""} ${k === "over" && n.over ? "ov" : ""}">${l}<b>${n[k]}</b></button>`).join("");
  const q = FU.q.trim().toLowerCase();
  const pass = {active: x => x.status !== "done", over: fuOver, urgent: x => x.status !== "done" && x.urgent, done: x => x.status === "done", all: () => true}[FU.filter] || (() => true);
  const list = all.filter(pass).filter(x => !q || [x.title, x.detail, x.zone, x.owner, x.created_by].join(" ").toLowerCase().includes(q)).sort(fuSort);
  // แบ่งตามรอบวัน (07:00–06:59): วันที่พบปัญหา (ถ้ามาจากผลตรวจ) หรือวันที่เปิดเรื่อง · วันล่าสุดอยู่บน
  const issRound = new Map(); FU.issues.forEach(i => { if(!issRound.has(i.sid)) issRound.set(i.sid, i.round); });
  const dayMemo = new Map(), fuDay = x => { if(dayMemo.has(x)) return dayMemo.get(x); const v = (x.src && x.src.sid && issRound.get(x.src.sid)) || (x.created_at ? bizISO(x.created_at) : fuToday()); dayMemo.set(x, v); return v; };
  const fuDays = [...new Set(list.map(fuDay))].sort().reverse(), today = fuToday();
  const fuCard = x => {
    const ov = fuOver(x), dn = x.due ? fuDays(x.due) : null;
    const last = [...(x.notes || [])].reverse().find(m => m.kind !== "status" && m.kind !== "chat");
    return `<button type="button" class="fu-card st-${x.status} ${ov ? "over" : ""}" data-fu="${x.id}">
      <div class="fu-l1"><span class="fu-st st-${x.status}">${FU_ST[x.status]}</span>${x.urgent && x.status !== "done" ? `<span class="fu-urg">ด่วน</span>` : ""}${x.zone ? `<span class="fu-zone">${esc(x.zone)}</span>` : ""}${x.dept && x.src_info && x.status !== "done" ? `<span class="pdwait ${x.src_info.cause ? "ok" : ""}">${x.src_info.cause ? esc(x.dept) + " ตอบแล้ว" : "รอ " + esc(x.dept) + " ตอบ"}</span>` : ""}</div>
      <b class="fu-t">${esc(x.title)}</b>
      <div class="fu-meta">${x.owner ? `<span>ผู้รับผิดชอบ <b>${esc(x.owner)}</b></span>` : ""}${x.due ? `<span class="fu-due ${ov ? "over" : dn !== null && dn <= 2 && x.status !== "done" ? "soon" : ""}">กำหนด ${fuDueTxt(x)}</span>` : ""}${(x.photos || []).length ? `<span>รูป ${x.photos.length}</span>` : ""}${x.status === "done" && x.done_at ? `<span>ปิดเรื่อง ${fuAt(x.done_at)} · ${esc(x.done_by || "")}</span>` : ""}</div>
      ${last ? `<div class="fu-last">${esc(last.text)} <i>· ${esc(last.by)} ${fuAt(last.at)}</i></div>` : ""}</button>`; };
  $("#fuList").innerHTML = list.length ? fuDays.map(d => { const L = list.filter(x => fuDay(x) === d), open = L.filter(x => x.status !== "done").length;
      return `<div class="fu-dayh ${d === today ? "today" : ""}"><b>${d === today ? "วันนี้ · " : d === shiftDay(today, -1) ? "เมื่อวาน · " : ""}รอบ ${thDate(d)}</b><span>${L.length} เรื่อง${open ? ` · ค้าง ${open}` : " · เสร็จหมดแล้ว"}</span></div>` + L.map(fuCard).join(""); }).join("")
    : `<div class="card fu-empty">${q ? `ไม่พบเรื่องที่ค้นหา "${esc(FU.q.trim())}"` : FU.filter === "active" ? "ไม่มีเรื่องค้าง 👍 กด <b>เพิ่มเรื่อง</b> เพื่อเปิดเรื่องใหม่" : "ไม่มีเรื่องในหมวดนี้"}</div>`;
  // ปัญหาที่พบล่าสุด: แสดงเฉพาะเรื่องที่ติดตามแล้ว แยกตามวัน · เรียงวันที่ได้ · มีสถานะการติดตาม
  const asc = FU.issSort === "asc", open = store.get("pc_fuiss", "1") === "1";
  const fl = FU.issues.map(i => ({i, x: fuOf(i.sid)})).filter(r => r.x && (!q || [r.i.no, r.i.name, r.i.zone, r.i.note, r.i.inspector, r.x.owner, r.x.title].join(" ").toLowerCase().includes(q)))
    .sort((p, q) => (p.i.round === q.i.round ? (p.i.at < q.i.at ? -1 : 1) : (p.i.round < q.i.round ? -1 : 1)) * (asc ? 1 : -1));
  const days = [...new Set(fl.map(r => r.i.round))];
  const nDone = fl.filter(r => r.x.status === "done").length;
  $("#fuIssues").innerHTML = fl.length ? `<details class="card fu-iss" id="fuIssBox" ${open ? "open" : ""}><summary><b>ปัญหาที่ติดตาม ${FU.days} วันล่าสุด</b><span class="ct" title="เสร็จแล้ว / ทั้งหมด">เสร็จ ${nDone} / ${fl.length}</span></summary>
    <div class="fu-isort"><span>เรียงวันที่</span><div class="fu-seg"><button type="button" data-issort="desc" class="${asc ? "" : "on"}">ใหม่ → เก่า</button><button type="button" data-issort="asc" class="${asc ? "on" : ""}">เก่า → ใหม่</button></div></div>
    ${days.map(d => { const rs = fl.filter(r => r.i.round === d);
      return `<div class="fu-iday"><b>${thDate(d)}</b><span>${rs.length} เรื่อง${rs.some(r => r.x.status !== "done") ? ` · ค้าง ${rs.filter(r => r.x.status !== "done").length}` : " · เสร็จหมดแล้ว"}</span></div>` + rs.map(({i, x}) => {
        const wait = x.src_info && (x.src_info.pd_cause || x.src_info.pd_action) ? `<span class="pdwait ok" style="margin:0">PD ตอบแล้ว</span>` : "";
        const last = [...(x.notes || [])].reverse().find(m => m.kind !== "status" && m.kind !== "chat");
        return `<div class="fu-irow st-${x.status}" data-fuissv="${i.sid}">${i.thumb ? `<img src="${i.thumb.thumb}" loading="lazy" alt="">` : ""}<div class="t">
          <div class="fu-l1"><span class="fu-st st-${x.status}">${FU_ST[x.status]}</span>${x.urgent && x.status !== "done" ? `<span class="fu-urg">ด่วน</span>` : ""}${fuOver(x) ? `<span class="fu-urg">เกินกำหนด</span>` : ""}${wait}</div>
          <b>${esc(i.no)} ${esc(i.name)}</b><small>${esc(i.zone)} · ${hm(i.at)} น. · ${nmd(i.inspector)}${x.owner ? ` · ผู้รับผิดชอบ ${esc(x.owner)}` : ""}${x.due ? ` · กำหนด ${fuDueTxt(x)}` : ""}</small>${i.note ? `<p>${esc(i.note)}</p>` : ""}
          ${last ? `<div class="fu-last">${esc(last.text)} <i>· ${esc(last.by)} ${fuAt(last.at)}</i></div>` : ""}</div></div>`; }).join(""); }).join("")}
    </details>` : `<div class="card fu-empty" style="margin-bottom:12px">ยังไม่มีปัญหาที่ติดตามใน ${FU.days} วันล่าสุด · กด <b>＋ ติดตาม</b> ในผลตรวจที่พบปัญหา (หน้า Checklist) เพื่อเริ่มติดตาม</div>`;
  const box = $("#fuIssBox"); if(box) box.ontoggle = () => store.set("pc_fuiss", box.open ? "1" : "0");
}
// เปิดเรื่องจากผลตรวจที่พบปัญหา: ใส่หัวข้อ/รายละเอียด/พื้นที่ให้อัตโนมัติ
function fuFromSub(i){
  const detail = [i.note, i.cause && "สาเหตุ: " + i.cause, i.action && "การแก้ไข: " + i.action].filter(Boolean).join("\n");
  return {title: `${i.no || ""} ${i.name || ""}`.trim(), detail, zone_id: i.zone_id || "", src: {sid: i.sid}, src_info: i};
}
function fuOpen(x, pre){
  if(!getMyName()){ toast("ตั้งชื่อผู้ใช้ก่อน แล้วกดอีกครั้ง", true); openNameBox(); return; }
  FU.cur = x ? JSON.parse(JSON.stringify(x)) : {id: "", title: "", detail: "", zone_id: "", owner: "", due: "", urgent: false, status: "open", photos: [], src: null, notes: [], ...(pre || {})};
  FU.ups = 0;
  $("#fuH").textContent = x ? "รายละเอียดเรื่อง" : "เพิ่มเรื่องใหม่";
  fuRenderSheet();
  $("#fuBg").classList.add("on"); document.body.style.overflow = "hidden";
  if(!x) setTimeout(() => { const t = $("#fuT"); if(t && !t.value) t.focus(); }, 60);
}
function fuClose(){ $("#fuBg").classList.remove("on"); document.body.style.overflow = ""; FU.cur = null; }
function fuZoneOpts(sel){
  const zs = (CFG && CFG.zones) || [], decks = [...new Set(zs.map(deckOf))];
  const opt = z => `<option value="${esc(z.id)}" ${z.id === sel ? "selected" : ""}>${esc(z.name)}</option>`;
  return `<option value="">— ไม่ระบุพื้นที่ —</option>` + (decks.length > 1 ? decks.map(d => `<optgroup label="${esc(deckName(d))}">${zs.filter(z => deckOf(z) === d).map(opt).join("")}</optgroup>`).join("") : zs.map(opt).join(""));
}
function fuPhotosHTML(){
  const c = FU.cur;
  return c.photos.map((f, k) => `<div><img src="/t/${esc(f)}" data-full="/uploads/${esc(f)}" loading="lazy" alt=""><button type="button" class="rm" data-furm="${k}" aria-label="ลบรูป">×</button></div>`).join("")
    + Array.from({length: FU.ups}, () => `<div><span class="up">กำลังอัปโหลด…</span></div>`).join("");
}
function fuRenderSheet(){ fuRenderSheet0(); if(FU.cur && FU.cur.id){ if(FU.chat.id === FU.cur.id){ FU.chat.drawn = false; fuChatDraw(); } fuChatLoad(); } }
function fuRenderSheet0(){
  const c = FU.cur, old = !!c.id, si = c.src_info;
  const notes = old ? [{at: c.created_at, by: c.created_by, text: "เปิดเรื่อง", kind: "open"}, ...(c.notes || []).filter(m => m.kind !== "chat")] : [];
  $("#fuBody").innerHTML = `
    ${si ? `<div class="fu-src"><b>มาจากผลตรวจที่พบปัญหา</b> · ${esc(si.no)} ${esc(si.name)}<br><span class="note">${esc(si.zone)} · ${thDate(si.round)} · ตรวจโดย ${nmd(si.inspector)}</span>
      ${si.note ? `<p>${esc(si.note)}</p>` : ""}<div class="sub" style="border:0;padding:0;margin:0;background:none">${respBlock({...si, status: "พบปัญหา"})}</div>${(si.media || []).length ? `<div class="thumbs">${si.media.map(m => `<div><img src="${m.thumb}" data-full="${m.poster}" loading="lazy" alt="" ${m.kind === "video" ? `data-video="${m.url}"` : ""}></div>`).join("")}</div>` : ""}</div>` : ""}
    ${old ? `<div class="fu-chat"><div class="ch"><b>แชทถามตอบ</b><span id="fuChN"></span></div><div class="fu-msgs" id="fuMsgs"><div class="empty">กำลังโหลด…</div></div>
      <div class="fu-chin"><button type="button" class="igat" data-tagbtn data-for="fuChatIn" title="แท็กชื่อ">@</button><input type="text" id="fuChatIn" maxlength="1000" placeholder="พิมพ์ข้อความ ถาม/ตอบ… (@ เพื่อแท็ก)" autocomplete="off"><button type="button" class="send" id="fuChatSend">ส่ง</button></div></div>` : ""}
    <label class="fu-lab" for="fuT">เรื่องที่ต้องติดตาม <i>*</i></label><input type="text" id="fuT" maxlength="200" value="${esc(c.title)}" placeholder="เช่น ฝ้าเหนือไลน์บรรจุมีคราบรา ต้องทำความสะอาด">
    <label class="fu-lab" for="fuD">รายละเอียด</label><textarea id="fuD" maxlength="3000" placeholder="สิ่งที่พบ / สิ่งที่ต้องทำ">${esc(c.detail)}</textarea>
    <div class="fu-2">
      <div><label class="fu-lab" for="fuZ">พื้นที่</label><select id="fuZ">${fuZoneOpts(c.zone_id)}</select></div>
      <div><label class="fu-lab" for="fuO">ผู้รับผิดชอบ</label><input type="text" id="fuO" maxlength="80" list="inspList" value="${esc(c.owner)}" placeholder="ชื่อ / แผนก"></div>
      <div><label class="fu-lab" for="fuDue">กำหนดเสร็จ</label><input type="date" id="fuDue" value="${esc(c.due)}"></div>
      <div><label class="fu-lab">ความเร่งด่วน</label><div class="fu-seg" id="fuUrg"><button type="button" data-urg="0" class="u0 ${c.urgent ? "" : "on"}">ปกติ</button><button type="button" data-urg="1" class="u1 ${c.urgent ? "on" : ""}">ด่วน</button></div></div>
    </div>
    <label class="fu-lab">สถานะ</label><div class="fu-seg" id="fuSt">${Object.entries(FU_ST).map(([k, l]) => `<button type="button" data-st="${k}" class="st-${k} ${c.status === k ? "on" : ""}">${l}</button>`).join("")}</div>
    <label class="fu-lab">รูป <span class="note" style="font-weight:400">(เช่น ก่อน/หลังแก้ไข)</span></label>
    <div class="thumbs fu-ph" id="fuPh">${fuPhotosHTML()}</div>
    <div class="fu-pick"><label class="btn ghost sm"><input type="file" accept="image/*" capture="environment" id="fuCam">ถ่ายรูป</label><label class="btn ghost sm"><input type="file" accept="image/*" multiple id="fuGal">เลือกจากคลัง</label></div>
    <button class="btn submit fu-save" id="fuSave" type="button">${old ? "บันทึกการแก้ไข" : "เปิดเรื่องติดตาม"}</button>
    ${old ? `<div class="fu-sec"><h4>ความคืบหน้า</h4>
      <div class="fu-tl">${notes.map(m => `<div class="fu-n ${m.kind || ""}"><div class="h"><b>${nmd(m.by)}</b> · ${fuAt(m.at)}</div><p>${mtext(m.text)}</p></div>`).join("")}</div>
      <div class="fu-addn"><button type="button" class="igat" data-tagbtn data-for="fuNote">@ แท็กชื่อ</button><textarea id="fuNote" maxlength="1000" placeholder="อัปเดตความคืบหน้า เช่น แจ้งช่างแล้ว รออะไหล่"></textarea><button class="btn ghost" id="fuNoteBtn" type="button">บันทึกความคืบหน้า</button></div>
      <button class="fu-del" id="fuDel" type="button">ลบเรื่องนี้ (ต้องใส่รหัส)</button></div>` : ""}`;
}
/* แชทถามตอบในแต่ละเรื่อง: ถ้ามาจากผลตรวจ = ใช้ความคิดเห็นของผลตรวจนั้น (เห็นเหมือนกันในหน้า Checklist) · เรื่องที่เพิ่มเอง = เก็บในเรื่องนั้น */
FU.chat = {id: "", msgs: [], at: 0};
function fuChatDraw(){
  const box = $("#fuMsgs"); if(!box || !FU.cur || FU.chat.id !== FU.cur.id) return;
  const me = (getMyName() || "").trim().toLowerCase(), M = FU.chat.msgs, nearEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 60;
  box.innerHTML = M.length ? M.map(m => `<div class="fcm ${String(m.by).trim().toLowerCase() === me ? "mine" : ""}"><div class="who"><b>${nmd(m.by)}</b> · ${fuAt(m.at)}</div><div class="bb">${mtext(m.text)}</div></div>`).join("")
    : `<div class="empty">ยังไม่มีข้อความ · เริ่มถาม/ตอบเกี่ยวกับปัญหานี้ได้เลย</div>`;
  $("#fuChN").textContent = M.length ? `${M.length} ข้อความ` : "";
  if(nearEnd || !FU.chat.drawn){ box.scrollTop = box.scrollHeight; FU.chat.drawn = true; }
}
async function fuChatLoad(){
  const c = FU.cur; if(!c || !c.id) return; const si = c.src_info;
  if(FU.chat.id !== c.id) FU.chat = {id: c.id, msgs: [], drawn: false};
  try{
    let msgs;
    if(si && si.sid){ const r = await api(`/api/comments?area=${encodeURIComponent(si.area_id)}`);
      msgs = r.threads.filter(t => t.sid === si.sid).flatMap(t => [t, ...t.replies]).filter(x => !x.deleted).map(x => ({by: x.by, at: x.at, text: x.text})); }
    else { const x = FU.items.find(y => y.id === c.id) || c; msgs = (x.notes || []).filter(n => n.kind === "chat"); }
    if(!FU.cur || FU.cur.id !== c.id) return;
    FU.chat.msgs = msgs.sort((a, b) => a.at - b.at); fuChatDraw();
  }catch{}
}
async function fuChatSend(){
  const c = FU.cur, inp = $("#fuChatIn"), t = inp.value.trim(); if(!c || !t){ inp.focus(); return; }
  const b = $("#fuChatSend"), si = c.src_info; b.disabled = true;
  try{
    if(si && si.sid) await api("/api/comments", {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({area_id: si.area_id, sid: si.sid, text: t, by: getMyName(), round: si.round})});
    else { const r = await api(`/api/followups/${encodeURIComponent(c.id)}/note`, {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({text: t, kind: "chat", by: getMyName()})});
      const i = FU.items.findIndex(y => y.id === r.item.id); if(i >= 0){ r.item.src_info = FU.items[i].src_info; FU.items[i] = r.item; fuIdx.items = null; } c.notes = r.item.notes; }
    inp.value = ""; FU.chat.drawn = false; await fuChatLoad(); inp.focus(); setTimeout(loadNotif, 300);
  }catch(err){ toast(err.message, true); }
  finally{ b.disabled = false; }
}
setInterval(() => { if(FU.cur && FU.cur.id && $("#fuBg").classList.contains("on") && !document.hidden) fuChatLoad(); }, 15000);
function fuGrab(){  // เก็บค่าที่กรอกในหน้าต่างไว้ก่อนวาดใหม่/บันทึก
  const c = FU.cur; if(!c || !$("#fuT")) return;
  c.title = $("#fuT").value; if($("#fuD")) c.detail = $("#fuD").value; if($("#fuCause")){ c._cause = $("#fuCause").value; c._act = $("#fuAct").value; } c.zone_id = $("#fuZ").value; c.owner = $("#fuO").value; c.due = $("#fuDue").value;
}
async function fuUpload(files){
  const c = FU.cur; if(!c) return;
  files = [...files].slice(0, Math.max(0, 12 - c.photos.length - FU.ups));
  if(!files.length){ toast("ใส่รูปได้สูงสุด 12 รูป", true); return; }
  fuGrab(); FU.ups += files.length; $("#fuPh").innerHTML = fuPhotosHTML();
  for(const f of files){
    try{ const fd = new FormData(); fd.append("file", await compress(f)); const r = await api("/api/followups/photo", {method: "POST", body: fd}); if(FU.cur === c) c.photos.push(r.file); }
    catch(err){ toast("อัปโหลดรูปไม่สำเร็จ: " + err.message, true); }
    finally{ FU.ups--; if(FU.cur === c) $("#fuPh").innerHTML = fuPhotosHTML(); }
  }
}
function fuPut(item){  // อัปเดตรายการในเครื่องหลังบันทึก
  const i = FU.items.findIndex(x => x.id === item.id);
  item.src_info = item.src_info || (FU.cur && FU.cur.src_info) || (i >= 0 ? FU.items[i].src_info : null);
  if(i >= 0) FU.items[i] = item; else FU.items.unshift(item);
  fuIdx.items = null;

  fuBadge(); renderFollow();
}
$("#fuClose").onclick = fuClose;
$("#fuBg").addEventListener("click", e => { if(e.target.id === "fuBg") fuClose(); });
$("#fuAdd").onclick = () => fuOpen(null);
$("#fuQ").addEventListener("input", e => { FU.q = e.target.value; renderFollow(); });
$("#tab-follow").addEventListener("click", e => {
  const f = e.target.closest("[data-fuf]"); if(f){ FU.filter = f.dataset.fuf; store.set("pc_fufilter", FU.filter); renderFollow(); return; }
  const c = e.target.closest("[data-fu]"); if(c){ const x = FU.items.find(y => y.id === c.dataset.fu); if(x) fuOpen(x); return; }
  const i = e.target.closest("[data-fuiss]"); if(i){ const s = FU.issues.find(y => y.sid === i.dataset.fuiss); if(!s || i.disabled) return;
    const y = scrollY; i.disabled = true; i.textContent = "กำลังเพิ่ม…";
    fuAddSub(fuFromSub(s)).catch(err => toast(err.message, true)).finally(() => { renderFollow(); scrollTo(0, y); }); return; }
  const v = e.target.closest("[data-fuissv]"); if(v){ const x = fuOf(v.dataset.fuissv); if(x) fuOpen(x); return; }
  const so = e.target.closest("[data-issort]"); if(so){ FU.issSort = so.dataset.issort; store.set("pc_fuisssort", FU.issSort); renderFollow(); return; }
});
$("#fuBody").addEventListener("keydown", e => { if(e.target.id === "fuChatIn" && e.key === "Enter" && !e.isComposing){ e.preventDefault(); fuChatSend(); } });
$("#fuBody").addEventListener("change", e => {
  if(e.target.id === "fuCam" || e.target.id === "fuGal"){ const fs = [...e.target.files]; e.target.value = ""; if(fs.length) fuUpload(fs); }
});
$("#fuBody").addEventListener("click", async e => {
  const c = FU.cur; if(!c) return; const b = e.target.closest("button"); if(!b) return;
  if(b.dataset.urg != null){ c.urgent = b.dataset.urg === "1"; $("#fuUrg").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); return; }
  if(b.dataset.st){ c.status = b.dataset.st; $("#fuSt").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); return; }
  if(b.dataset.furm != null){ fuGrab(); c.photos.splice(+b.dataset.furm, 1); $("#fuPh").innerHTML = fuPhotosHTML(); return; }
  if(b.id === "fuSave"){
    fuGrab(); if(!c.title.trim()){ toast("กรอกเรื่องที่ต้องติดตาม", true); $("#fuT").focus(); return; }
    if(FU.ups){ toast("รอให้รูปอัปโหลดเสร็จก่อน", true); return; }
    const si = c.src_info, ans = !!($("#fuCause") && !$("#fuCause").readOnly), cz = (c._cause || "").trim(), ac = (c._act || "").trim();
    const ansCh = ans && (cz !== (si.cause || "") || ac !== (si.action || ""));
    if(ansCh && (!cz || !ac)){ toast("กรอกทั้งสาเหตุและการแก้ไข", true); (cz ? $("#fuAct") : $("#fuCause")).focus(); return; }
    b.disabled = true; b.textContent = "กำลังบันทึก…";
    try{
      const r = await api("/api/followups", {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({...c, src_info: undefined, notes: undefined, _cause: undefined, _act: undefined, by: getMyName()})});
      fuPut(r.item);
      if(ansCh){ await api(`/api/submissions/${si.sid}/answer`, {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({cause: cz, action: ac})}); await loadFollowups(); toast(`บันทึกสาเหตุและการแก้ไขแล้ว · แจ้ง ${si.inspector} แล้ว`); }
      else toast(c.id ? "บันทึกการแก้ไขแล้ว" : "เปิดเรื่องติดตามแล้ว");
      fuClose();
    }catch(err){ toast(err.message, true); b.disabled = false; b.textContent = c.id ? "บันทึกการแก้ไข" : "เปิดเรื่องติดตาม"; }
    return;
  }
  if(b.id === "fuChatSend"){ fuChatSend(); return; }
  if(b.id === "fuNoteBtn"){
    const t = $("#fuNote").value.trim(); if(!t){ $("#fuNote").focus(); return; }
    fuGrab(); b.disabled = true;
    try{
      const r = await api(`/api/followups/${encodeURIComponent(c.id)}/note`, {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({text: t, by: getMyName()})});
      fuPut(r.item); c.notes = r.item.notes; fuRenderSheet(); toast("บันทึกความคืบหน้าแล้ว");
    }catch(err){ toast(err.message, true); b.disabled = false; }
    return;
  }
  if(b.id === "fuDel"){
    if(!confirm(`ลบเรื่อง "${c.title}"?`)) return;
    const pin = prompt("ใส่รหัสเพื่อลบเรื่องนี้"); if(!pin) return;
    try{ await api(`/api/followups/${encodeURIComponent(c.id)}?pin=${encodeURIComponent(pin)}`, {method: "DELETE"}); FU.items = FU.items.filter(x => x.id !== c.id); fuClose(); fuBadge(); renderFollow(); toast("ลบเรื่องแล้ว"); loadFollowups(); }
    catch(err){ toast(err.message, true); }
  }
});
setInterval(() => { if(!document.hidden && curTab() === "follow" && !FU.cur) loadFollowups(); }, 60000);

