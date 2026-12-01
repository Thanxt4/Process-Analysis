/* ---------- utils ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const pad = n => String(n).padStart(2, "0");
const iso = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
// วันแบบ i-Tail: วันใหม่เริ่ม 07:00 (00:00–06:59 ยังเป็นวันก่อนหน้า) · ใช้กับ "วันนี้" ช่วงวันที่ และวันที่ของรายการ
const DAY_START = "07:00", DAY_MS = 7 * 3600e3;
const bizISO = t => iso(new Date((t instanceof Date ? t.getTime() : t) - DAY_MS));
const todayISO = () => bizISO(Date.now());
// วันที่แบบ i-Tail + เวลา → เวลาจริง (ใช้เทียบกับเวลาถ่ายรูป)
const realTs = (d, hm) => new Date(`${d}T${hm}:00`).getTime() + (hmMin(hm) < hmMin(DAY_START) ? 864e5 : 0);
const nowHM = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const dmy = s => { if (!s) return ""; const [y, m, d] = s.split("-"); return `${d}/${m}/${y.slice(2)}`; };
const addDays = (s, n) => { const d = new Date(s + "T00:00:00"); d.setDate(d.getDate() + n); return iso(d); };
const daysBetween = (a, b) => Math.round((new Date(b + "T00:00:00") - new Date(a + "T00:00:00")) / 864e5);
const num = v => { if (v === "" || v == null) return null; const n = parseFloat(String(v).replace(",", ".")); return isNaN(n) ? null : n; };
const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const initials = n => { n = String(n || "").trim(); if (!n) return "?"; const p = n.split(/\s+/); return (p.length > 1 ? p[0][0] + p[1][0] : n.slice(0, 2)).toUpperCase(); };
const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
function toast(m) { const t = document.createElement("div"); t.className = "toast"; t.textContent = m; document.body.appendChild(t); setTimeout(() => t.remove(), 2400); }
// กะ: DS 07:00–17:30 · NS 17:31–06:59
// เวลากะ DS แก้ได้ที่แท็บ ปรับแต่ง (ค่าตั้งต้น 07:00–17:30)
const hmMin = s => { const [h, mi] = String(s || "12:00").split(":").map(n => parseInt(n, 10) || 0); return h * 60 + mi; };
const minHM = m => { m = ((m % 1440) + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };
const shiftOf = hm => { const t = hmMin(hm); return t >= hmMin(U.dsStart) && t <= hmMin(U.dsEnd) ? "DS" : "NS"; };
const shiftHint = () => `DS ${U.dsStart}–${U.dsEnd} · NS ${minHM(hmMin(U.dsEnd) + 1)}–${minHM(hmMin(U.dsStart) - 1)}`;
const TH_DAYS = ["อาทิตย์", "จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์"];
const thDate = s => { const d = new Date(s + "T00:00:00"); return isNaN(d) ? "" : `วัน${TH_DAYS[d.getDay()]}ที่ ${dmy(s)}`; };
const SERIES = ["--s1","--s2","--s3","--s4","--s5","--s6"].map(v => getComputedStyle(document.documentElement).getPropertyValue(v).trim());
const OTHER = "#94a3b8";

