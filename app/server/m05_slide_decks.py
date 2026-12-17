# ---------------------------------------------------------------- แยกชุดสไลด์: Process Control / GMP
DECKS = {
    "pc": {"file": "ProcessControl", "name": "Process Control"},
    "gmp": {"file": "GMP", "name": "GMP"},
    "retort": {"file": "RetortAnalysis", "name": "Retort Analysis"},
}


def live_decks():
    """ชุดสไลด์ที่มีพื้นที่ใช้งานอยู่ (Process Control มีเสมอ) — ไม่สร้างไฟล์ว่างให้หัวข้อที่ยังไม่มีพื้นที่"""
    used = {zone_deck(z) for z in AREAS["zones"] if not z.get("hidden")}
    return [d for d in DECKS if d == "pc" or d in used]


def zone_deck(z) -> str:
    """พื้นที่ไหนไปอยู่สไลด์ชุดไหน: กำหนดด้วย "deck" ใน areas.json หรือชื่อพื้นที่ขึ้นต้นด้วย GMP"""
    d = z.get("deck")
    if d in DECKS:
        return d
    return "gmp" if str(z.get("name", "")).strip().upper().startswith("GMP") else "pc"


def status_for(rd: date, deck: Optional[str] = None):
    subs = fetch_submissions(rd)
    by_area = {}
    for s in subs:
        by_area.setdefault(s["area_id"], []).append(s)
    zones = []
    total = done = issues = 0
    for z in zones_for_round(rd.isoformat(), set(by_area)):
        if deck and zone_deck(z) != deck:
            continue
        items = []
        zdone = 0
        for it in z["items"]:
            ss = by_area.get(it["id"], [])
            last = ss[-1] if ss else None
            has_issue = any(x["status"] == "พบปัญหา" for x in ss)
            items.append({
                **it,
                "checked": bool(ss),
                "noact": bool(ss) and all(x["status"] == NO_ACT for x in ss),  # ส่งแล้วแต่ไม่มีกิจกรรมทุกครั้ง
                "pending": any(x["status"] == PENDING for x in ss),  # มีครั้งที่ปัญหาเดิมยังรอแก้ไข
                "count": len(ss),
                "issue": has_issue,
                "last_inspector": last["inspector"] if last else None,
                "last_time": last["created_at"] if last else None,
                # ผลตรวจที่ใช้เปิดเรื่องติดตาม: ครั้งล่าสุดที่พบปัญหา (ถ้ามี) ไม่งั้นครั้งล่าสุด
                "fu_sid": (next((x for x in reversed(ss) if x["status"] == "พบปัญหา"), last) or {}).get("id"),
                "images": sum(len(x["images"]) for x in ss),
            })
            issues += has_issue
            if not it.get("extra") and not it.get("pilot"):  # หัวข้อเพิ่มเติม / ★ ทดลอง ไม่นับรวมในยอด checklist (ไม่ถือว่าขาดตรวจ)
                zdone += bool(ss)
        ztotal = sum(1 for it in items if not it.get("extra") and not it.get("pilot"))
        total += ztotal
        done += zdone
        zones.append({"id": z["id"], "name": z["name"], "owner": z["owner"], "deck": zone_deck(z), "sub": z.get("sub", ""),
                      "done": zdone, "total": ztotal, "items": items})
    start, end = round_window(rd)
    return {
        "round": rd.isoformat(),
        "window": [start.isoformat(), end.isoformat()],
        "closed": now() >= end,
        "total": total, "done": done, "issues": issues,
        "zones": zones,
    }


