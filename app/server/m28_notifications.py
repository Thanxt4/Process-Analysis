# ---------------------------------------------------------------- การแจ้งเตือน (กระดิ่งมุมขวาบน)
@app.get("/api/notifications")
def api_notifications(request: Request, name: str = "", days: int = Query(14, ge=1, le=60)):
    """ความเคลื่อนไหวล่าสุด: ความคิดเห็น/คำถาม/คำตอบ และเรื่องที่ต้องติดตาม
    mine = เกี่ยวกับชื่อนี้ (คอมเม้นผลตรวจของฉัน · ตอบคำถาม/กระทู้ที่ฉันร่วม · เรื่องที่ฉันเปิดหรือรับผิดชอบ)"""
    me = " ".join(str(_me_name(request, name) or "").split()).lower()
    my_dept = (_me(request) or {}).get("dept", "")
    since = _fu_ms() - days * 86400 * 1000
    same = lambda x: me and " ".join(str(x or "").split()).lower() == me
    tagged = lambda t: bool(me) and ("@" + me) in " ".join(str(t or "").split()).lower()  # มีคนแท็ก @ชื่อของฉัน
    ev = []
    with db() as con:
        cms = _cm_rows(con, "WHERE created_at>=?", (since,))
        tops = {x["id"]: x for x in _cm_rows(con, "WHERE parent IS NULL")}
        allc = _cm_rows(con)
        sids = {x.get("sid") for x in cms if x.get("sid")} | {tops.get(x.get("parent"), {}).get("sid") for x in cms if x.get("parent")}
        insp = {}
        for sid in sids - {None}:
            r = con.execute("SELECT inspector, round_date, status FROM submissions WHERE id=?", (sid,)).fetchone()
            if r:
                insp[sid] = (r["inspector"], r["round_date"], r["status"])
        fus = [x for x in (json.loads(r["data"]) for r in con.execute("SELECT data FROM followups WHERE updated_at>=?", (since,))) if fu_in_fac(x)]
    for x in []:  # เลิกใช้ความคิดเห็นในหน้ากรอกแล้ว (เปลี่ยนเป็นตอบกลับของ PD) → ไม่แจ้งเตือนความคิดเห็นเก่า
        if x.get("deleted") or not item_in_fac(x.get("area_id")):
            continue
        top = tops.get(x.get("parent")) if x.get("parent") else x
        sid = (top or {}).get("sid")
        it = ITEM_MAP.get(x["area_id"], {})
        who, rd, sst = insp.get(sid, ("", x.get("round") or "", ""))
        thread = [c for c in allc if c["id"] == (top or {}).get("id") or c.get("parent") == (top or {}).get("id")]
        reason = ""
        if not same(x["by"]) and tagged(x.get("text")):
            reason = "แท็กคุณในความคิดเห็น"
        elif not same(x["by"]):
            if x.get("parent") and top and same(top["by"]):
                reason = "ตอบคำถามของคุณ" if top.get("question") else "ตอบกลับความคิดเห็นของคุณ"
            elif same(who):
                reason = "ถามในผลตรวจของคุณ" if x.get("question") else "แสดงความคิดเห็นในผลตรวจของคุณ"
            elif x.get("parent") and any(same(c["by"]) for c in thread if c["at"] < x["at"]):
                reason = "ตอบกลับในกระทู้ที่คุณร่วม"
            elif sst == "พบปัญหา":  # ความคิดเห็นในผลตรวจที่พบปัญหา → แจ้งทุกคน
                reason = "ตอบกลับในผลตรวจที่พบปัญหา" if x.get("parent") else "ความคิดเห็นในผลตรวจที่พบปัญหา"
        ev.append({"id": x["id"], "type": "reply" if x.get("parent") else ("question" if x.get("question") else "comment"),
                   "at": x["at"], "by": x["by"], "text": (x["text"] or ("📷 แนบรูป " + str(len(x.get("photos") or [])) + " รูป"))[:160], "area_id": x["area_id"], "sid": sid, "round": rd,
                   "title": f'{it.get("no", "")} {it.get("name", x["area_id"])}'.strip(), "zone": it.get("zone", ""),
                   "mine": bool(reason), "reason": reason, "ng": sst == "พบปัญหา"})
    for f in fus:
        for n in (f.get("notes") or []) + [{"at": f.get("created_at"), "by": f.get("created_by"), "text": "เปิดเรื่องติดตาม", "kind": "open"}]:
            if not n.get("at") or n["at"] < since or n.get("kind") == "pdnote":
                continue
            reason = ""
            if not same(n.get("by")) and tagged(n.get("text")):
                reason = "แท็กคุณในเรื่องที่ต้องติดตาม"
            elif not same(n.get("by")):
                if n.get("kind") == "open" and f.get("dept") and f["dept"] == my_dept:
                    reason = f'{f["dept"]} ต้องตอบสาเหตุและการแก้ไข'
                elif n.get("kind") == "answer" and same(f.get("created_by")):
                    reason = "ตอบสาเหตุและการแก้ไขในผลตรวจของคุณ"
                elif same(f.get("owner")):
                    reason = "มอบหมายให้คุณรับผิดชอบ" if n.get("kind") == "open" else "อัปเดตเรื่องที่คุณรับผิดชอบ"
                elif same(f.get("created_by")):
                    reason = "อัปเดตเรื่องที่คุณเปิดไว้"
            ev.append({"id": f'{f["id"]}:{n["at"]}', "type": "followup", "fid": f["id"], "at": n["at"], "by": n.get("by") or "",
                       "text": ("พบปัญหา · ขอให้ " + f["dept"] + " ตอบสาเหตุและการแก้ไข" if n.get("kind") == "open" and f.get("dept") else n.get("text", ""))[:160],
                       "title": f.get("title", ""), "zone": f.get("zone", ""), "mine": bool(reason), "reason": reason})
    since_iso = datetime.fromtimestamp(since / 1000, tz=now().tzinfo).isoformat(timespec="seconds")
    with db() as con:
        pdr = [dict(r) for r in con.execute(
            "SELECT id, area_id, round_date, inspector, noti_no, case_no, case_code, pd_by, pd_at, pd_reply FROM submissions WHERE pd_at IS NOT NULL AND pd_at<>'' AND pd_at>=?", (since_iso,))]
    for r in pdr:  # ฝ่ายผลิตตอบในผลตรวจที่พบปัญหา → แจ้งผู้ตรวจ (และทุกคนเห็นในรายการ)
        if not item_in_fac(r["area_id"]):
            continue
        it = ITEM_MAP.get(r["area_id"], {})
        try:
            at = int(datetime.fromisoformat(r["pd_at"]).timestamp() * 1000)
        except ValueError:
            continue
        mine = not same(r["pd_by"]) and same(r["inspector"])
        who = pdr_of(r).get("dept") or "PD"  # แผนกของบัญชีที่ปิดเคส (PD / QC)
        ev.append({"id": f'pd:{r["id"]}:{at}', "type": "pdans", "at": at, "by": r["pd_by"] or "",
                   "text": f'{who} ปิดเคส {r["case_code"] or "#" + str(r["case_no"] or "-")}' + (f' · Noti {r["noti_no"]}' if r["noti_no"] else ""),
                   "area_id": r["area_id"], "sid": r["id"], "round": r["round_date"],
                   "title": f'{it.get("no", "")} {it.get("name", r["area_id"])}'.strip(), "zone": it.get("zone", ""),
                   "mine": mine, "reason": (f"{who} ปิดเคสในผลตรวจของคุณ" if who == "QC" else "ฝ่ายผลิต (PD) ปิดเคสในผลตรวจของคุณ") if mine else ("QC ปิดเคส" if who == "QC" else "ฝ่ายผลิต (PD) ปิดเคส"), "ng": True})
    # แจ้งผู้รับแจ้ง / Supervisor ที่ผู้ตรวจระบุไว้ในผลตรวจที่พบปัญหา (เฉพาะที่ชื่อตรงกับบัญชีของฉัน)
    if me:
        with db() as con:
            nrows = [dict(r) for r in con.execute(
                "SELECT id, area_id, round_date, inspector, notify_to, supervisor, created_at, note, case_code FROM submissions "
                "WHERE status='พบปัญหา' AND created_at>=? AND (notify_to<>'' OR supervisor<>'') ORDER BY created_at DESC LIMIT 200", (since_iso,))]
        for r in nrows:
            if not item_in_fac(r["area_id"]):
                continue
            role = "ผู้รับแจ้ง" if same(r["notify_to"]) else "PD Supervisor" if same(r["supervisor"]) else ""
            if not role or same(r["inspector"]):
                continue
            try:
                at = int(datetime.fromisoformat(r["created_at"]).timestamp() * 1000)
            except ValueError:
                continue
            it = ITEM_MAP.get(r["area_id"], {})
            ev.append({"id": f'nt:{r["id"]}', "type": "notify", "at": at, "by": r["inspector"], "text": ((f'เคส {r["case_code"]} · ' if r["case_code"] else "") + (r["note"] or "พบปัญหา"))[:160],
                       "area_id": r["area_id"], "sid": r["id"], "round": r["round_date"],
                       "title": f'{it.get("no", "")} {it.get("name", r["area_id"])}'.strip(), "zone": it.get("zone", ""),
                       "mine": True, "reason": f"คุณเป็น{role}ของปัญหานี้", "ng": True})
    ev += _remind_events(_me(request))
    ev.sort(key=lambda e: -e["at"])
    return {"items": ev[:150], "now": _fu_ms()}


