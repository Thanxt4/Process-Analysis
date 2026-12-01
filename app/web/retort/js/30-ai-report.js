/* ---------- แสดงคำตอบ AI: JSON → รายงาน (สรุป · ตัวเลข · กราฟแท่ง · ตาราง · แผนงาน) · ข้อความเดิม → แปลงตาราง | ให้อัตโนมัติ ---------- */
function jsonRepair(t) {  // คำตอบถูกตัดกลางทาง: ตัดถึงวงเล็บที่ปิดได้ แล้วปิดวงเล็บที่ค้างให้
  const ends = []; for (let i = t.length - 1; i > 0 && ends.length < 400; i--) if (t[i] === "}" || t[i] === "]") ends.push(i);
  for (const e of ends) { const p = t.slice(0, e + 1); const st = []; let inS = false, esc2 = false;
    for (const ch of p) { if (inS) { if (esc2) esc2 = false; else if (ch === "\\") esc2 = true; else if (ch === '"') inS = false; continue; }
      if (ch === '"') inS = true; else if (ch === "{" || ch === "[") st.push(ch); else if (ch === "}" || ch === "]") st.pop(); }
    if (inS) continue; const tail = st.reverse().map(c => c === "{" ? "}" : "]").join("");
    try { return JSON.parse(p + tail); } catch {} }
  return null;
}
function aiParse(text) {
  if (!text) return null; const k = "_p" + text.length; if (aiParse[k] && aiParse[k].t === text) return aiParse[k].o;
  let t = String(text).trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, ""), o = null;
  if (t.startsWith("{")) { try { o = JSON.parse(t); } catch { o = jsonRepair(t); } }
  if (o && typeof o === "object" && !(o.title || o.summary || (o.sections && o.sections.length))) o = null;
  aiParse[k] = { t: text, o }; return o;
}
const aiInl = x => esc(String(x ?? "")).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
function aiCell(v) { const t = String(v ?? "").trim();
  if (!t || t === "-" || t === "—") return `<span class="air-na">—</span>`;
  if (/^(DS|NS)$/i.test(t)) return `<span class="air-pill sh ${t.toLowerCase()}">${t.toUpperCase()}</span>`;
  if (/^hold$/i.test(t)) return `<span class="air-pill hold">Hold</span>`;
  if (/^PF\d$/i.test(t)) return `<span class="air-pill pl">${t.toUpperCase()}</span>`;
  if (/^ยังไม่ทราบสาเหตุ$/.test(t)) return `<span class="air-na">${esc(t)}</span>`;
  return aiInl(t); }
