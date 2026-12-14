
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const toast = (m, err) => { const t = $("#toast"); t.textContent = m; t.className = "toast on" + (err ? " err" : ""); clearTimeout(t._h); t._h = setTimeout(() => t.className = "toast", 2600); };
const S = { users: [], depts: ["QC", "PD", "TP", "QM", "QA", "EN"], facs: ["ITC-SK", "ITC-SS"], f: "all", q: "" };
const facOf = u => u.factory || "ITC-SK";  // สังกัดโรงงาน (สมาชิกเดิม = ITC-SK)
const facTag = u => `<span class="fac ${facOf(u) === "ITC-SS" ? "ss" : "sk"}">${esc(facOf(u))}</span>`;
const facSel = v => `<select name="factory" required>${S.facs.map(d => `<option ${d === v ? "selected" : ""}>${d}</option>`).join("")}</select>`;
async function api(url, opt){ const r = await fetch(url, opt); const j = await r.json().catch(() => ({}));
  if(r.status === 401 && j.detail === "ADMIN_REQUIRED"){ showGate(); throw new Error("ต้องเข้าสู่ระบบ Admin"); }
  if(!r.ok) throw new Error(j.detail || "ไม่สำเร็จ"); return j; }
const jpost = (url, body, method = "POST") => api(url, {method, headers: {"Content-Type": "application/json"}, body: JSON.stringify(body)});
document.addEventListener("click", e => { const b = e.target.closest("[data-eye]"); if(!b) return; const i = document.getElementById(b.dataset.eye); i.type = i.type === "password" ? "text" : "password"; i.focus(); });
function showGate(){ $("#app").hidden = true; $("#gate").hidden = false; setTimeout(() => $("#gPw").focus(), 50); }
$("#gForm").onsubmit = async e => { e.preventDefault(); const b = $("#gGo"); b.disabled = true; b.innerHTML = `<span class="spin"></span>กำลังตรวจสอบ…`; $("#gErr").textContent = "";
  try{ await jpost("/api/uadmin/login", {password: $("#gPw").value}); $("#gPw").value = ""; await load(); }
  catch(err){ $("#gErr").textContent = err.message; $("#gPw").select(); }
  finally{ b.disabled = false; b.textContent = "เข้าสู่ระบบ Admin"; } };
