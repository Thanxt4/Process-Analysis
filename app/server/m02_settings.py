# ---------------------------------------------------------------- settings
BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = Path(os.environ.get("DATA_DIR", BASE_DIR.parent / "data"))
UPLOAD_DIR = DATA_DIR / "uploads"
SLIDE_DIR = DATA_DIR / "slides"
DB_PATH = DATA_DIR / "app.db"
# หัวข้อ Checklist ที่ใช้งานจริง: ถ้ามี data\areas.json ใช้ไฟล์นั้น (git pull จะไม่ทับ) · ไม่มี → app\areas.json
AREAS_PATH = Path(os.environ.get("AREAS_FILE") or (DATA_DIR / "areas.json" if (DATA_DIR / "areas.json").exists() else BASE_DIR / "areas.json"))
TZ = ZoneInfo(os.environ.get("TZ_NAME", "Asia/Bangkok"))
_h, _m = os.environ.get("CUTOFF", "07:00").split(":")
CUTOFF = time(int(_h), int(_m))
ADMIN_PIN = os.environ.get("ADMIN_PIN", "").strip()  # ถ้าตั้งไว้ ต้องใส่ PIN ก่อนลบรายการ
# ---- รหัสต่าง ๆ: ไม่เขียนไว้ในโค้ด (โค้ดเป็นสาธารณะ) ----
# ลำดับ: ค่าใน settings_local.bat (environment) → data/pins.txt → ไม่มีทั้งคู่ = สุ่มให้แล้วเขียนลง data/pins.txt
PINS_PATH = DATA_DIR / "pins.txt"
PINS_INFO = {"ADMIN_PASS": "หน้า Admin (/users.html)", "EDIT_PIN": "แก้หัวข้อ Checklist / หัวหน้าเข้าหน้า Retort", "RETORT_PIN": "พนักงานเข้าหน้า Retort",
             "SLIDE_PIN": "สร้าง / ดาวน์โหลดสไลด์", "HACCP_PIN": "แก้แผนผัง HACCP", "SIG_ADMIN_PIN": "จัดการลายเซ็นของบัญชีอื่น",
             "OT_DEL_PIN": "ลบพนักงานออกจากรายชื่อ OT"}


def _load_pins() -> dict:
    env = {k: os.environ.get(k, "").strip() for k in PINS_INFO}
    env["HACCP_PIN"] = env["HACCP_PIN"] or os.environ.get("PDR_PIN", "").strip()  # PDR_PIN = ชื่อเดิม
    raw = b""
    if PINS_PATH.exists():
        raw = PINS_PATH.read_bytes()
    try:
        text = raw.decode("utf-8-sig")
    except UnicodeDecodeError:  # Notepad รุ่นเก่าบันทึกเป็น ANSI (ไทย)
        text = raw.decode("cp874", errors="replace")
    saved = {}
    for ln in text.splitlines():
        k, sep, v = ln.partition("=")
        if sep and k.strip() in PINS_INFO and v.strip():
            saved[k.strip()] = v.strip()
    new = {k: (secrets.token_urlsafe(9) if k == "ADMIN_PASS" else f"{secrets.randbelow(900000) + 100000}")
           for k in PINS_INFO if not env[k] and k not in saved and not (k == "RETORT_PIN" and "RETORT_PIN" in os.environ)}
    if new:  # เขียนเฉพาะตัวที่ยังไม่มี · ของเดิมในไฟล์ไม่แตะ
        saved.update(new)
        out = ["# รหัสของระบบ - แก้เลขหลังเครื่องหมาย = ได้เลย แล้วรัน pm2_restart.bat",
               "# เก็บไว้ในเครื่องนี้เท่านั้น ห้ามส่งต่อหรือเอาขึ้น GitHub", ""]
        for k, info in PINS_INFO.items():
            if k in saved:
                out += [f"# {info}", f"{k}={saved[k]}", ""]
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        tmp = PINS_PATH.with_suffix(".tmp")
        tmp.write_text("\r\n".join(out), encoding="utf-8-sig", newline="")
        os.replace(tmp, PINS_PATH)
        print(f"[รหัส] สุ่มรหัสใหม่ให้ {len(new)} รายการ: {', '.join(new)} · ดู/แก้ได้ที่ {PINS_PATH}", flush=True)
    return {k: env[k] or saved.get(k, "") for k in PINS_INFO}


PINS = _load_pins()
EDIT_PIN = PINS["EDIT_PIN"]  # รหัสสำหรับแก้ไขหัวข้อ Checklist
SLIDE_PIN = PINS["SLIDE_PIN"]  # รหัสก่อน Generate / ดาวน์โหลดสไลด์
MAX_IMAGES = int(os.environ.get("MAX_IMAGES", "8"))      # รูปสูงสุดต่อ 1 สไลด์
MAX_PAGES = int(os.environ.get("MAX_PAGES", "15"))       # สไลด์สูงสุดต่อ 1 การตรวจ
MAX_VIDEO_SEC = float(os.environ.get("MAX_VIDEO_SEC", "15"))   # ความยาววิดีโอสูงสุด (วินาที)
MAX_VIDEO_MB = float(os.environ.get("MAX_VIDEO_MB", "80"))     # ขนาดไฟล์วิดีโอสูงสุด
VIDEO_EXT = {".mp4", ".mov", ".m4v", ".webm", ".3gp"}
BACKDATE_DAYS = int(os.environ.get("BACKDATE_DAYS", "7"))      # ส่ง/แก้ไขย้อนหลังได้กี่วัน
ACCESS_CODE = os.environ.get("ACCESS_CODE", "").strip()  # ว่าง = ไม่ต้องใส่รหัสเข้าเว็บ          # รหัสเข้าเว็บ (แนะนำให้ตั้งเมื่อเปิดเป็นสาธารณะ)
ACCESS_TOKEN = hashlib.sha256(("pc:" + ACCESS_CODE).encode()).hexdigest() if ACCESS_CODE else ""
MAX_SIDE = int(os.environ.get("IMAGE_MAX_SIDE", "1600"))
THUMB_SIDE = int(os.environ.get("THUMB_SIDE", "360"))           # ขนาดรูปย่อที่ใช้แสดงในรายการ
ROUNDS_LIMIT = int(os.environ.get("ROUNDS_LIMIT", "60"))         # แท็บสไลด์แสดงย้อนหลังกี่วัน
ARCHIVE_DIR = Path(os.environ.get("ARCHIVE_DIR", "").strip() or (DATA_DIR / "archive_uploads"))

