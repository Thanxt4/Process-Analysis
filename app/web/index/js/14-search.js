/* ---------- ค้นหาทุกอย่าง (ปุ่มแว่นขยาย / กด / บนคีย์บอร์ด) ---------- */
const SR = { q: "", data: null, f: "all", t: 0, seq: 0 };
const srRecent = () => { try{ return JSON.parse(store.get("pc_srrec", "[]")) || []; }catch{ return []; } };
function srMark(text, q){
  const ts = q.trim().split(/\s+/).filter(Boolean).map(t => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const raw = String(text || ""); if(!ts.length) return esc(raw);
  const re = new RegExp(`(${ts.sort((a, b) => b.length - a.length).join("|")})`, "gi");
  return raw.split(re).map((part, k) => k % 2 ? `<mark>${esc(part)}</mark>` : esc(part)).join("");
}
function srOpen(){ $("#srBg").classList.add("on"); document.body.style.overflow = "hidden"; srRender(); setTimeout(() => { $("#srIn").focus(); $("#srIn").select(); }, 50); }
function srClose(){ $("#srBg").classList.remove("on"); document.body.style.overflow = ""; }
async function srRun(){
  const q = $("#srIn").value.trim(); SR.q = q;
  if(!q){ SR.data = null; srRender(); return; }
  const my = ++SR.seq; $("#srOut").innerHTML = `<div class="srhint">กำลังค้นหา…</div>`;
  try{ const r = await api(`/api/search?q=${encodeURIComponent(q)}`); if(my !== SR.seq) return; SR.data = r; }catch(err){ $("#srOut").innerHTML = `<div class="srhint">ค้นหาไม่ได้: ${esc(err.message)}</div>`; return; }
  srRender();
}
function srRender(){
  const d = SR.data, q = SR.q;
  if(!d){ const rec = srRecent(); $("#srF").innerHTML = "";
    $("#srOut").innerHTML = `<div class="srhint">พิมพ์คำที่ต้องการค้นหา เช่น ชื่อหัวข้อ, ถังแดง, ชื่อผู้ตรวจ, PF2${rec.length ? `<div class="srrec">${rec.map(r => `<button type="button" data-srq="${esc(r)}">${esc(r)}</button>`).join("")}</div>` : ""}</div>`; return; }
  const G = [["items", "หัวข้อ Checklist"], ["subs", `ผลตรวจ (${d.days} วันล่าสุด)`], ["comments", "ความคิดเห็น"]];
  const n = Object.fromEntries(G.map(([k]) => [k, (d[k] || []).length])), tot = G.reduce((a, [k]) => a + n[k], 0);
  $("#srF").innerHTML = `<button type="button" data-srf="all" class="${SR.f === "all" ? "on" : ""}">ทั้งหมด<b>${tot}</b></button>` + G.filter(([k]) => n[k]).map(([k, l]) => `<button type="button" data-srf="${k}" class="${SR.f === k ? "on" : ""}">${l.replace(/ \(.*/, "")}<b>${n[k]}</b></button>`).join("");
  const row = {
    items: x => `<button type="button" class="srr" data-sr="item" data-a="${esc(x.id)}"><span class="b"><span class="t">${srMark(`${x.no} ${x.name}`, q)}</span><small>${esc(deckName(x.deck))} · ${srMark(x.zone, q)}${x.proc ? " · " + esc(x.proc) : ""}</small></span></button>`,
    subs: x => `<button type="button" class="srr" data-sr="sub" data-a="${esc(x.area_id)}" data-r="${esc(x.round)}" data-sid="${esc(x.sid)}">${x.thumb ? `<img src="${esc(x.thumb)}" loading="lazy" alt="">` : ""}<span class="b"><span class="t">${srMark(`${x.no} ${x.name}`, q)} <span class="pill ${x.status === "พบปัญหา" ? "ng" : x.status === NO_ACT ? "na" : "ok"}">${esc(x.status)}</span></span><small>${esc(x.zone)} · ${thDate(x.round)} · ${srMark(x.inspector, q)}${x.case_code ? ` · เคส ${srMark(x.case_code, q)}` : ""}${x.noti_no ? ` · Noti ${srMark(x.noti_no, q)}` : ""}</small>${x.text ? `<span class="x2">${srMark(x.text, q)}</span>` : ""}</span></button>`,
    followups: x => `<button type="button" class="srr" data-sr="fu" data-id="${esc(x.id)}"><span class="b"><span class="t">${srMark(x.title, q)} <span class="fu-st st-${x.status}">${FU_ST[x.status] || ""}</span></span><small>${esc(x.zone || "")}${x.owner ? " · ผู้รับผิดชอบ " + srMark(x.owner, q) : ""}${x.due ? " · กำหนด " + thDate(x.due) : ""}</small>${x.text ? `<span class="x2">${srMark(x.text, q)}</span>` : ""}</span></button>`,
    comments: x => `<button type="button" class="srr" data-sr="cm" data-a="${esc(x.area_id)}" data-r="${esc(x.round)}" data-sid="${esc(x.sid || "")}" data-cid="${esc(x.id)}"><span class="b"><span class="t">${esc(`${x.no} ${x.name}`)}</span><span class="x2"><b>${srMark(x.by, q)}</b> ${srMark(x.text, q)}</span><small>${esc(x.zone)} · ${cmAt(x.at)}</small></span></button>`
  };
  const html = G.filter(([k]) => n[k] && (SR.f === "all" || SR.f === k)).map(([k, l]) => `<div class="srg"><h4>${l} · ${n[k] >= (k === "subs" ? 60 : 30) ? `${n[k]} รายการล่าสุด (พิมพ์คำเพิ่มเพื่อให้แคบลง)` : n[k]}</h4>${(SR.f === "all" ? d[k].slice(0, 6) : d[k]).map(row[k]).join("")}${SR.f === "all" && n[k] > 6 ? `<button type="button" class="fu-more" data-srf="${k}">ดูทั้งหมด ${n[k]} รายการ ▾</button>` : ""}</div>`).join("");
  $("#srOut").innerHTML = tot ? html : `<div class="srhint">ไม่พบ "${esc(q)}"<br><small>ลองคำที่สั้นลง หรือสะกดแบบอื่น</small></div>`;
}
function srSave(){ const q = SR.q; if(!q) return; const L = [q, ...srRecent().filter(x => x !== q)].slice(0, 8); store.set("pc_srrec", JSON.stringify(L)); }
async function srGo(b){
  srSave(); const t = b.dataset.sr; srClose();
  if(t === "fu"){ document.querySelector('nav.tabs [data-tab="follow"]')?.click(); let x = FU.items.find(y => y.id === b.dataset.id);
    if(!x){ await loadFollowups(); x = FU.items.find(y => y.id === b.dataset.id); } if(x) fuOpen(x); else toast("ไม่พบเรื่องนี้ (อาจถูกลบไปแล้ว)", true); return; }
  const area = b.dataset.a; if(!findItem(area)){ toast("ไม่พบหัวข้อนี้ (อาจถูกลบไปแล้ว)", true); return; }
  await openSheet(area, b.dataset.r || CFG.current_round);
  const sid = b.dataset.sid, cid = b.dataset.cid;
  if(sid && cid) IG.open.add(sid);
  setTimeout(() => { if(cid) drawIg(); const el = (cid && document.querySelector(`[data-cid="${cid}"]`)) || (sid && document.querySelector(`.igc[data-igsid="${sid}"]`)?.closest(".sub"));
    if(el){ el.scrollIntoView({behavior: "smooth", block: "center"}); el.classList.add("flash"); setTimeout(() => el.classList.remove("flash"), 2000); } }, 600);
}
$("#srchBtn").onclick = srOpen;
$("#srX").onclick = srClose;
$("#srBg").addEventListener("click", e => { if(e.target.id === "srBg") srClose(); });
$("#srIn").addEventListener("input", () => { clearTimeout(SR.t); SR.f = "all"; SR.t = setTimeout(srRun, 250); });
$("#srIn").addEventListener("keydown", e => { if(e.key === "Enter"){ clearTimeout(SR.t); srRun(); srSave(); } if(e.key === "Escape") srClose(); });
$("#srF").addEventListener("click", e => { const b = e.target.closest("[data-srf]"); if(b){ SR.f = b.dataset.srf; srRender(); } });
$("#srOut").addEventListener("click", e => { const q = e.target.closest("[data-srq]"); if(q){ $("#srIn").value = q.dataset.srq; srRun(); return; }
  const f = e.target.closest("[data-srf]"); if(f){ SR.f = f.dataset.srf; srRender(); $("#srOut").scrollTop = 0; return; }
  const b = e.target.closest("[data-sr]"); if(b) srGo(b); });
document.addEventListener("keydown", e => { if(e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || "") && !$("#srBg").classList.contains("on")){ e.preventDefault(); srOpen(); } });

