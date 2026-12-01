# ---------------------------------------------------------------- time helpers
def now() -> datetime:
    return datetime.now(TZ)


def round_of(dt: datetime) -> date:
    """รอบของเวลา dt: ก่อน 07:00 นับเป็นรอบของเมื่อวาน"""
    return dt.date() - timedelta(days=1) if dt.time() < CUTOFF else dt.date()


def round_window(d: date):
    start = datetime.combine(d, CUTOFF, TZ)
    return start, start + timedelta(days=1)


def parse_round(s: Optional[str]) -> date:
    if not s:
        return round_of(now())
    try:
        return date.fromisoformat(s)
    except ValueError:
        raise HTTPException(400, "รูปแบบวันที่ไม่ถูกต้อง (YYYY-MM-DD)")


