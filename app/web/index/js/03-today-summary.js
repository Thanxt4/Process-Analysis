/* ---------- สรุปวันนี้: ส่งแล้วกี่รายการ และรายการไหนยังไม่ส่ง (แยก Process Control / GMP) ---------- */
let TSUM_TEXT = "";
function renderTodaySum(groups, rd){
  const box = $("#todaySum"); if(!groups.length){ box.innerHTML = ""; return; }
  const isToday = rd === CFG.current_round, label = isToday ? "วันนี้" : `รอบ ${thDate(rd)}`;
  const rows = groups.map(g => {
    const zs = g.zones.map(z => ({z, pend: z.items.filter(it => !it.extra && !it.pilot && !it.checked)})).filter(x => x.pend.length);
    const d = g.zones.reduce((a, z) => a + z.done, 0), t = g.zones.reduce((a, z) => a + z.total, 0);
    return {g, zs, d, t, n: t - d};
  });
  const nAll = rows.reduce((a, r) => a + r.n, 0), now = new Date(), p2 = n => String(n).padStart(2, "0");
  const open = store.get("pc_sumopen", "0") === "1";
  box.innerHTML = `<details class="tsum" id="tsDet" ${open ? "open" : ""}><summary>
      <div class="ts-h"><b>สรุป${label} · ${nAll ? `ยังไม่ส่ง ${nAll} รายการ` : "ส่งครบแล้ว ✓"}</b><small>${isToday ? `ตัดรอบ ${esc(CFG.cutoff)} น.` : esc(thDate(rd))}</small></div>
      ${rows.map(r => `<div class="ts-row"><span class="nm">${esc(r.g.name)}<small>ส่งแล้ว ${r.d}/${r.t}</small></span><span class="ct ${r.n ? "" : "ok"}">${r.n ? `ยังไม่ส่ง ${r.n}` : "ครบ ✓"}</span>
        <span class="tb"><i style="width:${r.t ? r.d / r.t * 100 : 0}%"></i></span></div>`).join("")}
      ${nAll ? `<div class="ts-more"><span>${open ? "ซ่อนรายการ" : "ดูรายการที่ยังไม่ส่ง"}</span><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><path d="m6 9 6 6 6-6"/></svg></div>` : ""}
    </summary>
    ${nAll ? `<div class="ts-body">${rows.filter(r => r.n).map(r => `${rows.length > 1 ? `<div class="ts-g">${esc(r.g.name)} · ยังไม่ส่ง ${r.n}</div>` : ""}
      ${r.zs.map(({z, pend}) => `<div class="pz"><b>${esc(z.name)}</b><span>${esc(z.owner || "")}${z.owner ? " · " : ""}เหลือ ${pend.length}/${z.total}</span></div>
        <div class="pits">${pend.map(it => `<button class="pit" data-a="${esc(it.id)}" title="แตะเพื่อกรอกผลการตรวจ"><em>${esc(it.no)}</em>${esc(it.name)}</button>`).join("")}</div>`).join("")}`).join("")}
      <div class="ts-act"><button class="btn ghost" id="tsCopy">คัดลอกข้อความส่งทีม</button>${navigator.share ? `<button class="btn ghost" id="tsShare">แชร์ (LINE)</button>` : ""}</div></div>` : ""}
  </details>`;
  TSUM_TEXT = [`สรุปการตรวจ ${label}${isToday ? ` (ณ ${p2(now.getHours())}:${p2(now.getMinutes())} น. · ตัดรอบ ${CFG.cutoff} น.)` : ""}`, "",
    ...rows.flatMap(r => [`${r.g.name} ส่งแล้ว ${r.d}/${r.t}${r.n ? ` · ยังไม่ส่ง ${r.n} รายการ` : " · ครบแล้ว"}`,
      ...r.zs.flatMap(({z, pend}) => [`▸ ${z.name}${z.owner ? ` (${z.owner})` : ""}`, ...pend.map(it => `   - ${it.no} ${it.name}`)]), ""])].join("\n").trim();
  $("#tsDet").ontoggle = e => { store.set("pc_sumopen", e.target.open ? "1" : "0"); const m = box.querySelector(".ts-more span"); if(m) m.textContent = e.target.open ? "ซ่อนรายการ" : "ดูรายการที่ยังไม่ส่ง"; };
}
async function copyText(t){
  try{ await navigator.clipboard.writeText(t); return true; }catch{}
  const ta = document.createElement("textarea"); ta.value = t; ta.style.cssText = "position:fixed;opacity:0;top:0"; document.body.appendChild(ta); ta.select();
  let ok = false; try{ ok = document.execCommand("copy"); }catch{} ta.remove(); return ok;
}
$("#todaySum").addEventListener("click", async e => {
  const it = e.target.closest(".pit"); if(it){ openSheet(it.dataset.a, viewRound || CFG.current_round); return; }
  if(e.target.closest("#tsCopy")) toast(await copyText(TSUM_TEXT) ? "คัดลอกแล้ว วางในกลุ่ม LINE ได้เลย ✓" : "คัดลอกไม่ได้ในเบราว์เซอร์นี้", false);
  else if(e.target.closest("#tsShare")) navigator.share({text: TSUM_TEXT}).catch(() => {});
});
function renderForm(){
  renderRoundPicker();
  const last = store.get("pc_zone","");
  // รอบปัจจุบัน: แสดงเฉพาะพื้นที่ที่ใช้งานอยู่ (พื้นที่ที่ถูกลบ/ซ่อนแล้วไม่ต้องโชว์ในหน้ากรอก)
  const live = new Set(CFG.zones.map(z => z.id)), cur = (formRound || CFG.current_round) === CFG.current_round;
  const allZ = FS().zones.filter(z => !cur || live.has(z.id));
  const GROUPS = DECK_LIST.filter(g => g.key !== "retort").map(g => ({...g, zones: allZ.filter(z => deckOf(z) === g.key)})).filter(g => g.zones.length);
  if(curGroup && !GROUPS.some(g => g.key === curGroup)) curGroup = null;
  if(!curGroup) curSub = null;
  const sum = zs => [zs.reduce((a,z)=>a+z.done,0), zs.reduce((a,z)=>a+z.total,0)];
  const G = GROUPS.find(g => g.key === curGroup);
  const CZ = G ? chemZones(G.key) : [];  // การ์ดห้องเคมี (ด้านหน้าสุดในหมวด) → PF1 / PF2
  const GZ = G ? G.zones.map(noChem).filter(Boolean) : [];  // หัวข้อห้องเคมีอยู่ในการ์ดห้องเคมีที่เดียว
  if(G && curSub && curSub !== CHEM_SUB && !GZ.some(z => z.sub === curSub)) curSub = null;
  if(curSub === CHEM_SUB && !CZ.length) curSub = null;
  const subZones = G && curSub ? (curSub === CHEM_SUB ? CZ : GZ.filter(z => z.sub === curSub)) : null;
  $("#groupBar").hidden = !G; $("#stepTitle").hidden = !!G;
  if(G){ const [d, t] = sum(subZones || G.zones); $("#groupName").textContent = G.name + (curSub ? " · " + curSub : ""); $("#groupCount").textContent = `${d}/${t}`; }
  const lastZ = allZ.find(z => z.id === last);
  // การ์ดแบบ "Upgrade card": วงกลม 3D โผล่ในรอยนูนด้านบน · แผงด้านในสีเทาอ่อน · ปุ่มส้มด้านล่าง
  const FC = ["o", "b", "c", "v"];  // ส้ม · ฟ้า · ฟ้าอมเขียว · ม่วง
  const fcard = (tag, attrs, cls, color, title, chip, badge, d, t, full, sub) => `<${tag} class="zbtn fc fc-${color} ${cls}" ${attrs}>
      <span class="fc-panel"><b class="fc-t">${title}${chip ? `<span class="gtag">${chip}</span>` : ""}</b>${sub ? `<span class="fc-sub">${sub}</span>` : ""}
        <span class="badge">${badge}</span>
        <span class="zrow"><span class="bar"><i style="width:${t?d/t*100:0}%"></i></span><em>${d}/${t}</em></span>
        <span class="fc-go">${full ? "Done ✓" : "Open"}</span></span></${tag}>`;
  const zoneCard = (z, i) => {
    const left = z.total - z.done, full = left === 0;
    return fcard("button", `data-z="${z.id}"`, full?"full":"", FC[(i||0) % FC.length], esc(z.name), "",
      `${z.total===1?(full?`ส่งแล้ว ${z.items[0].count} ครั้ง ✓`:"แตะเพื่อกรอกฟอร์ม"):full?"ตรวจครบแล้ว ✓":`เหลือ ${left} รายการ`}${z.id===last?" · ล่าสุด":""}`, z.done, z.total, full, esc(z.owner || ""));
  };
  const groupCard = g => {
    const [d, t] = sum(g.zones), full = t && d >= t, isLast = lastZ && deckOf(lastZ) === g.key;
    return fcard("button", `data-g="${g.key}"`, "grp " + (full?"full":""), g.key === "gmp" ? "b" : "o", g.name, `${g.zones.length} พื้นที่`,
      `${full?"ตรวจครบแล้ว ✓":`เหลือ ${t-d} รายการ`}${isLast?" · ล่าสุด":""}`, d, t, full);
  };
  $("#zoneGrid").classList.toggle("groups", !G);
  // การ์ดกลุ่มย่อย (เช่น WH → WH1, WH5, ...): รวมเป็นการ์ดเดียว กดแล้วเห็นจุดย่อยข้างใน
  const subCard = (name, zs, ci) => {
    const [d, t] = sum(zs), full = t && d >= t, isLast = lastZ && lastZ.sub === name;
    return fcard("button", `data-s="${esc(name)}"`, "grp sub " + (full?"full":""), FC[(ci||0) % FC.length], esc(name), `${zs.length} จุด`,
      `${full?"ตรวจครบแล้ว ✓":`เหลือ ${t-d} รายการ`}${isLast?" · ล่าสุด":""}`, d, t, full);
  };
  let cards;
  if(!G) cards = (GROUPS.length ? GROUPS.map(groupCard).join("") : `<div class="fac-empty"><b>ยังไม่มีหัวข้อ Checklist ของ ${esc(CFG.factory || "โรงงานนี้")}</b><span>ผู้ดูแลเพิ่มพื้นที่และหัวข้อได้ที่ปุ่ม <b>แก้ไขหัวข้อ</b> (ใช้รหัสแก้ไข)</span></div>`) + retortCard();
  if(!G && ME && ME.dept === "QC") cards += otCard();  // แบบฟอร์ม OT รายวัน: เฉพาะบัญชีแผนก QC
  else if(subZones) cards = subZones.map((z, i) => zoneCard(z, i)).join("");
  else { const seen = new Set();
    const L = GZ.map((z, i) => { if(!z.sub) return zoneCard(z, i); if(seen.has(z.sub)) return ""; seen.add(z.sub);
      return subCard(z.sub, GZ.filter(x => x.sub === z.sub), i); }).filter(Boolean);
    if(CZ.length) L.splice(Math.min(3, L.length), 0, subCard(CHEM_SUB, CZ, 3));  // การ์ดห้องเคมี = ลำดับที่ 4
    cards = L.join(""); }
  $("#zoneGrid").innerHTML = cards;
  renderSearch();
  $("#zonePick").hidden = !!curZone;
  $("#zoneItems").hidden = !curZone;
  inSubList = false;
  if(!curZone) return;
  const z0 = FS().zones.find(z=>z.id===curZone), z = z0 ? noChem(z0) : DECK_LIST.flatMap(g => chemZones(g.key)).find(z=>z.id===curZone);
  if(!z){ curZone = null; return renderForm(); }
  // พื้นที่ที่มี Check List ลูกค้า (สำเนาหัวข้อ MARS, Smucker, Weruva ที่ลิงก์กับหัวข้อทั่วไป) → เลือกเมนูก่อน
  const czItems = z.citems || [], hasCust = czItems.length > 0;
  if(!hasCust) curList = null;
  const view = hasCust ? curList : "gen";
  inSubList = hasCust && !!view;
  const cnt = L => { const c = L.filter(it => !it.extra && !it.pilot); return [c.filter(it => it.checked).length, c.length]; };
  $("#zoneName").textContent = zLabel(z) + (view === "cust" ? " · Check List ลูกค้า" : hasCust && view === "gen" ? " · Check List ทั่วไป" : "");
  $("#zoneOwner").textContent = (z.chem ? "รวมหัวข้อจาก: " : "ผู้รับผิดชอบ: ") + z.owner;
  if(!view){
    const [gd, gt] = [z.done, z.total], [cd, ct] = cnt(czItems), cs = CUST_MENU.filter(c => czItems.some(it => custList(it.cust).includes(c)));
    $("#zoneCount").textContent = `${z.done}/${z.total}`;
    const card = (k, cls, title, sub, d, t, n) => `<button type="button" class="lpick ${cls} ${t && d >= t ? "full" : ""}" data-list="${k}">
      <span class="lp-ic">${k === "cust" ? ic("users", 22) : ic("list", 22)}</span>
      <span class="lp-t"><b>${title}</b><small>${sub}</small>
        <span class="lp-bar"><i style="width:${t ? d / t * 100 : 0}%"></i></span>
        <em>${n} หัวข้อ · ตรวจแล้ว ${d}/${t}${t && d >= t ? " ✓" : t ? ` · เหลือ ${t - d}` : ""}</em></span>
      <span class="lp-go">›</span></button>`;
    $("#itemList").innerHTML = `<div class="lpicks">${card("gen", "gen", "Check List ทั่วไป", "ทุกหัวข้อของพื้นที่นี้", gd, gt, z.items.filter(it => !it.extra).length)}
      ${card("cust", "cust", "Check List ลูกค้า", `${cs.map(c => `<span class="ctag c-${c.toLowerCase()}">${esc(c)}</span>`).join(" ")}`, cd, ct, czItems.length)}</div>
      <p class="lp-note">Check List ลูกค้าเป็นสำเนาหัวข้อที่ลิงก์กับ Check List ทั่วไป · ส่งผลตรวจที่เมนูไหนก็ขึ้นทั้งสองเมนู และนับเป็นเคสเดียว</p>`;
    return;
  }
  let list = z.items;
  if(view === "cust"){
    const cs = CUST_MENU.filter(c => czItems.some(it => custList(it.cust).includes(c)));
    if(curCust && !cs.includes(curCust)) curCust = "";
    list = czItems.filter(it => !curCust || custList(it.cust).includes(curCust)).concat(z.items.filter(it => it.extra));  // ปุ่ม "ส่งเรื่องอื่น" ยังอยู่ท้ายรายการ
    const [d, t] = cnt(list); $("#zoneCount").textContent = `${d}/${t}`;
    const chip = (v, l, n) => `<button type="button" data-lcust="${v}" class="${curCust === v ? "on" : ""}">${l} <b>${n}</b></button>`;
    $("#itemList").innerHTML = `<div class="seg sm lcust">${chip("", "ทุกลูกค้า", czItems.length)}${cs.map(c => chip(c, esc(c), czItems.filter(it => custList(it.cust).includes(c)).length)).join("")}</div>`;
  } else { $("#zoneCount").textContent = `${z.done}/${z.total}`; $("#itemList").innerHTML = ""; }
  $("#itemList").insertAdjacentHTML("beforeend", list.map(it => {
    if(it.extra) return `<button class="item extra" data-a="${it.id}"><span class="mark plus">＋</span>
      <span class="t"><b>${esc(it.name)}</b><span>ส่งเรื่องอื่นที่พบในพื้นที่นี้ · ไม่นับรวมใน checklist</span></span>
      <span class="pill ${it.count?"ok":"opt"}">${it.count?`ส่งแล้ว ${it.count}`:"ไม่บังคับ"}</span></button>`;
    const cls = it.issue ? "ng" : it.checked ? "ok" : "";
    const pill = it.issue ? `<span class="pill ng">พบปัญหา</span>` : it.noact ? `<span class="pill na">${NO_ACT}</span>` : it.pending ? `<span class="pill pend">${PENDING}</span>` : it.checked ? `<span class="pill ok">ตรวจแล้ว${it.count>1?" ×"+it.count:""}</span>` : it.pilot ? `<span class="pill opt">ไม่บังคับ</span>` : `<span class="pill">ยังไม่ตรวจ</span>`;
    const hasG = !!String((CFG.zones.flatMap(z => z.items).find(x => x.id === it.id) || {}).guide || "").trim();
    const sub = (it.checked ? `${esc(it.last_inspector)} · ${hm(it.last_time)} น.${it.images?` · รูป ${it.images}`:""}` : "แตะเพื่อกรอกผลการตรวจ") + (hasG ? ` <span class="gmark">${ic("book", 13)} มีวิธีตรวจ</span>` : "");
    return `<button class="item" data-a="${it.id}"><span class="mark ${cls}">${it.issue?"!":it.checked?"✓":""}</span>
      <span class="t"><b><span class="no">${it.no}</span>${esc(it.name)}${procTag(it)}${it.cid ? custTag(it) : ""}</b><span>${it._src ? `<em class="chsrc">${esc(it._src)}</em> · ` : ""}${it.cid && it.src_name && it.src_name !== it.name ? `<em class="chsrc">${ic("link", 12)} ${esc(it.src_name)}</em> · ` : ""}${sub}</span></span>${pill}</button>`;
  }).join(""));
}
/* การ์ด Retort Analysis: หน้าบันทึกปัญหา Retort + วิเคราะห์ (หน้าแยก /retort.html) */
let RT_SUM = null;
function retortCard(){  // ป้ายตัวเลขแสดงเมื่อมีข้อมูล (ใส่รหัส Retort ในเครื่องนี้แล้ว) · ไม่มีข้อมูล = ไม่มีป้าย (มีปุ่ม Open อยู่แล้ว)
  const s = RT_SUM;
  return `<a class="zbtn fc fc-c grp rt" href="/retort.html">
      <span class="fc-panel"><b class="fc-t">Retort Analysis<span class="gtag">บันทึกปัญหา</span></b>
        ${s ? `<span class="badge ${s && s.today ? "" : "ok"}">${s.today ? `วันนี้พบปัญหา ${s.today} ครั้ง` : "วันนี้ยังไม่มีปัญหา ✓"}${s ? ` · 7 วัน ${s.week} ครั้ง` : ""}</span>` : ""}
        <span class="fc-go">Open</span></span></a>`;
}
/* การ์ด OT รายวัน (เฉพาะ QC): หน้าแยก /ot.html · ตอนนี้ล็อคด้วยรหัส · เริ่มใช้ ม.ค. 2570 */
function otCard(){
  return `<a class="zbtn fc fc-c grp ot" href="/ot.html">
      <span class="fc-panel"><b class="fc-t">OT รายวัน<span class="gtag">QC</span></b>
        <span class="badge">🔒 เริ่มใช้งาน ม.ค. 2570 · แบ่งงวด 1–15 / 16–สิ้นเดือน</span>
        <span class="fc-go">Open</span></span></a>`;
}
async function loadRetortSum(){
  try{
    const res = await fetch("/api/retort"); if(!res.ok) return;  // ยังไม่ได้ใส่รหัส Retort ในเครื่องนี้ → ไม่แสดงตัวเลข
    const r = await res.json(); const d = new Date(), pad = n => String(n).padStart(2, "0");
    const iso = x => `${x.getFullYear()}-${pad(x.getMonth()+1)}-${pad(x.getDate())}`, today = iso(d); d.setDate(d.getDate() - 6); const w = iso(d);
    RT_SUM = {today: r.items.filter(x => x.date === today).length, week: r.items.filter(x => x.date >= w && x.date <= today).length};
    if(!curGroup && !curZone && $("#zoneGrid").classList.contains("groups")) renderForm();
  }catch{}
}
setTimeout(loadRetortSum, 1500);
$("#zoneGrid").addEventListener("click", e => { const b=e.target.closest(".zbtn"); if(!b || b.tagName === "A") return;
  if(b.dataset.g){ curGroup = b.dataset.g; curSub = null; renderForm(); scrollTo({top:0}); history.pushState({group:curGroup}, ""); return; }
  if(b.dataset.s){ curSub = b.dataset.s; renderForm(); scrollTo({top:0}); history.pushState({group:curGroup, sub:curSub}, ""); return; }
  const z0 = CFG.zones.find(z=>z.id===b.dataset.z), zz = z0 && noChem(z0);
  if(zz && zz.items.length === 1){ store.set("pc_zone", zz.id); openSheet(zz.items[0].id, formRound || CFG.current_round); return; } // พื้นที่ที่มีรายการเดียว (เช่น GMP) เปิดฟอร์มเลย
  curZone=b.dataset.z; curList = null; curCust = ""; store.set("pc_zone",curZone); renderForm(); scrollTo({top:0}); history.pushState({zone:curZone, group:curGroup, sub:curSub}, ""); });