/* ---------- ค้นหาใน Dashboard: กรองกราฟ Top 10 · ตารางพบปัญหาบ่อย · % ตรวจแต่ละพื้นที่ · สถานะรายการ ---------- */
const dsHit = t => { const ws = dashQ.split(" ").filter(Boolean); const x = norm(t); return ws.every(w => x.includes(w)); };
function dashFilter(){
  const on = !!dashQ; let nItems = 0;
  const show = (el, v) => { if(el) el.hidden = !v; };
  document.querySelectorAll("#dashBox .hb-row[data-tr]").forEach(r => show(r, !on || dsHit(r.textContent)));
  document.querySelectorAll("#hmHot th.rh[data-tr]").forEach(th => show(th.closest("tr"), !on || dsHit(th.textContent)));
  const Z = (typeof HM !== "undefined" && HM && HM.zones) || [];
  const rows = [...document.querySelectorAll("#hmZones tbody tr")].filter(r => !r.classList.contains("grp"));
  rows.forEach((r, k) => { const z = Z[k]; const zHit = z && (dsHit(z.name) || (z.items || []).some(it => !it.extra && dsHit(`${it.no} ${it.name} ${it.proc || ""}`)));
    show(r, !on || zHit); });
  document.querySelectorAll("#hmItems details.hmz").forEach(d => {
    const zn = d.querySelector("summary b"), zHit = on && zn && dsHit(zn.textContent); let n = 0;
    d.querySelectorAll("tbody tr").forEach(tr => { const th = tr.querySelector("th"); const ok = !on || zHit || (th && dsHit(th.textContent)); show(tr, ok); if(on && ok) n++; });
    show(d, !on || n > 0); if(on && n){ d.open = true; nItems += n; }
  });
  // หัวกลุ่ม (Process Control / GMP) ที่ไม่มีอะไรเหลือ
  document.querySelectorAll("#hmItems .grp-h").forEach(h => { let el = h.nextElementSibling, any = false; while(el && !el.classList.contains("grp-h")){ if(!el.hidden) any = true; el = el.nextElementSibling; } show(h, !on || any); });
  const nt = $("#dashSearchNote"); nt.hidden = !on;
  if(on) nt.textContent = nItems ? `พบ ${nItems} หัวข้อที่ตรงกับ "${$("#dashSearch").value.trim()}" · ลบคำค้นเพื่อดูทั้งหมด` : `ไม่พบหัวข้อที่ตรงกับ "${$("#dashSearch").value.trim()}" ในช่วงนี้`;
}
{ let t = 0, t2 = 0; $("#dashSearch").addEventListener("input", e => { clearTimeout(t); t = setTimeout(() => { const was = !!dashQ; dashQ = norm(e.target.value); if(was !== !!dashQ || dashQ) renderHot(); dashFilter(); }, 200); });
  new MutationObserver(() => { clearTimeout(t2); t2 = setTimeout(() => { if(dashQ) dashFilter(); }, 40); }).observe($("#dashBox"), {childList: true, subtree: true}); }

