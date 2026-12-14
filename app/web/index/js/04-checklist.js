/* ---------- checklist tab ---------- */
async function loadRounds(pre){
  const rounds = pre || await api("/api/rounds");
  syncDatePick();
  $("#roundList").innerHTML = rounds.map(r => `
    <div class="r"><div class="t"><b>รอบ ${thDate(r.round)} ${r.current?'<span class="tag">กำลังเก็บข้อมูล</span>':r.archived?'<span class="tag done">ตัดรอบแล้ว</span>':""}</b>
    <span>ตรวจแล้ว ${r.areas}/${r.total} พื้นที่ · ${r.subs} รายการ</span></div>
    <div class="dl2"><button class="btn sm ${r.current?"amber":"ghost"} dl" data-r="${r.round}" data-live="${r.current?1:0}" data-deck="pc">Process Control</button>
    <button class="btn sm ghost dl" data-r="${r.round}" data-live="${r.current?1:0}" data-deck="gmp">GMP</button>${hasRetort() ? `
    <button class="btn sm ghost dl" data-r="${r.round}" data-live="${r.current?1:0}" data-deck="retort">Retort Analysis</button>` : ""}</div></div>`).join("") || `<div class="empty">ยังไม่มีข้อมูล</div>`;
  if(CFG) $("#olderDate").max = CFG.current_round;
  rgShow();
  const cur = rounds.find(r=>r.current);
  if(cur) $("#slideCurInfo").textContent = `รอบ ${thDate(cur.round)} · ตรวจแล้ว ${cur.areas}/${cur.total} พื้นที่ · ${cur.subs} รายการ — ดึงข้อมูลและรูปล่าสุดมาสร้างเป็น PowerPoint ได้ทันที`;
}
function syncDatePick(){
  if(!CFG) return;
  const inp = $("#roundDate");
  inp.max = CFG.current_round;
  if(!viewRound) viewRound = CFG.current_round;
  inp.value = viewRound;
  $("#dNext").disabled = viewRound >= CFG.current_round;
  $("#dToday").disabled = viewRound === CFG.current_round;
}
function shiftDay(iso, n){ const d = new Date(iso+"T00:00:00"); d.setDate(d.getDate()+n);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; }
function setViewRound(r){
  if(!r) return;
  if(r > CFG.current_round) r = CFG.current_round;
  viewRound = r; syncDatePick(); renderChecklist();
}
$("#roundDate").addEventListener("change", e => setViewRound(e.target.value));
$("#dPrev").onclick = () => setViewRound(shiftDay(viewRound, -1));
$("#dNext").onclick = () => setViewRound(shiftDay(viewRound, 1));
$("#dToday").onclick = () => setViewRound(CFG.current_round);
$("#sortSel").value = sortMode;
$("#sortSel").addEventListener("change", e => { sortMode = e.target.value; store.set("pc_sort", sortMode); renderChecklist(); });

