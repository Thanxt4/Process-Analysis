# ---------------------------------------------------------------- ตั้งค่าหน้าบ้าน (Admin) + ภาพรวมระบบ
SITE_PATH = DATA_DIR / "site_settings.json"
START_MS = int(_time.time() * 1000)
SITE_TABS = ("form", "check", "follow", "slides")
SITE_FEATS = ("bell", "online", "search", "comments", "followbtn", "retort", "install", "chat")
SITE_TONES = ("info", "warn", "bad", "ok")
# แถบในหน้า Retort Analysis ที่ Admin ซ่อนได้ แยกตามแผนก (มีผลกับทุกบัญชีของแผนกนั้น)
RT_TABS = ("log", "list", "pd", "followup", "runs", "board", "analyze", "pcgmp", "progs", "survey", "ai", "settings", "ui")
RT_HIDE_DEPTS = ("QC", "PD", "TP", "EN")


def _rt_hide(src):
    src = src if isinstance(src, dict) else {}
    return {d: [k for k in RT_TABS if isinstance(src.get(d), list) and k in src[d]] for d in RT_HIDE_DEPTS}


def _site_default():
    return {"tabs": {k: True for k in SITE_TABS}, "feats": {k: True for k in SITE_FEATS},
            "banner": {"on": False, "text": "", "tone": "info"}, "rt_hide": _rt_hide({}), "updated_at": 0, "updated_by": ""}


def site_settings():
    out = _site_default()
    try:
        d = json.loads(SITE_PATH.read_text(encoding="utf-8")) if SITE_PATH.exists() else {}
    except (OSError, ValueError):
        d = {}
    for grp, keys in (("tabs", SITE_TABS), ("feats", SITE_FEATS)):
        src = d.get(grp) if isinstance(d.get(grp), dict) else {}
        for k in keys:
            if isinstance(src.get(k), bool):
                out[grp][k] = src[k]
    if not any(out["tabs"].values()):
        out["tabs"]["form"] = True  # ต้องมีอย่างน้อย 1 แถบ
    b = d.get("banner") if isinstance(d.get("banner"), dict) else {}
    out["banner"] = {"on": bool(b.get("on")), "text": " ".join(str(b.get("text") or "").split())[:300],
                     "tone": b.get("tone") if b.get("tone") in SITE_TONES else "info"}
    out["rt_hide"] = _rt_hide(d.get("rt_hide"))
    out["updated_at"] = int(d.get("updated_at") or 0)
    out["updated_by"] = str(d.get("updated_by") or "")[:60]
    return out


@app.get("/api/site")
def api_site():
    """ค่าตั้งหน้าบ้าน (ทุกคนอ่านได้): แถบที่เปิด · ฟีเจอร์ที่เปิด · ประกาศ"""
    s = site_settings()
    s.pop("updated_by", None)
    return s


@app.get("/api/uadmin/site")
def api_uadmin_site(request: Request):
    _need_admin(request)
    return site_settings()


@app.post("/api/uadmin/site")
async def api_uadmin_site_save(request: Request):
    _need_admin(request)
    d = await request.json()
    cur = site_settings()
    for grp in ("tabs", "feats"):
        if isinstance(d.get(grp), dict):
            for k, v in d[grp].items():
                if k in cur[grp] and isinstance(v, bool):
                    cur[grp][k] = v
    if not any(cur["tabs"].values()):
        raise HTTPException(400, "ต้องเปิดอย่างน้อย 1 แถบ")
    if isinstance(d.get("banner"), dict):
        b = d["banner"]
        cur["banner"] = {"on": bool(b.get("on")), "text": " ".join(str(b.get("text") or "").split())[:300],
                         "tone": b.get("tone") if b.get("tone") in SITE_TONES else "info"}
    if isinstance(d.get("rt_hide"), dict):
        cur["rt_hide"] = _rt_hide(d["rt_hide"])
    cur["updated_at"] = int(_time.time() * 1000)
    cur["updated_by"] = "Admin"
    tmp = SITE_PATH.with_suffix(".tmp")
    tmp.write_text(json.dumps(cur, ensure_ascii=False, indent=1), encoding="utf-8")
    tmp.replace(SITE_PATH)
    return cur


