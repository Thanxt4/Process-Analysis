# ---------------------------------------------------------------- จำนวนรอบที่หม้อใช้ (ต่อวัน ต่อกะ) → คำนวณ % รอบที่มีปัญหา
@app.get("/api/retort/runs")
def api_rt_runs(request: Request, frm: str = Query("", alias="from"), to: str = ""):
    _rt_auth(request)
    try:
        a = date.fromisoformat(frm) if frm else (round_of(now()) - timedelta(days=400))
        b = date.fromisoformat(to) if to else round_of(now())
    except ValueError:
        raise HTTPException(400, "วันที่ไม่ถูกต้อง")
    with db() as con:
        rows = con.execute("SELECT date, retort, shift, n, plant, by, updated_at FROM retort_runs WHERE date>=? AND date<=?",
                           (a.isoformat(), b.isoformat())).fetchall()
    return {"items": [dict(r) for r in rows]}


@app.post("/api/retort/runs")
async def api_rt_runs_save(request: Request):
    """บันทึกจำนวนรอบของวันหนึ่ง: rows = [{retort, shift: ALL (รวมทั้งวัน · กะ NS กรอก) | DS | NS (ข้อมูลเก่า), n, plant}]
    n ว่าง/ติดลบ = ลบค่าของช่องนั้น · บันทึกแบบ ALL แทนค่าแยกกะเดิมของหม้อนั้นในวันนั้น (ไม่นับซ้ำ)"""
    _rt_auth(request)
    d = await request.json()
    try:
        day = date.fromisoformat(str(d.get("date") or "")).isoformat()
    except ValueError:
        raise HTTPException(400, "วันที่ไม่ถูกต้อง")
    by = _me_name(request, " ".join(str(d.get("by") or "").split())[:60])
    ts = int(_time.time() * 1000)
    saved = 0
    with db() as con:
        for r in (d.get("rows") or [])[:400]:
            if not isinstance(r, dict):
                continue
            ret = str(r.get("retort") or "").strip().upper()
            sh = str(r.get("shift") or "").upper()
            if not _RT_NAME_RE.match(ret) or sh not in ("DS", "NS", "ALL"):
                continue
            v = r.get("n")
            try:
                n = int(v) if v not in (None, "") else -1
            except (TypeError, ValueError):
                raise HTTPException(400, f"จำนวนรอบของ {ret} กะ {sh} ไม่ถูกต้อง")
            if sh == "ALL":
                con.execute("DELETE FROM retort_runs WHERE date=? AND retort=? AND shift IN ('DS','NS')", (day, ret))
            if n > 99:
                raise HTTPException(400, f"จำนวนรอบของ {ret} กะ {sh} มากเกินไป")
            if n < 0:
                con.execute("DELETE FROM retort_runs WHERE date=? AND retort=? AND shift=?", (day, ret, sh))
            else:
                con.execute("INSERT INTO retort_runs(date, retort, shift, n, plant, by, updated_at) VALUES(?,?,?,?,?,?,?) "
                            "ON CONFLICT(date, retort, shift) DO UPDATE SET n=excluded.n, plant=excluded.plant, by=excluded.by, updated_at=excluded.updated_at",
                            (day, ret, sh, n, str(r.get("plant") or "")[:20], by, ts))
            saved += 1
    return {"ok": True, "saved": saved}


@app.get("/api/retort/surveys")
def api_rt_surveys(request: Request):
    _rt_auth(request)
    with db() as con:
        rows = con.execute("SELECT data FROM retort_surveys ORDER BY updated_at DESC").fetchall()
    return {"items": [json.loads(r["data"]) for r in rows]}


@app.post("/api/retort/surveys")
async def api_rt_survey_save(request: Request):
    data = await request.json()
    _rt_sup(request, data.get("pin"))
    x = data.get("survey") if isinstance(data.get("survey"), dict) else {}
    cols = []
    for c in (x.get("cols") or [])[:80]:
        if not isinstance(c, dict):
            continue
        vals = {k: _sv_txt(v, 200) for k, v in (c.get("v") or {}).items() if _SV_KEY.match(str(k)) and _sv_txt(v, 200)}
        cols.append({"retort": _sv_txt(c.get("retort"), 20).upper(), "plant": _sv_txt(c.get("plant"), 20), "note": _sv_txt(c.get("note"), 40), "v": vals})
    sid = str(x.get("id") or "")
    if not re.fullmatch(r"sv[a-f0-9]{10}", sid):
        sid = "sv" + uuid.uuid4().hex[:10]
    ts = int(now().timestamp() * 1000)
    out = {"id": sid, "ref": _sv_txt(x.get("ref"), 60), "date": _sv_txt(x.get("date"), 20), "rev": _sv_txt(x.get("rev"), 20),
           "type": _sv_txt(x.get("type"), 60) or "WATER SPRAY RETORT", "plant": _sv_txt(x.get("plant"), 20),
           "note": _sv_txt(x.get("note"), 300), "cols": cols, "by": _sv_txt(data.get("by"), 60), "updatedAt": ts}
    with db() as con:
        old = con.execute("SELECT data FROM retort_surveys WHERE id=?", (sid,)).fetchone()
        out["createdAt"] = json.loads(old["data"]).get("createdAt", ts) if old else ts
        out["createdBy"] = json.loads(old["data"]).get("createdBy", out["by"]) if old else out["by"]
        con.execute("INSERT INTO retort_surveys(id, data, updated_at) VALUES(?,?,?) "
                    "ON CONFLICT(id) DO UPDATE SET data=excluded.data, updated_at=excluded.updated_at",
                    (sid, json.dumps(out, ensure_ascii=False), ts))
    return {"ok": True, "survey": out}


@app.delete("/api/retort/surveys/{sid}")
def api_rt_survey_delete(sid: str, request: Request, pin: str = ""):
    _rt_auth(request)
    _check_edit_pin(pin)
    with db() as con:
        n = con.execute("DELETE FROM retort_surveys WHERE id=?", (sid,)).rowcount
    if not n:
        raise HTTPException(404, "ไม่พบ Survey นี้")
    return {"ok": True}


@app.post("/api/retort/tp/parse")
async def api_retort_tp_parse(request: Request, file: UploadFile = File(...), pin: str = Form("")):
    _rt_sup(request, pin or None)
    raw = await file.read()
    if len(raw) > 30 * 1024 * 1024:
        raise HTTPException(400, "ไฟล์ใหญ่เกิน 30 MB")
    return await run_in_threadpool(_tp_parse_pdf, raw, file.filename or "")


@app.post("/api/retort/config")
async def api_retort_config(request: Request):
    data = await request.json()
    _rt_sup(request, data.get("pin"))
    cfg = data.get("config")
    if not isinstance(cfg, dict) or not isinstance(cfg.get("categories"), list):
        raise HTTPException(400, "ข้อมูลไม่ถูกต้อง")
    cfg["updatedAt"] = int(now().timestamp() * 1000)
    if RETORT_CFG_PATH.exists():  # สำรองไฟล์เดิมก่อนเขียนทับ
        bdir = DATA_DIR / "areas_backup"
        bdir.mkdir(exist_ok=True)
        (bdir / f"retort_config_{now().strftime('%Y%m%d_%H%M%S')}.json").write_text(
            RETORT_CFG_PATH.read_text(encoding="utf-8"), encoding="utf-8")
    tmp = RETORT_CFG_PATH.with_suffix(".tmp")
    tmp.write_text(json.dumps(cfg, ensure_ascii=False, indent=1), encoding="utf-8")
    tmp.replace(RETORT_CFG_PATH)
    return {"ok": True, "config": cfg}


