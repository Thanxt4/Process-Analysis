# ---------------------------------------------------------------- หน้า PD: ใส่เลข Noti / เลขเคส → เห็นเคส → ถ่ายรูป → ปิดเคส
# เคส = ผลตรวจที่พบปัญหา (submissions.status = 'พบปัญหา') · เลขเคส (case_code = GMP-yymmdd-nnn / PCC-yymmdd-nnn · เลขเดิม case_no) ออกอัตโนมัติ · เลข Noti (noti_no) QC กรอกในฟอร์ม
# สถานะ "ปิดแล้ว" เก็บใน submissions.pd_reply = {"closed": true, "by": ชื่อบัญชีที่ถ่ายรูปปิดเคส, "by_id": รหัสพนักงาน, "dept": PD/QC, "at", "photos": [ไฟล์รูป/วิดีโอ]}
# (รูปของ QC อยู่ที่ตาราง images เหมือนเดิม) · ปิด / เปิดเคสอีกครั้งได้ทั้งแผนก PD และ QC (QC ปิดเคสเองได้) · ใส่ Noti / Remark เฉพาะ PD

# แท็บ PD แสดงเฉพาะเคสตั้งแต่วันที่เริ่มใช้งาน (18 ธ.ค. 2569) เป็นต้นไป · เปลี่ยนได้ด้วย PD_SINCE=YYYY-MM-DD ใน settings_local.bat
PD_SINCE = (os.environ.get("PD_SINCE") or "2026-12-18").strip()[:10]

_PD_SKIP_RE = re.compile(r"\bWH\d*\b|warehouse", re.I)


def _pd_ok(aid) -> bool:
    """เคสที่แสดงในแท็บ PD: หัวข้อของโรงงานผู้ใช้ และไม่ใช่พื้นที่คลังสินค้า (WH / Warehouse ทั้ง GMP และ Process Control)"""
    if not item_in_fac(aid):
        return False
    zid = (ITEM_MAP.get(aid) or {}).get("zone_id", "")
    z = next((x for x in AREAS["zones"] if x.get("id") == zid), None) or {}
    return not (str(z.get("sub") or "").strip().upper() == "WH" or _PD_SKIP_RE.search(str(z.get("name") or "")))


def _pd_case(r: dict) -> dict:
    it = ITEM_MAP.get(r["area_id"], {})
    d = pdr_of(r)
    try:
        pages = json.loads(r.get("pages") or "null") or []
    except ValueError:
        pages = []
    notes = [p if isinstance(p, str) else str((p or {}).get("note", "")) for p in pages]
    with db() as con:
        qc_imgs = [x["filename"] for x in con.execute("SELECT filename FROM images WHERE submission_id=? ORDER BY page, seq LIMIT 40", (r["id"],))]
    return {"sid": r["id"], "aid": r["area_id"], "case_no": r.get("case_no"), "case_code": r.get("case_code") or "", "noti_no": r.get("noti_no") or "", "pd_remark": r.get("pd_remark") or "", "due_date": r.get("due_date") or "", "status": r.get("status") or "", "round": r["round_date"], "at": r["created_at"],
            "area": f'{it.get("no", "")} {it.get("name", r["area_id"])}'.strip(), "zone": it.get("zone", ""), "topic": r.get("topic") or "",
            "inspector": r.get("inspector") or "", "notify_to": r.get("notify_to") or "", "supervisor": r.get("supervisor") or "",
            "note": "\n".join(n for n in notes if n.strip()) or (r.get("note") or ""), "qc_media": [media_info(f) for f in qc_imgs],
            "closed": bool(d.get("closed")), "closed_by": d.get("by") or "", "closed_dept": d.get("dept") or "", "closed_at": d.get("at") or "", "close_note": d.get("note") or "",
            "photos": [media_info(f) for f in (d.get("photos") or [])]}


def _pd_user(request: Request) -> dict:
    u = _me(request)
    if not u:
        raise HTTPException(401, "LOGIN_REQUIRED")
    if u.get("dept") != "PD":
        raise HTTPException(403, "เฉพาะแผนกผลิต (PD) ใส่เลข Noti / Remark ได้")
    return u


