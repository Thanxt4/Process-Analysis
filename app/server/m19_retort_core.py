# ---------------------------------------------------------------- Retort Analysis (บันทึกปัญหา Retort + วิเคราะห์)
RETORT_CFG_PATH = DATA_DIR / "retort_config.json"
RETORT_PIN = os.environ.get("RETORT_PIN", "1111").strip()  # รหัสเข้าหน้า Retort Analysis
RT_TOKEN = hashlib.sha256(("retort:" + RETORT_PIN).encode()).hexdigest()[:32]
APPROVE_PIN = os.environ.get("APPROVE_PIN", "").strip()  # รหัสผู้อนุมัติ (ไม่ตั้ง = ไม่ต้องใช้รหัส)
_RP_APPROVAL = ("approvedBy", "approvedAt")  # ข้อมูลการอนุมัติ: เปลี่ยนได้เฉพาะ /approve เท่านั้น
RT_PHOTO_DIR = DATA_DIR / "retort_photos"      # รูปถ่ายปัญหา Retort (มีเวลาประทับจากหน้าเว็บ)
_RT_PHOTO_RE = re.compile(r"^[0-9]{8}_[0-9a-f]{16}\.jpg$")
_RT_NAME_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9 _./-]{0,19}$")


# บทบาท: หัวหน้า (Supervisor) เข้าด้วย EDIT_PIN → เห็นทุกแท็บ · พนักงานเข้าด้วย RETORT_PIN → บันทึก + รายการ
RT_SUP_TOKEN = hashlib.sha256(("retort-sup:" + EDIT_PIN).encode()).hexdigest()[:32]
RT_ROLE_NAME = {"sup": "หัวหน้า (Supervisor)", "staff": "พนักงาน", "en": "EN (ดูอย่างเดียว)", "hp": "RD / TP (ฟอร์ม HP)"}
RT_RO_DEPTS = ("EN",)  # บัญชีแผนกเหล่านี้: เข้าหน้า Retort ได้เลยไม่ต้องใส่รหัส · ดูอย่างเดียว
RT_HP_DEPTS = ("RD", "TP")  # บัญชี RD/TP ที่ไม่ได้ใส่รหัส: เข้าได้เลย เห็นเฉพาะแถบ ฟอร์ม HP (แก้ข้อมูลส่วนอื่นไม่ได้)


def _rt_role(request: Request) -> str:
    """sup / staff / en / '' (ยังไม่ได้เข้าระบบ) — รหัสจำไว้ใน cookie 400 วัน · บัญชี EN เข้าได้เลย (ดูอย่างเดียว)"""
    u = _me(request) if request.cookies.get(USER_COOKIE) else None
    if u and u.get("dept") in RT_RO_DEPTS:  # บัญชี EN: ดูอย่างเดียวเสมอ แม้เครื่องนี้เคยใส่รหัสหัวหน้า/พนักงานไว้
        return "en"
    t = request.cookies.get("rt_access") or ""
    if EDIT_PIN and t == RT_SUP_TOKEN:
        return "sup"
    if t == RT_TOKEN:
        return "staff"
    if not RETORT_PIN:
        return "staff"
    if u and u.get("dept") in RT_HP_DEPTS:
        return "hp"
    return ""


_RT_EN_OK = re.compile(r"^/api/retort/followups/fu[a-f0-9]{10}/doer$")


@app.middleware("http")
async def rt_readonly_gate(request: Request, call_next):
    """บัญชี EN: ดูหน้า Retort ได้อย่างเดียว — ห้ามบันทึก / แก้ไข / ลบ / อนุมัติ"""
    p = request.url.path
    if request.method not in ("GET", "HEAD", "OPTIONS") and p.startswith("/api/retort") and p not in ("/api/retort/login", "/api/retort/logout") \
            and request.cookies.get(USER_COOKIE):
        role = await run_in_threadpool(_rt_role, request)
        if role == "en" and not _RT_EN_OK.match(p):  # EN: แก้ได้เฉพาะช่อง ผู้ดำเนินการ (EN) ใน Follow Up
            return JSONResponse({"detail": "บัญชี EN ดูได้อย่างเดียว"}, status_code=403)
        if role == "hp" and not p.startswith("/api/retort/hp"):
            return JSONResponse({"detail": "บัญชี RD / TP: ใช้ได้เฉพาะฟอร์ม HP"}, status_code=403)
    return await call_next(request)


