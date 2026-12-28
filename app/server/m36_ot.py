# ---------- แบบฟอร์มกรอก OT รายวัน (เฉพาะแผนก QC) · แบ่งเป็นงวด: งวด 1 = วันที่ 1–15 · งวด 2 = วันที่ 16–สิ้นเดือน ----------
# ตอนนี้ล็อคไว้: เข้าได้ด้วยรหัส EDIT_PIN (2780) · ส่งออก Excel ตามแบบฟอร์มนำเข้า OT (emCode … CreaterName)
# พนักงานแต่ละบัญชีกรอก OT ของตัวเอง (รหัส/ชื่อพนักงานบันทึกไว้ครั้งแรก) · โหมดหัวหน้า (รหัส) = เห็นทุกคน + ตั้งค่า + ส่งออก Excel
# เก็บไฟล์ละงวด: data/ot/2027-01-1.json · ตั้งค่า (รายชื่อพนักงาน / ผู้อนุมัติ / เวลาเริ่มต้น): data/ot/settings.json
import calendar as _cal
import urllib.parse

OT_DIR = DATA_DIR / "ot"
OT_COOKIE = "ot_tok"
OT_MGR_COOKIE = "ot_mgr"
OT_START = "2027-01"  # เริ่มใช้งานเดือนมกราคม 2570
_OT_LOCK = threading.Lock()
_OT_HM = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")
OT_COLS = ["emCode", "emName", "OTDateFrom", "StartWorkingTime", "OTDateTo", "EndWorkingTime",
           "SupervisorCode", "SupervisorName", "AdminCode", "AdminName", "CreaterCode", "CreaterName"]


def _ot_tok() -> str:
    return hashlib.sha256(("ot:" + EDIT_PIN).encode()).hexdigest()[:32]


def _ot_mgr_tok() -> str:
    return hashlib.sha256(("ot-mgr:" + EDIT_PIN).encode()).hexdigest()[:32]


def _ot_is_mgr(request: Request) -> bool:
    return bool(EDIT_PIN) and request.cookies.get(OT_MGR_COOKIE) == _ot_mgr_tok()


def _ot_need_mgr(request: Request):
    u = _ot_auth(request)
    if not _ot_is_mgr(request):
        raise HTTPException(403, "เฉพาะโหมดหัวหน้า")
    return u


def _ot_auth(request: Request, unlocked: bool = True):
    u = _me(request)
    if not u:
        raise HTTPException(401, "LOGIN_REQUIRED")
    if (u.get("dept") or "").upper() != "QC":
        raise HTTPException(403, "แบบฟอร์ม OT สำหรับแผนก QC เท่านั้น")
    if unlocked and request.cookies.get(OT_COOKIE) != _ot_tok():
        raise HTTPException(403, "OT_LOCKED")
    return u