def _close_user(request: Request) -> dict:
    """ผู้ที่ปิด / เปิดเคสอีกครั้งได้: แผนก PD และ QC"""
    u = _me(request)
    if not u:
        raise HTTPException(401, "LOGIN_REQUIRED")
    if u.get("dept") not in ("PD", "QC"):
        raise HTTPException(403, "เฉพาะแผนกผลิต (PD) หรือ QC ปิดเคสได้")
    return u


def _pd_hay(r: dict) -> str:
    """ข้อความทั้งหมดของเคสที่ใช้ค้น (ตัวพิมพ์เล็ก): เลขเคส · Noti · พื้นที่ · หัวข้อ · รายละเอียด / หมายเหตุ · สาเหตุ / การแก้ไข · ผู้ตรวจ / ผู้รับแจ้ง / Supervisor · Remark ของ PD · ข้อความตอนปิดเคส"""
    it = ITEM_MAP.get(r["area_id"], {})
    d = pdr_of(r)
    try:
        pages = json.loads(r.get("pages") or "null") or []
    except ValueError:
        pages = []
    notes = [p if isinstance(p, str) else str((p or {}).get("note", "")) for p in pages]
    parts = [r.get("case_code"), r.get("noti_no"), it.get("no"), it.get("name"), it.get("zone"), r.get("topic"), r.get("note"), *notes,
             r.get("remark"), r.get("action"), r.get("cause"), r.get("inspector"), r.get("notify_to"), r.get("supervisor"),
             r.get("pd_remark"), r.get("pd_cause"), r.get("pd_action"), d.get("note"), d.get("by")]
    return " ".join(str(x) for x in parts if x).lower()


@app.get("/api/pd/case")
def api_pd_case(request: Request, q: str = ""):
    """ค้นเคสด้วยเลขเคส (GMP-261207-001 / PCC-261207-001 · ไม่ใส่ขีด / พิมพ์เล็ก / ไม่ใส่ศูนย์นำหน้า เช่น gmp-261207-1 ก็ได้ ·
    เลขเดิมแบบตัวเลขล้วนยังค้นได้) หรือเลข Noti · ไม่เจอแบบตรงทั้งหมด → ค้นบางส่วน (เช่น "GMP-261207" = เคส GMP ทั้งวัน)
    เฉพาะผลตรวจที่พบปัญหาของโรงงานผู้ใช้ ·
    ไม่ตรงกับเลขเคส / เลข Noti → ค้นจากหัวข้อ / รายละเอียดทั้งหมดของเคส (พื้นที่ · หัวข้อ · รายละเอียด · สาเหตุ / การแก้ไข · ชื่อคน · Remark)"""
    if not _me(request):
        raise HTTPException(401, "LOGIN_REQUIRED")
    key = "".join(str(q or "").split()).upper().lstrip("#")[:60]
    if not key:
        return {"items": []}
    num = int(key) if key.isdigit() and len(key) <= 9 else -1
    m = re.match(r"^(GMP|PCC)-?(\d{6})-?(\d{1,4})$", key)
    # เลขเคสที่พิมพ์มา → รูปแบบเต็ม 3 หลักแบบไม่มีขีด (GMP-261207-1 → GMP261207001) ไว้เทียบกับ case_code ที่ตัดขีดออก
    code_key = f"{m.group(1)}{m.group(2)}{int(m.group(3)):03d}" if m else key.replace("-", "")
    noti = "UPPER(REPLACE(COALESCE(noti_no,''), ' ', ''))"
    code = "REPLACE(UPPER(COALESCE(case_code,'')), '-', '')"
    with db() as con:
        rows = [dict(r) for r in con.execute(
            f"SELECT * FROM submissions WHERE status='พบปัญหา' AND round_date>=? AND ({noti}=? OR {code}=? OR case_no=?) ORDER BY created_at DESC LIMIT 60",
            (PD_SINCE, key, code_key, num))]
        rows = [r for r in rows if _pd_ok(r["area_id"])]
        if not rows and len(key) >= 3:  # ค้นบางส่วน
            esc_ = lambda t: t.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
            like, like_code = "%" + esc_(key) + "%", "%" + esc_(key.replace("-", "")) + "%"
            rows = [dict(r) for r in con.execute(
                f"SELECT * FROM submissions WHERE status='พบปัญหา' AND round_date>=? AND ({code} LIKE ? ESCAPE '\\' OR {noti} LIKE ? ESCAPE '\\') "
                "ORDER BY created_at DESC LIMIT 200", (PD_SINCE, like_code, like))]
            rows = [r for r in rows if _pd_ok(r["area_id"])]
    if not rows:  # ไม่ใช่เลขเคส / เลข Noti → ค้นจากหัวข้อ / รายละเอียดของเคส (พิมพ์หลายคำ = ต้องมีครบทุกคำ)
        terms = [t for t in str(q or "").lower().split() if t][:8]
        if terms and sum(len(t) for t in terms) >= 2:
            with db() as con:
                cand = [dict(r) for r in con.execute("SELECT * FROM submissions WHERE status='พบปัญหา' AND round_date>=? ORDER BY created_at DESC LIMIT 3000", (PD_SINCE,))]
            hit = []
            for r in cand:
                if _pd_ok(r["area_id"]):
                    hay = _pd_hay(r)
                    if all(t in hay for t in terms):
                        hit.append(r)
            return {"items": [_pd_case(r) for r in hit[:50]], "total": len(hit), "text": True}
    return {"items": [_pd_case(r) for r in rows[:20]], "total": len(rows)}


