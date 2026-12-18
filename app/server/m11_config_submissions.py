@app.post("/api/login")
async def api_login(request: Request):
    form = await request.form()
    if not ACCESS_CODE or str(form.get("code") or "") == ACCESS_CODE:
        resp = JSONResponse({"ok": True})
        resp.set_cookie("pc_access", ACCESS_TOKEN, max_age=365 * 24 * 3600, httponly=True, samesite="lax")
        return resp
    raise HTTPException(403, "รหัสไม่ถูกต้อง")


@app.get("/api/config")
def api_config():
    n = now()
    rd = round_of(n)
    start, end = round_window(rd)
    return {
        "title": AREAS["title"],
        "factory": cur_fac(),
        "zones": visible_zones(),
        "cutoff": CUTOFF.strftime("%H:%M"),
        "server_time": n.isoformat(),
        "current_round": rd.isoformat(),
        "round_end": end.isoformat(),
        "pin_required": bool(ADMIN_PIN),
        "max_images": MAX_IMAGES,
        "max_pages": MAX_PAGES,
        "max_video_sec": MAX_VIDEO_SEC,
        "max_video_mb": MAX_VIDEO_MB,
        "backdate_days": BACKDATE_DAYS,
        "process_tags": process_tags(),
    }


@app.get("/api/status")
def api_status(round: Optional[str] = Query(None)):
    return status_for(parse_round(round))


@app.get("/api/submissions")
def api_submissions(round: Optional[str] = None, area: Optional[str] = None):
    return fetch_submissions(parse_round(round), area)


def _clean(t: str) -> str:
    return (t or "").replace("\r\n", "\n").replace("\r", "\n").strip()


def pick_round(value) -> date:
    """รอบที่จะบันทึก: ไม่ระบุ = รอบปัจจุบัน / ระบุได้ย้อนหลังไม่เกิน BACKDATE_DAYS วัน"""
    cur = round_of(now())
    if not value:
        return cur
    try:
        rd = date.fromisoformat(str(value))
    except ValueError:
        raise HTTPException(400, "รูปแบบวันที่ไม่ถูกต้อง")
    if rd > cur:
        raise HTTPException(400, "ส่งล่วงหน้าไม่ได้")
    if (cur - rd).days > BACKDATE_DAYS:
        raise HTTPException(400, f"ส่ง/แก้ไขย้อนหลังได้ไม่เกิน {BACKDATE_DAYS} วัน")
    return rd


def regen_if_closed(rd: date):
    """ถ้ารอบนั้นปิดไปแล้ว (มีไฟล์สไลด์) ให้สร้างสไลด์ใหม่เบื้องหลัง เพื่อให้มีข้อมูลที่ส่งย้อนหลัง"""
    if rd < round_of(now()) and any(slide_path(rd, dk).exists() for dk in DECKS):
        threading.Thread(target=lambda: _safe_archive(rd), daemon=True).start()


def _safe_archive(rd: date):
    try:
        archive_round(rd)
    except Exception as e:  # noqa
        print("[regen] error:", e, flush=True)


async def save_media(form, i: int, rd: date, prefix: str, start_seq: int = 0):
    """บันทึกรูป (images_i) และวิดีโอ (videos_i + vposters_i) ของสไลด์ที่ i คืนรายชื่อไฟล์ตามลำดับ"""
    out = []
    day = rd.isoformat()
    (UPLOAD_DIR / day).mkdir(parents=True, exist_ok=True)
    seq = start_seq
    for f in [f for f in form.getlist(f"images_{i}") if getattr(f, "filename", None)]:
        raw = await f.read()
        seq += 1
        rel = f"{day}/{prefix}_{i + 1}_{seq}.jpg"
        # ย่อ/บันทึกรูปในเธรดแยก เพื่อไม่ให้คนอื่นที่ใช้งานอยู่ค้าง
        if not await run_in_threadpool(_store_image, raw, rel):
            raise HTTPException(400, f"ไฟล์ {f.filename} ไม่ใช่รูปภาพที่รองรับ")
        out.append(rel)
    videos = [f for f in form.getlist(f"videos_{i}") if getattr(f, "filename", None)]
    posters = [f for f in form.getlist(f"vposters_{i}") if getattr(f, "filename", None)]
    for k, f in enumerate(videos):
        ext = Path(f.filename).suffix.lower()
        if ext not in VIDEO_EXT:
            ext = ".mp4" if "mp4" in (f.content_type or "") else (".webm" if "webm" in (f.content_type or "") else ".mov")
        raw = await f.read()
        if len(raw) > MAX_VIDEO_MB * 1024 * 1024:
            raise HTTPException(400, f"วิดีโอ {f.filename} ใหญ่เกิน {int(MAX_VIDEO_MB)} MB")
        seq += 1
        rel = f"{day}/{prefix}_{i + 1}_{seq}{ext}"
        praw = await posters[k].read() if k < len(posters) else b""
        await run_in_threadpool(_store_video, raw, praw, rel)
        out.append(rel)
    return out


