# ---------------------------------------------------------------- หน้าเว็บ: รวมไฟล์ย่อยเป็นไฟล์เดียวตอนส่ง
# โค้ดหน้าเว็บแยกไว้ที่ app/web/<หน้า>/ (page.html + css/*.css + js/*.js) เพื่อให้แก้ทีละส่วนได้ง่าย
# เซิร์ฟเวอร์เอาไฟล์ย่อยมาต่อกันตามลำดับชื่อไฟล์ → เบราว์เซอร์ได้ CSS 1 ไฟล์ + JS 1 ไฟล์ต่อหน้า (ทำงานเหมือนเดิมทุกอย่าง)
# ชื่อไฟล์มีเลขเวอร์ชัน (?v=…) ตามเนื้อหา → เบราว์เซอร์จำไว้ได้ถาวร โหลดใหม่เฉพาะตอนโค้ดเปลี่ยน
# sw.js ได้เลขเวอร์ชันอัตโนมัติจากเนื้อหาหน้าเว็บ → ไม่ต้องแก้เลขเองทุกครั้ง
WEB_DIR = BASE_DIR / "web"
WEB_PAGES = {"index", "retort", "users", "chat", "keep", "ot"}  # ot = แบบฟอร์มกรอก OT (QC)
_WEB_PAGES_NOTE = None  # chat = แชทชุมชน · keep = เก็บข้อความที่พิมพ์ค้างไว้ (ใช้ร่วมกันในหน้าหลักและหน้า Retort)
_WEB_CACHE: dict = {}
_WEB_LOCK = threading.Lock()
_WEB_TAG_RE = re.compile(r"\{\{(css|js|inline-css):(\w+)\}\}")


def _web_sig(paths) -> tuple:
    out = []
    for p in paths:
        st = p.stat()
        out.append((p.name, st.st_mtime_ns, st.st_size))
    return tuple(out)


def web_bundle(page: str, kind: str):
    """(เนื้อหา bytes, เลขเวอร์ชัน) ของ CSS/JS หน้านั้น · อ่านไฟล์ใหม่เฉพาะเมื่อไฟล์ย่อยเปลี่ยน"""
    files = sorted((WEB_DIR / page / kind).glob(f"*.{kind}"))
    sig = _web_sig(files)
    with _WEB_LOCK:
        c = _WEB_CACHE.get((page, kind))
        if c and c[0] == sig:
            return c[1], c[2]
    data = "".join(f.read_text(encoding="utf-8") for f in files).encode("utf-8")
    h = hashlib.sha1(data).hexdigest()[:12]
    with _WEB_LOCK:
        _WEB_CACHE[(page, kind)] = (sig, data, h)
    return data, h


def web_page(page: str):
    """(HTML bytes, ETag) ของหน้า · ใส่เลขเวอร์ชันของ CSS/JS ลงในลิงก์"""
    tpl = WEB_DIR / page / "page.html"
    def tag(m):
        if m.group(1) == "inline-css":  # ใส่ CSS ทั้งชุดไว้ในหน้า (หน้าที่ JS ต้องอ่าน/แก้ <style> เอง)
            return web_bundle(m.group(2), "css")[0].decode("utf-8")
        return web_bundle(m.group(2), m.group(1))[1]
    html = _WEB_TAG_RE.sub(tag, tpl.read_text(encoding="utf-8")).encode("utf-8")
    return html, hashlib.sha1(html).hexdigest()[:16]


def _web_html_response(request: Request, page: str):
    html, tag = web_page(page)
    etag = f'"{tag}"'
    if request.headers.get("if-none-match") == etag:
        return Response(status_code=304, headers={"ETag": etag})
    return Response(html, media_type="text/html; charset=utf-8", headers={"ETag": etag})


@app.get("/")
@app.get("/index.html")
def web_index(request: Request):
    return _web_html_response(request, "index")


@app.get("/retort.html")
def web_retort(request: Request):
    return _web_html_response(request, "retort")


@app.get("/ot.html")
def web_ot(request: Request):
    return _web_html_response(request, "ot")


@app.get("/users.html")
def web_users(request: Request):
    return _web_html_response(request, "users")


@app.get("/app/{fname}")
def web_asset(fname: str, request: Request, v: str = ""):
    page, _, kind = fname.partition(".")
    if page not in WEB_PAGES or kind not in ("css", "js"):
        raise HTTPException(404, "ไม่พบไฟล์")
    data, h = web_bundle(page, kind)
    etag = f'"{h}"'
    # ขอเวอร์ชันตรงกับปัจจุบัน → จำไว้ถาวร (ชื่อเปลี่ยนเมื่อเนื้อหาเปลี่ยน) · ไม่ระบุ/ไม่ตรง → ให้ถามใหม่ทุกครั้ง
    cc = "public, max-age=31536000, immutable" if v == h else "no-cache"
    if request.headers.get("if-none-match") == etag:
        return Response(status_code=304, headers={"ETag": etag, "Cache-Control": cc})
    mt = "text/css; charset=utf-8" if kind == "css" else "text/javascript; charset=utf-8"
    return Response(data, media_type=mt, headers={"ETag": etag, "Cache-Control": cc})


_SW_VER_RE = re.compile(r'const CACHE = "pc-shell-[^"]*";')


@app.get("/sw.js")
def web_sw():
    """Service worker: เลขเวอร์ชันแคชคำนวณจากเนื้อหาหน้าเว็บ + sw.js เอง → เปลี่ยนเองทุกครั้งที่โค้ดหน้าเว็บเปลี่ยน"""
    src = (BASE_DIR / "static" / "sw.js").read_text(encoding="utf-8")
    h = hashlib.sha1((src + "".join(web_page(p)[1] for p in sorted(WEB_PAGES) if (WEB_DIR / p / "page.html").exists())).encode("utf-8")).hexdigest()[:12]
    body = _SW_VER_RE.sub(f'const CACHE = "pc-shell-{h}";', src, count=1)
    return Response(body, media_type="text/javascript; charset=utf-8", headers={"Cache-Control": "no-cache"})


