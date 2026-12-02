@app.get("/api/heatmap")
def api_heatmap(days: int = Query(14, ge=3, le=62), start: Optional[str] = None, end: Optional[str] = None, cust: str = ""):
    """ข้อมูล Dashboard heat map: สถานะรายการ × วัน ย้อนหลัง N รอบ หรือช่วงที่เลือก (?start=&end=)
    code: 0 = ยังไม่ตรวจ, 1 = ตรวจแล้วปกติ, 2 = พบปัญหา, 3 = ไม่มีกิจกรรม (ไม่นับใน % และจำนวนครั้ง)"""
    cur = round_of(now())
    if start and end:
        a, b = parse_round(start), min(parse_round(end), cur)
        if a > b:
            a, b = b, a
        if (b - a).days > 200:  # หน้าเว็บจำกัดช่วงที่เลือกไว้ 93 วัน + ดึงช่วงก่อนหน้าไว้เทียบ
            raise HTTPException(400, "ช่วงวันที่ยาวเกินไป")
        rounds = [(a + timedelta(days=i)).isoformat() for i in range((b - a).days + 1)]
    else:
        rounds = [(cur - timedelta(days=i)).isoformat() for i in range(days - 1, -1, -1)]
    with db() as con:
        rows = con.execute(
            "SELECT round_date, area_id, SUM(status<>?) n, SUM(status=?) na, MAX(status='พบปัญหา') ng, SUM(status='พบปัญหา') ngn "
            "FROM submissions WHERE round_date BETWEEN ? AND ? GROUP BY round_date, area_id", (NO_ACT, NO_ACT, rounds[0], rounds[-1])).fetchall()
        qrows = con.execute("SELECT round_date, area_id, qty FROM submissions WHERE qty IS NOT NULL AND round_date BETWEEN ? AND ? "
                            "ORDER BY created_at", (rounds[0], rounds[-1])).fetchall()
    # code 3 = ส่งแล้วแต่ไม่มีกิจกรรมทั้งวัน · จำนวนครั้ง (n) ไม่รวมรายการที่ไม่มีกิจกรรม
    cell = {(r["round_date"], r["area_id"]): (2 if r["ng"] else 1 if r["n"] else 3, r["n"] or 0, r["ngn"] or 0) for r in rows}
    qcell = {}  # จำนวนที่นับ (ใช้ค่าล่าสุดของวันนั้น)
    for r in qrows:
        try:
            qcell[(r["round_date"], r["area_id"])] = json.loads(r["qty"])
        except ValueError:
            pass
    # เลือกลูกค้า: นับเฉพาะหัวข้อของลูกค้านั้น (รวมหัวข้อที่เป็นของทั้งสองลูกค้า)
    # any = ลูกค้าทั้งหมด (ไม่รวมหัวข้อที่ไม่มีลูกค้า) · none = เฉพาะหัวข้อที่ไม่มีลูกค้า
    has_cust = lambda it: bool(_cust_list(it.get("cust")))
    cust_ok = (lambda it: True) if cust not in CUST_FILTERS else \
        has_cust if cust == "any" else (lambda it: not has_cust(it)) if cust == "none" else \
        (lambda it: cust in _cust_list(it.get("cust")))
    zones = []
    for z in fac_zones():
        visible = not z.get("hidden")
        items, done, totals = [], [0] * len(rounds), [0] * len(rounds)
        for it in z["items"]:
            if not it.get("extra") and not cust_ok(it):
                continue
            codes, counts, ngs = [], [], []
            for di, rd in enumerate(rounds):
                c, n, ngn = cell.get((rd, it["id"]), (0, 0, 0))
                codes.append(c)
                counts.append(n)
                ngs.append(ngn)  # จำนวนครั้งที่พบปัญหาในวันนั้น
                # % ย้อนหลังคิดจากรายการที่มีอยู่จริงในวันนั้น (วันที่ไม่มีกิจกรรมไม่นับ)
                if c != 3 and not it.get("extra") and not it.get("pilot") and item_active(it, rd, bool(c)):
                    totals[di] += 1
                    done[di] += bool(c)
            if visible and not it.get("hidden"):
                row = {"id": it["id"], "no": it["no"], "name": it["name"], "extra": bool(it.get("extra")), "pilot": bool(it.get("pilot")),
                       "proc": it.get("proc", ""), "cust": it.get("cust", ""),
                       "codes": codes, "counts": counts, "ngs": ngs}
                if it.get("qty"):
                    row["qty_cfg"] = it["qty"]
                    row["qty"] = [qcell.get((rd, it["id"])) for rd in rounds]
                items.append(row)
        if not visible:  # พื้นที่ที่ลบ/แยกไปแล้ว (เช่น WH เดิม, GMP เดิม) ไม่ต้องแสดงใน Dashboard
            continue
        total = sum(1 for it in z["items"] if not it.get("extra") and not it.get("hidden") and not it.get("pilot") and cust_ok(it))
        if cust and not any(not r["extra"] for r in items):  # ไม่มีหัวข้อของลูกค้านี้ในพื้นที่นี้ (หัวข้อ ★ ยังแสดง)
            continue
        zones.append({"id": z["id"], "name": z["name"], "owner": z["owner"], "deck": zone_deck(z),
                      "total": total, "totals": totals,
                      "done": done, "items": items})
    # หัวข้อเพิ่มเติม (ปัญหาที่หน้างานแจ้งเอง): รายการที่ส่งในช่วงนี้ · หน้า Dashboard แสดงเป็นรายการ (ไม่มีช่องสีรายวัน)
    zids = {z["id"] for z in zones}
    xids = {it["id"]: z["id"] for z in fac_zones() if z["id"] in zids for it in z["items"] if it.get("extra")}
    extras = []
    if xids:
        with db() as con:
            q = ",".join("?" * len(xids))
            for r in con.execute(f"SELECT id, round_date, area_id, topic, status, inspector, created_at, note, cause, action, notify_to, supervisor, pd_reply, pd_cause, pd_action, pd_by, pd_at FROM submissions "
                                 f"WHERE area_id IN ({q}) AND status<>? AND round_date BETWEEN ? AND ? ORDER BY created_at DESC LIMIT 500",
                                 (*xids, NO_ACT, rounds[0], rounds[-1])):
                extras.append({"sid": r["id"], "round": r["round_date"], "area_id": r["area_id"], "zone_id": xids[r["area_id"]],
                               "topic": r["topic"] or "", "status": r["status"], "inspector": r["inspector"], "at": r["created_at"],
                               "note": (r["note"] or "")[:200], "cause": (r["cause"] or "")[:200], "action": (r["action"] or "")[:200],
                               "notify_to": r["notify_to"] or "", "supervisor": r["supervisor"] or "", "pdr": pdr_of(dict(r))})
    # สรุปปัญหา (พบปัญหา) ในช่วง: ตอบกลับโดย PD แล้ว / รอ / เกินกำหนด Due date
    pdstat = {"ng": 0, "replied": 0, "overdue": 0, "soon": 0}
    today_s = cur.isoformat()
    with db() as con:
        for r in con.execute("SELECT area_id, pd_reply, pd_cause, pd_action, pd_by, pd_at FROM submissions WHERE status='พบปัญหา' AND round_date BETWEEN ? AND ?", (rounds[0], rounds[-1])):
            if not item_in_fac(r["area_id"]):
                continue
            pdstat["ng"] += 1
            d = pdr_of(dict(r))
            if d:
                pdstat["replied"] += 1
                due = d.get("due") or ""
                if due and due < today_s:
                    pdstat["overdue"] += 1
                elif due and due <= (cur + timedelta(days=3)).isoformat():
                    pdstat["soon"] += 1
    return {"rounds": rounds, "current": cur.isoformat(), "zones": zones, "extras": extras, "pdstat": pdstat, "cust": cust if cust in CUST_FILTERS else ""}


