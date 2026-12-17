# ---------------------------------------------------------------- บัญชีผู้ใช้ (สมัครสมาชิก / เข้าสู่ระบบ ด้วยรหัสพนักงาน)
DEPTS = ("QC", "PD", "TP", "QM", "QA", "EN", "RD")  # EN = วิศวกรรม: เข้าหน้า Retort Analysis ได้เลย (ดูอย่างเดียว)
USER_COOKIE = "pc_user"
ADMIN_COOKIE = "pc_uadmin"
ADMIN_PASS = os.environ.get("ADMIN_PASS", "Admin#12345")  # รหัส Admin สำหรับหน้าจัดการผู้ใช้ (/users.html)
FOREVER = 10 * 365 * 24 * 3600  # เข้าสู่ระบบครั้งเดียว อยู่จนกว่าจะกดออกจากระบบ
_EMP_RE = re.compile(r"^[A-Za-z0-9._-]{2,20}$")
_login_fail = {}  # (ip, emp_id) → [เวลาที่ใส่รหัสผิด]


def _pw_hash(pw: str, salt: Optional[bytes] = None) -> str:
    salt = salt or secrets.token_bytes(16)
    h = hashlib.pbkdf2_hmac("sha256", pw.encode("utf-8"), salt, 200_000)
    return f"pbkdf2${salt.hex()}${h.hex()}"


def _pw_ok(pw: str, stored: str) -> bool:
    try:
        _, salt, h = stored.split("$")
        return secrets.compare_digest(_pw_hash(pw, bytes.fromhex(salt)).split("$")[2], h)
    except Exception:
        return False


def _tok_hash(t: str) -> str:
    return hashlib.sha256(("sess:" + t).encode()).hexdigest()


_SEEN_AT = {}  # token → เวลาที่เขียน last_seen ล่าสุด (ในหน่วยความจำ)


def _me(request: Request):
    """ผู้ใช้ที่เข้าสู่ระบบอยู่ (จาก cookie) หรือ None"""
    if hasattr(request.state, "user"):
        return request.state.user
    t = request.cookies.get(USER_COOKIE) or ""
    u = None
    if t:
        with db() as con:
            r = con.execute("SELECT u.emp_id, u.name, u.dept, u.factory, u.active, s.last_seen FROM user_sessions s JOIN users u ON u.emp_id=s.emp_id "
                            "WHERE s.token=?", (_tok_hash(t),)).fetchone()
            if r and r["active"]:
                u = {"emp_id": r["emp_id"], "name": r["name"], "dept": r["dept"], "factory": r["factory"] or FAC_DEFAULT}
                nowms = int(_time.time() * 1000)
                th = _tok_hash(t)
                # อัปเดตบ่อยพอให้รู้ว่าใครออนไลน์ · ครั้งเดียวต่อ 45 วินาทีต่อเครื่อง: เปิดหน้าที่มีรูปหลายสิบรูป (Follow Up)
                # ทุกคำขอรูปเห็น last_seen เก่าพร้อมกัน → เคยเขียนฐานข้อมูลซ้ำหลายสิบครั้งต่อคิวกัน ทำให้รูปขึ้นช้า
                if nowms - r["last_seen"] > 45_000 and nowms - _SEEN_AT.get(th, 0) > 45_000:
                    _SEEN_AT[th] = nowms
                    if len(_SEEN_AT) > 5000:
                        _SEEN_AT.clear()
                    con.execute("UPDATE user_sessions SET last_seen=? WHERE token=?", (nowms, th))
    request.state.user = u
    return u


def _me_name(request: Request, fallback: str = "") -> str:
    u = _me(request)
    return u["name"] if u else fallback


def _fail_check(request: Request, emp: str):
    key = (request.client.host if request.client else "", emp.lower())
    now_s = _time.time()
    L = [t for t in _login_fail.get(key, []) if now_s - t < 600]
    _login_fail[key] = L
    if len(L) >= 5:
        raise HTTPException(429, "ใส่รหัสผิดหลายครั้ง ลองใหม่อีก 10 นาที")
    return key


# หน้าหลักต้องเข้าสู่ระบบก่อน · ยกเว้นหน้า Retort (มีรหัสของตัวเอง) และการเข้าสู่ระบบเอง
_USER_FREE = ("/api/auth/", "/api/retort", "/api/login", "/api/admin/check", "/api/uadmin/", "/api/live")