def _rt_cookie_ok(request: Request) -> bool:
    t = request.cookies.get("rt_access") or ""
    return bool(t) and ((bool(EDIT_PIN) and t == RT_SUP_TOKEN) or (bool(RETORT_PIN) and t == RT_TOKEN))


RT_PC_PROC = [x.strip() for x in os.environ.get("RT_PC_PROC", "Retort,Store,Retort&Store").split(",") if x.strip()]


@app.get("/api/retort/pcgmp")
def api_retort_pcgmp(request: Request, start: Optional[str] = None, end: Optional[str] = None):
    """หน้า Retort: ผลตรวจ Process Control / GMP ของกระบวนการ Retort&Store (ดูอย่างเดียว · เพิ่มข้อมูลที่หน้า Process Control / GMP)"""
    _rt_auth(request)
    d = api_problems(start, end, 1)
    items = [x for x in d["items"] if x.get("proc") in RT_PC_PROC]
    return {"start": d["start"], "end": d["end"], "procs": RT_PC_PROC, "items": items}


@app.get("/api/retort/pcgmp/heat")
def api_retort_pcgmp_heat(request: Request, start: Optional[str] = None, end: Optional[str] = None):
    """หน้า Retort: สถานะรายวันของหัวข้อ PC/GMP กระบวนการ Retort&Store (เหมือนตารางจุดที่พบปัญหาบ่อยในหน้า Checklist)"""
    _rt_auth(request)
    hm = api_heatmap(14, start, end, "")
    zones = []
    for z in hm["zones"]:
        if z.get("deck") == "retort":
            continue
        its = [it for it in z["items"] if not it.get("extra") and ITEM_MAP.get(it["id"], {}).get("proc") in RT_PC_PROC]
        if its:
            zones.append({"id": z["id"], "name": z["name"], "deck": z["deck"], "plant": plant_of_zone(z["id"]),
                          "items": [dict(it, proc=ITEM_MAP.get(it["id"], {}).get("proc", ""), cust=ITEM_MAP.get(it["id"], {}).get("cust", "")) for it in its]})
    return {"rounds": hm["rounds"], "current": hm["current"], "zones": zones}


def _rt_auth(request: Request):
    if not _rt_role(request):
        raise HTTPException(401, "RETORT_LOCKED")


def _rt_sup(request: Request, pin=None):
    """เฉพาะหัวหน้า: เข้าระบบด้วยรหัสหัวหน้าแล้ว หรือส่งรหัสแก้ไข (EDIT_PIN) มาด้วย"""
    _rt_auth(request)
    if _rt_role(request) != "sup":
        if pin is None:
            raise HTTPException(403, "เฉพาะหัวหน้า (Supervisor)")
        _check_edit_pin(pin)


@app.post("/api/retort/login")
async def api_retort_login(request: Request):
    data = await request.json()
    pin = str(data.get("pin") or "").strip()
    if pin and EDIT_PIN and pin == EDIT_PIN:
        role, tok = "sup", RT_SUP_TOKEN
    elif pin and pin == RETORT_PIN:
        role, tok = "staff", RT_TOKEN
    else:
        raise HTTPException(403, "รหัสไม่ถูกต้อง")
    resp = JSONResponse({"ok": True, "role": role, "role_name": RT_ROLE_NAME[role]})
    resp.set_cookie("rt_access", tok, max_age=60 * 60 * 24 * 400, httponly=True, samesite="lax")
    return resp


@app.post("/api/retort/logout")
def api_retort_logout():
    resp = JSONResponse({"ok": True})
    resp.delete_cookie("rt_access", samesite="lax")
    return resp
