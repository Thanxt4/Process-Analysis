/* ---------- filtered data ---------- */
const RANGE_OPTS = [["today", "วันนี้"], ["yesterday", "เมื่อวาน"], ["7", "7 วันล่าสุด"], ["30", "30 วันล่าสุด"], ["90", "90 วันล่าสุด"], ["year", "ปีนี้"], ["all", "ทั้งหมด"], ["day", "เลือกวันที่…"], ["custom", "กำหนดช่วงวันที่…"]];
function rangeOf(f = S.f) {
  const t = todayISO();
  if (f.range === "custom" && f.from && f.to) return f.from <= f.to ? [f.from, f.to] : [f.to, f.from];
  if (f.range === "day" && f.day) return [f.day, f.day];
  if (f.range === "today") return [t, t];
  if (f.range === "yesterday") { const y = addDays(t, -1); return [y, y]; }
  if (f.range === "year") return [t.slice(0, 4) + "-01-01", t];
  if (f.range === "all") return ["2000-01-01", "2999-12-31"];
  const n = parseInt(f.range, 10) || 30; return [addDays(t, -(n - 1)), t];
}
function filtered(from, to, ignoreCat, f = S.f) {
  return Object.values(S.items).filter(x => x.date >= from && x.date <= to && (ignoreCat || !f.cat || f.cat === "all" || x.category === f.cat) && (!f.retort || f.retort === "all" || x.retort === f.retort) && (!f.plant || f.plant === "all" || x.plant === f.plant));
}
const metricOf = x => S.f.metric === "minutes" ? (num(x.duration) || 0) : 1;
const fmtN = v => S.f.metric === "minutes" ? `${Math.round(v)} นาที` : `${v} ครั้ง`;

