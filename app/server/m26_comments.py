# ---------------------------------------------------------------- ถาม-ตอบ / ความคิดเห็น ในแต่ละหัวข้อ Checklist (Process Control / GMP)
def _cm_rows(con, where="", args=()):
    return [json.loads(r["data"]) for r in con.execute(f"SELECT data FROM item_comments {where} ORDER BY created_at", args)]


def _cm_threads(items):
    """จัดเป็นกระทู้: ความคิดเห็น/คำถาม + คำตอบใต้แต่ละอัน · คำถามที่ยังไม่มีคำตอบ = รอตอบ"""
    top = [dict(x, replies=[]) for x in items if not x.get("parent")]
    by = {x["id"]: x for x in top}
    for x in items:
        if x.get("parent") in by:
            by[x["parent"]]["replies"].append(x)
    for t in top:
        t["open"] = bool(t.get("question")) and not t["replies"] and not t.get("closed")
    return top


@app.get("/api/comments")
def api_comments(area: str):
    with db() as con:
        items = _cm_rows(con, "WHERE area_id=?", (area,))
    return {"threads": _cm_threads(items)}


@app.get("/api/comments/summary")
def api_comments_summary():
    """จำนวนความคิดเห็นต่อหัวข้อ + คำถามที่ยังรอคำตอบ (แสดงป้ายในรายการ / สรุปในหน้า Checklist)"""
    with db() as con:
        items = _cm_rows(con)
    per, open_q = {}, []
    groups = {}
    for x in items:
        if item_in_fac(x["area_id"]):
            groups.setdefault(x["area_id"], []).append(x)
    for aid, L in groups.items():
        th = _cm_threads(L)
        per[aid] = {"n": len(L), "open": sum(1 for t in th if t["open"]), "last": max(x["at"] for x in L)}
        it = ITEM_MAP.get(aid, {})
        for t in th:
            if t["open"]:
                open_q.append({"id": t["id"], "area_id": aid, "no": it.get("no", ""), "name": it.get("name", aid), "zone": it.get("zone", ""),
                               "text": t["text"][:200], "by": t["by"], "at": t["at"]})
    open_q.sort(key=lambda q: -q["at"])
    return {"items": per, "open": open_q[:100]}


@app.post("/api/comments")
async def api_comment_add(request: Request):
    data = await request.json()
    aid = str(data.get("area_id") or "")
    if aid not in ITEM_MAP:
        raise HTTPException(404, "ไม่พบหัวข้อนี้")
    text = _fu_txt(data.get("text"), 1000)
    by = _me_name(request, _fu_txt(data.get("by"), 60))
    if not by:
        raise HTTPException(400, "ตั้งชื่อผู้ใช้ก่อน")
    photos = [f for f in (str(x) for x in (data.get("photos") or [])[:6]) if _CM_PH_RE.match(f) and (UPLOAD_DIR / f).is_file()]
    if not text and not photos:
        raise HTTPException(400, "พิมพ์ข้อความหรือแนบรูปก่อน")
    parent = str(data.get("parent") or "")
    sid = str(data.get("sid") or "")
    ts = _fu_ms()
    with db() as con:
        if sid and not con.execute("SELECT 1 FROM submissions WHERE id=? AND area_id=?", (sid, aid)).fetchone():
            raise HTTPException(404, "ไม่พบผลตรวจนี้")
        if parent:
            pr = con.execute("SELECT data FROM item_comments WHERE id=? AND area_id=?", (parent, aid)).fetchone()
            if not pr or json.loads(pr["data"]).get("parent"):
                raise HTTPException(404, "ไม่พบความคิดเห็นที่จะตอบ")
        if parent:  # คำตอบอยู่ในผลตรวจเดียวกับข้อความหลัก
            sid = json.loads(pr["data"]).get("sid") or ""
        x = {"id": "c" + uuid.uuid4().hex[:10], "area_id": aid, "sid": sid or None, "parent": parent or None, "text": text, "by": by, "at": ts,
             "question": bool(data.get("question")) and not parent, "round": str(data.get("round") or "")[:10]}
        if photos:
            x["photos"] = photos
        con.execute("INSERT INTO item_comments(id, area_id, parent, data, created_at) VALUES(?,?,?,?,?)",
                    (x["id"], aid, parent or None, json.dumps(x, ensure_ascii=False), ts))
        items = _cm_rows(con, "WHERE area_id=?", (aid,))
    return {"ok": True, "threads": _cm_threads(items)}