def _store_image(raw: bytes, rel: str) -> bool:
    try:
        im = Image.open(io.BytesIO(raw))
        im = ImageOps.exif_transpose(im).convert("RGB")
        im.thumbnail((MAX_SIDE, MAX_SIDE))
    except Exception:
        return False
    im.save(UPLOAD_DIR / rel, "JPEG", quality=82, optimize=True)
    make_thumb(rel, im)
    return True


def _store_video(raw: bytes, praw: bytes, rel: str):
    (UPLOAD_DIR / rel).write_bytes(raw)
    # ภาพหน้าปกวิดีโอ (ใช้แสดงในเว็บและสไลด์)
    try:
        pim = Image.open(io.BytesIO(praw)).convert("RGB")
        pim.thumbnail((MAX_SIDE, MAX_SIDE))
    except Exception:
        pim = Image.new("RGB", (1280, 720), (30, 41, 59))
    pim.save(UPLOAD_DIR / (rel + ".jpg"), "JPEG", quality=82)
    make_thumb(rel, pim)


def _remove_media(fn: str):
    for f in ((fn, fn + ".jpg") if is_video(fn) else (fn,)) + (fn + ".t.jpg",):
        try:
            (UPLOAD_DIR / f).unlink()
        except FileNotFoundError:
            pass


REPORT_DEPTS = ("QC",)  # แผนกที่ส่ง/แก้ผลตรวจได้ · แผนกอื่น (เช่น PD) ดูผลและคุยในความคิดเห็นได้


EDIT_FIELDS = (("status", "ผลการตรวจ"), ("topic", "เรื่อง"), ("note", "รายละเอียดที่พบ"), ("cause", "สาเหตุ"), ("action", "การแก้ไข"),
               ("remark", "หมายเหตุ"), ("qty", "จำนวน"), ("notify_to", "ผู้รับแจ้ง"), ("supervisor", "PD Supervisor"), ("noti_no", "Noti No"), ("due_date", "Due date"))
SUP_LABEL = "PD Supervisor"


def _short(v, n: int = 160) -> str:
    v = str(v or "").strip()
    return v if len(v) <= n else v[:n - 1] + "…"


def _qty_txt(v) -> str:
    try:
        q = json.loads(v) if isinstance(v, str) else v
    except ValueError:
        return str(v or "")
    if not q:
        return ""
    if isinstance(q, dict):
        rooms = q.get("rooms") or {}
        return ", ".join(f"{k} {x}" for k, x in rooms.items()) if rooms else str(q.get("total", ""))
    return str(q)


def edit_log_add(old_log, by: str, old: dict, new: dict, media: str = "") -> tuple:
    """เทียบค่าเดิมกับค่าใหม่ → (JSON ประวัติใหม่, รายการที่เปลี่ยน) · เก็บย้อนหลัง 30 ครั้ง"""
    ch = []
    for k, lab in EDIT_FIELDS:
        if k not in new:
            continue
        a, b = (old.get(k) or ""), (new.get(k) or "")
        if k == "qty":
            a, b = _qty_txt(a), _qty_txt(b)
        if str(a).strip() != str(b).strip():
            ch.append({"f": lab, "a": _short(a), "b": _short(b)})
    if media:
        ch.append({"f": "รูป/วิดีโอ", "a": "", "b": media})
    try:
        log = json.loads(old_log or "[]")
        log = log if isinstance(log, list) else []
    except ValueError:
        log = []
    if ch:
        log.append({"at": now().isoformat(timespec="seconds"), "by": by, "ch": ch})
    return json.dumps(log[-30:], ensure_ascii=False), ch


def _qc_only(request: Request):
    u = _me(request)
    if u and u.get("dept") not in REPORT_DEPTS:
        raise HTTPException(403, "การรายงานผลตรวจทำได้เฉพาะแผนก QC · แผนกอื่นดูผลและตอบในความคิดเห็นได้")


