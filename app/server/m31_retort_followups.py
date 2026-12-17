# ---------------------------------------------------------------- Follow Up (Retort): ติดตามประเด็นปัญหา/งานซ่อมที่เปิด Noti ไว้
# เพิ่ม/แก้ไข/เปลี่ยนสถานะ (รอดำเนินการ ↔ ดำเนินการแล้ว) ได้ทุกบัญชีที่เข้าหน้า Retort (EN ดูอย่างเดียว ยกเว้นช่อง ผู้ดำเนินการ (EN) กรอกเองได้)
# ลบ + นำเข้าจาก Excel = หัวหน้า หรือใส่รหัสแก้ไข · รูปเก็บรวมกับรูปปัญหา Retort (RT_PHOTO_DIR) ใช้ /api/retort/photo เดิม
import zipfile
import xml.etree.ElementTree as _ET

FU_STATUS = ("รอดำเนินการ", "ดำเนินการแล้ว")
FU_TEXT = {"plant": 20, "ptype": 80, "dept": 40, "detail": 600, "noti": 40, "reporter": 60, "head": 60, "tech": 40, "doer": 60, "note": 600}
_FU_ID_RE = re.compile(r"^fu[a-f0-9]{10}$")
_FU_DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
FU_MAX_PHOTOS = 12


def _fu_txt(v, n) -> str:
    return str(v or "").replace("\r", "").strip()[:n]


def _fu_status(v) -> str:
    s = str(v or "").strip()
    return FU_STATUS[1] if s in ("ดำเนินการแล้ว", "เสร็จ", "เสร็จแล้ว", "done", "Done") or "ดำเนินการแล้ว" in s else FU_STATUS[0]


def _fu_photos(v) -> list:
    return [f for f in dict.fromkeys(str(x) for x in (v if isinstance(v, list) else [])) if _RT_PHOTO_RE.match(f)][:FU_MAX_PHOTOS]


def _fu_clean(x: dict, old: dict = None) -> dict:
    out = {k: _fu_txt(x.get(k), n) for k, n in FU_TEXT.items()}
    d = str(x.get("date") or "").strip()[:10]
    out["date"] = d if _FU_DATE_RE.match(d) else ""
    du = str(x.get("due") or "").strip()[:10]
    out["due"] = du if _FU_DATE_RE.match(du) else ""  # Due date (กำหนดเสร็จ)
    dd = str(x.get("doneDate") or "").strip()[:10]
    out["status"] = _fu_status(x.get("status"))
    # วันที่ทำเสร็จ: ดำเนินการแล้ว → ใช้ค่าที่ส่งมา/ค่าเดิม/วันนี้ · กลับเป็นรอดำเนินการ → ล้าง
    out["doneDate"] = (dd if _FU_DATE_RE.match(dd) else (old or {}).get("doneDate") or now().date().isoformat()) if out["status"] == FU_STATUS[1] else ""
    out["photosBefore"] = _fu_photos(x.get("photosBefore"))
    out["photosAfter"] = _fu_photos(x.get("photosAfter"))
    return out


def _fu_row(r) -> dict:
    x = json.loads(r["data"])
    x["updatedAt"] = r["updated_at"]
    return x


_FU_WARM = {"on": False}


def _fu_warm_thumbs(fns: list):
    """สร้างรูปจิ๋ว (w=2) ของรูปใน Follow Up ที่ยังไม่มี เบื้องหลัง · รูปเก่า/ที่นำเข้ามาก่อนหน้านี้จะเปิดเร็วตั้งแต่ครั้งแรกที่ผู้ใช้เปิดหน้า
    ตรวจไฟล์ในเธรดเบื้องหลังด้วย (ไม่ให้รายการ Follow Up ต้องรอตรวจไฟล์รูปทีละหลายร้อยไฟล์)"""
    if not fns or _FU_WARM["on"]:
        return
    _FU_WARM["on"] = True

    def work():
        try:
            for f in dict.fromkeys(fns):
                if _RT_PHOTO_RE.match(f) and not (RT_PHOTO_DIR / "t2" / f).exists() and (RT_PHOTO_DIR / f).exists():
                    _rt_thumb(RT_PHOTO_DIR / f, 2)
        except Exception:  # noqa
            pass
        finally:
            _FU_WARM["on"] = False
    threading.Thread(target=work, daemon=True).start()


