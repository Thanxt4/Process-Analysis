/* ---------- ลายเซ็นของฉัน: ถ่ายรูป/เลือกรูป → ตัดพื้นหลังออก (เหลือแต่เส้นลายเซ็น) → ครอปให้พอดี → เก็บเป็น PNG โปร่งใส
   มีบัญชี = เก็บที่เซิร์ฟเวอร์ (ใช้ได้ทุกเครื่อง) · ไม่มีบัญชี = เก็บในเครื่องนี้ */
const SIG_MAX = 5;  // ลายเซ็นได้หลายแบบต่อบัญชี (ช่อง 1–5) · ตอนเซ็นเอกสารเลือกได้ว่าจะใช้แบบไหน
const SIG = { url: "", list: [], n: 0, src: null, sens: 50, ink: "orig", out: "", loaded: false };
const sigLsKey = n => n === 1 ? "rt_sig" : "rt_sig_" + n;
async function sigFetchUrl(url, hdr) { try { const r = await fetch(url, { cache: "no-store", headers: hdr || {} }); if (!r.ok) return "";
  const b = await r.blob(); return await new Promise(z => { const fr = new FileReader(); fr.onload = () => z(fr.result); fr.readAsDataURL(b); }); } catch { return ""; } }
async function sigLoad() {
  SIG.list = [];
  if (!MY.acct) { for (let n = 1; n <= SIG_MAX; n++) { const u = lsGet(sigLsKey(n), ""); if (u) SIG.list.push({ n, url: u }); } }
  else { try { const { slots } = await api("/api/me/signatures");
      SIG.list = (await Promise.all(slots.map(async n => ({ n, url: await sigFetchUrl("/api/me/signature?n=" + n) })))).filter(x => x.url); } catch {} }
  SIG.url = SIG.list[0]?.url || ""; SIG.loaded = true;
}
const sigFreeSlot = list => { for (let n = 1; n <= SIG_MAX; n++) if (!list.some(x => x.n === n)) return n; return 0; };
/* ส่วนแสดงรายการลายเซ็น + ตัวแก้ (ใช้ร่วมกับ "ลายเซ็นของบัญชีอื่น") · st = สถานะ { list, n, src, out, sens, ink, loaded } */
function sigSlotsHtml(st, ownMsg) {
  const edit = !!st.src;
  if (edit) return `<div class="sig-prev">${st.out ? `<img src="${st.out}" alt="ลายเซ็น">` : `<span class="sub">ไม่พบเส้นลายเซ็น · ลองเพิ่มความไว หรือถ่ายใหม่ให้ชัดขึ้น</span>`}</div>
      <div class="sig-ctl"><label><span>ความไวในการเก็บเส้น</span><input type="range" data-sigsens min="0" max="100" value="${st.sens}"></label>
        <div class="seg sm">${[["orig", "สีเดิม"], ["black", "ดำ"], ["blue", "น้ำเงิน"]].map(([v, l]) => `<button data-sigink="${v}" class="${st.ink === v ? "on" : ""}">${l}</button>`).join("")}</div></div>
      <div class="row"><button class="blk" data-sigx="1">ยกเลิก</button><button class="blk pri" data-sigok="1" ${st.out ? "" : "disabled"}>${I("check")}${ownMsg}</button></div>`;
  const free = sigFreeSlot(st.list);
  return `<div class="sig-list">${st.list.map((x, i) => `<div class="sig-it"><span class="sig-no">แบบ ${i + 1}</span><img src="${x.url}" alt="ลายเซ็น">
      <div class="sig-acts"><label class="soft sm" title="เปลี่ยนรูป">${I("camera")}เปลี่ยน<input type="file" accept="image/*" data-sigfile="${x.n}" hidden></label><button class="soft sm" data-sigdel="${x.n}" title="ลบ">${I("trash")}</button></div></div>`).join("")
    || `<span class="sub sig-empty">${st.loaded ? "ยังไม่มีลายเซ็น · เซ็นบนกระดาษขาว แล้วถ่ายรูปให้เห็นลายเซ็นชัด ๆ" : "กำลังโหลด…"}</span>`}</div>
    ${free ? `<div class="row sig-btns"><label class="blk">${I("camera")}${st.list.length ? "เพิ่มลายเซ็น (ถ่ายรูป)" : "ถ่ายรูปลายเซ็น"}<input type="file" accept="image/*" capture="environment" data-sigfile="${free}" hidden></label>
      <label class="blk">${I("image")}${st.list.length ? "เพิ่มจากรูป" : "เลือกรูป"}<input type="file" accept="image/*" data-sigfile="${free}" hidden></label></div>` : `<small class="sub">ครบ ${SIG_MAX} แบบแล้ว · ลบแบบเดิมก่อนถ้าต้องการเพิ่ม</small>`}`;
}
/* ต่อสายตัวแก้ลายเซ็น: io = { save(n, png), del(n), after() } */
function sigSlotsWire(host, st, draw, io) {
  const run = () => { if (!st.src) return; st.out = sigProcess(st.src, st.sens, st.ink); draw(); };
  host.addEventListener("change", e => { const t = e.target; if (t.dataset.sigfile == null || !t.files[0]) return; st.n = +t.dataset.sigfile;
    const img = new Image(); img.onload = () => { st.src = img; run(); URL.revokeObjectURL(img.src); }; img.onerror = () => toast("เปิดรูปไม่ได้"); img.src = URL.createObjectURL(t.files[0]); });
  host.addEventListener("input", e => { if (e.target.dataset.sigsens != null) { st.sens = +e.target.value; clearTimeout(st.t); st.t = setTimeout(run, 120); } });
  host.addEventListener("click", async e => { const b = e.target.closest("button"); if (!b) return; const ds = b.dataset;
    if (ds.sigink) { e.stopPropagation(); st.ink = ds.sigink; run(); }
    else if (ds.sigx) { e.stopPropagation(); st.src = null; st.out = ""; draw(); }
    else if (ds.sigok) { e.stopPropagation(); const png = st.out, n = st.n || 1; b.disabled = true;
      try { await io.save(n, png); const i = st.list.findIndex(x => x.n === n); if (i >= 0) st.list[i].url = png; else st.list.push({ n, url: png }); st.list.sort((a, c) => a.n - c.n);
        st.src = null; st.out = ""; io.after && io.after(); draw(); toast("บันทึกลายเซ็นแล้ว"); }
      catch (err) { b.disabled = false; toast("บันทึกลายเซ็นไม่สำเร็จ: " + err.message); } }
    else if (ds.sigdel) { e.stopPropagation(); if (!confirm("ลบลายเซ็นแบบนี้?")) return; const n = +ds.sigdel;
      try { await io.del(n); st.list = st.list.filter(x => x.n !== n); io.after && io.after(); draw(); toast("ลบลายเซ็นแล้ว"); }
      catch (err) { toast("ลบไม่สำเร็จ: " + err.message); } } });
}
// ตัดพื้นหลัง: ปรับแสงให้เท่ากันทั้งภาพ (หารด้วยความสว่างพื้นหลังรอบ ๆ) → เส้นที่เข้มกว่าพื้นหลังชัดเจน = ลายเซ็น
function sigProcess(img, sens, ink) {
  const MAX = 1000, k = Math.min(1, MAX / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k));
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h; const g = cv.getContext("2d", { willReadFrequently: true });
  g.drawImage(img, 0, 0, w, h); const id = g.getImageData(0, 0, w, h), d = id.data, n = w * h;
  const L = new Float32Array(n); for (let i = 0; i < n; i++) L[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
  // ความสว่างพื้นหลัง = ค่าเฉลี่ยในกรอบรอบจุด (integral image) · เส้นปากกาบางจึงแทบไม่กระทบ
  const W1 = w + 1, I = new Float64Array(W1 * (h + 1));
  for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { row += L[y * w + x]; I[(y + 1) * W1 + x + 1] = I[y * W1 + x + 1] + row; } }
  const R = Math.max(8, Math.round(Math.min(w, h) / 12));
  const ratio = new Float32Array(n);
  for (let y = 0; y < h; y++) { const y0 = Math.max(0, y - R), y1 = Math.min(h, y + R + 1);
    for (let x = 0; x < w; x++) { const x0 = Math.max(0, x - R), x1 = Math.min(w, x + R + 1);
      const s = I[y1 * W1 + x1] - I[y0 * W1 + x1] - I[y1 * W1 + x0] + I[y0 * W1 + x0], m = s / ((y1 - y0) * (x1 - x0));
      ratio[y * w + x] = Math.min(1.2, L[y * w + x] / Math.max(1, m)); } }
  // sens 0–100: มาก = เก็บเส้นจาง ๆ ไว้ด้วย · น้อย = เก็บเฉพาะเส้นเข้ม (ตัดเงา/รอยเปื้อนได้ดีกว่า)
  const hi = 0.97 - (100 - sens) * 0.0028, lo = hi - 0.22;
  const col = ink === "black" ? [17, 24, 39] : ink === "blue" ? [23, 53, 145] : null;
  let minX = w, minY = h, maxX = -1, maxY = -1;
  for (let i = 0; i < n; i++) { const r = ratio[i]; let a = r >= hi ? 0 : r <= lo ? 1 : (hi - r) / (hi - lo);
    a = a < 0.12 ? 0 : a; const p = i * 4;
    if (col) { d[p] = col[0]; d[p + 1] = col[1]; d[p + 2] = col[2]; } else { const f = 0.55; d[p] *= f; d[p + 1] *= f; d[p + 2] *= f; }  // สีเดิมแต่เข้มขึ้น
    d[p + 3] = Math.round(a * 255);
    if (a > 0.35) { const x = i % w, y = (i / w) | 0; if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; } }
  if (maxX < 0) return "";
  g.putImageData(id, 0, 0);
  const pad = Math.round(Math.max(maxX - minX, maxY - minY) * 0.04) + 4;
  minX = Math.max(0, minX - pad); minY = Math.max(0, minY - pad); maxX = Math.min(w - 1, maxX + pad); maxY = Math.min(h - 1, maxY + pad);
  const cw = maxX - minX + 1, ch = maxY - minY + 1, s2 = Math.min(1, 700 / cw);
  const o = document.createElement("canvas"); o.width = Math.round(cw * s2); o.height = Math.round(ch * s2);
  o.getContext("2d").drawImage(cv, minX, minY, cw, ch, 0, 0, o.width, o.height);
  return o.toDataURL("image/png");
}
function sigHtml() {
  return `<span class="lab my-l">${I("pen")}ลายเซ็นของฉัน <small class="sub">(เก็บได้ ${SIG_MAX} แบบ · ตอนเซ็นเอกสารเลือกแบบที่ต้องการได้)</small></span>
    <div class="sig-box ${SIG.src ? "edit" : ""}">
      <label class="f sig-fn"><span class="lab">ชื่อ-นามสกุลจริง (แสดงคู่กับลายเซ็นในเอกสาร)</span><div class="row"><input id="sigFull" value="${esc(MY.p.fullname || "")}" maxlength="80" placeholder="เช่น ธนัท พันธุฤกษ์" autocomplete="off"><button class="soft sm" data-sigfn="1" style="flex:0 0 auto">บันทึกชื่อ</button></div></label>
      ${sigSlotsHtml(SIG, "ใช้ลายเซ็นนี้")}
      <small class="sub">${MY.acct ? "เก็บไว้กับบัญชี ใช้ได้ทุกเครื่องที่เข้าสู่ระบบบัญชีนี้" : "เก็บไว้ในเครื่องนี้ (เข้าสู่ระบบบัญชีที่หน้าหลัก เพื่อใช้ได้ทุกเครื่อง)"} · พื้นหลังถูกตัดออก เหลือแต่เส้นลายเซ็น</small>
    </div>`;
}
function sigWire(host) {
  const redraw = () => { host.innerHTML = sigHtml(); };
  if (!SIG.loaded) sigLoad().then(redraw);
  redraw();
  sigSlotsWire(host, SIG, redraw, {
    save: async (n, png) => { if (MY.acct) await jpost("/api/me/signature?n=" + n, { png }); else lsSet(sigLsKey(n), png); },
    del: async n => { if (MY.acct) await api("/api/me/signature?n=" + n, { method: "DELETE" }); else lsSet(sigLsKey(n), ""); },
    after: () => { SIG.url = SIG.list[0]?.url || ""; } });
  host.addEventListener("keydown", e => { if (e.target.id === "sigFull" && e.key === "Enter") { e.preventDefault(); host.querySelector("[data-sigfn]").click(); } });
  host.addEventListener("click", e => { const b = e.target.closest("[data-sigfn]"); if (!b) return; e.stopPropagation();
    const v = host.querySelector("#sigFull").value.replace(/\s+/g, " ").trim(); mySet("fullname", v); toast(v ? `บันทึกชื่อ-นามสกุล "${v}" แล้ว` : "ลบชื่อ-นามสกุลแล้ว"); });
}
function myPanel() {
  const P = MY.p, nav = P.navy || U.navy, amb = P.amber || U.amber, sc = myScale();
  const seg = (k, opts) => `<div class="seg segfit">${opts.map(([v, l]) => `<button data-my="${k}" data-v="${v}" class="${(P[k] || "") === v ? "on" : ""}">${l}</button>`).join("")}</div>`;
  const tabs = rtNoHidden(S.role === "sup" ? U.tabs.filter(t => t.show) : U.tabs.filter(t => (S.role === "en" ? EN_TABS : STAFF_TABS).includes(t.k)));
  modal("", box => {
    const draw = () => { const P = MY.p, nav = P.navy || U.navy, amb = P.amber || U.amber, sc = myScale();
      box.innerHTML = `<div class="my-h"><div class="av my-av">${esc(initials(S.user))}</div><div><b>ของฉัน</b><small>${MY.acct ? `บัญชี ${esc(MY.acct.name)} (${esc(MY.acct.emp_id)}) · ใช้ได้ทุกเครื่องที่เข้าสู่ระบบบัญชีนี้` : "ตั้งค่าเฉพาะเครื่องนี้ · เข้าสู่ระบบที่หน้าหลักเพื่อใช้กับบัญชีของคุณทุกเครื่อง"}</small></div><button class="tm-x" data-close aria-label="ปิด">${I("x")}</button></div>
      <label class="f"><span class="lab">ชื่อผู้บันทึก</span><div class="row"><input id="myName" value="${esc(S.user || "")}" maxlength="40" autocomplete="off"><button class="soft sm" id="myNameOk" style="flex:0 0 auto">บันทึกชื่อ</button></div></label>
      <div id="mySig"></div>
      ${MY.acct ? `<button type="button" class="blk my-lib my-sga" id="mySga">${I("pen")}ลายเซ็นของบัญชีอื่น <small>เพิ่ม/เปลี่ยนให้คนอื่น · ต้องใส่รหัส</small></button>` : ""}
      <button type="button" class="blk my-lib" id="myLib">${I("grid")}คลังรูปของฉัน <small>รูปที่เก็บไว้ · แยกตามหม้อ</small></button>
      <span class="lab my-l">${I("palette")}สีของฉัน</span>
      <div class="grid"><div class="colrow"><input type="color" data-myc="navy" value="${nav}"><span class="sub">สีหลัก</span></div><div class="colrow"><input type="color" data-myc="amber" value="${amb}"><span class="sub">สีเน้น</span></div></div>
      <div class="swatches">${THEME_PRESETS.map(([n, a, b]) => `<button class="swatch ${nav === a && amb === b ? "on" : ""}" data-mypre="${a}${b}" style="--a:${a};--b:${b}"><i></i>${n.replace(" (ค่าเริ่มต้น)", "")}</button>`).join("")}${P.navy || P.amber ? `<button class="ghost sm" data-myteam>ใช้สีของทีม</button>` : ""}</div>
      <span class="lab my-l">${I("expand")}ขนาดตัวอักษร / ปุ่ม</span><div class="seg segfit">${[90, 100, 110, 120, 130].map(v => `<button data-myscale="${v}" class="${sc === v ? "on" : ""}">${v}%</button>`).join("")}</div>
      <span class="lab my-l">${I("pen")}ฟอนต์</span>${seg("font", MY_FONT)}
      <div class="grid"><div><span class="lab my-l">${I("grid")}มุมโค้ง</span>${seg("radius", MY_RADIUS)}</div><div><span class="lab my-l">${I("list")}ความแน่นของหน้า</span>${seg("dense", MY_DENSE)}</div></div>
      <span class="lab my-l">${I("image")}พื้นหลัง</span><div class="my-bgs">${MY_BG.map(([v, l, css]) => `<button data-my="bg" data-v="${v}" class="${(P.bg || "") === v ? "on" : ""}"><i style="background:${css}"></i>${l}</button>`).join("")}</div>
      <span class="lab my-l">${I("user")}สีรูปโปรไฟล์</span><div class="my-avs">${MY_AV.map(c => `<button data-my="av" data-v="${c}" class="${(P.av || "") === c ? "on" : ""}" style="background:${c || "var(--amber)"}" aria-label="${c || "ค่าเริ่มต้น"}">${c ? "" : "A"}</button>`).join("")}</div>
      <div class="grid"><div><span class="lab my-l">${I("spark")}แอนิเมชัน</span>${seg("motion", [["", "เปิด"], ["off", "ปิด (ลื่นกว่าในเครื่องช้า)"]])}</div>
        <label class="f"><span class="lab my-l">${I("target")}หน้าแรกของฉัน</span><select id="myHome"><option value="">ตามค่าเริ่มต้นของทีม</option>${tabs.map(t => `<option value="${t.k}" ${P.home === t.k ? "selected" : ""}>${esc(t.label)}</option>`).join("")}</select></label></div>
      <div class="row" style="margin-top:16px"><button class="blk" id="myReset">${I("x")}กลับเป็นค่าเริ่มต้นทั้งหมด</button><button class="blk pri" data-close>${I("check")}เสร็จ</button></div>`;
      box.querySelectorAll("[data-close]").forEach(x => x.onclick = closeModal); sigWire(box.querySelector("#mySig")); };
    SIG.src = null; SIG.out = ""; SIG.loaded = false;
    draw();
    box.onclick = e => { const b = e.target.closest("button"); if (!b) return; const ds = b.dataset;
      if (ds.my) { mySet(ds.my, ds.v); draw(); }
      else if (ds.myscale) { mySet("scale", +ds.myscale === U.scale ? "" : +ds.myscale); draw(); }
      else if (ds.mypre) { mySet("navy", ds.mypre.slice(0, 7)); mySet("amber", ds.mypre.slice(7)); draw(); }
      else if (b.hasAttribute("data-myteam")) { mySet("navy", ""); mySet("amber", ""); draw(); }
      else if (b.id === "myLib") libOpen(false);
      else if (b.id === "mySga") sigAdminOpen();
      else if (b.id === "myReset") { MY.p = {}; mySet("x", ""); draw(); toast("กลับเป็นค่าเริ่มต้นแล้ว"); }
      else if (b.id === "myNameOk") { const v = box.querySelector("#myName").value.trim(); if (!v) return; S.user = v; setName(v); if (S.draft && !S.editingId) S.draft.by = v; $("#userBtn").textContent = initials(v); toast("บันทึกชื่อแล้ว"); draw(); } };
    box.oninput = e => { const t = e.target; if (t.dataset.myc) { mySet(t.dataset.myc, t.value); } };
    box.onchange = e => { const t = e.target; if (t.id === "myHome") mySet("home", t.value); };
  }, "mybox");
}
/* รายการปัญหา Retort ปัจจุบัน (อัปเดต 04/11/26) — เรียงตามลำดับที่ใช้หน้างาน */
const DEFAULT_CONFIG = {
  version: CFG_VERSION,
  categories: [
    { id: "c01", grp: "rec",   name: "DAS", active: true, causes: [], fields: [] },
    { id: "c02", grp: "power", name: "ไฟฟ้าดับ / ไฟตก", active: true, causes: ["ไฟฟ้าดับ", "ไฟตก"], fields: [] },
    { id: "c03", grp: "power", name: "ระบบ Retort หยุดทำงาน", active: true, causes: [], fields: [] },
    { id: "c04", grp: "steam", name: "Main สตีมตก", active: true, causes: [], fields: [{ key: "minSteam", label: "Main steam ต่ำสุด", unit: "psi" }] },
    { id: "c05", grp: "water", name: "น้ำ Cooling ไม่พอ", active: true, causes: [], fields: [] },
    { id: "c06", grp: "mech",  name: "ตะกร้าล้ม ก่อนหรือหลังฆ่าเชื้อ", active: true, causes: ["ตะกร้าไม่ลงล็อค", "ไม่ล็อคราง"], fields: [] },
    { id: "c07", grp: "steam", name: "ความดันแกว่ง", active: true, causes: ["Main ลมตก", "การควบคุมความดันภายในหม้อ"], fields: [{ key: "minAir", label: "ความดันลมต่ำสุด", unit: "bar" }] },
    { id: "c08", grp: "oper",  name: "ใช้ Program หรือเวลาฆ่าเชื้อผิด", active: true, causes: ["ใช้ Program ผิด", "ตั้งเวลาฆ่าเชื้อผิด"], fields: [] },
    { id: "c09", grp: "rec",   name: "กราฟขาดตอน", active: true, causes: [], fields: [] },
    { id: "c14", grp: "rec",   name: "กราฟหยุดเดิน", active: true, causes: [], fields: [] },
    { id: "c10", grp: "mech",  name: "ฝาหม้อรั่ว", active: true, causes: [], fields: [] },
    { id: "c11", grp: "temp",  name: "ช่วงฆ่าเชื้ออุณหภูมิสูงกว่าที่กำหนด", active: true, causes: [], fields: [{ key: "maxTemp", label: "อุณหภูมิสูงสุด", unit: "°C" }] },
    { id: "c12", grp: "temp",  name: "Come up เกิน", active: true, causes: [], fields: [] },
    { id: "c15", grp: "water", name: "Cooling ยืด (อุณหภูมิ/ความดัน)", active: true, causes: ["อุณหภูมิยืด", "ความดันยืด"], fields: [] },
    { id: "c13", grp: "oper",  name: "กดเลื่อนขั้นตอนผิด", active: true, causes: [], fields: [] },
    { id: "c16", grp: "temp",  name: "ฆ่าเชื้อไม่ครบ", active: true, causes: [], fields: [] },
    { id: "c17", grp: "power", name: "หน้าจอ PLC ดับ / error", active: true, causes: [], fields: [] },
    { id: "c18", grp: "steam", name: "ท่อสตีมรั่ว", active: true, causes: [], fields: [] },
    { id: "c19", grp: "water", name: "หัวสเปรย์เอียง / หัว Spray ตัน", active: true, causes: ["หัวสเปรย์เอียง", "หัว Spray ตัน"], fields: [] }
  ],
  retorts: [],
  updatedAt: 0
};
const UNKNOWN = "ยังไม่ทราบสาเหตุ";
/* หัวข้อเดิมที่ไม่อยู่ในรายการใหม่ — เก็บไว้ (ซ่อน) เพื่อให้ประวัติเก่ายังแสดงชื่อได้ */
const RETIRED = [{ id: "c_temp_pressure", grp: "steam", name: "อุณหภูมิหรือความดันตก", active: false, causes: [], fields: [] }];
/* สาเหตุตั้งต้นของรุ่นก่อน — ตัดออกเมื่ออัปเดตรายการ (สาเหตุที่ผู้ใช้เพิ่มเองยังอยู่) */
const OLD_DEFAULT_CAUSES = new Set(["ความดันแกว่ง", "ใช้ PG ผิด", "ฆ่าเชื้อเกิน", "Come up เกินเวลา", "Cooling อุณหภูมิยืด", "Cooling ความดันยืด",
  "แรงดัน steam จาก boiler ต่ำ", "เปิด steam หลายหม้อพร้อมกัน", "Valve ควบคุมผิดปกติ", "Sensor / เครื่องมือวัดผิดปกติ", "ปรับตั้งค่าผิด", UNKNOWN, "ไม่ทราบสาเหตุ"]);