@app.post("/api/submissions")
async def api_create(request: Request):
    """รับข้อมูลแบบหลายสไลด์: page_count, note_i, images_i, videos_i, vposters_i
    + status, topic, remark (หมายเหตุ), action (การแก้ไขเมื่อพบปัญหา)"""
    _qc_only(request)
    form = await request.form()
    area_id = str(form.get("area_id") or "")
    inspector = _me_name(request, str(form.get("inspector") or "").strip()[:60])
    status = str(form.get("status") or "ปกติ")
    topic = _clean(str(form.get("topic") or ""))[:120]
    remark = _clean(str(form.get("remark") or ""))[:1000]
    action = _clean(str(form.get("action") or ""))[:2000]
    cause = _clean(str(form.get("cause") or ""))[:2000]
    if area_id not in ITEM_MAP or ITEM_MAP[area_id].get("hidden") or not item_in_fac(area_id):
        raise HTTPException(400, "ไม่พบพื้นที่นี้")
    if status not in STATUSES:
        status = "ปกติ"
    qcfg = ITEM_MAP[area_id].get("qty")
    qty = None if status == NO_ACT else parse_qty(form.get("qty"), qcfg)  # ไม่มีกิจกรรม = ไม่ต้องนับจำนวน
    if qcfg and qty is None and status != NO_ACT:
        raise HTTPException(400, f"กรุณากรอกจำนวน{qcfg.get('label', '')}")
    if not inspector:
        raise HTTPException(400, "กรุณาใส่ชื่อผู้ตรวจ")
    notify_to = _clean(str(form.get("notify_to") or ""))[:120] if status == "พบปัญหา" else ""
    supervisor = _clean(str(form.get("supervisor") or ""))[:120]
    noti_no = _clean(str(form.get("noti_no") or ""))[:60] if status == "พบปัญหา" else ""
    if status == "พบปัญหา" and not notify_to:
        raise HTTPException(400, "กรุณาใส่ผู้รับแจ้ง (แจ้งปัญหานี้ให้ใคร)")
    if status == "พบปัญหา" and not supervisor:
        raise HTTPException(400, f"กรุณาใส่ {SUP_LABEL} (ผู้ดูแลพื้นที่ฝ่ายผลิต)")
    due_date = _due_of(form.get("due_date"), status)
    resp = "QC" if status == "พบปัญหา" else ""  # ผู้ตรวจตอบเอง · ฝ่ายผลิต (PD) ตอบเพิ่มได้ตามสมัครใจ (ไม่มีสถานะรอ)
    if status != "พบปัญหา":
        action = cause = ""

    try:
        page_count = int(form.get("page_count") or 0)
    except ValueError:
        page_count = 0
    if page_count <= 0:
        page_count = 1
    if page_count > MAX_PAGES:
        raise HTTPException(400, f"ทำได้ไม่เกิน {MAX_PAGES} สไลด์ต่อครั้ง")

    n = now()
    rd = pick_round(form.get("round"))  # ค่าเริ่มต้น = รอบปัจจุบัน (ตัดรอบที่ฝั่ง server)
    late = 1 if rd < round_of(n) else 0
    sid = uuid.uuid4().hex[:12]
    pages, saved = [], []  # saved: (page, seq, filename)
    for i in range(page_count):
        note = _clean(str(form.get(f"note_{i}") or (form.get("note") if i == 0 else "") or ""))[:4000]
        nfiles = len([f for f in form.getlist(f"images_{i}") + form.getlist(f"videos_{i}") if getattr(f, "filename", None)])
        if nfiles > MAX_IMAGES:
            raise HTTPException(400, f"แนบรูป/วิดีโอได้ไม่เกิน {MAX_IMAGES} ไฟล์ต่อสไลด์")
        if not note and not nfiles:
            continue  # ข้ามสไลด์ว่าง
        pi = len(pages)
        files = await save_media(form, i, rd, sid)
        saved += [(pi, k, fn) for k, fn in enumerate(files)]
        pages.append(note)
    if not pages:
        pages = [""]

    with db() as con:
        con.execute("BEGIN IMMEDIATE")  # ล็อกการเขียนก่อนออกเลขเคส (สองคนส่งพร้อมกันไม่ได้เลขซ้ำ)
        case_no = _next_case_no(con) if status == "พบปัญหา" else None
        case_code = _next_case_code(con, area_id, rd.isoformat()) if status == "พบปัญหา" else None
        con.execute(
            "INSERT INTO submissions(id, round_date, area_id, inspector, status, note, created_at, pages, topic, remark, action, late, cause, qty, resp, notify_to, supervisor, noti_no, case_no, case_code, due_date) "
            "VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
            (sid, rd.isoformat(), area_id, inspector, status, "\n\n".join(x for x in pages if x),
             n.isoformat(timespec="seconds"), json.dumps(pages, ensure_ascii=False), topic, remark, action, late, cause,
             json.dumps(qty, ensure_ascii=False) if qty else None, resp, notify_to, supervisor, noti_no, case_no, case_code, due_date),
        )
        con.executemany(
            "INSERT INTO images(submission_id, filename, seq, page) VALUES(?,?,?,?)",
            [(sid, fn, seq, pg) for pg, seq, fn in saved],
        )
        fid = _fu_for_resp(con, sid) if resp and resp != "QC" else None
    regen_if_closed(rd)
    return {"ok": True, "id": sid, "round": rd.isoformat(), "pages": len(pages), "late": bool(late), "resp": resp, "fu": fid,
            "case_no": case_no, "case_code": case_code, "noti_no": noti_no, "due_date": due_date}


