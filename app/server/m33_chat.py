# ---------------------------------------------------------------- แชทชุมชน (Community chat): คุยกันในแอป · ทุกบัญชีที่เข้าสู่ระบบ
# ห้อง: all = ห้องรวมทุกคน · d:<แผนก> = ห้องของแผนก (เห็นเฉพาะคนในแผนก) · ตอบกลับ / อีโมจิ / รูป / @ชื่อ · ลบได้เฉพาะข้อความตัวเอง (Admin ลบได้ทุกข้อความ)
# อัปเดตสด: ช่อง /api/live?ch=chat (เปิดเฉพาะตอนหน้าต่างแชทเปิดอยู่) · ปิดหน้าต่าง = ถาม /api/chat/state เป็นระยะเพื่อนับข้อความใหม่
CHAT_REACTS = ("👍", "❤️", "😂", "😮", "🙏", "✅")
_CHAT_PH_RE = re.compile(r"^chat/\d{4}-\d{2}/[0-9a-f]{12}\.jpg$")
_CHAT_LAST: dict = {}  # emp_id → เวลาส่งล่าสุด (กันกดส่งรัว)


def _chat_user(request: Request) -> dict:
    u = _me(request) if request.cookies.get(USER_COOKIE) else None
    if not u:
        raise HTTPException(401, "LOGIN_REQUIRED")
    if site_settings()["feats"].get("chat") is False:
        raise HTTPException(403, "ผู้ดูแลระบบปิดแชทไว้ชั่วคราว")
    return u


def _chat_rooms(u: dict) -> list:
    out = [{"id": "all", "name": "ห้องรวม", "sub": "ทุกแผนก · ทุกโรงงาน"}]
    if u.get("dept"):
        out.append({"id": "d:" + u["dept"], "name": f"ห้อง {u['dept']}", "sub": f"เฉพาะแผนก {u['dept']}"})
    return out


def _chat_room_ok(u: dict, room: str) -> str:
    if room not in [r["id"] for r in _chat_rooms(u)]:
        raise HTTPException(403, "ไม่มีสิทธิ์เข้าห้องนี้")
    return room


def _chat_out(r, me: str) -> dict:
    x = json.loads(r["data"])
    x["id"] = r["id"]
    x["at"] = r["created_at"]
    x["mine"] = r["emp_id"] == me
    return x


@app.get("/api/chat/state")
def api_chat_state(request: Request, read: str = ""):
    """ห้องที่เข้าได้ + จำนวนข้อความใหม่ (ใหม่กว่าเลขที่หน้าเว็บอ่านแล้ว · ไม่นับของตัวเอง) + จำนวนที่แท็กชื่อฉัน
    read = "all:120,d:QC:98" (ห้อง:เลขข้อความล่าสุดที่อ่านแล้ว)"""
    u = _chat_user(request)
    rooms = _chat_rooms(u)
    rd = {}
    for part in read.split(","):
        k, _, v = part.rpartition(":")
        if k and v.isdigit():
            rd[k] = int(v)
    pat = "%@" + u["name"].replace("%", "") + "%"
    with db() as con:
        for r in rooms:
            r["last"] = con.execute("SELECT COALESCE(MAX(id),0) AS m FROM chat_msgs WHERE room=?", (r["id"],)).fetchone()["m"]
            base = rd.get(r["id"], r["last"])  # ห้องที่เครื่องนี้ยังไม่เคยเปิด: เริ่มนับจากตอนนี้
            q = con.execute("SELECT COUNT(*) AS n, SUM(CASE WHEN data LIKE ? THEN 1 ELSE 0 END) AS m FROM chat_msgs WHERE room=? AND id>? AND emp_id!=?",
                            (pat, r["id"], base, u["emp_id"])).fetchone()
            r["unread"], r["mention"] = q["n"] or 0, q["m"] or 0
    return {"me": u, "rooms": rooms, "reacts": CHAT_REACTS}


@app.get("/api/chat")
def api_chat(request: Request, room: str = "all", after: int = 0, before: int = 0, limit: int = Query(60, ge=1, le=200)):
    """ข้อความในห้อง: after = เฉพาะที่ใหม่กว่า · before = ย้อนหลัง (เลื่อนขึ้นดูเก่า) · ไม่ระบุ = ล่าสุด"""
    u = _chat_user(request)
    _chat_room_ok(u, room)
    with db() as con:
        if after:
            rows = con.execute("SELECT * FROM chat_msgs WHERE room=? AND id>? ORDER BY id LIMIT ?", (room, after, limit)).fetchall()
        else:
            q, a = ("AND id<?", [before]) if before else ("", [])
            rows = con.execute(f"SELECT * FROM chat_msgs WHERE room=? {q} ORDER BY id DESC LIMIT ?", [room, *a, limit]).fetchall()[::-1]
        # ข้อความที่แก้ (อีโมจิ/ลบ) หลังจากที่หน้าเว็บโหลดไปแล้ว: ส่งรายการที่เปลี่ยนตั้งแต่ since
        since = int(request.query_params.get("since") or 0)
        ch = con.execute("SELECT * FROM chat_msgs WHERE room=? AND json_extract(data,'$.upd')>? AND id<=? ORDER BY id DESC LIMIT 200",
                         (room, since, after)).fetchall() if after and since else []
    return {"items": [_chat_out(r, u["emp_id"]) for r in rows], "changed": [_chat_out(r, u["emp_id"]) for r in ch],
            "more": bool(rows) and not after and len(rows) == limit, "now": int(_time.time() * 1000)}


