# ---- คลังรูปของฉัน (แยกตามบัญชี): เก็บรูปปัญหา Retort ที่ถ่ายไว้ พร้อมรายละเอียดว่ามาจากหม้อไหน
with db() as _con:
    _con.execute("CREATE TABLE IF NOT EXISTS photo_lib (emp_id TEXT NOT NULL, fn TEXT NOT NULL, data TEXT NOT NULL, created_at INTEGER NOT NULL, "
                 "PRIMARY KEY (emp_id, fn))")
_LIB_KEYS = {"retort": 20, "plant": 10, "batch": 120, "date": 10, "time": 5, "shift": 4, "cats": 200, "kind": 4, "note": 200, "by": 60}


def _lib_user(request: Request):
    u = _me(request)
    if not u:
        raise HTTPException(401, "เข้าสู่ระบบบัญชีที่หน้าหลักก่อน (คลังรูปแยกตามบัญชี)")
    return u


@app.get("/api/me/photolib")
def api_photolib(request: Request):
    u = _lib_user(request)
    with db() as con:
        rows = con.execute("SELECT fn, data, created_at FROM photo_lib WHERE emp_id=? ORDER BY created_at DESC LIMIT 3000", (u["emp_id"],)).fetchall()
    return {"items": [{**json.loads(r["data"]), "fn": r["fn"], "at": r["created_at"]} for r in rows if (RT_PHOTO_DIR / r["fn"]).exists()]}


@app.post("/api/me/photolib")
async def api_photolib_add(request: Request):
    u = _lib_user(request)
    d = await request.json()
    items = d.get("items") if isinstance(d.get("items"), list) else [d]
    added = 0
    with db() as con:
        for it in items[:50]:
            fn = str((it or {}).get("fn") or "")
            if not _RT_PHOTO_RE.match(fn) or not (RT_PHOTO_DIR / fn).exists():
                continue
            meta = {k: str(it.get(k) or "").strip()[:n] for k, n in _LIB_KEYS.items()}
            con.execute("INSERT INTO photo_lib(emp_id, fn, data, created_at) VALUES(?,?,?,?) ON CONFLICT(emp_id, fn) DO UPDATE SET data=excluded.data",
                        (u["emp_id"], fn, json.dumps(meta, ensure_ascii=False), int(_time.time() * 1000)))
            added += 1
    return {"ok": True, "added": added}


@app.delete("/api/me/photolib/{fn}")
def api_photolib_del(fn: str, request: Request):
    u = _lib_user(request)
    with db() as con:
        con.execute("DELETE FROM photo_lib WHERE emp_id=? AND fn=?", (u["emp_id"], fn))
    return {"ok": True}


# ลายเซ็นที่แนบในเอกสาร (เช่น Process Deviation Report) · เก็บเป็นสำเนาแยก เอกสารเดิมไม่เปลี่ยนแม้เจ้าของเปลี่ยนลายเซ็นภายหลัง
RT_SIG_DIR = DATA_DIR / "retort_signs"
_RT_SIG_RE = re.compile(r"^[0-9]{8}_[0-9a-f]{16}\.png$")


@app.post("/api/retort/sign")
async def api_retort_sign(request: Request):
    _rt_auth(request)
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
    RT_SIG_DIR.mkdir(parents=True, exist_ok=True)
    fn = f"{now().strftime('%Y%m%d')}_{secrets.token_hex(8)}.png"
    (RT_SIG_DIR / fn).write_bytes(data)
    return {"ok": True, "file": fn}


@app.get("/api/retort/sign/{fn}")
def api_retort_sign_get(fn: str, request: Request):
    _rt_auth(request)
    if not _RT_SIG_RE.match(fn) or not (RT_SIG_DIR / fn).exists():
        raise HTTPException(404, "ไม่พบลายเซ็น")
    return FileResponse(RT_SIG_DIR / fn, media_type="image/png", headers={"Cache-Control": "private, max-age=31536000, immutable"})


