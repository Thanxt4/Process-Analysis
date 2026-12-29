# ---------- แบบฟอร์มกรอก OT รายวัน (เฉพาะแผนก QC) · แบ่งเป็นงวด: งวด 1 = วันที่ 1–15 · งวด 2 = วันที่ 16–สิ้นเดือน ----------
# เข้าได้ทุกบัญชีแผนก QC (ไม่ต้องใส่รหัส) · ส่งออก Excel ตามแบบฟอร์มนำเข้า OT (emCode … CreaterName)
# พนักงานแต่ละบัญชีกรอก OT ของตัวเอง (เลือกชื่อจากรายชื่อครั้งเดียว เปลี่ยนได้) · ดูทั้งหมด = เห็นทุกคน + ตั้งค่า + ส่งออก Excel
# เก็บไฟล์ละงวด: data/ot/2027-01-1.json · ตั้งค่า (รายชื่อพนักงาน / ผู้อนุมัติ / เวลาเริ่มต้น): data/ot/settings.json
import calendar as _cal
import urllib.parse

OT_DIR = DATA_DIR / "ot"
OT_MGR_COOKIE = "ot_mgr"
OT_DEL_PIN = os.environ.get("OT_DEL_PIN", "0000").strip()  # รหัสยืนยันก่อนลบพนักงานออกจากรายชื่อ
OT_AREAS = ["Incoming", "Rawmat", "PF1", "PF2"]  # พื้นที่ทำงาน: พนักงานเลือกต่อจากเลือกรายชื่อ · เก็บกับคนในรายชื่อ
_OT_LOCK = threading.Lock()
_OT_HM = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")
OT_COLS = ["emCode", "emName", "OTDateFrom", "StartWorkingTime", "OTDateTo", "EndWorkingTime",
           "SupervisorCode", "SupervisorName", "AdminCode", "AdminName", "CreaterCode", "CreaterName"]


def _ot_mgr_tok() -> str:
    return hashlib.sha256(("ot-mgr:" + EDIT_PIN).encode()).hexdigest()[:32]


def _ot_is_mgr(request: Request) -> bool:
    return bool(EDIT_PIN) and request.cookies.get(OT_MGR_COOKIE) == _ot_mgr_tok()


def _ot_need_mgr(request: Request):
    u = _ot_auth(request)
    if not _ot_is_mgr(request):
        raise HTTPException(403, "เฉพาะมุมมองดูทั้งหมด")
    return u


def _ot_auth(request: Request):
    u = _me(request)
    if not u:
        raise HTTPException(401, "LOGIN_REQUIRED")
    if (u.get("dept") or "").upper() != "QC":
        raise HTTPException(403, "แบบฟอร์ม OT สำหรับแผนก QC เท่านั้น")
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


def _ot_area(v) -> str:
    v = _ot_s(v, 30)
    return v if v in OT_AREAS else ""


def _ot_person(x) -> dict:
    return {"code": x.get("code") or "", "name": x.get("name") or "", "area": _ot_area(x.get("area"))}


OT_DEFAULT_SET = {"people": [], "sup": {"code": "", "name": ""}, "admin": {"code": "", "name": ""},
                  "creator": {"code": "", "name": ""}}  # ไม่มีเวลาปกติ: หน้างานใส่เวลาเข้า–ออกเอง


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
    """บัญชี · มุมมอง · ชื่อพนักงานที่เลือกไว้ (unlocked = ให้หน้าเว็บรุ่นเก่าที่ยังเปิดค้าง)"""
    u = _ot_auth(request)
    return {"ok": True, "unlocked": True, "me": u,
            "areas": OT_AREAS, "mgr": _ot_is_mgr(request), "profile": _ot_me(u["emp_id"])}


def _ot_profiles() -> dict:
    return _ot_read(OT_DIR / "profiles.json", {}) or {}


def _ot_key(x) -> str:
    return (x or {}).get("code") or (x or {}).get("name") or ""


def _ot_me(uid: str):
    """พนักงานที่บัญชีนี้เลือกไว้ (จำถาวรจนกว่าจะเปลี่ยน) · ชื่อถูกลบออกจากรายชื่อแล้ว = None → ให้เลือกใหม่"""
    k = _ot_key(_ot_profiles().get(uid))
    return next((_ot_person(x) for x in _ot_settings().get("people") or [] if k and _ot_key(x) == k), None)