@app.post("/api/chat")
async def api_chat_send(request: Request):
    u = _chat_user(request)
    d = await request.json()
    room = _chat_room_ok(u, str(d.get("room") or "all"))
    text = str(d.get("text") or "").replace("\r", "").strip()[:2000]
    photos = [f for f in (str(x) for x in (d.get("photos") or [])[:6]) if _CHAT_PH_RE.match(f) and (UPLOAD_DIR / f).is_file()]
    if not text and not photos:
        raise HTTPException(400, "พิมพ์ข้อความหรือแนบรูปก่อน")
    t = _time.monotonic()
    if t - _CHAT_LAST.get(u["emp_id"], 0) < 0.6:
        raise HTTPException(429, "ส่งเร็วเกินไป รอสักครู่")
    _CHAT_LAST[u["emp_id"]] = t
    ts = int(_time.time() * 1000)
    x = {"name": u["name"], "dept": u.get("dept") or "", "fac": u.get("factory") or "", "text": text}
    if photos:
        x["photos"] = photos
    with db() as con:
        rep = int(d.get("reply") or 0)
        if rep:
            r = con.execute("SELECT id, data FROM chat_msgs WHERE id=? AND room=?", (rep, room)).fetchone()
            if r:
                o = json.loads(r["data"])
                x["reply"] = {"id": r["id"], "name": o.get("name", ""), "text": ("" if o.get("del") else (o.get("text") or ("📷 รูปภาพ" if o.get("photos") else "")))[:140]}
        cur = con.execute("INSERT INTO chat_msgs(room, emp_id, data, created_at) VALUES(?,?,?,?)", (room, u["emp_id"], json.dumps(x, ensure_ascii=False), ts))
        mid = cur.lastrowid
    live_bump("chat")
    return {"ok": True, "item": dict(x, id=mid, at=ts, mine=True)}


def _chat_edit(request: Request, mid: int, fn):
    u = _chat_user(request)
    with db() as con:
        r = con.execute("SELECT * FROM chat_msgs WHERE id=?", (mid,)).fetchone()
        if not r:
            raise HTTPException(404, "ไม่พบข้อความ")
        _chat_room_ok(u, r["room"])
        x = json.loads(r["data"])
        fn(x, u, r)
        x["upd"] = int(_time.time() * 1000)
        con.execute("UPDATE chat_msgs SET data=? WHERE id=?", (json.dumps(x, ensure_ascii=False), mid))
        r = con.execute("SELECT * FROM chat_msgs WHERE id=?", (mid,)).fetchone()
    live_bump("chat")
    return {"ok": True, "item": _chat_out(r, u["emp_id"])}


@app.post("/api/chat/{mid}/react")
async def api_chat_react(mid: int, request: Request):
    d = await request.json()
    e = str(d.get("emoji") or "")
    if e not in CHAT_REACTS:
        raise HTTPException(400, "อีโมจินี้ใช้ไม่ได้")

    def fn(x, u, _r):
        if x.get("del"):
            raise HTTPException(400, "ข้อความนี้ถูกลบแล้ว")
        R = x.setdefault("re", {})
        L = R.setdefault(e, [])
        if u["name"] in L:
            L.remove(u["name"])
        else:
            L.append(u["name"])
        x["re"] = {k: v for k, v in R.items() if v}
    return _chat_edit(request, mid, fn)


@app.delete("/api/chat/{mid}")
def api_chat_delete(mid: int, request: Request):
    adm = _is_admin(request)

    def fn(x, u, r):
        if r["emp_id"] != u["emp_id"] and not adm:
            raise HTTPException(403, "ลบได้เฉพาะข้อความของตัวเอง")
        x.update({"del": True, "text": "", "photos": [], "re": {}, "delBy": "admin" if r["emp_id"] != u["emp_id"] else ""})
        x.pop("reply", None)
    return _chat_edit(request, mid, fn)


@app.post("/api/chat/photo")
async def api_chat_photo(request: Request, file: UploadFile = File(...)):
    """แนบรูปในแชท (อัปโหลดก่อน แล้วส่งชื่อไฟล์ไปพร้อมข้อความ)"""
    _chat_user(request)
    raw = await file.read()
    if len(raw) > 25 * 1024 * 1024:
        raise HTTPException(400, "ไฟล์รูปใหญ่เกินไป")
    month = now().strftime("%Y-%m")
    (UPLOAD_DIR / "chat" / month).mkdir(parents=True, exist_ok=True)
    rel = f"chat/{month}/{uuid.uuid4().hex[:12]}.jpg"
    if not await run_in_threadpool(_store_image, raw, rel):
        raise HTTPException(400, "ไฟล์นี้ไม่ใช่รูปภาพที่รองรับ")
    return {"ok": True, "file": rel, **media_info(rel)}
