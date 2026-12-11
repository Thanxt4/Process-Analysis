# ---------------------------------------------------------------- ฟอร์ม 4.HP (Retort): ทะเบียนสินค้า / HP / SID ของ TP และ RD
# เห็นแถบและกรอกได้เฉพาะบัญชีแผนก RD และ TP · บัญชี RD/TP ที่ไม่ได้ใส่รหัสหน้า Retort เข้าได้เลย (เห็นเฉพาะแถบนี้)
# เพิ่ม/แก้ไข/ลบ/นำเข้า Excel/ส่งออก Excel ได้ทุกบัญชี RD/TP
HP_DEPTS = ("RD", "TP")
_HP_ID_RE = re.compile(r"^hp[a-f0-9]{10}$")
# (ช่อง, หัวคอลัมน์ในชีต 4.HP, ชนิด, ความยาวสูงสุด) — เรียงตามคอลัมน์ B…AC ของชีต
HP_COLS = [
    ("plant", "Plant", "text", 20), ("tpDate", "DATE TP REQUEST RECEIVED (วัน/เดือน/ปี)", "date", 20), ("comDate", "Com. Date (วัน/เดือน/ปี)", "date", 20),
    ("status", "Project status", "text", 40), ("tpPic", "TP PIC", "text", 60), ("customer", "CUSTOMER / DESTINATION", "text", 160),
    ("needSid", "NEED SID NUMBER (Y/N)", "yn", 4), ("project", "PROJECT #", "text", 80), ("rdPic", "RD PIC", "text", 60), ("item", "ITEM#", "text", 20),
    ("product", "PRODUCT NAME (TP REQUEST)", "text", 200), ("label", "LABEL NAME", "text", 200), ("formula", "Formula Code", "text", 40),
    ("code16", "CODE 16 DIGIT", "text", 40), ("code18", "CODE 18 DIGIT (Need for USA Only)", "text", 40), ("pack", "PACK.", "text", 60),
    ("size", "size", "text", 60), ("refQrhp", "REF.QRHP#", "text", 40), ("report", "REPORT", "yn", 4), ("sterTable", "ตารางฆ่าเชื้อ", "yn", 4),
    ("update", "Update", "date", 20), ("fdaSize", "FDA SIZE (LxWxTH)", "text", 80), ("sidName", "SID NAME", "text", 120),
    ("sidNumber", "SID NUMBER", "text", 80), ("sidDate", "SID Filed Date", "date", 20), ("mdc", "MDC", "yn", 4), ("jumble", "Jumble load", "yn", 4),
    ("sidTable", "ตาราง SID", "text", 40)]
HP_KEYS = [c[0] for c in HP_COLS]


def _hp_user(request: Request) -> dict:
    u = _me(request) if request.cookies.get(USER_COOKIE) else None
    if not u:
        raise HTTPException(401, "LOGIN_REQUIRED")
    if u.get("dept") not in HP_DEPTS:
        raise HTTPException(403, "ฟอร์ม HP: เฉพาะบัญชีแผนก RD และ TP")
    return u


def _hp_val(v, kind: str, n: int) -> str:
    s = " ".join(str(v if v is not None else "").replace("\r", "").split())[:n]
    if kind == "yn":
        t = s.upper()
        return "Y" if t in ("Y", "YES", "✓") else "N" if t in ("N", "NO") else s
    if kind == "date":
        d = _xl_date(v) if not isinstance(v, str) or not re.match(r"^\d{4}-\d{2}-\d{2}$", s) else s
        return d or s  # อ่านเป็นวันที่ไม่ได้ (เช่น N/A, -) เก็บตามที่พิมพ์
    return s


def _hp_clean(x: dict) -> dict:
    out = {k: _hp_val(x.get(k), kind, n) for k, _h, kind, n in HP_COLS}
    try:
        out["no"] = max(0, min(999999, int(float(x.get("no") or 0))))
    except (TypeError, ValueError):
        out["no"] = 0
    return out


def _hp_rows(con) -> list:
    out = []
    for r in con.execute("SELECT data, updated_at FROM retort_hp").fetchall():
        x = json.loads(r["data"])
        x["updatedAt"] = r["updated_at"]
        out.append(x)
    return sorted(out, key=lambda x: (x.get("no") or 0, x.get("createdAt") or 0))


@app.get("/api/retort/hp")
def api_rt_hp(request: Request):
    _hp_user(request)
    with db() as con:
        return {"items": _hp_rows(con), "cols": [{"k": k, "h": h, "t": t} for k, h, t, _n in HP_COLS]}