def _ot_read(p: Path, dflt):
    try:
        return json.loads(p.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return dflt


def _ot_write(p: Path, data):
    OT_DIR.mkdir(parents=True, exist_ok=True)
    tmp = p.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    tmp.replace(p)


def _ot_s(v, n=80) -> str:
    return str(v if v is not None else "").strip()[:n]


def _ot_hm(v, d="") -> str:
    v = _ot_s(v, 5)
    if re.match(r"^\d:\d\d$", v):
        v = "0" + v
    return v if _OT_HM.match(v) else d


def _ot_who(d) -> dict:
    d = d if isinstance(d, dict) else {}
    return {"code": _ot_s(d.get("code"), 30), "name": _ot_s(d.get("name"))}


OT_DEFAULT_SET = {"people": [], "sup": {"code": "", "name": ""}, "admin": {"code": "", "name": ""},
                  "creator": {"code": "", "name": ""}, "start": "07:00", "end": "17:30"}


def _ot_settings() -> dict:
    s = dict(OT_DEFAULT_SET)
    s.update(_ot_read(OT_DIR / "settings.json", {}) or {})
    return s


def _ot_period(y: int, m: int, p: int):
    if not (2020 <= y <= 2100 and 1 <= m <= 12 and p in (1, 2)):
        raise HTTPException(400, "งวดไม่ถูกต้อง")
    last = _cal.monthrange(y, m)[1]
    a, b = (1, 15) if p == 1 else (16, last)
    return OT_DIR / f"{y:04d}-{m:02d}-{p}.json", [date(y, m, d).isoformat() for d in range(a, b + 1)]


@app.get("/api/ot/state")
def api_ot_state(request: Request):
    """สถานะการเข้า: ยังล็อคอยู่ไหม · วันเริ่มใช้งาน"""
    u = _ot_auth(request, unlocked=False)
    return {"ok": True, "unlocked": request.cookies.get(OT_COOKIE) == _ot_tok(), "start": OT_START, "me": u,
            "mgr": _ot_is_mgr(request), "profile": _ot_profiles().get(u["emp_id"])}


def _ot_profiles() -> dict:
    return _ot_read(OT_DIR / "profiles.json", {}) or {}


@app.put("/api/ot/me")
async def api_ot_me_put(request: Request):
    """รหัส/ชื่อพนักงาน (emCode / emName) ของบัญชีนี้ · กรอกครั้งแรกครั้งเดียว · เพิ่มเข้ารายชื่อของหัวหน้าให้อัตโนมัติ"""
    u = _ot_auth(request)
    d = await request.json()
    code, name = _ot_s(d.get("code"), 30).upper(), _ot_s(d.get("name"))
    if not code or not name:
        raise HTTPException(400, "กรอกรหัสพนักงานและชื่อ-สกุลให้ครบ")
    with _OT_LOCK:
        pf = _ot_profiles()
        if any(k != u["emp_id"] and (v or {}).get("code") == code for k, v in pf.items()):
            raise HTTPException(400, f"รหัส {code} มีบัญชีอื่นใช้แล้ว")
        old = (pf.get(u["emp_id"]) or {}).get("code")
        pf[u["emp_id"]] = {"code": code, "name": name}
        _ot_write(OT_DIR / "profiles.json", pf)
        st = _ot_settings()
        ppl = st.get("people") or []
        hit = next((x for x in ppl if x.get("code") in (code, old) and x.get("code")), None)
        if hit:
            hit.update({"code": code, "name": name})
        else:
            ppl.append({"code": code, "name": name})
        st["people"] = ppl
        _ot_write(OT_DIR / "settings.json", st)
    return {"ok": True, "profile": pf[u["emp_id"]]}


@app.post("/api/ot/mgr")
async def api_ot_mgr(request: Request):
    """เข้าโหมดหัวหน้า (เห็นทุกคน · ตั้งค่า · ส่งออก Excel) ด้วยรหัส · {pin} หรือ {off: true} เพื่อออก"""
    _ot_auth(request)
    d = await request.json()
    r = JSONResponse({"ok": True})
    if d.get("off"):
        r.delete_cookie(OT_MGR_COOKIE)
        return r
    if not EDIT_PIN or _ot_s(d.get("pin"), 20) != EDIT_PIN:
        raise HTTPException(403, "รหัสไม่ถูกต้อง")
    r.set_cookie(OT_MGR_COOKIE, _ot_mgr_tok(), max_age=180 * 86400, httponly=True, samesite="lax")
    return r


@app.post("/api/ot/unlock")
async def api_ot_unlock(request: Request):
    _ot_auth(request, unlocked=False)
    d = await request.json()
    if not EDIT_PIN or _ot_s(d.get("pin"), 20) != EDIT_PIN:
        raise HTTPException(403, "รหัสไม่ถูกต้อง")
    r = JSONResponse({"ok": True})
    r.set_cookie(OT_COOKIE, _ot_tok(), max_age=180 * 86400, httponly=True, samesite="lax")
    return r


@app.post("/api/ot/lock")
def api_ot_lock(request: Request):
    r = JSONResponse({"ok": True})
    r.delete_cookie(OT_COOKIE)
    r.delete_cookie(OT_MGR_COOKIE)
    return r


@app.get("/api/ot/settings")
def api_ot_settings_get(request: Request):
    _ot_auth(request)
    return {"ok": True, "settings": _ot_settings()}


@app.put("/api/ot/settings")
async def api_ot_settings_put(request: Request):
    u = _ot_need_mgr(request)
    d = await request.json()
    ppl, seen = [], set()
    for x in (d.get("people") or [])[:200]:
        c, n = _ot_s((x or {}).get("code"), 30), _ot_s((x or {}).get("name"))
        if (c or n) and (c or n) not in seen:
            seen.add(c or n)
            ppl.append({"code": c, "name": n})
    s = {"people": ppl, "sup": _ot_who(d.get("sup")), "admin": _ot_who(d.get("admin")), "creator": _ot_who(d.get("creator")),
         "start": _ot_hm(d.get("start"), "07:00"), "end": _ot_hm(d.get("end"), "17:30"),
         "updatedAt": int(now().timestamp() * 1000), "by": u["name"]}
    with _OT_LOCK:
        _ot_write(OT_DIR / "settings.json", s)
    return {"ok": True, "settings": s}


def _ot_load(y, m, p):
    f, days = _ot_period(y, m, p)
    d = _ot_read(f, {}) or {}
    return f, days, d


@app.get("/api/ot/period")
def api_ot_period_get(request: Request, y: int, m: int, p: int):
    u = _ot_auth(request)
    f, days, d = _ot_load(y, m, p)
    rows = d.get("rows") or []
    if not _ot_is_mgr(request):  # พนักงาน: เห็นเฉพาะของตัวเอง
        rows = [r for r in rows if r.get("u") == u["emp_id"]]
    return {"ok": True, "days": days, "rows": rows, "updatedAt": d.get("updatedAt") or 0, "by": d.get("by") or ""}


@app.put("/api/ot/period")
async def api_ot_period_put(request: Request, y: int, m: int, p: int):
    u = _ot_need_mgr(request)
    f, days, _ = _ot_load(y, m, p)
    d = await request.json()
    ok_days, rows, seen = set(days), [], set()
    for x in (d.get("rows") or [])[:5000]:
        x = x if isinstance(x, dict) else {}
        day, code, name = _ot_s(x.get("d"), 10), _ot_s(x.get("code"), 30), _ot_s(x.get("name"))
        st, en = _ot_hm(x.get("s")), _ot_hm(x.get("e"))
        if day not in ok_days or not (code or name) or not en or (day, code or name) in seen:
            continue
        seen.add((day, code or name))
        rows.append(_ot_row(day, code, name, st, en, _ot_s(x.get("u"), 40)))
    out = {"y": y, "m": m, "p": p, "rows": rows, "updatedAt": int(now().timestamp() * 1000), "by": u["name"]}
    with _OT_LOCK:
        cur = _ot_read(f, {}) or {}
        if d.get("base") is not None and int(cur.get("updatedAt") or 0) != int(d.get("base") or 0):  # มีคนบันทึกงวดนี้หลังเราโหลด
            raise HTTPException(409, "มีคนบันทึกงวดนี้เพิ่ม · โหลดข้อมูลใหม่แล้ว กรอกอีกครั้ง")
        _ot_write(f, out)
    return {"ok": True, "n": len(rows), "updatedAt": out["updatedAt"]}


def _ot_row(day, code, name, st, en, uid=""):
    r = {"d": day, "code": code, "name": name, "s": st or "07:00", "e": en}
    if uid:
        r["u"] = uid
    return r


@app.put("/api/ot/mine")
async def api_ot_mine_put(request: Request, y: int, m: int, p: int):
    """พนักงานบันทึก OT ของตัวเองในงวดนี้: {rows: [{d, s, e}]} → แทนที่เฉพาะแถวของบัญชีนี้"""
    u = _ot_auth(request)
    pf = _ot_profiles().get(u["emp_id"])
    if not pf:
        raise HTTPException(400, "กรอกรหัสพนักงานก่อน")
    f, days, _ = _ot_load(y, m, p)
    d = await request.json()
    ok_days, mine, seen = set(days), [], set()
    for x in (d.get("rows") or [])[:62]:
        x = x if isinstance(x, dict) else {}
        day, st, en = _ot_s(x.get("d"), 10), _ot_hm(x.get("s")), _ot_hm(x.get("e"))
        if day in ok_days and en and day not in seen:
            seen.add(day)
            mine.append(_ot_row(day, pf["code"], pf["name"], st, en, u["emp_id"]))
    with _OT_LOCK:
        cur = _ot_read(f, {}) or {}
        keep = [r for r in (cur.get("rows") or []) if r.get("u") != u["emp_id"] and not (not r.get("u") and r.get("code") == pf["code"])]
        out = {"y": y, "m": m, "p": p, "rows": keep + mine, "updatedAt": int(now().timestamp() * 1000), "by": u["name"]}
        _ot_write(f, out)
    return {"ok": True, "n": len(mine), "updatedAt": out["updatedAt"]}


@app.get("/api/ot/summary")
def api_ot_summary(request: Request, y: int):
    """จำนวนรายการของแต่ละงวดในปี (โฟลเดอร์ 1 JAN … 12 DEC · งวด 1 / 2) · พนักงาน = นับเฉพาะของตัวเอง"""
    u = _ot_auth(request)
    mgr = _ot_is_mgr(request)
    out = {}
    for m in range(1, 13):
        for p in (1, 2):
            d = _ot_read(_ot_period(y, m, p)[0], {}) or {}
            n = len([r for r in (d.get("rows") or []) if mgr or r.get("u") == u["emp_id"]])
            if n:
                out[f"{m}-{p}"] = n
    return {"ok": True, "y": y, "n": out}


def _ot_dmy(iso: str) -> str:
    y, m, d = iso.split("-")
    return f"{d}/{m}/{y}"


def _ot_xlsx(y, m, p):
    import xlsxwriter
    f, days, d = _ot_load(y, m, p)
    s = _ot_settings()
    order = {(x.get("code") or x.get("name")): i for i, x in enumerate(s.get("people") or [])}
    rows = sorted(d.get("rows") or [], key=lambda r: (r["d"], order.get(r.get("code") or r.get("name"), 999), r.get("code") or ""))
    bio = io.BytesIO()
    wb = xlsxwriter.Workbook(bio, {"in_memory": True})
    ws = wb.add_worksheet("OT")
    H = wb.add_format({"bold": False, "bg_color": "#FFFF00", "border": 1, "font_name": "Tahoma", "font_size": 9})
    C = wb.add_format({"border": 1, "font_name": "Tahoma", "font_size": 9, "num_format": "@"})
    CC = wb.add_format({"border": 1, "font_name": "Tahoma", "font_size": 9, "num_format": "@", "align": "center"})
    for i, t in enumerate(OT_COLS):
        ws.write_string(0, i, t, H)
    for i, w in enumerate([14, 22, 12, 14, 12, 14, 14, 18, 14, 18, 14, 18]):
        ws.set_column(i, i, w)
    who = [s["sup"], s["admin"], s["creator"]]
    for r, x in enumerate(rows, start=1):
        st, en = x.get("s") or s.get("start") or "07:00", x["e"]
        d_to = x["d"]
        if en <= st:  # เลิกงานหลังเที่ยงคืน → วันถัดไป
            d_to = (date.fromisoformat(x["d"]) + timedelta(days=1)).isoformat()
        vals = [x.get("code") or "", x.get("name") or "", _ot_dmy(x["d"]), st, _ot_dmy(d_to), en]
        if r == 1:  # ผู้อนุมัติ / ผู้สร้าง ใส่แถวแรกแถวเดียว (ตามแบบฟอร์มเดิม)
            for w in who:
                vals += [w.get("code") or "", w.get("name") or ""]
        else:
            vals += [""] * 6
        for c, v in enumerate(vals):
            ws.write_string(r, c, v, CC if c in (2, 3, 4, 5) else C)
    ws.autofilter(0, 0, max(1, len(rows)), len(OT_COLS) - 1)
    ws.freeze_panes(1, 0)
    wb.close()
    return bio.getvalue(), days


@app.get("/api/ot/export.xlsx")
async def api_ot_export(request: Request, y: int, m: int, p: int):
    _ot_need_mgr(request)
    data, days = await run_in_threadpool(_ot_xlsx, y, m, p)
    a, b = int(days[0][-2:]), int(days[-1][-2:])
    fn = f"OT งวด {p} ({a}-{b}.{m:02d}.{y % 100:02d}).xlsx"
    return Response(data, media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                    headers={"Content-Disposition": "attachment; filename*=UTF-8''" + urllib.parse.quote(fn)})