@app.get("/api/ot/people")
def api_ot_people(request: Request):
    """รายชื่อให้พนักงานเลือกของตัวเอง"""
    _ot_auth(request)
    return {"ok": True, "people": [_ot_person(x) for x in _ot_settings().get("people") or []]}


@app.put("/api/ot/me")
async def api_ot_me_put(request: Request):
    """เลือก / เปลี่ยนรายชื่อของบัญชีนี้: {pick: รหัสหรือชื่อในรายชื่อ} · ไม่มีในรายชื่อ: {code, name} = เพิ่มคนใหม่แล้วเลือกเลย
    + area = พื้นที่ทำงาน (ส่ง area อย่างเดียว = เปลี่ยนพื้นที่ของคนที่เลือกไว้)
    เวลา OT ผูกกับรหัสพนักงาน: เปลี่ยนรายชื่อแล้วเวลาที่กรอกไว้ยังอยู่กับคนเดิม"""
    u = _ot_auth(request)
    d = await request.json()
    pick, code, name = _ot_s(d.get("pick")), _ot_s(d.get("code"), 30).upper(), _ot_s(d.get("name"))
    area = _ot_area(d.get("area"))
    if d.get("area") and not area:
        raise HTTPException(400, "ไม่มีพื้นที่นี้ในรายการ")
    if area and not (pick or code or name):
        pick = _ot_key(_ot_me(u["emp_id"]))
        if not pick:
            raise HTTPException(400, "เลือกรายชื่อของคุณก่อน")
    if not pick and not (code and name):
        raise HTTPException(400, "กรอกรหัสพนักงานและชื่อ-สกุลให้ครบ")
    with _OT_LOCK:
        st = _ot_settings()
        ppl = list(st.get("people") or [])
        hit = next((x for x in ppl if (_ot_key(x) == pick if pick else (x.get("code") or "").upper() == code)), None)
        if not hit:
            if pick:
                raise HTTPException(400, "ไม่พบชื่อนี้ในรายชื่อแล้ว · เลือกใหม่")
            hit = {"code": code, "name": name}
            ppl.append(hit)
        if area:
            hit["area"] = area
        st["people"] = ppl
        _ot_write(OT_DIR / "settings.json", st)
        pf = _ot_profiles()
        pf[u["emp_id"]] = {"code": hit.get("code") or "", "name": hit.get("name") or ""}
        _ot_write(OT_DIR / "profiles.json", pf)
    return {"ok": True, "profile": _ot_person(hit)}


@app.post("/api/ot/mgr")
async def api_ot_mgr(request: Request):
    """สลับมุมมอง: ดูทั้งหมด (เห็น/แก้ทุกคน · ตั้งค่า · ส่งออก Excel) หรือ {off: true} = ดูเฉพาะของตัวเอง
    ไม่ต้องใส่รหัสเพิ่ม: บัญชี QC ที่เข้าหน้า OT ได้ ใช้ได้ทุกคน"""
    _ot_auth(request)
    d = await request.json()
    r = JSONResponse({"ok": True})
    if d.get("off"):
        r.delete_cookie(OT_MGR_COOKIE)
        return r
    r.set_cookie(OT_MGR_COOKIE, _ot_mgr_tok(), max_age=180 * 86400, httponly=True, samesite="lax")
    return r


@app.get("/api/ot/settings")
def api_ot_settings_get(request: Request):
    _ot_auth(request)
    return {"ok": True, "settings": _ot_settings()}


@app.post("/api/ot/delpin")
async def api_ot_delpin(request: Request):
    """ตรวจรหัสก่อนลบพนักงาน (ตอนบันทึกตรวจซ้ำอีกครั้ง)"""
    _ot_need_mgr(request)
    if _ot_s((await request.json()).get("pin"), 20) != OT_DEL_PIN:
        raise HTTPException(403, "รหัสไม่ถูกต้อง")
    return {"ok": True}


