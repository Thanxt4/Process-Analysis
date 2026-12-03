# ---- ตกแต่งหน้าจอของฉัน: แยกตามบัญชี (รหัสพนักงาน) · app = retort / main
@app.get("/api/me/prefs")
def api_my_prefs(request: Request, app_: str = Query("retort", alias="app")):
    u = _me(request)
    if not u:
        raise HTTPException(401, "LOGIN_REQUIRED")
    with db() as con:
        r = con.execute("SELECT data FROM user_prefs WHERE emp_id=? AND app=?", (u["emp_id"], app_[:20])).fetchone()
    try:
        data = json.loads(r["data"]) if r else {}
    except ValueError:
        data = {}
    return {"prefs": data, "user": {"emp_id": u["emp_id"], "name": u["name"], "dept": u["dept"]}}


@app.post("/api/me/prefs")
async def api_my_prefs_save(request: Request):
    u = _me(request)
    if not u:
        raise HTTPException(401, "LOGIN_REQUIRED")
    d = await request.json()
    app_ = str(d.get("app") or "retort")[:20]
    prefs = d.get("prefs") if isinstance(d.get("prefs"), dict) else {}
    raw = json.dumps(prefs, ensure_ascii=False)
    if len(raw) > 8000:
        raise HTTPException(400, "ข้อมูลตกแต่งใหญ่เกินไป")
    with db() as con:
        con.execute("INSERT INTO user_prefs(emp_id, app, data, updated_at) VALUES(?,?,?,?) "
                    "ON CONFLICT(emp_id, app) DO UPDATE SET data=excluded.data, updated_at=excluded.updated_at",
                    (u["emp_id"], app_, raw, int(_time.time() * 1000)))
    return {"ok": True}


# ---- ลายเซ็นของฉัน (รูป PNG พื้นหลังโปร่งใส · ตัดพื้นหลังที่หน้าเว็บแล้ว) · เก็บต่อบัญชี
SIG_DIR = DATA_DIR / "signatures"


SIG_MAX = 5  # ลายเซ็นได้หลายแบบต่อบัญชี: ช่อง 1 = {emp}.png · ช่อง 2–5 = {emp}~N.png


def _sig_path(emp: str, n: int = 1) -> Path:
    safe = "".join(ch for ch in str(emp) if ch.isalnum() or ch in "-_")[:40] or "x"
    n = int(n or 1)
    if not 1 <= n <= SIG_MAX:
        raise HTTPException(400, "ช่องลายเซ็นไม่ถูกต้อง")
    return SIG_DIR / (f"{safe}.png" if n == 1 else f"{safe}~{n}.png")


def _sig_slots(emp: str) -> list:
    return [n for n in range(1, SIG_MAX + 1) if _sig_path(emp, n).exists()]


@app.get("/api/me/signatures")
def api_my_sigs(request: Request):
    u = _me(request)
    if not u:
        raise HTTPException(401, "LOGIN_REQUIRED")
    return {"slots": _sig_slots(u["emp_id"]), "max": SIG_MAX}


@app.get("/api/me/signature")
def api_my_sig(request: Request, n: int = 1):
    u = _me(request)
    if not u:
        raise HTTPException(401, "LOGIN_REQUIRED")
    p = _sig_path(u["emp_id"], n)
    if not p.exists():
        raise HTTPException(404, "ยังไม่มีลายเซ็น")
    return FileResponse(p, media_type="image/png", headers={"Cache-Control": "no-cache"})


@app.post("/api/me/signature")
async def api_my_sig_save(request: Request, n: int = 1):
    u = _me(request)
    if not u:
        raise HTTPException(401, "LOGIN_REQUIRED")
    d = await request.json()
    s = str(d.get("png") or "")
    if not s.startswith("data:image/png;base64,"):
        raise HTTPException(400, "รูปลายเซ็นไม่ถูกต้อง")
    try:
        data = base64.b64decode(s.split(",", 1)[1], validate=True)
    except Exception:
        raise HTTPException(400, "รูปลายเซ็นไม่ถูกต้อง")
    if len(data) > 600_000 or not data.startswith(b"\x89PNG\r\n\x1a\n"):
        raise HTTPException(400, "รูปลายเซ็นใหญ่เกินไปหรือไม่ใช่ PNG")
    SIG_DIR.mkdir(parents=True, exist_ok=True)
    _sig_path(u["emp_id"], n).write_bytes(data)
    return {"ok": True}


@app.delete("/api/me/signature")
def api_my_sig_del(request: Request, n: int = 1):
    u = _me(request)
    if not u:
        raise HTTPException(401, "LOGIN_REQUIRED")
    p = _sig_path(u["emp_id"], n)
    if p.exists():
        p.unlink()
    return {"ok": True}




# ---- จัดการลายเซ็นของบัญชีอื่น (หน้า Retort) · ต้องเข้าสู่ระบบ + ใส่รหัส SIG_ADMIN_PIN (ค่าเริ่มต้น 0000)
SIG_ADMIN_PIN = os.environ.get("SIG_ADMIN_PIN", "0000")


def _sig_admin(request: Request):
    if not _me(request):
        raise HTTPException(401, "LOGIN_REQUIRED")
    if request.headers.get("x-sig-pin", "") != SIG_ADMIN_PIN:
        raise HTTPException(403, "รหัสไม่ถูกต้อง")


@app.get("/api/sig-admin/users")
def api_sig_admin_users(request: Request):
    _sig_admin(request)
    with db() as con:
        rows = con.execute("SELECT emp_id, name, dept FROM users WHERE active=1 ORDER BY name").fetchall()
    return {"users": [{"emp_id": r["emp_id"], "name": r["name"], "dept": r["dept"], "has": len(_sig_slots(r["emp_id"])), "slots": _sig_slots(r["emp_id"])} for r in rows]}


@app.get("/api/sig-admin/{emp}")
def api_sig_admin_get(emp: str, request: Request, n: int = 1):
    _sig_admin(request)
    p = _sig_path(emp, n)
    if not p.exists():
        raise HTTPException(404, "ยังไม่มีลายเซ็น")
    return FileResponse(p, media_type="image/png", headers={"Cache-Control": "no-cache"})


@app.post("/api/sig-admin/{emp}")
async def api_sig_admin_save(emp: str, request: Request, n: int = 1):
    _sig_admin(request)
    with db() as con:
        if not con.execute("SELECT 1 FROM users WHERE emp_id=?", (emp,)).fetchone():
            raise HTTPException(404, "ไม่พบบัญชีนี้")
    s = str((await request.json()).get("png") or "")
    try:
        data = base64.b64decode(s.split(",", 1)[1], validate=True) if s.startswith("data:image/png;base64,") else b""
    except Exception:
        data = b""
    if not data or len(data) > 600_000 or not data.startswith(b"\x89PNG\r\n\x1a\n"):
        raise HTTPException(400, "รูปลายเซ็นไม่ถูกต้อง")
    SIG_DIR.mkdir(parents=True, exist_ok=True)
    _sig_path(emp, n).write_bytes(data)
    return {"ok": True}


@app.delete("/api/sig-admin/{emp}")
def api_sig_admin_del(emp: str, request: Request, n: int = 1):
    _sig_admin(request)
    p = _sig_path(emp, n)
    if p.exists():
        p.unlink()
    return {"ok": True}