def plant_of_zone(zid) -> str:
    """Plant ของพื้นที่ (PF1 / PF2 / ...) จากชื่อพื้นที่ เช่น "PF1 - จุดเตรียม" → PF1 · พื้นที่ที่มีกลุ่มย่อยใช้ชื่อกลุ่ม"""
    z = next((x for x in AREAS["zones"] if x.get("id") == zid), None)
    if not z:
        return ""
    if z.get("sub"):
        return str(z["sub"]).strip()
    n = str(z.get("name") or "").strip()
    m = re.match(r"^(.+?)\s+[-–—]\s+(.+)$", n) or re.match(r"^([A-Za-z]+\d*)\s*[-–—]\s*(.+)$", n)
    return m.group(1).strip() if m else n


_SHIFT_C: dict = {}


def shift_of(ts: str) -> str:
    """กะของเวลาที่บันทึก: DS / NS ตามเวลากะที่ตั้งในหน้า Retort (ค่าเริ่มต้น DS 07:00–17:30)"""
    try:
        mt = RETORT_CFG_PATH.stat().st_mtime
    except OSError:
        mt = 0
    if _SHIFT_C.get("mt") != mt:
        try:
            ui = (json.loads(RETORT_CFG_PATH.read_text(encoding="utf-8")) or {}).get("ui") or {}
        except (OSError, ValueError):
            ui = {}
        _SHIFT_C.update(mt=mt, ui=ui)
    ui = _SHIFT_C["ui"]
    def mins(v, d):
        try:
            h, m = str(v or d).split(":")[:2]
            return int(h) * 60 + int(m)
        except ValueError:
            return mins(d, d) if v else 0
    a, b = mins(ui.get("dsStart"), "07:00"), mins(ui.get("dsEnd"), "17:30")
    try:
        t = datetime.fromisoformat(ts)
    except (TypeError, ValueError):
        return ""
    x = t.hour * 60 + t.minute
    return "DS" if a <= x <= b else "NS"