_SIZE_CACHE = {"at": 0, "uploads": 0, "files": 0}


def _dir_stats(p: Path):
    tot = n = 0
    for root, _dirs, files in os.walk(p):
        for fn in files:
            try:
                tot += os.path.getsize(os.path.join(root, fn))
                n += 1
            except OSError:
                pass
    return tot, n


@app.get("/api/uadmin/monitor")
def api_uadmin_monitor(request: Request):
    """ภาพรวมระบบสำหรับ Admin: ใครออนไลน์ · ตัวเลขรอบนี้ · กิจกรรมล่าสุด · สถานะเซิร์ฟเวอร์"""
    _need_admin(request)
    nowms = int(_time.time() * 1000)
    rd = round_of(now()).isoformat()
    with db() as con:
        online = [dict(r) for r in con.execute(
            """SELECT u.name, u.dept, MAX(s.last_seen) AS seen, COUNT(*) AS devices FROM user_sessions s JOIN users u ON u.emp_id=s.emp_id
               WHERE u.active=1 GROUP BY u.emp_id HAVING MAX(s.last_seen) >= ? ORDER BY seen DESC""", (nowms - ONLINE_MS,))]
        users = con.execute("SELECT COUNT(*) AS n, SUM(active) AS a FROM users").fetchone()
        active7 = con.execute("SELECT COUNT(DISTINCT emp_id) AS n FROM user_sessions WHERE last_seen >= ?", (nowms - 7 * 864e5,)).fetchone()["n"]
        sub = con.execute("SELECT COUNT(*) AS n, SUM(status='พบปัญหา') AS ng, COUNT(DISTINCT inspector) AS who FROM submissions WHERE round_date=?", (rd,)).fetchone()
        recent = [dict(r) for r in con.execute(
            "SELECT inspector, area_id, status, created_at, round_date FROM submissions ORDER BY created_at DESC LIMIT 15")]
        fus = [json.loads(r["data"]) for r in con.execute("SELECT data FROM followups WHERE status!='done'")]
        rp_today = con.execute("SELECT COUNT(*) AS n FROM retort_problems WHERE date=?", (rd,)).fetchone()["n"]
        rp_all = con.execute("SELECT COUNT(*) AS n FROM retort_problems").fetchone()["n"]
        runs_today = con.execute("SELECT COUNT(*) AS n, COALESCE(SUM(n),0) AS cyc FROM retort_runs WHERE date=?", (rd,)).fetchone()
        cm_today = con.execute("SELECT COUNT(*) AS n FROM item_comments WHERE created_at >= ?", (int(datetime.combine(round_of(now()), CUTOFF, TZ).timestamp() * 1000),)).fetchone()["n"]
        sv = con.execute("SELECT COUNT(*) AS n FROM retort_surveys").fetchone()["n"]
    today = round_of(now())
    over = sum(1 for x in fus if x.get("due") and str(x["due"]) < today.isoformat())
    for r in recent:
        it = ITEM_MAP.get(r["area_id"], {})
        r["title"] = f'{it.get("no", "")} {it.get("name", r["area_id"])}'.strip()
        r["zone"] = it.get("zone", "")
    if nowms - _SIZE_CACHE["at"] > 600_000:
        _SIZE_CACHE["uploads"], _SIZE_CACHE["files"] = _dir_stats(UPLOAD_DIR) if UPLOAD_DIR.exists() else (0, 0)
        _SIZE_CACHE["at"] = nowms
    du = shutil.disk_usage(DATA_DIR)
    total_items = sum(len(z.get("items", [])) for z in AREAS.get("zones", []))
    return {
        "now": nowms, "round": rd, "cutoff": CUTOFF.strftime("%H:%M"),
        "online": online, "users": {"total": users["n"] or 0, "active": users["a"] or 0, "active7": active7},
        "round_stats": {"subs": sub["n"] or 0, "ng": sub["ng"] or 0, "inspectors": sub["who"] or 0, "items": total_items, "comments": cm_today},
        "followups": {"open": len(fus), "over": over, "urgent": sum(1 for x in fus if x.get("urgent"))},
        "retort": {"today": rp_today, "all": rp_all, "runs_rows": runs_today["n"], "cycles": runs_today["cyc"], "surveys": sv},
        "recent": recent,
        "server": {"started": START_MS, "db_bytes": DB_PATH.stat().st_size if DB_PATH.exists() else 0,
                   "uploads_bytes": _SIZE_CACHE["uploads"], "uploads_files": _SIZE_CACHE["files"],
                   "disk_total": du.total, "disk_free": du.free, "data_dir": str(DATA_DIR)},
        "site": site_settings(),
    }