$("#out").onclick = async () => { if(!confirm("ออกจากระบบ Admin?")) return; await fetch("/api/uadmin/logout", {method: "POST"}); showGate(); };
const COLORS = ["#2563eb", "#7c3aed", "#db2777", "#ea580c", "#16a34a", "#0891b2", "#4f46e5", "#b45309"];
const avColor = s => COLORS[[...String(s)].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
const ini = n => { const w = String(n).trim().split(/\s+/); return (w[0] || "?").slice(0, 2).toUpperCase(); };
const ago = ms => { if(!ms) return "ยังไม่เคยเข้า"; const m = Math.round((Date.now() - ms) / 6e4); return m < 60 ? "ใช้งานเมื่อสักครู่" : m < 1440 ? `${Math.round(m / 60)} ชม.ที่แล้ว` : m < 43200 ? `${Math.round(m / 1440)} วันที่แล้ว` : new Date(ms).toLocaleDateString("th-TH"); };
async function load(){
  const r = await api("/api/uadmin/users"); S.users = r.users; S.depts = r.depts || S.depts; S.facs = r.factories || S.facs;
  const first = $("#app").hidden; $("#gate").hidden = true; $("#app").hidden = false;
  if(first) showView(VIEW); else render();
}
function render(){
  const U = S.users, cnt = k => k === "all" ? U.length : k === "off" ? U.filter(u => !u.active).length : k.startsWith("fac:") ? U.filter(u => facOf(u) === k.slice(4)).length : U.filter(u => u.dept === k).length;
  $("#stats").innerHTML = [["all", "ทั้งหมด"], ...S.facs.map(d => ["fac:" + d, d]), ...S.depts.map(d => [d, d]), ["off", "ระงับ"]].map(([k, l]) => `<div class="st ${S.f === k ? "on" : ""}" data-f="${k}"><b>${cnt(k)}</b><span>${l}</span></div>`).join("");
  const q = S.q.trim().toLowerCase();
  const L = U.filter(u => (S.f === "all" || (S.f === "off" ? !u.active : S.f.startsWith("fac:") ? facOf(u) === S.f.slice(4) : u.dept === S.f)) && (!q || `${u.name} ${u.emp_id} ${facOf(u)}`.toLowerCase().includes(q)));
  $("#list").innerHTML = L.length ? `<div class="row head"><span></span><span>ชื่อ / รหัสพนักงาน</span><span>แผนก</span><span>สถานะ</span><span>ใช้งานล่าสุด</span><span>ผลตรวจ</span><span></span></div>` + L.map(u => `
    <div class="row ${u.active ? "" : "off"}" data-emp="${esc(u.emp_id)}">
      <div class="av" style="background:${avColor(u.name)}">${esc(ini(u.name))}</div>
      <div class="nm"><b>${esc(u.name)}</b><small>${esc(u.emp_id)} ${facTag(u)}</small></div>
      <div class="c-dp"><span class="dp ${esc(u.dept)}">${esc(u.dept)}</span></div>
      <div class="c-st"><span class="stt ${u.active ? "on" : "off"}">${u.active ? "ใช้งาน" : "ระงับ"}</span></div>
      <div class="c-seen mut">${ago(u.last_seen)}${u.devices ? ` · ${u.devices} เครื่อง` : ""}</div>
      <div class="c-subs mut">${u.subs} ครั้ง</div>
      <div class="c-meta mut">${u.active ? "" : "ระงับ · "}${ago(u.last_seen)} · ผลตรวจ ${u.subs} ครั้ง</div>
      <div class="acts"><button class="ab" data-a="edit">แก้ไข</button><button class="ab" data-a="pw">ตั้งรหัสใหม่</button>${u.devices ? `<button class="ab" data-a="kick">ออกทุกเครื่อง</button>` : ""}
        <button class="ab ${u.active ? "red" : ""}" data-a="toggle">${u.active ? "ระงับ" : "เปิดใช้"}</button><button class="ab red" data-a="del">ลบ</button></div>
    </div>`).join("") : `<div class="empty">${U.length ? "ไม่พบผู้ใช้ที่ค้นหา" : "ยังไม่มีผู้ใช้ · ผู้ใช้สมัครเองได้ที่หน้าหลัก หรือกด เพิ่มผู้ใช้"}</div>`;
}
function modal(html, wire){ $("#modal").innerHTML = `<div class="mbg"><form class="mbox" autocomplete="off">${html}</form></div>`; const f = $("#modal form");
  $("#modal .mbg").addEventListener("click", e => { if(e.target.classList.contains("mbg")) close(); }); f.querySelectorAll("[data-close]").forEach(b => b.onclick = close); wire(f); const i = f.querySelector("input"); if(i) setTimeout(() => i.focus(), 40); }
const close = () => $("#modal").innerHTML = "";
const deptSel = v => `<select name="dept" required>${S.depts.map(d => `<option ${d === v ? "selected" : ""}>${d}</option>`).join("")}</select>`;
const pwFld = (n, ph) => `<div class="fld" style="margin:0"><input type="password" name="${n}" id="f_${n}" placeholder="${ph}" minlength="6" required style="padding-left:14px"><button type="button" class="eye" data-eye="f_${n}" aria-label="แสดงรหัส"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg></button></div>`;
const submit = (f, fn) => f.onsubmit = async e => { e.preventDefault(); const b = f.querySelector(".pri,.danger"); if(b) b.disabled = true; try{ await fn(new FormData(f)); close(); await load(); }catch(err){ toast(err.message, true); if(b) b.disabled = false; } };
$("#addBtn").onclick = () => modal(`<h2>เพิ่มผู้ใช้</h2><p class="mut">ผู้ใช้เปลี่ยนรหัสผ่านเองได้ภายหลัง (ผ่านหัวหน้า/Admin)</p>
  <label class="lab">ชื่อ</label><input name="name" required maxlength="60"><label class="lab">รหัสพนักงาน</label><input name="emp_id" required maxlength="20" autocapitalize="off">
  <label class="lab">สังกัดโรงงาน</label>${facSel("ITC-SK")}<label class="lab">แผนก</label>${deptSel("QC")}<label class="lab">รหัสผ่านเริ่มต้น</label>${pwFld("password", "อย่างน้อย 6 ตัว")}
  <div class="mrow"><button type="button" data-close>ยกเลิก</button><button class="pri" type="submit">เพิ่มผู้ใช้</button></div>`,
  f => submit(f, async fd => { await jpost("/api/uadmin/users", Object.fromEntries(fd)); toast("เพิ่มผู้ใช้แล้ว"); }));
$("#stats").addEventListener("click", e => { const c = e.target.closest("[data-f]"); if(c){ S.f = c.dataset.f; render(); } });
$("#q").addEventListener("input", e => { S.q = e.target.value; render(); });
$("#list").addEventListener("click", async e => {
  const b = e.target.closest("[data-a]"); if(!b) return; const emp = b.closest("[data-emp]").dataset.emp, u = S.users.find(x => x.emp_id === emp), url = `/api/uadmin/users/${encodeURIComponent(emp)}`;
  if(b.dataset.a === "edit") modal(`<h2>แก้ไขผู้ใช้</h2><p class="mut">${esc(u.name)} · ${esc(u.emp_id)}</p><label class="lab">รหัสพนักงาน</label><input name="emp_id" value="${esc(u.emp_id)}" required minlength="2" maxlength="20" pattern="[A-Za-z0-9._\\-]{2,20}" title="ตัวอักษรอังกฤษ ตัวเลข . _ - (2–20 ตัว)" autocapitalize="off" autocomplete="off"><label class="lab">ชื่อ</label><input name="name" value="${esc(u.name)}" required maxlength="60"><label class="lab">สังกัดโรงงาน</label>${facSel(facOf(u))}<label class="lab">แผนก</label>${deptSel(u.dept)}
      <div class="mrow"><button type="button" data-close>ยกเลิก</button><button class="pri" type="submit">บันทึก</button></div>`, f => submit(f, async fd => { await jpost(url, Object.fromEntries(fd)); toast("บันทึกแล้ว"); }));
  else if(b.dataset.a === "pw") modal(`<h2>ตั้งรหัสผ่านใหม่</h2><p class="mut">${esc(u.name)} · ${esc(u.emp_id)} · จะออกจากระบบทุกเครื่องของคนนี้</p>${pwFld("password", "รหัสผ่านใหม่ อย่างน้อย 6 ตัว")}
      <div class="mrow"><button type="button" data-close>ยกเลิก</button><button class="pri" type="submit">ตั้งรหัสใหม่</button></div>`, f => submit(f, async fd => { await jpost(url, {password: fd.get("password")}); toast("ตั้งรหัสผ่านใหม่แล้ว"); }));
  else if(b.dataset.a === "kick"){ if(!confirm(`ให้ ${u.name} ออกจากระบบทุกเครื่อง?`)) return; try{ await jpost(url, {logout: true}); toast("ออกจากระบบทุกเครื่องแล้ว"); await load(); }catch(err){ toast(err.message, true); } }
  else if(b.dataset.a === "toggle"){ if(!confirm(`${u.active ? "ระงับ" : "เปิดใช้"}บัญชี ${u.name}?`)) return; try{ await jpost(url, {active: !u.active}); toast(u.active ? "ระงับบัญชีแล้ว" : "เปิดใช้บัญชีแล้ว"); await load(); }catch(err){ toast(err.message, true); } }
  else if(b.dataset.a === "del") modal(`<h2>ลบผู้ใช้</h2><p class="mut">ลบบัญชี <b>${esc(u.name)}</b> (${esc(u.emp_id)}) · ผลตรวจที่เคยส่งยังอยู่ครบ · ถ้าแค่ไม่ให้ใช้งาน แนะนำ "ระงับ" แทน</p>
      <div class="mrow"><button type="button" data-close>ยกเลิก</button><button class="danger" type="submit">ลบผู้ใช้</button></div>`, f => submit(f, async () => { await api(url, {method: "DELETE"}); toast("ลบผู้ใช้แล้ว"); }));
});
/* ---------- แท็บของหน้า Admin ---------- */
const VIEWS = { mon: "ภาพรวมระบบ", users: "จัดการผู้ใช้", site: "ตั้งค่าหน้าบ้าน" };
let VIEW = localStorage.getItem("adm_view") || "mon"; if(!VIEWS[VIEW]) VIEW = "mon";
function showView(v){
  VIEW = v; localStorage.setItem("adm_view", v); $("#vTitle").textContent = VIEWS[v];
  document.querySelectorAll("#vtabs button").forEach(b => b.classList.toggle("on", b.dataset.v === v));
  Object.keys(VIEWS).forEach(k => $("#v-" + k).hidden = k !== v);
  if(v === "mon") loadMon(); else if(v === "site") loadSiteCfg(); else if(v === "users") render();
  window.scrollTo(0, 0);
}
$("#vtabs").addEventListener("click", e => { const b = e.target.closest("[data-v]"); if(b){ if(VIEW === "site" && SITE.dirty && !confirm("ยังไม่ได้บันทึกการตั้งค่า ออกจากหน้านี้?")) return; SITE.dirty = false; showView(b.dataset.v); } });

/* ---------- ภาพรวมระบบ (อัปเดตทุก 30 วินาที) ---------- */
const fmtB = n => n >= 1e9 ? (n / 1e9).toFixed(1) + " GB" : n >= 1e6 ? (n / 1e6).toFixed(1) + " MB" : Math.round(n / 1e3) + " KB";
const upTxt = ms => { const m = Math.floor(ms / 6e4), d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60); return d ? `${d} วัน ${h} ชม.` : h ? `${h} ชม. ${m % 60} นาที` : `${m} นาที`; };
const TH_M = ["ม.ค.","ก.พ.","มี.ค.","เม.ย.","พ.ค.","มิ.ย.","ก.ค.","ส.ค.","ก.ย.","ต.ค.","พ.ย.","ธ.ค."];
const thD = iso => { const [y, m, d] = iso.split("-").map(Number); return `${d} ${TH_M[m - 1]} ${y + 543}`; };
async function loadMon(){
  let M; try{ M = await api("/api/uadmin/monitor"); }catch(err){ $("#mon").innerHTML = `<div class="empty">${esc(err.message)}</div>`; return; }
  const R = M.round_stats, F = M.followups, T = M.retort, V = M.server, ng = R.subs ? Math.round(R.ng / R.subs * 100) : 0;
  const mk = (lab, val, sub, c, cls = "") => `<div class="mk ${cls}" style="--c:${c}"><small>${lab}</small><b>${val}</b><span>${sub}</span></div>`;
  const used = V.disk_total ? (V.disk_total - V.disk_free) / V.disk_total * 100 : 0;
  const off = Object.entries({...M.site.tabs, ...M.site.feats}).filter(([, v]) => v === false).length;
  $("#mon").innerHTML = `
    <div class="sec-h"><h2>รอบ ${thD(M.round)}</h2><small>ตัดรอบ ${esc(M.cutoff)} น. · อัปเดต ${new Date(M.now).toLocaleTimeString("th-TH", {hour: "2-digit", minute: "2-digit", second: "2-digit"})}</small></div>
    <div class="mgrid">
      ${mk("ออนไลน์ตอนนี้", M.online.length, `ผู้ใช้ทั้งหมด ${M.users.active}/${M.users.total} · ใช้ใน 7 วัน ${M.users.active7}`, "#16a34a", M.online.length ? "ok" : "")}
      ${mk("ผลตรวจรอบนี้", R.subs, `ผู้ตรวจ ${R.inspectors} คน · หัวข้อทั้งหมด ${R.items}`, "#2563eb")}
      ${mk("พบปัญหารอบนี้", R.ng, `${ng}% ของผลตรวจ · คอมเมนต์ ${R.comments}`, "#dc2626", R.ng ? "bad" : "ok")}
      ${mk("เรื่องที่ต้องติดตาม (ค้าง)", F.open, `เกินกำหนด ${F.over} · ด่วน ${F.urgent}`, "#f59e0b", F.over ? "bad" : "")}
      ${mk("ปัญหา Retort วันนี้", T.today, `ทั้งหมด ${T.all} รายการ`, "#7c3aed", T.today ? "bad" : "")}
      ${mk("รอบหม้อที่กรอกวันนี้", T.cycles, `${T.runs_rows} ช่อง (หม้อ × กะ)`, "#0891b2")}
      ${mk("Retort Survey", T.surveys, "แบบฟอร์มที่บันทึกไว้", "#475569")}
      ${mk("ฟีเจอร์ที่ปิดอยู่", off, off ? "ดู/แก้ที่แท็บ ตั้งค่าหน้าบ้าน" : "เปิดครบทุกฟีเจอร์", "#64748b")}
    </div>
    <div class="cols2" style="margin-top:12px">
      <div class="card"><div class="sec-h" style="margin-top:0"><h2>ใครออนไลน์</h2><small>ใช้งานภายใน 3 นาที</small></div>
        ${M.online.length ? M.online.map(u => `<div class="onl-r"><div class="av" style="background:${avColor(u.name)}">${esc(ini(u.name))}</div><b>${esc(u.name)}</b><span class="dp ${esc(u.dept)}">${esc(u.dept)}</span><span class="dot"></span></div>`).join("") : `<div class="mut">ไม่มีใครออนไลน์ตอนนี้</div>`}</div>
      <div class="card"><div class="sec-h" style="margin-top:0"><h2>ผลตรวจล่าสุด</h2><small>15 รายการล่าสุด</small></div>
        ${M.recent.length ? M.recent.map(r => `<div class="act-r"><span class="tm">${esc((r.created_at || "").slice(11, 16))}</span><div class="tt"><b>${esc(r.title)}</b><small>${esc(r.zone)} · ${esc(r.inspector)}${r.round_date !== M.round ? ` · รอบ ${thD(r.round_date)}` : ""}</small></div>
          <span class="pill ${r.status === "พบปัญหา" ? "ng" : r.status === "ปกติ" ? "ok" : "na"}">${esc(r.status)}</span></div>`).join("") : `<div class="mut">ยังไม่มีผลตรวจ</div>`}</div>
    </div>
    <div class="card"><div class="sec-h" style="margin-top:0"><h2>เซิร์ฟเวอร์</h2><small>${esc(V.data_dir)}</small></div>
      <div class="srv"><div><span>เปิดมาแล้ว</span><b>${upTxt(M.now - V.started)}</b></div><div><span>ฐานข้อมูล</span><b>${fmtB(V.db_bytes)}</b></div>
        <div><span>รูปภาพ</span><b>${fmtB(V.uploads_bytes)} · ${V.uploads_files.toLocaleString()} ไฟล์</b></div><div><span>พื้นที่ว่างในดิสก์</span><b>${fmtB(V.disk_free)} / ${fmtB(V.disk_total)}</b></div></div>
      <div class="bar2" title="ใช้ไปแล้ว ${Math.round(used)}%"><i style="width:${used.toFixed(1)}%"></i></div>
      <div class="mut" style="margin-top:4px">ใช้ดิสก์ไปแล้ว ${Math.round(used)}%${used > 90 ? " · ใกล้เต็ม ควรย้ายรูปเก่าไปคลัง" : ""}</div></div>`;
}
setInterval(() => { if(VIEW === "mon" && !document.hidden && !$("#app").hidden) loadMon(); }, 30000);