def _present_rows(start, end, deck="", q="", all=0):
    L = api_problems(start, end, all)["items"]
    if deck in ("pc", "gmp", "retort"):
        L = [x for x in L if x.get("deck") == deck]
    q = " ".join(str(q or "").lower().split())
    if q:
        def hay(x):
            d = x.get("pdr") or {}
            return " ".join(str(v) for v in [x["name"], x["zone"], x["topic"], x["note"], x["cause"], x["action"], x["inspector"], x.get("notify_to"), x.get("supervisor"),
                                              d.get("noti_no"), d.get("containment"), d.get("rca"), d.get("corrective"), d.get("preventive")]).lower()
        L = [x for x in L if q in hay(x)]
    return sorted(L, key=lambda x: (x["round"], x["at"]))


@app.post("/api/present/export.xlsx")
async def api_present_xlsx_post(request: Request):
    """ส่งออกตามที่เห็นบนจอ (หลังกรอง/เรียงตามหัวคอลัมน์): ส่ง sids เรียงตามลำดับ"""
    d = await request.json()
    sids = [str(x) for x in (d.get("sids") or [])][:3000]
    return api_present_xlsx(request, d.get("start"), d.get("end"), "", "", sids)


def _xl_img(path: Path, maxw: int = 900):
    """รูปสำหรับใส่ใน Excel: ย่อให้กว้างไม่เกิน maxw (ไฟล์ไม่ใหญ่เกิน) · คืน (bytes, กว้าง, สูง)"""
    try:
        with Image.open(path) as im:
            im = ImageOps.exif_transpose(im).convert("RGB")
            im.thumbnail((maxw, maxw * 2))
            b = io.BytesIO()
            im.save(b, "JPEG", quality=82, optimize=True)
            return b, im.width, im.height
    except Exception:  # noqa
        return None


