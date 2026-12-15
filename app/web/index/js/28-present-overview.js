/* ---------- Present (โหมดสไลด์): สรุปรายพื้นที่ ต่อจากหน้าปก ----------
   ตาราง หัวข้อ × วัน แบบเดียวกับ Dashboard "จุดที่พบปัญหาบ่อย" · 1 พื้นที่ (PF1, PF2, ...) ต่อหน้า
   ช่วงวันที่ + ลูกค้า + หมวด (Process Control / GMP) ตามตัวกรองของ Present · ไม่รวมวันอาทิตย์
   แสดงทุกหัวข้อที่พบปัญหา (เรียงตาม %) · หัวข้อเยอะเกิน 14 แถว → แบ่งเป็นหลายหน้า (PF1 · 1/2) */
const PR_OV_ROWS = 14;
async function prOvLoad(L){
  if(!CFG) return [];
  const days = [...new Set(L.map(y => y.round))].sort();
  let {start, end} = prRangeOf();
  if(PR.pend && days.length){ start = days[0]; end = days[days.length - 1]; }  // โหมดค้างปิดเคส: ช่วงตามเรื่องที่มี
  if(end > CFG.current_round) end = CFG.current_round;
  if(daysBetween(start, end) > 61) start = shiftDay(end, -61);  // ตารางรายวันยาวสุด ~2 เดือน
  if(start > end) start = end;
  const cq = PR.cust ? "&cust=" + encodeURIComponent(PR.cust) : "";
  let H; try{ H = await api(`/api/heatmap?start=${start}&end=${end}${cq}`); }catch{ return []; }
  // ตัดวันอาทิตย์ออก (เหมือน Dashboard)
  const keep = H.rounds.map((r, i) => [r, i]).filter(([r]) => new Date(r + "T00:00:00").getDay() !== 0).map(([, i]) => i);
  const pick = a => keep.map(i => (a || [])[i]);
  const R = pick(H.rounds), K = R.length;
  if(!K) return [];
  const sum = a => a.reduce((x, y) => x + (y || 0), 0);
  const rng = R[0] === R[K - 1] ? thDate(R[0]) : `${thDate(R[0])} – ${thDate(R[K - 1])}`;
  const decks = DECK_LIST.filter(d => d.key !== "retort" && (PR.deck === "all" || PR.deck === d.key));
  const pages = [];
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
      const parts = Math.max(1, Math.ceil(hot.length / PR_OV_ROWS));
      for(let j = 0; j < parts; j++)
        pages.push({deck: dk.key, deckName: dk.name, plant: p, R, rng, zc, zn, nHot: hot.length, okN, noN, part: j + 1, parts, off: j * PR_OV_ROWS,
          rows: hot.slice(j * PR_OV_ROWS, (j + 1) * PR_OV_ROWS), title: p + (parts > 1 ? ` (${j + 1}/${parts})` : "")});
    });
  });
  // เลขพื้นที่ (วงกลมหน้าชื่อ) นับต่อพื้นที่ ไม่ใช่ต่อหน้า · ลำดับหน้า (k) ไว้แสดง "พื้นที่ k / N"
  let n = 0, last = "";
  pages.forEach((pg, k) => { const id = pg.deck + "|" + pg.plant; if(id !== last){ n++; last = id; } pg.no = n; pg.k = k + 1; });
  return pages;
}
function prOvHtml(pg){
  const R = pg.R, cur = CFG.current_round, ac = HOT_AC[(pg.no - 1) % 7];
  const head = `<thead><tr><th class="rh"></th>${R.map(r => { const d = new Date(r + "T00:00:00");
    return `<th class="${r === cur ? "today" : ""}">${TH_DOW[d.getDay()]}<br>${d.getDate()}/${d.getMonth() + 1}</th>`; }).join("")}<th>ตรวจ</th><th>พบปัญหา</th><th>%</th><th title="เส้นแนวโน้มของ % พบปัญหารายวัน เปลี่ยนไปกี่ % จากต้นช่วงถึงปลายช่วง">เส้นแนวโน้ม</th></tr></thead>`;
  const body = pg.rows.map(({z, it, codes, cnt, ng, p, rg}, i) => {
    const tds = codes.map((c, j) => { const st = c === 2 ? "พบปัญหา" : c === 1 ? "ตรวจแล้ว ปกติ" : c === 3 ? NO_ACT : "ไม่ได้ตรวจ";
      return `<td class="cell ${c === 2 ? "c2" : c === 1 ? "ok" : c === 3 ? "c3" : "na"}" title="${thDate(R[j])} · ${st}">${c === 2 ? "!" : c === 1 ? "✓" : c === 3 ? "–" : ""}</td>`; }).join("");
    const [bg, fg] = !cnt ? ["#f1f5f9", "#94a3b8"] : !ng ? ["#dcfce7", "#166534"] : hotColor(p);
    return `<tr><th class="rh">${isSubGrp(z) ? `<span class="zl">${esc(z.name)}</span>` : ""}<div class="rn"><span class="rk">${pg.off + i + 1}</span>${esc(it.name)}${procTag(it)}</div></th>${tds}
      <td class="num">${cnt}</td><td class="num ng">${ng}</td><td class="tot" style="background:${bg};color:${fg}">${cnt ? Math.round(p * 100) + "%" : "–"}</td>
      <td class="trd">${rg ? arrow(rg.week) : "–"}</td></tr>`;
  }).join("");
  const zp = pg.zc ? Math.round(pg.zn / pg.zc * 100) : 0;
  const zh = `<div class="hot-zh"><span class="zi">${pg.no}</span><b>${esc(pg.plant)}</b>${pg.parts > 1 ? `<em class="pov-pt">หน้า ${pg.part}/${pg.parts}</em>` : ""}` +
    `<div class="zs"><span>ตรวจ ${pg.zc} ครั้ง</span><span class="${pg.zn ? "ng" : "ok"}">พบปัญหา ${pg.zn} ครั้ง${pg.zc ? ` · ${zp}%` : ""}</span>` +
    `<span>${pg.nHot ? `${pg.nHot} หัวข้อที่พบปัญหา` : "ไม่มีหัวข้อที่พบปัญหา"}</span></div></div>`;
  const none = !pg.rows.length ? `<div class="pov-ok">${pg.zc ? `<b>✓</b><span>ไม่พบปัญหาในช่วงนี้</span><small>ตรวจแล้ว ${pg.zc} ครั้ง</small>` : `<b>–</b><span>ยังไม่มีการตรวจในช่วงนี้</span>`}</div>` : "";
  const foot = pg.part === pg.parts && (pg.okN || pg.noN) ? `<div class="pov-ft">${pg.okN ? `<span class="ok">✓ ปกติทุกครั้ง ${pg.okN} หัวข้อ</span>` : ""}${pg.noN ? `<span>ไม่ได้ตรวจในช่วงนี้ ${pg.noN} หัวข้อ</span>` : ""}</div>` : "";
  return `<div class="pov"><div class="pov-top"><span class="pov-d">${esc(pg.deckName)}</span><span>สรุปผลการตรวจรายพื้นที่ · ${esc(pg.rng)}</span><small>ไม่รวมวันอาทิตย์</small></div>
    <div class="hot-grp" style="--ac:${ac}">${zh}${none || `<div class="hm-wrap"><table class="hm hot">${head}<tbody>${body}</tbody></table></div>`}${foot}</div></div>`;
}
