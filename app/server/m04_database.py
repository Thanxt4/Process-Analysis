# ---------------------------------------------------------------- database
@contextmanager
def db():
    con = sqlite3.connect(DB_PATH, timeout=30)
    con.row_factory = sqlite3.Row
    try:
        yield con
        con.commit()
    finally:
        con.close()


with db() as con:
    con.executescript(
        """
        PRAGMA journal_mode=WAL;
        CREATE TABLE IF NOT EXISTS submissions(
            id TEXT PRIMARY KEY,
            round_date TEXT NOT NULL,
            area_id TEXT NOT NULL,
            inspector TEXT NOT NULL,
            status TEXT NOT NULL,
            note TEXT,
            created_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS ix_sub_round ON submissions(round_date, area_id);
        CREATE TABLE IF NOT EXISTS retort_problems(
            id TEXT PRIMARY KEY,
            date TEXT NOT NULL,
            data TEXT NOT NULL,
            updated_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS ix_rp_date ON retort_problems(date);
        CREATE TABLE IF NOT EXISTS images(
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            submission_id TEXT NOT NULL,
            filename TEXT NOT NULL,
            seq INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS ix_img_sub ON images(submission_id);
        CREATE TABLE IF NOT EXISTS users(
            emp_id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            dept TEXT NOT NULL,
            pw TEXT NOT NULL,
            created_at INTEGER NOT NULL,
            active INTEGER NOT NULL DEFAULT 1
        );
        CREATE TABLE IF NOT EXISTS user_prefs(
            emp_id TEXT NOT NULL,
            app TEXT NOT NULL,
            data TEXT NOT NULL,
            updated_at INTEGER NOT NULL,
            PRIMARY KEY(emp_id, app)
        );
        CREATE TABLE IF NOT EXISTS user_sessions(
            token TEXT PRIMARY KEY,
            emp_id TEXT NOT NULL,
            created_at INTEGER NOT NULL,
            last_seen INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS admin_sessions(
            token TEXT PRIMARY KEY,
            created_at INTEGER NOT NULL,
            last_seen INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS item_comments(
            id TEXT PRIMARY KEY,
            area_id TEXT NOT NULL,
            parent TEXT,
            data TEXT NOT NULL,
            created_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS ix_cm_area ON item_comments(area_id);
        CREATE TABLE IF NOT EXISTS retort_runs(
            date TEXT NOT NULL,
            retort TEXT NOT NULL,
            shift TEXT NOT NULL,
            n INTEGER NOT NULL,
            plant TEXT NOT NULL DEFAULT '',
            by TEXT NOT NULL DEFAULT '',
            updated_at INTEGER NOT NULL,
            PRIMARY KEY(date, retort, shift)
        );
        CREATE TABLE IF NOT EXISTS retort_ir(
            id TEXT PRIMARY KEY,
            data TEXT NOT NULL,
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS retort_surveys(
            id TEXT PRIMARY KEY,
            data TEXT NOT NULL,
            updated_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS retort_followups(
            id TEXT PRIMARY KEY,
            data TEXT NOT NULL,
            status TEXT NOT NULL,
            updated_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS chat_msgs(
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            room TEXT NOT NULL,
            emp_id TEXT NOT NULL,
            data TEXT NOT NULL,
            created_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS ix_chat_room ON chat_msgs(room, id);
        CREATE TABLE IF NOT EXISTS retort_hp(
            id TEXT PRIMARY KEY,
            data TEXT NOT NULL,
            updated_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS followups(
            id TEXT PRIMARY KEY,
            data TEXT NOT NULL,
            status TEXT NOT NULL,
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL
        );
        """
    )
    # เพิ่มคอลัมน์สำหรับหลายสไลด์ต่อ 1 การตรวจ (รองรับฐานข้อมูลเดิม)
    cols = {r[1] for r in con.execute("PRAGMA table_info(submissions)")}
    if "pages" not in cols:
        con.execute("ALTER TABLE submissions ADD COLUMN pages TEXT")
    if "topic" not in cols:
        con.execute("ALTER TABLE submissions ADD COLUMN topic TEXT")
    if "edited_at" not in cols:
        con.execute("ALTER TABLE submissions ADD COLUMN edited_at TEXT")
    if "edit_log" not in cols:  # ประวัติการแก้ไข: [{at, by, ch: [{f: ช่อง, a: เดิม, b: ใหม่}]}] (JSON)
        con.execute("ALTER TABLE submissions ADD COLUMN edit_log TEXT")
    if "late" not in cols:  # ส่งย้อนหลัง (ส่งหลังรอบนั้นปิดแล้ว)
        con.execute("ALTER TABLE submissions ADD COLUMN late INTEGER NOT NULL DEFAULT 0")
    if "qty" not in cols:  # จำนวนที่นับ เช่น วัตถุดิบ Delay แยกห้อง (JSON)
        con.execute("ALTER TABLE submissions ADD COLUMN qty TEXT")
    for c in ("remark", "action", "cause", "resp", "resp_by", "resp_at", "pd_cause", "pd_action", "pd_by", "pd_at", "notify_to", "supervisor", "pd_reply", "pd_remark"):  # หมายเหตุ / การแก้ไข / สาเหตุ / ฝ่ายที่ตอบ (QC/PD) และผู้ตอบ
        if c not in cols:
            con.execute(f"ALTER TABLE submissions ADD COLUMN {c} TEXT")
    if "noti_no" not in cols:  # เลข Noti (QC กรอกตอนพบปัญหา · PD ใช้ค้นเคส)
        con.execute("ALTER TABLE submissions ADD COLUMN noti_no TEXT")
    if "case_no" not in cols:  # เลขเคสวิ่งอัตโนมัติ (Running Number) ของผลตรวจที่พบปัญหา · เคสเก่าเรียงตามเวลาที่ส่ง
        con.execute("ALTER TABLE submissions ADD COLUMN case_no INTEGER")
        for n, r in enumerate(con.execute("SELECT rowid FROM submissions WHERE status='พบปัญหา' ORDER BY created_at, rowid").fetchall(), 1):
            con.execute("UPDATE submissions SET case_no=? WHERE rowid=?", (n, r[0]))
    if "due_date" not in cols:  # Due date (กำหนดแก้ไขเสร็จ) ของผลตรวจที่พบปัญหา / รอแก้ไข · ใส่ตอนบันทึกหรือย้อนหลังได้
        con.execute("ALTER TABLE submissions ADD COLUMN due_date TEXT")
    if "case_code" not in cols:  # เลขเคสแบบมีหมวด: GMP-yymmdd-nnn / PCC-yymmdd-nnn (ออกตอนบันทึก · เคสเก่าออกย้อนหลังตอนเปิดเซิร์ฟเวอร์ — _backfill_case_codes)
        con.execute("ALTER TABLE submissions ADD COLUMN case_code TEXT")
    con.execute("CREATE UNIQUE INDEX IF NOT EXISTS ux_sub_case_code ON submissions(case_code)")
    ucols = {r[1] for r in con.execute("PRAGMA table_info(users)")}
    if "factory" not in ucols:  # สังกัดโรงงาน · สมาชิกเดิมทั้งหมด = ITC-SK
        con.execute("ALTER TABLE users ADD COLUMN factory TEXT NOT NULL DEFAULT 'ITC-SK'")
    cols = {r[1] for r in con.execute("PRAGMA table_info(images)")}
    if "page" not in cols:
        con.execute("ALTER TABLE images ADD COLUMN page INTEGER NOT NULL DEFAULT 0")