$("#backZones").onclick = () => {
  if(inSubList){  // อยู่ใน Check List ทั่วไป / ลูกค้า → กลับไปหน้าเลือกเมนู
    if(history.state && history.state.list) history.back(); else { curList = null; renderForm(); } return; }
  if(history.state && history.state.zone) history.back(); else { curZone=null; curList = null; renderForm(); } };
$("#backGroup").onclick = () => {
  if(history.state && history.state.group && !history.state.zone) history.back();
  else { if(curSub) curSub = null; else curGroup = null; curZone = null; renderForm(); }
};
window.addEventListener("popstate", () => {
  if($("#sheetBg").classList.contains("on")){ closeSheet(); return; }
  const st = history.state || {};
  curZone = st.zone || null; curGroup = st.group || null; curSub = st.sub || null; curList = st.list || null; renderForm(); scrollTo({top:0});
});
$("#itemList").addEventListener("click", e => {
  const l = e.target.closest("[data-list]"); if(l){ curList = l.dataset.list; curCust = ""; renderForm(); scrollTo({top:0}); history.pushState({zone:curZone, group:curGroup, sub:curSub, list:curList}, ""); return; }
  const c = e.target.closest("[data-lcust]"); if(c){ curCust = c.dataset.lcust; renderForm(); return; }
  const b=e.target.closest(".item"); if(b) openSheet(b.dataset.a, formRound || CFG.current_round); });

