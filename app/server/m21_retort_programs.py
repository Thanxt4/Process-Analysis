# ---------------------------------------------------------------- Retort: อ่านค่าโปรแกรมฆ่าเชื้อจาก PDF (TP002-*)
# หัวหน้าอัปโหลด PDF จาก ISO Master → อ่านตาราง Come up / Cooking / Cooling → หน้าเว็บให้ตรวจ/แก้ก่อนกดยืนยัน
# อ่านได้เฉพาะ PDF ที่เป็นตัวอักษร (ไม่ใช่ภาพสแกน) · ต้องติดตั้ง pdfplumber (อยู่ใน requirements.txt)
_TP_DOC_RE = re.compile(r"\b(TP\d{3}-[A-Z0-9]{1,4})\b")
_TP_PROG_RE = re.compile(r"(?:program|prog\.?|p/?g\.?|โปรแกรม)\s*(?:no\.?|number|ที่)?\s*[:#.]?\s*(\d{1,3})\b", re.I)
_TP_REV_RE = re.compile(r"(?:\bRev(?:ision)?\.?\s*(?:No\.?)?|แก้ไขครั้งที่)\s*[:.]?\s*(\d{1,3})\b", re.I)
_TP_EFF_RE = re.compile(r"(?:effective|eff\.|มีผล|บังคับใช้|ประกาศใช้|เริ่มใช้)[^0-9]{0,30}(\d{1,2}\s*[/.-]\s*\d{1,2}\s*[/.-]\s*\d{2,4})", re.I)
_TP_RET_RE = re.compile(r"\b(R[A-Z])\s?(\d{2})(?:\s*[-–]\s*(?:R[A-Z])?\s?(\d{2}))?")


def _tp_retorts(text: str) -> list:
    """RP05- RP08 → RP05..RP08 · RP05, RP07 → RP05, RP07"""
    out = []
    for p, a, b in _TP_RET_RE.findall(text or ""):
        for n in range(int(a), (int(b) if b and int(b) >= int(a) and int(b) - int(a) < 40 else int(a)) + 1):
            r = f"{p}{n:02d}"
            if r not in out:
                out.append(r)
    return out


def _tp_phase(t: str) -> str:
    t = (t or "").lower()
    if re.search(r"come\s*-?\s*up|heat(?:ing)?\s*-?\s*up|venting|ไล่อากาศ|ขึ้นอุณหภูมิ|\bcut\s*\d", t):  # CUT 1..6 = ช่วง Come up
        return "come"
    if re.search(r"cool|หล่อเย็น|ลดอุณหภูมิ", t):
        return "cool"
    if re.search(r"cook|steril|ฆ่าเชื้อ", t):
        return "cook"
    return ""


def _tp_num(c):
    c = (c or "").strip().replace(",", ".")
    if re.fullmatch(r"[xX]{1,3}", c):
        return "XX"
    return c if re.fullmatch(r"-?\d+(?:\.\d+)?", c) else None


def _tp_rows(table):
    """แตกแถวที่ pdfplumber รวมไว้ในช่องเดียว (หลายบรรทัด) ให้เป็นทีละแถว"""
    out = []
    for row in table:
        cells = [str(c or "").strip() for c in row]
        parts = [c.split("\n") for c in cells]
        k = max([len(p) for p, c in zip(parts, cells) if _tp_num(c.split("\n")[0]) is not None] or [1])
        if k > 1 and sum(1 for p in parts if len(p) == k) >= 2:
            for i in range(k):
                out.append([p[i] if len(p) == k else (p[0] if i == 0 else "") for p in parts])
        else:
            out.append([c.replace("\n", " ") for c in cells])
    return out