_RP_TEXT = {"time": 5, "shift": 4, "plant": 10, "program": 20, "programDoc": 20, "retort": 20, "product": 120, "batch": 60, "code": 60, "category": 40, "cause": 200,
            "causeOther": 200, "duration": 12, "detail": 3000, "action": 3000, "impact": 8, "by": 60, "updatedBy": 60,
            "holdQty": 12, "holdUnit": 20, "kind": 4, "grp": 24, "irRows": 6000}


def _rp_bizdate(day: str, hm: str) -> str:
    """วันที่ปฏิทิน + เวลา → วันที่แบบ i-Tail (เวลาก่อนตัดรอบ 07:00 = วันก่อนหน้า)"""
    try:
        h, m = (int(v) for v in str(hm or "").split(":")[:2])
        if time(h, m) < CUTOFF:
            return (date.fromisoformat(day) - timedelta(days=1)).isoformat()
    except (TypeError, ValueError):
        pass
    return day


def _migrate_rp_bizdate():
    """ครั้งเดียว: ปัญหา Retort ที่บันทึกด้วยวันที่ปฏิทิน → วันที่แบบ i-Tail (ตัดวันตอน 07:00)"""
    ts = int(now().timestamp() * 1000)
    n = 0
    with db() as con:
        for r in con.execute("SELECT id, data FROM retort_problems").fetchall():
            x = json.loads(r["data"])
            if x.get("bd"):
                continue
            x["date"] = _rp_bizdate(x.get("date") or "", x.get("time") or "")
            x["bd"] = 1
            x["updatedAt"] = ts  # ให้ทุกเครื่องโหลดรายการนี้ใหม่
            con.execute("UPDATE retort_problems SET date=?, data=?, updated_at=? WHERE id=?",
                        (x["date"], json.dumps(x, ensure_ascii=False), ts, r["id"]))
            n += 1
    if n:
        print(f"[retort] ปรับวันที่ {n} รายการเป็นแบบ i-Tail (วันใหม่เริ่ม {CUTOFF.strftime('%H:%M')})", flush=True)


def _pg_norm(v) -> str:
    """โปรแกรมที่ใช้: เก็บเฉพาะเลขโปรแกรม (หน้าเว็บแสดงเป็น P + เลข) · "-" = ไม่มี PG
    ค่าเดิมที่พิมพ์เอง เช่น "38,122/18", "P38 122/18นาที", "PP.38,122/18" → "38" (เลขชุดแรก)"""
    s = str(v or "").strip()
    if s == "-":
        return s
    m = re.search(r"\d+", s)
    return str(int(m.group(0))) if m else ""


def _migrate_rp_program():
    """ครั้งเดียวต่อรายการ: ช่องโปรแกรมที่ใช้ → เหลือเฉพาะเลขโปรแกรม · เก็บค่าที่พิมพ์ไว้เดิมใน programRaw (ไม่หาย)"""
    ts = int(now().timestamp() * 1000)
    n = 0
    with db() as con:
        for r in con.execute("SELECT id, data FROM retort_problems").fetchall():
            x = json.loads(r["data"])
            raw = str(x.get("program") or "").strip()
            pg = _pg_norm(raw)
            if pg == raw:
                continue
            x["program"] = pg
            x["programRaw"] = raw
            x["updatedAt"] = ts  # ให้ทุกเครื่องโหลดรายการนี้ใหม่
            con.execute("UPDATE retort_problems SET data=?, updated_at=? WHERE id=?", (json.dumps(x, ensure_ascii=False), ts, r["id"]))
            n += 1
    if n:
        print(f"[retort] ปรับช่องโปรแกรมที่ใช้ {n} รายการ ให้เหลือเฉพาะเลขโปรแกรม (P + เลข)", flush=True)


