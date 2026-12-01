/* ---------- คุยด้วยเสียง (Gemini Live) · เฉพาะหัวหน้า · เสียงผ่านเซิร์ฟเวอร์ (API Key ไม่ออกจากเซิร์ฟเวอร์) ---------- */
const MIC_SVG = `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
const V = { ws: null, ac: null, oc: null, stream: null, node: null, playT: 0, srcs: [], st: "", lines: [], muted: false, lvl: 0, cur: { u: "", a: "" }, turns: [], sel: -1 };
const b64 = buf => { let s = ""; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
function voiceDraw() {
  const p = $("#voiceP"); if (!p) return;
  const lab = { conn: "กำลังปลุกผู้ช่วย…", listen: "ฟังอยู่ · พูดได้เลย", think: "กำลังคิด…", speak: "กำลังพูด · พูดแทรกได้", mute: "ปิดไมค์อยู่", err: "เชื่อมต่อไม่ได้", end: "จบการสนทนา" }[V.st] || "";
  p.querySelector(".vp-st").textContent = lab; p.dataset.st = V.st;
  p.querySelector(".vp-mute").classList.toggle("on", V.muted); p.querySelector(".vp-mute span").textContent = V.muted ? "เปิดไมค์" : "ปิดไมค์";
  const L = [...V.lines, ...(V.cur.u ? [{ r: "u", t: V.cur.u }] : []), ...(V.cur.a ? [{ r: "a", t: V.cur.a }] : [])];
  const box = p.querySelector(".vp-log"); box.innerHTML = L.length ? L.map(x => `<div class="vl ${x.r} ${x.ti != null ? "pick" : ""} ${x.ti != null && x.ti === V.sel ? "sel" : ""}" ${x.ti != null ? `data-vti="${x.ti}" title="แตะเพื่อดูรายละเอียดของคำถามนี้"` : ""}><b>${x.r === "u" ? "คุณ" : x.r === "e" ? "แจ้งเตือน" : "AI"}</b><span>${esc(x.t)}</span></div>`).join("") : `<p class="vp-hint">ลองถาม เช่น "สัปดาห์นี้หม้อไหนมีปัญหามากที่สุด" หรือ "สรุปการ Hold สินค้าให้หน่อย"</p>`;
  box.scrollTop = box.scrollHeight;
  // รายละเอียดแบบรายงาน (เหมือนตอนพิมพ์ถาม) ของคำถามที่เลือก
  const T = V.turns[V.sel], R = p.querySelector(".vp-rep");
  p.classList.toggle("has-rep", V.turns.some(t => t.q));
  R.innerHTML = !T ? `<div class="vp-rep-empty">${I("chart")}<b>รายละเอียดจะขึ้นที่นี่</b><span>ถามด้วยเสียง แล้วระบบจะทำรายงานสรุป ตัวเลข กราฟ และตาราง ให้ดูประกอบ</span></div>`
    : `<div class="vp-rep-q">${I("spark")}<span>${esc(T.q)}</span>${V.turns.filter(t => t.q).length > 1 ? `<em>คำถามที่ ${V.turns.slice(0, V.sel + 1).filter(t => t.q).length}/${V.turns.filter(t => t.q).length}</em>` : ""}</div>`
      + (T.busy ? `<div class="vp-load"><span class="ai-dots"><i></i><i></i><i></i></span> กำลังจัดทำรายละเอียด…</div>` : T.err ? `<div class="air-warn">${I("alert")}${esc(T.err)}</div>` : aiMsgHtml({ text: T.rep, trunc: T.trunc, model: "AI" }));
}
async function voiceReport(T) {
  T.busy = true; voiceDraw();
  const hist = [...AI.msgs.map(m => ({ role: m.role, text: m.text })), ...V.turns.filter(t => t !== T && t.q && t.rep).flatMap(t => [{ role: "user", text: t.q }, { role: "ai", text: t.rep }]).slice(-8), { role: "user", text: T.q }];
  try { const r = await jpost("/api/retort/ai", { context: buildAiContext().text, messages: hist }); T.rep = r.text; T.trunc = !!r.truncated; }
  catch (e) { T.err = "ทำรายละเอียดไม่สำเร็จ: " + e.message; }
  T.busy = false; voiceDraw();
}
function voiceOpen() {
  if ($("#voiceP")) return;
  const p = document.createElement("div"); p.id = "voiceP";
  p.innerHTML = `<div class="vp-card"><div class="vp-h"><div><small>ผู้ช่วย AI · ${esc(AI.plant === "all" ? "ทุกพื้นที่" : AI.plant)} · ${esc(AI.range)} วัน</small><b>พูดคุยด้วยเสียง</b></div><button class="vp-x" aria-label="ปิด">${I("x")}</button></div>
    <div class="vp-body"><div class="vp-l">
    <div class="vp-bot" aria-hidden="true"><svg viewBox="0 0 200 200">
      <defs><linearGradient id="rbH" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a78bfa"/><stop offset="1" stop-color="#3b82f6"/></linearGradient>
        <radialGradient id="rbG" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#67e8f9"/><stop offset="1" stop-color="#67e8f9" stop-opacity="0"/></radialGradient></defs>
      <g class="rb-ant"><line x1="100" y1="30" x2="100" y2="50" stroke="#c4b5fd" stroke-width="5" stroke-linecap="round"/><circle class="rb-led" cx="100" cy="24" r="9"/></g>
      <g class="rb-ear l"><circle class="rb-ring" cx="30" cy="100" r="22"/><rect x="22" y="80" width="18" height="40" rx="8" fill="#6366f1"/></g>
      <g class="rb-ear r"><circle class="rb-ring" cx="170" cy="100" r="22"/><rect x="160" y="80" width="18" height="40" rx="8" fill="#6366f1"/></g>
      <rect x="36" y="48" width="128" height="112" rx="38" fill="url(#rbH)"/>
      <rect x="50" y="66" width="100" height="76" rx="26" fill="#0b1220"/>
      <g class="rb-eyes"><rect class="rb-eye" x="68" y="84" width="22" height="26" rx="11"/><rect class="rb-eye" x="110" y="84" width="22" height="26" rx="11"/></g>
      <g class="rb-mouth">${[0, 1, 2, 3, 4].map(i => `<rect x="${78 + i * 9}" y="124" width="6" height="6" rx="3" />`).join("")}</g>
      <g class="rb-think"><circle cx="86" cy="127" r="3.2"/><circle cx="100" cy="127" r="3.2"/><circle cx="114" cy="127" r="3.2"/></g>
      <rect x="78" y="160" width="44" height="14" rx="6" fill="#4f46e5"/><rect x="56" y="172" width="88" height="22" rx="11" fill="url(#rbH)" opacity=".85"/>
    </svg></div><div class="vp-st"></div>
    <div class="vp-log"></div>
    <div class="vp-b"><button class="vp-mute">${MIC_SVG}<span>ปิดไมค์</span></button><button class="vp-end">${I("x")}จบการสนทนา</button></div>
    <small class="vp-note">ใช้ข้อมูลช่วงและพื้นที่ที่เลือกในหน้า AI · AI อาจผิดพลาดได้</small></div>
    <div class="vp-rep"></div></div></div>`;
  document.body.appendChild(p);
  p.querySelector(".vp-x").onclick = p.querySelector(".vp-end").onclick = () => voiceClose(true);
  p.querySelector(".vp-mute").onclick = () => { if (!V.ws) return; V.muted = !V.muted; V.st = V.muted ? "mute" : "listen"; voiceDraw(); };
  p.querySelector(".vp-log").onclick = e => { const x = e.target.closest("[data-vti]"); if (x) { V.sel = +x.dataset.vti; voiceDraw(); } };
  V.turns = []; V.sel = -1;
  V.lines = []; V.cur = { u: "", a: "" }; V.muted = false; V.st = "conn"; voiceDraw(); voiceStart();
}
function voiceErr(msg) { V.lines.push({ r: "e", t: msg }); V.st = "err"; voiceDraw(); voiceStop(); }
async function voiceStart() {
  if (!window.isSecureContext || !navigator.mediaDevices) return voiceErr("เบราว์เซอร์ไม่ให้ใช้ไมโครโฟนบนลิงก์นี้ · ต้องเปิดผ่านลิงก์ https (เช่น ลิงก์ Tailscale Funnel) หรือเปิดที่เครื่อง Server ผ่าน localhost");
  try { V.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } }); }
  catch (e) { return voiceErr("ใช้ไมโครโฟนไม่ได้: " + (e.name === "NotAllowedError" ? "ยังไม่ได้อนุญาตไมโครโฟน · กดอนุญาตที่แถบที่อยู่ของเบราว์เซอร์" : e.message)); }
  const ws = V.ws = new WebSocket((location.protocol === "https:" ? "wss://" : "ws://") + location.host + "/api/retort/live");
  ws.onopen = () => ws.send(JSON.stringify({ context: buildAiContext().text }));
  ws.onclose = e => { if (V.ws !== ws) return; if (e.code === 4403) return voiceErr("เฉพาะหัวหน้า · เข้าหน้า Retort ด้วยรหัสหัวหน้าก่อน"); if (V.st !== "err" && V.st !== "end") { V.st = "end"; voiceDraw(); } voiceStop(); };
  ws.onerror = () => {};
  ws.onmessage = async ev => { let m; try { m = JSON.parse(typeof ev.data === "string" ? ev.data : await ev.data.text()); } catch { return; }
    if (m.error) return voiceErr(m.error);
    if (m.setupComplete) { V.st = "listen"; voiceDraw();
      // ผู้ช่วยทักทายก่อน (สั้น ๆ) แล้วรอฟัง
      ws.send(JSON.stringify({ clientContent: { turns: [{ role: "user", parts: [{ text: "(เริ่มการสนทนา) ทักทายหัวหน้าสั้น ๆ 1 ประโยคเป็นภาษาไทย แนะนำตัวว่าเป็นผู้ช่วย Retort และบอกจุดเด่นของข้อมูลช่วงนี้ 1 เรื่อง แล้วถามว่าวันนี้อยากรู้เรื่องอะไร" }] }], turnComplete: true } }));
      await voiceMic(); return; }
    const sc = m.serverContent; if (!sc) return;
    if (sc.interrupted) { V.srcs.forEach(x => { try { x.stop(); } catch {} }); V.srcs = []; V.playT = 0; }
    if (sc.inputTranscription && sc.inputTranscription.text) { V.cur.u += sc.inputTranscription.text; if (V.st === "listen") V.st = "think"; voiceDraw(); }
    if (sc.outputTranscription && sc.outputTranscription.text) { if (V.cur.u) { V.lines.push({ r: "u", t: V.cur.u.trim(), ti: null }); V.cur.u = ""; } V.cur.a += sc.outputTranscription.text; voiceDraw(); }
    (sc.modelTurn && sc.modelTurn.parts || []).forEach(pt => { const d = pt.inlineData; if (d && /audio/.test(d.mimeType || "")) voicePlay(d.data, +((d.mimeType.match(/rate=(\d+)/) || [])[1] || 24000)); });
    if (sc.turnComplete) {
      // จบ 1 รอบคำถาม: เก็บบทสนทนา แล้วทำรายละเอียดแบบรายงานของคำถามนั้น
      const lastU = [...V.lines].reverse().find(x => x.r === "u" && x.ti == null);
      const q = (V.cur.u || (lastU ? lastU.t : "")).trim(), T = { q, a: V.cur.a.trim(), rep: "", busy: false }, ti = V.turns.push(T) - 1;
      if (V.cur.u) V.lines.push({ r: "u", t: V.cur.u.trim(), ti: q ? ti : null }); else if (lastU && q) lastU.ti = ti;
      if (V.cur.a) V.lines.push({ r: "a", t: V.cur.a.trim() }); V.cur = { u: "", a: "" };
      if (q.replace(/\s/g, "").length >= 4) { V.sel = ti; voiceReport(T); } else T.q = "";
      if (V.st === "think") V.st = V.muted ? "mute" : "listen";
      voiceDraw(); } };
}
async function voiceMic() {
  try {
    V.ac = new AudioContext({ sampleRate: 16000 });
    const code = "class C extends AudioWorkletProcessor{process(i){const c=i[0]&&i[0][0];if(c)this.port.postMessage(c.slice(0));return true}}registerProcessor('cap',C)";
    await V.ac.audioWorklet.addModule(URL.createObjectURL(new Blob([code], { type: "application/javascript" })));
    const src = V.ac.createMediaStreamSource(V.stream); V.node = new AudioWorkletNode(V.ac, "cap"); src.connect(V.node);
    let acc = new Int16Array(1600), n = 0;
    V.node.port.onmessage = e => { const f = e.data; let s2 = 0;
      for (let i = 0; i < f.length; i++) { const v = Math.max(-1, Math.min(1, f[i])); s2 += v * v; acc[n++] = v < 0 ? v * 0x8000 : v * 0x7fff;
        if (n === acc.length) { if (!V.muted && V.ws && V.ws.readyState === 1) V.ws.send(JSON.stringify({ realtimeInput: { audio: { data: b64(acc.buffer), mimeType: "audio/pcm;rate=16000" } } })); acc = new Int16Array(1600); n = 0; } }
      V.lvl = V.muted ? 0 : Math.sqrt(s2 / f.length); const o = document.querySelector("#voiceP .vp-bot"); if (o) o.style.setProperty("--lv", Math.min(1, V.lvl * 6).toFixed(2)); };
  } catch (e) { voiceErr("เริ่มไมโครโฟนไม่ได้: " + e.message); }
}
function voicePlay(data, rate) {
  if (!V.oc) V.oc = new AudioContext({ sampleRate: rate });
  const bin = atob(data), i16 = new Int16Array(bin.length / 2);
  for (let i = 0; i < i16.length; i++) i16[i] = bin.charCodeAt(i * 2) | (bin.charCodeAt(i * 2 + 1) << 8);
  const buf = V.oc.createBuffer(1, i16.length, rate), ch = buf.getChannelData(0); for (let i = 0; i < i16.length; i++) ch[i] = i16[i] / 32768;
  if (!V.an) { V.an = V.oc.createAnalyser(); V.an.fftSize = 512; V.an.connect(V.oc.destination); voiceMouth(); }
  const src = V.oc.createBufferSource(); src.buffer = buf; src.connect(V.an);
  const t = Math.max(V.oc.currentTime + 0.03, V.playT); src.start(t); V.playT = t + buf.duration; V.srcs.push(src);
  if (V.st !== "speak" && !V.muted) { V.st = "speak"; voiceDraw(); }
  src.onended = () => { V.srcs = V.srcs.filter(x => x !== src); if (!V.srcs.length && V.st === "speak") { V.st = V.muted ? "mute" : "listen"; voiceDraw(); } };
}
function voiceMouth() {  // ปากหุ่นยนต์ขยับตามเสียงที่กำลังพูดจริง
  const d = new Uint8Array(256);
  const loop = () => { if (!V.an) return; V.an.getByteTimeDomainData(d); let s2 = 0; for (const v of d) { const x = (v - 128) / 128; s2 += x * x; }
    const o = document.querySelector("#voiceP .vp-bot"); if (o) o.style.setProperty("--talk", Math.min(1, Math.sqrt(s2 / d.length) * 5).toFixed(2));
    V.raf = requestAnimationFrame(loop); };
  loop();
}
function voiceStop() {
  try { V.node && V.node.disconnect(); } catch {} try { V.stream && V.stream.getTracks().forEach(t => t.stop()); } catch {}
  try { V.ac && V.ac.close(); } catch {} V.srcs.forEach(x => { try { x.stop(); } catch {} }); try { V.oc && V.oc.close(); } catch {}
  const w = V.ws; V.ws = null; try { w && w.readyState <= 1 && w.close(); } catch {}
  cancelAnimationFrame(V.raf); Object.assign(V, { ac: null, oc: null, an: null, stream: null, node: null, srcs: [], playT: 0 });
}
function voiceClose(keep) {
  voiceStop(); const p = $("#voiceP"); if (p) p.remove();
  // เก็บบทสนทนาไว้ในแชท AI ด้วย
  if (keep && V.turns.some(t => t.q || t.a)) { V.turns.forEach(t => { if (t.q) AI.msgs.push({ role: "user", text: t.q }); if (t.rep || t.a) AI.msgs.push({ role: "ai", text: t.rep || t.a, model: t.rep ? "AI" : "", trunc: t.trunc }); }); if (S.view === "ai") viewAI(); }
  V.turns = []; V.sel = -1;
  V.lines = [];
}
async function askAI(q) {
  if (AI.busy) return;
  AI.msgs.push({ role: "user", text: q }); AI.busy = true; viewAI();
  try {
    const r = await jpost("/api/retort/ai", { context: buildAiContext().text, messages: AI.msgs.map(m => ({ role: m.role, text: m.text })) });
    AI.msgs.push({ role: "ai", text: r.text, model: r.model, trunc: !!r.truncated });
  } catch (e) {
    if (e.status === 401) showLock(true);
    AI.msgs.push({ role: "ai", text: "**เกิดข้อผิดพลาด:** " + e.message });
  }
  AI.busy = false; if (S.view === "ai") viewAI();
}