@app.post("/api/retort/photo/{fn}/rotate")
async def api_retort_photo_rotate(fn: str, request: Request):
    """หมุนรูป 90° · ได้ไฟล์ใหม่ (รูปเดิมไม่เปลี่ยน ใช้ที่อื่นอยู่ได้ และไม่ติดแคช)"""
    _rt_auth(request)
    if not _RT_PHOTO_RE.match(fn) or not (RT_PHOTO_DIR / fn).exists():
        raise HTTPException(404, "ไม่พบรูป")
    d = await request.json()
    deg = int(d.get("deg") or 90)
    if deg not in (90, -90, 180):
        raise HTTPException(400, "องศาไม่ถูกต้อง")
    new = f"{now().strftime('%Y%m%d')}_{secrets.token_hex(8)}.jpg"

    def work():
        with Image.open(RT_PHOTO_DIR / fn) as im:
            im = ImageOps.exif_transpose(im).convert("RGB")
            im = im.rotate(-deg, expand=True)  # deg บวก = หมุนตามเข็มนาฬิกา
            im.save(RT_PHOTO_DIR / new, "JPEG", quality=90, optimize=True)
    await run_in_threadpool(work)
    with db() as con:
        con.execute("INSERT OR IGNORE INTO photo_orient(fn, deg, out, at) VALUES(?,?,?,?)", (new, 0, new, _fu_ms()))
    return {"ok": True, "file": new}


# ---- จัดแนวรูปอัตโนมัติ (รูปใน Process Deviation ที่ถ่ายมาตะแคง/กลับหัว) ----
# ให้ AI ดูว่าต้องหมุนกี่องศาให้ตัวหนังสือในเอกสาร/จอ/กราฟตั้งตรง → สร้างไฟล์ใหม่ที่ตั้งตรงแล้ว (ไฟล์เดิมไม่แตะ)
# หน้าเว็บใช้ตาราง fn → ไฟล์ที่ตั้งตรง แสดงแทนทุกที่ (ข้อมูลที่บันทึกไว้ไม่ต้องแก้)
with db() as _con:
    _con.execute("CREATE TABLE IF NOT EXISTS photo_orient (fn TEXT PRIMARY KEY, deg INTEGER NOT NULL, out TEXT NOT NULL, at INTEGER NOT NULL)")
ORIENT_Q: "list[str]" = []
ORIENT_LOCK = threading.Lock()
ORIENT_FAIL: dict = {}  # fn → เวลาที่ลองแล้วไม่สำเร็จ (ไม่ลองซ้ำถี่ ๆ)
ORIENT_RUN = {"on": False}
ORIENT_PROMPT = ("This photo was taken in a food factory. It usually shows a paper form/report, a printed chart/graph, or a machine screen. "
                 "Ignore any small timestamp label overlaid in a corner (e.g. 'Timemark' with date/time) because it is always drawn upright. "
                 "Look at the printed/handwritten text of the main document or screen. How many degrees must the whole photo be rotated CLOCKWISE "
                 "so that this main text reads normally (upright, left-to-right)? Reply ONLY JSON: {\"rotate\": 0|90|180|270, \"sure\": true|false}")


def _orient_one(fn: str):
    key = gemini_key()
    if not key:
        return
    src = RT_PHOTO_DIR / fn
    with Image.open(src) as im:
        im = ImageOps.exif_transpose(im).convert("RGB")
        im.thumbnail((1024, 1024))
        buf = io.BytesIO()
        im.save(buf, "JPEG", quality=80)
    body = {"contents": [{"role": "user", "parts": [{"inline_data": {"mime_type": "image/jpeg", "data": base64.b64encode(buf.getvalue()).decode()}},
                                                    {"text": ORIENT_PROMPT}]}],
            "generationConfig": {"temperature": 0, "responseMimeType": "application/json"}}
    data = _gemini_call(key, body)["data"]
    txt = "".join(p.get("text", "") for c in data.get("candidates", [])[:1] for p in (c.get("content") or {}).get("parts", []) if not p.get("thought"))
    m = re.search(r'"rotate"\s*:\s*(\d+)', txt)
    deg = int(m.group(1)) if m else 0
    sure = not re.search(r'"sure"\s*:\s*false', txt)
    if deg not in (90, 180, 270) or not sure:
        deg = 0
    out = fn
    if deg:
        out = f"{now().strftime('%Y%m%d')}_{secrets.token_hex(8)}.jpg"
        with Image.open(src) as im:
            im = ImageOps.exif_transpose(im).convert("RGB").rotate(-deg, expand=True)
            im.save(RT_PHOTO_DIR / out, "JPEG", quality=90, optimize=True)
    with db() as con:
        con.execute("INSERT OR REPLACE INTO photo_orient(fn, deg, out, at) VALUES(?,?,?,?)", (fn, deg, out, _fu_ms()))
        if deg:
            con.execute("INSERT OR IGNORE INTO photo_orient(fn, deg, out, at) VALUES(?,?,?,?)", (out, 0, out, _fu_ms()))
    print(f"[จัดแนวรูป] {fn} → หมุน {deg}°", flush=True)