mimetypes.add_type("application/manifest+json", ".webmanifest")
mimetypes.add_type("text/javascript", ".js")
mimetypes.add_type("font/woff", ".woff")
mimetypes.add_type("font/woff2", ".woff2")

for d in (UPLOAD_DIR, SLIDE_DIR):
    d.mkdir(parents=True, exist_ok=True)


CUSTOMERS = ("Weruva", "Smucker", "MARS")  # ลูกค้าที่เลือกให้แต่ละ Checklist ได้ (เลือกได้หลายลูกค้า)
BOTH_CUST = "both"  # Checklist ที่ใช้กับทั้งสองลูกค้า (ไม่ระบุ = ไม่มีลูกค้า)
CUST_FILTERS = CUSTOMERS + ("any", "none")


def _cust_list(v) -> list:
    """ค่า cust ของหัวข้อ → รายชื่อลูกค้า: both = Weruva + Smucker (ค่าเดิม) · หลายลูกค้าคั่นด้วย ,"""
    v = str(v or "").strip()
    if v == BOTH_CUST:
        return ["Weruva", "Smucker"]
    got = {x.strip().upper() for x in v.split(",") if x.strip()}
    return [c for c in CUSTOMERS if c.upper() in got]


def _cust_norm(v) -> str:
    L = _cust_list(v)
    return BOTH_CUST if L == ["Weruva", "Smucker"] else ",".join(L)  # ตัวเลือกลูกค้าใน Dashboard: any = ลูกค้าทั้งหมด · none = ไม่มีลูกค้า
NO_ACT = "ไม่มีกิจกรรม"  # ผลการตรวจแบบที่ 3: ไปตรวจแล้วแต่จุดนั้นไม่มีกิจกรรม → ไม่นับในกราฟ/การวิเคราะห์
PENDING = "รอแก้ไข"  # ผลการตรวจแบบที่ 4: ปัญหาเดิมยังรอแก้ไข → นับว่าตรวจแล้ว แต่ไม่ออกเลขเคส/ไม่นับเป็นครั้งที่พบปัญหาใหม่
STATUSES = ("ปกติ", "พบปัญหา", NO_ACT, PENDING)


# ---- โรงงาน (สังกัด): แต่ละโรงงานมี Checklist ของตัวเอง · สมาชิกเดิม/พื้นที่เดิม = ITC-SK
FACTORIES = ("ITC-SK", "ITC-SS")
FAC_DEFAULT = "ITC-SK"
_CUR_FAC = contextvars.ContextVar("cur_fac", default=FAC_DEFAULT)  # โรงงานของผู้ใช้ที่เรียกอยู่ (ตั้งใน middleware)


def cur_fac() -> str:
    return _CUR_FAC.get()


def zone_fac(z) -> str:
    return z.get("factory") or FAC_DEFAULT


def fac_zones():
    """พื้นที่ทั้งหมด (รวมที่ลบแล้ว) ของโรงงานผู้ใช้ปัจจุบัน"""
    f = cur_fac()
    return [z for z in AREAS["zones"] if zone_fac(z) == f]


def item_in_fac(aid) -> bool:
    return (ITEM_MAP.get(aid) or {}).get("factory", FAC_DEFAULT) == cur_fac()


def fu_in_fac(x) -> bool:
    """เรื่องที่ต้องติดตาม: ของโรงงานไหน (เรื่องเดิมที่ไม่ได้ระบุ = ITC-SK)"""
    return (x.get("factory") or FAC_DEFAULT) == cur_fac()


def load_areas():
    with open(AREAS_PATH, encoding="utf-8") as f:
        cfg = json.load(f)
    item_map = {}
    for z in cfg["zones"]:
        for it in z["items"]:
            item_map[it["id"]] = {**it, "zone_id": z["id"], "zone": z["name"], "owner": z["owner"], "factory": zone_fac(z)}
    return cfg, item_map


AREAS, ITEM_MAP = load_areas()


# ป้ายบอกว่ารายการตรวจอยู่ในกระบวนการไหน (เลือกได้ในหน้าแก้ไขหัวข้อ) — แก้รายการได้ที่ "process_tags" ใน areas.json
DEFAULT_PROCESS_TAGS = ["จุดเตรียม", "ห้องเย็น1", "บรรจุ", "Seam & Seal", "เรียงสินค้าเข้าฆ่าเชื้อ", "Retort", "Store", "อิ้ง", "ห้องเคมี", "Rawmat", "Warehouse"]
# ชื่อป้ายเดิม → ชื่อใหม่ (v3: Retort&Store แยกเป็น Retort / Store · หัวข้อเดิมไปอยู่ Retort ก่อน แล้วเปลี่ยนเป็น Store เองในหน้าแก้ไขหัวข้อ)
PROC_RENAME_V3 = {"ห้องเย็น": "ห้องเย็น1", "ห้องอิ้ง": "อิ้ง", "Retort&Store": "Retort"}


def process_tags():
    t = AREAS.get("process_tags")
    return t if isinstance(t, list) and t else DEFAULT_PROCESS_TAGS


def visible_zones():
    """พื้นที่/รายการที่ใช้งานอยู่ (ไม่รวมที่ถูกลบ = hidden) — ของที่ลบยังเก็บไว้ให้ข้อมูลย้อนหลังอ่านชื่อได้"""
    out = []
    for z in fac_zones():
        if z.get("hidden"):
            continue
        zz = {k: v for k, v in z.items() if k != "resp"}  # ผู้รับผิดชอบ = ข้อมูลหลังบ้าน (หน้างานไม่เห็น)
        out.append({**zz, "deck": zone_deck(z), "items": [it for it in z["items"] if not it.get("hidden")]})
    return out


def item_active(it, rd: str, checked: bool) -> bool:
    """รายการนี้นับอยู่ใน Checklist ของรอบ rd หรือไม่ (ใช้ % ย้อนหลังตามรายการที่มีจริงในวันนั้น)
    - added   = รอบที่เพิ่มรายการ: ก่อนหน้านั้นไม่นับ / รอบที่เพิ่ม นับเฉพาะถ้ามีคนตรวจ
    - removed = รอบที่ลบรายการ: หลังจากนั้นไม่นับ / รอบที่ลบ นับเฉพาะถ้ามีคนตรวจ"""
    a, r = it.get("added"), it.get("removed")
    # ช่วงที่ซ่อนหัวข้อไว้ (offs = [[ตั้งแต่, ถึง]] · ถึง ว่าง = ยังซ่อนอยู่): ไม่นับ เว้นแต่มีคนตรวจ
    if any(rd >= f and (not t or rd <= t) for f, t in (it.get("offs") or [])):
        return checked
    if it.get("hidden") is not True and a and rd == a and rd >= round_of(now()).isoformat():
        return True  # รอบปัจจุบัน: รายการที่เพิ่งเพิ่มต้องแสดงในฟอร์มทันที
    if a and (rd < a or (rd == a and not checked)):
        return False
    if r and (rd > r or (rd == r and not checked)):
        return False
    if it.get("hidden") and not r and not it.get("paused"):
        return checked
    return True