/* ---------- ตั้งค่าหน้าบ้าน ---------- */
const SITE = { cur: null, dirty: false };
const TAB_L = { form: ["กรอกฟอร์ม", "หน้าบันทึกผลตรวจ"], check: ["Checklist", "สถานะการตรวจของแต่ละพื้นที่ · สรุปที่ยังไม่ส่ง"], follow: ["เรื่องที่ต้องติดตาม", "รายการเรื่องค้าง · ตอบสาเหตุ/การแก้ไข"], slides: ["สไลด์", "ดาวน์โหลด/สร้างสไลด์"] };
const FEAT_L = { bell: ["กระดิ่งแจ้งเตือน", "หน้าหลัก และหน้า Retort"], online: ["ปุ่ม \"ออนไลน์\" (ดูว่าใครออนไลน์)", "หน้าหลัก และหน้า Retort"], search: ["ปุ่มค้นหา", "ค้นหาทุกอย่างในหน้าหลัก"],
  comments: ["ถาม-ตอบ / คอมเมนต์ใต้ผลตรวจ", "ซ่อนกล่องคอมเมนต์และป้ายถาม-ตอบ"], followbtn: ["ปุ่ม \"＋ ติดตาม\"", "ปุ่มเพิ่มผลตรวจไปเรื่องที่ต้องติดตาม"],
  retort: ["หน้า Retort Analysis", "ปิดแล้ว: ซ่อนการ์ด Retort ในหน้าหลัก และหน้า Retort จะขึ้นว่าปิดชั่วคราว"], install: ["ปุ่ม \"ติดตั้งแอป\"", "ปุ่มติดตั้งบนมือถือ"], chat: ["แชทชุมชน (Community)", "ปุ่มแชทมุมขวาล่าง ในหน้าหลักและหน้า Retort · ปิดแล้วข้อความเดิมยังอยู่"] };