@app.post("/api/retort/hp")
async def api_rt_hp_save(request: Request):
    u = _hp_user(request)
    d = await request.json()
    x = d.get("item") if isinstance(d.get("item"), dict) else {}
    hid = str(x.get("id") or "")
    new = not _HP_ID_RE.match(hid)
    if new:
        hid = "hp" + uuid.uuid4().hex[:10]
    ts = int(now().timestamp() * 1000)
    out = _hp_clean(x)
    if not (out["product"] or out["project"] or out["customer"] or out["formula"]):
        raise HTTPException(400, "กรอกอย่างน้อย PRODUCT NAME / PROJECT # / CUSTOMER หรือ Formula Code")
    with db() as con:
        r = None if new else con.execute("SELECT data FROM retort_hp WHERE id=?", (hid,)).fetchone()
        old = json.loads(r["data"]) if r else {}
        if not out["no"]:
            out["no"] = old.get("no") or 1 + max([y.get("no") or 0 for y in _hp_rows(con)] or [0])
        out.update({"id": hid, "createdAt": old.get("createdAt", ts), "createdBy": old.get("createdBy", u["name"]),
                    "by": u["name"], "byDept": u["dept"]})
        con.execute("INSERT INTO retort_hp(id, data, updated_at) VALUES(?,?,?) "
                    "ON CONFLICT(id) DO UPDATE SET data=excluded.data, updated_at=excluded.updated_at", (hid, json.dumps(out, ensure_ascii=False), ts))
    out["updatedAt"] = ts
    return {"ok": True, "item": out}


@app.delete("/api/retort/hp/{hid}")
def api_rt_hp_delete(hid: str, request: Request):
    _hp_user(request)
    with db() as con:
        n = con.execute("DELETE FROM retort_hp WHERE id=?", (hid,)).rowcount
    if not n:
        raise HTTPException(404, "ไม่พบรายการ")
    return {"ok": True}


def _hp_norm(h) -> str:
    return re.sub(r"[^a-z0-9ก-๙#]", "", str(h or "").lower())


def _hp_parse(raw: bytes) -> list:
    """อ่านชีต 4.HP (หรือชีตที่มีหัว REF.QRHP# / PRODUCT NAME) จากไฟล์ .xlsx → [{ช่อง: ค่า}]"""
    z = zipfile.ZipFile(io.BytesIO(raw))
    names = set(z.namelist())
    shared = []
    if "xl/sharedStrings.xml" in names:
        for si in _ET.fromstring(z.read("xl/sharedStrings.xml")).findall("m:si", _XL):
            txt = ""
            for ch in si:
                if ch.tag == "{%s}t" % _XL["m"]:
                    txt += ch.text or ""
                elif ch.tag == "{%s}r" % _XL["m"]:
                    txt += "".join(t.text or "" for t in ch.findall("m:t", _XL))
            shared.append(txt)
    wb = _ET.fromstring(z.read("xl/workbook.xml"))
    wrel = _xl_rels(z, "xl/workbook.xml")
    want = {_hp_norm(h): k for k, h, _t, _n in HP_COLS}
    want.update({"no": "no", "plant": "plant", "update": "update", "comdate": "comDate"})
    sheets = wb.find("m:sheets", _XL).findall("m:sheet", _XL)
    sheets.sort(key=lambda sh: 0 if sh.attrib.get("name", "").strip().upper().endswith("HP") else 1)  # ชีต 4.HP ก่อน
    for sh in sheets:
        path = _xl_abs("xl/workbook.xml", wrel.get(sh.attrib.get(_XL_RID), ""))
        if path not in names:
            continue
        grid = {}
        for c in _ET.fromstring(z.read(path)).iter("{%s}c" % _XL["m"]):
            ref = c.attrib["r"]
            rn, cn = int(re.search(r"\d+", ref).group(0)), _xl_col(ref)
            t, v = c.attrib.get("t"), c.find("m:v", _XL)
            if t == "inlineStr":
                grid[(rn, cn)] = "".join(e.text or "" for e in c.iter("{%s}t" % _XL["m"]))
            elif v is None or v.text is None or t in ("e", "b"):
                continue
            elif t == "s":
                grid[(rn, cn)] = shared[int(v.text)] if int(v.text) < len(shared) else ""
            elif t == "str":
                grid[(rn, cn)] = v.text
            else:
                try:
                    grid[(rn, cn)] = float(v.text)
                except ValueError:
                    grid[(rn, cn)] = v.text
        for hr in range(1, 6):
            cols = {cn: want[_hp_norm(val)] for (r2, cn), val in grid.items() if r2 == hr and isinstance(val, str) and _hp_norm(val) in want}
            if "refQrhp" in cols.values() and "product" in cols.values():
                break
        else:
            continue
        rows = []
        for rn in sorted({r2 for (r2, _c) in grid if r2 > hr}):
            rec = {f: grid[(rn, cn)] for cn, f in cols.items() if (rn, cn) in grid}
            if any(_xl_txt(rec.get(k)) for k in ("product", "project", "customer", "formula")):
                rows.append(rec)
        return rows
    raise HTTPException(400, "ไม่พบชีต 4.HP (หัวคอลัมน์ PRODUCT NAME และ REF.QRHP#) ในไฟล์นี้")