@app.get("/api/uadmin/users")
def api_uadmin_users(request: Request):
    _need_admin(request)
    with db() as con:
        rows = con.execute("""SELECT u.emp_id, u.name, u.dept, u.factory, u.active, u.created_at,
                                     (SELECT MAX(last_seen) FROM user_sessions s WHERE s.emp_id=u.emp_id) AS last_seen,
                                     (SELECT COUNT(*) FROM user_sessions s WHERE s.emp_id=u.emp_id) AS devices,
                                     (SELECT COUNT(*) FROM submissions b WHERE b.inspector=u.name) AS subs
                              FROM users u ORDER BY u.created_at DESC""").fetchall()
    return {"users": [dict(r) for r in rows], "depts": DEPTS, "factories": FACTORIES}


def _uadmin_user(con, emp: str):
    r = con.execute("SELECT * FROM users WHERE lower(emp_id)=lower(?)", (emp,)).fetchone()
    if not r:
        raise HTTPException(404, "ไม่พบผู้ใช้นี้")
    return r


@app.post("/api/uadmin/users")
async def api_uadmin_create(request: Request):
    _need_admin(request)
    d = await request.json()
    name, emp = " ".join(str(d.get("name") or "").split())[:60], str(d.get("emp_id") or "").strip()
    dept, pw = str(d.get("dept") or "").upper(), str(d.get("password") or "")
    fac = str(d.get("factory") or FAC_DEFAULT).upper()
    if fac not in FACTORIES:
        raise HTTPException(400, "สังกัดโรงงานไม่ถูกต้อง")
    if not name or not _EMP_RE.match(emp) or dept not in DEPTS or len(pw) < 6:
        raise HTTPException(400, "กรอกชื่อ รหัสพนักงาน (2–20 ตัว) แผนก และรหัสผ่านอย่างน้อย 6 ตัว")
    with db() as con:
        if con.execute("SELECT 1 FROM users WHERE lower(emp_id)=lower(?)", (emp,)).fetchone():
            raise HTTPException(409, "รหัสพนักงานนี้มีอยู่แล้ว")
        con.execute("INSERT INTO users(emp_id, name, dept, factory, pw, created_at) VALUES(?,?,?,?,?,?)",
                    (emp, name, dept, fac, await run_in_threadpool(_pw_hash, pw), int(_time.time() * 1000)))
    return {"ok": True}