def _pd_zone_info(aid: str):
    """(deck, plant) ของหัวข้อ: deck = pc / gmp · plant = PF1 / PF2 / ..."""
    zid = (ITEM_MAP.get(aid) or {}).get("zone_id", "")
    z = next((x for x in AREAS["zones"] if x.get("id") == zid), None)
    return (zone_deck(z) if z else "pc"), (plant_of_zone(zid) if zid else "")


@app.get("/api/pd/cases")
def api_pd_cases(request: Request, deck: str = "", plant: str = "", state: str = "open", days: int = 30, sort: str = "new", d1: str = "", d2: str = "", aids: str = ""):
    """แท็บ PD: รายการเคส (เฉพาะผลตรวจที่พบปัญหา) ของโรงงานผู้ใช้ · กรองประเภท (pc / gmp) · พื้นที่ (PF1 / PF2) · สถานะ (open / closed / all) · ย้อนหลัง N วัน"""
    if not _me(request):
        raise HTTPException(401, "LOGIN_REQUIRED")
    days = max(1, min(int(days or 30), 3650))
    since = (now().date() - timedelta(days=days - 1)).isoformat()
    until = "9999-12-31"
    ok = lambda d: len(d) == 10 and d[4] == "-" and d[7] == "-" and d.replace("-", "").isdigit()
    if ok(d1):  # เลือกช่วงวันที่เอง (d1 ถึง d2)
        since, until = d1, (d2 if ok(d2) else "9999-12-31")
        if until < since:
            since, until = until, since
    with db() as con:
        rows = [dict(r) for r in con.execute("SELECT * FROM submissions WHERE status='พบปัญหา' AND round_date>=? AND round_date<=? ORDER BY created_at DESC LIMIT 3000", (max(since, PD_SINCE), until))]
    aset = {a for a in str(aids or "").split(",") if a} if aids else None  # การ์ดพื้นที่ในแท็บ PD: เฉพาะหัวข้อของพื้นที่นั้น
    out, plants, cnt = [], set(), {"open": 0, "closed": 0}
    for r in rows:
        if not _pd_ok(r["area_id"]):
            continue
        dk, pl = _pd_zone_info(r["area_id"])
        if pl:
            plants.add(pl)
        if (deck and dk != deck) or (plant and pl != plant) or (aset is not None and r["area_id"] not in aset):
            continue
        closed = bool(pdr_of(r).get("closed"))
        cnt["closed" if closed else "open"] += 1
        if (state == "open" and closed) or (state == "closed" and not closed):
            continue
        out.append(r)
    if sort == "old":  # เรียงวันที่ เก่า → ใหม่
        out.reverse()
    items = []
    for r in out[:300]:
        c = _pd_case(r)
        c["deck"], c["plant"] = _pd_zone_info(r["area_id"])
        items.append(c)
    return {"items": items, "total": len(out), "counts": cnt, "plants": sorted(plants)}