def _hp_import(raw: bytes, u: dict) -> dict:
    rows = _hp_parse(raw)
    ts = int(now().timestamp() * 1000)
    added = skipped = 0
    with db() as con:
        cur = _hp_rows(con)
        seen = {(x.get("formula", ""), x.get("product", ""), x.get("project", "")) for x in cur}
        nxt = 1 + max([x.get("no") or 0 for x in cur] or [0])
        for rec in rows:
            out = _hp_clean({k: (v if HP_COLS[HP_KEYS.index(k)][2] == "date" else _xl_txt(v)) if k in HP_KEYS else v for k, v in rec.items()})
            key = (out["formula"], out["product"], out["project"])
            if key in seen:
                skipped += 1
                continue
            seen.add(key)
            if not out["no"] or any(x.get("no") == out["no"] for x in cur):
                out["no"] = nxt
            nxt = max(nxt, out["no"]) + 1
            hid = "hp" + uuid.uuid4().hex[:10]
            out.update({"id": hid, "createdAt": ts + added, "createdBy": u["name"], "by": u["name"], "byDept": u["dept"]})
            con.execute("INSERT INTO retort_hp(id, data, updated_at) VALUES(?,?,?)", (hid, json.dumps(out, ensure_ascii=False), ts))
            cur.append(out)
            added += 1
    return {"ok": True, "added": added, "skipped": skipped}


@app.post("/api/retort/hp/import")
async def api_rt_hp_import(request: Request, file: UploadFile = File(...)):
    u = _hp_user(request)
    raw = await file.read()
    if len(raw) > 40 * 1024 * 1024:
        raise HTTPException(400, "ไฟล์ใหญ่เกิน 40 MB")
    if raw[:2] != b"PK":
        raise HTTPException(400, "รองรับเฉพาะไฟล์ Excel (.xlsx)")
    try:
        return await run_in_threadpool(_hp_import, raw, u)
    except HTTPException:
        raise
    except (zipfile.BadZipFile, _ET.ParseError, KeyError, ValueError) as e:
        raise HTTPException(400, f"อ่านไฟล์ Excel ไม่ได้: {e}")


@app.get("/api/retort/hp/export.xlsx")
def api_rt_hp_export(request: Request):
    """ส่งออกเป็นไฟล์ Excel หน้าตาเหมือนชีต 4.HP (คอลัมน์ No + B…AC)"""
    import xlsxwriter
    _hp_user(request)
    with db() as con:
        L = _hp_rows(con)
    bio = io.BytesIO()
    wb = xlsxwriter.Workbook(bio, {"in_memory": True})
    ws = wb.add_worksheet("4.HP")
    H = wb.add_format({"bold": True, "bg_color": "#1D4ED8", "font_color": "#FFFFFF", "border": 1, "text_wrap": True, "valign": "vcenter", "align": "center"})
    C = wb.add_format({"border": 1, "valign": "top", "text_wrap": True})
    D = wb.add_format({"border": 1, "valign": "top", "num_format": "dd/mm/yyyy"})
    W = [5, 8, 21, 17, 14, 12, 26, 14, 22, 14, 8, 50, 40, 16, 26, 28, 16, 16, 14, 10, 13, 12, 32, 26, 24, 14, 8, 12, 12]
    for i, h in enumerate(["No"] + [h for _k, h, _t, _n in HP_COLS]):
        ws.write(0, i, h, H)
        ws.set_column(i, i, W[i] if i < len(W) else 14)
    ws.set_row(0, 42)
    ws.freeze_panes(1, 0)
    for r, x in enumerate(L, 1):
        ws.write_number(r, 0, x.get("no") or r, C)
        for i, (k, _h, t, _n) in enumerate(HP_COLS, 1):
            v = x.get(k) or ""
            if t == "date" and re.match(r"^\d{4}-\d{2}-\d{2}$", v):
                ws.write_datetime(r, i, datetime.strptime(v, "%Y-%m-%d"), D)
            elif k in ("item", "refQrhp") and re.match(r"^\d{1,9}$", v):
                ws.write_number(r, i, int(v), C)
            else:
                ws.write_string(r, i, v, C)
    ws.autofilter(0, 0, max(1, len(L)), len(HP_COLS))
    wb.close()
    fn = f"4.HP_{now().strftime('%Y%m%d')}.xlsx"
    return Response(bio.getvalue(), media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                    headers={"Content-Disposition": f'attachment; filename="{fn}"'})