def _orient_worker():
    while True:
        with ORIENT_LOCK:
            if not ORIENT_Q:
                ORIENT_RUN["on"] = False
                return
            fn = ORIENT_Q.pop(0)
        try:
            _orient_one(fn)
        except Exception as e:  # noqa · AI ไม่ว่าง/ไม่มี key → ข้ามไป ลองใหม่ภายหลัง
            ORIENT_FAIL[fn] = _time.time()
            print(f"[จัดแนวรูป] {fn} ไม่สำเร็จ: {getattr(e, 'detail', e)}", flush=True)


@app.post("/api/retort/photo/orient")
async def api_retort_photo_orient(request: Request):
    """รับรายชื่อรูป → คืนไฟล์ที่ตั้งตรงแล้ว (ที่ตรวจเสร็จ) · รูปที่ยังไม่ตรวจ → ส่งให้ AI ตรวจเบื้องหลัง (pending)"""
    _rt_auth(request)
    d = await request.json()
    fns = [f for f in dict.fromkeys(str(x) for x in (d.get("fns") or [])[:200]) if _RT_PHOTO_RE.match(f)]
    if not fns:
        return {"map": {}, "pending": 0, "ai": bool(gemini_key())}
    with db() as con:
        q = ",".join("?" * len(fns))
        known = {r["fn"]: r["out"] for r in con.execute(f"SELECT fn, out FROM photo_orient WHERE fn IN ({q})", fns)}
    todo = [f for f in fns if f not in known and (RT_PHOTO_DIR / f).exists() and _time.time() - ORIENT_FAIL.get(f, 0) > 600]
    if todo and gemini_key():
        with ORIENT_LOCK:
            ORIENT_Q.extend(f for f in todo if f not in ORIENT_Q)
            if not ORIENT_RUN["on"]:
                ORIENT_RUN["on"] = True
                threading.Thread(target=_orient_worker, daemon=True).start()
    return {"map": {k: v for k, v in known.items() if v != k}, "pending": len(todo) if gemini_key() else 0, "ai": bool(gemini_key())}


@app.get("/api/retort/photo/{fn}")
def api_retort_photo_get(fn: str, request: Request, w: int = 0):
    _rt_auth(request)
    if not _RT_PHOTO_RE.match(fn) or not (RT_PHOTO_DIR / fn).exists():
        raise HTTPException(404, "ไม่พบรูป")
    src = RT_PHOTO_DIR / fn
    return FileResponse(_rt_thumb(src, w) if w else src, media_type="image/jpeg",
                        headers={"Cache-Control": "private, max-age=31536000, immutable"})


def _read_rt_cfg():
    if RETORT_CFG_PATH.exists():
        try:
            c = json.loads(RETORT_CFG_PATH.read_text(encoding="utf-8"))
            if isinstance(c, dict):
                return c
        except ValueError:
            pass
    return {}


def _clean_cats(base) -> list:
    """ตรวจรายการหัวข้อปัญหาที่หน้าเว็บส่งมา (ใช้เมื่อไฟล์ตั้งค่าบนเซิร์ฟเวอร์ยังเป็นรุ่นเก่า)"""
    out = []
    for c in (base if isinstance(base, list) else [])[:200]:
        if not isinstance(c, dict):
            continue
        cid, name = str(c.get("id") or "").strip()[:40], str(c.get("name") or "").strip()[:120]
        if not cid or not name:
            continue
        fields = [f for f in (c.get("fields") or []) if isinstance(f, dict)][:10]
        out.append({"id": cid, "grp": str(c.get("grp") or "other")[:12], "name": name, "active": c.get("active") is not False,
                    "causes": [str(x).strip()[:200] for x in (c.get("causes") or []) if str(x).strip()][:60],
                    "fields": [{k: str(f.get(k) or "")[:40] for k in ("key", "label", "unit")} for f in fields]})
    return out


