/* ---------- Present (โหมดสไลด์): สรุปรายพื้นที่ ต่อจากหน้าปก ----------
   ตาราง หัวข้อ × วัน แบบเดียวกับ Dashboard "จุดที่พบปัญหาบ่อย" · ทุกพื้นที่ (PF1, PF2, ...) เรียงต่อกันในหน้าเดียว เลื่อนลงเพื่อดูพื้นที่ถัดไป
   แถบชื่อพื้นที่ด้านบน (ค้างไว้ตอนเลื่อน) กดเพื่อข้ามไปพื้นที่นั้น
   ช่วงวันที่ + ลูกค้า + หมวด (Process Control / GMP) ตามตัวกรองของ Present · ไม่รวมวันอาทิตย์
   แสดงทุกหัวข้อที่พบปัญหา (เรียงตาม %) */
async function prOvLoad(L){
  if(!CFG) return [];
  const days = [...new Set(L.map(y => y.round))].sort();
  let {start, end} = prRangeOf();
  if(PR.pend && days.length){ start = days[0]; end = days[days.length - 1]; }  // โหมดค้างปิดเคส: ช่วงตามเรื่องที่มี
  if(end > CFG.current_round) end = CFG.current_round;
  if(daysBetween(start, end) > 61) start = shiftDay(end, -61);  // ตารางรายวันยาวสุด ~2 เดือน
  if(start > end) start = end;
  const cq = prCustQ() ? "&cust=" + encodeURIComponent(prCustQ()) : "";
  let H; try{ H = await api(`/api/heatmap?start=${start}&end=${end}${cq}`); }catch{ return []; }
  // ตัดวันอาทิตย์ออก (เหมือน Dashboard)
  const keep = H.rounds.map((r, i) => [r, i]).filter(([r]) => new Date(r + "T00:00:00").getDay() !== 0).map(([, i]) => i);
  const pick = a => keep.map(i => (a || [])[i]);
  const R = pick(H.rounds), K = R.length;
  if(!K) return [];
  const sum = a => a.reduce((x, y) => x + (y || 0), 0);
  const rng = R[0] === R[K - 1] ? thDate(R[0]) : `${thDate(R[0])} – ${thDate(R[K - 1])}`;
  const decks = DECK_LIST.filter(d => d.key !== "retort" && (PR.deck === "all" || PR.deck === d.key));
  const groups = [];
  decks.forEach(dk => {
    const zs = H.zones.filter(z => deckOf(z) === dk.key && z.items.some(it => !it.extra)).sort((a, b) => plantRank(a) - plantRank(b));
    [...new Set(zs.map(z => plantOf(z).p))].forEach(p => {
      const rows = [];
      zs.filter(z => plantOf(z).p === p).forEach(z => z.items.filter(it => !it.extra).forEach(it => {
        const codes = pick(it.codes), counts = pick(it.counts), ngs = pick(it.ngs || []).map(n => n || 0);
        const cnt = sum(counts), ng = sum(ngs);
        rows.push({z, it, codes, cnt, ng, p: cnt ? ng / cnt : 0, rg: regWeek(ngs, counts)});
      }));
      if(!rows.length) return;
      const real = rows.filter(r => !r.it.pilot), zc = sum(real.map(r => r.cnt)), zn = sum(real.map(r => r.ng));
      const hot = rows.filter(r => r.ng).sort((a, b) => (b.p - a.p) || (b.ng - a.ng));
      const okN = rows.filter(r => !r.ng && r.cnt).length, noN = rows.filter(r => !r.cnt).length;
      groups.push({deck: dk.key, deckName: dk.name, plant: p, zc, zn, nHot: hot.length, okN, noN, rows: hot});
    });
  });
  groups.forEach((g, k) => { g.no = k + 1; });
  return groups.length ? [{R, rng, groups, title: `สรุปรายพื้นที่ · ${groups.length} พื้นที่`}] : [];
}
function prOvGrp(g, R){
  const cur = CFG.current_round, ac = HOT_AC[(g.no - 1) % 7];
  const head = `<thead><tr><th class="rh"></th>${R.map(r => { const d = new Date(r + "T00:00:00");
    return `<th class="${r === cur ? "today" : ""}">${TH_DOW[d.getDay()]}<br>${d.getDate()}/${d.getMonth() + 1}</th>`; }).join("")}<th>ตรวจ</th><th>พบปัญหา</th><th>%</th><th title="เส้นแนวโน้มของ % พบปัญหารายวัน เปลี่ยนไปกี่ % จากต้นช่วงถึงปลายช่วง">เส้นแนวโน้ม</th></tr></thead>`;
  const body = g.rows.map(({z, it, codes, cnt, ng, p, rg}, i) => {
    const tds = codes.map((c, j) => { const st = c === 2 ? "พบปัญหา" : c === 1 ? "ตรวจแล้ว ปกติ" : c === 3 ? NO_ACT : c === 4 ? PENDING : "ไม่ได้ตรวจ";
      return `<td class="cell ${c === 2 ? "c2" : c === 1 ? "ok" : c === 3 ? "c3" : c === 4 ? "c4" : "na"}" title="${thDate(R[j])} · ${st}">${c === 2 ? "!" : c === 1 ? "✓" : c === 3 ? "–" : c === 4 ? "⏳" : ""}</td>`; }).join("");
    const [bg, fg] = !cnt ? ["#f1f5f9", "#94a3b8"] : !ng ? ["#dcfce7", "#166534"] : hotColor(p);
    return `<tr><th class="rh">${isSubGrp(z) ? `<span class="zl">${esc(z.name)}</span>` : ""}<div class="rn"><span class="rk">${i + 1}</span>${esc(it.name)}${procTag(it)}</div></th>${tds}
      <td class="num">${cnt}</td><td class="num ng">${ng}</td><td class="tot" style="background:${bg};color:${fg}">${cnt ? Math.round(p * 100) + "%" : "–"}</td>
      <td class="trd">${rg ? arrow(rg.week) : "–"}</td></tr>`;
  }).join("");
  const zp = g.zc ? Math.round(g.zn / g.zc * 100) : 0;
  const zh = `<div class="hot-zh"><span class="zi">${g.no}</span><b>${esc(g.plant)}</b>` +
    `<div class="zs"><span>ตรวจ ${g.zc} ครั้ง</span><span class="${g.zn ? "ng" : "ok"}">พบปัญหา ${g.zn} ครั้ง${g.zc ? ` · ${zp}%` : ""}</span>` +
    `<span>${g.nHot ? `${g.nHot} หัวข้อที่พบปัญหา` : "ไม่มีหัวข้อที่พบปัญหา"}</span></div></div>`;
  const none = !g.rows.length ? `<div class="pov-ok">${g.zc ? `<b>✓</b><span>ไม่พบปัญหาในช่วงนี้</span><small>ตรวจแล้ว ${g.zc} ครั้ง</small>` : `<b>–</b><span>ยังไม่มีการตรวจในช่วงนี้</span>`}</div>` : "";
  const foot = g.okN || g.noN ? `<div class="pov-ft">${g.okN ? `<span class="ok">✓ ปกติทุกครั้ง ${g.okN} หัวข้อ</span>` : ""}${g.noN ? `<span>ไม่ได้ตรวจในช่วงนี้ ${g.noN} หัวข้อ</span>` : ""}</div>` : "";
  return `<div class="hot-grp" id="pov-${g.no}" style="--ac:${ac}">${zh}${none || `<div class="hm-wrap"><table class="hm hot">${head}<tbody>${body}</tbody></table></div>`}${foot}</div>`;
}
function prOvHtml(pg){
  const G = pg.groups, tz = G.reduce((a, g) => a + g.zc, 0), tn = G.reduce((a, g) => a + g.zn, 0);
  const multi = new Set(G.map(g => g.deck)).size > 1;  // มีทั้ง Process Control และ GMP → ป้ายบอกหมวด (ชื่อ PF1 / PF2 ซ้ำกันได้)
  const nav = G.map(g => `<button type="button" data-povgo="${g.no}" class="${g.zn ? "ng" : "ok"}" title="${esc(g.deckName)} · ${esc(g.plant)}"><i>${g.no}</i>${multi ? `<small class="d-${g.deck}">${g.deck === "gmp" ? "GMP" : "PC"}</small>` : ""}${esc(g.plant)}${g.nHot ? `<em>${g.nHot}</em>` : ""}</button>`).join("");
  let html = "", dk = "";
  G.forEach(g => { if(g.deck !== dk){ dk = g.deck; html += `<div class="pov-dh"><span>${esc(g.deckName)}</span></div>`; } html += prOvGrp(g, pg.R); });
  return `<div class="pov"><div class="pov-top"><span class="pov-d">สรุปรายพื้นที่</span><span>ผลการตรวจทุกพื้นที่ · ${esc(pg.rng)}</span><small>ไม่รวมวันอาทิตย์ · ตรวจ ${tz} ครั้ง · พบปัญหา ${tn} ครั้ง${tz ? ` (${Math.round(tn / tz * 100)}%)` : ""} · เลื่อนลงเพื่อดูพื้นที่ถัดไป</small></div>
    <div class="pov-nav">${nav}</div>${html}</div>`;
}