@app.get("/api/present/export.xlsx")
def api_present_xlsx(request: Request, start: Optional[str] = None, end: Optional[str] = None, deck: str = "", q: str = "", sids: Optional[list] = None):
    """ส่งออก Excel: ปัญหาแต่ละ case พร้อมข้อมูลตอบกลับของ PD และรูปแรก (รูปย่อ) · ใช้ในหน้า Checklist → Present ปัญหา"""
    import xlsxwriter
    L = _present_rows(start, end, deck, q, 1 if sids is not None else 0)
    if sids is not None:
        by = {x["sid"]: x for x in L}
        L = [by[i] for i in sids if i in by]
    bio = io.BytesIO()
    wb = xlsxwriter.Workbook(bio, {"in_memory": True})
    ws = wb.add_worksheet("Present ปัญหา")
    H = wb.add_format({"bold": True, "bg_color": "#1D4ED8", "font_color": "#FFFFFF", "border": 1, "text_wrap": True, "valign": "vcenter", "align": "center"})
    C = wb.add_format({"text_wrap": True, "valign": "top", "border": 1})
    O = wb.add_format({"text_wrap": True, "valign": "top", "border": 1, "bg_color": "#FFF7ED"})
    xlabs = [f["label"] for f in pdr_fields()]
    for x in L:
        for e in (x.get("pdr") or {}).get("extra") or []:
            if e.get("k") and e["k"] not in xlabs:
                xlabs.append(e["k"])
    cols = [("วันที่", 11), ("เวลา", 7), ("กะ", 5), ("Plant", 8), ("พื้นที่", 16), ("ประเภท", 10), ("กระบวนการ", 12), ("เลขที่", 6), ("หัวข้อ Checklist", 30),
            ("เรื่อง (หัวข้อเพิ่มเติม)", 22), ("ลูกค้า", 12), ("ผลการตรวจ", 10), ("รายละเอียดที่พบ", 40), ("สาเหตุ (QC)", 26), ("การแก้ไข (QC)", 26), ("หมายเหตุ", 20),
            ("จำนวน", 8), ("ผู้ตรวจ", 14), ("ผู้รับแจ้ง", 14), ("PD Supervisor", 14), ("จำนวนรูป", 8), ("รูป", 22), ("สถานะตอบกลับ PD", 14),
            ("Containment Action", 30), ("Root Cause Analysis", 30), ("Corrective Action", 30), ("Preventive Action", 30), ("Noti No", 12), ("Due date", 11)] \
        + [(l, 22) for l in xlabs] + [("PD ผู้ตอบ", 14), ("ตอบเมื่อ", 16)]
    PC, PI = 20, 21  # คอลัมน์ จำนวนรูป / รูป: ต่อจากส่วนของ QC (ก่อนส่วนของ PD)
    for i, (t, w) in enumerate(cols):
        ws.write(0, i, t, H)
        ws.set_column(i, i, w)
    ws.set_row(0, 30)
    ws.freeze_panes(1, 0)
    ws.autofilter(0, 0, max(1, len(L)), len(cols) - 1)
    pd0, pd1 = 23, 28 + len(xlabs) + 2
    links = []  # (แถว, คอลัมน์จำนวนรูป, case) → ลิงก์ไปชีตรูปภาพ
    for r, x in enumerate(L, start=1):
        d = x.get("pdr") or {}
        exd = {e.get("k"): e.get("v", "") for e in d.get("extra") or []}
        st = "-" if x.get("status") != "พบปัญหา" else "ยังไม่ตอบกลับ" if not d else ("เกินกำหนด" if d.get("due") and d["due"] < round_of(now()).isoformat() else "ตอบแล้ว")
        nimg = len([m for m in x["media"] if m["kind"] == "image"])
        vals = [x["round"], (x["at"] or "")[11:16], x.get("shift", ""), x.get("plant", ""), x["zone"], "GMP" if x["deck"] == "gmp" else "Process Control", x.get("proc", ""),
                x["no"], x["name"], x["topic"], x.get("cust", ""), x.get("status", ""), x["note"], x["cause"], x["action"], x.get("remark", ""),
                "" if x.get("qty") is None else f'{x["qty"]} {x.get("qty_unit", "")}'.strip(), x["inspector"], x.get("notify_to", ""), x.get("supervisor", ""),
                nimg, "", st,
                d.get("containment", ""), d.get("rca", ""), d.get("corrective", ""), d.get("preventive", ""), d.get("noti_no", ""), d.get("due", "")] \
            + [exd.get(l, "") for l in xlabs] + [d.get("by", ""), (d.get("at") or "").replace("T", " ")[:16]]
        for c, v in enumerate(vals):
            ws.write(r, c, v, O if pd0 <= c < pd1 else C)
        ws.set_row(r, 95)
        if nimg:
            links.append((r, PC, x))
        img = next((m for m in x["media"] if m["kind"] == "image"), None)
        if img:
            tp = thumb_path(img["file"])
            if (not tp.exists()) and not make_thumb(img["file"]):
                tp = None
            if tp and tp.exists():
                try:
                    ws.insert_image(r, PI, str(tp), {"x_scale": 0.62, "y_scale": 0.62, "object_position": 1, "x_offset": 3, "y_offset": 3})
                except Exception:  # noqa
                    pass
    # ---- ชีต "รูปภาพ": ทุกรูปของแต่ละ case ขนาดใหญ่ 3 รูปต่อแถว · กดรูป = เปิดรูปเต็มในเบราว์เซอร์ · ตารางหลักมีลิงก์ "ดูรูป ›" มาที่นี่
    if links:
        base = str(request.base_url).rstrip("/")
        wp = wb.add_worksheet("รูปภาพ")
        HH = wb.add_format({"bold": True, "font_size": 13, "font_color": "#FFFFFF", "bg_color": "#1D4ED8", "valign": "vcenter", "text_wrap": True})
        BK = wb.add_format({"font_color": "#1D4ED8", "underline": 1, "bg_color": "#DBEAFE", "valign": "vcenter"})
        LK = wb.add_format({"font_color": "#C2410C", "underline": 1, "border": 1, "text_wrap": True, "valign": "top", "bold": True})
        CAP = wb.add_format({"font_color": "#64748B", "font_size": 9, "valign": "top"})
        for c in range(3):
            wp.set_column(c, c, 54)
        DW = 370  # ความกว้างรูปที่แสดง (px) ≈ ความกว้างคอลัมน์
        pr = 0
        for (row, col, x) in links:
            ims = [m for m in x["media"] if m["kind"] == "image"]
            title = f'{x["round"]} {(x["at"] or "")[11:16]} · {x.get("plant", "")} {x["zone"]} · {x["no"]} {x["name"]}' + (f' · {x["topic"]}' if x["topic"] else "") + f'  ({len(ims)} รูป)'
            wp.merge_range(pr, 0, pr, 1, title, HH)
            wp.write_url(pr, 2, f"internal:'Present ปัญหา'!A{row + 1}", BK, string="‹ กลับไปแถวในตาราง")
            wp.set_row(pr, 30)
            ws.write_url(row, col, f"internal:'รูปภาพ'!A{pr + 1}", LK, string=f"{len(ims)} รูป · ดูรูปทั้งหมด ›")
            pr += 1
            for k in range(0, len(ims), 3):
                hmax = 0
                for j, m in enumerate(ims[k:k + 3]):
                    got = _xl_img(UPLOAD_DIR / m["file"])
                    if not got:
                        continue
                    b, w, h = got
                    sc = DW / w
                    hmax = max(hmax, h * sc)
                    wp.insert_image(pr, j, m["file"], {"image_data": b, "x_scale": sc, "y_scale": sc, "x_offset": 4, "y_offset": 4,
                                                      "url": f'{base}/uploads/{m["file"]}', "tip": "กดเพื่อเปิดรูปเต็ม", "object_position": 1})
                wp.set_row(pr, hmax * 0.75 + 8 if hmax else 20)
                for j in range(len(ims[k:k + 3])):
                    wp.write(pr + 1, j, f"รูปที่ {k + j + 1} · กดที่รูปเพื่อเปิดขนาดเต็ม", CAP)
                pr += 2
            pr += 1
    wb.close()
    fn = f"present_{(start or '')}_{(end or '')}.xlsx".replace(" ", "")
    return Response(bio.getvalue(), media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                    headers={"Content-Disposition": f'attachment; filename="{fn}"'})