@app.get("/api/pd/case_counts")
def api_pd_case_counts(request: Request):
    """แท็บ PD (หน้าการ์ด): จำนวนเคสของแต่ละหัวข้อ {area_id: [รอปิด, ปิดแล้ว, zone_id, deck]} ทุกช่วงเวลา · ฝั่งหน้าเว็บรวมเป็นการ์ดประเภท / พื้นที่เอง"""
    if not _me(request):
        raise HTTPException(401, "LOGIN_REQUIRED")
    with db() as con:
        rows = con.execute("SELECT area_id, pd_reply FROM submissions WHERE status='พบปัญหา' AND round_date>=?", (PD_SINCE,)).fetchall()
    by = {}
    for r in rows:
        r = dict(r)
        if not _pd_ok(r["area_id"]):
            continue
        if r["area_id"] not in by:
            by[r["area_id"]] = [0, 0, (ITEM_MAP.get(r["area_id"]) or {}).get("zone_id", ""), _pd_zone_info(r["area_id"])[0]]
        c = by[r["area_id"]]
        c[1 if pdr_of(r).get("closed") else 0] += 1
    return {"by_aid": by, "since": PD_SINCE}


@app.post("/api/pd/case/{sid}/info")
async def api_pd_case_info(sid: str, request: Request):
    """PD ใส่เลข Noti / Remark ของเคส (ไม่บังคับกรอก · ใส่ย้อนหลังได้หลังจาก QC เปิดเคสแล้ว ทั้งก่อนและหลังปิดเคส)
    ส่ง JSON {noti_no, remark} · ช่องที่ไม่ส่ง = ไม่แก้ · ส่งค่าว่าง = ล้างค่า"""
    _pd_user(request)
    d = await request.json()
    with db() as con:
        row = con.execute("SELECT * FROM submissions WHERE id=?", (sid,)).fetchone()
        if not row or row["status"] != "พบปัญหา":
            raise HTTPException(404, "ไม่พบเคสนี้")
        if not item_in_fac(row["area_id"]):
            raise HTTPException(403, "เคสนี้อยู่คนละโรงงาน")
        noti = _clean(str(d["noti_no"]))[:60] if d.get("noti_no") is not None else (row["noti_no"] or "")
        remark = _clean(str(d["remark"]))[:1000] if d.get("remark") is not None else (row["pd_remark"] or "")
        con.execute("UPDATE submissions SET noti_no=?, pd_remark=? WHERE id=?", (noti, remark, sid))
        row = con.execute("SELECT * FROM submissions WHERE id=?", (sid,)).fetchone()
    regen_if_closed(date.fromisoformat(row["round_date"]))
    return {"ok": True, "case": _pd_case(dict(row))}


