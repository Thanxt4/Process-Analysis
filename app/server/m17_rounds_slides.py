@app.get("/api/inspectors")
def api_inspectors():
    """รายชื่อผู้ตรวจที่เคยส่ง (ล่าสุดก่อน) ไว้ให้เลือก ไม่ต้องพิมพ์ใหม่"""
    since = (now() - timedelta(days=90)).isoformat()
    with db() as con:
        rows = con.execute(
            "SELECT inspector, MAX(created_at) last FROM submissions WHERE created_at >= ? "
            "GROUP BY inspector ORDER BY last DESC LIMIT 60", (since,)).fetchall()
    return [r["inspector"] for r in rows if r["inspector"]]


@app.get("/api/pd-names")
def api_pd_names():
    """รายชื่อฝ่าย PD ให้เลือกในช่อง ผู้รับแจ้ง / PD Supervisor: ชื่อที่เคยกรอกในสองช่องนี้ (ใช้บ่อย/ล่าสุดก่อน)
    · ไม่รวมชื่อบัญชีที่ลงทะเบียนเป็นแผนกอื่น (เช่น QC) · บัญชีแผนก PD หน้าเว็บเติมเองจาก /api/presence"""
    since = (now() - timedelta(days=365)).isoformat()
    cnt, last = {}, {}
    with db() as con:
        rows = con.execute("SELECT notify_to, supervisor, created_at FROM submissions WHERE created_at >= ? "
                           "AND (COALESCE(notify_to,'') <> '' OR COALESCE(supervisor,'') <> '')", (since,)).fetchall()
        other = {str(r["name"]).strip().lower() for r in con.execute("SELECT name, dept FROM users WHERE upper(COALESCE(dept,'')) <> 'PD'")}
    for r in rows:
        for v in (r["notify_to"], r["supervisor"]):
            for n in re.split(r"\s*,\s*", str(v or "")):
                n = " ".join(n.split())[:60]
                if not n or n.lower() in other:
                    continue
                cnt[n] = cnt.get(n, 0) + 1
                last[n] = max(last.get(n, ""), r["created_at"] or "")
    return sorted(cnt, key=lambda n: (cnt[n], last[n]), reverse=True)[:80]


@app.get("/api/rounds")
def api_rounds(days: int = Query(ROUNDS_LIMIT, ge=1, le=3660)):
    """รายการรอบย้อนหลัง (ค่าเริ่มต้น 60 วันล่าสุด — วันเก่ากว่านั้นเลือกจากปฏิทินในแท็บสไลด์)"""
    since = (round_of(now()) - timedelta(days=days - 1)).isoformat()
    with db() as con:
        rows = con.execute(
            "SELECT round_date, COUNT(DISTINCT area_id) areas, COUNT(*) subs FROM submissions "
            "WHERE round_date >= ? GROUP BY round_date", (since,)
        ).fetchall()
    extras = [k for k, v in ITEM_MAP.items() if v.get("extra")]
    with db() as con:
        ex = {r[0]: r[1] for r in con.execute(
            "SELECT round_date, COUNT(DISTINCT area_id) FROM submissions WHERE round_date >= ? AND area_id IN (%s) "
            "GROUP BY round_date" % ",".join("?" * len(extras)), [since] + extras)} if extras else {}
    info = {r["round_date"]: {"areas": r["areas"] - ex.get(r["round_date"], 0), "subs": r["subs"]} for r in rows}
    for p in SLIDE_DIR.glob("*_*.pptx"):
        d = p.stem.rsplit("_", 1)[1]
        if d >= since:
            info.setdefault(d, {"areas": 0, "subs": 0})
    cur = round_of(now()).isoformat()
    info.setdefault(cur, {"areas": 0, "subs": 0})
    total = sum(1 for z in visible_zones() for it in z["items"] if not it.get("extra"))
    out = []
    for rd in sorted(info, reverse=True):
        out.append({
            "round": rd, **info[rd], "total": total,
            "current": rd == cur,
            "archived": slide_path(date.fromisoformat(rd)).exists(),
            "archived_decks": [d for d in DECKS if slide_path(date.fromisoformat(rd), d).exists()],
        })
    return out


