/* ---------- list view: กรองตาม Plant · หม้อ · วันที่ · หัวข้อ แล้วเรียง/จัดกลุ่ม ---------- */
const catName = x => catById(x.category)?.name || "หัวข้อที่ถูกลบ";
const SORTS = [["plant", "Plant / หม้อ / ปัญหา"], ["new", "วันที่ ใหม่ → เก่า"], ["old", "วันที่ เก่า → ใหม่"], ["cat", "หัวข้อปัญหา"]];
const byNew = (a, b) => (b.date + b.time).localeCompare(a.date + a.time);
const SORT_FN = {
  new: byNew, old: (a, b) => byNew(b, a),
  plant: (a, b) => ((a.plant || "~") < (b.plant || "~") ? -1 : (a.plant || "~") > (b.plant || "~") ? 1 : 0) || byRetort(a.retort || "~", b.retort || "~") || TH_CMP(catName(a), catName(b)) || byNew(a, b),
  cat: (a, b) => TH_CMP(catName(a), catName(b)) || byNew(a, b)
};
// เรียงแบบคำนวณคีย์ครั้งเดียวต่อรายการ (เร็วกว่าเทียบทีละคู่หลายเท่าเมื่อมีหลายพันรายการ)
function sortItems(L, mode) {
  if (mode !== "plant" && mode !== "cat") return L.sort(SORT_FN[mode] || SORT_FN.new);
  const K = L.map(x => { const r = x.retort || "~", p = retPre(r);
    return { x, pl: x.plant || "~", rk: preRank(p), rp: p, rn: retNum(r), r, c: catName(x), t: (x.date || "") + (x.time || "") }; });
  const s = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  K.sort(mode === "plant"
    ? (a, b) => s(a.pl, b.pl) || a.rk - b.rk || s(a.rp, b.rp) || a.rn - b.rn || NUM_CMP(a.r, b.r) || TH_CMP(a.c, b.c) || s(b.t, a.t)
    : (a, b) => TH_CMP(a.c, b.c) || s(b.t, a.t));
  return K.map(k => k.x);
}
const GROUP_OF = { new: x => x.date, old: x => x.date, plant: x => `${x.plant || "ไม่ระบุพื้นที่"} / ${x.retort || "ไม่ระบุหม้อ"} / ${catName(x)}`, cat: catName };
const itemText = x => { const c = catById(x.category); return [x.plant, x.retort, x.program && "p" + x.program, x.programRaw, c && c.name, causeText(x), x.action, x.detail, x.product, x.batch, x.code, ...Object.values(x.values || {}), x.by, x.shift, dmy(x.date), x.time].filter(Boolean).join(" ").toLowerCase(); };
/* ตัวกรองรายการ: ค่าตั้งต้น · ชื่อที่แสดง · หม้อของ Plant ที่เลือก */
const LIST_DEF = { plant: "all", retort: "all", cat: "all", range: "30", sort: "plant" };
const listPlants = () => [...new Set([...plantsList(), ...Object.values(S.items).map(x => x.plant).filter(Boolean)])];
const listRets = pl => [...new Set([...(pl === "all" ? plantsList().flatMap(plantRetorts) : plantRetorts(pl)),
  ...Object.values(S.items).filter(x => pl === "all" || x.plant === pl).map(x => x.retort).filter(Boolean)])].sort(byRetort);
const listCount = F => { const [a, b] = rangeOf(F); return filtered(a, b, false, F).filter(x => !F.appr || F.appr === "all" || (F.appr === "done") === !!x.approvedBy).length; };
/* พิมพ์ / บันทึก PDF ผ่าน iframe ที่ซ่อนในหน้าเดิม (ไม่เปิดหน้าต่างใหม่)
   — แอปที่ติดตั้งบนเครื่อง (PWA) เปิดหน้าต่างพิมพ์แยกแล้วมักค้าง/ไปอยู่ข้างหลัง */
function printHTML(html) {
  const old = document.getElementById("prFrame"); if (old) old.remove();
  const f = document.createElement("iframe"); f.id = "prFrame"; f.setAttribute("aria-hidden", "true");
  f.style.cssText = "position:fixed;left:-10000px;top:0;width:190mm;height:277mm;border:0;opacity:0;pointer-events:none";
  document.body.appendChild(f);
  const d = f.contentDocument; d.open(); d.write(html.replace(/<script>onload=[^<]*<\/script>/g, "")); d.close();
  const w = f.contentWindow; let done = false;
  // .fit1 = ต้องพิมพ์ให้จบในหน้าเดียว (A4 ขอบ 10 มม. → สูงได้ 277 มม.) · ยาวเกิน → ย่อลง
  const fit = () => { const el = d.querySelector(".fit1"); if (!el) return; el.style.zoom = "";
    const maxH = 277 / 25.4 * 96 - 6, h = el.scrollHeight; if (h > maxH) el.style.zoom = String(Math.floor(maxH / h * 1000) / 1000); };
  const go = () => { if (done) return; done = true; try { fit(); w.focus(); w.print(); } catch (e) { toast("สั่งพิมพ์ไม่สำเร็จ: " + e.message); } };
  w.addEventListener("afterprint", () => setTimeout(() => f.remove(), 500));
  toast("กำลังเตรียมหน้าพิมพ์…");
  const imgs = [...d.images].map(im => im.complete ? null : new Promise(r => { im.onload = im.onerror = r; })).filter(Boolean);
  Promise.all([d.fonts && d.fonts.ready ? d.fonts.ready : null, ...imgs]).then(() => setTimeout(go, 150));
  setTimeout(go, imgs.length ? 15000 : 2500);  // กันฟอนต์/รูปโหลดช้า
}