@app.post("/api/retort/add")
async def api_retort_add(request: Request):
    """หน้างานเพิ่มตัวเลือกเองได้ (ไม่ต้องใช้รหัสแก้ไข): พื้นที่ / หม้อ / หัวข้อปัญหา / สาเหตุ"""
    _rt_auth(request)
    data = await request.json()
    kind = str(data.get("kind") or "")
    name = " ".join(str(data.get("name") or "").split())
    cfg = _read_rt_cfg()
    plants = cfg.get("plants") if isinstance(cfg.get("plants"), list) and cfg.get("plants") else ["PF1", "PF2"]
    if kind in ("plant", "retort"):
        name = name.upper()
        if not _RT_NAME_RE.match(name):
            raise HTTPException(400, "ชื่อไม่ถูกต้อง (ใช้ตัวอักษร/ตัวเลข ไม่เกิน 20 ตัว)")
    elif not 0 < len(name) <= 120:
        raise HTTPException(400, "กรอกชื่อไม่เกิน 120 ตัวอักษร")
    if kind == "plant":
        if name not in plants:
            plants.append(name)
        cfg["plants"] = plants[:20]
    elif kind == "retort":
        plant = str(data.get("plant") or "").strip()
        if plant not in plants:
            raise HTTPException(400, "พื้นที่ไม่ถูกต้อง")
        pr = cfg.get("plantRetorts") if isinstance(cfg.get("plantRetorts"), dict) else {}
        cur = pr.get(plant) if isinstance(pr.get(plant), list) and pr.get(plant) else \
            [str(x).strip().upper() for x in (data.get("base") or []) if _RT_NAME_RE.match(str(x).strip())][:80]
        if name not in cur:
            cur.append(name)
        pr[plant] = cur
        cfg["plantRetorts"] = pr
    elif kind in ("category", "cause"):
        cats = cfg.get("categories")
        if (cfg.get("version") or 1) < 3 or not isinstance(cats, list) or not cats:
            cats = _clean_cats(data.get("base"))
            cfg["version"] = 3
            if not cats:
                raise HTTPException(400, "ข้อมูลหัวข้อไม่ถูกต้อง")
        if kind == "category":
            hit = next((c for c in cats if str(c.get("name", "")).strip().lower() == name.lower()), None)
            if hit:
                hit["active"] = True
                hit.pop("deleted", None)  # เพิ่มชื่อเดิมที่เคยลบ = กู้คืน
            else:
                cats.append({"id": "c" + secrets.token_hex(5), "grp": "other", "name": name, "active": True, "causes": [], "fields": []})
        else:
            cat = next((c for c in cats if c.get("id") == str(data.get("category") or "")), None)
            if not cat:
                raise HTTPException(400, "ไม่พบหัวข้อปัญหา")
            causes = cat.setdefault("causes", [])
            if name.lower() not in [str(x).lower() for x in causes]:
                causes.append(name)
        cfg["categories"] = cats
    else:
        raise HTTPException(400, "ประเภทไม่ถูกต้อง")
    cfg["updatedAt"] = int(now().timestamp() * 1000)
    tmp = RETORT_CFG_PATH.with_suffix(".tmp")
    tmp.write_text(json.dumps(cfg, ensure_ascii=False, indent=1), encoding="utf-8")
    tmp.replace(RETORT_CFG_PATH)
    return {"ok": True, "config": cfg}


# หม้อ PF1 ชุดใหม่: RP01–RP23, RA01–RA04, RS01–RS02 + RS04–RS09, RT01–RT07 + RT09–RT10
PF1_RETORTS = ([f"RP{i:02d}" for i in range(1, 24)] + [f"RA{i:02d}" for i in range(1, 5)]
               + [f"RS{i:02d}" for i in range(1, 10) if i != 3] + [f"RT{i:02d}" for i in range(1, 11) if i != 8])