def _edits_of(r) -> list:
    """ประวัติการแก้ไขผลตรวจ (ล่าสุดอยู่หน้า) · ใช้แสดงว่า QC แก้ไขอะไร เมื่อไร โดยใคร"""
    try:
        L = json.loads(r.get("edit_log") or "[]")
        return list(reversed(L))[:10] if isinstance(L, list) else []
    except ValueError:
        return []


@app.get("/api/problems")
def api_problems(start: Optional[str] = None, end: Optional[str] = None, all: int = 0):
    """หน้ารวมปัญหา: ผลตรวจที่ "พบปัญหา" ในช่วงวันที่ (รอบ) ที่เลือก · เฉพาะ Checklist ของโรงงานผู้ใช้"""
    cur = round_of(now())
    try:
        b = date.fromisoformat(end) if end else cur
        a = date.fromisoformat(start) if start else b
    except ValueError:
        raise HTTPException(400, "วันที่ไม่ถูกต้อง")
    if a > b:
        a, b = b, a
    if (b - a).days > 400:
        a = b - timedelta(days=400)
    zdeck = {z["id"]: zone_deck(z) for z in AREAS["zones"]}
    out = []
    with db() as con:
        rows = [dict(r) for r in con.execute(
            ("SELECT * FROM submissions WHERE round_date BETWEEN ? AND ? ORDER BY (status='พบปัญหา') DESC, created_at DESC LIMIT 5000" if all else
             "SELECT * FROM submissions WHERE status='พบปัญหา' AND round_date BETWEEN ? AND ? ORDER BY created_at DESC LIMIT 3000"),
            (a.isoformat(), b.isoformat()))]
        for r in rows:
            if not item_in_fac(r["area_id"]):
                continue
            it = ITEM_MAP.get(r["area_id"], {})
            try:
                pages = json.loads(r.get("pages") or "null") or []
            except ValueError:
                pages = []
            notes = [p if isinstance(p, str) else str((p or {}).get("note", "")) for p in pages]
            irows = con.execute("SELECT filename, page FROM images WHERE submission_id=? ORDER BY page, seq LIMIT 40", (r["id"],)).fetchall()
            imgs = [x["filename"] for x in irows]
            npg = max(len(notes), 1 + max([x["page"] or 0 for x in irows], default=-1))
            pgs = [{"note": (notes[i] if i < len(notes) else "") or "", "media": [media_info(x["filename"]) for x in irows if (x["page"] or 0) == i]} for i in range(npg)]
            try:
                q = json.loads(r.get("qty") or "null")
            except ValueError:
                q = None
            out.append({"sid": r["id"], "extra": bool(it.get("extra")), "plant": plant_of_zone(it.get("zone_id")), "shift": shift_of(r["created_at"]), "status": r["status"],
                        "late": bool(r.get("late")), "edited_at": r.get("edited_at") or "", "edits": _edits_of(r), "pages": pgs,
                        "qty": (q or {}).get("total") if isinstance(q, dict) else None, "qty_unit": ((it.get("qty") or {}).get("unit") or "") if it.get("qty") else "", "round": r["round_date"], "at": r["created_at"], "area_id": r["area_id"],
                        "no": it.get("no", ""), "name": it.get("name", r["area_id"]), "zone": it.get("zone", ""),
                        "deck": zdeck.get(it.get("zone_id"), "pc"), "proc": it.get("proc", ""), "cust": _cust_norm(it.get("cust")), "inspector": r["inspector"],
                        "topic": r.get("topic") or "", "note": "\n".join(n for n in notes if n.strip()) or (r.get("note") or ""),
                        "cause": r.get("cause") or "", "action": r.get("action") or "", "remark": r.get("remark") or "",
                        "resp": r.get("resp") or "", "pd_cause": r.get("pd_cause") or "", "pd_action": r.get("pd_action") or "", "pd_by": r.get("pd_by") or "", "pd_at": r.get("pd_at") or "",
                        "pdr": pdr_of(r), "notify_to": r.get("notify_to") or "", "supervisor": r.get("supervisor") or "",
                        "media": [media_info(f) for f in imgs]})
        # ผลตรวจ "ปกติ" ในช่วงเดียวกัน: รวมเป็นจำนวนครั้งต่อหัวข้อ (+ ครั้งล่าสุด ไว้เปิดดูผลตรวจ)
        oks = {}
        for r in con.execute(
                "SELECT id, area_id, round_date, created_at, inspector FROM submissions WHERE status='ปกติ' AND round_date BETWEEN ? AND ? "
                "ORDER BY created_at DESC", (a.isoformat(), b.isoformat())):
            aid = r["area_id"]
            if aid in oks:
                oks[aid]["n"] += 1
                continue
            if not item_in_fac(aid):
                continue
            it = ITEM_MAP.get(aid, {})
            oks[aid] = {"area_id": aid, "no": it.get("no", ""), "name": it.get("name", aid), "zone": it.get("zone", ""),
                        "deck": zdeck.get(it.get("zone_id"), "pc"), "proc": it.get("proc", ""), "cust": _cust_norm(it.get("cust")), "n": 1,
                        "last": r["created_at"], "round": r["round_date"], "sid": r["id"], "inspector": r["inspector"]}
    return {"start": a.isoformat(), "end": b.isoformat(), "items": out, "ok": list(oks.values()), "rt_procs": RT_PC_PROC}