@app.get("/api/retort/followups")
def api_rt_followups(request: Request):
    _rt_auth(request)
    with db() as con:
        rows = con.execute("SELECT data, updated_at FROM retort_followups").fetchall()
    items = [_fu_row(r) for r in rows]
    _fu_warm_thumbs([f for x in items for f in (x.get("photosBefore") or []) + (x.get("photosAfter") or [])])
    return {"items": items}


@app.post("/api/retort/followups")
async def api_rt_followup_save(request: Request):
    _rt_auth(request)
    d = await request.json()
    x = d.get("item") if isinstance(d.get("item"), dict) else {}
    fid = str(x.get("id") or "")
    new = not _FU_ID_RE.match(fid)
    if new:
        fid = "fu" + uuid.uuid4().hex[:10]
    ts = int(now().timestamp() * 1000)
    by = _me_name(request, _fu_txt(d.get("by"), 60))
    with db() as con:
        r = None if new else con.execute("SELECT data FROM retort_followups WHERE id=?", (fid,)).fetchone()
        old = json.loads(r["data"]) if r else None
        out = _fu_clean(x, old)
        if not out["detail"]:
            raise HTTPException(400, "กรอกรายละเอียดงาน")
        if not out["date"]:
            out["date"] = now().date().isoformat()
        out.update({"id": fid, "createdAt": (old or {}).get("createdAt", ts), "createdBy": (old or {}).get("createdBy", by), "by": by})
        con.execute("INSERT INTO retort_followups(id, data, status, updated_at) VALUES(?,?,?,?) "
                    "ON CONFLICT(id) DO UPDATE SET data=excluded.data, status=excluded.status, updated_at=excluded.updated_at",
                    (fid, json.dumps(out, ensure_ascii=False), out["status"], ts))
    out["updatedAt"] = ts
    return {"ok": True, "item": out}


@app.post("/api/retort/followups/{fid}/status")
async def api_rt_followup_status(fid: str, request: Request):
    _rt_auth(request)
    d = await request.json()
    if not _FU_ID_RE.match(fid):
        raise HTTPException(404, "ไม่พบรายการ")
    st = _fu_status(d.get("status"))
    ts = int(now().timestamp() * 1000)
    by = _me_name(request, _fu_txt(d.get("by"), 60))
    with db() as con:
        r = con.execute("SELECT data FROM retort_followups WHERE id=?", (fid,)).fetchone()
        if not r:
            raise HTTPException(404, "ไม่พบรายการ")
        x = json.loads(r["data"])
        x["status"] = st
        x["doneDate"] = (x.get("doneDate") or now().date().isoformat()) if st == FU_STATUS[1] else ""
        x["by"] = by
        con.execute("UPDATE retort_followups SET data=?, status=?, updated_at=? WHERE id=?", (json.dumps(x, ensure_ascii=False), st, ts, fid))
    x["updatedAt"] = ts
    return {"ok": True, "item": x}


@app.post("/api/retort/followups/{fid}/doer")
async def api_rt_followup_doer(fid: str, request: Request):
    """ช่อง ผู้ดำเนินการ (EN): ทุกบัญชีที่เข้าหน้า Retort แก้ได้ รวมบัญชี EN (ที่เหลือดูอย่างเดียว)"""
    _rt_auth(request)
    d = await request.json()
    if not _FU_ID_RE.match(fid):
        raise HTTPException(404, "ไม่พบรายการ")
    ts = int(now().timestamp() * 1000)
    with db() as con:
        r = con.execute("SELECT data FROM retort_followups WHERE id=?", (fid,)).fetchone()
        if not r:
            raise HTTPException(404, "ไม่พบรายการ")
        x = json.loads(r["data"])
        x["doer"] = _fu_txt(d.get("doer"), FU_TEXT["doer"])
        x["by"] = _me_name(request, _fu_txt(d.get("by"), 60))
        con.execute("UPDATE retort_followups SET data=?, updated_at=? WHERE id=?", (json.dumps(x, ensure_ascii=False), ts, fid))
    x["updatedAt"] = ts
    return {"ok": True, "item": x}


