# ---------------------------------------------------------------- Retort Survey Filling Form (ข้อมูลอุปกรณ์ของหม้อแต่ละใบ)
_SV_KEY = re.compile(r"^[a-z0-9_]{1,40}$")


def _sv_txt(v, n: int) -> str:
    return " ".join(str(v or "").split())[:n]