const RT_TAB_L = [["list", "รายการ"], ["log", "บันทึก"], ["pd", "Process Deviation"], ["survey", "Survey"], ["analyze", "วิเคราะห์"], ["pcgmp", "ผลตรวจ PC / GMP"], ["runs", "รอบหม้อ"],
  ["board", "Dashboard"], ["ai", "AI"], ["progs", "โปรแกรม"], ["settings", "ตั้งค่า"], ["ui", "ปรับแต่ง"]];
const RT_DEPTS = ["QC", "PD", "TP", "EN"];
const rtRow = (c, k, l) => { const n = RT_DEPTS.filter(d => (c.rt_hide[d] || []).includes(k)).length;
  return `<div class="rth"><div class="tx"><b>${esc(l)}</b><small>${n ? `ซ่อนจาก ${n === RT_DEPTS.length ? "ทุกแผนก" : RT_DEPTS.filter(d => (c.rt_hide[d] || []).includes(k)).join(", ")}` : "แสดงทุกแผนก"}</small></div>
    <div class="rth-d">${RT_DEPTS.map(d => `<button type="button" data-rth="${k}" data-d="${d}" class="${(c.rt_hide[d] || []).includes(k) ? "on" : ""}" title="${(c.rt_hide[d] || []).includes(k) ? "ซ่อนอยู่ · แตะเพื่อแสดง" : "แตะเพื่อซ่อน"}">${d}</button>`).join("")}
    <button type="button" data-rth="${k}" data-d="*" class="all">${n === RT_DEPTS.length ? "แสดงทั้งหมด" : "ซ่อนทุกแผนก"}</button></div></div>`; };