@app.put("/api/submissions/{sid}")
async def api_update(sid: str, request: Request):
    """แก้ไขรายการที่บันทึกแล้ว (เฉพาะรอบปัจจุบัน): ข้อความ, ผลตรวจ, หัวข้อ, รูป (ลบรูปเดิม/เพิ่มรูปใหม่), จำนวนสไลด์
    ฟิลด์: status, topic, inspector, page_count, note_i, keep_i (JSON รายชื่อรูปเดิมที่เก็บไว้), images_i (รูปใหม่)"""
    _qc_only(request)
    with db() as con:
        row = con.execute("SELECT * FROM submissions WHERE id=?", (sid,)).fetchone()
        if not row:
            raise HTTPException(404, "ไม่พบรายการ")
        old_files = {r["filename"] for r in con.execute("SELECT filename FROM images WHERE submission_id=?", (sid,))}
    rd = date.fromisoformat(row["round_date"])
    pick_round(rd.isoformat())  # แก้ไขย้อนหลังได้ไม่เกิน BACKDATE_DAYS วัน

    form = await request.form()
    status = str(form.get("status") or row["status"])
    if status not in STATUSES:
        status = row["status"]
    topic = _clean(str(form.get("topic") if form.get("topic") is not None else (row["topic"] or "")))[:120]
    inspector = row["inspector"] if _me(request) else (str(form.get("inspector") or row["inspector"]).strip()[:60] or row["inspector"])  # แก้ไขแล้วผู้ตรวจคงเดิม
    try:
        page_count = int(form.get("page_count") or 0)
    except ValueError:
        page_count = 0
    if page_count < 1 or page_count > MAX_PAGES:
        raise HTTPException(400, "จำนวนสไลด์ไม่ถูกต้อง")

    remark = _clean(str(form.get("remark") if form.get("remark") is not None else (row["remark"] or "")))[:1000]
    action = _clean(str(form.get("action") if form.get("action") is not None else (row["action"] or "")))[:2000]
    cause = _clean(str(form.get("cause") if form.get("cause") is not None else (row["cause"] or "")))[:2000]
    due_date = _due_of(form.get("due_date") if form.get("due_date") is not None else row["due_date"], status)
    resp = "QC" if status == "พบปัญหา" else ""
    notify_to = _clean(str(form.get("notify_to") if form.get("notify_to") is not None else (row["notify_to"] or "")))[:120] if status == "พบปัญหา" else ""
    supervisor = _clean(str(form.get("supervisor") if form.get("supervisor") is not None else (row["supervisor"] or "")))[:120]
    noti_no = _clean(str(form.get("noti_no") if form.get("noti_no") is not None else (row["noti_no"] or "")))[:60] if status == "พบปัญหา" else ""
    if status == "พบปัญหา" and not notify_to:
        raise HTTPException(400, "กรุณาใส่ผู้รับแจ้ง (แจ้งปัญหานี้ให้ใคร)")
    if status == "พบปัญหา" and not supervisor:
        raise HTTPException(400, f"กรุณาใส่ {SUP_LABEL} (ผู้ดูแลพื้นที่ฝ่ายผลิต)")
    if status != "พบปัญหา":
        action = cause = ""
    qcfg = ITEM_MAP.get(row["area_id"], {}).get("qty")
    if form.get("qty") is not None:
        qty = parse_qty(form.get("qty"), qcfg)
        qty_s = json.dumps(qty, ensure_ascii=False) if qty else None
    else:
        qty_s = row["qty"]
    if status == NO_ACT:
        qty_s = None

    pages, saved = [], []
    stamp = uuid.uuid4().hex[:4]
    for i in range(page_count):
        note = _clean(str(form.get(f"note_{i}") or ""))[:4000]
        try:
            keep = [f for f in json.loads(str(form.get(f"keep_{i}") or "[]")) if f in old_files]
        except ValueError:
            keep = []
        nnew = len([f for f in form.getlist(f"images_{i}") + form.getlist(f"videos_{i}") if getattr(f, "filename", None)])
        if len(keep) + nnew > MAX_IMAGES:
            raise HTTPException(400, f"แนบรูป/วิดีโอได้ไม่เกิน {MAX_IMAGES} ไฟล์ต่อสไลด์")
        if not (note or keep or nnew):
            continue
        pi = len(pages)
        new = await save_media(form, i, rd, f"{sid}_e{stamp}")
        saved += [(pi, k, fn) for k, fn in enumerate(keep + new)]
        pages.append(note)
    if not pages:
        pages = [""]

    kept_old = {fn for _, _, fn in saved} & old_files
    n_add, n_del = len(saved) - len(kept_old), len(old_files - kept_old)
    media = " · ".join(x for x in (f"เพิ่ม {n_add} ไฟล์" if n_add else "", f"ลบ {n_del} ไฟล์" if n_del else "") if x)
    note_new = "\n\n".join(x for x in pages if x)
    elog, _ = edit_log_add(row["edit_log"] if "edit_log" in row.keys() else None, _me_name(request, inspector), dict(row),
                           {"status": status, "topic": topic, "note": note_new, "cause": cause, "action": action, "remark": remark,
                            "qty": qty_s, "notify_to": notify_to, "supervisor": supervisor, "noti_no": noti_no, "due_date": due_date}, media)
    with db() as con:
        con.execute("BEGIN IMMEDIATE")  # ล็อกการเขียนก่อนออกเลขเคส
        new_case = status == "พบปัญหา" and not row["case_code"]  # เพิ่งออกเลขเคสใหม่ในการแก้ไขครั้งนี้ (หน้าเว็บเปิดหน้าต่างแสดงเลขเคส)
        case_no = row["case_no"] or (_next_case_no(con) if status == "พบปัญหา" else None)  # เพิ่งเปลี่ยนเป็นพบปัญหา → ออกเลขเคส
        case_code = row["case_code"] or (_next_case_code(con, row["area_id"], row["round_date"]) if status == "พบปัญหา" else None)
        con.execute("UPDATE submissions SET status=?, topic=?, inspector=?, note=?, pages=?, edited_at=?, remark=?, action=?, cause=?, qty=?, resp=?, notify_to=?, supervisor=?, noti_no=?, case_no=?, case_code=?, edit_log=?, due_date=? WHERE id=?",
                    (status, topic, inspector, note_new,
                     json.dumps(pages, ensure_ascii=False), now().isoformat(timespec="seconds"), remark, action, cause, qty_s, resp, notify_to, supervisor, noti_no, case_no, case_code, elog, due_date, sid))
        con.execute("DELETE FROM images WHERE submission_id=?", (sid,))
        con.executemany("INSERT INTO images(submission_id, filename, seq, page) VALUES(?,?,?,?)",
                        [(sid, fn, seq, pg) for pg, seq, fn in saved])
    kept = {fn for _, _, fn in saved}
    for fn in old_files - kept:  # ลบไฟล์ที่เอาออก
        _remove_media(fn)
    regen_if_closed(rd)
    return {"ok": True, "id": sid, "round": rd.isoformat(), "new_case": bool(new_case), "case_no": case_no, "case_code": case_code, "noti_no": noti_no, "due_date": due_date}