def is_video(fn: str) -> bool:
    return os.path.splitext(fn)[1].lower() in VIDEO_EXT


def media_info(fn: str) -> dict:
    v = is_video(fn)
    return {"file": fn, "url": f"/uploads/{fn}", "kind": "video" if v else "image",
            "poster": f"/uploads/{fn}.jpg" if v else f"/uploads/{fn}",
            "thumb": f"/t/{fn}"}


def thumb_path(fn: str) -> Path:
    return UPLOAD_DIR / (fn + ".t.jpg")


def make_thumb(fn: str, src_im: Optional[Image.Image] = None) -> Optional[Path]:
    """สร้างรูปย่อ (~25 KB) ไว้แสดงในรายการ รูปจริงยังอยู่ครบสำหรับดูเต็มจอและใช้ในสไลด์"""
    tp = thumb_path(fn)
    try:
        if src_im is None:
            src = UPLOAD_DIR / (fn + ".jpg" if is_video(fn) else fn)
            if not src.exists():
                return None
            with Image.open(src) as im0:
                im = im0.convert("RGB")
        else:
            im = src_im.copy()
        im.thumbnail((THUMB_SIDE, THUMB_SIDE))
        tmp = tp.with_name(tp.name + ".tmp")
        im.save(tmp, "JPEG", quality=72, optimize=True)
        tmp.replace(tp)
        return tp
    except Exception as e:  # noqa
        print("[thumb] error:", fn, e, flush=True)
        return None


def fetch_submissions(rd: date, area_id: Optional[str] = None):
    q = "SELECT * FROM submissions WHERE round_date=?"
    args = [rd.isoformat()]
    if area_id:
        q += " AND area_id=?"
        args.append(area_id)
    q += " ORDER BY created_at"
    with db() as con:
        subs = [dict(r) for r in con.execute(q, args)]
        for s in subs:
            s["_img"] = [(r["page"], r["filename"]) for r in con.execute(
                "SELECT page, filename FROM images WHERE submission_id=? ORDER BY page, seq", (s["id"],))]
    subs = [s for s in subs if item_in_fac(s["area_id"])]  # เฉพาะ Checklist ของโรงงานผู้ใช้
    cmap = clink_cust()
    for s in subs:
        it = ITEM_MAP.get(s["area_id"], {})
        s["area_name"] = it.get("name", s["area_id"])
        s["zone"] = it.get("zone", "")
        s["zone_id"] = it.get("zone_id", "")
        s["proc"] = it.get("proc", "")  # ป้ายกระบวนการ (Rawmat / จุดเตรียม / ...)
        s["cust"] = eff_cust(it, cmap)  # ลูกค้า: ป้ายของหัวข้อ + สำเนาใน Check List ลูกค้าที่ลิงก์อยู่ (ว่าง = ไม่มีลูกค้า)
        s["pdr"] = pdr_of(s)
        try:
            s["qty"] = json.loads(s.get("qty") or "null")
        except ValueError:
            s["qty"] = None
        s["qty_cfg"] = it.get("qty")
        try:
            notes = json.loads(s.get("pages") or "null")
        except ValueError:
            notes = None
        if not isinstance(notes, list) or not notes:
            notes = [s.get("note") or ""]
        n = max(len(notes), 1 + max([pg for pg, _ in s["_img"]], default=0))
        notes += [""] * (n - len(notes))
        s["pages"] = [{
            "note": notes[i],
            "images": [f for pg, f in s["_img"] if pg == i],
            "image_urls": [f"/uploads/{f}" for pg, f in s["_img"] if pg == i],
            "media": [media_info(f) for pg, f in s["_img"] if pg == i],
        } for i in range(n)]
        s["images"] = [f for _, f in s["_img"]]
        s["image_urls"] = [f"/uploads/{f}" for f in s["images"]]
        del s["_img"]
    return subs