# ---- อัปเดตสด (realtime): บันทึกสำเร็จ → เลขเวอร์ชันเพิ่ม → หน้าที่เปิดอยู่ได้รับสัญญาณทันที แล้วดึงเฉพาะส่วนที่เปลี่ยน
LIVE_VER = {"rt": 0, "pc": 0, "chat": 0}
_LIVE_SKIP = ("/api/auth/", "/api/login", "/api/retort/login", "/api/retort/logout", "/api/retort/ai", "/api/retort/live",
              "/api/admin/check", "/api/slides/check", "/api/uadmin/login", "/api/uadmin/logout", "/api/retort/tp/parse", "/api/live", "/api/me/", "/api/chat")


def live_bump(ch: str):
    LIVE_VER[ch] = LIVE_VER.get(ch, 0) + 1


@app.middleware("http")
async def user_gate(request: Request, call_next):
    path = request.url.path
    u = await run_in_threadpool(_me, request) if path.startswith(("/api/", "/uploads/", "/t/")) and request.cookies.get(USER_COOKIE) else None
    if path.startswith(("/api/", "/uploads/", "/t/")) and not path.startswith(_USER_FREE) and not u \
            and not (path.startswith(("/uploads/", "/t/")) and _rt_cookie_ok(request)):  # หน้า Retort (เข้าด้วยรหัส) ดูรูปผลตรวจ PC/GMP ได้
        return JSONResponse({"detail": "LOGIN_REQUIRED"}, status_code=401)
    _CUR_FAC.set((u or {}).get("factory") or FAC_DEFAULT)  # Checklist ของโรงงานผู้ใช้
    t0 = _time.perf_counter()
    resp = await call_next(request)
    dt = _time.perf_counter() - t0
    if dt > 1.0 and path.startswith("/api/") and not path.startswith(("/api/live", "/api/retort/ai", "/api/retort/live", "/api/retort/tp/parse")):
        print(f"[ช้า] {request.method} {path} {dt * 1000:.0f} ms", flush=True)  # ไว้ดูว่าส่วนไหนของเซิร์ฟเวอร์ช้า
    if request.method != "GET" and path.startswith("/api/") and resp.status_code < 400 and not path.startswith(_LIVE_SKIP):
        live_bump("rt" if path.startswith("/api/retort") else "pc")  # มีการเปลี่ยนข้อมูล → แจ้งหน้าที่เปิดอยู่
    return resp