def item_off_reason(it, rd: str) -> str:
    """หัวข้อที่หน้าแก้ไขแสดงอยู่ แต่ไม่ขึ้นในฟอร์มรอบ rd เพราะอะไร (ว่าง = แสดงปกติ)"""
    if item_active(it, rd, False):
        return ""
    a, r = it.get("added"), it.get("removed")
    if any(rd >= f and (not t or rd <= t) for f, t in (it.get("offs") or [])):
        return "อยู่ในช่วงซ่อนหัวข้อ" + ("" if it.get("paused") else " (ค้างจากการซ่อนครั้งก่อน)")
    if a and rd < a:
        return f"วันที่เพิ่มหัวข้อ ({a}) อยู่หลังวันนี้"
    if r and rd > r:
        return f"ถูกบันทึกว่าลบไปแล้ว ({r})"
    if it.get("hidden"):
        return "ถูกซ่อน"
    return "ไม่ทราบสาเหตุ"


def _heal_items(items, cur_rd: str) -> int:
    """หัวข้อที่ไม่ได้ซ่อนและไม่ได้ลบ แต่มีสถานะค้าง (ช่วงซ่อนที่ยังไม่ปิด / วันลบ / วันเพิ่มในอนาคต) → แก้ให้แสดงตามปกติ"""
    n = 0
    y = (date.fromisoformat(cur_rd) - timedelta(days=1)).isoformat()
    for it in items:
        if it.get("hidden") or it.get("paused") or it.get("extra"):
            continue
        ch = False
        offs = [list(x) for x in (it.get("offs") or []) if isinstance(x, (list, tuple)) and len(x) == 2]
        if offs and not offs[-1][1]:
            if y < offs[-1][0]:
                offs.pop()
            else:
                offs[-1][1] = y
            ch = True
        if ch:
            if offs:
                it["offs"] = offs
            else:
                it.pop("offs", None)
        if it.get("removed"):
            it.pop("removed", None)
            ch = True
        if it.get("added") and it["added"] > cur_rd:
            it["added"] = cur_rd
            ch = True
        n += ch
    return n


def _migrate_heal_items():
    """ทุกครั้งที่เปิดเซิร์ฟเวอร์: ซ่อมหัวข้อที่สถานะค้าง จนไม่ขึ้นในฟอร์มทั้งที่ไม่ได้ซ่อน/ลบ"""
    global AREAS, ITEM_MAP
    cur = round_of(now()).isoformat()
    n = sum(_heal_items(z["items"], cur) for z in AREAS["zones"] if not z.get("hidden"))
    if n:
        print(f"[areas] ซ่อมหัวข้อที่ไม่ขึ้นในฟอร์ม {n} หัวข้อ", flush=True)
        _save_areas(AREAS, "heal_items")
        AREAS, ITEM_MAP = load_areas()


def zones_for_round(rd: str, checked_ids: set):
    """โครงสร้าง Checklist ตามที่เป็นในรอบ rd"""
    out = []
    for z in fac_zones():
        items = [it for it in z["items"] if item_active(it, rd, it["id"] in checked_ids)]
        if not items or (z.get("hidden") and not any(it["id"] in checked_ids for it in items)):
            continue
        out.append({**z, "items": items})
    return out


GMP_DEFAULT_AREAS = ["PF1", "PF2", "CS", "โรงเนื้อ", "WH"]


def _migrate_gmp_areas():
    """ครั้งเดียว: เปลี่ยน GMP จากพื้นที่เดียว เป็นกลุ่มที่มีหลายพื้นที่ (PF1, PF2, CS, โรงเนื้อ, WH) แต่ละพื้นที่มี checklist ของตัวเอง
    พื้นที่ GMP เดิมถูกซ่อนไว้ (ข้อมูลย้อนหลังยังอยู่ครบ)"""
    global AREAS, ITEM_MAP
    if AREAS.get("gmp_groups"):
        return
    cur = round_of(now()).isoformat()
    zones = AREAS["zones"]
    old = [z for z in zones if not z.get("hidden") and zone_deck(z) == "gmp"]
    if any(sum(1 for i in z["items"] if not i.get("hidden") and not i.get("extra")) > 1 for z in old):
        AREAS["gmp_groups"] = True  # มีพื้นที่ GMP แบบหลายรายการอยู่แล้ว ไม่ต้องย้าย
    else:
        used = {z["id"] for z in zones} | {i["id"] for z in zones for i in z["items"]}

        def nid(prefix):
            while True:
                i = prefix + uuid.uuid4().hex[:6]
                if i not in used:
                    used.add(i)
                    return i
        first = next((i["name"] for z in old for i in z["items"] if not i.get("extra")),
                     "GMP - ตรวจทั่วไป (ความสะอาด, พฤติกรรมพนักงาน, สุขลักษณะ)")
        owner = old[0].get("owner", "") if old else ""
        for z in old:
            z["hidden"] = True
            z["items"] = [{**i, "removed": i.get("removed") or cur} if not i.get("hidden") else i for i in z["items"]]
        for name in GMP_DEFAULT_AREAS:
            zones.append({"id": nid("Z"), "name": name, "owner": owner, "deck": "gmp", "items": [
                {"id": nid("A"), "no": 1, "name": first, "added": cur},
                {"id": nid("X"), "no": "+", "name": "หัวข้อเพิ่มเติม (นอกเหนือ Checklist)", "extra": True, "free": True,
                 "added": cur}]})
        AREAS["gmp_groups"] = True
    _save_areas(AREAS, "before_gmp_groups")
    AREAS, ITEM_MAP = load_areas()
    print("[areas] GMP แยกเป็นหลายพื้นที่แล้ว", flush=True)


WH_POINTS = ["WH1", "WH5", "WH6", "WH7", "WH15", "WH16"]