const norm = t => String(t ?? "").toLowerCase().replace(/\s+/g, " ").trim();
function hl(text, q){ // ไฮไลต์คำที่ค้นหา
  const t = esc(text); if(!q) return t;
  const i = norm(text).indexOf(q); if(i < 0) return t;
  const raw = String(text);
  return esc(raw.slice(0,i)) + "<mark>" + esc(raw.slice(i, i+q.length)) + "</mark>" + esc(raw.slice(i+q.length));
}
let ckQuery = "";
$("#ckSearch").addEventListener("input", e => { ckQuery = norm(e.target.value); renderChecklist(); });
function rank(it){ // ใช้เรียงลำดับ
  if(sortMode === "issue") return it.issue ? 0 : it.checked ? 2 : 1;
  if(sortMode === "pending") return it.checked ? (it.issue ? 1 : 2) : it.pilot ? 3 : 0;
  return 0;
}
const CKV = { deck: store.get("pc_ckdeck", "pc"), zone: store.get("pc_ckzone", ""), pick: false };  // pick = กดการ์ดพื้นที่แล้ว (ยังไม่กด = ยังไม่แสดงรายการ)
function ckPickDraw(data){
  const decks = DECK_LIST.filter(g => g.key !== "retort").map(g => ({...g, zones: data.zones.filter(z => deckOf(z) === g.key)})).filter(g => g.zones.length);
  if(!decks.some(g => g.key === CKV.deck)) CKV.deck = (decks[0] || {}).key || "pc";
  const Z = (decks.find(g => g.key === CKV.deck) || {zones: []}).zones.slice().sort((a, b) => plantRank(a) - plantRank(b));
  if(CKV.zone && !Z.some(z => z.id === CKV.zone)) CKV.zone = "";
  const st = zs => { const d = zs.reduce((a, z) => a + z.done, 0), t = zs.reduce((a, z) => a + z.total, 0), ng = zs.reduce((a, z) => a + z.items.filter(it => it.issue).length, 0); return {d, t, ng, p: t ? Math.round(d / t * 100) : 0}; };
  const bar = p => `<span class="ckp-bar"><i style="width:${p}%"></i></span>`;
  $("#ckPick").innerHTML = `<div class="ckp-decks">${decks.map(g => { const k = st(g.zones);
      return `<button type="button" class="ckp-deck ${g.key === CKV.deck ? "on" : ""}" data-ckdeck="${g.key}"><b>${esc(g.name)}</b><span>${g.zones.length} พื้นที่ · ตรวจแล้ว ${k.d}/${k.t}${k.ng ? ` · <em>พบปัญหา ${k.ng}</em>` : ""}</span>${bar(k.p)}</button>`; }).join("")}</div>
    <div class="ckp-zones">${[{id: "", name: "ทั้งหมด", owner: "ทุกพื้นที่ใน" + ((decks.find(g => g.key === CKV.deck) || {}).name || ""), _all: Z}, ...Z].map(z => { const k = st(z._all || [z]), left = k.t - k.d;
      return `<button type="button" class="ckp-z ${CKV.pick && CKV.zone === z.id ? "on" : ""} ${z._all ? "all" : ""}" data-ckzone="${esc(z.id)}"><b>${esc(z.name)}</b><small>${esc(z.owner || "")}</small>
        <div class="ckp-n"><span class="pc">${k.p}%</span><span>${k.d}/${k.t}</span></div>${bar(k.p)}
        <div class="ckp-t">${k.ng ? `<em class="ng">พบปัญหา ${k.ng}</em>` : ""}${left ? `<em class="w">ยังไม่ตรวจ ${left}</em>` : `<em class="ok">ครบ ✓</em>`}</div></button>`; }).join("")}</div>`;
}
$("#ckPick").addEventListener("click", e => {
  const d = e.target.closest("[data-ckdeck]"); if(d){ CKV.deck = d.dataset.ckdeck; CKV.zone = ""; CKV.pick = false; store.set("pc_ckdeck", CKV.deck); store.set("pc_ckzone", ""); renderChecklist(); return; }
  const z = e.target.closest("[data-ckzone]"); if(z){ CKV.zone = z.dataset.ckzone; CKV.pick = true; store.set("pc_ckzone", CKV.zone); renderChecklist().then(() => { const t = $(".ck-date"); if(t) t.scrollIntoView({behavior: "smooth", block: "start"}); }); }
});
async function renderChecklist(){
  if($("#tab-check").classList.contains("on")) loadHeatmap();
  syncDatePick();
  const data = viewRound===CFG.current_round ? STATUS : await api("/api/status?round="+viewRound);
  const keep = (it, z) => {
    if(ckQuery && !norm(`${it.no} ${it.name} ${it.last_inspector||""} ${zLabel(z)} ${z.owner} ${it.proc||""} ${custText(it)}`).includes(ckQuery)) return false;
    if(filter === "issue") return it.issue;
    if(it.extra) return it.count > 0 && filter !== "pending";
    if(filter === "pending" && it.pilot && !it.checked) return false;  // ★ ทดลอง: ไม่ถือว่าขาดตรวจ
    return filter==="all" || (filter==="done") === it.checked;
  };
  let zones = data.zones.map(z => {
    const items = z.items.map((it, i) => ({it, i})).filter(x => keep(x.it, z))
      .sort((a, b) => (rank(a.it) - rank(b.it)) || (a.it.extra - b.it.extra) || (a.i - b.i)).map(x => x.it);
    return {z, items, nIssue: z.items.filter(it => it.issue).length};
  }).filter(x => x.items.length);
  if(sortMode === "issue") zones.sort((a, b) => b.nIssue - a.nIssue);
  if(sortMode !== "issue") zones.sort((a, b) => plantRank(a.z) - plantRank(b.z));  // PF1 ก่อน PF2
  zones.sort((a, b) => deckIdx(a.z) - deckIdx(b.z));  // Process Control → GMP → Retort Analysis
  lastCk = data;
  // เลือกดูทีละหมวด (Process Control / GMP) และทีละพื้นที่จากการ์ดด้านบน · ค้นหา = ค้นทั้งหมวด
  ckPickDraw(data);
  zones = zones.filter(x => deckOf(x.z) === CKV.deck && (ckQuery || !CKV.zone || x.z.id === CKV.zone));
  const hold = !CKV.pick && !ckQuery;  // ยังไม่กดการ์ด → ยังไม่แสดงรายการ (กดการ์ดก่อนแล้วค่อยโชว์)
  const multiDeck = new Set(zones.map(x => deckOf(x.z))).size > 1;
  const html = zones.map(({z, items, nIssue}, k) => `${multiDeck && (k===0 || deckOf(zones[k-1].z) !== deckOf(z)) ? `<div class="grp-h">${deckName(deckOf(z))}</div>` : ""}<div class="zcard"><div class="zhead"><div class="t"><b>${esc(z.name)}</b><span>${esc(z.owner)}${nIssue?` · <b style="color:var(--red)">พบปัญหา ${nIssue}</b>`:""}</span></div><div class="num">${z.done}/${z.total}</div></div>
      <div class="zbar"><i style="width:${z.total? z.done/z.total*100 : 0}%"></i></div>
      ${items.map(it => `<div class="crow ${it.checked || it.pilot?"":"pending"}" data-a="${it.id}"><span class="mark ${it.issue?"ng":it.checked?"ok":""}">${it.issue?"!":it.checked?"✓":""}</span>
        <span class="t">${it.extra?`<b style="color:var(--amber)">＋</b> หัวข้อเพิ่มเติม (${it.count} เรื่อง)`:`<span class="no">${it.no}</span> ${hl(it.name, ckQuery)}${procTag(it)}`}</span>
        <span class="w">${it.checked?`${hl(it.last_inspector, ckQuery)}<br>${hm(it.last_time)} น.`:it.pilot?"ไม่บังคับ":"ยังไม่ตรวจ"}</span>${it.checked && it.fu_sid && !it.extra ? fuBtn(it.fu_sid) : ""}${it.extra ? "" : ccShBtn({k: "item", area: it.id, round: viewRound})}</div>`).join("")}</div>`).join("");
  const empty = ckQuery ? `ไม่พบหัวข้อที่ตรงกับ "${esc($("#ckSearch").value)}"` : filter==="issue" ? "ไม่มีรายการที่พบปัญหาในรอบนี้ ✓" : filter==="pending" ? "ตรวจครบทุกพื้นที่แล้ว ✓" : "ยังไม่มีพื้นที่ที่ตรวจ";
  $("#checkList").innerHTML = hold ? "" : `<div class="roundlbl">รอบ ${thDate(viewRound)}${viewRound===CFG.current_round?" (ปัจจุบัน)":""} · ${data.done}/${data.total} ตรวจแล้ว${data.issues?` · พบปัญหา ${data.issues}`:""}</div>` + (html || `<div class="empty">${empty}</div>`);
}
$("#filterSeg").addEventListener("click", e => { const b=e.target.closest("button"); if(!b) return; filter=b.dataset.f; [...$("#filterSeg").children].forEach(x=>x.classList.toggle("on",x===b)); renderChecklist(); });
$("#checkList").addEventListener("click", e => { const f = e.target.closest(".fubtn"); if(f){ e.stopPropagation(); fuQuick(f); return; } const r=e.target.closest(".crow"); if(r) openSheet(r.dataset.a, viewRound); });