def _tp_table_steps(table):
    cols = {}
    steps, phase = [], ""
    for cells in _tp_rows(table):
        low = [c.lower() for c in cells]
        hdr = {}
        for i, c in enumerate(low):
            if re.search(r"temp|อุณหภูมิ|°\s*c", c) and "temp" not in hdr:
                hdr["temp"] = i
            elif re.search(r"hold", c):
                hdr["hold"] = i
            elif re.search(r"press|bar|ความดัน", c) and "press" not in hdr:
                hdr["press"] = i
            elif re.search(r"time|เวลา|min|นาที", c) and "time" not in hdr:
                hdr["time"] = i
        if len(hdr) >= 2 and not any(_tp_num(c) for c in cells):
            cols = hdr
            continue
        ph = next((_tp_phase(c) for c in cells if _tp_num(c) is None and _tp_phase(c)), "")
        phase = ph or phase
        if cols and {"temp", "time", "press"} <= set(cols):
            g = lambda k: _tp_num(cells[cols[k]]) if k in cols and cols[k] < len(cells) else None
            vals = [g("temp"), g("time"), g("press")]
            hold = g("hold")
        else:
            nums = [n for n in (_tp_num(c) for c in cells) if n is not None]
            if len(nums) >= 2 and re.fullmatch(r"\d{1,2}", nums[0]) and len(nums) >= 4 and not ph:
                nums = nums[1:]  # คอลัมน์ลำดับขั้น
            vals, hold = nums[:3], (nums[3] if len(nums) > 3 else None)
            vals += [None] * (3 - len(vals))
        t, tm, pr = vals
        try:
            ok = t not in (None, "XX") and 20 <= float(t) <= 150 and pr not in (None, "XX") and 0 <= float(pr) <= 6 and tm is not None
        except ValueError:
            ok = False
        if not ok:
            continue
        st = [phase or ("cook" if steps and steps[-1][0] == "cook" else "come"), t, tm, pr]
        if hold is not None:
            st.append(hold)
        steps.append(st)
    return steps


def _tp_table_multi(table):
    """ตารางที่มีหลายโปรแกรมเรียงข้างกัน คืน [(เลขโปรแกรม, หมายเหตุ, ขั้นตอน)] หรือ None ถ้าไม่ใช่รูปแบบนี้"""
    rows = [[str(c).strip() if c is not None else None for c in r] for r in table]
    lab = next((i for i, r in enumerate(rows[:4]) if any(c and re.search(r"หมายเลขโปรแกรม|program\s*no|^program$|^โปรแกรม$", c, re.I) for c in r)), None)
    if lab is None:
        return None
    starts = []  # (คอลัมน์เริ่ม, เลขโปรแกรม, หมายเหตุ)
    for ci, c in enumerate(rows[lab]):
        if not c or re.search(r"หมายเลขโปรแกรม|program|โปรแกรม", c, re.I):
            continue
        m = re.match(r"\s*(\d{1,3})\b(.*)", c, re.S)
        if m:
            note = re.sub(r"^[\s(]*\**|[)\s]*$", "", m.group(2).replace("\n", " ")).strip()
            starts.append((ci, str(int(m.group(1))), note))
    if not starts:
        return None
    width = max(len(r) for r in rows)
    bounds = [(st[0], (starts[k + 1][0] if k + 1 < len(starts) else width)) for k, st in enumerate(starts)]
    out = [(no, note, []) for _, no, note in starts]
    phase = ""
    for r in rows[lab + 1:]:
        r = r + [None] * (width - len(r))
        left = [c for c in r[:starts[0][0]] if c]
        ph = next((_tp_phase(c) for c in left if _tp_phase(c)), "")
        phase = ph or phase
        for k, (a, b) in enumerate(bounds):
            nums = [n for n in (_tp_num(c) for c in r[a:b] if c is not None) if n is not None]
            if len(nums) < 3:
                continue
            t, tm, pr = nums[:3]
            try:
                if not (20 <= float(t) <= 150 and 0 <= float(pr) <= 6):
                    continue
            except ValueError:
                continue
            st = [phase or "come", t, tm, pr] + ([nums[3]] if len(nums) > 3 else [])
            out[k][2].append(st)
    return [x for x in out if x[2]]


def _tp_n(v: str) -> str:
    """90.0 → 90 (อุณหภูมิ/เวลา ให้ตรงกับค่าเดิมในแอป)"""
    try:
        f = float(v)
        return str(int(f)) if f == int(f) else v
    except (TypeError, ValueError):
        return v


