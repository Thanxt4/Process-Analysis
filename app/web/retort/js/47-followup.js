/* ---------- Follow Up: ติดตามประเด็นปัญหา/งานซ่อมที่เปิด Noti ไว้ · เพิ่ม/แก้ไข/ลบ · ถ่ายรูปก่อน-หลังแก้ไข · เปลี่ยนสถานะ รอดำเนินการ ↔ ดำเนินการแล้ว ---------- */
const FU_ST = ["รอดำเนินการ", "ดำเนินการแล้ว"];
const FU_PAGE = 60;  // แสดงทีละ 60 รายการ (รูปเยอะ → หน้าเปิดเร็วขึ้น) · กด "แสดงเพิ่ม" เพื่อดูต่อ
const FU = { items: [], loaded: false, at: 0, status: "all", q: "", tech: "all", plant: "all", ptype: "all", sort: "new", lim: FU_PAGE, mode: lsGet("rt_fu_mode", ""), busy: false };
const fuTh = f => photoUrl(f) + "?w=2";  // รูปจิ๋ว 200px (ในตารางแสดงแค่ 54px) · รูปกลาง 1000px ?w=3 ใช้ตอนกดดู · รูปต้นฉบับเปิดจากปุ่ม "ภาพเต็ม"
const fuIsOver = x => !fuIsDone(x) && !!x.due && x.due < todayISO();
const fuIsDone = x => x.status === FU_ST[1];
const fuMode = () => FU.mode || (innerWidth < 760 ? "card" : "table");  // PC = ตาราง · มือถือ Android = การ์ด (สลับเองได้)
const fuAge = x => { if (fuIsDone(x) || !x.date) return null; return Math.max(0, Math.round((new Date(todayISO() + "T00:00:00") - new Date(x.date + "T00:00:00")) / 864e5)); };
async function fuLoad(silent) {
  try { const r = await api("/api/retort/followups"); FU.items = r.items || []; FU.loaded = true; FU.at = Date.now(); }
  catch (e) { if (e.status === 401) { showLock(true); return; } toast("โหลด Follow Up ไม่สำเร็จ: " + e.message); FU.loaded = true; }
  if (S.view === "followup" && !$("#modalRoot").innerHTML) viewFollowup(silent);
}
function fuPut(x) { const i = FU.items.findIndex(y => y.id === x.id); if (i >= 0) FU.items[i] = x; else FU.items.unshift(x); }
const FU_SORTS = [["new", "วันที่ตรวจ ใหม่ → เก่า"], ["old", "วันที่ตรวจ เก่า → ใหม่"], ["wait", "รอดำเนินการก่อน"], ["due", "Due date ใกล้ → ไกล"], ["due_d", "Due date ไกล → ใกล้"],
  ["type", "Type ปัญหา ก → ฮ"], ["type_d", "Type ปัญหา ฮ → ก"], ["plant", "Plant ก → ฮ"], ["plant_d", "Plant ฮ → ก"]];
/* เรียงตามคอลัมน์ (ช่องว่างอยู่ท้ายสุดเสมอ ไม่ว่าเรียงขึ้น/ลง) */
const fuCol = (get, dir) => (a, b) => { const x = String(get(a) || ""), y = String(get(b) || ""); if (!x !== !y) return x ? -1 : 1;
  return dir * x.localeCompare(y, "th") || (a.date || "").localeCompare(b.date || "") || b.createdAt - a.createdAt; };