RESP_DEPTS = ("QC", "PD")  # ฝ่ายที่ตอบสาเหตุ/การแก้ไขเมื่อพบปัญหา



def _next_case_no(con) -> int:
    """เลขเคสถัดไป (Running Number) · ใช้ใน transaction เดียวกับการเพิ่มผลตรวจ"""
    return int(con.execute("SELECT COALESCE(MAX(case_no), 0) + 1 FROM submissions").fetchone()[0])


CASE_PREFIX = {"gmp": "GMP"}  # หมวดของเลขเคส · หัวข้ออื่น (Process Control) = PCC


def case_prefix(area_id: str) -> str:
    it = ITEM_MAP.get(area_id) or {}
    z = next((z for z in AREAS["zones"] if z.get("id") == it.get("zone_id")), None)
    return CASE_PREFIX.get(zone_deck(z) if z else "pc", "PCC")


def _next_case_code(con, area_id: str, round_date: str) -> str:
    """เลขเคสถัดไปแบบมีหมวด: GMP-261207-001, PCC-261207-001 (yymmdd = วันของรอบตรวจ · ลำดับ 3 หลักนับใหม่ทุกวันแยกตามหมวด)
    เรียกใน transaction ที่ล็อกการเขียนไว้แล้ว (BEGIN IMMEDIATE) เพื่อไม่ให้สองคนได้เลขซ้ำ"""
    base = f"{case_prefix(area_id)}-{round_date[2:4]}{round_date[5:7]}{round_date[8:10]}-"
    n = con.execute("SELECT COALESCE(MAX(CAST(SUBSTR(case_code, ?) AS INTEGER)), 0) FROM submissions WHERE case_code LIKE ?",
                    (len(base) + 1, base + "%")).fetchone()[0]
    return f"{base}{int(n) + 1:03d}"


