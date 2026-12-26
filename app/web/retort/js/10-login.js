/* ---------- เข้าสู่ระบบ: หัวหน้า (Supervisor) / พนักงาน ---------- */
const STAFF_TABS = ["log", "list", "pd", "followup", "runs", "survey"];  // รหัสพนักงาน (1111): รวม Process Deviation
const EN_TABS = ["board", "pd", "pcgmp"];  // บัญชี EN: Dashboard · Process Deviation (ดูอย่างเดียว) · ผลตรวจ PC/GMP
const MOBILE_TABS = ["log", "list", "pd", "followup", "board", "runs", "survey"];  // Dashboard: เฉพาะหัวหน้า
const MOBILE_MQ = matchMedia("(max-width:700px), (hover:none) and (pointer:coarse) and (max-height:500px)");
MOBILE_MQ.addEventListener("change", () => { if (typeof renderNav === "function" && S.loaded !== undefined) { renderNav(); render(); } });
const ROLE_NAME = { sup: "หัวหน้า", staff: "พนักงาน", en: "EN · ดูอย่างเดียว", hp: "RD / TP · ฟอร์ม HP" };
const HP_DEPTS = ["RD", "TP"];  // ฟอร์ม HP: เห็นและกรอกได้เฉพาะบัญชีแผนก RD / TP
const hpOk = () => HP_DEPTS.includes(((MY.acct || {}).dept || "").toUpperCase());
const isRO = () => S.role === "en";
function setRole(role) {
  S.role = role || ""; S.canAdmin = S.role === "sup"; lsSet("rt_role", S.role);
  const pill = $("#rolePill"); pill.textContent = ROLE_NAME[S.role] || ""; pill.className = "rolepill " + (S.role ? "r-" + S.role : "hide");
  $("#logoutBtn").classList.toggle("hide", !S.role);
  document.body.classList.toggle("ro", S.role === "en");
}
$("#logoutBtn").onclick = () => S.role === "en" || S.role === "hp"  // บัญชี EN / RD / TP (เข้าโดยไม่ใช้รหัส): ออกจากบัญชี แล้วกลับไปหน้าเข้าสู่ระบบ
  ? confirmBox(`ออกจากระบบ (บัญชี ${S.role === "en" ? "EN" : (MY.acct || {}).dept || "RD / TP"})?`, async () => { try { await fetch("/api/auth/logout", { method: "POST" }); } catch {} lsSet("rt_role", ""); lsSet("rt_fu_cache", null); location.href = "/"; })
  : confirmBox(`ออกจากระบบ (${ROLE_NAME[S.role] || ""})?`, () => {
  authEpoch++; jpost("/api/retort/logout", {}).catch(() => {});  // ไม่ต้องรอเซิร์ฟเวอร์ ออกทันที
  clearTimeout(cacheT); setRole(""); S.pin = ""; lsSet("rt_fu_cache", null); if (typeof FU !== "undefined") { clearTimeout(fuKeepT); FU.items = []; FU.loaded = false; } S.items = {}; S.loaded = false; lastSync = 0; S.draft = null; DK.clear(LOG_DK); S.editingId = null; S.justSaved = null;
  closeModal(); showLock(true); render();
});
function showLock(on) { $("#lock").classList.toggle("hide", !on); if (on) setTimeout(() => $("#lockPin").focus(), 50); }
$("#lockForm").onsubmit = async e => {
  e.preventDefault(); const pin = $("#lockPin").value.trim(); if (!pin) return;
  const btn = $("#lockForm [type=submit]"); if (btn.disabled) return; btn.disabled = true; btn.textContent = "กำลังเข้าสู่ระบบ…"; $("#lockErr").textContent = "";
  try { const r = await jpost("/api/retort/login", { pin }); authEpoch++; $("#lockPin").value = ""; setRole(r.role); S.viewAuto = false; S.view = MY.p.home || "log";
    await loadCache();  // ข้อมูลที่จำไว้ในเครื่อง → แสดงได้ทันที
    showLock(false); render(); toast(`เข้าสู่ระบบแล้ว · ${r.role_name || ""}`); syncAll(!lastSync); }
  catch (err) { $("#lockErr").textContent = err.message || "รหัสไม่ถูกต้อง"; $("#lockPin").select(); }
  finally { btn.disabled = false; btn.textContent = "เข้าสู่ระบบ"; }
};
async function unlockAdmin() {
  const pin = prompt("ใส่รหัสแก้ไขหัวข้อ (รหัสเดียวกับหน้าแก้ไข Checklist)"); if (!pin) return false;
  try { await jpost("/api/admin/check", { pin }); S.pin = pin; S.canAdmin = true; toast("ปลดล็อกการแก้ไขแล้ว"); return true; }
  catch (e) { toast(e.message || "รหัสไม่ถูกต้อง"); return false; }
}
function softRender() { const a = document.activeElement; if (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) return; if ($("#modalRoot").innerHTML) return; render(); }

