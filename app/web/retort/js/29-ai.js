/* ---------- ผู้ช่วย AI ---------- */
const AI = { msgs: [], busy: false, status: null, range: lsGet("rt_ai_range", "30"), plant: lsGet("rt_ai_plant", "all") };
const aiQuick = () => U.aiQuick && U.aiQuick.length ? U.aiQuick : AI_QUICK;
const AI_QUICK = [
  "สรุปภาพรวมปัญหาในช่วงนี้ เทียบกับช่วงก่อนหน้า",
  "ปัญหาไหนน่าห่วงที่สุด และควรแก้อะไรก่อน (จัดลำดับความสำคัญ)",
  "วิเคราะห์สาเหตุรากของปัญหาอันดับ 1 แบบ 5 Why และเสนอแนวทางป้องกัน",
  "หม้อ / โปรแกรม / กะ ไหนมีปัญหามากผิดปกติ",
  "ร่างสรุปสั้น ๆ สำหรับรายงานหัวหน้าประจำสัปดาห์"
];
/* หน้า AI: คำถามสำเร็จรูป (ใช้ในที่ประชุม) แบ่งหมวด · [ไอคอน, หัวข้อ, คำอธิบาย, คำถามที่ส่งให้ AI] */
const AI_SECTIONS = [
  ["ภาพรวมและแผนงาน", [
    ["pie", "ภาพรวมช่วงนี้", "เทียบกับช่วงก่อนหน้า พร้อมแผนจัดการ", "สรุปภาพรวมปัญหา Retort ในช่วงนี้ เทียบกับช่วงก่อนหน้า (จำนวน หัวข้อ หม้อ กะ Hold) บอกว่าอะไรดีขึ้น อะไรแย่ลง และเสนอแผนจัดการเป็นข้อ ๆ"],
    ["target", "จัดลำดับปัญหา", "3 อันดับที่น่าห่วงที่สุด + แผนแก้ไข", "จัดลำดับ 3 ปัญหาที่น่าห่วงที่สุดในช่วงนี้ โดยดูจากความถี่ แนวโน้ม เวลาที่เสีย และผลต่อสินค้า (Hold) อธิบายเหตุผลของแต่ละอันดับ และเสนอแผนแก้ไขที่ทำได้จริง พร้อมผู้รับผิดชอบและกำหนดเวลา"],
    ["calendar", "แผนสัปดาห์หน้า", "แยกตามวัน จันทร์–ศุกร์ สำหรับรายงานหัวหน้า", "จากข้อมูลช่วงนี้ ร่างแผนงานสัปดาห์หน้าแยกตามวัน จันทร์–ศุกร์ ว่าควรตรวจ/แก้/ติดตามเรื่องอะไร ที่หม้อไหน เขียนกระชับสำหรับรายงานหัวหน้า"],
    ["list", "แผนงาน 5W1H", "What · Why · Where · When · Who · How เป็นตาราง", "จากข้อมูลปัญหา Retort ในช่วงนี้ จัดทำแผนงานแก้ไขและป้องกันแบบ 5W1H สำหรับปัญหาที่สำคัญที่สุด (3-8 เรื่อง) แต่ละเรื่องระบุ What ทำอะไร, Why ทำไม (อ้างอิงตัวเลขจากข้อมูล), Where ที่ไหน (พื้นที่/หม้อ), When เริ่ม-เสร็จเมื่อไร, Who ใครรับผิดชอบ, How ทำอย่างไร และระดับความสำคัญ ตอบด้วย section ชนิด 5w1h"]]],
  ["หาสาเหตุ", [
    ["search", "สาเหตุรากแบบ 5 Why", "ปัญหาอันดับ 1 + แผนป้องกันไม่ให้เกิดซ้ำ", "วิเคราะห์สาเหตุรากของปัญหาที่เกิดบ่อยที่สุดในช่วงนี้แบบ 5 Why โดยอ้างอิงข้อมูลที่บันทึก (หม้อ โปรแกรม กะ ค่าที่วัด สาเหตุ การแก้ไข) แล้วเสนอแผนป้องกันไม่ให้เกิดซ้ำ"],
    ["bars", "สาเหตุที่พบบ่อยสุด", "3 อันดับ พร้อมมาตรการป้องกัน", "สาเหตุที่พบบ่อยที่สุด 3 อันดับในช่วงนี้คืออะไร เกิดกับปัญหา/หม้อไหน และควรมีมาตรการป้องกันอย่างไร"],
    ["gauge", "ค่าวัดเทียบค่าควบคุม", "ค่าที่วัดได้เบี่ยงจากโปรแกรมตรงไหน", "เทียบค่าที่วัดได้ในรายการปัญหากับค่าควบคุมของโปรแกรม (Thermal Process Specification) ว่าเบี่ยงที่ขั้นไหน มากน้อยเท่าไร เกิดซ้ำที่หม้อ/โปรแกรมไหน และควรตรวจอะไร"],
    ["alert", "ปัญหาที่เกิดซ้ำ", "แก้แล้วแต่ยังเกิด · เสนอแผนใหม่", "หาปัญหาที่เกิดซ้ำที่หม้อเดิมหรือสาเหตุเดิม ทั้งที่มีบันทึกการแก้ไขแล้ว วิเคราะห์ว่าทำไมการแก้ไขเดิมยังไม่ได้ผล และเสนอแผนใหม่"]]],
  ["หม้อ · กะ · ผลกระทบ", [
    ["factory", "หม้อ / โปรแกรมผิดปกติ", "ควรตรวจอะไร ใครทำ เมื่อไร", "หม้อหรือโปรแกรมไหนมีปัญหามากผิดปกติเมื่อเทียบกับตัวอื่น ควรตรวจอะไร ใครควรเป็นคนทำ และควรทำเมื่อไร"],
    ["clock", "เทียบกะ DS / NS", "ปัญหาต่างกันอย่างไร ควรปรับอะไร", "เทียบปัญหาระหว่างกะ DS และ NS ทั้งจำนวน หัวข้อ สาเหตุ และเวลาที่เกิด ต่างกันอย่างไร และแต่ละกะควรปรับอะไร"],
    ["tag", "เหตุการณ์ Hold สินค้า", "สรุปทั้งหมด + แผนลดการ Hold", "สรุปเหตุการณ์ Hold สินค้าทั้งหมดในช่วงนี้ (วันที่ หม้อ ปัญหา จำนวนที่ Hold) หารูปแบบที่ซ้ำ และเสนอแผนลดการ Hold"],
    ["trend", "เวลาสูญเสีย (Downtime)", "ปัญหาที่ใช้เวลาแก้นานที่สุด", "ปัญหาไหนทำให้เสียเวลามากที่สุด (รวมนาทีและเฉลี่ยต่อครั้ง) เกิดที่หม้อไหน และควรทำอะไรเพื่อลดเวลาสูญเสีย"]]]
];
// คำถามจากข้อมูลจริงของช่วงและพื้นที่ที่เลือก
function aiDataCards() {
  const { from, to, pFrom, pTo } = aiRange(), okP = x => AI.plant === "all" || x.plant === AI.plant, all = Object.values(S.items).filter(okP);
  const L = all.filter(x => x.date >= from && x.date <= to), P = all.filter(x => x.date >= pFrom && x.date <= pTo);
  const cnt = (arr, k) => { const m = {}; arr.forEach(x => { const v = k(x); if (v) m[v] = (m[v] || 0) + 1; }); return Object.entries(m).sort((a, b) => b[1] - a[1]); };
  const cn = id => catById(id)?.name || "หัวข้อที่ถูกลบ", out = [];
  const byCat = cnt(L, x => x.category);
  byCat.slice(0, 2).forEach(([id, n]) => out.push(["alert", `ปัญหา "${cn(id)}"`, "เกิดที่หม้อ/โปรแกรม/กะไหนบ่อย สาเหตุคืออะไร", `${n} ครั้ง`,
    `วิเคราะห์ปัญหา "${cn(id)}" (${n} ครั้งในช่วงนี้): เกิดที่หม้อ โปรแกรม และกะไหนบ่อย สาเหตุหลักคืออะไร การแก้ไขที่เคยทำได้ผลไหม และควรแก้อย่างไรต่อ`]));
  const pc = Object.fromEntries(cnt(P, x => x.category)), up = byCat.map(([id, n]) => [id, n - (pc[id] || 0)]).filter(r => r[1] > 0).sort((a, b) => b[1] - a[1])[0];
  if (up) out.push(["up", `"${cn(up[0])}" เพิ่มขึ้น`, "ทำไมถึงเพิ่มจากช่วงก่อนหน้า", `+${up[1]} ครั้ง`,
    `ปัญหา "${cn(up[0])}" เพิ่มขึ้น ${up[1]} ครั้งจากช่วงก่อนหน้า วิเคราะห์ว่าทำไมถึงเพิ่ม (หม้อ โปรแกรม กะ สาเหตุ ที่เปลี่ยนไป) และควรทำอะไร`]);
  const r1 = cnt(L, x => x.retort)[0];
  if (r1) out.push(["factory", `หม้อ ${r1[0]}`, "ปัญหาอะไรบ้าง สาเหตุ และการแก้ไขที่เคยทำ", `${r1[1]} ครั้ง`,
    `หม้อ ${r1[0]} มีปัญหาอะไรบ้างในช่วงนี้ (${r1[1]} ครั้ง) สาเหตุคืออะไร การแก้ไขที่เคยทำมีอะไรบ้าง และควรตรวจ/ซ่อมอะไรเพิ่ม`]);
  const p1 = cnt(L, x => x.program ? "P" + x.program : "")[0];
  if (p1) out.push(["gauge", `โปรแกรม ${p1[0]}`, "ค่าที่วัดได้เทียบกับค่าควบคุม", `${p1[1]} ครั้ง`,
    `โปรแกรม ${p1[0]} มีปัญหา ${p1[1]} ครั้งในช่วงนี้ เทียบค่าที่วัดได้กับค่าควบคุมของโปรแกรมว่าเบี่ยงตรงไหน และเกิดกับหม้อไหน`]);
  const H = L.filter(x => x.impact === "hold");
  if (H.length) out.push(["tag", "Hold สินค้า", "หม้อ วันที่ ปริมาณ และแผนลดการ Hold", `${H.length} ครั้ง`,
    `สรุปการ Hold สินค้า ${H.length} ครั้งในช่วงนี้ แยกตามหม้อ วันที่ ปัญหา และจำนวนที่ Hold แล้วเสนอแผนลดการ Hold`]);
  const lg = L.filter(x => num(x.duration) > 0).sort((a, b) => num(b.duration) - num(a.duration))[0];
  if (lg) out.push(["clock", "เหตุการณ์ที่นานที่สุด", `${dmy(lg.date)} · หม้อ ${lg.retort || "-"} · ${cn(lg.category)}`, `${Math.round(num(lg.duration)).toLocaleString()} นาที`,
    `เหตุการณ์ที่ใช้เวลานานที่สุดในช่วงนี้คือ ${cn(lg.category)} ที่หม้อ ${lg.retort || "-"} วันที่ ${dmy(lg.date)} (${Math.round(num(lg.duration))} นาที) วิเคราะห์ว่าทำไมใช้เวลานาน และควรทำอย่างไรให้แก้ได้เร็วขึ้นครั้งหน้า`]);
  return out;
}
function aiHome() {
  const D = aiDataCards(), Q = []; const card = ([ic, t, sub, badge, q], hot) => { Q.push(q);
    return `<button class="aiq ${hot ? "hot" : ""}" data-aip="${Q.length - 1}"><span class="aiq-ic">${I(ic)}</span><span class="aiq-t"><b>${esc(t)}</b><small>${esc(sub)}</small></span>${badge ? `<em>${esc(badge)}</em>` : ""}<span class="aiq-go">${I("right")}</span></button>`; };
  const head = (t, sub, ic) => `<div class="aiq-h">${ic ? I(ic) : ""}<b>${t}</b>${sub ? `<span>${sub}</span>` : ""}</div>`;
  let h = "";
  if (D.length) h += `<div class="aiq-sec hot">${head("คำถามจากข้อมูลของคุณ", "ตามช่วงและพื้นที่ที่เลือก", "spark")}<div class="aiq-grid">${D.map(c => card(c, true)).join("")}</div></div>`;
  AI_SECTIONS.forEach(([t, L]) => { h += `<div class="aiq-sec">${head(t)}<div class="aiq-grid">${L.map(([ic, tt, sub, q]) => card([ic, tt, sub, "", q])).join("")}</div></div>`; });
  if (U.aiQuick && U.aiQuick.length) h += `<div class="aiq-sec">${head("คำถามที่ตั้งไว้")}<div class="aiq-grid">${U.aiQuick.map(q => card(["spark", q, "", "", q])).join("")}</div></div>`;
  AI.qp = Q; return `<div class="aiq-home">${h}</div>`;
}
function aiRange() { const n = parseInt(AI.range, 10) || 30, t = todayISO(), from = addDays(t, -(n - 1)); return { n, from, to: t, pFrom: addDays(from, -n), pTo: addDays(from, -1) }; }
function buildAiContext() {
  const { n, from, to, pFrom, pTo } = aiRange();
  const okP = x => AI.plant === "all" || x.plant === AI.plant;
  const all = Object.values(S.items).filter(okP);
  const L = all.filter(x => x.date >= from && x.date <= to).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  const P = all.filter(x => x.date >= pFrom && x.date <= pTo);
  const cname = id => catById(id)?.name || "หัวข้อที่ถูกลบ";
  const cnt = (arr, k) => { const m = {}; arr.forEach(x => { const v = k(x) || "-"; m[v] = (m[v] || 0) + 1; }); return Object.entries(m).sort((a, b) => b[1] - a[1]); };
  const fmt = rows => rows.map(([k, v]) => `${k}: ${v}`).join(" | ") || "-";
  const pc = Object.fromEntries(cnt(P, x => cname(x.category)));
  let t = `ช่วงที่วิเคราะห์: ${from} ถึง ${to} (${n} วัน) · พื้นที่: ${AI.plant === "all" ? "ทุกพื้นที่ (PF1, PF2)" : AI.plant}\n`;
  t += `จำนวนปัญหา: ${L.length} ครั้ง · ช่วงก่อนหน้า (${pFrom} ถึง ${pTo}): ${P.length} ครั้ง · Hold สินค้า: ${L.filter(x => x.impact === "hold").length} ครั้ง · รวมเวลาที่เกิดปัญหา: ${Math.round(L.reduce((a, x) => a + (num(x.duration) || 0), 0))} นาที\n\n`;
  t += `แยกตามหัวข้อปัญหา (ช่วงนี้ / ช่วงก่อน):\n` + cnt(L, x => cname(x.category)).map(([k, v]) => `- ${k}: ${v} / ${pc[k] || 0}`).join("\n") + "\n";
  t += `\nแยกตามสาเหตุ: ${fmt(cnt(L, x => causeText(x)))}\nแยกตามหม้อ: ${fmt(cnt(L, x => x.retort))}\nแยกตามโปรแกรม: ${fmt(cnt(L, x => x.program ? "P" + x.program : "ไม่ระบุ"))}\nแยกตามพื้นที่: ${fmt(cnt(L, x => x.plant || "ไม่ระบุ"))}\nแยกตามกะ: ${fmt(cnt(L, x => x.shift))}\n`;
  t += `\nรายการปัญหา (ใหม่ไปเก่า, สูงสุด 300 รายการ) รูปแบบ: วันที่ เวลา กะ | พื้นที่ หม้อ โปรแกรม | หัวข้อ | สาเหตุ | นาที | ผลต่อสินค้า | ค่าที่วัด | รายละเอียด | การแก้ไข\n`;
  t += L.slice(0, 300).map(x => {
    const c = catById(x.category); const vals = (c?.fields || []).filter(f => x.values?.[f.key]).map(f => `${f.label} ${x.values[f.key]}${f.unit || ""}`).join(", ");
    return [`${x.date} ${x.time} ${x.shift}`, [x.plant, x.retort, x.program ? "P" + x.program + (x.programDoc ? "(" + x.programDoc + ")" : "") : ""].filter(Boolean).join(" "), cname(x.category), causeText(x) || "-", x.duration || "-", x.impact === "hold" ? "Hold" : "ไม่กระทบ", vals || "-", (x.detail || "-").replace(/\s+/g, " ").slice(0, 300), (x.action || "-").replace(/\s+/g, " ").slice(0, 300)].join(" | ");
  }).join("\n");
  const used = [...new Set(L.filter(x => x.programDoc && x.program).map(x => x.programDoc + "#" + x.program))].map(progByKey).filter(Boolean).slice(0, 25);
  if (used.length) t += `\n\nค่าควบคุมของโปรแกรมที่ปรากฏในข้อมูล (จากเอกสาร Thermal Process Specification) รูปแบบ ขั้น:ช่วง อุณหภูมิ°C/เวลานาที/ความดันBar, XX = เวลาฆ่าเชื้อตามตารางผลิตภัณฑ์:\n` +
    used.map(p => `- โปรแกรม ${p.no} (${p.doc} Rev.${docOf(p.doc)?.rev || ""}, ใช้กับ ${p.retorts.join(",")}${p.note ? ", " + p.note : ""}): ` + p.steps.map((s2, i) => `${i + 1}:${PHASE[s2[0]]} ${s2[1]}/${s2[2]}/${s2[3]}`).join("; ")).join("\n");
  return { text: t, count: L.length };
}
