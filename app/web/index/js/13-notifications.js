/* ---------- การแจ้งเตือน (กระดิ่งมุมขวาบน) ---------- */
const NT = { items: [], tab: store.get("pc_nttab", "mine"), seen: +store.get("pc_ntseen", "0") || 0, popped: +store.get("pc_ntpop", "0") || 0, lastSeen: 0 };
const NT_IC = { comment: CM_IC, question: CM_IC, reply: CM_IC,
  followup: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/></svg>`,
  remind: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M5 3 2 6M22 6l-3-3"/></svg>` };
const ntVerb = e => e.type === "remind" ? "แจ้งเตือน" : e.type === "followup" ? "เรื่องที่ต้องติดตาม" : e.type === "question" ? "ถามคำถาม" : e.type === "reply" ? "ตอบกลับ" : "แสดงความคิดเห็น";
const ntAgo = ms => { const m = Math.round((Date.now() - ms) / 6e4); return m < 1 ? "เมื่อสักครู่" : m < 60 ? `${m} นาทีที่แล้ว` : m < 1440 ? `${Math.round(m / 60)} ชม.ที่แล้ว` : cmAt(ms); };
const ntMineMode = () => !!getMyName();
async function loadNotif(){
  try{ const r = await api(`/api/notifications?name=${encodeURIComponent(getMyName())}`); NT.items = (r.items || []).filter(e => e.type !== "followup"); }catch{ return; }
  ntBadge(); if($("#ntBg").classList.contains("on")) ntRender(); ntPop(); ntDeepLink();
}
// มาจากกระดิ่งในหน้าอื่น (เช่น หน้า Retort): /#nt=<id> → เปิดเรื่องนั้นให้เลย
function ntDeepLink(){
  const m = /^#nt=(.+)$/.exec(location.hash); if(!m || !NT.items.length) return;
  let id = m[1]; try{ id = decodeURIComponent(id); }catch{}
  history.replaceState(null, "", location.pathname + location.search);
  const ev = NT.items.find(x => x.id === id); if(!ev){ toast("ไม่พบการแจ้งเตือนนี้ (อาจเก่าเกินไป)", true); return; }
  const go = (n = 0) => CFG ? ntGo(ev) : n < 50 && setTimeout(() => go(n + 1), 200); go();
}
function ntBadge(){
  const pool = ntMineMode() ? NT.items.filter(e => e.mine) : NT.items, n = pool.filter(e => e.at > NT.seen).length, b = $("#bellN");
  const was = +(b.textContent || 0);
  b.hidden = !n; b.textContent = n > 99 ? "99+" : n;
  $("#bellBtn").title = n ? `มีการแจ้งเตือนใหม่ ${n} รายการ` : "การแจ้งเตือน";
  if(n > was){ const bt = $("#bellBtn"); bt.classList.remove("ring"); void bt.offsetWidth; bt.classList.add("ring"); }
}
function ntRender(){
  const tab = ntMineMode() ? NT.tab : "all";
  $("#ntTabs").querySelectorAll("button").forEach(b => { b.classList.toggle("on", b.dataset.nt === tab); b.disabled = !ntMineMode() && b.dataset.nt === "mine"; });
  const L = tab === "mine" ? NT.items.filter(e => e.mine) : NT.items;
  $("#ntList").innerHTML = L.length ? L.slice(0, 80).map(e => `<button type="button" class="nti t-${e.type} ${e.at > NT.lastSeen ? "new" : ""}" data-nti="${esc(e.id)}">
      <span class="ic2">${NT_IC[e.type] || CM_IC}</span><span class="b">${e.reason ? `<span class="r ${e.ng ? "ng" : ""}">${e.ng ? "⚠ " : ""}${esc(e.reason)}</span>` : ""}
      <span class="tt">${esc(e.title)}</span><span class="x2"><b>${nmd(e.by)}</b> ${e.type === "followup" ? "" : ntVerb(e) + ": "}${esc(e.text)}</span>
      <small>${esc(e.zone || "")}${e.zone ? " · " : ""}${ntAgo(e.at)}</small></span></button>`).join("")
    : `<div class="empty" style="padding:28px 16px">${tab === "mine" ? "ยังไม่มีการแจ้งเตือนที่เกี่ยวกับคุณ<br><small>เช่น มีคนคอมเม้นผลตรวจของคุณ หรือตอบคำถามของคุณ</small>" : "ยังไม่มีความเคลื่อนไหว"}</div>`;
  const perm = "Notification" in window ? Notification.permission : "na";
  $("#ntFoot").innerHTML = `${ntMineMode() ? `แจ้งเตือนของ <b>${esc(getMyName())}</b>` : `ตั้งชื่อผู้ใช้ก่อน จึงจะมีแท็บ ของฉัน`}${perm === "default" ? `<button type="button" id="ntPerm">เปิดแจ้งเตือนบนเครื่อง</button>` : perm === "granted" ? " · แจ้งเตือนบนเครื่อง: เปิด" : ""}`;
}
function ntOpen(){
  NT.lastSeen = NT.seen; $("#ntBg").classList.add("on"); ntRender();
  NT.seen = Date.now(); store.set("pc_ntseen", String(NT.seen)); ntBadge(); loadNotif();
}
function ntClose(){ $("#ntBg").classList.remove("on"); }
// แจ้งเตือนบนเครื่อง (ทำงานขณะเปิดแอปไว้ · ใช้ได้เมื่ออนุญาตแล้ว)
function ntPop(){
  if(!("Notification" in window) || Notification.permission !== "granted") return;
  const fresh = NT.items.filter(e => e.mine && e.at > Math.max(NT.popped, NT.seen));
  if(!NT.popped){ NT.popped = Date.now(); store.set("pc_ntpop", String(NT.popped)); return; }  // ครั้งแรก: ไม่เด้งของเก่า
  fresh.slice(0, 3).reverse().forEach(e => { try{ const n = new Notification(e.reason || "การแจ้งเตือนใหม่", {body: `${e.title}\n${e.by}: ${e.text}`, tag: e.id, icon: "/icon-192.png"});
    n.onclick = () => { focus(); ntGo(e); n.close(); }; }catch{} });
  if(fresh.length){ NT.popped = fresh[0].at; store.set("pc_ntpop", String(NT.popped)); }
}
async function ntGo(e){
  ntClose();
  if(e.type === "remind"){  // พื้นที่ที่ยังไม่ส่ง → เปิดพื้นที่นั้นในแท็บ กรอกฟอร์ม
    const fb = document.querySelector('nav.tabs [data-tab="form"]');
    if(fb.hidden){ toast("พื้นที่นี้ยังไม่ส่งผลตรวจ (QC เป็นผู้ส่ง)"); return; }
    fb.click(); formRound = CFG.current_round;
    const z = CFG.zones.find(x => x.id === e.zid); if(!z){ toast("ไม่พบพื้นที่นี้", true); return; }
    curGroup = deckOf(z); curSub = z.sub || null; curZone = z.id; curList = "gen"; store.set("pc_zone", z.id);
    const sz = ((STATUS || {}).zones || []).find(x => x.id === z.id), rest = sz && noChem(sz);
    if(sz && (!rest || rest.done >= rest.total) && sz.done < sz.total){  // เหลือเฉพาะหัวข้อห้องเคมี → เปิดการ์ดห้องเคมี
      const ids = new Set(sz.items.filter(it => isChemItem(it) && !it.checked).map(it => it.id)), c = chemZones(deckOf(z), STATUS).find(x => x.items.some(it => ids.has(it.id)));
      if(c){ curSub = CHEM_SUB; curZone = c.id; } }
    renderForm(); scrollTo({top: 0}); return; }
  if(e.type === "followup"){ document.querySelector('nav.tabs [data-tab="follow"]')?.click(); if(!FU.loaded) await loadFollowups(); const x = FU.items.find(y => y.id === e.fid); if(x) fuOpen(x); else toast("ไม่พบเรื่องนี้ (อาจถูกลบไปแล้ว)", true); return; }
  if(!findItem(e.area_id)){ toast("ไม่พบหัวข้อนี้ (อาจถูกลบไปแล้ว)", true); return; }
  await openSheet(e.area_id, e.round || CFG.current_round);
  if(e.sid) IG.open.add(e.sid);
  setTimeout(() => { drawIg(); const el = document.querySelector(`[data-cid="${e.id}"]`) || (e.sid && document.querySelector(`.igc[data-igsid="${e.sid}"]`));
    if(el){ el.scrollIntoView({behavior: "smooth", block: "center"}); el.classList.add("flash"); setTimeout(() => el.classList.remove("flash"), 2000); } }, 600);
}
$("#bellBtn").onclick = () => $("#ntBg").classList.contains("on") ? ntClose() : ntOpen();
$("#ntX").onclick = ntClose;
$("#ntBg").addEventListener("click", e => { if(e.target.id === "ntBg") ntClose(); });
$("#ntTabs").addEventListener("click", e => { const b = e.target.closest("[data-nt]"); if(!b || b.disabled) return; NT.tab = b.dataset.nt; store.set("pc_nttab", NT.tab); ntRender(); });
$("#ntList").addEventListener("click", e => { const b = e.target.closest("[data-nti]"); if(!b) return; const ev = NT.items.find(x => x.id === b.dataset.nti); if(ev) ntGo(ev); });
$("#ntFoot").addEventListener("click", async e => { if(e.target.id === "ntPerm"){ const r = await Notification.requestPermission(); if(r === "granted"){ NT.popped = Date.now(); store.set("pc_ntpop", String(NT.popped)); toast("เปิดแจ้งเตือนบนเครื่องแล้ว (ขณะเปิดแอปไว้)"); } ntRender(); } });
document.addEventListener("keydown", e => { if(e.key === "Escape" && $("#ntBg").classList.contains("on")) ntClose(); });
setInterval(() => { if(!document.hidden) loadNotif(); }, 45000);