def _migrate_wh_points():
    """ครั้งเดียว: แยกพื้นที่ GMP "WH" เป็นจุดย่อย WH1, WH5, WH6, WH7, WH15, WH16 (กลุ่มย่อย "WH")
    แต่ละจุดได้รายการตรวจชุดเดียวกับ WH เดิม · พื้นที่ WH เดิมถูกซ่อน (ข้อมูลย้อนหลังยังอยู่ครบ)"""
    global AREAS, ITEM_MAP
    if AREAS.get("wh_points"):
        return
    zones = AREAS["zones"]
    old = next((z for z in zones if not z.get("hidden") and zone_deck(z) == "gmp"
                and str(z.get("name", "")).strip().upper() == "WH"), None)
    AREAS["wh_points"] = True
    if old is not None and not any(z.get("sub") == "WH" for z in zones):
        cur = round_of(now()).isoformat()
        used = {z["id"] for z in zones} | {i["id"] for z in zones for i in z["items"]}

        def nid(prefix):
            while True:
                i = prefix + uuid.uuid4().hex[:6]
                if i not in used:
                    used.add(i)
                    return i
        base = [i for i in old["items"] if not i.get("hidden") and not i.get("extra")]
        new_zones = []
        for name in WH_POINTS:
            items = [{k: v for k, v in i.items() if k not in ("id", "added", "removed", "hidden")} | {"id": nid("A"), "added": cur}
                     for i in base]
            items.append({"id": nid("X"), "no": "+", "name": "หัวข้อเพิ่มเติม (นอกเหนือ Checklist)", "extra": True, "free": True,
                          "added": cur})
            new_zones.append({"id": nid("Z"), "name": name, "owner": old.get("owner", ""), "deck": "gmp", "sub": "WH",
                              "items": items})
        old["hidden"] = True
        old["items"] = [{**i, "removed": i.get("removed") or cur} if not i.get("hidden") else i for i in old["items"]]
        pos = zones.index(old)
        zones[pos + 1:pos + 1] = new_zones
        print("[areas] แยก GMP WH เป็น " + ", ".join(WH_POINTS), flush=True)
    _save_areas(AREAS, "wh_points")
    AREAS, ITEM_MAP = load_areas()


DELAY_ROOMS = ["Chill3", "Chill4", "Chill5", "Chill2", "Chill6", "Ante", "CSR3"]


def _migrate_delay_qty():
    """ครั้งเดียว: หัวข้อ "วัตถุดิบ Delay ห้องเย็น ..." ให้มีช่องกรอกจำนวนคันแยกตามห้อง (ตั้งชื่อห้องได้ในหน้าแก้ไขหัวข้อ)"""
    global AREAS, ITEM_MAP
    if AREAS.get("delay_qty") and AREAS.get("delay_rooms"):
        return
    AREAS["delay_qty"] = AREAS["delay_rooms"] = True
    n = 0
    for z in AREAS["zones"]:
        for it in z["items"]:
            nm = str(it.get("name", "")).lower()
            if it.get("extra") or "delay" not in nm or "ห้องเย็น" not in nm:
                continue
            q = it.get("qty") or {"unit": "คัน", "label": "วัตถุดิบ Delay", "rooms": []}
            if not q.get("rooms"):  # ใส่ห้องเริ่มต้น (แก้ไขได้ในหน้าแก้ไขหัวข้อ)
                q["rooms"] = list(DELAY_ROOMS)
            it["qty"] = q
            n += 1
    print(f"[areas] ช่องนับจำนวนคัน (Delay) {n} หัวข้อ · ห้อง: " + ", ".join(DELAY_ROOMS), flush=True)
    _save_areas(AREAS, "delay_qty")
    AREAS, ITEM_MAP = load_areas()


# ลูกค้าของแต่ละหัวข้อ (รายการจากหน้างาน 6 พ.ย. 2569) · หัวข้ออื่นใน Process Control / GMP = ไม่มีลูกค้า
# (deck, ชื่อพื้นที่, เลขที่, ชื่อหัวข้อขึ้นต้นด้วย, ลูกค้า)  both = Weruva, Smucker
CUST_SEED = [
    ("pc", "PF2", 5, "สุ่มตรวจสอบการปั่นผสมสารละลาย", "Weruva"),
    ("pc", "PF1 - จุดเตรียม", 37, "ลานเขียว จุด Tomra", "both"),
    ("pc", "PF1 - จุดเตรียม", 66, "จุดล้างถาด", "both"),
    ("pc", "PF1 - บรรจุ", 40, "สุ่มตรวจสอบการปั่นผสมสารละลาย", "both"),
    ("pc", "PF1 - บรรจุ", 47, "การชั่งน้ำหนัก/เคาะ/กวาดของบรรจุ", "both"),
    ("pc", "PF1 - บรรจุ", 48, "การคลุกผสม", "both"),
    ("pc", "PF1 - บรรจุ", 55, "ห้องเคมี PF1", "both"),
    ("pc", "PF1 - บรรจุ", 73, "รายงาน Delay Time", "both"),
    ("pc", "ห้องเย็น PF1", 74, "สุ่มดูเปลือกฟักทอง", "Weruva"),
    ("pc", "ห้องเย็น PF1", 82, "จุดเตรียมผัก", "Weruva"),
    ("pc", "ห้องเย็น PF1", 84, "ตรวจสอบวัตถุดิบห้อง CSR3", "Weruva"),
    ("gmp", "PF1", 2, "พื้นที่เตรียมการผลิต - ตรวจสอบความสะอาด", "both"),
    ("gmp", "PF1", 3, "พื้นที่เตรียมการผลิต - พนักงานที่ปฏิบัติงาน", "both"),
    ("gmp", "PF1", 6, "ไลน์บรรจุ - พนักงานที่ปฏิบัติงาน", "both"),
    ("gmp", "PF1", 8, "ไลน์บรรจุ - ตรวจสอบความสะอาด", "both"),
    ("gmp", "PF1", 9, "ไลน์บรรจุ - เศษตกพื้น", "Weruva"),
    ("gmp", "PF1", 12, "ห้องเคมี - ตรวจสอบความสะอาด", "both"),
    ("gmp", "PF1", 14, "ห้องเคมี - การตัดกระสอบ", "both"),
    ("gmp", "PF2", 2, "พื้นที่เตรียมการผลิต - ตรวจสอบความสะอาด", "Smucker"),
    ("gmp", "PF2", 8, "ไลน์บรรจุ - ตรวจสอบความสะอาด", "Weruva"),
    ("gmp", "PF2", 9, "ไลน์บรรจุ - เศษตกพื้น", "Weruva"),
]


