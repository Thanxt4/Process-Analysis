/* ---------- มุมมองตาราง (แบบ Excel) · จอคอมเริ่มเป็นตาราง มือถือเริ่มเป็นการ์ด · จำที่เลือกไว้ ---------- */
/* มุมมองกล่อง: 1 กล่อง = 1 หัวข้อปัญหา (ตามตัวกรองด้านบน) · แตะเพื่อขยายดูทุกครั้งที่พบ */
function lsBoxes(L) {
  const G = new Map(); L.forEach(x => { if (!G.has(x.category)) G.set(x.category, []); G.get(x.category).push(x); });
  const T = [...G.entries()].map(([c, arr]) => ({ c, arr: arr.slice().sort((a, b) => ((b.date || "") + (b.time || "")).localeCompare((a.date || "") + (a.time || ""))), n: arr.length }))
    .sort((a, b) => b.n - a.n || ((b.arr[0].date || "") + b.arr[0].time).localeCompare((a.arr[0].date || "") + a.arr[0].time));
  const lv = n => n >= 10 ? 4 : n >= 5 ? 3 : n >= 2 ? 2 : 1;
  const nHold = L.filter(x => x.impact === "hold").length, nRet = new Set(L.map(x => x.retort).filter(Boolean)).size;
  return `<div class="lb-sum"><span><b>${L.length}</b> ครั้ง</span><span><b>${T.length}</b> หัวข้อปัญหา</span><span><b>${nRet}</b> หม้อ</span>${nHold ? `<span class="h"><b>${nHold}</b> Hold</span>` : ""}</div>
    <div class="lb-grid">${T.map(t => { const c = catById(t.c), G2 = c ? grpOf(c) : null, on = S.lbOpen === t.c, top = t.arr[0];
      const rets = Object.entries(t.arr.reduce((m, x) => { if (x.retort) m[x.retort] = (m[x.retort] || 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]).slice(0, 3).map(r => r[0]).join(", ");
      const tile = `<button class="lb-t lv${lv(t.n)} ${on ? "on" : ""}" data-lbx="${esc(t.c)}" style="--gc:${G2 ? G2.color : "#64748b"}"><span class="gi">${I(G2 ? G2.icon : "alert")}</span>
        <em>${t.n}<small>ครั้ง</small></em><b>${esc(c ? c.name : "หัวข้อที่ถูกลบ")}</b><span class="mt">${esc(rets || "-")} · ล่าสุด ${esc(dmy(top.date))}</span></button>`;
      if (!on) return tile;
      return tile + `<div class="lb-x"><div class="lb-xh"><div><small>${esc(G2 ? G2.name : "")}</small><b>${esc(c ? c.name : "หัวข้อที่ถูกลบ")}</b></div><em>${t.n} ครั้ง</em><button class="ghost sm" data-lbx="${esc(t.c)}" aria-label="ย่อ">${I("x")}</button></div>
        ${t.arr.slice(0, 200).map(x => { const v = x.values || {};
          return `<button class="lb-o" data-lbitem="${esc(x.id)}"><div class="lb-oh"><b>${esc(dmy(x.date))} ${esc(x.time || "")}</b><span>กะ ${esc(x.shift || "")} · ${esc([x.plant, x.retort].filter(Boolean).join(" "))}${x.batch ? " · " + esc(x.batch) : ""}</span>
              <span class="kb ${kindOf(x) === "ir" ? "ir" : "gen"}">${kindOf(x) === "ir" ? "IR" + (v.ir_irno ? " " + esc(v.ir_irno) : "") : "ทั่วไป"}</span>${x.impact === "hold" ? `<span class="tag hold">${esc(holdTxt(x))}</span>` : ""}</div>
            ${causeText(x) ? `<div class="lb-kv"><b>สาเหตุ:</b> ${esc(causeText(x))}</div>` : ""}${x.action ? `<div class="lb-kv"><b>การแก้ไข:</b> ${esc(x.action)}</div>` : ""}
            ${x.detail ? `<div class="lb-kv mut">${esc(String(x.detail).slice(0, 300))}</div>` : ""}<small class="lb-by">บันทึก ${esc(x.by || "-")}${(x.photos || []).length ? ` · รูป ${x.photos.length}` : ""}</small></button>`; }).join("")}
        ${t.n > 200 ? `<p class="sub">แสดง 200 ครั้งล่าสุด · เลือกช่วงวันที่ให้แคบลง</p>` : ""}</div>`; }).join("")}</div>`;
}
const listLayout = () => S.f.layV2 && (S.f.layout === "table" || S.f.layout === "box") ? S.f.layout : "card";  // ค่าเริ่มต้น = แถวแบบรายการ IR
function xlsTable(L, cnt) {
  const f = S.f, dfs = detailFields().filter(x => !x.hide);
  const tx = v => esc(v ?? ""), pill = (c, t) => `<span class="tag ${c}">${t}</span>`;
  const cols = [
    ["วันที่", x => tx(dmy(x.date)), "", "date"], ["เวลา", x => tx(x.time)], ["กะ", x => tx(x.shift)],
    ["Plant", x => tx(x.plant), "", "plant"], ["หม้อ", x => tx(x.retort), "", "plant"], ["ปัญหา", x => tx(catName(x)), "wrap s", "cat"],
    ["สาเหตุ", x => tx(causeText(x)), "wrap"], ["การแก้ไข", x => tx(x.action), "wrap"],
    ...dfs.map(df => [df.label, x => { const v = detailVal(x, df); return v === "" || v == null ? "" : tx(df.key === "duration" ? fmtDur(v) : v); }, df.type === "textarea" ? "wrap" : df.type === "number" ? "num" : ""]),
    ["โปรแกรม", x => x.program ? tx(pgTxt(x.program)) : ""], ["ผลต่อสินค้า", x => x.impact === "hold" ? pill("hold", holdTxt(x)) : `<span class="mut">ไม่กระทบ</span>`],
    ["รูป", x => (x.photos || []).length ? `${I("camera")} ${x.photos.length}` : "", "num"], ["ผู้บันทึก", x => tx(x.by)],
    ["สถานะ", x => x.approvedBy ? pill("ok", `${I("check")} ${tx(x.approvedBy)}`) : pill("wait", "รออนุมัติ")]
  ];
  const sortOn = k => k && (k === "date" ? f.sort === "new" || f.sort === "old" : f.sort === k);
  const arrow = k => k === "date" ? (f.sort === "old" ? "▲" : "▼") : "▼";
  const vis = L, allOn = vis.length > 0 && vis.every(x => LSEL.has(x.id));
  const head = `<tr><th class="rn">#</th><th class="ck"><label class="lcb"><input type="checkbox" id="lsAll2" ${allOn ? "checked" : ""} aria-label="เลือกทั้งหมด"></label></th>${cols.map(([l, , cls, k]) => `<th class="${cls || ""} ${k ? "srt" : ""} ${sortOn(k) ? "on" : ""}" ${k ? `data-xs="${k}" title="แตะเพื่อเรียง"` : ""}>${esc(l)}${sortOn(k) ? ` <i>${arrow(k)}</i>` : ""}</th>`).join("")}</tr>`;
  let last = null; const grouped = f.sort === "plant" || f.sort === "cat";
  // ชื่อคอลัมน์ซ้ำใต้หัวกลุ่ม (เรียงตามวันที่: ซ้ำทุก 20 แถว) ให้เห็นชัดว่าแต่ละช่องคืออะไร
  const subHead = `<tr class="xh2" aria-hidden="true"><td class="rn"></td><td class="ck"></td>${cols.map(([l, , cls]) => `<td class="${(cls || "").replace(/\bwrap\b|\bs\b/g, "")}">${esc(l)}</td>`).join("")}</tr>`;
  const body = L.map((x, i) => { const g = GROUP_OF[f.sort](x);
    const gr = grouped && g !== last ? `<tr class="xg"><td class="rn"></td><td colspan="${cols.length + 1}"><b>${esc(g)}</b> <span>${cnt[g]} รายการ</span></td></tr>${subHead}`
      : !grouped && i && i % 20 === 0 ? subHead : ""; last = g;
    return gr + `<tr data-xid="${esc(x.id)}" class="${x.impact === "hold" ? "hold" : ""} ${LSEL.has(x.id) ? "sel" : ""}"><td class="rn">${i + 1}</td><td class="ck"><label class="lcb"><input type="checkbox" data-psel="${esc(x.id)}" ${LSEL.has(x.id) ? "checked" : ""} aria-label="เลือก"></label></td>${cols.map(([, fn, cls]) => { const v = fn(x); return `<td class="${cls || ""}" ${/wrap/.test(cls || "") ? `title="${String(v).replace(/<[^>]*>/g, "")}"` : ""}>${v}</td>`; }).join("")}</tr>`; }).join("");
  return `<div class="xls-wrap"><table class="xls"><thead>${head}</thead><tbody>${body}</tbody></table></div><p class="sub xls-hint">${I("info")} แตะแถวเพื่อดู/แก้ไข · แตะหัวคอลัมน์ วันที่ / Plant / หม้อ / ปัญหา เพื่อเรียง · ปุ่ม CSV เปิดใน Excel ได้</p>`;
}
/* แผงตัวกรอง/เรียงข้อมูล (เปิดจากปุ่มฟันเฟือง) — เลือกแล้วกด แสดงผล */
function openListFilter() {
  const T = { ...LIST_DEF, ...S.f };
  const draw = box => {
    const rets = listRets(T.plant); if (T.retort !== "all" && !rets.includes(T.retort)) T.retort = "all";
    const all0 = Object.values(S.items), n = listCount(T);
    box.innerHTML = `<div class="tm-h"><div><small>รายการปัญหา</small><h2>ตัวกรอง / เรียงข้อมูล</h2></div><button class="tm-x" data-close aria-label="ปิด">${I("x")}</button></div>
      <div class="mf">
        <span class="lab">${I("factory")}Plant</span><div class="chips">${["all", ...listPlants()].map(pl => `<button class="chip ${T.plant === pl ? "on" : ""}" data-mpl="${esc(pl)}">${pl === "all" ? "ทุก Plant" : esc(pl)}</button>`).join("")}</div>
        <label class="f"><span class="lab">${I("grid")}หม้อ</span><select id="mfRet"><option value="all">ทุกหม้อ${T.plant === "all" ? "" : ` (${esc(T.plant)})`}</option>${(() => { const opt = r => `<option value="${esc(r)}" ${T.retort === r ? "selected" : ""}>${esc(r)}</option>`, G = retGroups(rets);
          return G.length < 2 ? rets.map(opt).join("") : G.map(([k, L]) => `<optgroup label="${esc(k)} · ${L.length} หม้อ">${L.map(opt).join("")}</optgroup>`).join(""); })()}</select></label>
        <label class="f"><span class="lab">${I("calendar")}วันที่</span><select id="mfRange">${RANGE_OPTS.map(([v, l]) => `<option value="${v}" ${T.range === v ? "selected" : ""}>${l}</option>`).join("")}</select></label>
        ${T.range === "day" ? `<label class="f"><span class="lab">เลือกวันที่</span><input type="date" id="mfDay" value="${T.day || todayISO()}" max="${todayISO()}"></label>` : ""}
        ${T.range === "custom" ? `<div class="grid"><label class="f"><span class="lab">ตั้งแต่</span><input type="date" id="mfFrom" value="${T.from || ""}"></label><label class="f"><span class="lab">ถึง</span><input type="date" id="mfTo" value="${T.to || ""}"></label></div>` : ""}
        <label class="f"><span class="lab">${I("tag")}หัวข้อปัญหา</span><select id="mfCat"><option value="all">ทุกหัวข้อ</option>${S.config.categories.filter(c => !c.deleted || all0.some(x => x.category === c.id)).map(c => `<option value="${c.id}" ${T.cat === c.id ? "selected" : ""}>${esc(c.name)}${c.deleted ? " (ลบแล้ว)" : ""}</option>`).join("")}</select></label>
        <label class="f"><span class="lab">${I("list")}เรียงตาม</span><select id="mfSort">${SORTS.map(([v, l]) => `<option value="${v}" ${T.sort === v ? "selected" : ""}>${l}</option>`).join("")}</select></label>
      </div>
      <div class="row" style="margin-top:18px"><button class="blk" id="mfReset">${I("x")}ล้างตัวกรอง</button><button class="blk pri" id="mfApply">${I("check")}แสดง ${n} รายการ</button></div>`;
    box.querySelectorAll("[data-close]").forEach(x => x.onclick = closeModal);
  };
  modal("", box => {
    box.parentElement.classList.add("center"); draw(box);
    box.onclick = e => { const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.mpl) { T.plant = b.dataset.mpl; T.retort = "all"; draw(box); }
      else if (b.id === "mfReset") { Object.assign(T, LIST_DEF); draw(box); }
      else if (b.id === "mfApply") { Object.assign(S.f, T); lsSet("rt_filter", S.f); closeModal(); const y = window.scrollY; viewList(); window.scrollTo(0, y); } };
    box.onchange = e => { const t = e.target;
      if (t.id === "mfRet") T.retort = t.value;
      else if (t.id === "mfRange") { T.range = t.value; if (T.range === "custom" && !T.from) { T.from = addDays(todayISO(), -29); T.to = todayISO(); } if (T.range === "day" && !T.day) T.day = todayISO(); }
      else if (t.id === "mfDay") { if (t.value) T.day = t.value; }
      else if (t.id === "mfFrom" || t.id === "mfTo") { if (t.value) T[t.id === "mfFrom" ? "from" : "to"] = t.value; }
      else if (t.id === "mfCat") T.cat = t.value;
      else if (t.id === "mfSort") T.sort = t.value;
      draw(box); };
  }, "fsheet");
}
function showItem(id) {
  const x = S.items[id]; if (!x) return; const c = catById(x.category);
  const kv = (k, v) => v ? `<div class="hb" style="grid-template-columns:auto 1fr"><span class="n" style="color:var(--mute)">${k}</span><span class="v" style="font-weight:500;white-space:pre-wrap">${esc(v)}</span></div>` : "";
  const vals = (c?.fields || []).map(fl => x.values?.[fl.key] ? kv(fl.label, `${x.values[fl.key]} ${fl.unit || ""}`) : "").join("");
  modal(`<h2>${esc(itemTitle(x))}</h2><p class="sub" style="margin:2px 0 12px">${esc(c ? c.name : "")}${causeText(x) ? "" : " · ยังไม่ระบุสาเหตุ (กด แก้ไข เพื่อเพิ่มได้)"}</p>
    ${kv("วันเวลา", `${dmy(x.date)} ${x.time} กะ ${x.shift}`)}${kv("พื้นที่", x.plant)}${kv("หม้อ", x.retort)}${x.program ? `<div class="hb" style="grid-template-columns:auto 1fr"><span class="n" style="color:var(--mute)">โปรแกรม</span><span class="v" style="font-weight:500">${esc(x.program === PG_NONE ? "ไม่มี PG" : x.program)}${x.programDoc ? ` <small>(${esc(x.programDoc)})</small>` : ""}${x.programDoc && progByKey(x.programDoc + "#" + x.program) ? ` <button class="soft sm" id="mSpec" style="margin-left:6px">ดูค่าควบคุม</button>` : ""}</span></div>` : ""}
    ${(() => { const v = x.values || {}; return [["Process Deviation", v.ir_pd === "Y" ? ["ออก", v.ir_pdno, v.ir_pddate ? "วันที่ " + dmy(v.ir_pddate) : ""].filter(Boolean).join(" · ") : ""], ["รายละเอียด Process Deviation", v.ir_pd === "Y" ? v.ir_pdnote : ""], ["หมายเลข IR", v.ir_irno], ["NRFT?", v.ir_nrft], ["ตลาด", v.ir_market], ["โค๊ตผลิตภัณฑ์", v.ir_pcode], ["ไลน์", v.ir_line], ["Shot Code", v.ir_shot],
      ["วันผลิต / กะผลิต", v.ir_pdate ? `${dmy(v.ir_pdate)} ${v.ir_pshift || ""}` : ""], ["จำนวน (NRFT)", v.ir_qnrft], ["หมายเลขเครื่อง INK", v.ir_ink], ["การตัดสินใจดำเนินการ", v.ir_decision], ["หมายเลข Basket (BSK)", v.ir_bsk]].map(([k, val]) => kv(k, val)).join(""); })()}
    ${vals}${detailFields().map(df => kv(df.label, detailVal(x, df) ? (df.key === "duration" ? fmtDur(detailVal(x, df)) : detailVal(x, df)) : "")).join("")}${kv("การแก้ไข", x.action)}${kv("ผลต่อสินค้า", x.impact === "hold" ? holdTxt(x).replace(/^Hold/, "Hold สินค้า") : "ไม่กระทบ")}${kv("ลงนามผู้บันทึก", x.by)}${kindOf(x) !== "ir" ? "" : x.approvedBy
  ? `<div class="apprbox ok">${I("check")}<div><b>อนุมัติแล้ว · ${esc(x.approvedBy)}</b><small>${esc(fmtTs(x.approvedAt))}</small></div></div>`
  : `<div class="apprbox wait">${I("clock")}<div><b>รออนุมัติ</b><small>${S.role === "sup" ? "กดปุ่ม อนุมัติ ด้านล่าง" : "รอหัวหน้า (Supervisor) อนุมัติ"}</small></div></div>`}${(x.photos || []).length ? `<div class="photos" style="margin-top:12px">${x.photos.map(f => `<div class="ph"><img src="${thumbUrl(f)}" alt="" loading="lazy" decoding="async" data-mzoom="${esc(f)}"></div>`).join("")}</div>` : ""}
    ${S.role !== "sup" || kindOf(x) !== "ir" ? "" : x.approvedBy
      ? `<button class="blk" id="mUnappr" style="margin-top:16px">${I("x")}ยกเลิกอนุมัติ</button>`
      : `<button class="blk pri savebig" id="mAppr" style="margin-top:16px">${I("check")}อนุมัติ</button>`}
    ${kindOf(x) === "ir" ? `<button class="blk" id="mIR" style="margin-top:10px">${I("grid")}คัดลอกเป็นแบบฟอร์ม IR</button>` : ""}
    ${isRO() ? "" : `<div class="row" style="margin-top:10px">${S.role === "sup" ? `<button class="blk danger" id="mDel">${I("trash")}ลบ</button>` : ""}<button class="blk ${S.role === "sup" ? "" : "pri"}" id="mEdit">${I("pen")}แก้ไข</button></div>`}
    <button class="ghost blk" data-close style="margin-top:6px">ปิด</button>`, box => {
    const me = box.querySelector("#mEdit"); if (me) me.onclick = () => { closeModal(); openEdit(id); };
    const ap = box.querySelector("#mAppr"); if (ap) ap.onclick = () => approveItem(id, false);
    const un = box.querySelector("#mUnappr"); if (un) un.onclick = () => approveItem(id, true);
    box.querySelectorAll("[data-mzoom]").forEach(im => im.onclick = () => window.open(photoUrl(im.dataset.mzoom), "_blank"));
    if (box.querySelector("#mIR")) box.querySelector("#mIR").onclick = () => irCopyDlg([problemToIRG(groupOf(x))]);
    const sp = box.querySelector("#mSpec"); if (sp) sp.onclick = () => showSpec(x.programDoc + "#" + x.program, () => showItem(id));
    const dl = box.querySelector("#mDel"); if (dl) dl.onclick = () => confirmBox("ลบรายการนี้?", async () => { if (await deleteItem(id)) { toast("ลบแล้ว"); render(); } });
  });
}

