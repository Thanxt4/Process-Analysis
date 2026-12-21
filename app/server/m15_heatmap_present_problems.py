@app.get("/api/heatmap")
def api_heatmap(days: int = Query(14, ge=3, le=62), start: Optional[str] = None, end: Optional[str] = None, cust: str = ""):
    """ข้อมูล Dashboard heat map: สถานะรายการ × วัน ย้อนหลัง N รอบ หรือช่วงที่เลือก (?start=&end=)
    code: 0 = ยังไม่ตรวจ, 1 = ตรวจแล้วปกติ, 2 = พบปัญหา, 3 = ไม่มีกิจกรรม (ไม่นับใน % และจำนวนครั้ง),
    4 = รอแก้ไข (ตรวจแล้ว ปัญหาเดิมยังรอแก้ไข · นับว่าตรวจแล้ว ไม่นับเป็นครั้งที่พบปัญหา)"""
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
            "SELECT round_date, area_id, SUM(status<>?) n, SUM(status=?) na, MAX(status='พบปัญหา') ng, SUM(status='พบปัญหา') ngn, MAX(status=?) pend "
            "FROM submissions WHERE round_date BETWEEN ? AND ? GROUP BY round_date, area_id", (NO_ACT, NO_ACT, PENDING, rounds[0], rounds[-1])).fetchall()
        qrows = con.execute("SELECT round_date, area_id, qty FROM submissions WHERE qty IS NOT NULL AND round_date BETWEEN ? AND ? "
                            "ORDER BY created_at", (rounds[0], rounds[-1])).fetchall()
    # code 4 = รอแก้ไข (ไม่มีครั้งไหนพบปัญหาใหม่) · code 3 = ส่งแล้วแต่ไม่มีกิจกรรมทั้งวัน · จำนวนครั้ง (n) ไม่รวมรายการที่ไม่มีกิจกรรม
    cell = {(r["round_date"], r["area_id"]): (2 if r["ng"] else 4 if r["pend"] else 1 if r["n"] else 3, r["n"] or 0, r["ngn"] or 0) for r in rows}
    qcell = {}  # จำนวนที่นับ (ใช้ค่าล่าสุดของวันนั้น)
    for r in qrows:
        try:
            qcell[(r["round_date"], r["area_id"])] = json.loads(r["qty"])
        except ValueError:
            pass
    # เลือกลูกค้า: นับเฉพาะหัวข้อของลูกค้านั้น (รวมหัวข้อที่เป็นของทั้งสองลูกค้า)
    # any = ลูกค้าทั้งหมด (ไม่รวมหัวข้อที่ไม่มีลูกค้า) · none = เฉพาะหัวข้อที่ไม่มีลูกค้า
    # only:ชื่อลูกค้า = เฉพาะหัวข้อของลูกค้านั้นอย่างเดียว (ไม่รวมหัวข้อที่ใช้หลายลูกค้า)
    only = cust[5:] if cust.startswith("only:") and cust[5:] in CUSTOMERS else ""
    if cust.startswith("only:") and not only:
        cust = ""
    cmap = clink_cust()  # ลูกค้าของหัวข้อ = ป้ายของหัวข้อเอง + สำเนาใน Check List ลูกค้าที่ลิงก์อยู่
    cl = lambda it: _cust_list(eff_cust(it, cmap))
    has_cust = lambda it: bool(cl(it))
    cust_ok = (lambda it: cl(it) == [only]) if only else \
        (lambda it: True) if cust not in CUST_FILTERS else \
        has_cust if cust == "any" else (lambda it: not has_cust(it)) if cust == "none" else \
        (lambda it: cust in cl(it))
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
            for r in con.execute(f"SELECT id, round_date, area_id, topic, status, inspector, created_at, note, cause, action, notify_to, supervisor, noti_no, case_no, case_code, pd_reply, pd_cause, pd_action, pd_by, pd_at FROM submissions "
                                 f"WHERE area_id IN ({q}) AND status<>? AND round_date BETWEEN ? AND ? ORDER BY created_at DESC LIMIT 500",
                                 (*xids, NO_ACT, rounds[0], rounds[-1])):
                extras.append({"sid": r["id"], "round": r["round_date"], "area_id": r["area_id"], "zone_id": xids[r["area_id"]],
                               "topic": r["topic"] or "", "status": r["status"], "inspector": r["inspector"], "at": r["created_at"],
                               "note": (r["note"] or "")[:200], "cause": (r["cause"] or "")[:200], "action": (r["action"] or "")[:200],
                               "notify_to": r["notify_to"] or "", "supervisor": r["supervisor"] or "", "noti_no": r["noti_no"] or "", "case_no": r["case_no"], "case_code": r["case_code"] or "", "pdr": pdr_of(dict(r))})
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
    return {"rounds": rounds, "current": cur.isoformat(), "zones": zones, "extras": extras, "pdstat": pdstat, "cust": cust if cust in CUST_FILTERS or only else ""}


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
                                              x.get("noti_no"), x.get("case_no"), x.get("case_code"), x.get("pd_remark")]).lower()
        L = [x for x in L if q in hay(x)]
    return sorted(L, key=lambda x: (x["round"], x["at"]))