const TONES = [["info", "แจ้งข่าว (ฟ้า)"], ["warn", "เตือน (เหลือง)"], ["bad", "สำคัญ (แดง)"], ["ok", "ปกติ (เขียว)"]];
async function loadSiteCfg(){ try{ SITE.cur = await api("/api/uadmin/site"); SITE.dirty = false; drawSite(); }catch(err){ $("#site").innerHTML = `<div class="empty">${esc(err.message)}</div>`; } }
function drawSite(){
  const c = SITE.cur, sw = (grp, k, L) => `<label class="tg"><div class="tx"><b>${esc(L[0])}</b><small>${esc(L[1])}</small></div><span class="sw"><input type="checkbox" data-g="${grp}" data-k="${k}" ${c[grp][k] ? "checked" : ""}><i></i></span></label>`;
  $("#site").innerHTML = `
    <div class="sec-h"><h2>แถบในหน้าหลัก</h2><small>ปิดแล้วแถบนั้นจะไม่แสดงในทุกเครื่อง (ภายใน 2 นาที หรือเมื่อรีเฟรช)</small></div>
    <div class="card">${Object.keys(TAB_L).map(k => sw("tabs", k, TAB_L[k])).join("")}</div>
    <div class="sec-h"><h2>ซ่อนแถบในหน้า Retort Analysis</h2><small>เลือกแผนกที่จะซ่อน (สีแดง = ซ่อน) · มีผลกับทุกบัญชีของแผนกนั้น</small></div>
    <div class="card" id="rtHide">${RT_TAB_L.map(([k, l]) => rtRow(c, k, l)).join("")}</div>
    <div class="sec-h"><h2>ฟีเจอร์</h2><small>เปิด/ปิดได้ทันที ข้อมูลไม่หาย</small></div>
    <div class="card">${Object.keys(FEAT_L).map(k => sw("feats", k, FEAT_L[k])).join("")}</div>
    <div class="sec-h"><h2>ประกาศแถบบน</h2><small>แสดงใต้หัวหน้าหลัก และหน้า Retort</small></div>
    <div class="card bnr"><label class="tg" style="padding-top:0"><div class="tx"><b>แสดงประกาศ</b><small>เช่น แจ้งปิดปรับปรุงระบบ แจ้งเปลี่ยนขั้นตอน</small></div><span class="sw"><input type="checkbox" id="bnOn" ${c.banner.on ? "checked" : ""}><i></i></span></label>
      <textarea id="bnTx" maxlength="300" placeholder="ข้อความประกาศ (ไม่เกิน 300 ตัวอักษร)">${esc(c.banner.text)}</textarea>
      <div class="tones">${TONES.map(([v, l]) => `<button type="button" data-tone="${v}" class="${c.banner.tone === v ? "on" : ""}">${l}</button>`).join("")}</div>
      <div class="prev ${c.banner.tone}" id="bnPrev">${esc(c.banner.text || "ตัวอย่างประกาศ")}</div></div>
    <div class="savebar"><span class="mut" id="siteSt">${c.updated_at ? `บันทึกล่าสุด ${new Date(c.updated_at).toLocaleString("th-TH")}` : "ยังไม่เคยแก้ไข · ใช้ค่าเริ่มต้น (เปิดทุกอย่าง)"}</span><button class="pri" id="siteSave" disabled>บันทึกการตั้งค่า</button></div>`;
}
const siteDirty = () => { SITE.dirty = true; $("#siteSave").disabled = false; $("#siteSt").textContent = "ยังไม่ได้บันทึก"; };
$("#site").addEventListener("change", e => { const t = e.target, c = SITE.cur; if(!c) return;
  if(t.dataset.g){ c[t.dataset.g][t.dataset.k] = t.checked; if(t.dataset.g === "tabs" && !Object.values(c.tabs).some(Boolean)){ t.checked = true; c.tabs[t.dataset.k] = true; toast("ต้องเปิดอย่างน้อย 1 แถบ", true); return; } siteDirty(); }
  else if(t.id === "bnOn"){ c.banner.on = t.checked; siteDirty(); } });
