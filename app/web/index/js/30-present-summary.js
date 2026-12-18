/* ================= Present › สรุปภาพรวม: การ์ดจำนวนเคส · ยังไม่ปิด · ปิดแล้ว (รวมทุกพื้นที่ + แยกแต่ละพื้นที่) =================
   ใช้รายการชุดเดียวกับตาราง (ช่วงวันที่ · GMP/Process Control · ลูกค้า · ตัวกรองคอลัมน์) · เคส = รายการที่ "พบปัญหา" */
function prSumPct(k, n){ return n ? Math.round(k * 1000 / n) / 10 : 0; }
function prSumStat(L){ const ng = L.filter(isNG), n = ng.length, open = ng.filter(x => prState(x) === "wait").length; return {n, open, done: n - open}; }
function prSumBar(s){ const po = prSumPct(s.open, s.n), pd = s.n ? Math.round((100 - po) * 10) / 10 : 0;
  return `<div class="ps-bar" role="img" aria-label="ปิดแล้ว ${pd}% ยังไม่ปิด ${po}%"><i class="d" style="width:${pd}%"></i><i class="o" style="width:${po}%"></i></div>`; }
function prSumDeckName(d){ return d === "gmp" ? "GMP" : d === "retort" ? "Retort" : "Process Control"; }
function prDrawSum(L){
  document.documentElement.classList.remove("prlock");
  const T = prSumStat(L), zi = n => { const i = (CFG.zones || []).findIndex(z => z.name === n); return i < 0 ? 1e4 : i; };
  // จัดกลุ่มตามพื้นที่ (แยก GMP / Process Control / Retort)
  const G = new Map();
  L.forEach(x => { const k = (x.deck || "pc") + "|" + (x.zone || ""); if(!G.has(k)) G.set(k, {deck: x.deck || "pc", zone: x.zone || "", rows: []}); G.get(k).rows.push(x); });
  const dk = {gmp: 0, pc: 1, retort: 2};
  const Z = [...G.values()].map(g => Object.assign(g, prSumStat(g.rows)))
    .sort((a, b) => (dk[a.deck] ?? 3) - (dk[b.deck] ?? 3) || zi(a.zone) - zi(b.zone) || a.zone.localeCompare(b.zone, "th"));
  const big = (cls, ico, lbl, v, sub) => `<div class="ps-big ${cls}"><span class="ps-ic">${ic(ico, 20)}</span><small>${lbl}</small><b>${v}</b>${sub ? `<em>${sub}</em>` : ""}</div>`;
  const pct = (k, n) => n ? `${prSumPct(k, n)}%` : "–";
  const decks = [...new Set(Z.map(g => g.deck))];
  const zoneCard = g => `<button type="button" class="ps-zone${g.n ? "" : " zero"}" data-prsz="${esc(g.zone)}" title="แตะเพื่อดูรายการของพื้นที่นี้ในตาราง">
      <div class="psz-h"><b>${esc(g.zone || "(ไม่ระบุพื้นที่)")}</b><span>${g.n ? `${g.n} เคส` : "ไม่พบปัญหา"}</span></div>
      ${g.n ? `<div class="psz-r"><span class="o">ยังไม่ปิด <b>${g.open}</b> <small>${pct(g.open, g.n)}</small></span><span class="d">ปิดแล้ว <b>${g.done}</b> <small>${pct(g.done, g.n)}</small></span></div>${prSumBar(g)}` : `<div class="psz-r"><span class="muted-s">ตรวจแล้ว ${g.rows.length} รายการ · ปกติทั้งหมด</span></div>`}
    </button>`;
  $("#prBody").innerHTML = `<div class="ps-wrap">
    <div class="ps-head"><b>รวมทุกพื้นที่</b><span>${Z.length} พื้นที่ · ตามช่วงวันที่และตัวกรองด้านบน</span></div>
    <div class="ps-bigs">
      ${big("all", "list", "เคสทั้งหมด", T.n, "รายการที่พบปัญหา")}
      ${big("open", "hourglass", "ยังไม่ปิดเคส", T.open, `${pct(T.open, T.n)} ของเคสทั้งหมด`)}
      ${big("done", "check", "ปิดเคสแล้ว", T.done, `${pct(T.done, T.n)} ของเคสทั้งหมด`)}
    </div>
    ${T.n ? prSumBar(T) : ""}
    <div class="ps-head ps-h2"><b>แยกแต่ละพื้นที่</b><span>แตะการ์ดเพื่อดูรายการของพื้นที่นั้นในตาราง</span></div>
    ${decks.map(d => { const S = prSumStat(Z.filter(g => g.deck === d).flatMap(g => g.rows));
      return `<div class="ps-deck"><div class="ps-dh"><b>${prSumDeckName(d)}</b><span>${S.n} เคส · ยังไม่ปิด ${S.open} (${pct(S.open, S.n)}) · ปิดแล้ว ${S.done} (${pct(S.done, S.n)})</span></div>
        <div class="ps-grid">${Z.filter(g => g.deck === d).map(zoneCard).join("")}</div></div>`; }).join("")}
  </div>`;
  prFit();
}
$("#prBody").addEventListener("click", e => {
  const z = e.target.closest("[data-prsz]");
  if(z){ PR.cf = Object.assign({}, PR.cf || {}, {zone: new Set([z.dataset.prsz])}); PR.view = "table"; store.set("pc_prview", "table"); PR.lim = PR_LIM; prDraw(); window.scrollTo({top: 0, behavior: "smooth"}); }
});
/* Present สไลด์: ติ๊ก/ไม่ติ๊ก "เฉพาะหัวข้อลูกค้า" */
$("#prBody").addEventListener("change", e => {
  const c = e.target.closest("[data-prslcust]"); if(!c) return;
  PR.cust = c.checked ? "any" : ""; store.set("pc_prcust", PR.cust); $("#prCust").value = PR.cust; PR.pick = null; PR.lim = PR_LIM; prDraw();
});
