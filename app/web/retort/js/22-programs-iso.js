/* ---------- โปรแกรมฆ่าเชื้อ: ดูค่าควบคุมของแต่ละโปรแกรม ---------- */
/* ---------- เอกสาร ISO Master: เก็บแค่ลิงก์ (ไม่ต้องอัปโหลดไฟล์) · วางลิงก์ทีเดียวหลายเอกสารได้ ---------- */
const isoDocs = () => Array.isArray(S.config.isoDocs) ? S.config.isoDocs : [];
const isoOf = code => isoDocs().find(x => x.doc === code);
// อ่านรหัสเอกสาร + Rev. จากชื่อไฟล์ เช่น .../MAIN_TP002-N%20(ISO)%20Re.36.pdf → TP002-N, 36
function isoParseUrl(url) {
  let f = url; try { f = decodeURIComponent(url.split("?")[0].split("/").pop()); } catch {}
  const m = /([A-Z]{2,6}\d{2,4}-[A-Z0-9]+)/i.exec(f.replace(/^MAIN_/i, "")); if (!m) return null;
  const r = /\bRe(?:v)?\.?\s*(\d+)/i.exec(f);
  return { doc: m[1].toUpperCase(), rev: r ? r[1] : "" };
}
// รับข้อความที่วาง: ลิงก์ล้วน หรือคัดลอกทั้งตาราง (มี วันที่ประกาศใช้ อยู่ในแถวเดียวกัน)
function isoParse(text, html) {
  const rows = [];
  if (html) {
    const doc = new DOMParser().parseFromString(html, "text/html");
    doc.querySelectorAll("a[href]").forEach(a => { const tr = a.closest("tr, li, p, div"); rows.push({ url: a.href, line: tr ? tr.textContent : a.textContent }); });
  }
  (text || "").split(/\n/).forEach(line => (line.match(/https?:\/\/[^\s<>"']+/g) || []).forEach(u => rows.push({ url: u, line })));
  const out = new Map();
  rows.forEach(({ url, line }) => {
    if (!/^https:\/\//i.test(url)) return;
    const pu = isoParseUrl(url) || (() => { const m = /([A-Z]{2,6}\d{2,4}-[A-Z0-9]+)/i.exec(line || ""); return m ? { doc: m[1].toUpperCase(), rev: "" } : null; })();
    if (!pu) return;
    const eff = (/(\d{1,2}\/\d{1,2}\/\d{2,4})/.exec(line || "") || [])[1] || "";
    let rev = pu.rev;
    if (!rev && line) {  // รหัสเอกสาร | Rev. | วันที่ | URL  หรือ  "Rev. 34"
      const t = line.replace(url, " ");
      const m = new RegExp(pu.doc.replace(/[-]/g, "\\-") + "\\s*[|\\t,;: ]\\s*(?:Rev\\.?\\s*)?(\\d{1,3})(?!\\s*[/.]\\d)", "i").exec(t) || /\bRev(?:ision)?\.?\s*(\d{1,3})\b/i.exec(t);
      if (m) rev = m[1];
    }
    out.set(pu.doc, { doc: pu.doc, rev, eff, url: url.trim() });
  });
  return [...out.values()];
}
const isoBtn = (code, cls = "") => { const x = isoOf(code); return x ? `<a class="isolink ${cls}" href="${esc(x.url)}" target="_blank" rel="noopener">${I("doc")}เปิด PDF ${esc(code)}${x.rev ? ` Rev.${esc(x.rev)}` : ""}</a>` : ""; };