def _tp_table_transposed(table, ctx=None):
    """ตารางแบบ Profile (เช่น TP003): ขั้นตอนเป็นคอลัมน์ (Come Up Time / Cook / Cooling)
    แถว = อุณหภูมิ / เวลา / ความดัน · เลขโปรแกรมอยู่ใต้หัว Profile Name · ช่องที่ไม่ใช้เป็น 0
    คืน [(เลขโปรแกรม, หมายเหตุ, ขั้นตอน)] หรือ None ถ้าไม่ใช่รูปแบบนี้"""
    rows = [[str(c).strip() if c is not None else None for c in r] for r in table]
    width = max((len(r) for r in rows), default=0)
    rows = [r + [None] * (width - len(r)) for r in rows]
    lab = lambda r: " ".join(c for c in r[:3] if c and _tp_num(c) is None).lower()
    kind = lambda r: ("temp" if re.search(r"อุณหภูมิ|temp", lab(r)) else "hold" if re.search(r"hold", lab(r))  # Holding Time ก่อน Time
                      else "time" if re.search(r"เวลา|time|นาที|min", lab(r)) else "press" if re.search(r"ความดัน|press|bar", lab(r)) else "")
    if not any(kind(r) == "temp" and sum(1 for c in r if _tp_num(c) is not None) >= 3 for r in rows):
        return None
    out, cur, phases = [], None, {}

    def phase_row(r, phases):
        """หัวช่วง (Come up time / Cooking / Cooling หรือ CUT 1 / Cook 1 / Cool 1) → ช่วงของแต่ละคอลัมน์
        ช่องที่ไม่มีหัวใช้ช่วงจากหัวทางซ้าย · คอลัมน์ก่อนหัวแรกคงค่าเดิม"""
        new, ph = dict(phases), ""
        for ci in range(width):
            p2 = _tp_phase(r[ci]) if r[ci] and _tp_num(r[ci]) is None else ""
            ph = p2 or ph
            if ph:
                new[ci] = ph
        return new

    for i, r in enumerate(rows):
        first = next((c for c in r if c), "") or ""
        if re.search(r"profile\s*name|program\s*name|หมายเลขโปรแกรม", first, re.I):
            continue
        prev = next((c for c in (rows[i - 1] if i else []) if c), "") or ""
        if re.fullmatch(r"\d{1,3}", first) and (re.search(r"profile|program|โปรแกรม", prev, re.I) or not cur):
            rest = [c for c in r[1:] if c]
            note = " ".join(c for c in rest if not _tp_phase(c)).strip()  # หัวช่วงในแถวเดียวกับเลขโปรแกรม ไม่ใช่หมายเหตุ
            cur = {"no": str(int(first)), "note": note[:120], "vals": {}}
            out.append(cur)
            phases = phase_row([None] + r[1:], {}) if any(_tp_phase(c) for c in rest) else {}
            continue
        ph_cells = [(ci, _tp_phase(c)) for ci, c in enumerate(r) if c and _tp_phase(c)]
        if ph_cells and not any(_tp_num(c) is not None for c in r):
            phases = phase_row(r, phases)
            continue
        k = kind(r)
        if k and cur is None and ctx and sum(1 for c in r if _tp_num(c) is not None) >= 3:
            # ตารางค่าแยกจากตารางหัว Profile Name (คนละกรอบ) → ใช้เลขโปรแกรมจากตารางก่อนหน้า / ข้อความเหนือตาราง
            cur = {"no": ctx[0], "note": ctx[1], "vals": {}}
            out.append(cur)
        if k and cur is not None:
            cur["vals"][k] = {ci: _tp_num(c) for ci, c in enumerate(r) if c is not None and _tp_num(c) is not None and (not phases or ci in phases)}
            cur["phases"] = dict(phases)
    res = []
    for p in out:
        v, ph = p["vals"], p.get("phases") or {}
        steps = []
        for ci in sorted(v.get("temp", {})):
            t, tm, pr = v["temp"].get(ci), v.get("time", {}).get(ci), v.get("press", {}).get(ci)
            try:
                if t is None or float(t) <= 0 and (tm in (None, "0", "0.0") or float(tm or 0) <= 0):
                    continue  # ช่องที่ไม่ใช้ (0.0)
            except ValueError:
                pass
            st = [ph.get(ci) or (steps[-1][0] if steps else "come"), _tp_n(t), _tp_n(tm if tm is not None else ""), pr if pr is not None else ""]
            if "hold" in v:
                st.append(v["hold"].get(ci, ""))
            steps.append(st)
        if steps:
            res.append((p["no"], p["note"], steps))
    return res or None