def _migrate_cust_list():
    """ครั้งเดียว: ตั้งลูกค้าของหัวข้อ Process Control / GMP ตาม CUST_SEED · หัวข้ออื่น = ไม่มีลูกค้า
    จับคู่ด้วย ชื่อพื้นที่ + เลขที่ และตรวจชื่อหัวข้อ (ถ้าเลขที่ไม่ตรงชื่อ หาจากชื่อในพื้นที่เดียวกัน) · หลังจากนี้แก้ได้ที่หน้าแก้ไขหัวข้อ"""
    global AREAS, ITEM_MAP
    if AREAS.get("cust_seed_v1"):
        return
    norm = lambda t: " ".join(str(t or "").split())
    live = [z for z in AREAS["zones"] if not z.get("hidden") and (z.get("deck") or zone_deck(z)) in ("pc", "gmp")]
    want, missing = {}, []
    for deck, zname, no, prefix, cust in CUST_SEED:
        zs = [z for z in live if (z.get("deck") or zone_deck(z)) == deck and norm(z.get("name")) == zname]
        items = [it for z in zs for it in z["items"] if not it.get("extra") and not it.get("hidden")]
        one = lambda c: c[0] if len(c) == 1 else None
        hit = next((it for it in items if str(it.get("no")) == str(no) and norm(it.get("name")).startswith(prefix)), None) \
            or one([it for it in items if norm(it.get("name")).startswith(prefix)]) \
            or one([it for it in items if str(it.get("no")) == str(no)])
        if hit:
            want[id(hit)] = cust
        else:
            missing.append(f"{deck.upper()} {zname} #{no}")
    n = 0
    for z in live:
        for it in z["items"]:
            if it.get("extra"):
                continue
            c = want.get(id(it))
            if c:
                it["cust"] = c
                n += 1
            else:
                it.pop("cust", None)
    AREAS["cust_seed_v1"] = True
    print(f"[areas] ตั้งลูกค้าตามรายการ {n}/{len(CUST_SEED)} หัวข้อ · ที่เหลือ = ไม่มีลูกค้า"
          + (f" · หาไม่พบ: {', '.join(missing)}" if missing else ""), flush=True)
    _save_areas(AREAS, "cust_seed")
    AREAS, ITEM_MAP = load_areas()


# หัวข้อ Checklist ใหม่ (★ ทดลองใช้ · ยังไม่นับใน % ของ Dashboard = pilot) — เพิ่มครั้งเดียวตอนเปิดเซิร์ฟเวอร์
# (deck, ชื่อพื้นที่, เลขที่, ชื่อหัวข้อ, ลูกค้า)
NEW_ITEMS_V1 = [
    ("pc", "PF2", 97, "ตรวจสภาพอุปกรณ์สัมผัสอาหาร จุด Block cutter / Steam tunnel (พลั่ว ถาด ปะเก็น) และนับเครื่องมือหลังซ่อม", "Smucker"),
    ("pc", "PF2", 98, "ทวนสอบบันทึก: ค่าที่บันทึกตรงกับเครื่อง (steamer), หน่วยตาชั่ง, อุณหภูมิ gravy / chunk ครบทุกจุด", "both"),
    ("pc", "PF1 - จุดเตรียม", 96, "สภาพอุปกรณ์ไลน์ red meat: guide Metal detector, safety holder เครื่อง flaker, ปะเก็นฝา mixer", "Weruva"),
    ("pc", "PF1 - บรรจุ", 95, "ตรวจรอยเชื่อม/สภาพอุปกรณ์สัมผัสอาหาร (กรวยบรรจุ ตะแกรงเครื่องผสม gravy) ก่อน-หลังผลิต และนับเครื่องมือหลังซ่อม", "Smucker"),
    ("gmp", "PF1", 16, "พื้นที่เตรียมการผลิต - วัสดุลอก/หลุดเหนือโซนผลิตภัณฑ์ (สติกเกอร์ tag เทป ซิลิโคน สนิม สีลอก)", "both"),
    ("gmp", "PF1", 17, "ไลน์บรรจุ - วัสดุลอก/หลุดเหนือโซนผลิตภัณฑ์ (สติกเกอร์ tag เทป ซิลิโคน สนิม สีลอก)", "both"),
    ("gmp", "PF1", 18, "ห้องเคมี - วัสดุลอก/หลุด และสภาพถุง/ภาชนะเคมี (ไม่ขาด ไม่รั่ว)", "both"),
    ("gmp", "PF1", 19, "น้ำ condensate / น้ำหยดเหนือผลิตภัณฑ์ (ฝ้า ท่อแอร์ fan coil) และรถเข็น RM มีหลังคาคลุม", "both"),
    ("gmp", "PF1", 20, "ผนัง / ฝ้า / ประตู ไม่มีคราบดำหรือรา ไม่ชำรุด", "both"),
    ("gmp", "PF1", 21, "แมลง/สัตว์พาหะในจุดเสี่ยง และที่ดักแมลงมีบันทึกการตรวจ", "both"),
    ("gmp", "PF2", 15, "พื้นที่เตรียมการผลิต - วัสดุลอก/หลุดเหนือโซนผลิตภัณฑ์ (สติกเกอร์ tag เทป ซิลิโคน สนิม สีลอก)", "Smucker"),
    ("gmp", "PF2", 16, "ไลน์บรรจุ - วัสดุลอก/หลุดเหนือโซนผลิตภัณฑ์ (สติกเกอร์ tag เทป ซิลิโคน สนิม สีลอก)", "Weruva"),
    ("gmp", "PF2", 17, "น้ำ condensate / น้ำหยดเหนือผลิตภัณฑ์ (ฝ้า ท่อ hopper)", "Smucker"),
    ("gmp", "PF2", 18, "ผนัง / ฝ้า / ประตู ไม่มีคราบดำหรือรา ไม่ชำรุด", "Smucker"),
]