@app.put("/api/ot/settings")
async def api_ot_settings_put(request: Request):
    """บันทึกรายชื่อ / ผู้อนุมัติ · del = คนที่ลบ (ต้องมี pin) · ren = {รหัสเดิม: รหัสใหม่}
    people[].area ส่งมาเฉพาะคนที่แก้พื้นที่ · ไม่ส่ง = ใช้ค่าเดิม (พนักงานอาจเพิ่งเลือกเองระหว่างที่เปิดหน้าต่างค้าง)
    คนที่หายไปโดยไม่ได้ระบุว่าลบ (เช่น มีคนเพิ่มชื่อระหว่างที่เปิดหน้าต่างค้าง) = เก็บไว้"""
    u = _ot_need_mgr(request)
    d = await request.json()
    dels = {_ot_s(x) for x in d.get("del") or []}
    if dels and _ot_s(d.get("pin"), 20) != OT_DEL_PIN:
        raise HTTPException(403, "ใส่รหัสก่อนลบพนักงาน")
    ren = {_ot_s(k): _ot_s(v) for k, v in (d.get("ren") if isinstance(d.get("ren"), dict) else {}).items()}
    ppl, seen = [], set()
    for x in (d.get("people") or [])[:200]:
        c, n = _ot_s((x or {}).get("code"), 30), _ot_s((x or {}).get("name"))
        if (c or n) and (c or n) not in seen:
            seen.add(c or n)
            ppl.append({"code": c, "name": n, **({"area": _ot_area(x["area"])} if "area" in x else {})})
    s = {"people": ppl, "sup": _ot_who(d.get("sup")), "admin": _ot_who(d.get("admin")), "creator": _ot_who(d.get("creator")),
         "updatedAt": int(now().timestamp() * 1000), "by": u["name"]}
    with _OT_LOCK:
        old = _ot_settings().get("people") or []
        was, sent = {_ot_key(x) for x in old}, set(seen)
        ren = {a: b for a, b in ren.items() if a in was and a not in sent and b in sent and b not in was}
        area, src = {_ot_key(x): _ot_area(x.get("area")) for x in old}, {b: a for a, b in ren.items()}
        for x in ppl:
            x.setdefault("area", area.get(src.get(_ot_key(x), _ot_key(x)), ""))
        ppl += [x for x in old if _ot_key(x) not in sent and _ot_key(x) not in dels and _ot_key(x) not in ren]
        _ot_write(OT_DIR / "settings.json", s)
        pf = _ot_profiles()  # แก้รหัสพนักงาน → บัญชีที่เลือกคนนี้ไว้ตามไปด้วย ไม่ต้องเลือกใหม่
        if any(_ot_key(v) in ren for v in pf.values()):
            by = {_ot_key(x): x for x in ppl}
            _ot_write(OT_DIR / "profiles.json", {k: {f: by[ren[_ot_key(v)]][f] for f in ("code", "name")} if _ot_key(v) in ren else v for k, v in pf.items()})
    return {"ok": True, "settings": s}


def _ot_load(y, m, p):
    f, days = _ot_period(y, m, p)
    d = _ot_read(f, {}) or {}
    return f, days, d


def _ot_own(r: dict, pf) -> bool:
    """แถวของพนักงานที่บัญชีนี้เลือกไว้ (ผูกกับรหัสพนักงาน ไม่ว่าใครเป็นคนกรอก)"""
    return bool(pf) and _ot_key(r) == _ot_key(pf)


@app.get("/api/ot/period")
def api_ot_period_get(request: Request, y: int, m: int, p: int):
    u = _ot_auth(request)
    f, days, d = _ot_load(y, m, p)
    rows = d.get("rows") or []
    if not _ot_is_mgr(request):  # พนักงาน: เห็นเฉพาะของตัวเอง
        pf = _ot_me(u["emp_id"])
        rows = [r for r in rows if _ot_own(r, pf)]
    return {"ok": True, "days": days, "rows": rows, "updatedAt": d.get("updatedAt") or 0, "by": d.get("by") or ""}