def _migrate_pf1_retorts():
    """ครั้งเดียว: ค่าตั้ง Retort ที่บันทึกหม้อ PF1 ไว้แล้ว → ใช้หม้อชุดใหม่ (รวมหม้อที่เคยเพิ่มเองไว้ด้วย)
    ถ้ายังไม่เคยบันทึกรายการหม้อ PF1 หน้าเว็บจะใช้ชุดใหม่เป็นค่าเริ่มต้นอยู่แล้ว"""
    cfg = _read_rt_cfg()
    if not cfg or cfg.get("pf1Retorts2"):
        return
    pr = cfg.get("plantRetorts") if isinstance(cfg.get("plantRetorts"), dict) else {}
    old = pr.get("PF1") if isinstance(pr.get("PF1"), list) else []
    if old:
        pr["PF1"] = list(dict.fromkeys(PF1_RETORTS + [str(x) for x in old]))
        cfg["plantRetorts"] = pr
    cfg["pf1Retorts2"] = True
    _write_rt_cfg(cfg)
    print(f"[retort] หม้อ PF1 ชุดใหม่ (RP/RA/RS/RT) · {len(pr.get('PF1') or PF1_RETORTS)} หม้อ", flush=True)


def _write_rt_cfg(cfg: dict):
    cfg["updatedAt"] = int(now().timestamp() * 1000)
    if RETORT_CFG_PATH.exists():  # สำรองไฟล์เดิมก่อนเขียนทับ
        bdir = DATA_DIR / "areas_backup"
        bdir.mkdir(exist_ok=True)
        (bdir / f"retort_config_{now().strftime('%Y%m%d_%H%M%S')}.json").write_text(
            RETORT_CFG_PATH.read_text(encoding="utf-8"), encoding="utf-8")
    tmp = RETORT_CFG_PATH.with_suffix(".tmp")
    tmp.write_text(json.dumps(cfg, ensure_ascii=False, indent=1), encoding="utf-8")
    tmp.replace(RETORT_CFG_PATH)


@app.post("/api/retort/remove")
async def api_retort_remove(request: Request):
    """ลบพื้นที่ / หม้อ / หัวข้อปัญหา ออกจากรายการ (ต้องใส่รหัสแก้ไข EDIT_PIN)
    ข้อมูลที่บันทึกไว้แล้วยังอยู่ครบ: หัวข้อปัญหาถูกซ่อน (deleted) เพื่อให้ประวัติเก่ายังแสดงชื่อได้"""
    data = await request.json()
    _rt_sup(request, data.get("pin"))
    kind = str(data.get("kind") or "")
    name = " ".join(str(data.get("name") or "").split())
    cfg = _read_rt_cfg()
    plants = cfg.get("plants") if isinstance(cfg.get("plants"), list) and cfg.get("plants") else ["PF1", "PF2"]
    pr = cfg.get("plantRetorts") if isinstance(cfg.get("plantRetorts"), dict) else {}
    if kind == "plant":
        if name not in plants:
            raise HTTPException(404, "ไม่พบพื้นที่นี้")
        if len(plants) <= 1:
            raise HTTPException(400, "ต้องมีอย่างน้อย 1 พื้นที่")
        cfg["plants"] = [x for x in plants if x != name]
        pr.pop(name, None)
        cfg["plantRetorts"] = pr
    elif kind == "retort":
        plant = str(data.get("plant") or "").strip()
        if plant not in plants:
            raise HTTPException(400, "พื้นที่ไม่ถูกต้อง")
        cur = pr.get(plant) if isinstance(pr.get(plant), list) else \
            [str(x).strip().upper() for x in (data.get("base") or []) if _RT_NAME_RE.match(str(x).strip())][:80]
        if name not in cur:
            raise HTTPException(404, "ไม่พบหม้อนี้")
        if len(cur) <= 1:
            raise HTTPException(400, "ต้องมีอย่างน้อย 1 หม้อในพื้นที่นี้")
        pr[plant] = [x for x in cur if x != name]
        cfg["plantRetorts"] = pr
    elif kind == "category":
        cats = cfg.get("categories")
        if (cfg.get("version") or 1) < 3 or not isinstance(cats, list) or not cats:
            cats = _clean_cats(data.get("base"))
            cfg["version"] = 3
        cat = next((c for c in cats if c.get("id") == str(data.get("id") or "")), None)
        if not cat:
            raise HTTPException(404, "ไม่พบหัวข้อปัญหา")
        cat["active"] = False
        cat["deleted"] = True
        cfg["categories"] = cats
    else:
        raise HTTPException(400, "ประเภทไม่ถูกต้อง")
    _write_rt_cfg(cfg)
    return {"ok": True, "config": cfg}