@app.post("/api/pd/case/{sid}/close")
async def api_pd_case_close(sid: str, request: Request):
    """PD หรือ QC ถ่ายรูป / วิดีโอ (PD อย่างน้อย 1 ไฟล์ · QC ไม่แนบก็ได้) แล้วปิดเคส · เก็บว่าบัญชีไหน / แผนกอะไรเป็นคนถ่าย · ฟิลด์ฟอร์ม: images_0 (รูป) · videos_0 + vposters_0 (วิดีโอ + ภาพหน้าปก) · รวมไม่เกิน MAX_IMAGES ไฟล์"""
    u = _close_user(request)
    form = await request.form()
    files = [f for f in form.getlist("images_0") + form.getlist("videos_0") if getattr(f, "filename", None)]
    if not files and u.get("dept") != "QC":  # QC ปิดเคสเองได้โดยไม่ต้องแนบรูป · PD ต้องมีรูป / วิดีโออย่างน้อย 1 ไฟล์
        raise HTTPException(400, "กรุณาถ่ายรูปหรือวิดีโออย่างน้อย 1 ไฟล์ก่อนปิดเคส")
    if len(files) > MAX_IMAGES:
        raise HTTPException(400, f"แนบรูป/วิดีโอได้ไม่เกิน {MAX_IMAGES} ไฟล์")
    with db() as con:
        row = con.execute("SELECT * FROM submissions WHERE id=?", (sid,)).fetchone()
    if not row or row["status"] != "พบปัญหา":
        raise HTTPException(404, "ไม่พบเคสนี้")
    if not item_in_fac(row["area_id"]):
        raise HTTPException(403, "เคสนี้อยู่คนละโรงงาน")
    if pdr_of(dict(row)).get("closed"):
        raise HTTPException(400, "เคสนี้ปิดไปแล้ว")
    rd = date.fromisoformat(row["round_date"])
    photos = await save_media(form, 0, rd, f"{sid}_pd{uuid.uuid4().hex[:4]}") if files else []
    ts = now().isoformat(timespec="seconds")
    out = {"closed": True, "by": u["name"], "by_id": u["emp_id"], "dept": u["dept"], "at": ts, "photos": photos}
    note = _clean(str(form.get("note") or ""))[:1000]  # ข้อความตอนปิดเคส (ไม่บังคับ)
    if note:
        out["note"] = note
    # QC ปิดเคสเอง: ข้อความ "การแก้ไข (QC)" ของผลตรวจ → แสดงเป็น Remark ของเคส (ถ้ายังไม่มี Remark) · เปิดเคสอีกครั้ง = เอาออก
    remark = row["pd_remark"] or ""
    act = (row["action"] or "").strip()
    if u.get("dept") == "QC" and act and not remark.strip():
        remark, out["remark_auto"] = act, True
    with db() as con:
        con.execute("UPDATE submissions SET pd_reply=?, pd_by=?, pd_at=?, pd_remark=? WHERE id=?", (json.dumps(out, ensure_ascii=False), u["name"], ts, remark, sid))
        row = con.execute("SELECT * FROM submissions WHERE id=?", (sid,)).fetchone()
    regen_if_closed(rd)
    return {"ok": True, "case": _pd_case(dict(row))}


@app.post("/api/pd/case/{sid}/reopen")
def api_pd_case_reopen(sid: str, request: Request):
    """เปิดเคสอีกครั้ง (กดปิดผิด) · ลบรูป/วิดีโอที่ถ่ายไว้ตอนปิด · PD และ QC ทำได้"""
    _close_user(request)
    with db() as con:
        row = con.execute("SELECT * FROM submissions WHERE id=?", (sid,)).fetchone()
        if not row or row["status"] != "พบปัญหา":
            raise HTTPException(404, "ไม่พบเคสนี้")
        if not item_in_fac(row["area_id"]):
            raise HTTPException(403, "เคสนี้อยู่คนละโรงงาน")
        old = pdr_of(dict(row))
        con.execute("UPDATE submissions SET pd_reply='', pd_cause='', pd_action='', pd_by='', pd_at='' WHERE id=?", (sid,))
        if old.get("remark_auto") and (row["pd_remark"] or "") == (row["action"] or "").strip():  # Remark ที่ได้จากการแก้ไข (QC) ตอน QC ปิดเคส → เอาออก
            con.execute("UPDATE submissions SET pd_remark='' WHERE id=?", (sid,))
        row = con.execute("SELECT * FROM submissions WHERE id=?", (sid,)).fetchone()
    for fn in old.get("photos") or []:
        _remove_media(fn)
    regen_if_closed(date.fromisoformat(row["round_date"]))
    return {"ok": True, "case": _pd_case(dict(row))}
