/* ---------- CSV ---------- */
async function exportCsv(L, from, to) {
  const fieldsAll = []; S.config.categories.forEach(c => (c.fields || []).forEach(f => { if (!fieldsAll.some(x => x.key === f.key)) fieldsAll.push(f); }));
  const customDF = detailFields().filter(df => !df.builtin);
  const head = ["วันที่", "เวลา", "กะ", "พื้นที่", "หม้อ", "โปรแกรม", "เอกสารโปรแกรม", "Code", "สินค้า", "Retort no./รอบหม้อ", "หัวข้อ", "สาเหตุ", ...fieldsAll.map(f => `${f.label}${f.unit ? ` (${f.unit})` : ""}`), "ระยะเวลา (นาที)", "รายละเอียด", ...customDF.map(df => df.label), "การแก้ไข", "ผลต่อสินค้า", "จำนวน Hold", "บันทึกโดย", "ผู้อนุมัติ", "เวลาอนุมัติ"];
  const q = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const rows = L.map(x => [x.date, x.time, x.shift, x.plant, x.retort, x.program, x.programDoc, x.code, x.product, x.batch, catById(x.category)?.name || "", causeText(x), ...fieldsAll.map(f => x.values?.[f.key] ?? ""), x.duration, x.detail, ...customDF.map(df => x.values?.[df.key] ?? ""), x.action, x.impact === "hold" ? "Hold" : "ไม่กระทบ", x.impact === "hold" ? [x.holdQty, x.holdUnit].filter(Boolean).join(" ") : "", x.by, x.approvedBy || "", fmtTs(x.approvedAt)]);
  const csv = "﻿" + [head, ...rows].map(r => r.map(q).join(",")).join("\r\n");
  const name = `retort-problems_${from}_${to}.csv`;
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = name; document.body.appendChild(a); a.click(); a.remove();
}

