@app.delete("/api/submissions/{sid}")
def api_delete(sid: str, pin: str = ""):
    if ADMIN_PIN and pin != ADMIN_PIN:
        raise HTTPException(403, "PIN ไม่ถูกต้อง")
    with db() as con:
        row = con.execute("SELECT round_date, pd_reply, pd_cause, pd_action, pd_by, pd_at FROM submissions WHERE id=?", (sid,)).fetchone()
        if not row:
            raise HTTPException(404, "ไม่พบรายการ")
        files = [r["filename"] for r in con.execute("SELECT filename FROM images WHERE submission_id=?", (sid,))]
        files += (pdr_of(dict(row)).get("photos") or [])  # รูปที่ PD ถ่ายตอนปิดเคส
        con.execute("DELETE FROM images WHERE submission_id=?", (sid,))
        con.execute("DELETE FROM submissions WHERE id=?", (sid,))
    for fn in files:
        _remove_media(fn)
    # ถ้าเป็นรอบที่ปิดไปแล้ว ให้สร้างสไลด์ใหม่
    rd = date.fromisoformat(row["round_date"])
    regen_if_closed(rd)
    return {"ok": True}