_CASE_CODE_RE = re.compile(r"^(GMP|PCC)-(\d{6})-(\d+)$")


def norm_case_code(code: str) -> str:
    """เลขเคสรูปแบบเดิม (GMP-261207-1) → รูปแบบ 3 หลัก (GMP-261207-001) · รูปแบบอื่น คืนค่าเดิม"""
    m = _CASE_CODE_RE.match(str(code or "").strip().upper())
    return f"{m.group(1)}-{m.group(2)}-{int(m.group(3)):03d}" if m else str(code or "")


def _backfill_case_codes():
    """ทุกครั้งที่เปิดเซิร์ฟเวอร์: (1) แปลงเลขที่ออกไปแล้วเป็นลำดับ 3 หลัก (2) ออกเลขเคสแบบมีหมวดให้เคสที่ยังไม่มี
    (ครั้งแรก = เคสเก่าทั้งหมด) เรียงตามวันรอบ แล้วตามเวลาที่ส่ง"""
    with db() as con:
        con.execute("BEGIN IMMEDIATE")
        fixed = 0
        for r in con.execute("SELECT rowid, case_code FROM submissions WHERE COALESCE(case_code, '')<>''").fetchall():
            new = norm_case_code(r["case_code"])
            if new != r["case_code"]:
                con.execute("UPDATE submissions SET case_code=? WHERE rowid=?", (new, r["rowid"]))
                fixed += 1
        if fixed:
            print(f"[cases] แปลงเลขเคสเป็นลำดับ 3 หลัก {fixed} รายการ", flush=True)
        rows = con.execute("SELECT rowid, area_id, round_date FROM submissions WHERE COALESCE(case_code, '')='' AND (status='พบปัญหา' OR case_no IS NOT NULL) "
                           "ORDER BY round_date, created_at, rowid").fetchall()
        for r in rows:
            con.execute("UPDATE submissions SET case_code=? WHERE rowid=?", (_next_case_code(con, r["area_id"], r["round_date"]), r["rowid"]))
    if rows:
        print(f"[cases] ออกเลขเคส GMP/PCC ย้อนหลัง {len(rows)} รายการ", flush=True)


def pdr_of(r) -> dict:
    """สถานะเคสฝั่ง PD: {closed, by, at, photos[]} เมื่อ PD ปิดเคสแล้ว · {} = ยังไม่ปิด
    คำตอบเก่า (Containment / Root Cause / ...) ยังอ่านได้ (นับว่าปิดแล้ว) แต่ไม่มีช่องให้กรอกอีก"""
    try:
        d = json.loads(r.get("pd_reply") or "null")
    except (ValueError, TypeError):
        d = None
    if isinstance(d, dict) and d:
        return d if "closed" in d else {**d, "closed": True, "legacy": True}
    if r.get("pd_cause") or r.get("pd_action"):
        return {"rca": r.get("pd_cause") or "", "corrective": r.get("pd_action") or "", "extra": [], "by": r.get("pd_by") or "", "at": r.get("pd_at") or "", "closed": True, "legacy": True}
    return {}


