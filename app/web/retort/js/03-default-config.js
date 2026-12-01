/* ---------- default config (editable in settings) ---------- */
const CFG_VERSION = 3;
/* กลุ่มของปัญหา (ใช้ทำสี/ไอคอนในหน้าบันทึก) */
const GROUPS = {
  power: { name: "ไฟฟ้า / ระบบควบคุม", color: "#d97706", icon: "bolt" },
  steam: { name: "สตีม / ลม / ความดัน", color: "#dc2626", icon: "gauge" },
  water: { name: "น้ำ Cooling / สเปรย์", color: "#0891b2", icon: "drop" },
  temp:  { name: "อุณหภูมิ / เวลา", color: "#ea580c", icon: "thermo" },
  oper:  { name: "การปฏิบัติงาน", color: "#7c3aed", icon: "user" },
  mech:  { name: "ตะกร้า / ตัวหม้อ", color: "#475569", icon: "tool" },
  rec:   { name: "กราฟ / การบันทึก", color: "#2563eb", icon: "chart" },
  other: { name: "อื่นๆ", color: "#64748b", icon: "tag" }
};
const grpOf = c => GROUPS[(c && c.grp) || "other"] || GROUPS.other;
const GROUPS_DEFAULT = JSON.parse(JSON.stringify(GROUPS));
const GROUP_ICONS = ["bolt", "gauge", "drop", "thermo", "user", "tool", "chart", "tag", "alert", "factory", "settings", "clock", "camera", "grid", "target"];

