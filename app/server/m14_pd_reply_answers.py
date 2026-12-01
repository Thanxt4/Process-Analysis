@app.post("/api/submissions/{sid}/pdreply")
async def api_pdreply(sid: str, request: Request):
    """ฝ่ายผลิต (PD) ตอบกลับปัญหา: Containment / Root Cause / Corrective / Preventive / Noti No / Due date + หัวข้อเพิ่มเอง
    ตอบหรือไม่ก็ได้ (ไม่บังคับ) · ส่งว่างทั้งหมด = ลบคำตอบ"""
    u = _me(request)
    if not u:
        raise HTTPException(401, "LOGIN_REQUIRED")
    if u.get("dept") != "PD":
        raise HTTPException(403, "เฉพาะแผนกผลิต (PD) ตอบกลับได้")
    d = await request.json()
    out = {k: _clean(str(d.get(k) or ""))[:2000] for k in PDR_KEYS}
    if out["due"] and not re.match(r"^\d{4}-\d{2}-\d{2}$", out["due"]):
        raise HTTPException(400, "วันที่ Due date ไม่ถูกต้อง")
    ex = []
    for e in (d.get("extra") or [])[:20]:
        k, v = _clean(str((e or {}).get("k") or ""))[:60], _clean(str((e or {}).get("v") or ""))[:2000]
        if k and v:
            ex.append({"k": k, "v": v})
    out["extra"] = ex
    empty = not any(out[k] for k in PDR_KEYS) and not ex
    with db() as con:
        row = con.execute("SELECT * FROM submissions WHERE id=?", (sid,)).fetchone()
        if not row:
            raise HTTPException(404, "ไม่พบผลตรวจนี้")
        if row["status"] != "พบปัญหา":
            raise HTTPException(400, "ตอบกลับได้เฉพาะผลตรวจที่พบปัญหา")
        if not item_in_fac(row["area_id"]):
            raise HTTPException(403, "ผลตรวจนี้อยู่คนละโรงงาน")
        ts = now().isoformat(timespec="seconds")
        if empty:
            out = {}
        else:
            out.update({"by": u["name"], "at": ts})
        con.execute("UPDATE submissions SET pd_reply=?, pd_cause=?, pd_action=?, pd_by=?, pd_at=? WHERE id=?",
                    (json.dumps(out, ensure_ascii=False) if out else "", out.get("rca", ""), out.get("corrective", ""), out.get("by", ""), out.get("at", ""), sid))
    regen_if_closed(date.fromisoformat(row["round_date"]))
    return {"ok": True, "pdr": out}


@app.post("/api/submissions/{sid}/answer")
async def api_answer(sid: str, request: Request):
    """ฝ่ายผลิต (PD) ตอบสาเหตุ/การแก้ไขในผลตรวจที่พบปัญหา · ตอบตามสมัครใจ (ไม่บังคับ ไม่มีสถานะรอ)
    เก็บแยกจากคำตอบของผู้ตรวจ (pd_*) · ส่งข้อความว่าง 2 ช่อง = ลบคำตอบของ PD"""
    u = _me(request)
    if not u:
        raise HTTPException(401, "LOGIN_REQUIRED")
    if u.get("dept") != "PD":
        raise HTTPException(403, "เฉพาะแผนกผลิต (PD) ตอบได้")
    d = await request.json()
    cause, action = _clean(str(d.get("cause") or ""))[:2000], _clean(str(d.get("action") or ""))[:2000]
    with db() as con:
        row = con.execute("SELECT * FROM submissions WHERE id=?", (sid,)).fetchone()
        if not row:
            raise HTTPException(404, "ไม่พบผลตรวจนี้")
        if row["status"] != "พบปัญหา":
            raise HTTPException(400, "ตอบได้เฉพาะผลตรวจที่พบปัญหา")
        if not item_in_fac(row["area_id"]):
            raise HTTPException(403, "ผลตรวจนี้อยู่คนละโรงงาน")
        ts = now().isoformat(timespec="seconds") if (cause or action) else ""
        by = u["name"] if (cause or action) else ""
        con.execute("UPDATE submissions SET pd_cause=?, pd_action=?, pd_by=?, pd_at=? WHERE id=?", (cause, action, by, ts, sid))
        if cause or action:  # มีเรื่องติดตามของผลตรวจนี้อยู่แล้ว → บันทึกความคืบหน้าด้วย (ไม่เปิดเรื่องใหม่)
            for r in con.execute("SELECT id, data FROM followups").fetchall():
                x = json.loads(r["data"])
                if (x.get("src") or {}).get("sid") != sid:
                    continue
                ms = _fu_ms()
                x.setdefault("notes", []).append({"at": ms, "by": u["name"], "kind": "pdnote",
                                                  "text": f"PD ตอบ · สาเหตุ: {cause or '-'} · การแก้ไข: {action or '-'}"[:1000]})
                x["updated_at"], x["updated_by"] = ms, u["name"]
                con.execute("UPDATE followups SET data=?, updated_at=? WHERE id=?", (json.dumps(x, ensure_ascii=False), ms, r["id"]))
    regen_if_closed(date.fromisoformat(row["round_date"]))
    return {"ok": True, "pd_cause": cause, "pd_action": action, "pd_by": by, "pd_at": ts}


@app.delete("/api/submissions/{sid}")
def api_delete(sid: str, pin: str = ""):
    if ADMIN_PIN and pin != ADMIN_PIN:
        raise HTTPException(403, "PIN ไม่ถูกต้อง")
    with db() as con:
        row = con.execute("SELECT round_date FROM submissions WHERE id=?", (sid,)).fetchone()
        if not row:
            raise HTTPException(404, "ไม่พบรายการ")
        files = [r["filename"] for r in con.execute("SELECT filename FROM images WHERE submission_id=?", (sid,))]
        con.execute("DELETE FROM images WHERE submission_id=?", (sid,))
        con.execute("DELETE FROM submissions WHERE id=?", (sid,))
    for fn in files:
        _remove_media(fn)
    # ถ้าเป็นรอบที่ปิดไปแล้ว ให้สร้างสไลด์ใหม่
    rd = date.fromisoformat(row["round_date"])
    regen_if_closed(rd)
    return {"ok": True}