function migrate(cfg) {
  cfg = cfg ? JSON.parse(JSON.stringify(cfg)) : JSON.parse(JSON.stringify(DEFAULT_CONFIG));
  renameRC(cfg); pf1Retorts(cfg);
  if ((cfg.version || 1) >= CFG_VERSION) return [cfg, false];
  const old = cfg.categories || [];
  const merged = DEFAULT_CONFIG.categories.map(d => {
    const n = JSON.parse(JSON.stringify(d)); const o = old.find(c => c.id === d.id);
    if (o) { n.causes = [...new Set([...d.causes, ...(o.causes || []).filter(c => !OLD_DEFAULT_CAUSES.has(c))])]; if (o.active === false) n.active = false; if ((o.fields || []).length && !d.fields.length) n.fields = o.fields; }
    return n;
  });
  RETIRED.forEach(r => { const o = old.find(c => c.id === r.id); if (o) merged.push({ ...o, ...r, active: false }); });
  old.forEach(o => { if (!merged.some(m => m.id === o.id)) merged.push({ grp: "other", ...o }); });
  cfg.categories = merged; cfg.version = CFG_VERSION; cfg.retorts = cfg.retorts || [];
  return [cfg, true];
}
/* ปรับบันทึกเก่าให้ตรงกับหัวข้อใหม่ (เฉพาะการแสดงผล ไม่แก้ข้อมูลบนเซิร์ฟเวอร์) */
const PRODUCT_TH = { "กระป๋อง": "Can", "ถ้วย": "Cup", "ถุง": "Pouch" };  // ชื่อสินค้าเดิม (ภาษาไทย) → ชื่อใหม่
function normItem(x) {
  if (x.category === "c12" && /cooling/i.test(x.cause || "")) { x.category = "c15"; x.cause = /ความดัน/.test(x.cause) ? "ความดันยืด" : "อุณหภูมิยืด"; }
  else if (x.category === "c07" && x.cause === "ความดันแกว่ง") x.cause = "Main ลมตก";
  else if (x.category === "c08" && x.cause === "ใช้ PG ผิด") x.cause = "ใช้ Program ผิด";
  // PF2 เปลี่ยนชื่อหม้อ RP → RC (บันทึกเก่าที่ไม่มีพื้นที่: ถือเป็น PF2 ถ้าไม่ใช่หม้อของ PF1)
  if (/^RP\d+$/.test(x.retort || "") && (x.plant === "PF2" || (!x.plant && !LEGACY_PF1.includes(x.retort)))) x.retort = toRC(x.retort);
  // รายการเก่าที่ยังเป็นวันที่ปฏิทิน (เซิร์ฟเวอร์จะแปลงให้ตอนเริ่ม) → แปลงในเครื่องด้วย กันแสดงผิดวัน
  if (x.product && PRODUCT_TH[x.product]) x.product = PRODUCT_TH[x.product];
  if (!x.bd && x.date && x.time) { if (hmMin(x.time) < hmMin(DAY_START)) x.date = addDays(x.date, -1); x.bd = 1; }
  return x;
}
/* PF2 เปลี่ยนชื่อหม้อจาก RP เป็น RC เลขเดิม (RP01 → RC01) · หม้อ PF1 เดิม (RP09, RP19–RP21) ยังเป็น RP
   LEGACY_PF1 ใช้แยกบันทึก/ค่าตั้งเก่าเท่านั้น (ที่ไม่ใช่ 4 หม้อนี้ = หม้อ PF2 → RC) */