def _ot_apply(y, m, p, changes, by, same, fill):
    """แก้เฉพาะช่องที่เปลี่ยน (คนอื่นบันทึกพร้อมกันได้ ไม่ทับกัน) · แถวที่ไม่มีทั้งเวลาเข้า เวลาเลิก และหมายเหตุ = ลบ
    same(r, x) = แถวเดิมของรายการนี้ · fill(x) = (code, name, u) ของแถวใหม่"""
    f, days, _ = _ot_load(y, m, p)
    ok_days = set(days)
    with _OT_LOCK:
        rows = (_ot_read(f, {}) or {}).get("rows") or []
        for x in changes[:5000]:
            x = x if isinstance(x, dict) else {}
            day = _ot_s(x.get("d"), 10)
            code, name, uid = fill(x)
            if day not in ok_days or not (code or name):
                continue
            old = next((r for r in rows if r["d"] == day and same(r, x)), None)
            o = old or {}  # ช่องที่ไม่ได้ส่งมา = ไม่ได้แก้ → ใช้ค่าเดิมในไฟล์
            st = (_ot_hm(x.get("s")) if "s" in x else o.get("s")) or ""
            en = (_ot_hm(x.get("e")) if "e" in x else o.get("e")) or ""
            note = (_ot_s(x.get("n"), 200) if "n" in x else o.get("n")) or ""
            new = None
            if en or note or st:
                new = {"d": day, "code": code, "name": name, "s": st, "e": en}
                if note:
                    new["n"] = note
                uid = o.get("u") or uid
                if uid:
                    new["u"] = uid
            if old is not None:
                k = rows.index(old)
                rows[k:k + 1] = [new] if new else []
            elif new:
                rows.append(new)
        out = {"y": y, "m": m, "p": p, "rows": rows, "updatedAt": int(now().timestamp() * 1000), "by": by}
        _ot_write(f, out)
    return out


def _ot_changes(d):
    if not isinstance(d, dict) or not isinstance(d.get("changes"), list):  # หน้าเว็บรุ่นเก่าที่ยังเปิดค้าง
        raise HTTPException(409, "มีเวอร์ชันใหม่ · โหลดหน้านี้ใหม่ก่อนกรอกต่อ")
    return d["changes"]


@app.put("/api/ot/period")
async def api_ot_period_put(request: Request, y: int, m: int, p: int):
    """หัวหน้าแก้แถวของใครก็ได้: {changes: [{d, code, name, s, e, n}]}"""
    u = _ot_need_mgr(request)
    ch = _ot_changes(await request.json())
    out = _ot_apply(y, m, p, ch, u["name"],
                    lambda r, x: (r.get("code") or r.get("name")) == (_ot_s(x.get("code"), 30) or _ot_s(x.get("name"))),
                    lambda x: (_ot_s(x.get("code"), 30), _ot_s(x.get("name")), _ot_s(x.get("u"), 40)))
    return {"ok": True, "n": len([r for r in out["rows"] if r.get("e")]), "updatedAt": out["updatedAt"], "rows": out["rows"]}


@app.put("/api/ot/mine")
async def api_ot_mine_put(request: Request, y: int, m: int, p: int):
    """พนักงานแก้ OT ของตัวเอง: {changes: [{d, s, e, n}]}"""
    u = _ot_auth(request)
    pf = _ot_me(u["emp_id"])
    if not pf:
        raise HTTPException(400, "เลือกรายชื่อของคุณก่อน")
    d = await request.json()
    ch = _ot_changes(d)
    if d.get("who") and d["who"] != _ot_key(pf):  # เปลี่ยนรายชื่อจากเครื่อง/แท็บอื่นระหว่างที่หน้านี้เปิดค้าง → ไม่บันทึกผิดคน
        raise HTTPException(409, "บัญชีนี้เปลี่ยนรายชื่อแล้ว · โหลดหน้านี้ใหม่")
    out = _ot_apply(y, m, p, ch, u["name"], lambda r, x: _ot_own(r, pf),
                    lambda x: (pf["code"], pf["name"], u["emp_id"]))
    return {"ok": True, "n": len([r for r in out["rows"] if r.get("e") and _ot_own(r, pf)]), "updatedAt": out["updatedAt"]}


@app.get("/api/ot/summary")
def api_ot_summary(request: Request, y: int):
    """จำนวนรายการของแต่ละงวดในปี (โฟลเดอร์ 1 JAN … 12 DEC · งวด 1 / 2) · พนักงาน = นับเฉพาะของตัวเอง"""
    u = _ot_auth(request)
    mgr, pf = _ot_is_mgr(request), _ot_me(u["emp_id"])
    out = {}
    for m in range(1, 13):
        for p in (1, 2):
            d = _ot_read(_ot_period(y, m, p)[0], {}) or {}
            n = len([r for r in (d.get("rows") or []) if r.get("e") and (mgr or _ot_own(r, pf))])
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
    rows = sorted((r for r in d.get("rows") or [] if r.get("e")), key=lambda r: (r["d"], order.get(r.get("code") or r.get("name"), 999), r.get("code") or ""))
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
        st, en = x.get("s") or "", x["e"]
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