@app.delete("/api/retort/followups/{fid}")
def api_rt_followup_delete(fid: str, request: Request, pin: str = ""):
    _rt_sup(request, pin or None)
    with db() as con:
        n = con.execute("DELETE FROM retort_followups WHERE id=?", (fid,)).rowcount
    if not n:
        raise HTTPException(404, "ไม่พบรายการ")
    return {"ok": True}


# ---------------- นำเข้าจากไฟล์ Excel (.xlsx): อ่านด้วยไลบรารีมาตรฐาน (ไม่ต้องติดตั้งเพิ่ม) · ดึงรูปที่ฝังในช่อง/วางบนแถวด้วย
_XL = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main", "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
       "pr": "http://schemas.openxmlformats.org/package/2006/relationships", "xdr": "http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing",
       "a": "http://schemas.openxmlformats.org/drawingml/2006/main", "rd": "http://schemas.microsoft.com/office/spreadsheetml/2017/richdata",
       "rvr": "http://schemas.microsoft.com/office/spreadsheetml/2022/richvaluerel"}
_XL_RID = "{%s}id" % _XL["r"]
_XL_EMB = "{%s}embed" % _XL["r"]
FU_HEAD = {  # หัวคอลัมน์ (ตัดช่องว่าง/ตัวพิมพ์เล็ก) → ช่อง
    "plant": ("plant", "พื้นที่", "โรงงาน"), "ptype": ("typeปัญหา", "ประเภทปัญหา", "ชนิดปัญหา", "หัวข้อปัญหา", "type"),
    "due": ("duedate", "due", "กำหนดเสร็จ", "กำหนดแล้วเสร็จ", "วันที่กำหนดเสร็จ", "กำหนดวันเสร็จ", "วันครบกำหนด"),
    "date": ("วันที่ตรวจ", "วันที่เปิด", "วันที่เปิดnoti", "วันที่", "date"), "dept": ("แผนก",), "detail": ("รายละเอียดงาน", "รายละเอียด", "detail"),
    "noti": ("เลขnoti", "เบอร์noti", "noti"), "reporter": ("ผู้แจ้งเปิด", "ผู้แจ้ง"), "head": ("หัวหน้าแผนก", "หัวหน้า"), "tech": ("รหัสช่าง", "ช่าง"),
    "doer": ("ผู้ดำเนินการ(en)", "ผู้ดำเนินการ", "ผู้ดำเนินการแก้ไข", "ผู้แก้ไข"),
    "status": ("สถานะ", "ผลการดำเนินการ"), "before": ("ภาพปัญหา", "ภาพ", "รูป", "ภาพก่อนแก้ไข"), "after": ("ภาพหลังแก้ไข", "รูปหลังแก้ไข"), "note": ("หมายเหตุ",)}


def _xl_col(ref: str) -> int:
    n = 0
    for ch in re.match(r"[A-Z]+", ref).group(0):
        n = n * 26 + ord(ch) - 64
    return n


def _xl_rels(z, path: str) -> dict:
    p = path.rsplit("/", 1)
    rp = f"{p[0]}/_rels/{p[1]}.rels" if len(p) == 2 else f"_rels/{path}.rels"
    if rp not in z.namelist():
        return {}
    return {e.attrib["Id"]: e.attrib["Target"] for e in _ET.fromstring(z.read(rp)) if "Id" in e.attrib}