const LEGACY_PF1 = ["RP09", "RP19", "RP20", "RP21"];
const retRange = (p, a, b, skip = []) => Array.from({ length: b - a + 1 }, (_, i) => a + i).filter(n => !skip.includes(n)).map(n => p + String(n).padStart(2, "0"));
/* หม้อ PF1 แบ่งเป็นกลุ่ม RP / RA / RS / RT (ไม่มี RS03, RT08) */
const PF1_RETORTS = [...retRange("RP", 1, 23), ...retRange("RA", 1, 4), ...retRange("RS", 1, 9, [3]), ...retRange("RT", 1, 10, [8])];
function pf1Retorts(cfg) {  // ค่าตั้งเดิมที่บันทึกหม้อ PF1 ไว้แล้ว: รวมชุดใหม่เข้าไป (จนกว่าเซิร์ฟเวอร์จะปรับให้ครั้งเดียว = pf1Retorts2)
  const pr = cfg.plantRetorts && typeof cfg.plantRetorts === "object" ? cfg.plantRetorts : null;
  if (!cfg.pf1Retorts2 && pr && Array.isArray(pr.PF1) && pr.PF1.length) pr.PF1 = [...new Set([...PF1_RETORTS, ...pr.PF1])];
}
const toRC = r => String(r || "").replace(/^RP(?=\d+$)/, "RC");
const toRCText = s => String(s || "").replace(/\bRP(?=\d)/g, "RC");
function renameRC(cfg) {
  const pr = cfg.plantRetorts && typeof cfg.plantRetorts === "object" ? cfg.plantRetorts : null;
  const pf1 = new Set(LEGACY_PF1);
  if (pr && Array.isArray(pr.PF2)) pr.PF2 = [...new Set(pr.PF2.map(toRC))];
  if (Array.isArray(cfg.retorts)) cfg.retorts = [...new Set(cfg.retorts.map(r => pf1.has(r) ? r : toRC(r)))];
}