DUE_STATUSES = ("พบปัญหา", PENDING)  # ผลตรวจที่ใส่ Due date ได้


def _due_of(v, status) -> str:
    """Due date (YYYY-MM-DD) · ว่าง = ไม่กำหนด · เฉพาะผลตรวจที่พบปัญหา / รอแก้ไข"""
    v = str(v or "").strip()[:10]
    if status not in DUE_STATUSES or not v:
        return ""
    try:
        return date.fromisoformat(v).isoformat()
    except ValueError:
        raise HTTPException(400, "Due date ไม่ถูกต้อง")


@app.post("/api/submissions/{sid}/due")
async def api_sub_due(sid: str, request: Request):
    """ใส่ / แก้ / ลบ Due date ของผลตรวจที่พบปัญหา / รอแก้ไข ย้อนหลังได้ทุกวัน (ไม่จำกัดรอบ) · QC และ PD (PD ใส่ / แก้ในแท็บ PD)"""
    u = _me(request)
    if u and u.get("dept") != "PD":
        _qc_only(request)
    d = await request.json()
    with db() as con:
        row = con.execute("SELECT status, area_id, round_date, due_date, edit_log FROM submissions WHERE id=?", (sid,)).fetchone()
        if not row:
            raise HTTPException(404, "ไม่พบผลตรวจนี้")
        if row["status"] not in DUE_STATUSES:
            raise HTTPException(400, "ใส่ Due date ได้เฉพาะผลตรวจที่พบปัญหา / รอแก้ไข")
        if not item_in_fac(row["area_id"]):
            raise HTTPException(403, "ผลตรวจนี้อยู่คนละโรงงาน")
        due = _due_of(d.get("due_date"), row["status"])
        elog, ch = edit_log_add(row["edit_log"], _me_name(request, _clean(str(d.get("by") or ""))[:60]), dict(row), {"due_date": due})
        if ch:
            con.execute("UPDATE submissions SET due_date=?, edit_log=?, edited_at=? WHERE id=?",
                        (due, elog, now().isoformat(timespec="seconds"), sid))
    regen_if_closed(date.fromisoformat(row["round_date"]))
    return {"ok": True, "due_date": due}


@app.post("/api/submissions/{sid}/who")
async def api_sub_who(sid: str, request: Request):
    """แก้เฉพาะ ผู้รับแจ้ง / Supervisor ของผลตรวจที่พบปัญหา (กรอกจากหน้า Present บนมือถือ) · เฉพาะ QC"""
    _qc_only(request)
    if not _me(request):
        raise HTTPException(401, "LOGIN_REQUIRED")
    d = await request.json()
    nt, sv = _clean(str(d.get("notify_to") or ""))[:120], _clean(str(d.get("supervisor") or ""))[:120]
    with db() as con:
        row = con.execute("SELECT status, area_id, round_date, notify_to, supervisor, edit_log FROM submissions WHERE id=?", (sid,)).fetchone()
        if not row:
            raise HTTPException(404, "ไม่พบผลตรวจนี้")
        if row["status"] != "พบปัญหา":
            raise HTTPException(400, "ระบุได้เฉพาะผลตรวจที่พบปัญหา")
        if not item_in_fac(row["area_id"]):
            raise HTTPException(403, "ผลตรวจนี้อยู่คนละโรงงาน")
        if not nt:
            raise HTTPException(400, "กรุณาใส่ผู้รับแจ้ง (แจ้งปัญหานี้ให้ใคร)")
        if not sv:
            raise HTTPException(400, f"กรุณาใส่ {SUP_LABEL} (ผู้ดูแลพื้นที่ฝ่ายผลิต)")
        elog, ch = edit_log_add(row["edit_log"], _me_name(request, ""), dict(row), {"notify_to": nt, "supervisor": sv})
        if ch:
            con.execute("UPDATE submissions SET notify_to=?, supervisor=?, edit_log=?, edited_at=? WHERE id=?",
                        (nt, sv, elog, now().isoformat(timespec="seconds"), sid))
    regen_if_closed(date.fromisoformat(row["round_date"]))
    return {"ok": True, "notify_to": nt, "supervisor": sv}