@app.post("/api/slides/check")
async def api_slides_check(request: Request):
    data = await request.json()
    if str(data.get("pin") or "") != SLIDE_PIN:
        raise HTTPException(403, "รหัสไม่ถูกต้อง")
    return {"ok": True}


MAX_RANGE_DAYS = int(os.environ.get("MAX_RANGE_DAYS", "31"))


@app.get("/api/slides/range.pptx")
def api_slides_range(start: str, end: str, pin: str = "", deck: str = "pc", order: str = "zone"):
    """สไลด์รวมหลายวัน ?start=YYYY-MM-DD&end=YYYY-MM-DD"""
    if pin != SLIDE_PIN:
        raise HTTPException(403, "ต้องใส่รหัสก่อน Generate สไลด์")
    if deck not in DECKS:
        raise HTTPException(400, "ชุดสไลด์ไม่ถูกต้อง")
    a, b = parse_round(start), parse_round(end)
    if a > b:
        a, b = b, a
    b = min(b, round_of(now()))
    if a > b:
        raise HTTPException(400, "ช่วงวันที่ไม่ถูกต้อง")
    n = (b - a).days + 1
    if n > MAX_RANGE_DAYS:
        raise HTTPException(400, f"รวมได้ไม่เกิน {MAX_RANGE_DAYS} วันต่อไฟล์")
    order = _order(order)
    if n == 1:
        return api_slides(a.isoformat(), live=int(a == round_of(now())), pin=pin, deck=deck, order=order)
    key = ("range", a, b, deck, order)
    sig = tuple(_round_signature(a + timedelta(days=i)) for i in range(n))
    hit = _LIVE.get(key)
    if hit and hit[0] == sig:
        blob = hit[1]
    else:
        with _LIVE_LOCK:
            blob = generate_slides_range(a, b, deck, order)
            if len(_LIVE) > 6:
                _LIVE.clear()
            _LIVE[key] = (sig, blob)
    fname = f"{DECKS[deck]['file']}_{a.isoformat()}_to_{b.isoformat()}" + ("_by_process" if order == "proc" else "") + ".pptx"
    return Response(blob, media_type="application/vnd.openxmlformats-officedocument.presentationml.presentation",
                    headers={"Content-Disposition": f'attachment; filename="{fname}"'})


@app.get("/api/slides/{rd}.pptx")
def api_slides(rd: str, live: int = 0, pin: str = "", deck: str = "pc", order: str = "zone"):
    """order: zone = เรียงตามพื้นที่ (ค่าเดิม) / proc = เรียงตามกระบวนการ (Rawmat → จุดเตรียม → ห้องเคมี → ห้องอิ้ง → บรรจุ → ...)"""
    order = _order(order)
    if pin != SLIDE_PIN:
        raise HTTPException(403, "ต้องใส่รหัสก่อน Generate สไลด์")
    if deck not in DECKS:
        raise HTTPException(400, "ชุดสไลด์ไม่ถูกต้อง")
    d = parse_round(rd)
    p = slide_path(d, deck)
    fname = f"{DECKS[deck]['file']}_{d.isoformat()}.pptx"
    if order != "zone":
        live = 1  # ไฟล์ที่เก็บไว้ตอนตัดรอบเรียงตามพื้นที่ → แบบตามกระบวนการสร้างใหม่ทุกครั้ง
    if p.exists() and not live and p.stat().st_mtime < SLIDES_CODE_MTIME:
        _safe_archive(d)  # ไฟล์ถูกสร้างด้วยโค้ดเวอร์ชันเก่า → สร้างใหม่ด้วยรูปแบบล่าสุด
    if p.exists() and not live:
        return FileResponse(p, filename=fname,
                            media_type="application/vnd.openxmlformats-officedocument.presentationml.presentation")
    blob = live_slides(d, deck, order)
    if order == "proc":
        fname = fname.replace(".pptx", "_by_process.pptx")
    return Response(blob, media_type="application/vnd.openxmlformats-officedocument.presentationml.presentation",
                    headers={"Content-Disposition": f'attachment; filename="{fname}"'})