def _migrate_new_items_v1():
    """ครั้งเดียว: เพิ่มหัวข้อ Checklist ใหม่ตาม NEW_ITEMS_V1 (ไม่เพิ่มซ้ำถ้ามีหัวข้อชื่อเดียวกันในพื้นที่นั้นแล้ว)
    หัวข้อใหม่ติดป้าย pilot = แสดงใน Dashboard แต่ยังไม่นับใน % (เปิดให้นับได้ที่หน้าแก้ไขหัวข้อ)"""
    global AREAS, ITEM_MAP
    if AREAS.get("new_items_v1"):
        return
    norm = lambda t: " ".join(str(t or "").split())
    used = {z["id"] for z in AREAS["zones"]} | {it["id"] for z in AREAS["zones"] for it in z["items"]}
    rd = round_of(now()).isoformat()
    added, missing = 0, []
    for deck, zname, no, name, cust in NEW_ITEMS_V1:
        z = next((z for z in AREAS["zones"] if not z.get("hidden") and (z.get("deck") or zone_deck(z)) == deck and norm(z.get("name")) == zname), None)
        if not z:
            missing.append(f"{deck.upper()} {zname}")
            continue
        if any(not it.get("hidden") and norm(it.get("name")) == norm(name) for it in z["items"]):
            continue  # มีแล้ว
        iid = "A" + uuid.uuid4().hex[:6]
        while iid in used:
            iid = "A" + uuid.uuid4().hex[:6]
        used.add(iid)
        it = {"id": iid, "no": no, "name": name, "added": rd, "pilot": True}
        if cust in CUSTOMERS or cust == BOTH_CUST:
            it["cust"] = cust
        pos = next((i for i, x in enumerate(z["items"]) if x.get("extra")), len(z["items"]))  # ก่อน "หัวข้อเพิ่มเติม"
        z["items"].insert(pos, it)
        added += 1
    AREAS["new_items_v1"] = True
    print(f"[areas] เพิ่มหัวข้อใหม่ {added}/{len(NEW_ITEMS_V1)} หัวข้อ (★ ยังไม่นับใน % ของ Dashboard)"
          + (f" · ไม่พบพื้นที่: {', '.join(missing)}" if missing else ""), flush=True)
    _save_areas(AREAS, "new_items_v1")
    AREAS, ITEM_MAP = load_areas()


def _proc_sort_items(items, order):
    """เรียงหัวข้อในพื้นที่ตามลำดับกระบวนการ (หัวข้อในกระบวนการเดียวกันคงลำดับเดิม · ไม่มีป้ายไว้ท้าย · หัวข้อเพิ่มเติมไว้ท้ายสุด)"""
    rank = {p: i for i, p in enumerate(order)}
    key = lambda it: (2, 0) if it.get("extra") else (0, rank[it["proc"]]) if it.get("proc") in rank else (1, 0)
    return sorted(items, key=key)  # sorted() คงลำดับเดิมของตัวที่ key เท่ากัน


def _migrate_proc_order_v1():
    """ครั้งเดียว: ลำดับกระบวนการ Rawmat → จุดเตรียม → ห้องเย็น → ห้องเคมี → บรรจุ → ห้องอิ้ง → Retort&Store → Warehouse
    แล้วเรียงหัวข้อในแต่ละพื้นที่ตามลำดับนี้ (สำรองไฟล์ก่อนบันทึก)"""
    global AREAS, ITEM_MAP
    if AREAS.get("proc_order_v1"):
        return
    cur = AREAS.get("process_tags") if isinstance(AREAS.get("process_tags"), list) else None
    if cur:  # เคยตั้งรายการเอง: ใช้ลำดับใหม่ แล้วต่อด้วยป้ายที่ตั้งเองเพิ่ม
        AREAS["process_tags"] = DEFAULT_PROCESS_TAGS + [t for t in cur if t not in DEFAULT_PROCESS_TAGS]
    order = process_tags()
    moved = 0
    for z in AREAS["zones"]:
        new = _proc_sort_items(z["items"], order)
        moved += sum(1 for a, b in zip(z["items"], new) if a is not b)
        z["items"] = new
    AREAS["proc_order_v1"] = True
    print(f"[areas] เรียงหัวข้อตามกระบวนการ ({' → '.join(order)}) · ย้ายตำแหน่ง {moved} หัวข้อ", flush=True)
    _save_areas(AREAS, "proc_order_v1")
    AREAS, ITEM_MAP = load_areas()


def _migrate_proc_order_v2():
    """ครั้งเดียว: ลำดับกระบวนการใหม่ จุดเตรียม → ห้องเย็น → บรรจุ → Retort&Store → ห้องอิ้ง → ห้องเคมี (Rawmat หน้าสุด · Warehouse ท้าย)
    ทั้ง GMP และ Process Control · เรียงหัวข้อในแต่ละพื้นที่ใหม่ตามลำดับนี้ (สำรองไฟล์ก่อนบันทึก)"""
    global AREAS, ITEM_MAP
    if AREAS.get("proc_order_v2"):
        return
    cur = AREAS.get("process_tags") if isinstance(AREAS.get("process_tags"), list) else None
    if cur:  # ป้ายที่ตั้งเองเพิ่ม → ต่อท้ายตามลำดับเดิม
        AREAS["process_tags"] = DEFAULT_PROCESS_TAGS + [t for t in cur if t not in DEFAULT_PROCESS_TAGS]
    order = process_tags()
    moved = 0
    for z in AREAS["zones"]:
        new = _proc_sort_items(z["items"], order)
        moved += sum(1 for a, b in zip(z["items"], new) if a is not b)
        z["items"] = new
    AREAS["proc_order_v2"] = True
    print(f"[areas] เรียงหัวข้อตามกระบวนการ v2 ({' → '.join(order)}) · ย้ายตำแหน่ง {moved} หัวข้อ", flush=True)
    _save_areas(AREAS, "proc_order_v2")
    AREAS, ITEM_MAP = load_areas()


