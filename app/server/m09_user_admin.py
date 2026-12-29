# ---------------------------------------------------------------- หน้าจัดการผู้ใช้ (Admin)
def _adm_hash(t: str) -> str:
    return _tok_hash("adm:" + ADMIN_PASS + ":" + t)  # เปลี่ยนรหัส Admin = เครื่องที่เคยเข้าไว้ต้องใส่รหัสใหม่


def _is_admin(request: Request) -> bool:
    t = request.cookies.get(ADMIN_COOKIE) or ""
    if not t:
        return False
    with db() as con:
        r = con.execute("SELECT last_seen FROM admin_sessions WHERE token=?", (_adm_hash(t),)).fetchone()
        if r and int(_time.time() * 1000) - r["last_seen"] > 3600_000:
            con.execute("UPDATE admin_sessions SET last_seen=? WHERE token=?", (int(_time.time() * 1000), _adm_hash(t)))
    return bool(r)


def _need_admin(request: Request):
    if not _is_admin(request):
        raise HTTPException(401, "ADMIN_REQUIRED")


ONLINE_MS = 3 * 60 * 1000  # ใช้งานภายใน 3 นาที = ออนไลน์


@app.get("/api/presence")
def api_presence(request: Request):
    """รายชื่อผู้ใช้ทั้งหมด + ออนไลน์/ออฟไลน์ (สำหรับดูว่าใครอยู่ และแท็กชื่อ @ชื่อ)"""
    u = _me(request)
    if not u:
        raise HTTPException(401, "LOGIN_REQUIRED")
    nowms = int(_time.time() * 1000)
    with db() as con:
        rows = con.execute("""SELECT u.emp_id, u.name, u.dept, (SELECT MAX(last_seen) FROM user_sessions s WHERE s.emp_id=u.emp_id) AS seen
                              FROM users u WHERE u.active=1""").fetchall()
    out = [{"name": r["name"], "dept": r["dept"], "seen": r["seen"] or 0,
            "online": r["emp_id"] == u["emp_id"] or bool(r["seen"] and nowms - r["seen"] < ONLINE_MS), "me": r["emp_id"] == u["emp_id"]} for r in rows]
    out.sort(key=lambda x: (not x["online"], -x["seen"], x["name"].lower()))
    return {"users": out, "now": nowms}


@app.get("/api/uadmin/me")
def api_uadmin_me(request: Request):
    ok = _is_admin(request)
    resp = JSONResponse({"admin": ok, "depts": DEPTS})
    if ok:
        resp.set_cookie(ADMIN_COOKIE, request.cookies.get(ADMIN_COOKIE), max_age=FOREVER, httponly=True, samesite="lax")
    return resp


@app.post("/api/uadmin/login")
async def api_uadmin_login(request: Request):
    d = await request.json()
    key = _fail_check(request, "__admin__")
    if not secrets.compare_digest(str(d.get("password") or "").encode(), ADMIN_PASS.encode()):
        _login_fail.setdefault(key, []).append(_time.time())
        raise HTTPException(401, "รหัส Admin ไม่ถูกต้อง")
    _login_fail.pop(key, None)
    t = secrets.token_urlsafe(32)
    ms = int(_time.time() * 1000)
    with db() as con:
        con.execute("INSERT INTO admin_sessions(token, created_at, last_seen) VALUES(?,?,?)", (_adm_hash(t), ms, ms))
    resp = JSONResponse({"ok": True})
    resp.set_cookie(ADMIN_COOKIE, t, max_age=FOREVER, httponly=True, samesite="lax")
    return resp


@app.post("/api/uadmin/logout")
def api_uadmin_logout(request: Request):
    t = request.cookies.get(ADMIN_COOKIE) or ""
    if t:
        with db() as con:
            con.execute("DELETE FROM admin_sessions WHERE token=?", (_adm_hash(t),))
    resp = JSONResponse({"ok": True})
    resp.delete_cookie(ADMIN_COOKIE, samesite="lax")
    return resp