def _clean_rp(d: dict) -> dict:
    """ตรวจ/ตัดข้อมูลปัญหา Retort ที่ส่งมาจากหน้าเว็บ"""
    if not isinstance(d, dict):
        raise HTTPException(400, "ข้อมูลไม่ถูกต้อง")
    rid = str(d.get("id") or "").strip()[:40]
    if not rid or not all(c.isalnum() or c in "-_" for c in rid):
        raise HTTPException(400, "รหัสรายการไม่ถูกต้อง")
    try:
        dt = date.fromisoformat(str(d.get("date") or ""))
    except ValueError:
        raise HTTPException(400, "วันที่ไม่ถูกต้อง")
    out = {"id": rid, "date": dt.isoformat()}
    for k, n in _RP_TEXT.items():
        out[k] = str(d.get(k) if d.get(k) is not None else "").strip()[:n]
    out["program"] = _pg_norm(out["program"])
    if d.get("programRaw"):
        out["programRaw"] = str(d["programRaw"])[:40]  # ค่าที่พิมพ์ไว้ก่อนเปลี่ยนเป็นเลขโปรแกรมอย่างเดียว
    if not out["category"]:
        raise HTTPException(400, "กรุณาเลือกหัวข้อปัญหา")
    vals = d.get("values") if isinstance(d.get("values"), dict) else {}
    # ค่าที่วัดของหัวข้อปัญหา + ช่องรายละเอียดที่ผู้ดูแลเพิ่มเอง (key ขึ้นต้น x_)
    # รูปแนบ Process Deviation (รายงาน / กราฟ) เก็บหลายรูปคั่นด้วย , → ยาวได้มากกว่าช่องอื่น
    _long = ("ir_pdrep", "ir_pdgraph", "ir_pddet")  # ir_pddet = รายละเอียด Process Deviation (JSON)
    out["values"] = {str(k)[:40]: str(v)[:2000 if str(k) in _long else 200] for k, v in list(vals.items())[:40]}
    # Process Deviation Data Sheet (แบบฟอร์ม F3QCRE18) — เก็บแยกจาก values เพราะช่องเยอะและข้อความยาว
    if isinstance(d.get("pdSheet"), dict):
        out["pdSheet"] = {str(k)[:30]: str(v)[:2000] for k, v in list(d["pdSheet"].items())[:80]}
    ph = d.get("photos") if isinstance(d.get("photos"), list) else []
    out["photos"] = [str(f) for f in ph if isinstance(f, str) and _RT_PHOTO_RE.match(f)][:8]
    out["impact"] = "hold" if out["impact"] == "hold" else "none"
    out["kind"] = out["kind"] if out["kind"] in ("gen", "ir") else ""  # ปัญหาทั่วไป / IR
    if out["impact"] != "hold":  # จำนวน Hold ใช้เฉพาะเมื่อ Hold สินค้า
        out["holdQty"] = out["holdUnit"] = ""
    elif out["holdQty"]:
        try:
            q = float(out["holdQty"].replace(",", ""))
            out["holdQty"] = ("%g" % q) if q > 0 else ""
        except ValueError:
            out["holdQty"] = ""
    out["shift"] = out["shift"] if out["shift"] in ("DS", "NS") else "DS"
    # วันที่แบบ i-Tail: วันใหม่เริ่มเวลาตัดรอบ (07:00) · 00:00–06:59 นับเป็นวันก่อนหน้า
    # หน้าเว็บใหม่ส่ง bd=1 (วันที่เป็นแบบ i-Tail แล้ว) · หน้าเว็บเก่าส่งวันที่ปฏิทิน → แปลงให้
    if not d.get("bd"):
        out["date"] = _rp_bizdate(out["date"], out["time"])
    out["bd"] = 1
    for k in ("createdAt", "updatedAt"):
        try:
            out[k] = int(d.get(k) or 0)
        except (TypeError, ValueError):
            out[k] = 0
    return out