$("#site").addEventListener("input", e => { if(e.target.id === "bnTx" && SITE.cur){ SITE.cur.banner.text = e.target.value; $("#bnPrev").textContent = e.target.value || "ตัวอย่างประกาศ"; siteDirty(); } });
$("#site").addEventListener("click", async e => { const b = e.target.closest("button"); if(!b || !SITE.cur) return;
  if(b.dataset.rth){ const H = SITE.cur.rt_hide, k = b.dataset.rth, has = d => (H[d] || []).includes(k), set = (d, on) => { H[d] = (H[d] || []).filter(x => x !== k); if(on) H[d].push(k); };
    if(b.dataset.d === "*"){ const all = RT_DEPTS.every(has); RT_DEPTS.forEach(d => set(d, !all)); } else set(b.dataset.d, !has(b.dataset.d));
    const L = RT_TAB_L.find(x => x[0] === k); b.closest(".rth").outerHTML = rtRow(SITE.cur, k, L[1]); siteDirty(); return; }
  if(b.dataset.tone){ SITE.cur.banner.tone = b.dataset.tone; document.querySelectorAll("[data-tone]").forEach(x => x.classList.toggle("on", x === b)); $("#bnPrev").className = "prev " + b.dataset.tone; siteDirty(); }
  else if(b.id === "siteSave"){ b.disabled = true; try{ SITE.cur = await jpost("/api/uadmin/site", SITE.cur); SITE.dirty = false; drawSite(); toast("บันทึกการตั้งค่าแล้ว · ทุกเครื่องจะเห็นภายใน 2 นาที"); }catch(err){ b.disabled = false; toast(err.message, true); } } });
addEventListener("beforeunload", e => { if(SITE.dirty){ e.preventDefault(); e.returnValue = ""; } });
(async () => { try{ const r = await fetch("/api/uadmin/me"); const j = await r.json(); if(j.admin) await load(); else showGate(); }catch{ showGate(); } })();