@app.post("/api/present/export.xlsx")
async def api_present_xlsx_post(request: Request):
    """ส่งออกตามที่เห็นบนจอ (หลังกรอง/เรียงตามหัวคอลัมน์): ส่ง sids เรียงตามลำดับ"""
    d = await request.json()
    sids = [str(x) for x in (d.get("sids") or [])][:3000]
    # ทำในเธรดแยก: ย่อรูปทุกรูปใส่ Excel ใช้เวลานาน · ถ้าทำในลูปหลัก ทุกหน้า/ทุกเครื่องจะค้างรอจนเสร็จ
    return await run_in_threadpool(api_present_xlsx, request, d.get("start"), d.get("end"), "", "", sids)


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
    """ส่งออก Excel: ปัญหาแต่ละ case + ข้อมูลตอบกลับของ PD · รูปทุกรูปขนาดใหญ่ในแถวเดียวกับข้อมูล (1 รูปต่อ 1 ช่อง) · ใช้ในหน้า Present ปัญหา"""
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
    # ---- คอลัมน์: ส่วน QC → จำนวนรูป + รูป 1…N (ภาพใหญ่ 1 รูปต่อ 1 ช่อง · แถวเดียวกับข้อมูล) → ส่วน PD
    imgs_of = {x["sid"]: [m for m in x["media"] if m["kind"] == "image"] for x in L}
    vids_of = {x["sid"]: len([m for m in x["media"] if m["kind"] == "video"]) for x in L}
    NIMG = min(30, max([len(v) for v in imgs_of.values()] or [0]))
    pdimgs_of = {x["sid"]: [m for m in (x.get("pd_media") or []) if m["kind"] == "image"] for x in L}  # รูปที่ PD ถ่ายตอนปิดเคส
    pdvids_of = {x["sid"]: len([m for m in (x.get("pd_media") or []) if m["kind"] == "video"]) for x in L}
    NPD = min(10, max([len(v) for v in pdimgs_of.values()] or [0]))
    DW, DH = 360, 270  # กรอบรูป (px) ต่อ 1 ช่อง
    qc_cols = [("วันที่ (รอบ)", 11), ("เวลาที่ส่งผล", 8), ("กะ", 5), ("Plant", 8), ("พื้นที่", 16), ("ประเภท", 10), ("กระบวนการ", 12), ("เลขที่", 6),
               ("หัวข้อ Checklist", 30), ("เรื่อง (หัวข้อเพิ่มเติม)", 22), ("ลูกค้า", 12), ("ผลการตรวจ", 10), ("รายละเอียดที่พบ", 40), ("สาเหตุ (QC)", 26),
               ("การแก้ไข (QC)", 26), ("หมายเหตุ", 20), ("จำนวน", 8), ("ผู้ตรวจ", 14), ("ผู้รับแจ้ง", 14), ("PD Supervisor", 14), ("Noti No", 14), ("Due date", 11), ("QC แก้ไขล่าสุด", 22)]
    ph_cols = [("รูป/วิดีโอที่พบปัญหา", 12)] + [(f"รูป {k + 1}", DW / 7) for k in range(NIMG)]
    pd_cols = [("เลขเคส", 15), ("ปิดเคสเมื่อ", 16), ("Remark (PD)", 26), ("รูป/วิดีโอแก้ไขปัญหา (PD)", 12), ("Account ผู้ถ่ายรูปปิดเคส", 22)] + [(f"รูปแก้ไข {k + 1}", DW / 7) for k in range(NPD)]
    cols = qc_cols + ph_cols + pd_cols
    PC = len(qc_cols)                      # คอลัมน์ จำนวนรูป
    pd0 = PC + len(ph_cols)                # เริ่มส่วนของ PD
    P = wb.add_format({"text_wrap": True, "valign": "top", "border": 1, "bg_color": "#FDF2F8"})   # ช่องรูป (สีชมพู = ส่วนของ QC)
    for i, (t, w) in enumerate(cols):
        ws.write(0, i, t, H)
        ws.set_column(i, i, w)
    ws.set_row(0, 30)
    ws.freeze_panes(1, 0)
    ws.autofilter(0, 0, max(1, len(L)), len(cols) - 1)
    base = str(request.base_url).rstrip("/")

    def edited_txt(x):
        e = (x.get("edits") or [None])[0]
        if not x.get("edited_at"):
            return ""
        t = x["edited_at"].replace("T", " ")[:16]
        if not e:
            return t
        return f'{t}{" · " + e["by"] if e.get("by") else ""}\nแก้: ' + ", ".join(c["f"] for c in e.get("ch", []))

    for r, x in enumerate(L, start=1):
        d = x.get("pdr") or {}
        ims = imgs_of[x["sid"]]
        pims = pdimgs_of[x["sid"]]
        npv = pdvids_of[x["sid"]]
        nv = vids_of[x["sid"]]
        qc_vals = [x["round"], (x["at"] or "")[11:16], x.get("shift", ""), x.get("plant", ""), x["zone"], "GMP" if x["deck"] == "gmp" else "Process Control",
                   x.get("proc", ""), x["no"], x["name"], x["topic"], x.get("cust", ""), x.get("status", ""), x["note"], x["cause"], x["action"], x.get("remark", ""),
                   "" if x.get("qty") is None else f'{x["qty"]} {x.get("qty_unit", "")}'.strip(), x["inspector"], x.get("notify_to", ""), x.get("supervisor", ""),
                   x.get("noti_no", ""), x.get("due_date", ""), edited_txt(x)]
        pd_vals = [x.get("case_code") or x.get("case_no") or "", (d.get("at") or "").replace("T", " ")[:16] if d.get("closed") else "", x.get("pd_remark", ""),
                   ((f"{len(pims)} รูป" if pims else "-") + (f"\n+ วิดีโอ {npv}" if npv else "")) if d.get("closed") else "-",
                   (f'{d.get("by")}' + (f' ({d["dept"]})' if d.get("dept") else "") if d.get("by") else "") if d.get("closed") else ""]
        for c, v in enumerate(qc_vals):
            ws.write(r, c, v, C)
        ws.write(r, PC, (f"{len(ims)} รูป" if ims else "-") + (f"\n+ วิดีโอ {nv}" if nv else ""), P)
        for k in range(NIMG):
            ws.write(r, PC + 1 + k, "", P)
        for c, v in enumerate(pd_vals):
            ws.write(r, pd0 + c, v, O if 1 <= c else C)
        for k in range(NPD):
            ws.write(r, pd0 + len(pd_vals) + k, "", O)
        # รูปขนาดใหญ่ 1 รูปต่อ 1 ช่อง ในแถวเดียวกับข้อมูล · กดรูป = เปิดรูปเต็มในเบราว์เซอร์
        placed = 0
        for k, m in enumerate(ims[:NIMG]):
            got = _xl_img(UPLOAD_DIR / m["file"], maxw=720)
            if not got:
                continue
            b, w, h = got
            sc = min(DW / w, DH / h)
            ws.insert_image(r, PC + 1 + k, m["file"], {"image_data": b, "x_scale": sc, "y_scale": sc,
                                                       "x_offset": 4 + (DW - w * sc) / 2, "y_offset": 4 + (DH - h * sc) / 2,
                                                       "url": f'{base}/uploads/{m["file"]}', "tip": "กดเพื่อเปิดรูปเต็ม", "object_position": 1})
            placed += 1
        for k, m in enumerate(pims[:NPD]):  # รูปแก้ไขปัญหาจาก PD (ช่องต่อจากข้อมูล PD)
            got = _xl_img(UPLOAD_DIR / m["file"], maxw=720)
            if not got:
                continue
            b, w, h = got
            sc = min(DW / w, DH / h)
            ws.insert_image(r, pd0 + len(pd_vals) + k, "pd_" + m["file"], {"image_data": b, "x_scale": sc, "y_scale": sc,
                                                                            "x_offset": 4 + (DW - w * sc) / 2, "y_offset": 4 + (DH - h * sc) / 2,
                                                                            "url": f'{base}/uploads/{m["file"]}', "tip": "กดเพื่อเปิดรูปเต็ม", "object_position": 1})
            placed += 1
        ws.set_row(r, (DH + 10) * 0.75 if placed else 95)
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
    cmap = clink_cust()  # ลูกค้า = ป้ายของหัวข้อ + สำเนาใน Check List ลูกค้าที่ลิงก์อยู่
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
                        "qty": (q or {}).get("total") if isinstance(q, dict) else None, "qty_unit": ((it.get("qty") or {}).get("unit") or "") if it.get("qty") else "",
                        "qty_label": ((it.get("qty") or {}).get("label") or "") if it.get("qty") else "", "qty_rooms": ((q or {}).get("rooms") or {}) if isinstance(q, dict) else {}, "round": r["round_date"], "at": r["created_at"], "area_id": r["area_id"],
                        "no": it.get("no", ""), "name": it.get("name", r["area_id"]), "zone": it.get("zone", ""),
                        "deck": zdeck.get(it.get("zone_id"), "pc"), "proc": it.get("proc", ""), "cust": eff_cust(it, cmap), "inspector": r["inspector"],
                        "topic": r.get("topic") or "", "note": "\n".join(n for n in notes if n.strip()) or (r.get("note") or ""),
                        "cause": r.get("cause") or "", "action": r.get("action") or "", "remark": r.get("remark") or "",
                        "resp": r.get("resp") or "", "pd_cause": r.get("pd_cause") or "", "pd_action": r.get("pd_action") or "", "pd_by": r.get("pd_by") or "", "pd_at": r.get("pd_at") or "",
                        "pdr": pdr_of(r), "pd_remark": r.get("pd_remark") or "", "pd_media": [media_info(f) for f in (pdr_of(r).get("photos") or [])],
                        "notify_to": r.get("notify_to") or "", "supervisor": r.get("supervisor") or "", "due_date": r.get("due_date") or "",
                        "noti_no": r.get("noti_no") or (pdr_of(r).get("noti_no") or ""), "case_no": r.get("case_no"), "case_code": r.get("case_code") or "",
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
                        "deck": zdeck.get(it.get("zone_id"), "pc"), "proc": it.get("proc", ""), "cust": eff_cust(it, cmap), "n": 1,
                        "last": r["created_at"], "round": r["round_date"], "sid": r["id"], "inspector": r["inspector"]}
    return {"start": a.isoformat(), "end": b.isoformat(), "items": out, "ok": list(oks.values()), "rt_procs": RT_PC_PROC}


@app.get("/api/problems")
def api_problems_route(start: Optional[str] = None, end: Optional[str] = None, all: int = 0):
    """ข้อมูลก้อนใหญ่ (หลาย MB ต่อช่วงวันที่ยาว): ส่งตรงด้วย JSONResponse ข้าม jsonable_encoder ของ FastAPI (เร็วขึ้นราว 30%)
    api_problems() ยังคืน dict เหมือนเดิม เพราะ Excel / หน้า Retort เรียกใช้ภายใน"""
    return JSONResponse(api_problems(start, end, all))