@app.get("/api/retort")
def api_retort(request: Request, since: int = 0):
    _rt_auth(request)
    """ค่าตั้งต้น + รายการปัญหาทั้งหมด (หรือเฉพาะที่แก้ไขหลังเวลา since มิลลิวินาที)"""
    cfg = None
    if RETORT_CFG_PATH.exists():
        try:
            cfg = json.loads(RETORT_CFG_PATH.read_text(encoding="utf-8"))
        except ValueError:
            cfg = None
    with db() as con:
        rows = con.execute("SELECT data FROM retort_problems WHERE updated_at > ? ORDER BY date DESC", (since,)).fetchall()
        ids = [r["id"] for r in con.execute("SELECT id FROM retort_problems")]
    return {"config": cfg, "items": [json.loads(r["data"]) for r in rows], "ids": ids,
            "now": int(now().timestamp() * 1000), "role": _rt_role(request)}


@app.post("/api/retort/problems")
async def api_retort_save(request: Request):
    _rt_auth(request)
    x = _clean_rp(await request.json())
    x["updatedAt"] = int(now().timestamp() * 1000)
    x["createdAt"] = x["createdAt"] or x["updatedAt"]
    with db() as con:
        old = con.execute("SELECT data FROM retort_problems WHERE id=?", (x["id"],)).fetchone()
    if old:  # หน้าเว็บส่งชื่อผู้อนุมัติมาเองไม่ได้ → ใช้ค่าเดิมจากเซิร์ฟเวอร์
        od = json.loads(old["data"])
        for k in _RP_APPROVAL:
            if od.get(k):
                x[k] = od[k]
        if "pdSheet" not in x and od.get("pdSheet"):  # หน้าเว็บเก่า/ฟอร์มที่ไม่รู้จักช่องนี้ → อย่าให้ Data Sheet หาย
            x["pdSheet"] = od["pdSheet"]
        elif od.get("pdSheet"):  # ส่งมาจากสำเนาเก่า (เช่น แก้ IR บนเครื่องที่ยังไม่ซิงก์) → อย่าทับ Data Sheet / ลายเซ็นที่ใหม่กว่า
            def _at(sh):
                try:
                    return int(str((sh or {}).get("_at") or 0))
                except ValueError:
                    return 0
            if _at(od["pdSheet"]) > _at(x.get("pdSheet")):
                x["pdSheet"] = od["pdSheet"]
    with db() as con:
        con.execute("INSERT INTO retort_problems(id, date, data, updated_at) VALUES(?,?,?,?) "
                    "ON CONFLICT(id) DO UPDATE SET date=excluded.date, data=excluded.data, updated_at=excluded.updated_at",
                    (x["id"], x["date"], json.dumps(x, ensure_ascii=False), x["updatedAt"]))
    try:  # รหัสเอกสาร + ตลาด → โค๊ตผลิตภัณฑ์ ที่กรอกเองในขั้นที่ 5 (แบบ IR) จำไว้ให้ครั้งหน้า
        v = x.get("values") or {}
        _ir_codes_learn({"doc": x.get("code"), "market": v.get("ir_market"), "productCode": v.get("ir_pcode")})
    except OSError:
        pass
    return {"ok": True, "item": x}


@app.delete("/api/retort/problems/{rid}")
def api_retort_delete(rid: str, request: Request, pin: str = ""):
    _rt_auth(request)
    if _rt_role(request) != "sup":  # พนักงานลบรายการไม่ได้ (แก้ไขได้)
        raise HTTPException(403, "ลบรายการได้เฉพาะหัวหน้า (Supervisor)")
    if ADMIN_PIN and pin != ADMIN_PIN:
        raise HTTPException(403, "PIN ไม่ถูกต้อง")
    with db() as con:
        con.execute("DELETE FROM retort_problems WHERE id=?", (rid,))
    return {"ok": True}