# ---- แจ้งเตือนพื้นที่ที่ยังไม่ส่ง: ก่อนตัดรอบ (ค่าเริ่มต้น 3 ชม. และ 1 ชม.) → แจ้งผู้รับผิดชอบของพื้นที่นั้น
REMIND_HOURS = [h for h in (float(x) for x in (os.environ.get("REMIND_HOURS", "3,1").replace(" ", "").split(",")) if x) if 0 < h < 24]


def _remind_events(u):
    cur = round_of(now())
    _, end = round_window(cur)
    times = sorted({end - timedelta(hours=h) for h in REMIND_HOURS if end - timedelta(hours=h) <= now()})
    if not times:
        return []
    emp = (u or {}).get("emp_id", "")
    st = status_for(cur)
    out = []
    for z in st["zones"]:
        if z.get("deck") == "retort" or z["done"] >= z["total"]:
            continue
        zc = next((x for x in AREAS["zones"] if x.get("id") == z["id"]), {})
        resp = zc.get("resp") or []
        if not resp or emp not in resp:
            continue  # แจ้งเฉพาะผู้รับผิดชอบของพื้นที่นี้ (คนอื่นไม่เห็น)
        left = [it for it in z["items"] if not it.get("extra") and not it.get("checked")]
        names = ", ".join(f'{it.get("no", "")} {it.get("name", "")}'.strip() for it in left[:3]) + (f" และอีก {len(left) - 3} หัวข้อ" if len(left) > 3 else "")
        for t in times:
            hrs = round((end - t).total_seconds() / 3600, 1)
            out.append({"id": f'remind:{z["id"]}:{cur.isoformat()}:{hrs:g}', "type": "remind", "at": int(t.timestamp() * 1000), "by": "ระบบ",
                        "text": f'ยังไม่ได้ส่ง {len(left)} รายการ · ตัดรอบอีก {hrs:g} ชม. ({end.strftime("%H:%M")} น.) · {names}'[:200],
                        "title": f'ยังไม่ได้ส่ง: {z["name"]}', "zone": z["name"], "zid": z["id"], "round": cur.isoformat(),
                        "mine": bool(emp) and emp in resp, "reason": "พื้นที่ที่คุณรับผิดชอบยังไม่ได้ส่ง" if emp in resp else ""})
    return out