def _tp_prog_ctx(table):
    """ตารางหัว Profile Name / Description ที่ไม่มีค่า → (เลขโปรแกรม, หมายเหตุ) ของแถวสุดท้าย"""
    rows = [[str(c).strip() for c in r if c is not None and str(c).strip()] for r in table]
    if not any(re.search(r"profile\s*name|program\s*(?:name|no)|หมายเลขโปรแกรม", " ".join(r), re.I) for r in rows):
        return None
    ctx = None
    for r in rows:
        if r and re.fullmatch(r"\d{1,3}", r[0]) and sum(1 for c in r if _tp_num(c) is not None) <= 1:
            ctx = (str(int(r[0])), " ".join(r[1:])[:120])
    return ctx


def _tp_words_page(page):
    """สำรอง: อ่านตารางแบบ Profile จากตำแหน่งตัวอักษร (เมื่อหาเส้นตารางไม่เจอ)
    แถว อุณหภูมิ/เวลา/ความดัน + หัวช่วง (Come Up / Cook / Cooling) ด้านบน · เลขโปรแกรมจากบรรทัด "30 ..." ใต้ Profile Name"""
    try:
        words = page.extract_words(use_text_flow=False, keep_blank_chars=False)
    except Exception:
        return []
    lines = []
    for w in sorted(words, key=lambda w: (round(w["top"]), w["x0"])):
        if lines and abs(lines[-1][0] - w["top"]) <= 3:
            lines[-1][1].append(w)
        else:
            lines.append([w["top"], [w]])
    L = [(top, sorted(ws, key=lambda w: w["x0"])) for top, ws in lines]
    lab = lambda ws: " ".join(w["text"] for w in ws if _tp_num(w["text"]) is None).lower()
    def kind(ws):
        t = lab(ws)
        return ("temp" if re.search(r"อุณหภูมิ|temp", t) else "hold" if re.search(r"hold", t) else "time" if re.search(r"เวลา|time", t)
                else "press" if re.search(r"ความดัน|press", t) else "")
    res, i = [], 0
    while i < len(L):
        ws = L[i][1]
        if kind(ws) != "temp" or sum(1 for w in ws if _tp_num(w["text"]) is not None) < 3:
            i += 1
            continue
        block = {"temp": [w for w in ws if _tp_num(w["text"]) is not None]}
        j = i + 1
        while j < len(L) and j <= i + 4:
            k = kind(L[j][1])
            if not k or k in block:
                break
            block[k] = [w for w in L[j][1] if _tp_num(w["text"]) is not None]
            j += 1
        # หัวช่วง: บรรทัดเหนือแถวอุณหภูมิที่มีคำ come/cook/cool
        hdr = []
        for back in range(i - 1, max(-1, i - 4), -1):
            hw = L[back][1]
            txt = " ".join(w["text"] for w in hw)
            if _tp_phase(txt) or re.search(r"\bcut\b", txt, re.I):
                # หัวแต่ละช่วงเริ่มที่คำ Come/CUT/Cook/Cool… แล้วรวมคำที่ติดกัน (Come Up Time / CUT 1) เป็นหัวเดียว
                grp = []
                for w in hw:
                    if re.match(r"(come|cut|cook|cool|heat|vent|steril|ไล่อากาศ|ขึ้นอุณหภูมิ|หล่อเย็น|ลดอุณหภูมิ|ฆ่าเชื้อ)", w["text"].lower()):
                        grp.append(dict(w))
                    elif grp and w["x0"] - grp[-1]["x1"] < 8:
                        grp[-1] = {"text": grp[-1]["text"] + " " + w["text"], "x0": grp[-1]["x0"], "x1": w["x1"]}
                hdr = [((g["x0"] + g["x1"]) / 2, _tp_phase(g["text"])) for g in grp if _tp_phase(g["text"])]
                if hdr:
                    break
        cols = block["temp"]
        xs = [(w["x0"] + w["x1"]) / 2 for w in cols]
        ph = ["come"] * len(cols)
        if len(hdr) >= len(cols):  # หัวย่อยทุกคอลัมน์ (CUT 1 / Cook 1 / Cool 1) → ใช้หัวที่ตรงคอลัมน์ที่สุด
            ph = [min(hdr, key=lambda h: abs(h[0] - x))[1] for x in xs]
        elif 1 < len(hdr) < len(cols):  # หัวอยู่กึ่งกลางของกลุ่มคอลัมน์ → หาจุดแบ่งที่ศูนย์กลางกลุ่มใกล้หัวที่สุด
            import itertools
            best = None
            for cut in itertools.combinations(range(1, len(cols)), len(hdr) - 1):
                b = (0,) + cut + (len(cols),)
                cost = sum(abs((xs[b[g]] + xs[b[g + 1] - 1]) / 2 - hdr[g][0]) for g in range(len(hdr)))
                if best is None or cost < best[0]:
                    best = (cost, b)
            b = best[1]
            for g in range(len(hdr)):
                for c in range(b[g], b[g + 1]):
                    ph[c] = hdr[g][1]
        elif len(hdr) == 1:
            ph = [hdr[0][1]] * len(cols)
        def at(k, x):
            ws2 = block.get(k) or []
            w = min(ws2, key=lambda w: abs((w["x0"] + w["x1"]) / 2 - x), default=None)
            return w["text"] if w is not None and abs((w["x0"] + w["x1"]) / 2 - x) < 14 else None
        steps = []
        for c, x in enumerate(xs):
            t, tm, pr = _tp_num(cols[c]["text"]), at("time", x), at("press", x)
            try:
                if t is None or float(t) <= 0:
                    continue
            except ValueError:
                pass
            st = [ph[c], _tp_n(t), _tp_n(_tp_num(tm) or ""), _tp_num(pr) or ""]
            if "hold" in block:
                st.append(_tp_num(at("hold", x)) or "")
            steps.append(st)
        # เลขโปรแกรม: บรรทัดเหนือขึ้นไปที่ขึ้นต้นด้วยตัวเลข (ใต้ Profile Name) หรือ "Program 30"
        no, note = None, ""
        for back in range(i - 1, max(-1, i - 12), -1):
            hw = L[back][1]
            if not hw:
                continue
            m = _TP_PROG_RE.search(" ".join(w["text"] for w in hw))
            if kind(hw) and sum(1 for w in hw if _tp_num(w["text"]) is not None) >= 3:
                break  # ถึงตารางของโปรแกรมก่อนหน้าแล้ว
            if re.fullmatch(r"\d{1,3}", hw[0]["text"]) and (len(hw) == 1 or hw[1]["x0"] - hw[0]["x1"] > 12):
                rest = " ".join(w["text"] for w in hw[1:])
                no, note = str(int(hw[0]["text"])), ("" if _tp_phase(rest) or re.search(r"\bcut\b", rest, re.I) else rest[:120])
                break
            if m:
                no = str(int(m.group(1)))
                break
        if steps:
            res.append((no or f"?{len(res) + 1}", note, steps))
        i = j
    return res