@app.post("/api/retort/problems/{rid}/approve")
async def api_retort_approve(rid: str, request: Request):
    """อนุมัติ / ยกเลิกอนุมัติรายการปัญหา Retort: {pin, name, undo} — เฉพาะหัวหน้า"""
    _rt_auth(request)
    data = await request.json()
    if _rt_role(request) != "sup":
        raise HTTPException(403, "อนุมัติได้เฉพาะหัวหน้า (Supervisor)")
    if APPROVE_PIN and str(data.get("pin") or "").strip() != APPROVE_PIN:
        raise HTTPException(403, "รหัสผู้อนุมัติไม่ถูกต้อง")
    undo = bool(data.get("undo"))
    name = str(data.get("name") or "").strip()[:60]
    if not undo and not name:
        raise HTTPException(400, "กรุณาใส่ชื่อผู้อนุมัติ")
    ts = int(now().timestamp() * 1000)
    with db() as con:
        row = con.execute("SELECT data FROM retort_problems WHERE id=?", (rid,)).fetchone()
        if not row:
            raise HTTPException(404, "ไม่พบรายการ")
        x = json.loads(row["data"])
        if undo:
            x.pop("approvedBy", None)
            x.pop("approvedAt", None)
        else:
            x["approvedBy"], x["approvedAt"] = name, ts
        x["updatedAt"] = ts
        con.execute("UPDATE retort_problems SET data=?, updated_at=? WHERE id=?",
                    (json.dumps(x, ensure_ascii=False), ts, rid))
    return {"ok": True, "item": x}


@app.post("/api/retort/photo")
async def api_retort_photo(request: Request, file: UploadFile = File(...)):
    """รับรูปถ่ายปัญหา (JPEG ที่ประทับเวลาแล้วจากหน้าเว็บ)"""
    _rt_auth(request)
    data = await file.read()
    if len(data) > 8 * 1024 * 1024:
        raise HTTPException(413, "รูปใหญ่เกินไป")
    if data[:3] != b"\xff\xd8\xff":
        raise HTTPException(400, "รองรับเฉพาะรูป JPEG")
    RT_PHOTO_DIR.mkdir(parents=True, exist_ok=True)
    fn = f"{now().strftime('%Y%m%d')}_{secrets.token_hex(8)}.jpg"
    (RT_PHOTO_DIR / fn).write_bytes(data)
    await run_in_threadpool(_rt_thumb, RT_PHOTO_DIR / fn, 2)  # ทำรูปจิ๋วไว้ล่วงหน้า หน้ารายการจะไม่ต้องรอสร้างตอนเปิด
    return {"ok": True, "file": fn}


RT_THUMB_W = 480  # รูปย่อสำหรับตาราง/รายการ (รูปเต็ม 1600px ใช้ตอนกดดูรูปใหญ่เท่านั้น)
# w=1 รูปย่อกลาง 480px (เดิม) · w=2 รูปจิ๋ว 200px (ช่องรูปในตาราง Follow Up) · w=3 รูปกลาง 1000px (ดูรูปใหญ่ในหน้าจอ โหลดเร็วกว่ารูปเต็ม)
RT_THUMB_SIZES = {1: (RT_THUMB_W, "t", 78), 2: (200, "t2", 72), 3: (1000, "t3", 82)}


def _rt_thumb(src: Path, w: int = 1) -> Path:
    size, sub, q = RT_THUMB_SIZES.get(w, RT_THUMB_SIZES[1])
    tp = RT_PHOTO_DIR / sub / src.name
    if not tp.exists():
        tp.parent.mkdir(exist_ok=True)
        try:
            with Image.open(src) as im:
                im.draft("RGB", (size * 2, size * 2))  # JPEG: ถอดรหัสแบบย่อส่วนตั้งแต่ต้น (เร็วกว่าอ่านเต็มภาพหลายเท่า)
                im = ImageOps.exif_transpose(im).convert("RGB")
                im.thumbnail((size, size))
                tmp = tp.with_suffix(f".{secrets.token_hex(4)}.tmp")
                im.save(tmp, "JPEG", quality=q, optimize=True)
                tmp.replace(tp)
        except Exception:  # รูปเสีย/อ่านไม่ได้ → ส่งรูปเต็มแทน
            return src
    return tp


