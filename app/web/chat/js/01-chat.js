/* ---------- แชทชุมชน (Community chat): ปุ่มลอยมุมขวาล่าง → หน้าต่างแชท · ใช้ร่วมกันในหน้าหลักและหน้า Retort ----------
   ต้องเข้าสู่ระบบด้วยบัญชี (ไม่มีบัญชี / Admin ปิดแชท = ไม่แสดงปุ่ม) · ห้องรวม + ห้องแผนกของฉัน
   ตอบกลับ · อีโมจิ · แนบรูป · @ชื่อ · ลบข้อความตัวเอง · อัปเดตสดตอนเปิดหน้าต่าง · ปิดหน้าต่างแล้วยังนับข้อความใหม่ให้ */
(() => {
  const LS = "cc_read", d = document;
  const C = { me: null, rooms: [], reacts: [], room: localStorage.getItem("cc_room") || "all", open: false, msgs: {}, more: {}, upd: {}, reply: null, photos: [],
    ref: null, people: [], es: null, poll: 0, busy: false, el: null, sending: false };
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const readMap = () => { try { return JSON.parse(localStorage.getItem(LS)) || {}; } catch { return {}; } };
  const setRead = (room, id) => { const m = readMap(); if (!(room in m) || m[room] < id) { m[room] = id; localStorage.setItem(LS, JSON.stringify(m)); } };
  async function api(url, opt) {
    const r = await fetch(url, Object.assign({ credentials: "same-origin" }, opt || {}));
    let j = {}; try { j = await r.json(); } catch {}
    if (!r.ok) { const e = new Error(j.detail || r.statusText); e.status = r.status; throw e; }
    return j;
  }
  const post = (url, body) => api(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const ICON = {
    chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.6A8 8 0 1 1 21 12z"/><path d="M8.5 11h.01M12 11h.01M15.5 11h.01" stroke-width="3"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>', send: '<path d="M4 12 20 4l-6 16-3-7z"/><path d="m11 13 9-9"/>', img: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
    reply: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 6 6v5"/>', smile: '<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0M9 9.5h.01M15 9.5h.01" stroke-width="2.4"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>', down: '<path d="m6 9 6 6 6-6"/>', users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/>' };
  const ic = (k, cls) => `<svg class="cc-i ${cls || ""}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON[k]}</svg>`;
  const PAL = ["#2563eb", "#f97316", "#059669", "#7c3aed", "#db2777", "#0891b2", "#ca8a04", "#dc2626", "#4f46e5", "#0d9488"];
  const colorOf = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.codePointAt(0)) >>> 0; return PAL[h % PAL.length]; };
  const initials = s => { const w = String(s || "?").replace(/^(คุณ|K\.|นาย|นาง(สาว)?)\s*/i, "").trim().split(/\s+/); return (w[0] || "?").slice(0, 2).toUpperCase(); };
  const hm = ms => new Date(ms).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" });
  const dayKey = ms => new Date(ms).toDateString();
  const dayLbl = ms => { const t = new Date(), y = new Date(Date.now() - 864e5), x = new Date(ms);
    return x.toDateString() === t.toDateString() ? "วันนี้" : x.toDateString() === y.toDateString() ? "เมื่อวาน" : x.toLocaleDateString("th-TH", { weekday: "short", day: "numeric", month: "short", year: "2-digit" }); };
  function fmtText(t) {
    let h = esc(t).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>');
    C.people.forEach(p => { if (!p.name) return; const n = esc(p.name); h = h.split("@" + n).join(`<b class="cc-at ${C.me && p.name === C.me.name ? "me" : ""}">@${n}</b>`); });
    return h.replace(/\n/g, "<br>");
  }
  /* การ์ดอ้างอิง: หัวข้อ Checklist / ผลตรวจ / เรื่องที่ต้องติดตาม */
  const FU_ST = { open: "รอดำเนินการ", doing: "กำลังดำเนินการ", done: "เสร็จแล้ว" };
  const dIso = iso => { const x = new Date(String(iso).slice(0, 10) + "T00:00:00"); return isNaN(x) ? "" : x.toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "2-digit" }); };
  const refTitle = c => c.title || `${c.no ? c.no + ". " : ""}${c.name || ""}`;
  const refKey = c => c.k === "item" ? { k: "item", area: c.area, round: c.round } : c.k === "sub" ? { k: "sub", sid: c.sid, area: c.area, round: c.round } : { k: "fu", id: c.id };
  function refHtml(c, mini) {
    const ng = c.k === "sub" && c.st === "พบปัญหา", kind = c.k === "fu" ? ["fu", "เรื่องที่ต้องติดตาม"] : c.k === "sub" ? (ng ? ["ng", "ปัญหาที่พบ"] : ["sub", "ผลตรวจ"]) : ["item", "หัวข้อ Checklist"];
    const pill = c.k === "fu" ? `<i class="p st-${esc(c.st)}">${FU_ST[c.st] || esc(c.st)}</i>${c.urgent && c.st !== "done" ? `<i class="p u">ด่วน</i>` : ""}`
      : c.k === "sub" ? `<i class="p ${ng ? "ng" : "ok"}">${esc(c.st)}</i>` : c.n ? `<i class="p ${c.ng ? "ng" : "ok"}">${c.ng ? `พบปัญหา ${c.ng}` : "ปกติ"}</i>` : `<i class="p na">ยังไม่ตรวจ</i>`;
    const meta = c.k === "fu" ? [c.zone, c.owner && "ผู้รับผิดชอบ " + c.owner, c.due && "กำหนด " + dIso(c.due)]
      : c.k === "sub" ? [c.zone, dIso(c.round) + (/T\d\d:\d\d/.test(c.at || "") ? " " + String(c.at).slice(11, 16) + " น." : ""), c.by, c.case && "เคส " + c.case]
      : [c.zone + (c.proc ? " · " + c.proc : ""), "รอบ " + dIso(c.round), c.n ? `ตรวจ ${c.n} ครั้ง${c.by ? " · ล่าสุด " + c.by : ""}` : ""];
    const note = c.k === "sub" && c.topic ? c.topic + (c.note ? " — " + c.note : "") : c.note;
    return `<${mini ? "div" : "button type=\"button\""} class="cc-ref k-${kind[0]}" ${mini ? "" : `data-ref="${esc(JSON.stringify(refKey(c)))}"`}>
      ${c.thumb ? `<img src="${esc(c.thumb)}" alt="" loading="lazy">` : `<span class="ri">${c.k === "fu" ? "📌" : ng ? "⚠️" : "📋"}</span>`}
      <span class="rb"><small>${kind[1]}${pill}</small><b>${esc(refTitle(c))}</b><em>${esc(meta.filter(Boolean).join(" · "))}</em>${note && !mini ? `<q>${esc(note)}</q>` : ""}${mini ? "" : `<u>เปิดดู ›</u>`}</span></${mini ? "div" : "button"}>`;
  }
  const mentionsMe = x => C.me && !x.mine && (x.text || "").includes("@" + C.me.name);

  /* ---------- โครงหน้า ---------- */
  function build() {
    const w = d.createElement("div"); w.id = "ccRoot"; w.hidden = true;
    w.innerHTML = `<button class="cc-fab" id="ccFab" type="button" aria-label="แชทชุมชน" title="แชทชุมชน">${ic("chat")}<b class="cc-badge" id="ccBadge" hidden></b></button>
      <div class="cc-panel" id="ccPanel" role="dialog" aria-label="แชทชุมชน" hidden>
        <div class="cc-head"><div class="cc-ht"><span class="cc-logo">${ic("chat")}</span><div><b>Community</b><small id="ccOnline"><i></i>กำลังโหลด…</small></div>
          <button class="cc-x" id="ccClose" type="button" aria-label="ปิด">${ic("x")}</button></div>
          <div class="cc-rooms" id="ccRooms"></div></div>
        <div class="cc-body" id="ccBody"><div class="cc-list" id="ccList"></div></div>
        <button class="cc-new" id="ccNew" type="button" hidden>ข้อความใหม่ ${ic("down")}</button>
        <div class="cc-ment" id="ccMent" hidden></div>
        <div class="cc-foot">
          <div class="cc-rep" id="ccRep" hidden></div><div class="cc-refpv" id="ccRefPv" hidden></div><div class="cc-phs" id="ccPhs" hidden></div>
          <div class="cc-comp"><label class="cc-att" title="แนบรูป">${ic("img")}<input type="file" id="ccFile" accept="image/*" multiple hidden></label>
            <textarea id="ccIn" rows="1" maxlength="2000" placeholder="พิมพ์ข้อความ… (@ เพื่อแท็กชื่อ)"></textarea>
            <button class="cc-send" id="ccSend" type="button" aria-label="ส่ง" disabled>${ic("send")}</button></div></div></div>
      <div class="cc-lb" id="ccLb" hidden><img alt=""><button type="button" aria-label="ปิด">${ic("x")}</button></div>`;
    d.body.appendChild(w); C.el = w;
    const $ = s => w.querySelector(s);
    $("#ccFab").onclick = () => toggle(!C.open);
    $("#ccClose").onclick = () => toggle(false);
    $("#ccRooms").onclick = e => { const b = e.target.closest("[data-room]"); if (b && b.dataset.room !== C.room) { C.room = b.dataset.room; localStorage.setItem("cc_room", C.room); C.reply = null; drawRooms(); load(); } };
    $("#ccIn").addEventListener("input", () => { autosize(); canSend(); mentionPop(); });
    $("#ccIn").addEventListener("keydown", e => {
      const pop = $("#ccMent"); if (!pop.hidden && ["ArrowDown", "ArrowUp", "Enter", "Tab", "Escape"].includes(e.key)) { e.preventDefault(); mentionKey(e.key); return; }
      if (e.key === "Enter" && !e.shiftKey && !e.isComposing && !matchMedia("(hover:none)").matches) { e.preventDefault(); send(); } });
    $("#ccSend").onclick = send;
    $("#ccFile").onchange = e => { const f = [...e.target.files]; e.target.value = ""; f.forEach(upload); };
    $("#ccBody").addEventListener("scroll", () => { const b = $("#ccBody"); C.stick = nearBottom(); if (b.scrollTop < 40 && C.more[C.room] && !C.busy) older(); if (nearBottom()) { $("#ccNew").hidden = true; markRead(); } });
    $("#ccNew").onclick = () => toBottom(true);
    $("#ccLb").onclick = () => { $("#ccLb").hidden = true; };
    $("#ccList").addEventListener("click", onListClick);
    $("#ccList").addEventListener("load", e => { if (e.target.tagName === "IMG" && C.stick) { const b = $("#ccBody"); b.scrollTop = b.scrollHeight; } }, true);  // รูปโหลดเสร็จทีหลัง: ยังอยู่ล่างสุด
    $("#ccRefPv").onclick = e => { if (e.target.closest("button.rx")) { C.ref = null; drawRef(); canSend(); } };
    $("#ccRep").onclick = e => { if (e.target.closest("button")) { C.reply = null; drawReply(); } };
    $("#ccPhs").onclick = e => { const b = e.target.closest("[data-rm]"); if (b) { C.photos.splice(+b.dataset.rm, 1); drawPhotos(); canSend(); } };
    $("#ccMent").onclick = e => { const b = e.target.closest("[data-n]"); if (b) pickMention(b.dataset.n); };
    d.addEventListener("keydown", e => { if (e.key === "Escape" && C.open) { if (!$("#ccLb").hidden) $("#ccLb").hidden = true; else toggle(false); } });
    d.addEventListener("visibilitychange", () => { if (d.hidden) liveStop(); else { refreshState(); if (C.open) { liveStart(); fetchNew(); } } });
    addEventListener("paste", e => { if (!C.open || d.activeElement !== $("#ccIn")) return; const fs = [...(e.clipboardData?.files || [])].filter(f => f.type.startsWith("image/")); if (fs.length) { e.preventDefault(); fs.forEach(upload); } });
  }
  const q = s => C.el.querySelector(s);
  const nearBottom = () => { const b = q("#ccBody"); return b.scrollHeight - b.scrollTop - b.clientHeight < 80; };
  const toBottom = smooth => { C.stick = true; const b = q("#ccBody"); b.scrollTo({ top: b.scrollHeight, behavior: smooth ? "smooth" : "auto" }); q("#ccNew").hidden = true; markRead(); };
  function autosize() { const t = q("#ccIn"); t.style.height = "auto"; t.style.height = Math.min(140, t.scrollHeight) + "px"; }
  function canSend() { q("#ccSend").disabled = C.sending || (!q("#ccIn").value.trim() && !C.photos.filter(p => p.file).length && !C.ref) || C.photos.some(p => !p.file); }

  /* ---------- ห้อง / จำนวนที่ยังไม่อ่าน ---------- */
  function drawRooms() {
    q("#ccRooms").innerHTML = C.rooms.map(r => `<button type="button" data-room="${esc(r.id)}" class="${r.id === C.room ? "on" : ""}"><span>${esc(r.name)}</span>${r.id !== C.room && r.unread ? `<b class="${r.mention ? "m" : ""}">${r.mention ? "@" : ""}${r.unread > 99 ? "99+" : r.unread}</b>` : ""}<small>${esc(r.sub)}</small></button>`).join("");
  }
  function drawBadge() {
    const n = C.rooms.reduce((a, r) => a + (C.open && r.id === C.room ? 0 : r.unread || 0), 0), m = C.rooms.some(r => r.mention && !(C.open && r.id === C.room));
    const b = q("#ccBadge"); b.hidden = !n; b.textContent = m ? "@" : n > 99 ? "99+" : n; b.classList.toggle("m", m);
    q("#ccFab").classList.toggle("has", !!n);
  }
  async function refreshState() {
    const rm = readMap();
    try {
      const s = await api("/api/chat/state?read=" + encodeURIComponent(Object.entries(rm).map(([k, v]) => `${k}:${v}`).join(",")));
      C.me = s.me; C.rooms = s.rooms; C.reacts = s.reacts || [];
      s.rooms.forEach(r => { if (!(r.id in rm)) setRead(r.id, r.last); });
      if (!C.rooms.some(r => r.id === C.room)) C.room = "all";
      C.el.hidden = false; d.documentElement.classList.add("cc-on"); drawRooms(); drawBadge(); return true;
    } catch (e) { C.el.hidden = true; d.documentElement.classList.remove("cc-on"); if (C.open) toggle(false); return false; }
  }

  /* ---------- ข้อความ ---------- */
  function msgHtml(x, prev) {
    const grp = prev && prev.name === x.name && prev.mine === x.mine && !prev.del && x.at - prev.at < 5 * 60e3 && dayKey(prev.at) === dayKey(x.at);
    const day = !prev || dayKey(prev.at) !== dayKey(x.at) ? `<div class="cc-day"><span>${dayLbl(x.at)}</span></div>` : "";
    const col = colorOf(x.name);
    const re = Object.entries(x.re || {}).filter(([, L]) => L.length).map(([e, L]) => `<button type="button" class="cc-re ${C.me && L.includes(C.me.name) ? "on" : ""}" data-re="${esc(e)}" title="${esc(L.join(", "))}">${e}<span>${L.length}</span></button>`).join("");
    const body = x.del ? `<div class="cc-bub del"><i>${x.delBy === "admin" ? "ข้อความถูกลบโดยผู้ดูแลระบบ" : "ข้อความนี้ถูกลบแล้ว"}</i></div>`
      : `<div class="cc-bub ${mentionsMe(x) ? "ment" : ""}">${x.reply ? `<button type="button" class="cc-q" data-jump="${x.reply.id}"><b>${esc(x.reply.name)}</b><span>${esc(x.reply.text || "ข้อความถูกลบ")}</span></button>` : ""}
          ${x.ref ? refHtml(x.ref) : ""}
          ${(x.photos || []).length ? `<div class="cc-ph n${Math.min(4, x.photos.length)}">${x.photos.map(f => `<img src="/t/${esc(f)}" data-full="/uploads/${esc(f)}" alt="" loading="lazy">`).join("")}</div>` : ""}
          ${x.text ? `<div class="cc-tx">${fmtText(x.text)}</div>` : ""}<span class="cc-tm">${hm(x.at)}</span></div>`;
    return `${day}<div class="cc-m ${x.mine ? "mine" : ""} ${grp && !day ? "grp" : ""}" data-id="${x.id}">
      ${x.mine ? "" : `<span class="cc-av" style="--c:${col}" title="${esc(x.name)}">${esc(initials(x.name))}</span>`}
      <div class="cc-c">${x.mine || (grp && !day) ? "" : `<div class="cc-nm"><b style="color:${col}">${esc(x.name)}</b>${x.dept ? `<em>${esc(x.dept)}</em>` : ""}</div>`}
        <div class="cc-row">${body}${x.del ? "" : `<div class="cc-act"><button type="button" data-act="react" title="อีโมจิ">${ic("smile")}</button><button type="button" data-act="reply" title="ตอบกลับ">${ic("reply")}</button>${x.mine ? `<button type="button" data-act="del" title="ลบ">${ic("trash")}</button>` : ""}</div>`}</div>
        ${re ? `<div class="cc-res">${re}</div>` : ""}</div></div>`;
  }
  function draw(keepPos) {
    const L = C.msgs[C.room] || [], list = q("#ccList"), b = q("#ccBody");
    const h0 = b.scrollHeight, t0 = b.scrollTop, atBot = nearBottom();
    list.innerHTML = (C.more[C.room] ? `<div class="cc-older">${C.busy ? "กำลังโหลด…" : "เลื่อนขึ้นเพื่อดูข้อความก่อนหน้า"}</div>` : L.length ? `<div class="cc-start">${ic("users")}<b>เริ่มต้นห้อง ${esc((C.rooms.find(r => r.id === C.room) || {}).name || "")}</b><span>คุยกัน ถามตอบ แชร์รูปหน้างานได้เลย</span></div>` : "")
      + (L.length ? L.map((x, i) => msgHtml(x, L[i - 1])).join("") : `<div class="cc-empty"><span>👋</span><b>ยังไม่มีข้อความในห้องนี้</b><p>ทักทายเพื่อนร่วมงานเป็นคนแรกเลย</p></div>`);
    if (keepPos === "top") b.scrollTop = b.scrollHeight - h0 + t0;
    else if (keepPos === "stay" && !atBot) b.scrollTop = t0;
    else toBottom(false);
  }
  async function load() {
    const room = C.room; draw("bottom"); q("#ccList").innerHTML = `<div class="cc-older">กำลังโหลด…</div>`;
    try { const r = await api(`/api/chat?room=${encodeURIComponent(room)}`); if (room !== C.room) return;
      C.msgs[room] = r.items; C.more[room] = r.more; C.upd[room] = r.now; draw("bottom"); markRead(); }
    catch (e) { q("#ccList").innerHTML = `<div class="cc-empty"><b>โหลดแชทไม่สำเร็จ</b><p>${esc(e.message)}</p></div>`; }
  }
  async function older() {
    const room = C.room, L = C.msgs[room] || []; if (!L.length) return;
    C.busy = true; try { const r = await api(`/api/chat?room=${encodeURIComponent(room)}&before=${L[0].id}`); C.msgs[room] = r.items.concat(C.msgs[room]); C.more[room] = r.more; }
    catch {} C.busy = false; if (room === C.room) draw("top");
  }
  let fetching = false, again = false;
  async function fetchNew() {
    if (fetching) { again = true; return; } fetching = true;
    const room = C.room, L = C.msgs[room];
    try {
      if (L) {
        const last = L.length ? L[L.length - 1].id : 0;
        const r = await api(`/api/chat?room=${encodeURIComponent(room)}&after=${last}&since=${C.upd[room] || 0}`);
        if (room === C.room) {
          const by = new Map(L.map(x => [x.id, x])); let ch = false;
          r.changed.forEach(x => { const o = by.get(x.id); if (o) { Object.assign(o, x); ch = true; } });
          r.items.forEach(x => { if (!by.has(x.id)) { L.push(x); ch = true; } });
          C.upd[room] = r.now;
          if (ch) { const bot = nearBottom(); draw("stay"); if (bot) toBottom(true); else if (r.items.some(x => !x.mine)) q("#ccNew").hidden = false; }
          if (nearBottom()) markRead();
        }
      }
    } catch {}
    fetching = false; refreshState();
    if (again) { again = false; fetchNew(); }
  }
  function markRead() { const L = C.msgs[C.room]; if (!C.open || !L || !L.length || d.hidden) return; setRead(C.room, L[L.length - 1].id);
    const r = C.rooms.find(x => x.id === C.room); if (r && (r.unread || r.mention)) { r.unread = 0; r.mention = 0; drawRooms(); drawBadge(); } }

  /* ---------- ส่ง / ตอบกลับ / รูป / แท็กชื่อ ---------- */
  async function send() {
    const t = q("#ccIn"), text = t.value.trim(), photos = C.photos.filter(p => p.file).map(p => p.file);
    if (C.sending || (!text && !photos.length && !C.ref) || C.photos.some(p => !p.file)) return;
    C.sending = true; canSend();
    try { const r = await post("/api/chat", { room: C.room, text, photos, reply: C.reply ? C.reply.id : 0, ref: C.ref ? refKey(C.ref) : null });
      t.value = ""; autosize(); C.reply = null; drawReply(); C.photos = []; drawPhotos(); C.ref = null; drawRef();
      const L = C.msgs[C.room] || (C.msgs[C.room] = []); if (!L.some(x => x.id === r.item.id)) L.push(r.item); draw("bottom"); setRead(C.room, r.item.id); }
    catch (e) { flash(e.message); }
    C.sending = false; canSend(); t.focus();
  }
  function flash(msg) { const f = d.createElement("div"); f.className = "cc-flash"; f.textContent = msg; q("#ccPanel").appendChild(f); setTimeout(() => f.remove(), 3200); }
  function drawReply() { const r = q("#ccRep"); r.hidden = !C.reply; if (C.reply) r.innerHTML = `${ic("reply")}<div><b>ตอบกลับ ${esc(C.reply.name)}</b><span>${esc(C.reply.text || "📷 รูปภาพ")}</span></div><button type="button" aria-label="ยกเลิก">${ic("x")}</button>`; }
  function drawRef() { const p = q("#ccRefPv"); p.hidden = !C.ref; p.innerHTML = C.ref ? refHtml(C.ref, true) + `<button type="button" class="rx" aria-label="เอาออก">${ic("x")}</button>` : ""; }
  /* แชร์จากหน้าอื่น: window.ccShare({k:"item",area,round} | {k:"sub",sid} | {k:"fu",id}) → เปิดแชท + แนบการ์ดในช่องพิมพ์ (พิมพ์ข้อความเพิ่ม/เลือกห้องได้ก่อนกดส่ง) */
  window.ccShare = async ref => {
    if (!C.el || C.el.hidden) { alert("ต้องเข้าสู่ระบบด้วยบัญชีก่อนจึงจะใช้แชทได้"); return; }
    try { const r = await post("/api/chat/ref", { ref }); C.ref = r.card; }
    catch (e) { if (!C.open) toggle(true); flash(e.message); return; }
    if (!C.open) toggle(true);
    drawRef(); canSend(); toBottom(false);
    setTimeout(() => { const t = q("#ccIn"); t.focus(); }, 80);
  };
  function openRef(key) {
    if (typeof window.ccOpenRef === "function") { toggle(false); window.ccOpenRef(key); return; }
    location.href = "/#ccref=" + encodeURIComponent(JSON.stringify(key));  // หน้า Retort → ไปเปิดที่หน้าหลัก
  }
  function drawPhotos() { const p = q("#ccPhs"); p.hidden = !C.photos.length; p.innerHTML = C.photos.map((x, i) => `<div class="${x.file ? "" : "up"}"><img src="${x.url}" alt=""><button type="button" data-rm="${i}" aria-label="เอาออก">×</button></div>`).join(""); }
  async function upload(f) {
    if (C.photos.length >= 6) { flash("แนบรูปได้สูงสุด 6 รูป"); return; }
    const it = { url: URL.createObjectURL(f), file: "" }; C.photos.push(it); drawPhotos(); canSend();
    try { const fd = new FormData(); fd.append("file", f); const r = await api("/api/chat/photo", { method: "POST", body: fd }); it.file = r.file; }
    catch (e) { C.photos.splice(C.photos.indexOf(it), 1); flash("อัปโหลดรูปไม่สำเร็จ: " + e.message); }
    drawPhotos(); canSend();
  }
  let mIdx = 0, mList = [];
  function mentionPop() {
    const t = q("#ccIn"), pre = t.value.slice(0, t.selectionStart), m = pre.match(/@([^\s@]{0,30})$/), pop = q("#ccMent");
    if (!m) { pop.hidden = true; return; }
    const k = m[1].toLowerCase();
    mList = C.people.filter(p => p.name && (!C.me || p.name !== C.me.name) && p.name.toLowerCase().includes(k)).slice(0, 6);
    if (!mList.length) { pop.hidden = true; return; }
    mIdx = 0; pop.hidden = false; drawMent();
  }
  function drawMent() { q("#ccMent").innerHTML = mList.map((p, i) => `<button type="button" data-n="${esc(p.name)}" class="${i === mIdx ? "on" : ""}"><span class="cc-av sm" style="--c:${colorOf(p.name)}">${esc(initials(p.name))}</span><b>${esc(p.name)}</b><em>${esc(p.dept || "")}</em>${p.online ? `<i title="ออนไลน์"></i>` : ""}</button>`).join(""); }
  function mentionKey(k) { if (k === "Escape") { q("#ccMent").hidden = true; return; } if (k === "ArrowDown" || k === "ArrowUp") { mIdx = (mIdx + (k === "ArrowDown" ? 1 : -1) + mList.length) % mList.length; drawMent(); return; } pickMention(mList[mIdx].name); }
  function pickMention(name) {
    const t = q("#ccIn"), pos = t.selectionStart, pre = t.value.slice(0, pos).replace(/@([^\s@]{0,30})$/, "@" + name + " ");
    t.value = pre + t.value.slice(pos); t.setSelectionRange(pre.length, pre.length); q("#ccMent").hidden = true; t.focus(); canSend();
  }
  async function loadPeople() {
    try { const r = await api("/api/presence"); C.people = r.users || []; const n = C.people.filter(p => p.online).length;
      q("#ccOnline").innerHTML = `<i></i>${n} คนออนไลน์ · สมาชิก ${C.people.length} คน`; } catch {}
  }

  /* ---------- คลิกในรายการข้อความ ---------- */
  async function onListClick(e) {
    const img = e.target.closest("img[data-full]"); if (img) { const lb = q("#ccLb"); lb.querySelector("img").src = img.dataset.full; lb.hidden = false; return; }
    const rf = e.target.closest(".cc-ref[data-ref]"); if (rf) { try { openRef(JSON.parse(rf.dataset.ref)); } catch {} return; }
    const b = e.target.closest("button"); if (!b) { const m = e.target.closest(".cc-m"); C.el.querySelectorAll(".cc-m.sel").forEach(x => x !== m && x.classList.remove("sel")); if (m && matchMedia("(hover:none)").matches) m.classList.toggle("sel"); return; }
    const m = b.closest(".cc-m"), id = m ? +m.dataset.id : 0, x = (C.msgs[C.room] || []).find(y => y.id === id);
    if (b.dataset.jump) { const t = q(`.cc-m[data-id="${b.dataset.jump}"]`); if (t) { t.scrollIntoView({ behavior: "smooth", block: "center" }); t.classList.add("flash"); setTimeout(() => t.classList.remove("flash"), 1400); } return; }
    if (!x) return;
    if (b.dataset.act === "reply") { C.reply = { id: x.id, name: x.name, text: (x.text || (x.ref ? "📋 " + refTitle(x.ref) : "")).slice(0, 140) }; drawReply(); q("#ccIn").focus(); }
    else if (b.dataset.act === "del") { if (confirm("ลบข้อความนี้?")) try { const r = await api(`/api/chat/${id}`, { method: "DELETE" }); Object.assign(x, r.item); draw("stay"); } catch (er) { flash(er.message); } }
    else if (b.dataset.act === "react") { const old = q(".cc-pick"); if (old) old.remove();
      const p = d.createElement("div"); p.className = "cc-pick"; p.innerHTML = C.reacts.map(e2 => `<button type="button" data-re="${e2}">${e2}</button>`).join(""); b.closest(".cc-row").appendChild(p);
      setTimeout(() => d.addEventListener("click", function off(ev) { if (!p.contains(ev.target)) { p.remove(); d.removeEventListener("click", off, true); } }, true), 0); }
    else if (b.dataset.re) { const pk = b.closest(".cc-pick"); if (pk) pk.remove();
      try { const r = await post(`/api/chat/${id}/react`, { emoji: b.dataset.re }); Object.assign(x, r.item); draw("stay"); } catch (er) { flash(er.message); } }
  }

  /* ---------- เปิด/ปิด · อัปเดตสด ---------- */
  function toggle(on) {
    C.open = on; q("#ccPanel").hidden = !on; q("#ccFab").classList.toggle("on", on); d.documentElement.classList.toggle("cc-open", on);
    if (on) { loadPeople(); if (!C.msgs[C.room]) load(); else { draw("bottom"); fetchNew(); } liveStart(); setTimeout(() => { if (!matchMedia("(hover:none)").matches) q("#ccIn").focus(); }, 50); }
    else { liveStop(); q("#ccMent").hidden = true; }
    drawRooms(); drawBadge();
  }
  function liveStart() {
    if (C.es || d.hidden || !window.EventSource) return;
    C.es = new EventSource("/api/live?ch=chat"); let first = true;
    C.es.onmessage = () => { if (first) { first = false; return; } fetchNew(); };
    C.es.onerror = () => { if (C.es && C.es.readyState === 2) { C.es = null; setTimeout(() => C.open && liveStart(), 4000); } };
  }
  function liveStop() { if (C.es) { C.es.close(); C.es = null; } }

  async function boot() {
    build();
    let ok = await refreshState();
    setInterval(() => { if (!d.hidden && !C.open) refreshState(); }, 25000);  // ปิดหน้าต่างแชทอยู่: นับข้อความใหม่ทุก 25 วินาที
    setInterval(() => { if (C.open && !d.hidden) { loadPeople(); if (!C.es) fetchNew(); } }, 60000);
    if (ok) loadPeople();
  }
  if (d.readyState === "loading") d.addEventListener("DOMContentLoaded", boot); else boot();
})();