def _ot_xlsx_daily(y, m, p):
    """ไฟล์แยกชีตรายวัน (01.01.27 …) เหมือนหน้าจอโหมดหัวหน้า: ทุกคนทุกวัน + พื้นที่ + หมายเหตุ · คนที่ไม่มีเวลาเลิกก็แสดง"""
    import xlsxwriter
    f, days, d = _ot_load(y, m, p)
    s = _ot_settings()
    by, ppl, seen = {}, [], set()
    for r in d.get("rows") or []:
        by[(r["d"], r.get("code") or r.get("name"))] = r
    for x in list(s.get("people") or []) + (d.get("rows") or []):  # คนที่ไม่อยู่ในรายชื่อแล้วแต่มีข้อมูลงวดนี้ ต่อท้าย
        k = x.get("code") or x.get("name")
        if k and k not in seen:
            seen.add(k)
            ppl.append((k, x.get("code") or "", x.get("name") or "", _ot_area(x.get("area"))))
    cols = OT_COLS[:2] + ["พื้นที่"] + OT_COLS[2:6] + ["หมายเหตุ"] + OT_COLS[6:]
    bio = io.BytesIO()
    wb = xlsxwriter.Workbook(bio, {"in_memory": True})
    base = {"font_name": "Tahoma", "font_size": 9, "num_format": "@"}
    head = dict(base, border=1, align="center", bg_color="#FFFF00")
    H, HG = wb.add_format(head), wb.add_format(dict(head, font_color="#A6A6A6"))
    C, CC = wb.add_format(dict(base, border=1)), wb.add_format(dict(base, border=1, align="center"))
    W, WG = wb.add_format(base), wb.add_format(dict(base, font_color="#A6A6A6"))
    who = [v for w in (s["sup"], s["admin"], s["creator"]) for v in (w.get("code") or "", w.get("name") or "")]
    today = now().date().isoformat()
    for day in days:
        ws = wb.add_worksheet(f"{day[8:]}.{day[5:7]}.{day[2:4]}")
        for i, t in enumerate(cols):
            ws.write_string(0, i, t, HG if i in (9, 11, 13) else H)
        for i, w in enumerate([14, 24, 11, 13, 17, 13, 16, 26, 14, 20, 14, 20, 14, 20]):
            ws.set_column(i, i, w)
        for r, (k, code, name, area) in enumerate(ppl, start=1):
            x = by.get((day, k)) or {}
            st, en = x.get("s") or "", x.get("e") or ""
            d_to = day
            if (en <= st) if en else st >= "16:00":  # ข้ามคืน → วันถัดไป (ยังไม่มีเวลาเลิก: ดูจากเวลาเริ่ม เหมือนหน้าจอ)
                d_to = (date.fromisoformat(day) + timedelta(days=1)).isoformat()
            for c, v in enumerate([code, name, area, _ot_dmy(day), st, _ot_dmy(d_to), en, x.get("n") or ""]):
                ws.write_string(r, c, v, C if c in (1, 7) else CC) if v else ws.write_blank(r, c, None, C)
        if ppl:
            for i, v in enumerate(who):  # ผู้อนุมัติ / ผู้สร้าง แถวแรกของแต่ละวัน
                if v:
                    ws.write_string(1, 8 + i, v, WG if i % 2 else W)
        if ppl:  # ปุ่มกรอง/เรียงที่หัวตาราง (เช่น เลือกเฉพาะพื้นที่) · ไม่รวมคอลัมน์ผู้อนุมัติ
            ws.autofilter(0, 0, len(ppl), 7)
        ws.freeze_panes(1, 0)
        if day == today:
            ws.activate()
    wb.close()
    return bio.getvalue(), days


@app.get("/api/ot/export.xlsx")
async def api_ot_export(request: Request, y: int, m: int, p: int, daily: int = 0):
    """daily=1: แยกชีตรายวัน + หมายเหตุ · ไม่ใส่: ชีตเดียวทั้งงวดตามแบบฟอร์มนำเข้า"""
    _ot_need_mgr(request)
    data, days = await run_in_threadpool(_ot_xlsx_daily if daily else _ot_xlsx, y, m, p)
    a, b = int(days[0][-2:]), int(days[-1][-2:])
    fn = f"OT งวด {p} ({a}-{b}.{m:02d}.{y % 100:02d}){' รายวัน' if daily else ''}.xlsx"
    return Response(data, media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                    headers={"Content-Disposition": "attachment; filename*=UTF-8''" + urllib.parse.quote(fn)})