function fuShown() {
  const q = FU.q.trim().toLowerCase();
  let L = FU.items.filter(x => (FU.status === "all" || (FU.status === "over" ? fuIsOver(x) : FU.status === "wait" ? !fuIsDone(x) : fuIsDone(x))) && (FU.tech === "all" || x.tech === FU.tech)
    && (FU.plant === "all" || x.plant === FU.plant) && (FU.ptype === "all" || x.ptype === FU.ptype)
    && (!q || [x.detail, x.noti, x.reporter, x.head, x.tech, x.doer, x.note, x.dept, x.plant, x.ptype].some(v => String(v || "").toLowerCase().includes(q))));
  const by = { new: (a, b) => (b.date || "").localeCompare(a.date || "") || b.createdAt - a.createdAt, old: (a, b) => (a.date || "").localeCompare(b.date || "") || a.createdAt - b.createdAt,
    wait: (a, b) => (fuIsDone(a) - fuIsDone(b)) || (a.date || "").localeCompare(b.date || ""),
    due: fuCol(x => x.due, 1), due_d: fuCol(x => x.due, -1), type: fuCol(x => x.ptype, 1), type_d: fuCol(x => x.ptype, -1), plant: fuCol(x => x.plant, 1), plant_d: fuCol(x => x.plant, -1) };
  return L.sort(by[FU.sort] || by.new);
}
/* Due date: เกินกำหนด (ยังไม่เสร็จ) = แดง · ใกล้ครบใน 3 วัน = เหลือง · เสร็จแล้ว = ปกติ */
function fuDueCell(x) {
  if (!x.due) return `<span class="fu-noimg">–</span>`;
  if (fuIsDone(x)) return `<span class="fu-due">${dmy(x.due)}</span>`;
  const n = Math.round((new Date(x.due + "T00:00:00") - new Date(todayISO() + "T00:00:00")) / 864e5);
  return `<span class="fu-due ${n < 0 ? "bad" : n <= 3 ? "warn" : ""}">${dmy(x.due)}<small>${n < 0 ? `เกินกำหนด ${-n} วัน` : n === 0 ? "ครบกำหนดวันนี้" : `อีก ${n} วัน`}</small></span>`;
}
/* หัวคอลัมน์ที่กดเรียงได้: กดครั้งแรก = ขึ้น กดซ้ำ = ลง */
function fuSortTh(key, label) {
  const on = FU.sort === key || FU.sort === key + "_d", dn = FU.sort === key + "_d";
  return `<th class="srt ${on ? "on" : ""}" data-fusort="${key}" title="กดเพื่อเรียง">${label}<i>${on ? (dn ? "▼" : "▲") : "⇅"}</i></th>`;
}
function fuThumbs(fns, cls) {
  if (!fns || !fns.length) return `<span class="fu-noimg">–</span>`;
  const show = fns.slice(0, 2);
  return `<span class="fu-th ${cls || ""}">${show.map(f => `<img src="${fuTh(f)}" data-fuimg="${esc(f)}" alt="" loading="lazy" decoding="async" width="54" height="54">`).join("")}${fns.length > 2 ? `<em data-fuimgs="${esc(fns.join("|"))}">+${fns.length - 2}</em>` : ""}</span>`;
}
const fuStSel = x => `<select class="fu-st ${fuIsDone(x) ? "done" : "wait"}" data-fust="${x.id}" aria-label="สถานะ" ${isRO() ? "disabled" : ""}>${FU_ST.map(s => `<option ${x.status === s ? "selected" : ""}>${s}</option>`).join("")}</select>`;
const fuAgeTag = x => { const a = fuAge(x); return a == null ? (x.doneDate ? `<small class="fu-age ok">เสร็จ ${dmy(x.doneDate)}</small>` : "") : `<small class="fu-age ${a > 30 ? "bad" : a > 14 ? "warn" : ""}">ค้าง ${a} วัน</small>`; };
function fuTable(L) {
  const dateTh = `<th class="srt ${FU.sort === "new" || FU.sort === "old" ? "on" : ""}" data-fusort="${FU.sort === "new" ? "old" : "new"}" title="กดเพื่อเรียง">วันที่ตรวจ<i>${FU.sort === "new" ? "▼" : FU.sort === "old" ? "▲" : "⇅"}</i></th>`;
  return `<div class="fu-tw"><table class="fu-t"><thead><tr><th>#</th>${dateTh}${fuSortTh("plant", "Plant")}${fuSortTh("type", "Type ปัญหา")}<th>รายละเอียดงาน</th><th>เลข Noti</th><th>ผู้แจ้ง</th><th>หัวหน้าแผนก</th><th>รหัสช่าง</th><th>ผู้ดำเนินการ (EN)</th>${fuSortTh("due", "Due date")}<th class="srt ${FU.sort === "wait" ? "on" : ""}" data-fusort="wait" title="กดเพื่อเรียง">สถานะ<i>${FU.sort === "wait" ? "▲" : "⇅"}</i></th><th>ภาพปัญหา</th><th>ภาพหลังแก้ไข</th><th>หมายเหตุ</th><th></th></tr></thead><tbody>
    ${L.map((x, i) => `<tr class="${fuIsDone(x) ? "done" : fuIsOver(x) ? "over" : ""}"><td class="n">${i + 1}</td><td class="nw">${dmy(x.date)}</td><td class="nw">${x.plant ? `<b class="fu-pl">${esc(x.plant)}</b>` : `<span class="fu-noimg">–</span>`}</td><td class="ty">${x.ptype ? esc(x.ptype) : `<span class="fu-noimg">–</span>`}</td><td class="dt"><b>${esc(x.detail)}</b></td><td class="nw">${esc(x.noti)}</td><td class="pp1">${esc(x.reporter)}</td><td class="pp1">${esc(x.head)}</td><td class="nw">${esc(x.tech)}</td><td class="pp1">${fuDoerCell(x)}</td>
      <td class="nw">${fuDueCell(x)}</td><td class="nw">${fuStSel(x)}${fuAgeTag(x)}</td><td>${fuThumbs(x.photosBefore)}</td><td>${fuThumbs(x.photosAfter)}</td><td class="nt">${esc(x.note)}</td>
      <td class="nw ac"><button class="ghost sm" data-fuedit="${x.id}" title="แก้ไข">${I("pen")}</button>${isRO() ? "" : `<button class="ghost sm bad" data-fudel="${x.id}" title="ลบแถวนี้">${I("trash")}ลบ</button>`}</td></tr>`).join("")}</tbody></table></div>`;
}
function fuCards(L) {
  return `<div class="fu-cards">${L.map(x => `<article class="fu-card ${fuIsDone(x) ? "done" : fuIsOver(x) ? "over" : ""}">
    <div class="fu-ch"><span class="fu-d">${dmy(x.date)}</span>${x.plant ? `<span class="fu-chip pl">${esc(x.plant)}</span>` : ""}${x.ptype ? `<span class="fu-chip">${esc(x.ptype)}</span>` : ""}${x.noti ? `<span class="fu-no">Noti ${esc(x.noti)}</span>` : ""}${fuAgeTag(x)}</div>
    <b class="fu-dt">${esc(x.detail)}</b>
    <div class="fu-meta">${x.reporter ? `<span>${I("user")}ผู้แจ้ง ${esc(x.reporter)}</span>` : ""}${x.head ? `<span>หัวหน้า ${esc(x.head)}</span>` : ""}${x.tech ? `<span>${I("tool")}ช่าง ${esc(x.tech)}</span>` : ""}${x.doer || isRO() ? `<span>ผู้ดำเนินการ (EN) ${fuDoerCell(x)}</span>` : ""}</div>
    ${x.due ? `<div class="fu-dueline">Due date ${fuDueCell(x)}</div>` : ""}
    ${x.note ? `<p class="fu-note">${esc(x.note)}</p>` : ""}
    ${(x.photosBefore || []).length || (x.photosAfter || []).length ? `<div class="fu-ph">${(x.photosBefore || []).length ? `<div><small>ภาพปัญหา</small>${fuThumbs(x.photosBefore, "lg")}</div>` : ""}${(x.photosAfter || []).length ? `<div><small>หลังแก้ไข</small>${fuThumbs(x.photosAfter, "lg")}</div>` : ""}</div>` : ""}
    <div class="fu-cf">${fuStSel(x)}<span class="sp"></span><button class="ghost sm" data-fuedit="${x.id}">${I("pen")}แก้ไข</button>${isRO() ? "" : `<button class="ghost sm bad" data-fudel="${x.id}">${I("trash")}</button>`}</div></article>`).join("")}</div>`;
}
function viewFollowup(silent) {
  const m = $("#main");
  if (!FU.loaded) { m.innerHTML = `<div class="card"><p class="sub">กำลังโหลด…</p></div>`; fuLoad(); return; }
  if (!silent && Date.now() - FU.at > 30000) fuLoad(true);  // เปิดหน้านี้ซ้ำ: ดึงข้อมูลล่าสุดเงียบ ๆ (เห็นงานที่คนอื่นเพิ่ม/ปิด)
  const A = FU.items, nW = A.filter(x => !fuIsDone(x)).length, nD = A.length - nW, nO = A.filter(fuIsOver).length, mode = fuMode();
  const techs = [...new Set(A.map(x => x.tech).filter(Boolean))].sort();
  const plants = [...new Set([...plantsList(), ...A.map(x => x.plant)].filter(Boolean))], ptypes = [...new Set(A.map(x => x.ptype).filter(Boolean))].sort((a, b) => a.localeCompare(b, "th"));
  if (FU.tech !== "all" && !techs.includes(FU.tech)) FU.tech = "all";
  if (FU.plant !== "all" && !plants.includes(FU.plant)) FU.plant = "all";
  if (FU.ptype !== "all" && !ptypes.includes(FU.ptype)) FU.ptype = "all";
  const LA = fuShown(), L = LA.slice(0, FU.lim);
  const kpi = (k, l, n, c) => `<button class="fu-k ${FU.status === k ? "on" : ""}" data-fus="${k}" style="--c:${c}"><b>${n}</b><span>${l}</span></button>`;
  const keep = document.activeElement && document.activeElement.id === "fuQ" ? [document.activeElement.selectionStart, document.activeElement.selectionEnd] : null;
  m.innerHTML = `<div class="fu">
    <div class="fu-hero"><span class="ic">${I("flag")}</span><div class="t"><h2>Follow Up</h2><p>ติดตามประเด็นปัญหา · แนบรูปก่อน/หลังแก้ไข · เปลี่ยนสถานะ รอดำเนินการ ↔ ดำเนินการแล้ว</p></div>
      <div class="fu-acts">${isRO() ? "" : `<button class="fu-new" id="fuNew">${I("plus")}เพิ่มประเด็น</button><button class="fu-imp" id="fuImp" title="นำเข้ารายการและรูปจากไฟล์ Excel">${I("download")}นำเข้า Excel</button>`}</div></div>
    <div class="fu-kpis">${kpi("all", "ทั้งหมด", A.length, "#1b2a41")}${kpi("wait", "รอดำเนินการ", nW, "#d97706")}${kpi("over", "เกินกำหนด (Due date)", nO, "#dc2626")}${kpi("done", `ดำเนินการแล้ว${A.length ? ` · ${Math.round(nD / A.length * 100)}%` : ""}`, nD, "#047857")}</div>
    <div class="fu-bar"><label class="fu-s">${I("search")}<input id="fuQ" type="search" value="${esc(FU.q)}" placeholder="ค้นหา รายละเอียด / เลข Noti / ผู้แจ้ง / ช่าง / ผู้ดำเนินการ" autocomplete="off"></label>
      <select id="fuTech" aria-label="รหัสช่าง"><option value="all">ช่างทุกคน</option>${techs.map(t => `<option ${FU.tech === t ? "selected" : ""} value="${esc(t)}">ช่าง ${esc(t)}</option>`).join("")}</select>
      <select id="fuPlant" aria-label="Plant"><option value="all">ทุก Plant</option>${plants.map(t => `<option ${FU.plant === t ? "selected" : ""} value="${esc(t)}">Plant ${esc(t)}</option>`).join("")}</select>
      <select id="fuType" aria-label="Type ปัญหา"><option value="all">ทุก Type ปัญหา</option>${ptypes.map(t => `<option ${FU.ptype === t ? "selected" : ""} value="${esc(t)}">${esc(t)}</option>`).join("")}</select>
      <select id="fuSort" aria-label="เรียง">${FU_SORTS.map(([k, l]) => `<option value="${k}" ${FU.sort === k ? "selected" : ""}>${l}</option>`).join("")}</select>
      <div class="seg fu-mode" role="group" aria-label="รูปแบบแสดงผล"><button data-fumode="table" class="${mode === "table" ? "on" : ""}">${I("grid")}ตาราง (PC)</button><button data-fumode="card" class="${mode === "card" ? "on" : ""}">${I("list")}การ์ด (Android)</button></div>
      <button class="ghost sm" id="fuRef" title="โหลดข้อมูลล่าสุด">${I("up")}รีเฟรช</button></div>
    ${L.length ? `<p class="fu-cnt">แสดง ${L.length} จาก ${LA.length}${LA.length !== A.length ? ` (ทั้งหมด ${A.length})` : ""} รายการ</p>${mode === "table" ? fuTable(L) : fuCards(L)}${LA.length > L.length ? `<button class="ghost fu-more" data-fumore="1">แสดงเพิ่ม (เหลืออีก ${LA.length - L.length} รายการ)</button>` : ""}`
      : `<div class="fu-empty"><span class="ic">${I("flag")}</span><b>${A.length ? "ไม่พบรายการตามตัวกรอง" : "ยังไม่มีประเด็นที่ต้องติดตาม"}</b><p>${A.length ? "ลองล้างคำค้นหา หรือเลือกสถานะ ทั้งหมด" : `กด <b>เพิ่มประเด็น</b> หรือ <b>นำเข้า Excel</b> เพื่อเริ่มต้น`}</p></div>`}</div>`;
  if (keep) { const q = $("#fuQ"); q.focus(); try { q.setSelectionRange(keep[0], keep[1]); } catch {} }
  m.oninput = e => { if (e.target.id === "fuQ") { FU.q = e.target.value; FU.lim = FU_PAGE; clearTimeout(fuQT); fuQT = setTimeout(() => viewFollowup(true), 220); } };
  m.onchange = e => { const t = e.target;
    if (t.id === "fuTech") { FU.tech = t.value; FU.lim = FU_PAGE; viewFollowup(true); }
    else if (t.id === "fuPlant") { FU.plant = t.value; FU.lim = FU_PAGE; viewFollowup(true); }
    else if (t.id === "fuType") { FU.ptype = t.value; FU.lim = FU_PAGE; viewFollowup(true); }
    else if (t.id === "fuSort") { FU.sort = t.value; FU.lim = FU_PAGE; viewFollowup(true); }
    else if (t.dataset.fust) fuSetStatus(t.dataset.fust, t.value); };
  m.onclick = e => { const b = e.target.closest("button,[data-fuimg],[data-fuimgs],[data-fusort]"); if (!b) return; const d = b.dataset;
    if (d.fusort) { const k = d.fusort; FU.sort = FU.sort === k && !/^(new|old|wait)$/.test(k) ? k + "_d" : k; FU.lim = FU_PAGE; viewFollowup(true); return; }
    if (d.fumore) { FU.lim += FU_PAGE; viewFollowup(true); return; }
    if (d.fuimg) { fuViewer([d.fuimg], 0, b.closest("td,article")); return; }
    if (d.fuimgs) { const box = b.closest("td,article"); fuViewer([...box.querySelectorAll("[data-fuimg]")].map(i => i.dataset.fuimg).concat(d.fuimgs.split("|").slice(2)), 0); return; }
    if (d.fus) { FU.status = d.fus; FU.lim = FU_PAGE; viewFollowup(true); }
    else if (d.fumode) { FU.mode = d.fumode; lsSet("rt_fu_mode", FU.mode); viewFollowup(true); }
    else if (b.id === "fuNew") fuEdit(null);
    else if (b.id === "fuImp") fuImport();
    else if (b.id === "fuRef") { toast("กำลังโหลด…"); fuLoad(true); }
    else if (d.fudoer) fuDoerEdit(d.fudoer);
    else if (d.fuedit) fuEdit(d.fuedit);
    else if (d.fudel) fuDelete(d.fudel); };
}
let fuQT = 0;
async function fuSetStatus(id, st) {
  const x = FU.items.find(y => y.id === id); if (!x || x.status === st) return;
  try { const r = await jpost(`/api/retort/followups/${id}/status`, { status: st, by: S.user }); fuPut(r.item); toast(st === FU_ST[1] ? "ดำเนินการแล้ว ✓" : "กลับเป็นรอดำเนินการ"); }
  catch (e) { if (e.status === 401) showLock(true); else toast("เปลี่ยนสถานะไม่สำเร็จ: " + e.message); }
  viewFollowup(true);
}
/* ดูรูปใหญ่ (กดซ้าย/ขวาเปลี่ยนรูปได้ถ้ามีหลายรูป) · แสดงรูปจิ๋วที่โหลดไว้แล้วทันที แล้วสลับเป็นรูปกลาง 1000px (เล็กกว่ารูปเต็มหลายเท่า) · ปุ่ม "ภาพเต็ม" เปิดรูปต้นฉบับ */
function fuViewer(fns, i) {
  const mid = f => photoUrl(f) + "?w=3";
  const show = k => { i = (k + fns.length) % fns.length; const f = fns[i];
    modal(`<img id="fvImg" src="${fuTh(f)}" alt="" style="width:100%;border-radius:12px;display:block;max-height:70vh;object-fit:contain;background:#0f172a;filter:blur(3px);transition:filter .2s">
    <div class="row" style="margin-top:12px">${fns.length > 1 ? `<button class="blk" id="fvP">‹ ก่อนหน้า</button>` : ""}<button class="blk" data-close>ปิด${fns.length > 1 ? ` (${i + 1}/${fns.length})` : ""}</button><button class="blk" id="fvO" title="เปิดรูปต้นฉบับขนาดเต็มในแท็บใหม่">ภาพเต็ม</button>${fns.length > 1 ? `<button class="blk" id="fvN">ถัดไป ›</button>` : ""}</div>`,
    box => { const p = box.querySelector("#fvP"), n = box.querySelector("#fvN"), im = box.querySelector("#fvImg");
      if (p) p.onclick = () => show(i - 1); if (n) n.onclick = () => show(i + 1);
      box.querySelector("#fvO").onclick = () => window.open(photoUrl(f), "_blank");
      const hi = new Image(); hi.onload = () => { im.src = hi.src; im.style.filter = ""; if (fns.length > 1) [i - 1, i + 1].forEach(j => { new Image().src = mid(fns[(j + fns.length) % fns.length]); }); }; hi.onerror = () => { im.style.filter = ""; };
      hi.src = mid(f); }); };
  show(i);
}
/* ถ่าย/เลือกรูป → ประทับเวลา → อัปโหลดเข้าที่เก็บรูป Retort · คืนชื่อไฟล์ */
async function fuUploadPhoto(f, fromCamera) {
  const pt = await photoTime(f, fromCamera), blob = await stampPhoto(f, pt.at), fd = new FormData(); fd.append("file", blob, "photo.jpg");
  const r = await fetch("/api/retort/photo", { method: "POST", body: fd });
  if (r.status === 401) { showLock(true); throw new Error("ยังไม่ได้เข้าสู่ระบบ"); }
  if (!r.ok) { let m = r.statusText; try { m = (await r.json()).detail || m; } catch {} throw new Error(m); }
  return (await r.json()).file;
}
const FU_FIELDS = [["date", "วันที่ตรวจ", "date"], ["due", "Due date (กำหนดเสร็จ)", "date"], ["plant", "Plant", "plant"], ["ptype", "Type ปัญหา", "ptype"], ["dept", "แผนก", "text"], ["noti", "เลข Noti", "text"], ["reporter", "ผู้แจ้งเปิด", "text"], ["head", "หัวหน้าแผนก", "text"], ["tech", "รหัสช่าง", "text"], ["doer", "ผู้ดำเนินการ (EN)", "text"]];
/* ช่อง ผู้ดำเนินการ (EN): บัญชี EN กรอก/แก้เองได้ (ส่วนอื่นดูอย่างเดียว) */
const fuDoerCell = x => isRO() ? `<button class="fu-doer ${x.doer ? "" : "add"}" data-fudoer="${x.id}" title="ใส่ชื่อผู้ดำเนินการ">${x.doer ? esc(x.doer) + " " + I("pen") : I("plus") + "ใส่ชื่อ"}</button>` : esc(x.doer || "");
function fuDoerEdit(id) {
  const x = FU.items.find(y => y.id === id); if (!x) return;
  const me = (MY.acct && MY.acct.name) || "", names = [...new Set([me, ...FU.items.map(y => y.doer)].filter(Boolean))].sort();
  modal(`<h2>ผู้ดำเนินการ (EN)</h2><p class="sub" style="margin:4px 0 12px">${esc(x.detail.slice(0, 80))}${x.noti ? ` · Noti ${esc(x.noti)}` : ""}</p>
    <label class="f"><span class="lab">ชื่อผู้ดำเนินการ</span><input id="fuDoerIn" list="fuDoerL2" value="${esc(x.doer || me)}" placeholder="ชื่อผู้ดำเนินการฝั่ง EN" autocomplete="off" maxlength="60"></label>
    <datalist id="fuDoerL2">${names.map(n => `<option value="${esc(n)}">`).join("")}</datalist>
    <p class="sub" id="fuDErr" style="color:var(--bad);min-height:20px;margin:8px 0 0"></p>
    <div class="row" style="margin-top:6px"><button class="blk" data-close>ยกเลิก</button><button class="blk pri" id="fuDSave">${I("check")}บันทึก</button></div>`, box => {
    const inp = box.querySelector("#fuDoerIn"); setTimeout(() => { inp.focus(); inp.select(); }, 50);
    const save = async btn => { btn.disabled = true;
      try { const r = await jpost(`/api/retort/followups/${id}/doer`, { doer: inp.value.trim(), by: S.user }); fuPut(r.item); closeModal(); toast("บันทึกผู้ดำเนินการแล้ว"); viewFollowup(true); }
      catch (e) { btn.disabled = false; if (e.status === 401) { closeModal(); showLock(true); } else box.querySelector("#fuDErr").textContent = "บันทึกไม่สำเร็จ: " + e.message; } };
    box.querySelector("#fuDSave").onclick = e => save(e.currentTarget);
    inp.onkeydown = e => { if (e.key === "Enter") save(box.querySelector("#fuDSave")); };
  });
}
function fuEdit(id) {
  if (isRO()) return fuDoerEdit(id);  // บัญชี EN: แก้ได้เฉพาะช่อง ผู้ดำเนินการ (EN)
  const old = id ? FU.items.find(x => x.id === id) : null;
  if (id && !old) return;
  const d = old ? JSON.parse(JSON.stringify(old)) : { id: "", date: todayISO(), due: "", plant: "", ptype: "", dept: "RETORT", detail: "", noti: "", reporter: "", head: "", tech: "", doer: "", status: FU_ST[0], doneDate: "", note: "", photosBefore: [], photosAfter: [] };
  const phBlock = (k, title) => `<div class="f full"><span class="lab">${title}</span><div class="fu-pg" id="fuP_${k}"></div>
    <div class="fu-pb"><label class="blk soft">${I("camera")}ถ่ายรูป<input type="file" accept="image/*" capture="environment" data-fucam="${k}" hidden></label><label class="blk soft">${I("image")}เลือกจากคลังรูป<input type="file" accept="image/*" multiple data-fugal="${k}" hidden></label></div></div>`;
  modal(`<h2>${old ? "แก้ไขประเด็น" : "เพิ่มประเด็นใหม่"}</h2>
    <div class="fu-fm">
      ${FU_FIELDS.map(([k, l, t]) => t === "plant"
        ? `<label class="f"><span class="lab">${l}</span><select data-fuk="plant"><option value="">— เลือก —</option>${[...new Set([...plantsList(), d.plant].filter(Boolean))].map(p => `<option ${d.plant === p ? "selected" : ""}>${esc(p)}</option>`).join("")}</select></label>`
        : `<label class="f"><span class="lab">${l}</span><input data-fuk="${k}" type="${t === "ptype" ? "text" : t}" value="${esc(d[k] || "")}" ${k === "noti" ? 'inputmode="numeric"' : ""} ${k === "doer" ? 'list="fuDoerL" placeholder="ชื่อผู้ดำเนินการฝั่ง EN"' : ""} ${k === "ptype" ? 'list="fuTypeL" placeholder="เลือกจากรายการ หรือพิมพ์เอง" maxlength="80"' : ""} autocomplete="off"></label>`).join("")}
      <datalist id="fuTypeL">${[...new Set([...((S.config && S.config.categories) || []).filter(c => c.active && !c.deleted).map(c => c.name), ...FU.items.map(x => x.ptype)].filter(Boolean))].map(n => `<option value="${esc(n)}">`).join("")}</datalist>
      <datalist id="fuDoerL">${[...new Set(FU.items.map(x => x.doer).filter(Boolean))].sort().map(n => `<option value="${esc(n)}">`).join("")}</datalist>
      <label class="f full"><span class="lab">รายละเอียดงาน <span class="req">*</span></span><textarea data-fuk="detail" rows="3" placeholder="เช่น ฉนวนหุ้มหม้อชำรุด RC16">${esc(d.detail)}</textarea></label>
      <div class="f full"><span class="lab">สถานะ</span><div class="seg" id="fuSeg">${FU_ST.map(s => `<button type="button" data-fuseg="${s}" class="${d.status === s ? "on" : ""}">${s}</button>`).join("")}</div></div>
      <label class="f full" id="fuDoneW" ${fuIsDone(d) ? "" : "hidden"}><span class="lab">วันที่ดำเนินการแล้ว</span><input data-fuk="doneDate" type="date" value="${esc(d.doneDate || "")}"></label>
      <label class="f full"><span class="lab">หมายเหตุ</span><textarea data-fuk="note" rows="2" placeholder="เช่น PR รอ PO / รอสีมาถึง">${esc(d.note)}</textarea></label>
      ${phBlock("photosBefore", "ภาพปัญหา")}${phBlock("photosAfter", "ภาพหลังแก้ไข")}
    </div><p class="sub" id="fuErr" style="color:var(--bad);min-height:20px;margin:8px 0 0"></p>
    <div class="row" style="margin-top:6px"><button class="blk" data-close>ยกเลิก</button><button class="blk pri" id="fuSave">${I("check")}บันทึก</button></div>`, box => {
    const draw = () => ["photosBefore", "photosAfter"].forEach(k => { box.querySelector("#fuP_" + k).innerHTML = d[k].length ? d[k].map((f, i) => `<div class="pp"><img src="${fuTh(f)}" data-fuz="${k}|${i}" alt=""><button type="button" data-fud="${k}|${i}" aria-label="ลบรูป">×</button></div>`).join("") : `<small class="sub">ยังไม่มีรูป</small>`; });
    draw();
    const err = t => { box.querySelector("#fuErr").textContent = t || ""; };
    box.oninput = e => { const t = e.target; if (t.dataset.fuk) { d[t.dataset.fuk] = t.value; if (t.dataset.fuk === "detail") err(""); } };
    box.onclick = e => { const b = e.target.closest("[data-fuseg],[data-fud],[data-fuz],#fuSave"); if (!b) return;
      if (b.dataset.fuseg) { d.status = b.dataset.fuseg; if (fuIsDone(d) && !d.doneDate) { d.doneDate = todayISO(); box.querySelector('[data-fuk="doneDate"]').value = d.doneDate; }
        box.querySelectorAll("[data-fuseg]").forEach(x => x.classList.toggle("on", x === b)); box.querySelector("#fuDoneW").hidden = !fuIsDone(d); }
      else if (b.dataset.fud) { const [k, i] = b.dataset.fud.split("|"); d[k].splice(+i, 1); draw(); }
      else if (b.dataset.fuz) { const [k, i] = b.dataset.fuz.split("|"); window.open(photoUrl(d[k][+i]), "_blank"); }
      else if (b.id === "fuSave") save(b); };
    box.onchange = async e => { const t = e.target, k = t.dataset.fucam || t.dataset.fugal; if (!k) return; const files = [...t.files], cam = !!t.dataset.fucam; t.value = "";
      for (const f of files) {
        if (d[k].length >= 12) { toast("แนบรูปได้สูงสุด 12 รูป"); break; }
        try { err("กำลังประทับเวลาและอัปโหลดรูป…"); d[k].push(await fuUploadPhoto(f, cam)); draw(); err(""); } catch (x) { err("อัปโหลดรูปไม่สำเร็จ: " + x.message); }
      } };
    async function save(btn) {
      if (!String(d.detail || "").trim()) { err("กรอกรายละเอียดงาน"); box.querySelector('[data-fuk="detail"]').focus(); return; }
      btn.disabled = true; err("");
      try { const r = await jpost("/api/retort/followups", { item: d, by: S.user }); fuPut(r.item); closeModal(); toast(old ? "บันทึกการแก้ไขแล้ว" : "เพิ่มประเด็นแล้ว"); viewFollowup(true); }
      catch (e) { btn.disabled = false; if (e.status === 401) { closeModal(); showLock(true); } else err("บันทึกไม่สำเร็จ: " + e.message); }
    }
  }, "wide");
}
function fuDelete(id) {
  const x = FU.items.find(y => y.id === id); if (!x) return;
  confirmBox(`ลบประเด็น "${x.detail.slice(0, 50)}${x.detail.length > 50 ? "…" : ""}" ?`, () => needEditPin("ลบประเด็น Follow Up", async () => {
    try { await api(`/api/retort/followups/${id}?pin=${encodeURIComponent(S.role === "sup" ? "" : S.pin || "")}`, { method: "DELETE" }); FU.items = FU.items.filter(y => y.id !== id); toast("ลบแล้ว"); }
    catch (e) { toast("ลบไม่สำเร็จ: " + e.message); }
    viewFollowup(true); }));
}
/* นำเข้าจากไฟล์ Excel (.xlsx): เอารายการ + รูปที่อยู่ในไฟล์เข้าระบบ · เลข Noti ซ้ำกับที่มีอยู่แล้ว = ข้าม */
function fuImport() {
  needEditPin("นำเข้า Follow Up จาก Excel", () => {
    modal(`<h2>นำเข้าจาก Excel</h2><p class="sub" style="margin:4px 0 12px">เลือกไฟล์ .xlsx ที่มีคอลัมน์ วันที่ตรวจ · Plant · Type ปัญหา · Due date · รายละเอียดงาน · เลข Noti · ผู้แจ้งเปิด · หัวหน้าแผนก · รหัสช่าง · ผู้ดำเนินการ (EN) · สถานะ · ภาพปัญหา · ภาพหลังแก้ไข · หมายเหตุ — รูปที่ฝังในไฟล์จะถูกดึงเข้าระบบด้วย · รายการที่เลข Noti ซ้ำจะข้าม</p>
      <label class="blk pri" style="display:flex;justify-content:center;gap:8px">${I("download")}เลือกไฟล์ Excel<input type="file" id="fuFile" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden></label>
      <p class="sub" id="fuImpSt" style="min-height:22px;margin:10px 0 0"></p><div class="row" style="margin-top:6px"><button class="blk" id="fuImpX">ปิด</button></div>`, box => {
      box.querySelector("#fuImpX").onclick = () => { closeModal(); if (S.view === "followup") viewFollowup(true); };
      box.querySelector("#fuFile").onchange = async e => { const f = e.target.files[0]; e.target.value = ""; if (!f) return; const st = box.querySelector("#fuImpSt");
        st.innerHTML = `<span class="ai-dots"><i></i><i></i><i></i></span>กำลังอ่านไฟล์และดึงรูป… (อาจใช้เวลาสักครู่)`;
        const fd = new FormData(); fd.append("file", f); fd.append("pin", S.role === "sup" ? "" : S.pin || "");
        try { const r = await fetch("/api/retort/followups/import", { method: "POST", body: fd }); const j = await r.json().catch(() => ({}));
          if (r.status === 401) { closeModal(); showLock(true); return; } if (!r.ok) throw new Error(j.detail || r.statusText);
          st.innerHTML = `<b style="color:var(--ok)">นำเข้าสำเร็จ</b> · เพิ่ม ${j.added} รายการ · ดึงรูป ${j.photos} รูป${j.skipped ? ` · ข้าม (ซ้ำ) ${j.skipped}` : ""}${j.photoFail ? ` · รูปอ่านไม่ได้ ${j.photoFail}` : ""}`;
          FU.loaded = false; await fuLoad(true); }
        catch (x) { st.innerHTML = `<span style="color:var(--bad)">นำเข้าไม่สำเร็จ: ${esc(x.message)}</span>`; } };
    });
  });
}
