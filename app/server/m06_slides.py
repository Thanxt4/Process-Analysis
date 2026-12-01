# ---------------------------------------------------------------- slides
def slide_path(rd: date, deck: str = "pc") -> Path:
    return SLIDE_DIR / f"{DECKS[deck]['file']}_{rd.isoformat()}.pptx"


def _day_data(rd: date, deck: str):
    data = status_for(rd, deck)
    zone_ids = {z["id"] for z in data["zones"]}
    subs = [x for x in fetch_submissions(rd) if x["zone_id"] in zone_ids]
    return data, subs


def generate_slides(rd: date, deck: str = "pc", order: str = "zone") -> bytes:
    data, subs = _day_data(rd, deck)
    return build_pptx(AREAS["title"], data, subs, UPLOAD_DIR, CUTOFF, report_name=DECKS[deck]["name"], order=order)


def generate_slides_range(start: date, end: date, deck: str = "pc", order: str = "zone") -> bytes:
    """รวมหลายวันเป็นไฟล์เดียว: สิ่งที่พบปัญหาของทุกวันขึ้นก่อน แล้วตามด้วยรายละเอียดของแต่ละวัน"""
    days = [_day_data(start + timedelta(days=i), deck) for i in range((end - start).days + 1)]
    return build_pptx_multi(AREAS["title"], days, UPLOAD_DIR, CUTOFF, report_name=DECKS[deck]["name"], order=order)


_LIVE = {}  # (round, deck) -> (signature, bytes) : ไม่มีข้อมูลเปลี่ยน = ไม่ต้องสร้างสไลด์ใหม่
_LIVE_LOCK = threading.Lock()


def _round_signature(rd: date) -> tuple:
    with db() as con:
        r = con.execute("SELECT COUNT(*), MAX(created_at), MAX(COALESCE(edited_at,'')) FROM submissions WHERE round_date=?",
                        (rd.isoformat(),)).fetchone()
    return tuple(r) + (AREAS_PATH.stat().st_mtime,)


def live_slides(rd: date, deck: str, order: str = "zone") -> bytes:
    sig = _round_signature(rd)
    key = (rd, deck, order)
    hit = _LIVE.get(key)
    if hit and hit[0] == sig:
        return hit[1]
    with _LIVE_LOCK:  # สร้างทีละชุด กันเครื่องทำงานหนักพร้อมกันหลายคำขอ
        hit = _LIVE.get(key)
        if hit and hit[0] == sig:
            return hit[1]
        blob = generate_slides(rd, deck, order)
        if len(_LIVE) > 6:
            _LIVE.clear()
        _LIVE[key] = (sig, blob)
        return blob


def _order(v: str) -> str:
    return "proc" if v == "proc" else "zone"


def archive_round(rd: date):
    for deck in live_decks():
        blob = generate_slides(rd, deck)
        tmp = slide_path(rd, deck).with_suffix(".tmp")
        tmp.write_bytes(blob)
        tmp.replace(slide_path(rd, deck))
    print(f"[cutoff] archived slides for round {rd}", flush=True)


def scheduler_loop():
    """ทุก 30 วินาที: ถ้ารอบก่อนหน้าปิดแล้วแต่ยังไม่มีไฟล์สไลด์ → สร้างเก็บไว้"""
    while True:
        try:
            prev = round_of(now()) - timedelta(days=1)
            if not all(slide_path(prev, d).exists() for d in live_decks()):
                archive_round(prev)
        except Exception as e:  # noqa
            print("[cutoff] error:", e, flush=True)
        _time.sleep(30)