@app.get("/api/live")
async def api_live(request: Request, ch: str = "pc"):
    """ช่องอัปเดตสด (Server-Sent Events): ส่งเลขเวอร์ชันทุกครั้งที่ข้อมูลเปลี่ยน · rt = Retort · pc = หน้าหลัก"""
    ch = ch if ch in LIVE_VER else "pc"
    ok = _rt_role(request) if ch == "rt" else await run_in_threadpool(_me, request)  # chat = แชทชุมชน (ต้องมีบัญชี)
    if not ok:
        raise HTTPException(401, "LOGIN_REQUIRED")

    async def gen():
        last, t0, beat = None, _time.monotonic(), _time.monotonic()
        yield "retry: 2000\n\n"
        while _time.monotonic() - t0 < 300:  # ต่ออายุทุก 5 นาที (เบราว์เซอร์ต่อใหม่ให้เอง)
            v = LIVE_VER[ch]
            if v != last:
                last = v
                yield f"data: {v}\n\n"
            elif _time.monotonic() - beat > 20:
                beat = _time.monotonic()
                yield ": ping\n\n"  # กันสายหลุดเพราะเงียบนาน
            if await request.is_disconnected():
                break
            await asyncio.sleep(0.4)

    return StreamingResponse(gen(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no", "Connection": "keep-alive"})


def _set_session(resp, emp_id: str):
    t = secrets.token_urlsafe(32)
    ms = int(_time.time() * 1000)
    with db() as con:
        con.execute("INSERT INTO user_sessions(token, emp_id, created_at, last_seen) VALUES(?,?,?,?)", (_tok_hash(t), emp_id, ms, ms))
    resp.set_cookie(USER_COOKIE, t, max_age=FOREVER, httponly=True, samesite="lax")


def _user_out(r) -> dict:
    return {"emp_id": r["emp_id"], "name": r["name"], "dept": r["dept"], "factory": (r["factory"] if "factory" in r.keys() else "") or FAC_DEFAULT}


@app.get("/api/auth/me")
def api_auth_me(request: Request):
    u = _me(request)
    resp = JSONResponse({"user": u, "depts": DEPTS, "factories": FACTORIES})
    t = request.cookies.get(USER_COOKIE)
    if u and t:  # ต่ออายุ cookie ทุกครั้งที่เปิดแอป → ไม่หลุดเอง
        resp.set_cookie(USER_COOKIE, t, max_age=FOREVER, httponly=True, samesite="lax")
    return resp


@app.post("/api/auth/register")
async def api_auth_register(request: Request):
    d = await request.json()
    name = " ".join(str(d.get("name") or "").split())[:60]
    emp = str(d.get("emp_id") or "").strip()
    dept = str(d.get("dept") or "").strip().upper()
    fac = str(d.get("factory") or "").strip().upper()
    pw = str(d.get("password") or "")
    if not name:
        raise HTTPException(400, "กรอกชื่อ")
    if fac not in FACTORIES:
        raise HTTPException(400, "เลือกสังกัดโรงงาน")
    if not _EMP_RE.match(emp):
        raise HTTPException(400, "รหัสพนักงานใช้ตัวอักษร/ตัวเลข 2–20 ตัว")
    if dept not in DEPTS:
        raise HTTPException(400, "เลือกแผนก")
    if len(pw) < 6:
        raise HTTPException(400, "รหัสผ่านอย่างน้อย 6 ตัว")
    with db() as con:
        if con.execute("SELECT 1 FROM users WHERE lower(emp_id)=lower(?)", (emp,)).fetchone():
            raise HTTPException(409, "รหัสพนักงานนี้สมัครไว้แล้ว · ไปที่ เข้าสู่ระบบ")
        con.execute("INSERT INTO users(emp_id, name, dept, factory, pw, created_at) VALUES(?,?,?,?,?,?)",
                    (emp, name, dept, fac, await run_in_threadpool(_pw_hash, pw), int(_time.time() * 1000)))
    resp = JSONResponse({"ok": True, "user": {"emp_id": emp, "name": name, "dept": dept, "factory": fac}})
    _set_session(resp, emp)
    return resp


@app.post("/api/auth/login")
async def api_auth_login(request: Request):
    d = await request.json()
    emp, pw = str(d.get("emp_id") or "").strip(), str(d.get("password") or "")
    key = _fail_check(request, emp)
    with db() as con:
        r = con.execute("SELECT * FROM users WHERE lower(emp_id)=lower(?)", (emp,)).fetchone()
    if not r or not await run_in_threadpool(_pw_ok, pw, r["pw"]):
        _login_fail.setdefault(key, []).append(_time.time())
        raise HTTPException(401, "รหัสพนักงานหรือรหัสผ่านไม่ถูกต้อง")
    if not r["active"]:  # รหัสถูกแล้วจึงบอกว่าถูกระงับ (ไม่เผยว่ามีบัญชีนี้)
        raise HTTPException(403, "บัญชีนี้ถูกระงับ · ติดต่อผู้ดูแลระบบ")
    _login_fail.pop(key, None)
    resp = JSONResponse({"ok": True, "user": _user_out(r)})
    _set_session(resp, r["emp_id"])
    return resp


@app.post("/api/auth/logout")
def api_auth_logout(request: Request):
    t = request.cookies.get(USER_COOKIE) or ""
    if t:
        with db() as con:
            con.execute("DELETE FROM user_sessions WHERE token=?", (_tok_hash(t),))
    resp = JSONResponse({"ok": True})
    resp.delete_cookie(USER_COOKIE, samesite="lax")
    return resp


@app.post("/api/auth/reset")
async def api_auth_reset(request: Request):
    """ลืมรหัสผ่าน: พนักงานตั้งรหัสผ่านใหม่เองได้เลย (ไม่ต้องใช้รหัสหัวหน้า) · ต้องพิมพ์ยืนยันให้ตรงกัน · ออกจากระบบทุกเครื่องของคนนั้น"""
    d = await request.json()
    emp, pw = str(d.get("emp_id") or "").strip(), str(d.get("password") or "")
    key = _fail_check(request, "reset:" + emp)
    if len(pw) < 6:
        raise HTTPException(400, "รหัสผ่านอย่างน้อย 6 ตัว")
    if "password2" in d and str(d.get("password2") or "") != pw:
        raise HTTPException(400, "รหัสผ่านทั้งสองช่องไม่ตรงกัน")
    with db() as con:
        r = con.execute("SELECT emp_id FROM users WHERE lower(emp_id)=lower(?)", (emp,)).fetchone()
        if not r:
            _login_fail.setdefault(key, []).append(_time.time())
            raise HTTPException(404, "ไม่พบรหัสพนักงานนี้")
        con.execute("UPDATE users SET pw=? WHERE emp_id=?", (await run_in_threadpool(_pw_hash, pw), r["emp_id"]))
        con.execute("DELETE FROM user_sessions WHERE emp_id=?", (r["emp_id"],))
    for k in [k for k in _login_fail if k[1] in (r["emp_id"].lower(), "reset:" + r["emp_id"].lower())]:
        _login_fail.pop(k, None)  # ตั้งรหัสใหม่แล้ว ปลดล็อกการใส่รหัสผิด
    return {"ok": True}


