// PM2: รันเซิร์ฟเวอร์เบื้องหลัง (ไม่มีหน้าต่างให้เผลอปิด) · ล่มแล้วเปิดใหม่เอง · เปิดเองตอนเปิดเครื่อง (ดู pm2_setup.bat)
// ค่าตั้งค่าอ่านจาก start_server.bat (บรรทัด set "...") แล้วทับด้วย settings_local.bat เหมือนตอนรันแบบหน้าต่าง
const fs = require("fs"), path = require("path");
const root = __dirname, env = {};
for (const f of ["start_server.bat", "settings_local.bat"]) {
  const p = path.join(root, f); if (!fs.existsSync(p)) continue;
  for (const line of fs.readFileSync(p, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*set\s+"([A-Za-z_][A-Za-z0-9_]*)=(.*)"\s*$/i);
    if (m) env[m[1]] = m[2];
  }
}
const py = path.join(root, ".venv", "Scripts", "python.exe");
module.exports = {
  apps: [{
    name: "process-control",
    cwd: path.join(root, "app"),
    script: py,
    args: "-m uvicorn main:app --host 0.0.0.0 --port 8000",
    interpreter: "none",
    env: Object.assign({ PYTHONIOENCODING: "utf-8", PYTHONUNBUFFERED: "1" }, env),
    autorestart: true,
    restart_delay: 5000,
    max_restarts: 1000,
    windowsHide: true,
    out_file: path.join(root, "data", "logs", "server.out.log"),
    error_file: path.join(root, "data", "logs", "server.err.log"),
    merge_logs: true,
    time: true,
  }],
};