@app.post("/api/uadmin/users/{emp}")
async def api_uadmin_update(emp: str, request: Request):
    """แก้ชื่อ / แผนก / เปิด-ระงับ / ตั้งรหัสผ่านใหม่ / ออกจากระบบทุกเครื่อง"""
    _need_admin(request)
    d = await request.json()
    with db() as con:
        r = _uadmin_user(con, emp)
        if "name" in d:
            name = " ".join(str(d.get("name") or "").split())[:60]
            if not name:
                raise HTTPException(400, "กรอกชื่อ")
            con.execute("UPDATE users SET name=? WHERE emp_id=?", (name, r["emp_id"]))
        if "dept" in d:
            if str(d["dept"]).upper() not in DEPTS:
                raise HTTPException(400, "แผนกไม่ถูกต้อง")
            con.execute("UPDATE users SET dept=? WHERE emp_id=?", (str(d["dept"]).upper(), r["emp_id"]))
        if "factory" in d:
            if str(d["factory"]).upper() not in FACTORIES:
                raise HTTPException(400, "สังกัดโรงงานไม่ถูกต้อง")
            con.execute("UPDATE users SET factory=? WHERE emp_id=?", (str(d["factory"]).upper(), r["emp_id"]))
        if "active" in d:
            con.execute("UPDATE users SET active=? WHERE emp_id=?", (1 if d["active"] else 0, r["emp_id"]))
            if not d["active"]:
                con.execute("DELETE FROM user_sessions WHERE emp_id=?", (r["emp_id"],))
        if d.get("password"):
            if len(str(d["password"])) < 6:
                raise HTTPException(400, "รหัสผ่านอย่างน้อย 6 ตัว")
            con.execute("UPDATE users SET pw=? WHERE emp_id=?", (await run_in_threadpool(_pw_hash, str(d["password"])), r["emp_id"]))
            con.execute("DELETE FROM user_sessions WHERE emp_id=?", (r["emp_id"],))
        if d.get("logout"):
            con.execute("DELETE FROM user_sessions WHERE emp_id=?", (r["emp_id"],))
        new_emp = str(d.get("emp_id") or "").strip()
        if new_emp and new_emp != r["emp_id"]:
            _uadmin_rename(con, r["emp_id"], new_emp)
    for k in [k for k in _login_fail if k[1] == r["emp_id"].lower()]:
        _login_fail.pop(k, None)
    return {"ok": True, "emp_id": new_emp or r["emp_id"]}


def _uadmin_rename(con, old: str, new: str):
    """เปลี่ยนรหัสพนักงาน: ย้ายทุกอย่างที่ผูกกับรหัสเดิมไปรหัสใหม่ (เครื่องที่เข้าระบบอยู่ ค่าที่ตั้งไว้ คลังรูป ลายเซ็น ผู้รับผิดชอบพื้นที่)"""
    if not _EMP_RE.match(new):
        raise HTTPException(400, "รหัสพนักงาน 2–20 ตัว (ตัวอักษรอังกฤษ ตัวเลข . _ -)")
    if con.execute("SELECT 1 FROM users WHERE lower(emp_id)=lower(?) AND emp_id<>?", (new, old)).fetchone():
        raise HTTPException(409, "รหัสพนักงานนี้มีผู้ใช้อื่นอยู่แล้ว")
    con.execute("UPDATE users SET emp_id=? WHERE emp_id=?", (new, old))
    con.execute("UPDATE user_sessions SET emp_id=? WHERE emp_id=?", (new, old))
    con.execute("UPDATE user_prefs SET emp_id=? WHERE emp_id=?", (new, old))
    try:
        con.execute("UPDATE OR IGNORE photo_lib SET emp_id=? WHERE emp_id=?", (new, old))
    except Exception:
        pass  # ยังไม่มีตาราง photo_lib
    try:
        for n in range(1, SIG_MAX + 1):
            a, b = _sig_path(old, n), _sig_path(new, n)
            if a.exists() and a != b and not b.exists():
                a.replace(b)
    except Exception:
        pass
    changed = False
    for z in AREAS.get("zones", []):
        if old in (z.get("resp") or []):
            z["resp"] = [new if x == old else x for x in z["resp"]]
            changed = True
    if changed:
        _save_areas(AREAS, "rename_emp")


@app.delete("/api/uadmin/users/{emp}")
def api_uadmin_delete(emp: str, request: Request):
    _need_admin(request)
    with db() as con:
        r = _uadmin_user(con, emp)
        con.execute("DELETE FROM user_sessions WHERE emp_id=?", (r["emp_id"],))
        con.execute("DELETE FROM users WHERE emp_id=?", (r["emp_id"],))
    return {"ok": True}