def _xl_abs(base: str, target: str) -> str:
    if target.startswith("/"):
        return target[1:]
    parts = base.rsplit("/", 1)[0].split("/") if "/" in base else []
    for seg in target.split("/"):
        if seg == "..":
            parts and parts.pop()
        elif seg and seg != ".":
            parts.append(seg)
    return "/".join(parts)


def _xl_incell_images(z) -> list:
    """รูปที่ฝังในช่อง (Excel 365 "Place in cell"): ดัชนี vm (เริ่ม 1) → ไฟล์รูป"""
    names = z.namelist()
    if "xl/metadata.xml" not in names or "xl/richData/rdrichvalue.xml" not in names or "xl/richData/richValueRel.xml" not in names:
        return []
    md = _ET.fromstring(z.read("xl/metadata.xml"))
    fut = [int(e.attrib["i"]) for e in md.iter("{%s}rvb" % _XL["rd"])]
    vmeta = md.find("m:valueMetadata", _XL)
    vmap = [int(bk.find("m:rc", _XL).attrib["v"]) for bk in (vmeta.findall("m:bk", _XL) if vmeta is not None else [])]
    rvs = [int(r.findall("{%s}v" % _XL["rd"])[0].text) for r in _ET.fromstring(z.read("xl/richData/rdrichvalue.xml")).findall("{%s}rv" % _XL["rd"])]
    rids = [e.attrib[_XL_RID] for e in _ET.fromstring(z.read("xl/richData/richValueRel.xml"))]
    rel = _xl_rels(z, "xl/richData/richValueRel.xml")
    out = []
    for f in vmap:
        try:
            out.append(_xl_abs("xl/richData/richValueRel.xml", rel[rids[rvs[fut[f]]]]))
        except (IndexError, KeyError):
            out.append("")
    return out