def _tp_parse_pdf(raw: bytes, filename: str) -> dict:
    try:
        import pdfplumber
    except ImportError:
        raise HTTPException(501, "เซิร์ฟเวอร์ยังไม่มีตัวอ่าน PDF · รันคำสั่ง pip install pdfplumber (หรือ start_windows.bat ใหม่) แล้วรีสตาร์ท")
    progs, order, text_all, n_tables, cells = {}, [], "", 0, []
    last_no = None
    try:
        pdf = pdfplumber.open(io.BytesIO(raw))
    except Exception:
        raise HTTPException(400, "เปิดไฟล์ PDF นี้ไม่ได้")
    with pdf:
        for page in pdf.pages[:60]:
            text_all += (page.extract_text() or "") + "\n"
            ctx, got = None, False
            for tb in page.find_tables():
                n_tables += 1
                table = tb.extract()
                if page.page_number <= 2:  # ช่องหัวเอกสาร (เรื่อง / แก้ไขครั้งที่ / วันที่เริ่มใช้) อ่านจากช่องตารางได้ตรงกว่าข้อความทั้งหน้า
                    cells += [re.sub(r"\s+", " ", str(c)).strip() for r in table for c in r if c]
                pc = _tp_prog_ctx(table)
                multi = _tp_table_multi(table) or _tp_table_transposed(table, ctx)
                if pc and not multi:
                    ctx = pc  # ตารางหัว Profile Name แยกกรอบ → ใช้กับตารางค่าถัดไป
                    continue
                if multi:
                    got = True
                    for no, note, steps in multi:
                        if no not in progs:
                            progs[no] = {"no": no, "note": note, "steps": [], "retorts": _tp_retorts(note) if re.search(r"เฉพาะ|only", note, re.I) else []}
                            order.append(no)
                        progs[no]["steps"] += steps
                    continue
                steps = _tp_table_steps(table)
                if not steps:
                    continue
                top = max(0, tb.bbox[1] - 140)
                above = (page.crop((0, top, page.width, tb.bbox[1])).extract_text() or "") if tb.bbox[1] > 1 else ""
                inside = " ".join(str(c or "") for r in table[:3] for c in r)
                m = list(_TP_PROG_RE.finditer(inside)) or list(_TP_PROG_RE.finditer(above))
                no = m[-1].group(1) if m else last_no
                no = str(int(no)) if no and no.isdigit() else (no or f"?{len(order) + 1}")
                note = ""
                if above:
                    ln = [x.strip() for x in above.split("\n") if x.strip()]
                    note = next((x for x in reversed(ln) if _TP_PROG_RE.search(x)), "")[:120]
                if no not in progs:
                    progs[no] = {"no": no, "note": note, "steps": []}
                    order.append(no)
                progs[no]["steps"] += steps
                last_no = no if m else last_no
                got = True
            if not got:  # หาเส้นตารางไม่เจอ / ตารางแตก → อ่านจากตำแหน่งตัวอักษร
                for no, note, steps in _tp_words_page(page):
                    if no not in progs:
                        progs[no] = {"no": no, "note": note, "steps": [], "retorts": _tp_retorts(note) if re.search(r"เฉพาะ|only", note, re.I) else []}
                        order.append(no)
                    progs[no]["steps"] += steps
    if len(text_all.strip()) < 40:
        raise HTTPException(422, "PDF นี้ไม่มีตัวอักษรให้อ่าน (น่าจะเป็นไฟล์สแกนเป็นรูป) · ใส่ค่าเองได้ที่ปุ่ม แก้ไขค่าเอง")
    fname = filename or ""
    ct = "\n".join(cells)
    doc = (_TP_DOC_RE.search(fname.upper()) or _TP_DOC_RE.search(ct) or _TP_DOC_RE.search(text_all) or [None, ""])[1]
    rev = (re.search(r"\bRe(?:v)?\.?\s*(\d{1,3})", fname, re.I) or _TP_REV_RE.search(ct) or _TP_REV_RE.search(text_all) or [None, ""])[1]
    eff = re.sub(r"\s", "", (_TP_EFF_RE.search(ct) or _TP_EFF_RE.search(text_all) or [None, ""])[1])
    head = text_all[:1500]
    tl = re.search(r"(?:^|\n)\s*(?:เรื่อง|title)\s*:?\s*(.+)", ct, re.I) or re.search(r"(?:เรื่อง|title)\s*:?\s*(.+)", head, re.I)
    title = re.sub(r"\s+", " ", tl.group(1)).strip()[:160] if tl else ""
    ret_line = next((ln for ln in text_all.split("\n") if re.search(r"สำหรับ|\bfor\b", ln, re.I) and _TP_RET_RE.search(ln)), "")  # เช่น "...สำหรับ FM-WATER SPRAY RETORT RC18, RC21 และ RC22"
    return {"doc": doc, "rev": rev, "eff": eff, "title": title,
            "retorts": _tp_retorts(title) or _tp_retorts(next((c for c in cells if re.search(r"สำหรับ|for\b", c, re.I) and _TP_RET_RE.search(c)), "")) or _tp_retorts(ret_line),
            "progs": [progs[k] for k in order],
            "pages": len(text_all.split("\f")), "tables": n_tables, "chars": len(text_all)}


