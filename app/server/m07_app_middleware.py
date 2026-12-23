# ---------------------------------------------------------------- app
app = FastAPI(title="Process Control Form")
# บีบอัดหน้าเว็บและข้อมูลก่อนส่ง (เล็กลง ~4-5 เท่า ช่วยมากเมื่อเน็ตช้า)
class _GZipExceptLive:
    """GZip ทุกอย่าง ยกเว้นช่องอัปเดตสด (/api/live) ที่ต้องส่งทันทีไม่รอรวมก้อน"""
    def __init__(self, app_):
        self.app, self.gz = app_, GZipMiddleware(app_, minimum_size=800)

    async def __call__(self, scope, receive, send):
        path = scope.get("path", "") if scope["type"] == "http" else ""
        # /api/live = ต้องส่งทันที · รูป (JPEG บีบซ้ำไม่เล็กลง แค่เปลือง CPU และทำให้ไม่รู้ขนาดไฟล์ → โหลดช้า) = ส่งตรง ๆ
        if scope["type"] == "http" and path.startswith(("/api/live", "/api/retort/photo/", "/api/retort/sign/", "/uploads/", "/t/")):
            return await self.app(scope, receive, send)
        return await self.gz(scope, receive, send)


app.add_middleware(_GZipExceptLive)


@app.on_event("startup")
async def _more_threads():
    # งานที่ใช้เวลานาน (ส่งออก Excel, ย่อรูป, สร้างสไลด์) ทำในเธรด · ค่าเริ่มต้นมี 40 เธรด
    # ถ้าเต็ม คำขอทั่วไป (เช่น โหลดลายเซ็น/ข้อมูลหน้า) ต้องต่อคิวรอ → เพิ่มเป็น 120
    import anyio.to_thread
    anyio.to_thread.current_default_thread_limiter().total_tokens = 120


@app.on_event("startup")
def _start():
    try:  # ป้ายกระบวนการชุดใหม่ (แยกจากตัวอื่น: ตัวอื่นพังก็ยังทำตัวนี้)
        _migrate_proc_order_v3()
    except Exception:  # noqa
        import traceback
        print("[areas] proc v3 error:", traceback.format_exc(), flush=True)
    try:
        _backfill_item_dates()
        _migrate_gmp_areas()
        _migrate_wh_points()
        _migrate_delay_qty()
        _migrate_cust_list()
        _migrate_new_items_v1()
        _migrate_proc_order_v1()
        _migrate_proc_order_v2()
        _migrate_title_v1()
        _migrate_cust_checklist_v1()
        _migrate_heal_items()
    except Exception as e:  # noqa
        print("[areas] backfill error:", e, flush=True)
    try:
        _backfill_case_codes()  # หลังย้ายพื้นที่แล้ว (หมวด GMP / Process Control ถูกต้อง)
    except Exception as e:  # noqa
        print("[cases] case code backfill error:", e, flush=True)
    try:
        _migrate_pf1_retorts()
    except Exception as e:  # noqa
        print("[retort] PF1 retorts migrate error:", e, flush=True)
    try:
        _migrate_rp_bizdate()
    except Exception as e:  # noqa
        print("[retort] date migrate error:", e, flush=True)
    try:
        _migrate_rp_program()
    except Exception as e:  # noqa
        print("[retort] program migrate error:", e, flush=True)
    threading.Thread(target=scheduler_loop, daemon=True).start()
    print(f"[slides] รูปแบบสไลด์เวอร์ชัน {SLIDES_VERSION}", flush=True)


@app.middleware("http")
async def no_stale_pages(request: Request, call_next):
    """ให้มือถือโหลดหน้าเว็บเวอร์ชันล่าสุดเสมอ (กันเบราว์เซอร์จำหน้าเก่าไว้)"""
    resp = await call_next(request)
    path = request.url.path
    if path.startswith(("/uploads/", "/t/", "/fonts/")) and resp.status_code == 200:
        # ชื่อไฟล์รูปไม่ซ้ำและไม่ถูกเขียนทับ → ให้มือถือจำไว้ได้เลย ไม่ต้องโหลดซ้ำ
        resp.headers["Cache-Control"] = "public, max-age=31536000, immutable"
    elif (path == "/" or path.endswith((".html", ".js", ".webmanifest")) or path.startswith("/api/")) \
            and "immutable" not in resp.headers.get("Cache-Control", ""):  # รูป Retort ตั้งให้จำได้ถาวรเอง ไม่ต้องเขียนทับ
        resp.headers["Cache-Control"] = "no-cache"
    return resp


@app.middleware("http")
async def access_gate(request: Request, call_next):
    path = request.url.path
    if ACCESS_CODE and path.startswith(("/api/", "/uploads/", "/t/")) \
            and path not in ("/api/login",) and request.cookies.get("pc_access") != ACCESS_TOKEN:
        return JSONResponse({"detail": "ACCESS_REQUIRED"}, status_code=401)
    return await call_next(request)