def _xl_parse(raw: bytes):
    """คืน (ชื่อชีต, แถวข้อมูล [{ช่อง: ค่า}], รูป {(แถว, ช่อง): ไฟล์รูปใน zip}, zip) ของชีตที่มีหัว "รายละเอียด" + "Noti" """
    z = zipfile.ZipFile(io.BytesIO(raw))
    names = set(z.namelist())
    shared = []
    if "xl/sharedStrings.xml" in names:
        for si in _ET.fromstring(z.read("xl/sharedStrings.xml")).findall("m:si", _XL):
            txt = ""
            for ch in si:  # ข้อความตรง ๆ (t) และท่อนที่จัดรูปแบบ (r/t) · ข้ามตัวช่วยอ่านออกเสียง (rPh)
                if ch.tag == "{%s}t" % _XL["m"]:
                    txt += ch.text or ""
                elif ch.tag == "{%s}r" % _XL["m"]:
                    txt += "".join(t.text or "" for t in ch.findall("m:t", _XL))
            shared.append(txt)
    wb = _ET.fromstring(z.read("xl/workbook.xml"))
    wrel = _xl_rels(z, "xl/workbook.xml")
    incell = _xl_incell_images(z)
    found = []
    for sh in wb.find("m:sheets", _XL).findall("m:sheet", _XL):
        path = _xl_abs("xl/workbook.xml", wrel.get(sh.attrib.get(_XL_RID), ""))
        if path not in names:
            continue
        root = _ET.fromstring(z.read(path))
        grid, vms = {}, {}
        for c in root.iter("{%s}c" % _XL["m"]):
            ref = c.attrib["r"]
            rn, cn = int(re.search(r"\d+", ref).group(0)), _xl_col(ref)
            t, v = c.attrib.get("t"), c.find("m:v", _XL)
            if "vm" in c.attrib:
                vms[(rn, cn)] = int(c.attrib["vm"])
            if t == "inlineStr":
                val = "".join(e.text or "" for e in c.iter("{%s}t" % _XL["m"]))
            elif v is None or v.text is None:
                continue
            elif t == "s":
                val = shared[int(v.text)] if int(v.text) < len(shared) else ""
            elif t in ("e", "b"):
                continue
            elif t == "str":
                val = v.text
            else:
                try:
                    val = float(v.text)
                except ValueError:
                    val = v.text
            grid[(rn, cn)] = val
        # หาแถวหัวตาราง (3 แถวแรก)
        cols = None
        hrow = 0
        for rn in range(1, 4):
            m = {}
            for (r2, cn), val in grid.items():
                if r2 != rn or not isinstance(val, str):
                    continue
                k = re.sub(r"\s+", "", val).lower()
                for f, al in FU_HEAD.items():
                    if k in al and f not in m.values():
                        m[cn] = f
                        break
            if "detail" in m.values() and "noti" in m.values():
                cols, hrow = m, rn
                break
        if not cols:
            continue
        pics = {}  # (แถว, ช่อง) → ไฟล์รูป
        for (rn, cn), vmi in vms.items():
            if 1 <= vmi <= len(incell) and incell[vmi - 1]:
                pics[(rn, cn)] = incell[vmi - 1]
        srel = _xl_rels(z, path)  # รูปที่วางลอยบนชีต (Insert → Picture) ผูกกับช่องที่มุมซ้ายบนของรูป
        for tgt in srel.values():
            dp = _xl_abs(path, tgt)
            if "/drawings/drawing" not in dp or dp not in names:
                continue
            drel = _xl_rels(z, dp)
            for anc in list(_ET.fromstring(z.read(dp))):
                fr, blip = anc.find("xdr:from", _XL), anc.find(".//a:blip", _XL)
                if fr is None or blip is None or blip.attrib.get(_XL_EMB) not in drel:
                    continue
                key = (int(fr.find("xdr:row", _XL).text) + 1, int(fr.find("xdr:col", _XL).text) + 1)
                pics.setdefault(key, _xl_abs(dp, drel[blip.attrib[_XL_EMB]]))
        rows = []
        for rn in sorted({r2 for (r2, _c) in grid if r2 > hrow} | {r2 for (r2, _c) in pics if r2 > hrow}):
            rec = {"_row": rn}
            for cn, f in cols.items():
                if (rn, cn) in grid:
                    rec[f] = grid[(rn, cn)]
                if (rn, cn) in pics and f in ("before", "after"):
                    rec[f + "Img"] = pics[(rn, cn)]
            if str(rec.get("detail") or "").strip():
                rows.append(rec)
        found.append((sh.attrib.get("name", ""), rows))
    if found:  # ไฟล์มีหลายชีต (เช่น แบบฟอร์มเปล่า + ชีตที่ใช้จริง): ใช้ชีตที่มีรายการมากที่สุด
        name, rows = max(found, key=lambda f: len(f[1]))
        return name, rows, z
    raise HTTPException(400, 'ไม่พบตารางที่มีหัวคอลัมน์ "รายละเอียด" และ "Noti" ในไฟล์นี้')


def _xl_date(v) -> str:
    if isinstance(v, float) and 20000 < v < 80000:
        return (date(1899, 12, 30) + timedelta(days=int(v))).isoformat()
    s = str(v or "").strip()
    m = re.match(r"^(\d{4})-(\d{2})-(\d{2})", s)
    if m:
        return f"{m.group(1)}-{m.group(2)}-{m.group(3)}"
    m = re.match(r"^(\d{1,2})/(\d{1,2})/(\d{2,4})$", s)
    if m:
        y = int(m.group(3))
        y = y + 2000 if y < 100 else y - 543 if y > 2400 else y
        try:
            return date(y, int(m.group(2)), int(m.group(1))).isoformat()
        except ValueError:
            return ""
    return ""


def _xl_txt(v) -> str:
    if isinstance(v, float) and v == int(v):
        return str(int(v))
    return str(v if v is not None else "").strip()