_CM_PH_RE = re.compile(r"^comments/\d{4}-\d{2}/[0-9a-f]{12}\.jpg$")


@app.post("/api/comments/photo")
async def api_comment_photo(file: UploadFile = File(...)):
    """แนบรูปในความคิดเห็น (อัปโหลดก่อน แล้วส่งชื่อไฟล์ไปพร้อมข้อความ)"""
    raw = await file.read()
    if len(raw) > 25 * 1024 * 1024:
        raise HTTPException(400, "ไฟล์รูปใหญ่เกินไป")
    month = now().strftime("%Y-%m")
    (UPLOAD_DIR / "comments" / month).mkdir(parents=True, exist_ok=True)
    rel = f"comments/{month}/{uuid.uuid4().hex[:12]}.jpg"
    if not await run_in_threadpool(_store_image, raw, rel):
        raise HTTPException(400, "ไฟล์นี้ไม่ใช่รูปภาพที่รองรับ")
    return {"ok": True, "file": rel, **media_info(rel)}


@app.post("/api/comments/{cid}/close")
async def api_comment_close(cid: str, request: Request):
    """ปิดคำถาม (ไม่ต้องตอบแล้ว) / เปิดใหม่"""
    data = await request.json()
    with db() as con:
        r = con.execute("SELECT area_id, data FROM item_comments WHERE id=?", (cid,)).fetchone()
        if not r:
            raise HTTPException(404, "ไม่พบความคิดเห็นนี้")
        x = json.loads(r["data"])
        x["closed"] = bool(data.get("closed"))
        x["closed_by"] = _me_name(request, _fu_txt(data.get("by"), 60))
        con.execute("UPDATE item_comments SET data=? WHERE id=?", (json.dumps(x, ensure_ascii=False), cid))
        items = _cm_rows(con, "WHERE area_id=?", (r["area_id"],))
    return {"ok": True, "threads": _cm_threads(items)}


@app.delete("/api/comments/{cid}")
def api_comment_delete(cid: str, request: Request, by: str = ""):
    """ลบได้เฉพาะความคิดเห็นของตัวเอง (ชื่อตรงกับผู้เขียน) · ถ้ามีคนอื่นตอบไว้แล้ว เก็บกระทู้ไว้แต่ขึ้นว่าถูกลบ"""
    me = " ".join(str(_me_name(request, by) or "").split()).lower()
    with db() as con:
        r = con.execute("SELECT area_id, data FROM item_comments WHERE id=?", (cid,)).fetchone()
        if not r:
            raise HTTPException(404, "ไม่พบความคิดเห็นนี้")
        x = json.loads(r["data"])
        if not me or " ".join(str(x.get("by") or "").split()).lower() != me:
            raise HTTPException(403, "ลบได้เฉพาะความคิดเห็นของตัวเอง")
        has_rep = con.execute("SELECT 1 FROM item_comments WHERE parent=?", (cid,)).fetchone()
        for f in x.get("photos") or []:
            _remove_media(f)
        if has_rep:
            x.update({"text": "", "photos": [], "deleted": True, "deleted_at": _fu_ms(), "question": False})
            con.execute("UPDATE item_comments SET data=? WHERE id=?", (json.dumps(x, ensure_ascii=False), cid))
        else:
            con.execute("DELETE FROM item_comments WHERE id=?", (cid,))
        items = _cm_rows(con, "WHERE area_id=?", (r["area_id"],))
    return {"ok": True, "threads": _cm_threads(items)}