const aiTable = (cols, rows) => `<div class="air-tw"><table class="air-tb">${cols && cols.length ? `<thead><tr><th>#</th>${cols.map(c => `<th>${esc(c)}</th>`).join("")}</tr></thead>` : ""}
  <tbody>${(rows || []).map((r, i) => `<tr><td class="n">${i + 1}</td>${(Array.isArray(r) ? r : Object.values(r || {})).map((c, j) => `<td class="${/^\d[\d,.]*$/.test(String(c ?? "").trim()) ? "num" : ""}">${aiCell(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
function aiRich(o, m) {
  const PR = { high: ["เร่งด่วน", "hi"], medium: ["ปานกลาง", "md"], low: ["ต่ำ", "lo"] };
  const sec = (t, body) => `<div class="air-sec">${t ? `<div class="air-sh">${esc(t)}</div>` : ""}<div class="air-sb">${body}</div></div>`;
  const parts = (o.sections || []).map(x => { if (!x || typeof x !== "object") return "";
    const ty = x.type;
    if (ty === "bars" && Array.isArray(x.items) && x.items.length) { const mx = Math.max(1, ...x.items.map(i => +i.value || 0));
      return sec(x.title, `<div class="air-bars">${x.items.slice(0, 10).map((i, k) => `<div class="air-bar"><span class="l">${esc(i.label)}</span><span class="tr"><i class="${k === 0 ? "top" : ""}" style="width:${Math.max(2, (+i.value || 0) / mx * 100)}%"></i></span><b>${esc(i.value)}<small>${esc(i.unit || "")}</small></b></div>`).join("")}</div>`); }
    if (ty === "table" && Array.isArray(x.rows) && x.rows.length) return sec(x.title, aiTable(x.columns, x.rows.slice(0, 30)));
    if (ty === "actions" && Array.isArray(x.items) && x.items.length) return sec(x.title, `<div class="air-acts">${x.items.map((i, k) => { const p = PR[String(i.priority || "").toLowerCase()];
      return `<div class="air-act"><em>${k + 1}</em><div><b>${aiInl(i.title)}${p ? ` <span class="air-pr ${p[1]}">${p[0]}</span>` : ""}</b>${i.detail ? `<p>${aiInl(i.detail)}</p>` : ""}${i.owner ? `<small>ผู้รับผิดชอบ: ${esc(i.owner)}</small>` : ""}</div></div>`; }).join("")}</div>`);
    if ((ty === "5w1h" || ty === "w5h1") && Array.isArray(x.items) && x.items.length) return w5Html(x);
    if (ty === "list" && Array.isArray(x.items) && x.items.length) return sec(x.title, `<ul class="air-ul">${x.items.map(i => `<li>${aiInl(typeof i === "string" ? i : JSON.stringify(i))}</li>`).join("")}</ul>`);
    if (x.body || x.text) return sec(x.title, `<div class="air-txt">${mdLite(String(x.body || x.text))}</div>`);
    return ""; }).join("");
  const kp = (o.kpis || []).filter(k => k && (k.value != null)).slice(0, 4);
  return `<div class="air">${o.title ? `<h3 class="air-t">${esc(o.title)}</h3>` : ""}${o.summary ? `<div class="air-sum">${aiInl(o.summary)}</div>` : ""}
    ${kp.length ? `<div class="air-kpis">${kp.map(k => `<div class="air-kpi ${["bad", "warn", "ok", "info"].includes(k.tone) ? k.tone : ""}"><small>${esc(k.label)}</small><b>${esc(k.value)}<i>${esc(k.unit || "")}</i></b>${k.sub ? `<span>${esc(k.sub)}</span>` : ""}</div>`).join("")}</div>` : ""}
    ${parts}${m.trunc ? `<div class="air-warn">${I("alert")}คำตอบอาจถูกตัดก่อนจบ · ลองถามให้แคบลง หรือถามใหม่อีกครั้ง</div>` : ""}
    <div class="air-foot">AI อาจผิดพลาดได้ ตรวจสอบกับข้อมูลจริงก่อนนำไปใช้</div></div>`;
}
/* ตารางแผนงาน 5W1H: # · สำคัญ · What · Why · Where · When (เริ่ม → เสร็จ · กี่วัน) · Who · How */
const W5_PR = { high: ["สูง", "hi"], medium: ["กลาง", "md"], low: ["ต่ำ", "lo"], สูง: ["สูง", "hi"], กลาง: ["กลาง", "md"], ต่ำ: ["ต่ำ", "lo"] };
const W5_COLS = [["what", "What", "ทำอะไร"], ["why", "Why", "ทำไม"], ["where", "Where", "ที่ไหน"], ["when", "When", "เมื่อไร"], ["who", "Who", "ใคร"], ["how", "How", "อย่างไร"]];
const w5d = d => /^\d{4}-\d\d-\d\d$/.test(String(d || "")) ? dmy(d) : String(d || "");
const w5When = i => { const a = i.start || i.from || "", b = i.end || i.to || "", t = i.when || "";
  if (!a && !b) return { txt: String(t), days: "" };
  const n = /^\d{4}-\d\d-\d\d$/.test(a) && /^\d{4}-\d\d-\d\d$/.test(b) ? daysBetween(a, b) + 1 : 0;
  return { txt: a && b && a !== b ? `${w5d(a)} → ${w5d(b)}` : w5d(a || b), days: n > 0 ? `${n} วัน` : "" }; };
function w5Rows(x) { return x.items.slice(0, 12).map(i => { const p = W5_PR[String(i.priority || i.level || "").toLowerCase()] || null, w = w5When(i);
  return { p, what: i.what || i.title || "", why: i.why || "", where: i.where || "", when: w, who: i.who || i.owner || "", how: i.how || i.detail || "" }; }); }
function w5Table(x) { const R = w5Rows(x);
  return `<div class="w5-tw"><table class="w5"><thead><tr><th class="n">#</th><th class="p">สำคัญ</th>${W5_COLS.map(([k, en, th]) => `<th class="${k}">${en}<small>${th}</small></th>`).join("")}</tr></thead>
    <tbody>${R.map((r, k) => `<tr><td class="n">${k + 1}</td><td class="p">${r.p ? `<span class="w5p ${r.p[1]}">${r.p[0]}</span>` : `<span class="air-na">—</span>`}</td>
      <td class="what"><b>${aiInl(r.what)}</b></td><td>${aiInl(r.why)}</td><td>${aiInl(r.where)}</td>
      <td class="when">${esc(r.when.txt)}${r.when.days ? `<small>${r.when.days}</small>` : ""}</td><td>${aiInl(r.who)}</td><td>${aiInl(r.how)}</td></tr>`).join("")}</tbody></table></div>`; }
function w5Html(x) { W5_STORE.push(x);
  return `<div class="air-sec w5sec"><div class="air-sh w5h"><span>${esc(x.title || "ตารางแผนงาน 5W1H")}</span>
      <span class="w5btn"><button class="ghost sm" data-w5c="${W5_STORE.length - 1}">${I("doc")}คัดลอกไป Excel</button><button class="ghost sm" data-w5x="${W5_STORE.length - 1}">${I("expand")}ขยายตาราง</button></span></div>
    <div class="air-sb">${w5Table(x)}</div></div>`; }
const W5_STORE = [];
document.addEventListener("click", e => {
  const x = e.target.closest("[data-w5x]"), c = e.target.closest("[data-w5c]");
  if (x) { const t = W5_STORE[+x.dataset.w5x]; if (t) modal(`<div class="row sp" style="margin-bottom:10px"><h2>${esc(t.title || "ตารางแผนงาน 5W1H")}</h2><button class="ghost sm" data-close>${I("x")}ปิด</button></div>${w5Table(t)}`, null, "wide w5full"); }
  if (c) { const t = W5_STORE[+c.dataset.w5c]; if (!t) return; const clean = v => String(v || "").replace(/\*\*/g, "").replace(/[\t\n]+/g, " ").trim();
    const tsv = [["#", "สำคัญ", "What", "Why", "Where", "When", "Who", "How"].join("\t"), ...w5Rows(t).map((r, k) => [k + 1, r.p ? r.p[0] : "", r.what, r.why, r.where, r.when.txt + (r.when.days ? ` (${r.when.days})` : ""), r.who, r.how].map(clean).join("\t"))].join("\n");
    (navigator.clipboard ? navigator.clipboard.writeText(tsv) : Promise.reject()).then(() => toast("คัดลอกตาราง 5W1H แล้ว · วางใน Excel ได้เลย"), () => toast("คัดลอกไม่สำเร็จ")); }
});
const aiMdTables = [];
function aiMsgHtml(m) {
  const o = aiParse(m.text); if (o) return aiRich(o, m);
  return mdLite(m.text) + (m.trunc ? `<div class="air-warn">${I("alert")}คำตอบอาจถูกตัดก่อนจบ · ลองถามให้แคบลง หรือถามใหม่อีกครั้ง</div>` : "") + (m.model ? `<div class="ai-meta">AI อาจผิดพลาดได้ ตรวจสอบกับข้อมูลจริงก่อนนำไปใช้</div>` : "");
}
function mdLite(s) {
  // ตาราง | a | b | ในข้อความ → ตารางจริง
  const raw = String(s || "").split("\n"), out = []; let tb = null;
  const flush = () => { if (tb) { out.push("\u0000T" + (aiMdTables.push(tb) - 1)); tb = null; } };
  raw.forEach(l => { const pipes = (l.match(/\|/g) || []).length;
    if (pipes >= 2 && !/^\s*[-*]\s/.test(l) || (tb && pipes >= 1)) { const cells = l.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map(c => c.trim());
      if (cells.every(c => /^:?-{2,}:?$/.test(c) || !c)) return; (tb = tb || []).push(cells.map(c => c.replace(/^\d+[.)]\s+/, ""))); }
    else { flush(); out.push(l); } }); flush();
  s = out.join("\n");
  const lines = esc(s).split("\n"); let h = "", list = "";
  const inl = x => x.replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<i>$2</i>").replace(/`([^`]+)`/g, "<code>$1</code>");
  const close = () => { if (list) { h += `</${list}>`; list = ""; } };
  lines.forEach(l => {
    let m;
    if ((m = l.match(/^\u0000T(\d+)$/))) { close(); const T = aiMdTables[+m[1]], hasHead = T.length > 1 && T[0].every(c => c && !/^\d/.test(c)) && T[0].length === T[1].length && !/\d{4}-\d\d/.test(T[0].join(" "));
      h += aiTable(hasHead ? T[0] : [], hasHead ? T.slice(1) : T); }
    else if ((m = l.match(/^\s*#{1,4}\s+(.*)$/))) { close(); h += `<h4>${inl(m[1])}</h4>`; }
    else if ((m = l.match(/^\s*[-*•]\s+(.*)$/))) { if (list !== "ul") { close(); h += "<ul>"; list = "ul"; } h += `<li>${inl(m[1])}</li>`; }
    else if ((m = l.match(/^\s*\d+[.)]\s+(.*)$/))) { if (list !== "ol") { close(); h += "<ol>"; list = "ol"; } h += `<li>${inl(m[1])}</li>`; }
    else if (!l.trim()) { close(); }
    else { close(); h += `<p>${inl(l)}</p>`; }
  });
  close(); return h;
}
async function aiStatus() { try { AI.status = await api("/api/retort/ai/status"); } catch (e) { if (e.status === 401) showLock(true); AI.status = { configured: false }; } }
function viewAI() {
  if (!AI.status) { $("#main").innerHTML = `<div class="card empty"><p class="sub">กำลังโหลด…</p></div>`; aiStatus().then(() => { if (S.view === "ai") viewAI(); }); return; }
  const ctx = buildAiContext();
  let h = "";
  if (!AI.status.configured) h += `<div class="alert a-warn">${I("alert")}<div style="flex:1">ยังไม่ได้ตั้งค่า <b>AI API Key</b> · ผู้ดูแลตั้งค่าได้ที่หน้า <b>ตั้งค่า</b> (ใช้รหัสแก้ไข)</div><button class="pri sm" data-view-go2="settings">ไปตั้งค่า</button></div>`;
  h += `<div class="card ai-head">${sec("spark", "ผู้ช่วย AI วิเคราะห์ปัญหา Retort", `วิเคราะห์จากข้อมูลที่บันทึกในช่วงที่เลือก (${ctx.count} รายการ)`)}
    <div class="ai-opts"><div class="seg">${[["7", "7 วัน"], ["30", "30 วัน"], ["90", "90 วัน"]].map(([v, l]) => `<button data-airng="${v}" class="${AI.range === v ? "on" : ""}">${l}</button>`).join("")}</div>
      <div class="seg">${[["all", "ทุกพื้นที่"], ...plantsList().map(p => [p, p])].map(([v, l]) => `<button data-aiplant="${v}" class="${AI.plant === v ? "on" : ""}">${l}</button>`).join("")}</div>
      ${AI.msgs.length ? `<button class="ghost sm" id="aiClear">${I("trash")}เริ่มใหม่</button>` : ""}
      ${S.role === "sup" ? `<button class="pri sm ai-vbtn" id="aiVoice">${MIC_SVG}พูดคุยด้วยเสียง</button>` : ""}</div>
    ${AI.msgs.length ? "" : aiHome()}</div>
    <div class="ai-chat" id="aiChat">${AI.msgs.map(m => `<div class="ai-msg ${m.role}">${m.role === "ai" ? `<div class="ai-av">${I("spark")}</div>` : ""}<div class="ai-b ${m.role === "ai" && aiParse(m.text) ? "rich" : ""}">${m.role === "ai" ? aiMsgHtml(m) : esc(m.text)}</div></div>`).join("")}
      ${AI.busy ? `<div class="ai-msg ai"><div class="ai-av">${I("spark")}</div><div class="ai-b"><span class="ai-dots"><i></i><i></i><i></i></span> กำลังวิเคราะห์…</div></div>` : ""}</div>
    <form class="ai-input" id="aiForm"><textarea id="aiQ" rows="2" placeholder="ถามเกี่ยวกับปัญหา Retort เช่น ทำไม Main steam ตกบ่อยที่ RP12" ${AI.busy ? "disabled" : ""}></textarea><button class="pri" type="submit" ${AI.busy ? "disabled" : ""}>${I("send")}ถาม</button></form>`;
  $("#main").innerHTML = h;
  const m = $("#main");
  m.onclick = e => { const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.airng) { AI.range = b.dataset.airng; lsSet("rt_ai_range", AI.range); viewAI(); }
    else if (b.dataset.aiplant) { AI.plant = b.dataset.aiplant; lsSet("rt_ai_plant", AI.plant); viewAI(); }
    else if (b.dataset.aip != null) askAI((AI.qp || [])[+b.dataset.aip]);
    else if (b.id === "aiClear") { AI.msgs = []; viewAI(); }
    else if (b.id === "aiVoice") voiceOpen();
    else if (b.dataset.viewGo2) { S.view = b.dataset.viewGo2; lsSet("rt_view", S.view); render(); } };
  $("#aiForm").onsubmit = e => { e.preventDefault(); const q = $("#aiQ").value.trim(); if (q) askAI(q); };
  $("#aiQ").onkeydown = e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); $("#aiForm").requestSubmit(); } };
  const ch = $("#aiChat"); if (AI.msgs.length) ch.lastElementChild?.scrollIntoView({ block: "nearest" });
}