def _fu_save_image(data: bytes) -> str:
    """แปลงรูปจาก Excel (png/jpeg/…) เป็น JPEG ไม่เกิน 1600px แล้วเก็บในที่เก็บรูป Retort · คืนชื่อไฟล์ ('' = อ่านรูปไม่ได้)"""
    try:
        with Image.open(io.BytesIO(data)) as im:
            im = ImageOps.exif_transpose(im)
            if im.mode in ("RGBA", "LA", "P"):
                im = im.convert("RGBA")
                bg = Image.new("RGB", im.size, (255, 255, 255))
                bg.paste(im, mask=im.split()[-1])
                im = bg
            else:
                im = im.convert("RGB")
            im.thumbnail((1600, 1600))
            RT_PHOTO_DIR.mkdir(parents=True, exist_ok=True)
            fn = f"{now().strftime('%Y%m%d')}_{secrets.token_hex(8)}.jpg"
            im.save(RT_PHOTO_DIR / fn, "JPEG", quality=85, optimize=True)
        _rt_thumb(RT_PHOTO_DIR / fn, 2)
        return fn
    except Exception:
        return ""


def _fu_import(raw: bytes, by: str) -> dict:
    sheet, rows, z = _xl_parse(raw)
    ts = int(now().timestamp() * 1000)
    cache, added, skipped, photos, bad = {}, 0, 0, 0, 0

    def pic(path):
        nonlocal photos, bad
        if not path:
            return []
        if path not in cache:
            try:
                cache[path] = _fu_save_image(z.read(path))
            except KeyError:
                cache[path] = ""
        if cache[path]:
            photos += 1
            return [cache[path]]
        bad += 1
        return []

    with db() as con:
        have = set()
        for r in con.execute("SELECT data FROM retort_followups"):
            x = json.loads(r["data"])
            have.add(("n", x.get("noti")) if x.get("noti") else ("d", x.get("date"), x.get("detail")))
        for n, rec in enumerate(rows[:2000]):
            item = {k: _xl_txt(rec.get(k)) for k in FU_TEXT}
            item["date"] = _xl_date(rec.get("date")) or now().date().isoformat()
            item["due"] = _xl_date(rec.get("due"))
            item["dept"] = item["dept"] or "RETORT"
            key = ("n", item["noti"]) if item["noti"] else ("d", item["date"], item["detail"])
            if key in have:
                skipped += 1
                continue
            have.add(key)
            item["status"] = _fu_status(rec.get("status"))
            item["doneDate"] = ""
            item["photosBefore"] = pic(rec.get("beforeImg"))
            item["photosAfter"] = pic(rec.get("afterImg"))
            out = _fu_clean(item)
            if out["status"] == FU_STATUS[1]:
                out["doneDate"] = out["doneDate"] or item["date"]
            fid = "fu" + uuid.uuid4().hex[:10]
            out.update({"id": fid, "createdAt": ts + n, "createdBy": by, "by": by, "imported": True})
            con.execute("INSERT INTO retort_followups(id, data, status, updated_at) VALUES(?,?,?,?)", (fid, json.dumps(out, ensure_ascii=False), out["status"], ts + n))
            added += 1
    return {"ok": True, "sheet": sheet, "added": added, "skipped": skipped, "photos": photos, "photoFail": bad}


@app.post("/api/retort/followups/import")
async def api_rt_followup_import(request: Request, file: UploadFile = File(...), pin: str = Form("")):
    _rt_sup(request, pin or None)
    raw = await file.read()
    if len(raw) > 80 * 1024 * 1024:
        raise HTTPException(400, "ไฟล์ใหญ่เกิน 80 MB")
    if raw[:2] != b"PK":
        raise HTTPException(400, "รองรับเฉพาะไฟล์ Excel (.xlsx)")
    by = _me_name(request, "")
    try:
        return await run_in_threadpool(_fu_import, raw, by)
    except HTTPException:
        raise
    except (zipfile.BadZipFile, _ET.ParseError, KeyError, ValueError) as e:
        raise HTTPException(400, f"อ่านไฟล์ Excel ไม่ได้: {e}")