def _migrate_proc_order_v3():
    """ครั้งเดียว: ป้ายกระบวนการชุดใหม่ จุดเตรียม → ห้องเย็น1 → บรรจุ → Seam & Seal → เรียงสินค้าเข้าฆ่าเชื้อ → Retort → Store → อิ้ง → ห้องเคมี
    (Rawmat / Warehouse ต่อท้าย) · เปลี่ยนชื่อป้ายเดิม (ห้องเย็น → ห้องเย็น1 · ห้องอิ้ง → อิ้ง · Retort&Store → Retort)
    เรียงหัวข้อในทุกพื้นที่ใหม่ทั้ง GMP และ Process Control (Check List ทั่วไป + ลูกค้า) · แผนผัง HACCP เปลี่ยนชื่อตาม (สำรองไฟล์ก่อนบันทึก)"""
    global AREAS, ITEM_MAP
    rn = PROC_RENAME_V3
    left = any(t in rn for t in (AREAS.get("process_tags") or [])) or any(
        it.get("proc") in rn for z in AREAS["zones"] for k in ("items", "citems") for it in (z.get(k) or []) if isinstance(it, dict))
    if AREAS.get("proc_order_v3") and not left:  # ทำแล้ว และไม่มีชื่อป้ายเดิมหลงเหลือ
        return
    cur = AREAS.get("process_tags") if isinstance(AREAS.get("process_tags"), list) else []
    extra = [t for t in (rn.get(t, t) for t in cur) if t not in DEFAULT_PROCESS_TAGS]  # ป้ายที่ตั้งเองเพิ่ม → ต่อท้าย
    AREAS["process_tags"] = DEFAULT_PROCESS_TAGS + list(dict.fromkeys(extra))
    order = process_tags()
    renamed = moved = 0
    for z in AREAS["zones"]:
        for key in ("items", "citems"):
            L = z.get(key)
            if not isinstance(L, list):
                continue
            for it in L:
                if it.get("proc") in rn:
                    it["proc"] = rn[it["proc"]]
                    renamed += 1
            new = _proc_sort_items(L, order)
            moved += sum(1 for a, b in zip(L, new) if a is not b)
            z[key] = new
    AREAS["proc_order_v3"] = True
    print(f"[areas] ป้ายกระบวนการ v3 ({' → '.join(order)}) · เปลี่ยนชื่อป้าย {renamed} หัวข้อ · ย้ายตำแหน่ง {moved} หัวข้อ", flush=True)
    _save_areas(AREAS, "proc_order_v3")
    AREAS, ITEM_MAP = load_areas()
    try:  # แผนผัง HACCP ที่บันทึกไว้ (data/haccp.json): เปลี่ยนชื่อขั้นตอนตาม + เพิ่มขั้นตอนใหม่ต่อจากขั้นก่อนหน้า
        hp = DATA_DIR / "haccp.json"
        if hp.exists():
            d = json.loads(hp.read_text(encoding="utf-8"))
            if isinstance(d, dict):
                f = lambda t: rn.get(t, t) if isinstance(t, str) else t
                main = [f(t) for t in (d.get("main") or [])]
                for new, after in (("Seam & Seal", "บรรจุ"), ("เรียงสินค้าเข้าฆ่าเชื้อ", "Seam & Seal"), ("Store", "Retort")):
                    if main and new not in main and after in main:
                        main.insert(main.index(after) + 1, new)
                d["main"] = main
                d["alt"] = [[f(a) for a in x] for x in (d.get("alt") or []) if isinstance(x, list)]
                for k in ("ccp", "notes", "zmap", "labels"):
                    if isinstance(d.get(k), dict):
                        d[k] = {f(a): b for a, b in d[k].items()}
                (DATA_DIR / "areas_backup").mkdir(exist_ok=True)
                (DATA_DIR / "areas_backup" / f"haccp_{now().strftime('%Y%m%d_%H%M%S')}.json").write_text(hp.read_text(encoding="utf-8"), encoding="utf-8")
                hp.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding="utf-8")
                print("[haccp] เปลี่ยนชื่อขั้นตอนตามป้ายกระบวนการ v3", flush=True)
    except Exception as e:  # noqa
        print("[haccp] v3 rename error:", e, flush=True)


APP_TITLE = "PROCESS CONTROL & GMP"


def _migrate_title_v1():
    """ครั้งเดียว: เปลี่ยนชื่อแอปจาก "LINE QC / PROCESS CONTROL" (ค่าเดิม) เป็น "PROCESS CONTROL & GMP" (สำรองไฟล์ก่อนบันทึก)"""
    global AREAS, ITEM_MAP
    if AREAS.get("title_v1"):
        return
    old = AREAS.get("title")
    if str(old or "").strip().upper() in ("", "LINE QC / PROCESS CONTROL"):
        AREAS["title"] = APP_TITLE
        print(f"[areas] เปลี่ยนชื่อแอป: {old} → {APP_TITLE}", flush=True)
    AREAS["title_v1"] = True
    _save_areas(AREAS, "title_v1")
    AREAS, ITEM_MAP = load_areas()


# ---- Check List ลูกค้า (MARS, Smucker, Weruva) = สำเนาหัวข้อ เก็บแยกใน zone["citems"] (Check List ทั่วไป = zone["items"])
# สำเนาแต่ละข้อลิงก์กับหัวข้อใน Check List ทั่วไป: links = [id หัวข้อทั่วไป, ...]
# → ผลตรวจที่ส่งจากเมนูไหนก็บันทึกที่หัวข้อทั่วไปที่ลิงก์ไว้ (ข้อมูลชุดเดียว · เลขเคสเดียว · ไม่นับซ้ำ)
# สำเนาแก้ชื่อ / เลขที่ / ลำดับ / ลูกค้า ได้เอง ไม่กระทบ Check List ทั่วไป
def clean_citems(raw, valid_ids: dict, new_id) -> list:
    """ตรวจรายการสำเนาจากหน้าแก้ไข · valid_ids = {id หัวข้อทั่วไปที่ลิงก์ได้: หัวข้อ} · ลิงก์ที่หัวข้อถูกลบแล้ว → ตัดทิ้ง"""
    out, seen = [], set()
    for c in raw if isinstance(raw, list) else []:
        if not isinstance(c, dict):
            continue
        links = []
        for l in c.get("links") or []:
            if l in valid_ids and l not in links:
                links.append(l)
        if not links:
            continue
        first = valid_ids[links[0]]
        cust = _cust_norm(c.get("cust")) or _cust_norm(first.get("cust"))
        if not cust:
            continue
        cid = c.get("id") if isinstance(c.get("id"), str) and c["id"].startswith("C") and c["id"] not in seen else new_id("C")
        seen.add(cid)
        no = str(c.get("no") if c.get("no") is not None else "").strip()[:8]
        name = str(c.get("name") or "").strip()[:200] or first.get("name", "")
        row = {"id": cid, "links": links, "no": int(no) if no.isdigit() else (no or first.get("no", "-")), "name": name, "cust": cust}
        proc = str(c.get("proc") if c.get("proc") is not None else first.get("proc") or "").strip()
        if proc in process_tags():
            row["proc"] = proc
        out.append(row)
    return out


def clink_cust(zones=None) -> dict:
    """id หัวข้อทั่วไป → ลูกค้าของสำเนาใน Check List ลูกค้าที่ลิงก์อยู่"""
    m = {}
    for z in zones if zones is not None else AREAS["zones"]:
        for c in z.get("citems") or []:
            for l in c.get("links") or []:
                m.setdefault(l, []).extend(_cust_list(c.get("cust")))
    return m


def eff_cust(it, cmap) -> str:
    """ลูกค้าของหัวข้อ = ป้ายลูกค้าของหัวข้อเอง + ลูกค้าของสำเนาที่ลิงก์อยู่ (ใช้กรอง/Present ตามลูกค้า)"""
    if not it or it.get("extra"):
        return ""
    got = set(_cust_list(it.get("cust"))) | set(cmap.get(it.get("id"), []))
    return _cust_norm(",".join(c for c in CUSTOMERS if c in got))


def _migrate_cust_checklist_v1():
    """ครั้งเดียว: คัดลอกหัวข้อที่มีป้ายลูกค้า (MARS, Smucker, Weruva) ของแต่ละพื้นที่ ไปเป็น Check List ลูกค้า (zone["citems"])
    สำเนาลิงก์กับหัวข้อเดิม (ผลตรวจชุดเดียวกัน) · สำรองไฟล์ areas.json ก่อนบันทึก · พื้นที่ที่มี citems อยู่แล้วไม่แตะ"""
    global AREAS, ITEM_MAP
    if AREAS.get("cust_checklist_v1"):
        return
    n = 0
    for z in AREAS["zones"]:
        if z.get("hidden") or "citems" in z:
            continue
        cs = []
        for it in z["items"]:
            if it.get("extra") or it.get("removed") or (it.get("hidden") and not it.get("paused")) or not _cust_list(it.get("cust")):
                continue
            row = {"id": "C" + str(it["id"]), "links": [it["id"]], "no": it.get("no", "-"), "name": it.get("name", ""), "cust": _cust_norm(it.get("cust"))}
            if it.get("proc"):
                row["proc"] = it["proc"]
            cs.append(row)
        if cs:
            z["citems"] = cs
            n += len(cs)
    AREAS["cust_checklist_v1"] = True
    print(f"[areas] คัดลอกหัวข้อลูกค้าไป Check List ลูกค้า {n} หัวข้อ (ลิงก์กับหัวข้อเดิม)", flush=True)
    _save_areas(AREAS, "cust_checklist_v1")
    AREAS, ITEM_MAP = load_areas()


def clean_qty_cfg(q):
    """ตั้งค่าช่องนับจำนวนของหัวข้อ: {unit, label, rooms[]}"""
    if not isinstance(q, dict):
        return None
    rooms = []
    for r in q.get("rooms") or []:
        r = str(r).strip()[:40]
        if r and r not in rooms:
            rooms.append(r)
    return {"unit": (str(q.get("unit") or "คัน").strip()[:10] or "คัน"),
            "label": (str(q.get("label") or "จำนวน").strip()[:60] or "จำนวน"), "rooms": rooms[:30]}


def parse_qty(raw, cfg):
    """ค่าที่พนักงานกรอก → {"rooms": {ห้อง: จำนวน}, "total": รวม} หรือ None"""
    if not cfg or raw in (None, ""):
        return None
    try:
        d = json.loads(raw) if isinstance(raw, str) else raw
    except ValueError:
        raise HTTPException(400, "ข้อมูลจำนวนไม่ถูกต้อง")
    if not isinstance(d, dict):
        return None

    def num(v):
        if v in (None, ""):
            return None
        try:
            v = int(float(v))
        except (TypeError, ValueError):
            raise HTTPException(400, "จำนวนต้องเป็นตัวเลข")
        if v < 0 or v > 99999:
            raise HTTPException(400, "จำนวนไม่ถูกต้อง")
        return v
    rooms = {}
    for k, v in (d.get("rooms") or {}).items():
        k = str(k).strip()[:40]
        v = num(v)
        if k and v is not None:
            rooms[k] = v
    total = sum(rooms.values()) if rooms else num(d.get("total"))
    if total is None:
        return None
    return {"rooms": rooms, "total": total}


def _save_areas(cfg, tag="manual"):
    backup_dir = DATA_DIR / "areas_backup"
    backup_dir.mkdir(exist_ok=True)
    stamp = now().strftime("%Y%m%d_%H%M%S")
    (backup_dir / f"areas_{stamp}.json").write_text(AREAS_PATH.read_text(encoding="utf-8"), encoding="utf-8")
    tmp = AREAS_PATH.with_suffix(".tmp")
    tmp.write_text(json.dumps(cfg, ensure_ascii=False, indent=1), encoding="utf-8")
    tmp.replace(AREAS_PATH)


def _backfill_item_dates():
    """ใส่วันที่เพิ่ม/ลบรายการ (added/removed) ให้รายการเดิม โดยดูจากไฟล์สำรอง areas_backup
    (ไฟล์สำรองถูกสร้างทุกครั้งที่กดบันทึกในหน้าแก้ไขหัวข้อ = สถานะก่อนแก้)"""
    global AREAS, ITEM_MAP
    bdir = DATA_DIR / "areas_backup"
    files = sorted(bdir.glob("areas_*.json")) if bdir.exists() else []
    if not files:
        return
    snaps = []
    for f in files:
        try:
            t = datetime.strptime(f.stem.split("_", 1)[1], "%Y%m%d_%H%M%S").replace(tzinfo=TZ)
            cfg = json.loads(f.read_text(encoding="utf-8"))
            st = {it["id"]: bool(it.get("hidden")) for z in cfg["zones"] for it in z["items"]}
            snaps.append((t, st))
        except Exception:
            continue
    changed = False
    for z in AREAS["zones"]:
        for it in z["items"]:
            iid = it["id"]
            if "added" not in it:
                missing = [t for t, st in snaps if iid not in st]
                if missing:  # บันทึกครั้งหลังสุดที่ยังไม่มีรายการนี้ = ครั้งที่เพิ่ม
                    it["added"] = round_of(max(missing)).isoformat()
                    changed = True
            if it.get("hidden") and "removed" not in it:
                alive = [t for t, st in snaps if iid in st and not st[iid]]
                if alive:  # บันทึกครั้งหลังสุดที่รายการยังไม่ถูกลบ = ครั้งที่ลบ
                    it["removed"] = round_of(max(alive)).isoformat()
                    changed = True
    if changed:
        AREAS_PATH.write_text(json.dumps(AREAS, ensure_ascii=False, indent=1), encoding="utf-8")
        AREAS, ITEM_MAP = load_areas()


